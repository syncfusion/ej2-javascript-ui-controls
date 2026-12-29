/**
 * Relative (percentage) size and position of a top-level drawing shape, ported from .NET DocIO
 * (`ShapeBase.RelativeWidth` / `RelativeHeight` / `RelativeHorizontalPosition` / `RelativeVerticalPosition`,
 * the matching `Is*` flags and origins; `DocxGraphicsFrameParser`, `DocxHorizontalSerializer`).
 *
 * Wire form (Word 2010 `wp14` extension of `wp:anchor`):
 * - `wp14:sizeRelH/@relativeFrom` + `wp14:pctWidth`, `wp14:sizeRelV/@relativeFrom` + `wp14:pctHeight` — children of
 *   `wp:anchor`, written after `a:graphic`. The text is the percentage in thousandths (40000 = 40%).
 * - `wp14:pctPosHOffset` / `wp14:pctPosVOffset` — child of `wp:positionH` / `wp:positionV`. .NET writes it inside
 *   `mc:AlternateContent` (Choice `Requires="wp14"`, Fallback = the absolute `wp:positionH`).
 *
 * @private
 */
import { NamespaceDeclaration, OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { HorizontalOrigin, VerticalOrigin } from '../images/layout-types';
import { attributeValue, MC_NS, preferredDrawingElement, WP_NS, findFirstElement } from './host-codec';
import { elementChildren, isElement } from './residual-utils';
import { readVmlStyleValue } from './vml-coordinates';
import { isWml } from '../document/wml';

/** `wp14` (Word 2010 wordprocessingDrawing extension) namespace. */
export const WP14_NS: string = 'http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing';
// .NET DLSConstants.ThousandthsUnit.
const THOUSANDTHS_UNIT: number = 1000;

/**
 * Modeled relative layout of a shape. Every member is optional: `undefined` = not modeled (the markup stays).
 *
 * @private
 */
export interface RelativeLayoutState {
    isRelativeWidth?: boolean;
    relativeWidth?: number;
    relativeWidthHorizontalOrigin?: HorizontalOrigin;
    isRelativeHeight?: boolean;
    relativeHeight?: number;
    relativeHeightVerticalOrigin?: VerticalOrigin;
    isRelativeHorizontalPosition?: boolean;
    relativeHorizontalPosition?: number;
    relativeHorizontalOrigin?: HorizontalOrigin;
    isRelativeVerticalPosition?: boolean;
    relativeVerticalPosition?: number;
    relativeVerticalOrigin?: VerticalOrigin;
}

/**
 * The relative layout as read from the markup (.NET defaults for absent parts: flags `false`, values `0`,
 * origins `Margin`).
 *
 * @private
 */
export type RelativeLayoutRead = Required<RelativeLayoutState>;

// .NET GetHorizOrigin (accepts the DrawingML tokens and the VML ones, anything else is Margin).
function parseHorizontalOrigin(raw: string | undefined): HorizontalOrigin {
    switch (raw) {
    case 'page': return HorizontalOrigin.Page;
    case 'text':
    case 'column': return HorizontalOrigin.Column;
    case 'char':
    case 'character': return HorizontalOrigin.Character;
    case 'left-margin-area':
    case 'leftMargin': return HorizontalOrigin.LeftMargin;
    case 'right-margin-area':
    case 'rightMargin': return HorizontalOrigin.RightMargin;
    case 'inner-margin-area':
    case 'insideMargin': return HorizontalOrigin.InsideMargin;
    case 'outer-margin-area':
    case 'outsideMargin': return HorizontalOrigin.OutsideMargin;
    default: return HorizontalOrigin.Margin;
    }
}

// .NET GetVertOrigin (case-insensitive).
function parseVerticalOrigin(raw: string | undefined): VerticalOrigin {
    switch ((raw === undefined ? '' : raw).toLowerCase()) {
    case 'page': return VerticalOrigin.Page;
    case 'paragraph':
    case 'text': return VerticalOrigin.Paragraph;
    case 'line': return VerticalOrigin.Line;
    case 'topmargin':
    case 'top-margin-area': return VerticalOrigin.TopMargin;
    case 'bottommargin':
    case 'bottom-margin-area': return VerticalOrigin.BottomMargin;
    case 'innermargin':
    case 'insidemargin':
    case 'inner-margin-area': return VerticalOrigin.InsideMargin;
    case 'outsidemargin':
    case 'outermargin':
    case 'outer-margin-area': return VerticalOrigin.OutsideMargin;
    default: return VerticalOrigin.Margin;
    }
}

// The `wp:anchor` of a top-level drawing residual.
function anchorOf(residual: OpenXmlElement): OpenXmlElement | undefined {
    const drawing: OpenXmlElement | undefined = preferredDrawingElement(residual) !== undefined
        ? preferredDrawingElement(residual)
        : isWml(residual, 'drawing') ? residual : undefined;
    return drawing === undefined ? undefined : findFirstElement(drawing, WP_NS, 'anchor');
}

// .NET `float.TryParse(NumberStyles.Number)`: an optionally signed decimal, no exponent.
function parseNumber(text: string): number | undefined {
    const trimmed: string = text.trim();
    const value: number = Number(trimmed);
    // Number() also accepts hex / exponent / Infinity text, which .NET NumberStyles.Number does not.
    if (trimmed === '' || !isFinite(value) || !/^[0-9.+-]+$/.test(trimmed)) {
        return undefined;
    }
    return value;
}

function textOf(element: OpenXmlElement): string {
    let out: string = '';
    for (const child of element.children) {
        if (child.kind === 'text') {
            out += child.value;
        }
    }
    return out;
}

// `Math.Round(value / 1000, 2)` (.NET Math.Round(float, 2) is banker's rounding on the double value).
function fromThousandths(value: number): number {
    return Math.round(value / THOUSANDTHS_UNIT * 100) / 100;
}

type PctPosition = { readonly value: number | undefined; readonly origin: string | undefined } | undefined;
function pctPosition(position: OpenXmlElement, pctName: string): PctPosition {
    const pct: OpenXmlElement | undefined = elementChildren(position).find((c: OpenXmlElement) => isElement(c, WP14_NS, pctName));
    if (pct === undefined) {
        return undefined;
    }
    const parsed: number | undefined = parseNumber(textOf(pct));
    return { value: parsed === undefined ? undefined : fromThousandths(parsed), origin: attributeValue(position, '', 'relativeFrom') };
}

// Find the positionH/positionV that carries the percentage (direct child, or Choice of an mc:AlternateContent).
function findPctPosition(anchor: OpenXmlElement, name: string, pctName: string): ReturnType<typeof pctPosition> {
    for (const child of elementChildren(anchor)) {
        if (isElement(child, WP_NS, name)) {
            const direct: ReturnType<typeof pctPosition> = pctPosition(child, pctName);
            if (direct !== undefined) {
                return direct;
            }
        } else if (isElement(child, MC_NS, 'AlternateContent')) {
            for (const branch of elementChildren(child)) {
                if (branch.namespaceUri !== MC_NS || branch.localName !== 'Choice') {
                    continue;
                }
                for (const inner of elementChildren(branch)) {
                    if (isElement(inner, WP_NS, name)) {
                        const nested: ReturnType<typeof pctPosition> = pctPosition(inner, pctName);
                        if (nested !== undefined) {
                            return nested;
                        }
                    }
                }
            }
        }
    }
    return undefined;
}

function readSize(anchor: OpenXmlElement, name: string, pctName: string): { present: boolean; value: number; origin: string | undefined } {
    const size: OpenXmlElement | undefined = elementChildren(anchor).find((c: OpenXmlElement) => isElement(c, WP14_NS, name));
    if (size === undefined) {
        return { present: false, value: 0, origin: undefined };
    }
    const pct: OpenXmlElement | undefined = elementChildren(size).find((c: OpenXmlElement) => isElement(c, WP14_NS, pctName));
    const parsed: number | undefined = pct === undefined ? undefined : parseNumber(textOf(pct));
    return { present: true, value: parsed === undefined ? 0 : fromThousandths(parsed), origin: attributeValue(size, '', 'relativeFrom') };
}

/**
 * Read the relative layout of a top-level drawing residual. Hosts without an anchor (inline shapes, nested
 * group children) read as the .NET defaults.
 *
 * @param {OpenXmlElement} residual - The shape residual.
 * @returns {RelativeLayoutRead} The relative layout.
 * @private
 */
export function readRelativeLayout(residual: OpenXmlElement): RelativeLayoutRead {
    const out: RelativeLayoutRead = {
        isRelativeWidth: false,
        relativeWidth: 0,
        relativeWidthHorizontalOrigin: HorizontalOrigin.Margin,
        isRelativeHeight: false,
        relativeHeight: 0,
        relativeHeightVerticalOrigin: VerticalOrigin.Margin,
        isRelativeHorizontalPosition: false,
        relativeHorizontalPosition: 0,
        relativeHorizontalOrigin: HorizontalOrigin.Margin,
        isRelativeVerticalPosition: false,
        relativeVerticalPosition: 0,
        relativeVerticalOrigin: VerticalOrigin.Margin
    };
    const anchor: OpenXmlElement | undefined = anchorOf(residual);
    if (anchor === undefined) {
        return out;
    }
    const width: ReturnType<typeof readSize> = readSize(anchor, 'sizeRelH', 'pctWidth');
    if (width.present) {
        out.isRelativeWidth = true;
        out.relativeWidth = width.value;
        if (width.origin !== undefined && width.origin !== '') {
            out.relativeWidthHorizontalOrigin = parseHorizontalOrigin(width.origin);
        }
    }
    const height: ReturnType<typeof readSize> = readSize(anchor, 'sizeRelV', 'pctHeight');
    if (height.present) {
        out.isRelativeHeight = true;
        out.relativeHeight = height.value;
        if (height.origin !== undefined && height.origin !== '') {
            out.relativeHeightVerticalOrigin = parseVerticalOrigin(height.origin);
        }
    }
    const horizontal: ReturnType<typeof pctPosition> = findPctPosition(anchor, 'positionH', 'pctPosHOffset');
    if (horizontal !== undefined) {
        out.isRelativeHorizontalPosition = true;
        out.relativeHorizontalPosition = horizontal.value === undefined ? 0 : horizontal.value;
        out.relativeHorizontalOrigin = parseHorizontalOrigin(horizontal.origin);
    }
    const vertical: ReturnType<typeof pctPosition> = findPctPosition(anchor, 'positionV', 'pctPosVOffset');
    if (vertical !== undefined) {
        out.isRelativeVerticalPosition = true;
        out.relativeVerticalPosition = vertical.value === undefined ? 0 : vertical.value;
        out.relativeVerticalOrigin = parseVerticalOrigin(vertical.origin);
    }
    return out;
}

function el(
    namespaceUri: string, prefix: string, localName: string, attributes: OpenXmlAttribute[], children: OpenXmlChild[]
): OpenXmlElement {
    return { kind: 'element', namespaceUri, localName, prefix, attributes, namespaceDeclarations: [], children };
}

function textChild(value: string): OpenXmlChild {
    return { kind: 'text', value };
}

// .NET `(int)Math.Round(value * 1000)` as the element text.
function toThousandths(value: number): string {
    return String(Math.round(value * THOUSANDTHS_UNIT));
}

function setChildren(element: OpenXmlElement, children: OpenXmlChild[]): void {
    (element as { children: ReadonlyArray<OpenXmlChild> }).children = children;
}

function sizeElement(name: string, pctName: string, origin: string, value: number, declare: boolean): OpenXmlElement {
    const size: OpenXmlElement = el(WP14_NS, 'wp14', name, [{ namespaceUri: '', localName: 'relativeFrom', prefix: '', value: origin }], [
        el(WP14_NS, 'wp14', pctName, [], [textChild(toThousandths(value))])
    ]);
    if (declare) {
        (size as { namespaceDeclarations: ReadonlyArray<NamespaceDeclaration> }).namespaceDeclarations = [{ prefix: 'wp14', namespaceUri: WP14_NS }];
    }
    return size;
}

function replaceSize(anchor: OpenXmlElement, name: string, replacement: OpenXmlElement | undefined): void {
    const kept: OpenXmlChild[] = anchor.children.filter((c: OpenXmlChild) => !(c.kind === 'element' && isElement(c, WP14_NS, name)));
    if (replacement !== undefined) {
        // CT_Anchor: sizeRelH, sizeRelV come last (after a:graphic); H before V.
        if (name === 'sizeRelH') {
            const vIndex: number = kept.findIndex((c: OpenXmlChild) => c.kind === 'element' && isElement(c, WP14_NS, 'sizeRelV'));
            kept.splice(vIndex < 0 ? kept.length : vIndex, 0, replacement);
        } else {
            kept.push(replacement);
        }
    }
    setChildren(anchor, kept);
}

// A `wp:positionH|V` without the percentage child, used as Fallback / absolute form.
function absolutePosition(source: OpenXmlElement | undefined, name: string, origin: string): OpenXmlElement {
    if (source !== undefined) {
        return el(WP_NS, source.prefix === '' ? 'wp' : source.prefix, name, source.attributes.map((a: OpenXmlAttribute) => ({ ...a })),
                  source.children.filter((c: OpenXmlChild) => !(c.kind === 'element' && c.namespaceUri === WP14_NS)));
    }
    return el(WP_NS, 'wp', name, [{ namespaceUri: '', localName: 'relativeFrom', prefix: '', value: origin }], [
        el(WP_NS, 'wp', 'posOffset', [], [textChild('0')])
    ]);
}

function positionOf(anchor: OpenXmlElement, name: string): { index: number; container: 'direct' | 'alternate'; position: OpenXmlElement | undefined; fallback: OpenXmlElement | undefined } {
    const children: OpenXmlChild[] = anchor.children.slice();
    for (let i: number = 0; i < children.length; i++) {
        const child: OpenXmlChild = children[i as number];
        if (child.kind !== 'element') {
            continue;
        }
        if (isElement(child, WP_NS, name)) {
            return { index: i, container: 'direct', position: child, fallback: undefined };
        }
        if (isElement(child, MC_NS, 'AlternateContent')) {
            const holdsPosition: boolean = elementChildren(child).some((b: OpenXmlElement) =>
                elementChildren(b).some((inner: OpenXmlElement) => isElement(inner, WP_NS, name)));
            if (holdsPosition) {
                const fallbackBranch: OpenXmlElement | undefined = elementChildren(child).find((b: OpenXmlElement) => isElement(b, MC_NS, 'Fallback'));
                const fallback: OpenXmlElement | undefined = fallbackBranch === undefined ? undefined
                    : elementChildren(fallbackBranch).find((inner: OpenXmlElement) => isElement(inner, WP_NS, name));
                return { index: i, container: 'alternate', position: undefined, fallback };
            }
        }
    }
    return { index: -1, container: 'direct', position: undefined, fallback: undefined };
}

function patchPosition(anchor: OpenXmlElement, name: string, pctName: string, isRelative: boolean, origin: string, value: number): void {
    const found: ReturnType<typeof positionOf> = positionOf(anchor, name);
    const children: OpenXmlChild[] = anchor.children.slice();
    if (!isRelative) {
        if (found.index < 0) {
            return;
        }
        // Back to the plain absolute form (.NET writes the ordinary positionH/V when the flag is off).
        const source: OpenXmlElement | undefined = found.container === 'alternate' ? found.fallback : found.position;
        children[found.index as number] = absolutePosition(source, name, origin);
        setChildren(anchor, children);
        return;
    }
    const choicePosition: OpenXmlElement = el(WP_NS, 'wp', name, [{ namespaceUri: '', localName: 'relativeFrom', prefix: '', value: origin }], [
        el(WP14_NS, 'wp14', pctName, [], [textChild(toThousandths(value))])
    ]);
    let fallbackPosition: OpenXmlElement;
    if (found.container === 'alternate') {
        fallbackPosition = absolutePosition(found.fallback, name, origin);
    } else if (found.position !== undefined) {
        fallbackPosition = absolutePosition(found.position, name, origin);
    } else {
        fallbackPosition = absolutePosition(undefined, name, origin);
    }
    const alternate: OpenXmlElement = {
        kind: 'element',
        namespaceUri: MC_NS,
        localName: 'AlternateContent',
        prefix: 'mc',
        attributes: [],
        namespaceDeclarations: [{ prefix: 'mc', namespaceUri: MC_NS }, { prefix: 'wp14', namespaceUri: WP14_NS }],
        children: [
            el(MC_NS, 'mc', 'Choice', [{ namespaceUri: '', localName: 'Requires', prefix: '', value: 'wp14' }], [choicePosition]),
            el(MC_NS, 'mc', 'Fallback', [], [fallbackPosition])
        ]
    };
    if (found.index >= 0) {
        children[found.index as number] = alternate;
    } else {
        // No positionH/V in the host: place before wp:extent like the schema sequence demands.
        const extent: number = children.findIndex((c: OpenXmlChild) => c.kind === 'element' && isElement(c, WP_NS, 'extent'));
        children.splice(extent < 0 ? children.length : extent, 0, alternate);
    }
    setChildren(anchor, children);
}

/**
 * Write the modeled relative layout onto a (cloned) top-level drawing residual. Hosts without an anchor are left
 * unchanged, like the z-order position.
 *
 * @param {OpenXmlElement} root - The cloned residual (mutated).
 * @param {RelativeLayoutState} state - The modeled parts.
 * @returns {void} Nothing.
 * @private
 */
export function patchRelativeLayout(root: OpenXmlElement, state: RelativeLayoutState): void {
    const anchor: OpenXmlElement | undefined = anchorOf(root);
    if (anchor === undefined) {
        return;
    }
    // Declare wp14 on the new size elements unless the host (or the drawing inside an mc wrapper) already binds it.
    const drawing: OpenXmlElement | undefined = preferredDrawingElement(root);
    const bound: boolean = [root, drawing, anchor].some((e: OpenXmlElement | undefined) =>
        e !== undefined && e.namespaceDeclarations.some((d: NamespaceDeclaration) => d.namespaceUri === WP14_NS));
    const declare: boolean = !bound;
    const current: RelativeLayoutRead = readRelativeLayout(root);
    const merged: RelativeLayoutRead = { ...current, ...definedOnly(state) };
    if (state.isRelativeWidth !== undefined || state.relativeWidth !== undefined || state.relativeWidthHorizontalOrigin !== undefined) {
        replaceSize(anchor, 'sizeRelH', merged.isRelativeWidth
            ? sizeElement('sizeRelH', 'pctWidth', horizontalToken(merged.relativeWidthHorizontalOrigin), merged.relativeWidth, declare) : undefined);
    }
    if (state.isRelativeHeight !== undefined || state.relativeHeight !== undefined || state.relativeHeightVerticalOrigin !== undefined) {
        replaceSize(anchor, 'sizeRelV', merged.isRelativeHeight
            ? sizeElement('sizeRelV', 'pctHeight', verticalToken(merged.relativeHeightVerticalOrigin), merged.relativeHeight, declare) : undefined);
    }
    if (state.isRelativeHorizontalPosition !== undefined || state.relativeHorizontalPosition !== undefined ||
        state.relativeHorizontalOrigin !== undefined) {
        patchPosition(anchor, 'positionH', 'pctPosHOffset', merged.isRelativeHorizontalPosition,
                      horizontalToken(merged.relativeHorizontalOrigin), merged.relativeHorizontalPosition);
    }
    if (state.isRelativeVerticalPosition !== undefined || state.relativeVerticalPosition !== undefined ||
        state.relativeVerticalOrigin !== undefined) {
        patchPosition(anchor, 'positionV', 'pctPosVOffset', merged.isRelativeVerticalPosition,
                      verticalToken(merged.relativeVerticalOrigin), merged.relativeVerticalPosition);
    }
}

function definedOnly(state: RelativeLayoutState): Partial<RelativeLayoutRead> {
    const out: { [key: string]: unknown } = {};
    for (const key of Object.keys(state)) {
        // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the state
        const value: unknown = (state as { [key: string]: unknown })[key];
        if (value !== undefined) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the state
            out[key] = value;
        }
    }
    return out as Partial<RelativeLayoutRead>;
}

// .NET GetShapeHorzOrigin: the enum name lowercased, the margin variants camel-cased (== the TS enum values).
function horizontalToken(origin: HorizontalOrigin): string {
    return origin;
}

// .NET GetVerticalOrginAsString(origin, false).
function verticalToken(origin: VerticalOrigin): string {
    return origin;
}

/**
 * .NET defaults of the relative layout (no markup / VML host).
 *
 * @private
 */
export const RELATIVE_DEFAULTS: RelativeLayoutRead = {
    isRelativeWidth: false, relativeWidth: 0, relativeWidthHorizontalOrigin: HorizontalOrigin.Margin,
    isRelativeHeight: false, relativeHeight: 0, relativeHeightVerticalOrigin: VerticalOrigin.Margin,
    isRelativeHorizontalPosition: false, relativeHorizontalPosition: 0, relativeHorizontalOrigin: HorizontalOrigin.Margin,
    isRelativeVerticalPosition: false, relativeVerticalPosition: 0, relativeVerticalOrigin: VerticalOrigin.Margin
};

/**
 * @param {unknown} value - The candidate.
 * @returns {boolean} Whether it is a {@link HorizontalOrigin} member.
 * @private
 */
export function isHorizontalOriginToken(value: unknown): boolean {
    return ['margin', 'page', 'column', 'character', 'leftMargin', 'rightMargin', 'insideMargin', 'outsideMargin'].indexOf(value as string) >= 0;
}

/**
 * @param {unknown} value - The candidate.
 * @returns {boolean} Whether it is a {@link VerticalOrigin} member.
 * @private
 */
export function isVerticalOriginToken(value: unknown): boolean {
    return ['margin', 'page', 'paragraph', 'line', 'topMargin', 'bottomMargin', 'insideMargin', 'outsideMargin'].indexOf(value as string) >= 0;
}

/**
 * The parts of a loaded relative layout that exist in the markup, as a state to re-apply after a rebuild.
 *
 * @param {RelativeLayoutRead} read - The loaded layout.
 * @returns {RelativeLayoutState} The state; empty when the markup holds no relative layout.
 * @private
 */
export function loadedRelativeState(read: RelativeLayoutRead): RelativeLayoutState {
    const out: RelativeLayoutState = {};
    if (read.isRelativeWidth) {
        out.isRelativeWidth = true;
        out.relativeWidth = read.relativeWidth;
        out.relativeWidthHorizontalOrigin = read.relativeWidthHorizontalOrigin;
    }
    if (read.isRelativeHeight) {
        out.isRelativeHeight = true;
        out.relativeHeight = read.relativeHeight;
        out.relativeHeightVerticalOrigin = read.relativeHeightVerticalOrigin;
    }
    if (read.isRelativeHorizontalPosition) {
        out.isRelativeHorizontalPosition = true;
        out.relativeHorizontalPosition = read.relativeHorizontalPosition;
        out.relativeHorizontalOrigin = read.relativeHorizontalOrigin;
    }
    if (read.isRelativeVerticalPosition) {
        out.isRelativeVerticalPosition = true;
        out.relativeVerticalPosition = read.relativeVerticalPosition;
        out.relativeVerticalOrigin = read.relativeVerticalOrigin;
    }
    return out;
}

export function vmlHorizontalOrigin(token: string | undefined): HorizontalOrigin {
    switch (token) {
    case 'page': return HorizontalOrigin.Page;
    case 'text':
    case 'column': return HorizontalOrigin.Column;
    case 'char':
    case 'character': return HorizontalOrigin.Character;
    case 'left-margin-area': return HorizontalOrigin.LeftMargin;
    case 'right-margin-area': return HorizontalOrigin.RightMargin;
    case 'inner-margin-area': return HorizontalOrigin.InsideMargin;
    case 'outer-margin-area': return HorizontalOrigin.OutsideMargin;
    case undefined: return HorizontalOrigin.Column;
    default: return HorizontalOrigin.Margin;
    }
}
export function vmlVerticalOrigin(token: string | undefined): VerticalOrigin {
    switch (token) {
    case 'page': return VerticalOrigin.Page;
    case 'paragraph':
    case 'text': return VerticalOrigin.Paragraph;
    case 'line': return VerticalOrigin.Line;
    case 'top-margin-area': return VerticalOrigin.TopMargin;
    case 'bottom-margin-area': return VerticalOrigin.BottomMargin;
    case 'inner-margin-area': return VerticalOrigin.InsideMargin;
    case 'outer-margin-area': return VerticalOrigin.OutsideMargin;
    case undefined: return VerticalOrigin.Paragraph;
    default: return VerticalOrigin.Margin;
    }
}

function vmlWidthOrigin(token: string | undefined): HorizontalOrigin {
    switch (token) {
    case 'page': return HorizontalOrigin.Page;
    case 'left-margin-area': return HorizontalOrigin.LeftMargin;
    case 'inner-margin-area': return HorizontalOrigin.InsideMargin;
    case 'outer-margin-area': return HorizontalOrigin.OutsideMargin;
    case 'right-margin-area': return HorizontalOrigin.RightMargin;
    default: return HorizontalOrigin.Margin;
    }
}
function vmlHeightOrigin(token: string | undefined): VerticalOrigin {
    switch (token) {
    case 'page': return VerticalOrigin.Page;
    case 'top-margin-area': return VerticalOrigin.TopMargin;
    case 'inner-margin-area': return VerticalOrigin.InsideMargin;
    case 'outer-margin-area': return VerticalOrigin.OutsideMargin;
    case 'bottom-margin-area': return VerticalOrigin.BottomMargin;
    default: return VerticalOrigin.Margin;
    }
}
// A `mso-*-percent` style entry is tenths of a percent; -10001 (and an entry that is not a number) means no percentage.
function vmlPercent(root: OpenXmlElement, property: string): number | undefined {
    const text: string | undefined = readVmlStyleValue(root, property);
    if (text === undefined || !/^-?\d*\.?\d+$/.test(text.trim())) {
        return undefined;
    }
    const value: number = Number(text.trim());
    return value === -10001 ? undefined : value / 10;
}

/**
 * Reads the relative layout of a legacy VML shape (`mso-width-percent`, `mso-height-percent`, `mso-left-percent`,
 * `mso-top-percent` with their `mso-*-relative` / `mso-position-*-relative` origins).
 *
 * @param {OpenXmlElement} residual - The shape residual.
 * @returns {RelativeLayoutRead} The relative layout.
 * @private
 */
export function readVmlRelativeLayout(residual: OpenXmlElement): RelativeLayoutRead {
    const out: RelativeLayoutRead = { ...RELATIVE_DEFAULTS };
    const width: number | undefined = vmlPercent(residual, 'mso-width-percent');
    if (width !== undefined) {
        out.isRelativeWidth = true;
        out.relativeWidth = width;
        out.relativeWidthHorizontalOrigin = vmlWidthOrigin(readVmlStyleValue(residual, 'mso-width-relative'));
    }
    const height: number | undefined = vmlPercent(residual, 'mso-height-percent');
    if (height !== undefined) {
        out.isRelativeHeight = true;
        out.relativeHeight = height;
        out.relativeHeightVerticalOrigin = vmlHeightOrigin(readVmlStyleValue(residual, 'mso-height-relative'));
    }
    const left: number | undefined = vmlPercent(residual, 'mso-left-percent');
    if (left !== undefined) {
        out.isRelativeHorizontalPosition = true;
        out.relativeHorizontalPosition = left;
        out.relativeHorizontalOrigin = vmlHorizontalOrigin(readVmlStyleValue(residual, 'mso-position-horizontal-relative'));
    }
    const top: number | undefined = vmlPercent(residual, 'mso-top-percent');
    if (top !== undefined) {
        out.isRelativeVerticalPosition = true;
        out.relativeVerticalPosition = top;
        out.relativeVerticalOrigin = vmlVerticalOrigin(readVmlStyleValue(residual, 'mso-position-vertical-relative'));
    }
    return out;
}

/**
 * The `mso-position-horizontal-relative` token of a horizontal origin.
 *
 * @param {HorizontalOrigin} origin - The origin.
 * @returns {string} The token.
 * @private
 */
export function vmlHorizontalToken(origin: HorizontalOrigin): string {
    switch (origin) {
    case HorizontalOrigin.Page: return 'page';
    case HorizontalOrigin.Column: return 'text';
    case HorizontalOrigin.Character: return 'char';
    case HorizontalOrigin.LeftMargin: return 'left-margin-area';
    case HorizontalOrigin.RightMargin: return 'right-margin-area';
    case HorizontalOrigin.InsideMargin: return 'inner-margin-area';
    case HorizontalOrigin.OutsideMargin: return 'outer-margin-area';
    default: return 'margin';
    }
}

/**
 * The `mso-position-vertical-relative` token of a vertical origin.
 *
 * @param {VerticalOrigin} origin - The origin.
 * @returns {string} The token.
 * @private
 */
export function vmlVerticalToken(origin: VerticalOrigin): string {
    switch (origin) {
    case VerticalOrigin.Page: return 'page';
    case VerticalOrigin.Paragraph: return 'text';
    case VerticalOrigin.Line: return 'line';
    case VerticalOrigin.TopMargin: return 'top-margin-area';
    case VerticalOrigin.BottomMargin: return 'bottom-margin-area';
    case VerticalOrigin.InsideMargin: return 'inner-margin-area';
    case VerticalOrigin.OutsideMargin: return 'outer-margin-area';
    default: return 'margin';
    }
}

/**
 * The style entries (a null value removes the entry) that write a relative layout onto a VML shape.
 *
 * @param {OpenXmlElement} residual - The shape residual.
 * @param {RelativeLayoutState} modeled - The modeled members.
 * @returns {Object} The style entries.
 * @private
 */
export function vmlRelativeStyle(residual: OpenXmlElement, modeled: RelativeLayoutState): { [property: string]: string | null } {
    const merged: RelativeLayoutRead = { ...readVmlRelativeLayout(residual), ...definedOnly(modeled) };
    const style: { [property: string]: string | null } = {};
    const touched: (keys: string[]) => boolean = (keys: string[]): boolean =>
        keys.some((k: string) => (modeled as { [key: string]: unknown })[k as string] !== undefined);
    const percent: (value: number) => string = (value: number): string => String(Math.round(value * 10 * 1000) / 1000);
    if (touched(['isRelativeWidth', 'relativeWidth', 'relativeWidthHorizontalOrigin'])) {
        style['mso-width-percent'] = merged.isRelativeWidth ? percent(merged.relativeWidth) : null;
        style['mso-width-relative'] = merged.isRelativeWidth ? vmlHorizontalToken(merged.relativeWidthHorizontalOrigin) : null;
    }
    if (touched(['isRelativeHeight', 'relativeHeight', 'relativeHeightVerticalOrigin'])) {
        style['mso-height-percent'] = merged.isRelativeHeight ? percent(merged.relativeHeight) : null;
        style['mso-height-relative'] = merged.isRelativeHeight ? vmlVerticalToken(merged.relativeHeightVerticalOrigin) : null;
    }
    if (touched(['isRelativeHorizontalPosition', 'relativeHorizontalPosition', 'relativeHorizontalOrigin'])) {
        style['mso-left-percent'] = merged.isRelativeHorizontalPosition ? percent(merged.relativeHorizontalPosition) : null;
        if (merged.isRelativeHorizontalPosition) {
            style['mso-position-horizontal-relative'] = vmlHorizontalToken(merged.relativeHorizontalOrigin);
        }
    }
    if (touched(['isRelativeVerticalPosition', 'relativeVerticalPosition', 'relativeVerticalOrigin'])) {
        style['mso-top-percent'] = merged.isRelativeVerticalPosition ? percent(merged.relativeVerticalPosition) : null;
        if (merged.isRelativeVerticalPosition) {
            style['mso-position-vertical-relative'] = vmlVerticalToken(merged.relativeVerticalOrigin);
        }
    }
    return style;
}
