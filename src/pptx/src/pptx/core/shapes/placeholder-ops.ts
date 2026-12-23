/**
 * Placeholder operations that need the layout/master chain: effective bounds, transform override and reset, prompt text and
 * PowerPoint's "first Delete" (replace a filled placeholder with a fresh empty one).
 *
 * Citation: Transitional `pml.xsd` `CT_Placeholder` (`@type`, `@idx`, `@hasCustomPrompt`), `CT_Shape`; `dml-main.xsd`
 * `CT_Transform2D`, `CT_GroupTransform2D`. Behaviour of Delete inspected on a temporary presentation through PowerPoint COM
 * (`CommandBars.ExecuteMso("Clear")`), see `docs/ooxml-mapping/placeholder-transform-and-delete.md`.
 *
 * @packageDocumentation
 */
import { PML_NS } from '../presentation/constants';
import { DirectTransform, findShapeXfrm, readShapeXfrm } from '../resolve/read-xfrm';
import { InvalidPackageError } from '../security/errors';
import { SecurityLimits } from '../security/limits';
import { PictureMediaAccess } from '../pictures/media-access';
import { getGradientDrawingNamespace } from '../theme/read-gradient';
import { EMU_PER_POINT } from '../util/length-units';
import { OoxmlAttribute, OoxmlElement, OoxmlText } from '../xml/index';
import { findSpTree } from './add-text-box';
import { buildCreationIdExtLst, creationIdGuid } from './creation-id';
import { DML_NS } from './constants';
import { asMutable, findChild, getAttr } from './dom-utils';
import { allocateNextDrawingElementId } from './drawing-element-id';
import { ShapeTransformError } from './errors';
import { removeShapeFromSlide } from './remove-shape';
import { Shape } from './shape';

/** Layer that supplied an effective value. */
export type BoundsSource = 'direct' | 'layout' | 'master';

/**
 * Effective position and size of a shape in **points**, in slide coordinates.
 *
 * @remarks A resolved view; never write it back as direct values (use `Slide.materializeTransform`).
 */
export interface ResolvedBounds {
    /** Left edge in points. */
    readonly x: number;
    /** Top edge in points. */
    readonly y: number;
    /** Width in points. */
    readonly width: number;
    /** Height in points. */
    readonly height: number;
    /** Clockwise rotation in degrees when the supplying transform has one. */
    readonly rotation?: number;
    /** Whether the supplying transform flips horizontally. */
    readonly flipHorizontal?: boolean;
    /** Whether the supplying transform flips vertically. */
    readonly flipVertical?: boolean;
    /** Layer that supplied the box: the shape itself, its layout placeholder or its master placeholder. */
    readonly source: BoundsSource;
}

/** Prompt text an empty placeholder shows in edit view. */
export interface PlaceholderPrompt {
    /** Prompt text; paragraphs are separated by a line feed. */
    readonly text: string;
    /** `layout` or `master` for an authored custom prompt, `default` for PowerPoint's built-in (English) text. */
    readonly source: 'layout' | 'master' | 'default';
    /** Whether the prompt is authored (`hasCustomPrompt`) rather than built in. */
    readonly isCustom: boolean;
    /** Placeholder type after XSD defaults. */
    readonly type: string;
    /** Placeholder index after XSD defaults. */
    readonly idx: number;
}

const DEFAULT_PROMPTS: { [type: string]: string } = {
    title: 'Click to add title',
    ctrTitle: 'Click to add title',
    subTitle: 'Click to add subtitle',
    body: 'Click to add text',
    obj: 'Click to add text',
    chart: 'Click icon to add chart',
    tbl: 'Click icon to add table',
    clipArt: 'Click icon to add clip art',
    dgm: 'Click icon to add SmartArt graphic',
    media: 'Click icon to add media',
    pic: 'Click icon to add picture'
};

/**
 * @param {DirectTransform | undefined} t - Direct transform.
 * @returns {boolean} Whether it carries a complete off and ext.
 */
function hasBox(t: DirectTransform | undefined): t is DirectTransform {
    return t !== undefined && t.x !== undefined && t.y !== undefined && t.cx !== undefined && t.cy !== undefined;
}

/**
 * Effective bounds of a shape in points.
 *
 * @internal
 * @param {Shape} shape - Slide shape.
 * @param {Shape | undefined} layoutShape - Matching layout placeholder.
 * @param {Shape | undefined} masterShape - Matching master placeholder.
 * @returns {ResolvedBounds | undefined} Bounds, or `undefined` when no layer defines a box.
 */
export function resolveBoundsPoints(shape: Shape, layoutShape: Shape | undefined, masterShape: Shape | undefined): ResolvedBounds | undefined {
    const chain: Array<{ readonly el: OoxmlElement; readonly source: BoundsSource }> = [{ el: shape.getElement(), source: 'direct' }];
    if (layoutShape !== undefined) { chain.push({ el: layoutShape.getElement(), source: 'layout' }); }
    if (masterShape !== undefined) { chain.push({ el: masterShape.getElement(), source: 'master' }); }
    for (let i: number = 0; i < chain.length; i++) {
        const t: DirectTransform | undefined = readShapeXfrm(chain[i].el);
        if (!hasBox(t)) {
            if (i === 0 && shape.x !== undefined && shape.y !== undefined && shape.width !== undefined && shape.height !== undefined) {
                // A graphic frame (a table) keeps its box on the frame itself; the shape's own accessors know where.
                return { x: shape.x, y: shape.y, width: shape.width, height: shape.height, source: 'direct' };
            }
            continue;
        }
        let x: number = t.x as number;
        let y: number = t.y as number;
        let cx: number = t.cx as number;
        let cy: number = t.cy as number;
        if (chain[i].source === 'direct') {
            // Group children are in the group's child space; map outwards, innermost group first.
            const ancestors: ReadonlyArray<OoxmlElement> = shape.getGroupAncestors();
            for (let g: number = ancestors.length - 1; g >= 0; g--) {
                if (ancestors[g].localName !== 'grpSp') {
                    continue;
                }
                const xfrm: OoxmlElement | undefined = findShapeXfrm(ancestors[g]);
                const own: DirectTransform | undefined = xfrm === undefined ? undefined : readShapeXfrm(ancestors[g]);
                const drawing: string | undefined = getGradientDrawingNamespace(ancestors[g].namespaceUri);
                const chOff: OoxmlElement | undefined = xfrm !== undefined && drawing !== undefined ? findChild(xfrm, drawing, 'chOff') : undefined;
                const chExt: OoxmlElement | undefined = xfrm !== undefined && drawing !== undefined ? findChild(xfrm, drawing, 'chExt') : undefined;
                if (!hasBox(own) || chOff === undefined || chExt === undefined) {
                    continue;
                }
                const chX: number = Number(getAttr(chOff, '', 'x'));
                const chY: number = Number(getAttr(chOff, '', 'y'));
                const chCx: number = Number(getAttr(chExt, '', 'cx'));
                const chCy: number = Number(getAttr(chExt, '', 'cy'));
                const sx: number = chCx === 0 ? 1 : (own.cx as number) / chCx;
                const sy: number = chCy === 0 ? 1 : (own.cy as number) / chCy;
                x = (own.x as number) + (x - chX) * sx;
                y = (own.y as number) + (y - chY) * sy;
                cx *= sx;
                cy *= sy;
            }
        }
        return {
            x: x / EMU_PER_POINT,
            y: y / EMU_PER_POINT,
            width: cx / EMU_PER_POINT,
            height: cy / EMU_PER_POINT,
            ...(t.rotationDegrees !== undefined ? { rotation: t.rotationDegrees } : {}),
            ...(t.flipHorizontal !== undefined ? { flipHorizontal: t.flipHorizontal } : {}),
            ...(t.flipVertical !== undefined ? { flipVertical: t.flipVertical } : {}),
            source: chain[i].source
        };
    }
    return undefined;
}

/**
 * @param {OoxmlElement} shape - Shape element.
 * @returns {OoxmlElement | undefined} The element that holds (or should hold) `a:xfrm`: `spPr`, or the frame itself.
 */
function xfrmOwner(shape: OoxmlElement): OoxmlElement | undefined {
    if (shape.localName === 'graphicFrame') {
        return shape;
    }
    return findChild(shape, shape.namespaceUri, 'spPr') || findChild(shape, DML_NS, 'spPr');
}

/**
 * @param {OoxmlElement} source - Source `xfrm`.
 * @param {OoxmlElement} target - Shape element that will own the copy.
 * @returns {OoxmlElement} New transform with `off`, `ext`, rotation and flips of the source.
 */
function copyBox(source: OoxmlElement, target: OoxmlElement, existing: OoxmlElement | undefined): OoxmlElement {
    const drawing: string = getGradientDrawingNamespace(target.namespaceUri) as string;
    const frame: boolean = target.localName === 'graphicFrame';
    const off: OoxmlElement = findChild(source, drawing, 'off') as OoxmlElement;
    const ext: OoxmlElement = findChild(source, drawing, 'ext') as OoxmlElement;
    const copy: (el: OoxmlElement, names: string[]) => OoxmlElement = (el: OoxmlElement, names: string[]): OoxmlElement => ({
        kind: 'element' as 'element', namespaceUri: el.namespaceUri, localName: el.localName, prefixHint: 'a', children: [],
        attributes: names.map((n: string): OoxmlAttribute => ({ namespaceUri: '', localName: n, value: getAttr(el, '', n) as string }))
    });
    const children: OoxmlElement[] = [copy(off, ['x', 'y']), copy(ext, ['cx', 'cy'])];
    const attributes: OoxmlAttribute[] = [];
    ['rot', 'flipH', 'flipV'].forEach((n: string): void => {
        const own: string | undefined = existing === undefined ? undefined : getAttr(existing, '', n);
        const value: string | undefined = own !== undefined ? own : getAttr(source, '', n);
        if (value !== undefined) {
            attributes.push({ namespaceUri: '', localName: n, value });
        }
    });
    return { kind: 'element' as 'element', namespaceUri: frame ? target.namespaceUri : drawing, localName: 'xfrm',
        prefixHint: frame ? 'p' : 'a', attributes, children };
}

/**
 * Creates a direct transform on a shape that inherits its box, copied from the resolved layout (or master) geometry.
 *
 * @internal
 * @param {Shape} shape - Slide shape.
 * @param {Shape | undefined} layoutShape - Matching layout placeholder.
 * @param {Shape | undefined} masterShape - Matching master placeholder.
 * @param {string | undefined} partName - Diagnostic part.
 * @returns {boolean} Whether the shape changed (false when it already has its own box).
 */
export function materializeShapeTransform(shape: Shape, layoutShape: Shape | undefined, masterShape: Shape | undefined,
                                          partName: string | undefined): boolean {
    const el: OoxmlElement = shape.getElement();
    if (hasBox(readShapeXfrm(el))) {
        return false;
    }
    let source: OoxmlElement | undefined;
    const candidates: Array<Shape | undefined> = [layoutShape, masterShape];
    for (let i: number = 0; i < candidates.length && source === undefined; i++) {
        const candidate: Shape | undefined = candidates[i];
        if (candidate !== undefined && hasBox(readShapeXfrm(candidate.getElement()))) {
            source = findShapeXfrm(candidate.getElement());
        }
    }
    if (source === undefined) {
        throw new ShapeTransformError('There is no layout or master geometry to copy; the shape has no inherited box', { partName });
    }
    const owner: OoxmlElement | undefined = xfrmOwner(el);
    if (owner === undefined) {
        throw new ShapeTransformError('The shape has no shape properties to hold a transform', { partName });
    }
    const existing: OoxmlElement | undefined = findShapeXfrm(el);
    const created: OoxmlElement = copyBox(source, el, existing);
    const children: Array<OoxmlElement | OoxmlText> = asMutable(owner).children;
    if (existing !== undefined) {
        children.splice(children.indexOf(existing), 1, created);
    }
    else if (el.localName === 'graphicFrame') {
        children.splice(1, 0, created);
    }
    else {
        children.unshift(created);
    }
    return true;
}

/**
 * Removes the direct transform of a placeholder so it follows its layout again.
 *
 * @internal
 * @param {Shape} shape - Slide placeholder.
 * @param {Shape | undefined} layoutShape - Matching layout placeholder.
 * @param {Shape | undefined} masterShape - Matching master placeholder.
 * @param {string | undefined} partName - Diagnostic part.
 * @returns {boolean} Whether anything was removed.
 */
export function resetShapeTransform(shape: Shape, layoutShape: Shape | undefined, masterShape: Shape | undefined,
                                    partName: string | undefined): boolean {
    if (!shape.isPlaceholder) {
        throw new ShapeTransformError('Only a placeholder can be reset to its layout; other shapes have nothing to inherit', { partName });
    }
    const inherited: boolean = (layoutShape !== undefined && hasBox(readShapeXfrm(layoutShape.getElement()))) ||
        (masterShape !== undefined && hasBox(readShapeXfrm(masterShape.getElement())));
    if (!inherited) {
        throw new ShapeTransformError('The layout and master define no box for this placeholder, so removing its own would leave it without one',
                                      { partName });
    }
    const el: OoxmlElement = shape.getElement();
    const xfrm: OoxmlElement | undefined = findShapeXfrm(el);
    const owner: OoxmlElement | undefined = xfrmOwner(el);
    if (xfrm === undefined || owner === undefined) {
        return false;
    }
    const children: Array<OoxmlElement | OoxmlText> = asMutable(owner).children;
    children.splice(children.indexOf(xfrm), 1);
    return true;
}

/**
 * @param {OoxmlElement} el - Element.
 * @returns {string[]} Paragraph texts of the shape's text body.
 */
function paragraphTexts(el: OoxmlElement): string[] {
    const body: OoxmlElement | undefined = findChild(el, el.namespaceUri, 'txBody') || findChild(el, DML_NS, 'txBody');
    const out: string[] = [];
    if (body === undefined) {
        return out;
    }
    for (let i: number = 0; i < body.children.length; i++) {
        const p: OoxmlElement | OoxmlText = body.children[i];
        if (p.kind !== 'element' || p.localName !== 'p') {
            continue;
        }
        let text: string = '';
        for (let r: number = 0; r < p.children.length; r++) {
            const run: OoxmlElement | OoxmlText = p.children[r];
            if (run.kind === 'element' && (run.localName === 'r' || run.localName === 'fld')) {
                const t: OoxmlElement | undefined = findChild(run, DML_NS, 't');
                if (t !== undefined) {
                    for (let c: number = 0; c < t.children.length; c++) {
                        const node: OoxmlElement | OoxmlText = t.children[c];
                        if (node.kind === 'text') { text += node.text; }
                    }
                }
            }
            else if (run.kind === 'element' && run.localName === 'br') {
                text += '\v';
            }
        }
        out.push(text);
    }
    return out;
}

/**
 * Whether a placeholder shape holds no content: a `p:sp` with no text in any run or field. Pictures, tables and other frames
 * placed in a placeholder count as content.
 *
 * @internal
 * @param {Shape} shape - Shape.
 * @returns {boolean} The result.
 */
export function isPlaceholderEmpty(shape: Shape): boolean {
    if (!shape.isPlaceholder || shape.elementKind !== 'sp') {
        return false;
    }
    return paragraphTexts(shape.getElement()).every((t: string): boolean => t.length === 0);
}

/**
 * Prompt text of a placeholder: an authored custom prompt on the layout (then master) placeholder, else the built-in prompt.
 *
 * @internal
 * @param {Shape} shape - Slide placeholder.
 * @param {Shape | undefined} layoutShape - Matching layout placeholder.
 * @param {Shape | undefined} masterShape - Matching master placeholder.
 * @returns {PlaceholderPrompt | undefined} Prompt, or `undefined` for non-placeholders and types that show none.
 */
export function resolvePlaceholderPromptText(shape: Shape, layoutShape: Shape | undefined, masterShape: Shape | undefined): PlaceholderPrompt | undefined {
    const info: { readonly type: string; readonly idx: number } | undefined = shape.placeholder;
    if (info === undefined) {
        return undefined;
    }
    const layers: Array<{ readonly shape: Shape | undefined; readonly source: 'layout' | 'master' }> = [
        { shape: layoutShape, source: 'layout' }, { shape: masterShape, source: 'master' }];
    for (let i: number = 0; i < layers.length; i++) {
        const layer: Shape | undefined = layers[i].shape;
        const ph: { readonly hasCustomPrompt?: string } | undefined = layer === undefined ? undefined : layer.placeholder;
        if (layer !== undefined && ph !== undefined && (ph.hasCustomPrompt === '1' || ph.hasCustomPrompt === 'true')) {
            return { text: paragraphTexts(layer.getElement()).join('\n'), source: layers[i].source, isCustom: true,
                type: info.type, idx: info.idx };
        }
    }
    const fallback: string | undefined = DEFAULT_PROMPTS[info.type];
    if (fallback === undefined) {
        return undefined;
    }
    return { text: fallback, source: 'default', isCustom: false, type: info.type, idx: info.idx };
}

/** Arguments of {@link clearPlaceholderOnSlide}. @internal */
export interface ClearPlaceholderArgs {
    readonly root: OoxmlElement;
    readonly limits: SecurityLimits;
    readonly partName: string;
    readonly media?: PictureMediaAccess;
    readonly shape: Shape;
    readonly onMutate?: () => void;
}

/**
 * @param {OoxmlElement} el - Element to deep copy.
 * @returns {OoxmlElement} Independent copy.
 */
function cloneElement(el: OoxmlElement): OoxmlElement {
    return {
        kind: 'element' as 'element', namespaceUri: el.namespaceUri, localName: el.localName,
        attributes: el.attributes.map((a: OoxmlAttribute): OoxmlAttribute => ({ ...a })),
        children: el.children.map((c: OoxmlElement | OoxmlText): OoxmlElement | OoxmlText => c.kind === 'element' ? cloneElement(c) : { ...c }),
        ...(el.prefixHint === undefined ? {} : { prefixHint: el.prefixHint }),
        ...(el.namespaceDeclarations === undefined ? {} : { namespaceDeclarations: el.namespaceDeclarations })
    };
}

/**
 * PowerPoint's first Delete on a filled placeholder: the shape (text, picture or table) is removed and a fresh, empty
 * placeholder with the same `p:ph` replaces it at the top of the z-order. It has a new id, no direct transform and no direct
 * formatting, so position, size and run formatting fall back to the layout.
 *
 * @internal
 * @param {ClearPlaceholderArgs} args - Host and shape.
 * @returns {Shape} The new empty placeholder.
 */
export function clearPlaceholderOnSlide(args: ClearPlaceholderArgs): Shape {
    const { root, partName, shape } = args;
    const old: OoxmlElement = shape.getHostElement();
    const spTree: OoxmlElement | undefined = findSpTree(root);
    if (spTree === undefined || spTree.children.indexOf(old) < 0) {
        throw new InvalidPackageError('Placeholder is not a direct child of this slide shape tree', { partName });
    }
    const nvPr: OoxmlElement | undefined = (() => {
        for (let i: number = 0; i < old.children.length; i++) {
            const nv: OoxmlElement | OoxmlText = old.children[i];
            if (nv.kind === 'element' && /^nv/.test(nv.localName)) {
                return findChild(nv, nv.namespaceUri, 'nvPr');
            }
        }
        return undefined;
    })();
    const ph: OoxmlElement | undefined = nvPr === undefined ? undefined : findChild(nvPr, nvPr.namespaceUri, 'ph');
    if (!shape.isPlaceholder || ph === undefined) {
        throw new InvalidPackageError('Only a placeholder can be cleared', { partName });
    }
    const id: string = allocateNextDrawingElementId(root);
    const base: string = shape.name.replace(/\s*\d+$/, '');
    const name: string = `${base} ${String(Number(id) - 1)}`;
    const p: (local: string, attrs: OoxmlAttribute[], children: Array<OoxmlElement | OoxmlText>) => OoxmlElement =
        (local: string, attrs: OoxmlAttribute[], children: Array<OoxmlElement | OoxmlText>): OoxmlElement => ({
            kind: 'element' as 'element', namespaceUri: PML_NS, localName: local, attributes: attrs, children, prefixHint: 'p' });
    const a: (local: string, attrs: OoxmlAttribute[], children: Array<OoxmlElement | OoxmlText>) => OoxmlElement =
        (local: string, attrs: OoxmlAttribute[], children: Array<OoxmlElement | OoxmlText>): OoxmlElement => ({
            kind: 'element' as 'element', namespaceUri: DML_NS, localName: local, attributes: attrs, children, prefixHint: 'a' });
    const attr: (n: string, v: string) => OoxmlAttribute = (n: string, v: string): OoxmlAttribute => ({ namespaceUri: '', localName: n, value: v });
    const fresh: OoxmlElement = p('sp', [], [
        p('nvSpPr', [], [
            p('cNvPr', [attr('id', id), attr('name', name)], [buildCreationIdExtLst(creationIdGuid(Number(id) || 1))]),
            p('cNvSpPr', [], [a('spLocks', [attr('noGrp', '1')], [])]),
            p('nvPr', [], [cloneElement(ph)])
        ]),
        p('spPr', [], []),
        p('txBody', [], [a('bodyPr', [], []), a('lstStyle', [], []), a('p', [], [a('endParaRPr', [attr('lang', 'en-US')], [])])])
    ]);
    removeShapeFromSlide({ root, partName, shape, allowPlaceholder: true,
        ...(args.media === undefined ? {} : { media: args.media }), ...(args.onMutate === undefined ? {} : { onMutate: args.onMutate }) });
    asMutable(spTree).children.push(fresh);
    if (args.onMutate !== undefined) {
        args.onMutate();
    }
    return Shape.create(fresh, 'sp', id, name, args.limits, partName, args.media, 0, args.onMutate, root, [spTree]);
}
