/**
 * Slide merge: imports a cloned slide (with its package snapshot) into another presentation.
 *
 * @remarks
 * Everything is planned in memory first (names, relationships, parts) and committed last, so a limit error leaves the
 * destination package unchanged. Relationship ids inside the slide and inside copied parts are kept as written: they
 * only have to be unique inside their own part, and every part copied here gets its own relationships part. Targets are
 * remapped to the new part names.
 *
 * Citation: ECMA-376-1 Part 2 (OPC) part names, content types and relationships; Part 1 §13.3 PresentationML parts.
 *
 * @packageDocumentation
 */
import { allocateNextRelationshipId } from '../package/allocate-relationship-id';
import { NOTES_MASTER_REL_TYPE, SLIDE_CONTENT_TYPE, SLIDE_LAYOUT_REL_TYPE, SLIDE_MASTER_REL_TYPE } from '../package/constants';
import { OpcPackage, PackagePart } from '../package/package-model';
import { relativeTarget } from '../package/paths';
import { PackageRelationship } from '../package/relationships';
import { createPictureMediaAccess } from '../pictures/media-access';
import { OFFICE_REL_ATTR_NS, PML_NS } from '../presentation/constants';
import { PresentationModel } from '../presentation/load';
import { findMasterTxStyles } from '../resolve/tx-styles';
import { PresentationError } from '../errors';
import { InvalidPackageError, PackageLimitError } from '../security/errors';
import { DEFAULT_SECURITY_LIMITS, SecurityLimits } from '../security/limits';
import { asMutable, findChild, getAttr, MutableOoxmlElement } from '../shapes/dom-utils';
import { walkSlideShapeTree } from '../shapes/walk';
import { LayoutSlide } from '../slideimplementation/layoutslide';
import { MasterSlide } from '../slideimplementation/masterslide';
import { Slide } from '../slideimplementation/slide';
import { freePartName, isMedia, sameBytes } from '../slides/slide-snapshot';
import { parseColorMapping } from '../theme/load-color-map';
import { arrayAt } from '../util/es5-compat';
import { OoxmlAttribute, OoxmlElement, OoxmlText, parseXml, serializeXml } from '../xml/index';
import { addPresentationSlideRelationship, allocateNextSlideId, allocateNextSlidePartName, bindModelSlide, buildLayoutSlideForCreate,
    fallbackLayoutPartName, resolveInsertIndex, resolveMaster } from './add-slide';
import { PasteOption } from './paste-option';
import { relationshipTail, SlidePackageSnapshot, SnapshotPart } from './slide-package-snapshot';

const encoder: TextEncoder = new TextEncoder();
const decoder: TextDecoder = new TextDecoder('utf-8');
const DML_NS_URI: string = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const SLIDE_MASTER_ID_MIN: number = 2147483648;

/** Options of {@link mergeSlide}. */
export interface MergeSlideOptions {
    readonly pasteOption?: PasteOption;
    readonly index?: number;
    readonly master?: MasterSlide;
}

interface ImportedLayout {
    readonly bytes: Uint8Array;
    readonly partName: string;
}
interface ImportedFamily {
    readonly masterPartName: string;
    readonly masterBytes: Uint8Array;
    readonly themeBytes: Uint8Array | undefined;
    readonly layouts: ImportedLayout[];
}
/** Source masters already imported into a destination package (SourceFormatting dedupe). */
const importedFamilies: WeakMap<OpcPackage, ImportedFamily[]> = new WeakMap<OpcPackage, ImportedFamily[]>();

/**
 * @param {PasteOption | undefined} value - Requested option.
 * @returns {PasteOption} The option, defaulting to {@link PasteOption.UseDestinationTheme}.
 */
export function resolvePasteOption(value: PasteOption | undefined): PasteOption {
    if (value === undefined) {
        return PasteOption.UseDestinationTheme;
    }
    if (value !== PasteOption.UseDestinationTheme && value !== PasteOption.SourceFormatting) {
        throw new PresentationError('model/invalid-argument', 'pasteOption must be a PasteOption value.');
    }
    return value;
}

/**
 * Imports `source` into the destination as a new slide.
 *
 * @param {OpcPackage} pkg - Destination package.
 * @param {PresentationModel} model - Destination model (mutated).
 * @param {Slide} source - Detached slide from {@link Slide.clone}, or a slide of another presentation.
 * @param {MergeSlideOptions} options - Paste option, position and preferred master.
 * @returns {Slide} The new bound slide (not yet adopted by the presentation).
 */
export function mergeSlide(pkg: OpcPackage, model: PresentationModel, source: Slide, options: MergeSlideOptions): Slide {
    const pasteOption: PasteOption = resolvePasteOption(options.pasteOption);
    if (model.slides.indexOf(source) >= 0) {
        throw new PresentationError('model/invalid-argument', 'Slide is already in this presentation.');
    }
    const origin: Slide = source.getPackageSnapshot() === undefined && source.getPresentation() !== undefined ? source.clone() : source;
    const snap: SlidePackageSnapshot | undefined = origin.getPackageSnapshot();
    const nextCount: number = model.slides.length + 1;
    if (nextCount > pkg.limits.slideCount) {
        throw new PackageLimitError('slideCount', { partName: model.presentationPartName, actual: nextCount });
    }
    const insertIndex: number = resolveInsertIndex(model, options.index);
    const preferredMaster: MasterSlide | undefined = resolveMaster(model, options.master);
    const plan: Plan = new Plan(pkg, snap);
    const slideId: string = allocateNextSlideId(model.slides);
    const slidePart: string = allocateNextSlidePartName(pkg);
    plan.reserved.add(slidePart);
    if (snap !== undefined) {
        plan.setSlideTarget(snap.slidePartName, slidePart);
    }
    const presRels: PackageRelationship[] = (pkg.partRelationships.get(model.presentationPartName) || []).slice();

    // 1. Layout (and, for SourceFormatting, master family).
    let layoutPartName: string;
    let family: FamilyPlan | undefined = undefined;
    if (pasteOption === PasteOption.SourceFormatting && snap !== undefined && snap.layoutPartName !== undefined &&
        snap.masterPartName !== undefined) {
        family = planSourceFormatting(plan, model, snap, presRels);
        layoutPartName = family.layoutPartName;
    } else {
        layoutPartName = chooseDestinationLayout(model, snap, preferredMaster);
    }
    if (snap !== undefined && snap.layoutPartName !== undefined) {
        plan.renames.set(snap.layoutPartName, layoutPartName);
    }

    // 2. Notes master.
    let notesMasterRegistration: { partName: string; relationshipId: string } | undefined = undefined;
    if (snap !== undefined && snap.notesMasterPartName !== undefined) {
        let destNotes: string | undefined = undefined;
        for (let i: number = 0; i < presRels.length; i++) {
            const rel: PackageRelationship = presRels[i];
            if (relationshipTail(rel.type) === 'notesMaster' && rel.targetPartName !== undefined && pkg.parts.has(rel.targetPartName)) {
                destNotes = rel.targetPartName;
            }
        }
        if (destNotes === undefined) {
            plan.assign(snap.notesMasterPartName);
            destNotes = plan.renames.get(snap.notesMasterPartName);
            if (destNotes !== undefined) {
                const relationshipId: string = allocateNextRelationshipId(presRels);
                presRels.push({ id: relationshipId, type: NOTES_MASTER_REL_TYPE, target: relativeTarget(model.presentationPartName, destNotes),
                    targetMode: 'Internal', targetPartName: destNotes });
                notesMasterRegistration = { partName: destNotes, relationshipId };
            }
        }
        if (destNotes !== undefined) {
            plan.renames.set(snap.notesMasterPartName, destNotes);
        }
    }

    // 3. Slide-owned parts.
    if (snap !== undefined) {
        for (let i: number = 0; i < snap.parts.length; i++) {
            plan.assign((arrayAt(snap.parts, i) as SnapshotPart).partName);
        }
    }
    const slideRoot: OoxmlElement = parseXml(serializeXml(origin.getRoot()), { limits: pkg.limits, partName: slidePart });
    const slideRels: PackageRelationship[] = [];
    const droppedIds: Set<string> = new Set<string>();
    const sourceRels: ReadonlyArray<PackageRelationship> = snap === undefined ? [] : snap.slideRelationships;
    for (let i: number = 0; i < sourceRels.length; i++) {
        const mapped: PackageRelationship | undefined = plan.mapRelationship(arrayAt(sourceRels, i) as PackageRelationship, slidePart,
                                                                             snap === undefined ? '' : snap.slidePartName, slidePart);
        if (mapped === undefined) {
            droppedIds.add((arrayAt(sourceRels, i) as PackageRelationship).id);
        } else {
            slideRels.push(mapped);
        }
    }
    if (!slideRels.some((rel: PackageRelationship): boolean => relationshipTail(rel.type) === 'slideLayout')) {
        slideRels.push({ id: allocateNextRelationshipId(slideRels), type: SLIDE_LAYOUT_REL_TYPE,
            target: relativeTarget(slidePart, layoutPartName), targetMode: 'Internal', targetPartName: layoutPartName });
    }
    if (droppedIds.size > 0) {
        blankRelationshipIds(slideRoot, droppedIds);
    }
    if (pasteOption === PasteOption.UseDestinationTheme && snap !== undefined) {
        keepPlaceholderGeometry(slideRoot, snap, model, layoutPartName, pkg.limits);
    }
    const slideRelationshipId: string = allocateNextRelationshipId(presRels);
    const slideBytes: Uint8Array = encoder.encode(serializeXml(slideRoot));

    // 4. Limits, then commit.
    plan.checkLimits(slideBytes.byteLength, slidePart);
    plan.commit();
    if (family !== undefined) {
        family.commit();
    }
    if (notesMasterRegistration !== undefined) {
        registerNotesMaster(model, notesMasterRegistration.relationshipId);
    }
    pkg.partRelationships.set(model.presentationPartName, presRels);
    pkg.contentTypes.overrides.set(slidePart, SLIDE_CONTENT_TYPE);
    pkg.parts.set(slidePart, { name: slidePart, contentType: SLIDE_CONTENT_TYPE, data: slideBytes });
    pkg.partRelationships.set(slidePart, slideRels);
    addPresentationSlideRelationship(pkg, model, slideRelationshipId, slidePart);
    return bindModelSlide(pkg, model, { partName: slidePart, slideId, relationshipId: slideRelationshipId, slideRoot, layoutPartName },
                          insertIndex);
}

/** Part copy plan: names, new parts and their relationships, committed in one step. */
class Plan {
    readonly renames: Map<string, string> = new Map<string, string>();
    readonly reserved: Set<string> = new Set<string>();
    readonly forced: Map<string, string> = new Map<string, string>();
    /** Parts replaced before copy (patched master). */
    readonly overrides: Map<string, SnapshotPart> = new Map<string, SnapshotPart>();
    readonly newParts: Map<string, PackagePart> = new Map<string, PackagePart>();
    private readonly copied: Array<{ source: SnapshotPart; name: string }> = [];
    private readonly lookup: Map<string, SnapshotPart> = new Map<string, SnapshotPart>();
    readonly pkg: OpcPackage;
    private readonly snap: SlidePackageSnapshot | undefined;
    private finishedRels: Map<string, PackageRelationship[]> = new Map<string, PackageRelationship[]>();

    constructor(pkg: OpcPackage, snap: SlidePackageSnapshot | undefined) {
        this.pkg = pkg;
        this.snap = snap;
        if (snap !== undefined) {
            const lists: ReadonlyArray<SnapshotPart>[] = [snap.parts, snap.shared, snap.notesShared];
            for (let i: number = 0; i < lists.length; i++) {
                const list: ReadonlyArray<SnapshotPart> = lists[i];
                for (let j: number = 0; j < list.length; j++) {
                    const part: SnapshotPart = list[j];
                    this.lookup.set(part.partName, part);
                }
            }
        }
    }

    isTaken(name: string): boolean {
        return this.pkg.parts.has(name) || this.reserved.has(name);
    }

    claim(wanted: string): string {
        const name: string = this.isTaken(wanted) ? freePartName(wanted, (n: string): boolean => this.isTaken(n)) : wanted;
        this.reserved.add(name);
        return name;
    }

    /**
     * Assigns a destination name to the source part `name` and, recursively, to the parts it points at.
     *
     * @param {string} name - Source part name.
     * @returns {void} Nothing.
     */
    assign(name: string): void {
        if (this.renames.has(name)) {
            return;
        }
        const original: SnapshotPart | undefined = this.lookup.get(name);
        if (original === undefined) {
            return;
        }
        const part: SnapshotPart = this.overrides.get(name) || original;
        const forcedName: string | undefined = this.forced.get(name);
        if (forcedName === undefined && isMedia(part.contentType)) {
            const same: string | undefined = this.findSameMedia(part);
            if (same !== undefined) {
                this.renames.set(name, same);
                return;
            }
        }
        const target: string = forcedName !== undefined ? forcedName : this.claim(name);
        this.renames.set(name, target);
        this.copied.push({ source: part, name: target });
        for (let i: number = 0; i < part.relationships.length; i++) {
            const rel: PackageRelationship = part.relationships[i];
            const tail: string = relationshipTail(rel.type);
            if (rel.targetMode !== 'Internal' || rel.targetPartName === undefined || tail === 'slide' || tail === 'notesMaster' ||
                tail === 'vbaProject') {
                continue;
            }
            this.assign(rel.targetPartName);
        }
    }

    private findSameMedia(part: SnapshotPart): string | undefined {
        let found: string | undefined = undefined;
        const check: (candidate: PackagePart) => void = (candidate: PackagePart): void => {
            if (found === undefined && candidate.contentType === part.contentType && sameBytes(candidate.data, part.data)) {
                found = candidate.name;
            }
        };
        this.pkg.parts.forEach(check);
        this.newParts.forEach(check);
        this.copied.forEach((entry: { source: SnapshotPart; name: string }): void => {
            if (found === undefined && entry.source.contentType === part.contentType && sameBytes(entry.source.data, part.data)) {
                found = entry.name;
            }
        });
        return found;
    }

    /**
     * Maps one source relationship to the destination, or `undefined` when it has to be dropped.
     *
     * @param {PackageRelationship} rel - Source relationship.
     * @param {string} newOwner - Destination name of the owning part.
     * @param {string} sourceSlide - Source slide part name.
     * @param {string} newSlide - Destination slide part name.
     * @returns {PackageRelationship | undefined} Mapped record.
     */
    mapRelationship(rel: PackageRelationship, newOwner: string, sourceSlide: string, newSlide: string): PackageRelationship | undefined {
        if (rel.targetMode !== 'Internal' || rel.targetPartName === undefined) {
            return { ...rel };
        }
        const tail: string = relationshipTail(rel.type);
        if (tail === 'vbaProject') {
            return undefined;
        }
        let target: string | undefined = rel.targetPartName;
        if (tail === 'slide') {
            target = rel.targetPartName === sourceSlide ? newSlide : undefined;
        } else if (this.renames.has(rel.targetPartName)) {
            target = this.renames.get(rel.targetPartName);
        } else if (tail === 'notesMaster') {
            target = undefined;
        }
        if (target === undefined) {
            return undefined;
        }
        return { id: rel.id, type: rel.type, target: relativeTarget(newOwner, target), targetMode: 'Internal', targetPartName: target };
    }

    checkLimits(slideBytes: number, slidePart: string): void {
        const limits: SecurityLimits = this.pkg.limits;
        const count: number = this.pkg.parts.size + this.copied.length + 1;
        if (count > limits.entryCount) {
            throw new PackageLimitError('entryCount', { partName: slidePart, actual: count });
        }
        let total: number = slideBytes;
        this.pkg.parts.forEach((p: PackagePart): void => { total += p.data.byteLength; });
        for (let i: number = 0; i < this.copied.length; i++) {
            const size: number = this.copied[i].source.data.byteLength;
            if (size > limits.singlePartUncompressedBytes) {
                throw new PackageLimitError('singlePartUncompressedBytes', { partName: this.copied[i].name, actual: size });
            }
            total += size;
        }
        if (slideBytes > limits.singlePartUncompressedBytes) {
            throw new PackageLimitError('singlePartUncompressedBytes', { partName: slidePart, actual: slideBytes });
        }
        if (total > limits.totalUncompressedBytes) {
            throw new PackageLimitError('totalUncompressedBytes', { partName: slidePart, actual: total });
        }
        const slideSource: string = this.snap === undefined ? '' : this.snap.slidePartName;
        for (let i: number = 0; i < this.copied.length; i++) {
            const entry: { source: SnapshotPart; name: string } = this.copied[i];
            const mapped: PackageRelationship[] = [];
            for (let j: number = 0; j < entry.source.relationships.length; j++) {
                const rel: PackageRelationship | undefined = this.mapRelationship(entry.source.relationships[j], entry.name, slideSource,
                                                                                  this.slideTarget(slideSource));
                if (rel !== undefined) {
                    mapped.push(rel);
                }
            }
            if (mapped.length > limits.relationshipsPerPart) {
                throw new PackageLimitError('relationshipsPerPart', { partName: entry.name, actual: mapped.length });
            }
            this.finishedRels.set(entry.name, mapped);
        }
    }

    private slideTarget(sourceSlide: string): string {
        const renamed: string | undefined = this.renames.get(sourceSlide);
        return renamed === undefined ? '' : renamed;
    }

    /** Registers the destination slide part so notes slides can point back at it. */
    setSlideTarget(sourceSlide: string, newSlide: string): void {
        this.renames.set(sourceSlide, newSlide);
    }

    commit(): void {
        for (let i: number = 0; i < this.copied.length; i++) {
            const entry: { source: SnapshotPart; name: string } = this.copied[i];
            this.pkg.parts.set(entry.name, { name: entry.name, contentType: entry.source.contentType, data: entry.source.data.slice() });
            const rels: PackageRelationship[] | undefined = this.finishedRels.get(entry.name);
            if (rels !== undefined && rels.length > 0) {
                this.pkg.partRelationships.set(entry.name, rels);
            }
            if (entry.name.endsWith('.xml') && !isMedia(entry.source.contentType)) {
                this.pkg.contentTypes.overrides.set(entry.name, entry.source.contentType);
            }
        }
    }
}

/**
 * Blanks every relationship-id attribute whose value is in `ids` (the relationship was dropped).
 *
 * @param {OoxmlElement} root - Slide root.
 * @param {Set<string>} ids - Dropped relationship ids.
 * @returns {void} Nothing.
 */
function blankRelationshipIds(root: OoxmlElement, ids: Set<string>): void {
    const mutable: MutableOoxmlElement = asMutable(root);
    let changed: boolean = false;
    const attributes: OoxmlAttribute[] = root.attributes.map((a: OoxmlAttribute): OoxmlAttribute => {
        if (a.namespaceUri === OFFICE_REL_ATTR_NS && ids.has(a.value)) {
            changed = true;
            return { ...a, value: '' };
        }
        return a;
    });
    if (changed) {
        mutable.attributes = attributes;
    }
    for (let i: number = 0; i < root.children.length; i++) {
        const child: OoxmlElement | OoxmlText = root.children[i];
        if (child.kind === 'element') {
            blankRelationshipIds(child, ids);
        }
    }
}

/**
 * Picks the destination layout for {@link PasteOption.UseDestinationTheme}: same name, else same type, else blank, else first.
 *
 * @param {PresentationModel} model - Destination model.
 * @param {SlidePackageSnapshot | undefined} snap - Source snapshot.
 * @param {MasterSlide | undefined} preferred - `AddSlideOptions.master`.
 * @returns {string} Layout part name.
 */
function chooseDestinationLayout(model: PresentationModel, snap: SlidePackageSnapshot | undefined, preferred: MasterSlide | undefined): string {
    const masters: MasterSlide[] = [];
    const push: (m: MasterSlide | undefined) => void = (m: MasterSlide | undefined): void => {
        if (m !== undefined && masters.indexOf(m) < 0) {
            masters.push(m);
        }
    };
    push(preferred);
    const last: Slide | undefined = model.slides.length === 0 ? undefined : model.slides[model.slides.length - 1];
    const lastLayoutName: string | undefined = last === undefined ? undefined : last.getLayoutPartName();
    const lastLayout: LayoutSlide | undefined = lastLayoutName === undefined ? undefined : model.layoutsByPartName.get(lastLayoutName);
    push(lastLayout === undefined ? undefined : lastLayout.master);
    for (let i: number = 0; i < model.masters.length; i++) {
        push(model.masters[i]);
    }
    let sourceName: string | undefined = undefined;
    let sourceType: string | undefined = undefined;
    if (snap !== undefined && snap.layoutPartName !== undefined) {
        const layoutPart: SnapshotPart | undefined = snap.shared.filter((p: SnapshotPart): boolean => p.partName === snap.layoutPartName)[0];
        if (layoutPart !== undefined) {
            const root: OoxmlElement = parseXml(decoder.decode(layoutPart.data), { partName: layoutPart.partName });
            const cSld: OoxmlElement | undefined = findChild(root, PML_NS, 'cSld');
            sourceName = cSld === undefined ? undefined : getAttr(cSld, '', 'name');
            sourceType = getAttr(root, '', 'type');
        }
    }
    const layouts: LayoutSlide[] = [];
    for (let i: number = 0; i < masters.length; i++) {
        const list: ReadonlyArray<LayoutSlide> = masters[i].layouts;
        for (let j: number = 0; j < list.length; j++) {
            layouts.push(list[j]);
        }
    }
    const pick: (test: (l: LayoutSlide) => boolean) => LayoutSlide | undefined = (test: (l: LayoutSlide) => boolean): LayoutSlide | undefined =>
        layouts.filter(test)[0];
    const byName: LayoutSlide | undefined = sourceName === undefined || sourceName === '' ? undefined :
        pick((l: LayoutSlide): boolean => l.name === sourceName);
    const byType: LayoutSlide | undefined = sourceType === undefined ? undefined : pick((l: LayoutSlide): boolean => l.type === sourceType);
    const chosen: LayoutSlide | undefined = byName || byType || pick((l: LayoutSlide): boolean => l.type === 'blank') || layouts[0];
    return chosen === undefined ? fallbackLayoutPartName(model) : chosen.partName;
}

interface FamilyPlan {
    readonly layoutPartName: string;
    readonly commit: () => void;
}

/**
 * Next unused `ST_SlideMasterId` / `ST_SlideLayoutId` value across the presentation.
 *
 * @param {PresentationModel} model - Destination model.
 * @returns {number} First free id.
 */
function nextMasterOrLayoutId(model: PresentationModel): number {
    let max: number = SLIDE_MASTER_ID_MIN - 1;
    const scan: (list: OoxmlElement | undefined, name: string) => void = (list: OoxmlElement | undefined, name: string): void => {
        if (list === undefined) {
            return;
        }
        for (let i: number = 0; i < list.children.length; i++) {
            const child: OoxmlElement | OoxmlText = list.children[i];
            if (child.kind === 'element' && child.localName === name) {
                const value: string | undefined = getAttr(child, '', 'id');
                if (value !== undefined && /^\d+$/u.test(value) && Number(value) > max) {
                    max = Number(value);
                }
            }
        }
    };
    scan(findChild(model.root, PML_NS, 'sldMasterIdLst'), 'sldMasterId');
    for (let i: number = 0; i < model.masters.length; i++) {
        scan(findChild(model.masters[i].getRoot(), PML_NS, 'sldLayoutIdLst'), 'sldLayoutId');
    }
    return max + 1;
}

/**
 * @param {string} localName - Element name.
 * @param {string} id - `id` attribute.
 * @param {string} relId - `r:id` attribute.
 * @param {string} namespaceUri - PresentationML namespace.
 * @returns {OoxmlElement} New list entry.
 */
function idEntry(localName: string, id: string, relId: string, namespaceUri: string): OoxmlElement {
    return {
        kind: 'element',
        localName,
        namespaceUri,
        prefixHint: 'p',
        attributes: [
            { namespaceUri: '', localName: 'id', value: id },
            { namespaceUri: OFFICE_REL_ATTR_NS, localName: 'id', value: relId, prefix: 'r' }
        ],
        children: []
    };
}

/**
 * Plans the import of the source layout (and, when not imported before, its master and theme).
 *
 * @param {Plan} plan - Copy plan.
 * @param {PresentationModel} model - Destination model.
 * @param {SlidePackageSnapshot} snap - Source snapshot.
 * @param {PackageRelationship[]} presRels - Presentation relationships (appended).
 * @returns {FamilyPlan} Layout part name and the model registration step.
 */
function planSourceFormatting(plan: Plan, model: PresentationModel, snap: SlidePackageSnapshot, presRels: PackageRelationship[]): FamilyPlan {
    const pkgFamilies: ImportedFamily[] = importedFamilies.get(planPackage(plan)) || [];
    const layoutName: string = snap.layoutPartName as string;
    const masterName: string = snap.masterPartName as string;
    const layoutPart: SnapshotPart = snap.shared.filter((p: SnapshotPart): boolean => p.partName === layoutName)[0];
    const masterPart: SnapshotPart | undefined = snap.shared.filter((p: SnapshotPart): boolean => p.partName === masterName)[0];
    const themePart: SnapshotPart | undefined = snap.themePartName === undefined ? undefined :
        snap.shared.filter((p: SnapshotPart): boolean => p.partName === snap.themePartName)[0];
    if (layoutPart === undefined || masterPart === undefined) {
        return { layoutPartName: chooseDestinationLayout(model, snap, undefined), commit: (): void => undefined };
    }
    const existing: ImportedFamily | undefined = pkgFamilies.filter((f: ImportedFamily): boolean =>
        sameBytes(f.masterBytes, masterPart.data) &&
        (f.themeBytes === undefined ? themePart === undefined : themePart !== undefined && sameBytes(f.themeBytes, themePart.data)) &&
        model.masters.some((m: MasterSlide): boolean => m.partName === f.masterPartName))[0];
    const pkg: OpcPackage = planPackage(plan);
    const namespaceUri: string = model.root.namespaceUri;
    if (existing !== undefined) {
        const sameLayout: ImportedLayout | undefined = existing.layouts.filter((l: ImportedLayout): boolean =>
            sameBytes(l.bytes, layoutPart.data) && model.layoutsByPartName.has(l.partName))[0];
        if (sameLayout !== undefined) {
            return { layoutPartName: sameLayout.partName, commit: (): void => undefined };
        }
        const liveMaster: MasterSlide = model.masters.filter((m: MasterSlide): boolean => m.partName === existing.masterPartName)[0];
        const newLayout: string = plan.claim(layoutName);
        plan.forced.set(layoutName, newLayout);
        plan.renames.set(masterName, existing.masterPartName);
        plan.assign(layoutName);
        const layoutId: string = String(nextMasterOrLayoutId(model));
        return {
            layoutPartName: newLayout,
            commit: (): void => {
                const masterRels: PackageRelationship[] = (pkg.partRelationships.get(liveMaster.partName) || []).slice();
                const relId: string = allocateNextRelationshipId(masterRels);
                masterRels.push({ id: relId, type: SLIDE_LAYOUT_REL_TYPE, target: relativeTarget(liveMaster.partName, newLayout),
                    targetMode: 'Internal', targetPartName: newLayout });
                pkg.partRelationships.set(liveMaster.partName, masterRels);
                appendLayoutId(liveMaster.getRoot(), layoutId, relId);
                registerLayout(pkg, model, newLayout, liveMaster);
                existing.layouts.push({ bytes: layoutPart.data, partName: newLayout });
            }
        };
    }
    // New family: master, theme, layout, with only the used layout kept in the master.
    const newMaster: string = plan.claim(masterName);
    const newLayout: string = plan.claim(layoutName);
    const masterId: number = nextMasterOrLayoutId(model);
    const layoutId: string = String(masterId + 1);
    const layoutRel: PackageRelationship | undefined = masterPart.relationships.filter((r: PackageRelationship): boolean =>
        r.targetPartName === layoutName && relationshipTail(r.type) === 'slideLayout')[0];
    const layoutRelId: string = layoutRel === undefined ? allocateNextRelationshipId(masterPart.relationships) : layoutRel.id;
    const keptRels: PackageRelationship[] = masterPart.relationships.filter((r: PackageRelationship): boolean =>
        relationshipTail(r.type) !== 'slideLayout');
    keptRels.push({ id: layoutRelId, type: SLIDE_LAYOUT_REL_TYPE, target: relativeTarget(masterName, layoutName), targetMode: 'Internal',
        targetPartName: layoutName });
    const masterRoot: OoxmlElement = parseXml(decoder.decode(masterPart.data), { limits: pkg.limits, partName: masterName });
    const list: OoxmlElement | undefined = findChild(masterRoot, PML_NS, 'sldLayoutIdLst');
    if (list !== undefined) {
        asMutable(list).children = [];
    }
    appendLayoutId(masterRoot, layoutId, layoutRelId);
    plan.overrides.set(masterName, { partName: masterName, contentType: masterPart.contentType, relationships: keptRels,
        data: encoder.encode(serializeXml(masterRoot)) });
    plan.forced.set(masterName, newMaster);
    plan.forced.set(layoutName, newLayout);
    plan.assign(layoutName);
    plan.assign(masterName);
    const masterRelId: string = allocateNextRelationshipId(presRels);
    presRels.push({ id: masterRelId, type: SLIDE_MASTER_REL_TYPE, target: relativeTarget(model.presentationPartName, newMaster),
        targetMode: 'Internal', targetPartName: newMaster });
    return {
        layoutPartName: newLayout,
        commit: (): void => {
            let idList: OoxmlElement | undefined = findChild(model.root, PML_NS, 'sldMasterIdLst');
            if (idList === undefined) {
                idList = { kind: 'element', localName: 'sldMasterIdLst', namespaceUri, prefixHint: 'p', attributes: [], children: [] };
                insertPresentationChild(model.root, idList, ['notesMasterIdLst', 'handoutMasterIdLst', 'sldIdLst', 'sldSz']);
            }
            asMutable(idList).children.push(idEntry('sldMasterId', String(masterId), masterRelId, idList.namespaceUri));
            const masterPartNow: PackagePart | undefined = pkg.parts.get(newMaster);
            if (masterPartNow === undefined) {
                throw new InvalidPackageError('Imported slide master is missing after commit.', { partName: newMaster });
            }
            const limits: SecurityLimits = { ...pkg.limits, shapesPerSlide: DEFAULT_SECURITY_LIMITS.shapesPerSlide };
            const root: OoxmlElement = parseXml(decoder.decode(masterPartNow.data), { limits: pkg.limits, partName: newMaster });
            const clrMap: OoxmlElement | undefined = findChild(root, PML_NS, 'clrMap');
            if (clrMap === undefined) {
                throw new InvalidPackageError('p:sldMaster requires p:clrMap (EG_TopLevelSlide)', { partName: newMaster });
            }
            const master: MasterSlide = new MasterSlide({
                partName: newMaster,
                masterIdListEntry: String(masterId),
                colorMap: parseColorMapping(clrMap, newMaster),
                layoutCount: 1,
                txStyles: findMasterTxStyles(root),
                placeholderShapes: walkSlideShapeTree(root, limits, newMaster),
                root,
                limits
            });
            master.attachMediaAccess(createPictureMediaAccess(pkg, newMaster));
            (model.masters as MasterSlide[]).push(master);
            registerLayout(pkg, model, newLayout, master);
            pkgFamilies.push({ masterPartName: newMaster, masterBytes: masterPart.data, themeBytes: themePart === undefined ? undefined : themePart.data,
                layouts: [{ bytes: layoutPart.data, partName: newLayout }] });
            importedFamilies.set(pkg, pkgFamilies);
        }
    };
}

/**
 * @param {Plan} plan - Plan.
 * @returns {OpcPackage} The package the plan works on.
 */
function planPackage(plan: Plan): OpcPackage {
    return plan.pkg;
}

/**
 * @param {OoxmlElement} masterRoot - `p:sldMaster` root.
 * @param {string} id - New `ST_SlideLayoutId`.
 * @param {string} relId - Relationship id of the layout.
 * @returns {void} Nothing.
 */
function appendLayoutId(masterRoot: OoxmlElement, id: string, relId: string): void {
    let list: OoxmlElement | undefined = findChild(masterRoot, PML_NS, 'sldLayoutIdLst');
    if (list === undefined) {
        list = { kind: 'element', localName: 'sldLayoutIdLst', namespaceUri: masterRoot.namespaceUri, prefixHint: 'p', attributes: [], children: [] };
        insertPresentationChild(masterRoot, list, ['transition', 'timing', 'hf', 'txStyles', 'extLst']);
    }
    asMutable(list).children.push(idEntry('sldLayoutId', id, relId, list.namespaceUri));
}

/**
 * Inserts `child` before the first existing child named in `before`, else appends.
 *
 * @param {OoxmlElement} parent - Parent.
 * @param {OoxmlElement} child - New child.
 * @param {string[]} before - Local names the child must precede.
 * @returns {void} Nothing.
 */
function insertPresentationChild(parent: OoxmlElement, child: OoxmlElement, before: string[]): void {
    const children: Array<OoxmlElement | OoxmlText> = asMutable(parent).children;
    let at: number = children.length;
    for (let i: number = 0; i < children.length; i++) {
        const c: OoxmlElement | OoxmlText = children[i];
        if (c.kind === 'element' && before.indexOf(c.localName) >= 0) {
            at = i;
            break;
        }
    }
    children.splice(at, 0, child);
}

/**
 * Builds the model layout for a layout part that is already in the package and links it to `master`.
 *
 * @param {OpcPackage} pkg - Package.
 * @param {PresentationModel} model - Model.
 * @param {string} layoutPartName - Layout part.
 * @param {MasterSlide} master - Owning master.
 * @returns {void} Nothing.
 */
function registerLayout(pkg: OpcPackage, model: PresentationModel, layoutPartName: string, master: MasterSlide): void {
    const layout: LayoutSlide = buildLayoutSlideForCreate(pkg, layoutPartName, master);
    (model.layoutsByPartName as Map<string, LayoutSlide>).set(layoutPartName, layout);
    master._addLayout(layout);
}

/**
 * Adds `p:notesMasterIdLst` to the presentation root when it has none.
 *
 * @param {PresentationModel} model - Model.
 * @param {string} relationshipId - Relationship id of the notes master.
 * @returns {void} Nothing.
 */
function registerNotesMaster(model: PresentationModel, relationshipId: string): void {
    if (findChild(model.root, PML_NS, 'notesMasterIdLst') !== undefined) {
        return;
    }
    const list: OoxmlElement = {
        kind: 'element',
        localName: 'notesMasterIdLst',
        namespaceUri: model.root.namespaceUri,
        prefixHint: 'p',
        attributes: [],
        children: [{
            kind: 'element',
            localName: 'notesMasterId',
            namespaceUri: model.root.namespaceUri,
            prefixHint: 'p',
            attributes: [{ namespaceUri: OFFICE_REL_ATTR_NS, localName: 'id', value: relationshipId, prefix: 'r' }],
            children: []
        }]
    };
    insertPresentationChild(model.root, list, ['handoutMasterIdLst', 'sldIdLst', 'sldSz']);
}

/* ----- placeholder geometry (UseDestinationTheme) ----- */

interface PlaceholderKey {
    readonly type: string;
    readonly idx: string;
}

/**
 * @param {OoxmlElement} root - Slide, layout or master root.
 * @returns {OoxmlElement[]} Top-level shapes of `p:spTree`.
 */
function treeShapes(root: OoxmlElement): OoxmlElement[] {
    const cSld: OoxmlElement | undefined = findChild(root, PML_NS, 'cSld');
    const tree: OoxmlElement | undefined = cSld === undefined ? undefined : findChild(cSld, PML_NS, 'spTree');
    const result: OoxmlElement[] = [];
    if (tree === undefined) {
        return result;
    }
    for (let i: number = 0; i < tree.children.length; i++) {
        const c: OoxmlElement | OoxmlText = tree.children[i];
        if (c.kind === 'element' && (c.localName === 'sp' || c.localName === 'pic')) {
            result.push(c);
        }
    }
    return result;
}

/**
 * @param {OoxmlElement} shape - `p:sp` or `p:pic`.
 * @returns {PlaceholderKey | undefined} Placeholder type and index.
 */
function placeholderOf(shape: OoxmlElement): PlaceholderKey | undefined {
    const nv: OoxmlElement | undefined = findChild(shape, PML_NS, shape.localName === 'pic' ? 'nvPicPr' : 'nvSpPr');
    const nvPr: OoxmlElement | undefined = nv === undefined ? undefined : findChild(nv, PML_NS, 'nvPr');
    const ph: OoxmlElement | undefined = nvPr === undefined ? undefined : findChild(nvPr, PML_NS, 'ph');
    if (ph === undefined) {
        return undefined;
    }
    const type: string | undefined = getAttr(ph, '', 'type');
    const idx: string | undefined = getAttr(ph, '', 'idx');
    return { type: type === undefined ? 'obj' : (type === 'ctrTitle' ? 'title' : type), idx: idx === undefined ? '0' : idx };
}

/**
 * @param {OoxmlElement} root - Part root.
 * @param {PlaceholderKey} key - Placeholder to find.
 * @returns {OoxmlElement | undefined} Matching shape.
 */
function findPlaceholder(root: OoxmlElement, key: PlaceholderKey): OoxmlElement | undefined {
    const shapes: OoxmlElement[] = treeShapes(root);
    let byType: OoxmlElement | undefined = undefined;
    for (let i: number = 0; i < shapes.length; i++) {
        const k: PlaceholderKey | undefined = placeholderOf(shapes[i]);
        if (k === undefined) {
            continue;
        }
        if (k.idx === key.idx && k.type === key.type) {
            return shapes[i];
        }
        if (byType === undefined && k.type === key.type && (key.idx === '0' || k.idx === '0')) {
            byType = shapes[i];
        }
    }
    return byType;
}

/**
 * @param {OoxmlElement} shape - Shape.
 * @returns {OoxmlElement | undefined} `a:xfrm` of its `p:spPr`.
 */
function xfrmOf(shape: OoxmlElement): OoxmlElement | undefined {
    const spPr: OoxmlElement | undefined = findChild(shape, PML_NS, 'spPr');
    return spPr === undefined ? undefined : findChild(spPr, DML_NS_URI, 'xfrm');
}

/**
 * @param {OoxmlElement} el - Element.
 * @returns {OoxmlElement} Deep copy.
 */
function deepCopy(el: OoxmlElement): OoxmlElement {
    return {
        ...el,
        attributes: el.attributes.map((a: OoxmlAttribute): OoxmlAttribute => ({ ...a })),
        children: el.children.map((c: OoxmlElement | OoxmlText): OoxmlElement | OoxmlText => c.kind === 'element' ? deepCopy(c) : { ...c })
    };
}

/**
 * Placeholders that inherit their position from a source layout that has no counterpart in the destination layout keep
 * the position they had, written as `a:xfrm`, so they do not collapse.
 *
 * @param {OoxmlElement} slideRoot - New slide root.
 * @param {SlidePackageSnapshot} snap - Source snapshot.
 * @param {PresentationModel} model - Destination model.
 * @param {string} destLayoutName - Chosen destination layout.
 * @param {SecurityLimits} limits - Parse limits.
 * @returns {void} Nothing.
 */
function keepPlaceholderGeometry(slideRoot: OoxmlElement, snap: SlidePackageSnapshot, model: PresentationModel, destLayoutName: string,
                                 limits: SecurityLimits): void {
    const destLayout: LayoutSlide | undefined = model.layoutsByPartName.get(destLayoutName);
    if (destLayout === undefined) {
        return;
    }
    const sourceRoots: OoxmlElement[] = [];
    const names: Array<string | undefined> = [snap.layoutPartName, snap.masterPartName];
    for (let i: number = 0; i < names.length; i++) {
        const part: SnapshotPart | undefined = snap.shared.filter((p: SnapshotPart): boolean => p.partName === names[i])[0];
        if (part !== undefined) {
            sourceRoots.push(parseXml(decoder.decode(part.data), { limits, partName: part.partName }));
        }
    }
    const shapes: OoxmlElement[] = treeShapes(slideRoot);
    for (let i: number = 0; i < shapes.length; i++) {
        const shape: OoxmlElement = shapes[i];
        const key: PlaceholderKey | undefined = placeholderOf(shape);
        if (key === undefined || xfrmOf(shape) !== undefined) {
            continue;
        }
        if (findPlaceholder(destLayout.getRoot(), key) !== undefined) {
            continue;
        }
        let inherited: OoxmlElement | undefined = undefined;
        for (let j: number = 0; j < sourceRoots.length && inherited === undefined; j++) {
            const hit: OoxmlElement | undefined = findPlaceholder(sourceRoots[j], key);
            inherited = hit === undefined ? undefined : xfrmOf(hit);
        }
        if (inherited === undefined) {
            continue;
        }
        let spPr: OoxmlElement | undefined = findChild(shape, PML_NS, 'spPr');
        if (spPr === undefined) {
            spPr = { kind: 'element', localName: 'spPr', namespaceUri: shape.namespaceUri, prefixHint: 'p', attributes: [], children: [] };
            asMutable(shape).children.splice(1, 0, spPr);
        }
        asMutable(spPr).children.unshift(deepCopy(inherited));
    }
}
