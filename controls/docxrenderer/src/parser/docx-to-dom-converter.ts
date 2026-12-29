/* eslint-disable */
import { Table, TableRow, TableCell, Tab, ConditionalFormattingType, BreakType, Style, RevisionType, StyleCollection, CharacterFormat, Color, colorToHexWire,
    UnderlineStyle, SubSuperScript, TableRowHeightRule, TabJustification, TabLeader, BodyItem, Paragraph, themeFor, customXmlDatastore,
    fontSubstitutionTableFor, stylesFor, settingsFor, backgroundFor, numberingFor, NumberingLevel, ListLevel, ListStyle, ListType,
    FollowCharacterType as DocxFollowCharacterType, NumberingInstance, CommentRangeStart, CommentRangeEnd, EditableRangeStart,
    EditableRangeEnd, RunTrackChange, Footnote as DocxFootnote, Comment as DocxComment, FormField, CheckBoxFormField, DropDownFormField,
    TextFormField, TextFormFieldType, TextFormat, CheckBoxSizeType, BlockContentControl, InlineContentControl, ContentControl,
    ContentControlType as DocxContentControlType, Field, FieldMark, FieldMarkType, Hyperlink, hyperlinkTarget, BookmarkStart,
    BookmarkEnd, Picture, Chart, AbsoluteTab, AbsoluteTabAlignment, AbsoluteTabRelation, DrawingShape, GroupShape, isGroupShape,
    parseVmlPict, AlternateChunk, OleObject, Paddings, ImagesCatalog, CharacterFormatKey, featureId, sniffImageFormat, contentTypeForImageFormat, localeIdFromBcp47, LocaleIDs, applySchemeColorMods, ResolvedShapeThemeStyle} from '@syncfusion/ej2-docx';
import { DocxConversionError } from './docx-types';
import { LineStyle, TextureStyle, WidthType, TableAlignment, CellVerticalAlignment, HorizontalAlignment, VerticalAlignment, VerticalOrigin, 
    HorizontalOrigin, LineDashing, FillType, TextWrappingStyle, TextWrappingType, LineFormatType, ListLevelPattern, ListNumberAlignment,
    FollowCharacterType, StyleType, HeightType, RevisionType as EditorRevisionType, ContentControlType, AutoShapeType } from '../base/types';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { Dictionary } from '../base/dictionary';
import { DocxRenderer } from '../docx-renderer';
import { BodyWidget, ParagraphWidget, LineWidget, ImageElementBox, TextElementBox, TabElementBox, BreakElementBox, ElementBox, Widget,
    HeaderFooterWidget, HeaderFooters, ShapeBase, ShapeElementBox, GroupShapeElementBox, TextFrame, LineFormat, FillFormat, ChartElementBox,
    ChartTitleArea, ChartDataFormat, ChartCategoryAxis, ChartCategory, ChartData, ChartSeries, ChartDataLabels, ChartSeriesFormat,
    ChartTrendLines, TableWidget, TableRowWidget, TableCellWidget, TablePosition, FieldElementBox, FieldTextElementBox, BookmarkElementBox,
    FormField as WFormField, TextFormField as WTextFormField, CheckBoxFormField as WCheckBoxFormField, DropDownFormField as WDropDownFormField,
    CommentCharacterElementBox, CommentElementBox, EditRangeStartElementBox, EditRangeEndElementBox, Footnote, FootnoteElementBox,
    FootnoteEndnoteMarkerElementBox, BlockWidget, ContentControl as WContentControl, ContentControlProperties as WContentControlProperties,
    ContentControlListItems, CheckBoxState, XmlMapping, CustomXmlPart } from '../page';
import { ChartComponent } from '@syncfusion/ej2-office-chart';
import { WRowFormat } from '../format/row-format';
import { WCellFormat } from '../format/cell-format';
import { WTableFormat } from '../format/table-format';
import { WBorders } from '../format/borders';
import { WBorder } from '../format/border';
import { WShading } from '../format/shading';
import { WCharacterFormat } from '../format/character-format';
import { WParagraphFormat, WTabStop } from '../format/paragraph-format';
import { WListFormat } from '../format/list-format';
import { DocxRevision, RevisionHelperMethods } from '../helper/revision-helper-methods';
import { WList } from '../list/list';
import { WAbstractList } from '../list/abstract-list';
import { WListLevel } from '../list/list-level';
import { WLevelOverride } from '../list/level-override';
import { WSectionFormat, WColumnFormat } from '../format/section-format';
import { FootEndNoteNumberFormat, FootnoteRestartIndex, ProtectionType, FootnoteType, CompatibilityMode } from '../base/types';
import { FontSchemeStruct, MajorMinorFontScheme } from '../themes/index';
import { WCharacterStyle, WParagraphStyle, WTableStyle, WStyle, WStyles } from '../format/style';
import { LayoutHelperMethods } from '../helper/layout-helper-methods';
import { characterFormatProperty, paragraphFormatProperty, nameProperty, typeProperty, boldProperty, italicProperty, underlineProperty, strikethroughProperty,
    baselineAlignmentProperty, highlightColorProperty, fontSizeProperty, fontColorProperty, fontFamilyProperty, fontHintTypeProperty, allCapsProperty, textAlignmentProperty,
    leftIndentProperty, rightIndentProperty, firstLineIndentProperty, beforeSpacingProperty, afterSpacingProperty, lineSpacingProperty,
    lineSpacingTypeProperty, keepWithNextProperty, keepLinesTogetherProperty, widowControlProperty, outlineLevelProperty,
    underlineColorProperty, characterSpacingProperty, scalingProperty, kernProperty, isKernFontProperty,
    ligatureProperty, boldBidiProperty, italicBidiProperty, fontSizeBidiProperty, fontFamilyBidiProperty, complexScriptProperty, bidiProperty,
    contextualSpacingProperty, spaceBeforeAutoProperty, spaceAfterAutoProperty, tabsProperty, bordersProperty,
    positionProperty, deletePositionProperty, tabJustificationProperty, tabLeaderProperty,
    colorProperty, heightProperty, hiddenProperty, specVanishProperty, localeIdProperty, localeIdBidiProperty, localeIdFarEastProperty,
    fontFamilyAsciiProperty, fontFamilyFarEastProperty, fontFamilyNonFarEastProperty, gapWidthProperty, overlapProperty, firstSliceAngleProperty,
    holeSizeProperty, categoryTypeProperty, majorUnitProperty, isAutoMajorProperty, isAutoCrossProperty, crossesAtProperty, isMaxCrossProperty, tickLabelPositionProperty, isLegendKeyProperty,
    isBubbleSizeProperty, isLeaderLinesProperty, seriesFormatProperty, markerStyleProperty, markerColorProperty, markerSizeProperty,
    trendLinesProperty, forwardProperty, backwardProperty, interceptProperty, errorBarProperty, directionProperty, endStyleProperty,
    numberValueProperty, isDisplayEquationProperty, isDisplayRSquaredProperty, hasMajorGridLinesProperty, hasMinorGridLinesProperty,
    minimumValueProperty, maximumValueProperty, majorTickMarkProperty, minorTickMarkProperty, isValueProperty, isCategoryNameProperty,
    isSeriesNameProperty, isPercentageProperty, dataLabelProperty, sizeProperty, fillProperty,
    lineProperty, dataPointsProperty, chartDataTableProperty,
    showSeriesKeysProperty, hasHorizontalBorderProperty, hasVerticalBorderProperty, hasBordersProperty, idProperty,
    chartTypeProperty, chartTitleProperty, chartTitleAreaProperty, chartAreaProperty, plotAreaProperty, chartLegendProperty, chartPrimaryCategoryAxisProperty,
    chartPrimaryValueAxisProperty, chartCategoryProperty, chartSeriesProperty, chartDataProperty, categoryXNameProperty, seriesNameProperty,
    yValueProperty, fontNameProperty, dataFormatProperty, layoutProperty, layoutXProperty, layoutYProperty, foreColorProperty,
    rgbProperty, positionProperty as legendPositionProperty, widthProperty, numberFormatProperty } from '../base/keywords';

type ParagraphFormat = any;
type DocxDocument = any;

/**
 * Converts an EJ2-Docx `WordDocument` into SFDT, the JSON format consumed by `SfdtReader`.
 *
 * Architecture:
 * The structure intentionally mirrors `SfdtReader`: each `parseXxx` method here reads one
 * EJ2-Docx object and produces the SFDT node that the same-named `SfdtReader.parseXxx` consumes.
 * Keys are taken from `base/keywords` so both sides stay in sync.
 *
 * Defensive Programming:
 * Uses duck-typing (property presence checks) instead of instanceof to handle API version
 * mismatches. Provides sensible defaults for missing or optional properties.
 *
 * Preservation (Future):
 * Currently converts known document structure (sections, paragraphs, tables). Future versions
 * will preserve unknown elements, attributes, namespaces, and extension lists per OOXML policy.
 *
 * Not yet converted: headers/footers, images, fields, hyperlinks, borders,
 * comments, revisions, drawing objects, charts, SmartArt, VML, custom XML, content controls.
 *
 * @remarks
 * This is a semantic converter, not a lossless serializer. Unknown OOXML is dropped
 * (but can be preserved in future versions by storing the raw XML and reapplying it).
 *
 * @public
 */
const PLACEHOLDER_IMAGE: string = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAOEAAADhCAMAAAAJbSJIAAAAgVBMVEX///8AAADgAADY2Njl5eVcXFxjY2NZWVl/f3+wsLCmpqb4+PiioqKpqam7u7vV1dX2uLj2wsLhFRXzpKT3vb30sbHhCwv74+P40dH+9vbkIyO2trbBwcHLy8tsbGycnJz529v4zMzrbGzlLS3qZmblNzfrdXXoRkbvi4vvgYHlHh7CZsBOAAADpUlEQVR4nO3da1faQBSF4ekAUQlUEFs14AXxVv7/D6yaQiZx5mSEYXF2ut+PNKzyyK5diYDmR9czx34AB49C/CjE759w3jvvWr15Tdgz3atXE54f++EcIArxoxA/CvGjED8K8aMQPwrxoxA/CvGLEeZ9jPJdhfk4GyCUjb3ECGE/Q6m/q3DwfudjP0ERZYN9hKdn2hvd3+0jHJz5/kBVuTk96bbQUEjhYR9ckiikUH8UUqg/CinUH4UU6o9CCvVHIYX6o5BC/VFIof4opFB/FFKoPwop1B+FFOqPQgrjyxfjVC38Lxk9tnAxGqZqdKtSOE4GHA5/fuNJpDCtcNHbv4VqYYqPLjgfUViPQgrjozA2CptRSGF8/59w+Wrt+rr1btNna1cPzg0wwuXavncxabnX7PfHYYXzlYARvlobQZyUR9mXm+1NMEK7SSLONgcVV9vb8IQXv4J3KSeKKlxXxNCzONkeYp8AV3p9UT1+P3FWHVAsq5thhGZSEb1DrSZq7dS5HUdoLiuBZ6jORG3tCwAkNJfCUJ2Jrqe1P0ESCkMNTdSACYNDDU7UoAkDQw1P1MAJvUMVJmrwhJ6hShM1gMIvQxUnahCFjaHKEzWQQneoxR95ogZTWBuqPFEDKnSHKk/UoArdoYoTNbDC5lBDEzW4QjMpYiZqgIXG/S76JhwHK5zVVipcnkIVuv/RW/HyFKhwYhuFr6NiCmdNoDBUSGFjovJQEYXuRN9ahwoorJ8uSZenPsMTNk+X2q6jwgm/ntHL11HhhL4zenmoYEL/Gb04VCxh6KKTNFQoYfiikzBUJKF00Sk8VCChfF00OFQcYdt10dBQYYRT5xn0n9G7Q0X8GfCzNNEyZ6iPgD/HlydaVg11DfhajJaJlm2HugIUrlomWrYZKuJKHz6vHhbSM/hROdRnxNe1meuXYvW0DB6+aflYrB7dlzDiCM3N1dVN6GDhMCDhjlHYjEIK46MwNgqbUUhhfJ/vA07wO8N1vw94ONo/3e/lTpVOYfc/UyG//ZmqW52fi/FuTNW3/lZ+eguF+qOQQv1RSKH+KKRQfxRSqD8KKdQfhRTqj0IK9UchhfqjkEL9UUih/iikUH8UUqg/CmXh6Hsv3jlK+wnvD/vgkrSHMMuyu1P9ZdmuwnycDQYn+svG3n9KEUKT9zHyf6+IEWJHIX4U4kchfhTiRyF+FOJHIX4U4kchfnVhijeZa6sunCf4ZdPamteEHY5C/CjEr/vCv0ec0g+AtS1QAAAAAElFTkSuQmCC';

/**
 * Image shown for an EMF or WMF picture, which a browser cannot draw. It matches the server's "image not available" picture:
 * a white area with a small framed red cross in the middle (the SVG is stretched to the picture size).
 */
const METAFILE_FALLBACK_IMAGE: string = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="202" height="144" viewBox="0 0 202 144" preserveAspectRatio="none">'
    + '<rect width="202" height="144" fill="#ffffff"/><rect x="54.5" y="30.5" width="79" height="54" fill="#f7f7f7" stroke="#2b2b2b" stroke-width="3"/>'
    + '<path d="M80 49 L108 66 M108 49 L80 66" stroke="#c8203c" stroke-width="5" fill="none"/></svg>');

/** Picture settings read from typed Picture properties when ej2-docx exposes them; each stays undefined until then. */
interface PictureRawProperties {
    wrapType?: string;
    distanceTop?: number;
    distanceBottom?: number;
    distanceLeft?: number;
    distanceRight?: number;
    isBelowText?: boolean;
    allowOverlap?: boolean;
    layoutInCell?: boolean;
    zOrder?: number;
    crop?: { top: number; bottom: number; left: number; right: number; imageWidth?: number; imageHeight?: number };
}

/** The parts of a table style that apply to the cells of a table, and the number of leading rows that take the first row format. */
interface TableStyleRegions {
    firstRow: boolean;
    lastRow: boolean;
    firstColumn: boolean;
    lastColumn: boolean;
    headerRowCount: number;
}

/** The merged text and paragraph format of the table style regions of a cell. */
interface TableStyleFormats {
    chain: any[];
    character: WCharacterFormat;
    paragraph: WParagraphFormat;
    /** The table style itself has paragraph formatting and no font size. */
    hasOnlyParagraphFormat: boolean;
}

/** The place of a cell in its table. */
interface TableCellPosition {
    row: number;
    column: number;
    rowCount: number;
    columnCount: number;
    regions: TableStyleRegions;
}

/** Values of the ej2-docx `CellFormatKey` and `RowFormatKey` enums, which the package does not export. */
const CELL_VERTICAL_ALIGNMENT_KEY: number = 2;
const CELL_SHADING_COLOR_KEY: number = 4;
const ROW_IS_HEADER_KEY: number = 107;

/** The border styles in the priority order of DocIO's `Border.GetStylePriority`, lowest first. */
const BORDER_STYLE_PRIORITY: LineStyle[] = ['Dot', 'DashLargeGap', 'Single', 'Thick', 'Double', 'DashDot', 'DashDotDot', 'Triple',
    'ThinThickSmallGap', 'ThickThinSmallGap', 'ThinThickThinSmallGap', 'ThinThickMediumGap', 'ThickThinMediumGap', 'ThinThickThinMediumGap',
    'ThinThickLargeGap', 'ThickThinLargeGap', 'ThinThickThinLargeGap', 'SingleWavy', 'DoubleWavy', 'DashSmallGap', 'DashDotStroked',
    'Emboss3D', 'Engrave3D', 'Outset', 'Inset'];

/** The text properties DocxImporting.CopyCharacterPropertiesFromTableStyle copies from a table style. */
const TABLE_STYLE_CHARACTER_PROPERTIES: string[] = ['fontSize', 'underline', 'fontFamily', 'fontFamilyAscii', 'fontFamilyFarEast',
    'fontFamilyNonFarEast', 'fontColor', 'bold', 'italic', 'boldBidi', 'italicBidi', 'fontSizeBidi', 'complexScript', 'hidden', 'specVanish',
    'kern', 'underlineColor'];

/** The document default text properties that `docDefaultsRunProperties` of ej2-docx does not give. */
const DEFAULT_CHARACTER_PROPERTIES: string[][] = [strikethroughProperty, highlightColorProperty, allCapsProperty, characterSpacingProperty,
    scalingProperty, hiddenProperty, specVanishProperty, complexScriptProperty, bidiProperty, ligatureProperty];

/** The paragraph properties DocxImporting.CopyParagraphPropertiesFromTableStyle copies from a table style. */
const TABLE_STYLE_PARAGRAPH_PROPERTIES: string[] = ['leftIndent', 'rightIndent', 'firstLineIndent', 'lineSpacing', 'beforeSpacing', 'afterSpacing',
    'spaceBeforeAuto', 'spaceAfterAuto', 'textAlignment', 'outlineLevel', 'bidi', 'keepWithNext', 'keepLinesTogether', 'widowControl',
    'contextualSpacing'];

/** The `w:nsid` (0x66866C89) of the definitions that DocIO never merges. */
const SHARED_NSID: number = 1720085641;
/** The line weight (points) of a VML shape that is stroked without a `strokeweight`. */
const VML_DEFAULT_LINE_WEIGHT: number = 0.75;
/** The fill colour of a VML shape with neither `filled` nor `fillcolor`. */
const VML_DEFAULT_FILL_COLOR: string = '#FFFFFF';
const EMU_PER_POINT: number = 12700;

/** The automatic colour: the server writes DocIO's empty colour as transparent black (HelperMethods.GetStringForColor). */
const AUTOMATIC_COLOR: string = '#00000000';
const float32: Float32Array = new Float32Array(1);
/**
 * Rounds a number to the nearest 32-bit float, as `Math.fround` does (the project's `lib` has no ES2015 Math).
 *
 * @param {number} value - value to round.
 * @returns {number} the float32 value as a double.
 */
function toFloat32(value: number): number {
    float32[0] = value;
    return float32[0];
}

export class DocxToDomConverter {
    private keywordIndex: number = 0;
    private shapeIdCounter: number = 0;
    private shapeFontColor: string | undefined;
    private isTocParagraph: boolean = false;
    private isTocHyperlink: boolean = false;
    private zOrderCounter: number = 0;
    private paragraphHasTab: boolean = false;
    private paragraphStyleName: string = 'Normal';
    private pendingEditRangeStarts: EditableRangeStart[] = [];
    private styleNames: { [styleId: string]: string } = {};
    private referencedLists: WList[] = [];
    /** The font sizes stored in the document defaults (`w:docDefaults`). */
    private defaultFontSizes: { fontSize?: number, fontSizeBidi?: number } = {};
    /** The compatibility option `overrideTableStyleFontSizeAndJustification`. */
    private overrideTableStyleFontSize: boolean = false;
    private document: DocxDocument | undefined;
    private revisions: any[] = [];
    private pageClientWidth: number = 540; // same default as the server (CreateTabStop)
    private sectionPageWidth: number = 612;
    private hasFieldSeparator: boolean = false;
    /** SfdtReader looks at data[i + 1]: true when the item after the field mark being built is text. */
    private nextItemIsText: boolean = false;
    /** SfdtReader.isParseHeader: true while a header or footer is built. */
    private isParseHeader: boolean = false;
    /** SfdtReader.isPageBreakInsideTable: true while the content of a table cell is built. */
    private isPageBreakInsideTable: boolean = false;
    private fieldSeparatorSeen: boolean = false;
    /** Whether text belongs to the code of the last begun field (the static `field` of DocxImporting): a separator or an end, also of a nested field, ends it. */
    private isInFieldCode: boolean = false;
    /** Number of tracked-change wrappers around the item being built (their runs carry revision ids in the SFDT). */
    private trackChangeDepth: number = 0;
    /** True when the item being built carries a revision, directly or through a tracked-change wrapper. */
    private itemHasRevision: boolean = false;
    private fieldCodeText: string = '';
    private fieldSources: Array<Field | undefined> = [];
    private fontInstalled: { [fontFamily: string]: boolean } = {};
    private formatRevisionSources: any[] = [];
    private formatRevisionIds: string[] = [];
    private commentsCollection: Dictionary<string, CommentElementBox> = new Dictionary<string, CommentElementBox>();
    private startedComments: { [id: string]: boolean } = {};
    private endedComments: { [id: string]: boolean } = {};
    private referencedComments: { [id: string]: boolean } = {};
    private editableRanges: Dictionary<string, EditRangeStartElementBox> = new Dictionary<string, EditRangeStartElementBox>();
    private revisionCollection: Dictionary<string, any> = new Dictionary<string, any>();
    private revisionMap: Dictionary<any, Dictionary<string, any>> = new Dictionary<any, Dictionary<string, any>>();
    private revisionCounter: number = 0;
    private customXmlSource: Dictionary<string, string> | undefined;
    /** Revision ids that the content of the row being built carries, by type and author (ParseRevisionRowFormat shares them with the row). */
    private rowContentRevisions: { [key: string]: string } = {};
    /** Optional hook that wraps each created revision into an editor revision (as SfdtReader.revisionFactory). */
    public revisionFactory: (source: DocxRevision) => any = undefined;
    private bookmarkNames: { [id: number]: string } = {};
    private imageCatalog: ImagesCatalog | undefined;
    private documentHelper: DocxRenderer;
    private revisionHelper: RevisionHelperMethods;

    /**
     * Creates the converter.
     *
     * @param {DocxRenderer} documentHelper - Owner whose styles and default formats receive the document data.
     */
    public constructor(documentHelper: DocxRenderer) {
        this.documentHelper = documentHelper;
        this.revisionHelper = new RevisionHelperMethods(documentHelper);
    }

    /**
     * Converts a parsed DOCX/DOTX document directly into live layout widgets, without an SFDT intermediate.
     *
     * Registers the document defaults and styles on the owner and returns the sections that can be
     * passed to `Layout.layoutItems()`.
     *
     * Sections (page setup, columns, breaks, note settings), headers/footers, paragraphs, runs, formats, tab stops,
     * symbols, fields, form fields, bookmarks and tables (formats, positioning, borders, shading, merged cells,
     * nesting) are built live from the ej2-docx objects. Document defaults and styles still go through
     * intermediate data and are being moved over. Lists, shapes and charts are built live too. Images, comments,
     * revisions and content-control properties are not yet converted.
     *
     * @param {DocxDocument} document - Document loaded by `DocxParser`.
     * @returns {BodyWidget[]} Sections ready for layout.
     * @throws {DocxConversionError} If the document is missing.
     */
    public convertDocumentToDom(document: DocxDocument): BodyWidget[] {
        if (!document) {
            throw new DocxConversionError('Document is missing', 'CONVERSION_FAILED');
        }
        const helper: DocxRenderer = this.documentHelper;
        this.document = document;
        document.updateAlternateChunks();
        this.bookmarkNames = {};
        this.revisions = [];
        this.formatRevisionSources = [];
        this.formatRevisionIds = [];
        this.commentsCollection.clear();
        this.startedComments = {};
        this.endedComments = {};
        this.referencedComments = {};
        this.editableRanges.clear();
        this.revisionCollection.clear();
        this.revisionMap.clear();
        this.revisionCounter = 0;
        this.imageCatalog = undefined;
        this.styleNames = {};
        this.collectStyleNames(document.styles);
        // Document defaults may refer to a theme font. Resolve the theme before
        // converting those defaults to the live layout format.
        this.themePart = themeFor(document);
        // Server `ParseCharacterFormat(doc.Settings.ThemeFontLanguages, document.ThemeFontLanguages)`; the layout resolves theme fonts with it.
        const themeLanguages: any = this.readMember(settingsFor(document), 'themeFontLanguages');
        helper.themeFontLanguage.clearFormat();
        if (themeLanguages) {
            if (themeLanguages.hasKey('localeIdBidi')) { helper.themeFontLanguage.localeIdBidi = themeLanguages.localeIdBidi; }
            if (themeLanguages.hasKey('localeIdFarEast')) { helper.themeFontLanguage.localeIdFarEast = themeLanguages.localeIdFarEast; }
        }
        const defaults: any = {};
        // SfdtReader parses the font substitution table before the document format, so the default font is substituted too.
        this.buildFontSubstitutionTable(document);
        this.parseDocDefaults(document, defaults);
        // Same order as SfdtReader.convertJsonToDocument: the document defaults, else the editor defaults, then the application's document format on top.
        helper.characterFormat.clearFormat();
        this.applyCharacterFormat(defaults[characterFormatProperty[0]] || helper.editorCharacterFormat, helper.characterFormat);
        this.applyCharacterFormat(helper.documentCharacterFormat, helper.characterFormat);
        helper.paragraphFormat.clearFormat();
        // `clearFormat` keeps the tab stops, so those of a document opened before are removed here.
        helper.paragraphFormat.tabs = [];
        this.applyParagraphFormat(defaults[paragraphFormatProperty[0]] || helper.editorParagraphFormat, helper.paragraphFormat);
        if (defaults[paragraphFormatProperty[0]] && defaults[paragraphFormatProperty[0]][bordersProperty[0]]) {
            this.applyDefaultBorders(defaults[paragraphFormatProperty[0]][bordersProperty[0]], helper.paragraphFormat.borders);
        }
        this.applyParagraphFormat(helper.documentParagraphFormat, helper.paragraphFormat);
        this.buildDocumentSettings(document);
        this.buildDocumentProtection(document);
        this.buildCompatibilityMode(document);
        this.buildBackground(document);
        this.buildThemes(document);
        this.buildCustomXml(document);
        // Styles can reference numbering through their live `listFormat`. Build the
        // numbering definitions first so those references resolve while the styles
        // are converted (for example, Heading 1 / Heading 2 article numbering).
        this.buildLists(document);
        this.buildStyles(document.styles, helper.styles);
        this.buildComments(document);
        this.buildNotes(document.footnotes, helper.footnotes);
        this.buildNotes(document.endnotes, helper.endnotes);
        const sourceSections: ReadonlyArray<any> = document.sections.asArray();
        const sections: BodyWidget[] = [];
        for (let i: number = 0; i < sourceSections.length; i++) {
            const section: BodyWidget = new BodyWidget();
            section.sectionFormat = new WSectionFormat(section);
            section.index = i;
            this.buildSectionFormat(sourceSections[parseInt(i.toString(), 10)], document, section.sectionFormat);
            helper.headersFooters.push(this.buildHeaderFooter(sourceSections[parseInt(i.toString(), 10)]));
            const body: any = sourceSections[parseInt(i.toString(), 10)].body;
            const bodyItems: BodyItem[] = body && body.items ? (body.items.toArray ? body.items.toArray() : body.items) : [];
            this.buildBody(bodyItems, section, i + 1 < sourceSections.length);
            sections.push(section);
        }
        this.removeOrphanedFields();
        this.clearUnusedList();
        this.resolveUnreferencedComments();
        this.removeUnmappedBookmark();
        return sections;
    }

    /**
     * Removes the abstract lists and lists no paragraph or style refers to, in the order of the server
     * (DocxImporting.ClearUnusedList: ClearAbstractlist first, then the lists), after the whole document is converted.
     */
    private clearUnusedList(): void {
        const helper: DocxRenderer = this.documentHelper;
        helper.abstractLists = helper.abstractLists.filter((abstractList: WAbstractList) =>
            this.referencedLists.some((list: WList) => list.abstractListId === abstractList.abstractListId));
        helper.lists = helper.lists.filter((list: WList) => this.referencedLists.indexOf(list) >= 0);
        this.referencedLists = [];
    }

    /**
     * Removes the field begins that have neither a separator nor an end, and resets the field state, so that it does not
     * reach the next document (the cleanup at the end of SfdtReader.convertJsonToDocument).
     */
    private removeOrphanedFields(): void {
        const helper: DocxRenderer = this.documentHelper;
        for (const begin of helper.fieldStacks) {
            if (!isNullOrUndefined(begin.fieldSeparator) || !isNullOrUndefined(begin.fieldEnd)) {
                continue;
            }
            const lineIndex: number = begin.line ? begin.line.children.indexOf(begin) : -1;
            if (lineIndex !== -1) {
                begin.line.children.splice(lineIndex, 1);
            }
            const fieldIndex: number = helper.fields.indexOf(begin);
            if (fieldIndex !== -1) {
                helper.fields.splice(fieldIndex, 1);
            }
        }
        helper.fieldStacks = [];
        helper.isPageField = false;
        this.fieldSources = [];
        this.hasFieldSeparator = false;
    }

    /** Creates the styles of the document directly from the ej2-docx style collection (the counterpart of the SFDT `parseStyles`). */
    private tableStyleChain: any[] = [];
    /** The merged text and paragraph format of `tableStyleChain`, built once for the content of a cell. */
    private tableStyleFormats: TableStyleFormats | undefined;
    private themePart: any;

    private buildStyles(source: StyleCollection, styles: WStyles): void {
        const created: { [styleId: string]: WStyle } = {};
        const sources: Style[] = [];
        for (let i: number = 0; i < source.count; i++) {
            const item: Style = source.itemAt(i);
            if (!item || !item.name || (item.type !== 'paragraph' && item.type !== 'character' && item.type !== 'table')) {
                continue;
            }
            const style: any = item.type === 'paragraph' ? new WParagraphStyle() : item.type === 'character' ? new WCharacterStyle() : new WTableStyle();
            style.type = this.getStyleType(item.type);
            style.name = item.name;
            if (item.type !== 'table') {
                this.applyCharacterFormatFrom(item.characterFormat, style.characterFormat);
                if (item.type === 'paragraph') {
                    this.applyParagraphFormatFrom((item as any).paragraphFormat, style.paragraphFormat);
                    // Numbering applied by a paragraph style is separate from its
                    // paragraph format in ej2-docx. Preserve the live style link
                    // so paragraphs without a direct w:numPr still receive labels.
                    this.applyListFormatFrom((item as any).listFormat, style.paragraphFormat.listFormat);
                }
            }
            // The server keeps the style that is already stored when a later style of another type has the same name (a paragraph style
            // "Body text|2" and a character style "Body text|2"); a paragraph then finds no paragraph style of that name and uses Normal.
            if (styles.collection.some((existing: WStyle) => existing.name === style.name && existing.type !== style.type)) {
                continue;
            }
            // As SfdtReader.parseStyles (MS Word behaviour): a style replaces an existing one with the same name and type.
            styles.collection = styles.collection.filter((existing: WStyle) => !(existing.name === style.name && existing.type === style.type));
            styles.push(style);
            created[item.styleId] = style;
            sources.push(item);
        }
        for (const item of sources) {
            const style: WStyle = created[item.styleId];
            const basedOn: WStyle = item.baseStyle ? created[item.baseStyle.styleId] : created[item.basedOnId];
            if (basedOn && basedOn.type === style.type && basedOn !== style) {
                style.basedOn = basedOn;
            } else if (item.basedOnId && style.type !== 'Table') {
                // SfdtReader.parseStyle: a missing based-on style falls back to Normal or Default Paragraph Font.
                const fallback: WStyle = this.getDefaultStyle(styles, style.type);
                if (fallback !== style) {
                    style.basedOn = fallback;
                }
            }
            // linkStyleId is the public w:link; linkIdInternal is the older private fallback.
            const linkId: string = item.linkStyleId || (item as any).linkIdInternal;
            const link: WStyle = created[linkId];
            if (link) {
                style.link = link;
            } else if (linkId && style.type === 'Paragraph') {
                // SfdtReader.parseStyle: a missing linked style is created as "<name> Char" with the character format of this style.
                const linkedName: string = style.name + ' Char';
                let linked: WStyle = styles.findByName(linkedName, 'Character') as WStyle;
                if (!linked) {
                    linked = new WCharacterStyle();
                    linked.type = 'Character';
                    linked.name = linkedName;
                    this.applyCharacterFormatFrom(item.characterFormat, (linked as WCharacterStyle).characterFormat);
                    // SfdtReader.parseStyle: the "<name> Char" style of the based-on style is used when it exists.
                    const base: WStyle = style.basedOn as WStyle;
                    linked.basedOn = (base && base.name !== 'Normal' && styles.findByName(base.name + ' Char', 'Character') as WStyle)
                        || this.getDefaultStyle(styles, 'Character');
                    styles.push(linked as WCharacterStyle);
                    this.documentHelper.addToStylesMap(linked);
                }
                style.link = linked;
            }
            if (item.nextStyleId) {
                const next: WStyle = created[item.nextStyleId];
                style.next = next && next.type === style.type ? next : style;
            }
            if (style.type !== 'Table') {
                this.documentHelper.addToStylesMap(style);
            }
        }
    }

    /** Normal (paragraph) or Default Paragraph Font (character), created when the document does not define it (SfdtReader.parseStyle). */
    private getDefaultStyle(styles: WStyles, type: WStyle['type']): WStyle {
        const name: string = type === 'Paragraph' ? 'Normal' : 'Default Paragraph Font';
        let style: WStyle = styles.findByName(name, type) as WStyle;
        if (!style) {
            style = type === 'Paragraph' ? new WParagraphStyle() : new WCharacterStyle();
            style.type = type;
            style.name = name;
            if (type === 'Paragraph') {
                style.next = style;
            }
            styles.push(style as WParagraphStyle);
            this.documentHelper.addToStylesMap(style);
        }
        return style;
    }

    private buildHeaderFooter(section: any): HeaderFooters {
        const hfs: HeaderFooters = {};
        const hf: any = section.headersFooters;
        // A section with no header/footer reference of its own is linked to the previous one (`HeadersFooters.linkToPrevious`),
        // so nothing is built and the layout inherits from the earlier section. Reading a slot of such a section would
        // create an empty part and stop the inheritance.
        if (!hf || hf.linkToPrevious === true) {
            return hfs;
        }
        const slots: Array<[string, string]> = [
            ['oddHeader', 'OddHeader'], ['oddFooter', 'OddFooter'],
            ['evenHeader', 'EvenHeader'], ['evenFooter', 'EvenFooter'],
            ['firstPageHeader', 'FirstPageHeader'], ['firstPageFooter', 'FirstPageFooter']
        ];
        // DocxImporting.ParseHeaderFooter builds a part only when `!LinkToPrevious`. A slot without a `w:headerReference` /
        // `w:footerReference` in the section's `sectPr` is linked, so the layout takes it from the previous section; building an
        // empty part for it would hide the inherited header or footer.
        const references: any = section.pageSetup;
        const hasReferenceLookup: boolean = !!references && typeof references.headerFooterReferenceId === 'function';
        const referenceTypes: string[] = ['default', 'default', 'even', 'even', 'first', 'first'];
        for (let i: number = 0; i < slots.length; i++) {
            const part: any = hf[slots[parseInt(i.toString(), 10)][0]];
            // An unlinked part with no content is still built, so the section does not inherit the previous header (ParseHeaderFooter).
            if (!part || part.linkToPrevious || !part.items) {
                continue;
            }
            if (hasReferenceLookup && references.headerFooterReferenceId(i % 2 === 0 ? 'header' : 'footer', referenceTypes[parseInt(i.toString(), 10)]) === undefined) {
                continue;
            }
            const widget: HeaderFooterWidget = new HeaderFooterWidget(slots[parseInt(i.toString(), 10)][1] as HeaderFooterWidget['headerFooterType']);
            this.isParseHeader = true;
            this.buildBody(part.items.toArray ? part.items.toArray() : part.items, widget, false, true);
            this.isParseHeader = false;
            hfs[parseInt(i.toString(), 10)] = widget;
        }
        return hfs;
    }

    private buildTable(source: Table, container: Widget): void {
        const table: TableWidget = new TableWidget();
        table.index = container.childWidgets.length;
        this.applyTableFormatFrom(source, table.tableFormat);
        this.applyTablePositioningFrom(source, table);
        table.tableFormat.title = source.title;
        table.tableFormat.description = source.description;
        const cellSpacing: number = source.tableFormat.cellSpacing;
        const tableRows: TableRow[] = source.rows.toArray();
        // ej2-docx gives a `w:tr` that has no `w:tc` one blank cell (no `w:tcPr`, so no width). DocIO keeps the row empty and the server then
        // drops it (and a table left without rows), so such a cell is not built.
        const isAddedBlankCell: (cell: TableCell) => boolean = (cell: TableCell): boolean => {
            const items: any[] = cell.items.toArray();
            return (cell as any).readTcPr() === undefined && cell.preferredWidth === undefined && items.length === 1 && items[0].rows === undefined && items[0].text === '' && items[0].items.length === 0;
        };
        const rowCells: TableCell[][] = tableRows.map((tableRow: TableRow) => {
            const cells: TableCell[] = tableRow.cells.toArray();
            return cells.length === 1 && isAddedBlankCell(cells[0]) ? [] : cells;
        });
        const regions: TableStyleRegions = this.getTableStyleRegions(source, tableRows);
        for (let i: number = 0; i < tableRows.length; i++) {
            const row: TableRowWidget = new TableRowWidget();
            row.rowFormat = new WRowFormat(row);
            row.index = i;
            const tableCells: TableCell[] = rowCells[parseInt(i.toString(), 10)];
            let mergedPaddings: { [side: string]: number } | undefined;
            let mergedRowsHeight: number = 0;
            let hasKeepFollowFromMergedCell: boolean = false;
            let prevRightBorder: any;
            let lastFoldedCell: number = -1;
            const outerRowRevisions: { [key: string]: string } = this.rowContentRevisions;
            this.rowContentRevisions = {};
            const changesBeforeRow: number = this.getEditorChanges().length;
            this.applyRowOrCellContentControl(tableRows[parseInt(i.toString(), 10)].contentControl, row, 'Row');
            for (let j: number = 0; j < tableCells.length; j++) {
                if (j <= lastFoldedCell) {
                    continue;
                }
                const tableCell: TableCell = tableCells[parseInt(j.toString(), 10)];
                const merge: string = tableCell.cellFormat.verticalMerge;
                const cellStyles: any[] = this.getTableStyleChain(source, {
                    row: i, column: j, rowCount: tableRows.length, columnCount: tableCells.length, regions: regions
                });
                if (merge === 'continue' && i > 0) {
                    // Same as DocIO: the first cell's first paragraph decides KeepFollow for the next cell that is built.
                    const firstItem: any = j === 0 ? tableCell.items.toArray()[0] : undefined;
                    if (firstItem && firstItem.paragraphFormat && firstItem.paragraphFormat.keepFollow !== undefined) {
                        hasKeepFollowFromMergedCell = !!firstItem.paragraphFormat.keepFollow;
                    }
                    // DocIO ParseVerticallyMergedCellMargin uses direct cell padding or table-style cell padding.
                    const mergedStyle = source.styleId && this.document && this.document.styles
                    ? this.document.styles.getTableStyle(source.styleId) : undefined;
                    const mergedStylePadding = mergedStyle && mergedStyle.cellProperties
                    ? mergedStyle.cellProperties.paddings : undefined;
                    const mergedCellPadding: { [side: string]: number } = !tableCell.cellFormat.samePaddingsAsTable
                    ? this.getOwnCellPaddings(tableCell, tableRows[parseInt(i.toString(), 10)])
                    : this.getCellPaddingValues(mergedStylePadding && !mergedStylePadding.isDefault ? mergedStylePadding : undefined);
                    for (const side of ['left', 'right', 'top', 'bottom']) {
                        const value: number = mergedCellPadding[side as string];
                        if (value >= 0) {
                            mergedPaddings = mergedPaddings || {};
                            mergedPaddings[side as string] = mergedPaddings[side as string] === undefined
                            ? value : Math.max(mergedPaddings[side as string], value);
                        }
                    }
                    prevRightBorder = undefined;
                    const nextContinued: TableCell | undefined = tableCells[j + 1];
                    if (cellSpacing <= 0 && nextContinued && nextContinued.cellFormat.verticalMerge !== 'continue') {
                        prevRightBorder = this.getCellEdgeBorder(tableCell, tableRows[parseInt(i.toString(), 10)], source, 'right');
                    }
                    this.collectEditRangesOfMergedCell(tableCell, row, table);
                    continue;
                }
                const cell: TableCellWidget = new TableCellWidget();
                cell.cellFormat = new WCellFormat(cell);
                row.childWidgets.push(cell);
                cell.containerWidget = row;
                cell.index = row.childWidgets.length - 1;
                cell.rowIndex = i;
                cell.columnIndex = cell.index;
                this.applyCellFormatFrom(tableCell, tableRows[parseInt(i.toString(), 10)], cell.cellFormat, cellStyles);
                this.applyConditionalCellBorders(cellStyles, cell.cellFormat.borders, source, {
                    row: i, column: j, rowCount: tableRows.length, columnCount: tableCells.length
                });
                cell.cellFormat.verticallyMergedCellsKeepWithNext = hasKeepFollowFromMergedCell;
                hasKeepFollowFromMergedCell = false;
                this.applyRowOrCellContentControl(tableCell.contentControl, cell, 'Cell');
                // Same as the server: horizontally merged continuation cells are folded into the starting cell. One without a starting cell stays.
                if (tableCell.cellFormat.horizontalMerge === 'start') {
                    for (let n: number = j + 1; n < tableCells.length && tableCells[parseInt(n.toString(), 10)].cellFormat.horizontalMerge === 'continue'; n++) {
                        cell.cellFormat.columnSpan += tableCells[parseInt(n.toString(), 10)].cellFormat.columnSpan;
                        cell.cellFormat.cellWidth += this.getCellWidth(tableCells[parseInt(n.toString(), 10)], tableRows[parseInt(i.toString(), 10)]);
                        lastFoldedCell = n;
                    }
                }
                cell.cellFormat.rowSpan = merge === 'start' ? this.getRowSpan(source, rowCells, tableRows, i, j, cell, regions) : 1;
                if (merge === 'start') {
                    // Same as DocIO: a merged row holding only the continuation cell adds its height to this row.
                    for (let r: number = i + 1; r < i + cell.cellFormat.rowSpan && r < tableRows.length; r++) {
                        if (rowCells[parseInt(r.toString(), 10)].length === 1) {
                            mergedRowsHeight += tableRows[parseInt(r.toString(), 10)].height;
                        }
                    }
                }
                const cellItems: BodyItem[] = tableCell.items.toArray();
                if (cellItems.some((item: any) => item && item.rows !== undefined)) {
                    table.isContainInsideTable = true;
                }
                const outerTableStyles: any[] = this.tableStyleChain;
                this.tableStyleChain = cellStyles;
                const wasInsideTable: boolean = this.isPageBreakInsideTable;
                this.isPageBreakInsideTable = true;
                this.buildBody(cellItems, cell);
                this.isPageBreakInsideTable = wasInsideTable;
                this.tableStyleChain = outerTableStyles;
                this.addTableContentControlMarkers(tableCell.contentControl, cell, 'Cell', cell, cell);
                this.insertPendingEditRangeStarts(cell);
                // Same as DocIO: the border shared with a vertically merged neighbour is copied across.
                const neighbour: TableCell | undefined = tableCells[j + 1];
                if (cellSpacing <= 0 && neighbour && neighbour.cellFormat.verticalMerge === 'continue') {
                    const shared: any = this.getCellEdgeBorder(neighbour, tableRows[parseInt(i.toString(), 10)], source, 'left');
                    if (shared) { this.copyBorder(shared, cell.cellFormat.borders.right, cell.cellFormat.borders); }
                }
                if (prevRightBorder) {
                    this.copyBorder(prevRightBorder, cell.cellFormat.borders.left, cell.cellFormat.borders);
                    prevRightBorder = undefined;
                }
            }
            this.addTableContentControlMarkers(undefined, row, 'Row', row.firstChild as TableCellWidget, row.lastChild as TableCellWidget);
            this.applyRowFormatFrom(tableRows[parseInt(i.toString(), 10)], row.rowFormat, mergedPaddings, changesBeforeRow);
            if (!tableRows[parseInt(i.toString(), 10)].rowFormat.hasKey(ROW_IS_HEADER_KEY)
                && this.isHeaderFromTableStyle(source, { row: i, column: -1, rowCount: tableRows.length, columnCount: 0, regions: regions })) {
                row.rowFormat.isHeader = true;
            }
            // A nested table shares the revision with the row that holds it (IsCreateRevision), so its ids move to the outer row.
            for (const key of Object.keys(this.rowContentRevisions)) {
                if (outerRowRevisions[key] === undefined) {
                    outerRowRevisions[key] = this.rowContentRevisions[key];
                }
            }
            this.rowContentRevisions = outerRowRevisions;
            if (mergedRowsHeight > 0) {
                row.rowFormat.height += mergedRowsHeight;
                if (row.rowFormat.heightType === 'Auto') {
                    row.rowFormat.heightType = 'AtLeast';
                }
            }
            if (row.childWidgets.length > 0) {
                table.childWidgets.push(row);
                row.containerWidget = table;
            } else {
                this.reduceRowSpanForMissingRow(table);
            }
        }
        if (table.childWidgets.length === 0) {
            return;
        }
        table.containerWidget = container;
        container.childWidgets.push(table);
        table.isGridUpdated = false;
        // A row that is not added does not count for the index of the rows below it.
        table.updateRowIndex(0);
        table.updateRowSpan();
        table.assignCellColumnIndexes();
    }

    private applyRowOrCellContentControl(control: any, widget: TableRowWidget | TableCellWidget, type: 'Row' | 'Cell'): void {
        if (control && control.contentControlProperties) {
            widget.contentControlProperties = new WContentControlProperties(type);
            this.applyContentControlPropertiesFrom(control, widget.contentControlProperties);
        }
    }

    /**
     * SfdtReader puts a start and an end content control marker in the first and last line of a cell (and of a row's
     * first and last cell), so the layout can find the control. `first` and `last` are the cells that hold them.
     */
    private addTableContentControlMarkers(control: any, widget: TableRowWidget | TableCellWidget, type: 'Row' | 'Cell',
                                          first: TableCellWidget, last: TableCellWidget): void {
        if (!widget.contentControlProperties || !first || !last) {
            return;
        }
        const start: WContentControl = new WContentControl(type);
        const end: WContentControl = new WContentControl(type);
        start.contentControlProperties = widget.contentControlProperties;
        end.contentControlProperties = widget.contentControlProperties;
        start.type = 0;
        end.type = 1;
        if (type === 'Cell') {
            this.applyContentControlRevisionFrom(control, start, end);
        }
        const firstParagraph: any = first.firstChild;
        const lastParagraph: any = last.lastChild;
        if (firstParagraph instanceof ParagraphWidget) {
            if (firstParagraph.childWidgets.length === 0) { firstParagraph.childWidgets.push(new LineWidget(firstParagraph)); }
            start.line = firstParagraph.firstChild as LineWidget;
            start.line.children.splice(0, 0, start);
        }
        if (lastParagraph instanceof ParagraphWidget) {
            if (lastParagraph.childWidgets.length === 0) { lastParagraph.childWidgets.push(new LineWidget(lastParagraph)); }
            end.line = lastParagraph.lastChild as LineWidget;
            end.line.children.push(end);
        }
    }

    /**
     * DocIO's GetCellRightBorder / GetCellLeftBorder: the border of a cell edge, falling back to the row and then the table.
     * ej2-docx cannot tell an undefined border from a `none` one, so the first border with a line style wins.
     */
    private getCellEdgeBorder(cell: TableCell, row: TableRow, table: Table, side: 'left' | 'right'): any {
        const rowBorders: any = (row.rowFormat as any).borders;
        const tableBorders: any = table.tableFormat.borders;
        const cells: TableCell[] = row.cells.toArray();
        let index: number = cells.indexOf(cell);
        let source: TableCell = cell;
        if (side === 'right' && cell.cellFormat.horizontalMerge === 'start') {
            // Same as DocIO: a horizontally merged cell takes the right border of the last cell of the merge.
            while (index + 1 < cells.length && cells[index + 1].cellFormat.horizontalMerge === 'continue') {
                index++;
            }
            source = cells[index];
        }
        // The edge of the row takes the row's own side border, an inner edge the row's vertical border.
        const isRowEdge: boolean = side === 'left' ? index === 0 : index === cells.length - 1;
        const isEmpty: (border: any) => boolean = (border: any): boolean => !border || !border.isBorderDefined
            || (border.borderType === 'none' && !border.lineWidth && !border.color);
        let own: any = source.cellFormat.borders ? (source.cellFormat.borders as any)[side] : undefined;
        if (isEmpty(own)) {
            own = rowBorders ? (isRowEdge ? rowBorders[side] : rowBorders.vertical) : undefined;
        }
        if (!own || !own.isBorderDefined) {
            own = tableBorders ? (isRowEdge ? tableBorders[side] : tableBorders.vertical) : undefined;
        }
        const neighbourCell: TableCell | undefined = side === 'right' ? cells[index + 1] : cells[index - 1];
        if (!neighbourCell) {
            return own && this.getLineStyle(own.borderType) !== 'None' ? own : undefined;
        }
        // The neighbour's facing edge falls back to the row's and then the table's vertical border.
        let other: any = neighbourCell.cellFormat.borders ? (neighbourCell.cellFormat.borders as any)[side === 'right' ? 'left' : 'right'] : undefined;
        if (isEmpty(other)) {
            other = rowBorders ? rowBorders.vertical : undefined;
        }
        if (!other || !other.isBorderDefined) {
            other = tableBorders ? tableBorders.vertical : undefined;
        }
        const ownDefined: boolean = !!own && own.isBorderDefined;
        const otherDefined: boolean = !!other && other.isBorderDefined;
        let result: any = own;
        if (ownDefined || otherDefined) {
            // The pairwise rules of the server (`nil` is the Cleared border type, `none` the None one).
            const ownType: string = ownDefined ? own.borderType : 'none';
            const otherType: string = otherDefined ? other.borderType : 'none';
            if (ownType === 'none' && otherType === 'nil') {
                result = other;
            } else if (ownType === 'nil' && otherType === 'none') {
                result = own;
            } else if (ownType === 'none' || ownType === 'nil') {
                result = other;
            } else if (otherType !== 'none' && otherType !== 'nil' && (own === other || this.isSkipBorder(own, other, side === 'right'))) {
                // Both edges are drawn and the neighbour's wins: the neighbour already has it, so nothing is copied (the server returns null).
                return undefined;
            } else {
                // The other edge is none or cleared, or the border of this cell wins.
                result = own;
            }
        }
        // Same as the server: a border that resolves to the neighbour's facing border is not returned (`nextCellLeftBorder == rightBorder` → null).
        if (result === other) {
            return undefined;
        }
        return result && this.getLineStyle(result.borderType) !== 'None' ? result : undefined;
    }

    /**
     * DocIO's Border.IsSkipBorder: tells whether the second of two drawn borders is shown. The heavier border wins, then the style with the
     * higher priority, then the darker colour; `isFirstRead` decides between two equal borders.
     */
    private isSkipBorder(first: any, second: any, isFirstRead: boolean): boolean {
        const compare: (border: any) => number[] = (border: any): number[] => {
            const style: LineStyle = this.getLineStyle(border.borderType);
            const priority: number = BORDER_STYLE_PRIORITY.indexOf(style) + 1;
            // Border.GetLineNumber: 1 to 3 for a single, thick and double border, and 8 upward for the others.
            const lineNumber: number = priority > 5 ? priority + 2 : priority - 2;
            const color: string = (typeof border.color === 'string' && border.color === 'auto' ? '' : this.getColor(border.color)) || '#000000';
            const channel: (at: number) => number = (at: number): number => parseInt(color.substring(at, at + 2), 16) || 0;
            const red: number = channel(1);
            const green: number = channel(3);
            const blue: number = channel(5);
            // A larger brightness loses, so the brightness values are negated.
            return [priority > 2 ? border.lineWidth * lineNumber : 1, priority, -(red + blue + 2 * green), -(blue + 2 * green), -green];
        };
        const own: number[] = compare(first);
        const other: number[] = compare(second);
        for (let i: number = 0; i < own.length; i++) {
            if (own[parseInt(i.toString(), 10)] !== other[parseInt(i.toString(), 10)]) {
                return own[parseInt(i.toString(), 10)] < other[parseInt(i.toString(), 10)];
            }
        }
        return isFirstRead;
    }

    private copyBorder(source: any, target: WBorder, borders: WBorders): void {
        borders.isParsing = true;
        this.applyBorderFrom(source, target);
        borders.isParsing = false;
    }

    /** DocIO's ParseEditRangeFromVerticalMergeCell: ranges that start in a merged continuation cell move to the next built cell. */
    private collectEditRangesOfMergedCell(cell: TableCell, row: TableRowWidget, table: TableWidget): void {
        for (const item of cell.items.toArray()) {
            const paragraphItems: any[] = (item as any).items && (item as any).items.toArray ? (item as any).items.toArray() : [];
            for (const inline of paragraphItems) {
                const marker: any = inline instanceof EditableRangeStart || inline instanceof EditableRangeEnd ? inline
                    : (inline && inline.type === 'featureInline' ? inline.value : undefined);
                if (marker instanceof EditableRangeStart) {
                    this.pendingEditRangeStarts.push(marker);
                } else if (marker instanceof EditableRangeEnd) {
                    const open: number = this.pendingEditRangeStarts.map((start: EditableRangeStart) => start.rangeId).indexOf(marker.rangeId);
                    if (open !== -1) {
                        this.pendingEditRangeStarts.splice(open, 1);
                        continue;
                    }
                    const lastCell: TableCellWidget | undefined = row.childWidgets.length > 0
                        ? row.childWidgets[row.childWidgets.length - 1] as TableCellWidget
                        : (table.childWidgets.length > 0 ? (table.childWidgets[table.childWidgets.length - 1] as TableRowWidget).lastChild as TableCellWidget : undefined);
                    const lastBlock: any = lastCell ? lastCell.childWidgets[lastCell.childWidgets.length - 1] : undefined;
                    if (lastBlock instanceof ParagraphWidget) {
                        this.buildEditableRange(marker, lastBlock.childWidgets[lastBlock.childWidgets.length - 1] as LineWidget);
                    }
                }
            }
        }
    }

    private insertPendingEditRangeStarts(cell: TableCellWidget): void {
        const first: any = cell.childWidgets[0];
        if (this.pendingEditRangeStarts.length === 0 || !(first instanceof ParagraphWidget)) {
            return;
        }
        const line: LineWidget = first.childWidgets[0] as LineWidget;
        for (let i: number = this.pendingEditRangeStarts.length - 1; i >= 0; i--) {
            this.buildEditableRange(this.pendingEditRangeStarts[parseInt(i.toString(), 10)], line);
            line.children.splice(0, 0, line.children.pop());
        }
        this.pendingEditRangeStarts = [];
    }

    private applyTableFormatFrom(table: Table, target: WTableFormat): void {
        const format: Table['tableFormat'] = table.tableFormat;
        this.applyBordersFrom(format.borders, target.borders, ['top', 'left', 'bottom', 'right', 'horizontal', 'vertical']);
        this.applyDiagonalsFrom(format.borders, target.borders);
        this.applyTableStyleBorders(table, target.borders);
        // Same as the server: written only when positive, and doubled.
        if (format.cellSpacing > 0) {
            target.cellSpacing = format.cellSpacing * 2;
        }
        let paddings: Table['tableFormat']['paddings'] = format.paddings;
        if (paddings.isDefault) {
            // Same as the server: the table style's paddings apply when the table sets none of its own.
            const stylePaddings = this.getTableStyleChain(table).map((style) => style.tableProperties ? style.tableProperties.paddings : undefined)
                .filter((value: any) => value && (value.left || value.top || value.right || value.bottom))[0];
            if (stylePaddings) {
                paddings = stylePaddings;
            }
        }
        // A style's paddings object may not expose hasKey, so its non-zero sides stand in for the set sides.
        const isSet: (key: number, value: number) => boolean = (key: number, value: number): boolean =>
            typeof paddings.hasKey === 'function' ? paddings.hasKey(key) && value >= 0 : value > 0;
        if (isSet(Paddings.LeftKey, paddings.left)) { target.leftMargin = paddings.left; }
        if (isSet(Paddings.TopKey, paddings.top)) { target.topMargin = paddings.top; }
        if (isSet(Paddings.RightKey, paddings.right)) { target.rightMargin = paddings.right; }
        if (isSet(Paddings.BottomKey, paddings.bottom)) { target.bottomMargin = paddings.bottom; }
        // DocIO (ParseTableProperties): a `w:tblInd` in the exceptions (`w:tblPrEx`) of the first row replaces the indent of the table.
        const firstRow: TableRow | undefined = table.rows.toArray()[0];
        const indent: number | undefined = firstRow && typeof firstRow.rowFormat.leftIndent === 'number' ? firstRow.rowFormat.leftIndent : table.indentFromLeft;
        if (indent) {
            target.leftIndent = indent;
        }
        target.tableAlignment = this.getTableAlignment(format.horizontalAlignment);
        const width: { type: string; value: number } | undefined = format.preferredWidth;
        if (width && width.value > 0 && (width.type === 'dxa' || width.type === 'pct')) {
            target.preferredWidth = this.getWidthValue(width);
            target.preferredWidthType = this.getWidthType(width.type);
        } else {
            // Same as the server: a width of 0 or less is Auto.
            target.preferredWidthType = 'Auto';
        }
        if (format.wrapAround) {
            // The server writes both values for every table with a `w:tblpPr`, also when the table does not float.
            target.horizontalPosition = format.positioning.horizontalPosition;
            target.horizontalPositionAbs = this.getTableHorizontalAlignment(format.positioning.horizPositionAbs);
        }
        if (table.styleId && Object.prototype.hasOwnProperty.call(this.styleNames, table.styleId)) {
            target.styleName = this.styleNames[table.styleId];
        }
        target.allowAutoFit = format.isAutoResized;
        target.bidi = !!format.bidi;
        // DocIO does not read the `w:color` of the shading of a table.
        this.applyShadingFrom(format.backColor, target.shading, { textureStyle: this.getTypedPattern(format) });
        if (!target.shading.hasValue('backgroundColor') && !this.isShadingSet(format)) {
            // Same as the server: the shading of the table style applies when the table has none of its own.
            for (const style of this.getTableStyleChain(table)) {
                const shading: any = style.tableProperties ? style.tableProperties.shading : undefined;
                if (shading) {
                    this.applyShadingFrom(shading.fill, target.shading, { foreColor: shading.color, textureStyle: shading.pattern });
                    break;
                }
            }
        }
    }

    /** Tells whether a table or cell format has a shading of its own; `w:fill="auto"` counts, because it turns off the shading of the style. */
    private isShadingSet(format: any): boolean {
        const backColor: any = format.backColor;
        return typeof backColor === 'string' && backColor !== '' || !!this.getColor(backColor) || !!this.getTypedPattern(format);
    }

    /**
     * Sets `wrapTextAround` and the floating-table position from the typed `tableFormat.positioning`.
     * `horizPositionAbs` / `vertPositionAbs` (`w:tblpXSpec` / `w:tblpYSpec`) give the alignment of the table.
     * `allowOverlap` (`w:tblOverlap`) comes from the typed positioning.
     */
    private applyTablePositioningFrom(table: Table, widget: TableWidget): void {
        const format: Table['tableFormat'] = table.tableFormat;
        if (!this.isTextWrapAround(format)) {
            widget.wrapTextAround = false;
            return;
        }
        const source: Table['tableFormat']['positioning'] = format.positioning;
        const target: TablePosition = new TablePosition();
        target.allowOverlap = source.allowOverlap;
        target.distanceTop = LayoutHelperMethods.convertPointToPixel(source.distanceFromTop);
        target.distanceBottom = LayoutHelperMethods.convertPointToPixel(source.distanceFromBottom);
        target.distanceLeft = LayoutHelperMethods.convertPointToPixel(source.distanceFromLeft);
        target.distanceRight = LayoutHelperMethods.convertPointToPixel(source.distanceFromRight);
        // Origins come from the typed positioning ('text' and 'paragraph' both resolve to Column / Paragraph).
        target.horizontalOrigin = this.getTableHorizontalRelation(source.horizontalOrigin);
        target.verticalOrigin = this.getTableVerticalRelation(source.verticalOrigin);
        // `horizPositionAbs` reports 'left' when `w:tblpXSpec` is absent. The server import copies it unchanged
        // (`DocxImporting.cs`), and the layout needs 'Left' to resolve the Page origin to the page edge before adding
        // `horizontalPosition`; treating it as 'None' made the offset start from the margin instead.
        const ySpec: string | undefined = source.vertPositionAbs;
        const verticalSpecs: { [spec: string]: VerticalAlignment } = { top: 'Top', center: 'Center', bottom: 'Bottom', inside: 'Inside', outside: 'Outside' };
        const yKey: string = typeof ySpec === 'string' ? ySpec.toLowerCase() : '';
        target.horizontalAlignment = this.getTableHorizontalAlignment(source.horizPositionAbs);
        target.verticalAlignment = verticalSpecs[yKey] ? verticalSpecs[yKey] : 'None';
        target.horizontalPosition = source.horizontalPosition;
        target.verticalPosition = source.verticalPosition;
        widget.wrapTextAround = true;
        widget.positioning = target;
    }

    private getTableHorizontalAlignment(spec: string | undefined): HorizontalAlignment {
        const specs: { [spec: string]: HorizontalAlignment } = { left: 'Left', center: 'Center', right: 'Right', inside: 'Inside', outside: 'Outside' };
        return (typeof spec === 'string' && specs[spec.toLowerCase()]) || 'None';
    }

    /**
     * Mirrors the server's `WTableFormat.GetTextWrapAround`: a `w:tblpPr` alone does not make the table float. The first stored value of
     * horizontal anchor, horizontal position, vertical anchor and vertical position decides. An ej2-docx without `hasKey` on the
     * positioning reads an absent `w:horzAnchor` and `w:horzAnchor="text"` both as Column, so only the values are compared then.
     */
    private isTextWrapAround(format: Table['tableFormat']): boolean {
        if (!format.wrapAround) {
            return false;
        }
        const source: Table['tableFormat']['positioning'] = format.positioning;
        const stored: any = source;
        if (typeof stored.hasKey === 'function') {
            if (stored.hasKey('horizontalOrigin')) {
                return true;
            }
            if (stored.hasKey('horizontalPosition')) {
                return source.horizontalPosition !== 0;
            }
            if (stored.hasKey('verticalOrigin') && source.verticalOrigin === 'paragraph') {
                return true;
            }
            return stored.hasKey('verticalPosition') && source.verticalPosition !== 0;
        }
        return source.horizontalOrigin !== 'column'
            || source.horizontalPosition !== 0
            || source.verticalOrigin === 'paragraph'
            || source.verticalPosition !== 0;
    }

    private applyRowFormatFrom(row: TableRow, target: WRowFormat, mergedPaddings?: { [side: string]: number }, changesBeforeRow?: number): void {
        target.allowBreakAcrossPages = row.rowFormat.isBreakAcrossPages;
        target.isHeader = row.isHeader;
        // ej2-docx reports 'auto' when `w:hRule` is absent; DocIO treats that as an at least height, also when the height is 0
        // (the server import sets HeightType and Height for every row whose height is not negative).
        if (row.heightType === TableRowHeightRule.Auto && row.height >= 0) {
            target.heightType = 'AtLeast';
            target.height = row.height;
        } else if (row.heightType !== TableRowHeightRule.Auto && row.height >= 0 && !(row.height === 0 && row.heightType === TableRowHeightRule.Exact)) {
            target.heightType = this.getHeightType(row.heightType);
            target.height = row.height;
        }
        this.applyRowGridValues(row, target);
        this.applyRowExceptions(row, target);
        this.applyRowRevisions(row, target, changesBeforeRow);
        if (mergedPaddings) {
            if (mergedPaddings.left !== undefined) { target.verticallyMergedCellsLeftMargin = mergedPaddings.left; }
            if (mergedPaddings.right !== undefined) { target.verticallyMergedCellsRightMargin = mergedPaddings.right; }
            if (mergedPaddings.top !== undefined) { target.verticallyMergedCellsTopMargin = mergedPaddings.top; }
            if (mergedPaddings.bottom !== undefined) { target.verticallyMergedCellsBottomMargin = mergedPaddings.bottom; }
        }
    }

    /**
     * Sets the row-level indent, cell margins and borders (`w:tblPrEx`) from the typed row format.
     */
    private applyRowExceptions(row: TableRow, target: WRowFormat): void {
        const format: TableRow['rowFormat'] = row.rowFormat;
        if (!format) {
            return;
        }
        if (typeof format.leftIndent === 'number') {
            target.leftIndent = format.leftIndent;
        }
        const paddings: TableRow['rowFormat']['paddings'] = format.paddings;
        if (paddings) {
            // Same as the server: only the sides the row sets are written; an unset side reads as 0 and would hide the table's margin.
            if (paddings.hasKey(Paddings.LeftKey) && paddings.left >= 0) { target.leftMargin = paddings.left; }
            if (paddings.hasKey(Paddings.TopKey) && paddings.top >= 0) { target.topMargin = paddings.top; }
            if (paddings.hasKey(Paddings.RightKey) && paddings.right >= 0) { target.rightMargin = paddings.right; }
            if (paddings.hasKey(Paddings.BottomKey) && paddings.bottom >= 0) { target.bottomMargin = paddings.bottom; }
        }
        if (format.borders) {
            this.applyBordersFrom(format.borders, target.borders, ['top', 'left', 'bottom', 'right', 'horizontal', 'vertical']);
            this.applyDiagonalsFrom(format.borders, target.borders);
        }
    }

    /**
     * Sets `gridBefore`/`gridAfter` and their widths from the typed row format.
     */
    private applyRowGridValues(row: TableRow, target: WRowFormat): void {
        const format: any = row.rowFormat;
        if (!format) {
            return;
        }
        const sides: [string, string][] = [['gridBefore', 'Before'], ['gridAfter', 'After']];
        for (const [key, suffix] of sides) {
            const count: any = format[key];
            if (typeof count !== 'number' || count <= 0) {
                continue;
            }
            const rowTarget: any = target;
            rowTarget[key] = count;
            const width: { type: string; value: number } | undefined | null = format[key + 'Width'];
            if (width && typeof width.value === 'number' && (width.type === 'dxa' || width.type === 'pct')) {
                rowTarget['grid' + suffix + 'Width'] = this.getWidthValue(width);
                rowTarget['grid' + suffix + 'WidthType'] = this.getWidthType(width.type);
            }
        }
    }

    /**
     * The paddings a cell sets, else those of the table style's cell properties (ParseCellFormat). A side that is not set is left out,
     * and so is a negative one, which Word handles when it renders.
     */
    private getCellPaddings(cell: TableCell, styles: any[]): { [side: string]: number } {
        const result: { [side: string]: number } = {};
        const format: TableCell['cellFormat'] = cell.cellFormat;
        const sources: any[] = !format.samePaddingsAsTable ? [format.paddings]
            : styles.map((style: any) => style.cellProperties ? style.cellProperties.paddings : undefined);
        const sides: [string, number][] = [['left', Paddings.LeftKey], ['right', Paddings.RightKey], ['top', Paddings.TopKey], ['bottom', Paddings.BottomKey]];
        for (const [side, key] of sides) {
            const source: any = sources.filter((paddings: any) => paddings && paddings.hasKey(key))[0];
            if (source && source[side] >= 0) {
                result[side] = source[side];
            }
        }
        return result;
    }

    /** The sides a paddings object sets (`hasKey`), by side name. */
    private getCellPaddingValues(paddings: TableCell['cellFormat']['paddings'] | undefined,
                                 result: { [side: string]: number } = {}): { [side: string]: number } {
        if (paddings) {
            const sides: [number, 'left' | 'right' | 'top' | 'bottom'][] = [[Paddings.LeftKey, 'left'], [Paddings.RightKey, 'right'],
                [Paddings.TopKey, 'top'], [Paddings.BottomKey, 'bottom']];
            for (const [key, side] of sides) {
                if (paddings.hasKey(key)) { result[side as string] = paddings[side as string]; }
            }
        }
        return result;
    }

    /**
     * The paddings of a cell with its own `w:tcMar`. Same as DocIO `CellFormat.SamePaddingsAsTable = false`, which first
     * imports the owner row's paddings (`w:tblPrEx/w:tblCellMar`) and then the sides the cell sets.
     */
    private getOwnCellPaddings(cell: TableCell, row: TableRow | undefined): { [side: string]: number } {
        const rowPaddings: TableCell['cellFormat']['paddings'] | undefined = row && row.rowFormat ? row.rowFormat.paddings : undefined;
        return this.getCellPaddingValues(cell.cellFormat.paddings, this.getCellPaddingValues(rowPaddings));
    }

    /** The value of a cell property in the first table style of the chain that sets it. */
    private getTableStyleCellValue(styles: any[], name: string): any {
        for (const style of styles) {
            const value: any = this.readMember(style.cellProperties, name);
            if (!isNullOrUndefined(value)) {
                return value;
            }
        }
        return undefined;
    }

    /**
     * The width of a cell in points. DocIO keeps it as a 32-bit float, which `DocxImporting.cs` widens into the double `CellWidth`.
     * DocIO sets the cell width from the table grid (`UpdateCellWidth`), not from `w:tcW`; `w:tcW` is only the preferred width.
     * The grid is rebuilt from the cell widths only for a fixed layout table, so that one keeps the cell width.
     */
    private getCellWidth(cell: TableCell, row: TableRow | undefined): number {
        const table: any = row ? row.ownerTable : undefined;
        if (!table || !table.tableFormat.isAutoResized) {
            return toFloat32(cell.width);
        }
        const before: any = (row.rowFormat as any).gridBefore;
        if (typeof before === 'number' && before > 0 && typeof table.cellWidthFromGridTwips === 'function') {
            // `effectiveCellWidthPoints` does not count the grid columns that the row skips before its first cell.
            const cells: TableCell[] = row.cells.toArray();
            let column: number = before;
            for (let i: number = 0; i < cells.length && cells[parseInt(i.toString(), 10)] !== cell; i++) {
                column += cells[parseInt(i.toString(), 10)].cellFormat.columnSpan || 1;
            }
            return toFloat32(table.cellWidthFromGridTwips(table.gridColumnWidthsTwips(), column, cell.cellFormat.columnSpan || 1) / 20);
        }
        return toFloat32(table.effectiveCellWidthPoints(cell));
    }

    private applyCellFormatFrom(cell: TableCell, row: TableRow | undefined, target: WCellFormat, styles: any[] = []): void {
        const format: TableCell['cellFormat'] = cell.cellFormat;
        this.applyBordersFrom(format.borders, target.borders, ['top', 'left', 'bottom', 'right']);
        this.applyDiagonalsFrom(format.borders, target.borders);
        // DocIO ParseCellFormat: direct cell paddings, otherwise non-default table-style cell paddings.
        const ownerTableForPadding: Table | undefined = row ? row.ownerTable : undefined;
        const tableStyleForPadding: any = ownerTableForPadding && ownerTableForPadding.styleId && this.document && this.document.styles
        ? this.document.styles.getTableStyle(ownerTableForPadding.styleId) : undefined;
        const stylePaddings: any = tableStyleForPadding && tableStyleForPadding.cellProperties
        ? tableStyleForPadding.cellProperties.paddings : undefined;
        const paddings: { [side: string]: number } = !format.samePaddingsAsTable ? this.getOwnCellPaddings(cell, row)
            : this.getCellPaddingValues(stylePaddings && !stylePaddings.isDefault ? stylePaddings : undefined);
        // Same as the server: a negative padding is not imported (Word handles it when it renders).
        if (paddings.left >= 0) { target.leftMargin = paddings.left; }
        if (paddings.top >= 0) { target.topMargin = paddings.top; }
        if (paddings.right >= 0) { target.rightMargin = paddings.right; }
        if (paddings.bottom >= 0) { target.bottomMargin = paddings.bottom; }
        target.cellWidth = this.getCellWidth(cell, row);
        target.columnSpan = format.columnSpan;
        const styleAlignment: any = format.hasKey(CELL_VERTICAL_ALIGNMENT_KEY) ? undefined : this.getTableStyleCellValue(styles, 'verticalAlignment');
        target.verticalAlignment = this.getCellVerticalAlignment(styleAlignment || format.verticalAlignment);
        const preferred: { type: string; value: number } | undefined = cell.preferredWidth;
        if (preferred && preferred.value > 0 && (preferred.type === 'dxa' || preferred.type === 'pct')) {
            target.preferredWidthType = this.getWidthType(preferred.type);
            target.preferredWidth = this.getWidthValue(preferred);
        } else {
            target.preferredWidthType = 'Auto';
        }
        // A row-level fill applies to cells that have no shading of their own.
        // Same as the server: a w:shd fill (even "auto", which DocIO stores as an empty BackColor) is the cell's own value, so the
        // table style fill no longer applies. `backColor` is undefined only when the cell has no fill.
        const hasOwnShading: boolean = format.backColor !== undefined || (typeof format.backColor === 'string' ? /^#?[0-9a-f]{6}$/i.test(format.backColor) :
                                        !!this.getColor(format.backColor)) || !!this.getTypedPattern(format);
        if (!hasOwnShading && row && row.rowFormat.backColor) {
            this.applyShadingFrom(row.rowFormat.backColor, target.shading, row.rowFormat);
        } else if (!hasOwnShading && !format.hasKey(CELL_SHADING_COLOR_KEY)) {
            // DocIO merges the shading of the table style into the cells that have none (WTable.ApplyBaseStyleFormats).
            this.applyShadingFrom(this.getTableStyleCellValue(styles, 'backgroundColor'), target.shading, {
                foreColor: this.getTableStyleCellValue(styles, 'foreColor'), textureStyle: this.getTableStyleCellValue(styles, 'textureStyle')
            });
        } else {
            this.applyShadingFrom(format.backColor, target.shading, format);
        }
    }

    /**
     * The table style and the styles it is based on, nearest first. The layout has no table style properties,
     * so the converter copies them onto cell paragraphs and runs like DocIO's CopyParagraphPropertiesFromTableStyle.
     */
    private getTableStyleChain(table: Table, position?: TableCellPosition): any[] {
        const styles: any = this.document ? this.document.styles : undefined;
        const chain: any[] = [];
        let style: any = styles && table.styleId ? styles.getTableStyle(table.styleId) : undefined;
        for (let depth: number = 0; style && depth < 10; depth++) {
            if (position) {
                // The region formatting of a style (first row, banding, ...) wins over the style's own format.
                for (const region of this.getConditionalRegions(table, position)) {
                    const conditional: any = this.findConditionalStyle(style, region);
                    if (conditional) {
                        chain.push(conditional);
                    }
                }
            }
            chain.push(style);
            style = style.basedOnId && styles ? styles.getTableStyle(style.basedOnId) : undefined;
        }
        return chain;
    }

    private findConditionalStyle(style: any, region: string): any {
        const collection: any = style.conditionalFormattingStyles;
        return collection && typeof collection.findByType === 'function' ? collection.findByType(region) : undefined;
    }

    /**
     * The first and last row and column formats that apply to a table: the option is on and the table style, or a style it is based on,
     * defines the format. The rows after the first that repeat as header rows take the first row format too (WTable.ApplyBaseStyleFormats).
     */
    private getTableStyleRegions(table: Table, rows: TableRow[]): TableStyleRegions {
        const t: any = table;
        const styles: any[] = this.getTableStyleChain(table);
        const isDefined: (region: string) => boolean = (region: string): boolean =>
            styles.some((style: any) => !isNullOrUndefined(this.findConditionalStyle(style, region)));
        const regions: TableStyleRegions = {
            firstRow: !!t.applyStyleForFirstRow && isDefined('firstRow'),
            lastRow: !!t.applyStyleForLastRow && isDefined('lastRow'),
            firstColumn: !!t.applyStyleForFirstColumn && isDefined(ConditionalFormattingType.FirstColumn),
            lastColumn: !!t.applyStyleForLastColumn && isDefined(ConditionalFormattingType.LastColumn),
            headerRowCount: 0
        };
        if (regions.firstRow) {
            regions.headerRowCount = 1;
            while (regions.headerRowCount < rows.length && rows[regions.headerRowCount].isHeader) {
                regions.headerRowCount++;
            }
        }
        return regions;
    }

    /** Tells whether the table style format of a row (first row, last row or band) marks it as a header row. */
    private isHeaderFromTableStyle(table: Table, position: TableCellPosition): boolean {
        const rowRegions: string[] = this.getConditionalRegions(table, position).filter((region: string) => /(Row|Horz)$/.test(region));
        return this.getTableStyleChain(table).some((style: any) => rowRegions.some((region: string) => {
            const conditional: any = this.findConditionalStyle(style, region);
            return !!conditional && !!conditional.rowProperties && conditional.rowProperties.isHeader === true;
        }));
    }

    /**
     * The table style regions that apply to a cell, highest priority first (the order Word applies them in reverse):
     * corner cells, first/last row, first/last column, row bands, column bands, whole table. They come from the typed
     * `Table.applyStyleFor*` flags, `rowBandSize` and `columnBandSize`, like the server's table-style copy for a cell's paragraphs and runs.
     */
    private getConditionalRegions(table: Table, position: TableCellPosition): string[] {
        const t: any = table;
        const isTop: boolean = !!t.applyStyleForFirstRow && position.row === 0;
        const isBottom: boolean = !!t.applyStyleForLastRow && position.row === position.rowCount - 1 && position.row > 0;
        const isLeft: boolean = !!t.applyStyleForFirstColumn && position.column === 0;
        const isRight: boolean = !!t.applyStyleForLastColumn && position.column === position.columnCount - 1 && position.column > 0;
        const regions: string[] = [];
        if (isTop && isLeft) { regions.push('nwCell'); }
        if (isTop && isRight) { regions.push('neCell'); }
        if (isBottom && isLeft) { regions.push('swCell'); }
        if (isBottom && isRight) { regions.push('seCell'); }
        // A first or last row or column that the style does not define takes the banding, as in DocIO.
        const isFirstRow: boolean = position.row < position.regions.headerRowCount;
        const isLastRow: boolean = isBottom && position.regions.lastRow && !isFirstRow;
        const isFirstColumn: boolean = isLeft && position.regions.firstColumn;
        const isLastColumn: boolean = isRight && position.regions.lastColumn;
        if (isFirstRow) { regions.push('firstRow'); }
        if (isLastRow) { regions.push('lastRow'); }
        if (isFirstColumn) { regions.push(ConditionalFormattingType.FirstColumn); }
        if (isLastColumn) { regions.push(ConditionalFormattingType.LastColumn); }
        if (t.applyStyleForBandedRows && !isFirstRow && !isLastRow) {
            const bandSize: number = t.rowBandSize > 0 ? t.rowBandSize : 1;
            const index: number = Math.floor((position.row - position.regions.headerRowCount) / bandSize);
            regions.push(index % 2 === 0 ? 'band1Horz' : 'band2Horz');
        }
        if (t.applyStyleForBandedColumns && !isFirstColumn && !isLastColumn) {
            const columnBandSize: number = t.columnBandSize > 0 ? t.columnBandSize : 1;
            const index: number = Math.floor((position.column - (position.regions.firstColumn ? 1 : 0)) / columnBandSize);
            regions.push(index % 2 === 0 ? 'band1Vert' : 'band2Vert');
        }
        regions.push('wholeTable');
        return regions;
    }

    /**
     * The cell borders of the table style regions (for example the bottom edge of the first row in "Grid Table 1 Light") fill the edges
     * the cell does not set itself. DocIO resolves them into the cell borders before the server reads them; the layout has no table style.
     * The chain is highest priority first, so the first region that defines an edge wins.
     */
    private applyConditionalCellBorders(chain: any[], target: WBorders, table: Table,
                                        position: { row: number, column: number, rowCount: number, columnCount: number }): void {
        target.isParsing = true;
        for (const edge of ['top', 'left', 'bottom', 'right']) {
            const border: WBorder = this.getBorderTarget(target, edge);
            if (border.lineStyle !== 'None' || border.hasNoneStyle) {
                continue;
            }
            for (const style of chain) {
                const properties: any = style.cellProperties;
                // The server's UpdateRowBorders/UpdateColumnBorders skip a region whose borders are all None (`Borders.NoBorder`).
                if (properties && properties.borders && this.hasNoBorder(properties.borders)) {
                    continue;
                }
                const source: any = properties && properties.borders ?
                    this.getRegionEdgeBorder(style, properties.borders, edge, table, position) : undefined;
                if (source && (source.isBorderDefined === true || this.getLineStyle(source.borderType) !== 'None')) {
                    this.applyBorderFrom(source, border);
                    break;
                }
            }
        }
        target.isParsing = false;
    }

    /** DocIO's `Borders.NoBorder`: left, right, top, bottom and horizontal are all of border type None. */
    private hasNoBorder(borders: any): boolean {
        return ['left', 'right', 'top', 'bottom', 'horizontal'].every((edge: string) =>
            !borders[edge] || this.getLineStyle(borders[edge].borderType) === 'None');
    }

    /**
     * The border a column table style region gives to the top or bottom edge of a cell, as DocIO's WTable.UpdateColumnBorders: the
     * region's own edge is used only at the table's outer edge, inside the table the region's insideH applies (a cleared one falls
     * back to the table's vertical border, as the server does). Row regions are handled by getRowRegionBorder.
     */
    private getRegionEdgeBorder(style: any, borders: any, edge: string, table: Table,
                                position: { row: number, column: number, rowCount: number, columnCount: number }): any {
        const type: string | undefined = style.conditionalFormattingType;
        const isColumnRegion: boolean = type !== undefined && ['firstCol', 'lastCol', 'band1Vert', 'band2Vert', 'nwCell', 'neCell', 'swCell', 'seCell'].indexOf(type) !== -1;
        if (type === undefined || !isColumnRegion || (edge !== 'top' && edge !== 'bottom')) {
            return this.getRowRegionBorder(style, borders, edge, position.column, position.columnCount);
        }
        const index: number = position.row;
        const count: number = position.rowCount;
        const isBanded: boolean = type.indexOf('band') === 0;
        const isStart: boolean = edge === 'top';
        const isOuter: boolean = isStart ? index === 0 : index === count - 1;
        const inside: any = borders.horizontal;
        // The server's isLeftRightWidthapplicable: banded column regions do not give the outer edge.
        if (isOuter) {
            const outer: any = !isBanded ? borders[edge] : undefined;
            return outer && outer.isBorderDefined === true ? outer : this.getInsideRegionBorder(inside, index, count, isStart, true, table);
        }
        return this.getInsideRegionBorder(inside, index, count, isStart, true, table);
    }

    private getInsideRegionBorder(inside: any, index: number, count: number, isStart: boolean, isColumnRegion: boolean, table: Table): any {
        // Bottom/right takes the inside border when the cell is not the last one; top/left when it is not the first.
        const applies: boolean = isStart ? index > 0 && index < count : index < count - 1;
        if (!inside || inside.isBorderDefined !== true || !applies) {
            return undefined;
        }
        if (isColumnRegion && inside.borderType === 'nil') {
            const horizontal: any = this.getResolvedTableBorder(table, 'horizontal');
            if (horizontal && horizontal.isBorderDefined === true && horizontal.borderType !== 'none') {
                return this.getResolvedTableBorder(table, 'vertical') || inside;
            }
        }
        return inside;
    }

    /** The table border after the table style is applied as base (the server's TableFormat.Borders). */
    private getResolvedTableBorder(table: Table, edge: string): any {
        const direct: any = table.tableFormat.borders ? (table.tableFormat.borders as any)[edge] : undefined;
        if (direct && direct.isBorderDefined === true) {
            return direct;
        }
        const styles: any = this.document ? this.document.styles : undefined;
        let style: any = styles && table.styleId ? styles.getTableStyle(table.styleId) : undefined;
        for (let depth: number = 0; style && depth < 10; depth++) {
            const borders: any = style.tableProperties ? style.tableProperties.borders : undefined;
            if (borders && borders[edge] && borders[edge].isBorderDefined === true) {
                return borders[edge];
            }
            style = style.basedOnId && styles ? styles.getTableStyle(style.basedOnId) : undefined;
        }
        return undefined;
    }

    /**
     * Same as the server's `WTable.UpdateRowBorders` for a row region (first row, last row, row bands): its left border applies to the
     * first cell only, its right border to the last cell only, and its inside vertical border (when set) to the edges between cells.
     */
    private getRowRegionBorder(style: any, borders: any, edge: string, column: number, columnCount: number): any {
        const type: string = style.conditionalFormattingType;
        const isRowRegion: boolean = type === 'firstRow' || type === 'lastRow' || type === 'band1Horz' || type === 'band2Horz';
        if (!isRowRegion || (edge !== 'left' && edge !== 'right')) {
            return borders[edge];
        }
        const vertical: any = borders.vertical;
        const hasVertical: boolean = !!vertical && (vertical.isBorderDefined === true || this.getLineStyle(vertical.borderType) !== 'None');
        if (edge === 'left') {
            if (column > 0 && hasVertical) { return vertical; }
            return column === 0 ? borders.left : undefined;
        }
        if (column < columnCount - 1 && hasVertical) { return vertical; }
        return column === columnCount - 1 ? borders.right : undefined;
    }

    /** Table style borders fill the edges the table does not set itself, since the layout has no table style properties. */
    private applyTableStyleBorders(table: Table, target: WBorders): void {
        const edges: string[] = ['top', 'left', 'bottom', 'right', 'horizontal', 'vertical'];
        const styles: any = this.document ? this.document.styles : undefined;
        let style: any = styles && table.styleId ? styles.getTableStyle(table.styleId) : undefined;
        for (let depth: number = 0; style && depth < 10; depth++) {
            const borders: any = style.tableProperties ? style.tableProperties.borders : undefined;
            if (borders) {
                target.isParsing = true;
                for (const edge of edges) {
                    const border: WBorder = this.getBorderTarget(target, edge);
                    if (border.lineStyle === 'None' && !border.hasNoneStyle) {
                        this.applyBorderFrom(borders[edge], border);
                    }
                }
                target.isParsing = false;
            }
            style = style.basedOnId && styles ? styles.getTableStyle(style.basedOnId) : undefined;
        }
    }

    /** Diagonals of a table, row or cell: `Borders.diagonalUp` (top right to bottom left) and `Borders.diagonalDown` (top left to bottom right). */
    private applyDiagonalsFrom(borders: any, target: WBorders): void {
        target.isParsing = true;
        const diagonals: [WBorder, string][] = [[target.diagonalUp, 'diagonalUp'], [target.diagonalDown, 'diagonalDown']];
        for (const [border, key] of diagonals) {
            const diagonal: any = borders ? borders[key] : undefined;
            if (diagonal === undefined || diagonal === null) {
                continue;
            }
            const style: LineStyle = this.getLineStyle(diagonal.borderType);
            if (style === 'None') {
                // An explicit none overrides the table style, as for the other edges.
                if (diagonal.isBorderDefined === true || diagonal.hasNoneStyle === true) {
                    border.lineStyle = 'None';
                    border.hasNoneStyle = true;
                }
                continue;
            }
            const color: string = typeof diagonal.color === 'string' && diagonal.color === 'auto' ? '' : this.getColor(diagonal.color);
            if (color) {
                border.color = color;
            }
            border.lineStyle = style;
            border.lineWidth = diagonal.lineWidth;
            if (diagonal.shadow) {
                border.shadow = true;
            }
        }
        target.isParsing = false;
    }

    private applyBordersFrom(borders: any, target: WBorders, edges: string[]): void {
        target.isParsing = true;
        for (const edge of edges) {
            this.applyBorderFrom(borders ? borders[edge] : undefined, this.getBorderTarget(target, edge));
        }
        target.isParsing = false;
    }

    /** Applies one border edge; an edge that carries nothing to write is left untouched. */
    private applyBorderFrom(border: any, target: WBorder): void {
        const style: LineStyle = border ? this.getLineStyle(border.borderType) : 'None';
        if (style === 'None') {
            // `borderType` is None for an unset edge too; `isBorderDefined` is true only for an explicit `w:val="none"`/`nil`, which
            // must override the table style (as the server's HasNoneStyle does).
            if (border && border.borderType === 'none' && border.isBorderDefined === true) {
                target.lineStyle = 'None';
                target.hasNoneStyle = true;
            }
            return;
        }
        const color: string = typeof border.color === 'string' && border.color === 'auto' ? '' : this.getColor(border.color);
        if (color) {
            target.color = color;
        } else if (border.borderType !== 'none' && border.borderType !== 'nil') {
            // DocIO ConvertBorder: visible borders with an empty color resolve to black.
            target.color = '#000000';
        }
        target.lineStyle = style;
        target.lineWidth = border.lineWidth;
        const rawSpace: number | undefined = typeof border.readSpacePoints === 'function' ? border.readSpacePoints() : border.space;
        // The server's DocIO Border.Space keeps 5 bits (dptSpace): Math.Round(value) & 0x1F, so w:space="50" becomes 18 points.
        const space: number = rawSpace ? Math.round(rawSpace) & 0x1F : 0;
        if (space) {
            target.space = space;
        }
        target.shadow = !!border.shadow;
    }

    private getBorderTarget(borders: WBorders, edge: string): WBorder {
        switch (edge) {
        case 'top':
            return borders.top;
        case 'bottom':
            return borders.bottom;
        case 'left':
            return borders.left;
        case 'right':
            return borders.right;
        case 'horizontal':
            return borders.horizontal;
        default:
            return borders.vertical;
        }
    }

    /** The shading pattern of a format: `CellFormat.textureStyle`, or `shadingPattern` where a format exposes that instead. */
    private getTypedPattern(format: any): string | undefined {
        const own: any = format ? format.textureStyle : undefined;
        const pattern: any = typeof own === 'string' && own !== 'clear' && own !== 'nil' ? own : (format ? format.shadingPattern : undefined);
        return typeof pattern === 'string' && pattern !== 'clear' && pattern !== 'nil' ? pattern : undefined;
    }

    /**
     * `format` is the table, row or cell format; its `foreColor` and `shadingPattern` are used when ej2-docx exposes them.
     */
    private applyShadingFrom(backColor: string | Color | undefined, target: WShading, format?: any): void {
        // A w:fill that is not a hex colour (for example "empty") is no fill, as in the server import.
        const background: string = typeof backColor === 'string' && !/^#?[0-9a-f]{6}$/i.test(backColor) ? '' : this.getColor(backColor);
        if (background) {
            target.backgroundColor = background;
        }
        const foreColor: any = format ? format.foreColor : undefined;
        if (foreColor !== undefined && foreColor !== null && foreColor !== 'auto') {
            const fore: string = this.getColor(foreColor);
            if (fore) {
                target.foregroundColor = fore;
            }
        }
        const texture: TextureStyle | undefined = this.getTextureStyle(this.getTypedPattern(format));
        if (texture) {
            target.textureStyle = texture;
        }
    }

    /**
     * Builds the blocks of a body, cell or section straight from the ej2-docx items (SfdtReader.parseTextBody).
     */
    private buildBody(items: BodyItem[], container: Widget, isSectionBreak?: boolean, skipAddEmptyPara?: boolean): void {
        let count: number = 0;
        for (let index: number = 0; index < items.length; index++) {
            const item: BodyItem = items[parseInt(index.toString(), 10)];
            if (item instanceof BlockContentControl) {
                this.buildBlockContentControl(item, container, items[index + 1]);
                count++;
                continue;
            }
            const block: any = item;
            if (block && (block.items !== undefined || block.paragraphFormat !== undefined || block.style !== undefined)) {
                this.buildParagraph(block, container, items[index + 1], index > 0 && (items[index - 1] as any).rows !== undefined,
                                    isSectionBreak && index === items.length - 1);
                count++;
            } else if (block && block.rows !== undefined) {
                this.buildTable(block as Table, container);
                count++;
            } else if (block instanceof AlternateChunk) {
                // DocxImporting.ParseTextBody: an AlternateChunk (MHT/HTML/RTF content that is not expanded) becomes one empty paragraph.
                this.buildParagraph(undefined, container);
                count++;
            }
        }
        // A header or footer without content stays empty; the layout adds its paragraph (ParseTextBody skipAddEmptyPara).
        if (count === 0 && !skipAddEmptyPara) {
            this.buildParagraph(undefined, container);
        }
        const last: any = container.childWidgets[container.childWidgets.length - 1];
        if (isSectionBreak && last instanceof ParagraphWidget && last.childWidgets.every((l: LineWidget) => l.children.length === 0)) {
            // The empty last paragraph of a section that is followed by another section only carries the section break.
            last.isSectionBreak = container.childWidgets.length > 1;
        }
    }

    /** Tells whether a block starts with a paragraph that has `pageBreakBefore` (DocIO's IsAppendPageBreak). */
    private startsWithPageBreak(item: BodyItem | undefined): boolean {
        if (item instanceof BlockContentControl) {
            const first: BodyItem | undefined = item.body.items.toArray()[0];
            return this.startsWithPageBreak(first);
        }
        const block: any = item;
        if (block && block.rows !== undefined) {
            const rows: TableRow[] = (block as Table).rows.toArray();
            const cells: TableCell[] = rows.length > 0 ? rows[0].cells.toArray() : [];
            return cells.length > 0 && this.startsWithPageBreak(cells[0].items.toArray()[0]);
        }
        return !!block && block.paragraphFormat !== undefined && this.hasPageBreakBefore(block);
    }

    /** Page break before of a paragraph: its own value, else the one of its style chain (DocIO resolves it through the style). */
    private hasPageBreakBefore(paragraph: any): boolean {
        const own: boolean | undefined = paragraph.paragraphFormat ? paragraph.paragraphFormat.pageBreakBefore : undefined;
        if (own !== undefined) {
            return own === true;
        }
        const styles: any = this.document ? this.document.styles : undefined;
        let style: any = styles && paragraph.styleId ? styles.getParagraphStyle(paragraph.styleId) : undefined;
        for (let depth: number = 0; style && depth < 10; depth++) {
            const value: boolean | undefined = style.paragraphFormat ? style.paragraphFormat.pageBreakBefore : undefined;
            if (value !== undefined) {
                return value === true;
            }
            style = style.basedOnId ? styles.getParagraphStyle(style.basedOnId) : undefined;
        }
        return false;
    }

    private buildParagraph(source: any | undefined, container: Widget, next?: BodyItem, afterTable?: boolean, isSectionLast?: boolean): void {
        const helper: DocxRenderer = this.documentHelper;
        const paragraph: ParagraphWidget = new ParagraphWidget();
        paragraph.characterFormat = new WCharacterFormat(paragraph, helper);
        paragraph.paragraphFormat = new WParagraphFormat(paragraph);
        const line: LineWidget = helper.layout.addLineWidget(paragraph);
        let styleName: string = 'Normal';
        // A text box in this paragraph builds its own paragraphs, so the name of the outer paragraph style is put back at the end.
        const outerStyleName: string = this.paragraphStyleName;
        if (source) {
            if (afterTable && source.paragraphFormat && this.hasPageBreakBefore(source)) {
                // Same as DocIO: a paragraph with page break before that follows a table starts with a page break.
                const pageBreakBefore: TextElementBox = new TextElementBox();
                pageBreakBefore.text = '\f';
                if (!this.isPageBreakInsideTable) { this.addElement(pageBreakBefore, line, undefined); }
            }
            this.isTocParagraph = /^TOC\d*$/i.test(String(source.styleId || source.style || ''));
            this.paragraphHasTab = this.hasTabCharacter(source.items);
            const sourceStyleId: string | undefined = source.styleId || source.style;
            this.paragraphStyleName = sourceStyleId && Object.prototype.hasOwnProperty.call(this.styleNames, sourceStyleId)
                ? this.styleNames[sourceStyleId] : 'Normal';
            this.buildInlineItems(source.items, line, paragraph);
            this.paragraphHasTab = false;
            this.isTocParagraph = false;
            // The editor has no page break before property, so a page break ends the paragraph that precedes it.
            const lastChild: ElementBox | undefined = line.children[line.children.length - 1];
            if (!this.isPageBreakInsideTable && this.startsWithPageBreak(next) && !(lastChild instanceof TextElementBox && lastChild.text === '\f')) {
                const pageBreak: TextElementBox = new TextElementBox();
                pageBreak.text = '\f';
                this.addElement(pageBreak, line, undefined);
            }
            // SfdtReader.parseBody: the empty last paragraph of a section followed by another section gets no character format,
            // paragraph format or style; it only carries the section break.
            if (isSectionLast && line.children.length === 0) {
                container.childWidgets.push(paragraph);
                paragraph.index = container.childWidgets.length - 1;
                paragraph.containerWidget = container;
                return;
            }
            this.applyCharacterFormatFrom(source.breakCharacterFormat, paragraph.characterFormat);
            this.applyTableStyleCharacterFormat(paragraph.characterFormat, true);
            this.applyParagraphMarkRevisions(source.breakCharacterFormat, paragraph);
            const ownStyleId: string | undefined = source.styleId || source.style;
            // ej2-docx resolves the spacing of a paragraph without its own style to the document defaults and skips the Normal style
            // (here w:spacing w:after="0" w:line="240"), so only the spacing written on the paragraph is kept and Normal supplies the rest.
            this.applyParagraphFormatFrom(!ownStyleId || ownStyleId === 'Normal'
                ? this.getDirectSpacingFormat(source.paragraphFormat) : source.paragraphFormat, paragraph.paragraphFormat);
            // DocIO CopyParagraphPropertiesFromTableStyle: left and first line indent come from the table style only for a paragraph that is not in a list.
            const inList: boolean = !isNullOrUndefined(source.listFormat) && !isNullOrUndefined(source.listFormat.listId) && source.listFormat.listId >= 0;
            this.applyTableStyleParagraphFormat(paragraph.paragraphFormat, inList);
            const styleId: string | undefined = source.styleId || source.style;
            if (styleId && Object.prototype.hasOwnProperty.call(this.styleNames, styleId)) {
                styleName = this.styleNames[styleId];
            }
            this.applyListFormatFrom(source.listFormat, paragraph.paragraphFormat.listFormat, helper.styles.findByName(styleName, 'Paragraph') as WParagraphStyle);
            this.clearStyleIndentForNoList(source, paragraph);
        } else {
            paragraph.paragraphFormat.listFormat = new WListFormat(paragraph.paragraphFormat);
        }
        const style: Object = helper.styles.findByName(styleName, 'Paragraph');
        if (style) {
            paragraph.paragraphFormat.applyStyle(style as WStyle);
        }
        if (source) {
            this.applyListLevelIndent(source, paragraph, style as WParagraphStyle);
        }
        this.paragraphStyleName = outerStyleName;
        container.childWidgets.push(paragraph);
        paragraph.index = container.childWidgets.length - 1;
        paragraph.containerWidget = container;
    }

    /**
     * ej2-docx reports the spacing of a paragraph without its own spacing as the resolved document default (8 pt after, 1.08 lines).
     * The Normal style (and in a table, the table style: DocIO CopyParagraphPropertiesFromTableStyle) wins over the document defaults,
     * so for a paragraph without its own style only the spacing written on the paragraph itself is kept, read from `spacingValue`.
     */
    private getDirectSpacingFormat(format: any): any {
        if (isNullOrUndefined(format)) {
            return format;
        }
        const direct: any = format.spacingValue || {};
        const keep: (own: boolean, value: any) => { value: any } = (own: boolean, value: any): { value: any } => ({ value: own ? value : undefined });
        return Object.create(format, {
            beforeSpacing: keep(direct.before !== undefined, format.beforeSpacing),
            afterSpacing: keep(direct.after !== undefined, format.afterSpacing),
            beforeAutospacing: keep(direct.beforeAutospacing !== undefined, format.beforeAutospacing),
            afterAutospacing: keep(direct.afterAutospacing !== undefined, format.afterAutospacing),
            lineSpacing: keep(direct.line !== undefined, format.lineSpacing),
            lineSpacingCount: keep(direct.line !== undefined, format.lineSpacingCount),
            lineSpacingRule: keep(direct.lineRule !== undefined, format.lineSpacingRule)
        });
    }

    /**
     * `w:numId` 0 (no list): the server writes only the indentation set on the paragraph itself and the editor then shows no indent
     * from the style (the list id is -1). ej2-docx returns the style indentation (e.g. List Paragraph, 0.5 inch) as the paragraph
     * value, so it is dropped here unless the paragraph has its own `w:ind`, read from `indentsValue`.
     */
    private clearStyleIndentForNoList(source: any, paragraph: ParagraphWidget): void {
        if (!source.listFormat || source.listFormat.listId !== 0) {
            return;
        }
        const direct: any = source.paragraphFormat ? (source.paragraphFormat as any).indentsValue : undefined;
        if (!direct || (direct.left === undefined && direct.start === undefined)) {
            paragraph.paragraphFormat.clearPropertyValue('leftIndent');
        }
        if (!direct || (direct.firstLine === undefined && direct.hanging === undefined)) {
            paragraph.paragraphFormat.clearPropertyValue('firstLineIndent');
        }
    }

    /**
     * Same as Word and the server import: the indentation of the list level wins over the indentation of the paragraph style
     * (e.g. List Paragraph, 0.5 inch) when the numbering is set on the paragraph itself and the paragraph has no `w:ind` of its own.
     * ej2-docx returns the style indentation as the paragraph value, so the direct values are read from `indentsValue`.
     */
    private applyListLevelIndent(source: any, paragraph: ParagraphWidget, style: WParagraphStyle | undefined): void {
        const listFormat: WListFormat = paragraph.paragraphFormat.listFormat;
        if (isNullOrUndefined(listFormat) || isNullOrUndefined(listFormat.listId) || listFormat.listId < 0) {
            return;
        }
        const styleList: WListFormat | undefined = style && style.paragraphFormat ? style.paragraphFormat.listFormat : undefined;
        const listFromStyle: boolean = !!styleList && !isNullOrUndefined(styleList.listId) && styleList.listId >= 0;
        const level: WListLevel = listFormat.listLevel;
        const direct: any = source.paragraphFormat ? (source.paragraphFormat as any).indentsValue : undefined;
        if (isNullOrUndefined(level) || isNullOrUndefined(level.paragraphFormat)) {
            return;
        }
        // Numbering given by the paragraph style: the style's own `w:ind` wins over the level indent, otherwise the level indent applies
        // (an empty `w:ind` on the paragraph or style carries no value and must not reset it to 0).
        const styleId: string | undefined = source.styleId || source.style;
        const styleLeft: boolean = listFromStyle && this.styleChainHasIndent(styleId, ['left', 'start']);
        const styleFirst: boolean = listFromStyle && this.styleChainHasIndent(styleId, ['firstLine', 'hanging']);
        const hasLeft: boolean = styleLeft || (!!direct && (direct.left !== undefined || direct.start !== undefined));
        const hasFirst: boolean = styleFirst || (!!direct && (direct.firstLine !== undefined || direct.hanging !== undefined));
        if (listFromStyle && hasLeft && hasFirst) {
            return;
        }
        // The level indent is written on the paragraph only when the paragraph would not resolve to it by itself. Otherwise the paragraph
        // keeps no indent of its own, as for a list applied in the editor, so it is not left behind when the list is cleared.
        if (!hasLeft && level.paragraphFormat.hasValue('leftIndent')) {
            paragraph.paragraphFormat.clearPropertyValue('leftIndent');
            if (paragraph.paragraphFormat.leftIndent !== level.paragraphFormat.leftIndent) {
                paragraph.paragraphFormat.leftIndent = level.paragraphFormat.leftIndent;
            }
        }
        if (!hasFirst && level.paragraphFormat.hasValue('firstLineIndent')) {
            paragraph.paragraphFormat.clearPropertyValue('firstLineIndent');
            if (paragraph.paragraphFormat.firstLineIndent !== level.paragraphFormat.firstLineIndent) {
                paragraph.paragraphFormat.firstLineIndent = level.paragraphFormat.firstLineIndent;
            }
        }
    }

    /** True when the paragraph style, or a style it is based on, writes one of these `w:ind` members itself. */
    private styleChainHasIndent(styleId: string | undefined, members: string[]): boolean {
        const styles: any = this.document ? this.document.styles : undefined;
        let style: any = styles && styleId ? styles.getStyle(styleId) : undefined;
        for (let depth: number = 0; style && depth < 20; depth++) {
            const indents: any = style.paragraphFormat ? style.paragraphFormat.indentsValue : undefined;
            if (indents && members.some((member: string) => indents[member] !== undefined)) {
                return true;
            }
            style = style.basedOnId ? styles.getStyle(style.basedOnId) : undefined;
        }
        return false;
    }

    /** True when the paragraph has a normal tab (a `w:tab` or a tab character in a run), as the server checks `Text.Contains('\t')`. */
    private hasTabCharacter(itemsCollection: any): boolean {
        const items: any[] = itemsCollection && itemsCollection.toArray ? itemsCollection.toArray() : (itemsCollection || []);
        for (const item of items) {
            if ((item && typeof item.text === 'string' && item.text.indexOf('\t') >= 0)) {
                return true;
            }
            // The server's `dlsParagraph.Text` includes the result of a hyperlink, so a tab inside `w:hyperlink` counts too.
            const nested: any[] | undefined = item instanceof Hyperlink ? this.getHyperlinkItems(item) : this.getMarkupItems(item);
            if (nested && this.hasTabCharacter(nested)) {
                return true;
            }
        }
        return false;
    }

    private buildInlineItems(itemsCollection: any, line: LineWidget, paragraph: ParagraphWidget): void {
        const items: any[] = itemsCollection && itemsCollection.toArray ? itemsCollection.toArray() : (itemsCollection || []);
        let chain: { [key: string]: string } = {};
        for (let itemIndex: number = 0; itemIndex < items.length; itemIndex++) {
            const item: any = items[parseInt(itemIndex.toString(), 10)];
            // DocxImporting.ParsePicture: a hidden picture that sits right before a field is skipped.
            const following: any = items[itemIndex + 1];
            const hiddenCandidate: Picture | DrawingShape | undefined = this.getPicture(item) || this.getShape(item);
            if (hiddenCandidate && hiddenCandidate.visible === false && (following instanceof Field || following instanceof FieldMark)) {
                continue;
            }

            const nested: any[] | undefined = item instanceof Hyperlink && !this.isLinkWithContent(item) ? this.getHyperlinkItems(item)
                : this.getMarkupItems(item);
            if (item instanceof InlineContentControl || nested) {
                // The tracked changes around the whole element are on the element itself, and cover everything in it.
                const covering: any[] = typeof item.listRevisionsInternal === 'function' ? item.listRevisionsInternal().slice() : [];
                const first: number = line.children.length;
                this.trackChangeDepth += covering.length > 0 ? 1 : 0;
                if (item instanceof InlineContentControl) {
                    this.buildInlineContentControl(item, line, paragraph);
                } else {
                    this.buildInlineItems(nested, line, paragraph);
                }
                this.trackChangeDepth -= covering.length > 0 ? 1 : 0;
                if (covering.length > 0) {
                    chain = this.applyItemRevisions(covering, chain, line, first, paragraph);
                }
                continue;
            }
            const change: any = item instanceof RunTrackChange ? item : (item && item.type === 'featureInline' ? item.value : undefined);
            if (change instanceof RunTrackChange) {
                const revisionId: string = this.createRevision(change.author, change.date, this.trackChangeType(change.kind));
                const start: number = line.children.length;
                const members: any[] = typeof change.contentItems === 'function' ? change.contentItems() : change.runs.slice();
                this.trackChangeDepth++;
                this.buildInlineItems(members, line, paragraph);
                this.trackChangeDepth--;
                for (let i: number = start; i < line.children.length; i++) {
                    this.checkAndApplyRevision([revisionId], line.children[parseInt(i.toString(), 10)], paragraph);
                }
                continue;
            }
            let itemRevisions: any[] = item && typeof item.listRevisionsInternal === 'function' ? item.listRevisionsInternal().slice() : [];
            if (itemRevisions.length === 0 && item instanceof DocxFootnote) {
                // ej2-docx keeps the w:ins/w:del of a note reference on the run wrapper behind the Footnote item.
                const wrapper: any = (item as any).wrapper;
                itemRevisions = wrapper && typeof wrapper.listRevisionsInternal === 'function' ? wrapper.listRevisionsInternal().slice() : [];
            }
            const start: number = line.children.length;
            // Follows sfdt-reader (data[i + 1]): the item after a field separator decides whether hasFieldSeparator is set.
            this.nextItemIsText = following !== undefined && !(following instanceof Field || following instanceof FieldMark)
                && typeof following.text === 'string';
            this.itemHasRevision = itemRevisions.length > 0 || this.trackChangeDepth > 0;
            this.buildLiveInline(item, line, paragraph);
            chain = this.applyItemRevisions(itemRevisions, chain, line, start, paragraph);
            if (item instanceof OleObject && item.olePicture) {
                // DocxImporting: the field code, separator, picture and field end after an OLE object (4 items) are not parsed again.
                itemIndex += 4;
            }
        }
    }

    /**
     * Applies the tracked changes carried by an item (ej2-docx lists them on the item itself). Adjacent items that
     * carry an insertion or deletion of the same author share one revision, as the server revision collection does.
     */
    private applyItemRevisions(revisions: any[], chain: { [key: string]: string }, line: LineWidget, start: number, paragraph: ParagraphWidget): { [key: string]: string } {
        const next: { [key: string]: string } = {};
        const ids: string[] = [];
        for (const revision of revisions) {
            const type: EditorRevisionType | undefined = this.getRevisionType(revision.kind);
            if (type === undefined) {
                continue;
            }
            // Only insertions and deletions of one author merge when adjacent; moves stay separate (as ej2-docx groups them).
            const key: string = type + '|' + (revision.author || '');
            const merges: boolean = type === 'Insertion' || type === 'Deletion';
            if (next[key] !== undefined) {
                continue;
            }
            next[key] = merges && chain[key] !== undefined ? chain[key] : this.createRevision(revision.author, revision.date, type);
            ids.push(next[key]);
            if (merges && this.rowContentRevisions[key] === undefined) {
                this.rowContentRevisions[key] = next[key];
            }
        }
        for (let i: number = start; i < line.children.length && ids.length > 0; i++) {
            this.checkAndApplyRevision(ids, line.children[parseInt(i.toString(), 10)], paragraph);
        }
        return next;
    }

    /** The text and paragraph format of the table style regions of the current cell, merged with the highest priority last. */
    private getTableStyleFormats(): TableStyleFormats {
        if (!this.tableStyleFormats || this.tableStyleFormats.chain !== this.tableStyleChain) {
            const character: WCharacterFormat = new WCharacterFormat(undefined, this.documentHelper);
            const paragraph: WParagraphFormat = new WParagraphFormat(undefined);
            for (let i: number = this.tableStyleChain.length - 1; i >= 0; i--) {
                const style: any = this.tableStyleChain[parseInt(i.toString(), 10)];
                this.applyCharacterFormatFrom(style.characterFormat, character);
                this.applyParagraphFormatFrom(style.paragraphFormat, paragraph);
            }
            // The style of the table itself: the regions in the chain have no style id.
            const own: any = this.tableStyleChain.filter((style: any) => !isNullOrUndefined(style.styleId))[0];
            const ownCharacter: WCharacterFormat = new WCharacterFormat(undefined, this.documentHelper);
            const ownParagraph: WParagraphFormat = new WParagraphFormat(undefined);
            if (own) {
                this.applyCharacterFormatFrom(own.characterFormat, ownCharacter);
                this.applyParagraphFormatFrom(own.paragraphFormat, ownParagraph);
            }
            this.tableStyleFormats = {
                chain: this.tableStyleChain, character: character, paragraph: paragraph,
                hasOnlyParagraphFormat: TABLE_STYLE_PARAGRAPH_PROPERTIES.some((property: string) => ownParagraph.hasValue(property))
                    && !ownCharacter.hasValue('fontSize') && !ownCharacter.hasValue('fontSizeBidi')
            };
        }
        return this.tableStyleFormats;
    }

    /** Tells whether the style of the current paragraph, or a style it is based on, sets a property (DocIO's HasValueWithParent). */
    private isSetByParagraphStyle(format: 'characterFormat' | 'paragraphFormat', property: string, skipNormal?: boolean): boolean {
        let style: any = this.documentHelper.styles.findByName(this.paragraphStyleName, 'Paragraph');
        for (let depth: number = 0; style && style[format] && !(skipNormal && style.name === 'Normal') && depth < 20; depth++) {
            if (style[format].hasValue(property)) {
                return true;
            }
            style = style.basedOn;
        }
        return false;
    }

    /**
     * Copies the text properties of the table style onto a run or paragraph mark that has no value of its own, from its character style or
     * from its paragraph style (DocxImporting.CopyCharacterPropertiesFromTableStyle), since the layout has no table style.
     */
    private applyTableStyleCharacterFormat(target: WCharacterFormat, isParagraphMark?: boolean): void {
        if (this.tableStyleChain.length === 0) {
            return;
        }
        for (const property of ['fontSize', 'fontSizeBidi'] as ('fontSize' | 'fontSizeBidi')[]) {
            const size: number | undefined = this.getFontSizeOverNormal(target, property, isParagraphMark);
            if (size !== undefined) {
                target[property] = size;
            }
        }
        const source: any = this.getTableStyleFormats().character;
        const characterStyle: any = target.baseCharStyle;
        for (const property of TABLE_STYLE_CHARACTER_PROPERTIES) {
            // The server gives the East Asian font the font name of the table style when the style has no East Asian font.
            const from: string = property === 'fontFamilyFarEast' && !source.hasValue(property) ? 'fontFamily' : property;
            if (!source.hasValue(from) || target.hasValue(property)
                || (characterStyle && characterStyle.characterFormat && characterStyle.characterFormat.hasValue(property))
                || this.isSetByParagraphStyle('characterFormat', property)) {
                continue;
            }
            (target as any)[property] = source[from];
            if (property === 'kern') {
                target.isKernFont = source.isKernFont;
            }
        }
    }

    /**
     * The font size of text in a table when the Normal style sets 12 points and `overrideTableStyleFontSizeAndJustification` is off. The
     * size of Normal then does not win: the size of the table style is used, or, when the table style has only paragraph formatting, the
     * size of the document defaults (WTableCell.SetFontSizeForItem and IsOverrideStyleHierarchy in DocIO).
     */
    private getFontSizeOverNormal(target: WCharacterFormat, property: 'fontSize' | 'fontSizeBidi', isParagraphMark: boolean): number | undefined {
        const normal: any = this.documentHelper.styles.findByName('Normal', 'Paragraph');
        if (this.overrideTableStyleFontSize || target.hasValue(property) || !normal || !normal.characterFormat.hasValue(property)
            || normal.characterFormat[property] !== 12) {
            return undefined;
        }
        const formats: TableStyleFormats = this.getTableStyleFormats();
        if (formats.character.hasValue(property)) {
            const characterStyle: any = target.baseCharStyle;
            const isSetByStyle: boolean = (characterStyle && characterStyle.characterFormat && characterStyle.characterFormat.hasValue(property))
                || (this.paragraphStyleName !== 'Normal' && this.isSetByParagraphStyle('characterFormat', property));
            // DocIO does not change the paragraph mark here.
            return isParagraphMark || isSetByStyle ? undefined : formats.character[property];
        }
        return formats.hasOnlyParagraphFormat && !this.isSetByParagraphStyle('characterFormat', property, true) ? this.defaultFontSizes[property] : undefined;
    }

    /**
     * Copies the paragraph properties of the table style onto a paragraph that has no value of its own or from its paragraph style
     * (DocxImporting.CopyParagraphPropertiesFromTableStyle).
     */
    private applyTableStyleParagraphFormat(target: WParagraphFormat, inList: boolean): void {
        if (this.tableStyleChain.length === 0) {
            return;
        }
        const source: any = this.getTableStyleFormats().paragraph;
        for (const property of TABLE_STYLE_PARAGRAPH_PROPERTIES) {
            if (!source.hasValue(property) || target.hasValue(property) || this.isSetByParagraphStyle('paragraphFormat', property)
                || (inList && (property === 'leftIndent' || property === 'firstLineIndent'))) {
                continue;
            }
            (target as any)[property] = source[property];
            if (property === 'lineSpacing') {
                target.lineSpacingType = source.lineSpacingType;
            }
        }
    }

    private applyCharacterStyleFrom(format: CharacterFormat | undefined, target: WCharacterFormat): void {
        // Word shows the entries of a table of contents in the paragraph's own look, not as blue underlined links.
        if (!format || !format.characterStyle || (this.isTocHyperlink && format.characterStyle === 'Hyperlink')
            || !Object.prototype.hasOwnProperty.call(this.styleNames, format.characterStyle)) {
            return;
        }
        const style: Object = this.documentHelper.styles.findByName(this.styleNames[format.characterStyle], 'Character');
        if (style) {
            target.applyStyle(style as WStyle);
        }
    }

    private addElement(element: ElementBox, line: LineWidget, format: CharacterFormat | undefined): void {
        element.characterFormat = element.characterFormat || new WCharacterFormat(element, this.documentHelper);
        if (format) {
            this.applyCharacterFormatFrom(format, element.characterFormat);
            this.applyCharacterStyleFrom(format, element.characterFormat);
        }
        this.applyTableStyleCharacterFormat(element.characterFormat);
        if (this.shapeFontColor && !element.characterFormat.hasValue('fontColor')) {
            element.characterFormat.fontColor = this.shapeFontColor;
        }
        element.line = line;
        line.children.push(element);
    }

    private addText(text: string, format: CharacterFormat | undefined, line: LineWidget): void {
        const helper: DocxRenderer = this.documentHelper;
        let element: TextElementBox;
        const previous: ElementBox = line.children[line.children.length - 1];
        if (this.isInFieldCode && !helper.isPageField && previous instanceof TextElementBox) {
            // DocxImporting.ParseInline: all text of a field code goes into one span, so a code split over runs is still recognized.
            previous.text += text.replace(/\n/g, ' ');
            this.fieldCodeText += text;
            if (previous.text.length > 90) {
                LayoutHelperMethods.splitWordByMaxLength(previous, line, true);
            }
            return;
        }
        if (helper.isPageField) {
            const fieldBegin: FieldElementBox = helper.fieldStacks[helper.fieldStacks.length - 1];
            const lastChild: ElementBox = line.children[line.children.length - 1];
            if (this.isParseHeader && lastChild instanceof FieldTextElementBox && lastChild.fieldBegin === fieldBegin) {
                // A page field result split into several runs gives one result element in a header or footer.
                return;
            }
            element = new FieldTextElementBox();
            (element as FieldTextElementBox).fieldBegin = fieldBegin;
        } else if (text === '\t') {
            element = new TabElementBox();
        } else {
            element = new TextElementBox();
        }
        // U+001E (no-break hyphen) is sent as a hyphen by the server to prevent data loss.
        element.text = text.replace(/\n/g, ' ').replace(/\u001E/g, '-');
        if (helper.fieldStacks.length > 0 && !this.fieldSeparatorSeen) {
            this.fieldCodeText += text;
        }
        this.addElement(element, line, format);
        if (element instanceof TextElementBox && element.text.length > 90) {
            // Long words are split on the maximum character length of 90, as SfdtReader does.
            LayoutHelperMethods.splitWordByMaxLength(element, line, true);
        }
    }

    private getHyphenCharacter(item: any): string | undefined {
        return item.specialCharacter === 'noBreakHyphen' ? '\u001E' : item.specialCharacter === 'softHyphen' ? '\u001F' : undefined;
    }

    private buildLiveInline(item: any, line: LineWidget, paragraph: ParagraphWidget): void {
        const helper: DocxRenderer = this.documentHelper;
        const leaf: any = item && item.type === 'featureRun' ? item.value : undefined;
        if (leaf && typeof leaf.fldCharType === 'string') {
            // A field mark inside a w:hyperlink (the page number of a TOC entry) is a bare w:fldChar leaf, not a FieldMark paragraph item.
            this.buildField(leaf.fldCharType === 'begin' ? 0 : leaf.fldCharType === 'end' ? 1 : 2, undefined, line, item.characterFormat);
            return;
        }
        if (leaf && leaf.xmlSpacePreserve !== undefined && typeof leaf.text === 'string' && item.characterFormat !== undefined) {
            // w:instrText leaf of such a field.
            this.addText(leaf.text, item.characterFormat, line);
            return;
        }
        if (item instanceof Field || item instanceof FieldMark) {
            const mark: number = item instanceof Field || item.fieldMarkType === FieldMarkType.Begin ? 0
                : item.fieldMarkType === FieldMarkType.End ? 1 : 2;
            this.buildField(mark, item, line);
            return;
        }
        if (item instanceof BookmarkStart || item instanceof BookmarkEnd) {
            this.buildBookmark(item, line);
            return;
        }
        if (item instanceof Hyperlink && this.isLinkWithContent(item)) {
            this.buildHyperlink(item, line, paragraph);
            return;
        }
        const marker: any = item instanceof CommentRangeStart || item instanceof CommentRangeEnd ? item
            : (item && item.type === 'featureInline' ? item.value : undefined);
        if (item instanceof DocxComment) {
            this.buildCommentWithoutRange(item, line);
            return;
        }
        if (marker instanceof CommentRangeStart || marker instanceof CommentRangeEnd) {
            this.buildCommentMarker(marker, line);
            return;
        }
        const rangeMarker: any = item instanceof EditableRangeStart || item instanceof EditableRangeEnd ? item : marker;
        if (rangeMarker instanceof EditableRangeStart || rangeMarker instanceof EditableRangeEnd) {
            this.buildEditableRange(rangeMarker, line);
            return;
        }
        const chart: Chart | undefined = this.getChart(item);
        if (chart) {
            const chartData: any = this.parseChart(chart);
            if (chartData) {
                this.buildChart(chartData, line);
            }
            return;
        }
        if (item instanceof DocxFootnote) {
            this.buildNoteReference(item, line);
            return;
        }
        if (item instanceof OleObject && item.olePicture) {
            this.buildPicture(item.olePicture, (item as any).characterFormat, line, paragraph);
            return;
        }
        if (leaf && (leaf.previewImageBytes !== undefined || leaf.progId !== undefined)) {
            this.buildOleObject(leaf, item.characterFormat, line, paragraph);
            return;
        }
        const picture: Picture | undefined = this.getPicture(item);
        if (picture) {
            const pictureShape: ShapeElementBox | undefined = this.buildPictureShape(picture, line);
            if (pictureShape) {
                line.children.push(pictureShape);
                paragraph.floatingElements.push(pictureShape);
                return;
            }
            this.buildPicture(picture, item.characterFormat, line, paragraph);
            return;
        }
        const drawing: DrawingShape | undefined = this.getShape(item);
        if (drawing) {
            // DocxImporting.ParseInline: an AutoShape of type Unknown (a custom geometry, `a:custGeom`) that is not a text box goes to
            // ParsePicture, which adds nothing for a shape (only the MVC build rasterises it); it is not a shape in the server SFDT.
            const drawingType: string = String(drawing.autoShapeType);
            if ((drawingType === 'custom' || drawingType === 'unknown') && !drawing.isTextBox() && !isGroupShape(drawing)) {
                return;
            }
            if (this.isUnsupportedShape(drawing)) {
                return;
            }
            const shape: ShapeBase = this.buildShape(drawing, line);
            shape.line = line;
            line.children.push(shape);
            paragraph.floatingElements.push(shape);
            return;
        }
        if (item && (item.specialCharacter === 'footnoteRef' || item.specialCharacter === 'endnoteRef') && item.characterFormat !== undefined) {
            // The note body marker; the editor replaces its text with the note number (SfdtReader: FootnoteEndnoteMarkerElementBox).
            const marker: FootnoteEndnoteMarkerElementBox = new FootnoteEndnoteMarkerElementBox();
            marker.text = '\u0002';
            this.addElement(marker, line, item.characterFormat);
        } else if (item && item.characterFormat !== undefined && this.getHyphenCharacter(item) !== undefined) {
            // ej2-docx gives w:noBreakHyphen and w:softHyphen as a text range with a special character kind (its text is a
            // placeholder); the server writes them as text ('-' for the no-break hyphen, U+001F for the soft hyphen).
            this.addText(this.getHyphenCharacter(item), item.characterFormat, line);
        } else if (item && item.text === '' && item.characterFormat !== undefined) {
            // SfdtReader skips an empty text inline only when it carries revision ids; otherwise it is kept (for example
            // the highlighted empty result of a merge field, which is drawn as a thin highlighted element).
            // DocxImporting.ParseRun creates no text range for a run without w:t, whereas ej2-docx gives such a run an
            // empty text range; outside a field there is no such result to draw, so it is not added.
            if (this.documentHelper.fieldStacks.length === 0) {
                return;
            }
            this.addText(item.text, item.characterFormat, line);
        } else if (item && item.text !== undefined && item.characterFormat !== undefined) {
            // ej2-docx keeps a run's embedded tabs in one text range (as DocIO); each tab is its own element here.
            const parts: string[] = item.text.split(/(\t)/);
            for (const part of parts) {
                if (part !== '') {
                    this.addText(part, item.characterFormat, line);
                }
            }
        } else if (item && item.breakType !== undefined) {
            const text: string = item.breakType === BreakType.PageBreak ? '\f' : item.breakType === BreakType.ColumnBreak ? '\u000e' : '\v';
            const clearType: string | undefined = this.getBreakClearType(item.breakType, item.clear);
            if (clearType) {
                const element: BreakElementBox = new BreakElementBox();
                element.breakClearType = clearType as BreakElementBox['breakClearType'];
                element.text = '\v';
                this.addElement(element, line, item.characterFormat);
            } else if (!(text === '\f' && this.isPageBreakInsideTable)) {
                // SfdtReader skips a page break inside a table.
                const element: TextElementBox = new TextElementBox();
                element.text = text;
                this.addElement(element, line, item.characterFormat);
            }
        } else if (item && item.char !== undefined) {
            this.buildSymbolRun(item, line);
        } else if (item instanceof AbsoluteTab) {
            this.buildPositionalTab(item, line, paragraph);
        } else if (item && item.type === 'carriageReturn') {
            // `w:cr`: the server writes a carriage return (`\r`) as the span text.
            const element: TextElementBox = new TextElementBox();
            element.text = '\r';
            this.addElement(element, line, item.characterFormat);
        }
        void helper; void paragraph;
    }

    /**
     * Same as the server (DocxImporting): the positional tab becomes a normal tab, the paragraph's existing stops are
     * cleared, and one stop is added at the left (0.1), center (half) or right (full) of the page client width.
     */
    private buildPositionalTab(item: AbsoluteTab, line: LineWidget, paragraph: ParagraphWidget): void {
        // Like ConvertAbsoluteTabToNormalTab: only a tab relative to the margin is converted, and not when the paragraph has a normal tab.
        if (item.relation !== AbsoluteTabRelation.Margin || this.paragraphHasTab) {
            return;
        }
        const tabs: WTabStop[] = paragraph.paragraphFormat.tabs;
        const existing: WTabStop[] = tabs.slice();
        for (const old of existing) {
            if (old.position > 0) {
                const clear: WTabStop = new WTabStop();
                clear.position = 0;
                clear.deletePosition = old.position;
                clear.tabLeader = 'None';
                tabs.push(clear);
            }
        }
        // The server clears every layout tab, including the stops inherited from the paragraph style (the style is applied later here).
        let style: any = this.documentHelper.styles.findByName(this.paragraphStyleName, 'Paragraph');
        while (style) {
            const styleTabs: WTabStop[] = style.paragraphFormat ? style.paragraphFormat.tabs : [];
            for (const inherited of styleTabs) {
                if (inherited.position > 0 && !tabs.some((t: WTabStop) => t.deletePosition === inherited.position)) {
                    const clear: WTabStop = new WTabStop();
                    clear.position = 0;
                    clear.deletePosition = inherited.position;
                    clear.tabLeader = 'None';
                    tabs.push(clear);
                }
            }
            style = style.basedOn;
        }
        const alignment: string = item.alignment === AbsoluteTabAlignment.Center ? 'center'
            : item.alignment === AbsoluteTabAlignment.Right ? 'right' : 'left';
        const stop: WTabStop = new WTabStop();
        stop.position = alignment === 'center' ? this.pageClientWidth / 2 : alignment === 'right' ? this.pageClientWidth : 0.1;
        stop.deletePosition = 0;
        stop.tabJustification = (alignment === 'center' ? 'Center' : alignment === 'right' ? 'Right' : 'Left') as WTabStop['tabJustification'];
        stop.tabLeader = this.getTabLeader(item.tabLeader) as WTabStop['tabLeader'];
        tabs.push(stop);
        this.addText('\t', item.characterFormat, line);
    }

    /** Creates an image element from the picture data and registers its bitmap in the document's image collection (SfdtReader.parseImage). */
    private buildPicture(picture: Picture, format: CharacterFormat | undefined, line: LineWidget, paragraph: ParagraphWidget,
                         isGroupChild?: boolean): ImageElementBox {
        const helper: DocxRenderer = this.documentHelper;
        const px: (value: number) => number = (value: number): number => LayoutHelperMethods.convertPointToPixel(value);
        const wrapping: string = picture.textWrappingStyle;
        // A picture in a group (`pic:pic` inside `wpg:wgp`) reports itself as inline, but it is placed by its group like any child shape.
        const isInline: boolean = !isGroupChild && (picture.placement === 'inline' || wrapping === 'inline');
        const loadedImage: string | undefined = this.getImageString(picture);
        const realImage: string | undefined = this.isValidImageString(loadedImage) ? loadedImage : undefined;
        const raw: PictureRawProperties = this.readPictureRawProperties(picture, isInline, realImage);
        const image: ImageElementBox = new ImageElementBox(isInline);
        image.characterFormat = new WCharacterFormat(image, helper);
        if (format) {
            this.applyCharacterFormatFrom(format, image.characterFormat);
        }
        image.line = line;
        // Mirrors SfdtReader.validateImageUrl: unreadable image data is shown as a placeholder instead of dropping the picture.
        image.imageString = realImage || PLACEHOLDER_IMAGE;
        // DocxImporting.ParsePicture: SVG, EMF, WMF and TIFF are kept as the meta file image, with a raster (or default) image to draw.
        const metaFileImage: { metaFile: string, fallback: string } | undefined = this.getMetaFileImage(picture.svgData, realImage);
        if (metaFileImage) {
            image.isMetaFile = true;
            image.metaFileImageString = metaFileImage.metaFile;
            image.imageString = metaFileImage.fallback;
        }
        helper.addBase64StringInCollection(image);
        image.width = px(picture.width);
        image.height = px(picture.height);
        // DocxImporting.ParseImageAsExternalReference: a linked picture is loaded from its address (SfdtReader.parseImage).
        const isExternal: boolean = !metaFileImage && !!realImage && /^https?:\/\//i.test(realImage);
        if (isExternal) {
            image.hasImageReference = true;
            image.element.crossOrigin = 'Anonymous';
        }
        this.useDefaultImageOnError(image);
        image.element.src = helper.getImageString(image);
        if (isExternal) {
            helper.getBase64(image.element.src, image.width, image.height).then((imageUrlString: string) => {
                const collection: string[] = helper.images.get(parseInt(image.imageString, 10));
                if (collection) {
                    collection[1] = imageUrlString;
                }
                image.element.src = imageUrlString;
            });
        }
        image.name = picture.name;
        image.alternateText = picture.alternativeText;
        image.title = picture.title;
        image.visible = picture.visible;
        image.widthScale = picture.widthScale;
        image.heightScale = picture.heightScale;
        if (raw.crop) {
            // The server holds the crop values as single-precision floats (DocIO), so the source rectangle matches only when rounded the same way.
            image.top = this.toSingle(raw.crop.top);
            image.bottom = this.toSingle(raw.crop.bottom);
            image.left = this.toSingle(raw.crop.left);
            image.right = this.toSingle(raw.crop.right);
            image.cropWidthScale = isNullOrUndefined(raw.crop.imageWidth) ? raw.crop.imageWidth : this.toSingle(raw.crop.imageWidth);
            image.cropHeightScale = isNullOrUndefined(raw.crop.imageHeight) ? raw.crop.imageHeight : this.toSingle(raw.crop.imageHeight);
            if (raw.crop.imageWidth && raw.crop.imageHeight) {
                image.isCrop = true;
            } else if (image.imageString !== PLACEHOLDER_IMAGE) {
                this.cropWhenLoaded(image);
            }
        }
        if (isGroupChild) {
            image.layoutInCell = raw.layoutInCell;
            image.zOrderPosition = raw.zOrder !== undefined ? raw.zOrder : this.nextZOrder();
            return image;
        }
        this.applyPicturePlacement(picture, raw, isInline, image);
        line.children.push(image);
        if (image.textWrappingStyle !== 'Inline') {
            paragraph.floatingElements.push(image);
        }
        return image;
    }

    /** Sets the position, wrapping and distances of a picture that is placed by its paragraph (not by a group). */
    private applyPicturePlacement(picture: Picture, raw: PictureRawProperties, isInline: boolean, target: ImageElementBox | ShapeElementBox): void {
        const px: (value: number) => number = (value: number): number => LayoutHelperMethods.convertPointToPixel(value);
        if (!isInline) {
            target.textWrappingStyle = this.getTextWrappingStyle(picture.textWrappingStyle, false);
            target.verticalOrigin = this.getVerticalOrigin(picture.verticalOrigin);
            target.horizontalOrigin = this.getHorizontalOrigin(picture.horizontalOrigin);
            target.verticalPosition = px(picture.verticalPosition || 0);
            target.horizontalPosition = px(picture.horizontalPosition || 0);
            target.verticalAlignment = this.getShapeVerticalAlignment(picture.verticalAlignment);
            target.horizontalAlignment = this.getShapeHorizontalAlignment(picture.horizontalAlignment);
        }
        if (raw.wrapType) { target.textWrappingType = raw.wrapType as ImageElementBox['textWrappingType']; }
        if (raw.distanceTop !== undefined) { target.distanceTop = px(raw.distanceTop); }
        if (raw.distanceBottom !== undefined) { target.distanceBottom = px(raw.distanceBottom); }
        if (raw.distanceLeft !== undefined) { target.distanceLeft = px(raw.distanceLeft); }
        if (raw.distanceRight !== undefined) { target.distanceRight = px(raw.distanceRight); }
        if (raw.isBelowText !== undefined) {
            target.isBelowText = raw.isBelowText;
            if (raw.isBelowText && target.textWrappingStyle === 'InFrontOfText') {
                target.textWrappingStyle = 'Behind';
            }
        }
        if (raw.allowOverlap !== undefined) { target.allowOverlap = raw.allowOverlap; }
        if (raw.layoutInCell !== undefined) { target.layoutInCell = raw.layoutInCell; }
        if (!isInline) { target.zOrderPosition = raw.zOrder !== undefined ? raw.zOrder : this.nextZOrder(); }
    }

    /**
     * Builds a VML picture shape without any image data as a filled rectangle (DocxImporting.ParsePictureShape). Returns undefined for
     * every other picture, and when ej2-docx does not expose the fill of the picture.
     */
    private buildPictureShape(picture: Picture, line: LineWidget): ShapeElementBox | undefined {
        const fill: any = this.readMember(picture, 'fillFormat');
        if (!picture.isShape || !fill || picture.externalLink || (picture.svgData && picture.svgData.length > 0) || this.getImageString(picture)) {
            return undefined;
        }
        const isInline: boolean = picture.placement === 'inline' || picture.textWrappingStyle === 'inline';
        const shape: ShapeElementBox = new ShapeElementBox();
        shape.line = line;
        shape.shapeId = picture.docPrId > 0 ? picture.docPrId : ++this.shapeIdCounter;
        shape.name = picture.name || '';
        shape.alternateText = picture.alternativeText;
        shape.title = picture.title;
        shape.visible = picture.visible;
        shape.width = LayoutHelperMethods.convertPointToPixel(picture.width);
        shape.height = LayoutHelperMethods.convertPointToPixel(picture.height);
        shape.isZeroHeight = shape.height === 0;
        shape.widthScale = picture.widthScale;
        shape.heightScale = picture.heightScale;
        this.applyPicturePlacement(picture, this.readPictureRawProperties(picture, isInline, undefined), isInline, shape);
        // The server does not write the horizontal alignment of a picture shape.
        shape.horizontalAlignment = 'None';
        shape.autoShapeType = 'Rectangle';
        shape.fillFormat = this.buildShapeFillFormat(fill, undefined);
        shape.lineFormat = new LineFormat();
        shape.lineFormat.line = false;
        shape.lineFormat.lineFormatType = 'None';
        shape.lineFormat.color = shape.fillFormat.color;
        const textFrame: TextFrame = new TextFrame();
        this.buildBody([], textFrame);
        shape.textFrame = textFrame;
        textFrame.containerShape = shape;
        return shape;
    }

    /**
     * Builds an embedded or linked OLE object (`w:object`) as an inline picture of its preview image, like the
     * server's OLE picture (DocxImporting.ParsePicture on `WOleObject.OlePicture`). The size is the placeholder size
     * (`dxaOrig` / `dyaOrig`), because the `v:shape` style size is not exposed by ej2-docx yet.
     */
    private buildOleObject(ole: any, format: CharacterFormat | undefined, line: LineWidget, paragraph: ParagraphWidget): void {
        // The server parses `WOleObject.OlePicture` like any picture: display size, wrap and position apply.
        const olePicture: Picture | undefined = ole.olePicture;
        if (olePicture) {
            this.buildPicture(olePicture, format, line, paragraph);
            return;
        }
        const helper: DocxRenderer = this.documentHelper;
        const bytes: Uint8Array | undefined = ole.previewImageBytes;
        let realImage: string | undefined;
        if (bytes && bytes.length > 0) {
            let binary: string = '';
            for (let i: number = 0; i < bytes.length; i += 0x8000) {
                binary += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes, i, i + 0x8000));
            }
            const contentType: string = contentTypeForImageFormat(sniffImageFormat(bytes)) || 'image/png';
            realImage = 'data:' + contentType + ';base64,' + btoa(binary);
        }
        if (!this.isValidImageString(realImage)) {
            realImage = undefined;
        }
        const image: ImageElementBox = new ImageElementBox(true);
        image.characterFormat = new WCharacterFormat(image, helper);
        if (format) {
            this.applyCharacterFormatFrom(format, image.characterFormat);
        }
        image.line = line;
        image.imageString = realImage || PLACEHOLDER_IMAGE;
        const metaFileImage: { metaFile: string, fallback: string } | undefined = this.getMetaFileImage(undefined, realImage);
        if (metaFileImage) {
            image.isMetaFile = true;
            image.metaFileImageString = metaFileImage.metaFile;
            image.imageString = metaFileImage.fallback;
        }
        helper.addBase64StringInCollection(image);
        image.width = LayoutHelperMethods.convertPointToPixel(ole.originalWidth || 0);
        image.height = LayoutHelperMethods.convertPointToPixel(ole.originalHeight || 0);
        this.useDefaultImageOnError(image);
        image.element.src = helper.getImageString(image);
        image.visible = true;
        line.children.push(image);
    }

    /** Builds a symbol run (`w:sym`) as a text element in the symbol font. */
    private buildSymbolRun(item: any, line: LineWidget): void {
        const code: number = parseInt(item.char, 16);
        const element: TextElementBox = new TextElementBox();
        // DocIO's WSymbol.CharacterCode drops the private-use F000 offset of `w:sym/@w:char` (F0B7 -> 0xB7), and the server writes that code.
        element.text = isNaN(code) ? item.char : String.fromCharCode(code >= 0xF000 && code <= 0xF0FF ? code - 0xF000 : code);
        this.addElement(element, line, item.characterFormat);
        if (item.font) {
            // DocxImporting.ParseSymbol sets every font slot to the symbol font.
            element.characterFormat.fontFamily = item.font;
            element.characterFormat.fontFamilyAscii = item.font;
            element.characterFormat.fontFamilyFarEast = item.font;
            element.characterFormat.fontFamilyNonFarEast = item.font;
        }
    }

    /** Builds the symbol of a `SYMBOL` field instruction that has no cached result (SfdtReader.parseSymbol). */
    private buildSymbolField(fieldCode: string, line: LineWidget): void {
        const code: string[] = fieldCode.split(' ');
        const symbolIndex: number = code.indexOf('SYMBOL');
        if (symbolIndex === -1) {
            return;
        }
        const element: TextElementBox = new TextElementBox();
        element.text = String.fromCharCode(parseInt(code[symbolIndex + 1], 10));
        this.addElement(element, line, undefined);
        const fontIndex: number = code.indexOf('\\f');
        if (fontIndex !== -1) {
            let fontName: string = '';
            for (let j: number = fontIndex + 1; j < code.length && code[j] !== '\\s'; j++) {
                fontName += code[j] + ' ';
            }
            element.characterFormat.fontFamily = fontName.replace(/"/g, '').trim();
        }
        const sizeIndex: number = code.indexOf('\\s');
        if (sizeIndex !== -1) {
            element.characterFormat.fontSize = parseInt(code[sizeIndex + 1], 10);
        }
    }

    /** Builds a field begin (0), end (1) or separator (2) and links it to its begin element. */
    private buildField(mark: number, source: Field | FieldMark | undefined, line: LineWidget, format?: CharacterFormat): void {
        const helper: DocxRenderer = this.documentHelper;
        const field: FieldElementBox = new FieldElementBox(mark);
        field.characterFormat = new WCharacterFormat(field, helper);
        this.isInFieldCode = false;
        if (mark === 0 && source instanceof Field && (source.fieldType === 'DATE' || source.fieldType === 'TIME')) {
            // ej2-docx evaluates the DATE or TIME field (current date in the \@ format, result run format kept) before its result is read.
            source.update();
        }
        // The server parses the character format of the field begin, separator and end (ParseField / FieldMark) for every field type.
        const fieldFormat: CharacterFormat | undefined = source ? this.getFieldCharacterFormat(source) : format;
        this.applyCharacterFormatFrom(fieldFormat, field.characterFormat);
        if (mark !== 2) {
            // SfdtReader applies the character style to the field begin and end, not to the separator.
            this.applyCharacterStyleFrom(fieldFormat, field.characterFormat);
        }
        if (mark === 0) {
            // DocxImporting.ParseInline: HasFieldEnd is set only when the field has an end mark (FieldEnd != null).
            // A field with no end mark must not hide the content that follows it.
            field.hasFieldEnd = source instanceof Field ? source.hasFieldEnd : true;
            this.isInFieldCode = field.hasFieldEnd;
            if (source instanceof FormField) {
                field.formFieldData = this.buildFormFieldData(source);
                helper.formFields.push(field);
            } else if (source instanceof Field && /^FORMCHECKBOX/i.test(source.fieldCode.trim())) {
                // WField.cs: a FORMCHECKBOX field without w:ffData becomes a WCheckBox with its default form-field data.
                // ej2-docx reports no form-field type for it, so the instruction is used, as the server does.
                field.formFieldData = new WCheckBoxFormField();
                helper.formFields.push(field);
            }
            helper.fieldStacks.push(field);
            this.fieldSources.push(source instanceof Field ? source : undefined);
            helper.fields.push(field);
            this.fieldCodeText = '';
            this.fieldSeparatorSeen = false;
            field.line = line;
            line.children.push(field);
            return;
        }
        const begin: FieldElementBox = helper.fieldStacks[helper.fieldStacks.length - 1];
        if (mark === 2) {
            this.fieldSeparatorSeen = true;
            // Follows sfdt-reader parseParagraph: a separator not followed by text sets hasFieldSeparator; only the empty field text clears it.
            if (!this.nextItemIsText) {
                this.hasFieldSeparator = true;
            }
            if (begin) {
                field.fieldBegin = begin;
                begin.fieldSeparator = field;
                const source: Field | undefined = this.fieldSources[this.fieldSources.length - 1];
                const sourceType: string = source && typeof source.fieldType === 'string' ? source.fieldType : '';
                if (this.fieldCodeText.trim() === '' && source) {
                    // The instruction is not a separate run in ej2-docx for this field, so it is read from Field.fieldCode.
                    const sourceCode: string = typeof source.fieldCode === 'string' ? source.fieldCode : '';
                    if (sourceCode.trim() !== '') {
                        this.addText(sourceCode, undefined, line);
                        this.fieldSeparatorSeen = true;
                    }
                }
                const code: ElementBox = this.containsFieldBegin(line);
                // ej2-docx reports 'PAGE' for a field whose instruction it could not classify (a TOC field), so the type is
                // used only when the instruction text is not available; otherwise a TOC would turn its tabs into field text.
                const hasCode: boolean = code instanceof TextElementBox && code.text.trim() !== '';
                if ((code instanceof TextElementBox && /page/i.test(code.text) && !/^\s*HYPERLINK/.test(code.text))
                    || (!hasCode && /^(PAGE|NUMPAGES|SECTIONPAGES)$/i.test(sourceType))) {
                    helper.isPageField = true;
                }
            }
        } else {
            if (begin && begin.formFieldData && !begin.fieldSeparator
                && (begin.formFieldData instanceof WCheckBoxFormField || begin.formFieldData instanceof WDropDownFormField)) {
                // DocIO has no separator for a check box or a drop-down; the server adds one before the field end.
                const separator: FieldElementBox = new FieldElementBox(2);
                separator.characterFormat = new WCharacterFormat(separator, helper);
                // The server gives the added separator the character format of the field end.
                separator.characterFormat.copyFormat(field.characterFormat);
                separator.fieldBegin = begin;
                begin.fieldSeparator = separator;
                separator.line = line;
                line.children.push(separator);
            }
            if (begin && !begin.fieldSeparator) {
                // Follows sfdt-reader parseParagraph: a field end that follows its begin without a separator (a PAGE field with no
                // cached result) gets a separator, and hasFieldSeparator is set so that the page field result is created.
                this.buildField(2, undefined, line);
                const added: ElementBox = line.children[line.children.length - 1];
                if (added instanceof FieldElementBox && added.fieldType === 2) {
                    added.characterFormat.copyFormat(field.characterFormat);
                }
                this.hasFieldSeparator = true;
            }
            if (this.hasFieldSeparator && helper.isPageField) {
                const empty: FieldTextElementBox = new FieldTextElementBox();
                empty.text = '';
                empty.fieldBegin = begin;
                this.addElement(empty, line, undefined);
                this.hasFieldSeparator = false;
            } else if (this.hasFieldSeparator && this.fieldCodeText.indexOf('SYMBOL') !== -1) {
                this.buildSymbolField(this.fieldCodeText, line);
            }
            if (begin) {
                field.fieldBegin = begin;
                begin.fieldEnd = field;
                if (begin.fieldSeparator) {
                    field.fieldSeparator = begin.fieldSeparator;
                    begin.fieldSeparator.fieldEnd = field;
                }
                helper.fieldCollection.push(begin);
            }
            helper.fieldStacks.splice(helper.fieldStacks.length - 1, 1);
            this.fieldSources.pop();
            helper.isPageField = false;
            this.fieldSeparatorSeen = false;
            this.fieldCodeText = '';
        }
        field.line = line;
        line.children.push(field);
    }

    /** `Hyperlink.contentItems` (a getter in ej2-docx) keeps tabs and other content; older ej2-docx only has the runs. */
    private getHyperlinkItems(link: Hyperlink): any[] {
        const contentItems: ReadonlyArray<any> | (() => any[]) | undefined = (link as typeof link & { contentItems?: ReadonlyArray<any> | (() => any[]) }).contentItems;
        if (typeof contentItems === 'function') {
            return contentItems.call(link);
        }
        return contentItems ? contentItems.slice() : link.runs.slice();
    }

    /**
     * The items of a `w:smartTag`, an inline `w:customXml` or a nested `w:dir`, which DocIO reads in place. They are `undefined` for any
     * other item, and for an ej2-docx version that keeps these elements as XML.
     */
    private getMarkupItems(item: any): any[] | undefined {
        const markup: any = item && item.type === 'featureInline' ? item.value : item;
        return markup && !(markup instanceof Hyperlink) && !(markup instanceof RunTrackChange) && Array.isArray(markup.contentItems)
            ? markup.contentItems.slice() : undefined;
    }

    /** Whether a hyperlink is a `w:hyperlink` with text, also when the text is only inside a content control or a smart tag of the link. */
    private isLinkWithContent(link: Hyperlink): boolean {
        return link.field === undefined && (link.runs.length > 0 || this.hasNestedElement(this.getHyperlinkItems(link)));
    }

    private hasNestedElement(items: any[]): boolean {
        return items.some((item: any) => item instanceof InlineContentControl || this.getMarkupItems(item) !== undefined);
    }

    /** Builds a `w:hyperlink` as a HYPERLINK field (field begin, code, separator, result, end), as DocIO does for the server. */
    private buildHyperlink(link: Hyperlink, line: LineWidget, paragraph: ParagraphWidget): void {
        let code: string = ' HYPERLINK ';
        const target: string | undefined = this.document ? hyperlinkTarget(this.document, link) : undefined;
        const anchor: string | undefined = (link as any).anchor;
        // DocIO (ParseHyperlink): a target that starts with '#' is a bookmark, and the anchor of an external link is its local reference.
        const isBookmark: boolean = !!target && target.charAt(0) === '#';
        if (target && !isBookmark) {
            code += '"' + target.replace(/\\/g, '\\\\') + '" ';
        }
        const reference: string | undefined = anchor || (isBookmark ? target.replace(/#/g, '') : undefined);
        if (reference) {
            code += '\\l "' + reference + '" ';
        }
        if (link.tgtFrame) {
            code += '\\t "' + link.tgtFrame + '" ';
        }
        const tooltip: string | undefined = (link as any).tooltip;
        if (tooltip) {
            code += '\\o "' + tooltip + '" ';
        }
        const start: number = line.children.length;
        this.buildField(0, undefined, line);
        this.addText(code, undefined, line);
        this.nextItemIsText = true;
        this.buildField(2, undefined, line);
        const marks: ElementBox[] = line.children.slice(start);
        const resultStart: number = line.children.length;
        // Like DocIO, the hyperlink is a field; contentItems() keeps the tabs (such as the TOC leader tab) that runs leaves out.
        this.isTocHyperlink = this.isTocParagraph;
        this.buildInlineItems(this.getHyperlinkItems(link), line, paragraph);
        this.isTocHyperlink = false;
        const result: ElementBox[] = line.children.slice(resultStart);
        this.buildField(1, undefined, line);
        // DocIO (ParseHyperlink) gives the marks and the code no format of the runs, only the hidden state: that of the first item
        // of the result to the begin, code and separator, and that of the last item to the end.
        const isHidden: (element: ElementBox) => boolean = (element: ElementBox): boolean =>
            !!element && !!element.characterFormat && element.characterFormat.hidden === true;
        if (isHidden(result[0])) {
            for (const element of marks) {
                element.characterFormat.hidden = true;
            }
        }
        if (isHidden(result[result.length - 1])) {
            line.children[line.children.length - 1].characterFormat.hidden = true;
        }
    }
    /** Field.characterFormat throws when the field has no text result (for example an empty field), so the default format is kept then. */
    private getFieldCharacterFormat(source: Field | FieldMark): CharacterFormat | undefined {
        try {
            // A form field has no text result; its drop-down / check box text is drawn with the format of the field begin run
            // (`w:rPr` of the `w:fldChar begin` run), which is the field's own wire group. `Field.characterFormat` would read the
            // result run instead, and insert an empty one with the default format when there is none.
            const ownGroup: any = source instanceof FormField ? source.wireGroup : undefined;
            return ownGroup ? ownGroup.characterFormat : source.characterFormat;
        } catch (error) {
            return undefined;
        }
    }

    private containsFieldBegin(line: LineWidget): ElementBox {
        let element: ElementBox;
        for (let i: number = line.children.length - 1; i >= 0; i--) {
            element = line.children[i];
            if (element instanceof FieldElementBox && element.hasFieldEnd && element.nextElement instanceof TextElementBox) {
                return element.nextElement;
            } else if (element instanceof FieldElementBox) {
                return undefined;
            }
        }
        return element;
    }

    private buildBookmark(item: BookmarkStart | BookmarkEnd, line: LineWidget): void {
        const helper: DocxRenderer = this.documentHelper;
        const isStart: boolean = item instanceof BookmarkStart;
        if (item instanceof BookmarkStart) {
            this.bookmarkNames[item.bookmarkId] = item.name;
        }
        const bookmark: BookmarkElementBox = new BookmarkElementBox(isStart ? 0 : 1);
        bookmark.name = item.name || this.bookmarkNames[item.bookmarkId] || '';
        if (helper.documentEditorSettings && !helper.documentEditorSettings.allowHyphensInBookmarkNames) {
            bookmark.name = bookmark.name.replace('-', '_');
        }
        bookmark.line = line;
        const properties: { [key: string]: number | boolean } = {};
        if (item instanceof BookmarkStart) {
            // ej2-docx reports -1 when `w:colFirst` / `w:colLast` is absent.
            if (item.firstColumn >= 0) { properties['columnFirst'] = item.firstColumn; }
            if (item.lastColumn >= 0) { properties['columnLast'] = item.lastColumn; }
        } else {
            if (item.isAfterParagraphMark) { properties['isAfterParagraphMark'] = true; }
            if (item.isAfterTableMark) { properties['isAfterTableMark'] = true; }
            if (item.isAfterRowMark) { properties['isAfterRowMark'] = true; }
            if (item.isAfterCellMark) { properties['isAfterCellMark'] = true; }
        }
        if (Object.keys(properties).length > 0) {
            bookmark.properties = properties;
        }
        line.children.push(bookmark);
        if (this.isParseHeader) {
            return;
        }
        if (isStart) {
            helper.bookmarks.add(bookmark.name, bookmark);
        } else if (helper.bookmarks.containsKey(bookmark.name)) {
            const start: BookmarkElementBox = helper.bookmarks.get(bookmark.name);
            start.reference = bookmark;
            bookmark.reference = start;
            helper.endBookmarksUpdated.push(bookmark.name);
        }
    }

    /** Builds the form-field data of a field begin (SfdtReader.parseFormFieldData). */
    private buildFormFieldData(field: FormField): WFormField {
        let data: WFormField;
        if (field instanceof CheckBoxFormField) {
            const box: WCheckBoxFormField = new WCheckBoxFormField();
            box.sizeType = this.getCheckBoxSizeType(field.sizeType);
            box.size = field.checkBoxSize;
            box.defaultValue = field.defaultCheckBoxValue;
            // ej2-docx applies w:default itself when w:checked is absent, so the two values stay separate as on the server.
            box.checked = field.checked;
            data = box;
        } else if (field instanceof DropDownFormField) {
            const list: WDropDownFormField = new WDropDownFormField();
            for (let i: number = 0; i < field.dropDownItems.count && list.dropdownItems.length <= 24; i++) {
                list.dropdownItems.push(field.dropDownItems.itemAt(i).text);
            }
            const index: number = field.selectedIndex;
            list.selectedIndex = index >= 0 && index < list.dropdownItems.length ? index : 0;
            data = list;
        } else {
            const text: WTextFormField = new WTextFormField();
            text.type = this.getTextFormFieldType((field as TextFormField).type);
            text.maxLength = (field as TextFormField).maximumLength;
            text.defaultValue = (field as TextFormField).defaultText;
            text.format = (field as TextFormField).type === TextFormFieldType.RegularText
                ? this.getTextFormFieldFormat((field as TextFormField).textFormat) : (field as TextFormField).stringFormat;
            data = text;
        }
        data.name = field.name;
        data.enabled = field.enabled;
        data.helpText = field.help;
        data.statusText = field.statusBarHelp;
        return data;
    }

    private getTextFormFieldType(type: TextFormField['type']): WTextFormField['type'] {
        switch (type) {
        case TextFormFieldType.NumberText:
            return 'Number';
        case TextFormFieldType.DateText:
            return 'Date';
        case TextFormFieldType.Calculation:
            return 'Calculation';
        default:
            return 'Text';
        }
    }

    private getTextFormFieldFormat(format: TextFormat): string {
        switch (format) {
        case TextFormat.FirstCapital:
            return 'FirstCapital';
        case TextFormat.Lowercase:
            return 'Lowercase';
        case TextFormat.Uppercase:
            return 'Uppercase';
        case TextFormat.Titlecase:
            return 'Titlecase';
        default:
            return 'None';
        }
    }

    private getCheckBoxSizeType(type: CheckBoxSizeType): WCheckBoxFormField['sizeType'] {
        return type === CheckBoxSizeType.Exactly ? 'Exactly' : 'Auto';
    }

    private getContentControlAppearance(appearance: string | undefined): string | undefined {
        const appearances: { [t: string]: string } = { boundingBox: 'BoundingBox', hidden: 'Hidden', tags: 'Tags' };
        return appearance ? appearances[appearance] : undefined;
    }

    private getContentControlType(type: DocxContentControlType | undefined): ContentControlType {
        switch (type) {
        case DocxContentControlType.CheckBox:
            return 'CheckBox';
        case DocxContentControlType.ComboBox:
            return 'ComboBox';
        case DocxContentControlType.Date:
            return 'Date';
        case DocxContentControlType.DropDownList:
            return 'DropDownList';
        case DocxContentControlType.Picture:
            return 'Picture';
        case DocxContentControlType.Text:
            return 'Text';
        case DocxContentControlType.RepeatingSection:
            return 'RepeatingSection';
        default:
            return 'RichText';
        }
    }

    /** The symbol of a check box state; ej2-docx gives the character code of `w14:val` in hexadecimal, as it is in the file. */
    private getCheckBoxSymbol(value: string | undefined): string | undefined {
        return value && /^[0-9a-f]{4,}$/i.test(value) ? String.fromCharCode(parseInt(value, 16)) : value;
    }

    private getDateCalendarType(calendar: string | undefined): string | undefined {
        const calendars: { [t: string]: string } = {
            gregorian: 'Gregorian', gregorianArabic: 'GregorianArabic', gregorianUsLocale: 'GregorianEnglish',
            gregorianMiddleEastFrench: 'GregorianMiddleEastFrench', gregorianTransliteratedEnglish: 'GregorianTransliteratedEnglish',
            gregorianTransliteratedFrench: 'GregorianTransliteratedFrench', hebrew: 'Hebrew', hijri: 'Hijri', japan: 'Japan',
            korea: 'Korean', saka: 'Saka', taiwan: 'Taiwan', thai: 'Thai'
        };
        return calendar ? calendars[calendar] : undefined;
    }

    private getDateStorageFormat(storage: string | undefined): string | undefined {
        const storages: { [t: string]: string } = { date: 'DateStorageDate', dateTime: 'DateStorageDateTime', text: 'DateStorageText' };
        return storage ? storages[storage] : undefined;
    }

    private applyCharacterFormatFrom(format: CharacterFormat, target: WCharacterFormat): void {
        if (isNullOrUndefined(format)) {
            return;
        }
        // Like the server import (`HasKey` per property), a value is applied only when this format sets it.
        const has: (key: string) => boolean = (key: string): boolean => format.hasKey(key);
        if (has('bold') && format.bold !== undefined) { target.bold = format.bold; }
        if (has('italic') && format.italic !== undefined) { target.italic = format.italic; }
        if (has('allCaps') && format.allCaps !== undefined) { target.allCaps = format.allCaps; }
        // Server: Strike or DoubleStrike must be stored; the getters report false when unset and would clear a style's strike.
        const strikethrough: string | undefined = has('strikethrough') || has('doubleStrikethrough') ? this.getStrikethrough(format) : undefined;
        if (strikethrough) {
            target.strikethrough = strikethrough as WCharacterFormat['strikethrough'];
        }
        // An unset underline reads as None, so only a stored value is copied; an explicit w:u none must still turn off a style's underline.
        if (format.hasKey(CharacterFormatKey.Underline)) {
            target.underline = this.getUnderline(format.underlineStyle) as WCharacterFormat['underline'];
        }
        const underlineColor: string = has('underlineColor') ? this.getColor(format.underlineColor) : undefined;
        if (underlineColor) { target.underlineColor = underlineColor; }
        if (has('characterSpacing') && format.characterSpacing !== undefined) { target.characterSpacing = format.characterSpacing; }
        // Kerning threshold (w:kern); the getter reports a default when unset, so only a stored value is copied (SfdtReader kern).
        // Same as the server (ParseCharacterFormat): a stored kerning also marks the format as a kern font (kern > 0 && kern <= size).
        if ((format as any).kerningValue !== undefined) {
            target.kern = format.kerning;
            const directSize: number | undefined = this.getDirectFontSize(format, 'fontSizeValue');
            const kernSize: number = directSize === undefined ? format.fontSize : directSize;
            target.isKernFont = format.kerning > 0 && format.kerning <= kernSize;
        }
        if (has('scaling') && format.scaling !== undefined) { target.scaling = format.scaling; }
        if (has('boldBidi') && format.boldBidi !== undefined) { target.boldBidi = format.boldBidi; }
        if (has('italicBidi') && format.italicBidi !== undefined) { target.italicBidi = format.italicBidi; }
        if (has('complexScript') && format.complexScript !== undefined) { target.complexScript = format.complexScript; }
        if (has('bidi') && format.bidi !== undefined) { target.bidi = format.bidi; }
        // ej2-docx puts the `w:bdo` direction on the character format of every run inside the override.
        const override: string | undefined = (format as any).biDirectionalOverride;
        if (override === 'ltr' || override === 'rtl') { target.bdo = override === 'ltr' ? 'LTR' : 'RTL'; }
        if (has('hidden') && format.hidden !== undefined) { target.hidden = format.hidden; }
        if ((format as any).specVanishValue !== undefined && format.specVanish !== undefined) { target.specVanish = format.specVanish; }
        // Like the server import, only a slot written in this format's own `w:rFonts` is applied. The ej2-docx font getters also return
        // an inherited value (from `w:docDefaults`, skipping the default paragraph style) or 'Times New Roman' for an unset slot, which would
        // override the font of the paragraph style (e.g. a run with only `w:cs` in a paragraph styled Normal with Arial).
        const own: any = (format as any).fontsValue || {};
        const isFontSet: (name: string, slot?: string) => boolean =
            (name: string, slot?: string): boolean => !!name && !!slot && own[slot as string] !== undefined;
        const asciiSet: boolean = isFontSet(format.fontNameAscii, 'ascii');
        const nonFarEastSet: boolean = isFontSet(format.fontNameNonFarEast, 'hAnsi');
        const bidiSize: number | undefined = this.getDirectFontSize(format, 'fontSizeBidiValue');
        if (bidiSize) { target.fontSizeBidi = Math.max(0, bidiSize); }
        if (isFontSet(format.fontNameBidi, 'cs')) { target.fontFamilyBidi = this.substituteFont(format.fontNameBidi); }
        // A language equal to the default (1033, 1025) is still a stored value and overrides the language of the style.
        if (has(CharacterFormatKey.LocaleIdASCII) && format.localeId) { target.localeIdAscii = format.localeId; }
        if (has(CharacterFormatKey.LidBi) && format.localeIdBidi) { target.localeIdBidi = format.localeIdBidi; }
        if (has(CharacterFormatKey.LocaleIdFarEast) && format.localeIdFarEast) { target.localeIdFarEast = format.localeIdFarEast; }
        if (asciiSet) { target.fontFamilyAscii = this.substituteFont(format.fontNameAscii); }
        if (isFontSet(format.fontNameFarEast, 'eastAsia')) { target.fontFamilyFarEast = this.substituteFont(format.fontNameFarEast); }
        if (nonFarEastSet) { target.fontFamilyNonFarEast = this.substituteFont(format.fontNameNonFarEast); }
        // Only an explicit w:vertAlign overrides the style; an unset value must leave the style's superscript (e.g. FootnoteReference) alone.
        if ((format as any).vertAlignValue !== undefined || (format.subSuperScript !== undefined && format.subSuperScript !== SubSuperScript.None)) {
            target.baselineAlignment = this.getBaseAlignment(format.subSuperScript) as WCharacterFormat['baselineAlignment'];
        }
        // ej2-docx `fontSize` returns its own 10pt default when the size is not set, which would hide the document default (w:docDefaults, 11pt in Word).
        const size: number | undefined = this.getDirectFontSize(format, 'fontSizeValue');
        if (size !== undefined) {
            target.fontSize = Math.max(0, size);
        }
        if (isFontSet(format.fontName, own.ascii !== undefined ? 'ascii' : 'hAnsi')) {
            const fontFamily: string = this.substituteFont(format.fontName);
            target.fontFamily = fontFamily;
            if (!asciiSet) { target.fontFamilyAscii = fontFamily; }
            if (!nonFarEastSet) { target.fontFamilyNonFarEast = fontFamily; }
        }
        this.applyThemeFonts(format, target);
        // `w:rFonts/@w:hint` (SfdtReader fontHintType).
        if (own.hint !== undefined) { target.fontHintType = this.getFontHint(own.hint); }
        // The textColor getter reports 0 for hex colours read from a file, so prefer the stored wire value.
        const wireColor: string | undefined = (format as any).textColorValue;
        // An explicit `auto` is DocIO's empty colour: it overrides the colour of the style with the automatic colour.
        const fontColor: string = wireColor === 'auto' ? AUTOMATIC_COLOR
            : wireColor && /^[0-9a-fA-F]{6}$/.test(wireColor) ? '#' + wireColor : this.getColor(format.textColor);
        if (fontColor) { target.fontColor = fontColor; }
        if (has(CharacterFormatKey.HighlightColor)) {
            // An explicit `none` clears the highlight of the style, and the shading is not used then.
            target.highlightColor = (this.getHighlightColor(format.highlightColor) || 'NoColor') as WCharacterFormat['highlightColor'];
        } else if ((format as any).shadingValue) {
            // DocIO's temporary solution: a known colour applied as text shading is kept as a highlight.
            const shading: string = this.getShadingHighlightColor((format as any).shadingValue.fill);
            if (shading) { target.highlightColor = shading as WCharacterFormat['highlightColor']; }
        }
        const ligature: string | undefined = this.getLigature(format);
        if (ligature) { target.ligature = ligature; }
    }

    /**
     * A font given by a theme slot (`w:rFonts` asciiTheme/hAnsiTheme/eastAsiaTheme/cstheme, e.g. `majorHAnsi`) takes the typeface of the
     * theme font scheme, as the server import does. ej2-docx keeps the slot name on the format and returns its default font for it.
     */
    private applyThemeFonts(format: CharacterFormat, target: WCharacterFormat): void {
        const fonts: any = (format as any).fontsValue;
        if (!fonts || !this.themePart) {
            return;
        }
        // Server (DocxTextureParser): the slot name itself is stored (FontNameAscii/NonFarEast/FarEast/Bidi) and the layout resolves it from the
        // theme with the theme font languages, exactly as for SFDT. Only asciiTheme also sets FontName to the latin typeface of the theme.
        if (fonts.hAnsiTheme) { target.fontFamilyNonFarEast = fonts.hAnsiTheme; }
        if (fonts.asciiTheme) {
            target.fontFamilyAscii = fonts.asciiTheme;
            const latin: string | undefined = this.themePart.typefaceFor(fonts.asciiTheme);
            const fontName: string = latin ? this.substituteFont(latin) : (fonts.asciiTheme.indexOf('major') === 0 ? 'Cambria' : 'Calibri');
            target.fontFamily = fontName;
            if (!fonts.hAnsiTheme && !fonts.hAnsi) { target.fontFamilyNonFarEast = fontName; }
        }
        if (fonts.eastAsiaTheme) { target.fontFamilyFarEast = fonts.eastAsiaTheme; }
        if (fonts.cTheme) { target.fontFamilyBidi = fonts.cTheme; }
    }

    private getFontHint(hint: string): WCharacterFormat['fontHintType'] {
        return hint === 'eastAsia' ? 'EastAsia' : hint === 'cs' ? 'CS' : 'Default';
    }

    /** Strips a quote and maps the font through the font substitution table when it is not installed (SfdtReader.parseCharacterFormat). */
    private substituteFont(name: string): string {
        let fontFamily: string = name.replace('"', '');
        const substitutions: Dictionary<string, string> = this.documentHelper.fontSubstitutionTable;
        if (!isNullOrUndefined(substitutions) && substitutions.containsKey(fontFamily) && !this.isFontInstalled(fontFamily)) {
            fontFamily = substitutions.get(fontFamily);
        }
        return fontFamily;
    }

    private applyParagraphFormatFrom(format: ParagraphFormat, target: WParagraphFormat): void {
        target.listFormat = new WListFormat(target);
        if (isNullOrUndefined(format)) {
            return;
        }
        // Like the server import (`HasKey` per property), a value is applied only when this format sets it.
        const has: (key: string) => boolean = (key: string): boolean => format.hasKey(key);
        const alignment: string = has('horizontalAlignment') ? this.getTextAlignment(format.horizontalAlignment) : undefined;
        if (alignment) { target.textAlignment = alignment as WParagraphFormat['textAlignment']; }
        if (has('leftIndent') && format.leftIndent !== undefined) { target.leftIndent = format.leftIndent; }
        if (has('rightIndent') && format.rightIndent !== undefined) { target.rightIndent = format.rightIndent; }
        if (has('firstLineIndent') && format.firstLineIndent !== undefined) { target.firstLineIndent = format.firstLineIndent; }
        if (has('beforeSpacing') && format.beforeSpacing !== undefined) { target.beforeSpacing = format.beforeSpacing; }
        if (has('afterSpacing') && format.afterSpacing !== undefined) { target.afterSpacing = format.afterSpacing; }
        if (has('keepFollow') && format.keepFollow !== undefined) { target.keepWithNext = format.keepFollow; }
        if (has('keepLines') && format.keepLines !== undefined) { target.keepLinesTogether = format.keepLines; }
        if (has('widowControl') && format.widowControl !== undefined) { target.widowControl = format.widowControl; }
        if (has('bidi') && format.bidi !== undefined) { target.bidi = format.bidi; }
        if (has('contextualSpacing') && format.contextualSpacing !== undefined) { target.contextualSpacing = format.contextualSpacing; }
        if (has('beforeAutospacing') && format.beforeAutospacing !== undefined) { target.spaceBeforeAuto = format.beforeAutospacing; }
        if (has('afterAutospacing') && format.afterAutospacing !== undefined) { target.spaceAfterAuto = format.afterAutospacing; }
        if (format.borders) {
            this.applyBordersFrom(format.borders, target.borders, ['top', 'left', 'bottom', 'right']);
            // Server ParseParaBorders: the between border is the horizontal border and the bar border is the vertical border.
            target.borders.isParsing = true;
            this.applyBorderFrom(format.borders.between, target.borders.horizontal);
            this.applyBorderFrom(format.borders.bar, target.borders.vertical);
            target.borders.isParsing = false;
        }
        if (has('outlineLevel') && format.outlineLevel !== undefined) {
            target.outlineLevel = this.getOutlineLevel(format.outlineLevel) as WParagraphFormat['outlineLevel'];
        }
        // Server ParseParagraphFormat: line spacing is applied only when this format stores it. The getters report a single line (1) when
        // it is unset, which would override the document default line spacing (w:docDefaults, e.g. 1.158 lines).
        if (!has('lineSpacing')) {
            // nothing stored: inherit from the style and the document defaults
        } else if (format.lineSpacingRule === 'exact' || format.lineSpacingRule === 'atLeast') {
            if (format.lineSpacing !== undefined) {
                target.lineSpacing = format.lineSpacing;
                target.lineSpacingType = format.lineSpacingRule === 'atLeast' ? 'AtLeast' : 'Exactly';
            }
        } else if (format.lineSpacingCount !== undefined) {
            // 'auto' rule: lineSpacingCount is the line multiple. Styles report no lineSpacing for it.
            // DocxImporting: (double)(srcFormat.LineSpacing / 12f) with LineSpacing a float, so the multiple is single precision.
            target.lineSpacing = toFloat32(toFloat32(format.lineSpacingCount * 12) / 12);
            target.lineSpacingType = 'Multiple';
        } else if (format.lineSpacing !== undefined) {
            target.lineSpacing = toFloat32(toFloat32(format.lineSpacing) / 12);
            target.lineSpacingType = 'Multiple';
        }
        this.buildTabStops(format, target.tabs);
    }

    /** Builds the tab stops of a paragraph format (SfdtReader.parseTabStop). */
    private buildTabStops(format: ParagraphFormat, tabs: WTabStop[]): void {
        if (!format.tabs || format.tabs.count === 0) {
            return;
        }
        for (let i: number = 0; i < format.tabs.count; i++) {
            const tab: Tab = format.tabs[i];
            // A cleared stop has no position of its own; ej2-docx keeps the cleared position in twips as deletePosition.
            const isClear: boolean = tab.position === 0 && tab.deletePosition !== 0;
            const stop: WTabStop = new WTabStop();
            stop.position = isClear ? 0 : tab.position;
            stop.deletePosition = isClear ? Math.round(tab.deletePosition / 20 * 100) / 100 : 0; // twips to points; the server rounds it to 2 decimals
            stop.tabJustification = this.getTabJustification(tab.justification) as WTabStop['tabJustification'];
            stop.tabLeader = this.getTabLeader(tab.tabLeader) as WTabStop['tabLeader'];
            const duplicate: boolean = tabs.some((t: WTabStop) => t.position === stop.position && t.tabLeader === stop.tabLeader
                && t.deletePosition === stop.deletePosition && t.tabJustification === stop.tabJustification);
            // A position already cleared by a delete stop (the positional tab conversion) is not added back.
            // A stop the paragraph clears itself and then sets again (`clear` then `right` at the same position) is kept, as the server keeps it.
            const clearedByParagraph: boolean = !isClear && this.hasOwnClearTab(format, tab.position);
            const cleared: boolean = !isClear && !clearedByParagraph
                && tabs.some((t: WTabStop) => t.deletePosition > 0 && t.deletePosition === stop.position);
            if (!duplicate && !cleared) {
                tabs.push(stop);
            }
        }
    }

    /** Tells whether the paragraph's own tab list has a clear stop at the given position (points). */
    private hasOwnClearTab(format: ParagraphFormat, position: number): boolean {
        for (let i: number = 0; i < format.tabs.count; i++) {
            const tab: Tab = format.tabs[i];
            if (tab.position === 0 && tab.deletePosition !== 0 && Math.round(tab.deletePosition / 20 * 100) / 100 === position) {
                return true;
            }
        }
        return false;
    }

    /** Tells whether a font is installed in the browser, by comparing text widths against generic fallbacks. */
    private isFontInstalled(fontFamily: string): boolean {
        if (Object.prototype.hasOwnProperty.call(this.fontInstalled, fontFamily)) {
            return this.fontInstalled[fontFamily];
        }
        if (typeof document === 'undefined') {
            // Node.js: fonts cannot be probed, so keep the document's font names.
            return true;
        }
        const monoWidth: number = this.getWidth('monospace');
        const sansWidth: number = this.getWidth('sans-serif');
        const serifWidth: number = this.getWidth('serif');
        const installed: boolean = monoWidth !== this.getWidth(fontFamily + ', monospace', monoWidth) ||
            sansWidth !== this.getWidth(fontFamily + ', sans-serif', sansWidth) ||
            serifWidth !== this.getWidth(fontFamily + ', serif', serifWidth);
        this.fontInstalled[fontFamily] = installed;
        return installed;
    }

    private getWidth(fontFamily: string, defaultWidth?: number): number {
        const container: HTMLElement = document.createElement('span');
        container.innerHTML = Array(100).join('wi');
        container.style.cssText = ['position:absolute', 'width:auto', 'font-size:128px', 'left:-99999px'].join(' !important;');
        container.style.fontFamily = fontFamily;
        document.body.appendChild(container);
        let width: number = container.clientWidth;
        if (container.style.fontFamily === '' && !isNullOrUndefined(defaultWidth)) {
            width = defaultWidth;
        }
        document.body.removeChild(container);
        return width;
    }

    /**
     * Builds the layout widget of a drawing shape straight from the ej2-docx `DrawingShape` (no intermediate SFDT data).
     * A group follows SfdtReader.parseGroupShape: its children are positioned in the group's child coordinate space
     * (`a:chOff`/`a:chExt`) and follow the group's wrapping style, as DocxImporting.ParseGroupShape does.
     */
    private buildShape(drawing: DrawingShape, line: LineWidget, groupWrapStyle?: any, parentIs2007Shape?: boolean): ShapeElementBox | GroupShapeElementBox {
        const px: (value: number) => number = (value: number): number => LayoutHelperMethods.convertPointToPixel(value);
        const isGroup: boolean = isGroupShape(drawing);
        const shape: ShapeElementBox | GroupShapeElementBox = isGroup ? new GroupShapeElementBox() : new ShapeElementBox();
        this.applyShapeProperties(drawing, shape, parentIs2007Shape);
        if (groupWrapStyle !== undefined) {
            shape.textWrappingStyle = groupWrapStyle;
        }
        if (shape instanceof GroupShapeElementBox) {
            // `x`/`y` and `extentXValue`/`extentYValue` of a group are its child space (`a:chOff`/`a:chExt`); a child's `x`/`y` is
            // its `a:off`, a nested group's `offsetXValue`/`offsetYValue`.
            const group: GroupShape = drawing as GroupShape;
            const chOffX: number = group.x;
            const chOffY: number = group.y;
            const chExtX: number = group.extentXValue;
            const chExtY: number = group.extentYValue;
            // The values stay in the child space, as the server sends them: the layout (`updateChildShapePosition`) subtracts the
            // group's `shapeX`/`shapeY` and scales by `width / extentXValue`. Scaling here as well would scale twice.
            for (const childDrawing of group.childShapes) {
                if (childDrawing instanceof Picture) {
                    // A picture inside a group (`pic:pic`) is built as an image child (SfdtReader.parseShape builds a group child with
                    // image data as an image). Its offset in the group space is `groupLeft`/`groupTop`.
                    const image: ImageElementBox = this.buildPicture(childDrawing, undefined, line, undefined, true);
                    image.textWrappingStyle = shape.textWrappingStyle;
                    image.line = line;
                    image.containerShape = shape;
                    image.shapeX = px(childDrawing.groupLeft);
                    image.shapeY = px(childDrawing.groupTop);
                    image.shapeWidth = px(childDrawing.width || 0);
                    image.shapeHeight = px(childDrawing.height || 0);
                    shape.childWidgets.push(image);
                    continue;
                }
                const childChart: Chart | undefined = this.getChart(childDrawing);
                if (childChart) {
                    // DocxImporting.ParseChildChart; a chart type that the server does not support is left out.
                    const chartData: any = this.parseChart(childChart);
                    if (chartData) {
                        const chart: ChartElementBox = this.buildChart(chartData, line, true);
                        chart.textWrappingStyle = shape.textWrappingStyle;
                        chart.containerShape = shape;
                        chart.shapeX = px(childChart.groupLeft);
                        chart.shapeY = px(childChart.groupTop);
                        chart.shapeWidth = px(childChart.width || 0);
                        chart.shapeHeight = px(childChart.height || 0);
                        shape.childWidgets.push(chart);
                    }
                    continue;
                }
                if (this.isUnsupportedShape(childDrawing)) {
                    // DocxImporting.ParseChildShape: a child AutoShape of type Unknown is not added to the group.
                    continue;
                }
                const child: ShapeElementBox | GroupShapeElementBox = this.buildShape(childDrawing, line, shape.textWrappingStyle, shape.is2007Shape);
                child.line = line;
                child.containerShape = shape;
                if (child instanceof GroupShapeElementBox && isGroupShape(childDrawing)) {
                    child.offsetXValue = px(childDrawing.offsetXValue);
                    child.offsetYValue = px(childDrawing.offsetYValue);
                } else {
                    // A `v:line` child has no `left`/`top`; it is placed at its `from`/`to` end points in the group space.
                    const hasEndPoints: boolean = typeof childDrawing.lineFromX === 'number' && typeof childDrawing.lineFromY === 'number'
                        && typeof childDrawing.lineToX === 'number' && typeof childDrawing.lineToY === 'number';
                    child.shapeX = px(hasEndPoints ? Math.min(childDrawing.lineFromX, childDrawing.lineToX) : childDrawing.x);
                    child.shapeY = px(hasEndPoints ? Math.min(childDrawing.lineFromY, childDrawing.lineToY) : childDrawing.y);
                    child.shapeWidth = px(childDrawing.width || 0);
                    child.shapeHeight = px(childDrawing.height || 0);
                }
                shape.childWidgets.push(child);
            }
            // SfdtReader.parseShape: a group's `shapeX`/`shapeY` are its `x`/`y` (the child-space origin); a top-level group has no offset.
            shape.shapeX = px(chOffX);
            shape.shapeY = px(chOffY);
            shape.shapeWidth = px(drawing.width || 0);
            shape.shapeHeight = px(drawing.height || 0);
            shape.offsetXValue = 0;
            shape.offsetYValue = 0;
            shape.extentXValue = px(chExtX);
            shape.extentYValue = px(chExtY);
        }
        return shape;
    }

    
    /**
     * ej2-docx reads `wp:posOffset` through a getter that drops negative offsets, so a shape placed left of or above its origin reads
     * `undefined` (the server's DocIO keeps the sign). Marking the shape structure-dirty makes ej2-docx copy the signed offset into the
     * model; the getters then return it. Nothing is written to the shape. Reported to the ej2-docx team (see the report).
     */
    private loadSignedPosition(drawing: DrawingShape): void {
        if (drawing.horizontalPosition === undefined || drawing.verticalPosition === undefined) {
            drawing.lockAnchor = drawing.lockAnchor;
        }
    }

    private applyShapeProperties(drawing: DrawingShape, shape: ShapeElementBox | GroupShapeElementBox, parentIs2007Shape?: boolean): void {
        const px: (value: number) => number = (value: number): number => LayoutHelperMethods.convertPointToPixel(value);
        // `wp:docPr/@id` (0 when the markup has none); a running number stands in for a missing one.
        shape.shapeId = drawing.shapeID > 0 ? drawing.shapeID : ++this.shapeIdCounter;
        shape.name = drawing.name || '';
        shape.alternateText = drawing.alternativeText;
        shape.title = drawing.title;
        shape.visible = drawing.visible;
        shape.width = px(drawing.width || 0);
        shape.height = px(drawing.height || 0);
        shape.widthScale = drawing.widthScale;
        shape.heightScale = drawing.heightScale;
        shape.isZeroHeight = shape.height === 0;
        // A VML-only shape (`w:pict`) is a Word 2007 shape, placed by its VML margins and coordinate origin; DrawingML is not.
        // Decided once by the top-level drawing: a DrawingML one (`wp:anchor` / `wp:inline`) is never a Word 2007 shape, and its
        // children (which cannot report their own placement) follow it.
        shape.is2007Shape = parentIs2007Shape !== undefined ? parentIs2007Shape
            : this.readMember(drawing, 'is2007Shape') === true && drawing.placement() === 'unknown';
        const vmlNumber: (name: string) => number = (name: string): number => {
            const value: any = shape.is2007Shape ? this.readMember(drawing, name) : 0;
            return px(typeof value === 'number' ? value : 0);
        };
        shape.coordinateXOrigin = vmlNumber('coordinateXOrigin');
        shape.coordinateYOrigin = vmlNumber('coordinateYOrigin');
        shape.leftMargin = vmlNumber('leftMargin');
        shape.topMargin = vmlNumber('topMargin');
        const isVmlLine: boolean = shape.is2007Shape && typeof drawing.lineFromX === 'number' && typeof drawing.lineFromY === 'number'
            && typeof drawing.lineToX === 'number' && typeof drawing.lineToY === 'number';
        if (isVmlLine) {
            // DocxShape2007Parser.ParseLineShapeProperties: a `v:line` is placed at its `from` point (LeftMargin / TopMargin).
            shape.leftMargin = px(drawing.lineFromX);
            shape.topMargin = px(drawing.lineFromY);
        }
        const size: any = shape.is2007Shape ? this.readMember(drawing, 'coordinateSize') : undefined;
        shape.coordinateSize = size && typeof size.x === 'number' && typeof size.y === 'number' ? size.x + ',' + size.y : '';
        // Only a VML shape reports these (a horizontal rule, a line's end points); undefined elsewhere.
        shape.isHorizontalRule = drawing.isHorizontalRule === true;
        shape.lineFromXPosition = typeof drawing.lineFromX === 'number' ? drawing.lineFromX : 0;
        shape.lineFromYPosition = typeof drawing.lineFromY === 'number' ? drawing.lineFromY : 0;
        shape.lineToXPosition = typeof drawing.lineToX === 'number' ? drawing.lineToX : 0;
        shape.lineToYPosition = typeof drawing.lineToY === 'number' ? drawing.lineToY : 0;
        // `wp14:sizeRelH/V` and `wp14:pctPosHOffset/VOffset` (percent); 0 when the shape is not relative, as the server sends it.
        shape.widthRelativePercent = drawing.isRelativeWidth ? drawing.relativeWidth : 0;
        shape.heightRelativePercent = drawing.isRelativeHeight ? drawing.relativeHeight : 0;
        shape.horizontalRelativePercent = drawing.isRelativeHorizontalPosition ? drawing.relativeHorizontalPosition : 0;
        shape.verticalRelativePercent = drawing.isRelativeVerticalPosition ? drawing.relativeVerticalPosition : 0;
        if (isGroupShape(drawing)) {
    shape.widthRelativePercent = 0;
    shape.heightRelativePercent = 0;
    shape.horizontalRelativePercent = 0;
    shape.verticalRelativePercent = 0;}
        // `zOrderPosition` is `wp:anchor/@relativeHeight`; it reads 2147483647 when the shape has none, then the document order is used.
        shape.zOrderPosition = drawing.zOrderPosition !== 2147483647 ? drawing.zOrderPosition : this.nextZOrder();
        const wrapping: string = drawing.readWrapStyle();
        const isInline: boolean = drawing.placement() === 'inline' || wrapping === 'inline';
        shape.textWrappingStyle = this.getTextWrappingStyle(wrapping, drawing.isBelowText);
        shape.textWrappingType = this.getTextWrappingType(drawing.readWrapType());
        shape.verticalPosition = 0;
        shape.horizontalPosition = 0;
        if (!isInline) {
            // A position given as a percentage (`wp14:pctPosVOffset`) sits in the Choice branch of an `mc:AlternateContent`, where
            // `verticalOrigin` / `horizontalOrigin` do not look and fall back to paragraph / column; the percentage's own origin
            // (`relativeVerticalOrigin` / `relativeHorizontalOrigin`) is the `relativeFrom` Word uses.
            shape.verticalOrigin = this.getVerticalOrigin(drawing.isRelativeVerticalPosition ? drawing.relativeVerticalOrigin : drawing.verticalOrigin);
            shape.horizontalOrigin = this.getHorizontalOrigin(drawing.isRelativeHorizontalPosition ? drawing.relativeHorizontalOrigin : drawing.horizontalOrigin);
            this.loadSignedPosition(drawing);
            shape.verticalPosition = px(drawing.verticalPosition || 0);
            shape.horizontalPosition = px(drawing.horizontalPosition || 0);
            if (drawing.isRelativeHorizontalPosition && shape.horizontalOrigin === 'Page' && shape.horizontalPosition === 0
                && drawing.relativeHorizontalPosition > 0 && this.getShapeHorizontalAlignment(drawing.horizontalAlignment) === 'None') {
                shape.horizontalPosition = px(this.sectionPageWidth * drawing.relativeHorizontalPosition / 100);
            }
            if (isVmlLine) {
                // A `v:line` has no margin in its style; its position is the `from` point, as `LeftMargin` / `TopMargin` on the server.
                shape.verticalPosition = shape.topMargin;
                shape.horizontalPosition = shape.leftMargin;
            }
            shape.verticalAlignment = this.getShapeVerticalAlignment(drawing.verticalAlignment);
            shape.horizontalAlignment = this.getShapeHorizontalAlignment(drawing.horizontalAlignment);
            shape.distanceTop = px(drawing.readDistanceTop());
            shape.distanceBottom = px(drawing.readDistanceBottom());
            shape.distanceLeft = px(drawing.readDistanceLeft());
            shape.distanceRight = px(drawing.readDistanceRight());
            shape.isBelowText = drawing.isBelowText;
            shape.allowOverlap = drawing.readAllowOverlap();
            shape.lockAnchor = drawing.lockAnchor;
            shape.layoutInCell = drawing.layoutInCell;
        }
        // A VML child receives its `from` point as margins; a top-level VML line receives it as its floating position.
        const hasLineEndPoints: boolean = shape.is2007Shape && typeof drawing.lineFromX === 'number' && typeof drawing.lineFromY === 'number'
            && typeof drawing.lineToX === 'number' && typeof drawing.lineToY === 'number';
        if (hasLineEndPoints) {
            if (parentIs2007Shape !== undefined) {
                shape.leftMargin = px(drawing.lineFromX);
                shape.topMargin = px(drawing.lineFromY);
            } else if (!isInline) {
                shape.horizontalPosition = px(drawing.lineFromX);
                shape.verticalPosition = px(drawing.lineFromY);
            }
        }
        if (String(drawing.autoShapeType) === 'custom' && shape instanceof ShapeElementBox) {
            // A custom geometry (`a:custGeom`) has no preset: like the server (`AutoShapeType.Unknown` with the guide and adjust
            // values as editing points) it is drawn from its guide list, not as the full rectangle `getAutoShapeType` falls back to.
            shape.autoShapeType = 'Unknown';
            const editingPoints: { [name: string]: string } = drawing.getGuideList();
            const adjustValues: { [name: string]: string } = drawing.getAvList();
            Object.keys(adjustValues).forEach((name: string) => {
                if (!Object.prototype.hasOwnProperty.call(editingPoints, name)) {
                    editingPoints[`${name}`] = adjustValues[`${name}`];
                }
            });
            shape.editingPoints = editingPoints;
        } else {
            shape.autoShapeType = this.getAutoShapeType(String(drawing.autoShapeType || ''));
        }
        const lineFormat: LineFormat = new LineFormat();
        // A line with neither colour nor weight is not an outline in Word (a shape without `a:ln`).
        // A VML shape (`v:shape`) that carries no `stroked`, `strokecolor` or `strokeweight` is stroked in Word (VML `stroked`
        // defaults to true: solid, black, 0.75 pt). ej2-docx reports such a shape with no line state at all, unlike `stroked="f"`,
        // which it reports as a `none` line.
        // ej2-docx exposes a VML `v:group` as a leaf shape, but it is only a container and has no default outline.
        const vmlDefaultLine: boolean = !isGroupShape(drawing) && String(this.readMember(drawing, 'variant')) !== 'group'
            && this.readMember(drawing, 'is2007Shape') === true
            && this.readMember(drawing, 'readShapeLineState') === undefined;
        // A DrawingML `a:ln` with width or dashing but no fill is not an outline unless its theme supplies a line colour.
        const lineState: any = this.readMember(drawing, 'readShapeLineState');
        const resolvedStyle: ResolvedShapeThemeStyle | undefined = drawing.resolvedThemeStyle;
        const lineFillUnspecified: boolean = !!lineState && lineState.kind === 'theme' && drawing.lineFormat.colorHex === undefined
            && !(resolvedStyle && resolvedStyle.lineColor);
        const hasLine: boolean = vmlDefaultLine || (drawing.lineFormat.line && !lineFillUnspecified
            && (drawing.lineFormat.colorHex !== undefined || drawing.lineFormat.weight !== undefined));
        lineFormat.line = hasLine;
        lineFormat.lineFormatType = this.getLineFormatType(hasLine, drawing.lineFormat.lineFormatType);
        // Same as the server: the line colour falls back to black when the shape has none.
        lineFormat.color = this.getColor(drawing.lineFormat.colorHex) || '#000000';
        lineFormat.weight = drawing.lineFormat.weight !== undefined || !vmlDefaultLine ? drawing.lineFormat.weight : VML_DEFAULT_LINE_WEIGHT;
        lineFormat.dashStyle = this.getLineDashStyle(String(drawing.lineFormat.dashStyle));
        // A line given by the theme (`wps:style/a:lnRef`) has no `colorHex` / `weight` of its own; the effective colour and width
        // (explicit first, then the theme style, with its tint and shade) are in `resolvedThemeStyle`, as DocIO's resolved line.
        const themeStyle: ResolvedShapeThemeStyle | undefined = drawing.resolvedThemeStyle;
        if (hasLine && themeStyle && !vmlDefaultLine) {
            if (themeStyle.lineColor) {
                lineFormat.color = '#' + themeStyle.lineColor.srgb.toLowerCase();
            }
            // `resolvedThemeStyle` reads the loaded XML, so a weight that was set on the shape afterwards wins.
            const isWeightSet: boolean = this.readMember(drawing, 'lineModeled') === true && drawing.lineFormat.weight !== undefined;
            if (themeStyle.lineWidthEmu !== undefined && !isWeightSet) {
                lineFormat.weight = themeStyle.lineWidthEmu / EMU_PER_POINT;
            }
        }
        if (hasLine && lineFormat.weight === undefined) {
            // DocIO (LineFormat): an outline without `w` is 1 point wide.
            lineFormat.weight = this.readMember(drawing, 'is2007Shape') === true ? VML_DEFAULT_LINE_WEIGHT : 1;
        }
        shape.lineFormat = lineFormat;
        shape.fillFormat = this.buildShapeFillFormat(drawing.fillFormat, drawing);
        this.applyThemeFill(shape, drawing);
        if (shape instanceof ShapeElementBox) {
            const textFrame: TextFrame = new TextFrame();
            textFrame.textVerticalAlignment = this.getTextVerticalAlignment(String(drawing.textFrame.textVerticalAlignment));
            textFrame.marginLeft = px(drawing.readInternalMarginLeft());
            textFrame.marginRight = px(drawing.readInternalMarginRight());
            textFrame.marginTop = px(drawing.readInternalMarginTop());
            textFrame.marginBottom = px(drawing.readInternalMarginBottom());
            // Word colours the text of a shape by its `wps:style/a:fontRef` when the text has no colour of its own.
            const outerShapeFontColor: string | undefined = this.shapeFontColor;
            const themeFontColor: { srgb: string } | undefined = drawing.isTextBox() && drawing.resolvedThemeStyle
                ? drawing.resolvedThemeStyle.fontColor : undefined;
            this.shapeFontColor = themeFontColor ? '#' + themeFontColor.srgb : undefined;
            this.buildBody(drawing.isTextBox() ? drawing.blocks.slice() : [], textFrame);
            this.shapeFontColor = outerShapeFontColor;
            shape.textFrame = textFrame;
            textFrame.containerShape = shape;
        }
    }

    /** Gives a shape the fill of its theme style (`wps:style/a:fillRef`) where its own fill has no colour that ej2-docx models. */
    private applyThemeFill(shape: ShapeBase, drawing: DrawingShape): void {
        const themeStyle: ResolvedShapeThemeStyle | undefined = drawing.resolvedThemeStyle;
        const fillFormat: FillFormat = shape.fillFormat;
        if (!themeStyle) {
            return;
        }
        // The fill was switched off on the shape itself (`resolvedThemeStyle` reads the loaded XML only).
        const fillState: any = this.readMember(drawing, 'readShapeFillState');
        const isFillOff: boolean = !!fillState && fillState.kind === 'none';
        // A theme fill (`a:fillRef`, e.g. a gradient style list entry) reads its reference colour as `colorHex`; DocIO's fill colour is the
        // effective one, which ej2-docx gives in `resolvedThemeStyle`. An explicit gradient keeps its middle stop (as the server).
        if (drawing.fillFormat.fill && themeStyle.fillColor && !drawing.fillFormat.gradientFill) {
            fillFormat.color = '#' + themeStyle.fillColor.srgb.toLowerCase();
        } else if (!drawing.fillFormat.fill && !themeStyle.fillNone && !isFillOff && shape instanceof ShapeElementBox && fillFormat.color === '') {
            // A picture or group fill (`a:blipFill`, `a:grpFill`) is not modelled by ej2-docx: it reads as no fill, with a theme style that
            // is not `noFill`. The server reports such a shape as filled, and the canvas draws a non-rectangle shape (fill and outline)
            // only when it is filled, so the shape would otherwise not be drawn at all.
            // The resolver gives no fill colour when an explicit fill it cannot model is present, so take the `wps:style` fillRef colour.
            const fillRef: any = drawing.themeStyle ? drawing.themeStyle.fillReference : undefined;
            const refHex: string | undefined = fillRef
                ? (fillRef.srgb || (fillRef.schemeColor ? this.getThemeColor(fillRef.schemeColor) : undefined)) : undefined;
            fillFormat.fill = true;
            fillFormat.color = refHex ? '#' + refHex.toLowerCase() : '#FFFFFF';
            fillFormat.fillType = 'FillSolid';
        } else {
            return;
        }
        if (!this.getColor(drawing.fillFormat.patternForeColorHex)) {
            fillFormat.foreColor = fillFormat.color;
        }
    }

    /** Builds the fill of a shape (DocxImporting: FillFormat Color, Fill, ForeColor, IsDefaultFill and FillType). */
    private buildShapeFillFormat(source: DrawingShape['fillFormat'], drawing: DrawingShape | undefined): FillFormat {
        const fillFormat: FillFormat = new FillFormat();
        // Word gives VML shapes a white solid fill when no fill state is present. A VML group is only a container,
        // and must not acquire this default or cover its child shapes.
        const vmlDefaultFill: boolean = drawing !== undefined && !isGroupShape(drawing)
            && String(this.readMember(drawing, 'variant')) !== 'group'
            && this.readMember(drawing, 'is2007Shape') === true
            && this.readMember(drawing, 'readShapeFillState') === undefined && !source.fill;
        fillFormat.fill = source.fill || vmlDefaultFill;
        fillFormat.color = vmlDefaultFill ? VML_DEFAULT_FILL_COLOR : this.resolveShapeFillColor(source, drawing);
        fillFormat.fillType = this.getFillType(fillFormat.fill, source.fillType);
        // An older ej2-docx has no `isDefaultFill`.
        fillFormat.isDefaultFill = this.readMember(source, 'isDefaultFill') === true;
        const foreColor: string = this.getColor(source.patternForeColorHex);
        if (foreColor || fillFormat.fill) {
            fillFormat.foreColor = foreColor || fillFormat.color;
        }
        return fillFormat;
    }

    /**
     * Colour a shape is filled with: the solid colour, the gradient stop at index Count / 2 (as the server does), the pattern background, or white when the
     * fill is on but the model gives no colour (e.g. `a:sysClr`). Empty when the shape has no fill.
     */
    private resolveShapeFillColor(fillFormat: DrawingShape['fillFormat'], drawing: DrawingShape | undefined): string {
        if (!fillFormat.fill) {
            return this.getColor(fillFormat.colorHex);
        }
        let color: string = this.getColor(fillFormat.colorHex);
        const stops: ReadonlyArray<{ srgb: string | undefined; schemeColor: string | undefined }> =
            fillFormat.gradientFill ? fillFormat.gradientFill.stops : [];
        if (!color && stops.length > 0) {
            // DocxImporting takes the stop at `Count / 2` in document order. `getGradientStopColorHex` applies the tint and shade of the
            // stop; an older ej2-docx does not have it.
            const index: number = Math.floor(stops.length / 2);
            const stop: { srgb: string | undefined; schemeColor: string | undefined } = stops[parseInt(index.toString(), 10)];
            const source: any = fillFormat;
            color = this.getColor((typeof source.getGradientStopColorHex === 'function' && source.getGradientStopColorHex(index)) || stop.srgb);
            if (!color && stop.schemeColor) {
                color = this.getColor((drawing && drawing.resolveThemeColor(stop.schemeColor))
                    || this.getThemeColor(stop.schemeColor));
            }
        }
        if (!color) {
            color = this.getColor(fillFormat.patternBackColorHex);
        }
        return color || '#FFFFFF';
    }

    private buildChart(inline: any, line: LineWidget, isGroupShape?: boolean): ChartElementBox {
        const k: number = this.keywordIndex;
        const chart: ChartElementBox = new ChartElementBox();
        chart.line = line;
        if (!isGroupShape) {
            line.children.push(chart);
        }
        chart.title = inline[chartTitleProperty[k]];
        chart.type = inline[chartTypeProperty[k]];
        chart.chartGapWidth = inline[gapWidthProperty[k]];
        chart.chartOverlap = inline[overlapProperty[k]];
        this.buildChartTitleArea(inline[chartTitleAreaProperty[k]], chart.chartTitleArea);
        chart.chartArea.chartForeColor = inline[chartAreaProperty[k]][foreColorProperty[k]];
        chart.chartPlotArea.chartForeColor = inline[plotAreaProperty[k]][foreColorProperty[k]];
        const legend: any = inline[chartLegendProperty[k]];
        chart.chartLegend.chartLegendPostion = legend[legendPositionProperty[k]];
        this.buildChartTitleArea(legend[chartTitleAreaProperty[k]], chart.chartLegend.chartTitleArea);
        this.buildChartData(inline, chart);
        this.buildChartAxis(inline[chartPrimaryCategoryAxisProperty[k]], chart.chartPrimaryCategoryAxis);
        this.buildChartAxis(inline[chartPrimaryValueAxisProperty[k]], chart.chartPrimaryValueAxis);
        const dataTable: any = inline[chartDataTableProperty[k]];
        if (!isNullOrUndefined(dataTable)) {
            chart.chartDataTable.showSeriesKeys = LayoutHelperMethods.parseBoolValue(dataTable[showSeriesKeysProperty[k]]);
            chart.chartDataTable.hasHorzBorder = LayoutHelperMethods.parseBoolValue(dataTable[hasHorizontalBorderProperty[k]]);
            chart.chartDataTable.hasVertBorder = LayoutHelperMethods.parseBoolValue(dataTable[hasVerticalBorderProperty[k]]);
            chart.chartDataTable.hasBorders = LayoutHelperMethods.parseBoolValue(dataTable[hasBordersProperty[k]]);
        }
        chart.height = LayoutHelperMethods.convertPointToPixel(inline[heightProperty[k]]);
        chart.width = LayoutHelperMethods.convertPointToPixel(inline[widthProperty[k]]);
        const officeChart: ChartComponent = new ChartComponent();
        officeChart.chartRender(inline, k);
        chart.officeChart = officeChart;
        // Same adjustments as SfdtReader.parseChart.
        const xAxis: any = (officeChart.chart as any).primaryXAxis;
        if (!isNullOrUndefined(xAxis) && xAxis.valueType === 'Category' && isNullOrUndefined(xAxis.interval)) {
            xAxis.interval = this.documentHelper.parser.getCategoryLabelInterval(chart);
        }
        if (officeChart.chart.legendSettings) {
            officeChart.chart.legendSettings.shapeWidth = 7;
            officeChart.chart.legendSettings.shapeHeight = 7;
        }
        officeChart.chart.appendTo(chart.targetElement);
        return chart;
    }

    private buildChartTitleArea(titleArea: any, target: ChartTitleArea): void {
        const k: number = this.keywordIndex;
        target.chartfontName = titleArea[fontNameProperty[k]];
        target.chartFontSize = titleArea[fontSizeProperty[k]];
        this.buildChartDataFormat(titleArea[dataFormatProperty[k]], target.dataFormat);
        target.layout.chartLayoutLeft = titleArea[layoutProperty[k]][layoutXProperty[k]];
        target.layout.chartLayoutTop = titleArea[layoutProperty[k]][layoutYProperty[k]];
    }

    private buildChartDataFormat(format: any, target: ChartDataFormat): void {
        const k: number = this.keywordIndex;
        target.fill.color = format[fillProperty[k]][foreColorProperty[k]];
        target.fill.rgb = format[fillProperty[k]][rgbProperty[k]];
        target.line.color = format[lineProperty[k]][colorProperty[k]];
        target.line.rgb = format[lineProperty[k]][rgbProperty[k]];
    }

    private buildChartAxis(axisData: any, axis: ChartCategoryAxis): void {
        const k: number = this.keywordIndex;
        axis.categoryAxisType = axisData[categoryTypeProperty[k]];
        axis.categoryNumberFormat = axisData[numberFormatProperty[k]];
        if (axisData.hasOwnProperty(isAutoMajorProperty[k])) {
            axis.isAutoInternal = LayoutHelperMethods.parseBoolValue(axisData[isAutoMajorProperty[k]]);
        }
        if (axisData.hasOwnProperty(isAutoCrossProperty[k])) {
            axis.isAutoCross = LayoutHelperMethods.parseBoolValue(axisData[isAutoCrossProperty[k]]);
        }
        if (axisData.hasOwnProperty(crossesAtProperty[k])) {
            axis.crossesAt = axisData[crossesAtProperty[k]];
        }
        if (axisData.hasOwnProperty(isMaxCrossProperty[k])) {
            axis.isMaxCross = LayoutHelperMethods.parseBoolValue(axisData[isMaxCrossProperty[k]]);
        }
        axis.interval = axisData[majorUnitProperty[k]];
        axis.axisFontSize = axisData[fontSizeProperty[k]];
        axis.axisFontName = axisData[fontNameProperty[k]];
        axis.max = axisData[maximumValueProperty[k]];
        axis.min = axisData[minimumValueProperty[k]];
        axis.majorGridLines = LayoutHelperMethods.parseBoolValue(axisData[hasMajorGridLinesProperty[k]]);
        axis.minorGridLines = LayoutHelperMethods.parseBoolValue(axisData[hasMinorGridLinesProperty[k]]);
        axis.majorTick = axisData[majorTickMarkProperty[k]];
        axis.minorTick = axisData[minorTickMarkProperty[k]];
        axis.tickPosition = axisData[tickLabelPositionProperty[k]];
        axis.categoryAxisTitle = axisData[chartTitleProperty[k]];
        if (!isNullOrUndefined(axisData[chartTitleProperty[k]])) {
            this.buildChartTitleArea(axisData[chartTitleAreaProperty[k]], axis.chartTitleArea);
        }
    }

    private buildChartData(inline: any, chart: ChartElementBox): void {
        const k: number = this.keywordIndex;
        for (const categoryData of inline[chartCategoryProperty[k]]) {
            const category: ChartCategory = new ChartCategory();
            if (categoryData.hasOwnProperty(categoryXNameProperty[k])) {
                category.xName = categoryData[categoryXNameProperty[k]];
            }
            for (const pointData of categoryData[chartDataProperty[k]]) {
                const point: ChartData = new ChartData();
                point.yAxisValue = pointData[yValueProperty[k]];
                if (inline[chartTypeProperty[k]] === 'Bubble') {
                    point.bubbleSize = pointData[sizeProperty[k]];
                }
                category.chartData.push(point);
            }
            chart.chartCategory.push(category);
        }
        const chartType: string = inline[chartTypeProperty[k]];
        const isPieType: boolean = chartType === 'Pie' || chartType === 'Doughnut';
        for (const seriesData of inline[chartSeriesProperty[k]]) {
            const series: ChartSeries = new ChartSeries();
            if (seriesData.hasOwnProperty(seriesNameProperty[k])) {
                series.seriesName = seriesData[seriesNameProperty[k]];
                if (isPieType) {
                    if (seriesData.hasOwnProperty(firstSliceAngleProperty[k])) {
                        series.firstSliceAngle = seriesData[firstSliceAngleProperty[k]];
                    }
                    if (chartType === 'Doughnut') {
                        series.doughnutHoleSize = seriesData[holeSizeProperty[k]];
                    }
                }
                if (seriesData.hasOwnProperty(dataLabelProperty[k])) {
                    series.dataLabels = this.buildChartDataLabels(seriesData[dataLabelProperty[k]]);
                }
                if (seriesData.hasOwnProperty(seriesFormatProperty[k])) {
                    const format: any = seriesData[seriesFormatProperty[k]];
                    const seriesFormat: ChartSeriesFormat = new ChartSeriesFormat();
                    seriesFormat.markerStyle = format[markerStyleProperty[k]];
                    seriesFormat.markerColor = format[markerColorProperty[k]];
                    seriesFormat.numberValue = format[markerSizeProperty[k]];
                    series.seriesFormat = seriesFormat;
                }
                if (seriesData.hasOwnProperty(errorBarProperty[k])) {
                    const errorData: any = seriesData[errorBarProperty[k]];
                    series.errorBar.errorType = errorData[typeProperty[k]];
                    series.errorBar.errorDirection = errorData[directionProperty[k]];
                    series.errorBar.errorEndStyle = errorData[endStyleProperty[k]];
                    series.errorBar.numberValue = errorData[numberValueProperty[k]];
                }
                if (seriesData.hasOwnProperty(trendLinesProperty[k])) {
                    for (const trendData of seriesData[trendLinesProperty[k]]) {
                        const trendLine: ChartTrendLines = new ChartTrendLines();
                        trendLine.trendLineName = trendData[nameProperty[k]];
                        trendLine.trendLineType = trendData[typeProperty[k]];
                        trendLine.forwardValue = trendData[forwardProperty[k]];
                        trendLine.backwardValue = trendData[backwardProperty[k]];
                        trendLine.interceptValue = trendData[interceptProperty[k]];
                        trendLine.isDisplayEquation = LayoutHelperMethods.parseBoolValue(trendData[isDisplayEquationProperty[k]]);
                        trendLine.isDisplayRSquared = LayoutHelperMethods.parseBoolValue(trendData[isDisplayRSquaredProperty[k]]);
                        series.trendLines.push(trendLine);
                    }
                }
                for (const pointFormat of seriesData[dataPointsProperty[k]]) {
                    const dataFormat: ChartDataFormat = new ChartDataFormat();
                    if (pointFormat.hasOwnProperty(idProperty[k])) {
                        dataFormat.id = pointFormat[idProperty[k]];
                    }
                    this.buildChartDataFormat(pointFormat, dataFormat);
                    series.chartDataFormat.push(dataFormat);
                }
            }
            chart.chartSeries.push(series);
        }
    }

    private buildChartDataLabels(labels: any): ChartDataLabels {
        const k: number = this.keywordIndex;
        const dataLabels: ChartDataLabels = new ChartDataLabels();
        dataLabels.labelPosition = labels[legendPositionProperty[k]];
        dataLabels.fontName = labels[fontNameProperty[k]];
        dataLabels.fontColor = labels[fontColorProperty[k]];
        dataLabels.fontSize = labels[fontSizeProperty[k]];
        dataLabels.isLegendKey = LayoutHelperMethods.parseBoolValue(labels[isLegendKeyProperty[k]]);
        dataLabels.isBubbleSize = LayoutHelperMethods.parseBoolValue(labels[isBubbleSizeProperty[k]]);
        dataLabels.isCategoryName = LayoutHelperMethods.parseBoolValue(labels[isCategoryNameProperty[k]]);
        dataLabels.isSeriesName = LayoutHelperMethods.parseBoolValue(labels[isSeriesNameProperty[k]]);
        dataLabels.isValue = LayoutHelperMethods.parseBoolValue(labels[isValueProperty[k]]);
        dataLabels.isPercentage = LayoutHelperMethods.parseBoolValue(labels[isPercentageProperty[k]]);
        dataLabels.isLeaderLines = LayoutHelperMethods.parseBoolValue(labels[isLeaderLinesProperty[k]]);
        dataLabels.numberFormat = labels[numberFormatProperty[k]];
        return dataLabels;
    }

    /** Reads the size set on the format itself (half-points), so a library default is not taken as an explicit size. */
    private getDirectFontSize(format: any, valueKey: string): number | undefined {
        const half: number | undefined = format[valueKey];
        return half === undefined ? undefined : half / 2;
    }

    private applyCharacterFormat(source: any, target: WCharacterFormat): void {
        if (isNullOrUndefined(source)) {
            return;
        }
        const k: number = 0;
        const plain: string[] = [
            baselineAlignmentProperty[k], underlineProperty[k], underlineColorProperty[k], strikethroughProperty[k],
            fontFamilyProperty[k], fontFamilyAsciiProperty[k], fontFamilyFarEastProperty[k], fontFamilyNonFarEastProperty[k],
            fontFamilyBidiProperty[k], fontHintTypeProperty[k], highlightColorProperty[k], fontColorProperty[k], localeIdProperty[k],
            localeIdBidiProperty[k], localeIdFarEastProperty[k], ligatureProperty[k], characterSpacingProperty[k],
            scalingProperty[k], kernProperty[k]
        ];
        const booleans: string[] = [
            boldProperty[k], italicProperty[k], bidiProperty[k], boldBidiProperty[k], italicBidiProperty[k],
            isKernFontProperty[k], allCapsProperty[k], complexScriptProperty[k], hiddenProperty[k], specVanishProperty[k]
        ];
        const fontKeys: string[] = [
            fontFamilyProperty[k], fontFamilyAsciiProperty[k], fontFamilyFarEastProperty[k],
            fontFamilyNonFarEastProperty[k], fontFamilyBidiProperty[k]
        ];
        const targetMap: any = target;
        for (const key of plain) {
            if (!isNullOrUndefined(source[key])) {
                // SfdtReader.parseCharacterFormat strips the quote and substitutes every font slot.
                targetMap[this.formatPropertyName(key)] = fontKeys.indexOf(key) >= 0 && typeof source[key] === 'string'
                    ? this.substituteFont(source[key]) : source[key];
            }
        }
        for (const key of booleans) {
            if (!isNullOrUndefined(source[key])) {
                targetMap[key] = LayoutHelperMethods.parseBoolValue(source[key]);
            }
        }
        if (!isNullOrUndefined(source[fontSizeProperty[k]])) {
            target.fontSize = Math.max(0, parseFloat(source[fontSizeProperty[k]]));
        }
        if (!isNullOrUndefined(source[fontSizeBidiProperty[k]])) {
            target.fontSizeBidi = Math.max(0, parseFloat(source[fontSizeBidiProperty[k]]));
        }
    }

    private formatPropertyName(key: string): string {
        if (key === localeIdProperty[0]) { return 'localeIdAscii'; }
        return key;
    }

    private applyParagraphFormat(source: any, target: WParagraphFormat): void {
        if (isNullOrUndefined(source)) {
            return;
        }
        const k: number = 0;
        const plain: string[] = [
            leftIndentProperty[k], rightIndentProperty[k], firstLineIndentProperty[k], afterSpacingProperty[k],
            beforeSpacingProperty[k], lineSpacingProperty[k], lineSpacingTypeProperty[k], textAlignmentProperty[k],
            outlineLevelProperty[k]
        ];
        const booleans: string[] = [
            bidiProperty[k], spaceBeforeAutoProperty[k], spaceAfterAutoProperty[k], contextualSpacingProperty[k],
            keepWithNextProperty[k], keepLinesTogetherProperty[k], widowControlProperty[k]
        ];
        const targetMap: any = target;
        for (const key of plain) {
            if (!isNullOrUndefined(source[key])) {
                targetMap[key] = source[key];
            }
        }
        for (const key of booleans) {
            if (!isNullOrUndefined(source[key])) {
                targetMap[key] = LayoutHelperMethods.parseBoolValue(source[key]);
            }
        }
        if (isNullOrUndefined(source[lineSpacingTypeProperty[k]]) && !isNullOrUndefined(source[lineSpacingProperty[k]])) {
            target.lineSpacingType = 'Multiple';
        }
        target.listFormat = new WListFormat(target);
        const tabs: any[] = source[tabsProperty[k]];
        if (tabs) {
            for (const tab of tabs) {
                if (Object.keys(tab).length === 0) { continue; }
                const stop: WTabStop = new WTabStop();
                stop.position = tab[positionProperty[k]];
                stop.tabLeader = tab[tabLeaderProperty[k]];
                stop.deletePosition = tab[deletePositionProperty[k]];
                stop.tabJustification = tab[tabJustificationProperty[k]];
                const duplicate: boolean = target.tabs.some((t: WTabStop) => t.position === stop.position
                    && t.tabLeader === stop.tabLeader && t.deletePosition === stop.deletePosition
                    && t.tabJustification === stop.tabJustification);
                if (!duplicate) {
                    target.tabs.push(stop);
                }
            }
        }
    }

    /** Sets the section format straight from the ej2-docx page setup and the footnote/endnote settings (SfdtReader.parseSectionFormat). */
    private buildSectionFormat(section: any, document: DocxDocument, target: WSectionFormat): void {
        const setup: any = section.pageSetup;
        if (setup) {
            if (setup.pageSize) {
                target.pageWidth = setup.pageSize.width || 612;
                target.pageHeight = setup.pageSize.height || 792;
            }
            if (setup.margins) {
                target.leftMargin = isNullOrUndefined(setup.margins.left) ? 72 : setup.margins.left;
                target.rightMargin = isNullOrUndefined(setup.margins.right) ? 72 : setup.margins.right;
                // DocxPropertyParser: w:rtlGutter adds the gutter to the right margin.
                if (setup.rtlGutter === true && setup.gutter > 0) {
                    target.rightMargin += setup.gutter;
                }
                target.topMargin = isNullOrUndefined(setup.margins.top) ? 72 : setup.margins.top;
                target.bottomMargin = isNullOrUndefined(setup.margins.bottom) ? 72 : setup.margins.bottom;
            }
            if (setup.headerDistance !== undefined) {
                target.headerDistance = setup.headerDistance;
            }
            if (setup.footerDistance !== undefined) {
                target.footerDistance = setup.footerDistance;
            }
            target.differentFirstPage = !!setup.differentFirstPage;
            // evenAndOddHeaders is a document setting (w:evenAndOddHeaders) that applies to every section.
            target.differentOddAndEvenPages = !!setup.differentOddAndEvenPages || this.readMember(settingsFor(document), 'evenAndOddHeaders') === true;
            target.bidi = !!setup.bidi;
            target.restartPageNumbering = !!setup.restartPageNumbering;
            if (setup.pageStartingNumber !== undefined) {
                target.pageStartingNumber = setup.pageStartingNumber;
            }
            // DocxImporting.GetPageNumberFormat maps only the roman and letter styles; every other style is Arabic.
            const pageNumberStyles: { [key: string]: string } = {
                upperRoman: 'RomanUpper', lowerRoman: 'RomanLower', upperLetter: 'LetterUpper', lowerLetter: 'LetterLower'
            };
            target.pageNumberStyle = (pageNumberStyles[setup.pageNumberStyle] || 'Arabic') as FootEndNoteNumberFormat;
            this.buildSectionColumns(setup, target);
        } else {
            // Defaults: 8.5x11 inches with 1-inch margins
            target.pageWidth = 612;
            target.pageHeight = 792;
            target.leftMargin = 72;
            target.rightMargin = 72;
            target.topMargin = 72;
            target.bottomMargin = 72;
            target.headerDistance = 0.5;
            target.footerDistance = 0.5;
            target.differentFirstPage = false;
            target.differentOddAndEvenPages = this.readMember(settingsFor(document), 'evenAndOddHeaders') === true;
        }
        // ej2-docx names a `w:type="continuous"` section `Continuous`, the layout (and SFDT) names it `NoBreak`.
        target.breakCode = setup && setup.breakCode ? (setup.breakCode === 'Continuous' ? 'NoBreak' : setup.breakCode) : 'NewPage';
        if (!setup || setup.pageSize) {
            this.pageClientWidth = target.pageWidth - (target.leftMargin || 0) - (target.rightMargin || 0);
            this.sectionPageWidth = target.pageWidth;
        }
        const settings: any = settingsFor(document);
        // The section's own footnotePr/endnotePr wins over the document settings (PageSetup per section on the server).
        const footnotes: any = this.readMember(setup, 'footnoteProperties') || this.readMember(settings, 'footnoteProperties');
        if (footnotes) {
            const footnoteFormat: FootEndNoteNumberFormat | undefined = this.getFootEndNoteNumberFormat(footnotes.numberFormat);
            if (footnoteFormat) {
                target.footNoteNumberFormat = footnoteFormat;
            }
            target.restartIndexForFootnotes = this.getFootnoteRestartIndex(footnotes.numberingRestart);
            if (footnotes.initialNoteNumber !== undefined) {
                target.initialFootNoteNumber = footnotes.initialNoteNumber;
            }
        }
        const endnotes: any = this.readMember(setup, 'endnoteProperties') || this.readMember(settings, 'endnoteProperties');
        if (endnotes) {
            // An unset numFmt keeps the section default (LowerCaseRoman for endnotes); the server only writes a format that has a value.
            const endnoteFormat: FootEndNoteNumberFormat | undefined = this.getFootEndNoteNumberFormat(endnotes.numberFormat);
            if (endnoteFormat) {
                target.endnoteNumberFormat = endnoteFormat;
            }
            // Endnotes cannot restart on each page: the server maps only the section restart (EndnoteRestartIndex).
            target.restartIndexForEndnotes = endnotes.numberingRestart === 'eachSect' ? 'RestartForEachSection' : 'DoNotRestart';
            if (endnotes.initialNoteNumber !== undefined) {
                target.initialEndNoteNumber = endnotes.initialNoteNumber;
            }
        }
    }
    /** Builds the columns of a section from the ej2-docx column setup (SfdtReader.parseColumns). */
    private buildSectionColumns(setup: any, target: WSectionFormat): void {
        const columns: any = setup.columns;
        if (!columns || columns.count <= 1) {
            return;
        }
        target.numberOfColumns = columns.count;
        target.equalWidth = !!columns.equalWidth;
        target.lineBetweenColumns = !!columns.separator;
        // Equal-width columns have no w:col entries, so the width is the client width shared by the columns.
        const clientWidth: number = target.pageWidth - target.leftMargin - target.rightMargin;
        for (let i: number = 0; i < columns.count; i++) {
            const source: any = columns.item(i);
            const column: WColumnFormat = new WColumnFormat();
            const width: number = source ? source.width : (clientWidth - (columns.count - 1) * columns.spacing) / columns.count;
            column.width = LayoutHelperMethods.convertPointToPixel(width);
            column.space = LayoutHelperMethods.convertPointToPixel(source ? source.spacing : columns.spacing);
            column.index = i;
            target.columns.push(column);
        }
    }

    private parseDocDefaults(document: DocxDocument, json: any): void {
        const k: number = this.keywordIndex;
        const part: any = stylesFor(document);
        const run: any = part.docDefaultsRunProperties();
        const character: any = {};
        // The typed model keeps theme slot references separate from direct fonts.
        // A direct font wins, otherwise the live layout format needs the matching
        // typeface from the document theme before layout starts.
        const themeTypeface: (direct: string | undefined, themeSlot: string | undefined) => string | undefined =
            (direct: string | undefined, themeSlot: string | undefined): string | undefined =>
                direct || (themeSlot && this.themePart ? this.themePart.typefaceFor(themeSlot) : undefined);
        const asciiFont: string | undefined = themeTypeface(run.asciiFont, run.asciiTheme);
        const hAnsiFont: string | undefined = themeTypeface(run.hAnsiFont, run.hAnsiTheme);
        const eastAsiaFont: string | undefined = themeTypeface(run.eastAsiaFont, run.eastAsiaTheme);
        const csFont: string | undefined = themeTypeface(run.csFont, run.csTheme);
        if (run.bold !== undefined) { character[boldProperty[k]] = run.bold; }
        if (run.italic !== undefined) { character[italicProperty[k]] = run.italic; }
        if (run.boldCs !== undefined) { character[boldBidiProperty[k]] = run.boldCs; }
        if (run.italicCs !== undefined) { character[italicBidiProperty[k]] = run.italicCs; }
        if (run.fontSize !== undefined) { character[fontSizeProperty[k]] = run.fontSize; }
        if (run.fontSizeCs !== undefined) { character[fontSizeBidiProperty[k]] = run.fontSizeCs; }
        // w:docDefaults/w:rPr/w:kern: the server exports the stored kern with isKernFont (kern > 0 && kern <= size); every run without its own kern inherits it.
        if (run.kerning !== undefined) {
            character[kernProperty[k]] = run.kerning;
            character[isKernFontProperty[k]] = run.kerning > 0 && run.kerning <= (run.fontSize !== undefined ? run.fontSize : 10);
        }
        if (run.asciiFont) { character[fontFamilyProperty[k]] = run.asciiFont; character[fontFamilyAsciiProperty[k]] = run.asciiFont; }
        if (run.eastAsiaFont) { character[fontFamilyFarEastProperty[k]] = run.eastAsiaFont; }
        if (run.hAnsiFont) { character[fontFamilyNonFarEastProperty[k]] = run.hAnsiFont; }
        if (run.csFont) { character[fontFamilyBidiProperty[k]] = run.csFont; }
        // Same as the server: the document default bidi language (w:lang w:bidi) is the locale of every run that sets none.
        const bidiLocale: number | undefined = run.lang && run.lang.bidi ? localeIdFromBcp47(run.lang.bidi) : undefined;
        if (bidiLocale) { character[localeIdBidiProperty[k]] = bidiLocale; }
        const latinLocale: number | undefined = run.lang && run.lang.val ? localeIdFromBcp47(run.lang.val) : undefined;
        if (latinLocale) { character[localeIdProperty[k]] = latinLocale; }
        const farEastLocale: number | undefined = run.lang && run.lang.eastAsia ? localeIdFromBcp47(run.lang.eastAsia) : undefined;
        if (farEastLocale) { character[localeIdFarEastProperty[k]] = farEastLocale; }
        if (run.underline) {
            const underline: string | undefined = this.getDefaultUnderline(run.underline.kind);
            if (underline) { character[underlineProperty[k]] = underline; }
            const underlineColor: string = this.getColor(run.underline.color);
            if (underlineColor) { character[underlineColorProperty[k]] = underlineColor; }
        }
        if (run.vertAlign) {
            character[baselineAlignmentProperty[k]] = run.vertAlign === 'superscript' ? 'Superscript'
                : run.vertAlign === 'subscript' ? 'Subscript' : 'Normal';
        }
        if (run.fontHint) { character[fontHintTypeProperty[k]] = this.getFontHint(run.fontHint); }
        // A theme slot (`w:asciiTheme="minorHAnsi"`) takes the typeface of the theme font scheme (e.g. Aptos), as the server does.
        const theme: any = themeFor(document);
        const slotFont: (font: string | undefined, slot: string | undefined) => string | undefined =
            (font: string | undefined, slot: string | undefined): string | undefined => font ? undefined : (slot ? theme.typefaceFor(slot) || undefined : undefined);
        // Server (DocxTextureParser): the slot name itself is stored and the layout resolves it from the theme; asciiTheme also sets the family.
        const asciiTheme: string | undefined = slotFont(run.asciiFont, run.asciiTheme);
        if (asciiTheme) { character[fontFamilyProperty[k]] = asciiTheme; }
        if (run.asciiTheme && !run.asciiFont) { character[fontFamilyAsciiProperty[k]] = run.asciiTheme; }
        if (run.hAnsiTheme && !run.hAnsiFont) { character[fontFamilyNonFarEastProperty[k]] = run.hAnsiTheme; }
        if (run.eastAsiaTheme && !run.eastAsiaFont) { character[fontFamilyFarEastProperty[k]] = run.eastAsiaTheme; }
        if (run.csTheme && !run.csFont) { character[fontFamilyBidiProperty[k]] = run.csTheme; }
        if (run.color && /^[0-9a-fA-F]{6}$/.test(run.color)) { character[fontColorProperty[k]] = '#' + run.color; }
        this.defaultFontSizes = { fontSize: run.fontSize, fontSizeBidi: run.fontSizeCs };
        // The other stored defaults come from the format of the defaults; an older ej2-docx does not have it.
        const storedCharacter: any = this.readMember(part, 'docDefaultsCharacterFormat');
        if (storedCharacter) {
            const format: any = new WCharacterFormat(undefined, this.documentHelper);
            this.applyCharacterFormatFrom(storedCharacter, format);
            for (const property of DEFAULT_CHARACTER_PROPERTIES) {
                if (format.hasValue(property[k])) { character[property[k]] = format[property[k]]; }
            }
        }
        if (Object.keys(character).length > 0) { json[characterFormatProperty[k]] = character; }
        const para: any = part.docDefaultsParagraphProperties();
        const paragraph: any = {};
        if (para.spacing) {
            this.setIfDefined(paragraph, beforeSpacingProperty[k], para.spacing.before);
            this.setIfDefined(paragraph, afterSpacingProperty[k], para.spacing.after);
            // Server ParseParagraphFormat: the document default line spacing (w:spacing w:line) applies to every paragraph.
            if (para.spacing.lineSpacing !== undefined) {
                const exact: boolean = para.spacing.lineRule === 'exact' || para.spacing.lineRule === 'atLeast';
                // Follows server DocxImporting: (double)(float LineSpacing / 12f), so the multiple is single precision.
                paragraph[lineSpacingProperty[k]] = exact ? para.spacing.lineSpacing : toFloat32(toFloat32(para.spacing.lineSpacing) / 12);
                paragraph[lineSpacingTypeProperty[k]] = para.spacing.lineRule === 'exact' ? 'Exactly'
                    : para.spacing.lineRule === 'atLeast' ? 'AtLeast' : 'Multiple';
            }
        }
        if (para.indentation) {
            this.setIfDefined(paragraph, leftIndentProperty[k], para.indentation.left);
            this.setIfDefined(paragraph, rightIndentProperty[k], para.indentation.right);
            this.setIfDefined(paragraph, firstLineIndentProperty[k], para.indentation.firstLine);
        }
        this.setIfDefined(paragraph, keepWithNextProperty[k], para.keepNext);
        this.setIfDefined(paragraph, keepLinesTogetherProperty[k], para.keepLines);
        this.setIfDefined(paragraph, widowControlProperty[k], para.widowControl);
        this.setIfDefined(paragraph, contextualSpacingProperty[k], para.contextualSpacing);
        // An older ej2-docx does not give these defaults.
        const storedParagraph: any = this.readMember(part, 'docDefaultsParagraphFormat');
        if (storedParagraph) {
            if (storedParagraph.hasKey('bidi')) { paragraph[bidiProperty[k]] = storedParagraph.bidi; }
            this.setIfDefined(paragraph, spaceBeforeAutoProperty[k], storedParagraph.beforeAutospacing);
            this.setIfDefined(paragraph, spaceAfterAutoProperty[k], storedParagraph.afterAutospacing);
        }
        if (para.outlineLevel !== undefined) { paragraph[outlineLevelProperty[k]] = this.getOutlineLevel(para.outlineLevel); }
        if (para.alignment) { paragraph[textAlignmentProperty[k]] = this.getDefaultTextAlignment(para.alignment); }
        if (para.tabs && para.tabs.length > 0) {
            paragraph[tabsProperty[k]] = para.tabs.map((tab: any) => {
                const isClear: boolean = tab.val === 'clear';
                return {
                    [positionProperty[k]]: isClear ? 0 : tab.position,
                    [deletePositionProperty[k]]: isClear ? Math.round(tab.position * 100) / 100 : 0,
                    [tabJustificationProperty[k]]: this.getTabJustification(tab.val),
                    [tabLeaderProperty[k]]: this.getTabLeader(tab.leader)
                };
            });
        }
        if (para.borders) { paragraph[bordersProperty[k]] = para.borders; }
        if (Object.keys(paragraph).length > 0) { json[paragraphFormatProperty[k]] = paragraph; }
    }

    /** Applies the borders of the document defaults (`w:pBdr`), which ej2-docx keeps with their wire values. */
    private applyDefaultBorders(borders: any, target: WBorders): void {
        target.isParsing = true;
        for (const edge of ['top', 'left', 'bottom', 'right']) {
            const border: any = borders[`${edge}`];
            if (border) {
                this.applyBorderFrom({
                    borderType: border.val, color: border.color, lineWidth: (border.size || 0) / 8, space: border.space, isBorderDefined: true
                }, this.getBorderTarget(target, edge));
            }
        }
        target.isParsing = false;
    }

    /** Maps `w:jc/@w:val` of the document defaults (DocxImporting.GetParagraphAlignment: every other value is left). */
    private getDefaultTextAlignment(value: string): string {
        return value === 'center' ? 'Center' : value === 'both' ? 'Justify' : value === 'right' || value === 'end' ? 'Right' : 'Left';
    }

    /** Maps `w:u/@w:val` of the document defaults. */
    private getDefaultUnderline(value: string): string | undefined {
        const underlines: { [key: string]: string } = {
            none: 'None', single: 'Single', words: 'Words', double: 'Double', thick: 'Thick', dotted: 'Dotted', dottedHeavy: 'DottedHeavy',
            dash: 'Dash', dashedHeavy: 'DashHeavy', dashLong: 'DashLong', dashLongHeavy: 'DashLongHeavy', dotDash: 'DotDash',
            dashDotHeavy: 'DotDashHeavy', dotDotDash: 'DotDotDash', dashDotDotHeavy: 'DotDotDashHeavy', wave: 'Wavy',
            wavyHeavy: 'WavyHeavy', wavyDouble: 'WavyDouble'
        };
        return Object.prototype.hasOwnProperty.call(underlines, value) ? underlines[`${value}`] : undefined;
    }

    private buildFontSubstitutionTable(document: DocxDocument): void {
        const table: Dictionary<string, string> | undefined = this.documentHelper.fontSubstitutionTable;
        if (!table) {
            return;
        }
        // DocxImporting.ParseFontSubstitutionTable creates a new dictionary on every import, so nothing carries over from an earlier document.
        table.clear();
        const iter: IterableIterator<[string, string]> = fontSubstitutionTableFor(document).entries();
        let next: IteratorResult<[string, string]> = iter.next();
        while (!next.done) {
            const [primary, alternate] = next.value;
            table.add(primary, alternate);
            next = iter.next();
        }
    }

    private buildDocumentProtection(document: DocxDocument): void {
        const helper: DocxRenderer = this.documentHelper;
        const settings: any = settingsFor(document);
        const protection: any = this.readMember(settings, 'documentProtection');
        // DocxImporting.ParseDocumentProtection always writes the values, so an import never keeps the state of a previous document.
        helper.restrictFormatting = false;
        helper.isDocumentProtected = false;
        helper.protectionType = 'NoProtection';
        helper.hashValue = '';
        helper.saltValue = '';
        helper.cryptProviderType = '';
        helper.cryptAlgorithmClass = '';
        helper.cryptAlgorithmType = '';
        helper.cryptAlgorithmSid = '';
        helper.cryptSpinCount = '';
        if (!protection) {
            return;
        }
        helper.restrictFormatting = Boolean(protection.formatting);
        helper.isDocumentProtected = Boolean(protection.enforcement);
        const type: ProtectionType | undefined = this.getProtectionType(protection.edit);
        // DocxImporting.GetPasswordProtection: anything that is not a known edit restriction is NoProtection.
        helper.protectionType = type !== undefined ? type : 'NoProtection';
        // `documentProtection` returns the flags only; the hash attributes come from the typed node (a getter in ej2-docx).
        const node: any = this.readMember(settings, 'documentProtectionNode');
        const crypt: any = node && typeof node.cryptAttributes === 'function' ? node.cryptAttributes() : protection;
        this.applyProtectionHash(crypt, helper);
    }

    /**
     * Copies the password hash settings of `w:documentProtection` (DocxImporting.ParseDocumentProtection), which the
     * editor needs to validate the password that unprotects the document. The hash attributes are not modeled in
     * ej2-docx yet. They are read from the protection object only when present, under the names ej2-docx writes them:
     * `hash`, `salt`, `algorithmSid`, `algorithmType` and `algorithmClass` (`providerType` and `spinCount` are kept
     * as `cryptProviderType` and `cryptSpinCount`). The algorithm values are kept only while the document has a protection type.
     */
    private applyProtectionHash(protection: any, helper: DocxRenderer): void {
        const settings: { hash?: string; salt?: string; providerType?: string; algorithmSid?: string; algorithmType?: string;
            algorithmClass?: string; spinCount?: string } = protection;
        if (!isNullOrUndefined(settings.hash) && settings.hash !== '') {
            helper.hashValue = String(settings.hash);
        }
        if (!isNullOrUndefined(settings.salt) && settings.salt !== '') {
            helper.saltValue = String(settings.salt);
        }
        if (helper.protectionType === 'NoProtection') {
            return;
        }
        if (!isNullOrUndefined(settings.providerType) && settings.providerType !== '') {
            helper.cryptProviderType = String(settings.providerType);
        }
        if (!isNullOrUndefined(settings.spinCount) && String(settings.spinCount) !== '') {
            helper.cryptSpinCount = String(settings.spinCount);
        }
        if (!isNullOrUndefined(settings.algorithmSid) && settings.algorithmSid !== '') {
            helper.cryptAlgorithmSid = String(settings.algorithmSid);
        }
        if (!isNullOrUndefined(settings.algorithmType) && settings.algorithmType !== '') {
            helper.cryptAlgorithmType = String(settings.algorithmType);
        }
        if (!isNullOrUndefined(settings.algorithmClass) && settings.algorithmClass !== '') {
            helper.cryptAlgorithmClass = String(settings.algorithmClass);
        }
    }

    /** Sets the page colour of the document (DocxImporting.ParseBackground, SfdtReader background). */
    private buildBackground(document: DocxDocument): void {
        const background: any = backgroundFor(document);
        if (!background.present()) {
            return;
        }
        // DocIO reads only the stored colour, which Word also writes for a themed colour (ParseDocumentBackground).
        const color: string | undefined = background.color();
        if (color && color.toLowerCase() !== 'auto') {
            this.documentHelper.backgroundColor = this.getColor('#' + color.replace(/^#/, ''));
        }
    }

    /** Gets the hex value of a theme colour name from the default Office theme colours. */
    private getThemeColor(name: string): string | undefined {
        const palette: { [key: string]: string } = {
            dark1: '000000', text1: '000000', light1: 'FFFFFF', background1: 'FFFFFF', dark2: '44546A', text2: '44546A',
            light2: 'E7E6E6', background2: 'E7E6E6', accent1: '4472C4', accent2: 'ED7D31', accent3: 'A5A5A5', accent4: 'FFC000',
            accent5: '5B9BD5', accent6: '70AD47', hyperlink: '0563C1', followedHyperlink: '954F72'
        };
        // DrawingML (`a:schemeClr`) uses the short names of the same colours.
        const shortNames: { [key: string]: string } = {
            dk1: 'dark1', tx1: 'text1', lt1: 'light1', bg1: 'background1', dk2: 'dark2', tx2: 'text2', lt2: 'light2', bg2: 'background2',
            hlink: 'hyperlink', folHlink: 'followedHyperlink'
        };
        const hex: string | undefined = palette[shortNames[`${name}`] || name];
        return hex ? hex.toLowerCase() : undefined;
    }

    /** Sets the default tab width and track changes state (DocxImporting.ParseStream DefaultTabWidth and TrackChanges). */
    private buildDocumentSettings(document: DocxDocument): void {
        const settings: any = settingsFor(document);
        if (!settings) {
            return;
        }
        // The server writes these values for every document, so one without them does not keep those of the document before.
        const tabStop: number | undefined = this.readMember(settings, 'defaultTabStop');
        this.documentHelper.defaultTabWidth = isNullOrUndefined(tabStop) ? 36 : tabStop;
        const track: boolean = this.readMember(settings, 'trackRevisions') === true;
        if (this.documentHelper.enableTrackChanges !== track) {
            // SfdtReader.convertJsonToDocument: opening a document is not a settings change to share in collaborative editing.
            this.documentHelper.skipSettingsOps = true;
        }
        this.documentHelper.enableTrackChanges = track;
        // DocxImporting.ParseStream copies these compatibility options from `Dop2000.Copts`. An absent element is the Word default (off).
        const helper: DocxRenderer = this.documentHelper;
        helper.dontUseHtmlParagraphAutoSpacing = this.readMember(settings, 'doNotUseHTMLParagraphAutoSpacing') === true;
        helper.alignTablesRowByRow = this.readMember(settings, 'alignTablesRowByRow') === true;
        helper.allowSpaceOfSameStyleInTable = this.readMember(settings, 'allowSpaceOfSameStyleInTable') === true;
        if (this.documentHelper.documentEditorSettings) {
            this.documentHelper.documentEditorSettings.formFieldSettings.applyShading = this.readMember(settings, 'doNotShadeFormData') !== true;
        }
    }

    /** Reads an ej2-docx member that is a property in current builds and a method in older ones. */
    /** Rounds a value to single precision, as the server import keeps it. */
    private toSingle(value: number): number {
        return new Float32Array([value])[0];
    }

    private readMember(owner: any, name: string): any {
        const value: any = owner ? owner[name] : undefined;
        return typeof value === 'function' ? owner[name]() : value;
    }

    private buildCompatibilityMode(document: DocxDocument): void {
        const compat: any = this.readMember(settingsFor(document), 'compat');
        // Same as the server: DocIO reads a DOCX with Word2007 as the default, so a document without a compatibilityMode
        // setting is laid out as Word2007 (the table then starts left of the margin by its cell margin).
        const mode: CompatibilityMode = this.getCompatibilityMode(this.readMember(compat, 'compatibilityMode')) || 'Word2007';
        this.documentHelper.compatibilityMode = mode;
        // DocIO (ParseCompatSettingNode): the option is on by default from Word 2013.
        const override: string | undefined = compat && typeof compat.setting === 'function'
            ? compat.setting('overrideTableStyleFontSizeAndJustification') : undefined;
        this.overrideTableStyleFontSize = override === undefined ? mode === 'Word2013' : /^(1|true|on)$/i.test(override);
        if (!isNullOrUndefined(this.documentHelper.documentSettings)) {
            this.documentHelper.documentSettings.compatibilityMode = mode;
        }
    }

    private buildThemes(document: DocxDocument): void {
        const theme: any = themeFor(document);
        const schemeName: string | undefined = theme.fontSchemeName();
        if (schemeName === undefined) {
            return;
        }
        const fontScheme: any = this.documentHelper.themes.fontScheme;
        fontScheme.fontSchemeName = schemeName;
        this.buildMajorMinorFontScheme(theme, 'major', fontScheme.majorFontScheme);
        this.buildMajorMinorFontScheme(theme, 'minor', fontScheme.minorFontScheme);
    }

    private buildMajorMinorFontScheme(theme: any, prefix: string, target: MajorMinorFontScheme): void {
        const slots: { [name: string]: string } = { latin: 'Ascii', ea: 'EastAsia', cs: 'Bidi' };
        for (const name of Object.keys(slots)) {
            const typeface: string | undefined = theme.typefaceFor(prefix + slots[name]);
            if (typeface) {
                const entry: FontSchemeStruct = new FontSchemeStruct();
                entry.name = name;
                entry.typeface = typeface;
                target.fontSchemeList.push(entry);
                this.documentHelper.hasThemes = true;
            }
        }
        // Server (DocxFormatParser): each `a:font` script entry fills FontTypeface; the first entry of a script wins.
        const entries: ReadonlyArray<{ script: string; typeface: string }> = prefix === 'major' ? theme.majorScriptEntries : theme.minorScriptEntries;
        for (const entry of entries || []) {
            if (!target.fontTypeface.containsKey(entry.script)) {
                target.fontTypeface.add(entry.script, entry.typeface);
                this.documentHelper.hasThemes = true;
            }
        }
    }

    private buildCustomXml(document: DocxDocument): void {
        // DocxImporting.ParseCustomXml collects every part; AddCustomXml then registers only the ids a content control references.
        this.customXmlSource = new Dictionary<string, string>();
        for (const item of customXmlDatastore(document).items) {
            if (item.itemId && !this.customXmlSource.containsKey(item.itemId)) {
                this.customXmlSource.add(item.itemId, new TextDecoder('utf-8').decode(item.data));
            }
        }
    }

    private removeUnmappedBookmark(): void {
        const helper: DocxRenderer = this.documentHelper;
        const bookmarkKeys: string[] = helper.bookmarks.keys;
        const endBookmarks: string[] = helper.endBookmarksUpdated;
        for (let i: number = 0; i < bookmarkKeys.length; i++) {
            if (endBookmarks.indexOf(bookmarkKeys[i]) === -1) {
                const bookmark: BookmarkElementBox = helper.bookmarks.get(bookmarkKeys[i]);
                if (bookmark && bookmark.line) {
                    const index: number = bookmark.line.children.indexOf(bookmark);
                    if (index >= 0) {
                        bookmark.line.children.splice(index, 1);
                    }
                }
                helper.bookmarks.remove(bookmarkKeys[i]);
            }
        }
        helper.endBookmarksUpdated = [];
    }

    private buildNotes(notes: any, target: Footnote): void {
        const stories: { body: any; blocks: BlockWidget[] }[] = [
            { body: notes.separator, blocks: target.separator },
            { body: notes.continuationSeparator, blocks: target.continuationSeparator },
            { body: notes.continuationNotice, blocks: target.continuationNotice }
        ];
        for (const story of stories) {
            if (!story.body) {
                continue;
            }
            const host: BodyWidget = new BodyWidget();
            this.buildBody(this.noteItems(story.body), host);
            for (const child of host.childWidgets) {
                story.blocks.push(child as BlockWidget);
            }
        }
    }

    private buildNoteReference(note: DocxFootnote, line: LineWidget): void {
        const isFootnote: boolean = (note as any).footnoteType === 'footnote';
        const element: FootnoteElementBox = new FootnoteElementBox();
        element.line = line;
        element.footnoteType = this.getFootnoteType(isFootnote);
        element.characterFormat = new WCharacterFormat(element, this.documentHelper);
        // The server writes the custom marker only for a note that is not auto-numbered, and the symbol code as a number.
        if (!note.isAutoNumbered && note.customMarker) {
            element.customMarker = note.customMarker;
        }
        const symbolChar: number = note.symbolCode ? parseInt(note.symbolCode, 16) : NaN;
        if (!isNaN(symbolChar) && note.symbolFontName) {
            element.symbolCode = String(symbolChar);
            element.symbolFontName = note.symbolFontName;
        }
        const outerTableStyles: any[] = this.tableStyleChain;
        this.tableStyleChain = [];
        this.buildBody(this.noteItems((note as any).body), element.bodyWidget);
        this.tableStyleChain = outerTableStyles;
        if (isFootnote) {
            this.documentHelper.footnoteCollection.push(element);
        } else {
            this.documentHelper.endnoteCollection.push(element);
        }
        // The reference run's own format (FootnoteReference style, superscript) belongs to the in-body element.
        const wrapper: any = (note as any).wrapper;
        this.addElement(element, line, (wrapper && wrapper.wireGroup && wrapper.wireGroup.characterFormat) || (note as any).characterFormat);
    }

    private noteItems(body: any): BodyItem[] {
        const items: any = body && body.items;
        return items && items.toArray ? items.toArray() : (items || []);
    }

    private toEditorRevision(revision: DocxRevision): any {
        if (!isNullOrUndefined(this.revisionFactory) && !isNullOrUndefined(revision)) {
            return this.revisionFactory(revision);
        }
        return revision;
    }

    private createRevision(author: string | undefined, date: string | undefined, type: EditorRevisionType): string {
        this.revisionCounter += 1;
        const id: string = 'r' + String(this.revisionCounter);
        const rev: DocxRevision = new DocxRevision(this.documentHelper, author || '', date || '');
        rev.revisionID = id;
        rev.revisionType = type;
        this.revisionCollection.add(id, this.toEditorRevision(rev));
        return id;
    }

    private getProtectionType(edit: string | undefined): ProtectionType | undefined {
        const types: { [key: string]: ProtectionType } = {
            none: 'NoProtection', readOnly: 'ReadOnly', forms: 'FormFieldsOnly',
            comments: 'CommentsOnly', trackedChanges: 'RevisionsOnly'
        };
        return edit === undefined ? undefined : types[edit];
    }

    /** Maps the track change kind (ins, del, ...) or the format revision type (insertion, deletion, ...) to a revision type. */
    private getRevisionType(token: string | undefined): EditorRevisionType | undefined {
        const types: { [key: string]: EditorRevisionType } = {
            ins: 'Insertion', insertion: 'Insertion', del: 'Deletion', deletion: 'Deletion', moveFrom: 'MoveFrom', moveTo: 'MoveTo'
        };
        return token === undefined ? undefined : types[token];
    }

    private getFootnoteType(isFootnote: boolean): FootnoteType {
        return isFootnote ? 'Footnote' : 'Endnote';
    }

    private getFootnoteRestartIndex(token: string | undefined): FootnoteRestartIndex {
        const restarts: { [key: string]: FootnoteRestartIndex } = {
            continuous: 'DoNotRestart', eachSect: 'RestartForEachSection', eachPage: 'RestartForEachPage'
        };
        return token !== undefined && restarts[token] ? restarts[token] : 'DoNotRestart';
    }

    private getFootEndNoteNumberFormat(token: string | undefined): FootEndNoteNumberFormat | undefined {
        const formats: { [key: string]: FootEndNoteNumberFormat } = {
            decimal: 'Arabic', upperRoman: 'UpperCaseRoman', lowerRoman: 'LowerCaseRoman',
            upperLetter: 'UpperCaseLetter', lowerLetter: 'LowerCaseLetter'
        };
        return token !== undefined ? formats[token] : undefined;
    }

    /** Maps the w:compatSetting compatibilityMode value (12, 14 or 15) to a compatibility mode. */
    private getCompatibilityMode(token: string | undefined): CompatibilityMode | undefined {
        const modes: { [key: string]: CompatibilityMode } = { 11: 'Word2003', 12: 'Word2007', 14: 'Word2010', 15: 'Word2013' };
        return token === undefined ? undefined : modes[token];
    }

    private trackChangeType(kind: string): EditorRevisionType {
        return this.getRevisionType(kind) || 'Insertion';
    }

    private applyParagraphMarkRevisions(markFormat: any, target: ParagraphWidget): void {
        if (!markFormat) {
            return;
        }
        const ids: string[] = [];
        const listed: any[] = typeof markFormat.listRevisionsInternal === 'function' ? markFormat.listRevisionsInternal() : [];
        for (const rev of listed) {
            const type: EditorRevisionType | undefined = this.getRevisionType(rev.RevisionType);
            if (type !== undefined) {
                ids.push(this.createRevision(rev.author, rev.date ? rev.date.toISOString() : '', type));
            }
        }
        this.checkAndApplyRevision(ids, target.characterFormat, target.characterFormat);
    }

    private checkAndApplyRevision(revisionIds: string[], item: any, owner: ParagraphWidget | WRowFormat | WCharacterFormat): void {
        if (!revisionIds || revisionIds.length === 0 || !item) {
            return;
        }
        const helper: DocxRenderer = this.documentHelper;
        const changes: any[] = helper.editorProperties && helper.editorProperties.revisionsInternal
            ? helper.editorProperties.revisionsInternal.changes : undefined;
        for (const id of revisionIds) {
            let revision: any = this.revisionCollection.get(id);
            if (!revision) {
                continue;
            }
            if (item.revisionLength > 0 && item.getRevision(0).author === revision.author && item.getRevision(0).revisionType === revision.revisionType) {
                return;
            }
            if (!isNullOrUndefined(changes) && changes.indexOf(revision) === -1) {
                changes.push(revision);
                helper.revisionsInternal.add(id, revision);
            }
            revision = this.checkAndCreateNewRevision(revision, owner, item);
            if (!isNullOrUndefined(revision) && item.revisions) {
                item.revisions.push(revision);
            }
        }
    }

    private checkAndCreateNewRevision(revision: DocxRevision, owner: ParagraphWidget | WRowFormat | WCharacterFormat, item: any): any {
        const parentRevisionId: string = revision.revisionID;
        const mapRevision: Dictionary<string, any> = this.revisionMap.get(owner);
        const hasRevision: any = mapRevision ? mapRevision.get(parentRevisionId) : undefined;
        // Compatibility: revisions are split for a different user or type (same as the SFDT revision handling).
        let canAddNewRevision: boolean = false;
        let previousElement: ElementBox;
        if (item instanceof ElementBox && !isNullOrUndefined(item.previousElement) && !isNullOrUndefined(hasRevision)) {
            previousElement = item.previousElement;
            if (previousElement instanceof TextElementBox || previousElement instanceof CommentCharacterElementBox) {
                if (previousElement.revisionLength === 0) {
                    canAddNewRevision = true;
                }
                for (let i: number = 0; i < previousElement.revisionLength; i++) {
                    const itemRevision: any = previousElement.getRevision(i);
                    if (itemRevision.revisionType !== revision.revisionType || itemRevision.author !== revision.author) {
                        canAddNewRevision = true;
                    }
                }
            }
        }
        if (!isNullOrUndefined(revision.ownerNode) && revision.ownerNode !== owner || canAddNewRevision) {
            if (!isNullOrUndefined(hasRevision) && !canAddNewRevision) {
                revision = hasRevision;
            } else {
                const revisionId: string = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
                revision = this.toEditorRevision(revision.cloneRevision());
                revision.revisionID = revisionId;
                const currentRevisionIndex: number = this.revisionCollection.values.indexOf(revision);
                this.revisionCollection.keys.splice(currentRevisionIndex + 1, 0, revisionId);
                this.revisionCollection.values.splice(currentRevisionIndex + 1, 0, revision);
                const changes: any[] = this.documentHelper.editorProperties && this.documentHelper.editorProperties.revisionsInternal
                    ? this.documentHelper.editorProperties.revisionsInternal.changes : undefined;
                if (!isNullOrUndefined(changes) && changes.indexOf(revision) === -1) {
                    changes.push(revision);
                    this.documentHelper.revisionsInternal.add(revisionId, revision);
                }
            }
        }
        if (!mapRevision || isNullOrUndefined(hasRevision)) {
            if (mapRevision) {
                mapRevision.add(parentRevisionId, revision);
            } else {
                const splitted: Dictionary<string, any> = new Dictionary<string, any>();
                splitted.add(parentRevisionId, revision);
                this.revisionMap.add(owner, splitted);
            }
        }
        // The revision was already inserted and a new one was created for the previous item: reuse the previous item's revision.
        if (!canAddNewRevision && previousElement && previousElement.revisionLength > 0) {
            const previousRevision: any = this.revisionHelper.retrieveRevisionByType(previousElement, revision.revisionType);
            if (this.documentHelper.revisionsInternal.containsKey(revision.revisionID) && !isNullOrUndefined(previousRevision) && previousRevision !== revision) {
                revision = this.revisionCollection.get(previousRevision.revisionID);
            }
        }
        revision.ownerNode = owner;
        return revision;
    }

    /**
     * Tracked row insertion or deletion. ej2-docx keeps `w:trPr/w:ins|w:del|w:moveFrom|w:moveTo` in the row's content revisions,
     * and only `trPrChange` in `rowFormat.listRevisionsInternal()`; both are read. Like the server, every row gets its own revision.
     */
    private applyRowRevisions(row: TableRow, target: WRowFormat, changesBeforeRow?: number): void {
        const rowFormat: any = row.rowFormat;
        const listed: any[] = rowFormat && typeof rowFormat.listRevisionsInternal === 'function' ? rowFormat.listRevisionsInternal().slice() : [];
        const anyRow: any = row;
        const content: any[] = typeof anyRow.getContentRevisions === 'function' ? anyRow.getContentRevisions() : [];
        for (const rev of content) {
            if (listed.indexOf(rev) < 0) {
                listed.push(rev);
            }
        }
        const ids: string[] = [];
        for (const rev of listed) {
            const type: EditorRevisionType | undefined = rev ? this.getRevisionType(rev.RevisionType) : undefined;
            if (type === 'Insertion' || type === 'Deletion' || type === 'MoveFrom' || type === 'MoveTo') {
                // The content of the row already carries this revision: the server gives the row and its content one id.
                const shared: string | undefined = this.rowContentRevisions[type + '|' + (rev.author || '')];
                ids.push(shared !== undefined ? shared : this.createRevision(rev.author, rev.date ? rev.date.toISOString() : '', type));
            }
        }
        this.checkAndApplyRevision(ids, target, target);
        // The editor combines revisions in document order: a row revision comes before the revisions of the content of its row.
        const changes: any[] = this.getEditorChanges();
        if (changesBeforeRow !== undefined && changes.length > changesBeforeRow) {
            const rowRevisions: any[] = changes.slice(changesBeforeRow).filter((rev: any) => rev.ownerNode === target);
            for (const rev of rowRevisions) {
                changes.splice(changes.indexOf(rev), 1);
            }
            changes.splice(changesBeforeRow, 0, ...rowRevisions);
        }
    }

    private getEditorChanges(): any[] {
        const properties: any = this.documentHelper.editorProperties;
        return properties && properties.revisionsInternal && properties.revisionsInternal.changes ? properties.revisionsInternal.changes : [];
    }

    /**
     * Mirrors the server's ParseComments: a reply is attached only when its parent is a top-level comment that was
     * already read; otherwise (parent missing, parent later in the file, or parent itself a reply) it stays top-level.
     */
    private buildComments(document: DocxDocument): void {
        const helper: DocxRenderer = this.documentHelper;
        helper.comments = [];
        const topLevel: { [id: string]: CommentElementBox } = {};
        for (let i: number = 0; i < document.comments.count; i++) {
            const source: any = document.comments[i];
            if (!source) {
                continue;
            }
            const element: CommentElementBox = this.buildComment(source);
            if (this.commentsCollection.containsKey(element.commentId)) {
                continue;
            }
            this.commentsCollection.add(element.commentId, element);
            const parentId: string | undefined = source.ancestor && source.ancestor.commentId !== undefined
                ? String(source.ancestor.commentId) : undefined;
            const parent: CommentElementBox | undefined = parentId !== undefined ? topLevel[parentId] : undefined;
            if (parent) {
                element.ownerComment = parent;
                element.isReply = true;
                parent.replyComments.push(element);
            } else {
                topLevel[element.commentId] = element;
                helper.comments.push(element);
            }
        }
    }

    private buildComment(source: any): CommentElementBox {
        const format: any = source.format;
        const date: Date | undefined = (format && format.dateTime) || source.date;
        const element: CommentElementBox = new CommentElementBox(date ? date.toISOString() : '');
        element.author = format ? format.user : source.author;
        element.initial = format ? format.userInitials : source.initials;
        element.commentId = String(source.commentId);
        element.isResolved = Boolean(source.done);
        const paragraphs: Paragraph[] = source.textBody === undefined ? (source.paragraphs || []) : this.collectCommentParagraphs(this.noteItems(source.textBody));
        element.text = this.buildCommentText(paragraphs);
        element.mentions = this.buildCommentMentions(paragraphs);
        element.isPosted = true;
        return element;
    }

    /** ParseCommentText: paragraphs only, a block content control contributes the paragraphs of its body. */
    private collectCommentParagraphs(items: any[]): Paragraph[] {
        const result: Paragraph[] = [];
        for (const entry of items) {
            if (entry instanceof BlockContentControl) {
                result.push(...this.collectCommentParagraphs(entry.body.items.toArray()));
            } else if (entry && entry.items !== undefined && entry.text !== undefined) {
                result.push(entry as Paragraph);
            }
        }
        return result;
    }

    /**
     * ParseInline: a paragraph of a comment as field marks (0 begin, 1 end, 2 separator) and text. Inline content
     * controls are flattened, and a hyperlink (how Word stores an @mention) is a field with its target as the code.
     */
    private commentTokens(items: any[]): { mark?: number; text?: string }[] {
        const tokens: { mark?: number; text?: string }[] = [];
        for (const item of items) {
            if (item instanceof InlineContentControl) {
                const inner: any = item.paragraphItems;
                tokens.push(...this.commentTokens(inner.toArray ? inner.toArray() : inner));
            } else if (this.getMarkupItems(item)) {
                tokens.push(...this.commentTokens(this.getMarkupItems(item)));
            } else if (item instanceof Hyperlink && !this.isLinkWithContent(item)) {
                tokens.push(...this.commentTokens(this.getHyperlinkItems(item)));
            } else if (item instanceof Hyperlink) {
                const target: string | undefined = (this.document ? hyperlinkTarget(this.document, item) : undefined) || (item as any).uri;
                const content: any[] = this.getHyperlinkItems(item);
                const texts: { text?: string }[] = this.hasNestedElement(content) ? this.commentTokens(content) : item.runs.slice();
                tokens.push({ mark: 0 }, { text: ' HYPERLINK "' + (target || '') + '" ' }, { mark: 2 }, { text: texts.map((part: { text?: string }) => part.text || '').join('') }, { mark: 1 });
            } else if (item instanceof Field || item instanceof FieldMark) {
                tokens.push({ mark: item instanceof Field || item.fieldMarkType === FieldMarkType.Begin ? 0 : item.fieldMarkType === FieldMarkType.End ? 1 : 2 });
            } else {
                tokens.push({ text: item && typeof item.text === 'string' ? item.text : undefined });
            }
        }
        return tokens;
    }

    private commentParagraphTokens(paragraph: Paragraph): { mark?: number; text?: string }[] {
        const items: any = paragraph && (paragraph as any).items;
        return this.commentTokens(items ? (items.toArray ? items.toArray() : items) : []);
    }

    private buildCommentText(paragraphs: Paragraph[]): string {
        let text: string = '';
        for (let i: number = 0; i < paragraphs.length; i++) {
            if (i !== 0) {
                text += '<div>';
            }
            const tokens: { mark?: number; text?: string }[] = this.commentParagraphTokens(paragraphs[i]);
            if (tokens.length > 0) {
                let inFieldCode: boolean = false;
                let inFieldDisplay: boolean = false;
                for (const token of tokens) {
                    if (token.mark !== undefined) {
                        inFieldCode = token.mark === 0;
                        inFieldDisplay = token.mark === 2;
                        continue;
                    }
                    if (inFieldCode) {
                        continue;
                    }
                    const value: string | undefined = token.text;
                    if (inFieldDisplay && value !== undefined) {
                        text += '<span contenteditable="false" class="e-mention-chip">' + value.replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</span>';
                        inFieldDisplay = false;
                    } else if (value) {
                        text += value.replace(/</g, '&lt;').replace(/>/g, '&gt;');
                    }
                }
            } else {
                text += i === 0 ? '<div><br></div>' : '<br>';
            }
            if (i !== 0) {
                text += '</div>';
            }
        }
        return text;
    }

    private buildCommentMentions(paragraphs: Paragraph[]): any[] {
        const mentions: any[] = [];
        for (const paragraph of paragraphs) {
            let mention: any = {};
            let inFieldCode: boolean = false;
            let inFieldDisplay: boolean = false;
            for (const token of this.commentParagraphTokens(paragraph)) {
                if (token.mark !== undefined) {
                    inFieldCode = token.mark === 0;
                    inFieldDisplay = token.mark === 2;
                    continue;
                }
                if (!token.text) {
                    continue;
                }
                if (inFieldCode) {
                    mention.value = token.text.replace(/.*"(.*)".*/, '$1').replace('mailto:', '');
                    inFieldCode = false;
                } else if (inFieldDisplay) {
                    mention.text = token.text;
                    inFieldDisplay = false;
                    mentions.push(mention);
                    mention = {};
                }
            }
        }
        return mentions;
    }

    /**
     * Builds a comment range marker following the server's ParseCommentMark:
     * - a start whose id is not in the comments part is dropped;
     * - a start already seen is dropped;
     * - an end for a comment not yet ended is added; a reply (not a top-level comment) with no start in the paragraph
     *   also gets a start, while a top-level comment never does;
     * - an end that is repeated, or whose id is unknown, closes every start in the paragraph.
     */
    private buildCommentMarker(marker: CommentRangeStart | CommentRangeEnd, line: LineWidget): void {
        if (this.isParseHeader) {
            return;
        }
        const commentId: string = String(marker.commentId);
        const comment: CommentElementBox = this.commentsCollection.get(commentId);
        if (marker instanceof CommentRangeStart) {
            if (comment && !this.startedComments[commentId]) {
                this.addCommentStart(commentId, comment, line);
            }
            return;
        }
        const starts: CommentCharacterElementBox[] = this.getParagraphCommentStarts(line);
        if (comment && !this.endedComments[commentId]) {
            if (starts.length === 0 && comment.isReply) {
                this.addCommentStart(commentId, comment, line);
            }
            this.addCommentEnd(commentId, comment, line);
            return;
        }
        for (const start of starts) {
            this.addCommentEnd(start.commentId, this.commentsCollection.get(start.commentId), line);
        }
    }

    /** A comment whose range markers are missing is anchored at its reference as an empty range (ParsePargraphItems). */
    private buildCommentWithoutRange(item: any, line: LineWidget): void {
        if (this.isParseHeader) {
            return;
        }
        const commentId: string = String(item.commentId);
        this.referencedComments[commentId] = true;
        const comment: CommentElementBox = this.commentsCollection.get(commentId);
        if (comment && !this.startedComments[commentId] && !this.endedComments[commentId]) {
            this.addCommentStart(commentId, comment, line);
            this.addCommentEnd(commentId, comment, line);
        }
    }

    /**
     * The server reads comments through their references, so a comment of the comments part that no
     * `w:commentReference` points to is not imported. Its markers then follow the server's invalid-id branches:
     * the start is dropped, and the end either closes the starts left in the paragraph or, when there is none,
     * becomes a start and end pair of a new empty comment (the worst case repair of ParseCommentMark).
     */
    private resolveUnreferencedComments(): void {
        const helper: DocxRenderer = this.documentHelper;
        const unreferenced: CommentElementBox[] = [];
        for (const key of this.commentsCollection.keys) {
            if (!this.referencedComments[key]) {
                unreferenced.push(this.commentsCollection.get(key));
            }
        }
        for (const comment of unreferenced) {
            if (!comment.isReply) {
                const index: number = helper.comments.indexOf(comment);
                if (index >= 0) {
                    helper.comments.splice(index, 1);
                }
                for (const reply of comment.replyComments) {
                    if (this.referencedComments[reply.commentId]) {
                        reply.isReply = false;
                        reply.ownerComment = undefined;
                        helper.comments.push(reply);
                    }
                }
            } else if (comment.ownerComment) {
                comment.ownerComment.replyComments.splice(comment.ownerComment.replyComments.indexOf(comment), 1);
            }
            this.commentsCollection.remove(comment.commentId);
        }
        for (const comment of unreferenced) {
            const start: CommentCharacterElementBox = comment.commentStart;
            const end: CommentCharacterElementBox = comment.commentEnd;
            if (start && start.line) {
                start.line.children.splice(start.line.children.indexOf(start), 1);
            }
            if (!end || !end.line) {
                continue;
            }
            const line: LineWidget = end.line;
            const position: number = line.children.indexOf(end);
            line.children.splice(position, 1);
            const starts: CommentCharacterElementBox[] = this.getParagraphCommentStarts(line);
            const created: CommentCharacterElementBox[] = [];
            if (starts.length > 0) {
                for (const open of starts) {
                    created.push(this.createCommentEnd(open.commentId, line));
                }
            } else {
                const empty: CommentElementBox = new CommentElementBox('0001-01-01T00:00:00');
                empty.author = undefined;
                empty.initial = undefined;
                empty.commentId = this.generateCommentId();
                empty.isPosted = true;
                helper.comments.push(empty);
                this.commentsCollection.add(empty.commentId, empty);
                const emptyStart: CommentCharacterElementBox = new CommentCharacterElementBox(0);
                emptyStart.commentId = empty.commentId;
                emptyStart.line = line;
                emptyStart.comment = empty;
                empty.commentStart = emptyStart;
                created.push(emptyStart);
                created.push(this.createCommentEnd(empty.commentId, line));
            }
            line.children.splice(position, 0, ...created);
        }
    }

    private createCommentEnd(commentId: string, line: LineWidget): CommentCharacterElementBox {
        const endElement: CommentCharacterElementBox = new CommentCharacterElementBox(1);
        endElement.commentId = commentId;
        endElement.line = line;
        const owner: CommentElementBox = this.commentsCollection.get(commentId);
        if (owner) {
            owner.commentEnd = endElement;
            endElement.comment = owner;
        }
        return endElement;
    }

    private generateCommentId(): string {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c: string) => {
            const r: number = Math.floor(Math.random() * 16);
            return (c === 'x' ? r : (r % 4) + 8).toString(16);
        });
    }

    private getParagraphCommentStarts(line: LineWidget): CommentCharacterElementBox[] {
        const starts: CommentCharacterElementBox[] = [];
        const lines: any[] = line.paragraph && line.paragraph.childWidgets.length > 0 ? line.paragraph.childWidgets : [line];
        for (const current of lines) {
            for (const child of current.children) {
                if (child instanceof CommentCharacterElementBox && child.commentType === 0) {
                    starts.push(child);
                }
            }
        }
        return starts;
    }

    private addCommentStart(commentId: string, comment: CommentElementBox, line: LineWidget): void {
        const startElement: CommentCharacterElementBox = new CommentCharacterElementBox(0);
        startElement.commentId = commentId;
        startElement.line = line;
        line.children.push(startElement);
        this.startedComments[commentId] = true;
        if (comment) {
            comment.commentStart = startElement;
            startElement.comment = comment;
        }
    }

    private addCommentEnd(commentId: string, comment: CommentElementBox, line: LineWidget): void {
        const endElement: CommentCharacterElementBox = new CommentCharacterElementBox(1);
        endElement.commentId = commentId;
        endElement.line = line;
        line.children.push(endElement);
        this.endedComments[commentId] = true;
        if (comment) {
            comment.commentEnd = endElement;
            endElement.comment = comment;
            if (comment.ownerComment) {
                if (isNullOrUndefined(comment.ownerComment.commentStart)) {
                    comment.ownerComment.commentStart = comment.commentStart;
                }
                if (isNullOrUndefined(comment.ownerComment.commentEnd)) {
                    comment.ownerComment.commentEnd = comment.commentEnd;
                }
            }
        }
    }

    private buildEditableRange(marker: EditableRangeStart | EditableRangeEnd, line: LineWidget): void {
        const editRangeId: number = marker.rangeId;
        if (marker instanceof EditableRangeEnd) {
            const permEnd: EditRangeEndElementBox = new EditRangeEndElementBox();
            permEnd.editRangeId = editRangeId;
            if (this.editableRanges.containsKey(String(editRangeId))) {
                const start: EditRangeStartElementBox = this.editableRanges.get(String(editRangeId));
                permEnd.editRangeStart = start;
                start.editRangeEnd = permEnd;
                this.editableRanges.remove(String(editRangeId));
            }
            permEnd.line = line;
            line.children.push(permEnd);
        } else {
            const permStart: EditRangeStartElementBox = new EditRangeStartElementBox();
            permStart.editRangeId = editRangeId;
            if (marker.firstColumn !== undefined) {
                permStart.columnFirst = marker.firstColumn;
            }
            if (marker.lastColumn !== undefined) {
                permStart.columnLast = marker.lastColumn;
            }
            const userName: string = marker.singleUser || '';
            // DocIO (ParsePermissionStart): the group is read only when there is no single user.
            // ej2-docx reports 'none' both for a written `w:edGrp="none"` and for a range without a group. Only a version with
            // `isEditorGroupMissing` tells them apart; otherwise 'none' counts as no group.
            const isGroupWritten: boolean = marker.editorGroup !== 'none' || (marker as any).isEditorGroupMissing === false;
            let groupName: string = userName === '' && marker.editorGroup && isGroupWritten ? marker.editorGroup : '';
            if (groupName === 'everyone') {
                groupName = 'Everyone';
            }
            if (userName !== '') {
                permStart.user = userName;
                if (this.documentHelper.userCollection.indexOf(permStart.user) === -1) {
                    this.documentHelper.userCollection.push(permStart.user);
                }
                this.addEditRangeCollection(permStart.user, permStart);
            }
            if (groupName !== '') {
                permStart.group = groupName;
                if (this.documentHelper.userCollection.indexOf(permStart.group) === -1) {
                    this.documentHelper.userCollection.push(permStart.group);
                }
                this.addEditRangeCollection(permStart.group, permStart);
            }
            if (userName === '' && groupName === '') {
                permStart.group = 'Everyone';
                if (this.documentHelper.userCollection.indexOf('Everyone') === -1) {
                    this.documentHelper.userCollection.push('Everyone');
                }
                this.addEditRangeCollection('Everyone', permStart);
            }
            permStart.line = line;
            line.children.push(permStart);
            if (!this.editableRanges.containsKey(String(editRangeId))) {
                this.editableRanges.add(String(editRangeId), permStart);
            }
        }
    }

    private addEditRangeCollection(name: string, permStart: EditRangeStartElementBox): void {
        if (this.documentHelper.editRanges.containsKey(name)) {
            this.documentHelper.editRanges.get(name).push(permStart);
        } else {
            this.documentHelper.editRanges.add(name, [permStart]);
        }
    }

    private collectStyleNames(styles: StyleCollection): void {
        for (let i: number = 0; i < styles.count; i++) {
            const style: Style = styles.itemAt(i);
            if (style && style.name) {
                this.styleNames[style.styleId] = style.name;
            }
        }
    }

    /**
     * Builds the abstract lists and list instances of the numbering part as live `WAbstractList` and `WList`
     * objects (SfdtReader.parseAbstractList and parseList).
     */
    private buildLists(document: DocxDocument): void {
        const helper: DocxRenderer = this.documentHelper;
        const numbering: ReturnType<typeof numberingFor> = numberingFor(document);
        numbering.materializePending(document);
        helper.abstractLists = [];
        helper.lists = [];
        this.referencedLists = [];
        // DocIO (ParseAbstractListStyles): a definition with the `w:nsid` of an earlier one is skipped, and its instances use the earlier one.
        const sharedLists: { [abstractId: number]: number } = {};
        const listsByNsid: { [nsid: number]: number } = {};
        for (const abstract of numbering.abstractNumberings) {
            const abstractList: WAbstractList = new WAbstractList();
            abstractList.abstractListId = abstract.abstractNumId;
            // Same as the server: a list without `w:nsid` keeps the generated id. An older ej2-docx does not give the id.
            const nsid: number | undefined = this.readMember(abstract, 'nsid');
            if (nsid !== undefined) {
                if (nsid !== SHARED_NSID && listsByNsid[nsid as number] !== undefined) {
                    sharedLists[abstract.abstractNumId] = listsByNsid[nsid as number];
                    continue;
                }
                listsByNsid[nsid as number] = abstract.abstractNumId;
                abstractList.nsid = nsid;
            }
            // DocIO (UpdateLinkedListStyles): `w:numStyleLink` takes the levels of the definition with the same `w:styleLink`.
            const linked: typeof abstract | undefined = abstract.numStyleLink
                ? numbering.abstractNumberings.filter((item: typeof abstract) => item.styleLink === abstract.numStyleLink)[0] : undefined;
            for (const level of (linked || abstract).levels) {
                abstractList.levels[level.ilvl] = this.buildListLevel(level, abstractList);
            }
            // DocIO (CreateEmptyListLevels): a list always has nine levels; one that is not in the file is an empty Arabic level.
            for (let i: number = 0; i < 9; i++) {
                if (!abstractList.levels[i as number]) {
                    const empty: WListLevel = new WListLevel(abstractList);
                    empty.listLevelPattern = 'Arabic';
                    empty.numberFormat = '';
                    empty.startAt = 0;
                    empty.paragraphFormat.listFormat = new WListFormat(empty.paragraphFormat);
                    abstractList.levels[i as number] = empty;
                }
            }
            helper.abstractLists.push(abstractList);
        }
        for (const instance of numbering.numberings) {
            const list: WList = new WList();
            list.listId = instance.numId;
            const sharedId: number | undefined = sharedLists[instance.abstractNumId];
            list.abstractListId = sharedId === undefined ? instance.abstractNumId : sharedId;
            list.abstractList = helper.getAbstractListById(list.abstractListId);
            if (isNullOrUndefined(list.abstractList)) {
                // A w:num that points to a missing w:abstractNum has no levels to lay out, so its paragraphs are not numbered.
                continue;
            }
            // Same as the server (ParseListOverride): the instance keeps the shared abstract list and only adds its level overrides.
            list.nsid = list.abstractList.nsid;
            for (const override of instance.levelOverrides) {
                list.levelOverrides.push(this.buildLevelOverride(override, list.abstractList));
            }
            helper.lists.push(list);
        }
    }

    private buildLevelOverride(override: NumberingInstance['levelOverrides'][number], abstractList: WAbstractList): WLevelOverride {
        const levelOverride: WLevelOverride = new WLevelOverride();
        levelOverride.levelNumber = override.ilvl;
        levelOverride.startAt = override.startOverride;
        if (override.level) {
            levelOverride.overrideListLevel = this.buildListLevel(override.level, levelOverride);
            // A level without its own w:pPr keeps the indentation of the abstract level it overrides.
            const abstractLevel: WListLevel = abstractList.levels[override.ilvl] as WListLevel;
            const overrideTyped: ListLevel = this.getTypedListLevel(override.level);
            if (abstractLevel && overrideTyped.paragraphFormat.leftIndent === 0 && overrideTyped.paragraphFormat.firstLineIndent === 0) {
                const overrideFormat: WParagraphFormat = levelOverride.overrideListLevel.paragraphFormat;
                overrideFormat.leftIndent = abstractLevel.paragraphFormat.leftIndent;
                overrideFormat.firstLineIndent = abstractLevel.paragraphFormat.firstLineIndent;
            }
        }
        return levelOverride;
    }

    private buildListLevel(level: NumberingLevel, owner: WAbstractList | WLevelOverride): WListLevel {
        const listLevel: WListLevel = new WListLevel(owner);
        const typed: ListLevel = this.getTypedListLevel(level);
        const pattern: ListLevelPattern = this.getListLevelPattern(level.numFmt) as ListLevelPattern;
        listLevel.listLevelPattern = pattern;
        listLevel.numberFormat = level.lvlText !== undefined ? level.lvlText : '';
        if (pattern !== 'Bullet') {
            // DocIO (WListLevel.StartAt): a level without `w:start` starts at 0.
            listLevel.startAt = level.start !== undefined ? level.start : 0;
            // The typed ListLevel gives the DocIO restart level (the level's own index when the level never restarts).
            listLevel.restartLevel = typed.restartLevel;
        }
        listLevel.paraStyleName = typed.linkedParagraphStyleName || '';
        listLevel.isLegalStyleNumbering = level.isLgl === true;
        listLevel.followCharacter = typed.followCharacter === DocxFollowCharacterType.Space ? 'Space'
            : typed.followCharacter === DocxFollowCharacterType.Nothing ? 'None' : 'Tab';
        const alignments: { [key: string]: ListNumberAlignment } = { center: 'Center', right: 'Right', end: 'Right' };
        listLevel.numberAlignment = (level.lvlJc && alignments[level.lvlJc]) || 'Left';
        this.applyCharacterFormatFrom(typed.characterFormat, listLevel.characterFormat);
        listLevel.paragraphFormat.listFormat = new WListFormat(listLevel.paragraphFormat);
        this.applyParagraphFormatFrom(typed.paragraphFormat, listLevel.paragraphFormat);
        return listLevel;
    }

    /** Links a paragraph to its list and level (SfdtReader.parseListFormat). */
    private applyListFormatFrom(source: any, target: WListFormat, paragraphStyle?: WParagraphStyle): void {
        // The list format of a style gives no list id for `w:numId` 0, only `isNoList`.
        const isNoList: boolean = !!source && (source.listId === 0 || source.isNoList === true);
        if (isNullOrUndefined(source) || (isNullOrUndefined(source.listId) && !isNoList)) {
            if (paragraphStyle && source && !isNullOrUndefined(source.listLevelNumber)) {
                // A paragraph with only `w:ilvl` uses that level of the list of its style.
                target.listLevelNumber = source.listLevelNumber;
            }
            return;
        }
        // `w:numId` 0 removes the list the style gives; the server writes list id -1 and keeps the level (ParseListFormat, NoList).
        const listId: number = isNoList ? -1 : source.listId;
        const list: WList = this.documentHelper.getListById(listId);
        if (listId >= 0 && isNullOrUndefined(list)) {
            return;
        }
        target.listId = listId;
        // The paragraph is not attached to the document yet, so the setter cannot resolve the list itself.
        target.list = list;
        // Same as the server (UpdateListReferenceCount): a list referenced by a paragraph or a style is kept by ClearUnusedList.
        if (!isNullOrUndefined(list) && this.referencedLists.indexOf(list) < 0) {
            this.referencedLists.push(list);
        }
        // The level is required when a list id is present (Word behaviour): an absent level is that of the paragraph style (DocIO GetListLevel), else 0.
        let level: number | undefined = source.listLevelNumber;
        for (let style: any = paragraphStyle; isNullOrUndefined(level) && style; style = style.basedOn) {
            level = style.paragraphFormat && style.paragraphFormat.listFormat.hasValue('listLevelNumber') ? style.paragraphFormat.listFormat.listLevelNumber : undefined;
        }
        target.listLevelNumber = isNullOrUndefined(level) ? 0 : level;
        if (!isNullOrUndefined(source.nsid)) {
            target.nsid = source.nsid;
        } else if (!isNullOrUndefined(target.list)) {
            target.nsid = target.list.nsid;
        }
    }

    /** Wraps a numbering level in the typed ej2-docx ListLevel, which exposes suffix, restart level, linked style and formats. */
    private getTypedListLevel(level: NumberingLevel): ListLevel {
        const owner: ListStyle = new ListStyle({
            document: this.document as DocxDocument, styleId: '', displayName: '', listType: ListType.Numbered, abstractNumId: 0, levels: []
        });
        return new ListLevel(owner, level);
    }

    private getStyleType(type: string): StyleType {
        return type === 'character' ? 'Character' : type === 'table' ? 'Table' : 'Paragraph';
    }

    private getListLevelPattern(numFmt: string | undefined): string {
        switch (numFmt) {
        case 'bullet':
            return 'Bullet';
        case 'upperRoman':
            return 'UpRoman';
        case 'lowerRoman':
            return 'LowRoman';
        case 'upperLetter':
            return 'UpLetter';
        case 'lowerLetter':
            return 'LowLetter';
        case 'ordinal':
            return 'Ordinal';
        case 'ordinalText':
            return 'OrdinalText';
        case 'decimalZero':
            return 'LeadingZero';
        case 'none':
            return 'None';
        case 'cardinalText':
            return 'Number';
        case 'hebrew1':
            return 'Hebrew1';
        case 'hebrew2':
            return 'Hebrew2';
        case 'arabicAlpha':
            return 'Arabic1';
        case 'arabicAbjad':
            return 'Arabic2';
        case 'ideographDigital':
        case 'japaneseDigitalTenThousand':
        case 'koreanDigital':
            return 'KanjiDigit';
        case 'chineseCounting':
        case 'chineseCountingThousand':
        case 'chineseLegalSimplified':
        case 'japaneseCounting':
        case 'japaneseLegal':
        case 'koreanCounting':
        case 'koreanLegal':
        case 'ideographTraditional':
        case 'ideographLegalTraditional':
        case 'ideographZodiac':
        case 'ideographZodiacTraditional':
        case 'ideographEnclosedCircle':
        case 'taiwaneseCounting':
        case 'taiwaneseCountingThousand':
        case 'taiwaneseDigital':
        case 'aiueo':
        case 'aiueoFullWidth':
            return 'FarEast';
        case 'russianLower':
            return 'Special';
        default:
            return 'Arabic';
        }
    }

    /**
     * Same as DocIO: a row made only of vertically merged continuation cells is not added to the table, so the row
     * span of the cells in the rows above is reduced by the missing row.
     */
    private reduceRowSpanForMissingRow(table: TableWidget): void {
        let distance: number = 1;
        while (table.childWidgets.length >= distance) {
            const previous: TableRowWidget = table.childWidgets[table.childWidgets.length - distance] as TableRowWidget;
            for (const child of previous.childWidgets) {
                const cell: TableCellWidget = child as TableCellWidget;
                if (cell.cellFormat.rowSpan > distance) {
                    cell.cellFormat.rowSpan--;
                }
            }
            distance++;
        }
    }

    /** Counts the rows a vertically merged cell spans by following its grid column through the rows below. */
    private getRowSpan(table: Table, rowCells: TableCell[][], rows: TableRow[], rowIndex: number, cellIndex: number, widget: TableCellWidget,
                       regions: TableStyleRegions): number {
        const gridStart: (cells: TableCell[], index: number, row: TableRow) => number = (cells: TableCell[], index: number, row: TableRow): number => {
            // Same as DocIO: the grid columns skipped before the first cell (`gridBefore`) count too.
            const before: any = (row.rowFormat as any).gridBefore;
            let column: number = typeof before === 'number' && before > 0 ? before : 0;
            for (let k: number = 0; k < index; k++) {
                column += cells[parseInt(k.toString(), 10)].cellFormat.columnSpan || 1;
            }
            return column;
        };
        const target: number = gridStart(rowCells[parseInt(rowIndex.toString(), 10)], cellIndex, rows[parseInt(rowIndex.toString(), 10)]);
        let span: number = 1;
        for (let r: number = rowIndex + 1; r < rowCells.length; r++) {
            const cells: TableCell[] = rowCells[parseInt(r.toString(), 10)];
            let adjacent: TableCell | undefined;
            let column: number = 0;
            for (let c: number = 0; c < cells.length; c++) {
                if (gridStart(cells, c, rows[parseInt(r.toString(), 10)]) === target) {
                    adjacent = cells[parseInt(c.toString(), 10)];
                    column = c;
                    break;
                }
            }
            if (adjacent && adjacent.cellFormat.verticalMerge === 'continue') {
                span++;
                // Same as DocIO: the bottom border of the last merged cell, its own or from the table style, always replaces the one of the first cell.
                const adjacentBorders: WBorders = new WCellFormat().borders;
                this.applyBordersFrom(adjacent.cellFormat.borders, adjacentBorders, ['bottom']);
                this.applyConditionalCellBorders(this.getTableStyleChain(table, {
                    row: r, column: column, rowCount: rows.length, columnCount: cells.length, regions: regions
                }), adjacentBorders, table, {
                    row: r, column: column, rowCount: rows.length, columnCount: cells.length
                });
                const borders: WBorders = widget.cellFormat.borders;
                borders.isParsing = true;
                borders.bottom.clearFormat();
                borders.bottom.copyFormat(adjacentBorders.bottom);
                borders.isParsing = false;
            } else {
                break;
            }
        }
        return span;
    }

    private getLineStyle(style: string | undefined): LineStyle {
        const map: { [key: string]: LineStyle } = {
            single: 'Single', thick: 'Thick', double: 'Double', dotted: 'Dot', dashed: 'DashLargeGap', dotDash: 'DashDot',
            dotDotDash: 'DashDotDot', triple: 'Triple', thinThickSmallGap: 'ThinThickSmallGap',
            thickThinSmallGap: 'ThickThinSmallGap', thinThickThinSmallGap: 'ThinThickThinSmallGap',
            thinThickMediumGap: 'ThinThickMediumGap', thickThinMediumGap: 'ThickThinMediumGap',
            thinThickThinMediumGap: 'ThinThickThinMediumGap', thinThickLargeGap: 'ThinThickLargeGap',
            thickThinLargeGap: 'ThickThinLargeGap', thinThickThinLargeGap: 'ThinThickThinLargeGap', wave: 'SingleWavy',
            doubleWave: 'DoubleWavy', nil: 'Cleared', dashSmallGap: 'DashSmallGap', dashDotStroked: 'DashDotStroked',
            threeDEmboss: 'Emboss3D', threeDEngrave: 'Engrave3D', outset: 'Outset', inset: 'Inset'
        };
        return style && Object.prototype.hasOwnProperty.call(map, style) ? map[style] : 'None';
    }

    /** Maps a `w:shd/@w:val` pattern (`pct25`, `horzStripe`, ...) to an SFDT texture style. */
    private getTextureStyle(pattern: string | undefined): TextureStyle | undefined {
        if (!pattern || pattern === 'nil') {
            return undefined;
        }
        const named: { [key: string]: TextureStyle } = {
            clear: 'TextureNone', solid: 'TextureSolid', horzStripe: 'TextureDarkHorizontal', vertStripe: 'TextureDarkVertical',
            reverseDiagStripe: 'TextureDarkDiagonalDown', diagStripe: 'TextureDarkDiagonalUp', horzCross: 'TextureDarkCross',
            diagCross: 'TextureDarkDiagonalCross', thinHorzStripe: 'TextureHorizontal', thinVertStripe: 'TextureVertical',
            thinReverseDiagStripe: 'TextureDiagonalDown', thinDiagStripe: 'TextureDiagonalUp', thinHorzCross: 'TextureCross',
            thinDiagCross: 'TextureDiagonalCross'
        };
        if (Object.prototype.hasOwnProperty.call(named, pattern)) {
            return named[pattern];
        }
        // ej2-docx `TextureStyle` names the half-percent steps `pct2_5`, `pct7_5` ... and, for 12.5, 37.5, 62.5 and 87.5, `pct12`, `pct37`,
        // `pct62` and `pct87`; the renderer names them Texture2Pt5Percent ... Texture87Pt5Percent.
        const match: RegExpMatchArray | null = /^pct(\d+)(?:_5)?$/.exec(pattern);
        if (!match) {
            return undefined;
        }
        const halves: { [key: string]: boolean } = { 12: true, 37: true, 62: true, 87: true };
        const half: boolean = pattern.slice(-2) === '_5' || halves[match[1]] === true;
        return ('Texture' + match[1] + (half ? 'Pt5' : '') + 'Percent') as TextureStyle;
    }

    /**
     * ej2-docx reports every width in points, so a `pct` width (fiftieths of a percent in the file) arrives as twips / 20.
     * DocIO and the server import keep the percentage itself (4815 -> 96.3), so it is converted back: points * 20 / 50.
     */
    private getWidthValue(width: { type: string; value: number }): number {
        // DocIO keeps widths as 32-bit floats and the server writes them widened to double (12.86 -> 12.859999656677246),
        // so the layout receives the float value; toFloat32 gives the same number.
        return toFloat32(width.type === 'pct' ? width.value * 20 / 50 : width.value);
    }

    private getWidthType(type: string): WidthType {
        return type === 'pct' ? 'Percent' : type === 'dxa' ? 'Point' : 'Auto';
    }

    private buildBlockContentControl(item: BlockContentControl, container: Widget, next?: BodyItem): void {
        const start: WContentControl = new WContentControl('Block');
        const end: WContentControl = new WContentControl('Block');
        this.applyContentControlPropertiesFrom(item, start.contentControlProperties);
        end.contentControlProperties = start.contentControlProperties;
        start.type = 0;
        end.type = 1;
        this.applyContentControlRevisionFrom(item, start, end);
        const startIndex: number = container.childWidgets.length;
        this.buildBody(item.body.items.toArray(), container);
        // DocIO IsAppendPageBreak: a next block with page break before ends the last paragraph of the control with a page break.
        const lastWidget: any = container.childWidgets[container.childWidgets.length - 1];
        if (!this.isPageBreakInsideTable && this.startsWithPageBreak(next) && lastWidget instanceof ParagraphWidget && container.childWidgets.length > startIndex) {
            const lastLine: LineWidget = lastWidget.childWidgets[lastWidget.childWidgets.length - 1] as LineWidget;
            const lastElement: ElementBox | undefined = lastLine.children[lastLine.children.length - 1];
            if (!(lastElement instanceof TextElementBox && lastElement.text === '\f')) {
                const pageBreak: TextElementBox = new TextElementBox();
                pageBreak.text = '\f';
                this.addElement(pageBreak, lastLine, undefined);
            }
        }
        for (let i: number = startIndex; i < container.childWidgets.length; i++) {
            const widget: any = container.childWidgets[parseInt(i.toString(), 10)];
            const nextWidget: any = container.childWidgets[i + 1];
            // SfdtReader.parseBody: of the blocks of a nested control, only the last one gets the properties of the outer control.
            const isNested: boolean = widget && widget.contentControlProperties && nextWidget
                && nextWidget.contentControlProperties === widget.contentControlProperties;
            if (widget && !isNested) {
                widget.contentControlProperties = start.contentControlProperties;
            }
        }
        const first: any = container.childWidgets[parseInt(startIndex.toString(), 10)];
        const last: any = container.childWidgets[container.childWidgets.length - 1];
        const firstBlock: any = first instanceof TableWidget
            ? ((first.firstChild as TableRowWidget).firstChild as TableCellWidget).firstChild
            : first;
        const lastBlock: any = last instanceof TableWidget
            ? ((last.lastChild as TableRowWidget).lastChild as TableCellWidget).lastChild
            : last;
        if (firstBlock && firstBlock.firstChild && (firstBlock.firstChild as LineWidget).children) {
            (firstBlock.firstChild as LineWidget).children.splice(0, 0, start);
            start.line = firstBlock.firstChild as LineWidget;
        }
        if (lastBlock && lastBlock.lastChild && (lastBlock.lastChild as LineWidget).children) {
            (lastBlock.lastChild as LineWidget).children.push(end);
            end.line = lastBlock.lastChild as LineWidget;
        }
    }

    private buildInlineContentControl(item: InlineContentControl, line: LineWidget, paragraph: ParagraphWidget): void {
        const start: WContentControl = new WContentControl('Inline');
        const end: WContentControl = new WContentControl('Inline');
        this.applyContentControlPropertiesFrom(item, start.contentControlProperties);
        end.contentControlProperties = start.contentControlProperties;
        start.type = 0;
        end.type = 1;
        this.applyContentControlRevisionFrom(item, start, end);
        start.line = line;
        end.line = line;
        line.children.push(start);
        const startIndex: number = line.children.length;
        this.buildInlineItems(item.paragraphItems, line, paragraph);
        // Server SfdtReader walks back from the last child until it meets a content control marker, so the elements of a
        // nested control keep the nested control's properties.
        for (let i: number = line.children.length - 1; i >= startIndex; i--) {
            const element: ElementBox = line.children[parseInt(i.toString(), 10)];
            if (element instanceof WContentControl) {
                break;
            }
            if (element) {
                element.contentControlProperties = start.contentControlProperties;
            }
        }
        line.children.push(end);
    }

    /**
     * Sets the tracked-change flags of a content control (DocxImporting: IsInsertRevision, IsDeleteRevision, AuthorName, RevDateTime).
     * They come from the typed `isInsertRevision` / `isDeleteRevision` of the control and the revisions of its `breakCharacterFormat`;
     * ej2-docx exposes neither a revision author nor a date on a content control itself, so those are read from the typed revision list.
     */
    private applyContentControlRevisionFrom(control: any, start: WContentControl, end: WContentControl): void {
        const markFormat: any = control.breakCharacterFormat;
        const listed: any[] = markFormat && typeof markFormat.listRevisionsInternal === 'function' ? markFormat.listRevisionsInternal() : [];
        let insert: boolean = control.isInsertRevision === true;
        let remove: boolean = control.isDeleteRevision === true;
        let author: string | undefined;
        let date: string | undefined;
        for (const rev of listed) {
            const type: EditorRevisionType | undefined = rev ? this.getRevisionType(rev.RevisionType) : undefined;
            if (type !== 'Insertion' && type !== 'Deletion') {
                continue;
            }
            insert = insert || type === 'Insertion';
            remove = remove || type === 'Deletion';
            if (author === undefined) {
                author = rev.author;
                date = rev.date ? rev.date.toISOString() : undefined;
            }
        }
        for (const target of [start, end]) {
            target.isInsertRevision = insert;
            target.isDeleteRevision = remove;
            if (author !== undefined) { target.authorName = author; }
            if (date !== undefined) { target.revDateTime = date; }
        }
    }

    private applyContentControlPropertiesFrom(control: any, target: WContentControlProperties): void {
        const p: any = control.contentControlProperties;
        if (!p) {
            return;
        }
        if (p.lockContentControl !== undefined) { target.lockContentControl = !!p.lockContentControl; }
        if (p.lockContents !== undefined) { target.lockContents = !!p.lockContents; }
        target.tag = p.tag || undefined;
        target.title = p.title || undefined;
        if (p.isTemporary !== undefined) { target.isTemporary = !!p.isTemporary; }
        const appearance: string | undefined = this.getContentControlAppearance(p.appearance);
        if (appearance) {
            target.appearance = appearance;
        }
        // Server GetStringForColor always writes a value (an unset colour is the transparent '#00000000'); the renderer
        // passes this colour to getColor, which fails on undefined.
        target.color = (p.color ? this.getColor(p.color) : '') || '#00000000';
        target.type = this.getContentControlType(p.type);
        if (p.dataBinding && target.type === 'RichText') {
            // DocIO: a mapped (`w:dataBinding`) control without a type of its own is a plain text control.
            target.type = 'Text';
        }
        // `hasPlaceHolderText` is `w:sdtPr/w:showingPlcHdr`; `characterFormat` is `w:sdtPr/w:rPr`.
        target.hasPlaceHolderText = !!p.hasPlaceHolderText;
        if (p.characterFormat) {
            this.applyCharacterFormatFrom(p.characterFormat, target.characterFormat);
        }
        if (target.type === 'Text') {
            target.multiline = !!p.multiline;
        } else if (target.type === 'CheckBox') {
            target.isChecked = !!p.isChecked;
            if (p.uncheckedState) {
                target.uncheckedState = new CheckBoxState();
                target.uncheckedState.font = p.uncheckedState.font;
                target.uncheckedState.value = this.getCheckBoxSymbol(p.uncheckedState.value);
            }
            if (p.checkedState) {
                target.checkedState = new CheckBoxState();
                target.checkedState.font = p.checkedState.font;
                target.checkedState.value = this.getCheckBoxSymbol(p.checkedState.value);
            }
        } else if (target.type === 'Date') {
            if (p.dateDisplayFormat) { target.dateDisplayFormat = p.dateDisplayFormat; }
            const calendar: string = this.getDateCalendarType(p.dateCalendarType) || 'Gregorian';
            const storage: string | undefined = this.getDateStorageFormat(p.dateStorageFormat);
            target.dateCalendarType = calendar;
            if (storage) { target.dateStorageFormat = storage; }
            // The server writes the name of the locale (`en_US`), not its id.
            if (p.dateDisplayLocale !== undefined) { target.dateDisplayLocale = LocaleIDs[p.dateDisplayLocale] || String(p.dateDisplayLocale); }
        } else if (target.type === 'ComboBox' || target.type === 'DropDownList') {
            target.contentControlListItems = [];
            for (const entry of (p.contentControlListItems ? p.contentControlListItems.toArray() : [])) {
                const listItem: ContentControlListItems = new ContentControlListItems();
                listItem.displayText = entry.displayText;
                listItem.value = entry.value;
                target.contentControlListItems.push(listItem);
            }
        }
        // Server ParseContentControlProperties: the mapping is kept only when its custom XML part is in the document.
        const binding: any = p.dataBinding;
        const store: Dictionary<string, string> | undefined = this.documentHelper.customXmlData;
        const source: Dictionary<string, string> | undefined = this.customXmlSource;
        if (binding && !binding.isWordML && store && source && source.containsKey(binding.storeItemID)) {
            if (!store.containsKey(binding.storeItemID)) {
                store.add(binding.storeItemID, source.get(binding.storeItemID));
            }
            target.xmlMapping = new XmlMapping();
            target.xmlMapping.isMapped = true;
            target.xmlMapping.isWordMl = false;
            target.xmlMapping.xPath = binding.xpath;
            target.xmlMapping.storeItemId = binding.storeItemID;
            if (binding.prefixMappings) { target.xmlMapping.prefixMapping = binding.prefixMappings; }
            target.xmlMapping.customXmlPart = new CustomXmlPart();
            target.xmlMapping.customXmlPart.id = binding.storeItemID;
            target.xmlMapping.customXmlPart.xml = store.get(binding.storeItemID);
        }
    }

    private getChart(item: any): Chart | undefined {
        if (item instanceof Chart) {
            
            return item;
        }
        if (item && item.type === 'featureRun' && item.value instanceof Chart) {
            return item.value;
        }
        return undefined;
    }

    /**
     * Maps the typed chart type (for example `columnPercentStacked`) to the type name understood by the chart renderer.
     * Returns undefined for the chart types the server importer does not bring in (`IsEJ2SupportedChart`): 3-D, exploded,
     * radar, stock, surface, combination and every scatter type other than markers. Such a chart is left out.
     */
    private getOfficeChartType(type: string): string | undefined {
        const lower: string = type.charAt(0).toLowerCase() + type.slice(1);
        const known: { [key: string]: string } = {
            columnClustered: 'Column_Clustered', columnStacked: 'Column_Stacked', columnPercentStacked: 'Column_Stacked_100',
            barClustered: 'Bar_Clustered', barStacked: 'Bar_Stacked', barPercentStacked: 'Bar_Stacked_100',
            line: 'Line', lineMarkers: 'Line_Markers', lineStacked: 'Line_Stacked', linePercentStacked: 'Line_Stacked_100',
            lineStackedMarkers: 'Line_Markers_Stacked', linePercentStackedMarkers: 'Line_Markers_Stacked_100',
            pie: 'Pie', doughnut: 'Doughnut',
            area: 'Area', areaStacked: 'Area_Stacked', areaPercentStacked: 'Area_Stacked_100',
            bubble: 'Bubble', scatterMarkers: 'Scatter_Markers'
        };
        return known[lower];
    }

    /**
     * Word saves a "markers only" scatter chart as `c:scatterStyle lineMarker` whose series lines are `a:ln/a:noFill`; the
     * server importer (DocIO) reads it as `Scatter_Markers`. ej2-docx reports it as `scatterLineMarkers` and does not expose
     * the line `noFill` (`serieFormat.line` keeps only the weight), so it is read from the loaded chart part.
     * A scatter chart whose lines are visible stays unsupported, as on the server.
     */
    private isMarkersOnlyScatter(docxChart: Chart, type: string): boolean {
        if (type.toLowerCase() !== 'scatterlinemarkers') {
            return false;
        }
        const children: (node: any, name?: string) => any[] = (node: any, name?: string) => {
            return node && node.children ? node.children.filter((c: any) => c.kind === 'element' && (!name || c.localName === name)) : [];
        };
        const loaded: any = (docxChart as any).loadedPart;
        const seriesNodes: any[] = [];
        const collect: (node: any) => void = (node: any) => {
            if (node.localName === 'ser') {
                seriesNodes.push(node);
            } else {
                children(node).forEach(collect);
            }
        };
        if (loaded && loaded.original) {
            collect(loaded.original);
        }
        return seriesNodes.length > 0 && seriesNodes.every((ser: any) => {
            const line: any = children(children(ser, 'spPr')[0], 'ln')[0];
            return children(line, 'noFill').length > 0;
        });
    }

    /**
     * ej2-docx names a line chart `lineMarkers`, `lineStackedMarkers` or `linePercentStackedMarkers` even when every series has
     * `c:marker/c:symbol val="none"` (Word's plain "Line"). The chart renderer draws points for every `*_Markers` type, while
     * the server importer (DocIO) takes the marker from the series, so such a chart is a plain `Line*` type there.
     * Returns the type without markers, or the given type when a series shows a marker.
     */
    private getLineTypeWithoutMarkers(chart: any, type: string): string {
        const plain: { [key: string]: string } = { lineMarkers: 'line', lineStackedMarkers: 'lineStacked', linePercentStackedMarkers: 'linePercentStacked' };
        const lower: string = type.charAt(0).toLowerCase() + type.slice(1);
        if (!plain[lower] || !chart.series || chart.series.length === 0) {
            return type;
        }
        const hasMarker: boolean = chart.series.some((item: any) => {
            const style: any = item.marker ? item.marker.style : undefined;
            return typeof style === 'string' && style !== '' && style.toLowerCase() !== 'none';
        });
        return hasMarker ? type : plain[lower];
    }

    private isXYChart(chart: any): boolean {
        const type: string = String(chart.type);
        return /^(scatter|bubble)/i.test(type);
    }

    /**
     * ej2-xlsx does not expose where an axis is crossed, so `c:crosses` and `c:crossesAt` are read from the loaded chart part.
     * As in the server importer, the crossing of the category axis (the point on it where the value axis crosses) is the one
     * written on the value axis, and the crossing of the value axis is the one written on the category axis.
     * `c:crossesAt` gives a point (isAutoCross false), `c:crosses` `max` the maximum, and `autoZero` (or nothing written) the automatic position.
     */
    private getAxisCrossings(docxChart: Chart): { category: any, value: any } {
        const children: (node: any) => any[] = (node: any) => {
            return node && node.children ? node.children.filter((c: any) => c.kind === 'element') : [];
        };
        const attribute: (node: any, name: string, attributeName: string) => string | undefined = (node: any, name: string, attributeName: string) => {
            const child: any = children(node).filter((c: any) => c.localName === name)[0];
            const found: any = child ? child.attributes.filter((a: any) => a.localName === attributeName)[0] : undefined;
            return found ? found.value : undefined;
        };
        const axes: any[] = [];
        const collect: (node: any) => void = (node: any) => {
            if (['catAx', 'dateAx', 'serAx', 'valAx'].indexOf(node.localName) >= 0) {
                axes.push(node);
            } else {
                children(node).forEach(collect);
            }
        };
        const loaded: any = (docxChart as any).loadedPart;
        if (loaded && loaded.original) {
            collect(loaded.original);
        }
        const read: (axis: any) => any = (axis: any) => {
            if (!axis) {
                return undefined;
            }
            const crossesAt: string | undefined = attribute(axis, 'crossesAt', 'val');
            const crosses: string | undefined = attribute(axis, 'crosses', 'val');
            const hasPoint: boolean = crossesAt !== undefined && isFinite(Number(crossesAt));
            return {
                isAutoCross: !hasPoint && (crosses === undefined || crosses === 'autoZero'),
                crossesAt: hasPoint ? Number(crossesAt) : undefined,
                isMaxCross: !hasPoint && crosses === 'max'
            };
        };
        // The first axis is the primary category (or X) axis, the one that crosses it is the primary value axis.
        const categoryAxis: any = axes[0];
        const categoryId: string | undefined = categoryAxis ? attribute(categoryAxis, 'axId', 'val') : undefined;
        const valueAxis: any = categoryAxis ? axes.filter((a: any) => a !== categoryAxis && attribute(a, 'crossAx', 'val') === categoryId)[0] : undefined;
        return { category: read(valueAxis), value: read(categoryAxis) };
    }

    private parseChart(docxChart: Chart): any {
        // The chart is read from its ej2-xlsx instance, which carries every chart property the server importer reads.
        const chart: any = docxChart.backendState && docxChart.backendState.backendChart ? docxChart.backendState.backendChart : docxChart;
        const k: number = this.keywordIndex;
        const data: any = {};
        const cell: (range: string | undefined) => (string | number | boolean | null | undefined)[] = (range: string | undefined) => {
            const values: (string | number | boolean | null | undefined)[] = [];
            const match: RegExpMatchArray | null = range ? range.replace(/\$/g, '').match(/([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/) : null;
            if (!match) {
                return values;
            }
            const column: (letters: string) => number = (letters: string) => {
                let n: number = 0;
                for (const ch of letters) {
                    n = n * 26 + ch.charCodeAt(0) - 64;
                }
                return n;
            };
            const firstRow: number = parseInt(match[2], 10);
            const firstColumn: number = column(match[1]);
            const lastRow: number = match[4] ? parseInt(match[4], 10) : firstRow;
            const lastColumn: number = match[3] ? column(match[3]) : firstColumn;
            for (let r: number = firstRow; r <= lastRow; r++) {
                for (let c: number = firstColumn; c <= lastColumn; c++) {
                    values.push(docxChart.chartData.getValue(r, c));
                }
            }
            return values;
        };
        const themeSlots: { [key: string]: string } = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
        // A theme colour (`a:schemeClr`) has no `foreColor` / `color` in ej2-xlsx; the server gets it resolved through the document theme.
        const themeColor: (format: any) => string | undefined = (format: any) => {
            const slot: string | undefined = format ? format.schemeColor : undefined;
            const base: string | undefined = slot && this.themePart ? this.themePart.colorFor(themeSlots[`${slot}`] || slot) : undefined;
            if (!base) {
                return undefined;
            }
            const part: (percent: number | undefined) => number | undefined = (percent: number | undefined) => percent === undefined ? undefined : percent * 1000;
            return applySchemeColorMods(base, { lumMod: part(format.lumMod), lumOff: part(format.lumOff), tint: part(format.tint), shade: part(format.shade) });
        };
        const color: (value: string | undefined, fallback: any) => any = (value: string | undefined, fallback: any) => {
            // ParseChartFormat: a name of 4 or 5 digits lost its leading zeros, and one with an alpha part (8 digits) keeps the last 6.
            let hex: string = value ? value.replace('#', '') : '';
            if (/^[0-9A-Fa-f]{4,5}$/.test(hex)) {
                hex = '000000'.substring(0, 6 - hex.length) + hex;
            } else if (/^[0-9A-Fa-f]{7,8}$/.test(hex)) {
                hex = hex.substring(hex.length - 6);
            }
            return /^[0-9A-Fa-f]{6}$/.test(hex) ? '#' + hex.toUpperCase() : fallback;
        };
        const dataSource: any = (docxChart as any).dataSource;
        const isExternal: boolean = !!dataSource && dataSource.kind === 'external';
        // A chart linked to an external workbook has no cells to read: as on the server (EnteredDirectlyValues), the cached
        // points of the series are used. They also stand in when a range gives no cells.
        // ej2-xlsx keeps only the range of a series; the cached points (`c:numCache` / `c:strCache`) stay in the loaded chart part.
        const cacheTags: { [key: string]: string[] } = { cachedValues: ['val', 'yVal'], cachedCategories: ['cat', 'xVal'], cachedBubbleSizes: ['bubbleSize'] };
        const childElements: (node: any, name?: string) => any[] = (node: any, name?: string) => {
            return node && node.children ? node.children.filter((c: any) => c.kind === 'element' && (!name || c.localName === name)) : [];
        };
        const cachedPoints: (seriesIndex: number, cached: string) => (string | number | undefined)[] = (seriesIndex: number, cached: string) => {
            const loaded: any = (docxChart as any).loadedPart;
            const found: any[] = [];
            const collect: (node: any) => void = (node: any) => {
                if (node.localName === 'ser') {
                    found.push(node);
                } else {
                    childElements(node).forEach(collect);
                }
            };
            if (loaded && loaded.original && seriesIndex >= 0) {
                collect(loaded.original);
            }
            const ser: any = found[seriesIndex];
            const points: (string | number | undefined)[] = [];
            childElements(ser).filter((c: any) => cacheTags[cached].indexOf(c.localName) >= 0).forEach((holder: any) => {
                const ref: any = childElements(holder).filter((c: any) => c.localName === 'numRef' || c.localName === 'strRef')[0];
                const cache: any = ref ? childElements(ref).filter((c: any) => c.localName === 'numCache' || c.localName === 'strCache')[0] : undefined;
                if (!cache) {
                    return;
                }
                const isNumber: boolean = cache.localName === 'numCache';
                childElements(cache, 'pt').forEach((pt: any) => {
                    const idx: number = parseInt((pt.attributes.filter((a: any) => a.localName === 'idx')[0] || { value: '0' }).value, 10);
                    const v: any = childElements(pt, 'v')[0];
                    const text: string = v ? v.children.map((t: any) => t.value || '').join('') : '';
                    points[idx] = isNumber && text !== '' && !isNaN(Number(text)) ? Number(text) : text;
                });
                const count: any = childElements(cache, 'ptCount')[0];
                const total: number = count ? parseInt((count.attributes.filter((a: any) => a.localName === 'val')[0] || { value: '0' }).value, 10) : 0;
                for (let i: number = 0; i < total; i++) {
                    if (!(i in points)) {
                        points[i] = undefined;
                    }
                }
            });
            return points;
        };
        const seriesCells: (item: any, name: string, cached: string, seriesIndex: number) => (string | number | boolean | null | undefined)[] = (item: any, name: string, cached: string, seriesIndex: number) => {
            const values: (string | number | boolean | null | undefined)[] = cell(item ? item[name] : undefined);
            // No worksheet cells (the workbook is linked, or not embedded): as on the server (EnteredDirectlyValues), the cached points are used.
            if (item && values.every((v: any) => v === undefined || v === null)) {
                const cachedItems: (string | number | undefined)[] = cachedPoints(seriesIndex, cached);
                if (cachedItems.length > 0) {
                    return cachedItems;
                }
            }
            return values;
        };
        // Raw `c:ser` element of a series in the loaded chart part (ej2-xlsx does not expose data label number formats
        // or the formats of individual data labels).
        const seriesNode: (seriesIndex: number) => any = (seriesIndex: number) => {
            const loaded: any = (docxChart as any).loadedPart;
            const found: any[] = [];
            const collect: (node: any) => void = (node: any) => {
                if (node.localName === 'ser') {
                    found.push(node);
                } else {
                    childElements(node).forEach(collect);
                }
            };
            if (loaded && loaded.original && seriesIndex >= 0) {
                collect(loaded.original);
            }
            return found[seriesIndex];
        };
        const attributeOf: (node: any, name: string) => string | undefined = (node: any, name: string) => {
            const found: any = node ? node.attributes.filter((a: any) => a.localName === name)[0] : undefined;
            return found ? found.value : undefined;
        };
        const isGeneralFormat: (format: string | undefined) => boolean = (format: string | undefined) => {
            return !format || /^(general|standard)$/i.test(format);
        };
        // The number format of the series values (`c:numCache/c:formatCode`).
        const seriesValueFormat: (seriesIndex: number) => string | undefined = (seriesIndex: number) => {
            const holder: any = childElements(seriesNode(seriesIndex)).filter((c: any) => c.localName === 'val' || c.localName === 'yVal')[0];
            const ref: any = childElements(holder, 'numRef')[0];
            const cache: any = childElements(ref, 'numCache')[0];
            const code: any = childElements(cache, 'formatCode')[0];
            return code ? code.children.map((t: any) => t.value || '').join('') : undefined;
        };
        // A format that is empty, General or linked to the source falls back to the format of the series values.
        const resolveNumberFormat: (format: string | undefined, seriesIndex: number) => string | undefined = (format: string | undefined, seriesIndex: number) => {
            if (!isGeneralFormat(format)) {
                return format;
            }
            const sourceFormat: string | undefined = seriesValueFormat(seriesIndex);
            return !isGeneralFormat(sourceFormat) ? sourceFormat : undefined;
        };
        const dataLabelFormat: (seriesIndex: number) => string | undefined = (seriesIndex: number) => {
            const numFmt: any = childElements(childElements(seriesNode(seriesIndex), 'dLbls')[0], 'numFmt')[0];
            const linked: string | undefined = attributeOf(numFmt, 'sourceLinked');
            const code: string | undefined = linked === '1' || linked === 'true' ? undefined : attributeOf(numFmt, 'formatCode');
            return resolveNumberFormat(code, seriesIndex);
        };
        // Pie and doughnut: the content flags may be given only on individual labels (`c:dLbl`), so they are combined with the series level flags.
        const pointLabelFlags: (seriesIndex: number) => any = (seriesIndex: number) => {
            const flags: any = { category: false, value: false, percentage: false, position: undefined, shown: false };
            childElements(childElements(seriesNode(seriesIndex), 'dLbls')[0], 'dLbl').forEach((point: any) => {
                const isOn: (name: string) => boolean = (name: string) => {
                    const value: string | undefined = attributeOf(childElements(point, name)[0], 'val');
                    return value === '1' || value === 'true';
                };
                const category: boolean = isOn('showCatName');
                const value: boolean = isOn('showVal');
                const percentage: boolean = isOn('showPercent');
                if (!flags.shown && (category || value || percentage)) {
                    flags.shown = true;
                    flags.position = attributeOf(childElements(point, 'dLblPos')[0], 'val');
                }
                flags.category = flags.category || category;
                flags.value = flags.value || value;
                flags.percentage = flags.percentage || percentage;
            });
            return flags;
        };
        const area: (source?: any) => any = (source?: any) => {
            const a: any = {};
            a[foreColorProperty[k]] = source && source.fill && source.fill.type !== 'none' ? color(source.fill.foreColor || themeColor(source.fill), '#FFFFFF') : '#FFFFFF';
            return a;
        };
        const dataFormat: (fill?: any, line?: any, fallback?: string) => any = (fill?: any, line?: any, fallback?: string) => {
            const fillColor: string = color(fill && fill.type !== 'none' ? fill.foreColor || themeColor(fill) : undefined, fallback);
            const lineColor: string = color(line ? line.color || themeColor(line) : undefined, fallback);
            const fillData: any = {};
            // The server writes the name of the colour here (no '#'); the SFDT and DOCX export cut a longer value to its last digits.
            fillData[foreColorProperty[k]] = fillColor ? fillColor.replace('#', '') : fillColor;
            fillData[rgbProperty[k]] = fillColor;
            const lineData: any = {};
            lineData[colorProperty[k]] = lineColor;
            lineData[rgbProperty[k]] = lineColor;
            const format: any = {};
            format[fillProperty[k]] = fillData;
            format[lineProperty[k]] = lineData;
            return format;
        };
        // Manual layout (`c:layout/c:manualLayout` x and y) of the title, the legend and the axis titles, read from the
        // ej2-xlsx `ChartManualLayout` (`layout.xPosition` / `yPosition`); 0 when unset, as the server importer reads Left / Top.
        const manualLayout: (owner: any, name: string) => number = (owner: any, name: string) => {
            const value: any = owner && owner.layout ? owner.layout[name] : undefined;
            return typeof value === 'number' && isFinite(value) ? value : 0;
        };
        const titleArea: (text?: any, frame?: any, owner?: any, ownerLayoutFirst?: boolean) => any = (text?: any, frame?: any, owner?: any, ownerLayoutFirst?: boolean) => {
            const t: any = {};
            t[fontNameProperty[k]] = text && text.fontName ? text.fontName : 'Calibri';
            t[fontSizeProperty[k]] = text && text.size ? text.size : 10;
            t[dataFormatProperty[k]] = dataFormat(frame ? frame.fill : { type: 'solid', foreColor: text ? text.color : undefined }, frame ? frame.line : undefined, '#000000');
            const layout: any = {};
            // ParseChartLegend: the layout of the legend itself replaces the one of its text area.
            const first: any = ownerLayoutFirst ? owner : text;
            const second: any = ownerLayoutFirst ? text : owner;
            // ParseChartLegend replaces the text-area layout with the legend layout, so a legend layout is used even when 0.
            layout[layoutXProperty[k]] = ownerLayoutFirst ? manualLayout(first, 'xPosition') : manualLayout(first, 'xPosition') || manualLayout(second, 'xPosition');
            layout[layoutYProperty[k]] = ownerLayoutFirst ? manualLayout(first, 'yPosition') : manualLayout(first, 'yPosition') || manualLayout(second, 'yPosition');
            t[layoutProperty[k]] = layout;
            return t;
        };
        // ej2-xlsx stores `c:tickLblPos` in lower case; the chart renderer uses the OfficeTickLabelPosition names.
        const tickLabelPositions: { [key: string]: string } = {
            nextto: 'TickLabelPosition_NextToAxis', high: 'TickLabelPosition_High', low: 'TickLabelPosition_Low', none: 'TickLabelPosition_None'
        };
        // Category axis type (OfficeCategoryType): Automatic, Category (text) or Time (date).
        const categoryTypes: { [key: string]: string } = { automatic: 'Automatic', text: 'Category', category: 'Category', date: 'Time', time: 'Time' };
        const crossings: { category: any, value: any } = this.getAxisCrossings(docxChart);
        const axis: (source?: any, isCategory?: boolean) => any = (source?: any, isCategory?: boolean) => {
            const a: any = {};
            const crossing: any = isCategory ? crossings.category : crossings.value;
            if (crossing) {
                a[isAutoCrossProperty[k]] = crossing.isAutoCross;
                if (crossing.crossesAt !== undefined) { a[crossesAtProperty[k]] = crossing.crossesAt; }
                a[isMaxCrossProperty[k]] = crossing.isMaxCross;
            }
            if (source) {
                a[hasMajorGridLinesProperty[k]] = !!source.hasMajorGridLines;
                a[hasMinorGridLinesProperty[k]] = !!source.hasMinorGridLines;
                // ParseChartPrimaryCategoryAxis / ParseChartPrimaryCategoryValueAxis: a manual minimum or maximum (`!IsAutoMin`,
                // `!IsAutoMax`) is written; the category axis carries them only on scatter and bubble charts.
                if (!isCategory || this.isXYChart(chart)) {
                    const bound: (value: any) => number = (value: any) => typeof value === 'number' && isFinite(value) ? value : 0;
                    if (source.isAutoMinimum === false) { a[minimumValueProperty[k]] = bound(source.minimumValue); }
                    if (source.isAutoMaximum === false) { a[maximumValueProperty[k]] = bound(source.maximumValue); }
                }
                // OfficeTickMark names, which the server needs to read the chart back.
                if (source.majorTickMark) { a[majorTickMarkProperty[k]] = 'TickMark_' + this.capitalize(source.majorTickMark, 'None'); }
                if (source.minorTickMark) { a[minorTickMarkProperty[k]] = 'TickMark_' + this.capitalize(source.minorTickMark, 'None'); }
                if (source.numberFormat) { a[numberFormatProperty[k]] = source.numberFormat; }
                if (source.title) { a[chartTitleProperty[k]] = source.title; }
                // ParseChartPrimaryCategoryAxis: the font of the axis labels (`c:txPr`), not that of the axis title.
                const labelText: any = source.tickLabelTextArea || {};
                a[fontNameProperty[k]] = labelText.fontName || 'Calibri';
                a[fontSizeProperty[k]] = labelText.size || 10;
            }
            a[chartTitleAreaProperty[k]] = titleArea(source ? source.titleArea : undefined, undefined, source);
            const position: any = source ? source.tickLabelPosition : undefined;
            a[tickLabelPositionProperty[k]] = typeof position === 'string' && tickLabelPositions[position.toLowerCase()] ?
                tickLabelPositions[position.toLowerCase()] : 'TickLabelPosition_NextToAxis';
            // Server importer: the value axis carries its major unit when it is not automatic (the chart type default
            // otherwise); the category axis only on scatter and bubble charts.
            const majorUnit: any = source ? source.majorUnit : undefined;
            const isAuto: boolean = source ? source.isAutoMajor !== false : true;
            if (!isCategory) {
                a[isAutoMajorProperty[k]] = isAuto;
            }
            if ((!isCategory || this.isXYChart(chart)) && !isAuto && typeof majorUnit === 'number' && isFinite(majorUnit)) {
                a[majorUnitProperty[k]] = majorUnit;
            }
            return a;
        };
        let typedChartType: string = String(chart === docxChart ? docxChart.chartType : chart.type);
        const chartNodes: string[] = [];
        const collectChartNodes: (node: any) => void = (node: any) => {
            if (node.localName === 'plotArea') {
                childElements(node).forEach((item: any) => {
                    if (/Chart$/.test(item.localName) && chartNodes.indexOf(item.localName) < 0) { chartNodes.push(item.localName); }
                });
            } else {
                childElements(node).forEach(collectChartNodes);
            }
        };
        if ((docxChart as any).loadedPart && (docxChart as any).loadedPart.original) {
            collectChartNodes((docxChart as any).loadedPart.original);
        }
        if (chartNodes.length > 1) {
            // A combination chart, which ej2-xlsx may name after its first type (IsEJ2SupportedChart: not supported).
            return undefined;
        }
        const exploded: RegExpMatchArray | null = typedChartType.match(/^(pie|doughnut)Exploded$/i);
        if (exploded && chart.series.length > 0 && chart.series.every((item: any, i: number) =>
            seriesNode(i) && !(Number(attributeOf(childElements(seriesNode(i), 'explosion')[0], 'val')) > 0))) {
            // DocIO: only an explosion of the whole series makes an exploded chart, not one of a single slice (`c:dPt`).
            typedChartType = exploded[1];
        }
        const officeType: string | undefined = this.isMarkersOnlyScatter(docxChart, typedChartType) ?
            'Scatter_Markers' : this.getOfficeChartType(this.getLineTypeWithoutMarkers(chart, typedChartType));
        if (!officeType) {
            return undefined;
        }
        data[chartTypeProperty[k]] = officeType;
        if (chart.hasTitle && chart.chartTitle) {
            data[chartTitleProperty[k]] = chart.chartTitle;
        } else if (chart.hasTitle) {
            // A `c:title` without text is shown as the default title (as in the expected server output).
            // As in ParseChart, a chart with a single named series is titled with that series name.
            data[chartTitleProperty[k]] = chart.series.length === 1 && chart.series[0].title ? chart.series[0].title : 'Chart Title';
        } else if (officeType === 'Pie' && chart.series.length === 1 && chart.series[0].title) {
            // The server importer titles a pie chart that has no title with the name of its only series.
            data[chartTitleProperty[k]] = chart.series[0].title;
        }
        data[chartTitleAreaProperty[k]] = titleArea(chart.chartTitleArea, undefined, chart);
        data[chartAreaProperty[k]] = area(chart.chartArea);
        data[plotAreaProperty[k]] = area(chart.plotArea);
        const legend: any = {};
        // A chart without `c:legend` has no legend: the chart renderer hides the legend when no position is given.
        if (chart.hasLegend) {
            legend[legendPositionProperty[k]] = this.capitalize(chart.legend ? chart.legend.position : undefined, 'Bottom');
        }
        legend[chartTitleAreaProperty[k]] = titleArea(chart.legend ? chart.legend.textArea : undefined, chart.legend ? chart.legend.frameFormat : undefined, chart.legend, true);
        data[chartLegendProperty[k]] = legend;
        data[chartPrimaryCategoryAxisProperty[k]] = axis(chart.primaryCategoryAxis, true);
        const categoryType: any = chart.primaryCategoryAxis ? chart.primaryCategoryAxis.categoryType : undefined;
        data[chartPrimaryCategoryAxisProperty[k]][categoryTypeProperty[k]] =
            typeof categoryType === 'string' && categoryTypes[categoryType.toLowerCase()] ? categoryTypes[categoryType.toLowerCase()] : 'Automatic';
        // GetCategoryXValue: a date serial number is shown as M/d/yyyy for the m/d/yyyy format, otherwise as d/M/yyyy.
        const serialToDateName: (serial: number, axisFormat: string) => string = (serial: number, axisFormat: string) => {
            const date: Date = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000);
            const month: number = date.getUTCMonth() + 1;
            const day: number = date.getUTCDate();
            return (axisFormat === 'm/d/yyyy' ? month + '/' + day : day + '/' + month) + '/' + date.getUTCFullYear();
        };
        // GetCategoryXValue: the x value of a scatter point is a date when the axis has a number format other than
        // standard / General and its type is Time, or Automatic with the m/d/yyyy format; text references keep their text.
        const scatterCategoryName: (x: any) => string = (x: any) => {
            const axisFormat: string = chart.primaryCategoryAxis && chart.primaryCategoryAxis.numberFormat ? String(chart.primaryCategoryAxis.numberFormat) : '';
            const axisType: string = String(data[chartPrimaryCategoryAxisProperty[k]][categoryTypeProperty[k]]);
            if (typeof x === 'number' && axisFormat !== '' && axisFormat.toLowerCase() !== 'standard' && axisFormat !== 'General'
                && (axisType === 'Time' || (axisType === 'Automatic' && axisFormat === 'm/d/yyyy'))) {
                return serialToDateName(x, axisFormat);
            }
            return String(x);
        };
        data[chartPrimaryValueAxisProperty[k]] = axis(chart.primaryValueAxis);
        const valueAxisFormat: string | undefined = resolveNumberFormat(chart.primaryValueAxis ? chart.primaryValueAxis.numberFormat : undefined, 0);
        if (valueAxisFormat) {
            data[chartPrimaryValueAxisProperty[k]][numberFormatProperty[k]] = valueAxisFormat;
        } else {
            delete data[chartPrimaryValueAxisProperty[k]][numberFormatProperty[k]];
        }
        if (isNullOrUndefined(data[chartPrimaryValueAxisProperty[k]][majorUnitProperty[k]])) {
            data[chartPrimaryValueAxisProperty[k]][majorUnitProperty[k]] = this.getChartMajorDefaultValue(officeType);
        }
        if (chart.hasDataTable) {
            const source: any = chart.dataTable;
            const flag: (name: string) => boolean = (name: string) => !!(source && source[name]);
            const dataTable: any = {};
            dataTable[showSeriesKeysProperty[k]] = flag('showSeriesKeys');
            dataTable[hasHorizontalBorderProperty[k]] = flag('hasHorizontalBorder');
            dataTable[hasVerticalBorderProperty[k]] = flag('hasVerticalBorder');
            dataTable[hasBordersProperty[k]] = flag('hasBorders');
            data[chartDataTableProperty[k]] = dataTable;
        }
        const isLineType: boolean = /^Line/.test(officeType);
        const isPieType: boolean = officeType === 'Pie' || officeType === 'Doughnut';
        const isGapWidthType: boolean = /^(Column|Bar)_/.test(officeType);
        // ej2-xlsx stores marker, trend line and error bar types in OOXML form; the chart renderer takes the DocIO names.
        const names: { [key: string]: string } = {
            auto: 'Automatic', circle: 'Circle', dash: 'Dash', diamond: 'Diamond', dot: 'Dot', none: 'None', plus: 'PlusSign',
            square: 'Square', star: 'Star', triangle: 'Triangle', x: 'X',
            linear: 'Linear', exponential: 'Exponential', logarithmic: 'Logarithmic', polynomial: 'Polynomial', power: 'Power',
            movingAvg: 'MovingAverage', both: 'Both', minus: 'Minus', fixedVal: 'Fixed', percentage: 'Percentage',
            stdDev: 'StandardDeviation', stdErr: 'StandardError', cap: 'Cap', noCap: 'NoCap'
        };
        const enumName: (value: any) => string | undefined = (value: any) => {
            return typeof value === 'string' && value ? (names[value] || value.charAt(0).toUpperCase() + value.slice(1)) : undefined;
        };
        const num: (value: any) => number | undefined = (value: any) => typeof value === 'number' && isFinite(value) ? value : undefined;
        // The automatic series colours are the accent colours of the document theme (the server resolves `accent1`..`accent6`
        // through the theme); the Office 2007 palette stands in only for a document without a theme.
        const automaticColors: string[] = ['#4F81BD', '#C0504D', '#9BBB59', '#8064A2', '#4BACC6', '#F79646'].map((fallback: string, i: number) => {
            const accent: string | undefined = this.themePart ? this.themePart.colorFor('accent' + (i + 1)) : undefined;
            return accent && /^[0-9A-Fa-f]{6}$/.test(accent) ? '#' + accent.toUpperCase() : fallback;
        });
        const series: any[] = [];
        const categories: any[] = [];
        chart.series.forEach((item: any, index: number) => {
            const entry: any = {};
            // A series without a name is called `Serie1`, `Serie2`, ... in the server output (unverified against the server code).
            entry[seriesNameProperty[k]] = item.title !== undefined ? item.title : 'Serie' + (index + 1);
            const labels: any = item.dataLabels;
            let isCategoryLabel: boolean = !!(labels && labels.isCategoryName);
            let isValueLabel: boolean = !!(labels && labels.isValue);
            let isPercentageLabel: boolean = !!(labels && labels.isPercentage);
            // Only a position written in the chart (`c:dLblPos`) is passed on, as the server does; without one the
            // chart renderer applies its own default (outside for pie charts).
            const positions: { [key: string]: string } = {
                // OfficeDataLabelPosition names, which the chart renderer and the server read.
                ctr: 'Center', inBase: 'OutsideBase', inEnd: 'Inside', outEnd: 'Outside', bestFit: 'BestFit',
                l: 'Left', r: 'Right', t: 'Above', b: 'Below'
            };
            const writtenPosition: string | undefined = attributeOf(childElements(childElements(seriesNode(index), 'dLbls')[0], 'dLblPos')[0], 'val');
            let labelPosition: string | undefined = writtenPosition ? positions[writtenPosition] : undefined;
            if (labels && isPieType && !(isCategoryLabel || isValueLabel || isPercentageLabel)) {
                // The series level label is not shown, so the position is the one of the shown labels.
                const pointFlags: any = pointLabelFlags(index);
                if (pointFlags.shown) {
                    // The position of the first shown point label; a point label without `c:dLblPos` is best fit (inside).
                    labelPosition = pointFlags.position !== undefined ? positions[pointFlags.position] : 'BestFit';
                }
            }
            if (labels && isPieType) {
                const pointFlags: any = pointLabelFlags(index);
                isCategoryLabel = isCategoryLabel || pointFlags.category;
                isValueLabel = isValueLabel || pointFlags.value;
                isPercentageLabel = isPercentageLabel || pointFlags.percentage;
            }
            if (labels && (isValueLabel || isCategoryLabel || isPercentageLabel)) {
                const label: any = {};
                label[isValueProperty[k]] = isValueLabel;
                label[isCategoryNameProperty[k]] = isCategoryLabel;
                label[isSeriesNameProperty[k]] = !!labels.isSeriesName;
                label[isPercentageProperty[k]] = isPercentageLabel;
                const labelFormat: string | undefined = dataLabelFormat(index);
                if (labelFormat) { label[numberFormatProperty[k]] = labelFormat; }
                label[isLegendKeyProperty[k]] = !!labels.showLegendKey;
                label[isBubbleSizeProperty[k]] = !!labels.showBubbleSize;
                label[isLeaderLinesProperty[k]] = !!labels.showLeaderLines;
                if (labels.textArea) {
                    if (labels.textArea.fontName) { label[fontNameProperty[k]] = labels.textArea.fontName; }
                    if (labels.textArea.size) { label[fontSizeProperty[k]] = labels.textArea.size; }
                    if (labels.textArea.color) { label[fontColorProperty[k]] = color(labels.textArea.color, '#000000'); }
                }
                if (labelPosition) { label[legendPositionProperty[k]] = this.capitalize(labelPosition, 'Center'); }
                entry[dataLabelProperty[k]] = label;
            }
            const format: any = item.serieFormat;
            if (isLineType) {
                // As in the server importer, a line series carries the marker only when its style is not None.
                const style: string | undefined = item.marker ? enumName(item.marker.style) : undefined;
                if (style && style !== 'None') {
                    const marker: any = {};
                    marker[markerStyleProperty[k]] = style;
                    marker[markerSizeProperty[k]] = num(item.marker.size);
                    marker[markerColorProperty[k]] = color(item.marker.backgroundColor, '#000000');
                    entry[seriesFormatProperty[k]] = marker;
                }
            }
            if (isPieType) {
                const angle: number | undefined = num(chart.firstSliceAngle);
                if (angle !== undefined) { entry[firstSliceAngleProperty[k]] = angle; }
                const hole: number | undefined = num(chart.holeSize);
                if (hole !== undefined) { entry[holeSizeProperty[k]] = hole; }
            }
            if (index === 0 && isGapWidthType) {
                // Only the first series sets them, as in the server importer.
                const gap: number | undefined = num(chart.gapWidth);
                if (gap !== undefined) { data[gapWidthProperty[k]] = gap; }
                const overlap: number | undefined = num(chart.overlap);
                if (overlap !== undefined) { data[overlapProperty[k]] = overlap; }
            }
            // Only the Y error bars are read, as in the server importer.
            const errorBar: any = item.errorBars;
            if (errorBar) {
                const bar: any = {};
                bar[typeProperty[k]] = enumName(errorBar.valueType);
                // 'plus' is a direction here, not the marker 'PlusSign'.
                bar[directionProperty[k]] = errorBar.include === 'plus' ? 'Plus' : enumName(errorBar.include);
                bar[endStyleProperty[k]] = enumName(errorBar.endStyle) || 'Cap';
                bar[numberValueProperty[k]] = num(errorBar.value);
                entry[errorBarProperty[k]] = bar;
            }
            if (item.trendlines && item.trendlines.items.length > 0) {
                entry[trendLinesProperty[k]] = item.trendlines.items.map((line: any) => {
                    const trend: any = {};
                    trend[typeProperty[k]] = enumName(line.type);
                    // OfficeChart names a trend line without `c:name` after its type and series.
                    const seriesName: string = ' (' + entry[seriesNameProperty[k]] + ')';
                    const automaticName: string = line.type === 'linear' ? 'Linear' + seriesName
                        : line.type === 'movingAvg' ? (line.period || 2) + ' per. Mov. Avg.' + seriesName : '';
                    trend[nameProperty[k]] = line.name === undefined ? automaticName : String(line.name);
                    trend[forwardProperty[k]] = num(line.forward);
                    trend[backwardProperty[k]] = num(line.backward);
                    trend[interceptProperty[k]] = num(line.intercept);
                    trend[isDisplayEquationProperty[k]] = !!line.displayEquation;
                    trend[isDisplayRSquaredProperty[k]] = !!line.displayRSquared;
                    return trend;
                });
            }
            // The chart renderer picks series colour from dataPoints[seriesIndex]; an undefined colour keeps its theme colour.
            // A series with no colour of its own gets the automatic colour of its position (Office default palette), which the
            // server importer reads already resolved from the chart style.
            // TryAndGetFillOrLineColorBasedOnPat: the colour of the chart style, when the style has one; else the default palette.
            const styleColor: string | undefined = this.getChartStyleColor((docxChart as any).style, index, chart.series.length - 1, automaticColors);
            const automatic: string = styleColor || automaticColors[index % automaticColors.length];
            const points: any[] = [];
            const pointCount: number = seriesCells(item, 'values', 'cachedValues', index).length;
            // ParseDataPoints: besides pie and doughnut, a stacked column series with some (but not all) points formatted
            // (`c:dPt`) also gets one data point per category.
            const explicitPoints: number = item.dataPoints && item.dataPoints.items ? item.dataPoints.items.length : 0;
            const isPerCategory: boolean = isPieType
                || (officeType === 'Column_Stacked' && explicitPoints > 0 && explicitPoints < pointCount);
            if (isPerCategory) {
                // Pie and doughnut slices are coloured per category: the server importer writes one data point per category
                // with the colour of the series when it has one, else the automatic colour of that position.
                const pointNodes: any[] = childElements(seriesNode(index), 'dPt');
                const seriesFill: any = format && format.fill && format.fill.type !== 'none' ? format.fill : undefined;
                const seriesFillColor: string | undefined = seriesFill ? color(seriesFill.foreColor || themeColor(seriesFill), undefined) : undefined;
                for (let i: number = 0; i < pointCount; i++) {
                    // ParseDataPointFormat: the colour of the point itself when the file sets one (`c:dPt`), else the automatic colour.
                    const own: any = item.dataPoints && typeof item.dataPoints.get === 'function' ? item.dataPoints.get(i) : undefined;
                    const point: any = dataFormat(own ? own.fill : undefined, own ? own.line : undefined, seriesFillColor || styleColor || automaticColors[i % automaticColors.length]);
                    // ej2-xlsx also reports no fill for a point without `c:spPr`, which has the colour of the series.
                    const pointNode: any = pointNodes.filter((node: any) => Number(attributeOf(childElements(node, 'idx')[0], 'val')) === i)[0];
                    const isUnfilled: boolean = !pointNode || childElements(childElements(pointNode, 'spPr')[0], 'noFill').length > 0;
                    if (own && own.fill && own.fill.type === 'none' && isUnfilled) {
                        // ParseDataPointFormat: a point with no fill (pattern None) is transparent.
                        point[fillProperty[k]][foreColorProperty[k]] = 'transparent';
                        point[fillProperty[k]][rgbProperty[k]] = 'transparent';
                    }
                    point[idProperty[k]] = i;
                    points.push(point);
                }
            } else {
                // The server importer writes a single default data point for any other series.
                const point: any = dataFormat(format ? format.fill : undefined, format ? format.line : undefined, automatic);
                if (!isLineType && childElements(childElements(seriesNode(index), 'spPr')[0], 'noFill').length > 0) {
                    // ParseDataPoints: a series with `a:noFill` (the hidden base of a waterfall chart) is white, not the automatic colour.
                    point[fillProperty[k]][foreColorProperty[k]] = 'FFFFFF';
                    point[fillProperty[k]][rgbProperty[k]] = '#FFFFFF';
                }
                points.push(point);
            }
            entry[dataPointsProperty[k]] = points;
            series.push(entry);
            const sizes: (string | number | boolean | null | undefined)[] = seriesCells(item, 'bubbleSizes', 'cachedBubbleSizes', index);
            const names: (string | number | boolean | null | undefined)[] = seriesCells(item, 'categoryLabels', 'cachedCategories', index);
            seriesCells(item, 'values', 'cachedValues', index).forEach((value: any, row: number) => {
                if (!categories[row]) {
                    const category: any = {};
                    let categoryName: string = names[row] === undefined || names[row] === null ? '' : String(names[row]);
                    if (chart.primaryCategoryAxis && String(chart.primaryCategoryAxis.categoryType).toLowerCase() === 'date' && categoryName.length > 10) {
                        // ParseChartData: a date with a time keeps only the date part.
                        categoryName = categoryName.substring(0, categoryName.indexOf(' ') < 0 ? categoryName.length : categoryName.indexOf(' '));
                    }
                    const axisFormat: string = chart.primaryCategoryAxis && chart.primaryCategoryAxis.numberFormat ? String(chart.primaryCategoryAxis.numberFormat) : '';
                    if (typeof names[row] === 'number' && /^[dmy\/\-. ]+$/i.test(axisFormat) && /d/i.test(axisFormat)) {
                        // GetCategoryXValue: a date serial number is shown as M/d/yyyy for the m/d/yyyy format, otherwise as d/M/yyyy.
                        categoryName = serialToDateName(names[row] as number, axisFormat);
                    }
                    category[categoryXNameProperty[k]] = categoryName;
                    category[chartDataProperty[k]] = [];
                    categories[row] = category;
                }
                const point: any = {};
                // An empty cell is a gap (NaN) as in ParseChartData; any other non-number stays 0.
                point[yValueProperty[k]] = typeof value === 'number' ? value : (value === undefined || value === null || value === '' ? NaN : 0);
                if (sizes.length) {
                    point[sizeProperty[k]] = typeof sizes[row] === 'number' ? sizes[row] : 0;
                }
                categories[row][chartDataProperty[k]].push(point);
            });
        });
        if (officeType === 'Scatter_Markers' && chart.series.length > 1 && (isExternal || !dataSource)) {
            // ParseScatterCategories: one category per distinct x value in ascending order; a series without that x is a gap (NaN).
            const byX: { [key: string]: any } = {};
            const xValues: number[] = [];
            chart.series.forEach((item: any, seriesIndex: number) => {
                const xs: any[] = seriesCells(item, 'categoryLabels', 'cachedCategories', seriesIndex);
                const ys: any[] = seriesCells(item, 'values', 'cachedValues', seriesIndex);
                xs.forEach((x: any, i: number) => {
                    if (x === undefined || x === null || x === '' || isNaN(Number(x))) {
                        return;
                    }
                    const key: string = String(Number(x));
                    if (!byX[key]) {
                        const category: any = {};
                        category[categoryXNameProperty[k]] = scatterCategoryName(x);
                        category[chartDataProperty[k]] = chart.series.map(() => {
                            const point: any = {};
                            point[yValueProperty[k]] = NaN;
                            return point;
                        });
                        byX[key] = category;
                        xValues.push(Number(x));
                    }
                    if (ys[i] !== undefined && ys[i] !== null && ys[i] !== '' && !isNaN(Number(ys[i]))) {
                        byX[key][chartDataProperty[k]][seriesIndex][yValueProperty[k]] = Number(ys[i]);
                    }
                });
            });
            if (xValues.length > 0) {
                categories.length = 0;
                xValues.sort((a: number, b: number) => a - b).forEach((x: number) => categories.push(byX[String(x)]));
            }
        }
        // DocIO holds the Clustered Bar series in reverse of the order Microsoft Word displays (server Bug 1070563).
        if (officeType === 'Bar_Clustered') {
            series.reverse();
        }
        data[chartSeriesProperty[k]] = series;
        // NormalizeCategories: categories with the same name get trailing spaces (1, 2, 4, ...) so the chart keeps them apart.
        let duplicateCount: number = 0;
        const categoryNames: string[] = categories.map((c: any) => c[categoryXNameProperty[k]]);
        for (let i: number = 0; i < categories.length; i++) {
            if (categoryNames.some((n: string, j: number) => j !== i && n === categoryNames[parseInt(i.toString(), 10)])) {
                categories[parseInt(i.toString(), 10)][categoryXNameProperty[k]] = categoryNames[parseInt(i.toString(), 10)] + new Array(Math.pow(2, duplicateCount) + 1).join(' ');
                duplicateCount++;
            }
        }
        data[chartCategoryProperty[k]] = categories;
        data[widthProperty[k]] = docxChart.width;
        data[heightProperty[k]] = docxChart.height;
        return data;
    }

    /** Default major unit of an auto value axis per chart type, as the C# importer does. */
    /**
     * Port of TryAndGetFillOrLineColorBasedOnPat (fill only): the automatic colour a chart style (1-48) gives a series.
     * Returns undefined when the style has no rule of its own (the server then asks the chart, which the default palette stands for).
     * The accent colours come from the given palette, since ej2-docx does not expose the theme.
     */
    private getChartStyleColor(style: any, formattingIndex: number, highIndex: number, accents: string[]): string | undefined {
        let styleId: number = typeof style === 'number' ? style : 0;
        if (styleId > 100) {
            styleId -= 100;
        }
        if (styleId <= 0 || styleId > 48) {
            return undefined;
        }
        const parse: (hex: string) => number[] = (hex: string) => [1, 3, 5].map((i: number) => parseInt(hex.substr(i, 2), 16));
        const mix: (rgb: number[], percent: number, withColor: number[]) => number[] = (rgb: number[], percent: number, withColor: number[]) => {
            return rgb.map((c: number, i: number) => Math.floor(c * percent + withColor[i] * (1 - percent)));
        };
        const toHex: (rgb: number[]) => string = (rgb: number[]) => '#' + rgb.map((c: number) => ('0' + c.toString(16)).slice(-2)).join('').toUpperCase();
        const tint: number[] = [255, 255, 255];
        const shade: number[] = [70, 70, 70];
        const patternStyles: number[] = [1, 9, 17, 25, 33, 2, 10, 18, 26, 34, 42, 41];
        const patternIndex: number = patternStyles.indexOf(styleId);
        if (patternIndex === -1) {
            const bases: number[] = [3, 11, 19, 27, 35, 43];
            let first: number = 3;
            for (const base of bases) {
                if (styleId >= base) {
                    first = base;
                }
            }
            if (styleId - first > 5) {
                return undefined;
            }
            let color: number[] = parse(accents[styleId - first]);
            let value: number = 0;
            if (highIndex !== 0) {
                value = -35 + 70 * (formattingIndex / (highIndex + 1));
            }
            value /= 100;
            if (value !== 0) {
                color = mix(color, 1 - Math.abs(value), value < 0 ? shade : tint);
            }
            return toHex(color);
        }
        if (patternIndex > 4 && patternIndex !== 11) {
            return undefined;
        }
        let value: number = 0;
        if (highIndex > 5) {
            value = (-35 + 70 * (Math.floor(formattingIndex / 6) / Math.floor((highIndex + 1) / 6))) / 100;
        }
        const tints: number[] = patternIndex <= 4 ? [0.885, 0.55, 0.78, 0.925, 0.70, 0.30] : [1.0, 0.5, 0.55, 0.78, 0.15, 0.70];
        let result: number[] = mix(shade, tints[formattingIndex % 6], tint);
        if (value !== 0) {
            result = mix(result, 1 - Math.abs(value), value < 0 ? shade : tint);
        }
        return toHex(result);
    }

    private getChartMajorDefaultValue(type: string): number {
        switch (type) {
            case 'Line': case 'Line_Markers': case 'Bar_Clustered':
                return 1;
            case 'Column_Clustered': case 'Column_Stacked': case 'Line_Stacked': case 'Line_Markers_Stacked': case 'Bar_Stacked':
                return 2;
            case 'Column_Stacked_100': case 'Line_Stacked_100': case 'Line_Markers_Stacked_100': case 'Bar_Stacked_100':
                return 10;
            case 'Area': case 'Area_Stacked':
                return 5;
            case 'Area_Stacked_100':
                return 20;
            case 'Scatter_Markers': case 'Bubble':
                return 0.5;
            default:
                return 0;
        }
    }

    private getShape(item: any): DrawingShape | undefined {
        if (item instanceof DrawingShape) {
            return item;
        }
        if (item && item.type === 'featureRun' && item.value instanceof DrawingShape) {
            return item.value;
        }
        if (item && item.type === 'opaque' && item.xml && item.xml.localName === 'pict') {
            // A w:pict written directly under w:p (not inside w:r) is kept as an opaque item by ej2-docx; the server reads it as a shape.
            if (item.opaqueShape === undefined) {
                item.opaqueShape = parseVmlPict(item.xml);
            }
            return item.opaqueShape;
        }
        return undefined;
    }

    /** Stacking order in document order, used while ej2-docx has no `zOrder` (`relativeHeight`); the renderer needs a number. */
    private nextZOrder(): number {
        return ++this.zOrderCounter;
    }

    /** Maps `a:bodyPr/@anchor` (ST_TextAnchoringType) to the text frame alignment. */
    private getTextVerticalAlignment(value: string): VerticalAlignment {
        return value === 'ctr' ? 'Center' : value === 'b' ? 'Bottom' : 'Top';
    }

    /** Maps `wp:positionV/wp:align` to the shape vertical alignment. */
    private getShapeVerticalAlignment(value: string | undefined): VerticalAlignment {
        const alignments: { [key: string]: VerticalAlignment } = {
            top: 'Top', center: 'Center', bottom: 'Bottom', inline: 'Inline', inside: 'Inside', outside: 'Outside'
        };
        return value !== undefined && Object.prototype.hasOwnProperty.call(alignments, value) ? alignments[value] : 'None';
    }

    /** Maps `wp:positionH/wp:align` to the shape horizontal alignment. */
    private getShapeHorizontalAlignment(value: string | undefined): HorizontalAlignment {
        const alignments: { [key: string]: HorizontalAlignment } = {
            left: 'Left', center: 'Center', right: 'Right', inside: 'Inside', outside: 'Outside'
        };
        return value !== undefined && Object.prototype.hasOwnProperty.call(alignments, value) ? alignments[value] : 'None';
    }

    /** Maps `wp:positionV/@relativeFrom` (ST_RelFromV); an unknown or missing value is relative to the paragraph. */
    private getVerticalOrigin(value: string | undefined): VerticalOrigin {
        const origins: { [key: string]: VerticalOrigin } = {
            margin: 'Margin', page: 'Page', paragraph: 'Paragraph', line: 'Line', topMargin: 'TopMargin',
            bottomMargin: 'BottomMargin', insideMargin: 'InsideMargin', outsideMargin: 'OutsideMargin'
        };
        return value !== undefined && Object.prototype.hasOwnProperty.call(origins, value) ? origins[value] : 'Paragraph';
    }

    /** Maps `wp:positionH/@relativeFrom` (ST_RelFromH); an unknown or missing value is relative to the column. */
    private getHorizontalOrigin(value: string | undefined): HorizontalOrigin {
        const origins: { [key: string]: HorizontalOrigin } = {
            margin: 'Margin', page: 'Page', column: 'Column', character: 'Character', leftMargin: 'LeftMargin',
            rightMargin: 'RightMargin', insideMargin: 'InsideMargin', outsideMargin: 'OutsideMargin'
        };
        return value !== undefined && Object.prototype.hasOwnProperty.call(origins, value) ? origins[value] : 'Column';
    }

    /** Maps `a:prstDash/@val` (ST_PresetLineDashVal). */
    private getLineDashStyle(value: string): LineDashing {
        const dashes: { [key: string]: LineDashing } = {
            solid: 'Solid', dot: 'DotGEL', dash: 'DashGEL', lgDash: 'LongDashGEL', dashDot: 'DashDotGEL', lgDashDot: 'LongDashDotGEL',
            lgDashDotDot: 'LongDashDotDotGEL', sysDash: 'Dash', sysDot: 'Dot', sysDashDot: 'DashDot', sysDashDotDot: 'DashDotDot'
        };
        return Object.prototype.hasOwnProperty.call(dashes, value) ? dashes[value] : 'Solid';
    }

    /** Maps the ej2-docx `FillType` (its enumeration is not exported; the values are those of DocIO). */
    private getFillType(fill: boolean, type: number): FillType {
        const types: { [key: number]: FillType } = {
            [-2]: 'FillMixed', 1: 'FillSolid', 2: 'FillPatterned', 3: 'FillGradient', 4: 'FillTextured', 5: 'FillBackground', 6: 'FillPicture'
        };
        return types[Number(type)] || (fill ? 'FillSolid' : 'None');
    }

    /** Maps the ej2-docx `LineFormatType` (its enumeration is not exported; the values are those of DocIO). */
    private getLineFormatType(line: boolean, type: number): LineFormatType {
        return !line ? 'None' : type === 3 ? 'Gradient' : type === 2 ? 'Patterned' : 'Solid';
    }

    /** Maps the wrap element of an anchor; `through` is laid out like `tight`, and no wrap behind the text is `Behind`. */
    private getTextWrappingStyle(wrapping: string, isBelowText: boolean): TextWrappingStyle {
        const styles: { [key: string]: TextWrappingStyle } = {
            inline: 'Inline', none: isBelowText ? 'Behind' : 'InFrontOfText', square: 'Square', tight: 'Tight', through: 'Tight',
            topAndBottom: 'TopAndBottom', behindText: 'Behind', inFrontOfText: 'InFrontOfText'
        };
        return Object.prototype.hasOwnProperty.call(styles, wrapping) ? styles[wrapping] : 'InFrontOfText';
    }

    /** Maps `wrapText` (ST_WrapText). */
    private getTextWrappingType(value: string): TextWrappingType {
        const types: { [key: string]: TextWrappingType } = { bothSides: 'Both', left: 'Left', right: 'Right', largest: 'Largest' };
        return Object.prototype.hasOwnProperty.call(types, value) ? types[value] : 'Both';
    }

    /** The server drops unknown DrawingML shapes rather than converting them to a rectangle. */
    private isUnsupportedShape(drawing: DrawingShape): boolean {
        const token: string = String(drawing.autoShapeType || '');
        return !drawing.isTextBox() && !isGroupShape(drawing) && token !== 'custom'
            && this.getAutoShapeType(token) === 'Unknown';
    }

    private getAutoShapeType(token: string): AutoShapeType {
        const names: { [key: string]: AutoShapeType } = {
            rect: 'Rectangle', roundRect: 'RoundedRectangle', ellipse: 'Oval', triangle: 'IsoscelesTriangle',
            line: 'StraightConnector', straightConnector1: 'StraightConnector', diamond: 'Diamond',
            rtTriangle: 'RightTriangle', parallelogram: 'Parallelogram', trapezoid: 'Trapezoid', pentagon: 'RegularPentagon',
            hexagon: 'Hexagon', heptagon: 'Heptagon', octagon: 'Octagon', decagon: 'Decagon', dodecagon: 'Dodecagon',
            chord: 'Chord', teardrop: 'Teardrop', frame: 'Frame', halfFrame: 'HalfFrame', corner: 'L_Shape', pie: 'Pie',
            diagStripe: 'DiagonalStripe', plus: 'Cross', plaque: 'Plaque', can: 'Can', cube: 'Cube', bevel: 'Bevel', donut: 'Donut',
            noSmoking: 'NoSymbol', blockArc: 'BlockArc', foldedCorner: 'FoldedCorner', smileyFace: 'SmileyFace', heart: 'Heart',
            lightningBolt: 'LightningBolt', sun: 'Sun', moon: 'Moon', cloud: 'Cloud', arc: 'Arc', bracketPair: 'DoubleBracket',
            bracePair: 'DoubleBrace', leftBracket: 'LeftBracket', rightBracket: 'RightBracket', leftBrace: 'LeftBrace',
            rightBrace: 'RightBrace', uturnArrow: 'UTurnArrow', homePlate: 'Pentagon', mathDivide: 'MathDivision',
            irregularSeal1: 'Explosion1', irregularSeal2: 'Explosion2', ribbon2: 'UpRibbon', ribbon: 'DownRibbon',
            ellipseRibbon2: 'CurvedUpRibbon', ellipseRibbon: 'CurvedDownRibbon', snip1Rect: 'SnipSingleCornerRectangle',
            snip2SameRect: 'SnipSameSideCornerRectangle', snip2DiagRect: 'SnipDiagonalCornerRectangle',
            snipRoundRect: 'SnipAndRoundSingleCornerRectangle', round1Rect: 'RoundSingleCornerRectangle',
            round2SameRect: 'RoundSameSideCornerRectangle', round2DiagRect: 'RoundDiagonalCornerRectangle',
            wedgeRectCallout: 'RectangularCallout', cloudCallout: 'CloudCallout', callout1: 'LineCallout1NoBorder',
            curvedConnector3: 'CurvedConnector', bentConnector3: 'ElbowConnector',
            flowChartMultidocument: 'FlowChartMultiDocument', flowChartOffpageConnector: 'FlowChartOffPageConnector',
            flowChartPunchedCard: 'FlowChartCard', flowChartInputOutput: 'FlowChartData',
            flowChartMagneticDrum: 'FlowChartDirectAccessStorage', flowChartMagneticTape: 'FlowChartSequentialAccessStorage',
            flowChartOnlineStorage: 'FlowChartStoredData', wave: 'Wave', doubleWave: 'DoubleWave',
            verticalScroll: 'VerticalScroll', horizontalScroll: 'HorizontalScroll'
        };
        if (names[token]) {
            return names[token];
        }
        const star: RegExpMatchArray | null = token.match(/^star(4|5|6|7|8|10|12|16|24|32)$/);
        if (star) {
            return ('Star' + star[1] + 'Point') as AutoShapeType;
        }
        if (/^(curved|bent)Connector\d$/.test(token)) {
            // Only curvedConnector3 and bentConnector3 have an editor equivalent.
            return 'Unknown';
        }
        if (/^(flowChart|math)[A-Za-z]+$|^(left|right|up|down|quad|bent|curved|striped|notched|circular|chevron)[A-Za-z]*(Arrow|Callout)?$/.test(token)) {
            return (token.charAt(0).toUpperCase() + token.slice(1)) as AutoShapeType;
        }
        return 'Unknown';
    }

    private getPicture(item: any): Picture | undefined {
        if (item instanceof Picture) {
            return item;
        }
        if (item && item.type === 'featureRun' && item.value instanceof Picture) {
            return item.value;
        }
        return undefined;
    }

    private getImageCatalog(): ImagesCatalog | undefined {
        if (!this.imageCatalog && this.document) {
            const catalog: ImagesCatalog | undefined = this.document.featurePart(featureId('images')) as ImagesCatalog | undefined;
            if (catalog) {
                catalog.materializePending(this.document);
                this.imageCatalog = catalog;
            }
        }
        return this.imageCatalog;
    }

    /**
     * Finds the meta file image of a picture as DocxImporting.GetImageFormat / ParsePicture do: an SVG picture, or EMF, WMF and
     * TIFF data that a browser cannot draw. The picture is then drawn from its raster image, or the default image when it has none.
     */
    private getMetaFileImage(svg: Uint8Array | undefined, realImage: string | undefined): { metaFile: string, fallback: string } | undefined {
        if (svg && svg.length > 0) {
            let binary: string = '';
            for (let i: number = 0; i < svg.length; i += 0x8000) {
                binary += String.fromCharCode.apply(null, Array.prototype.slice.call(svg, i, i + 0x8000));
            }
            return { metaFile: 'data:image/svg+xml;base64,' + btoa(binary), fallback: realImage && realImage.indexOf('data:image/svg') !== 0 ? realImage : PLACEHOLDER_IMAGE };
        }
        const separator: number = realImage ? realImage.indexOf(';base64,') : -1;
        if (separator < 0) {
            return undefined;
        }
        const payload: string = realImage.substring(separator + 8);
        let head: string;
        try {
            head = atob(payload.substring(0, 64));
        } catch (e) {
            return undefined;
        }
        const at: (index: number) => number = (index: number): number => head.charCodeAt(index);
        let mime: string | undefined;
        if (head.length >= 44 && at(0) === 1 && at(1) === 0 && at(2) === 0 && at(3) === 0 && head.substring(40, 44) === ' EMF') {
            mime = 'image/x-emf';
        } else if (at(0) === 0xD7 && at(1) === 0xCD && at(2) === 0xC6 && at(3) === 0x9A ||
            (at(0) === 1 || at(0) === 2) && at(1) === 0 && at(2) === 9 && at(3) === 0) {
            mime = 'image/x-wmf';
        } else if (at(0) === 0x49 && at(1) === 0x49 && at(2) === 0x2A && at(3) === 0 || at(0) === 0x4D && at(1) === 0x4D && at(2) === 0 && at(3) === 0x2A) {
            mime = 'image/tiff';
        }
        return mime ? { metaFile: 'data:' + mime + ';base64,' + payload, fallback: mime === 'image/tiff' ? PLACEHOLDER_IMAGE : METAFILE_FALLBACK_IMAGE } : undefined;
    }

    /**
     * Same check as SfdtReader.validateImageUrl: the base64 part of an image string must have a valid length.
     * A web address is accepted as it is; it is loaded later.
     */
    private isValidImageString(imageString: string | undefined): boolean {
        if (!imageString) {
            return false;
        }
        if (/^https?:\/\//i.test(imageString)) {
            return true;
        }
        const separator: number = imageString.indexOf(';base64,');
        const payload: string = (separator < 0 ? imageString : imageString.substring(separator + 8)).replace(/[^A-Za-z0-9+/=]/g, '');
        if (payload.length === 0) {
            return false;
        }
        let totalLength: number = payload.length * 3 / 4;
        if (payload.charAt(payload.length - 1) === '=') {
            totalLength--;
        }
        if (payload.charAt(payload.length - 2) === '=') {
            totalLength--;
        }
        return totalLength % 1 === 0;
    }

    /** Shows the default image when the browser cannot decode the picture, so drawing never meets a broken image. */
    private useDefaultImageOnError(image: ImageElementBox): void {
        image.element.onerror = (): void => {
            image.element.onerror = null;
            image.element.src = PLACEHOLDER_IMAGE;
        };
    }

    private getImageString(picture: Picture): string | undefined {
        const catalog: ImagesCatalog | undefined = this.getImageCatalog();
        // `Picture.imageBytes` (WPicture.ImageBytes) is read first; the catalog lookup only knows the main document relationships.
        const ownBytes: Uint8Array | undefined = (picture as any).imageBytes;
        let bytes: Uint8Array | undefined = ownBytes && ownBytes.length > 0 ? ownBytes
            : (catalog ? catalog.bytesForRelationship(picture.relationshipId) : undefined);
        if (!bytes || bytes.length === 0) {
            // An SVG picture normally keeps a raster fallback (`a:blip/@r:embed`); the SVG itself is used only when it has none.
            bytes = picture.svgData;
            if (!bytes || bytes.length === 0) {
                // Same as DocIO's `picture.ExternalLink`: a linked picture (`r:link`) is shown from its web address.
                // Only web addresses are accepted.
                const externalLink: any = (picture as any).externalLink;
                return typeof externalLink === 'string' && /^https?:\/\//i.test(externalLink.trim()) ? externalLink.trim() : undefined;
            }
        }
        let binary: string = '';
        const chunk: number = 0x8000;
        for (let i: number = 0; i < bytes.length; i += chunk) {
            binary += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes, i, i + chunk));
        }
        const contentType: string = contentTypeForImageFormat(sniffImageFormat(bytes)) || (picture.svgData === bytes ? 'image/svg+xml' : 'image/png');
        return 'data:' + contentType + ';base64,' + btoa(binary);
    }

    /**
     * Applies the crop once the browser knows the pixel size. The source rectangle needs it, and it cannot be read from the
     * bytes of every format (a linked picture, SVG or TIFF). The default image shown for a picture that fails to load is not cropped.
     */
    private cropWhenLoaded(image: ImageElementBox): void {
        let isFailed: boolean = false;
        image.element.addEventListener('error', () => { isFailed = true; });
        image.element.addEventListener('load', () => {
            if (!isFailed && image.element && image.element.naturalWidth && image.element.naturalHeight) {
                image.cropWidthScale = image.element.naturalWidth;
                image.cropHeightScale = image.element.naturalHeight;
                image.isCrop = true;
            }
        });
    }

    /**
     * Reads the anchor, wrap and crop settings of a picture. Distances are in points and the crop edges are percentages.
     * Read from the typed Picture: `textWrappingType` (`bothSides`, `left`, `right`, `largest`), `distanceFromTop` / `distanceFromBottom` /
     * `distanceFromLeft` / `distanceFromRight`, `isBelowText`, `allowOverlap`, `layoutInCell`, `zOrder` (`relativeHeight`)
     * and `crop` (`{ top, bottom, left, right }`, percent of `a:srcRect`).
     */
    private readPictureRawProperties(picture: Picture, isInline: boolean, realImage: string | undefined): PictureRawProperties {
        const result: PictureRawProperties = {};
        if (!isInline) {
            result.wrapType = this.getTextWrappingType(picture.textWrappingType);
            result.distanceTop = picture.distanceFromTop;
            result.distanceBottom = picture.distanceFromBottom;
            result.distanceLeft = picture.distanceFromLeft;
            result.distanceRight = picture.distanceFromRight;
            result.isBelowText = picture.isBelowText;
            result.allowOverlap = picture.allowOverlap;
            result.layoutInCell = picture.layoutInCell;
            // 251658240 is what the getter reports when `relativeHeight` is missing; the document order is used then.
            result.zOrder = picture.zOrder !== 251658240 ? picture.zOrder : undefined;
        }
        const crop: { top: number; bottom: number; left: number; right: number } = picture.crop;
        // The pixel size is only needed to scale a crop, and only a data URI can be decoded here. A linked picture
        // (`r:link`) carries a web address (DocxImporting.ParsePicture keeps it as an external reference); decoding
        // it with atob() threw and stopped the whole document from loading (BUG_968830).
        const hasCrop: boolean = !!crop && !!(crop.top || crop.bottom || crop.left || crop.right);
        const size: { width: number; height: number } | undefined = hasCrop && realImage && /^data:/i.test(realImage)
            ? this.readImageSize(realImage) : undefined;
        if (hasCrop) {
            result.crop = { top: crop.top || 0, bottom: crop.bottom || 0, left: crop.left || 0, right: crop.right || 0 };
            if (size) {
                result.crop.imageWidth = size.width;
                result.crop.imageHeight = size.height;
            }
        }
        return result;
    }

    /** Reads the pixel size of a PNG, GIF, BMP or JPEG data URI. */
    private readImageSize(dataUri: string): { width: number; height: number } | undefined {
        const text: string = atob(dataUri.substring(dataUri.indexOf(',') + 1));
        const byte: (i: number) => number = (i: number): number => text.charCodeAt(i) & 0xff;
        const be: (i: number) => number = (i: number): number => byte(i) * 256 + byte(i + 1);
        const le: (i: number) => number = (i: number): number => byte(i) + byte(i + 1) * 256;
        if (text.substring(1, 4) === 'PNG') {
            return { width: be(16) * 65536 + be(18), height: be(20) * 65536 + be(22) };
        }
        if (text.substring(0, 3) === 'GIF') {
            return { width: le(6), height: le(8) };
        }
        if (text.substring(0, 2) === 'BM') {
            return { width: le(18), height: Math.abs(le(22)) };
        }
        if (byte(0) === 0xff && byte(1) === 0xd8) {
            let i: number = 2;
            while (i + 9 < text.length) {
                if (byte(i) !== 0xff) {
                    i++;
                    continue;
                }
                const marker: number = byte(i + 1);
                if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
                    return { width: be(i + 7), height: be(i + 5) };
                }
                i += 2 + be(i + 2);
            }
        }
        return undefined;
    }

    private capitalize(value: string | undefined, fallback: string): string {
        return value ? value.charAt(0).toUpperCase() + value.slice(1) : fallback;
    }

    private setIfDefined(data: any, key: string, value: number | boolean | undefined): void {
        if (value !== undefined) {
            // Keys are always constants from base/keywords, never user input.
            data[key] = value;
        }
    }

    private getColor(color: string | Color | undefined): string {
        if (color === undefined || color === Color.Transparent) {
            return '';
        }
        if (typeof color === 'string') {
            // An invalid fill such as w:fill="empty" must not become "#empty", which the layout paints black.
            return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(color) ? (color.charAt(0) === '#' ? color : '#' + color) : '';
        }
        return '#' + colorToHexWire(color);
    }

    private getUnderline(underline: UnderlineStyle): string {
        switch (underline) {
        case UnderlineStyle.None:
            return 'None';
        case UnderlineStyle.Words:
            return 'Words';
        case UnderlineStyle.Double:
            return 'Double';
        case UnderlineStyle.Dotted:
            return 'Dotted';
        case UnderlineStyle.Thick:
            return 'Thick';
        case UnderlineStyle.Dash:
            return 'Dash';
        case UnderlineStyle.DashLong:
            return 'DashLong';
        case UnderlineStyle.DotDash:
            return 'DotDash';
        case UnderlineStyle.DotDotDash:
            return 'DotDotDash';
        case UnderlineStyle.Wavy:
            return 'Wavy';
        case UnderlineStyle.DottedHeavy:
            return 'DottedHeavy';
        case UnderlineStyle.DashHeavy:
            return 'DashHeavy';
        case UnderlineStyle.DashLongHeavy:
            return 'DashLongHeavy';
        case UnderlineStyle.DotDashHeavy:
            return 'DotDashHeavy';
        case UnderlineStyle.DotDotDashHeavy:
            return 'DotDotDashHeavy';
        case UnderlineStyle.WavyHeavy:
            return 'WavyHeavy';
        case UnderlineStyle.WavyDouble:
            return 'WavyDouble';
        default:
            return 'Single';
        }
    }

    /** Strike style of a run: double wins over single; nothing is returned when the run does not set it. */
    private getStrikethrough(format: CharacterFormat): string | undefined {
        // The server checks single strike first (GetStrikethrough), then double strike.
        if (format.strikethrough) {
            return 'SingleStrike';
        }
        if (format.doubleStrikethrough) {
            return 'DoubleStrike';
        }
        return format.strikethrough !== undefined ? 'None' : undefined;
    }

    private getOutlineLevel(level: number): string {
        return level >= 0 && level <= 8 ? 'Level' + (level + 1) : 'BodyText';
    }

    /** Only line and text-wrapping breaks carry a clear type (`w:br/@w:clear`). */
    private getBreakClearType(breakType: BreakType, clear: string | undefined): string | undefined {
        const clearTypes: { [t: string]: string } = { left: 'Left', right: 'Right', all: 'All' };
        const isLineBreak: boolean = breakType === BreakType.LineBreak || breakType === BreakType.TextWrappingBreak;
        return isLineBreak && clear && Object.prototype.hasOwnProperty.call(clearTypes, clear) ? clearTypes[clear] : undefined;
    }

    /**
     * Ligature setting (`w14:ligatures`): None, Standard, Contextual, Historical, Discretional and their combinations.
     */
    private getLigature(format: CharacterFormat): string | undefined {
        // `CharacterFormat.ligatures` is a LigatureType number (DocxImporting.GetLigature names); a stored None overrides the style.
        const value: any = (format as any).ligaturesValue;
        const names: string[] = ['None', 'Standard', 'Contextual', 'StandardContextual', 'Historical', 'StandardHistorical',
            'ContextualHistorical', 'StandardContextualHistorical', 'Discretional', 'StandardDiscretional', 'ContextualDiscretional',
            'StandardContextualDiscretional', 'HistoricalDiscretional', 'StandardHistoricalDiscretional',
            'ContextualHistoricalDiscretional', 'All'];
        if (typeof value === 'number' && value >= 0 && value < names.length) {
            return names[value];
        }
        return typeof value === 'string' ? value : undefined;
    }

    private getBaseAlignment(script: SubSuperScript): string {
        if (script === SubSuperScript.SuperScript) {
            return 'Superscript';
        }
        return script === SubSuperScript.SubScript ? 'Subscript' : 'Normal';
    }

    private getShadingHighlightColor(fill: string | undefined): string {
        // DocIO snaps the shading colour to the nearest Word palette colour and keeps it only for the highlight colours below.
        // A fill that is not close to any of them (for example orange) is not kept.
        const palette: Array<[string, number, number, number]> = [
            ['Black', 0, 0, 0], ['Blue', 0, 0, 255], ['Turquoise', 0, 255, 255], ['BrightGreen', 0, 255, 0], ['Pink', 255, 0, 255],
            ['Red', 255, 0, 0], ['Yellow', 255, 255, 0], ['DarkBlue', 0, 0, 128], ['Teal', 0, 128, 128], ['Green', 0, 128, 0],
            ['Violet', 128, 0, 128], ['DarkRed', 128, 0, 0], ['DarkYellow', 128, 128, 0], ['Gray50', 128, 128, 128], ['Gray25', 192, 192, 192]
        ];
        const match: RegExpExecArray | null = fill ? /^[0-9a-f]{6}$/i.exec(fill) : null;
        if (!match) {
            return '';
        }
        const rgb: number[] = [0, 2, 4].map((i: number) => parseInt(fill.substring(i, i + 2), 16));
        let best: string = '';
        let bestDistance: number = 7500;
        for (const [name, r, g, b] of palette) {
            const distance: number = Math.pow(rgb[0] - r, 2) + Math.pow(rgb[1] - g, 2) + Math.pow(rgb[2] - b, 2);
            if (distance < bestDistance) {
                best = name;
                bestDistance = distance;
            }
        }
        return best;
    }

    private getHighlightColor(color: Color | undefined): string {
        switch (color) {
        case Color.Yellow:
            return 'Yellow';
        case Color.Lime:
            return 'BrightGreen';
        case Color.Turquoise:
            return 'Turquoise';
        case Color.Pink:
            return 'Pink';
        case Color.Blue:
            return 'Blue';
        case Color.Red:
            return 'Red';
        case Color.DarkBlue:
            return 'DarkBlue';
        case Color.Teal:
            return 'Teal';
        case Color.Green:
            // Server GetHighlightColor (non-shading): "green" (008000) is the bright green highlight.
            return 'BrightGreen';
        case Color.DarkGreen:
            return 'Green';
        case Color.Violet:
            return 'Violet';
        case Color.DarkRed:
            return 'DarkRed';
        case Color.Black:
            return 'Black';
        case Color.Cyan:
        case Color.Aqua:
            return 'Turquoise';
        case Color.Magenta:
        case Color.Fuchsia:
            return 'Pink';
        case Color.Navy:
            return 'DarkBlue';
        case Color.DarkCyan:
            return 'Teal';
        case Color.Purple:
        case Color.DarkMagenta:
            return 'Violet';
        case Color.Maroon:
            return 'DarkRed';
        case Color.Olive:
        case Color.Gold:
            return 'DarkYellow';
        case Color.Gray:
        case Color.DarkGray:
            return 'Gray50';
        case Color.Silver:
        case Color.LightGray:
            return 'Gray25';
        default:
            return '';
        }
    }

    private getTextAlignment(alignment: string | undefined): string {
        switch (alignment) {
        case 'start':
            return 'Left';
        case 'center':
            return 'Center';
        case 'end':
            return 'Right';
        case 'justify':
            return 'Justify';
        default:
            return '';
        }
    }

    private getTabJustification(value: TabJustification): string {
        switch (value) {
        case TabJustification.Center:
            return 'Center';
        case TabJustification.Right:
        case TabJustification.End:
            return 'Right';
        case TabJustification.Decimal:
            return 'Decimal';
        case TabJustification.Bar:
            return 'Bar';
        case TabJustification.Num:
            return 'List';
        default:
            return 'Left';
        }
    }

    private getTabLeader(value: TabLeader): string {
        // ej2-docx hands a tab stop's `w:leader="underscore"` over as the raw token, which TabLeader has no member for.
        // Like DocIO (and the server, which writes it as 1), it is the single-line leader.
        if ((value as string) === 'underscore') {
            return 'Single';
        }
        switch (value) {
        case TabLeader.Dot:
        case TabLeader.MiddleDot:
            return 'Dot';
        case TabLeader.Hyphen:
            return 'Hyphen';
        case TabLeader.Single:
            return 'Single';
        case TabLeader.Heavy:
            return 'Underscore';
        default:
            return 'None';
        }
    }

    private getHeightType(rule: TableRowHeightRule): HeightType {
        return rule === TableRowHeightRule.Exact ? 'Exactly' : rule === TableRowHeightRule.AtLeast ? 'AtLeast' : 'Auto';
    }

    /** Maps `w:tblpPr/@w:vertAnchor` (`text`, `margin`, `page`) or the typed origin to a table vertical relation. */
    private getTableVerticalRelation(origin: string): TablePosition['verticalOrigin'] {
        return (origin === 'margin' ? 'Margin' : origin === 'page' ? 'Page' : 'Paragraph') as TablePosition['verticalOrigin'];
    }

    /** Maps `w:tblpPr/@w:horzAnchor` (`text`, `margin`, `page`) or the typed origin to a table horizontal relation. */
    private getTableHorizontalRelation(origin: string): TablePosition['horizontalOrigin'] {
        return (origin === 'margin' ? 'Margin' : origin === 'page' ? 'Page' : 'Column') as TablePosition['horizontalOrigin'];
    }

    /** Maps `w:tblpPr/@w:tblpYSpec` to a table vertical position. */
    /** Maps `w:tblpPr/@w:tblpXSpec` to a table horizontal position. */
    private getTableAlignment(alignment: string): TableAlignment {
        return alignment === 'center' ? 'Center' : alignment === 'right' ? 'Right' : 'Left';
    }

    private getCellVerticalAlignment(alignment: string): CellVerticalAlignment {
        return alignment === 'center' ? 'Center' : alignment === 'bottom' ? 'Bottom' : 'Top';
    }
}
