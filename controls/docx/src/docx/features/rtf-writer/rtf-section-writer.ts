/* eslint-disable security/detect-object-injection -- the indexes are fixed token tables keyed by enum values, own-property checked style names and bounded loop counters */
/**
 * RTF writer: sections and page setup, style sheet, character formatting, borders, texture styles, track changes
 * (revision marks, move markers, revision author table).
 *
 * Port of DocIO `RtfSectionWriter.cs` (partial class `RtfWriter`). Every function takes the writer as its first parameter and
 * returns the RTF text (strings, not bytes); each C# `Environment.NewLine` is `'\r\n'`.
 *
 * Mapping choices of the EJ2 model:
 * - `WCharacterFormat.HasValue(key)` (the format owns the value) is read from `CharacterFormat.snapshot()`.
 * - `WCharacterFormat.OwnerBase` (paragraph style, text range, paragraph mark) is found through a one time scan of the document
 *   (styles, section bodies, headers and footers, text boxes); `buildCharacterFormat` also accepts the owner as an optional
 *   third argument, which wins over the scan.
 * - A style is identified by its name (`Style.name`, the style id when it has no name) in `w.styles` and `w.stylesNumb`,
 *   as the C# dictionaries are keyed by `Style.Name`. A character format refers to its character style by id
 *   (`CharacterFormat.characterStyle`), so the id is resolved to the name first.
 * - A move revision is identified by its type and name (the name of the move range), which is the identity of a DocIO
 *   `Revision` of a move.
 * - The EJ2 Color is a named colour enumeration; hexadecimal colours that are not a named colour are not representable
 *   and produce no colour token.
 *
 * Not supported by the EJ2 model (the token is skipped or written with the DocIO default):
 * - `WPageSetup.LinePitch` and `PitchType` (document grid) are not modelled; they are read from the unmodeled `w:docGrid`
 *   element kept by the page setup (`linePitch`, `type="lines"`).
 * - `SaveOptions.OptimizeRtfFileSize` does not exist: the default (false) of DocIO is used.
 * - `WCharacterFormat.OldPropertiesHash`/`ChangedFormatKey`: the old formatting of a formatting change comes from the
 *   `w:rPrChange` element of the format.
 * - `WCharacterFormat.IsInsertRevision`/`IsDeleteRevision` flags without a revision object (binary DOC only) do not exist.
 * - `WTableRow.CharacterFormat`: the revision of a row is read from the row format and the revisions of the row.
 * - `PrinterPaperTray.DefaultBin` is 1 in EJ2 (0 in DocIO), so the tray tokens are written for trays greater than 1.
 * - `WPageSetup.Borders.HasNoneStyle` (an explicit none page border): a page border without a line is treated as not set.
 * - `BorderStyle.Hairline` and `BorderStyle.ThickThickThinMediumGap` do not exist in EJ2.
 * - `WBorder.Space` of a border of paragraphs and tables is read through `Border.readSpacePoints()`.
 * - A tracked insertion that is deleted by another author (`w:ins` around `w:del`) is kept as an opaque paragraph item by the
 *   model (its text cannot be read), so such text is not written.
 * - A revision of a paragraph mark has no move name in the model; it is the name of the move range that is open in the paragraph
 *   (the range markers inside the paragraph, a wrapper that holds its range, or the markers between the paragraphs).
 * - A zone-less `w:date` of the revision is read as a local time by the model (`Revision.date`), a date with `Z` is exact.
 */
import { _RtfWriter } from './rtf-writer';
import {
    QUATER_POINT, TWENTIETH_OF_POINT, TWO, buildColor, buildColorValue, builtinStyleName, prepareText, writeFontNameByName,
    _RtfEffectiveFormat, _RtfFormatOwnerInfo
} from './rtf-helper-method';
import { Section } from '../document/section';
import { Body } from '../document/body';
import { BlockContent, Paragraph } from '../document/paragraph';
import { ParagraphItem, TextRange } from '../document/text-range';
import { ItemContentRevision } from '../document/paragraph-item';
import { heldInlineItems } from '../document/inline-content';
import { CharacterFormat, CharacterFormatSnapshot, RunBorderEdge, parseCharacterFormat } from '../document/character-format';
import { SubSuperScript } from '../document/sub-super-script';
import { UnderlineStyle } from '../document/underline-style';
import { Color } from '../document/color';
import { BorderStyle, LineNumberingMode, PageNumberStyle, PageOrientation, VerticalAlignment } from '../document/page-setup';
import { elementChildren, isWml } from '../document/wml';
import { PageBorder, PageBorders, PageSetup } from '../sections/page-setup';
import { pageNumberStyleFromWire } from '../sections/page-number-style';
import { ColumnCollection } from '../sections/column-collection';
import { Column } from '../sections/column';
import { SectionBreakCode } from '../sections/section-break-code';
import { borderStyleFromWire } from '../tables/border-style-map';
import { TextureStyle } from '../tables/format';
import { TableRow } from '../tables/index';
import { ParagraphStyle, Style } from '../styles/style-base';
import { Footnote } from '../notes/index';
import { Comment } from '../comments/index';
import { MoveRangeEnd, MoveRangeStart, Revision, RevisionType, RunTrackChange, headerFooterBodies } from '../revisions/index';
import { SettingsPart } from '../settings/index';
import { OpenXmlElement } from '../../core/xml/index';
import { featureId, visitBlocksInDocumentOrder } from '../../core/registry/index';

/** The reference reads `SaveOptions.OptimizeRtfFileSize`; the EJ2 model has no such option, so the default (false) is used. */
const OPTIMIZE_RTF_FILE_SIZE: boolean = false;
/** `WCharacterFormat.DEF_SCALINGSIZE`. */
const DEFAULT_SCALING_SIZE: number = 100;

/** What owns a character format (`WCharacterFormat.OwnerBase`). */
type OwnerKind = 'paragraphStyle' | 'style' | 'textRange' | 'item' | 'paragraph';

/**
 * The owner of a character format.
 *
 * @private
 */
export interface FormatOwner {
    readonly kind: OwnerKind;
    /** The paragraph item that owns the format (kinds textRange and item). */
    readonly item: ParagraphItem | undefined;
    /** The not expanded track change wrapper of the item, that holds the revision of the item. */
    readonly wrapper: ItemContentRevision | undefined;
    /** The paragraph of the item or the paragraph mark: its style is inherited. */
    readonly paragraph?: Paragraph;
    /** The style that owns the format. */
    readonly style?: Style;
}

/** A move revision that is written with the move bookmarks. */
interface MoveRevision {
    readonly type: 'moveFrom' | 'moveTo';
    readonly name: string;
    readonly author: string;
    readonly date: Date | undefined;
    remaining: number;
    started: boolean;
}

/** A member (paragraph item or paragraph mark format) of a move revision, found by the scan. */
interface MoveCandidate {
    readonly member: object;
    readonly type: 'moveFrom' | 'moveTo';
    readonly name: string;
    readonly author: string;
    readonly date: Date | undefined;
}

/**
 * The revision data that the writer needs (author, date, kind).
 *
 * @private
 */
export interface RevisionData {
    readonly insert: boolean;
    readonly remove: boolean;
    readonly moveType: 'moveFrom' | 'moveTo' | undefined;
    readonly name: string;
    readonly author: string;
    readonly date: Date | undefined;
}

/** The per save state of this module (the C# fields of the partial class). */
interface SectionWriterState {
    scanned: boolean;
    readonly owners: WeakMap<object, FormatOwner>;
    readonly itemMoveNames: WeakMap<object, string>;
    /** The changes on the items inside another item (a hyperlink, a content control), with the changes around them. */
    readonly heldRevisions: Map<CharacterFormat, ReadonlyArray<ItemContentRevision>>;
    readonly candidates: MoveCandidate[];
    /** m_bookmarkedMoves, by `type|name`. */
    bookmarked: { [key: string]: MoveRevision } | undefined;
    /** m_moveMembers. */
    members: WeakMap<object, MoveRevision[]> | undefined;
    /** m_revisionAuthors. */
    authors: string[] | undefined;
    /** m_isBuildingOldFormat. */
    isBuildingOldFormat: boolean;
}

/**
 * The border data that BuildBorder needs (`WBorder`): the border of a table or cell (`Border`), the border of a paragraph
 * (`ParagraphBorderFace`) and the border data created by this module have this shape.
 *
 * @private
 */
export interface RtfBorderInfo {
    readonly borderType: BorderStyle;
    /** The line width in points. */
    readonly lineWidth: number;
    /** The colour: a named colour, a hexadecimal colour or `auto`. */
    readonly color: string | Color;
    /** The space in points (the border of a paragraph). */
    readonly space?: number;
    /** An explicit none line style (`WBorder.HasNoneStyle`). */
    readonly hasNoneStyle?: boolean;
    /** Whether the line style is set (the border of a table). */
    readonly isBorderDefined?: boolean;
    /** The space in points (the border of a table). */
    readSpacePoints?(): number;
}

const states: WeakMap<_RtfWriter, SectionWriterState> = new WeakMap<_RtfWriter, SectionWriterState>();

/**
 * Gets the state of the writer.
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {SectionWriterState} The state.
 */
function getState(w: _RtfWriter): SectionWriterState {
    let state: SectionWriterState | undefined = states.get(w);
    if (state === undefined) {
        state = {
            scanned: false,
            owners: new WeakMap<object, FormatOwner>(),
            itemMoveNames: new WeakMap<object, string>(),
            heldRevisions: new Map<CharacterFormat, ReadonlyArray<ItemContentRevision>>(),
            candidates: [],
            bookmarked: undefined,
            members: undefined,
            authors: undefined,
            isBuildingOldFormat: false
        };
        states.set(w, state);
    }
    return state;
}

/**
 * Determines whether the object has the own property.
 *
 * @param {object} target - The object.
 * @param {string} key - The property name.
 * @returns {boolean} True when the own property exists.
 */
function hasOwn(target: object, key: string): boolean {
    return Object.prototype.hasOwnProperty.call(target, key);
}

/**
 * Rounds half to even, as `Math.Round` of .NET.
 *
 * @param {number} value - The value.
 * @returns {number} The rounded value.
 */
function roundEven(value: number): number {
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
 * Converts points to twips, `(int)Math.Round(value * c_twentiethOfPoint)`.
 *
 * @param {number} points - The value in points.
 * @returns {number} The value in twips.
 */
function toTwips(points: number): number {
    return roundEven(points * TWENTIETH_OF_POINT);
}

/**
 * Casts to a 16 bit signed integer, `(short)value`.
 *
 * @param {number} value - The value.
 * @returns {number} The value as a short.
 */
function toShort(value: number): number {
    return ((value & 0xFFFF) << 16) >> 16;
}

/**
 * Formats the number as two lower case hexadecimal digits (`{0:x2}`).
 *
 * @param {number} value - The value.
 * @returns {string} The text.
 */
function hex2(value: number): string {
    const text: string = (value & 0xFF).toString(16);
    return text.length < 2 ? '0' + text : text;
}

/**
 * Gets the name that identifies the style in the style tables of the writer.
 *
 * @param {Style} style - The style.
 * @returns {string} The name of the style, or its id when it has no name.
 */
function styleKey(style: Style): string {
    return style.name !== undefined && style.name.length > 0 ? builtinStyleName(style.name) : style.styleId;
}

/**
 * `FormatBase.GetDttmIntValue`: packs the date and time into the DTTM structure (a signed 32 bit integer).
 *
 * @param {Date} date - The date.
 * @returns {number} The packed value.
 * @private
 */
export function getDttmIntValue(date: Date): number {
    const year: number = date.getUTCFullYear() - 1900;
    return (date.getUTCDay() << 29) | (year << 20) | ((date.getUTCMonth() + 1) << 16) | (date.getUTCDate() << 11)
        | (date.getUTCHours() << 6) | date.getUTCMinutes();
}

/**
 * Determines whether the date is valid for the revision marks (`date.Year > 1900`).
 *
 * @param {Date | undefined} date - The date.
 * @returns {boolean} True when the date is valid.
 */
function isValidDate(date: Date | undefined): boolean {
    return date !== undefined && !isNaN(date.getTime()) && date.getUTCFullYear() > 1900;
}

/**
 * Parses the ISO date of a tracked change.
 *
 * @param {string | undefined} text - The date text.
 * @returns {Date | undefined} The date, or undefined when it is missing or invalid.
 */
function parseDate(text: string | undefined): Date | undefined {
    if (text === undefined || text.length === 0) {
        return undefined;
    }
    const date: Date = new Date(text);
    return isNaN(date.getTime()) ? undefined : date;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Texture styles, border styles, underline styles
// ---------------------------------------------------------------------------------------------------------------------------

const TEXTURE_TOKENS: { [style: string]: string } = {};
TEXTURE_TOKENS[TextureStyle.Texture2Pt5Percent] = '\\shading250';
TEXTURE_TOKENS[TextureStyle.Texture5Percent] = '\\shading500';
TEXTURE_TOKENS[TextureStyle.Texture7Pt5Percent] = '\\shading750';
TEXTURE_TOKENS[TextureStyle.Texture10Percent] = '\\shading1000';
TEXTURE_TOKENS[TextureStyle.Texture12Pt5Percent] = '\\shading1250';
TEXTURE_TOKENS[TextureStyle.Texture15Percent] = '\\shading1500';
TEXTURE_TOKENS[TextureStyle.Texture17Pt5Percent] = '\\shading1750';
TEXTURE_TOKENS[TextureStyle.Texture20Percent] = '\\shading2000';
TEXTURE_TOKENS[TextureStyle.Texture22Pt5Percent] = '\\shading2250';
TEXTURE_TOKENS[TextureStyle.Texture25Percent] = '\\shading2500';
TEXTURE_TOKENS[TextureStyle.Texture27Pt5Percent] = '\\shading2750';
TEXTURE_TOKENS[TextureStyle.Texture30Percent] = '\\shading3000';
TEXTURE_TOKENS[TextureStyle.Texture32Pt5Percent] = '\\shading3250';
TEXTURE_TOKENS[TextureStyle.Texture35Percent] = '\\shading3500';
TEXTURE_TOKENS[TextureStyle.Texture37Pt5Percent] = '\\shading3750';
TEXTURE_TOKENS[TextureStyle.Texture40Percent] = '\\shading4000';
TEXTURE_TOKENS[TextureStyle.Texture42Pt5Percent] = '\\shading4250';
TEXTURE_TOKENS[TextureStyle.Texture45Percent] = '\\shading4500';
TEXTURE_TOKENS[TextureStyle.Texture47Pt5Percent] = '\\shading4750';
TEXTURE_TOKENS[TextureStyle.Texture50Percent] = '\\shading5000';
TEXTURE_TOKENS[TextureStyle.Texture52Pt5Percent] = '\\shading5250';
TEXTURE_TOKENS[TextureStyle.Texture55Percent] = '\\shading5500';
TEXTURE_TOKENS[TextureStyle.Texture57Pt5Percent] = '\\shading5750';
TEXTURE_TOKENS[TextureStyle.Texture60Percent] = '\\shading6000';
TEXTURE_TOKENS[TextureStyle.Texture62Pt5Percent] = '\\shading6250';
TEXTURE_TOKENS[TextureStyle.Texture65Percent] = '\\shading6500';
TEXTURE_TOKENS[TextureStyle.Texture67Pt5Percent] = '\\shading6750';
TEXTURE_TOKENS[TextureStyle.Texture70Percent] = '\\shading7000';
TEXTURE_TOKENS[TextureStyle.Texture72Pt5Percent] = '\\shading7250';
TEXTURE_TOKENS[TextureStyle.Texture75Percent] = '\\shading7500';
TEXTURE_TOKENS[TextureStyle.Texture77Pt5Percent] = '\\shading7750';
TEXTURE_TOKENS[TextureStyle.Texture80Percent] = '\\shading8000';
TEXTURE_TOKENS[TextureStyle.Texture82Pt5Percent] = '\\shading8250';
TEXTURE_TOKENS[TextureStyle.Texture85Percent] = '\\shading8500';
TEXTURE_TOKENS[TextureStyle.Texture87Pt5Percent] = '\\shading8750';
TEXTURE_TOKENS[TextureStyle.Texture90Percent] = '\\shading9000';
TEXTURE_TOKENS[TextureStyle.Texture92Pt5Percent] = '\\shading9250';
TEXTURE_TOKENS[TextureStyle.Texture95Percent] = '\\shading9500';
TEXTURE_TOKENS[TextureStyle.Texture97Pt5Percent] = '\\shading9750';
TEXTURE_TOKENS[TextureStyle.TextureCross] = '\\bgcross';
TEXTURE_TOKENS[TextureStyle.TextureDarkCross] = '\\bgdkcross';
TEXTURE_TOKENS[TextureStyle.TextureDarkDiagonalCross] = '\\bgdkdcross';
TEXTURE_TOKENS[TextureStyle.TextureDarkDiagonalDown] = '\\bgdkbdiag';
TEXTURE_TOKENS[TextureStyle.TextureDarkDiagonalUp] = '\\bgdkfdiag';
TEXTURE_TOKENS[TextureStyle.TextureDarkHorizontal] = '\\bgdkhoriz';
TEXTURE_TOKENS[TextureStyle.TextureDarkVertical] = '\\bgdkvert';
TEXTURE_TOKENS[TextureStyle.TextureDiagonalCross] = '\\bgdcross';
TEXTURE_TOKENS[TextureStyle.TextureDiagonalDown] = '\\bgbdiag';
TEXTURE_TOKENS[TextureStyle.TextureDiagonalUp] = '\\bgfdiag';
TEXTURE_TOKENS[TextureStyle.TextureHorizontal] = '\\bghoriz';
TEXTURE_TOKENS[TextureStyle.TextureVertical] = '\\bgvert';

/**
 * Builds the texture style (BuildTextureStyle).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TextureStyle} style - The texture style.
 * @returns {string} The text, empty for a style without a token.
 * @private
 */
export function buildTextureStyle(w: _RtfWriter, style: TextureStyle): string {
    void w;
    return hasOwn(TEXTURE_TOKENS, style) ? TEXTURE_TOKENS[style] : '';
}

const BORDER_STYLE_TOKENS: { [style: string]: string } = {};
BORDER_STYLE_TOKENS[BorderStyle.Double] = '\\brdrdb';
BORDER_STYLE_TOKENS[BorderStyle.Dotted] = '\\brdrdot';
BORDER_STYLE_TOKENS[BorderStyle.DashSmallGap] = '\\brdrdashsm';
BORDER_STYLE_TOKENS[BorderStyle.DotDash] = '\\brdrdashd';
BORDER_STYLE_TOKENS[BorderStyle.DotDotDash] = '\\brdrdashdd';
BORDER_STYLE_TOKENS[BorderStyle.Inset] = '\\brdrinset';
BORDER_STYLE_TOKENS[BorderStyle.None] = '\\brdrnone';
BORDER_STYLE_TOKENS[BorderStyle.Outset] = '\\brdroutset';
BORDER_STYLE_TOKENS[BorderStyle.Triple] = '\\brdrtriple';
BORDER_STYLE_TOKENS[BorderStyle.Wave] = '\\brdrwavy';
BORDER_STYLE_TOKENS[BorderStyle.DoubleWave] = '\\brdrwavydb';
BORDER_STYLE_TOKENS[BorderStyle.ThreeDEmboss] = '\\brdremboss';
BORDER_STYLE_TOKENS[BorderStyle.ThreeDEngrave] = '\\brdrengrave';
BORDER_STYLE_TOKENS[BorderStyle.ThickThinMediumGap] = '\\brdrtnthmg';
BORDER_STYLE_TOKENS[BorderStyle.ThinThickMediumGap] = '\\brdrthtnmg';
BORDER_STYLE_TOKENS[BorderStyle.ThickThinLargeGap] = '\\brdrtnthlg';
BORDER_STYLE_TOKENS[BorderStyle.ThinThickLargeGap] = '\\brdrthtnlg';
BORDER_STYLE_TOKENS[BorderStyle.ThinThickSmallGap] = '\\brdrthtnsg';
BORDER_STYLE_TOKENS[BorderStyle.ThinThickThinSmallGap] = '\\brdrtnthtnsg';
BORDER_STYLE_TOKENS[BorderStyle.ThinThickThinLargeGap] = '\\brdrtnthtnlg';
BORDER_STYLE_TOKENS[BorderStyle.DashDotStroked] = '\\brdrdashdotstr';
BORDER_STYLE_TOKENS[BorderStyle.Dashed] = '\\brdrdash';
BORDER_STYLE_TOKENS[BorderStyle.Thick] = '\\brdrth';
BORDER_STYLE_TOKENS[BorderStyle.ThickThinSmallGap] = '\\brdrtnthsg';
BORDER_STYLE_TOKENS[BorderStyle.ThinThickThinMediumGap] = '\\brdrtnthtnmg';

/**
 * Builds the border style (BuildBorderStyle).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {BorderStyle} borderStyle - The border style.
 * @returns {string} The text, `\brdrs` for the styles without an own token.
 * @private
 */
export function buildBorderStyle(w: _RtfWriter, borderStyle: BorderStyle): string {
    void w;
    return hasOwn(BORDER_STYLE_TOKENS, borderStyle) ? BORDER_STYLE_TOKENS[borderStyle] : '\\brdrs';
}

const UNDERLINE_TOKENS: { [style: number]: string } = {};
UNDERLINE_TOKENS[UnderlineStyle.Single] = '\\ul';
UNDERLINE_TOKENS[UnderlineStyle.Dash] = '\\uldash';
UNDERLINE_TOKENS[UnderlineStyle.Dotted] = '\\uld';
UNDERLINE_TOKENS[UnderlineStyle.Double] = '\\uldb';
UNDERLINE_TOKENS[UnderlineStyle.DashLong] = '\\ulldash';
UNDERLINE_TOKENS[UnderlineStyle.None] = '\\ulnone';
UNDERLINE_TOKENS[UnderlineStyle.Thick] = '\\ulth';
UNDERLINE_TOKENS[UnderlineStyle.Wavy] = '\\ulwave';
UNDERLINE_TOKENS[UnderlineStyle.WavyDouble] = '\\ululdbwave';
UNDERLINE_TOKENS[UnderlineStyle.WavyHeavy] = '\\ulhwave';
UNDERLINE_TOKENS[UnderlineStyle.Words] = '\\ulw';

/**
 * Builds the underline style (BuildUnderLineStyle).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {UnderlineStyle} style - The underline style.
 * @returns {string} The text, empty for a style without a token.
 * @private
 */
export function buildUnderLineStyle(w: _RtfWriter, style: UnderlineStyle): string {
    void w;
    return hasOwn(UNDERLINE_TOKENS, String(style)) ? UNDERLINE_TOKENS[style] : '';
}

/**
 * Builds the border (BuildBorder).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {RtfBorderInfo} border - The border (of a table, a cell, a paragraph, or the data of this module).
 * @param {boolean} isTable - Whether the border belongs to a table (not used by the reference either).
 * @returns {string} The text.
 * @private
 */
export function buildBorder(w: _RtfWriter, border: RtfBorderInfo, isTable: boolean): string {
    void isTable;
    const borderStyle: BorderStyle = border.borderType;
    const sz: number = Math.floor(border.lineWidth * TWENTIETH_OF_POINT);
    let space: number = 0;
    if (border.space !== undefined) {
        space = border.space * 20;
    } else if (border.readSpacePoints !== undefined) {
        space = border.readSpacePoints() * 20;
    }
    const hasNoneStyle: boolean = border.hasNoneStyle !== undefined ? border.hasNoneStyle
        : border.isBorderDefined === true && borderStyle === BorderStyle.None;
    if (borderStyle === BorderStyle.None && !hasNoneStyle) {
        return buildColor(w, Color.Black, '\\brdrs\\brdrw10\\brdrcf');
    }
    let out: string = '';
    if (borderStyle !== BorderStyle.None && borderStyle !== BorderStyle.Cleared) {
        out += buildBorderStyle(w, borderStyle);
        out += '\\brdrw' + sz;
        out += buildColor(w, border.color, '\\brdrcf');
    }
    if (space > 0) {
        out += '\\brsp' + space;
    }
    return out;
}

/**
 * Builds the border of the character format (BuildTextBorder of the paragraph format writer, for the run border of EJ2).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {RunBorderEdge | undefined} edge - The run border.
 * @returns {string} The text.
 */
function buildCharacterBorder(w: _RtfWriter, edge: RunBorderEdge | undefined): string {
    if (edge === undefined) {
        return '';
    }
    const borderStyle: BorderStyle | undefined = borderStyleFromWire(edge.style);
    if (borderStyle === undefined || (borderStyle === BorderStyle.None && edge.style !== 'none')) {
        return '';
    }
    const info: RtfBorderInfo = {
        borderType: borderStyle,
        lineWidth: edge.size === undefined ? 0.5 : edge.size / 8,
        color: edge.color === undefined ? 'auto' : edge.color,
        space: edge.space === undefined ? 0 : edge.space,
        hasNoneStyle: edge.style === 'none'
    };
    return '\\chbrdr' + buildBorder(w, info, false);
}

// ---------------------------------------------------------------------------------------------------------------------------
// Section properties and page setup
// ---------------------------------------------------------------------------------------------------------------------------

/**
 * Finds an element of the settings part and gets its start tag, without the angle brackets.
 *
 * @param {string} xml - The XML of the settings part.
 * @param {string} localName - The local name of the element.
 * @returns {string | undefined} The text of the start tag, or undefined when the element does not exist.
 */
function findSettingTag(xml: string, localName: string): string | undefined {
    let at: number = xml.indexOf(localName);
    while (at >= 0) {
        const before: string = at > 0 ? xml.charAt(at - 1) : '';
        const after: string = xml.charAt(at + localName.length);
        if ((before === '<' || before === ':') && (after === ' ' || after === '/' || after === '>')) {
            const end: number = xml.indexOf('>', at);
            return end < 0 ? xml.substring(at) : xml.substring(at, end);
        }
        at = xml.indexOf(localName, at + 1);
    }
    return undefined;
}

/**
 * Determines whether the on/off element of the settings is present and on.
 *
 * @param {string} xml - The XML of the settings part.
 * @param {string} localName - The local name of the element.
 * @returns {boolean} True when the element exists and its value is not false.
 */
function isSettingOn(xml: string, localName: string): boolean {
    const tag: string | undefined = findSettingTag(xml, localName);
    if (tag === undefined) {
        return false;
    }
    return !(tag.indexOf('val="0"') >= 0 || tag.indexOf('val="false"') >= 0 || tag.indexOf('val="off"') >= 0);
}

/**
 * Reads the XML of the settings part of the document.
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {string} The XML text, empty when the document has no settings part.
 */
function readSettingsXml(w: _RtfWriter): string {
    try {
        const part: unknown = w.doc.featurePart(featureId('settings'));
        if (!(part instanceof SettingsPart)) {
            return '';
        }
        const bytes: Uint8Array = part.serialize();
        let text: string = '';
        for (let i: number = 0; i < bytes.length; i++) {
            text += String.fromCharCode(bytes[i]);
        }
        return text;
    } catch (error) {
        return '';
    }
}

/**
 * Finds an attribute of an element kept unmodeled by the page setup (an element the model could not represent).
 *
 * @param {PageSetup} pSetup - The page setup.
 * @param {string} element - The local name of the element.
 * @param {string} attribute - The local name of the attribute.
 * @returns {string | undefined} The value, or undefined when the element or the attribute is absent.
 */
function unmodeledAttribute(pSetup: PageSetup, element: string, attribute: string): string | undefined {
    const kept: { prefix: OpenXmlElement[]; suffix: OpenXmlElement[]; } =
        pSetup as unknown as { prefix: OpenXmlElement[]; suffix: OpenXmlElement[]; };
    const all: OpenXmlElement[] = kept.prefix.concat(kept.suffix);
    for (let i: number = 0; i < all.length; i++) {
        if (all[i].localName !== element) {
            continue;
        }
        const attributes: ReadonlyArray<{ localName: string; value: string; }> = all[i].attributes;
        for (let j: number = 0; j < attributes.length; j++) {
            if (attributes[j].localName === attribute) {
                return attributes[j].value;
            }
        }
    }
    return undefined;
}

/**
 * The document grid of a section: the line pitch and the lines-only pitch type, read from the `w:docGrid` element.
 *
 * @param {PageSetup} pSetup - The page setup.
 * @returns {string} The text.
 */
function buildDocumentGrid(pSetup: PageSetup): string {
    const value: number = parseInt(unmodeledAttribute(pSetup, 'docGrid', 'linePitch') || '0', 10);
    const linesOnly: boolean = unmodeledAttribute(pSetup, 'docGrid', 'type') === 'lines';
    return '\\sectlinegrid' + (isNaN(value) ? 0 : value) + (linesOnly ? '\\sectspecifyl' : '');
}

/**
 * Builds the section properties (BuildSectionProp) and adds them to the body.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Section} section - The section.
 * @returns {void}
 * @private
 */
export function buildSectionProp(w: _RtfWriter, section: Section): void {
    const pSetup: PageSetup = section.pageSetup as unknown as PageSetup;
    let text: string = '\\sectd';
    switch (pSetup.breakCode) {
    case SectionBreakCode.EvenPage:
        text += '\\sbkeven';
        break;
    case SectionBreakCode.OddPage:
        text += '\\sbkodd';
        break;
    case SectionBreakCode.NewColumn:
        text += '\\sbkcol';
        break;
    case SectionBreakCode.Continuous:
        text += '\\sbknone';
        break;
    default:
        break;
    }
    if (pSetup.orientation === PageOrientation.Landscape) {
        text += '\\lndscpsxn';
    }
    // The EJ2 model has only the bidirectional flag of the section: true is right to left, false is left to right.
    text += pSetup.bidi ? '\\rtlsect' : '\\ltrsect';
    // Paper source properties. The default tray of EJ2 is 1 (0 in the reference).
    if (pSetup.firstPageTray > 1) {
        text += '\\binfsxn' + pSetup.firstPageTray;
    }
    if (pSetup.otherPagesTray > 1) {
        text += '\\binsxn' + pSetup.otherPagesTray;
    }
    text += '\\nofeaturethrottle1';
    // This document has form field shading on.
    text += '\\formshade';
    // Don't lay out AutoShapes like Word 97.
    text += '\\splytwnine';
    text += buildPageSetup(w, pSetup);
    text += '\r\n';
    w.mainBody.push(text);
}

/**
 * Builds the vertical alignment token of the page.
 *
 * @param {VerticalAlignment} alignment - The vertical alignment.
 * @returns {string} The text.
 */
function buildVerticalAlignment(alignment: VerticalAlignment): string {
    switch (alignment) {
    case VerticalAlignment.Top:
        return '\\vertalt';
    case VerticalAlignment.Bottom:
        return '\\vertalb';
    case VerticalAlignment.Center:
        return '\\vertalc';
    case VerticalAlignment.Both:
        return '\\vertalj';
    default:
        return '';
    }
}

/**
 * Builds the tokens of the multiple pages settings (mirror margins, book fold, two pages per sheet).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {string} The text.
 */
function buildMultiplePages(w: _RtfWriter): string {
    const xml: string = readSettingsXml(w);
    let out: string = '';
    if (xml.length === 0) {
        return out;
    }
    if (isSettingOn(xml, 'gutterAtTop')) {
        out += '\\gutterprl';
    }
    if (isSettingOn(xml, 'mirrorMargins')) {
        out += '\\margmirror';
    } else if (isSettingOn(xml, 'bookFoldPrinting')) {
        out += '\\bookfold';
    } else if (isSettingOn(xml, 'bookFoldRevPrinting')) {
        out += '\\bookfoldrev';
    } else if (isSettingOn(xml, 'printTwoOnOne')) {
        out += '\\twoonone';
    }
    const sheets: string | undefined = findSettingTag(xml, 'bookFoldPrintingSheets');
    if (sheets !== undefined) {
        const start: number = sheets.indexOf('val="');
        const sheetCount: number = start < 0 ? 0 : parseInt(sheets.substring(start + 5), 10);
        if (!isNaN(sheetCount) && sheetCount !== 0) {
            out += '\\bookfoldsheets' + sheetCount;
        }
    }
    return out;
}

/**
 * Builds the page numbering tokens.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {PageSetup} pSetup - The page setup.
 * @returns {string} The text.
 */
function buildPageNumbering(w: _RtfWriter, pSetup: PageSetup): string {
    let out: string = '';
    // A start number of 0 is not representable in the model (kept unmodeled); DocIO restarts the numbering with it.
    const rawStart: string | undefined = pSetup.restartPageNumbering ? undefined : unmodeledAttribute(pSetup, 'pgNumType', 'start');
    if (pSetup.restartPageNumbering) {
        out += '\\pgnrestart';
        out += '\\pgnstarts' + pSetup.pageStartingNumber;
        out += buildPageNumStyle(w, pSetup.pageNumberStyle);
    } else if (rawStart === '0') {
        out += '\\pgnrestart\\pgnstarts0';
        out += buildPageNumStyle(w, pageNumberStyleFromWire(unmodeledAttribute(pSetup, 'pgNumType', 'fmt')));
    }
    return out + '\\pgncont';
}

/**
 * Determines whether the section has line numbering (the section properties hold a `w:lnNumType`).
 *
 * @param {PageSetup} pSetup - The page setup.
 * @returns {boolean} True when the line numbering is set.
 */
function hasLineNumbering(pSetup: PageSetup): boolean {
    const children: ReadonlyArray<OpenXmlElement> = elementChildren(pSetup.toOpenXml());
    for (let i: number = 0; i < children.length; i++) {
        if (isWml(children[i], 'lnNumType')) {
            return true;
        }
    }
    return false;
}

/**
 * Builds the line numbering tokens.
 *
 * @param {PageSetup} pSetup - The page setup.
 * @returns {string} The text.
 */
function buildLineNumbering(pSetup: PageSetup): string {
    if (!hasLineNumbering(pSetup)) {
        return '';
    }
    let out: string = '\\linemod' + pSetup.lineNumberingStep;
    out += '\\linex' + pSetup.lineNumberingDistanceFromText;
    out += '\\linestarts' + pSetup.lineNumberingStartValue;
    switch (pSetup.lineNumberingMode) {
    case LineNumberingMode.Continuous:
        out += '\\linecont';
        break;
    case LineNumberingMode.RestartPage:
        out += '\\lineppage';
        break;
    case LineNumberingMode.RestartSection:
        out += '\\linerestart';
        break;
    default:
        break;
    }
    return out;
}

/**
 * Builds the page setup (BuildPageSetup).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {PageSetup} pSetup - The page setup.
 * @returns {string} The text.
 * @private
 */
export function buildPageSetup(w: _RtfWriter, pSetup: PageSetup): string {
    let out: string = '';
    if (pSetup.headerDistance >= 0) {
        out += '\\headery' + toTwips(pSetup.headerDistance);
    }
    if (pSetup.footerDistance >= 0) {
        out += '\\footery' + toTwips(pSetup.footerDistance);
    }
    out += buildVerticalAlignment(pSetup.verticalAlignment);
    if (pSetup.differentFirstPage) {
        out += '\\titlepg';
    }
    if (pSetup.differentOddAndEvenPages) {
        out += '\\facingp';
    }
    // Size and margin
    out += '\\paperw' + toTwips(pSetup.pageSize.width);
    out += '\\paperh' + toTwips(pSetup.pageSize.height);
    out += '\\margl' + toTwips(pSetup.margins.left);
    out += '\\margr' + toTwips(pSetup.margins.right);
    out += '\\margt' + toTwips(pSetup.margins.top);
    out += '\\margb' + toTwips(pSetup.margins.bottom);
    out += '\\gutter' + toTwips(pSetup.gutter);
    out += '\\deftab' + toTwips(w.doc.defaultTabStop);
    // The gutter at top, the multiple pages properties and the number of sheets per booklet.
    out += buildMultiplePages(w);
    // Page Number
    out += buildPageNumbering(w, pSetup);
    out += buildLineNumbering(pSetup);
    out += buildDocumentGrid(pSetup);
    out += buildPageBorders(w, pSetup.borders);
    out += buildColumns(w, pSetup.columns, pSetup);
    return out;
}

/**
 * Builds the page number style (BuildPageNumStyle).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {PageNumberStyle} pageNumSt - The page number style.
 * @returns {string} The text.
 * @private
 */
export function buildPageNumStyle(w: _RtfWriter, pageNumSt: PageNumberStyle): string {
    void w;
    switch (pageNumSt) {
    case PageNumberStyle.LowerLetter:
        return '\\pgnlcltr';
    case PageNumberStyle.UpperLetter:
        return '\\pgnucltr';
    case PageNumberStyle.LowerRoman:
        return '\\pgnlcrm';
    case PageNumberStyle.UpperRoman:
        return '\\pgnucrm';
    default:
        return '\\pgndec';
    }
}

/**
 * Builds the columns (BuildColumns).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ColumnCollection} cols - The column collection.
 * @param {PageSetup} pSetup - The page setup of the section of the columns.
 * @returns {string} The text.
 * @private
 */
export function buildColumns(w: _RtfWriter, cols: ColumnCollection, pSetup: PageSetup): string {
    void w;
    void pSetup;
    let out: string = '\\cols' + cols.count;
    if (!cols.equalWidth && cols.count !== 1) {
        for (let i: number = 0, count: number = cols.count; i < count; i++) {
            const col: Column | undefined = cols.item(i);
            if (col === undefined) {
                continue;
            }
            out += '\\colno' + (i + 1);
            out += '\\colw' + toTwips(col.width);
            out += '\\colsr' + toTwips(col.spacing);
        }
    }
    if (cols.separator) {
        out += '\\linebetcol';
    }
    return out;
}

/**
 * Builds the page borders (BuildPageBorders).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {PageBorders} borders - The borders.
 * @returns {string} The text.
 * @private
 */
export function buildPageBorders(w: _RtfWriter, borders: PageBorders): string {
    const edges: Array<{ token: string; info: RtfBorderInfo }> = [
        { token: '\\pgbrdrt', info: pageEdgeInfo(borders.top) },
        { token: '\\pgbrdrb', info: pageEdgeInfo(borders.bottom) },
        { token: '\\pgbrdrl', info: pageEdgeInfo(borders.left) },
        { token: '\\pgbrdrr', info: pageEdgeInfo(borders.right) }
    ];
    let noBorder: boolean = true;
    for (let i: number = 0; i < edges.length; i++) {
        if (edges[i].info.borderType !== BorderStyle.None) {
            noBorder = false;
        }
    }
    if (noBorder) {
        return '';
    }
    let out: string = '\\pgbrdropt32';
    for (let i: number = 0; i < edges.length; i++) {
        out += edges[i].token + buildBorder(w, edges[i].info, false);
    }
    return out;
}

/**
 * Creates the border data of a page border edge.
 *
 * @param {PageBorder} edge - The page border edge.
 * @returns {RtfBorderInfo} The data.
 */
function pageEdgeInfo(edge: PageBorder): RtfBorderInfo {
    return { borderType: edge.style, lineWidth: edge.widthPoints, color: edge.colorWire, space: edge.space, hasNoneStyle: false };
}

// ---------------------------------------------------------------------------------------------------------------------------
// Style sheet
// ---------------------------------------------------------------------------------------------------------------------------

/**
 * Builds the style sheet (BuildStyleSheet): numbers the styles, then builds each style.
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {void}
 * @private
 */
export function buildStyleSheet(w: _RtfWriter): void {
    const styles: ReadonlyArray<Style> = listStyles(w);
    // Init styles numbers
    let i: number = 1;
    for (let k: number = 0; k < styles.length; k++) {
        const key: string = styleKey(styles[k]);
        if (!hasOwn(w.stylesNumb, key)) {
            w.stylesNumb[key] = String(i);
            i++;
        }
    }
    for (let k: number = 0; k < styles.length; k++) {
        buildStyle(w, styles[k]);
    }
}

/**
 * Lists the styles of the document in the order of the style collection: paragraph, character, table and numbering styles.
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {ReadonlyArray<Style>} The styles.
 */
function listStyles(w: _RtfWriter): ReadonlyArray<Style> {
    const found: Style[] = [];
    const styles: typeof w.doc.styles = w.doc.styles;
    const count: number = styles.count;
    for (let i: number = 0; i < count; i++) {
        const style: Style | undefined = styles.itemAt(i);
        if (style !== undefined) {
            found.push(style);
        }
    }
    return found;
}

/**
 * Builds the style (BuildStyle) and appends it to the style text of the writer.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Style} style - The style.
 * @returns {void}
 * @private
 */
export function buildStyle(w: _RtfWriter, style: Style): void {
    const key: string = styleKey(style);
    if (hasOwn(w.styles, key)) {
        return;
    }
    let text: string = w.styleText;
    let styleId: string = '';
    if (style.type === 'paragraph') {
        if (hasOwn(w.stylesNumb, key)) {
            styleId = '\\s' + w.stylesNumb[key];
        }
    } else if (style.type === 'character') {
        if (hasOwn(w.stylesNumb, key)) {
            styleId = '\\cs' + w.stylesNumb[key];
        }
    }
    text += '{';
    text += styleId;
    if (style instanceof ParagraphStyle) {
        text += w.m.paragraphFormat.buildParagraphFormatFull(w, style.paragraphFormat, undefined, false, false);
    }
    if (style.type === 'character') {
        text += '\\additive';
    }
    text += buildCharacterFormat(w, style.characterFormat);
    text += buildStyleReferences(w, style);
    text += '\\sqformat';
    const prepared: string | undefined = prepareText(w, key, true);
    const preparedName: string = prepared === undefined || prepared === null ? '' : prepared;
    if (w.isCyrillicText) {
        text += '{\\*\\falt ' + preparedName + '}';
        w.isCyrillicText = false;
    } else {
        text += ' ' + preparedName;
    }
    text += ';}';
    w.styleText = text;
    w.styles[key] = styleId;
}

/**
 * Finds the default character style of the document.
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {Style | undefined} The style.
 */
function defaultCharacterStyle(w: _RtfWriter): Style | undefined {
    const styles: ReadonlyArray<Style> = listStyles(w);
    for (let i: number = 0; i < styles.length; i++) {
        if (styles[i].type === 'character' && styles[i].isDefault === true) {
            return styles[i];
        }
    }
    return undefined;
}

/**
 * Builds the base style and the linked style tokens of the style.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Style} style - The style.
 * @returns {string} The text.
 */
function buildStyleReferences(w: _RtfWriter, style: Style): string {
    let out: string = '';
    let base: Style | undefined = style.baseStyle;
    if (base === undefined && style.type === 'character' && style.isDefault !== true) {
        // A character style without a base style is based on the default character style (Default Paragraph Font).
        base = defaultCharacterStyle(w);
    }
    if (base !== undefined && styleKey(base).length > 0 && hasOwn(w.stylesNumb, styleKey(base))) {
        out += '\\sbasedon' + w.stylesNumb[styleKey(base)];
    }
    const linkId: string | undefined = style.linkStyleId;
    if (linkId !== undefined && linkId.length > 0) {
        const linked: Style | undefined = w.doc.styles.getStyle(linkId);
        if (linked !== undefined && hasOwn(w.stylesNumb, styleKey(linked))) {
            out += '\\slink' + w.stylesNumb[styleKey(linked)];
        }
    }
    return out;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Scan of the document (owners of the character formats, move candidates)
// ---------------------------------------------------------------------------------------------------------------------------

/** The parts of a field that hold its character format. */
interface FieldFormatHolder {
    fieldType?: unknown;
    wireGroup?: { characterFormat?: unknown };
}

/**
 * Gets the character format of a paragraph item.
 *
 * @param {ParagraphItem} item - The item.
 * @returns {CharacterFormat | undefined} The format, or undefined when the item has none.
 */
function characterFormatOf(item: ParagraphItem): CharacterFormat | undefined {
    // The characterFormat getter of a field adds a text range to the paragraph (or throws) when the field has no result:
    // read the format of its begin mark instead.
    const field: FieldFormatHolder = item as unknown as FieldFormatHolder;
    if (field.fieldType !== undefined && field.wireGroup !== undefined) {
        return field.wireGroup.characterFormat instanceof CharacterFormat ? field.wireGroup.characterFormat : undefined;
    }
    const format: unknown = (item as unknown as { characterFormat?: unknown }).characterFormat;
    return format instanceof CharacterFormat ? format : undefined;
}

/**
 * Gets the data of a revision of a paragraph item (tracked change wrapper) or of a format (revision object).
 *
 * @param {object} revision - The `ItemContentRevision` or `Revision`.
 * @param {string | undefined} fallbackName - The name of the move range that surrounds the item.
 * @returns {RevisionData | undefined} The data, or undefined for a revision that is not an insertion, deletion or move.
 */
function describeRevision(revision: object, fallbackName: string | undefined): RevisionData | undefined {
    const format: Revision = revision as Revision;
    const item: ItemContentRevision = revision as ItemContentRevision;
    if (format.RevisionType !== undefined) {
        const type: RevisionType = format.RevisionType;
        const isFrom: boolean = type === RevisionType.MoveFrom;
        const isTo: boolean = type === RevisionType.MoveTo;
        if (type !== RevisionType.Insertions && type !== RevisionType.Deletions && !isFrom && !isTo) {
            return undefined;
        }
        return {
            insert: type === RevisionType.Insertions || isTo, remove: type === RevisionType.Deletions || isFrom,
            moveType: isFrom ? 'moveFrom' : isTo ? 'moveTo' : undefined,
            // The revision of a paragraph mark has no name; it is the name of the move range that covers the mark.
            name: format.name !== undefined && format.name.length > 0 ? format.name : fallbackName === undefined ? '' : fallbackName,
            author: format.author === undefined ? '' : format.author, date: format.date
        };
    }
    const kind: string = item.kind;
    if (kind !== 'ins' && kind !== 'del' && kind !== 'moveFrom' && kind !== 'moveTo') {
        return undefined;
    }
    const wrapperName: string | undefined = (revision as { moveRangeName?: string }).moveRangeName;
    return {
        insert: kind === 'ins' || kind === 'moveTo', remove: kind === 'del' || kind === 'moveFrom',
        moveType: kind === 'moveFrom' || kind === 'moveTo' ? kind : undefined,
        name: wrapperName !== undefined ? wrapperName : fallbackName === undefined ? '' : fallbackName,
        author: item.author === undefined ? '' : item.author, date: parseDate(item.date)
    };
}

/**
 * Records the revisions of a member (paragraph item or paragraph mark) of the document as move candidates.
 *
 * @param {SectionWriterState} state - The state.
 * @param {object} member - The member.
 * @param {ReadonlyArray<object>} revisions - The revisions of the member.
 * @param {string | undefined} activeFrom - The name of the open move from range.
 * @param {string | undefined} activeTo - The name of the open move to range.
 * @returns {void}
 */
function recordMoves(state: SectionWriterState, member: object, revisions: ReadonlyArray<object>,
                     activeFrom: string | undefined, activeTo: string | undefined): void {
    for (let i: number = 0; i < revisions.length; i++) {
        const probe: RevisionData | undefined = describeRevision(revisions[i], undefined);
        if (probe === undefined || probe.moveType === undefined) {
            continue;
        }
        const data: RevisionData | undefined = describeRevision(revisions[i], probe.moveType === 'moveFrom' ? activeFrom : activeTo);
        if (data === undefined || data.moveType === undefined) {
            continue;
        }
        state.itemMoveNames.set(revisions[i], data.name);
        state.candidates.push({ member: member, type: data.moveType, name: data.name, author: data.author, date: data.date });
    }
}

/** The names of the open move ranges (from, to) while a body is scanned; a range is open across paragraphs. */
interface MoveScope {
    from: string | undefined;
    to: string | undefined;
}

/**
 * Updates the open move ranges with a move range marker.
 *
 * @param {MoveScope} scope - The open ranges.
 * @param {MoveRangeStart | MoveRangeEnd} marker - The marker.
 * @returns {void}
 */
function applyMoveMarker(scope: MoveScope, marker: MoveRangeStart | MoveRangeEnd): void {
    const name: string | undefined = marker instanceof MoveRangeStart ? marker.name : undefined;
    if (marker.moveKind === 'moveFrom') {
        scope.from = name;
    } else {
        scope.to = name;
    }
}

/**
 * Scans a paragraph: owners of the character formats and the move candidates.
 *
 * @param {SectionWriterState} state - The state.
 * @param {Paragraph} paragraph - The paragraph.
 * @param {MoveScope} scope - The open move ranges; updated by the move range markers of the paragraph.
 * @returns {void}
 */
function scanParagraph(state: SectionWriterState, paragraph: Paragraph, scope: MoveScope): void {
    const mark: CharacterFormat = paragraph.breakCharacterFormat;
    state.owners.set(mark, { kind: 'paragraph', item: undefined, wrapper: undefined, paragraph: paragraph });
    // The paragraph mark belongs to the move range that is open in the paragraph (also when the range ends before the mark).
    let markFrom: string | undefined = scope.from;
    let markTo: string | undefined = scope.to;
    // The items are read as the writer reads them: a footnote, a comment or a shape is a materialized item, not a raw run.
    const count: number = paragraph.items.count;
    const firstCandidate: number = state.candidates.length;
    for (let i: number = 0; i < count; i++) {
        const item: ParagraphItem = paragraph.items[i];
        if (item instanceof MoveRangeStart || item instanceof MoveRangeEnd) {
            applyMoveMarker(scope, item);
            if (item instanceof MoveRangeStart) {
                if (item.moveKind === 'moveFrom') {
                    markFrom = item.name;
                } else {
                    markTo = item.name;
                }
            }
            continue;
        }
        const format: CharacterFormat | undefined = characterFormatOf(item);
        if (format !== undefined) {
            state.owners.set(format, {
                kind: item instanceof TextRange ? 'textRange' : 'item', item: item, wrapper: undefined, paragraph: paragraph
            });
        }
        if (item instanceof RunTrackChange && !item.isExpanded) {
            scanWrapper(state, item, scope.from, scope.to, paragraph);
        }
        recordMoves(state, item, item.listRevisionsInternal(), scope.from, scope.to);
        scanHeldItems(state, item, item.listRevisionsInternal());
        // The body of a footnote, an endnote and a comment is written with the text, so its revisions are written as well.
        if (item instanceof Footnote) {
            scanBody(state, item.body);
        } else if (item instanceof Comment) {
            scanBody(state, item.textBody);
        }
    }
    // The range markers that directly surround a track change are kept by the change: its name is the name of the range.
    for (let i: number = firstCandidate; i < state.candidates.length; i++) {
        const candidate: MoveCandidate = state.candidates[i];
        if (candidate.type === 'moveFrom' && markFrom === undefined) {
            markFrom = candidate.name;
        } else if (candidate.type === 'moveTo' && markTo === undefined) {
            markTo = candidate.name;
        }
    }
    recordMoves(state, mark, mark.listRevisionsInternal(), markFrom, markTo);
}

/**
 * Scans the items inside a paragraph item, at any depth, for the track changes on them and around them.
 *
 * @param {SectionWriterState} state - The state.
 * @param {ParagraphItem} holder - The item that holds the items.
 * @param {ReadonlyArray<ItemContentRevision>} outer - The changes on the holder and around it.
 * @returns {void}
 */
function scanHeldItems(state: SectionWriterState, holder: ParagraphItem, outer: ReadonlyArray<ItemContentRevision>): void {
    for (const item of heldInlineItems(holder)) {
        const revisions: ReadonlyArray<ItemContentRevision> = item.listRevisionsInternal().concat(outer);
        const format: CharacterFormat | undefined = characterFormatOf(item);
        if (format !== undefined && revisions.length > 0) {
            state.heldRevisions.set(format, revisions);
        }
        scanHeldItems(state, item, revisions);
    }
}

/**
 * Scans a track change wrapper that holds its runs (it is not expanded onto the paragraph items).
 *
 * @param {SectionWriterState} state - The state.
 * @param {RunTrackChange} wrapper - The wrapper.
 * @param {string | undefined} activeFrom - The name of the open move from range.
 * @param {string | undefined} activeTo - The name of the open move to range.
 * @param {Paragraph} paragraph - The paragraph of the wrapper.
 * @returns {void}
 */
function scanWrapper(state: SectionWriterState, wrapper: RunTrackChange, activeFrom: string | undefined,
                     activeTo: string | undefined, paragraph: Paragraph): void {
    const runs: ReadonlyArray<TextRange> = wrapper.runs;
    for (let i: number = 0; i < runs.length; i++) {
        state.owners.set(runs[i].characterFormat, { kind: 'textRange', item: runs[i], wrapper: wrapper, paragraph: paragraph });
    }
    recordMoves(state, wrapper, [wrapper], activeFrom, activeTo);
}

/**
 * Scans the blocks of a body. The move range markers between the paragraphs (Word writes them there for a moved paragraph)
 * name the move of the paragraphs they surround.
 *
 * @param {SectionWriterState} state - The state.
 * @param {Body} body - The body.
 * @returns {void}
 */
function scanBody(state: SectionWriterState, body: Body): void {
    const scope: MoveScope = { from: undefined, to: undefined };
    const blocks: ReadonlyArray<BlockContent> = body.listBlocks();
    for (let i: number = 0; i < blocks.length; i++) {
        const block: BlockContent = blocks[i];
        if (block.type === 'opaque') {
            scanBlockMarker(scope, block.xml);
            continue;
        }
        const own: Paragraph | undefined = block.type === 'paragraph' ? block.paragraph : undefined;
        visitBlocksInDocumentOrder([block], (paragraph: Paragraph): void => {
            // The paragraphs of a text box have their own ranges.
            scanParagraph(state, paragraph, own === undefined || paragraph === own ? scope : { from: undefined, to: undefined });
        }, true);
    }
}

/**
 * Updates the open move ranges with a move range marker between the paragraphs.
 *
 * @param {MoveScope} scope - The open ranges.
 * @param {OpenXmlElement} xml - The preserved element.
 * @returns {void}
 */
function scanBlockMarker(scope: MoveScope, xml: OpenXmlElement): void {
    const kinds: string[] = ['moveFrom', 'moveTo'];
    for (let i: number = 0; i < kinds.length; i++) {
        const isStart: boolean = isWml(xml, kinds[i] + 'RangeStart');
        if (!isStart && !isWml(xml, kinds[i] + 'RangeEnd')) {
            continue;
        }
        let name: string | undefined;
        for (let k: number = 0; k < xml.attributes.length; k++) {
            if (xml.attributes[k].localName === 'name') {
                name = xml.attributes[k].value;
            }
        }
        const open: string | undefined = isStart ? name : undefined;
        if (i === 0) {
            scope.from = open;
        } else {
            scope.to = open;
        }
    }
}

/**
 * Scans the document once: styles, section bodies, headers and footers and text boxes.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {SectionWriterState} state - The state.
 * @returns {void}
 */
function scanDocument(w: _RtfWriter, state: SectionWriterState): void {
    if (state.scanned) {
        return;
    }
    state.scanned = true;
    const styles: ReadonlyArray<Style> = listStyles(w);
    for (let i: number = 0; i < styles.length; i++) {
        const kind: OwnerKind = styles[i] instanceof ParagraphStyle ? 'paragraphStyle' : 'style';
        state.owners.set(styles[i].characterFormat, { kind: kind, item: undefined, wrapper: undefined, style: styles[i] });
    }
    const bodies: Body[] = [];
    const sections: typeof w.doc.sections = w.doc.sections;
    for (let i: number = 0; i < sections.count; i++) {
        bodies.push(sections[i].body);
    }
    const others: ReadonlyArray<Body> = headerFooterBodies(w.doc);
    for (let i: number = 0; i < others.length; i++) {
        bodies.push(others[i]);
    }
    for (let i: number = 0; i < bodies.length; i++) {
        scanBody(state, bodies[i]);
    }
}

/**
 * Gets the owner of the character format.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat} format - The format.
 * @param {object | undefined} hint - The owner, when the caller knows it.
 * @returns {FormatOwner | undefined} The owner, or undefined when it is not known.
 */
function getFormatOwner(w: _RtfWriter, format: CharacterFormat, hint: object | undefined): FormatOwner | undefined {
    if (hint !== undefined) {
        if (hint instanceof Paragraph) {
            return { kind: 'paragraph', item: undefined, wrapper: undefined, paragraph: hint };
        }
        if (hint instanceof ParagraphItem) {
            return { kind: hint instanceof TextRange ? 'textRange' : 'item', item: hint, wrapper: undefined, paragraph: hint.ownerParagraph };
        }
        if (hint instanceof ParagraphStyle) {
            return { kind: 'paragraphStyle', item: undefined, wrapper: undefined, style: hint };
        }
        if (hint instanceof Style) {
            return { kind: 'style', item: undefined, wrapper: undefined, style: hint };
        }
    }
    const state: SectionWriterState = getState(w);
    scanDocument(w, state);
    return state.owners.get(format);
}

// ---------------------------------------------------------------------------------------------------------------------------
// Character format
// ---------------------------------------------------------------------------------------------------------------------------

/** The values that the parts of BuildCharacterFormat share. */
interface CharacterContext {
    readonly w: _RtfWriter;
    readonly format: CharacterFormat;
    readonly snap: CharacterFormatSnapshot;
    readonly styleFormat: CharacterFormat | undefined;
    readonly styleSnap: CharacterFormatSnapshot | undefined;
    readonly charStyleName: string;
    readonly owner: FormatOwner | undefined;
    /** The effective values (own value, inherited values, document defaults). */
    readonly eff: _RtfEffectiveFormat;
    readonly complexScript: boolean;
    readonly bold: boolean;
    readonly boldBidi: boolean;
    readonly italic: boolean;
    readonly italicBidi: boolean;
    readonly hasBidiKey: boolean;
    readonly hasComplexScriptKey: boolean;
    readonly hasFontSizeKey: boolean;
}

/**
 * Determines the token of a toggle property: written when the value is true or, when the file size is not optimized,
 * when the property is explicitly set.
 *
 * @param {boolean} value - The value of the property.
 * @param {boolean} hasKey - Whether the format owns the property.
 * @param {string} onToken - The token of the true value.
 * @param {string} offToken - The token of the false value.
 * @returns {string} The text, empty when nothing is written.
 */
function toggleToken(value: boolean, hasKey: boolean, onToken: string, offToken: string): string {
    const write: boolean = (!OPTIMIZE_RTF_FILE_SIZE && (value || hasKey)) || (hasKey && value);
    return write ? '\\' + (value ? onToken : offToken) : '';
}

/**
 * Builds the font part of the character format: right-to-left and left-to-right character tokens and the font names.
 *
 * @param {CharacterContext} ctx - The context.
 * @returns {string} The text.
 */
function buildFontPart(ctx: CharacterContext): string {
    const w: _RtfWriter = ctx.w;
    const cs: string = ctx.complexScript ? 'fcs0' : 'fcs1';
    let out: string = '';
    if (!OPTIMIZE_RTF_FILE_SIZE) {
        out += '\\rtlch\\' + cs + '\\lang1033';
    } else {
        out += '\\rtlch' + (ctx.hasComplexScriptKey ? '\\' + cs : '');
    }
    // As per MS word behavior "ab" token should write if Bold and ComplexScript enabled, or BoldBidi enabled and ComplexScript disabled.
    if ((ctx.bold && ctx.complexScript) || (ctx.boldBidi && !ctx.complexScript)) {
        out += '\\ab';
    }
    if ((ctx.italic && ctx.complexScript) || (ctx.italicBidi && !ctx.complexScript)) {
        out += '\\ai';
    }
    const bidiFirst: boolean = ctx.eff.bidi && ctx.hasBidiKey && !w.isField;
    const fontBidi: string = writeFontNameByName(w, ctx.eff.fontName, true);
    out = bidiFirst ? fontBidi + out : out + fontBidi;
    // Write Font size bidi for the paragraph style and for the paragraph item
    if (ctx.owner !== undefined && ctx.owner.kind === 'paragraphStyle') {
        out += '\\afs' + toShort(roundEven(ctx.eff.fontSizeBidi * TWO));
    } else if (ctx.hasFontSizeKey) {
        out += '\\afs' + toShort(roundEven(ctx.eff.fontSizeBidi * TWO));
    }
    const lcs: string = ctx.complexScript ? 'fcs1' : 'fcs0';
    let ltrch: string;
    if (!OPTIMIZE_RTF_FILE_SIZE) {
        ltrch = '\\ltrch\\' + lcs + '\\lang1033';
    } else {
        ltrch = '\\ltrch' + (ctx.hasComplexScriptKey ? '\\' + lcs : '');
    }
    out = bidiFirst ? ltrch + out : out + ltrch;
    return out + writeFontNameByName(w, ctx.eff.fontName, false);
}

/**
 * Builds the spacing, size, language, position, scaling and character style part.
 *
 * @param {CharacterContext} ctx - The context.
 * @returns {string} The text.
 */
function buildSizePart(ctx: CharacterContext): string {
    const format: CharacterFormat = ctx.format;
    const snap: CharacterFormatSnapshot = ctx.snap;
    const language: { latin?: string; bidi?: string; eastAsia?: string } = snap.languageValue === undefined ? {} : snap.languageValue;
    let out: string = '';
    const charSpacing: number = format.characterSpacing;
    const hasSpacingKey: boolean = snap.characterSpacingValue !== undefined;
    // Write the character spacing for text
    if ((!OPTIMIZE_RTF_FILE_SIZE && hasSpacingKey) || (hasSpacingKey && charSpacing !== 0)) {
        out += '\\expnd' + toShort(roundEven(charSpacing * QUATER_POINT));
        out += '\\expndtw' + toShort(roundEven(charSpacing * TWENTIETH_OF_POINT));
    }
    // Write the font size for the paragraph style and for the paragraph item
    if (ctx.owner !== undefined && ctx.owner.kind === 'paragraphStyle') {
        out += '\\fs' + toShort(roundEven(ctx.eff.fontSize * TWO));
    } else if (ctx.hasFontSizeKey) {
        out += '\\fs' + toShort(roundEven(ctx.eff.fontSize * TWO));
    } else if (ctx.eff.bidi && ctx.hasBidiKey && !ctx.w.isField && ctx.owner !== undefined && ctx.owner.kind === 'textRange') {
        out += '\\fs' + toShort(roundEven(ctx.eff.fontSizeBidi * TWO));
    }
    if (!OPTIMIZE_RTF_FILE_SIZE) {
        // To write language information
        out += language.latin !== undefined ? '\\lang' + format.localeId : '';
        out += language.eastAsia !== undefined ? '\\langfenp' + format.localeIdFarEast : '';
        out += language.eastAsia !== undefined ? '\\langfe' + format.localeIdBidi : '';
    }
    // Write the vertical position for the paragraph item
    if (snap.positionValue !== undefined) {
        const position: number = format.position;
        out += position > 0 ? '\\up' + position * TWO : '';
        out += position < 0 ? '\\dn' + -position * TWO : '';
    }
    // Write the scaling value for text.
    if ((!OPTIMIZE_RTF_FILE_SIZE && snap.characterScaleValue !== undefined)
        || (snap.characterScaleValue !== undefined && format.scaling !== DEFAULT_SCALING_SIZE)) {
        out += '\\charscalex' + format.scaling;
    }
    if (ctx.charStyleName.length > 0 && hasOwn(ctx.w.styles, ctx.charStyleName)) {
        out += ctx.w.styles[ctx.charStyleName];
    }
    return out;
}

/**
 * Builds the bold and italic part (the tokens `b` and `i`).
 *
 * @param {CharacterContext} ctx - The context.
 * @returns {string} The text.
 */
function buildBoldItalicPart(ctx: CharacterContext): string {
    const snap: CharacterFormatSnapshot = ctx.snap;
    return buildBoldOrItalic(ctx.bold, ctx.boldBidi, ctx.complexScript, snap.boldValue !== undefined, snap.boldBidiValue !== undefined, 'b')
        + buildBoldOrItalic(ctx.italic, ctx.italicBidi, ctx.complexScript, snap.italicValue !== undefined, snap.italicBidiValue !== undefined, 'i');
}

/**
 * Builds the bold (`b`) or italic (`i`) token of the character format.
 *
 * @param {boolean} value - Bold or italic.
 * @param {boolean} valueBidi - Bold or italic of the bidirectional text.
 * @param {boolean} complexScript - The complex script flag.
 * @param {boolean} hasKey - Whether the format owns the property.
 * @param {boolean} hasKeyBidi - Whether the format owns the bidirectional property.
 * @param {string} token - The token name.
 * @returns {string} The text.
 */
function buildBoldOrItalic(value: boolean, valueBidi: boolean, complexScript: boolean, hasKey: boolean, hasKeyBidi: boolean,
                           token: string): string {
    // As per MS word behavior, the token should write if it is explicitly mentioned as false, or for the below scenarios.
    if (!(value && complexScript && !valueBidi) && !(!value && !complexScript && valueBidi)) {
        let bValue: boolean = false;
        let write: boolean = false;
        if (!OPTIMIZE_RTF_FILE_SIZE) {
            bValue = value;
            if (bValue || hasKey) {
                write = true;
            } else {
                bValue = valueBidi;
                write = bValue || hasKeyBidi;
            }
        } else if (hasKey && value) {
            bValue = true;
            write = true;
        } else if (hasKeyBidi && valueBidi) {
            bValue = true;
            write = true;
        }
        return write ? '\\' + (bValue ? token : token + '0') : '';
    }
    return hasKey && !value ? '\\' + token + '0' : '';
}

/**
 * Builds the sub/superscript token of the format or, when the format has none, of the character style.
 *
 * @param {CharacterContext} ctx - The context.
 * @returns {string} The text.
 */
function buildSubSuperPart(ctx: CharacterContext): string {
    let source: CharacterFormat | undefined;
    if (ctx.snap.vertAlignValue !== undefined) {
        source = ctx.format;
    } else if (ctx.styleSnap !== undefined && ctx.styleSnap.vertAlignValue !== undefined) {
        source = ctx.styleFormat;
    }
    if (source === undefined) {
        return '';
    }
    const subSuperScript: SubSuperScript = source.subSuperScript;
    if (subSuperScript === SubSuperScript.SuperScript) {
        return '\\super';
    }
    if (subSuperScript === SubSuperScript.SubScript) {
        return '\\sub';
    }
    return !OPTIMIZE_RTF_FILE_SIZE && subSuperScript === SubSuperScript.None ? '\\nosupersub' : '';
}

/**
 * Builds the underline, strike, double strike, shadow and sub/superscript part.
 *
 * @param {CharacterContext} ctx - The context.
 * @returns {string} The text.
 */
function buildDecorationPart(ctx: CharacterContext): string {
    const w: _RtfWriter = ctx.w;
    const snap: CharacterFormatSnapshot = ctx.snap;
    let out: string = '';
    const hasUnderlineKey: boolean = snap.underlineStyleValue !== undefined;
    const styleHasUnderlineKey: boolean = ctx.styleSnap !== undefined && ctx.styleSnap.underlineStyleValue !== undefined;
    const inheritedUnderline: UnderlineStyle | undefined = ctx.eff.find(
        (s: CharacterFormatSnapshot): boolean => s.underlineStyleValue !== undefined,
        (f: CharacterFormat): UnderlineStyle => f.underlineStyle);
    const underlineStyle: UnderlineStyle = inheritedUnderline === undefined ? UnderlineStyle.None : inheritedUnderline;
    if ((!OPTIMIZE_RTF_FILE_SIZE && hasUnderlineKey) || (hasUnderlineKey && underlineStyle !== UnderlineStyle.None)) {
        out += buildUnderLineStyle(w, underlineStyle);
    } else if ((!OPTIMIZE_RTF_FILE_SIZE && styleHasUnderlineKey) || (styleHasUnderlineKey && underlineStyle !== UnderlineStyle.None)) {
        out += buildUnderLineStyle(w, ctx.styleFormat.underlineStyle);
    }
    const eff: _RtfEffectiveFormat = ctx.eff;
    out += toggleToken(eff.flag((s: CharacterFormatSnapshot): boolean => s.strikeValue !== undefined,
                                (f: CharacterFormat): boolean | undefined => f.strikethrough),
                       snap.strikeValue !== undefined, 'strike', 'strike0');
    out += toggleToken(eff.flag((s: CharacterFormatSnapshot): boolean => s.doubleStrikeValue !== undefined,
                                (f: CharacterFormat): boolean | undefined => f.doubleStrikethrough),
                       snap.doubleStrikeValue !== undefined, 'striked1', 'striked0');
    out += toggleToken(eff.flag((s: CharacterFormatSnapshot): boolean => s.shadowValue !== undefined,
                                (f: CharacterFormat): boolean | undefined => f.shadow),
                       snap.shadowValue !== undefined, 'shad', 'shad0');
    return out + buildSubSuperPart(ctx);
}

/**
 * Gets the foreground colour of the pattern of the character shading (`WCharacterFormat.ForeColor`).
 *
 * @param {CharacterFormatSnapshot | undefined} snap - The snapshot of the format.
 * @returns {string | undefined} The colour as hexadecimal text, or undefined when the format owns none.
 */
function foreColorOf(snap: CharacterFormatSnapshot | undefined): string | undefined {
    if (snap === undefined || snap.shadingValue === undefined || snap.shadingValue.color === undefined) {
        return undefined;
    }
    return snap.shadingValue.color.toLowerCase() === 'auto' ? undefined : snap.shadingValue.color;
}

/**
 * Determines whether the snapshot of the format owns the background (fill) colour of the character shading.
 *
 * @param {CharacterFormatSnapshot | undefined} snap - The snapshot of the format.
 * @returns {boolean} True when the format owns the colour.
 */
function hasBackColor(snap: CharacterFormatSnapshot | undefined): boolean {
    return snap !== undefined && snap.shadingValue !== undefined && snap.shadingValue.fill !== undefined;
}

/**
 * Gets the background (fill) colour of the character shading as hexadecimal text.
 *
 * @param {CharacterFormatSnapshot | undefined} snap - The snapshot of the format.
 * @returns {string | undefined} The colour, or undefined when the format owns none.
 */
function backColorOf(snap: CharacterFormatSnapshot | undefined): string | undefined {
    if (snap === undefined || snap.shadingValue === undefined || snap.shadingValue.fill === undefined) {
        return undefined;
    }
    return snap.shadingValue.fill.toLowerCase() === 'auto' ? undefined : snap.shadingValue.fill;
}

/**
 * Builds the colour part: text colour, text background, pattern foreground, highlight and the text border.
 *
 * @param {CharacterContext} ctx - The context.
 * @returns {string} The text.
 */
function buildColorPart(ctx: CharacterContext): string {
    const w: _RtfWriter = ctx.w;
    const format: CharacterFormat = ctx.format;
    const style: CharacterFormat | undefined = ctx.styleFormat;
    const base: CharacterFormatSnapshot | undefined = ctx.styleSnap;
    const empty: Color = Color.Transparent;
    let out: string = '';
    const baseHighlight: boolean = base !== undefined && base.highlightValue !== undefined;
    // The text colour is read from the wire value (the named colour enumeration cannot hold every colour).
    out += buildColorValue(w, ctx.snap.textColorValue !== undefined, ctx.snap.textColorValue,
                           base !== undefined && base.textColorValue !== undefined,
                           base === undefined ? undefined : base.textColorValue, false, '\\cf');
    out += buildColorValue(w, hasBackColor(ctx.snap), backColorOf(ctx.snap), hasBackColor(base), backColorOf(base), false, '\\chcbpat');
    const ownFore: string | undefined = foreColorOf(ctx.snap);
    const baseFore: string | undefined = foreColorOf(base);
    out += buildColorValue(w, ownFore !== undefined, ownFore, baseFore !== undefined, baseFore, false, '\\chcfpat');
    out += buildColorValue(w, ctx.snap.highlightValue !== undefined, format.highlightColor, baseHighlight,
                           style === undefined ? empty : style.highlightColor, true, '\\highlight');
    return out + buildCharacterBorder(w, format.border);
}

/**
 * Builds the caps, hidden, outline, emboss, engrave and special vanish part.
 *
 * @param {CharacterContext} ctx - The context.
 * @returns {string} The text.
 */
function buildEffectPart(ctx: CharacterContext): string {
    const snap: CharacterFormatSnapshot = ctx.snap;
    let out: string = '';
    const eff: _RtfEffectiveFormat = ctx.eff;
    out += toggleToken(eff.flag((s: CharacterFormatSnapshot): boolean => s.smallCapsValue !== undefined,
                                (f: CharacterFormat): boolean | undefined => f.smallCaps),
                       snap.smallCapsValue !== undefined, 'scaps', 'scaps0');
    out += toggleToken(eff.flag((s: CharacterFormatSnapshot): boolean => s.vanishValue !== undefined,
                                (f: CharacterFormat): boolean | undefined => f.hidden),
                       snap.vanishValue !== undefined, 'v', 'v0');
    const outline: boolean = eff.flag((s: CharacterFormatSnapshot): boolean => s.outlineValue !== undefined,
                                      (f: CharacterFormat): boolean | undefined => f.outline);
    if (outline || snap.outlineValue !== undefined) {
        out += '\\' + (outline ? 'outl' : 'outl0');
    }
    out += toggleToken(eff.flag((s: CharacterFormatSnapshot): boolean => s.allCapsValue !== undefined,
                                (f: CharacterFormat): boolean | undefined => f.allCaps),
                       snap.allCapsValue !== undefined, 'caps', 'caps0');
    out += toggleToken(eff.flag((s: CharacterFormatSnapshot): boolean => s.embossValue !== undefined,
                                (f: CharacterFormat): boolean | undefined => f.emboss),
                       snap.embossValue !== undefined, 'embo', 'embo0');
    out += toggleToken(eff.flag((s: CharacterFormatSnapshot): boolean => s.imprintValue !== undefined,
                                (f: CharacterFormat): boolean | undefined => f.engrave),
                       snap.imprintValue !== undefined, 'impr', 'impr0');
    return out + toggleToken(eff.flag((s: CharacterFormatSnapshot): boolean => s.specVanishValue !== undefined,
                                      (f: CharacterFormat): boolean | undefined => f.specVanish),
                             snap.specVanishValue !== undefined, 'spv', 'spv0');
}

/**
 * Creates the context of BuildCharacterFormat.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat} format - The character format.
 * @param {FormatOwner | undefined} owner - The owner of the format.
 * @returns {CharacterContext} The context.
 */
function createCharacterContext(w: _RtfWriter, format: CharacterFormat, owner: FormatOwner | undefined): CharacterContext {
    const snap: CharacterFormatSnapshot = format.snapshot();
    const ownerInfo: _RtfFormatOwnerInfo | undefined = owner === undefined ? undefined : { paragraph: owner.paragraph, style: owner.style };
    const eff: _RtfEffectiveFormat = new _RtfEffectiveFormat(w, format, ownerInfo);
    let styleFormat: CharacterFormat | undefined;
    let charStyleName: string = '';
    const styleId: string | undefined = format.characterStyle;
    if (styleId !== undefined && styleId.length > 0) {
        let style: Style | undefined = w.doc.styles.getStyle(styleId);
        if (style === undefined) {
            style = w.doc.styles.findByName(styleId);
        }
        if (style !== undefined) {
            charStyleName = styleKey(style);
            styleFormat = style.characterFormat;
        }
    }
    return {
        w: w, format: format, snap: snap, styleFormat: styleFormat,
        styleSnap: styleFormat === undefined ? undefined : styleFormat.snapshot(),
        charStyleName: charStyleName, owner: owner, eff: eff, complexScript: eff.complexScript, bold: eff.bold,
        boldBidi: eff.boldBidi, italic: eff.italic, italicBidi: eff.italicBidi,
        hasBidiKey: snap.bidiValue !== undefined, hasComplexScriptKey: snap.complexScriptValue !== undefined,
        hasFontSizeKey: snap.fontSizeValue !== undefined
    };
}

/**
 * Builds the character format (BuildCharacterFormat).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat | undefined} cFormat - The character format; undefined means no formatting.
 * @param {object} [owner] - The owner of the format (a paragraph, a paragraph item or a style) when the caller knows it; it is
 * otherwise found by a scan of the document. The owner decides the revision marks and the size tokens.
 * @returns {string} The text.
 * @private
 */
export function buildCharacterFormat(w: _RtfWriter, cFormat: CharacterFormat | undefined, owner?: object): string {
    if (cFormat === undefined) {
        return '';
    }
    return buildCharacterFormatOf(w, cFormat, getFormatOwner(w, cFormat, owner));
}

/**
 * Builds the character format of a known owner.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat} cFormat - The character format.
 * @param {FormatOwner | undefined} owner - The owner of the format.
 * @returns {string} The text.
 */
function buildCharacterFormatOf(w: _RtfWriter, cFormat: CharacterFormat, owner: FormatOwner | undefined): string {
    const ctx: CharacterContext = createCharacterContext(w, cFormat, owner);
    let out: string = buildFontPart(ctx);
    out += buildSizePart(ctx);
    out += buildBoldItalicPart(ctx);
    out += buildDecorationPart(ctx);
    out += buildColorPart(ctx);
    out += buildEffectPart(ctx);
    // The old character formatting of the formatting change revision is written without any revision marks.
    if (!getState(w).isBuildingOldFormat) {
        out += buildRevisionMarks(w, cFormat, ctx.owner);
        out += buildFormatChangeMarks(w, cFormat, ctx.owner);
    }
    return out;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Track changes: formatting change
// ---------------------------------------------------------------------------------------------------------------------------

const NOOP_HOST: { notifyCharacterFormatMutation(): void } = {
    notifyCharacterFormatMutation(): void {
        // The format that is only built for writing does not notify anything.
    }
};

/** The snapshot properties and their public names, for the properties that get an explicit inherited value in the old format. */
const OVERLAY_PROPERTIES: Array<[string, string]> = [
    ['boldValue', 'bold'], ['italicValue', 'italic'], ['strikeValue', 'strikethrough'], ['doubleStrikeValue', 'doubleStrikethrough'],
    ['vanishValue', 'hidden'], ['smallCapsValue', 'smallCaps'], ['allCapsValue', 'allCaps'], ['embossValue', 'emboss'],
    ['imprintValue', 'engrave'], ['outlineValue', 'outline'], ['shadowValue', 'shadow'], ['boldBidiValue', 'boldBidi'],
    ['italicBidiValue', 'italicBidi'], ['specVanishValue', 'specVanish'], ['fontSizeValue', 'fontSize'],
    ['underlineStyleValue', 'underlineStyle'], ['vertAlignValue', 'subSuperScript'], ['characterScaleValue', 'scaling'],
    ['characterSpacingValue', 'characterSpacing'], ['positionValue', 'position'], ['textColorValue', 'textColor'],
    ['highlightValue', 'highlightColor'], ['shadingValue', 'textBackgroundColor'], ['bidiValue', 'bidi'],
    ['complexScriptValue', 'complexScript']
];

/**
 * Creates the old character format of a formatting change. The old formatting is an overlay over the current formatting in
 * RTF, so the inherited (default) value is written explicitly for the properties that only the current format sets.
 *
 * @param {CharacterFormat} current - The current format.
 * @param {CharacterFormatSnapshot} oldSnap - The snapshot of the old formatting.
 * @returns {CharacterFormat} The old format.
 */
function createOldFormat(current: CharacterFormat, oldSnap: CharacterFormatSnapshot): CharacterFormat {
    const old: CharacterFormat = new CharacterFormat(NOOP_HOST);
    old.hydrate(oldSnap);
    const blank: CharacterFormat = new CharacterFormat(NOOP_HOST);
    const now: CharacterFormatSnapshot = current.snapshot();
    const nowBag: { [key: string]: unknown } = now as unknown as { [key: string]: unknown };
    const oldBag: { [key: string]: unknown } = oldSnap as unknown as { [key: string]: unknown };
    for (let i: number = 0; i < OVERLAY_PROPERTIES.length; i++) {
        const snapKey: string = OVERLAY_PROPERTIES[i][0];
        if (nowBag[snapKey] !== undefined && oldBag[snapKey] === undefined) {
            const property: string = OVERLAY_PROPERTIES[i][1];
            const inherited: unknown = (blank as unknown as { [key: string]: unknown })[property];
            // A toggle that is not set has the inherited value false.
            (old as unknown as { [key: string]: unknown })[property] = inherited === undefined && typeof nowBag[snapKey] === 'boolean'
                ? false : inherited;
        }
    }
    return old;
}

/**
 * Builds the character formatting change revision, `\crauthN\crdateN{\*\oldcprops ...}` (BuildFormatChangeMarks).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat} cFormat - The character format.
 * @param {FormatOwner} [owner] - The owner of the format: the old formatting is built over the same inherited (style) values.
 * @returns {string} The text, empty when the format has no formatting change.
 * @private
 */
export function buildFormatChangeMarks(w: _RtfWriter, cFormat: CharacterFormat, owner?: FormatOwner): string {
    const extra: ReadonlyArray<OpenXmlElement> = cFormat.snapshot().rPrExtra;
    let change: OpenXmlElement | undefined;
    for (let i: number = 0; i < extra.length; i++) {
        if (isWml(extra[i], 'rPrChange')) {
            change = extra[i];
        }
    }
    if (change === undefined) {
        return '';
    }
    let oldProperties: OpenXmlElement | undefined;
    const children: ReadonlyArray<OpenXmlElement> = elementChildren(change);
    for (let i: number = 0; i < children.length; i++) {
        if (isWml(children[i], 'rPr')) {
            oldProperties = children[i];
        }
    }
    const oldElement: OpenXmlElement = oldProperties === undefined ? { ...change, children: [] } : oldProperties;
    const oldFormat: CharacterFormat = createOldFormat(cFormat, parseCharacterFormat(oldElement));
    const state: SectionWriterState = getState(w);
    let oldFormatString: string;
    state.isBuildingOldFormat = true;
    try {
        oldFormatString = buildCharacterFormatOf(w, oldFormat, owner);
    } finally {
        state.isBuildingOldFormat = false;
    }
    let author: string = '';
    let dateText: string | undefined;
    for (let i: number = 0; i < change.attributes.length; i++) {
        if (change.attributes[i].localName === 'author') {
            author = change.attributes[i].value;
        } else if (change.attributes[i].localName === 'date') {
            dateText = change.attributes[i].value;
        }
    }
    const date: Date | undefined = parseDate(dateText);
    // The group is written first, since the text follows the last control word with a delimiter.
    let out: string = '{\\*\\oldcprops ' + oldFormatString + '}';
    out += '\\crauth' + getRevisionAuthorIndex(w, author);
    if (isValidDate(date)) {
        out += '\\crdate' + getDttmIntValue(date);
    }
    return out;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Track changes: moves
// ---------------------------------------------------------------------------------------------------------------------------

/**
 * Gets the key of a move revision.
 *
 * @param {string} type - The revision type (`moveFrom` or `moveTo`).
 * @param {string} name - The name of the move range.
 * @returns {string} The key.
 */
function moveKey(type: string, name: string): string {
    return type + '|' + name;
}

/**
 * Prepares the move bookmarks, `{\*\mvfmf tag 0100768baa46}` and `{\*\mvfml tag}`, of the move revisions (BuildMoveMarkers).
 * The move revision is written as move, only when its from and to revisions are available with the same name. The start
 * bookmark is written before the first written item and the end bookmark after the last written item.
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {void}
 * @private
 */
export function buildMoveMarkers(w: _RtfWriter): void {
    const state: SectionWriterState = getState(w);
    state.bookmarked = undefined;
    state.members = undefined;
    scanDocument(w, state);
    const fromNames: { [name: string]: boolean } = {};
    const toNames: { [name: string]: boolean } = {};
    const candidates: MoveCandidate[] = [];
    for (let i: number = 0; i < state.candidates.length; i++) {
        const candidate: MoveCandidate = state.candidates[i];
        if (candidate.name.length === 0 || /[ {}\\;]/.test(candidate.name)) {
            continue;
        }
        candidates.push(candidate);
        if (candidate.type === 'moveFrom') {
            fromNames[candidate.name] = true;
        } else {
            toNames[candidate.name] = true;
        }
    }
    for (let i: number = 0; i < candidates.length; i++) {
        const candidate: MoveCandidate = candidates[i];
        if (!hasOwn(fromNames, candidate.name) || !hasOwn(toNames, candidate.name)) {
            continue;
        }
        registerMoveMember(w, state, candidate);
    }
}

/**
 * Adds the member of a move revision.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {SectionWriterState} state - The state.
 * @param {MoveCandidate} candidate - The member.
 * @returns {void}
 */
function registerMoveMember(w: _RtfWriter, state: SectionWriterState, candidate: MoveCandidate): void {
    if (state.members === undefined || state.bookmarked === undefined) {
        state.bookmarked = {};
        state.members = new WeakMap<object, MoveRevision[]>();
    }
    const key: string = moveKey(candidate.type, candidate.name);
    let revision: MoveRevision | undefined = hasOwn(state.bookmarked, key) ? state.bookmarked[key] : undefined;
    if (revision === undefined) {
        revision = {
            type: candidate.type, name: candidate.name, author: candidate.author, date: candidate.date, remaining: 0, started: false
        };
        state.bookmarked[key] = revision;
        // Adds the author of the revision in the revision table.
        getRevisionAuthorIndex(w, candidate.author);
    }
    let list: MoveRevision[] | undefined = state.members.get(candidate.member);
    if (list === undefined) {
        list = [];
        state.members.set(candidate.member, list);
    }
    if (list.indexOf(revision) < 0) {
        list.push(revision);
        revision.remaining++;
    }
}

/**
 * Gets the start bookmarks of the move revisions, which start with the item (GetMoveStartMarkers).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {object} item - The paragraph item, or the character format of a paragraph mark.
 * @returns {string} The text.
 * @private
 */
export function getMoveStartMarkers(w: _RtfWriter, item: object): string {
    const state: SectionWriterState = getState(w);
    const revisions: MoveRevision[] | undefined = state.members === undefined || item === undefined || item === null
        ? undefined : state.members.get(item);
    if (revisions === undefined) {
        return '';
    }
    let out: string = '';
    for (let i: number = 0; i < revisions.length; i++) {
        const revision: MoveRevision = revisions[i];
        if (revision.started) {
            continue;
        }
        revision.started = true;
        const isFrom: boolean = revision.type === 'moveFrom';
        const author: number = getRevisionAuthorIndex(w, revision.author);
        const dttm: number = isValidDate(revision.date) ? getDttmIntValue(revision.date) : 0;
        // The data is the author (2 bytes) and the date (DTTM, 4 bytes) in the little-endian representation.
        const data: string = hex2(author) + hex2(author >> 8) + hex2(dttm) + hex2(dttm >> 8) + hex2(dttm >> 16) + hex2(dttm >> 24);
        out += '{\\*\\' + (isFrom ? 'mvfmf ' : 'mvtof ') + revision.name + ' ' + data + '}';
    }
    return out;
}

/**
 * Gets the end bookmarks of the move revisions, which end with the item (GetMoveEndMarkers).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {object} item - The paragraph item, or the character format of a paragraph mark.
 * @returns {string} The text.
 * @private
 */
export function getMoveEndMarkers(w: _RtfWriter, item: object): string {
    const state: SectionWriterState = getState(w);
    const revisions: MoveRevision[] | undefined = state.members === undefined || item === undefined || item === null
        ? undefined : state.members.get(item);
    if (revisions === undefined) {
        return '';
    }
    let out: string = '';
    for (let i: number = 0; i < revisions.length; i++) {
        revisions[i].remaining--;
        if (revisions[i].remaining === 0) {
            out += '{\\*\\' + (revisions[i].type === 'moveFrom' ? 'mvfml ' : 'mvtol ') + revisions[i].name + '}';
        }
    }
    return out;
}

/**
 * Gets whether the move revision is written with the move bookmarks (IsBookmarkedMove).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {RevisionData | undefined} revision - The revision.
 * @returns {boolean} True when the revision is a bookmarked move.
 */
function isBookmarkedMove(w: _RtfWriter, revision: RevisionData | undefined): boolean {
    const bookmarked: { [key: string]: MoveRevision } | undefined = getState(w).bookmarked;
    return bookmarked !== undefined && revision !== undefined && revision.moveType !== undefined
        && hasOwn(bookmarked, moveKey(revision.moveType, revision.name));
}

// ---------------------------------------------------------------------------------------------------------------------------
// Track changes: revisions and the revision author table
// ---------------------------------------------------------------------------------------------------------------------------

/**
 * Describes the revisions of the list and picks the first insert and delete revisions (GetRevisions).
 *
 * @param {ReadonlyArray<object>} revisions - The revisions (tracked change wrappers or revision objects).
 * @param {SectionWriterState} state - The state.
 * @param {Array<RevisionData | undefined>} found - The picked [insert, delete] revisions, updated.
 * @returns {void}
 */
function pickRevisions(revisions: ReadonlyArray<object>, state: SectionWriterState, found: Array<RevisionData | undefined>): void {
    for (let i: number = 0; i < revisions.length; i++) {
        const known: string | undefined = state.itemMoveNames.get(revisions[i]);
        const data: RevisionData | undefined = describeRevision(revisions[i], known);
        if (data === undefined) {
            continue;
        }
        if (found[0] === undefined && data.insert) {
            found[0] = data;
        } else if (found[1] === undefined && data.remove) {
            found[1] = data;
        }
    }
}

/**
 * Gets the insert and delete revisions applied for the character format owner (GetRevisions).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat} cFormat - The character format.
 * @param {FormatOwner | undefined} owner - The owner of the format.
 * @returns {Array<RevisionData | undefined>} The insert revision and the delete revision.
 */
function getRevisions(w: _RtfWriter, cFormat: CharacterFormat, owner: FormatOwner | undefined): Array<RevisionData | undefined> {
    const state: SectionWriterState = getState(w);
    const found: Array<RevisionData | undefined> = [undefined, undefined];
    if (owner !== undefined && owner.item !== undefined) {
        pickRevisions(owner.item.listRevisionsInternal(), state, found);
        if (owner.wrapper !== undefined) {
            pickRevisions([owner.wrapper], state, found);
        }
    }
    const held: ReadonlyArray<ItemContentRevision> | undefined = state.heldRevisions.get(cFormat);
    if (held !== undefined) {
        pickRevisions(held, state, found);
    }
    if (found[0] === undefined || found[1] === undefined) {
        pickRevisions(cFormat.listRevisionsInternal(), state, found);
    }
    return found;
}

/**
 * Builds the track changes (insert and delete) revision marks of the character format (BuildRevisionMarks).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat} cFormat - The character format.
 * @param {FormatOwner | object} [owner] - The owner of the format; it is found by the scan when it is not given.
 * @returns {string} The text.
 * @private
 */
export function buildRevisionMarks(w: _RtfWriter, cFormat: CharacterFormat, owner?: FormatOwner | object): string {
    const known: FormatOwner | undefined = owner !== undefined && (owner as FormatOwner).kind !== undefined
        ? owner as FormatOwner : getFormatOwner(w, cFormat, owner);
    const revisions: Array<RevisionData | undefined> = getRevisions(w, cFormat, known);
    return buildMarksOf(w, revisions[0], revisions[1], true);
}

/**
 * Builds the revision marks of an insert revision and a delete revision.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {RevisionData | undefined} insertRevision - The insert revision.
 * @param {RevisionData | undefined} deleteRevision - The delete revision.
 * @param {boolean} withMoves - Whether the move marks are written (not for a table row).
 * @returns {string} The text.
 */
function buildMarksOf(w: _RtfWriter, insertRevision: RevisionData | undefined, deleteRevision: RevisionData | undefined,
                      withMoves: boolean): string {
    let out: string = '';
    if (insertRevision !== undefined) {
        out += buildRevisionMark(w, insertRevision.author, insertRevision.date, 'revised', 'revauth', 'revdttm');
        // The move to is written along with the insert revision, for the move-unaware readers.
        if (withMoves && insertRevision.moveType === 'moveTo' && isBookmarkedMove(w, insertRevision)) {
            out += buildMoveMark(w, insertRevision, 'mvt');
        }
    }
    if (deleteRevision !== undefined) {
        out += buildRevisionMark(w, deleteRevision.author, deleteRevision.date, 'deleted', 'revauthdel', 'revdttmdel');
        // The move from is written along with the delete revision, for the move-unaware readers.
        if (withMoves && deleteRevision.moveType === 'moveFrom' && isBookmarkedMove(w, deleteRevision)) {
            out += buildMoveMark(w, deleteRevision, 'mvf');
        }
    }
    return out;
}

/**
 * Builds the move marks, `\mvauthN\mvdateN\mvf` or `\mvauthN\mvdateN\mvt` (BuildMoveMark).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {RevisionData} revision - The revision.
 * @param {string} moveToken - The move token (`mvf` or `mvt`).
 * @returns {string} The text.
 * @private
 */
export function buildMoveMark(w: _RtfWriter, revision: RevisionData, moveToken: string): string {
    let marks: string = '\\mvauth' + getRevisionAuthorIndex(w, revision.author);
    if (isValidDate(revision.date)) {
        marks += '\\mvdate' + getDttmIntValue(revision.date);
    }
    return marks + '\\' + moveToken;
}

/**
 * Builds the track changes revision marks of the table row (BuildRowRevisionMarks).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TableRow} row - The row.
 * @returns {string} The text.
 * @private
 */
export function buildRowRevisionMarks(w: _RtfWriter, row: TableRow): string {
    const state: SectionWriterState = getState(w);
    const found: Array<RevisionData | undefined> = [undefined, undefined];
    pickRevisions(row.rowFormat.listRevisionsInternal(), state, found);
    if (found[0] === undefined || found[1] === undefined) {
        pickRevisions(row.getContentRevisions(), state, found);
    }
    return buildMarksOf(w, found[0], found[1], false);
}

/**
 * Builds the revision mark. For example, `\revised\revauth1\revdttm-940842099` (BuildRevisionMark).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} author - The author.
 * @param {Date | undefined} date - The date.
 * @param {string} markToken - The mark token.
 * @param {string} authorToken - The author token.
 * @param {string} dateToken - The date token.
 * @returns {string} The text.
 * @private
 */
export function buildRevisionMark(w: _RtfWriter, author: string, date: Date | undefined, markToken: string, authorToken: string,
                                  dateToken: string): string {
    let out: string = '\\' + markToken;
    out += '\\' + authorToken + getRevisionAuthorIndex(w, author);
    // The date/time (DTTM structure) is written only for the valid date.
    if (isValidDate(date)) {
        out += '\\' + dateToken + getDttmIntValue(date);
    }
    return out;
}

/**
 * Gets the index of the author in the revision table. Adds the author, if it is not present (GetRevisionAuthorIndex).
 * Index 0 is reserved for the unknown author, as per MS Word behavior.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string | undefined} author - The author.
 * @returns {number} The index.
 * @private
 */
export function getRevisionAuthorIndex(w: _RtfWriter, author: string | undefined): number {
    const state: SectionWriterState = getState(w);
    if (state.authors === undefined) {
        state.authors = ['Unknown'];
    }
    if (author === undefined || author.length === 0) {
        return 0;
    }
    let index: number = state.authors.indexOf(author);
    if (index < 0) {
        state.authors.push(author);
        index = state.authors.length - 1;
    }
    return index;
}

/**
 * Builds the revision table, `{\*\revtbl {Unknown;}{Author1;}}` (WriteRevisionTable).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {string} The text, empty when the document has no revision authors.
 * @private
 */
export function writeRevisionTable(w: _RtfWriter): string {
    const state: SectionWriterState = getState(w);
    const authors: string[] | undefined = state.authors;
    if (authors === undefined || authors.length < 2) {
        state.authors = undefined;
        return '';
    }
    let out: string = '{\\*\\revtbl ';
    for (let i: number = 0; i < authors.length; i++) {
        out += '{';
        const author: string = authors[i];
        for (let k: number = 0; k < author.length; k++) {
            const ch: string = author.charAt(k);
            const code: number = author.charCodeAt(k);
            if (ch === '\\' || ch === '{' || ch === '}') {
                out += '\\' + ch;
            } else if (code > 127) {
                out += '\\u' + toShort(code) + '?';
            } else if (ch !== '\r' && ch !== '\n' && ch !== ';') {
                out += ch;
            }
        }
        out += ';}';
    }
    out += '}\r\n';
    state.authors = undefined;
    return out;
}
