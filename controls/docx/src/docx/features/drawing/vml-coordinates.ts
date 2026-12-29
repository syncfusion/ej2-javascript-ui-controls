/**
 * VML coordinate-space helpers: `coordsize` / `coordorigin` pairs and the `margin-left` / `margin-top` style
 * properties of a legacy VML group or shape. Pure functions over residual elements.
 *
 * @private
 */
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/model';
import { VML_NS } from './host-codec';

/**
 * A VML coordinate pair.
 *
 * @private
 */
export interface VmlPair {
    x: number;
    y: number;
}

/**
 * Modeled VML coordinate members; an absent member is not modeled.
 *
 * @private
 */
export interface VmlCoordinateModel {
    coordSize?: VmlPair;
    coordOrigin?: VmlPair;
    marginLeft?: number;
    marginTop?: number;
}

/**
 * VML default of `coordsize` when the attribute is absent.
 *
 * @private
 */
export const VML_DEFAULT_COORD_SIZE: VmlPair = { x: 1000, y: 1000 };
/**
 * VML default of `coordorigin` when the attribute is absent.
 *
 * @private
 */
export const VML_DEFAULT_COORD_ORIGIN: VmlPair = { x: 0, y: 0 };

const UNIT_TO_POINTS: { [unit: string]: number } = { pt: 1, in: 72, cm: 72 / 2.54, mm: 72 / 25.4, pc: 12, px: 0.75, '': 1 };
const VML_SHAPE_NAMES: ReadonlyArray<string> = ['group', 'shape', 'rect', 'roundrect', 'oval', 'line', 'polyline', 'curve', 'arc'];

/**
 * Finds the VML element that owns the coordinate space: the first `v:group`, else the first VML shape.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {OpenXmlElement | undefined} The element.
 * @private
 */
export function findVmlCoordinateElement(root: OpenXmlElement): OpenXmlElement | undefined {
    let firstShape: OpenXmlElement | undefined;
    const visit: (el: OpenXmlElement) => OpenXmlElement | undefined = (el: OpenXmlElement): OpenXmlElement | undefined => {
        if (el.namespaceUri === VML_NS && el.localName === 'group') {
            return el;
        }
        if (firstShape === undefined && el.namespaceUri === VML_NS && VML_SHAPE_NAMES.indexOf(el.localName) >= 0) {
            firstShape = el;
        }
        for (const child of el.children) {
            if (child.kind === 'element') {
                const found: OpenXmlElement | undefined = visit(child);
                if (found !== undefined) {
                    return found;
                }
            }
        }
        return undefined;
    };
    const group: OpenXmlElement | undefined = visit(root);
    return group !== undefined ? group : firstShape;
}

/**
 * Parses a `x,y` VML pair.
 *
 * @param {string | undefined} text - The attribute text.
 * @returns {VmlPair | undefined} The pair, or undefined when it is absent or malformed.
 * @private
 */
export function parseVmlPair(text: string | undefined): VmlPair | undefined {
    if (text === undefined) {
        return undefined;
    }
    const parts: string[] = text.trim().split(/[\s,]+/);
    if (parts.length !== 2) {
        return undefined;
    }
    const x: number = Number(parts[0]);
    const y: number = Number(parts[1]);
    return isFinite(x) && isFinite(y) ? { x, y } : undefined;
}

function readAttr(el: OpenXmlElement, name: string): string | undefined {
    const attr: OpenXmlAttribute | undefined = el.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === name);
    return attr === undefined ? undefined : attr.value;
}

/**
 * Reads the loaded coordinate pair of a VML shape or group.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @param {string} name - `coordsize` or `coordorigin`.
 * @returns {VmlPair | undefined} The pair when present.
 * @private
 */
export function readVmlCoordinatePair(root: OpenXmlElement, name: 'coordsize' | 'coordorigin'): VmlPair | undefined {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    return el === undefined ? undefined : parseVmlPair(readAttr(el, name));
}

function styleEntries(style: string | undefined): Array<[string, string]> {
    const out: Array<[string, string]> = [];
    if (style === undefined) {
        return out;
    }
    for (const part of style.split(';')) {
        const at: number = part.indexOf(':');
        if (at > 0) {
            out.push([part.slice(0, at).trim(), part.slice(at + 1).trim()]);
        }
    }
    return out;
}

/**
 * Reads a `margin-left` / `margin-top` style length in points; undefined when absent or not a length.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @param {string} property - `margin-left` or `margin-top`.
 * @returns {number | undefined} Points.
 * @private
 */
export function readVmlMargin(root: OpenXmlElement, property: 'margin-left' | 'margin-top'): number | undefined {
    return readVmlStyleLength(root, property);
}

/**
 * Converts a VML length (`12pt`, `0.5in`, `3mm`, a bare number) to points.
 *
 * @param {string} text - The length text.
 * @returns {number | undefined} Points, or undefined when the text is not a length.
 * @private
 */
export function parseVmlLength(text: string): number | undefined {
    const match: RegExpMatchArray | null = /^(-?\d*\.?\d+)\s*(pt|in|cm|mm|pc|px)?$/i.exec(text.trim());
    if (match === null) {
        return undefined;
    }
    const unit: string = match[2] === undefined ? '' : match[2].toLowerCase();
    // eslint-disable-next-line security/detect-object-injection -- unit is one of the literal alternatives of the pattern
    return Number(match[1]) * UNIT_TO_POINTS[unit];
}

/**
 * Reads the raw text of one `style` entry of the VML shape that owns the coordinate space.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @param {string} property - The style property name.
 * @returns {string | undefined} The value text, or undefined when the entry is absent.
 * @private
 */
export function readVmlStyleValue(root: OpenXmlElement, property: string): string | undefined {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    if (el === undefined) {
        return undefined;
    }
    for (const entry of styleEntries(readAttr(el, 'style'))) {
        if (entry[0] === property) {
            return entry[1];
        }
    }
    return undefined;
}

/**
 * Reads a length-valued `style` entry (`width`, `height`, `margin-left`, `mso-wrap-distance-*`) in points.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @param {string} property - The style property name.
 * @returns {number | undefined} Points; undefined when absent or not a length.
 * @private
 */
export function readVmlStyleLength(root: OpenXmlElement, property: string): number | undefined {
    const value: string | undefined = readVmlStyleValue(root, property);
    return value === undefined ? undefined : parseVmlLength(value);
}

function parseVmlLengthPair(text: string | undefined): VmlPair | undefined {
    if (text === undefined) {
        return undefined;
    }
    const parts: string[] = text.trim().split(/\s*,\s*|\s+/);
    if (parts.length !== 2) {
        return undefined;
    }
    const x: number | undefined = parseVmlLength(parts[0]);
    const y: number | undefined = parseVmlLength(parts[1]);
    return x === undefined || y === undefined ? undefined : { x, y };
}

/**
 * Reads `v:line/@from` and `@to` in points.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {Object | undefined} The `from` and `to` points; undefined when the shape is not a `v:line` or an end is missing or malformed.
 * @private
 */
export function readVmlLineEndpoints(root: OpenXmlElement): { from: VmlPair; to: VmlPair } | undefined {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    if (el === undefined || el.localName !== 'line') {
        return undefined;
    }
    const from: VmlPair | undefined = parseVmlLengthPair(readAttr(el, 'from'));
    const to: VmlPair | undefined = parseVmlLengthPair(readAttr(el, 'to'));
    return from === undefined || to === undefined ? undefined : { from, to };
}

/**
 * Whether the shape style positions the shape absolutely. A VML shape without `position:absolute` is
 * laid out in line with the text.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {boolean} True when the style carries `position:absolute`.
 * @private
 */
export function isVmlPositionAbsolute(root: OpenXmlElement): boolean {
    return readVmlStyleValue(root, 'position') === 'absolute';
}

/**
 * Finds the `v:textbox` of a VML shape.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {OpenXmlElement | undefined} The element.
 * @private
 */
export function findVmlTextboxElement(root: OpenXmlElement): OpenXmlElement | undefined {
    if (root.namespaceUri === VML_NS && root.localName === 'textbox') {
        return root;
    }
    for (const child of root.children) {
        if (child.kind === 'element') {
            const found: OpenXmlElement | undefined = findVmlTextboxElement(child);
            if (found !== undefined) {
                return found;
            }
        }
    }
    return undefined;
}

/**
 * Reads the `v:textbox/@inset` text margins in points (left, top, right, bottom); a side that is not written
 * is undefined.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {Object | undefined} The sides, or undefined when the text box has no `inset`.
 * @private
 */
export function readVmlTextInset(root: OpenXmlElement): { left?: number; top?: number; right?: number; bottom?: number } | undefined {
    const textbox: OpenXmlElement | undefined = findVmlTextboxElement(root);
    const inset: string | undefined = textbox === undefined ? undefined : readAttr(textbox, 'inset');
    if (inset === undefined || inset.trim() === '') {
        return undefined;
    }
    const parts: string[] = inset.split(',');
    const side: (index: number) => number | undefined = (index: number): number | undefined => {
        const text: string | undefined = parts[index as number];
        return text === undefined || text.trim() === '' ? undefined : parseVmlLength(text);
    };
    return { left: side(0), top: side(1), right: side(2), bottom: side(3) };
}
function setAttr(el: OpenXmlElement, name: string, value: string): void {
    const next: OpenXmlAttribute[] = el.attributes.filter((a: OpenXmlAttribute) => !(a.namespaceUri === '' && a.localName === name))
        .map((a: OpenXmlAttribute) => a);
    next.push({ namespaceUri: '', localName: name, prefix: '', value });
    (el as { attributes: ReadonlyArray<OpenXmlAttribute> }).attributes = next;
}

function formatNumber(value: number): string {
    return String(Math.round(value * 100) / 100);
}

/**
 * Writes the modeled VML coordinate members onto a cloned VML host; other attributes and style entries are kept.
 *
 * @param {OpenXmlElement} root - The cloned residual root (mutated).
 * @param {VmlCoordinateModel} model - The modeled members.
 * @returns {void} Nothing is returned.
 * @private
 */
export function patchVmlCoordinates(root: OpenXmlElement, model: VmlCoordinateModel): void {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    if (el === undefined) {
        return;
    }
    if (model.coordSize !== undefined) {
        setAttr(el, 'coordsize', `${formatNumber(model.coordSize.x)},${formatNumber(model.coordSize.y)}`);
    }
    if (model.coordOrigin !== undefined) {
        setAttr(el, 'coordorigin', `${formatNumber(model.coordOrigin.x)},${formatNumber(model.coordOrigin.y)}`);
    }
    if (model.marginLeft !== undefined || model.marginTop !== undefined) {
        const entries: Array<[string, string]> = styleEntries(readAttr(el, 'style'));
        const put: (property: string, value: number | undefined) => void = (property: string, value: number | undefined): void => {
            if (value === undefined) {
                return;
            }
            const text: string = `${formatNumber(value)}pt`;
            const existing: [string, string] | undefined = entries.find((e: [string, string]) => e[0] === property);
            if (existing !== undefined) {
                existing[1] = text;
            } else {
                entries.push([property, text]);
            }
        };
        put('margin-left', model.marginLeft);
        put('margin-top', model.marginTop);
        setAttr(el, 'style', entries.map((e: [string, string]) => `${e[0]}:${e[1]}`).join(';'));
    }
}

const VML_NAMED_COLORS: { [name: string]: string } = {
    black: '000000', white: 'ffffff', red: 'ff0000', green: '008000', blue: '0000ff', yellow: 'ffff00', silver: 'c0c0c0',
    gray: '808080', grey: '808080', maroon: '800000', purple: '800080', navy: '000080', teal: '008080', olive: '808000',
    lime: '00ff00', aqua: '00ffff', fuchsia: 'ff00ff', orange: 'ffa500'
};

/**
 * Converts a VML color (`#rrggbb`, `#rgb`, `rgb(r,g,b)`, a color name; a trailing `[...]` palette hint is ignored) to six
 * lowercase hex digits.
 *
 * @param {string} text - The color text.
 * @returns {string | undefined} The hex digits, or undefined when the text is not a known color.
 * @private
 */
export function parseVmlColor(text: string): string | undefined {
    const value: string = text.replace(/\[.*\]/, '').trim().toLowerCase();
    const hex: RegExpMatchArray | null = /^#([0-9a-f]{6}|[0-9a-f]{3})$/.exec(value);
    if (hex !== null) {
        const digits: string = hex[1];
        if (digits.length === 3) {
            return digits.charAt(0) + digits.charAt(0) + digits.charAt(1) + digits.charAt(1) + digits.charAt(2) + digits.charAt(2);
        }
        return digits;
    }
    const rgb: RegExpMatchArray | null = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(value);
    if (rgb !== null) {
        const part: (n: string) => string = (n: string): string => ('0' + Math.min(255, Number(n)).toString(16)).slice(-2);
        return part(rgb[1]) + part(rgb[2]) + part(rgb[3]);
    }
    return Object.prototype.hasOwnProperty.call(VML_NAMED_COLORS, value) ? VML_NAMED_COLORS[value as string] : undefined;
}

/**
 * Reads an unprefixed attribute of the shape that owns the coordinate space (`filled`, `fillcolor`, `stroked`,
 * `strokecolor`, `strokeweight`).
 *
 * @param {OpenXmlElement} root - The residual root.
 * @param {string} name - The attribute name.
 * @returns {string | undefined} The value.
 * @private
 */
export function readVmlShapeAttribute(root: OpenXmlElement, name: string): string | undefined {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    return el === undefined ? undefined : readAttr(el, name);
}

/**
 * Gradient attributes of the `v:fill` child of a VML shape.
 *
 * @private
 */
export interface VmlGradientFill {
    radial: boolean;
    color: string | undefined;
    color2: string;
    angle: number;
    focus: number;
}

/**
 * Reads the `v:fill` child of the shape that owns the coordinate space when it is a gradient (`type="gradient"` or
 * `"gradientRadial"`) with a parsable `color2`. `angle` is in degrees (default 0), `focus` in percent (default 0).
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {VmlGradientFill | undefined} The gradient; undefined when the shape has no such `v:fill`.
 * @private
 */
export function readVmlGradientFill(root: OpenXmlElement): VmlGradientFill | undefined {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    if (el === undefined) {
        return undefined;
    }
    let fill: OpenXmlElement | undefined;
    for (const child of el.children) {
        if (child.kind === 'element' && child.namespaceUri === VML_NS && child.localName === 'fill') {
            fill = child;
            break;
        }
    }
    if (fill === undefined) {
        return undefined;
    }
    const type: string | undefined = readAttr(fill, 'type');
    const color2Text: string | undefined = readAttr(fill, 'color2');
    const color2: string | undefined = color2Text === undefined ? undefined : parseVmlColor(color2Text);
    if ((type !== 'gradient' && type !== 'gradientRadial') || color2 === undefined) {
        return undefined;
    }
    const colorText: string | undefined = readAttr(fill, 'color');
    const angle: number = Number(readAttr(fill, 'angle'));
    const focusText: string | undefined = readAttr(fill, 'focus');
    const focus: number = focusText === undefined ? 0 : parseFloat(focusText);
    return {
        radial: type === 'gradientRadial',
        color: colorText === undefined ? undefined : parseVmlColor(colorText),
        color2,
        angle: isFinite(angle) ? angle : 0,
        focus: isFinite(focus) ? Math.max(-100, Math.min(100, focus)) : 0
    };
}

/**
 * Reads an `o:` attribute (`allowincell`, `allowoverlap`) of the shape that owns the coordinate space.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @param {string} name - The local attribute name.
 * @returns {string | undefined} The value.
 * @private
 */
export function readVmlOfficeAttribute(root: OpenXmlElement, name: string): string | undefined {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    const attr: OpenXmlAttribute | undefined = el === undefined ? undefined
        : el.attributes.find((a: OpenXmlAttribute) => a.localName === name && a.namespaceUri === 'urn:schemas-microsoft-com:office:office');
    return attr === undefined ? undefined : attr.value;
}

/**
 * Reads the VML boolean spelling (`t`, `true`, `1`, `f`, `false`, `0`).
 *
 * @param {string | undefined} text - The attribute text.
 * @returns {boolean | undefined} The value; undefined when absent or empty.
 * @private
 */
export function parseVmlBoolean(text: string | undefined): boolean | undefined {
    if (text === undefined || text.trim() === '') {
        return undefined;
    }
    const value: string = text.trim().toLowerCase();
    return !(value === 'f' || value === 'false' || value === '0' || value === 'off');
}

/**
 * Reads the shape position of one axis: the sum of the `margin-left` / `left` (or `margin-top` / `top`) style lengths.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @param {string} axis - `horizontal` or `vertical`.
 * @returns {number | undefined} Points; undefined when neither entry is written.
 * @private
 */
export function readVmlPosition(root: OpenXmlElement, axis: 'horizontal' | 'vertical'): number | undefined {
    const margin: number | undefined = readVmlStyleLength(root, axis === 'horizontal' ? 'margin-left' : 'margin-top');
    const offset: number | undefined = readVmlStyleLength(root, axis === 'horizontal' ? 'left' : 'top');
    if (margin === undefined && offset === undefined) {
        return undefined;
    }
    return (margin === undefined ? 0 : margin) + (offset === undefined ? 0 : offset);
}

/**
 * Reads the clockwise `rotation` style in degrees; a value in fixed-point units (`fd`) is 1/65536 of a degree and a negative
 * value is turned into its positive equivalent.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {number | undefined} Degrees; undefined when absent or not a number.
 * @private
 */
export function readVmlRotation(root: OpenXmlElement): number | undefined {
    const text: string | undefined = readVmlStyleValue(root, 'rotation');
    if (text === undefined || text.trim() === '') {
        return undefined;
    }
    const fixed: boolean = /fd$/i.test(text.trim());
    const value: number = Number(text.trim().replace(/fd$/i, ''));
    if (!isFinite(value)) {
        return undefined;
    }
    const degrees: number = fixed ? value / 65536 : value;
    return ((degrees % 360) + 360) % 360;
}

/**
 * Attributes of the `v:shadow` child of a VML shape; only the attributes that are written are present.
 *
 * @private
 */
export interface VmlShadow {
    on?: boolean;
    type?: string;
    color?: string;
    offset?: string;
    offset2?: string;
    opacity?: string;
    obscured?: boolean;
    matrix?: string;
    color2?: string;
    origin?: string;
}

/**
 * Reads the `v:shadow` child of the shape that owns the coordinate space.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {VmlShadow | undefined} The written attributes; undefined when the shape has no `v:shadow`.
 * @private
 */
export function readVmlShadow(root: OpenXmlElement): VmlShadow | undefined {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    const shadow: OpenXmlChild | undefined = el === undefined ? undefined : el.children.find((child: OpenXmlChild) =>
        child.kind === 'element' && child.namespaceUri === VML_NS && child.localName === 'shadow');
    if (shadow === undefined || shadow.kind !== 'element') {
        return undefined;
    }
    const result: VmlShadow = {};
    const on: boolean | undefined = parseVmlBoolean(readAttr(shadow, 'on'));
    const obscured: boolean | undefined = parseVmlBoolean(readAttr(shadow, 'obscured'));
    if (on !== undefined) { result.on = on; }
    if (obscured !== undefined) { result.obscured = obscured; }
    const text: (name: string) => string | undefined = (name: string): string | undefined => readAttr(shadow, name);
    if (text('type') !== undefined) { result.type = text('type'); }
    if (text('color') !== undefined) { result.color = text('color'); }
    if (text('offset') !== undefined) { result.offset = text('offset'); }
    if (text('offset2') !== undefined) { result.offset2 = text('offset2'); }
    if (text('opacity') !== undefined) { result.opacity = text('opacity'); }
    if (text('matrix') !== undefined) { result.matrix = text('matrix'); }
    if (text('color2') !== undefined) { result.color2 = text('color2'); }
    if (text('origin') !== undefined) { result.origin = text('origin'); }
    return result;
}

/**
 * Derives the endpoints of a straight connector `v:shape` (no `from`/`to`) from its `style` position and size and its flips: the
 * line runs from the top-left to the bottom-right corner, and each flip swaps the ends of its axis.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {Object | undefined} The endpoints in points; undefined when the shape is not a connector or has no style width and height.
 * @private
 */
export function readVmlConnectorEndpoints(root: OpenXmlElement): { from: VmlPair; to: VmlPair } | undefined {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    if (el === undefined || el.localName === 'line' || !isVmlLineShape(root)) {
        return undefined;
    }
    const width: number | undefined = readVmlStyleLength(root, 'width');
    const height: number | undefined = readVmlStyleLength(root, 'height');
    if (width === undefined || height === undefined) {
        return undefined;
    }
    const left: number | undefined = readVmlPosition(root, 'horizontal');
    const top: number | undefined = readVmlPosition(root, 'vertical');
    const x: number = left === undefined ? 0 : left;
    const y: number = top === undefined ? 0 : top;
    const flip: { horizontal: boolean; vertical: boolean } = readVmlFlip(root);
    return {
        from: { x: flip.horizontal ? x + width : x, y: flip.vertical ? y + height : y },
        to: { x: flip.horizontal ? x : x + width, y: flip.vertical ? y : y + height }
    };
}

/**
 * Whether the shape that owns the coordinate space is a straight line or connector: a `v:line`, a shape with
 * `o:connectortype`, or a shape of one of the connector types `_x0000_t32` to `_x0000_t40`.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {boolean} True for a line or connector.
 * @private
 */
export function isVmlLineShape(root: OpenXmlElement): boolean {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    return el !== undefined && (el.localName === 'line' || readVmlOfficeAttribute(root, 'connectortype') !== undefined
        || /^#_x0000_t(3[2-9]|40)$/.test(readAttr(el, 'type') || ''));
}

/**
 * Whether a `v:stroke` child turns the outline off (`on="f"`).
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {boolean} True when the outline is turned off.
 * @private
 */
export function isVmlStrokeOff(root: OpenXmlElement): boolean {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    return el !== undefined && el.children.some((child: OpenXmlChild) => child.kind === 'element'
        && child.namespaceUri === VML_NS && child.localName === 'stroke' && parseVmlBoolean(readAttr(child, 'on')) === false);
}

/**
 * Reads the `flip` style (`x`, `y`, `xy`, `yx`, `x y`).
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {Object} The flip of each axis.
 * @private
 */
export function readVmlFlip(root: OpenXmlElement): { horizontal: boolean; vertical: boolean } {
    const text: string | undefined = readVmlStyleValue(root, 'flip');
    const value: string = text === undefined ? '' : text.replace(/\s+/g, '').toLowerCase();
    const both: boolean = value === 'xy' || value === 'yx';
    return { horizontal: both || value === 'x', vertical: both || value === 'y' };
}

/**
 * Reads the `w10:wrap` element of a shape.
 *
 * @param {OpenXmlElement} root - The residual root.
 * @returns {Object | undefined} The `type` and `side`; undefined when the shape has no `w10:wrap`.
 * @private
 */
export function readVmlWrap(root: OpenXmlElement): { type?: string; side?: string } | undefined {
    if (root.namespaceUri === 'urn:schemas-microsoft-com:office:word' && root.localName === 'wrap') {
        const type: OpenXmlAttribute | undefined = root.attributes.find((a: OpenXmlAttribute) => a.localName === 'type');
        const side: OpenXmlAttribute | undefined = root.attributes.find((a: OpenXmlAttribute) => a.localName === 'side');
        return { type: type === undefined ? undefined : type.value, side: side === undefined ? undefined : side.value };
    }
    for (const child of root.children) {
        if (child.kind === 'element') {
            const found: { type?: string; side?: string } | undefined = readVmlWrap(child);
            if (found !== undefined) {
                return found;
            }
        }
    }
    return undefined;
}

/**
 * The modeled members written back onto a VML shape: style entries and attributes (a null value removes the entry), the
 * `o:` attributes, the `v:textbox/@inset` and the `w10:wrap` element.
 *
 * @private
 */
export interface VmlShapePatch {
    style: { [property: string]: string | null };
    attributes: { [name: string]: string | null };
    officeAttributes: { [name: string]: string | null };
    inset?: string | null;
    wrap?: { type: string | null; side: string | null };
}

const OFFICE_NS: string = 'urn:schemas-microsoft-com:office:office';
const WORD_NS: string = 'urn:schemas-microsoft-com:office:word';

function setNamedAttr(el: OpenXmlElement, namespaceUri: string, prefix: string, name: string, value: string | null): void {
    const kept: OpenXmlAttribute[] = el.attributes.filter(
        (a: OpenXmlAttribute) => !(a.namespaceUri === namespaceUri && a.localName === name)
    );
    if (value !== null) {
        kept.push({ namespaceUri, localName: name, prefix, value });
    }
    (el as { attributes: ReadonlyArray<OpenXmlAttribute> }).attributes = kept;
}

function declareNamespace(el: OpenXmlElement, prefix: string, namespaceUri: string): void {
    if (!el.namespaceDeclarations.some((d: { prefix: string; namespaceUri: string }) => d.namespaceUri === namespaceUri)) {
        (el as { namespaceDeclarations: ReadonlyArray<{ prefix: string; namespaceUri: string }> }).namespaceDeclarations =
            el.namespaceDeclarations.concat([{ prefix, namespaceUri }]);
    }
}

/**
 * Writes the modeled shape members onto a cloned VML host; style entries and attributes that are not modeled are kept.
 *
 * @param {OpenXmlElement} root - The cloned residual root (mutated).
 * @param {VmlShapePatch} patch - The modeled members.
 * @returns {void} Nothing is returned.
 * @private
 */
export function patchVmlShape(root: OpenXmlElement, patch: VmlShapePatch): void {
    const el: OpenXmlElement | undefined = findVmlCoordinateElement(root);
    if (el === undefined) {
        return;
    }
    const keys: string[] = Object.keys(patch.style);
    if (keys.length > 0) {
        const entries: Array<[string, string]> = styleEntries(readAttr(el, 'style'));
        for (const key of keys) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the patch
            const value: string | null = patch.style[key];
            const at: number = entries.findIndex((e: [string, string]) => e[0] === key);
            if (value === null) {
                if (at >= 0) {
                    entries.splice(at, 1);
                }
            } else if (at >= 0) {
                entries[at as number] = [key, value];
            } else {
                entries.push([key, value]);
            }
        }
        setAttr(el, 'style', entries.map((e: [string, string]) => e[0] + ':' + e[1]).join(';'));
    }
    for (const name of Object.keys(patch.attributes)) {
        // eslint-disable-next-line security/detect-object-injection -- name comes from Object.keys of the patch
        setNamedAttr(el, '', '', name, patch.attributes[name]);
    }
    for (const name of Object.keys(patch.officeAttributes)) {
        declareNamespace(el, 'o', OFFICE_NS);
        // eslint-disable-next-line security/detect-object-injection -- name comes from Object.keys of the patch
        setNamedAttr(el, OFFICE_NS, 'o', name, patch.officeAttributes[name]);
    }
    if (patch.inset !== undefined) {
        const textbox: OpenXmlElement | undefined = findVmlTextboxElement(el);
        if (textbox !== undefined) {
            setNamedAttr(textbox, '', '', 'inset', patch.inset);
        }
    }
    if (patch.wrap !== undefined) {
        const children: OpenXmlElement['children'] = el.children.filter((c: OpenXmlElement['children'][number]) =>
            !(c.kind === 'element' && c.namespaceUri === WORD_NS && c.localName === 'wrap'));
        const attributes: OpenXmlAttribute[] = [];
        if (patch.wrap.type !== null) {
            attributes.push({ namespaceUri: '', localName: 'type', prefix: '', value: patch.wrap.type });
        }
        if (patch.wrap.side !== null) {
            attributes.push({ namespaceUri: '', localName: 'side', prefix: '', value: patch.wrap.side });
        }
        const wrapElement: OpenXmlElement = {
            kind: 'element', namespaceUri: WORD_NS, localName: 'wrap', prefix: 'w10', attributes,
            namespaceDeclarations: [{ prefix: 'w10', namespaceUri: WORD_NS }], children: []
        };
        (el as { children: OpenXmlElement['children'] }).children = attributes.length > 0 ? children.concat([wrapElement]) : children;
    }
}
