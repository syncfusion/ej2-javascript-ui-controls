/* eslint-disable security/detect-object-injection -- integer indexes into tab/paragraph item lists and style names used as keys of the writer's own tables */
/**
 * Paragraph formatting of the RTF writer: port of DocIO `RtfParagraphFormatWriter.cs` (the paragraph properties, spacing, tabs,
 * borders, frames, list ids and the format change marks).
 *
 * Every function takes the writer as its first parameter and returns the RTF text. The text of a paragraph format ends with
 * a CRLF, as in the reference.
 *
 * Mapping from the reference model to the EJ2 model:
 * - `WParagraphFormat.HasValue(key)` is `ParagraphFormat.hasKey(key)` (the value is set on the format itself); the getters
 *   of the EJ2 format already include the paragraph style chain and the document defaults, as the getters of the reference.
 * - Frame properties are not modeled by `ParagraphFormat`; they are read from the parked `w:framePr` element of the format.
 * - The paragraph style is found through `Paragraph.styleId`; a paragraph without a style uses the Normal style.
 * - The document default paragraph format (`m_defParaFormat`) is `w:docDefaults/w:pPrDefault`; the document default character
 *   format (`DefCharFormat`) is `w:docDefaults/w:rPrDefault` loaded into a detached character format.
 * - The old formatting of a format change revision is the `w:pPr` inside the preserved `w:pPrChange` of the paragraph.
 *
 * Not supported by the EJ2 model (the token is skipped, the rest is written as the reference):
 * - `SaveOptions.OptimizeRtfFileSize`: the EJ2 document has no such option, it is always false (the complete output).
 * - Paragraph border shadow (`Border.Shadow`, `\brdrsh`): `ParagraphBorder` has no shadow property.
 * - Drop caps (`w:framePr/@w:dropCap`): the reference does not write them either.
 * - A tab stop with the justification bar or with a clear tab is written like the reference (bar as a plain tab, a clear tab
 *   is left out because it is a deletion of an inherited stop, not a stop).
 * - The list id and the override name of a list come from the list writer (`getListLsId`, `getListOverrideName`).
 */
import { _RtfWriter } from './rtf-writer';
import { builtinStyleName } from './rtf-helper-method';
import { Paragraph } from '../document/paragraph';
import {
    ParagraphFormat,
    ParagraphFormatKey,
    ParagraphFormatSnapshot,
    ParagraphShading,
    parseParagraphFormat,
    Tab,
    TabCollection,
    TabJustification,
    TabLeader,
    ParagraphBorderFace
} from '../document/paragraph-format';
import { CharacterFormat, parseCharacterFormat } from '../document/character-format';
import { WireRunGroup } from '../document/text-range';
import { elementChildren, isWml } from '../document/wml';
import { OpenXmlElement, OpenXmlAttribute } from '../../core/xml/index';
import { Style, ParagraphStyle } from '../styles/style-base';
import { stylesFor } from '../styles/index';
import { ModeledParagraphProperties } from '../styles/paragraph-properties';
import { TextureStyle } from '../tables/format';
import { borderStyleFromWire } from '../tables/border-style-map';
import { BorderStyle } from '../document/page-setup';
import { numberingFor } from '../numbering/index';
import { resolveLevelDefinition } from '../numbering/list-format';
import { NumberingLevel } from '../numbering/numbering-level';

const SLASH: string = '\\';
const CRLF: string = '\r\n';
/** `RtfNavigator.c_twentiethOfPoint`. */
const TWENTIETH: number = 20;

/** The border type of the paragraph border face of the section writer (derived from its signature). */
type RtfBorderArgument = Parameters<_RtfWriter['m']['section']['buildBorder']>[1];

/** The frame properties of `w:framePr`, in twips. */
interface FrameProperties {
    hAnchor?: string;
    vAnchor?: string;
    width?: number;
    height?: number;
    heightRule?: string;
    x?: number;
    y?: number;
    xAlign?: string;
    yAlign?: string;
    wrap?: string;
    hSpace?: number;
    vSpace?: number;
}

/** The list a paragraph (or a paragraph style) belongs to. */
interface ParagraphList {
    numId: number;
    level: number;
}

/** True while the old paragraph formatting of a format change revision is built (m_isBuildingOldParaFormat). */
const buildingOldFormat: WeakMap<_RtfWriter, boolean> = new WeakMap<_RtfWriter, boolean>();
/** The paragraph style that owns a paragraph format, per writer (the reference reads `pFormat.OwnerBase`). */
const formatOwners: WeakMap<_RtfWriter, Map<ParagraphFormat, ParagraphStyle>> =
    new WeakMap<_RtfWriter, Map<ParagraphFormat, ParagraphStyle>>();
/** The detached document default character format, per writer (`m_doc.DefCharFormat`). */
const defaultCharacterFormats: WeakMap<_RtfWriter, CharacterFormat | null> = new WeakMap<_RtfWriter, CharacterFormat | null>();

/**
 * Rounds like `Math.Round` of .NET (to the nearest integer, halves go to the even integer).
 *
 * @param {number} value - The value.
 * @returns {number} The rounded value.
 */
function roundHalfEven(value: number): number {
    const floor: number = Math.floor(value);
    const diff: number = value - floor;
    if (diff < 0.5) {
        return floor;
    }
    if (diff > 0.5) {
        return floor + 1;
    }
    return floor % 2 === 0 ? floor : floor + 1;
}

/**
 * Converts points to the twips of the reference, `(int)Math.Round(points * c_twentiethOfPoint)`.
 *
 * @param {number} points - The value in points.
 * @returns {number} The value in twips.
 */
function toTwips(points: number): number {
    return roundHalfEven(points * TWENTIETH);
}

/**
 * Packs a date into the DTTM structure (`FormatBase.GetDttmIntValue`), a signed 32 bit integer.
 *
 * @param {Date} date - The date.
 * @returns {number} The packed value.
 */
function dttmOf(date: Date): number {
    const year: number = date.getUTCFullYear() - 1900;
    return (date.getUTCDay() << 29) | (year << 20) | ((date.getUTCMonth() + 1) << 16) | (date.getUTCDate() << 11)
        | (date.getUTCHours() << 6) | date.getUTCMinutes();
}

/**
 * Gets the value of a `w:` attribute.
 *
 * @param {OpenXmlElement} element - The element.
 * @param {string} name - The local name of the attribute.
 * @returns {string | undefined} The value.
 */
function attributeOf(element: OpenXmlElement, name: string): string | undefined {
    for (let i: number = 0; i < element.attributes.length; i++) {
        const attribute: OpenXmlAttribute = element.attributes[i];
        if (attribute.localName === name && (attribute.prefix === 'w' || attribute.prefix === '')) {
            return attribute.value;
        }
    }
    return undefined;
}

/**
 * Parses an integer attribute.
 *
 * @param {OpenXmlElement} element - The element.
 * @param {string} name - The local name of the attribute.
 * @returns {number | undefined} The value, or undefined when absent or invalid.
 */
function integerAttribute(element: OpenXmlElement, name: string): number | undefined {
    const raw: string | undefined = attributeOf(element, name);
    if (raw === undefined) {
        return undefined;
    }
    const parsed: number = parseInt(raw, 10);
    return isNaN(parsed) ? undefined : parsed;
}

/**
 * Reads the frame properties of a paragraph format (`w:framePr`).
 *
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @returns {FrameProperties | undefined} The frame properties, or undefined when the format is not a frame.
 */
function readFrame(pFormat: ParagraphFormat): FrameProperties | undefined {
    const extras: OpenXmlElement[] = pFormat.extraChildren();
    for (let i: number = 0; i < extras.length; i++) {
        const element: OpenXmlElement = extras[i];
        if (isWml(element, 'framePr')) {
            return {
                hAnchor: attributeOf(element, 'hAnchor'),
                vAnchor: attributeOf(element, 'vAnchor'),
                width: integerAttribute(element, 'w'),
                height: integerAttribute(element, 'h'),
                heightRule: attributeOf(element, 'hRule'),
                x: integerAttribute(element, 'x'),
                y: integerAttribute(element, 'y'),
                xAlign: attributeOf(element, 'xAlign'),
                yAlign: attributeOf(element, 'yAlign'),
                wrap: attributeOf(element, 'wrap'),
                hSpace: integerAttribute(element, 'hSpace'),
                vSpace: integerAttribute(element, 'vSpace')
            };
        }
    }
    return undefined;
}

/**
 * Gets the position of the frame horizontally, as in `WParagraphFormat.FrameHorizontalPos` (0 column, 1 margin, 2 page).
 *
 * @param {FrameProperties} frame - The frame.
 * @returns {number} The position.
 */
function frameHorizontalPosition(frame: FrameProperties): number {
    if (frame.hAnchor === 'margin') {
        return 1;
    }
    return frame.hAnchor === 'page' ? 2 : 0;
}

/**
 * Gets the position of the frame vertically, as in `WParagraphFormat.FrameVerticalPos` (0 margin, 1 page, 2 paragraph).
 *
 * @param {FrameProperties} frame - The frame.
 * @returns {number} The position.
 */
function frameVerticalPosition(frame: FrameProperties): number {
    if (frame.vAnchor === 'page') {
        return 1;
    }
    return frame.vAnchor === 'text' ? 2 : 0;
}

/**
 * Gets the raw alignment (`w:jc` value) of a paragraph format: the own value, or the effective alignment.
 *
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @returns {string | undefined} The alignment.
 */
function alignmentOf(pFormat: ParagraphFormat): string | undefined {
    const snapshot: ParagraphFormatSnapshot = pFormat.snapshot();
    if (snapshot.jcRaw !== undefined) {
        return snapshot.jcRaw;
    }
    const effective: string | undefined = pFormat.horizontalAlignment;
    return effective;
}

/**
 * Gets the RTF control word for paragraph alignment (without the backslash). The reference switches on the DOC value of the
 * alignment: 1 `qc`, 2 `qr`, 3 and 6 `qj`, 4 `qd`, 5 `qk10`, 7 `qk20`, 8 `qk0`, 9 `qt`, otherwise `ql`.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string | undefined} alignment - The `w:jc` value of the alignment.
 * @returns {string} The control word.
 * @private
 */
export function getParagraphAlignment(w: _RtfWriter, alignment: string | undefined): string {
    void w;
    switch (alignment) {
    case 'center':
        return 'qc';
    case 'right':
    case 'end':
        return 'qr';
    case 'both':
    case 'justify':
    case 'numTab':
        return 'qj';
    case 'distribute':
        return 'qd';
    case 'mediumKashida':
        return 'qk10';
    case 'highKashida':
        return 'qk20';
    case 'lowKashida':
        return 'qk0';
    case 'thaiDistribute':
        return 'qt';
    }
    return 'ql';
}

/**
 * Gets the document default paragraph properties (`m_defParaFormat`).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {ModeledParagraphProperties | undefined} The properties, or undefined when the document cannot give them.
 */
function documentDefaults(w: _RtfWriter): ModeledParagraphProperties | undefined {
    try {
        return stylesFor(w.doc).docDefaultsParagraphProperties();
    } catch (error) {
        return undefined;
    }
}

/**
 * Gets the paragraph style of a paragraph (`Paragraph.StyleName` resolved), without the Normal fallback.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph} para - The paragraph.
 * @returns {ParagraphStyle | undefined} The style, or undefined when the paragraph has no style.
 */
function explicitParagraphStyle(w: _RtfWriter, para: Paragraph): ParagraphStyle | undefined {
    const styleId: string | undefined = para.styleId;
    if (styleId === undefined || styleId === '') {
        return undefined;
    }
    try {
        const style: Style | undefined = w.doc.styles.getStyle(styleId);
        return style instanceof ParagraphStyle ? style : undefined;
    } catch (error) {
        return undefined;
    }
}

/**
 * Gets `Paragraph.ParaStyle`: the paragraph style, or the Normal style for a paragraph without a style.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph} para - The paragraph.
 * @returns {ParagraphStyle | undefined} The style.
 */
function paragraphStyleOf(w: _RtfWriter, para: Paragraph): ParagraphStyle | undefined {
    const explicit: ParagraphStyle | undefined = explicitParagraphStyle(w, para);
    return explicit !== undefined ? explicit : w.m.helper.findNormalStyle(w);
}

/**
 * Gets the name of the style as the style tables of the writer key it.
 *
 * @param {Style} style - The style.
 * @returns {string} The name.
 */
function styleNameOf(style: Style): string {
    const name: string | undefined = style.name;
    return name !== undefined && name !== '' ? builtinStyleName(name) : style.styleId;
}

/**
 * Determines whether a value is stored in the table of the writer under an own key.
 *
 * @param {Object} table - The table.
 * @param {string} key - The key.
 * @returns {boolean} True when the key is present.
 */
function hasEntry(table: { [name: string]: string }, key: string): boolean {
    return Object.prototype.hasOwnProperty.call(table, key);
}

/**
 * Finds the format with a value for the key in the paragraph style chain (not the document defaults).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph | undefined} para - The paragraph, or undefined for the format of a style.
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @param {ParagraphFormatKey} key - The key.
 * @returns {ParagraphFormat | undefined} The format of the first style of the chain that has the value.
 */
function styleChainFormatWith(
    w: _RtfWriter, para: Paragraph | undefined, pFormat: ParagraphFormat, key: ParagraphFormatKey
): ParagraphFormat | undefined {
    let style: ParagraphStyle | undefined = para !== undefined ? paragraphStyleOf(w, para) : ownerStyleOf(w, pFormat);
    const seen: ParagraphStyle[] = [];
    while (style !== undefined && seen.indexOf(style) < 0) {
        seen.push(style);
        if (style.paragraphFormat.hasKey(key)) {
            return style.paragraphFormat;
        }
        style = style.baseParagraphStyle;
    }
    return undefined;
}

/**
 * Gives the format of a paragraph style the values it inherits from its base styles (the effective values of the reference).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphFormat} pFormat - The format of a paragraph style.
 * @returns {ParagraphFormat} The format with the inheritance, or the same format when the style has no base style.
 */
function withInheritedValues(w: _RtfWriter, pFormat: ParagraphFormat): ParagraphFormat {
    const style: ParagraphStyle | undefined = ownerStyleOf(w, pFormat);
    if (style === undefined || style.baseParagraphStyle === undefined) {
        return pFormat;
    }
    const copy: ParagraphFormat = new ParagraphFormat({
        notifyParagraphFormatMutation: (): void => undefined,
        resolveEffectiveParagraphValue: (key: string): unknown => {
            let base: ParagraphStyle | undefined = style.baseParagraphStyle;
            const seen: ParagraphStyle[] = [];
            while (base !== undefined && seen.indexOf(base) < 0) {
                seen.push(base);
                const value: unknown = (base.paragraphFormat as unknown as { [name: string]: unknown })[key];
                // Only the plain values are inherited (the objects of borders, tabs and shading are not).
                if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string') {
                    return value;
                }
                base = base.baseParagraphStyle;
            }
            return undefined;
        }
    });
    copy.hydrate(pFormat.snapshot());
    const owners: Map<ParagraphFormat, ParagraphStyle> | undefined = formatOwners.get(w);
    if (owners !== undefined) {
        owners.set(copy, style);
    }
    return copy;
}

/**
 * Gets the paragraph style that owns a paragraph format (`pFormat.OwnerBase`), or undefined for a format of a paragraph.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @returns {ParagraphStyle | undefined} The style.
 */
function ownerStyleOf(w: _RtfWriter, pFormat: ParagraphFormat): ParagraphStyle | undefined {
    let owners: Map<ParagraphFormat, ParagraphStyle> | undefined = formatOwners.get(w);
    if (owners === undefined) {
        owners = new Map<ParagraphFormat, ParagraphStyle>();
        try {
            const styles: ReadonlyArray<Style> = w.doc.styles.stylesInOrder();
            for (let i: number = 0; i < styles.length; i++) {
                const style: Style = styles[i];
                if (style instanceof ParagraphStyle) {
                    owners.set(style.paragraphFormat, style);
                }
            }
        } catch (error) {
            owners = new Map<ParagraphFormat, ParagraphStyle>();
        }
        formatOwners.set(w, owners);
    }
    return owners.get(pFormat);
}

/**
 * Gets the document default character format (`m_doc.DefCharFormat`) as a detached character format.
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {CharacterFormat | undefined} The format, or undefined when the document has no default run properties.
 */
function defaultCharacterFormat(w: _RtfWriter): CharacterFormat | undefined {
    const cached: CharacterFormat | null | undefined = defaultCharacterFormats.get(w);
    if (cached !== undefined) {
        return cached === null ? undefined : cached;
    }
    let result: CharacterFormat | undefined;
    try {
        const part: ReturnType<typeof stylesFor> = stylesFor(w.doc);
        const holder: OpenXmlElement | undefined = part.docDefaults === undefined ? undefined : part.docDefaults.rPrDefault();
        if (holder !== undefined) {
            const children: ReadonlyArray<OpenXmlElement> = elementChildren(holder);
            for (let i: number = 0; i < children.length; i++) {
                if (isWml(children[i], 'rPr')) {
                    const group: WireRunGroup = new WireRunGroup();
                    group.hydrateCharacterFormat(parseCharacterFormat(children[i]));
                    result = group.characterFormat;
                    break;
                }
            }
        }
    } catch (error) {
        result = undefined;
    }
    defaultCharacterFormats.set(w, result === undefined ? null : result);
    return result;
}

/**
 * Gets the list that applies to a paragraph: its own list (`w:numPr`).
 *
 * @param {Paragraph} para - The paragraph.
 * @returns {ParagraphList | undefined} The list, or undefined when the paragraph is not in a list.
 */
function ownList(para: Paragraph): ParagraphList | undefined {
    const numId: number | undefined = para.numId;
    if (numId === undefined || numId === 0) {
        return undefined;
    }
    const level: number | undefined = para.listLevel;
    return { numId: numId, level: level === undefined ? 0 : level };
}

/**
 * Gets the numbering level definition of a list level.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphList} list - The list.
 * @returns {NumberingLevel | undefined} The level.
 */
function levelOf(w: _RtfWriter, list: ParagraphList): NumberingLevel | undefined {
    try {
        return resolveLevelDefinition(numberingFor(w.doc), list.numId, list.level);
    } catch (error) {
        return undefined;
    }
}

/**
 * Builds a color control word through the helper (the color table is owned by the helper).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string | undefined} hex - The color as `RRGGBB`, or `auto`/undefined for an empty color.
 * @param {string} attribute - The control word of the color, such as `\cbpat`.
 * @returns {string} The text, empty for an empty color.
 */
function buildHexColor(w: _RtfWriter, hex: string | undefined, attribute: string): string {
    if (hex === undefined || hex === '' || hex === 'auto') {
        return '';
    }
    return w.m.helper.buildColor(w, hex, attribute);
}

/**
 * Builds the shading of a paragraph format: the background color, the foreground color and the texture (the reference does
 * the same for the paragraph style and for the format).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphFormat} pFormat - The format.
 * @returns {string[]} The three parts: background, foreground, texture; empty strings without shading.
 */
function buildShading(w: _RtfWriter, pFormat: ParagraphFormat): string[] {
    const shading: ParagraphShading | undefined = pFormat.snapshot().shadingValue;
    if (shading === undefined) {
        return ['', '', ''];
    }
    const pattern: string = shading.pattern === undefined ? 'clear' : shading.pattern;
    return [
        buildHexColor(w, shading.fill, SLASH + 'cbpat'),
        buildHexColor(w, shading.color, SLASH + 'cfpat'),
        w.m.section.buildTextureStyle(w, pattern as TextureStyle)
    ];
}

/**
 * Builds the paragraph format of a paragraph (the two-parameter overload of the reference: with `\pard\plain`, no list level).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphFormat | undefined} pFormat - The paragraph format.
 * @param {Paragraph | undefined} para - The paragraph, or undefined for the format of a style.
 * @returns {string} The RTF text.
 * @private
 */
export function buildParagraphFormat(w: _RtfWriter, pFormat: ParagraphFormat | undefined, para: Paragraph | undefined): string {
    return buildParagraphFormatFull(w, pFormat, para, true, false);
}

/**
 * Builds the paragraph format (the four-parameter overload of the reference).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphFormat | undefined} pFormat - The paragraph format.
 * @param {Paragraph | undefined} para - The paragraph, or undefined for the format of a style.
 * @param {boolean} isParaText - True to start with `\pard\plain` (false for the style sheet).
 * @param {boolean} isListLevel - True when the format is the format of a list level.
 * @returns {string} The RTF text.
 * @private
 */
export function buildParagraphFormatFull(
    w: _RtfWriter, pFormat: ParagraphFormat | undefined, para: Paragraph | undefined, isParaText: boolean, isListLevel: boolean
): string {
    if (pFormat === undefined) {
        return '';
    }
    if (para === undefined && !isListLevel) {
        pFormat = withInheritedValues(w, pFormat);
    }
    let out: string = '';
    let styleId: string = '';
    let stylePF: ParagraphFormat | undefined;
    if (para !== undefined) {
        const explicit: ParagraphStyle | undefined = explicitParagraphStyle(w, para);
        const styleName: string = explicit !== undefined ? styleNameOf(explicit) : 'Normal';
        if (!hasEntry(w.styles, styleName)) {
            buildStyle(w, styleName);
        }
        if (hasEntry(w.styles, styleName)) {
            styleId = w.styles[styleName];
        }
        if (explicit !== undefined) {
            stylePF = explicit.paragraphFormat;
        }
    }
    // Skip the \pard and \plain for the style sheet.
    if (isParaText) {
        out += SLASH + 'pard';
        out += SLASH + 'plain';
    }
    // The language of the paragraph is English (the document is not optimized).
    out += SLASH + 'lang1033';
    // A paragraph property to override the absence of the document level \widowctrl.
    let widow: boolean | undefined = pFormat.widowControl;
    if (widow === undefined) {
        // A format without own or inherited value (a list level) takes the document default.
        const docDefaults: ModeledParagraphProperties | undefined = documentDefaults(w);
        widow = docDefaults === undefined ? undefined : docDefaults.widowControl;
    }
    out += widow === false ? SLASH + 'nowidctlpar' : SLASH + 'widctlpar';
    out += styleId;
    if (pFormat.bidi === true) {
        out += SLASH + 'rtlpar';
    }
    if (pFormat.autoSpaceDE) {
        out += SLASH + 'aspalpha';
    }
    if (pFormat.autoSpaceDN) {
        out += SLASH + 'aspnum';
    }
    out += SLASH + getParagraphAlignment(w, alignmentOf(pFormat));
    out += buildFrameOptions(pFormat);

    let firstLIndent: number = toTwips(pFormat.firstLineIndent === undefined ? 0 : pFormat.firstLineIndent);
    let leftIndent: number = toTwips(pFormat.leftIndent === undefined ? 0 : pFormat.leftIndent);
    let rightIndent: number = toTwips(pFormat.rightIndent === undefined ? 0 : pFormat.rightIndent);
    const ownParagraphList: ParagraphList | undefined = para === undefined ? undefined : ownList(para);
    let indentList: ParagraphList | undefined = ownParagraphList;
    if (para === undefined && !isListLevel) {
        // The format of a paragraph style takes the indents of the list level of the style.
        const ownerStyle: ParagraphStyle | undefined = ownerStyleOf(w, pFormat);
        if (ownerStyle !== undefined && ownerStyle.listFormat.listId !== undefined && ownerStyle.listFormat.listId !== 0) {
            indentList = { numId: ownerStyle.listFormat.listId, level: ownerStyle.listFormat.listLevelNumber };
        }
    }
    if (indentList !== undefined) {
        const level: NumberingLevel | undefined = levelOf(w, indentList);
        if (level !== undefined) {
            const levelFormat: ParagraphFormat = level.paragraphFormat;
            if (levelFormat.hasKey(ParagraphFormatKey.FirstLineIndent)) {
                firstLIndent = toTwips(levelFormat.firstLineIndent === undefined ? 0 : levelFormat.firstLineIndent);
            }
            if (levelFormat.hasKey(ParagraphFormatKey.LeftIndent)) {
                leftIndent = toTwips(levelFormat.leftIndent === undefined ? 0 : levelFormat.leftIndent);
            }
            if (levelFormat.hasKey(ParagraphFormatKey.RightIndent)) {
                rightIndent = toTwips(levelFormat.rightIndent === undefined ? 0 : levelFormat.rightIndent);
            }
        }
    }
    if (pFormat.hasKey(ParagraphFormatKey.FirstLineIndent)) {
        firstLIndent = toTwips(pFormat.firstLineIndent === undefined ? 0 : pFormat.firstLineIndent);
    }
    if (pFormat.hasKey(ParagraphFormatKey.LeftIndent)) {
        leftIndent = toTwips(pFormat.leftIndent === undefined ? 0 : pFormat.leftIndent);
    }
    if (pFormat.hasKey(ParagraphFormatKey.RightIndent)) {
        rightIndent = toTwips(pFormat.rightIndent === undefined ? 0 : pFormat.rightIndent);
    }
    // For an RTL paragraph the reference writes the left indent as the right indent and the reverse (documents of the
    // formats Doc, Docx and Rtf all follow this rule, so it applies to every EJ2 document).
    if (pFormat.bidi === true) {
        const swap: number = leftIndent;
        leftIndent = rightIndent;
        rightIndent = swap;
    }
    out += SLASH + 'fi' + firstLIndent;
    out += SLASH + 'li' + leftIndent;
    out += SLASH + 'ri' + rightIndent;
    if (pFormat.suppressAutoHyphens) {
        out += SLASH + 'hyphpar0';
    }
    if (pFormat.mirrorIndents) {
        out += SLASH + 'indmirror';
    }
    out += buildFrameProps(w, pFormat);

    const isInCell: boolean = para !== undefined && w.m.helper.isParagraphInCell(para);
    if (isInCell) {
        out += SLASH + 'intbl';
    }
    out += buildParaBorders(w, pFormat, para);
    out += buildParaSpacing(w, pFormat, isInCell, para);
    if (pFormat.keepLines === true) {
        out += SLASH + 'keep';
    }
    if (pFormat.keepFollow === true) {
        out += SLASH + 'keepn';
    }
    if (pFormat.pageBreakBefore === true) {
        out += SLASH + 'pagebb';
    }
    // The outline level; the value 9 is the body text.
    const outline: number | undefined = pFormat.outlineLevel;
    if (outline !== undefined && outline < 9) {
        out += SLASH + 'outlinelevel' + outline;
    }
    let cbpat: string = '';
    let cfpat: string = '';
    let shading: string = '';
    const paraStyle: ParagraphStyle | undefined = para === undefined ? undefined : paragraphStyleOf(w, para);
    if (paraStyle !== undefined) {
        const styleShading: string[] = buildShading(w, paraStyle.paragraphFormat);
        if (paraStyle.paragraphFormat.snapshot().shadingValue !== undefined) {
            cbpat = styleShading[0];
            cfpat = styleShading[1];
            shading = styleShading[2];
        }
    }
    if (pFormat.snapshot().shadingValue !== undefined) {
        const ownShading: string[] = buildShading(w, pFormat);
        cbpat = ownShading[0];
        cfpat = ownShading[1];
        shading = ownShading[2];
    }
    out += cbpat + cfpat + shading;
    out += buildParaListId(w, para, pFormat);
    out += buildTabs(w, stylePF !== undefined && pFormat.tabs.count === 0 ? stylePF.tabs : pFormat.tabs);
    let listTabs: TabCollection | undefined;
    if (para !== undefined && ownParagraphList !== undefined) {
        const level: NumberingLevel | undefined = levelOf(w, ownParagraphList);
        if (level !== undefined && level.paragraphFormat.tabs.count > 0) {
            listTabs = level.paragraphFormat.tabs;
        }
    }
    out += buildTabs(w, listTabs);
    if (para !== undefined && paraStyle !== undefined) {
        out += w.m.section.buildCharacterFormat(w, paraStyle.characterFormat);
    } else if (!isListLevel) {
        // As Word does, only the list format is written for a list level; the default character format is not applied.
        out += w.m.section.buildCharacterFormat(w, defaultCharacterFormat(w));
    }
    if (stylePF !== undefined && stylePF.contextualSpacing) {
        out += SLASH + 'contextualspace';
    }
    if (para !== undefined && w.tableNestedLevel > 1) {
        out += SLASH + 'itap' + (w.tableNestedLevel > 0 ? w.tableNestedLevel : 1);
    }
    // Track changes: the paragraph formatting change revision.
    if (para !== undefined && !isListLevel) {
        out += buildParagraphFormatChangeMarks(w, pFormat, para);
    }
    out += CRLF;
    return out;
}

/**
 * Builds the frame options written near the alignment of a format: the positions, the size, the wrapping and the distances.
 *
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @returns {string} The RTF text.
 */
function buildFrameOptions(pFormat: ParagraphFormat): string {
    const frame: FrameProperties | undefined = readFrame(pFormat);
    if (frame === undefined) {
        return '';
    }
    let out: string = '';
    // Writing the frame horizontal positioning.
    if (frame.hAnchor !== undefined) {
        switch (frameHorizontalPosition(frame)) {
        case 0:
            out += SLASH + 'phcol';
            break;
        case 1:
            out += SLASH + 'phmrg';
            break;
        case 2:
            out += SLASH + 'phpg';
            break;
        }
    }
    // Writing the frame vertical positioning.
    if (frame.vAnchor !== undefined) {
        switch (frameVerticalPosition(frame)) {
        case 0:
            out += SLASH + 'pvmrg';
            break;
        case 1:
            out += SLASH + 'pvpg';
            break;
        case 2:
            out += SLASH + 'pvpara';
            break;
        }
    }
    if (frame.width !== undefined) {
        out += SLASH + 'absw' + frame.width;
    }
    if (frame.height !== undefined) {
        // At least (the high bit of the height of the reference) is written positive, an exact height negative.
        if (frame.heightRule === 'exact') {
            out += SLASH + 'absh-' + frame.height;
        } else {
            out += SLASH + 'absh' + frame.height;
        }
    }
    if (frame.xAlign !== undefined || frame.x !== undefined) {
        if (frame.xAlign !== undefined) {
            out += frameXAlignment(frame.xAlign);
        } else if (frame.x !== undefined) {
            out += frame.x < 0 ? SLASH + 'posnegx' + frame.x : SLASH + 'posx' + frame.x;
        }
    }
    if (frame.yAlign !== undefined || frame.y !== undefined) {
        if (frame.yAlign !== undefined) {
            switch (frame.yAlign) {
            case 'bottom':
                out += SLASH + 'posyb';
                break;
            case 'center':
                out += SLASH + 'posyc';
                break;
            case 'inline':
                out += SLASH + 'posyil';
                break;
            case 'inside':
                out += SLASH + 'posyin';
                break;
            case 'outside':
                out += SLASH + 'posyout';
                break;
            case 'top':
                out += SLASH + 'posyt';
                break;
            }
        } else if (frame.y !== undefined) {
            out += frame.y < 0 ? SLASH + 'posnegy' + frame.y : SLASH + 'posy' + frame.y;
        }
    }
    if (frame.wrap !== undefined) {
        switch (frame.wrap) {
        case 'around':
            out += SLASH + 'wraparound';
            break;
        case 'tight':
            out += SLASH + 'wraptight';
            break;
        case 'through':
            out += SLASH + 'wrapthrough';
            break;
        case 'none':
        case 'notBeside':
            out += SLASH + 'nowrap';
            break;
        case 'auto':
            out += SLASH + 'wrapdefault';
            break;
        }
    }
    if (frame.hSpace !== undefined) {
        out += SLASH + 'dfrmtxtx' + frame.hSpace;
    }
    if (frame.vSpace !== undefined) {
        out += SLASH + 'dfrmtxty' + frame.vSpace;
    }
    return out;
}

/**
 * Gets the control word of the horizontal alignment of a frame.
 *
 * @param {string} alignment - The `w:xAlign` value.
 * @returns {string} The control word, empty for an unknown value.
 */
function frameXAlignment(alignment: string): string {
    switch (alignment) {
    case 'center':
        return SLASH + 'posxc';
    case 'inside':
        return SLASH + 'posxi';
    case 'left':
        return SLASH + 'posxl';
    case 'outside':
        return SLASH + 'posxo';
    case 'right':
        return SLASH + 'posxr';
    }
    return '';
}

/**
 * Builds the paragraph formatting change revision, `\prauthN\prdateN{\*\oldpprops ...}`.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @param {Paragraph} para - The paragraph.
 * @returns {string} The RTF text, empty when the format has no change revision.
 * @private
 */
export function buildParagraphFormatChangeMarks(w: _RtfWriter, pFormat: ParagraphFormat, para: Paragraph): string {
    const change: OpenXmlElement | undefined = para.paragraphPropertyChange;
    if (buildingOldFormat.get(w) === true || change === undefined) {
        return '';
    }
    // The old properties hold the complete old formatting; a property that they do not specify is inherited (the style or
    // the default), which the effective getters of the old format give through the paragraph.
    let oldProperties: OpenXmlElement | undefined;
    const children: ReadonlyArray<OpenXmlElement> = elementChildren(change);
    for (let i: number = 0; i < children.length; i++) {
        if (isWml(children[i], 'pPr')) {
            oldProperties = children[i];
            break;
        }
    }
    const oldFormat: ParagraphFormat = new ParagraphFormat({
        notifyParagraphFormatMutation: (): void => undefined,
        resolveEffectiveParagraphValue: (key: string): unknown => {
            const resolve: ((key: string) => unknown) | undefined = para.resolveEffectiveParagraphValue;
            return resolve === undefined ? undefined : resolve.call(para, key);
        }
    });
    if (oldProperties !== undefined) {
        oldFormat.hydrate(parseParagraphFormat(oldProperties));
    }
    let oldFormatString: string;
    buildingOldFormat.set(w, true);
    try {
        oldFormatString = buildParagraphFormatFull(w, oldFormat, para, false, false);
    } finally {
        buildingOldFormat.set(w, false);
    }
    const author: string | undefined = attributeOf(change, 'author');
    const dateText: string | undefined = attributeOf(change, 'date');
    let out: string = SLASH + 'prauth' + w.m.section.getRevisionAuthorIndex(w, author === undefined ? '' : author);
    if (dateText !== undefined) {
        const date: Date = new Date(dateText);
        if (!isNaN(date.getTime()) && date.getUTCFullYear() > 1900) {
            out += SLASH + 'prdate' + dttmOf(date);
        }
    }
    out += '{' + SLASH + '*' + SLASH + 'oldpprops ' + SLASH + 'pard ' + oldFormatString + '}';
    void pFormat;
    return out;
}

/**
 * Builds the paragraph spacing.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @param {boolean} isInCell - True when the paragraph is in a table cell.
 * @param {Paragraph | undefined} para - The paragraph, used to tell the style values from the document defaults.
 * @returns {string} The RTF text.
 * @private
 */
export function buildParaSpacing(w: _RtfWriter, pFormat: ParagraphFormat, isInCell: boolean, para?: Paragraph): string {
    let out: string = '';
    const defaults: ModeledParagraphProperties | undefined = documentDefaults(w);
    const spacing: ModeledParagraphProperties['spacing'] | undefined = defaults === undefined ? undefined : defaults.spacing;
    const real: (key: ParagraphFormatKey) => ParagraphFormat | undefined = (key: ParagraphFormatKey): ParagraphFormat | undefined =>
        pFormat.hasKey(key) ? pFormat : styleChainFormatWith(w, para, pFormat, key);
    const beforeFormat: ParagraphFormat | undefined = real(ParagraphFormatKey.BeforeSpacing);
    const afterFormat: ParagraphFormat | undefined = real(ParagraphFormatKey.AfterSpacing);
    const lineFormat: ParagraphFormat | undefined = real(ParagraphFormatKey.LineSpacing);

    if (beforeFormat !== undefined) {
        out += buildSpacing(w, SLASH + 'sb', beforeFormat.beforeSpacing === undefined ? 0 : beforeFormat.beforeSpacing);
    } else if (spacing !== undefined && spacing.before !== undefined && !isInCell) {
        out += buildSpacing(w, SLASH + 'sb', spacing.before);
    }
    if (afterFormat !== undefined) {
        out += buildSpacing(w, SLASH + 'sa', afterFormat.afterSpacing === undefined ? 0 : afterFormat.afterSpacing);
    } else if (spacing !== undefined && spacing.after !== undefined && !isInCell) {
        out += buildSpacing(w, SLASH + 'sa', spacing.after);
    }
    if (pFormat.hasValueWithParent(ParagraphFormatKey.SpacingBeforeAuto)) {
        out += buildAutoSpacing(w, SLASH + 'sbauto', pFormat.beforeAutospacing === true);
    }
    if (pFormat.hasValueWithParent(ParagraphFormatKey.SpacingAfterAuto)) {
        out += buildAutoSpacing(w, SLASH + 'saauto', pFormat.afterAutospacing === true);
    }
    if (lineFormat !== undefined) {
        out += buildLineSpacing(w, lineFormat);
    } else if (spacing !== undefined && spacing.lineSpacing !== undefined && !isInCell) {
        out += lineSpacingText(toTwips(spacing.lineSpacing), spacing.lineRule === undefined ? 'auto' : spacing.lineRule);
    }
    if (pFormat.contextualSpacing) {
        out += SLASH + 'contextualspace';
    }
    return out;
}

/**
 * Builds the spacing.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} attribute - The control word, with the backslash.
 * @param {number} value - The spacing in points.
 * @returns {string} The RTF text.
 * @private
 */
export function buildSpacing(w: _RtfWriter, attribute: string, value: number): string {
    void w;
    return attribute + toTwips(value);
}

/**
 * Builds the auto spacing.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} value - The control word, with the backslash.
 * @param {boolean} hasSpacing - True when the spacing is automatic.
 * @returns {string} The RTF text.
 * @private
 */
export function buildAutoSpacing(w: _RtfWriter, value: string, hasSpacing: boolean): string {
    void w;
    return hasSpacing ? value + '1' : value + '0';
}

/**
 * Builds the text of a line spacing.
 *
 * @param {number} twips - The line spacing in twips (a multiple of 240 for the rule auto).
 * @param {string} rule - The line spacing rule: auto, exact or atLeast.
 * @returns {string} The RTF text.
 */
function lineSpacingText(twips: number, rule: string): string {
    const magnitude: number = Math.abs(twips);
    let out: string = SLASH + 'sl';
    out += rule === 'exact' ? '-' + magnitude : String(magnitude);
    out += rule === 'auto' ? SLASH + 'slmult1' : SLASH + 'slmult0';
    return out;
}

/**
 * Builds the line spacing.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @returns {string} The RTF text.
 * @private
 */
export function buildLineSpacing(w: _RtfWriter, pFormat: ParagraphFormat): string {
    void w;
    const rule: string = pFormat.lineSpacingRule === undefined ? 'auto' : pFormat.lineSpacingRule;
    let twips: number;
    if (rule === 'auto') {
        const count: number | undefined = pFormat.lineSpacingCount;
        const points: number | undefined = pFormat.lineSpacing;
        if (count !== undefined) {
            twips = roundHalfEven(count * 240);
        } else {
            twips = toTwips(points === undefined ? 0 : points);
        }
    } else {
        twips = toTwips(pFormat.lineSpacing === undefined ? 0 : pFormat.lineSpacing);
    }
    return lineSpacingText(twips, rule);
}

/**
 * Builds all tabs of a tab collection.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TabCollection | undefined} tabs - The tab collection.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTabs(w: _RtfWriter, tabs: TabCollection | undefined): string {
    void w;
    if (tabs === undefined) {
        return '';
    }
    let out: string = '';
    const count: number = tabs.count;
    for (let i: number = 0; i < count; i++) {
        const tab: Tab = tabs[i];
        if (tab.isClearTab()) {
            continue;
        }
        switch (tab.justification) {
        case TabJustification.Center:
            out += SLASH + 'tqc';
            break;
        case TabJustification.Right:
        case TabJustification.End:
            out += SLASH + 'tqr';
            break;
        case TabJustification.Decimal:
            out += SLASH + 'tqdec';
            break;
        }
        switch (tab.tabLeader) {
        case TabLeader.Dot:
            out += SLASH + 'tldot';
            break;
        case TabLeader.Hyphen:
            out += SLASH + 'tlhyph';
            break;
        case TabLeader.Single:
            out += SLASH + 'tlth';
            break;
        case TabLeader.Heavy:
            out += SLASH + 'tleq';
            break;
        case TabLeader.MiddleDot:
            out += SLASH + 'tlmdot';
            break;
        }
        out += SLASH + 'tx';
        out += roundHalfEven(tab.position * TWENTIETH);
    }
    return out;
}

/**
 * Converts a paragraph border to the border data of the section writer (`WBorder`).
 *
 * @param {ParagraphBorderFace} face - The paragraph border.
 * @returns {RtfBorderArgument} The border data.
 */
function borderArgumentOf(face: ParagraphBorderFace): RtfBorderArgument {
    const style: BorderStyle | undefined = borderStyleFromWire(face.borderType);
    return {
        borderType: style === undefined ? BorderStyle.None : style,
        lineWidth: face.lineWidth,
        color: face.color,
        space: face.space,
        hasNoneStyle: style === undefined || style === BorderStyle.None
    };
}

/**
 * Builds the paragraph borders.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @param {Paragraph} para - The paragraph, or undefined for the format of a style.
 * @returns {string} The RTF text.
 * @private
 */
export function buildParaBorders(w: _RtfWriter, pFormat: ParagraphFormat, para?: Paragraph): string {
    let out: string = '';
    const sides: Array<[ParagraphFormatKey, ParagraphBorderFace, string]> = [
        [ParagraphFormatKey.TopBorder, pFormat.borders.top, 'brdrt'],
        [ParagraphFormatKey.LeftBorder, pFormat.borders.left, 'brdrl'],
        [ParagraphFormatKey.BottomBorder, pFormat.borders.bottom, 'brdrb'],
        [ParagraphFormatKey.RightBorder, pFormat.borders.right, 'brdrr']
    ];
    for (let i: number = 0; i < sides.length; i++) {
        const face: ParagraphBorderFace = sides[i][1];
        const type: string = face.borderType;
        // A border of the style none is written only when the format or its styles define it.
        const defined: boolean = pFormat.hasKey(sides[i][0]) || styleChainFormatWith(w, para, pFormat, sides[i][0]) !== undefined;
        if (defined || (pFormat.hasValueWithParent(sides[i][0]) && type !== 'none' && type !== 'nil')) {
            out += SLASH + sides[i][2];
            out += w.m.section.buildBorder(w, borderArgumentOf(face), false);
        }
        // The border shadow (\brdrsh) is not modeled by the EJ2 paragraph borders.
    }
    return out;
}

/**
 * Builds the style, when the style sheet does not have it yet.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} styleName - The name of the style.
 * @returns {void}
 * @private
 */
export function buildStyle(w: _RtfWriter, styleName: string): void {
    let style: Style | undefined;
    try {
        style = w.doc.styles.findByName(styleName);
    } catch (error) {
        style = undefined;
    }
    if (style !== undefined) {
        w.m.section.buildStyle(w, style);
    }
}

/**
 * Builds the text border.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {RtfBorderArgument | undefined} brd - The border.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTextBorder(w: _RtfWriter, brd: RtfBorderArgument | undefined): string {
    if (brd === undefined) {
        return '';
    }
    const info: { borderType: string; hasNoneStyle?: boolean; isBorderDefined?: boolean } =
        brd as unknown as { borderType: string; hasNoneStyle?: boolean; isBorderDefined?: boolean };
    const type: string = info.borderType;
    const hasNoneStyle: boolean = info.hasNoneStyle !== undefined ? info.hasNoneStyle : info.isBorderDefined === true;
    if ((type === 'none' || type === 'nil') && !hasNoneStyle) {
        return '';
    }
    return SLASH + 'chbrdr' + w.m.section.buildBorder(w, brd, false);
}

/**
 * Builds the frame property.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @returns {string} The RTF text, empty when the format is not a frame.
 * @private
 */
export function buildFrameProps(w: _RtfWriter, pFormat: ParagraphFormat): string {
    void w;
    const frame: FrameProperties | undefined = readFrame(pFormat);
    if (frame === undefined) {
        return '';
    }
    let out: string = '';
    switch (frameHorizontalPosition(frame)) {
    case 0:
        out += SLASH + 'phcol';
        break;
    case 1:
        out += SLASH + 'phmrg';
        break;
    case 2:
        out += SLASH + 'phpg';
        break;
    }
    switch (frameVerticalPosition(frame)) {
    case 0:
        out += SLASH + 'pvmrg';
        break;
    case 1:
        out += SLASH + 'pvpg';
        break;
    case 2:
        out += SLASH + 'pvpara';
        break;
    }
    // The reference writes the alignment of a negative position, which are the codes -4 center, -8 right, -12 inside and
    // -16 outside; the alignment left is the code 0 and is not written here.
    if (frame.xAlign !== undefined && frame.xAlign !== 'left') {
        out += frameXAlignment(frame.xAlign);
    }
    return out;
}

/**
 * Builds the paragraph list id.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph | undefined} para - The paragraph.
 * @param {ParagraphFormat} pFormat - The paragraph format.
 * @returns {string} The RTF text.
 * @private
 */
export function buildParaListId(w: _RtfWriter, para: Paragraph | undefined, pFormat: ParagraphFormat): string {
    let numId: number | undefined;
    // The list of the paragraph is its own list, or the list of its paragraph style.
    const paragraphNumbering: ParagraphList | undefined = para === undefined ? undefined : w.m.list.getListFormatValue(w, para);
    if (para !== undefined && paragraphNumbering === undefined) {
        return '';
    }
    if (paragraphNumbering !== undefined) {
        numId = paragraphNumbering.numId;
    } else if (para === undefined) {
        // The format of a paragraph style: the list of the style.
        const style: ParagraphStyle | undefined = ownerStyleOf(w, pFormat);
        if (style !== undefined && style.listFormat !== undefined && style.listFormat.listId !== undefined) {
            numId = style.listFormat.listId;
        }
    }
    if (numId === undefined) {
        return '';
    }
    const listId: number | undefined = w.m.list.getListLsId(w, numId);
    if (listId === undefined) {
        return '';
    }
    const overrideName: string = w.m.list.getListOverrideName(w, numId);
    let out: string = SLASH + 'ls' + listId;
    w.m.list.noteListUse(w, listId);
    if (!Object.prototype.hasOwnProperty.call(w.listOverride, listId)) {
        w.listOverride[listId] = overrideName;
    } else if (w.listOverride[listId] === '' && overrideName !== '') {
        w.listOverride[listId] = overrideName;
    }
    if (para !== undefined && paragraphNumbering !== undefined) {
        // A list taken from the paragraph style has the level 0 on the paragraph (the label uses the level of the style).
        out += SLASH + 'ilvl' + (para.numId !== undefined ? paragraphNumbering.level : 0);
    }
    return out;
}
