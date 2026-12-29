/* eslint-disable security/detect-object-injection -- integer indexes into body item lists and fixed small tables */
import { WordDocument } from '../document/document';
import { Paragraph } from '../document/paragraph';
import { Body } from '../document/body';
import { Section } from '../document/section';
import { Table } from '../tables/index';
import { HeaderFooter, HeadersFooters } from '../document/headers-footers';
import { PictureWatermark, TextWatermark, Watermark, WatermarkLayout } from '../watermark/model';
import { sniffImagePixelDimensions } from '../images/image-sniff';
import * as helper from './rtf-helper-method';
import * as section from './rtf-section-writer';
import * as paragraphFormat from './rtf-paragraph-format-writer';
import * as paragraphItem from './rtf-paragraph-item-writer';
import * as list from './rtf-list-writer';
import * as table from './rtf-table-writer';
import * as textBox from './rtf-text-box-writer';
import * as shape from './rtf-shape-writer';
import * as shapeLayout from './rtf-shape-layout-writer';
import * as picture from './rtf-picture-writer';

/**
 * The writer modules. A module calls another module through `writer.m.<name>.<function>(writer, ...)`, so no module imports
 * another one and the modules do not form import cycles.
 *
 * @private
 */
export interface _RtfModules {
    readonly helper: typeof helper;
    readonly section: typeof section;
    readonly paragraphFormat: typeof paragraphFormat;
    readonly paragraphItem: typeof paragraphItem;
    readonly list: typeof list;
    readonly table: typeof table;
    readonly textBox: typeof textBox;
    readonly shape: typeof shape;
    readonly shapeLayout: typeof shapeLayout;
    readonly picture: typeof picture;
}

/** The size of a pixel in points (96 dpi). */
const PIXEL_TO_POINT: number = 0.75;

/**
 * Converts a document into RTF. One instance serves one save: every table, counter and buffer here is per save, so no state
 * leaks between saves. The writer only reads the document.
 *
 * The reference (DocIO's partial class `RtfWriter`) keeps its state in fields; they are fields of this class. Every module
 * function takes the writer as its first parameter.
 *
 * @private
 */

export class _RtfWriter {
    readonly doc: WordDocument;
    readonly m: _RtfModules = {
        helper: helper, section: section, paragraphFormat: paragraphFormat, paragraphItem: paragraphItem, list: list,
        table: table, textBox: textBox, shape: shape, shapeLayout: shapeLayout, picture: picture
    };

    // Pieces of the header of the file, written before the body (m_defStyleBytes and the others in the reference).
    defStyleText: string = '';
    listTableText: string | undefined = undefined;
    listOverrideTableText: string = '';
    styleText: string = '{\\stylesheet';
    colorText: string = '{\\colortbl;';
    fontText: string = '{\\fonttbl';
    /** The pieces of the body, in order (m_mainBodyBytesList). */
    mainBody: string[] = [];

    fontId: number = 0;
    uniqueId: number = 1;
    cellEndPos: number = 0;
    tableNestedLevel: number = 0;
    colorId: number = 1;

    /** Style name to the text of its entry (m_styles). */
    styles: { [name: string]: string } = {};
    /** Style name to its number (m_stylesNumb). */
    stylesNumb: { [name: string]: string } = {};
    /** List name to the start value of each level (m_listStart). */
    listStart: { [name: string]: { [level: number]: number } } = {};
    /** List name to its id (m_listsIds). */
    listsIds: { [name: string]: number } = {};
    /** List id to its long id (m_listsLongIds). */
    listsLongIds: { [id: number]: number } = {};
    /** Font entries already written, by font name (m_fontEntries). */
    fontEntries: { [name: string]: string } = {};
    /** Associated font entries (m_associatedFontEntries). */
    associatedFontEntries: { [name: string]: string } = {};
    hasFootnote: boolean = false;
    hasEndnote: boolean = false;
    isCyrillicText: boolean = false;
    /** List id to the text of its override (m_listOverride). */
    listOverride: { [id: number]: string } = {};
    /** Comment ids by comment key (m_commentIds). */
    commentIds: { [key: string]: string } = {};
    /** The fields being written, innermost last (m_currentField). */
    currentField: object[] = [];
    /** Color key (`r,g,b`) to its index in the color table (m_colorTable). */
    colorTable: { [key: string]: number } = {};
    isField: boolean = false;

    constructor(doc: WordDocument) {
        this.doc = doc;
    }

    /**
     * Writes the whole document and returns it as text. The text holds only ASCII characters: everything else is escaped.
     *
     * @returns {string} The RTF text.
     */
    write(): string {
        this.m.section.buildMoveMarkers(this);
        this.buildDefaultStyles();
        this.m.list.appendListStyles(this);
        this.m.section.buildStyleSheet(this);
        this.buildSections();
        this.m.list.appendOverrideList(this);
        return '{\\rtf1\\ansi' + this.writeBody() + '}';
    }

    /**
     * Assembles the parts: font table, color table, style sheet, list tables, revision table, page properties, settings,
     * then the body (WriteBody in the reference).
     *
     * @returns {string} The text after `\rtf1\ansi`.
     */
    private writeBody(): string {
        let out: string = '';
        out += this.fontText + '}\r\n';
        out += this.colorText + '}\r\n';
        out += this.defStyleText;
        out += this.styleText + '}\r\n';
        if (this.listTableText !== undefined) {
            out += this.listTableText;
        }
        out += this.listOverrideTableText;
        out += this.m.section.writeRevisionTable(this);
        out += this.buildDocProperties();
        out += this.m.helper.buildDocumentSettings(this);
        for (let i: number = 0; i < this.mainBody.length; i++) {
            out += this.mainBody[i];
        }
        this.mainBody = [];
        return out;
    }

    /**
     * The page size and margins of the first section (BuildDocProperties).
     *
     * @returns {string} The text.
     */
    private buildDocProperties(): string {
        const setup: Section['pageSetup'] = this.doc.sections[0].pageSetup;
        const twips: (points: number) => number = (points: number): number => Math.round(points * helper.TWENTIETH_OF_POINT);
        return '\\paperw' + twips(setup.pageSize.width) + '\\paperh' + twips(setup.pageSize.height)
            + '\\margl' + twips(setup.margins.left) + '\\margr' + twips(setup.margins.right)
            + '\\margt' + twips(setup.margins.top) + '\\margb' + twips(setup.margins.bottom);
    }

    /**
     * The default character and paragraph properties, from the Normal style (BuildDefaultStyles).
     *
     * @returns {void}
     */
    private buildDefaultStyles(): void {
        const normal: ReturnType<typeof helper.findNormalStyle> = this.m.helper.findNormalStyle(this);
        this.defStyleText = '{\\*\\defchp' + this.m.section.buildCharacterFormat(this, normal === undefined ? undefined : normal.characterFormat) + '}\r\n'
            + '{\\*\\defpap' + this.m.paragraphFormat.buildParagraphFormat(this, normal === undefined ? undefined : normal.paragraphFormat, undefined) + '}\r\n';
    }

    /**
     * The sections: the background, then for each section its properties, its headers and footers and its body
     * (BuildSections).
     *
     * @returns {void}
     */
    private buildSections(): void {
        this.mainBody = [];
        this.buildBackground();
        const count: number = this.doc.sections.count;
        for (let i: number = 0; i < count; i++) {
            this.hasFootnote = false;
            this.hasEndnote = false;
            const current: Section = this.doc.sections[i];
            this.m.section.buildSectionProp(this, current);
            this.m.helper.checkFootEndnote(this, current);
            this.buildSection(current);
        }
    }

    /**
     * The page background of the document (BuildBackground).
     *
     * @returns {void}
     */
    private buildBackground(): void {
        const text: string = this.m.textBox.buildDocumentBackground(this);
        if (text.length > 0) {
            this.mainBody.push(text);
        }
    }

    private buildSection(current: Section): void {
        this.buildHeadersFooters(current.headersFooters);
        this.buildSectionBodyItems(current.body);
        this.mainBody.push('\r\n');
    }

    /**
     * The items of the body of a section: paragraphs and tables; a body that ends with a table gets an empty paragraph
     * (BuildSectionBodyItems).
     *
     * @param {Body} body - The body.
     * @returns {void}
     */
    private buildSectionBodyItems(body: Body): void {
        this.mainBody.push(this.buildBodyItems(body));
    }

    /**
     * Builds the items of a body (BuildBodyItems).
     *
     * @param {Body} body - The body.
     * @returns {string} The text.
     */
    buildBodyItems(body: Body): string {
        let out: string = '';
        const count: number = body.items.count;
        let last: unknown;
        for (let i: number = 0; i < count; i++) {
            const item: unknown = body.items[i];
            last = item;
            if (item instanceof Paragraph) {
                out += this.buildParagraph(item);
            } else if (item instanceof Table) {
                out += this.m.table.buildTable(this, item);
            } else if (item !== null && typeof item === 'object') {
                // A block content control writes its items.
                const inner: Body | undefined = this.m.helper.contentOfBlockControl(item);
                if (inner !== undefined) {
                    out += this.buildBodyItems(inner);
                }
            }
        }
        if (last instanceof Table) {
            out += this.buildEmptyParagraph(body);
        }
        return out;
    }

    private buildEmptyParagraph(body: Body): string {
        return this.m.helper.buildEmptyParagraphAfterTable(this, body);
    }

    /**
     * The headers and footers of a section (BuildHeadersFooters).
     *
     * @param {HeadersFooters} headerFooters - The headers and footers.
     * @returns {void}
     */
    private buildHeadersFooters(headerFooters: HeadersFooters): void {
        const slots: Array<[string, HeaderFooter, boolean]> = [
            ['{\\headerl', headerFooters.evenHeader, true],
            ['{\\headerr', headerFooters.oddHeader, true],
            ['{\\footerl', headerFooters.evenFooter, false],
            ['{\\footerr', headerFooters.oddFooter, false],
            ['{\\headerf', headerFooters.firstPageHeader, true],
            ['{\\footerf', headerFooters.firstPageFooter, false]
        ];
        for (let i: number = 0; i < slots.length; i++) {
            const part: HeaderFooter = slots[i][1];
            const watermark: string = slots[i][2] ? this.getHeaderWatermark(part) : '';
            if (part.items.count > 0 || watermark.length > 0) {
                this.mainBody.push(slots[i][0] + watermark + this.buildBodyItems(part) + '}');
            }
        }
    }

    /**
     * The watermark text of a header (GetWatermark): the shape of a text or picture watermark.
     *
     * @param {HeaderFooter} part - The header.
     * @returns {string} The text, or an empty string when the header has no watermark.
     */
    private getHeaderWatermark(part: HeaderFooter): string {
        const mark: Watermark | undefined = part.watermark;
        if (mark === undefined) {
            return '';
        }
        if (mark instanceof TextWatermark) {
            return this.buildTextWatermarkBody(mark);
        }
        if (mark instanceof PictureWatermark && mark.imageData !== undefined) {
            return this.buildPictureWatermarkBody(mark);
        }
        return '';
    }

    /**
     * The picture watermark body (BuildPictWtrmarkBody).
     *
     * @param {PictureWatermark} mark - The watermark.
     * @returns {string} The text.
     */
    private buildPictureWatermarkBody(mark: PictureWatermark): string {
        const bytes: Uint8Array = mark.imageData as Uint8Array;
        const pixels: { width: number; height: number; } | undefined = sniffImagePixelDimensions(bytes);
        const width: number = mark.width !== undefined ? mark.width : (pixels === undefined ? 0 : pixels.width * PIXEL_TO_POINT);
        const height: number = mark.height !== undefined ? mark.height : (pixels === undefined ? 0 : pixels.height * PIXEL_TO_POINT);
        const twips: number = this.m.helper.TWENTIETH_OF_POINT;
        const round: (value: number) => number = (value: number): number => this.m.shapeLayout.roundHalfEven(this, value);
        let out: string = '{\\shp{\\*\\shpinst\\shpleft0\\shptop0';
        // Wrapping style none (behind text).
        out += '\\shpwr3\\shpright' + round(width * twips) + '\\shpbottom' + round(height * twips) + '\r\n';
        out += this.m.shape.buildShapeProp(this, 'shapeType', '75');
        out += this.m.shape.buildShapeProp(this, 'pib', this.m.picture.buildWatermarkPictureProp(this, bytes, width, height));
        out += this.buildDefaultWatermarkProp();
        return out + '}}';
    }

    /**
     * The text watermark body (BuildTextWtrmarkBody).
     *
     * @param {TextWatermark} mark - The watermark.
     * @returns {string} The text.
     */
    private buildTextWatermarkBody(mark: TextWatermark): string {
        const box: { width: number; height: number; } = mark.getMeasuredBox();
        const width: number = mark.width !== undefined ? mark.width : box.width;
        const height: number = mark.height !== undefined ? mark.height : box.height;
        const twips: number = this.m.helper.TWENTIETH_OF_POINT;
        let out: string = '{\\shp{\\*\\shpinst\\shpleft0\\shptop0';
        out += '\\shpright' + (width * twips) + '\\shpbottom' + (height * twips);
        // Wrapping none.
        out += '\\shpwr3\r\n';
        out += this.m.shape.buildShapeProp(this, 'shapeType', '136');
        if (mark.layout === WatermarkLayout.Diagonal) {
            out += this.m.shape.buildShapeProp(this, 'rotation', '20643840');
        }
        out += this.m.shape.buildShapeProp(this, 'gtextUNICODE', mark.text.split('\\0').join(''));
        out += this.m.shape.buildShapeProp(this, 'gtextSize', String(this.m.shapeLayout.roundHalfEven(this, mark.size * 65536)));
        out += this.m.shape.buildShapeProp(this, 'gtextFont', mark.fontName.split('\\0').join(''));
        out += this.m.shape.buildShapeProp(this, 'fillColor', this.m.helper.getRtfShapeColor(mark.color));
        if (mark.semitransparent) {
            out += this.m.shape.buildShapeProp(this, 'fillOpacity', '32768');
        }
        out += this.buildDefaultWatermarkProp();
        return out + '}}';
    }

    /**
     * The default watermark properties (BuildDefWtrmarkProp).
     *
     * @returns {string} The text.
     */
    private buildDefaultWatermarkProp(): string {
        // No line, horizontally centered relative to the margin, vertically centered in the column.
        return this.m.shape.buildShapeProp(this, 'fLine', '0') + this.m.shape.buildShapeProp(this, 'posh', '2')
            + this.m.shape.buildShapeProp(this, 'posrelh', '0') + this.m.shape.buildShapeProp(this, 'posv', '2')
            + this.m.shape.buildShapeProp(this, 'posrelv', '0');
    }

    /**
     * Builds a paragraph (BuildParagraph).
     *
     * @param {Paragraph} para - The paragraph.
     * @returns {string} The text.
     */
    buildParagraph(para: Paragraph): string {
        let out: string = this.m.list.buildListText(this, para);
        if (!this.m.helper.sameFormatAsPrevious(this, para)) {
            out += this.m.paragraphFormat.buildParagraphFormat(this, para.paragraphFormat, para);
        }
        const count: number = para.items.count;
        for (let i: number = 0; i < count; i++) {
            out += this.m.paragraphItem.buildParagraphItem(this, para.items[i]);
        }
        out += this.m.section.getMoveStartMarkers(this, para.breakCharacterFormat);
        if (this.m.helper.hasParaEnd(this, para)) {
            out += this.buildParagraphEnd(para);
            out += this.m.section.getMoveEndMarkers(this, para.breakCharacterFormat);
        } else {
            out += this.m.section.buildCharacterFormat(this, para.breakCharacterFormat);
            out += this.m.section.getMoveEndMarkers(this, para.breakCharacterFormat);
            // The last empty paragraph of the first section, when there are more sections: a section break with the
            // character format of the paragraph, as Word does.
            if (this.m.helper.isLastEmptyParagraphOfFirstSection(this, para)) {
                out += '\\sect';
            }
        }
        return out;
    }

    /**
     * The end of a paragraph: `\par` in a group with the format of the paragraph mark, or `\sect` for the last paragraph of a
     * section that is not the last one (BuildParagraphEnd).
     *
     * @param {Paragraph} para - The paragraph.
     * @returns {string} The text.
     */
    private buildParagraphEnd(para: Paragraph): string {
        const token: string = this.m.helper.isLastParagraphOfInnerSection(this, para) ? '\\sect' : '\\par';
        return '{' + this.m.section.buildCharacterFormat(this, para.breakCharacterFormat) + token + '}\r\n';
    }
}

/**
 * Saves a document as RTF bytes. The text is ASCII, so each character is one byte.
 *
 * @param {WordDocument} doc - The document.
 * @returns {Uint8Array} The RTF file.
 * @private
 */
export function _saveRtf(doc: WordDocument): Uint8Array {
    const text: string = new _RtfWriter(doc).write();
    const bytes: Uint8Array = new Uint8Array(text.length);
    for (let i: number = 0; i < text.length; i++) {
        // The reference encodes with ASCII: a character above 0x7F cannot be written as it is and becomes a question mark.
        const code: number = text.charCodeAt(i);
        bytes[i] = code > 0x7F ? 0x3F : code;
    }
    return bytes;
}
