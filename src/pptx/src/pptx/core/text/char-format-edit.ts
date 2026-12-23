/**
 * Reads and edits direct character formatting on one `a:rPr` / `a:endParaRPr` carrier.
 *
 * @remarks Editing replaces `children` / `attributes` arrays on a detached clone only; callers decide whether the clone
 * differs from the original. Unknown attributes and children are preserved. Child order follows `CT_TextCharacterProperties`.
 * Internal.
 */
import { OoxmlAttribute, OoxmlElement, OoxmlText } from '../xml/dom';
import { asMutable, findChild, getAttr } from '../shapes/dom-utils';
import { ShapeTextError, partNameOptions } from '../shapes/errors';
import { isTextStrikeType, isTextUnderlineType, TextStrikeTypeValue, TextUnderlineTypeValue } from './font-types';
import { TextColorSetting, TextColorState, TextFormattingOptions } from './text-format-types';
import { arrayIncludes } from '../util/es5-compat';
import { Font } from './font';
import { SCHEME_COLOR_VALS } from '../theme/constants';

/** One normalized, validated property edit; `value === undefined` clears the property. @internal */
export type CharFormatEdit =
    { readonly key: 'bold' | 'italic'; readonly value: boolean | undefined } |
    { readonly key: 'underline'; readonly value: TextUnderlineTypeValue | undefined } |
    { readonly key: 'strikeType'; readonly value: TextStrikeTypeValue | undefined } |
    { readonly key: 'fontSize' | 'fontName'; readonly value: number | string | undefined } |
    { readonly key: 'color'; readonly value: TextColorSetting | undefined };

/** Direct values read from one carrier. @internal */
export interface DirectCharFormat {
    readonly bold: boolean | undefined;
    readonly italic: boolean | undefined;
    readonly underline: TextUnderlineTypeValue | undefined;
    readonly strikeType: TextStrikeTypeValue | undefined;
    readonly fontSize: number | undefined;
    readonly fontName: string | undefined;
    readonly color: TextColorState | undefined;
}

const FILL_NAMES: ReadonlyArray<string> = ['noFill', 'solidFill', 'gradFill', 'blipFill', 'pattFill', 'grpFill'];

/**
 * @param {TextFormattingOptions} options - Authored overrides; key presence selects the property.
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {CharFormatEdit[]} Validated edits in a fixed order; an empty list for an empty object.
 * @throws {ShapeTextError} Invalid value; nothing has been written.
 * @internal
 */
export function normalizeFormatOptions(options: TextFormattingOptions, partName: string | undefined): CharFormatEdit[] {
    if (options === null || typeof options !== 'object') {
        throw new ShapeTextError('Text formatting must be an object', partNameOptions(partName));
    }
    const has = (key: string): boolean => Object.prototype.hasOwnProperty.call(options, key);
    const blank = (value: unknown): boolean => value === undefined || value === null;
    const edits: CharFormatEdit[] = [];
    const booleanEdit = (key: 'bold' | 'italic', value: boolean | undefined): void => {
        if (!has(key)) { return; }
        if (!blank(value) && typeof value !== 'boolean') { throw new ShapeTextError(key + ' must be a boolean', partNameOptions(partName)); }
        edits.push({ key, value: blank(value) ? undefined : value });
    };
    booleanEdit('bold', options.bold);
    booleanEdit('italic', options.italic);
    if (has('underline')) {
        const value: string | undefined = options.underline;
        if (!blank(value) && (typeof value !== 'string' || !isTextUnderlineType(value))) {
            throw new ShapeTextError('underline must be a TextUnderlineType token', partNameOptions(partName));
        }
        edits.push({ key: 'underline', value: blank(value) ? undefined : value });
    }
    if (has('strikeType')) {
        const value: string | undefined = options.strikeType;
        if (blank(value)) { edits.push({ key: 'strikeType', value: undefined }); }
        else if (typeof value === 'string' && isTextStrikeType(value)) { edits.push({ key: 'strikeType', value }); }
        else { throw new ShapeTextError('strikeType must be a TextStrikeType token', partNameOptions(partName)); }
    }
    if (has('fontSize')) {
        const value: number | undefined = options.fontSize;
        if (!blank(value)) {
            const hundredths: number = typeof value === 'number' ? Math.round(value * 100) : NaN;
            if (!Number.isFinite(hundredths) || hundredths < 100 || hundredths > 400000) {
                throw new ShapeTextError('fontSize must be between 1 and 4000 points', partNameOptions(partName));
            }
        }
        edits.push({ key: 'fontSize', value: blank(value) ? undefined : value });
    }
    if (has('fontName')) {
        const value: string | undefined = options.fontName;
        if (!blank(value) && (typeof value !== 'string' || value.length === 0)) {
            throw new ShapeTextError('fontName must be a non-empty string', partNameOptions(partName));
        }
        edits.push({ key: 'fontName', value: blank(value) ? undefined : value });
    }
    if (has('color')) {
        const value: TextColorSetting | undefined = options.color;
        edits.push({ key: 'color', value: value === undefined || value === null ? undefined : validateColor(value, partName) });
    }
    return edits;
}

/**
 * @param {TextColorSetting} color - Authored colour.
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {TextColorSetting} Canonical colour (`#RRGGBB` upper case).
 */
function validateColor(color: TextColorSetting, partName: string | undefined): TextColorSetting {
    if (color === null || typeof color !== 'object') { throw new ShapeTextError('Invalid text colour', partNameOptions(partName)); }
    if (color.kind === 'rgb') {
        const match: RegExpExecArray | null = /^#?([0-9a-fA-F]{6})$/.exec(String(color.rgb));
        if (match === null) { throw new ShapeTextError('Text colour rgb must be #RRGGBB', partNameOptions(partName)); }
        return { kind: 'rgb', rgb: '#' + match[1].toUpperCase() };
    }
    if (color.kind === 'theme') {
        if (typeof color.theme !== 'string' || !arrayIncludes(SCHEME_COLOR_VALS, color.theme)) {
            throw new ShapeTextError('Text colour theme must be an ST_SchemeColorVal token', partNameOptions(partName));
        }
        const checked = (name: string, value: number | undefined): void => {
            if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 10000)) {
                throw new ShapeTextError(name + ' must be a percentage between 0 and 10000', partNameOptions(partName));
            }
        };
        checked('lumMod', color.lumMod); checked('lumOff', color.lumOff);
        return { kind: 'theme', theme: color.theme,
            ...(color.lumMod === undefined ? {} : { lumMod: color.lumMod }),
            ...(color.lumOff === undefined ? {} : { lumOff: color.lumOff }) };
    }
    throw new ShapeTextError('Text colour kind must be rgb or theme', partNameOptions(partName));
}

/**
 * Applies edits to a DETACHED carrier (a clone owned by the caller) through the existing {@link Font} setters.
 *
 * @remarks The `Font` setters cannot clear `@b` / `@i` and cannot write theme colour transforms, so those two cases
 * are written here; everything else is delegated.
 * @param {OoxmlElement} properties - Detached `rPr` / `endParaRPr`.
 * @param {ReadonlyArray<CharFormatEdit>} edits - Validated edits.
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {void} Mutates `properties`.
 * @internal
 */
export function applyCharFormatEdits(properties: OoxmlElement, edits: ReadonlyArray<CharFormatEdit>, partName: string | undefined): void {
    const font: Font = new Font({ partName, onMutate: undefined, tryGetCharProps: () => properties, ensureCharProps: () => properties });
    edits.forEach((edit: CharFormatEdit): void => {
        switch (edit.key) {
        case 'bold': if (edit.value === undefined) { setAttribute(properties, 'b', undefined); } else { font.bold = edit.value; } break;
        case 'italic': if (edit.value === undefined) { setAttribute(properties, 'i', undefined); } else { font.italic = edit.value; } break;
        case 'underline': font.underline = edit.value; break;
        case 'strikeType': font.strikeType = edit.value; break;
        case 'fontSize': font.fontSize = edit.value === undefined ? undefined : Number(edit.value); break;
        case 'fontName': font.fontName = edit.value === undefined ? undefined : String(edit.value); break;
        default: writeColor(font, properties, edit.value);
        }
    });
}

/**
 * @param {Font} font - Existing font setters over the detached carrier.
 * @param {OoxmlElement} properties - Detached carrier.
 * @param {TextColorSetting | undefined} color - Validated colour, or `undefined` to clear any direct glyph fill.
 * @returns {void} Solid fill written through `Font`; luminance transforms appended to the scheme colour.
 */
function writeColor(font: Font, properties: OoxmlElement, color: TextColorSetting | undefined): void {
    if (color === undefined) { font.clearFill(); return; }
    if (color.kind === 'rgb') { font.setSolidFill({ kind: 'srgb', val: color.rgb.slice(1) }); return; }
    font.setSolidFill({ kind: 'scheme', val: color.theme });
    const fill: OoxmlElement | undefined = findChild(properties, properties.namespaceUri, 'solidFill');
    const scheme: OoxmlElement | undefined = fill === undefined ? undefined : findChild(fill, properties.namespaceUri, 'schemeClr');
    if (scheme === undefined) { return; }
    const transform = (name: string, value: number): OoxmlElement => ({ kind: 'element', namespaceUri: properties.namespaceUri, localName: name,
        prefixHint: properties.prefixHint === undefined ? 'a' : properties.prefixHint,
        attributes: [{ namespaceUri: '', localName: 'val', value: String(Math.round(value * 1000)) }], children: [] });
    const added: OoxmlElement[] = [];
    if (color.lumMod !== undefined) { added.push(transform('lumMod', color.lumMod)); }
    if (color.lumOff !== undefined) { added.push(transform('lumOff', color.lumOff)); }
    asMutable(scheme).children = added;
}

/**
 * @param {OoxmlElement | undefined} properties - Carrier, or absent.
 * @returns {DirectCharFormat} Direct values; never inherited ones.
 * @internal
 */
export function readDirectCharFormat(properties: OoxmlElement | undefined): DirectCharFormat {
    if (properties === undefined) {
        return { bold: undefined, italic: undefined, underline: undefined, strikeType: undefined,
            fontSize: undefined, fontName: undefined, color: undefined };
    }
    const ns: string = properties.namespaceUri;
    const bool = (name: string): boolean | undefined => {
        const raw: string | undefined = getAttr(properties, '', name);
        return raw === '1' || raw === 'true' ? true : raw === '0' || raw === 'false' ? false : undefined;
    };
    const underline: string | undefined = getAttr(properties, '', 'u');
    const strike: string | undefined = getAttr(properties, '', 'strike');
    const size: string | undefined = getAttr(properties, '', 'sz');
    const latin: OoxmlElement | undefined = findChild(properties, ns, 'latin');
    return {
        bold: bool('b'), italic: bool('i'),
        underline: underline !== undefined && isTextUnderlineType(underline) ? underline : undefined,
        strikeType: strike !== undefined && isTextStrikeType(strike) ? strike : undefined,
        fontSize: size !== undefined && /^\d+$/.test(size) ? Number(size) / 100 : undefined,
        fontName: latin === undefined ? undefined : getAttr(latin, '', 'typeface'),
        color: readColor(properties)
    };
}

/**
 * @param {OoxmlElement} properties - Carrier.
 * @returns {TextColorState | undefined} Direct glyph paint, if authored.
 */
function readColor(properties: OoxmlElement): TextColorState | undefined {
    const ns: string = properties.namespaceUri;
    const fill: OoxmlElement | undefined = properties.children.find((child: OoxmlElement | OoxmlText): child is OoxmlElement =>
        child.kind === 'element' && child.namespaceUri === ns && arrayIncludes(FILL_NAMES, child.localName));
    if (fill === undefined) { return undefined; }
    if (fill.localName !== 'solidFill') { return { kind: 'other', description: fill.localName }; }
    const color: OoxmlElement | undefined = fill.children.find((child: OoxmlElement | OoxmlText): child is OoxmlElement =>
        child.kind === 'element');
    if (color === undefined) { return { kind: 'other', description: 'solidFill' }; }
    const transforms: OoxmlElement[] = color.children.filter((child: OoxmlElement | OoxmlText): child is OoxmlElement =>
        child.kind === 'element');
    const val: string | undefined = getAttr(color, '', 'val');
    if (color.localName === 'srgbClr' && val !== undefined && transforms.length === 0 && /^[0-9a-fA-F]{6}$/.test(val)) {
        return { kind: 'rgb', rgb: '#' + val.toUpperCase() };
    }
    if (color.localName === 'schemeClr' && val !== undefined &&
        transforms.every((t: OoxmlElement): boolean => t.localName === 'lumMod' || t.localName === 'lumOff')) {
        let lumMod: number | undefined; let lumOff: number | undefined;
        transforms.forEach((t: OoxmlElement): void => {
            const amount: number = Number(getAttr(t, '', 'val'));
            if (!Number.isFinite(amount)) { return; }
            if (t.localName === 'lumMod') { lumMod = amount / 1000; } else { lumOff = amount / 1000; }
        });
        return { kind: 'theme', theme: val, ...(lumMod === undefined ? {} : { lumMod }), ...(lumOff === undefined ? {} : { lumOff }) };
    }
    return { kind: 'other', description: 'solidFill:' + color.localName };
}

/**
 * @param {TextColorState | undefined} value - Direct colour.
 * @returns {string} Stable comparison key.
 * @internal
 */
export function colorKey(value: TextColorState | undefined): string {
    return value === undefined ? '' : JSON.stringify(value);
}

/**
 * @param {OoxmlElement} properties - Detached carrier.
 * @param {string} name - Attribute local name.
 * @param {string | undefined} value - New value, or undefined to remove.
 * @returns {void} Keeps other attributes and their order.
 */
function setAttribute(properties: OoxmlElement, name: string, value: string | undefined): void {
    const rest: OoxmlAttribute[] = properties.attributes.filter((a: OoxmlAttribute): boolean => !(a.namespaceUri === '' && a.localName === name));
    const existing: OoxmlAttribute | undefined = properties.attributes.find((a: OoxmlAttribute): boolean => a.namespaceUri === '' && a.localName === name);
    if (value === undefined) { asMutable(properties).attributes = rest; return; }
    if (existing === undefined) { asMutable(properties).attributes = rest.concat([{ namespaceUri: '', localName: name, value }]); return; }
    asMutable(properties).attributes = properties.attributes.map((a: OoxmlAttribute): OoxmlAttribute => a === existing ? { ...a, value } : a);
}
