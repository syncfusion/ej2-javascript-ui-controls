/**
 * Full round trip of one slide for editor undo/redo of delete and paste.
 *
 * @remarks
 * A {@link SlideSnapshot} is a plain data object: the live slide XML, the slide's relationships, every part the slide
 * owns (notes slide, pictures, charts, embedded workbooks, ... with bytes and their own relationships), and the slide
 * id, relationship id and section. {@link insertSlideSnapshot} puts the slide back with the same part name, slide id
 * and relationship ids whenever those are free; otherwise it allocates new ones and rewrites every relationship that
 * pointed at a renamed part. Shared structure (layout, master, theme, notes master) is referenced, never copied.
 *
 * @packageDocumentation
 */
import { addPresentationSlideRelationship, allocateNextSlideId, allocateNextSlidePartName, bindModelSlide,
    fallbackLayoutPartName } from '../create/add-slide';
import { SLIDE_CONTENT_TYPE } from '../package/constants';
import { allocateNextRelationshipId } from '../package/allocate-relationship-id';
import { OpcPackage } from '../package/package-model';
import { relativeTarget } from '../package/paths';
import { PackageRelationship } from '../package/relationships';
import { PresentationModel } from '../presentation/load';
import { PresentationError } from '../errors';
import { PackageLimitError } from '../security/errors';
import { Slide } from '../slideimplementation/slide';
import { arrayAt } from '../util/es5-compat';
import { OoxmlElement, parseXml, serializeXmlDocument } from '../xml/index';
import { collectOwnedParts } from './remove-slide';
import { SLIDE_LAYOUT_REL_TYPE } from '../package/constants';

/** One package part owned by a snapshotted slide. */
export interface SlideSnapshotPart {
    /** Absolute part URI. */
    readonly partName: string;
    /** Content type of the part. */
    readonly contentType: string;
    /** Part bytes. */
    readonly data: Uint8Array;
    /** Relationships whose source is this part. */
    readonly relationships: ReadonlyArray<PackageRelationship>;
}

/**
 * Self-contained copy of one slide for editor undo history. No live handles; `Uint8Array` bytes only.
 *
 * @internal
 */
export interface SlideSnapshot {
    /** Slide part URI at export time. */
    readonly slidePartName: string;
    /** `p:sldId/@id` at export time. */
    readonly slideId: string;
    /** Presentation to slide relationship id at export time. */
    readonly relationshipId: string;
    /** Slide layout part URI the slide uses. */
    readonly layoutPartName: string;
    /** Serialized `p:sld` (live XML, unsaved edits included). */
    readonly slideXml: string;
    /** All relationships of the slide part. */
    readonly slideRelationships: ReadonlyArray<PackageRelationship>;
    /** Parts only reachable through the slide (notes slide, media, charts, embeddings), sorted by name. */
    readonly parts: ReadonlyArray<SlideSnapshotPart>;
    /** Id of the section the slide belonged to, when the presentation had sections. */
    readonly sectionId?: string;
}

/**
 * Captures one slide.
 *
 * @param {OpcPackage} pkg - Package.
 * @param {Slide} slide - Slide of the presentation.
 * @param {string | undefined} sectionId - Section id of the slide.
 * @returns {SlideSnapshot} The snapshot.
 */
export function exportSlideSnapshotOf(pkg: OpcPackage, slide: Slide, sectionId: string | undefined): SlideSnapshot {
    const rels: Array<PackageRelationship> | undefined = pkg.partRelationships.get(slide.partName);
    const owned: string[] = collectOwnedParts(pkg, slide.partName, false);
    const parts: SlideSnapshotPart[] = [];
    for (let i: number = 0; i < owned.length; i++) {
        const name: string = arrayAt(owned, i);
        const part: { contentType: string; data: Uint8Array } = pkg.parts.get(name) as { contentType: string; data: Uint8Array };
        const partRels: Array<PackageRelationship> | undefined = pkg.partRelationships.get(name);
        parts.push({
            partName: name,
            contentType: part.contentType,
            data: part.data.slice(),
            relationships: partRels === undefined ? [] : partRels.map((rel: PackageRelationship): PackageRelationship => ({ ...rel }))
        });
    }
    return {
        slidePartName: slide.partName,
        slideId: slide.slideId,
        relationshipId: slide.relationshipId,
        layoutPartName: layoutOf(slide),
        slideXml: serializeXmlDocument(slide.getRoot()),
        slideRelationships: rels === undefined ? [] : rels.map((rel: PackageRelationship): PackageRelationship => ({ ...rel })),
        parts,
        ...(sectionId === undefined ? {} : { sectionId })
    };
}

/**
 * @param {Slide} slide - Slide.
 * @returns {string} Layout part URI (empty when the slide has none).
 */
function layoutOf(slide: Slide): string {
    const name: string | undefined = slide.getLayoutPartName();
    return name === undefined ? '' : name;
}

/**
 * Next free part name next to `partName` (digits before the extension are incremented).
 *
 * @param {string} partName - Wanted name.
 * @param {(name: string) => boolean} isTaken - Tells whether a name is in use.
 * @returns {string} A free name.
 */
export function freePartName(partName: string, isTaken: (name: string) => boolean): string {
    const match: RegExpExecArray | null = /^(.*?)(\d*)(\.[^./]+)?$/u.exec(partName);
    const stem: string = match === null ? partName : match[1];
    const extension: string = match === null || match[3] === undefined ? '' : match[3];
    let n: number = match === null || match[2] === '' ? 1 : Number(match[2]) + 1;
    for (;;) {
        const candidate: string = stem + String(n) + extension;
        if (!isTaken(candidate)) {
            return candidate;
        }
        n += 1;
        if (n > 1000000) {
            throw new PresentationError('model/invariant-violated', 'Cannot allocate a part name next to ' + partName);
        }
    }
}

/**
 * Media parts are immutable content that slides may share; every other owned part belongs to one slide and is copied.
 *
 * @param {string} contentType - Part content type.
 * @returns {boolean} `true` for image, audio and video parts.
 */
export function isMedia(contentType: string): boolean {
    return /^(image|audio|video)\//u.test(contentType);
}

/**
 * @param {Uint8Array} a - Bytes.
 * @param {Uint8Array} b - Bytes.
 * @returns {boolean} `true` when equal.
 */
export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
    if (a.byteLength !== b.byteLength) {
        return false;
    }
    for (let i: number = 0; i < a.byteLength; i++) {
        if (a[i] !== b[i]) {
            return false;
        }
    }
    return true;
}

/**
 * Re-targets relationships through a rename map and recomputes relative `Target` strings for renamed targets.
 *
 * @param {ReadonlyArray<PackageRelationship>} rels - Relationships of `source`.
 * @param {string} source - Source part URI (after renaming).
 * @param {Map<string, string>} renames - Old to new part URI.
 * @returns {PackageRelationship[]} Rewritten copy.
 */
function retarget(rels: ReadonlyArray<PackageRelationship>, source: string, renames: Map<string, string>): PackageRelationship[] {
    return rels.map((rel: PackageRelationship): PackageRelationship => {
        const target: string | undefined = rel.targetPartName;
        const renamed: string | undefined = target === undefined ? undefined : renames.get(target);
        if (renamed === undefined || renamed === target) {
            return { ...rel };
        }
        return { ...rel, target: relativeTarget(source, renamed), targetPartName: renamed };
    });
}

/**
 * Puts a snapshotted slide back into the presentation at `index`.
 *
 * @param {OpcPackage} pkg - Package.
 * @param {PresentationModel} model - Live model (slides array is mutated).
 * @param {SlideSnapshot} snapshot - Snapshot from {@link exportSlideSnapshotOf}.
 * @param {number} index - Insert position in `0..slides.length`.
 * @returns {Slide} The new model slide (not yet wired for mutation hooks).
 */
export function insertSlideSnapshotInto(pkg: OpcPackage, model: PresentationModel, snapshot: SlideSnapshot, index: number): Slide {
    if (!Number.isInteger(index) || index < 0 || index > model.slides.length) {
        throw new PresentationError('model/out-of-range',
                                    `Slide insert index ${String(index)} is out of range (length ${String(model.slides.length)}).`);
    }
    if (model.slides.length + 1 > pkg.limits.slideCount) {
        throw new PackageLimitError('slideCount', { partName: model.presentationPartName, actual: model.slides.length + 1 });
    }
    // Parse first: a malformed snapshot changes nothing.
    const reserved: Set<string> = new Set<string>();
    const isTaken: (name: string) => boolean = (name: string): boolean => pkg.parts.has(name) || reserved.has(name);
    const renames: Map<string, string> = new Map<string, string>();
    let slidePartName: string = snapshot.slidePartName;
    if (isTaken(slidePartName)) {
        slidePartName = allocateNextSlidePartName(pkg);
    }
    reserved.add(slidePartName);
    renames.set(snapshot.slidePartName, slidePartName);
    const created: SlideSnapshotPart[] = [];
    for (let i: number = 0; i < snapshot.parts.length; i++) {
        const part: SlideSnapshotPart = arrayAt(snapshot.parts, i);
        const existing: { data: Uint8Array } | undefined = pkg.parts.get(part.partName);
        if (existing !== undefined && isMedia(part.contentType) && sameBytes(existing.data, part.data)) {
            continue;
        }
        const name: string = existing === undefined && !reserved.has(part.partName) ? part.partName : freePartName(part.partName, isTaken);
        reserved.add(name);
        renames.set(part.partName, name);
        created.push(part);
    }
    if (pkg.parts.size + 1 + created.length > pkg.limits.entryCount) {
        throw new PackageLimitError('entryCount', { partName: slidePartName, actual: pkg.parts.size + 1 + created.length });
    }
    const slideRoot: OoxmlElement = parseXml(snapshot.slideXml, { limits: pkg.limits, partName: slidePartName });
    let layoutPartName: string = snapshot.layoutPartName;
    if (!model.layoutsByPartName.has(layoutPartName)) {
        layoutPartName = fallbackLayoutPartName(model);
    }
    let slideId: string = snapshot.slideId;
    for (let i: number = 0; i < model.slides.length; i++) {
        if (arrayAt(model.slides, i).slideId === slideId) {
            slideId = allocateNextSlideId(model.slides);
            break;
        }
    }
    const presentationRels: ReadonlyArray<PackageRelationship> = pkg.partRelationships.get(model.presentationPartName) || [];
    const relationshipId: string = presentationRels.some((rel: PackageRelationship): boolean => rel.id === snapshot.relationshipId)
        ? allocateNextRelationshipId(presentationRels) : snapshot.relationshipId;

    for (let i: number = 0; i < created.length; i++) {
        const part: SlideSnapshotPart = arrayAt(created, i);
        const name: string = renames.get(part.partName) as string;
        pkg.parts.set(name, { name, contentType: part.contentType, data: part.data.slice() });
        if (name.endsWith('.xml')) {
            pkg.contentTypes.overrides.set(name, part.contentType);
        }
        if (part.relationships.length > 0) {
            pkg.partRelationships.set(name, retarget(part.relationships, name, renames));
        }
    }
    const slideRels: PackageRelationship[] = retarget(snapshot.slideRelationships, slidePartName, renames);
    if (layoutPartName !== snapshot.layoutPartName) {
        for (let i: number = 0; i < slideRels.length; i++) {
            const rel: PackageRelationship = arrayAt(slideRels, i);
            if (rel.type === SLIDE_LAYOUT_REL_TYPE) {
                slideRels[i] = { ...rel, target: relativeTarget(slidePartName, layoutPartName), targetPartName: layoutPartName };
            }
        }
    }
    pkg.parts.set(slidePartName, { name: slidePartName, contentType: SLIDE_CONTENT_TYPE, data: new TextEncoder().encode(snapshot.slideXml) });
    pkg.contentTypes.overrides.set(slidePartName, SLIDE_CONTENT_TYPE);
    pkg.partRelationships.set(slidePartName, slideRels);
    addPresentationSlideRelationship(pkg, model, relationshipId, slidePartName);
    const slide: Slide = bindModelSlide(pkg, model, { partName: slidePartName, slideId, relationshipId, slideRoot, layoutPartName }, index);
    if (snapshot.sectionId === undefined || !model.sectionStore.assignToSectionId(slide, snapshot.sectionId)) {
        model.sectionStore.adoptNeighbourSection(slide, model.slides);
    }
    return slide;
}
