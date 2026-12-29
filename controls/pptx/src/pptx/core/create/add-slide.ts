/**
 * Appends a slide to an existing package / presentation model.
 */
import { allocateNextRelationshipId } from '../package/allocate-relationship-id';
import { arrayAt } from '../util/es5-compat';
import { SLIDE_CONTENT_TYPE, SLIDE_LAYOUT_CONTENT_TYPE, SLIDE_LAYOUT_REL_TYPE, SLIDE_MASTER_REL_TYPE,
    SLIDE_REL_TYPE } from '../package/constants';
import { OpcPackage } from '../package/package-model';
import { PackageRelationship } from '../package/relationships';
import { relativeTarget } from '../package/paths';
import { createPictureMediaAccess } from '../pictures/media-access';
import { OFFICE_REL_ATTR_NS, PML_NS, ST_SLIDE_ID_MAX_EXCLUSIVE, ST_SLIDE_ID_MIN } from '../presentation/constants';
import { PresentationModel } from '../presentation/load';
import { findDefaultTextStyle, findMasterTxStyles } from '../resolve/tx-styles';
import { InvalidPackageError, PackageLimitError } from '../security/errors';
import { asMutable, findChild, getAttr } from '../shapes/dom-utils';
import { Shape } from '../shapes/shape';
import { walkSlideShapeTree } from '../shapes/walk';
import { LayoutSlide } from '../slideimplementation/layoutslide';
import { MasterSlide } from '../slideimplementation/masterslide';
import { Slide } from '../slideimplementation/slide';
import { PresentationError } from '../errors';
import { loadMasterColorMap, parseSlideColorMapOverride, SlideColorMapOverride } from '../theme/load-color-map';
import { effectiveColorMap } from '../theme/resolve-color';
import { parseXml, serializeXml, OoxmlAttribute, OoxmlElement } from '../xml/index';
import { CREATE_LAYOUT_MASTER_REL_ID, defaultLayoutXmlForType } from './build-package';
import { slideLayoutPartName, slidePartName } from './part-names';
import { mergeSlide, resolvePasteOption } from './merge-slide';
import { PasteOption } from './paste-option';
import { DEFAULT_SLIDE_LAYOUT_TYPE, isSlideLayoutType, SlideLayoutTypeValue } from './slide-layout-type';
import { applyLayoutPlaceholdersToSlide } from './layout-slide-placeholders';
import { DEFAULT_SLIDE_LAYOUT_LIST_ID, buildSlideLayoutXml, buildSlideXml } from './templates';
import { ColorMapping } from '../theme/color-mapping';
import { PackagePart } from '../package/package-model';
import { MutableOoxmlElement } from '../shapes/dom-utils';
import { OoxmlText } from '../xml/dom';
const encoder: TextEncoder = new TextEncoder();
const decoder: TextDecoder = new TextDecoder('utf-8');
/**
 * Options for {@link SlideCollection.add}.
 */
export interface AddSlideOptions {
    /**
     * Predefined layout type (`ST_SlideLayoutType` token via {@link SlideLayoutType}).
     *
     * @remarks
     * When omitted, uses {@link DEFAULT_SLIDE_LAYOUT_TYPE} (`title`). The matching
     * layout part is reused when already present for the type; otherwise a new
     * `slideLayout{n}.xml` is allocated and wired to the first slide master
     * (master rel + `p:sldLayoutIdLst` + content type + layout→master rel).
     *
     * The new slide receives one placeholder shape for each non-footer
     * placeholder on that layout (`p:ph` type and idx copied from the layout
     * part). Blank layouts have only the date/footer/slide-number triple, so
     * a blank slide stays empty. Placeholder geometry is inherited from the
     * layout and is not written onto the slide.
     *
     * Citation: ECMA-376-1 §19.7.15; Transitional `pml.xsd` `ST_SlideLayoutType`.
     */
    readonly layout?: SlideLayoutTypeValue;
    /**
     * Zero-based position of the new slide in `p:sldIdLst`.
     *
     * @remarks
     * When omitted the slide is appended. `0` inserts before the first slide and `slides.length` appends.
     * Existing slide ids and part names are never changed. When the presentation has sections the new slide
     * joins the section of the slide before it (the following one when inserted first).
     *
     * @throws {Error} With code `model/out-of-range` when not an integer in `0..slides.length`.
     */
    readonly index?: number;
    /**
     * Slide master whose layout family the new slide uses (PowerPoint's New Slide gallery shows the layouts of
     * the master of the current slide).
     *
     * @remarks
     * Pass `slide.layout.master` of the slide the new one follows, or an entry of `presentation.slideMasters`.
     * The layout of {@link AddSlideOptions.layout} is looked up among the layouts of **this** master only and
     * created on it when missing. When omitted the first existing layout of that type in any master is reused,
     * otherwise one is created on the first master (previous behaviour).
     *
     * @throws {Error} With code `model/invalid-argument` when the master is not part of this presentation.
     */
    readonly master?: MasterSlide;
    /**
     * Existing slide to import, usually a copy from {@link Slide.clone} of a slide of another presentation.
     *
     * @remarks
     * When set, the slide, its pictures, charts, notes and hyperlinks are copied into this presentation as a new slide
     * and {@link AddSlideOptions.layout} is ignored. {@link AddSlideOptions.index} sets the position;
     * {@link AddSlideOptions.master} only names the master searched first for a matching layout when the paste option is
     * {@link PasteOption.UseDestinationTheme}. A slide that is already part of this presentation is rejected (clone it
     * first). `slides.add(slide)` is the same as `slides.add({ slide })`.
     *
     * @throws {Error} With code `model/invalid-argument` when the slide is already in this presentation.
     * @example
     * ```ts
     * const copy = source.slides[0].clone();
     * destination.slides.add({ slide: copy, pasteOption: PasteOption.UseDestinationTheme });
     * ```
     */
    readonly slide?: Slide;
    /**
     * Whether an imported {@link AddSlideOptions.slide} takes the destination theme or keeps its source formatting.
     *
     * @remarks
     * Defaults to {@link PasteOption.UseDestinationTheme}. Ignored when `slide` is omitted.
     *
     * @throws {Error} With code `model/invalid-argument` when the value is not a {@link PasteOption} member.
     * @example
     * ```ts
     * destination.slides.add({ slide: copy, pasteOption: PasteOption.SourceFormatting });
     * ```
     */
    readonly pasteOption?: PasteOption;
}
/**
 * Allocates a new slide at the end of `p:sldIdLst` / model order, or at {@link AddSlideOptions.index}.
 *
 * @throws {Error} When `slideCount` would be exceeded.
 * @throws {Error} When ST_SlideId space is exhausted or the package lacks a usable slide master for layout allocation.
 * @throws {TypeError} When `options.layout` is not a public {@link SlideLayoutType} token.
 * @remarks - New `ST_SlideId` = max(existing, 255) + 1, must stay < 2147483648. - Existing slide `@id` values and part names are never
 * changed. - Order is append-only on the model list (flush writes `sldIdLst`). - Layout parts / master list ids already present are never
 * renumbered or renamed.
 * @param {OpcPackage} pkg - Mutable package owned by the document.
 * @param {PresentationModel} model - Live presentation model (slides array is mutated).
 * @param {AddSlideOptions} options - Optional {@link AddSlideOptions.layout} selection.
 * @returns {Slide} The new {@link Slide}.
 */
export function addSlideToPresentation(pkg: OpcPackage, model: PresentationModel, options: AddSlideOptions | Slide = {}): Slide {
    if (options instanceof Slide) {
        return mergeSlide(pkg, model, options, {});
    }
    if (options.slide !== undefined) {
        resolvePasteOption(options.pasteOption);
        return mergeSlide(pkg, model, options.slide, { pasteOption: options.pasteOption, index: options.index, master: options.master });
    }
    const layoutType: SlideLayoutTypeValue = resolveLayoutType(options.layout);
    const insertIndex: number = resolveInsertIndex(model, options.index);
    const master: MasterSlide | undefined = resolveMaster(model, options.master);
    const nextCount: number = model.slides.length + 1;
    if (nextCount > pkg.limits.slideCount) {
        throw new PackageLimitError('slideCount', {
            partName: model.presentationPartName,
            actual: nextCount
        });
    }
    const slideId: string = allocateNextSlideId(model.slides);
    const partName: string = allocateNextSlidePartName(pkg);
    const relationshipId: string = allocateNextRelationshipId(((function (): PackageRelationship[] {
        const __rels: Array<PackageRelationship> | undefined = pkg.partRelationships.get(model.presentationPartName);
        return __rels != null ? __rels : [];
    })()));
    const layoutPartName: string = ensureLayoutPartForType(pkg, model, layoutType, master);
    const slideXml: string = buildSlideXml();
    pkg.contentTypes.overrides.set(partName, SLIDE_CONTENT_TYPE);
    const slideRels: PackageRelationship[] = [
        {
            id: 'rId1',
            type: SLIDE_LAYOUT_REL_TYPE,
            target: relativeTarget(partName, layoutPartName),
            targetMode: 'Internal',
            targetPartName: layoutPartName
        }
    ];
    pkg.partRelationships.set(partName, slideRels);
    addPresentationSlideRelationship(pkg, model, relationshipId, partName);
    const slideRoot: OoxmlElement = parseXml(slideXml, { limits: pkg.limits, partName });
    const layoutSlide: LayoutSlide = model.layoutsByPartName.get(layoutPartName);
    const layoutPh: ReadonlyArray<Shape> | undefined = layoutSlide == null
        ? undefined
        : layoutSlide.placeholderShapes;
    const layoutPlaceholderShapes: ReadonlyArray<Shape> = (layoutPh !== null && layoutPh !== undefined
        ? layoutPh
        : loadLayoutPlaceholderShapes(pkg, layoutPartName));
    applyLayoutPlaceholdersToSlide(slideRoot, layoutPlaceholderShapes);
    pkg.parts.set(partName, {
        name: partName,
        contentType: SLIDE_CONTENT_TYPE,
        data: encoder.encode(serializeXml(slideRoot))
    });
    const slide: Slide = bindModelSlide(pkg, model, { partName, slideId, relationshipId, slideRoot, layoutPartName }, insertIndex);
    if (options.index !== undefined) {
        model.sectionStore.adoptNeighbourSection(slide, model.slides);
    }
    return slide;
}
/**
 * Layout used when an imported slide has no layout of its own.
 *
 * @param {PresentationModel} model - Destination model.
 * @returns {string} Layout part name.
 */
export function fallbackLayoutPartName(model: PresentationModel): string {
    const first: Slide = arrayAt(model.slides, 0);
    const firstLayout: string | undefined = first === undefined ? undefined : first.getLayoutPartName();
    if (firstLayout !== undefined && model.layoutsByPartName.has(firstLayout)) {
        return firstLayout;
    }
    const names: string[] = [];
    model.layoutsByPartName.forEach(function (_layout: LayoutSlide, name: string): void {
        names.push(name);
    });
    if (names.length === 0) {
        throw new PresentationError('model/invalid-argument', 'Presentation has no slide layout to host an imported slide.');
    }
    return arrayAt(names, 0);
}

/**
 *
 * @param {string | undefined} layout - The layout value.
 * @returns {SlideLayoutTypeValue} The result.
 */
function resolveLayoutType(layout: string | undefined): SlideLayoutTypeValue {
    if (layout === undefined) {
        return DEFAULT_SLIDE_LAYOUT_TYPE;
    }
    if (!isSlideLayoutType(layout)) {
        throw new TypeError(`Invalid slide layout type "${layout}". Use SlideLayoutType.* tokens (ST_SlideLayoutType).`);
    }
    return layout;
}
/**
 * Validates {@link AddSlideOptions.index}.
 *
 * @param {PresentationModel} model - Live model.
 * @param {number | undefined} index - Requested position.
 * @returns {number} Resolved position (`slides.length` when omitted).
 */
export function resolveInsertIndex(model: PresentationModel, index: number | undefined): number {
    if (index === undefined) {
        return model.slides.length;
    }
    if (!Number.isInteger(index) || index < 0 || index > model.slides.length) {
        throw new PresentationError('model/out-of-range',
                                    `Slide insert index ${String(index)} is out of range (length ${String(model.slides.length)}).`);
    }
    return index;
}

/**
 * Validates {@link AddSlideOptions.master}.
 *
 * @param {PresentationModel} model - Live model.
 * @param {MasterSlide | undefined} master - Requested master.
 * @returns {MasterSlide | undefined} The master, when one was requested.
 */
export function resolveMaster(model: PresentationModel, master: MasterSlide | undefined): MasterSlide | undefined {
    if (master === undefined) {
        return undefined;
    }
    if (model.masters.indexOf(master) < 0) {
        throw new PresentationError('model/invalid-argument', 'Slide master is not part of this presentation.');
    }
    return master;
}

/**
 * Appends the presentation to slide relationship row.
 *
 * @param {OpcPackage} pkg - Package.
 * @param {PresentationModel} model - Live model.
 * @param {string} relationshipId - Relationship id.
 * @param {string} partName - Slide part name.
 * @returns {void} Nothing.
 */
export function addPresentationSlideRelationship(pkg: OpcPackage, model: PresentationModel, relationshipId: string, partName: string): void {
    const existing: Array<PackageRelationship> | undefined = pkg.partRelationships.get(model.presentationPartName);
    const rels: PackageRelationship[] = existing !== undefined ? existing.slice() : [];
    rels.push({
        id: relationshipId,
        type: SLIDE_REL_TYPE,
        target: relativeTarget(model.presentationPartName, partName),
        targetMode: 'Internal',
        targetPartName: partName
    });
    pkg.partRelationships.set(model.presentationPartName, rels);
}

/** Identity of a slide whose package parts are already stored. */
export interface BoundSlideArgs {
    readonly partName: string;
    readonly slideId: string;
    readonly relationshipId: string;
    readonly slideRoot: OoxmlElement;
    readonly layoutPartName: string;
}

/**
 * Builds the model {@link Slide} for a slide part that is already in the package and puts it into
 * `model.slides` at `index`. Colour map, master placeholders and text styles come from the master of the
 * slide's own layout (the first master when the layout is unknown).
 *
 * @param {OpcPackage} pkg - Package.
 * @param {PresentationModel} model - Live model (slides array is mutated).
 * @param {BoundSlideArgs} args - Slide identity and parsed root.
 * @param {number} index - Position in `model.slides`.
 * @returns {Slide} The new model slide.
 */
export function bindModelSlide(pkg: OpcPackage, model: PresentationModel, args: BoundSlideArgs, index: number): Slide {
    const layoutSlide: LayoutSlide | undefined = model.layoutsByPartName.get(args.layoutPartName);
    const layoutMaster: MasterSlide | undefined = layoutSlide == null ? undefined : layoutSlide.master;
    const masterColorMap: ColorMapping = layoutMaster !== undefined ? layoutMaster.colorMap : loadMasterColorMap(pkg);
    const layoutOverride: ColorMapping = layoutSlide == null ? undefined : layoutSlide.colorMapOverride;
    const slideOverride: SlideColorMapOverride = parseSlideColorMapOverride(args.slideRoot, args.partName);
    const baseMap: ColorMapping = (layoutOverride !== null && layoutOverride !== undefined ? layoutOverride : masterColorMap);
    const slideMap: ColorMapping = baseMap === undefined ? undefined : effectiveColorMap(baseMap, slideOverride);
    const masterPlaceholders: MasterPlaceholderData | undefined = layoutMaster !== undefined
        ? { shapes: layoutMaster.placeholderShapes, txStyles: layoutMaster.txStyles }
        : loadMasterPlaceholderData(pkg);
    const layoutPlaceholderShapes: ReadonlyArray<Shape> = layoutSlide == null
        ? loadLayoutPlaceholderShapes(pkg, args.layoutPartName)
        : layoutSlide.placeholderShapes;
    const slide: Slide = new Slide({
        partName: args.partName,
        slideId: args.slideId,
        relationshipId: args.relationshipId,
        root: args.slideRoot,
        limits: pkg.limits,
        layoutPartName: args.layoutPartName,
        ...(slideMap === undefined ? {} : { effectiveColorMap: slideMap })
    });
    slide.attachPlaceholderIndexes(layoutPlaceholderShapes, masterPlaceholders == null ? undefined : masterPlaceholders.shapes);
    slide.attachInheritanceSources({
        masterTxStyles: masterPlaceholders == null ? undefined : masterPlaceholders.txStyles,
        defaultTextStyle: findDefaultTextStyle(model.root)
    });
    slide.attachMediaAccess(createPictureMediaAccess(pkg, args.partName));
    slide.attachLayoutMap(model.layoutsByPartName as Map<string, LayoutSlide>);
    slide.attachPartRelationships(((function (): PackageRelationship[] {
        const __rels: Array<PackageRelationship> | undefined = pkg.partRelationships.get(args.partName);
        return __rels != null ? __rels : [];
    })()));
    model.slides.splice(index, 0, slide);
    return slide;
}

/**
 * Returns the layout part URI for `layoutType`, creating package + model entries
 * on first use.
 *
 * @param {OpcPackage} pkg - The pkg value.
 * @param {PresentationModel} model - The model value.
 * @param {SlideLayoutTypeValue} layoutType - The layoutType value.
 * @returns {string} The result.
 */
function ensureLayoutPartForType(pkg: OpcPackage, model: PresentationModel, layoutType: SlideLayoutTypeValue,
                                 master?: MasterSlide): string {
    // Create packages ship all eleven layouts from defaultContent.zip; reuse by type.
    const existing: string | undefined = master === undefined
        ? findLayoutPartByType(model, layoutType)
        : findLayoutPartInMaster(master, layoutType);
    if (existing !== undefined) {
        return existing;
    }
    return allocateAndRegisterLayout(pkg, model, layoutType, master);
}
/**
 * First layout of `layoutType` among the layouts of one master.
 *
 * @param {MasterSlide} master - Slide master.
 * @param {SlideLayoutTypeValue} layoutType - Layout type token.
 * @returns {string | undefined} Layout part name.
 */
function findLayoutPartInMaster(master: MasterSlide, layoutType: SlideLayoutTypeValue): string | undefined {
    const layouts: ReadonlyArray<LayoutSlide> = master.layouts;
    for (let i: number = 0; i < layouts.length; i++) {
        const layout: LayoutSlide = arrayAt(layouts, i);
        if (layout.type === layoutType) {
            return layout.partName;
        }
    }
    return undefined;
}
/**
 *
 * @param {PresentationModel} model - The model value.
 * @param {SlideLayoutTypeValue} layoutType - The layoutType value.
 * @returns {string | undefined} The result.
 */
function findLayoutPartByType(model: PresentationModel, layoutType: SlideLayoutTypeValue): string | undefined {
    const entries: Array<[string, LayoutSlide]> = Array.from(model.layoutsByPartName.entries());
    for (let i: number = 0; i < entries.length; i++) {
        const partName: string = arrayAt(entries, i)[0];
        const layout: LayoutSlide = arrayAt(entries, i)[1];
        if (layout.type === layoutType) {
            return partName;
        }
    }
    return undefined;
}
/**
 * Markup for a layout that has to be created: a copy of the same-type layout of another master (keeps a template's own
 * design), else the Office default layout of that type, else the bare footer-only template.
 *
 * @param {OpcPackage} pkg - Package.
 * @param {PresentationModel} model - Live model.
 * @param {SlideLayoutTypeValue} layoutType - Layout type token.
 * @returns {string} Layout XML.
 */
function layoutMarkupForNewLayout(pkg: OpcPackage, model: PresentationModel, layoutType: SlideLayoutTypeValue): string {
    const sibling: string | undefined = findLayoutPartByType(model, layoutType);
    const siblingLayout: LayoutSlide | undefined = sibling === undefined ? undefined : model.layoutsByPartName.get(sibling);
    if (siblingLayout !== undefined) {
        return serializeXml(siblingLayout.getRoot());
    }
    const bundled: string | undefined = defaultLayoutXmlForType(layoutType, { limits: pkg.limits });
    return bundled !== undefined ? bundled : buildSlideLayoutXml(layoutType);
}
/**
 *
 * @param {OpcPackage} pkg - The pkg value.
 * @param {PresentationModel} model - The model value.
 * @param {SlideLayoutTypeValue} layoutType - The layoutType value.
 * @returns {string} The result.
 */
function allocateAndRegisterLayout(pkg: OpcPackage, model: PresentationModel, layoutType: SlideLayoutTypeValue,
                                   requestedMaster?: MasterSlide): string {
    const master: MasterSlide = requestedMaster !== undefined ? requestedMaster : model.masters[0];
    if (master === undefined) {
        throw new InvalidPackageError('Cannot allocate slide layout: presentation has no slide master',
                                      { partName: model.presentationPartName });
    }
    const layoutPartName: string = allocateNextLayoutPartName(pkg);
    const layoutXml: string = layoutMarkupForNewLayout(pkg, model, layoutType);
    pkg.parts.set(layoutPartName, {
        name: layoutPartName,
        contentType: SLIDE_LAYOUT_CONTENT_TYPE,
        data: encoder.encode(layoutXml)
    });
    pkg.contentTypes.overrides.set(layoutPartName, SLIDE_LAYOUT_CONTENT_TYPE);
    // layout → master (required by LayoutSlide load rules).
    pkg.partRelationships.set(layoutPartName, [
        {
            id: CREATE_LAYOUT_MASTER_REL_ID,
            type: SLIDE_MASTER_REL_TYPE,
            target: master.partName,
            targetMode: 'Internal',
            targetPartName: master.partName
        }
    ]);
    const masterRels: Array<PackageRelationship> = [...(((function (): PackageRelationship[] {
        const __rels: Array<PackageRelationship> | undefined = pkg.partRelationships.get(master.partName);
        return __rels != null ? __rels : [];
    })()))];
    const masterLayoutRelId: string = allocateNextRelationshipId(masterRels);
    masterRels.push({
        id: masterLayoutRelId,
        type: SLIDE_LAYOUT_REL_TYPE,
        target: layoutPartName,
        targetMode: 'Internal',
        targetPartName: layoutPartName
    });
    pkg.partRelationships.set(master.partName, masterRels);
    const layoutListId: string = allocateNextLayoutListId(pkg, master.partName);
    appendMasterLayoutIdEntry(pkg, model, master, layoutListId, masterLayoutRelId);
    const layout: LayoutSlide = buildLayoutSlideForCreate(pkg, layoutPartName, master);
    (model.layoutsByPartName as Map<string, LayoutSlide>).set(layoutPartName, layout);
    master._addLayout(layout);
    return layoutPartName;
}
/**
 *
 * @param {OpcPackage} pkg - The pkg value.
 * @returns {string} The result.
 */
function allocateNextLayoutPartName(pkg: OpcPackage): string {
    let n: number = 1;
    for (;;) {
        const name: string = slideLayoutPartName(n);
        if (!pkg.parts.has(name)) {
            return name;
        }
        n += 1;
        if (n > 1000000) {
            throw new InvalidPackageError('Cannot allocate slide layout part name: exhausted search', {});
        }
    }
}
/**
 * Next `ST_SlideLayoutId`: max(existing list ids, 2147483647) + 1.
 * Citation: Transitional `pml.xsd` `ST_SlideLayoutId` minInclusive 2147483648.
 *
 * @param {OpcPackage} pkg - The pkg value.
 * @param {string} masterPartName - The masterPartName value.
 * @returns {string} The result.
 */
function allocateNextLayoutListId(pkg: OpcPackage, masterPartName: string): string {
    const part: PackagePart = pkg.parts.get(masterPartName);
    if (part === undefined) {
        throw new InvalidPackageError(`Slide master "${masterPartName}" is not present in the package`, { partName: masterPartName });
    }
    const root: OoxmlElement = parseXml(decoder.decode(part.data), {
        limits: pkg.limits,
        partName: masterPartName
    });
    let maxId: number = Number(DEFAULT_SLIDE_LAYOUT_LIST_ID) - 1;
    const list: OoxmlElement = findChild(root, PML_NS, 'sldLayoutIdLst');
    if (list !== undefined) {
        for (let i: number = 0; i < list.children.length; i++) {
            const child: OoxmlElement | OoxmlText = arrayAt(list.children, i);
            if (child.kind !== 'element' || child.localName !== 'sldLayoutId') {
                continue;
            }
            const id: string = getAttr(child, '', 'id');
            if (id === undefined || !/^\d+$/u.test(id)) {
                continue;
            }
            const n: number = Number(id);
            if (Number.isSafeInteger(n) && n > maxId) {
                maxId = n;
            }

        }
    }
    const next: number = maxId + 1;
    if (next < Number(DEFAULT_SLIDE_LAYOUT_LIST_ID)) {
        throw new InvalidPackageError(`Cannot allocate ST_SlideLayoutId: next value ${String(next)} is below minInclusive ${DEFAULT_SLIDE_LAYOUT_LIST_ID}`, { partName: masterPartName });
    }
    return String(next);
}
/**
 * Appends `p:sldLayoutId` to the master part XML and keeps the live
 * {@link MasterSlide} root in sync (flush serializes that root).
 *
 * @param {OpcPackage} pkg - The pkg value.
 * @param {PresentationModel} model - The model value.
 * @param {MasterSlide} master - The master value.
 * @param {string} layoutListId - The layoutListId value.
 * @param {string} layoutRelId - The layoutRelId value.
 * @returns {void} Nothing.
 */
function appendMasterLayoutIdEntry(pkg: OpcPackage, model: PresentationModel, master: MasterSlide, layoutListId: string,
                                   layoutRelId: string): void {
    const masterPartName: string = master.partName;
    const part: PackagePart = pkg.parts.get(masterPartName);
    if (part === undefined) {
        throw new InvalidPackageError(`Slide master "${masterPartName}" is not present in the package`, { partName: masterPartName });
    }
    // Prefer the live model root so prior shape adds are not discarded.
    const live: MasterSlide = model.masters.find((m: MasterSlide) => m.partName === masterPartName);
    const root: OoxmlElement = live !== undefined
        ? live.getRoot()
        : parseXml(decoder.decode(part.data), {
            limits: pkg.limits,
            partName: masterPartName
        });
    const mutableRoot: MutableOoxmlElement = asMutable(root);
    let list: OoxmlElement = findChild(root, PML_NS, 'sldLayoutIdLst');
    if (list === undefined) {
        list = {
            kind: 'element' as 'element',
            localName: 'sldLayoutIdLst',
            namespaceUri: PML_NS,
            prefixHint: 'p',
            attributes: [],
            children: []
        };
        // Insert after clrMap when present; else append.
        const clrMapIndex: number = mutableRoot.children.findIndex((c: OoxmlElement | OoxmlText) => c.kind === 'element' &&
            c.namespaceUri === PML_NS && c.localName === 'clrMap');
        if (clrMapIndex >= 0) {
            mutableRoot.children.splice(clrMapIndex + 1, 0, list);
        }
        else {
            mutableRoot.children.push(list);
        }
    }
    const mutableList: MutableOoxmlElement = asMutable(list);
    const entryAttributes: OoxmlAttribute[] = [
        { namespaceUri: '', localName: 'id', value: layoutListId },
        { namespaceUri: OFFICE_REL_ATTR_NS, localName: 'id', value: layoutRelId, prefix: 'r' }
    ];
    mutableList.children.push({
        kind: 'element' as 'element',
        localName: 'sldLayoutId',
        namespaceUri: PML_NS,
        prefixHint: 'p',
        attributes: entryAttributes,
        children: []
    });
    // Package bytes stay current for allocateNextLayoutListId re-reads; flush
    // will re-serialize the live root (including this list entry).
    pkg.parts.set(masterPartName, {
        ...part,
        data: encoder.encode(serializeXml(root))
    });
    if (live !== undefined && live.getRoot() !== root) {
        live.replaceRoot(root);
    }
}
/**
 * Minimal LayoutSlide construction mirroring load `buildLayoutSlide` for create path.
 *
 * @param {OpcPackage} pkg - The pkg value.
 * @param {string} layoutPartName - The layoutPartName value.
 * @param {MasterSlide} master - The master value.
 * @returns {LayoutSlide} The result.
 */
export function buildLayoutSlideForCreate(pkg: OpcPackage, layoutPartName: string, master: MasterSlide): LayoutSlide {
    const part: PackagePart = pkg.parts.get(layoutPartName);
    if (part === undefined) {
        throw new InvalidPackageError(`Relationship target "${layoutPartName}" is not present in the package`,
                                      { partName: layoutPartName });
    }
    const root: OoxmlElement = parseXml(decoder.decode(part.data), {
        limits: pkg.limits,
        partName: layoutPartName
    });
    if (root.localName !== 'sldLayout' || root.namespaceUri !== PML_NS) {
        throw new InvalidPackageError('Part root must be p:sldLayout in the PresentationML namespace', {
            partName: layoutPartName
        });
    }
    const layoutRels: Array<PackageRelationship> = ((function (): PackageRelationship[] {
        const __rels: Array<PackageRelationship> | undefined = pkg.partRelationships.get(layoutPartName);
        return __rels != null ? __rels : [];
    })());
    const hasMasterRel: boolean = layoutRels.some((r: PackageRelationship) => r.type === SLIDE_MASTER_REL_TYPE &&
        r.targetMode === 'Internal' &&
        r.targetPartName !== undefined);
    if (!hasMasterRel) {
        throw new InvalidPackageError(`Slide layout "${layoutPartName}" has no Internal slideMaster relationship`,
                                      { partName: layoutPartName });
    }
    const layoutType: string = getAttr(root, '', 'type');
    const showMasterSpAttr: string = getAttr(root, '', 'showMasterSp');
    const showMasterShapes: boolean = showMasterSpAttr === undefined || showMasterSpAttr !== '0';
    const cSld: OoxmlElement = findChild(root, PML_NS, 'cSld');
    const layoutName: string = cSld !== undefined ? getAttr(cSld, '', 'name') : undefined;
    const rawClrMapOvr: SlideColorMapOverride = parseSlideColorMapOverride(root, layoutPartName);
    const colorMapOverride: ColorMapping = rawClrMapOvr === undefined || rawClrMapOvr === 'master' ? undefined : rawClrMapOvr;
    const placeholderShapes: Array<Shape> = walkSlideShapeTree(root, pkg.limits, layoutPartName);
    const layout: LayoutSlide = new LayoutSlide({
        partName: layoutPartName,
        type: layoutType,
        name: layoutName,
        showMasterShapes,
        colorMapOverride,
        placeholderShapes,
        master,
        root,
        limits: pkg.limits
    });
    layout.attachMediaAccess(createPictureMediaAccess(pkg, layoutPartName));
    return layout;
}
/**
 * Next `ST_SlideId` string: max(existing numeric ids, 255) + 1.
 *
 * Citation: `docs/specs/013-create-skeleton.md` ID allocators; `pml.xsd` ST_SlideId.
 *
 * @param {*} slides - The slides value.
 * @returns {string} The result.
 */
export function allocateNextSlideId(slides: ReadonlyArray<Slide>): string {
    let maxId: number = ST_SLIDE_ID_MIN - 1;
    for (let i: number = 0; i < slides.length; i++) {
        const s: Slide = arrayAt(slides, i);
        if (!/^\d+$/u.test(s.slideId)) {
            continue;
        }
        const n: number = Number(s.slideId);
        if (Number.isSafeInteger(n) && n > maxId) {
            maxId = n;
        }

    }
    const next: number = maxId + 1;
    if (next < ST_SLIDE_ID_MIN || next >= ST_SLIDE_ID_MAX_EXCLUSIVE) {
        throw new InvalidPackageError(`Cannot allocate ST_SlideId: next value ${String(next)} is outside [${String(ST_SLIDE_ID_MIN)},
            ${String(ST_SLIDE_ID_MAX_EXCLUSIVE)})`, {});
    }
    return String(next);
}
/**
 *
 * @param {OpcPackage} pkg - The pkg value.
 * @returns {string} The result.
 */
export function allocateNextSlidePartName(pkg: OpcPackage): string {
    let n: number = 1;
    for (;;) {
        const name: string = slidePartName(n);
        if (!pkg.parts.has(name)) {
            return name;
        }
        n += 1;
        if (n > 1000000) {
            throw new InvalidPackageError('Cannot allocate slide part name: exhausted search', {});
        }
    }
}
interface MasterPlaceholderData {
    readonly shapes: ReadonlyArray<Shape>;
    readonly txStyles: OoxmlElement | undefined;
}
/**
 *
 * @param {OpcPackage} pkg - The pkg value.
 * @returns {MasterPlaceholderData | undefined} The result.
 */
function loadMasterPlaceholderData(pkg: OpcPackage): MasterPlaceholderData | undefined {
    const presentationRels: Array<PackageRelationship> = ((function (): PackageRelationship[] {
        const __rels: Array<PackageRelationship> | undefined = pkg.partRelationships.get(pkg.presentationPartName);
        return __rels != null ? __rels : [];
    })());
    for (let i: number = 0; i < presentationRels.length; i++) {
        const rel: PackageRelationship = arrayAt(presentationRels, i);
        if (rel.type !== SLIDE_MASTER_REL_TYPE ||
            rel.targetMode !== 'Internal' ||
            rel.targetPartName === undefined) {
            continue;
        }
        const walked: { readonly root: OoxmlElement; readonly shapes: ReadonlyArray<Shape>; } = walkPlaceholderPart(pkg, rel.targetPartName,
                                                                                                                    'sldMaster');
        return {
            shapes: walked.shapes,
            txStyles: findMasterTxStyles(walked.root)
        };

    }
    return undefined;
}
/**
 *
 * @param {OpcPackage} pkg - The pkg value.
 * @param {string} slidePartNameForRels - The slidePartNameForRels value.
 * @returns {*} The result.
 */
function loadLayoutPlaceholderShapes(pkg: OpcPackage, slidePartNameForRels: string): ReadonlyArray<Shape> | undefined {
    const slideRels: Array<PackageRelationship> = ((function (): PackageRelationship[] {
        const __rels: Array<PackageRelationship> | undefined = pkg.partRelationships.get(slidePartNameForRels);
        return __rels != null ? __rels : [];
    })());
    for (let i: number = 0; i < slideRels.length; i++) {
        const rel: PackageRelationship = arrayAt(slideRels, i);
        if (rel.type !== SLIDE_LAYOUT_REL_TYPE ||
            rel.targetMode !== 'Internal' ||
            rel.targetPartName === undefined) {
            continue;
        }
        return walkPlaceholderPart(pkg, rel.targetPartName, 'sldLayout').shapes;

    }
    return undefined;
}
/**
 *
 * @param {OpcPackage} pkg - The pkg value.
 * @param {string} partName - The partName value.
 * @param {*} expectedRootLocalName - The expectedRootLocalName value.
 * @returns {*} The result.
 */
function walkPlaceholderPart(pkg: OpcPackage, partName: string, expectedRootLocalName: 'sldLayout' | 'sldMaster'): {
    readonly root: OoxmlElement;
    readonly shapes: ReadonlyArray<Shape>;
} {
    const part: PackagePart = pkg.parts.get(partName);
    if (part === undefined) {
        throw new InvalidPackageError(`Relationship target "${partName}" is not present in the package`, { partName });
    }
    const text: string = decoder.decode(part.data);
    const root: OoxmlElement = parseXml(text, { limits: pkg.limits, partName });
    if (root.localName !== expectedRootLocalName || root.namespaceUri !== PML_NS) {
        throw new InvalidPackageError(`Part root must be p:${expectedRootLocalName} in the PresentationML namespace`, { partName });
    }
    return {
        root,
        shapes: walkSlideShapeTree(root, pkg.limits, partName)
    };
}
