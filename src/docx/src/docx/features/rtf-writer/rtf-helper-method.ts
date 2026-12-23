/* eslint-disable security/detect-object-injection -- keys are font entry / color keys built from font names and r,g,b values, and integer indexes into fixed tables */
/**
 * Helper methods of the RTF writer: a port of DocIO's `RtfHelperMethod.cs` plus the helpers `RtfWriter.cs` keeps inline
 * (settings tokens, previous paragraph comparison, paragraph end conditions) and the constants of `RtfNavigator`.
 *
 * The C# methods write to byte streams; here every builder returns text, and the state that the C# keeps in fields lives on
 * the writer (`font text`, `color text`, `font entries`, `color table`...). All output is ASCII.
 *
 * Differences from the reference:
 * - `prepareText` and `replaceUnicode` write `\uN?` with the unsigned code unit (as the C# does and as the reference RTF files show).
 * - `appendFont` encodes the name of a non Latin font in the GBK code page (what .NET calls "GB2312"): the table is built once from
 *   the platform `TextDecoder`; a character that has no GBK code is written as `?` as the .NET encoder does.
 * - A font name that is empty is written as `Times New Roman` (the C# throws).
 * - The settings flags the EJ2 model has no getter for (`autoHyphenation`, `splitPgBreakAndParaMark`, `usePrinterMetrics`,
 *   `noSpaceRaiseLower`) are read from the serialized settings part.
 *
 * Not supported by the EJ2 model: `FieldType.FieldTOC` and `FieldType.FieldTOA` (no such member in EJ2's `FieldType`); they have
 * no field type text, as in the default branch of `BuildFieldType`.
 */
import { WordDocument } from '../document/document';
import { Paragraph } from '../document/paragraph';
import { Body } from '../document/body';
import { BodyItem } from '../document/body-item';
import { Section } from '../document/section';
import { HeaderFooter } from '../document/headers-footers';
import { Table, TableCell } from '../tables/index';
import { TextRange } from '../document/text-range';
import { EntityType } from '../document/entity-type';
import { CharacterFormat, CharacterFormatSnapshot, CharacterFontsRecord } from '../document/character-format';
import { halfPointsToPoint } from '../document/length';
import { Color, colorToHexWire } from '../document/color';
import { ParagraphStyle, Style } from '../styles/style-base';
import { stylesFor } from '../styles/index';
import { ThemeFontSlot, ThemePart, themeFor } from '../styles/theme';
import { ModeledRunProperties } from '../styles/run-properties';
import { _RTF_BUILTIN_STYLE_NAMES } from '../rtf/dest/builtin-style-names';
import { BlockContentControl } from '../content-controls/index';
import { Field, FieldMark, FieldMarkType, FieldType, CheckBoxFormField, DropDownFormField } from '../fields/index';
import { settingsFor } from '../settings/index';
import { Comment } from '../comments/index';
import { _RtfWriter } from './rtf-writer';

// ---------------------------------------------------------------------------------------------------------------------
// Constants (RtfNavigator and the constants of RtfWriter.cs)
// ---------------------------------------------------------------------------------------------------------------------

/** Twips in a point (`RtfNavigator.c_twentiethOfPoint`). */
export const TWENTIETH_OF_POINT: number = 20;
/** `RtfNavigator.c_two`. */
export const TWO: number = 2;
/** `RtfNavigator.c_quaterPoint`. */
export const QUATER_POINT: number = 4;
/** `RtfNavigator.c_fiftiethOfPoint`. */
export const FIFTIETH_OF_POINT: number = 50;
/** `RtfNavigator.c_thirtyfive`. */
export const THIRTYFIVE: number = 35.5;
/** The symbol that starts a footnote reference in the text (`DEF_FOOTNOTE_SYMBOL`). */
export const DEF_FOOTNOTE_SYMBOL: string = '\u0002';
/** The font used when a name is missing (`DEF_FONT_NAME`). */
export const DEF_FONT_NAME: string = 'Times New Roman';
/** The font size of a character format that nothing sets (`WCharacterFormat` default), in points. */
export const DEF_FONT_SIZE: number = 10;
/** The backslash (`c_slashSymbol`). */
export const SLASH_SYMBOL: string = '\\';
/** `c_lineBreak`. */
export const LINE_BREAK: string = '\u000B';
/** `c_transfer` (no-break space). */
export const TRANSFER: string = '\u00A0';
/** `c_symbol8226` (bullet). */
export const SYMBOL_8226: string = '\u2022';
/** `c_doubleOpenQuote`. */
export const DOUBLE_OPEN_QUOTE: string = '\u201C';
/** `c_doubleCloseQuote`. */
export const DOUBLE_CLOSE_QUOTE: string = '\u201D';

/**
 * The flags of the unmanaged call that converts an EMF into a WMF (`RtfNavigator.EmfToWmfBitsFlags`). The conversion is not ported;
 * the enum stays for the modules that name the flags.
 */
export enum EmfToWmfBitsFlags {
    EmfToWmfBitsFlagsDefault = 0x00000000,
    EmfToWmfBitsFlagsEmbedEmf = 0x00000001,
    EmfToWmfBitsFlagsIncludePlaceable = 0x00000002,
    EmfToWmfBitsFlagsNoXORClip = 0x00000004
}

/** Row borders (`RtfWriter.BorderType`). */
export enum RtfBorderType {
    Right,
    Left,
    Top,
    Bottom
}

// ---------------------------------------------------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------------------------------------------------

/**
 * A color as red, green and blue components (0 to 255).
 *
 * @private
 */
export interface _RtfRgb {
    r: number;
    g: number;
    b: number;
}

/** A color as the writer takes it: a named color, an `RRGGBB` hex text or the components. */
export type _RtfColorInput = Color | string | _RtfRgb;

/**
 * Converts an `RRGGBB` text (optionally with a leading `#`) into components.
 *
 * @param {string} hex - The hex text.
 * @returns {_RtfRgb | undefined} The components, or `undefined` when the text is not a color.
 * @private
 */
export function hexToRgb(hex: string): _RtfRgb | undefined {
    if (hex === undefined || hex === null) {
        return undefined;
    }
    const text: string = hex.charAt(0) === '#' ? hex.substring(1) : hex;
    if (!/^[0-9A-Fa-f]{6}$/.test(text)) {
        return undefined;
    }
    return {
        r: parseInt(text.substring(0, 2), 16),
        g: parseInt(text.substring(2, 4), 16),
        b: parseInt(text.substring(4, 6), 16)
    };
}

/**
 * Converts a color into components.
 *
 * @param {_RtfColorInput | undefined} color - The color.
 * @returns {_RtfRgb | undefined} The components, or `undefined` for an empty color (`Color.Empty` in the reference): no color,
 * `Color.Transparent` or text that is not a color.
 * @private
 */
export function colorToRgb(color: _RtfColorInput | undefined): _RtfRgb | undefined {
    if (color === undefined || color === null) {
        return undefined;
    }
    if (typeof color === 'string') {
        return hexToRgb(color);
    }
    if (typeof color === 'number') {
        if (color === Color.Transparent) {
            return undefined;
        }
        return hexToRgb(colorToHexWire(color));
    }
    return { r: color.r, g: color.g, b: color.b };
}

/**
 * The name of a named color (the `Name` of a .NET known color), or an empty string when the color is not a named color.
 *
 * @param {_RtfColorInput | undefined} color - The color.
 * @returns {string} The name.
 */
function namedColorName(color: _RtfColorInput | undefined): string {
    if (typeof color === 'number' && color !== Color.Transparent) {
        return Color[color];
    }
    return '';
}

/** One entry of the Word highlight palette (`WordColor.ColorsArray`, index 1 to 16). */
interface WordPaletteEntry {
    name: string;
    r: number;
    g: number;
    b: number;
}

/** `WordColor.ArgbArray` with the names of `WordColor.ColorsArray`; the entry 0 is the automatic color. */
const WORD_PALETTE: WordPaletteEntry[] = [
    { name: '', r: 0, g: 0, b: 0 },
    { name: 'Black', r: 0, g: 0, b: 0 },
    { name: 'Blue', r: 0, g: 0, b: 255 },
    { name: 'Cyan', r: 0, g: 255, b: 255 },
    { name: 'Green', r: 0, g: 128, b: 0 },
    { name: 'Magenta', r: 255, g: 0, b: 255 },
    { name: 'Red', r: 255, g: 0, b: 0 },
    { name: 'Yellow', r: 255, g: 255, b: 0 },
    { name: 'White', r: 255, g: 255, b: 255 },
    { name: 'DarkBlue', r: 0, g: 0, b: 139 },
    { name: 'DarkCyan', r: 0, g: 139, b: 139 },
    { name: 'DarkGreen', r: 0, g: 100, b: 0 },
    { name: 'DarkMagenta', r: 139, g: 0, b: 139 },
    { name: 'DarkRed', r: 139, g: 0, b: 0 },
    { name: 'Gold', r: 255, g: 215, b: 0 },
    { name: '', r: 128, g: 128, b: 128 },
    { name: 'LightGray', r: 211, g: 211, b: 211 }
];

/**
 * Gets the entry of the Word palette nearest to a color (`WordColor.ConvertColorToId` and `WordColor.ColorsArray`).
 * Of equal distances the last entry wins, as in the reference.
 *
 * @param {_RtfRgb} rgb - The color.
 * @returns {WordPaletteEntry} The palette entry.
 */
function nearestWordColor(rgb: _RtfRgb): WordPaletteEntry {
    let best: number = 1;
    let bestDistance: number = Infinity;
    for (let i: number = 0; i < WORD_PALETTE.length; i++) {
        const entry: WordPaletteEntry = WORD_PALETTE[i];
        const distance: number = Math.abs(entry.r - rgb.r) + Math.abs(entry.g - rgb.g) + Math.abs(entry.b - rgb.b);
        if (distance <= bestDistance) {
            best = i;
            bestDistance = distance;
        }
    }
    return WORD_PALETTE[best];
}

/**
 * Adds a color to the color table when it is new and returns the token that uses it (`BuildColor`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_RtfRgb} rgb - The color.
 * @param {string} attributeStr - The token that takes the color index, for example `\cf`.
 * @param {boolean} [isNamed] - True for a named (known) color: the .NET `Color` structure compares the name too, so a named color
 * and the same components built with `FromArgb` are two entries of the color table.
 * @returns {string} The token with the index of the color in the color table.
 */
export function buildColorRgb(w: _RtfWriter, rgb: _RtfRgb, attributeStr: string, isNamed?: boolean): string {
    const key: string = (isNamed === true ? 'n' : '') + rgb.r + ',' + rgb.g + ',' + rgb.b;
    if (Object.prototype.hasOwnProperty.call(w.colorTable, key)) {
        return attributeStr + w.colorTable[key];
    }
    w.colorTable[key] = w.colorId;
    w.colorText += '\\red' + rgb.r + '\\green' + rgb.g + '\\blue' + rgb.b + ';' + '\r\n';
    return attributeStr + getNextColorId(w);
}

/**
 * Adds a color to the color table when it is new and returns the token that uses it (`BuildColor`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_RtfColorInput | undefined} color - The color; no color and `Color.Transparent` give an empty string.
 * @param {string} attributeStr - The token that takes the color index, for example `\cf`.
 * @returns {string} The token, or an empty string for an empty color.
 */
export function buildColor(w: _RtfWriter, color: _RtfColorInput | undefined, attributeStr: string): string {
    const rgb: _RtfRgb | undefined = colorToRgb(color);
    if (rgb === undefined) {
        return '';
    }
    return buildColorRgb(w, rgb, attributeStr, typeof color === 'number');
}

/**
 * Builds a color token for a named color (`BuildNamedColor`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_RtfColorInput} color - The color.
 * @param {string} value - The token that takes the color index.
 * @returns {string} The token.
 */
export function buildNamedColor(w: _RtfWriter, color: _RtfColorInput, value: string): string {
    let mapped: _RtfRgb | undefined;
    switch (namedColorName(color)) {
    case 'Maroon':
        mapped = { r: 128, g: 0, b: 0 };
        break;
    case 'Green':
        mapped = { r: 0, g: 128, b: 0 };
        break;
    case 'Olive':
        mapped = { r: 128, g: 128, b: 0 };
        break;
    case 'Navy':
        mapped = { r: 0, g: 0, b: 128 };
        break;
    case 'Purple':
        mapped = { r: 128, g: 0, b: 128 };
        break;
    case 'Teal':
        mapped = { r: 0, g: 128, b: 128 };
        break;
    case 'Red':
        mapped = { r: 255, g: 0, b: 0 };
        break;
    case 'Lime':
        mapped = { r: 0, g: 255, b: 0 };
        break;
    case 'Yellow':
        mapped = { r: 255, g: 255, b: 0 };
        break;
    case 'Blue':
        mapped = { r: 0, g: 0, b: 255 };
        break;
    case 'Fuchsia':
        mapped = { r: 255, g: 0, b: 255 };
        break;
    case 'Aqua':
        mapped = { r: 0, g: 255, b: 255 };
        break;
    case 'Gold':
        mapped = { r: 255, g: 215, b: 0 };
        break;
    default:
        break;
    }
    return buildColor(w, mapped !== undefined ? mapped : color, value);
}

/**
 * Builds a color token for a highlight color given by the name of the color (`BuildHighlightNamedColor`): the names that the
 * highlight palette of Word spells differently from the .NET named colors get their own components.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} name - The name of the named color, or an empty string for a color that has no name.
 * @param {_RtfRgb} rgb - The components of the color.
 * @param {string} value - The token that takes the color index.
 * @returns {string} The token.
 */
function buildHighlightByName(w: _RtfWriter, name: string, rgb: _RtfRgb, value: string): string {
    let mapped: _RtfRgb | undefined;
    switch (name) {
    case 'Maroon':
        mapped = { r: 255, g: 0, b: 0 };
        break;
    case 'Green':
        mapped = { r: 0, g: 255, b: 0 };
        break;
    case 'Olive':
        mapped = { r: 128, g: 128, b: 0 };
        break;
    case 'Navy':
        mapped = { r: 0, g: 0, b: 128 };
        break;
    case 'Purple':
        mapped = { r: 255, g: 0, b: 255 };
        break;
    case 'Teal':
        mapped = { r: 0, g: 255, b: 255 };
        break;
    case 'Red':
        mapped = { r: 255, g: 0, b: 0 };
        break;
    case 'Lime':
        mapped = { r: 0, g: 128, b: 0 };
        break;
    case 'Yellow':
        mapped = { r: 255, g: 255, b: 0 };
        break;
    case 'Blue':
        mapped = { r: 0, g: 0, b: 255 };
        break;
    case 'Fuchsia':
        mapped = { r: 128, g: 0, b: 128 };
        break;
    case 'Aqua':
        mapped = { r: 0, g: 128, b: 128 };
        break;
    case 'Gold':
        mapped = { r: 128, g: 100, b: 0 };
        break;
    default:
        break;
    }
    return buildColorRgb(w, mapped !== undefined ? mapped : rgb, value);
}

/**
 * Builds a color token for a highlight color (`BuildHighlightNamedColor`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_RtfColorInput} color - The color; a named color keeps its name, as the .NET known color does.
 * @param {string} value - The token that takes the color index.
 * @returns {string} The token, or an empty string for an empty color.
 */
export function buildHighlightNamedColor(w: _RtfWriter, color: _RtfColorInput, value: string): string {
    const rgb: _RtfRgb | undefined = colorToRgb(color);
    if (rgb === undefined) {
        return '';
    }
    return buildHighlightByName(w, namedColorName(color), rgb, value);
}

/**
 * Builds the token of a color of a character format (`BuildColorValue`).
 *
 * The reference takes the format, the color and the key of the option; the EJ2 model has no key based `HasValue` for colors, so the
 * caller passes the answers: whether the format has the value and the color. A color that is a named color
 * (`Color` member) is written as a named color, an `RRGGBB` text or components as a plain color. A highlight color is first
 * replaced by the nearest color of the Word highlight palette.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {boolean} hasValue - True when the character format owns the color (`cFormat.HasValue(optionKey)`).
 * @param {_RtfColorInput | undefined} color - The color of the character format.
 * @param {boolean} baseHasValue - True when the base (style) format owns the color; false when there is no base format.
 * @param {_RtfColorInput | undefined} baseColor - The color of the base character format.
 * @param {boolean} isHighlight - True for the highlight color (`WCharacterFormat.HighlightColorKey`).
 * @param {string} value - The token that takes the color index.
 * @returns {string} The token, or an empty string when neither format has a color.
 */
export function buildColorValue(w: _RtfWriter, hasValue: boolean, color: _RtfColorInput | undefined,
                                baseHasValue: boolean, baseColor: _RtfColorInput | undefined,
                                isHighlight: boolean, value: string): string {
    if (hasValue && colorToRgb(color) !== undefined) {
        return buildOneColorValue(w, color, isHighlight, value);
    }
    if (baseHasValue && colorToRgb(baseColor) !== undefined) {
        return buildOneColorValue(w, baseColor, isHighlight, value);
    }
    return '';
}

/**
 * Builds the token of one color of `buildColorValue`.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_RtfColorInput} color - The color (not empty).
 * @param {boolean} isHighlight - True for the highlight color.
 * @param {string} value - The token that takes the color index.
 * @returns {string} The token.
 */
function buildOneColorValue(w: _RtfWriter, color: _RtfColorInput, isHighlight: boolean, value: string): string {
    const rgb: _RtfRgb = colorToRgb(color);
    if (isHighlight) {
        const entry: WordPaletteEntry = nearestWordColor(rgb);
        const mapped: _RtfRgb = { r: entry.r, g: entry.g, b: entry.b };
        if (entry.name.length > 0) {
            return buildHighlightByName(w, entry.name, mapped, value);
        }
        return buildColorRgb(w, mapped, value);
    }
    if (namedColorName(color).length > 0) {
        return buildNamedColor(w, color, value);
    }
    return buildColorRgb(w, rgb, value);
}

/**
 * Gets the color of an RTF shape as the number the shape property takes (`GetRtfShapeColor`). The reference joins the unpadded
 * hex text of blue, green and red, reads it as a hex number and multiplies the number by 16 unless the color is one of the named
 * colors Red, Green, Blue or has a component of 128 or 192; this is reproduced as it is.
 *
 * @param {_RtfColorInput} color - The color; only a named color (`Color` member) counts as `Color.Red`, `Color.Green` or `Color.Blue`.
 * @returns {string} The number as text.
 */
export function getRtfShapeColor(color: _RtfColorInput): string {
    const rgb: _RtfRgb = colorToRgb(color) !== undefined ? colorToRgb(color) : { r: 0, g: 0, b: 0 };
    let value: number = parseInt(unpaddedHex(rgb.b) + unpaddedHex(rgb.g) + unpaddedHex(rgb.r), 16);
    const isNamedPrimary: boolean = typeof color === 'number'
        && (color === Color.Red || color === Color.Green || color === Color.Blue);
    if (!isNamedPrimary
        && (rgb.r !== 128 && rgb.g !== 128 && rgb.b !== 128)
        && (rgb.r !== 192 && rgb.g !== 192 && rgb.b !== 192)) {
        value *= 16;
    }
    return String(value);
}

/**
 * Gets the color of the page background as a number (`GetRtfPageBackgroundColor`): the unpadded hex text of blue, green and red
 * read as a hex number.
 *
 * @param {_RtfColorInput} color - The color.
 * @returns {string} The number as text.
 */
export function getRtfPageBackgroundColor(color: _RtfColorInput): string {
    const rgb: _RtfRgb = colorToRgb(color) !== undefined ? colorToRgb(color) : { r: 0, g: 0, b: 0 };
    return String(parseInt(unpaddedHex(rgb.b) + unpaddedHex(rgb.g) + unpaddedHex(rgb.r), 16));
}

/**
 * The upper case hex text of a byte without leading zeros (`byte.ToString("X")`).
 *
 * @param {number} value - The byte.
 * @returns {string} The text.
 */
function unpaddedHex(value: number): string {
    return value.toString(16).toUpperCase();
}

// ---------------------------------------------------------------------------------------------------------------------
// Counters, font table
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Generates the next font id (`GetNextFontId`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {boolean} isBidi - True for the id of the associated (bidi) font, `\afN`.
 * @returns {string} The font token, for example `\f3`.
 */
export function getNextFontId(w: _RtfWriter, isBidi: boolean): string {
    const id: number = w.fontId++;
    return isBidi ? SLASH_SYMBOL + 'af' + id : SLASH_SYMBOL + 'f' + id;
}

/**
 * Gets the next unique id (`GetNextId`).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {number} The id.
 */
export function getNextId(w: _RtfWriter): number {
    return w.uniqueId++;
}

/**
 * Gets the next color id (`GetNextColorId`).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {number} The id.
 */
export function getNextColorId(w: _RtfWriter): number {
    return w.colorId++;
}

/**
 * Whether the first character of a font name is a Latin letter (A to Z, a to z).
 *
 * @param {string} fontName - The font name.
 * @returns {boolean} True for a Latin first letter.
 */
function startsWithLatinLetter(fontName: string): boolean {
    const code: number = fontName.charCodeAt(0);
    return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

/**
 * The charset text of a font entry: `fcharset204` after Cyrillic text, `fcharset0` for a Latin first letter, otherwise
 * `fcharset134`.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} fontName - The font name.
 * @returns {string} The charset text without the backslash.
 */
function fontCharset(w: _RtfWriter, fontName: string): string {
    if (w.isCyrillicText) {
        return 'fcharset204';
    }
    return startsWithLatinLetter(fontName) ? 'fcharset0' : 'fcharset134';
}

/**
 * Checks whether the font entry exists in the font table (`IsFontEntryExits`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} fontName - The font name.
 * @param {boolean} isBidi - True to look in the associated fonts.
 * @returns {string | undefined} The font token of the entry, or `undefined` when there is none.
 */
export function isFontEntryExits(w: _RtfWriter, fontName: string, isBidi: boolean): string | undefined {
    const name: string = fontName === undefined || fontName === null || fontName.length === 0 ? DEF_FONT_NAME : fontName;
    const entry: string = fontCharset(w, name) + '-' + name;
    const table: { [name: string]: string } = isBidi ? w.associatedFontEntries : w.fontEntries;
    if (Object.prototype.hasOwnProperty.call(table, entry)) {
        return table[entry];
    }
    return undefined;
}

/** Characters to the GBK code (lead byte * 256 + trail byte), built on first use. */
let gbkCodes: { [character: string]: number } | undefined;

/**
 * Builds the table of the GBK codes by decoding every two byte code with the platform decoder.
 *
 * @returns {Object} The characters and their codes.
 */
function buildGbkCodes(): { [character: string]: number } {
    const codes: { [character: string]: number } = {};
    if (typeof TextDecoder === 'undefined') {
        return codes;
    }
    let decoder: TextDecoder;
    try {
        decoder = new TextDecoder('gbk');
    } catch (error) {
        return codes;
    }
    const bytes: Uint8Array = new Uint8Array(2);
    for (let lead: number = 0x81; lead <= 0xFE; lead++) {
        for (let trail: number = 0x40; trail <= 0xFE; trail++) {
            if (trail === 0x7F) {
                continue;
            }
            bytes[0] = lead;
            bytes[1] = trail;
            const text: string = decoder.decode(bytes);
            if (text.length === 1 && text !== '\uFFFD' && !Object.prototype.hasOwnProperty.call(codes, text)) {
                codes[text] = lead * 256 + trail;
            }
        }
    }
    return codes;
}

/**
 * Encodes text in the GBK code page (`Encoding.GetEncoding("GB2312").GetBytes`).
 *
 * @param {string} text - The text.
 * @returns {number[]} The bytes; a character without a code gives `?`.
 */
function encodeGbk(text: string): number[] {
    if (gbkCodes === undefined) {
        gbkCodes = buildGbkCodes();
    }
    const bytes: number[] = [];
    for (let i: number = 0; i < text.length; i++) {
        const code: number = text.charCodeAt(i);
        if (code < 0x80) {
            bytes.push(code);
        } else if (Object.prototype.hasOwnProperty.call(gbkCodes, text.charAt(i))) {
            const value: number = gbkCodes[text.charAt(i)];
            bytes.push(value >> 8, value & 0xFF);
        } else {
            bytes.push(0x3F);
        }
    }
    return bytes;
}

/**
 * Appends the font to the font table text (`AppendFont`) and registers the entry.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} fontId - The font token, `\fN` or `\afN`.
 * @param {string} fontName - The font name.
 * @returns {void}
 */
export function appendFont(w: _RtfWriter, fontId: string, fontName: string): void {
    const name: string = fontName === undefined || fontName === null || fontName.length === 0 ? DEF_FONT_NAME : fontName;
    const charset: string = fontCharset(w, name);
    let entry: string = '{' + fontId + SLASH_SYMBOL + charset + ' ';
    if (startsWithLatinLetter(name)) {
        entry += name;
    } else {
        entry += '{\\*\\falt ' + prepareText(w, name) + ' }';
        const bytes: number[] = encodeGbk(name);
        for (let i: number = 0; i < bytes.length; i++) {
            entry += '\\\'' + bytes[i].toString(16);
        }
    }
    entry += ';}' + '\r\n';
    w.fontText += entry;
    const key: string = charset + '-' + name;
    if (fontId.indexOf('\\a') === 0) {
        w.associatedFontEntries[key] = fontId;
    } else {
        w.fontEntries[key] = fontId;
    }
}

/**
 * Gets the font token of a font name and adds the font to the table when it is new.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} fontName - The font name.
 * @param {boolean} isBidi - True for the associated (bidi) font.
 * @returns {string} The font token.
 */
export function writeFontNameByName(w: _RtfWriter, fontName: string, isBidi: boolean): string {
    let fontId: string | undefined = isFontEntryExits(w, fontName, isBidi);
    if (fontId === undefined) {
        fontId = getNextFontId(w, isBidi);
        appendFont(w, fontId, fontName);
    }
    return fontId;
}

/**
 * Writes the font name of a character format (`WriteFontName`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat} cFormat - The character format.
 * @returns {string} The font token, `\fN`.
 */
export function writeFontName(w: _RtfWriter, cFormat: CharacterFormat): string {
    return writeFontNameByName(w, cFormat.fontName, false);
}

/**
 * Writes the associated font name of a character format (`WriteFontNameBidi`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat} cFormat - The character format.
 * @returns {string} The font token, `\afN`.
 */
export function writeFontNameBidi(w: _RtfWriter, cFormat: CharacterFormat): string {
    return writeFontNameByName(w, cFormat.fontName, true);
}

// ---------------------------------------------------------------------------------------------------------------------
// Effective character values (the getters of WCharacterFormat)
// ---------------------------------------------------------------------------------------------------------------------

/** What a character format belongs to: the information that decides which formats it inherits from. */
export interface _RtfFormatOwnerInfo {
    /** The paragraph of a run or a paragraph mark: its paragraph style (or the default one) is inherited. */
    readonly paragraph?: Paragraph;
    /** The style that owns the format: its base styles are inherited. */
    readonly style?: Style;
}

/**
 * The built-in style names of the reference (the lower case name to the name DocIO writes).
 *
 * @param {string} name - The style name of the document.
 * @returns {string} The name, spelled as DocIO spells a built-in style.
 */
export function builtinStyleName(name: string): string {
    if (name === undefined || name === null || name.length === 0) {
        return name;
    }
    const lower: string = name.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(_RTF_BUILTIN_STYLE_NAMES, lower)) {
        return _RTF_BUILTIN_STYLE_NAMES[lower];
    }
    return name;
}

/**
 * Gets the style by id or by name.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string | undefined} idOrName - The style id or name.
 * @returns {Style | undefined} The style.
 */
export function findStyleByIdOrName(w: _RtfWriter, idOrName: string | undefined): Style | undefined {
    if (idOrName === undefined || idOrName === null || idOrName.length === 0) {
        return undefined;
    }
    let style: Style | undefined;
    try {
        style = w.doc.styles.getStyle(idOrName);
        if (style === undefined) {
            style = w.doc.styles.findByName(idOrName);
        }
    } catch (error) {
        style = undefined;
    }
    return style;
}

/**
 * Appends the character formats of a style and of its base styles, the style first.
 *
 * @param {Style | undefined} start - The first style.
 * @param {CharacterFormat[]} out - The formats.
 * @returns {void}
 */
function appendStyleChain(start: Style | undefined, out: CharacterFormat[]): void {
    const seen: Style[] = [];
    let style: Style | undefined = start;
    while (style !== undefined && seen.indexOf(style) < 0) {
        seen.push(style);
        out.push(style.characterFormat);
        style = style.baseStyle;
    }
}

/**
 * Finds the paragraph style of a paragraph; a paragraph without a style uses the default paragraph style.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {Style | undefined} The style.
 */
function paragraphStyleOf(w: _RtfWriter, paragraph: Paragraph): Style | undefined {
    const found: Style | undefined = findStyleByIdOrName(w, paragraph.styleId);
    if (found !== undefined) {
        return found;
    }
    return findNormalStyle(w);
}

/**
 * The values `WCharacterFormat` answers for a format: its own value, then the value of the formats it is based on (character
 * style, paragraph style and their base styles), then the document defaults (with the theme fonts resolved) and then the defaults of
 * the format.
 */
export class _RtfEffectiveFormat {
    /** The format and the formats it inherits from, nearest first. */
    private readonly chain: CharacterFormat[] = [];
    private readonly snaps: CharacterFormatSnapshot[] = [];
    private defaults: ModeledRunProperties | undefined;
    private theme: ThemePart | undefined;

    /**
     * @param {_RtfWriter} w - The writer.
     * @param {CharacterFormat} format - The format.
     * @param {_RtfFormatOwnerInfo | undefined} owner - What the format belongs to.
     */
    constructor(w: _RtfWriter, format: CharacterFormat, owner: _RtfFormatOwnerInfo | undefined) {
        this.chain.push(format);
        if (owner !== undefined && owner.style !== undefined) {
            const base: Style | undefined = owner.style.baseStyle;
            appendStyleChain(base, this.chain);
        } else {
            appendStyleChain(findStyleByIdOrName(w, format.characterStyle), this.chain);
            if (owner !== undefined && owner.paragraph !== undefined) {
                appendStyleChain(paragraphStyleOf(w, owner.paragraph), this.chain);
            }
        }
        for (let i: number = 0; i < this.chain.length; i++) {
            this.snaps.push(this.chain[i].snapshot());
        }
        try {
            this.defaults = stylesFor(w.doc).docDefaultsRunProperties();
        } catch (error) {
            this.defaults = undefined;
        }
        try {
            this.theme = themeFor(w.doc);
        } catch (error) {
            this.theme = undefined;
        }
    }

    /**
     * Reads a value: the first format of the chain that owns it.
     *
     * @param {Function} owns - Whether the snapshot owns the value.
     * @param {Function} read - Reads the value of a format that owns it.
     * @returns {Object} The value, or undefined when no format owns it.
     */
    public find<T>(owns: (snap: CharacterFormatSnapshot) => boolean, read: (format: CharacterFormat) => T): T | undefined {
        for (let i: number = 0; i < this.chain.length; i++) {
            if (owns(this.snaps[i])) {
                return read(this.chain[i]);
            }
        }
        return undefined;
    }

    /**
     * Gets a toggle property.
     *
     * @param {Function} owns - Whether the snapshot owns the value.
     * @param {Function} read - Reads the value.
     * @param {Function} fromDefaults - Reads the document default.
     * @returns {boolean} The value; false when nothing sets it.
     */
    public flag(owns: (snap: CharacterFormatSnapshot) => boolean, read: (format: CharacterFormat) => boolean | undefined,
                fromDefaults?: (props: ModeledRunProperties) => boolean | undefined): boolean {
        const value: boolean | undefined = this.find(owns, read);
        if (value !== undefined) {
            return value === true;
        }
        if (fromDefaults !== undefined && this.defaults !== undefined) {
            return fromDefaults(this.defaults) === true;
        }
        return false;
    }

    /**
     * Gets the typeface of a theme slot.
     *
     * @param {string | undefined} slot - The theme slot.
     * @returns {string | undefined} The typeface.
     */
    private themeFont(slot: string | undefined): string | undefined {
        if (slot === undefined || this.theme === undefined) {
            return undefined;
        }
        try {
            const face: string | undefined = this.theme.typefaceFor(slot as ThemeFontSlot);
            return face !== undefined && face.length > 0 ? face : undefined;
        } catch (error) {
            return undefined;
        }
    }

    /**
     * The font name (`WCharacterFormat.FontName`): the ASCII font, else the high ANSI font; a theme font is resolved.
     *
     * @returns {string} The font name.
     */
    public get fontName(): string {
        for (let i: number = 0; i < this.snaps.length; i++) {
            const fonts: CharacterFontsRecord | undefined = this.snaps[i].fontsValue;
            if (fonts === undefined) {
                continue;
            }
            const name: string | undefined = this.pickFont(fonts.asciiTheme, fonts.ascii, fonts.hAnsiTheme, fonts.hAnsi);
            if (name !== undefined) {
                return name;
            }
        }
        const props: ModeledRunProperties | undefined = this.defaults;
        if (props !== undefined) {
            const name: string | undefined = this.pickFont(props.asciiTheme, props.asciiFont, props.hAnsiTheme, props.hAnsiFont);
            if (name !== undefined) {
                return name;
            }
        }
        return DEF_FONT_NAME;
    }

    /**
     * Picks the first available font of the ascii and the high ANSI slots (the theme font before the explicit name).
     *
     * @param {string | undefined} asciiTheme - The theme slot of the ASCII font.
     * @param {string | undefined} ascii - The ASCII font.
     * @param {string | undefined} hAnsiTheme - The theme slot of the high ANSI font.
     * @param {string | undefined} hAnsi - The high ANSI font.
     * @returns {string | undefined} The font name.
     */
    private pickFont(asciiTheme: string | undefined, ascii: string | undefined, hAnsiTheme: string | undefined,
                     hAnsi: string | undefined): string | undefined {
        const first: string | undefined = this.themeFont(asciiTheme);
        if (first !== undefined) {
            return first;
        }
        if (ascii !== undefined) {
            return ascii;
        }
        const second: string | undefined = this.themeFont(hAnsiTheme);
        return second !== undefined ? second : hAnsi;
    }

    /**
     * The font size in points (`WCharacterFormat.FontSize`).
     *
     * @returns {number} The size.
     */
    public get fontSize(): number {
        for (let i: number = 0; i < this.snaps.length; i++) {
            const half: number | undefined = this.snaps[i].fontSizeValue as number | undefined;
            if (half !== undefined) {
                return halfPointsToPoint(half);
            }
        }
        return this.defaults !== undefined && this.defaults.fontSize !== undefined ? this.defaults.fontSize : DEF_FONT_SIZE;
    }

    /**
     * The font size of the complex script text in points (`WCharacterFormat.FontSizeBidi`).
     *
     * @returns {number} The size.
     */
    public get fontSizeBidi(): number {
        for (let i: number = 0; i < this.snaps.length; i++) {
            const half: number | undefined = this.snaps[i].fontSizeBidiValue as number | undefined;
            if (half !== undefined) {
                return halfPointsToPoint(half);
            }
        }
        return this.defaults !== undefined && this.defaults.fontSizeCs !== undefined ? this.defaults.fontSizeCs : DEF_FONT_SIZE;
    }

    /**
     * Bold (`WCharacterFormat.Bold`).
     *
     * @returns {boolean} The value.
     */
    public get bold(): boolean {
        return this.flag((s: CharacterFormatSnapshot): boolean => s.boldValue !== undefined,
                         (f: CharacterFormat): boolean | undefined => f.bold, (p: ModeledRunProperties): boolean | undefined => p.bold);
    }

    /**
     * Bold of the complex script text (`WCharacterFormat.BoldBidi`).
     *
     * @returns {boolean} The value.
     */
    public get boldBidi(): boolean {
        return this.flag((s: CharacterFormatSnapshot): boolean => s.boldBidiValue !== undefined,
                         (f: CharacterFormat): boolean | undefined => f.boldBidi,
                         (p: ModeledRunProperties): boolean | undefined => p.boldCs);
    }

    /**
     * Italic (`WCharacterFormat.Italic`).
     *
     * @returns {boolean} The value.
     */
    public get italic(): boolean {
        return this.flag((s: CharacterFormatSnapshot): boolean => s.italicValue !== undefined,
                         (f: CharacterFormat): boolean | undefined => f.italic, (p: ModeledRunProperties): boolean | undefined => p.italic);
    }

    /**
     * Italic of the complex script text (`WCharacterFormat.ItalicBidi`).
     *
     * @returns {boolean} The value.
     */
    public get italicBidi(): boolean {
        return this.flag((s: CharacterFormatSnapshot): boolean => s.italicBidiValue !== undefined,
                         (f: CharacterFormat): boolean | undefined => f.italicBidi,
                         (p: ModeledRunProperties): boolean | undefined => p.italicCs);
    }

    /**
     * Whether the text is complex script (`WCharacterFormat.ComplexScript`).
     *
     * @returns {boolean} The value.
     */
    public get complexScript(): boolean {
        return this.flag((s: CharacterFormatSnapshot): boolean => s.complexScriptValue !== undefined,
                         (f: CharacterFormat): boolean | undefined => f.complexScript);
    }

    /**
     * Whether the text is right to left (`WCharacterFormat.Bidi`).
     *
     * @returns {boolean} The value.
     */
    public get bidi(): boolean {
        return this.flag((s: CharacterFormatSnapshot): boolean => s.bidiValue !== undefined,
                         (f: CharacterFormat): boolean | undefined => f.bidi);
    }
}

// ---------------------------------------------------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Replaces every occurrence of a text.
 *
 * @param {string} text - The text.
 * @param {string} search - The text to replace.
 * @param {string} replacement - The new text.
 * @returns {string} The result.
 */
function replaceAll(text: string, search: string, replacement: string): string {
    return text.split(search).join(replacement);
}

/**
 * Writes every character above 0x7F as `\uN?` with the unsigned code unit (`ReplaceUnicode`). A UTF-16 surrogate pair is two code
 * units, so it is written as two escapes.
 *
 * @param {string} text - The text.
 * @param {boolean} isPreserveSpace - True to add a space after the `?` fallback, so the next character is not taken as its
 * fallback by Word.
 * @returns {string} The text with ASCII characters only.
 */
export function replaceUnicode(text: string, isPreserveSpace: boolean = false): string {
    let out: string = '';
    for (let i: number = 0; i < text.length; i++) {
        const code: number = text.charCodeAt(i);
        if (code > 0x7F) {
            out += isPreserveSpace ? '\\u' + code + '? ' : '\\u' + code + '?';
        } else {
            out += text.charAt(i);
        }
    }
    return out;
}

/**
 * Replaces every character above 0x7F by `?`, as the ASCII encoding of the reference does for text that is written without
 * escaping.
 *
 * @param {string} text - The text.
 * @returns {string} The text with ASCII characters only.
 */
export function toAscii(text: string): string {
    if (text === undefined || text === null) {
        return '';
    }
    let out: string = '';
    for (let i: number = 0; i < text.length; i++) {
        out += text.charCodeAt(i) > 0x7F ? '?' : text.charAt(i);
    }
    return out;
}

/**
 * Prepares text for RTF (`PrepareText`): the text gets a leading space, backslashes, braces, tabs and the special characters are
 * written with their control words, Cyrillic text is written as `\uN\'3f` (and the writer notes Cyrillic text for the font
 * charset), every other character above 0x7F as `\uN?`.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} text - The text.
 * @param {boolean} isPreserveSpace - True to add a space after the `?` fallback of `\uN?`.
 * @returns {string} The prepared text; an empty string for an empty text (the reference returns null).
 */
export function prepareText(w: _RtfWriter, text: string, isPreserveSpace: boolean = false): string {
    if (text === undefined || text === null || text.length === 0) {
        return '';
    }
    let source: string = replaceAll(text, '\\', '\\\\');
    let prepared: string = '';
    for (let i: number = 0; i < source.length; i++) {
        const letter: number = source.charCodeAt(i);
        if (letter >= 848 && letter <= 1103) {
            prepared += SLASH_SYMBOL + 'u' + letter + '\\\'3f';
            w.isCyrillicText = true;
        } else {
            prepared += source.charAt(i);
        }
    }
    source = ' ' + prepared;
    //A tab is a character in the text; it is written as a control word.
    source = replaceAll(source, '\t', SLASH_SYMBOL + 'tab ');
    source = replaceAll(source, TRANSFER, SLASH_SYMBOL + '~');
    source = replaceAll(source, '{', SLASH_SYMBOL + '{');
    source = replaceAll(source, '}', SLASH_SYMBOL + '}');
    source = replaceAll(source, String.fromCharCode(30), SLASH_SYMBOL + '_');
    source = replaceAll(source, String.fromCharCode(31), SLASH_SYMBOL + '-');
    source = replaceAll(source, String.fromCharCode(61553), SLASH_SYMBOL + 'u-3983' + SLASH_SYMBOL + '\'3f');
    source = replaceAll(source, String.fromCharCode(61549), SLASH_SYMBOL + 'u-3987' + SLASH_SYMBOL + '\'3f');
    source = replaceAll(source, '\u2018', SLASH_SYMBOL + 'lquote ');
    source = replaceAll(source, '\u2019', SLASH_SYMBOL + 'rquote ');
    source = replaceAll(source, '\u2013', SLASH_SYMBOL + 'endash ');
    source = replaceAll(source, '\u2014', SLASH_SYMBOL + 'emdash ');
    source = replaceAll(source, '\u2002', SLASH_SYMBOL + 'u8194' + SLASH_SYMBOL + '\'20');
    source = replaceAll(source, '\u2003', SLASH_SYMBOL + 'u8195' + SLASH_SYMBOL + '\'20');
    source = replaceAll(source, '\u00A9', SLASH_SYMBOL + '\'a9');
    source = replaceAll(source, '\u00AE', SLASH_SYMBOL + '\'ae');
    source = replaceAll(source, '\u2122', SLASH_SYMBOL + '\'99');
    source = replaceAll(source, '\u00A7', SLASH_SYMBOL + '\'a7');
    source = replaceAll(source, LINE_BREAK, SLASH_SYMBOL + 'line');
    source = replaceAll(source, '\u00B6', SLASH_SYMBOL + '\'b6');
    return replaceUnicode(source, isPreserveSpace);
}

/**
 * Builds a text range group (`BuildTextRangeStr`): `{`, the character format, the text and `}`. The Cyrillic note of the writer
 * is reset afterwards.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat | undefined} cFormat - The character format.
 * @param {string} text - The prepared text.
 * @returns {string} The text of the group with a line end.
 */
export function buildTextRangeStr(w: _RtfWriter, cFormat: CharacterFormat | undefined, text: string): string {
    const format: string = w.m.section.buildCharacterFormat(w, cFormat);
    const result: string = '{' + format + (text === undefined || text === null ? '' : text) + '}' + '\r\n';
    w.isCyrillicText = false;
    return result;
}

/**
 * Wraps text in braces with a line end (`WriteElements`, which writes to the stream in the reference).
 *
 * @param {string} param - The text.
 * @returns {string} `{param}` and a line end, or an empty string for an empty text.
 */
export function writeElements(param: string): string {
    if (param === undefined || param === null || param.length === 0) {
        return '';
    }
    return '{' + param + '}' + '\r\n';
}

/**
 * Does nothing (`InitCellEndPos` is empty in the reference).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {void}
 */
export function initCellEndPos(w: _RtfWriter): void {
    void w;
}

// ---------------------------------------------------------------------------------------------------------------------
// Field type
// ---------------------------------------------------------------------------------------------------------------------

/** The field type text of every field type that `BuildFieldType` knows, by the `FieldType` value. */
const FIELD_TYPE_TEXT: { [type: string]: string } = {};
(function fillFieldTypeText(): void {
    const pairs: Array<[FieldType, string]> = [
        [FieldType.FieldAdvance, 'ADVANCE '],
        [FieldType.FieldAuthor, 'AUTHOR '],
        [FieldType.FieldAutoNum, 'AUTONUM '],
        [FieldType.FieldAutoNumLegal, 'AUTONUMLGL '],
        [FieldType.FieldAutoNumOutline, 'AUTONUMOUT '],
        [FieldType.FieldAutoText, 'AUTOTEXT '],
        [FieldType.FieldAutoTextList, 'AUTOTEXTLIST '],
        [FieldType.FieldAsk, 'ASK '],
        [FieldType.FieldBarCode, 'BARCODE '],
        [FieldType.FieldComments, 'COMMENTS '],
        [FieldType.FieldCreateDate, 'CREATEDATE '],
        [FieldType.FieldDate, 'DATE '],
        [FieldType.FieldDocProperty, 'DOCPROPERTY '],
        [FieldType.FieldEditTime, 'EDITTIME '],
        [FieldType.If, 'IF '],
        [FieldType.FieldFillIn, 'FILLIN '],
        [FieldType.FieldFileName, 'FILENAME '],
        [FieldType.FieldFileSize, 'FILESIZE '],
        [FieldType.CheckBox, 'FORMCHECKBOX '],
        [FieldType.DropDown, 'FORMDROPDOWN '],
        [FieldType.TextInput, 'FORMTEXT '],
        [FieldType.FieldGoToButton, 'GOTOBUTTON '],
        [FieldType.Hyperlink, 'HYPERLINK '],
        [FieldType.FieldIncludePicture, 'INCLUDEPICTURE '],
        [FieldType.FieldIncludeText, 'INCLUDETEXT '],
        [FieldType.FieldIndex, 'INDEX '],
        [FieldType.FieldInfo, 'INFO '],
        [FieldType.FieldKeyWord, 'KEYWORDS '],
        [FieldType.FieldLastSavedBy, 'LASTSAVEDBY '],
        [FieldType.FieldLink, 'LINK '],
        [FieldType.FieldListNum, 'LISTNUM '],
        [FieldType.FieldMacroButton, 'MACROBUTTON '],
        [FieldType.MergeField, 'MERGEFIELD '],
        [FieldType.FieldNoteRef, 'NOTEREF '],
        [FieldType.FieldNumChars, 'NUMCHARS '],
        [FieldType.NumPages, 'NUMPAGES '],
        [FieldType.FieldNumWords, 'NUMWORDS '],
        [FieldType.Page, 'PAGE '],
        [FieldType.FieldPageRef, 'PAGEREF '],
        [FieldType.FieldPrint, 'PRINT '],
        [FieldType.FieldPrintDate, 'PRINTDATE '],
        [FieldType.FieldPrivate, 'PRIVATE '],
        [FieldType.FieldQuote, 'QUOTE '],
        [FieldType.FieldRef, 'REF '],
        [FieldType.FieldRevisionNum, 'REVNUM '],
        [FieldType.FieldSaveDate, 'SAVEDATE '],
        [FieldType.FieldSection, 'SECTION '],
        [FieldType.FieldSectionPages, 'SECTIONPAGES '],
        [FieldType.FieldSequence, 'SEQ '],
        [FieldType.FieldStyleRef, 'STYLEREF '],
        [FieldType.FieldSubject, 'SUBJECT '],
        [FieldType.FieldSymbol, 'SYMBOL '],
        [FieldType.FieldTemplate, 'TEMPLATE '],
        [FieldType.FieldTime, 'TIME '],
        [FieldType.FieldTitle, 'TITLE '],
        [FieldType.FieldUserAddress, 'USERADDRESS '],
        [FieldType.FieldUserInitials, 'USERINITIALS '],
        [FieldType.FieldUserName, 'USERNAME '],
        [FieldType.FieldAddin, 'ADDIN ']
    ];
    for (let i: number = 0; i < pairs.length; i++) {
        FIELD_TYPE_TEXT[pairs[i][0]] = pairs[i][1];
    }
})();

/**
 * Builds the field type text (`BuildFieldType`): the name of the field with a trailing space, or an empty string for a type that
 * the reference does not write.
 *
 * @param {FieldType} type - The field type.
 * @returns {string} The text.
 */
export function buildFieldType(type: FieldType): string {
    if (Object.prototype.hasOwnProperty.call(FIELD_TYPE_TEXT, type)) {
        return FIELD_TYPE_TEXT[type];
    }
    return '';
}

// ---------------------------------------------------------------------------------------------------------------------
// Document model helpers
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Finds the Normal paragraph style (`m_doc.Styles.FindByName("Normal")`).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {ParagraphStyle | undefined} The style, or `undefined` when the document has none.
 */
export function findNormalStyle(w: _RtfWriter): ParagraphStyle | undefined {
    const style: unknown = w.doc.styles.findByName('Normal');
    return style instanceof ParagraphStyle ? style : undefined;
}

/**
 * Writes the footnote/endnote type token of a section (`CheckFootEndnote`): `\fet2` when the section has footnotes and endnotes,
 * `\fet1` for endnotes only, otherwise `\fet0`. The token is appended to the main body, where the reference appends it.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Section} section - The section (not used; the writer notes footnotes and endnotes while it writes the section).
 * @returns {void}
 */
export function checkFootEndnote(w: _RtfWriter, section: Section): void {
    void section;
    if (w.hasFootnote && w.hasEndnote) {
        w.mainBody.push(SLASH_SYMBOL + 'fet2');
    } else if (w.hasEndnote) {
        w.mainBody.push(SLASH_SYMBOL + 'fet1');
    } else {
        w.mainBody.push(SLASH_SYMBOL + 'fet0');
    }
}

/** The serialized settings of a document, by document. */
const settingsXmlByDocument: WeakMap<WordDocument, string> = new WeakMap<WordDocument, string>();

/**
 * Reads the settings part as text (ASCII view, the element names are ASCII).
 *
 * @param {WordDocument} doc - The document.
 * @returns {string} The XML text, or an empty string when the document has no settings.
 */
function settingsXml(doc: WordDocument): string {
    let xml: string | undefined = settingsXmlByDocument.get(doc);
    if (xml === undefined) {
        xml = '';
        try {
            const bytes: Uint8Array = settingsFor(doc).serialize();
            for (let i: number = 0; i < bytes.length; i++) {
                xml += String.fromCharCode(bytes[i]);
            }
        } catch (error) {
            xml = '';
        }
        settingsXmlByDocument.set(doc, xml);
    }
    return xml;
}

/**
 * Reads an on/off settings element by its local name: absent gives `false`, present without a value gives `true`.
 *
 * @param {WordDocument} doc - The document.
 * @param {string} localName - The element name without the prefix.
 * @returns {boolean} True when the element is present and on.
 */
function settingsFlag(doc: WordDocument, localName: string): boolean {
    const xml: string = settingsXml(doc);
    let from: number = 0;
    while (from < xml.length) {
        const open: number = xml.indexOf('<', from);
        if (open < 0) {
            break;
        }
        const close: number = xml.indexOf('>', open);
        if (close < 0) {
            break;
        }
        const tag: string = xml.substring(open + 1, close);
        from = close + 1;
        const nameEnd: number = tag.search(/[\s/]|$/);
        const qualified: string = tag.substring(0, nameEnd);
        const colon: number = qualified.indexOf(':');
        const name: string = colon >= 0 ? qualified.substring(colon + 1) : qualified;
        if (name === localName) {
            const value: RegExpExecArray | null = /val="([^"]*)"/.exec(tag);
            if (value === null) {
                return true;
            }
            const text: string = value[1].toLowerCase();
            return !(text === '0' || text === 'false' || text === 'off');
        }
    }
    return false;
}

/**
 * Builds the document settings tokens `WriteBody` writes between the page properties and the body: `\revisions` when track changes
 * is on, `\hyphauto1` for automatic hyphenation, then the compatibility tokens `\spltpgpar` (page break and paragraph mark are
 * not split), `\lytprtmet` (printer metrics), `\htmautsp` (HTML paragraph auto spacing), `\nocxsptable` (no contextual spacing in
 * tables) and `\noextrasprl` (no extra space for raised/lowered text).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {string} The tokens.
 */
export function buildDocumentSettings(w: _RtfWriter): string {
    let out: string = '';
    const doc: WordDocument = w.doc;
    if (doc.trackChanges) {
        out += SLASH_SYMBOL + 'revisions';
    }
    if (settingsFlag(doc, 'autoHyphenation')) {
        out += SLASH_SYMBOL + 'hyphauto1';
    }
    if (!settingsFlag(doc, 'splitPgBreakAndParaMark')) {
        out += SLASH_SYMBOL + 'spltpgpar';
    }
    if (settingsFlag(doc, 'usePrinterMetrics')) {
        out += SLASH_SYMBOL + 'lytprtmet';
    }
    if (!settingsFlag(doc, 'doNotUseHTMLParagraphAutoSpacing')) {
        out += SLASH_SYMBOL + 'htmautsp';
    }
    if (!settingsFlag(doc, 'allowSpaceOfSameStyleInTable')) {
        out += SLASH_SYMBOL + 'nocxsptable';
    }
    if (settingsFlag(doc, 'noSpaceRaiseLower')) {
        out += SLASH_SYMBOL + 'noextrasprl';
    }
    return out;
}

/**
 * Gets the text body of a block content control.
 *
 * @param {object} item - The body item.
 * @returns {Body | undefined} The body, or `undefined` when the item is not a block content control.
 */
export function contentOfBlockControl(item: object): Body | undefined {
    return item instanceof BlockContentControl ? item.body : undefined;
}

/**
 * Gets the item before a body item in its body (`PreviousSibling`).
 *
 * @param {BodyItem} item - The item.
 * @returns {BodyItem | undefined} The previous item, or `undefined` for the first item or an item outside a body.
 */
export function previousBodyItem(item: BodyItem): BodyItem | undefined {
    const body: Body | undefined = item.ownerTextBody;
    if (body === undefined) {
        return undefined;
    }
    const at: number = body.items.indexOf(item);
    return at <= 0 ? undefined : body.items.toArray()[at - 1];
}

/**
 * Gets the body the item lies in, followed up through table cells, text boxes and content controls to a section body, a header
 * or footer, or a story body (footnote, endnote, comment).
 *
 * @param {Body} body - The body.
 * @returns {Body} The top body.
 */
function topBody(body: Body): Body {
    let current: Body = body;
    for (let i: number = 0; i < 256; i++) {
        if (current instanceof HeaderFooter || current.owningSection() !== undefined) {
            return current;
        }
        const up: Body | undefined = current.enclosingBody();
        if (up === undefined) {
            return current;
        }
        current = up;
    }
    return current;
}

/**
 * Whether the body is the text body of a section (the owner of the body is a section in the reference).
 *
 * @param {Body} body - The body.
 * @returns {Section | undefined} The section, or `undefined` when the body is not the body of a section.
 */
function sectionOfBody(body: Body): Section | undefined {
    if (body instanceof HeaderFooter) {
        return undefined;
    }
    const section: Section | undefined = body.owningSection();
    return section !== undefined && section.body === body ? section : undefined;
}

/**
 * Whether the body is the body of a footnote, endnote or comment: a body that no section, header, cell, text box or content
 * control holds.
 *
 * @param {Body} body - The body.
 * @returns {boolean} True for a note or comment body.
 */
function isNoteOrCommentBody(body: Body): boolean {
    return !(body instanceof HeaderFooter) && body.owningSection() === undefined && body.enclosingBody() === undefined
        && body.owner === undefined && body.hostItem() === undefined;
}

/**
 * Gets the section a paragraph lies in, through table cells, text boxes and content controls (`GetOwnerTextBody(para) as WSection`).
 *
 * @param {Paragraph} para - The paragraph.
 * @returns {Section | undefined} The section; `undefined` for a paragraph in a header or footer, note, comment or no body.
 */
function ownerSectionOf(para: Paragraph): Section | undefined {
    const body: Body | undefined = para.ownerTextBody;
    if (body === undefined) {
        return undefined;
    }
    const top: Body = topBody(body);
    return top instanceof HeaderFooter ? undefined : top.owningSection();
}

/**
 * Gets the owner section of a body item or a paragraph item (`GetOwnerSection`).
 *
 * @param {object} entity - The body item, paragraph item, body or section.
 * @returns {Section | undefined} The section, or `undefined` when there is none.
 */
export function getOwnerSection(entity: object): Section | undefined {
    if (entity instanceof Section) {
        return entity;
    }
    if (entity instanceof Body) {
        return topBody(entity).owningSection();
    }
    if (entity instanceof BodyItem) {
        const body: Body | undefined = entity.ownerTextBody;
        return body === undefined ? undefined : topBody(body).owningSection();
    }
    const owner: Paragraph | undefined = (entity as { ownerParagraph?: Paragraph }).ownerParagraph;
    return owner === undefined ? undefined : getOwnerSection(owner);
}

/**
 * Whether the section is the first one of the document.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Section} section - The section.
 * @returns {boolean} True for the first section.
 */
function isFirstSection(w: _RtfWriter, section: Section): boolean {
    return w.doc.sections.indexOf(section) === 0;
}

/**
 * Whether the paragraph is the empty last paragraph of the body of the first section and the document has more sections: the
 * condition of `HasParaEnd` and of the section break after the last empty paragraph of the first section.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph} para - The paragraph.
 * @returns {boolean} True when the condition holds.
 */
function isEmptyLastOfFirstSectionBody(w: _RtfWriter, para: Paragraph): boolean {
    const body: Body | undefined = para.ownerTextBody;
    if (body === undefined) {
        return false;
    }
    const section: Section | undefined = sectionOfBody(body);
    return section !== undefined && isFirstSection(w, section) && para.items.count === 0 && para.nextSibling === undefined
        && !(previousBodyItem(para) instanceof Table) && w.doc.sections.count > 1;
}

/**
 * Whether a paragraph is in a table cell (`WParagraph.IsInCell`). `Paragraph.isInCell` of the DOM never reports a cell, so the
 * owner text body is checked here.
 *
 * @param {Paragraph} para - The paragraph.
 * @returns {boolean} True when the owner of the paragraph is a table cell.
 */
export function isParagraphInCell(para: Paragraph): boolean {
    return para.owner instanceof TableCell;
}

/**
 * Whether a paragraph writes its paragraph end (`HasParaEnd`). The last paragraph of a table cell, of a footnote or endnote and
 * of a comment does not, and neither does the empty last paragraph of the first section when there are more sections.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph} para - The paragraph.
 * @returns {boolean} True when the paragraph end is written.
 */
export function hasParaEnd(w: _RtfWriter, para: Paragraph): boolean {
    const body: Body | undefined = para.ownerTextBody;
    const isLast: boolean = para.nextSibling === undefined;
    if ((isParagraphInCell(para) && isLast) || body === undefined) {
        return false;
    }
    // The last paragraph of a footnote, endnote or comment.
    if (isLast && isNoteOrCommentBody(body)) {
        return false;
    }
    if (isEmptyLastOfFirstSectionBody(w, para)) {
        return false;
    }
    return true;
}

/**
 * The condition of RtfWriter.cs for the last empty paragraph of the first section: the paragraph is written with the section
 * break token when the document has more sections.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph} para - The paragraph.
 * @returns {boolean} True when the condition holds.
 */
export function isLastEmptyParagraphOfFirstSection(w: _RtfWriter, para: Paragraph): boolean {
    return para.ownerTextBody !== undefined && isEmptyLastOfFirstSectionBody(w, para);
}

/**
 * Whether the paragraph is the last paragraph of its body, outside a header or footer, in a section that is not the last one:
 * its end is written as `\sect` (the condition of `BuildParagraphEnd`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph} para - The paragraph.
 * @returns {boolean} True when the end is a section break.
 */
export function isLastParagraphOfInnerSection(w: _RtfWriter, para: Paragraph): boolean {
    const body: Body | undefined = para.ownerTextBody;
    if (body === undefined || topBody(body) instanceof HeaderFooter || para.nextSibling !== undefined) {
        return false;
    }
    const section: Section | undefined = ownerSectionOf(para);
    return section !== undefined && w.doc.sections.indexOf(section) < w.doc.sections.count - 1;
}

/**
 * Whether the paragraph has a field end (`IsPreviousParagraphHasFieldEnd`).
 *
 * @param {Paragraph} para - The paragraph.
 * @returns {boolean} True when an item is a field end mark.
 */
function hasFieldEnd(para: Paragraph): boolean {
    for (let i: number = 0; i < para.items.count; i++) {
        const item: unknown = para.items[i];
        if (item instanceof FieldMark && item.fieldMarkType === FieldMarkType.End) {
            return true;
        }
    }
    return false;
}

/**
 * Compares the list formats of two paragraphs (`CompareListFormat`): the same list and level, or both without a list.
 *
 * @param {Paragraph} para - The paragraph.
 * @param {Paragraph} previous - The previous paragraph.
 * @returns {boolean} True when equal.
 */
function compareListFormat(para: Paragraph, previous: Paragraph): boolean {
    return para.numId === previous.numId && para.listLevel === previous.listLevel;
}

/**
 * Whether the paragraph format is not written because it equals the format of the previous paragraph (RtfWriter.cs, `BuildParagraph`):
 * the previous sibling is a paragraph, the paragraph formats are equal, the list formats are equal, the previous paragraph has no
 * field end, and the two paragraph styles are equal.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph} para - The paragraph.
 * @returns {boolean} True when the format is not written again.
 */
export function sameFormatAsPrevious(w: _RtfWriter, para: Paragraph): boolean {
    void w;
    const previous: BodyItem | undefined = previousBodyItem(para);
    if (!(previous instanceof Paragraph)) {
        return false;
    }
    return para.paragraphFormat.compare(previous.paragraphFormat) && compareListFormat(para, previous)
        && !hasFieldEnd(previous) && para.styleId === previous.styleId;
}

/**
 * Builds the empty paragraph that follows a table at the end of a body: `BuildParagraph(new WParagraph(doc))` for a paragraph that
 * has no owner, so its paragraph format and its mark format are written and no paragraph end is.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Body} body - The body that ends with a table (the document owner of the new paragraph).
 * @returns {string} The text.
 */
export function buildEmptyParagraphAfterTable(w: _RtfWriter, body: Body): string {
    void body;
    const para: Paragraph = new Paragraph(undefined);
    let out: string = w.m.paragraphFormat.buildParagraphFormat(w, para.paragraphFormat, para);
    out += w.m.section.getMoveStartMarkers(w, para.breakCharacterFormat);
    out += w.m.section.buildCharacterFormat(w, para.breakCharacterFormat);
    out += w.m.section.getMoveEndMarkers(w, para.breakCharacterFormat);
    return out;
}

/**
 * Whether the field end mark follows a check box, a drop-down or a go-to-button field (`WriteFieldEnd`).
 *
 * @param {FieldMark} mark - The field mark.
 * @returns {boolean} True when the previous item is one of them.
 */
export function writeFieldEnd(mark: FieldMark): boolean {
    const para: Paragraph | undefined = mark.ownerParagraph;
    if (para === undefined) {
        return false;
    }
    const at: number = para.items.indexOf(mark);
    if (at <= 0) {
        return false;
    }
    const previous: unknown = para.items[at - 1];
    if (previous instanceof CheckBoxFormField || previous instanceof DropDownFormField) {
        return true;
    }
    return previous instanceof Field && previous.fieldType === FieldType.FieldGoToButton;
}

/**
 * Checks whether there are no or empty items between the comment range (`HasEmptyCommentedItems`).
 *
 * @param {Comment} comment - The comment.
 * @returns {boolean} True when the comment has only empty text ranges between the start and end of its range.
 */
export function hasEmptyCommentedItems(comment: Comment): boolean {
    const start: { ownerParagraph: Paragraph | undefined } | undefined = comment.commentRangeStart;
    const end: { ownerParagraph: Paragraph | undefined } | undefined = comment.commentRangeEnd;
    if (start === undefined || end === undefined || start.ownerParagraph !== end.ownerParagraph) {
        return false;
    }
    const items: ReadonlyArray<unknown> = comment.commentedItems;
    if (items.length === 0) {
        return false;
    }
    for (let i: number = 0; i < items.length; i++) {
        const item: unknown = items[i];
        if (!(item instanceof TextRange && item.entityType === EntityType.TextRange && item.text === '')) {
            return false;
        }
    }
    return true;
}
