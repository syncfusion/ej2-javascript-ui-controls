/**
 * Centralized built-in style catalog — immutable templates for every built-in
 * style the library recognizes, references, or requires.
 *
 * Design (the format specification §2):
 * - Templates are structured data (`BuiltinStyleTemplate`), never serialized
 *   XML strings — the serializer consumes the `DocxStyle` graph produced by
 *   {@link instantiateBuiltinStyle}.
 * - The catalog is built once at module load into frozen entries held in a
 *   `ReadonlyMap`; templates are shared but never mutated (deep-cloned on
 *   every instantiation).
 * - Formatting payloads reuse the modeled property subsets from
 * the owning module / the owning module (single source of truth for
 *   parse/serialize/clone) — no duplicate formatting models.
 *
 * Value sourcing:
 * - Every entry mirrors the DocIO-produced `styles.xml` (the sole source of
 *   truth): styleId, display name, type, basedOn/next, flags, paragraph /
 *   character formatting and table-style payloads are reproduced exactly,
 *   including DocIO's styleId quirks (`TableofFigures`, `Normal(Web)`,
 *   `E-mailSignature`, `TOAHeading`, ...). Nothing is inferred.
 * - `NoSpacing`, `Quote`, `IntenseQuote`, `ListParagraph`, `TOCHeading`,
 *   `IntenseEmphasis`, `SubtleEmphasis` and `BookTitle` are not part of the
 *   DocIO output and keep their earlier catalog definitions.
 * - The table-style payloads live in `builtin-table-style-data.ts` (typed data
 *   generated from the same source) and resolve through the same templates.
 *
 * @private
 */

import { ownGet } from '../../core/compat/object-compat';
import { wmlAttr, wmlElement } from '../document/wml';
import { OpenXmlElement } from '../../core/xml/index';
import { EMPTY_MODELED_PARAGRAPH_PROPERTIES, serializeModeledParagraphProperties, ModeledParagraphProperties } from './paragraph-properties';
import { TABLE_STYLE_RECORDS, TableStyleNode, TableStyleNodeList, TableStyleRecord } from './builtin-table-style-data';
import { EMPTY_MODELED_RUN_PROPERTIES, serializeModeledRunProperties, ModeledRunProperties } from './run-properties';
import { DocxStyle, DocxStyleType } from './style';
import { OpenXmlAttribute, NamespaceDeclaration, OpenXmlChild } from '../../core/xml/model';
// ---------------------------------------------------------------------------
// Template structure
// ---------------------------------------------------------------------------
/**
 * One immutable built-in style template. Instances are created exclusively
 * via {@link instantiateBuiltinStyle}, which deep-clones every nested value.
 *
 * @private
 */
export interface BuiltinStyleTemplate {
    /** Canonical `w:styleId` (e.g. "Heading1"). */
    readonly styleId: string;
    /** Canonical `w:name/@w:val` display name (e.g. "Heading 1"). */
    readonly displayName: string;
    readonly type: DocxStyleType;
    /** `@w:default` — default style for its type. */
    readonly isDefault?: boolean;
    /** Canonical ID of the base style (`w:basedOn`). */
    readonly basedOn?: string;
    /** Canonical ID of the next-paragraph style (`w:next`). */
    readonly next?: string;
    /** Canonical ID of the linked style of the other type (`w:link`). */
    readonly link?: string;
    /** `w:uiPriority/@w:val`. */
    readonly uiPriority?: number;
    /** `w:qFormat` — quick-format (style gallery) state. */
    readonly isQuickFormat?: boolean;
    /** `w:semiHidden`. */
    readonly isSemiHidden?: boolean;
    /** `w:unhideWhenUsed`. */
    readonly unhideWhenUsed?: boolean;
    /** → `w:pPr` (only this style's own deltas; inheritance stays via basedOn). */
    readonly paragraphFormatting?: ModeledParagraphProperties;
    /** → `w:rPr`. */
    readonly characterFormatting?: ModeledRunProperties;
    /** `@w:customStyle`. */
    readonly isCustomStyle?: boolean;
    /**
     * Table-style payload (`w:pPr`, `w:rPr`, `w:tblPr`, `w:trPr`, `w:tcPr`, `w:tblStylePr`) carried as typed `wmlElement` parts
     * (the shipped create-path structure — see `TableStyleFormatting` note,
     * spec §2.1). Undefined for non-table styles.
     */
    readonly tableFormatting?: ReadonlyArray<OpenXmlElement>;
}
// ---------------------------------------------------------------------------
// Name normalization and identity
// ---------------------------------------------------------------------------
/**
 * Normalize a style name or ID for lookup: lowercase, collapse internal
 * whitespace, strip it entirely. "Heading 1", "heading1", "HEADING 1" all
 * normalize identically.
 *
 * @param {string} name - The name.
 * @returns {string} The result.
 * @private
 */
export function normalizeStyleName(name: string): string {
    return name.trim().toLowerCase().replace(/\s+/g, '');
}

// ---------------------------------------------------------------------------
// Table-style templates (typed data → wmlElement parts)
// ---------------------------------------------------------------------------
/**
 * Build a typed wml element from a compact table-style node.
 *
 * @param {TableStyleNode} node - The node.
 * @returns {OpenXmlElement} The element.
 * @private
 */
function buildTableNode(node: TableStyleNode): OpenXmlElement {
    const attributes: OpenXmlAttribute[] = [];
    const source: { [name: string]: string } = node[1];
    if (source !== null) {
        for (const name in source) {
            if (Object.prototype.hasOwnProperty.call(source, name)) {
                attributes.push(wmlAttr(name, ownGet(source, name) as string));
            }
        }
    }
    const children: TableStyleNodeList = node[2];
    return wmlElement(node[0], {
        attributes,
        ...(children !== undefined ? { children: children.map(buildTableNode) } : {})
    });
}
/**
 * Build a catalog template from a table-style record.
 *
 * @param {TableStyleRecord} record - The record.
 * @returns {BuiltinStyleTemplate} The template.
 * @private
 */
function tableStyleTemplate(record: TableStyleRecord): BuiltinStyleTemplate {
    return {
        styleId: record.id,
        displayName: record.name,
        type: 'table',
        ...(record.isDefault !== undefined ? { isDefault: true } : {}),
        ...(record.custom !== undefined ? { isCustomStyle: true } : {}),
        ...(record.basedOn !== undefined ? { basedOn: record.basedOn } : {}),
        ...(record.ui !== undefined ? { uiPriority: record.ui } : {}),
        ...(record.semi !== undefined ? { isSemiHidden: true } : {}),
        ...(record.unhide !== undefined ? { unhideWhenUsed: true } : {}),
        ...(record.q !== undefined ? { isQuickFormat: true } : {}),
        tableFormatting: record.parts.map(buildTableNode)
    };
}

/**
 * Specifies the built-in paragraph and character styles.
 *
 * Use these values with {@link Paragraph.applyStyle} instead of hard-coding style names.
 *
 * @public
 */
export enum BuiltInStyle {
    /** Specifies the normal style. */
    Normal = 'Normal',
    /** Specifies the default paragraph font style. */
    DefaultParagraphFont = 'DefaultParagraphFont',
    /** Specifies the heading 1 style. */
    Heading1 = 'Heading1',
    /** Specifies the heading 2 style. */
    Heading2 = 'Heading2',
    /** Specifies the heading 3 style. */
    Heading3 = 'Heading3',
    /** Specifies the heading 4 style. */
    Heading4 = 'Heading4',
    /** Specifies the heading 5 style. */
    Heading5 = 'Heading5',
    /** Specifies the heading 6 style. */
    Heading6 = 'Heading6',
    /** Specifies the heading 7 style. */
    Heading7 = 'Heading7',
    /** Specifies the heading 8 style. */
    Heading8 = 'Heading8',
    /** Specifies the heading 9 style. */
    Heading9 = 'Heading9',
    /** Specifies the index 1 style. */
    Index1 = 'Index1',
    /** Specifies the index 2 style. */
    Index2 = 'Index2',
    /** Specifies the index 3 style. */
    Index3 = 'Index3',
    /** Specifies the index 4 style. */
    Index4 = 'Index4',
    /** Specifies the index 5 style. */
    Index5 = 'Index5',
    /** Specifies the index 6 style. */
    Index6 = 'Index6',
    /** Specifies the index 7 style. */
    Index7 = 'Index7',
    /** Specifies the index 8 style. */
    Index8 = 'Index8',
    /** Specifies the index 9 style. */
    Index9 = 'Index9',
    /** Specifies the toc 1 style. */
    Toc1 = 'TOC1',
    /** Specifies the toc 2 style. */
    Toc2 = 'TOC2',
    /** Specifies the toc 3 style. */
    Toc3 = 'TOC3',
    /** Specifies the toc 4 style. */
    Toc4 = 'TOC4',
    /** Specifies the toc 5 style. */
    Toc5 = 'TOC5',
    /** Specifies the toc 6 style. */
    Toc6 = 'TOC6',
    /** Specifies the toc 7 style. */
    Toc7 = 'TOC7',
    /** Specifies the toc 8 style. */
    Toc8 = 'TOC8',
    /** Specifies the toc 9 style. */
    Toc9 = 'TOC9',
    /** Specifies the normal indent style. */
    NormalIndent = 'NormalIndent',
    /** Specifies the footnote text style. */
    FootnoteText = 'FootnoteText',
    /** Specifies the comment text style. */
    CommentText = 'CommentText',
    /** Specifies the header style. */
    Header = 'Header',
    /** Specifies the footer style. */
    Footer = 'Footer',
    /** Specifies the index heading style. */
    IndexHeading = 'IndexHeading',
    /** Specifies the caption style. */
    Caption = 'Caption',
    /** Specifies the table of figures style. */
    TableOfFigures = 'TableofFigures',
    /** Specifies the footnote reference style. */
    FootnoteReference = 'FootnoteReference',
    /** Specifies the comment reference style. */
    CommentReference = 'CommentReference',
    /** Specifies the line number style. */
    LineNumber = 'LineNumber',
    /** Specifies the page number style. */
    PageNumber = 'PageNumber',
    /** Specifies the endnote reference style. */
    EndnoteReference = 'EndnoteReference',
    /** Specifies the endnote text style. */
    EndnoteText = 'EndnoteText',
    /** Specifies the table of authorities style. */
    TableOfAuthorities = 'TableofAuthorities',
    /** Specifies the macro text style. */
    MacroText = 'MacroText',
    /** Specifies the toa heading style. */
    ToaHeading = 'TOAHeading',
    /** Specifies the list style. */
    List = 'List',
    /** Specifies the list bullet style. */
    ListBullet = 'ListBullet',
    /** Specifies the list number style. */
    ListNumber = 'ListNumber',
    /** Specifies the list 2 style. */
    List2 = 'List2',
    /** Specifies the list 3 style. */
    List3 = 'List3',
    /** Specifies the list 4 style. */
    List4 = 'List4',
    /** Specifies the list 5 style. */
    List5 = 'List5',
    /** Specifies the list bullet 2 style. */
    ListBullet2 = 'ListBullet2',
    /** Specifies the list bullet 3 style. */
    ListBullet3 = 'ListBullet3',
    /** Specifies the list bullet 4 style. */
    ListBullet4 = 'ListBullet4',
    /** Specifies the list bullet 5 style. */
    ListBullet5 = 'ListBullet5',
    /** Specifies the list number 2 style. */
    ListNumber2 = 'ListNumber2',
    /** Specifies the list number 3 style. */
    ListNumber3 = 'ListNumber3',
    /** Specifies the list number 4 style. */
    ListNumber4 = 'ListNumber4',
    /** Specifies the list number 5 style. */
    ListNumber5 = 'ListNumber5',
    /** Specifies the title style. */
    Title = 'Title',
    /** Specifies the closing style. */
    Closing = 'Closing',
    /** Specifies the signature style. */
    Signature = 'Signature',
    /** Specifies the body text style. */
    BodyText = 'BodyText',
    /** Specifies the body text ind style. */
    BodyTextInd = 'BodyTextIndent',
    /** Specifies the list continue style. */
    ListContinue = 'ListContinue',
    /** Specifies the list continue 2 style. */
    ListContinue2 = 'ListContinue2',
    /** Specifies the list continue 3 style. */
    ListContinue3 = 'ListContinue3',
    /** Specifies the list continue 4 style. */
    ListContinue4 = 'ListContinue4',
    /** Specifies the list continue 5 style. */
    ListContinue5 = 'ListContinue5',
    /** Specifies the message header style. */
    MessageHeader = 'MessageHeader',
    /** Specifies the subtitle style. */
    Subtitle = 'Subtitle',
    /** Specifies the salutation style. */
    Salutation = 'Salutation',
    /** Specifies the date style. */
    Date = 'Date',
    /** Specifies the body text first indent style. */
    BodyTextFirstIndent = 'BodyTextFirstIndent',
    /** Specifies the body text first indent 2 style. */
    BodyTextFirstIndent2 = 'BodyTextFirstIndent2',
    /** Specifies the note heading style. */
    NoteHeading = 'NoteHeading',
    /** Specifies the body text 2 style. */
    BodyText2 = 'BodyText2',
    /** Specifies the body text 3 style. */
    BodyText3 = 'BodyText3',
    /** Specifies the body text indent 2 style. */
    BodyTextIndent2 = 'BodyTextIndent2',
    /** Specifies the body text indent 3 style. */
    BodyTextIndent3 = 'BodyTextIndent3',
    /** Specifies the block text style. */
    BlockText = 'BlockText',
    /** Specifies the hyperlink style. */
    Hyperlink = 'Hyperlink',
    /** Specifies the followed hyperlink style. */
    FollowedHyperlink = 'FollowedHyperlink',
    /** Specifies the strong style. */
    Strong = 'Strong',
    /** Specifies the emphasis style. */
    Emphasis = 'Emphasis',
    /** Specifies the document map style. */
    DocumentMap = 'DocumentMap',
    /** Specifies the plain text style. */
    PlainText = 'PlainText',
    /** Specifies the email signature style. */
    EmailSignature = 'E-mailSignature',
    /** Specifies the normal web style. */
    NormalWeb = 'Normal(Web)',
    /** Specifies the html acronym style. */
    HtmlAcronym = 'HTMLAcronym',
    /** Specifies the html address style. */
    HtmlAddress = 'HTMLAddress',
    /** Specifies the html cite style. */
    HtmlCite = 'HTMLCite',
    /** Specifies the html code style. */
    HtmlCode = 'HTMLCode',
    /** Specifies the html definition style. */
    HtmlDefinition = 'HTMLDefinition',
    /** Specifies the html keyboard style. */
    HtmlKeyboard = 'HTMLKeyboard',
    /** Specifies the html preformatted style. */
    HtmlPreformatted = 'HTMLPreformatted',
    /** Specifies the html sample style. */
    HtmlSample = 'HTMLSample',
    /** Specifies the html typewriter style. */
    HtmlTypewriter = 'HTMLTypewriter',
    /** Specifies the html variable style. */
    HtmlVariable = 'HTMLVariable',
    /** Specifies the comment subject style. */
    CommentSubject = 'CommentSubject',
    /** Specifies the balloon text style. */
    BalloonText = 'BalloonText',
    /** Specifies the no list style. */
    NoList = 'NoList'
}

/**
 * Specifies the built-in table styles.
 *
 * Use these values with {@link Table.applyStyle} instead of hard-coding style names.
 *
 * @public
 */
export enum BuiltinTableStyle {
    /** Specifies the table normal style. */
    TableNormal = 'TableNormal',
    /** Specifies the table grid style. */
    TableGrid = 'TableGrid',
    /** Specifies the light shading style. */
    LightShading = 'LightShading',
    /** Specifies the light shading accent 1 style. */
    LightShadingAccent1 = 'LightShading-Accent1',
    /** Specifies the light shading accent 2 style. */
    LightShadingAccent2 = 'LightShading-Accent2',
    /** Specifies the light shading accent 3 style. */
    LightShadingAccent3 = 'LightShading-Accent3',
    /** Specifies the light shading accent 4 style. */
    LightShadingAccent4 = 'LightShading-Accent4',
    /** Specifies the light shading accent 5 style. */
    LightShadingAccent5 = 'LightShading-Accent5',
    /** Specifies the light shading accent 6 style. */
    LightShadingAccent6 = 'LightShading-Accent6',
    /** Specifies the light list style. */
    LightList = 'LightList',
    /** Specifies the light list accent 1 style. */
    LightListAccent1 = 'LightList-Accent1',
    /** Specifies the light list accent 2 style. */
    LightListAccent2 = 'LightList-Accent2',
    /** Specifies the light list accent 3 style. */
    LightListAccent3 = 'LightList-Accent3',
    /** Specifies the light list accent 4 style. */
    LightListAccent4 = 'LightList-Accent4',
    /** Specifies the light list accent 5 style. */
    LightListAccent5 = 'LightList-Accent5',
    /** Specifies the light list accent 6 style. */
    LightListAccent6 = 'LightList-Accent6',
    /** Specifies the light grid style. */
    LightGrid = 'LightGrid',
    /** Specifies the light grid accent 1 style. */
    LightGridAccent1 = 'LightGrid-Accent1',
    /** Specifies the light grid accent 2 style. */
    LightGridAccent2 = 'LightGrid-Accent2',
    /** Specifies the light grid accent 3 style. */
    LightGridAccent3 = 'LightGrid-Accent3',
    /** Specifies the light grid accent 4 style. */
    LightGridAccent4 = 'LightGrid-Accent4',
    /** Specifies the light grid accent 5 style. */
    LightGridAccent5 = 'LightGrid-Accent5',
    /** Specifies the light grid accent 6 style. */
    LightGridAccent6 = 'LightGrid-Accent6',
    /** Specifies the medium shading 1 style. */
    MediumShading1 = 'MediumShading1',
    /** Specifies the medium shading 1 accent 1 style. */
    MediumShading1Accent1 = 'MediumShading1-Accent1',
    /** Specifies the medium shading 1 accent 2 style. */
    MediumShading1Accent2 = 'MediumShading1-Accent2',
    /** Specifies the medium shading 1 accent 3 style. */
    MediumShading1Accent3 = 'MediumShading1-Accent3',
    /** Specifies the medium shading 1 accent 4 style. */
    MediumShading1Accent4 = 'MediumShading1-Accent4',
    /** Specifies the medium shading 1 accent 5 style. */
    MediumShading1Accent5 = 'MediumShading1-Accent5',
    /** Specifies the medium shading 1 accent 6 style. */
    MediumShading1Accent6 = 'MediumShading1-Accent6',
    /** Specifies the medium shading 2 style. */
    MediumShading2 = 'MediumShading2',
    /** Specifies the medium shading 2 accent 1 style. */
    MediumShading2Accent1 = 'MediumShading2-Accent1',
    /** Specifies the medium shading 2 accent 2 style. */
    MediumShading2Accent2 = 'MediumShading2-Accent2',
    /** Specifies the medium shading 2 accent 3 style. */
    MediumShading2Accent3 = 'MediumShading2-Accent3',
    /** Specifies the medium shading 2 accent 4 style. */
    MediumShading2Accent4 = 'MediumShading2-Accent4',
    /** Specifies the medium shading 2 accent 5 style. */
    MediumShading2Accent5 = 'MediumShading2-Accent5',
    /** Specifies the medium shading 2 accent 6 style. */
    MediumShading2Accent6 = 'MediumShading2-Accent6',
    /** Specifies the medium list 1 style. */
    MediumList1 = 'MediumList1',
    /** Specifies the medium list 1 accent 1 style. */
    MediumList1Accent1 = 'MediumList1-Accent1',
    /** Specifies the medium list 1 accent 2 style. */
    MediumList1Accent2 = 'MediumList1-Accent2',
    /** Specifies the medium list 1 accent 3 style. */
    MediumList1Accent3 = 'MediumList1-Accent3',
    /** Specifies the medium list 1 accent 4 style. */
    MediumList1Accent4 = 'MediumList1-Accent4',
    /** Specifies the medium list 1 accent 5 style. */
    MediumList1Accent5 = 'MediumList1-Accent5',
    /** Specifies the medium list 1 accent 6 style. */
    MediumList1Accent6 = 'MediumList1-Accent6',
    /** Specifies the medium list 2 style. */
    MediumList2 = 'MediumList2',
    /** Specifies the medium list 2 accent 1 style. */
    MediumList2Accent1 = 'MediumList2-Accent1',
    /** Specifies the medium list 2 accent 2 style. */
    MediumList2Accent2 = 'MediumList2-Accent2',
    /** Specifies the medium list 2 accent 3 style. */
    MediumList2Accent3 = 'MediumList2-Accent3',
    /** Specifies the medium list 2 accent 4 style. */
    MediumList2Accent4 = 'MediumList2-Accent4',
    /** Specifies the medium list 2 accent 5 style. */
    MediumList2Accent5 = 'MediumList2-Accent5',
    /** Specifies the medium list 2 accent 6 style. */
    MediumList2Accent6 = 'MediumList2-Accent6',
    /** Specifies the medium grid 1 style. */
    MediumGrid1 = 'MediumGrid1',
    /** Specifies the medium grid 1 accent 1 style. */
    MediumGrid1Accent1 = 'MediumGrid1-Accent1',
    /** Specifies the medium grid 1 accent 2 style. */
    MediumGrid1Accent2 = 'MediumGrid1-Accent2',
    /** Specifies the medium grid 1 accent 3 style. */
    MediumGrid1Accent3 = 'MediumGrid1-Accent3',
    /** Specifies the medium grid 1 accent 4 style. */
    MediumGrid1Accent4 = 'MediumGrid1-Accent4',
    /** Specifies the medium grid 1 accent 5 style. */
    MediumGrid1Accent5 = 'MediumGrid1-Accent5',
    /** Specifies the medium grid 1 accent 6 style. */
    MediumGrid1Accent6 = 'MediumGrid1-Accent6',
    /** Specifies the medium grid 2 style. */
    MediumGrid2 = 'MediumGrid2',
    /** Specifies the medium grid 2 accent 1 style. */
    MediumGrid2Accent1 = 'MediumGrid2-Accent1',
    /** Specifies the medium grid 2 accent 2 style. */
    MediumGrid2Accent2 = 'MediumGrid2-Accent2',
    /** Specifies the medium grid 2 accent 3 style. */
    MediumGrid2Accent3 = 'MediumGrid2-Accent3',
    /** Specifies the medium grid 2 accent 4 style. */
    MediumGrid2Accent4 = 'MediumGrid2-Accent4',
    /** Specifies the medium grid 2 accent 5 style. */
    MediumGrid2Accent5 = 'MediumGrid2-Accent5',
    /** Specifies the medium grid 2 accent 6 style. */
    MediumGrid2Accent6 = 'MediumGrid2-Accent6',
    /** Specifies the medium grid 3 style. */
    MediumGrid3 = 'MediumGrid3',
    /** Specifies the medium grid 3 accent 1 style. */
    MediumGrid3Accent1 = 'MediumGrid3-Accent1',
    /** Specifies the medium grid 3 accent 2 style. */
    MediumGrid3Accent2 = 'MediumGrid3-Accent2',
    /** Specifies the medium grid 3 accent 3 style. */
    MediumGrid3Accent3 = 'MediumGrid3-Accent3',
    /** Specifies the medium grid 3 accent 4 style. */
    MediumGrid3Accent4 = 'MediumGrid3-Accent4',
    /** Specifies the medium grid 3 accent 5 style. */
    MediumGrid3Accent5 = 'MediumGrid3-Accent5',
    /** Specifies the medium grid 3 accent 6 style. */
    MediumGrid3Accent6 = 'MediumGrid3-Accent6',
    /** Specifies the dark list style. */
    DarkList = 'DarkList',
    /** Specifies the dark list accent 1 style. */
    DarkListAccent1 = 'DarkList-Accent1',
    /** Specifies the dark list accent 2 style. */
    DarkListAccent2 = 'DarkList-Accent2',
    /** Specifies the dark list accent 3 style. */
    DarkListAccent3 = 'DarkList-Accent3',
    /** Specifies the dark list accent 4 style. */
    DarkListAccent4 = 'DarkList-Accent4',
    /** Specifies the dark list accent 5 style. */
    DarkListAccent5 = 'DarkList-Accent5',
    /** Specifies the dark list accent 6 style. */
    DarkListAccent6 = 'DarkList-Accent6',
    /** Specifies the colorful shading style. */
    ColorfulShading = 'ColorfulShading',
    /** Specifies the colorful shading accent 1 style. */
    ColorfulShadingAccent1 = 'ColorfulShading-Accent1',
    /** Specifies the colorful shading accent 2 style. */
    ColorfulShadingAccent2 = 'ColorfulShading-Accent2',
    /** Specifies the colorful shading accent 3 style. */
    ColorfulShadingAccent3 = 'ColorfulShading-Accent3',
    /** Specifies the colorful shading accent 4 style. */
    ColorfulShadingAccent4 = 'ColorfulShading-Accent4',
    /** Specifies the colorful shading accent 5 style. */
    ColorfulShadingAccent5 = 'ColorfulShading-Accent5',
    /** Specifies the colorful shading accent 6 style. */
    ColorfulShadingAccent6 = 'ColorfulShading-Accent6',
    /** Specifies the colorful list style. */
    ColorfulList = 'ColorfulList',
    /** Specifies the colorful list accent 1 style. */
    ColorfulListAccent1 = 'ColorfulList-Accent1',
    /** Specifies the colorful list accent 2 style. */
    ColorfulListAccent2 = 'ColorfulList-Accent2',
    /** Specifies the colorful list accent 3 style. */
    ColorfulListAccent3 = 'ColorfulList-Accent3',
    /** Specifies the colorful list accent 4 style. */
    ColorfulListAccent4 = 'ColorfulList-Accent4',
    /** Specifies the colorful list accent 5 style. */
    ColorfulListAccent5 = 'ColorfulList-Accent5',
    /** Specifies the colorful list accent 6 style. */
    ColorfulListAccent6 = 'ColorfulList-Accent6',
    /** Specifies the colorful grid style. */
    ColorfulGrid = 'ColorfulGrid',
    /** Specifies the colorful grid accent 1 style. */
    ColorfulGridAccent1 = 'ColorfulGrid-Accent1',
    /** Specifies the colorful grid accent 2 style. */
    ColorfulGridAccent2 = 'ColorfulGrid-Accent2',
    /** Specifies the colorful grid accent 3 style. */
    ColorfulGridAccent3 = 'ColorfulGrid-Accent3',
    /** Specifies the colorful grid accent 4 style. */
    ColorfulGridAccent4 = 'ColorfulGrid-Accent4',
    /** Specifies the colorful grid accent 5 style. */
    ColorfulGridAccent5 = 'ColorfulGrid-Accent5',
    /** Specifies the colorful grid accent 6 style. */
    ColorfulGridAccent6 = 'ColorfulGrid-Accent6',
    /** Specifies the table 3 deffects 1 style. */
    Table3Deffects1 = 'Table3Deffects1',
    /** Specifies the table 3 deffects 2 style. */
    Table3Deffects2 = 'Table3Deffects2',
    /** Specifies the table 3 deffects 3 style. */
    Table3Deffects3 = 'Table3Deffects3',
    /** Specifies the table classic 1 style. */
    TableClassic1 = 'TableClassic1',
    /** Specifies the table classic 2 style. */
    TableClassic2 = 'TableClassic2',
    /** Specifies the table classic 3 style. */
    TableClassic3 = 'TableClassic3',
    /** Specifies the table classic 4 style. */
    TableClassic4 = 'TableClassic4',
    /** Specifies the table colorful 1 style. */
    TableColorful1 = 'TableColorful1',
    /** Specifies the table colorful 2 style. */
    TableColorful2 = 'TableColorful2',
    /** Specifies the table colorful 3 style. */
    TableColorful3 = 'TableColorful3',
    /** Specifies the table columns 1 style. */
    TableColumns1 = 'TableColumns1',
    /** Specifies the table columns 2 style. */
    TableColumns2 = 'TableColumns2',
    /** Specifies the table columns 3 style. */
    TableColumns3 = 'TableColumns3',
    /** Specifies the table columns 4 style. */
    TableColumns4 = 'TableColumns4',
    /** Specifies the table columns 5 style. */
    TableColumns5 = 'TableColumns5',
    /** Specifies the table contemporary style. */
    TableContemporary = 'TableContemporary',
    /** Specifies the table elegant style. */
    TableElegant = 'TableElegant',
    /** Specifies the table grid 1 style. */
    TableGrid1 = 'TableGrid1',
    /** Specifies the table grid 2 style. */
    TableGrid2 = 'TableGrid2',
    /** Specifies the table grid 3 style. */
    TableGrid3 = 'TableGrid3',
    /** Specifies the table grid 4 style. */
    TableGrid4 = 'TableGrid4',
    /** Specifies the table grid 5 style. */
    TableGrid5 = 'TableGrid5',
    /** Specifies the table grid 6 style. */
    TableGrid6 = 'TableGrid6',
    /** Specifies the table grid 7 style. */
    TableGrid7 = 'TableGrid7',
    /** Specifies the table grid 8 style. */
    TableGrid8 = 'TableGrid8',
    /** Specifies the table list 1 style. */
    TableList1 = 'TableList1',
    /** Specifies the table list 2 style. */
    TableList2 = 'TableList2',
    /** Specifies the table list 3 style. */
    TableList3 = 'TableList3',
    /** Specifies the table list 4 style. */
    TableList4 = 'TableList4',
    /** Specifies the table list 5 style. */
    TableList5 = 'TableList5',
    /** Specifies the table list 6 style. */
    TableList6 = 'TableList6',
    /** Specifies the table list 7 style. */
    TableList7 = 'TableList7',
    /** Specifies the table list 8 style. */
    TableList8 = 'TableList8',
    /** Specifies the table professional style. */
    TableProfessional = 'TableProfessional',
    /** Specifies the table simple 1 style. */
    TableSimple1 = 'TableSimple1',
    /** Specifies the table simple 2 style. */
    TableSimple2 = 'TableSimple2',
    /** Specifies the table simple 3 style. */
    TableSimple3 = 'TableSimple3',
    /** Specifies the table subtle 1 style. */
    TableSubtle1 = 'TableSubtle1',
    /** Specifies the table subtle 2 style. */
    TableSubtle2 = 'TableSubtle2',
    /** Specifies the table theme style. */
    TableTheme = 'TableTheme',
    /** Specifies the table web 1 style. */
    TableWeb1 = 'TableWeb1',
    /** Specifies the table web 2 style. */
    TableWeb2 = 'TableWeb2',
    /** Specifies the table web 3 style. */
    TableWeb3 = 'TableWeb3'
}

// ---------------------------------------------------------------------------
// The catalog (built once, frozen)
// ---------------------------------------------------------------------------
/**
 * Deep-freeze a template and every nested payload object so catalog entries
 * are fully immutable (spec §7). Formatted payloads are plain data; the
 * `wmlElement` table payloads are frozen shallowly (element trees are
 * structurally immutable by construction and cloned on instantiation).
 *
 * @param {BuiltinStyleTemplate} template - Specifies the template.
 * @returns {BuiltinStyleTemplate} Returns the result.
 */
function deepFreezeTemplate(template: BuiltinStyleTemplate): BuiltinStyleTemplate {
    const queue: unknown[] = [template];
    while (queue.length > 0) {
        const value: unknown = queue.pop();
        if (value === null || value === undefined || typeof value !== 'object' || Object.isFrozen(value)) {
            continue;
        }
        Object.freeze(value);
        // TS 3.3 / ES5 parity: avoid Object.values.
        const record: Record<string, unknown> = value as Record<string, unknown>;
        for (const key in record) {
            if (!Object.prototype.hasOwnProperty.call(record, key)) {
                continue;
            }
            const child: unknown = ownGet(record, key);
            if (child !== null && typeof child === 'object') {
                queue.push(child);
            }
        }
    }
    return template;
}
const RAW_TEMPLATES: ReadonlyArray<BuiltinStyleTemplate> = ([
    // -- DocIO paragraph / character / numbering styles ---------------------
    {
        styleId: 'Normal',
        displayName: 'Normal',
        type: 'paragraph',
        isDefault: true,
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Times New Roman', hAnsiFont: 'Times New Roman', eastAsiaFont: 'Times New Roman', fontSize: 12, fontSizeCs: 12, lang: { val: 'en-US', eastAsia: 'zh-TW', bidi: 'ar-SA' } }
    },
    {
        styleId: 'DefaultParagraphFont',
        displayName: 'Default Paragraph Font',
        type: 'character',
        isDefault: true,
        isSemiHidden: true,
        unhideWhenUsed: true
    },
    {
        styleId: 'Heading1',
        displayName: 'Heading 1',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, keepNext: true, spacing: { before: 12, after: 3 }, outlineLevel: 0 },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Arial', hAnsiFont: 'Arial', csFont: 'Arial', bold: true, boldCs: true, kerning: 16, fontSize: 16, fontSizeCs: 16 }
    },
    {
        styleId: 'Heading2',
        displayName: 'Heading 2',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, keepNext: true, spacing: { before: 12, after: 3 }, outlineLevel: 1 },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Arial', hAnsiFont: 'Arial', csFont: 'Arial', bold: true, boldCs: true, italic: true, italicCs: true, fontSize: 14, fontSizeCs: 14 }
    },
    {
        styleId: 'Heading3',
        displayName: 'Heading 3',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, keepNext: true, spacing: { before: 12, after: 3 }, outlineLevel: 2 },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Arial', hAnsiFont: 'Arial', csFont: 'Arial', bold: true, boldCs: true, fontSize: 13, fontSizeCs: 13 }
    },
    {
        styleId: 'Heading4',
        displayName: 'Heading 4',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, keepNext: true, spacing: { before: 12, after: 3 }, outlineLevel: 3 },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, bold: true, boldCs: true, fontSize: 14, fontSizeCs: 14 }
    },
    {
        styleId: 'Heading5',
        displayName: 'Heading 5',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { before: 12, after: 3 }, outlineLevel: 4 },
        characterFormatting: {
            ...EMPTY_MODELED_RUN_PROPERTIES, bold: true, boldCs: true, italic: true, italicCs: true, fontSize: 13, fontSizeCs: 13
        }
    },
    {
        styleId: 'Heading6',
        displayName: 'Heading 6',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { before: 12, after: 3 }, outlineLevel: 5 },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, bold: true, boldCs: true, fontSize: 11, fontSizeCs: 11 }
    },
    {
        styleId: 'Heading7',
        displayName: 'Heading 7',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { before: 12, after: 3 }, outlineLevel: 6 }
    },
    {
        styleId: 'Heading8',
        displayName: 'Heading 8',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { before: 12, after: 3 }, outlineLevel: 7 },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, italic: true, italicCs: true }
    },
    {
        styleId: 'Heading9',
        displayName: 'Heading 9',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { before: 12, after: 3 }, outlineLevel: 8 },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Arial', hAnsiFont: 'Arial', csFont: 'Arial', fontSize: 11, fontSizeCs: 11 }
    },
    {
        styleId: 'Index1',
        displayName: 'Index 1',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 12, hanging: 12 } }
    },
    {
        styleId: 'Index2',
        displayName: 'Index 2',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 24, hanging: 12 } }
    },
    {
        styleId: 'Index3',
        displayName: 'Index 3',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 36, hanging: 12 } }
    },
    {
        styleId: 'Index4',
        displayName: 'Index 4',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 48, hanging: 12 } }
    },
    {
        styleId: 'Index5',
        displayName: 'Index 5',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 60, hanging: 12 } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, lang: { val: 'en-US', eastAsia: undefined, bidi: undefined } }
    },
    {
        styleId: 'Index6',
        displayName: 'Index 6',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 72, hanging: 12 } }
    },
    {
        styleId: 'Index7',
        displayName: 'Index 7',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 84, hanging: 12 } }
    },
    {
        styleId: 'Index8',
        displayName: 'Index 8',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 96, hanging: 12 } }
    },
    {
        styleId: 'Index9',
        displayName: 'Index 9',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 108, hanging: 12 } }
    },
    {
        styleId: 'TOC1',
        displayName: 'TOC 1',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, lang: { val: 'en-US', eastAsia: undefined, bidi: undefined } }
    },
    {
        styleId: 'TOC2',
        displayName: 'TOC 2',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 12 } }
    },
    {
        styleId: 'TOC3',
        displayName: 'TOC 3',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 24 } }
    },
    {
        styleId: 'TOC4',
        displayName: 'TOC 4',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 36 } }
    },
    {
        styleId: 'TOC5',
        displayName: 'TOC 5',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 48 } }
    },
    {
        styleId: 'TOC6',
        displayName: 'TOC 6',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 60 } }
    },
    {
        styleId: 'TOC7',
        displayName: 'TOC 7',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 72 } }
    },
    {
        styleId: 'TOC8',
        displayName: 'TOC 8',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 84 } }
    },
    {
        styleId: 'TOC9',
        displayName: 'TOC 9',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 96 } }
    },
    {
        styleId: 'NormalIndent',
        displayName: 'Normal Indent',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 35.4 } }
    },
    {
        styleId: 'FootnoteText',
        displayName: 'Footnote Text',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, fontSize: 10, fontSizeCs: 10 }
    },
    {
        styleId: 'CommentText',
        displayName: 'Comment Text',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, fontSize: 10, fontSizeCs: 10 }
    },
    {
        styleId: 'Header',
        displayName: 'Header',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, tabs: [
            { val: 'center', position: 249.3 },
            { val: 'right', position: 498.65 }
        ], spacing: { } }
    },
    {
        styleId: 'Footer',
        displayName: 'Footer',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, tabs: [
            { val: 'center', position: 249.3 },
            { val: 'right', position: 498.65 }
        ], spacing: { } }
    },
    {
        styleId: 'IndexHeading',
        displayName: 'Index Heading',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Arial', hAnsiFont: 'Arial', csFont: 'Arial', bold: true, boldCs: true }
    },
    {
        styleId: 'Caption',
        displayName: 'Caption',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, bold: true, boldCs: true, fontSize: 10, fontSizeCs: 10 }
    },
    {
        styleId: 'TableofFigures',
        displayName: 'Table of Figures',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'FootnoteReference',
        displayName: 'Footnote Reference',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, vertAlign: 'superscript' }
    },
    {
        styleId: 'CommentReference',
        displayName: 'Comment Reference',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, fontSize: 8, fontSizeCs: 8 }
    },
    {
        styleId: 'LineNumber',
        displayName: 'Line Number',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true
    },
    {
        styleId: 'PageNumber',
        displayName: 'Page Number',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true
    },
    {
        styleId: 'EndnoteReference',
        displayName: 'Endnote Reference',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, vertAlign: 'superscript' }
    },
    {
        styleId: 'EndnoteText',
        displayName: 'Endnote Text',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, fontSize: 10, fontSizeCs: 10 }
    },
    {
        styleId: 'TableofAuthorities',
        displayName: 'Table of Authorities',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 12, hanging: 12 } }
    },
    {
        styleId: 'MacroText',
        displayName: 'Macro Text',
        type: 'paragraph',
        isCustomStyle: true,
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, tabs: [
            { val: 'left', position: 24 },
            { val: 'left', position: 48 },
            { val: 'left', position: 72 },
            { val: 'left', position: 96 },
            { val: 'left', position: 120 },
            { val: 'left', position: 144 },
            { val: 'left', position: 168 },
            { val: 'left', position: 192 },
            { val: 'left', position: 216 }
        ], spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Courier New', hAnsiFont: 'Courier New', csFont: 'Courier New', lang: { val: 'uk-UA', eastAsia: 'uk-UA', bidi: 'ar-SA' } }
    },
    {
        styleId: 'TOAHeading',
        displayName: 'TOA Heading',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { before: 6 } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Arial', hAnsiFont: 'Arial', csFont: 'Arial', bold: true, boldCs: true }
    },
    {
        styleId: 'List',
        displayName: 'List',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 14.15, hanging: 14.15 } }
    },
    {
        styleId: 'ListBullet',
        displayName: 'List Bullet',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'ListNumber',
        displayName: 'List Number',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'List2',
        displayName: 'List 2',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 28.3, hanging: 14.15 } }
    },
    {
        styleId: 'List3',
        displayName: 'List 3',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 42.45, hanging: 14.15 } }
    },
    {
        styleId: 'List4',
        displayName: 'List 4',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 56.6, hanging: 14.15 } }
    },
    {
        styleId: 'List5',
        displayName: 'List 5',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 70.75, hanging: 14.15 } }
    },
    {
        styleId: 'ListBullet2',
        displayName: 'List Bullet 2',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'ListBullet3',
        displayName: 'List Bullet 3',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'ListBullet4',
        displayName: 'List Bullet 4',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'ListBullet5',
        displayName: 'List Bullet 5',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'ListNumber2',
        displayName: 'List Number 2',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'ListNumber3',
        displayName: 'List Number 3',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'ListNumber4',
        displayName: 'List Number 4',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'ListNumber5',
        displayName: 'List Number 5',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'Title',
        displayName: 'Title',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { before: 12, after: 3 }, alignment: 'center', outlineLevel: 0 },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Arial', hAnsiFont: 'Arial', csFont: 'Arial', bold: true, boldCs: true, kerning: 14, fontSize: 16, fontSizeCs: 16 }
    },
    {
        styleId: 'Closing',
        displayName: 'Closing',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 212.6 } }
    },
    {
        styleId: 'Signature',
        displayName: 'Signature',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { left: 212.6 } }
    },
    {
        styleId: 'BodyText',
        displayName: 'Body Text',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6 } }
    },
    {
        styleId: 'BodyTextIndent',
        displayName: 'Body Text Indent',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6 }, indentation: { left: 14.15 } }
    },
    {
        styleId: 'ListContinue',
        displayName: 'List Continue',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6 }, indentation: { left: 14.15 } }
    },
    {
        styleId: 'ListContinue2',
        displayName: 'List Continue 2',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6 }, indentation: { left: 28.3 } }
    },
    {
        styleId: 'ListContinue3',
        displayName: 'List Continue 3',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6 }, indentation: { left: 42.45 } }
    },
    {
        styleId: 'ListContinue4',
        displayName: 'List Continue 4',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6 }, indentation: { left: 56.6 } }
    },
    {
        styleId: 'ListContinue5',
        displayName: 'List Continue 5',
        type: 'paragraph',
        basedOn: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6 }, indentation: { left: 70.75 } }
    },
    {
        styleId: 'MessageHeader',
        displayName: 'Message Header',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, borders: { top: { val: 'single', color: 'auto', size: 6, space: 1 }, left: { val: 'single', color: 'auto', size: 6, space: 1 }, bottom: { val: 'single', color: 'auto', size: 6, space: 1 }, right: { val: 'single', color: 'auto', size: 6, space: 1 } }, shading: { val: 'pct20', color: 'auto', fill: 'auto' }, spacing: { }, indentation: { left: 56.7, hanging: 56.7 } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Arial', hAnsiFont: 'Arial', csFont: 'Arial' }
    },
    {
        styleId: 'Subtitle',
        displayName: 'Subtitle',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 3 }, alignment: 'center', outlineLevel: 1 },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Arial', hAnsiFont: 'Arial', csFont: 'Arial' }
    },
    {
        styleId: 'Salutation',
        displayName: 'Salutation',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'Date',
        displayName: 'Date',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'BodyTextFirstIndent',
        displayName: 'Body Text First Indent',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { firstLine: 10.5 } }
    },
    {
        styleId: 'BodyTextFirstIndent2',
        displayName: 'Body Text First Indent 2',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { }, indentation: { firstLine: 10.5 } }
    },
    {
        styleId: 'NoteHeading',
        displayName: 'Note Heading',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'BodyText2',
        displayName: 'Body Text 2',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6, lineSpacing: 24, lineRule: 'auto' } }
    },
    {
        styleId: 'BodyText3',
        displayName: 'Body Text 3',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6 } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, fontSize: 8, fontSizeCs: 8 }
    },
    {
        styleId: 'BodyTextIndent2',
        displayName: 'Body Text Indent 2',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6, lineSpacing: 24, lineRule: 'auto' }, indentation: { left: 14.15 } }
    },
    {
        styleId: 'BodyTextIndent3',
        displayName: 'Body Text Indent 3',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6 }, indentation: { left: 14.15 } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, fontSize: 8, fontSizeCs: 8 }
    },
    {
        styleId: 'BlockText',
        displayName: 'Block Text',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: 6 }, indentation: { left: 72, right: 72 } }
    },
    {
        styleId: 'Hyperlink',
        displayName: 'Hyperlink',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, color: '0000FF', underline: { kind: 'single', color: undefined } }
    },
    {
        styleId: 'FollowedHyperlink',
        displayName: 'FollowedHyperlink',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, color: '800080', underline: { kind: 'single', color: undefined } }
    },
    {
        styleId: 'Strong',
        displayName: 'Strong',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, bold: true, boldCs: true }
    },
    {
        styleId: 'Emphasis',
        displayName: 'Emphasis',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, italic: true, italicCs: true }
    },
    {
        styleId: 'DocumentMap',
        displayName: 'Document Map',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, shading: { val: 'clear', color: 'auto', fill: '000080' }, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Tahoma', hAnsiFont: 'Tahoma', csFont: 'Tahoma', fontSize: 10, fontSizeCs: 10 }
    },
    {
        styleId: 'PlainText',
        displayName: 'Plain Text',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Courier New', hAnsiFont: 'Courier New', csFont: 'Courier New', fontSize: 10, fontSizeCs: 10 }
    },
    {
        styleId: 'E-mailSignature',
        displayName: 'E-mail Signature',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } }
    },
    {
        styleId: 'Normal(Web)',
        displayName: 'Normal (Web)',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, fontSize: 12 }
    },
    {
        styleId: 'HTMLAcronym',
        displayName: 'HTML Acronym',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true
    },
    {
        styleId: 'HTMLAddress',
        displayName: 'HTML Address',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, italic: true, italicCs: true }
    },
    {
        styleId: 'HTMLCite',
        displayName: 'HTML Cite',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, italic: true, italicCs: true }
    },
    {
        styleId: 'HTMLCode',
        displayName: 'HTML Code',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Courier New', hAnsiFont: 'Courier New', csFont: 'Courier New', fontSize: 10, fontSizeCs: 10 }
    },
    {
        styleId: 'HTMLDefinition',
        displayName: 'HTML Definition',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, italic: true, italicCs: true }
    },
    {
        styleId: 'HTMLKeyboard',
        displayName: 'HTML Keyboard',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Courier New', hAnsiFont: 'Courier New', csFont: 'Courier New', fontSize: 10, fontSizeCs: 10 }
    },
    {
        styleId: 'HTMLPreformatted',
        displayName: 'HTML Preformatted',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Courier New', hAnsiFont: 'Courier New', csFont: 'Courier New', fontSize: 10, fontSizeCs: 10 }
    },
    {
        styleId: 'HTMLSample',
        displayName: 'HTML Sample',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Courier New', hAnsiFont: 'Courier New', csFont: 'Courier New' }
    },
    {
        styleId: 'HTMLTypewriter',
        displayName: 'HTML Typewriter',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Courier New', hAnsiFont: 'Courier New', csFont: 'Courier New', fontSize: 10, fontSizeCs: 10 }
    },
    {
        styleId: 'HTMLVariable',
        displayName: 'HTML Variable',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, italic: true, italicCs: true }
    },
    {
        styleId: 'CommentSubject',
        displayName: 'Comment Subject',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, bold: true, boldCs: true }
    },
    {
        styleId: 'BalloonText',
        displayName: 'Balloon Text',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { } },
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, asciiFont: 'Tahoma', hAnsiFont: 'Tahoma', csFont: 'Tahoma', fontSize: 8, fontSizeCs: 8 }
    },
    {
        styleId: 'NoList',
        displayName: 'No List',
        type: 'numbering',
        isDefault: true,
        uiPriority: 99,
        isSemiHidden: true,
        unhideWhenUsed: true
    },
    // -- Catalog styles outside the DocIO output ----------------------------
    {
        styleId: 'NoSpacing',
        displayName: 'No Spacing',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        uiPriority: 1,
        isQuickFormat: true,
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, spacing: { after: (0), lineSpacing: (12), lineRule: 'auto' } }
    },
    {
        styleId: 'Quote',
        displayName: 'Quote',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        uiPriority: 29,
        isQuickFormat: true,
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, indentation: { left: (18), right: (18) } },
        characterFormatting: {
            ...EMPTY_MODELED_RUN_PROPERTIES,
            color: '595959',
            italic: true,
            italicCs: true
        }
    },
    {
        styleId: 'IntenseQuote',
        displayName: 'Intense Quote',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        uiPriority: 30,
        isQuickFormat: true,
        paragraphFormatting: { ...EMPTY_MODELED_PARAGRAPH_PROPERTIES, indentation: { left: (18), right: (18) } },
        characterFormatting: {
            ...EMPTY_MODELED_RUN_PROPERTIES,
            color: '595959',
            italic: true,
            italicCs: true
        }
    },
    {
        styleId: 'ListParagraph',
        displayName: 'List Paragraph',
        type: 'paragraph',
        basedOn: 'Normal',
        next: 'Normal',
        uiPriority: 34,
        isQuickFormat: true,
        paragraphFormatting: {
            ...EMPTY_MODELED_PARAGRAPH_PROPERTIES,
            contextualSpacing: true,
            indentation: { left: (18), hanging: (18) }
        }
    },
    {
        styleId: 'TOCHeading',
        displayName: 'TOC Heading',
        type: 'paragraph',
        basedOn: 'Heading1',
        next: 'Normal',
        uiPriority: 39,
        isSemiHidden: true,
        unhideWhenUsed: true,
        isQuickFormat: true
    },
    {
        styleId: 'IntenseEmphasis',
        displayName: 'Intense Emphasis',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        uiPriority: 99,
        isSemiHidden: true,
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, color: '0070C0' }
    },
    {
        styleId: 'SubtleEmphasis',
        displayName: 'Subtle Emphasis',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        uiPriority: 99,
        isSemiHidden: true,
        unhideWhenUsed: true,
        characterFormatting: { ...EMPTY_MODELED_RUN_PROPERTIES, color: '0070C0' }
    },
    {
        styleId: 'BookTitle',
        displayName: 'Book Title',
        type: 'character',
        basedOn: 'DefaultParagraphFont',
        uiPriority: 99,
        isSemiHidden: true,
        unhideWhenUsed: true,
        characterFormatting: {
            ...EMPTY_MODELED_RUN_PROPERTIES,
            asciiFont: 'Times New Roman',
            hAnsiFont: 'Times New Roman',
            eastAsiaFont: 'Times New Roman',
            csFont: 'Times New Roman',
            fontSize: (20),
            fontSizeCs: (20),
            kerning: (10),
            italic: true,
            italicCs: true
        }
    }
] as BuiltinStyleTemplate[]).concat(TABLE_STYLE_RECORDS.map(tableStyleTemplate));
const TEMPLATES: ReadonlyArray<BuiltinStyleTemplate> = Object.freeze(RAW_TEMPLATES.map(deepFreezeTemplate));
/**
 * The catalog: canonical ID → template. Built once at module load; entries
 * are frozen and shared immutably.
 */
const CATALOG: ReadonlyMap<string, BuiltinStyleTemplate> = new Map(
    TEMPLATES.map((template: BuiltinStyleTemplate): [string, BuiltinStyleTemplate] => [template.styleId, template])
);
/** Display-name lookup index (normalized). */
const CATALOG_BY_NAME: ReadonlyMap<string, BuiltinStyleTemplate> = new Map(
    TEMPLATES.map((template: BuiltinStyleTemplate): [string, BuiltinStyleTemplate] => [normalizeStyleName(template.displayName), template])
);
// ---------------------------------------------------------------------------
// Lookup API (internal — consumed by the resolver)
// ---------------------------------------------------------------------------
/**
 * Look up a template by canonical style ID.
 *
 * @param {string} styleId - The style id.
 * @returns {BuiltinStyleTemplate | undefined} The result.
 * @private
 */
export function getBuiltinStyleTemplate(styleId: string): BuiltinStyleTemplate | undefined {
    return CATALOG.get(styleId);
}
/**
 * Look up a template by display name (normalization applied).
 *
 * @param {string} name - The name.
 * @returns {BuiltinStyleTemplate | undefined} The result.
 * @private
 */
export function getBuiltinStyleTemplateByDisplayName(name: string): BuiltinStyleTemplate | undefined {
    return CATALOG_BY_NAME.get(normalizeStyleName(name));
}
/**
 * Canonical ID for any known built-in form: canonical ID itself, or the
 * canonical ID whose display name matches (normalized). `undefined` for
 * unknown values — no best-effort guessing.
 *
 * @param {string} nameOrId - The name or id.
 * @returns {string | undefined} The result.
 * @private
 */
export function canonicalBuiltinStyleId(nameOrId: string): string | undefined {
    let ts331: any;
    const direct: BuiltinStyleTemplate = CATALOG.get(nameOrId);
    if (direct !== undefined) {
        return direct.styleId;
    }
    return ((ts331 = CATALOG_BY_NAME.get(normalizeStyleName(nameOrId))), ts331 == null ? undefined : ts331.styleId);
}
/**
 * Frozen snapshot for tests and tooling.
 *
 * @returns {ReadonlyArray<BuiltinStyleTemplate>} The result.
 * @private
 */
export function listBuiltinStyleTemplates(): ReadonlyArray<BuiltinStyleTemplate> {
    return TEMPLATES;
}
// ---------------------------------------------------------------------------
// Instantiation (deep clone into a document-owned DocxStyle)
// ---------------------------------------------------------------------------
function cloneCharacterFormatting(formatting: ModeledRunProperties | undefined): ModeledRunProperties | undefined {
    if (formatting === undefined) {
        return undefined;
    }
    return {
        ...formatting,
        ...(formatting.underline !== undefined
            ? { underline: { ...formatting.underline } }
            : {}),
        ...(formatting.lang !== undefined ? { lang: { ...formatting.lang } } : {})
    };
}
function cloneParagraphFormatting(formatting: ModeledParagraphProperties | undefined): ModeledParagraphProperties | undefined {
    if (formatting === undefined) {
        return undefined;
    }
    return {
        ...formatting,
        ...(formatting.spacing !== undefined ? { spacing: { ...formatting.spacing } } : {}),
        ...(formatting.indentation !== undefined
            ? { indentation: { ...formatting.indentation } }
            : {}),
        ...(formatting.tabs !== undefined
            ? { tabs: formatting.tabs.map((tab: { val: string; position: number; leader?: string }) => ({ ...tab })) }
            : {}),
        ...(formatting.borders !== undefined
            ? {
                borders: {
                    ...(formatting.borders.top !== undefined ? { top: { ...formatting.borders.top } } : {}),
                    ...(formatting.borders.left !== undefined ? { left: { ...formatting.borders.left } } : {}),
                    ...(formatting.borders.bottom !== undefined ? { bottom: { ...formatting.borders.bottom } } : {}),
                    ...(formatting.borders.right !== undefined ? { right: { ...formatting.borders.right } } : {})
                }
            }
            : {}),
        ...(formatting.shading !== undefined ? { shading: { ...formatting.shading } } : {})
    };
}
function cloneOpenXmlChildren(children: ReadonlyArray<OpenXmlElement> | undefined): OpenXmlElement[] | undefined {
    if (children === undefined) {
        return undefined;
    }
    return children.map((child: OpenXmlElement) => cloneOpenXmlElement(child));
}
function cloneOpenXmlElement(element: OpenXmlElement): OpenXmlElement {
    return {
        ...element,
        attributes: element.attributes.map((attribute: OpenXmlAttribute) => ({ ...attribute })),
        namespaceDeclarations: element.namespaceDeclarations.map((nd: NamespaceDeclaration) => ({ ...nd })),
        children: element.children.map((child: OpenXmlChild) => child.kind === 'element' ? cloneOpenXmlElement(child) : { ...child })
    };
}
/**
 * Instantiate a catalog template as a document-owned `DocxStyle`: deep-clones
 * the shell fields and every nested formatting object into typed `wmlElement`
 * children (via the modeled payload serializers), sharing nothing with the
 * template, the catalog, or any other instantiation.
 *
 * Dependency styles (`basedOn`/`next`/`link`) are referenced by canonical ID
 * and resolved by the resolver, not here.
 *
 * @param {BuiltinStyleTemplate} template - The template.
 * @returns {DocxStyle} The result.
 * @private
 */
export function instantiateBuiltinStyle(template: BuiltinStyleTemplate): DocxStyle {
    const children: OpenXmlElement[] = [
        wmlElement('name', { attributes: [wmlAttr('val', template.displayName)] })
    ];
    if (template.basedOn !== undefined) {
        children.push(wmlElement('basedOn', { attributes: [wmlAttr('val', template.basedOn)] }));
    }
    if (template.next !== undefined) {
        children.push(wmlElement('next', { attributes: [wmlAttr('val', template.next)] }));
    }
    if (template.link !== undefined) {
        children.push(wmlElement('link', { attributes: [wmlAttr('val', template.link)] }));
    }
    if (template.uiPriority !== undefined) {
        children.push(wmlElement('uiPriority', { attributes: [wmlAttr('val', String(template.uiPriority))] }));
    }
    if (template.isSemiHidden !== undefined && template.isSemiHidden) {
        children.push(wmlElement('semiHidden'));
    }
    if (template.unhideWhenUsed !== undefined && template.unhideWhenUsed) {
        children.push(wmlElement('unhideWhenUsed'));
    }
    if (template.isQuickFormat !== undefined && template.isQuickFormat) {
        children.push(wmlElement('qFormat'));
    }
    const tableFormatting: OpenXmlElement[] = cloneOpenXmlChildren(template.tableFormatting);
    if (tableFormatting !== undefined) {
        children.push(...tableFormatting);
    }
    const paragraphFormatting: ModeledParagraphProperties = cloneParagraphFormatting(template.paragraphFormatting);
    const pPr: OpenXmlElement = paragraphFormatting === undefined
        ? undefined
        : serializeModeledParagraphProperties(paragraphFormatting);
    if (pPr !== undefined) {
        children.push(pPr);
    }
    const characterFormatting: ModeledRunProperties = cloneCharacterFormatting(template.characterFormatting);
    const rPr: OpenXmlElement = characterFormatting === undefined
        ? undefined
        : serializeModeledRunProperties(characterFormatting);
    if (rPr !== undefined) {
        children.push(rPr);
    }
    return new DocxStyle(template.styleId, template.type, template.isDefault,
                         template.isCustomStyle, children);
}
