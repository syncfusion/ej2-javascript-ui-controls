import { Dictionary } from './base/dictionary';
import { WList } from './list/list';
import { WAbstractList } from './list/abstract-list';
import { WListLevel } from './list/list-level';
import { WLevelOverride } from './list/level-override';
import { WCharacterFormat } from './format/character-format';
import { WParagraphFormat } from './format/paragraph-format';
import { WStyles, WStyle } from './format/style';
import { WBorder } from './format/border';
import { Layout } from './layout';
import { L10n, isNullOrUndefined } from '@syncfusion/ej2-base';
import { Page, Widget, FieldElementBox, ParagraphWidget, HeaderFooterWidget, EditRangeStartElementBox,
    CommentElementBox, CommentCharacterElementBox,
    TextFrame, BlockContainer, ContentControl, Footnote, FootnoteElementBox, FootNoteWidget,
    ImageElementBox, BodyWidget, TableWidget, TableRowWidget, TableCellWidget,
    ElementBox, BlockWidget, HeaderFooters, BookmarkElementBox, Rect } from './page';
import { TextHelper, TextHeightInfo } from './text-helper';
import { WordDocument } from '@syncfusion/ej2-docx';
import { DocumentFormatType, ProtectionType, CompatibilityMode, TextAlignment, LayoutType, BaselineAlignment, HighlightColor, Strikethrough, Underline } from './base/types';
import { Themes } from './themes/themes';
import { LayoutHelper, PageLayoutHelper } from './layout-helper';
import { SfdtReader } from './parser/sfdt-reader';
import { CharacterFormatProperties, ParagraphFormatProperties, ExternalFontInfo, PDFCanvasElement, PDFCanvasRenderingContext2D, WebLayoutHelper, TextElementBox, WRowFormat } from './index';
import { ITextMeasurer, TextMeasurer } from './text-helpers/index';
import { LayoutHelperMethods, BorderRenderInfo, ListCounterInfo } from './index';
import { PdfDocument, PdfPageSettings, PdfMargins, PdfPage } from '@syncfusion/ej2-pdf';
import { Renderer } from './render';
import { RevisionBase, RevisionHelperMethods } from './helper/revision-helper-methods';
import { EditorProperties } from './helper/document-editor-helper';
import { DocumentEditorSettingsModel, DocumentSettingsModel, RevisionSettingsModel } from './helper/document-editor-settings';
import { RendererHooks } from './helper/renderer-hooks';
import { FontManager, Save } from '@syncfusion/ej2-file-utils';
import { DocxParser } from './parser/docx-parser';
import { DocxRevision } from './helper/revision-helper-methods';
import { DocxToDomConverter } from './parser/docx-to-dom-converter';
import { DocxParseResult } from './parser/docx-types';
/**
 * Represents the class for Word/HTML to PDF conversion.
 */
export class DocxRenderer {
    // Originated in editor
    /**
     * @private
     */
    public enableLayout: boolean = true;
    /**
     * @private
     */
    public layoutType: LayoutType = 'Pages';
    /**
     * @private
     */
    public isLayoutEnabled: boolean = true;
    /**
     * @private
     */
    public isShiftingEnabled: boolean = false;
    /**
     * @private
     */
    public isEditorModule: boolean = false;
    /**
     * @private
     */
    public isSfdtExportModule: boolean = false;
    /**
     * @private
     */
    public isSelectionModule: boolean = false;
    /**
     * @private
     */
    public isFormatPainterModule: boolean = false;
    /**
     * @private
     */
    public formatPainterCursor: string = 'text';
    /**
     * @private
     */
    public formatPainterActive: boolean = false;
    /**
     * @private
     */
    public L10n: L10n;
    /**
     * @private
     */
    public viewerContainer: HTMLElement = undefined;
    /**
     * @private
     */
    public isSelectionInHeaderFooter: boolean = false;
    /**
     * @private
     */
    public isSpellCheck: boolean = false;
    /**
     * @private
     */
    public enableLockAndEdit: boolean;
    /**
     * @private
     */
    public enableComment: boolean;
    /**
     * @private
     */
    public picturePositionY: number;
    /**
     * @private
     */
    public lockedPictureContentControl: ElementBox;
    /**
     * @private
     */
    public selectionPage: Page;
    /**
     * @private
     */
    public selectionEndParagraph: ParagraphWidget;
    /**
     * @private
     */
    public selectionCharacterFormat: {
        bidi: boolean;
        bold: boolean;
        italic: boolean;
        fontSize: number;
        fontFamily: string;
        highlightColor: HighlightColor;
        baselineAlignment: BaselineAlignment;
        fontColor: string;
        underline: Underline;
        strikethrough: Strikethrough;
        boldBidi: boolean;
        italicBidi: boolean;
        fontSizeBidi: number;
    };
    /**
     * Editor, selection, document settings, and layout or render values the editor publishes.
     *
     * @private
     */
    public editorProperties: EditorProperties;
    /**
     * @private
     */
    public documentEditorSettings: DocumentEditorSettingsModel;
    /**
     * @private
     */
    public documentSettings: DocumentSettingsModel;
    /**
     * Event hooks the editor assigns. Layout and render call these instead of importing the editor.
     *
     * @private
     */
    public hooks: RendererHooks;

    private elementIn: HTMLElement;
    /**
     * Host element. When the editor sets hostElement, that element is used.
     */
    /**
     * @private
     * @returns {HTMLElement} HTMLElement
     */
    public hostElement: HTMLElement;
    /**
     * @private
     * @returns {HTMLElement} HTMLElement
     */
    public get element(): HTMLElement {
        return this.hostElement ? this.hostElement : this.elementIn;
    }
    /**
     * @private
     * @param {HTMLElement} value - value
     */
    public set element(value: HTMLElement) {
        this.elementIn = value;
    }

    /**
     * @private
     */
    public pageContainer: HTMLElement;

    /**
     * Page outline color
     */
    /**
     * @private
     */
    public pageOutline: string = '#000000';

    // Originated form sfdt export module
    /**
     * @private
     */
    public copyWithTrackChange: boolean = false;

    private sections: BodyWidget[];
    /**
     * @private
     */
    public currentPage: Page = undefined;
    /**
     * @private
     * @returns {BodyWidget[]} BodyWidget[]
     */
    public getSections(): BodyWidget[] {
        return this.sections;
    }

    /**
     * @private
     * @returns {RevisionBase} RevisionBase
     */
    public getInsertedRevision(): RevisionBase {
        return this.editorProperties.revision;
    }

    /**
     * @private
     * @returns {ElementBox | WCharacterFormat | WRowFormat} ElementBox | WCharacterFormat | WRowFormat
     */
    public getRevisionItem(): ElementBox | WCharacterFormat | WRowFormat {
        return this.editorProperties.revisionItem;
    }

    /**
     * @private
     * @returns {Page} Page
     */
    public get currentRenderingPage(): Page {
        if (this.pages.length === 0) {
            return undefined;
        }
        return this.pages[this.pages.length - 1];
    }
    /**
     * @private
     */
    public backgroundColor: string = '#FFFFFF';

    /**
     * @private
     */
    public enableTrackChanges: boolean = false;
    /**
     * @private
     */
    public parser: SfdtReader;
    /**
     * Optional hook that wraps each revision built from a DOCX into the host's own revision type.
     * Used only by openDocx; independent of the SFDT parser.
     *
     * @private
     */
    public revisionFactory: (source: DocxRevision) => any = undefined;
    /**
     * @private
     */
    public revisionHelper: RevisionHelperMethods;
    /**
     * @private
     */
    public pages: Page[];

    //Document Protection Properties Starts
    /**
     * preserve the format
     */
    /**
     * @private
     */
    public restrictFormatting: boolean = false;
    /**
     * preserve the document protection type either readonly or no protection
     */
    /**
     * @private
     */
    public protectionType: ProtectionType = 'NoProtection';
    /**
     * Preserve the password protection is enforced or not
     */
    /**
     * @private
     */
    public isDocumentProtected: boolean = false;
    /**
     * preserve the hash value of password
     */
    /**
     * @private
     */
    public hashValue: string = '';
    /**
     * @private
     */
    public saltValue: string = '';
    /**
     * @private
     */
    public cryptAlgorithmSid: string = '';
    /**
     * @private
     */
    public cryptProviderType: string = '';
    /**
     * @private
     */
    public cryptSpinCount: string = '';
    /**
     * @private
     */
    public cryptAlgorithmType: string = '';
    /**
     * @private
     */
    public cryptAlgorithmClass: string = '';

    /**
     * @private
     */
    public skipSettingsOps: boolean = false;

    /**
     * @private
     */
    public fieldStacks: FieldElementBox[] = [];
    /**
     * @private
     */
    public splittedCellWidgets: TableCellWidget[] = [];
    /**
     * @private
     */
    public tableLefts: number[] = [];
    /**
     * @private
     */
    public isFirstLineFitInShiftWidgets: boolean = false;

    //Module declaration
    /**
     * @private
     */
    public layout: Layout;
    // document-helper zoomfactor
    /**
     * @private
     */
    public zoomFactor: number = 1;
    // Helper Methods
    /**
     * @private
     */
    public textHelper: TextHelper;
    /**
     * @private
     */
    public fields: FieldElementBox[] = [];
    /**
     * @private
     */
    public blockToShift: BlockWidget;
    /**
     * @private
     */
    public heightInfoCollection: TextHeightInfo = {};
    /**
     * @private
     */
    public characterFormat: WCharacterFormat;
    /**
     * @private
     */
    public paragraphFormat: WParagraphFormat;
    /**
     * @private
     */
    public editorCharacterFormat: CharacterFormatProperties;
    /**
     * @private
     */
    public editorParagraphFormat: ParagraphFormatProperties;
    /**
     * @private
     */
    public documentCharacterFormat: CharacterFormatProperties;
    /**
     * @private
     */
    public documentParagraphFormat: ParagraphFormatProperties;
    /**
     * @private
     */
    public themeFontLanguage: WCharacterFormat;
    /**
     * @private
     */
    public renderedLists: Dictionary<WAbstractList, Dictionary<number, ListCounterInfo>>;
    /**
     * @private
     */
    public renderedLevelOverrides: WList[];
    /**
     * @private
     */
    public headersFooters: HeaderFooters[];
    /**
     * @private
     */
    public defaultTabWidth: number = 36;

    /**
     * @private
     */
    public dontUseHtmlParagraphAutoSpacing: boolean = false;
    /**
     * @private
     */
    public allowSpaceOfSameStyleInTable: boolean = false;
    /**
     * @private
     */
    public alignTablesRowByRow: boolean = false;
    /**
     * @private
     */
    public hasRtfDefaultCharacterProperties: boolean = false;
    /**
     * @private
     */
    public compatibilityMode: CompatibilityMode = 'Word2013';
    /**
     * @private
     */
    public lists: WList[] = [];
    /**
     * @private
     */
    public images: Dictionary<number, string[]>;
    /**
     * @private
     */
    public comments: CommentElementBox[] = [];
    /**
     * @private
     */
    public authors: Dictionary<string, string> = new Dictionary<string, string>();
    /**
     * @private
     */
    public revisionsInternal: Dictionary<string, any> = new Dictionary<string, any>();
    /**
     * @private
     */
    public abstractLists: WAbstractList[] = [];

    /**
     * Holds the text measurer supplied by the host.
     */
    /**
     * @private
     */
    public textMeasureHelper: ITextMeasurer

    /**
     * @private
     */
    public styles: WStyles = new WStyles();
    /**
     * @private
     */
    public stylesMap: Dictionary<string, object[]> = new Dictionary<string, object[]>();
    /**
     * @private
     */
    public listParagraphs: ParagraphWidget[];
    /**
     * @private
     */
    public preDefinedStyles: Dictionary<string, string> = undefined;
    /**
     * @private
     */
    public isRowOrCellResizing: boolean = false;
    /**
     * @private
     */
    public bookmarks: Dictionary<string, BookmarkElementBox>;
    /**
     * @private
     */
    public endBookmarksUpdated: string[] = [];
    /**
     * @private
     */
    public formFields: FieldElementBox[] = [];
    /**
     * @private
     */
    public editRanges: Dictionary<string, EditRangeStartElementBox[]>;
    /**
     * @private
     */
    public fieldCollection: FieldElementBox[] = [];
    /**
     * @private
     */
    public isPageField: boolean = false;
    /**
     * @private
     */
    public isTextInput: boolean = false;
    /**
     * @private
     */
    public userCollection: string[] = [];
    /**
     * @private
     */
    public cachedPages: number[] = [];
    /**
     * @private
     */
    public isIosDevice: boolean = false;
    /**
     * @private
     */
    public isMobileDevice: boolean = false;
    /**
     * @private
     */
    public isLinuxOS: boolean = false;
    /**
     * @private
     */
    public isFormFilling: boolean = false;
    /**
     * @private
     */
    public customXmlData: Dictionary<string, string>;
    /**
     * @private
     */
    public fontSubstitutionTable: Dictionary<string, string> = undefined;
    /**
     * @private
     */
    public themes: Themes = new Themes();
    /**
     * @private
     */
    public hasThemes: boolean = false;
    /**
     * @private
     */
    public contentControlCollection: ContentControl[];
    /**
     * @private
     */
    public footnotes: Footnote = new Footnote();
    /**
     * @private
     */
    public endnotes: Footnote = new Footnote();
    /**
     * @private
     */
    public footnoteCollection: FootnoteElementBox[];
    /**
     * @private
     */
    public endnoteCollection: FootnoteElementBox[];
    /**
     * @private
     */
    public isFootnoteWidget: boolean = false;
    /**
     * @private
     */
    public isUpdatedWhileLoadAsync: boolean = false;
    private isRestartNumbering: boolean = false;


    /**
     * @private
     * @param {any} 0 - 0
     * @param {any} 0 - 0
     * @param {any} 816 - 816
     * @param {any} 1056 - 1056
     */
    public visibleBoundsIn: Rect = new Rect(0, 0, 816, 1056);
    /**
     * @private
     */
    public currentDocumentLoadId: number = 0;
    /**
     * Shared with the editor when one is present. The editor clears these ids.
     *
     * @private
     */
    public scheduledTimeouts: { [key: number]: number[] } = {};
    /**
     * @private
     */
    public resizerBoundaryWidth: number = 0;
    /**
     * @private
     */
    public isFollowedListLayoutRequired: boolean = false;
    /**
     * Gets visible bounds.
     *
     * @returns {Rect} - Returns visible bounds.
     */
    /**
     * @private
     * @returns {Rect} Rect
     */
    public get visibleBounds(): Rect {
        return this.visibleBoundsIn;
    }
    /**
     * @private
     */
    public viewer: LayoutHelper;
    /**
     * @private
     */
    public render: Renderer;
    /**
     * @private
     */
    public selectionCanvasIn: HTMLCanvasElement;
    /**
     * @private
     */
    public containerCanvasIn: HTMLCanvasElement;

    /**
     * @private
     */
    public externalFonts: ExternalFontInfo[] = [];
    //#endregion
    /**
     * Overrides the global culture and localization value for this component. Default global culture is 'en-US'.
     *
     * @private
     */
    public locale: string = '';
    /**
     * Default locale strings used when the editor has not assigned its locale object.
     * The editor owns the full map and assigns it in setRendererProperties.
     *
     * @private
     */
    public defaultLocale: Object = {
        'Header': 'Header',
        'Footer': 'Footer',
        'First Page Header': 'First Page Header',
        'First Page Footer': 'First Page Footer',
        'Even Page Header': 'Even Page Header',
        'Even Page Footer': 'Even Page Footer',
        'Odd Page Header': 'Odd Page Header',
        'Odd Page Footer': 'Odd Page Footer',
        'Same as Previous': 'Same as Previous',
        'Section': 'Section',
        'Page Break': 'Page Break',
        'Column Break': 'Column Break',
        'Section Break Continuous': 'Section Break Continuous',
        'Section Break Next Page': 'Section Break Next Page',
        'This region is locked by': 'This region is locked by'
    };
    /**
     * @private
     * @returns {HTMLCanvasElement} HTMLCanvasElement
     */
    public get selectionCanvas(): HTMLCanvasElement {
        if (isNullOrUndefined(this.selectionCanvasIn)) {
            this.selectionCanvasIn = document.createElement('canvas');
            this.selectionCanvas.getContext('2d').save();
        }
        if (!isNullOrUndefined(this.pageContainer)
            && this.selectionCanvasIn.parentElement !== this.pageContainer) {
            this.pageContainer.appendChild(this.selectionCanvasIn);
            this.syncFormatPainterCursor(this.selectionCanvasIn);
        }
        return this.selectionCanvasIn;
    }
    /**
     * @private
     * @returns {HTMLCanvasElement} HTMLCanvasElement
     */
    public get containerCanvas(): HTMLCanvasElement {
        if (isNullOrUndefined(this.containerCanvasIn)) {
            this.containerCanvasIn = document.createElement('canvas');
            this.containerCanvasIn.getContext('2d').save();
        }
        if (!isNullOrUndefined(this.pageContainer)
            && this.containerCanvasIn.parentElement !== this.pageContainer) {
            this.pageContainer.appendChild(this.containerCanvasIn);
            this.syncFormatPainterCursor(this.containerCanvasIn);
        }
        return this.containerCanvasIn;
    }
    /**
     * Gets selection context.
     *
     * @private
     * @returns {CanvasRenderingContext2D} CanvasRenderingContext2D
     */
    public get selectionContext(): CanvasRenderingContext2D {
        return this.selectionCanvas.getContext('2d');
    }

    /**
     * Exports the document as a PDF file and downloads it.
     *
     * Note:
     * A document must be loaded using `docxRenderer.open()` before calling this method. Supported document formats are DOCX and HTML.
     *
     * @param {string} fileName - Specifies the name of the exported PDF file. The `.pdf` extension is added when it is missing.
     * @returns {void}
     */
    public exportAsPdf(fileName: string): void {
        this.exportAsPdfBlob().then((blob: Blob): void => {
            const lowerName: string = fileName.toLowerCase();
            const name: string = lowerName.length >= 4 && lowerName.lastIndexOf('.pdf') === lowerName.length - 4
                ? fileName
                : (fileName + '.pdf');
            Save.save(name, blob as any);
        });
    }

    /**
     * Exports the document as a PDF Blob.
     *
     * Note:
     * A document must be loaded using `docxRenderer.open()` before calling this method. Supported document formats are DOCX and HTML.
     *
     * @returns {Promise<Blob>} Returns a promise that resolves to the generated PDF file as a Blob.
     */
    public async exportAsPdfBlob(): Promise<Blob> {
        const pdfDocument: PdfDocument = await this.exportPdfDocumentInternal();

        try {
            const data: Uint8Array = pdfDocument.save();
            return new Blob([data], { type: 'application/pdf' });
        } finally {
            pdfDocument.destroy();
        }
    }

    /**
     * Exports the document as a PDF document instance.
     *
     * Note:
     * A document must be loaded using `docxRenderer.open()` before calling this method. Supported document formats are DOCX and HTML.
     *
     * @returns {Promise<PdfDocument>} Returns a promise that resolves to the generated PDF document instance.
     */
    public async exportAsPdfDocument(): Promise<PdfDocument> {
        return this.exportPdfDocumentInternal();
    }

    /**
     * Generates and renders the document as a PDF document instance.
     *
     * @private
     * @returns {Promise<PdfDocument>} Returns a promise that resolves to the generated PDF document instance.
     */
    private async exportPdfDocumentInternal(): Promise<PdfDocument> {
        if (isNullOrUndefined(this.viewer) ||
            isNullOrUndefined(this) ||
            isNullOrUndefined(this.render)) {
            throw new Error('Invalid operation.');
        }

        // PDF is page-oriented: always paginate with Page Layout.
        const wasWebLayout: boolean = this.layoutType === 'Continuous';
        const pdfDocument: PdfDocument = new PdfDocument();
        const render: any = this.render;
        render.isPdfExporting = true;
        let pdfCanvas: PDFCanvasElement | null = null;
        try {
            if (wasWebLayout) {
                // Swapping the viewer alone keeps the web-layout pages, so lay the document out again as pages.
                this.viewer.isWebPrinting = true;
                const sections: BodyWidget[] = this.combineSection();
                this.viewer = new PageLayoutHelper(this);
                this.layoutType = 'Pages';
                await this.layout.layoutItems(sections, false);
            }
            const pages: Page[] = this.pages;
            for (let i: number = 0; i < pages.length; i++) {
                const page: Page = pages[i as number];
                const widthPx: number = page.boundingRectangle.width;
                const heightPx: number = page.boundingRectangle.height;
                const widthPt: number = PDFCanvasRenderingContext2D.convertPixelToPoint(widthPx);
                const heightPt: number = PDFCanvasRenderingContext2D.convertPixelToPoint(heightPx);
                const pageSettings: PdfPageSettings = new PdfPageSettings();
                pageSettings.size = { width: widthPt, height: heightPt };
                pageSettings.margins = new PdfMargins(0);
                const pdfPage: PdfPage = pdfDocument.addPage(pageSettings);
                pdfCanvas = render.pageCanvas as PDFCanvasElement;
                pdfCanvas.width = widthPx;
                pdfCanvas.height = heightPx;
                pdfCanvas.setDocument(pdfDocument);
                pdfCanvas.setGraphics(pdfPage.graphics);
                const context: any = pdfCanvas.getContext('2d');
                context.fillStyle = '#FFFFFF';
                context.fillRect(0, 0, widthPx, heightPx);
                this.render.renderWidgets(page, 0, 0, widthPx, heightPx);
            }
            return pdfDocument;
        } catch (error) {
            pdfDocument.destroy();
            throw error;
        } finally {
            if (!pdfCanvas) {
                pdfCanvas = render.pdfExportPageCanvas as PDFCanvasElement;
            }
            render.isPdfExporting = false;
            if (pdfCanvas &&
                typeof pdfCanvas.getUsedFontKeys === 'function') {
                const fontKeys: string[] | undefined =
                    pdfCanvas.getUsedFontKeys();
                if (fontKeys && Array.isArray(fontKeys)) {
                    for (let i: number = 0; i < fontKeys.length; i++) {
                        FontManager.removeFont(fontKeys[i as number]);
                    }
                    pdfCanvas.clearUsedFontKeys();
                }
            }
            if (wasWebLayout) {
                const sections: BodyWidget[] = this.combineSection();
                this.viewer = new WebLayoutHelper(this);
                this.layoutType = 'Continuous';
                await this.layout.layoutItems(sections, false);
                this.viewer.isWebPrinting = false;
            }
        }
    }

    /**
     * @private
     */
    public constructor() {
        this.editorProperties = new EditorProperties(this);
        this.documentEditorSettings = new DocumentEditorSettingsModel();
        this.documentSettings = new DocumentSettingsModel();
        this.hooks = new RendererHooks();
        this.parser = new SfdtReader(this);
        this.textMeasureHelper = new TextMeasurer();
        this.pages = [];
        this.lists = [];
        this.abstractLists = [];
        this.characterFormat = new WCharacterFormat(this);
        this.themeFontLanguage = new WCharacterFormat(this);
        this.paragraphFormat = new WParagraphFormat(this);
        this.renderedLists = new Dictionary<WAbstractList, Dictionary<number, ListCounterInfo>>();
        this.renderedLevelOverrides = [];
        this.headersFooters = [];
        this.styles = new WStyles();
        this.stylesMap = new Dictionary<string, object[]>();
        this.preDefinedStyles = new Dictionary<string, string>();
        this.initalizeStyles();
        this.bookmarks = new Dictionary<string, BookmarkElementBox>();
        this.editRanges = new Dictionary<string, EditRangeStartElementBox[]>();
        this.isIosDevice = typeof window !== 'undefined' ? /Mac|iPad|iPod/i.test(navigator.userAgent) : false;
        this.isMobileDevice = typeof window !== 'undefined' ? /Android|Windows Phone|webOS/i.test(navigator.userAgent) : false;
        this.isLinuxOS = typeof window !== 'undefined' ? /Linux/i.test(navigator.userAgent) : false;

        this.customXmlData = new Dictionary<string, string>();
        this.fontSubstitutionTable = new Dictionary<string, string>();
        this.contentControlCollection = [];
        this.footnoteCollection = [];
        this.endnoteCollection = [];
        this.themes = new Themes();
        this.images = new Dictionary<number, string[]>();
        this.viewer = new PageLayoutHelper(this);
        this.render = new Renderer(this);
        this.initializeComponents();
    }
    private initalizeStyles(): void {
        this.preDefinedStyles.add('Normal', '{"type":"Paragraph","name":"Normal","next":"Normal"}');
        this.preDefinedStyles.add('Heading 1', '{"type":"Paragraph","name":"Heading 1","basedOn":"Normal","next":"Normal","link":"Heading 1 Char","characterFormat":{"fontSize":16.0,"fontFamily":"Calibri Light","fontColor":"#2F5496"},"paragraphFormat":{"leftIndent":0.0,"rightIndent":0.0,"firstLineIndent":0.0,"beforeSpacing":12.0,"afterSpacing":0.0,"lineSpacing":1.0791666507720947,"lineSpacingType":"Multiple","textAlignment":"Left","outlineLevel":"Level1"}}');
        this.preDefinedStyles.add('Heading 2', '{"type":"Paragraph","name":"Heading 2","basedOn":"Normal","next":"Normal","link":"Heading 2 Char","characterFormat":{"fontSize":13.0,"fontFamily":"Calibri Light","fontColor":"#2F5496"},"paragraphFormat":{"leftIndent":0.0,"rightIndent":0.0,"firstLineIndent":0.0,"beforeSpacing":2.0,"afterSpacing":0.0,"lineSpacing":1.0791666507720947,"lineSpacingType":"Multiple","textAlignment":"Left","outlineLevel":"Level2"}}');
        this.preDefinedStyles.add('Heading 3', '{"type":"Paragraph","name":"Heading 3","basedOn":"Normal","next":"Normal","link":"Heading 3 Char","characterFormat":{"fontSize":12.0,"fontFamily":"Calibri Light","fontColor":"#1F3763"},"paragraphFormat":{"leftIndent":0.0,"rightIndent":0.0,"firstLineIndent":0.0,"beforeSpacing":2.0,"afterSpacing":0.0,"lineSpacing":1.0791666507720947,"lineSpacingType":"Multiple","textAlignment":"Left","outlineLevel":"Level3"}}');
        this.preDefinedStyles.add('Heading 4', '{"type":"Paragraph","name":"Heading 4","basedOn":"Normal","next":"Normal","link":"Heading 4 Char","characterFormat":{"italic":true,"fontFamily":"Calibri Light","fontColor":"#2F5496"},"paragraphFormat":{"leftIndent":0.0,"rightIndent":0.0,"firstLineIndent":0.0,"beforeSpacing":2.0,"afterSpacing":0.0,"lineSpacing":1.0791666507720947,"lineSpacingType":"Multiple","textAlignment":"Left","outlineLevel":"Level4"}}');
        this.preDefinedStyles.add('Heading 5', '{"type":"Paragraph","name":"Heading 5","basedOn":"Normal","next":"Normal","link":"Heading 5 Char","characterFormat":{"fontFamily":"Calibri Light","fontColor":"#2F5496"},"paragraphFormat":{"leftIndent":0.0,"rightIndent":0.0,"firstLineIndent":0.0,"beforeSpacing":2.0,"afterSpacing":0.0,"lineSpacing":1.0791666507720947,"lineSpacingType":"Multiple","textAlignment":"Left","outlineLevel":"Level5"}}');
        this.preDefinedStyles.add('Heading 6', '{"type":"Paragraph","name":"Heading 6","basedOn":"Normal","next":"Normal","link":"Heading 6 Char","characterFormat":{"fontFamily":"Calibri Light","fontColor":"#1F3763"},"paragraphFormat":{"leftIndent":0.0,"rightIndent":0.0,"firstLineIndent":0.0,"beforeSpacing":2.0,"afterSpacing":0.0,"lineSpacing":1.0791666507720947,"lineSpacingType":"Multiple","textAlignment":"Left","outlineLevel":"Level6"}}');
        this.preDefinedStyles.add('Heading 7', '{"type":"Paragraph","name":"Heading 7","basedOn":"Normal","next":"Normal","link":"Heading 7 Char","characterFormat":{"italic":true,"fontFamily":"Calibri Light","fontColor":"#1F3763"},"paragraphFormat":{"leftIndent":0.0,"rightIndent":0.0,"firstLineIndent":0.0,"beforeSpacing":2.0,"afterSpacing":0.0,"lineSpacing":1.0791666507720947,"lineSpacingType":"Multiple","textAlignment":"Left","outlineLevel":"Level7"}}');
        this.preDefinedStyles.add('Heading 8', '{"type":"Paragraph","name":"Heading 8","basedOn":"Normal","next":"Normal","link":"Heading 8 Char","characterFormat":{"fontSize":10.5,"fontFamily":"Calibri Light","fontColor":"#333333"},"paragraphFormat":{"leftIndent":0.0,"rightIndent":0.0,"firstLineIndent":0.0,"beforeSpacing":2.0,"afterSpacing":0.0,"lineSpacing":1.0791666507720947,"lineSpacingType":"Multiple","textAlignment":"Left","outlineLevel":"Level8"}}');
        this.preDefinedStyles.add('Heading 9', '{"type":"Paragraph","name":"Heading 9","basedOn":"Normal","next":"Normal","link":"Heading 9 Char","characterFormat":{"fontSize":10.5,"italic":true,"fontFamily":"Calibri Light","fontColor":"#333333"},"paragraphFormat":{"leftIndent":0.0,"rightIndent":0.0,"firstLineIndent":0.0,"beforeSpacing":2.0,"afterSpacing":0.0,"lineSpacing":1.0791666507720947,"lineSpacingType":"Multiple","textAlignment":"Left","outlineLevel":"Level9"}}');
        this.preDefinedStyles.add('Default Paragraph Font', '{"type":"Character","name":"Default Paragraph Font"}');
        this.preDefinedStyles.add('Heading 1 Char', '{"type":"Character","name":"Heading 1 Char","basedOn":"Default Paragraph Font","characterFormat":{"fontSize":16.0,"fontFamily":"Calibri Light","fontColor":"#2F5496"}}');
        this.preDefinedStyles.add('Heading 2 Char', '{"type":"Character","name":"Heading 2 Char","basedOn":"Default Paragraph Font","characterFormat":{"fontSize":13.0,"fontFamily":"Calibri Light","fontColor":"#2F5496"}}');
        this.preDefinedStyles.add('Heading 3 Char', '{"type":"Character","name":"Heading 3 Char","basedOn":"Default Paragraph Font","characterFormat":{"fontSize":12.0,"fontFamily":"Calibri Light","fontColor": "#1F3763"}}');
        this.preDefinedStyles.add('Heading 4 Char', '{"type":"Character","name":"Heading 4 Char","basedOn":"Default Paragraph Font","characterFormat":{"italic":true,"fontFamily":"Calibri Light","fontColor":"#2F5496"}}');
        this.preDefinedStyles.add('Heading 5 Char', '{"type":"Character","name":"Heading 5 Char","basedOn":"Default Paragraph Font","characterFormat":{"fontFamily":"Calibri Light","fontColor":"#2F5496"}}');
        this.preDefinedStyles.add('Heading 6 Char', '{"type":"Character","name":"Heading 6 Char","basedOn":"Default Paragraph Font","characterFormat":{"fontFamily":"Calibri Light","fontColor":"#1F3763"}}');
        this.preDefinedStyles.add('Heading 7 Char', '{"type":"Character","name":"Heading 7 Char","basedOn":"Default Paragraph Font","characterFormat":{"italic":true,"fontFamily":"Calibri Light","fontColor":"#1F3763"}}');
        this.preDefinedStyles.add('Heading 8 Char', '{"type":"Character","name":"Heading 8 Char","basedOn":"Default Paragraph Font","characterFormat":{"fontSize":10.5,"fontFamily":"Calibri Light","fontColor":"#333333"}}');
        this.preDefinedStyles.add('Heading 9 Char', '{"type":"Character","name":"Heading 9 Char","basedOn":"Default Paragraph Font","characterFormat":{"fontSize":10.5,"italic":true,"fontFamily":"Calibri Light","fontColor":"#333333"}}');
        this.preDefinedStyles.add('Hyperlink', '{"type":"Character","name":"Hyperlink","basedOn":"Default Paragraph Font","next":"Normal","characterFormat":{"fontColor":"#0563C1","underline": "Single"}}');
        this.preDefinedStyles.add('TOC 1', '{"type":"Paragraph","name":"TOC 1","basedOn":"Normal","next":"Normal","paragraphFormat":{"afterSpacing":5.0}}');
        this.preDefinedStyles.add('TOC 2', '{"type":"Paragraph","name":"TOC 2","basedOn":"Normal","next":"Normal","paragraphFormat":{"leftIndent" :11.0,"afterSpacing":5.0}}');
        this.preDefinedStyles.add('TOC 3', '{"type":"Paragraph","name":"TOC 3","basedOn":"Normal","next":"Normal","paragraphFormat":{"leftIndent" :22.0,"afterSpacing":5.0}}');
        this.preDefinedStyles.add('TOC 4', '{"type":"Paragraph","name":"TOC 4","basedOn":"Normal","next":"Normal","paragraphFormat":{"leftIndent" :33.0,"afterSpacing":5.0}}');
        this.preDefinedStyles.add('TOC 5', '{"type":"Paragraph","name":"TOC 5","basedOn":"Normal","next":"Normal","paragraphFormat":{"leftIndent" :44.0,"afterSpacing":5.0}}');
        this.preDefinedStyles.add('TOC 6', '{"type":"Paragraph","name":"TOC 6","basedOn":"Normal","next":"Normal","paragraphFormat":{"leftIndent" :55.0,"afterSpacing":5.0}}');
        this.preDefinedStyles.add('TOC 7', '{"type":"Paragraph","name":"TOC 7","basedOn":"Normal","next":"Normal","paragraphFormat":{"leftIndent" :66.0,"afterSpacing":5.0}}');
        this.preDefinedStyles.add('TOC 8', '{"type":"Paragraph","name":"TOC 8","basedOn":"Normal","next":"Normal","paragraphFormat":{"leftIndent" :77.0,"afterSpacing":5.0}}');
        this.preDefinedStyles.add('TOC 9', '{"type":"Paragraph","name":"TOC 9","basedOn":"Normal","next":"Normal","paragraphFormat":{"leftIndent" :88.0,"afterSpacing":5.0}}');
        this.preDefinedStyles.add('Header', '{"type":"Paragraph","name":"Header","basedOn":"Normal","next":"Header","paragraphFormat":{"afterSpacing":0,"lineSpacing":1,"lineSpacingType":"Multiple"}}');
        this.preDefinedStyles.add('Footer', '{"type":"Paragraph","name":"Footer","basedOn":"Normal","next":"Footer","paragraphFormat":{"afterSpacing":0,"lineSpacing":1,"lineSpacingType":"Multiple"}}');
    }
    /**
     * Opens an existing document for conversion.
     *
     * The type of `data` determines how it is processed:
     * - `WordDocument`: ej2-docx Word document instance.
     * - `Uint8Array` or `ArrayBuffer`: DOCX document bytes.
     * - `string` with `{ format: 'Docx' }`: Base64-encoded DOCX document.
     * - `string` with `{ format: 'Html' }`: HTML content that is converted to a document.
     * - `string` with `{ format: 'Sfdt' }`: SFDT document content. This is also used when no format is given.
     * - `Blob` or `File`: DOCX or SFDT document content.
     *
     * If `data` is `null` or `undefined`, no action is performed.
     * The promise resolves after the document is loaded, laid out, and rendered.
     *
     * @param {string | Uint8Array | ArrayBuffer | Blob | WordDocument} data - Specifies the document content.
     * @param {DocumentFormatType} [format] - Specifies the format of a string input. Ignored for other input types.
     * It is an optional parameter.
     * @returns {Promise<void>} A promise that resolves when rendering is complete.
     */
    public async open(data: string | Uint8Array | ArrayBuffer | Blob | WordDocument, format?: DocumentFormatType): Promise<void> {
        const sections: BodyWidget[] = await this.openInternal(data, format);
        if (isNullOrUndefined(sections)) {
            return;
        }
        await this.layoutAndRender(sections);
    }

    private async layoutAndRender(sections: BodyWidget[]): Promise<void> {
        await this.layout.layoutItems(sections, false);
        if (typeof document === 'undefined') {
            // Node.js has no canvas to draw on; pages are drawn only by exportAsPdf.
            return;
        }
        // for (let i: number = 0; i < this.pages.length; i++) {
        //     const page: Page = this.pages[i as number];
        //     this.render.renderWidgets(page, 0, 0, page.boundingRectangle.width, page.boundingRectangle.height);
        // }
    }

    /**
     * Opens a document from any of the supported inputs and returns its sections without laying them out.
     * An SFDT string is converted before the call returns. A binary or Blob input is read asynchronously,
     * so a Promise is returned.
     * The sections are also stored in `sections`.
     *
     * @private
     * @param {string|Uint8Array|ArrayBuffer|Blob|WordDocument} data Document content.
     * @param {DocumentFormatType} [format] String input format ('Docx' for Base64, 'Sfdt' or 'Html').
     * @returns {Array|Promise} The document sections or a promise that resolves to them.
     */
    public openInternal(
        data: string | Uint8Array | ArrayBuffer | Blob | WordDocument,
        format?: DocumentFormatType
    ): BodyWidget[] | Promise<BodyWidget[]> {
        if (isNullOrUndefined(data)) {
            return undefined;
        }
        if (!isNullOrUndefined(this.getSections())) {
            this.clearDocumentItems();
        }
        if (data instanceof WordDocument) {
            return this.openWordDocument(data);
        }
        if (typeof data === 'string') {
            if (format === 'Docx') {
                return this.openDocxSections(this.base64ToBytes(data));
            }
            if (format === 'Html') {
                // UTF-8 bytes of the HTML text; EJ2-Docx converts them to a document.
                const html: string = unescape(encodeURIComponent(data));
                const bytes: Uint8Array = new Uint8Array(html.length);
                for (let i: number = 0; i < html.length; i++) {
                    bytes[parseInt(i.toString(), 10)] = html.charCodeAt(i);
                }
                return this.openDocxSections(bytes);
            }
            this.openSfdt(data);
            return this.sections;
        }
        if (data instanceof ArrayBuffer) {
            return this.openDocxSections(new Uint8Array(data));
        }
        if (data instanceof Uint8Array) {
            return this.openDocxSections(data);
        }
        if (typeof Blob !== 'undefined' && data instanceof Blob) {
            return this.readBlob(data).then((bytes: Uint8Array): BodyWidget[] | Promise<BodyWidget[]> => {
                const detector: DocxParser = new DocxParser();
                if (detector.isValidDocxData(bytes) || detector.isHtmlData(bytes)) {
                    return this.openDocxSections(bytes);
                }
                this.openSfdt(this.bytesToText(bytes));
                return this.sections;
            });
        }
        if (typeof data === 'object') {
            // An already parsed SFDT object (or a zipped `{ sfdt }` wrapper), as accepted by the SFDT reader.
            this.openSfdt(data as unknown as string);
            return this.sections;
        }
        throw new Error('Unsupported document data. '
            + 'Use a WordDocument, Uint8Array, ArrayBuffer, Base64 string, SFDT string or object, Blob or File.');
    }

    private openWordDocument(document: WordDocument): BodyWidget[] {
        const converter: DocxToDomConverter = new DocxToDomConverter(this);
        // Let the host (DocumentEditor) wrap revisions into its own revision type.
        converter.revisionFactory = this.revisionFactory;
        this.sections = converter.convertDocumentToDom(document);
        return this.sections;
    }

    private async openDocxSections(data: Uint8Array): Promise<BodyWidget[]> {
        await this.openDocx(data);
        return this.sections;
    }

    private openSfdt(sfdt: string): void {
        const incrementalOps: Record<string, object[]> = {};
        this.setDefaultDocumentFormat();
        this.sections = this.parser.convertJsonToDocument(sfdt, incrementalOps);
    }

    private base64ToBytes(base64: string): Uint8Array {
        // The data URL prefix is optional.
        const comma: number = base64.indexOf(',');
        const binary: string = atob((base64.indexOf('data:') === 0 && comma >= 0 ? base64.substring(comma + 1) : base64).replace(/\s/g, ''));
        const bytes: Uint8Array = new Uint8Array(binary.length);
        for (let i: number = 0; i < binary.length; i++) {
            bytes[parseInt(i.toString(), 10)] = binary.charCodeAt(i);
        }
        return bytes;
    }

    private bytesToText(bytes: Uint8Array): string {
        let text: string = '';
        const chunk: number = 8192;
        for (let i: number = 0; i < bytes.length; i += chunk) {
            text += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk) as unknown as number[]);
        }
        // The bytes are UTF-8; decode them to characters.
        try {
            return decodeURIComponent(escape(text));
        } catch (error) {
            return text;
        }
    }

    private readBlob(blob: Blob): Promise<Uint8Array> {
        if (typeof FileReader === 'undefined') {
            // Node.js has no FileReader.
            // The project's TypeScript DOM typings predate Blob.arrayBuffer, so it is typed here.
            return (blob as Blob & { arrayBuffer(): Promise<ArrayBuffer> }).arrayBuffer().then(
                (buffer: ArrayBuffer) => new Uint8Array(buffer));
        }
        return new Promise((resolve: (value: Uint8Array) => void, reject: (reason?: unknown) => void) => {
            const reader: FileReader = new FileReader();
            reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsArrayBuffer(blob);
        });
    }

    /**
     *
     * Opens DOCX data by converting it straight to layout-ready widgets (no SFDT step) using EJ2-Docx.
     * The resulting sections are stored in `sections`.
     *
     * @private
     * @param {Blob | Uint8Array} data - The DOCX file, blob or bytes.
     * @returns {Promise<void>} Resolves when the sections are built.
     */
    public async openDocx(data: Blob | Uint8Array): Promise<void> {
        let bytes: Uint8Array;
        if (data instanceof Uint8Array) {
            bytes = data;
        } else {
            bytes = await this.readBlob(data);
        }
        const parser: DocxParser = new DocxParser();
        const result: DocxParseResult = parser.parseDocx(bytes);
        if (!result.success) {
            const errMsg: string = result.error || 'Unknown error';
            throw new Error(errMsg);
        }
        const converter: DocxToDomConverter = new DocxToDomConverter(this);
        // Let the host (DocumentEditor) wrap revisions into its own revision type.
        converter.revisionFactory = this.revisionFactory;
        this.sections = converter.convertDocumentToDom(result.document);
    }

    /**
     * Copies the active Format Painter cursor onto a canvas attached after the mode starts.
     *
     * @private
     * @param {HTMLElement} element - element
     * @returns {void}
     */
    private syncFormatPainterCursor(element: HTMLElement): void {
        if (isNullOrUndefined(element) || isNullOrUndefined(this.isFormatPainterModule)
            || !this.formatPainterActive) {
            return;
        }
        element.style.cursor = this.viewerContainer && this.viewerContainer.style.cursor
            ? this.viewerContainer.style.cursor : this.formatPainterCursor;
    }
    /**
     * @private
     * @returns {void}
     */
    public clearDocumentItems(): void {
        this.editRanges.clear();
        this.headersFooters = [];
        this.fields = [];
        this.layout.lastScrollUpdatePageIndex = -1;
        this.formFields = [];
        for (let i: number = 0; i < this.comments.length; i++) {
            const commentStart: CommentCharacterElementBox = this.comments[i as number].commentStart;
            if (commentStart) {
                commentStart.destroy();
            }
        }
        this.comments = [];
        this.bookmarks.clear();
        this.endBookmarksUpdated = [];
        this.styles.clear();
        this.stylesMap.clear();
        if (this.pages && this.pages.length > 0) {
            for (let i: number = 0; i < this.pages.length; i++) {
                const page: Page = this.pages[i as number] as Page;
                page.componentDestroy();
            }
            this.pages = [];
        }
        this.authors.clear();
        this.revisionsInternal.clear();
        this.characterFormat.clearFormat();
        this.themeFontLanguage.clearFormat();
        this.paragraphFormat.clearFormat();
        this.setDefaultCharacterValue(this.characterFormat);
        this.setDefaultParagraphValue(this.paragraphFormat);
        this.defaultTabWidth = 36;
        this.userCollection = [];
        this.customXmlData.clear();
        this.fontSubstitutionTable.clear();
        this.images.clear();
        this.contentControlCollection = [];
        this.splittedCellWidgets = [];
        this.endnotes.clear();
        this.footnotes.clear();
        this.footnoteCollection = [];
        this.endnoteCollection = [];
        if (this.lists && this.lists.length > 0) {
            for (let i: number = 0; i < this.lists.length; i++) {
                const list: WList = this.lists[Number(i)] as WList;
                list.clear();
            }
        }
        this.lists = [];
        this.abstractLists = [];
        this.sections = [];
        this.themes = new Themes();
        this.hasThemes = false;
        this.isRestartNumbering = false;
        this.isUpdatedWhileLoadAsync = false;
        this.isFollowedListLayoutRequired = false;
    }
    /**
     * @private
     * @returns {void}
     */
    public setDefaultDocumentFormat(): void {
        if (!isNullOrUndefined(this.editorCharacterFormat)) {
            this.parser.parseCharacterFormat(0, this.editorCharacterFormat, this.characterFormat);
        }
        if (!isNullOrUndefined(this.editorParagraphFormat)) {
            this.parser.parseParagraphFormat(0, this.editorParagraphFormat, this.paragraphFormat);
        }
        if (!isNullOrUndefined(this.documentCharacterFormat)) {
            this.parser.parseCharacterFormat(0, this.documentCharacterFormat, this.characterFormat);
        }
        if (!isNullOrUndefined(this.documentParagraphFormat)) {
            this.parser.parseParagraphFormat(0, this.documentParagraphFormat, this.paragraphFormat);
        }
    }

    /**
     * Initializes core layout components without UI
     *
     * @private
     * @returns {void}
     */
    public initializeComponents(): void {
        // Initialize core layout modules
        this.layout = new Layout(this);
        this.textHelper = new TextHelper(this);

    }
    /**
     * @private
     * @param {WCharacterFormat} characterFormat - characterFormat
     * @returns {void}
     */
    public setDefaultCharacterValue(characterFormat: WCharacterFormat): void {
        characterFormat.bold = false;
        characterFormat.italic = false;
        characterFormat.fontFamily = 'Calibri';
        characterFormat.fontSize = 11;
        characterFormat.underline = 'None';
        characterFormat.strikethrough = 'None';
        characterFormat.fontSizeBidi = 11;
        characterFormat.fontFamilyBidi = 'Calibri';
        characterFormat.baselineAlignment = 'Normal';
        characterFormat.highlightColor = 'NoColor';
        characterFormat.allCaps = false;
    }
    /**
     * @private
     * @param {WParagraphFormat} paragraphFormat - paragraphFormat
     * @returns {void}
     */
    public setDefaultParagraphValue(paragraphFormat: WParagraphFormat): void {
        paragraphFormat.leftIndent = 0;
        paragraphFormat.rightIndent = 0;
        paragraphFormat.firstLineIndent = 0;
        paragraphFormat.textAlignment = 'Left';
        paragraphFormat.beforeSpacing = 0;
        paragraphFormat.afterSpacing = 0;
        paragraphFormat.lineSpacing = 1;
        paragraphFormat.lineSpacingType = 'Multiple';
        paragraphFormat.bidi = false;
        paragraphFormat.keepWithNext = false;
        paragraphFormat.keepLinesTogether = false;
        paragraphFormat.widowControl = true;
        paragraphFormat.outlineLevel = 'BodyText';
    }
    /**
     * @private
     * @param {number} id - id
     * @param {boolean} isNsid - isNsid
     * @returns {WAbstractList} WAbstractList
     */
    public getAbstractListById(id: number, isNsid?: boolean): WAbstractList {
        if (isNullOrUndefined(this.abstractLists)) {
            return undefined;
        }
        for (let i: number = 0; i < this.abstractLists.length; i++) {
            const abstractList: WAbstractList = this.abstractLists[i as number];
            if (!isNullOrUndefined(abstractList)) {
                if (isNsid && abstractList.nsid === id) {
                    return abstractList;
                } else if (abstractList.abstractListId === id) {
                    return abstractList;
                }
            }
        }
        return undefined;
    }
    /**
     * @private
     * @param {number} id - id
     * @param {boolean} isNsid - isNsid
     * @returns {WList} WList
     */
    public getListById(id: number, isNsid?: boolean): WList {
        if (isNullOrUndefined(this.lists)) {
            return undefined;
        }
        for (let i: number = 0; i < this.lists.length; i++) {
            const list: WList = this.lists[i as number];
            if (!isNullOrUndefined(list)) {
                if (isNsid && list.nsid === id) {
                    return list;
                } else if (list.listId === id) {
                    return list;
                }
            }
        }
        return undefined;
    }
    /**
     * @private
     * @param {WListLevel} listLevel - listLevel
     * @returns {number} number
     */
    public static getListLevelNumber(listLevel: WListLevel): number {
        if (listLevel.ownerBase instanceof WLevelOverride) {
            return (listLevel.ownerBase as WLevelOverride).levelNumber;
        } else if (listLevel.ownerBase instanceof WAbstractList && !isNullOrUndefined((listLevel.ownerBase as WAbstractList).levels)) {
            return (listLevel.ownerBase as WAbstractList).levels.indexOf(listLevel);
        } else {
            return -1;
        }
    }
    /**
     * @private
     * @param {ImageElementBox} image - image
     * @returns {string} string
     */
    public getImageString(image: ImageElementBox): string {
        const base64ImageString: string[] = this.images.get(parseInt(image.imageString, 10));
        let imageStr: string;
        if (isNullOrUndefined(base64ImageString) || base64ImageString.length === 0) {
            return '';
        }
        if (image.isMetaFile && LayoutHelperMethods.formatClippedString(base64ImageString[0]).extension !== '.svg') {
            imageStr = base64ImageString[1];
        } else if (LayoutHelperMethods.formatClippedString(base64ImageString[0]).extension === '.tif') {
            imageStr = base64ImageString[1];
        } else {
            imageStr = base64ImageString[0];
        }
        return imageStr;
    }
    /**
     * @private
     * @param {ImageElementBox} image - image
     * @returns {Promise<void>} Promise<void>
     */
    public async addBase64StringInCollection(image: ImageElementBox): Promise<void> {
        let key: number = this.images.length > 0 ? Math.max(...this.images.keys) + 1 : 0;
        let addToCollection: boolean = true;
        const base64ImageString: string[] = [];
        for (let i: number = 0; i < this.images.length; i++) {
            const index: number = this.images.keys[parseInt(i.toString(), 10)];
            const imageStringCol: string[] = this.images.get(index);
            if (image.isMetaFile && image.metaFileImageString === imageStringCol[0]) {
                key = index;
                addToCollection = false;
                break;
            } else if (image.imageString === imageStringCol[0]) {
                key = index;
                addToCollection = false;
                break;
            }
        }
        if (addToCollection) {
            if (image.isMetaFile) {
                base64ImageString.push(!isNullOrUndefined(image.metaFileImageString) ? image.metaFileImageString : image.imageString);
                base64ImageString.push(image.imageString === '' ? image.metaFileImageString : image.imageString);
            } else {
                base64ImageString.push(image.imageString);
            }
            this.images.add(key, base64ImageString);
        }
        if (image.isMetaFile && !isNullOrUndefined(image.metaFileImageString)) {
            image.metaFileImageString = key.toString();
        }
        image.imageString = key.toString();
    }
    /**
     * Gets the bookmarks.
     *
     * @private
     * @param {boolean} includeHidden - includeHidden
     * @returns {string[]} string[]
     */
    public getBookmarks(includeHidden?: boolean): string[] {
        const bookmarks: string[] = [];
        for (let i: number = 0; i < this.bookmarks.keys.length; i++) {
            const bookmark: string = this.bookmarks.keys[Number(i)];
            if (includeHidden || bookmark.indexOf('_') !== 0) {
                bookmarks.push(bookmark);
            }
        }
        return bookmarks;
    }
    /**
     * Converts the specified image data to a Base64 string with the given dimensions.
     *
     * @private
     * @param {string} base64String - Specifies the source Base64 image string.
     * @param {number} width - Specifies the width of the image.
     * @param {number} height - Specifies the height of the image.
     * @returns {Promise<string>} Returns the processed Base64 image string.
     */
    public async getBase64(base64String: string, width: number, height: number): Promise<string> {
        void width;
        void height;
        if (typeof document === 'undefined') {
            // Node.js: no Image or canvas; the PDF canvas decodes the original bytes, so only download them.
            const response: Response = await fetch(base64String, { cache: 'no-cache' });
            const bytes: Uint8Array = new Uint8Array(await response.arrayBuffer());
            let binary: string = '';
            for (let i: number = 0; i < bytes.length; i += 8192) {
                binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192) as unknown as number[]);
            }
            return 'data:' + (response.headers.get('content-type') || 'image/png') + ';base64,' + btoa(binary);
        }
        return new Promise<string>((resolve: (value: string) => void, reject: (reason?: unknown) => void) => {
            const drawImage: HTMLImageElement = new Image();
            drawImage.onload = (): void => {
                const draw: HTMLCanvasElement = document.createElement('canvas');
                draw.width = drawImage.naturalWidth;
                draw.height = drawImage.naturalHeight;
                const context: CanvasRenderingContext2D = draw.getContext('2d');
                context.drawImage(drawImage, 0, 0, drawImage.naturalWidth, drawImage.naturalHeight);
                const imageString: string = draw.toDataURL('image/png', 1);
                resolve(imageString);
            };
            drawImage.onerror = (): void => {
                reject();
            };
            if (base64String && (LayoutHelperMethods.startsWith(base64String, 'http://') || LayoutHelperMethods.startsWith(base64String, 'https://'))) {
                fetch(base64String, { cache: 'no-cache' }).then((response: Response) => {
                    return response.blob();
                }).then((blob: Blob) => {
                    return new Promise((resolve: (value: string | ArrayBuffer) => void, reject: (reason?: unknown) => void) => {
                        const reader: FileReader = new FileReader();
                        reader.onloadend = () => { return resolve(reader.result); };
                        reader.onerror = reject;
                        reader.readAsDataURL(blob);
                    });
                }).then((dataUrl: string) => {
                    drawImage.src = dataUrl as string;
                }).catch(() => {
                    reject();
                });
            }
        });
    }
    /**
     * Stores the setTimeOut id when asynchronous process.
     *
     * @private
     * @param {number} loadId - loadId
     * @param {number} timeoutId - timeoutId
     * @returns {void}
     */
    public storeTimeoutId(loadId: number, timeoutId: number): void {
        if (!this.scheduledTimeouts[loadId as number]) {
            this.scheduledTimeouts[loadId as number] = [];
        }
        this.scheduledTimeouts[loadId as number].push(timeoutId);
    }

    /**
     * @private
     * @param {string} hexColor - hexColor
     * @param {number} opacity - opacity
     * @returns {string} string
     */
    public convertColorToRGBA(hexColor: string, opacity: number): string {
        const hex: string = hexColor.replace('#', '');
        const r: number = parseInt(hex.substring(0, 2), 16);
        const g: number = parseInt(hex.substring(2, 4), 16);
        const b: number = parseInt(hex.substring(4, 6), 16);
        const clampedOpacity: number = Math.max(0, Math.min(1, opacity));
        return `rgba(${r}, ${g}, ${b}, ${clampedOpacity})`;
    }

    /**
     * @private
     * @param {string} author - author
     * @returns {string} string
     */
    public getAuthorColor(author: string): string {
        if (this.authors.containsKey(author)) {
            return this.authors.get(author);
        }
        const color: string = this.generateRandomColor();
        this.authors.add(author, color);
        return color;
    }

    /**
     * @private
     * @returns {string} string
     */
    public generateRandomColor(): string {
        const defaultColors: string[] = ['#b5082e',  //dark red
            '#0e76b1',                          //sky blue
            '#bb00ff',                          //purple
            '#c14f16',                          //dark orange
            '#128317',                          //green
            '#881824',                          //brown
            '#a26400',                          //dark yellow
            '#50565e'];                         //dark grey
        let userColors: string[] = defaultColors;
        const revisionSettings: RevisionSettingsModel = this.documentEditorSettings.revisionSettings;
        if (!isNullOrUndefined(revisionSettings) && !isNullOrUndefined(revisionSettings.revisionColors)
            && revisionSettings.revisionColors.length > 0) {
            const validColors: string[] = revisionSettings.revisionColors.filter(
                (color: string) => !isNullOrUndefined(color) && color !== '');
            if (validColors.length > 0) {
                userColors = validColors;
            }
        }
        return userColors[(this.authors.length % userColors.length)];
    }

    /**
     * @private
     * @param {Page} page - page
     * @returns {number} number
     */
    public getPageWidth(page: Page): number {
        const width: number = page.boundingRectangle.width;
        return width;
    }

    /**
     * Removes specified page.
     *
     * @private
     * @param {Page} page - Specifies page to remove
     * @returns {void}
     */
    public removePage(page: Page): void {
        if (this.currentPage === page) {
            this.currentPage = undefined;
        }
        if (page.headerWidgetIn) {
            page.headerWidgetIn.page = undefined;
        }
        if (page.footerWidgetIn) {
            page.footerWidgetIn.page = undefined;
        }
        if (page.headerWidget && page.headerWidget.page === page) {
            page.headerWidget.page = undefined;
        }
        if (page.footerWidget && page.footerWidget.page === page) {
            page.footerWidget.page = undefined;
        }
        const index: number = this.pages.indexOf(page);
        if (index > -1) {
            this.pages.splice(index, 1);
        }
        //this.removeRenderedPages();
        if (!isNullOrUndefined((this.viewer as PageLayoutHelper).visiblePages)) {
            if (((this.viewer as PageLayoutHelper).visiblePages).indexOf(page) > -1) {
                const pageIndex: number = ((this.viewer as PageLayoutHelper).visiblePages).indexOf(page);
                ((this.viewer as PageLayoutHelper).visiblePages).splice(pageIndex, 1);
            }
        }
        // (viewer as PageLayoutHelper).visiblePages.remove(page);
        let height: number = 0;
        for (let i: number = 0; i < this.pages.length; i++) {
            height = height + this.pages[i as number].boundingRectangle.height;
        }
        //Updates the vertical height.
        height -= page.boundingRectangle.height + 20;
        //ToDo:Update horizontal width, if removed page has max width.
        let top: number = 20;
        if (index > 0) {
            top += this.pages[index - 1].boundingRectangle.bottom;
        }
        if (index !== -1) {
            for (let i: number = index; i < this.pages.length; i++) {
                //Update bounding rectangle of next pages in collection.
                page = this.pages[i as number];
                page.boundingRectangle = new Rect(page.boundingRectangle.x, top, page.boundingRectangle.width,
                                                  page.boundingRectangle.height);
                top = page.boundingRectangle.bottom + 20;
                if (page.bodyWidgets.length > 0 && !isNullOrUndefined(page.bodyWidgets[0].firstChild) &&
                !(page.bodyWidgets[0].firstChild instanceof TableWidget && page.bodyWidgets[0].firstChild.header)) {
                    page.repeatHeaderRowTableWidget = false;
                }
            }
        }
    }
    /**
     * Inserts page in specified index.
     *
     * @private
     * @param {number} index - Specifes index to insert page
     * @param {Page} page - Page to insert.
     * @returns {void}
     */
    public insertPage(index: number, page: Page): void {
        let isPageMoved: boolean = false;
        if (this.pages.indexOf(page) !== index) {
            isPageMoved = true;
        }
        if (this.pages.indexOf(page) > -1) {
            this.pages.splice(this.pages.indexOf(page), 1);
        }
        this.pages.splice(index, 0, page);
        let top: number = 20;
        if (index > 0) {
            top += this.pages[index - 1].boundingRectangle.bottom;
        }
        for (let i: number = index; i < this.pages.length; i++) {
            //Update bounding rectangle of next pages in collection.
            page = this.pages[i as number];
            if (isPageMoved) {
                page.currentPageNum = 1;
            }
            page.boundingRectangle = new Rect(page.boundingRectangle.x, top, page.boundingRectangle.width, page.boundingRectangle.height);
            top = page.boundingRectangle.bottom + 20;
        }
    }

    /**
     * @private
     * @param {boolean} skipEndLayout - skipEndLayout
     * @returns {void}
     */
    public removeEmptyPages(skipEndLayout?: boolean): void {
        let scrollToLastPage: boolean = false;
        let isLayoutEndnote: boolean = false;
        const pageIndex: number = !isNullOrUndefined(this.editorProperties.selectionStartPage)
            ? this.editorProperties.selectionStartPage - 1
            : -1;
        for (let j: number = 0; j < this.pages.length; j++) {
            const page: Page = this.pages[Number(j)];
            for (let i: number = 0; i < page.bodyWidgets.length; i++) {
                const bodyWidget: BodyWidget = page.bodyWidgets[Number(i)];
                if (page.bodyWidgets.length === 0 || bodyWidget.childWidgets.length === 0) {
                    if (page.bodyWidgets.length >= 1) {
                        const startindex: number = page.bodyWidgets.indexOf(bodyWidget);
                        page.bodyWidgets.splice(startindex, 1);
                        i--;
                    }
                }
            }
            if (page.bodyWidgets.length <= 0) {
                if (j === this.pages.length - 1 && (this.viewer as PageLayoutHelper).visiblePages.indexOf(page) !== -1) {
                    scrollToLastPage = true;
                }
                if (!isNullOrUndefined(page.endnoteWidget) && page.endnoteWidget.bodyWidgets.length > 0) {
                    const endnote: FootNoteWidget = page.endnoteWidget;
                    const previousPage: Page = page.previousPage;
                    if (!isNullOrUndefined(previousPage)) {
                        if (isNullOrUndefined(previousPage.endnoteWidget)) {
                            previousPage.endnoteWidget = new FootNoteWidget();
                            previousPage.endnoteWidget.footNoteType = 'Endnote';
                            previousPage.endnoteWidget.page = previousPage;
                        }
                        for (let k: number = 0; k < endnote.bodyWidgets.length; k++) {
                            const bodyWidget: BlockContainer = endnote.bodyWidgets[k as number];
                            let isCombined: boolean = false;
                            if (previousPage.endnoteWidget.bodyWidgets.length > 0) {
                                const lastBodyWidget: BodyWidget =
                                previousPage.endnoteWidget.bodyWidgets[previousPage.endnoteWidget.bodyWidgets.length - 1];
                                if (bodyWidget.index === lastBodyWidget.index &&
                                    bodyWidget.footNoteReference === lastBodyWidget.footNoteReference) {
                                    lastBodyWidget.combineWidget(this.viewer);
                                    endnote.bodyWidgets.splice(k, 1);
                                    isCombined = true;
                                }
                            }
                            if (!isCombined) {
                                endnote.bodyWidgets.splice(k, 1);
                                bodyWidget.index = previousPage.endnoteWidget.bodyWidgets.length;
                                previousPage.endnoteWidget.bodyWidgets.push(bodyWidget);
                                bodyWidget.containerWidget = previousPage.endnoteWidget;
                                bodyWidget.page = previousPage;
                            }
                            k--;
                        }
                        if (!isNullOrUndefined(page.endnoteWidget) && page.endnoteWidget.bodyWidgets.length === 0) {
                            page.endnoteWidget = undefined;
                        }
                        isLayoutEndnote = true;
                        scrollToLastPage = false;
                    }
                }
                if (this.pages.indexOf(page) !== -1 && !isNullOrUndefined(this.pages[j as number])) {
                    this.removePage(this.pages[j as number]);
                }
                j--;
            }

        }
        if (!isNullOrUndefined(this.pages[pageIndex as number])) {
            const page: Page = this.pages[pageIndex as number];
            if (page.headerWidget) {
                page.headerWidget.page = page;
            }
            if (page.footerWidget) {
                page.footerWidget.page = page;
            }
        }
        if (isLayoutEndnote && !skipEndLayout) {
            this.layout.reLayoutEndnote();
        }
        if (scrollToLastPage) {
            this.scrollToBottom(this.selectionPage);
        }
    }

    /**
     * @private
     * @param {Page} page - page
     * @returns {void}
     */
    public scrollToBottom(page: Page): void {
        if (isNullOrUndefined(page) || isNullOrUndefined(page.boundingRectangle)) {
            return;
        }
        const containerHeight: number = this.visibleBounds.height;
        this.viewerContainer.scrollTop = page.boundingRectangle.bottom - containerHeight;
    }
    /**
     * @private
     * @param {FieldElementBox} fieldBegin - fieldBegin
     * @param {Page} page - page
     * @returns {string} string
     */
    public getFieldResult(fieldBegin: FieldElementBox, page: Page): string {
        if (!isNullOrUndefined(page) && !isNullOrUndefined(fieldBegin)) {
            const fieldCode: string = this.editorProperties.getFieldCode(fieldBegin);
            const fieldCodes: string[] = fieldCode.split('*');
            let fieldCategory: string = fieldCodes[0].replace(/[^\w\s]/gi, '').trim().toLowerCase();
            let fieldPattern: string = '';
            if (fieldCodes.length > 1) {
                if (fieldCodes[1] !== ' MERGEFORMAT') {
                    fieldPattern = fieldCodes[1].replace(/[^\w\s]/gi, '').trim();
                }
            }
            if (fieldPattern === '') {
                fieldPattern = page.bodyWidgets[0].sectionFormat.pageNumberStyle;
            }
            if (fieldCategory.indexOf(' ') !== -1) {
                fieldCategory = fieldCategory.split(' ')[0];
            }
            switch (fieldCategory) {
            case 'page':
            {
                if (page.bodyWidgets[0].sectionFormat.restartPageNumbering && page.sectionIndex !== 0) {
                    const currentSectionIndex: number = page.sectionIndex;
                    const previousPage: Page = page.previousPage;
                    this.isRestartNumbering = true;
                    if (currentSectionIndex !== previousPage.sectionIndex &&
                        previousPage.bodyWidgets[previousPage.bodyWidgets.length - 1].sectionIndex !== currentSectionIndex) {
                        page.currentPageNum = (page.bodyWidgets[0].sectionFormat.pageStartingNumber);
                        return this.getFieldText(fieldPattern, page.currentPageNum);
                    }
                    if (previousPage.currentPageNum === 1 && currentSectionIndex !== previousPage.sectionIndex ||
                            (currentSectionIndex === previousPage.sectionIndex &&
                                previousPage.footerWidget.headerFooterType === 'FirstPageFooter')) {
                        previousPage.currentPageNum = (page.bodyWidgets[0].sectionFormat.pageStartingNumber);
                    }
                    page.currentPageNum = previousPage.currentPageNum + 1;
                    return this.getFieldText(fieldPattern, page.currentPageNum);
                } else if (page.bodyWidgets[0].sectionFormat.restartPageNumbering && page.sectionIndex === 0) {
                    page.currentPageNum = page.bodyWidgets[0].sectionFormat.pageStartingNumber + page.index;
                    return this.getFieldText(fieldPattern, page.currentPageNum);
                }
                let previousPage: Page = page.previousPage;
                let pageStartIndex: number = -1;
                let restartPageNumber: boolean = false;
                if (!isNullOrUndefined(page.previousPage)) {
                    restartPageNumber = page.previousPage.bodyWidgets[0].sectionFormat.restartPageNumbering;
                }
                if (previousPage && page.sectionIndex !== previousPage.sectionIndex
                        && previousPage.bodyWidgets[0].sectionFormat.restartPageNumbering && previousPage.currentPageNum === 1) {
                    while (previousPage) {
                        if (!isNullOrUndefined(previousPage.previousPage) &&
                        previousPage.sectionIndex === previousPage.previousPage.sectionIndex) {
                            previousPage = previousPage.previousPage;
                            pageStartIndex = previousPage.index;
                        } else {
                            break;
                        }
                    }
                }
                if (!restartPageNumber && pageStartIndex >= 0 &&
                    page.previousPage.bodyWidgets[0].sectionFormat.pageStartingNumber +
                    (page.previousPage.index - pageStartIndex) !== page.previousPage.currentPageNum) {
                    page.currentPageNum = page.index + 1;
                } else if (!isNullOrUndefined(page.previousPage) &&
                ((page.previousPage.bodyWidgets[0].sectionFormat.restartPageNumbering &&
                    page.previousPage.currentPageNum !== 1)
                        || (this.isRestartNumbering && page.previousPage.currentPageNum !== 1))) {
                    if (page.previousPage.bodyWidgets[0].sectionFormat.restartPageNumbering) {
                        this.isRestartNumbering = true;
                    }
                    page.currentPageNum = page.previousPage.currentPageNum + 1;
                } else {
                    if (!isNullOrUndefined(previousPage)) {
                        // Traverse backwards to locate the correct anchor page for numbering.
                        while (previousPage.previousPage) {
                            //If the previous page currentPageNum is 1 and the previous page's page number is not restarted.
                            if (previousPage && previousPage.currentPageNum === 1 &&
                                !previousPage.bodyWidgets[0].sectionFormat.restartPageNumbering) {
                                previousPage = previousPage.previousPage;
                            }
                            //If the the current page's page number is restarted. But, the current page section format is equal to previous page section format.
                            else if (previousPage.bodyWidgets[0].sectionFormat.restartPageNumbering &&
                                previousPage.bodyWidgets[0].sectionFormat ===
                                previousPage.previousPage.bodyWidgets[0].sectionFormat) {
                                previousPage = previousPage.previousPage;
                            }
                            else {
                                break;
                            }
                        }
                        //If previousPage exists, the previous page's page number is restarted and its currentPageNum is 1.
                        if (previousPage && previousPage.bodyWidgets[0].sectionFormat.restartPageNumbering &&
                            previousPage.currentPageNum === 1) {
                            page.currentPageNum = previousPage.bodyWidgets[0].sectionFormat.pageStartingNumber +
                            (page.index - previousPage.index);
                        }
                        //If previousPage exists, the previous page's currentPageNumber is not equal to 1.
                        else if (previousPage && previousPage.currentPageNum !== 1) {
                            page.currentPageNum = previousPage.currentPageNum + (page.index - previousPage.index);
                        }
                        else {
                            page.currentPageNum = page.index + 1;
                        }
                    }
                    else {
                        page.currentPageNum = page.index + 1;
                    }
                }
                return this.getFieldText(fieldPattern, page.currentPageNum);
            }
            case 'numpages':
                return this.getFieldText(fieldPattern, page.documentHelper.pages.length);
            case 'sectionpages':
            {
                const currentSectionIndex: number = page.sectionIndex;
                let currentPageCount: number = 0;
                for (let i: number = 0; i < page.documentHelper.pages.length; i++) {
                    if (page.documentHelper.pages[i as number].sectionIndex === currentSectionIndex) {
                        currentPageCount++;
                    } else if (currentPageCount !== 0) {
                        break;
                    }
                }
                return this.getFieldText(fieldPattern, currentPageCount);
            }
            default:
                break;
            }
        }
        return '';
    }
    private getFieldText(pattern: string, value: number): string {
        switch (pattern) {
        case 'ALPHABETIC':
            return this.layout.getAsLetter(value).toUpperCase();
        case 'alphabetic':
            return this.layout.getAsLetter(value).toLowerCase();
        case 'roman':
            return this.layout.getAsRoman(value).toLowerCase();
        case 'ROMAN':
            return this.layout.getAsRoman(value).toUpperCase();
        case 'RomanUpper':
            return this.layout.getAsRoman(value).toUpperCase();
        case 'RomanLower':
            return this.layout.getAsRoman(value).toLowerCase();
        case 'LetterUpper':
            return this.layout.getAsLetter(value).toUpperCase();
        case 'LetterLower':
            return this.layout.getAsLetter(value).toLowerCase();
        case 'Ordinal':
            return value.toString() + this.getEnglishOrdinalSuffix(value);
        case 'CardinalText':
        case 'CardText':
            return this.getEnglishNumberWords(value, false);
        case 'OrdinalText':
        case 'OrdText':
            return this.getEnglishNumberWords(value, true);
        case 'NumberInDash':
            return '- ' + value.toString() + ' -';
        case 'Chicago':
            return this.getChicagoSymbol(value);
        default:
            return value.toString();
        }
    }
    private getEnglishOrdinalSuffix(value: number): string {
        const lastTwo: number = value % 100;
        if (lastTwo >= 11 && lastTwo <= 13) {
            return 'th';
        }
        const suffixes: { [key: number]: string } = { 1: 'st', 2: 'nd', 3: 'rd' };
        return suffixes[value % 10] || 'th';
    }
    /**
     * Chicago style: * † ‡ § then the same symbols doubled, tripled and so on.
     *
     * @param {number} value - Footnote number.
     * @returns {string} The corresponding Chicago-style symbol sequence.
     */
    private getChicagoSymbol(value: number): string {
        const symbols: string[] = ['*', '\u2020', '\u2021', '\u00A7'];
        if (value < 1) {
            return value.toString();
        }
        const symbol: string = symbols[(value - 1) % symbols.length];
        let result: string = '';
        for (let i: number = 0; i <= Math.floor((value - 1) / symbols.length); i++) {
            result += symbol;
        }
        return result;
    }
    /**
     * Writes a number below one million in English words, as the cardinal (one)
     * or the ordinal (first) form.
     *
     * @param {number} value - Number to convert.
     * @param {boolean} ordinal - Indicates whether to return the ordinal form.
     * @returns {string} The number written in English words.
     */
    private getEnglishNumberWords(value: number, ordinal: boolean): string {
        if (value < 0 || value >= 1000000) {
            return value.toString();
        }
        const ones: string[] = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
            'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
        const tens: string[] = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
        const words: string[] = [];
        const rest: number = value % 1000;
        const thousands: number = Math.floor(value / 1000);
        if (thousands > 0) {
            words.push(this.getEnglishNumberWords(thousands, false) + ' thousand');
        }
        if (Math.floor(rest / 100) > 0) {
            words.push(ones[Math.floor(rest / 100)] + ' hundred');
        }
        const below: number = rest % 100;
        if (below > 0 || words.length === 0) {
            words.push(below < 20 ? ones[below as number] : tens[Math.floor(below / 10)] + (below % 10 ? '-' + ones[below % 10] : ''));
        }
        let text: string = words.join(' ');
        if (ordinal) {
            const irregular: { [key: string]: string } = {
                one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth'
            };
            const match: RegExpMatchArray | null = text.match(/([a-z]+)$/);
            const last: string = match ? match[1] : '';
            if (irregular[last as string]) {
                text = text.slice(0, text.length - last.length) + irregular[last as string];
            } else if (/y$/.test(last)) {
                text = text.slice(0, text.length - 1) + 'ieth';
            } else {
                text += 'th';
            }
        }
        return text.charAt(0).toUpperCase() + text.slice(1);
    }
    /**
     * Get Next paragraph in block
     *
     * @private
     * @param {BlockWidget} block - block
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getNextParagraphBlock(block: BlockWidget): ParagraphWidget {
        if (block.nextRenderedWidget instanceof ParagraphWidget) {
            return block.nextRenderedWidget as ParagraphWidget;
        } else if (block.nextRenderedWidget instanceof TableWidget) {
            return this.getFirstParagraphInFirstCell((block.nextRenderedWidget as TableWidget));
        }
        if ((block as BlockWidget).containerWidget instanceof TableCellWidget) {
            return this.getNextParagraphCell(((block as BlockWidget).containerWidget as TableCellWidget));
        } else if ((block as BlockWidget).containerWidget instanceof BodyWidget) {
            return this.getNextParagraph((block as BlockWidget).containerWidget as BodyWidget);
        } else if (block.containerWidget instanceof HeaderFooterWidget && this.editorProperties.isMoveDownOrMoveUp) {
            return this.getFirstBlockInNextHeaderFooter(block);
        }
        return undefined;
    }
    /**
     * Get Next paragraph from cell
     *
     * @private
     * @param {TableCellWidget} cell - cell
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getNextParagraphCell(cell: TableCellWidget): ParagraphWidget {
        if ((cell as TableCellWidget).nextRenderedWidget && cell.nextRenderedWidget instanceof TableCellWidget) {
            if (cell.rowIndex === cell.nextRenderedWidget.rowIndex) {
                //Return first paragraph in cell.
                cell = cell.nextRenderedWidget as TableCellWidget;
                if (cell.getSplitWidgets()[0] instanceof TableCellWidget) {
                    for (const widget of cell.getSplitWidgets()) {
                        cell = widget as TableCellWidget;
                        if (cell.firstChild) {
                            break;
                        }
                    }
                }
                const block: BlockWidget = cell.firstChild as BlockWidget;
                if (block) {
                    return this.getFirstParagraphBlock(block);
                } else {
                    return this.getNextParagraphCell(cell);
                }
            } else {
                cell = cell.nextRenderedWidget;
                return this.getNextParagraphCell(cell);
            }
        } else if (cell.nextSplitWidget && cell.nextSplitWidget.childWidgets.length === 0) {
            cell = cell.getSplitWidgets().pop() as TableCellWidget;
        }
        return this.getNextParagraphRow((cell as TableCellWidget).containerWidget as BlockWidget);
    }
    /**
     * Get next paragraph in bodyWidget
     *
     * @private
     * @param {BodyWidget} section - section
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getNextParagraph(section: BodyWidget): ParagraphWidget {
        if (section.nextRenderedWidget instanceof BodyWidget) {
            const block: BlockWidget = (section.nextRenderedWidget as BodyWidget).childWidgets[0] as BlockWidget;
            return this.getFirstParagraphBlock(block);
        }
        return undefined;
    }
    /**
     * @private
     * @param {BlockWidget} block - block
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getFirstBlockInNextHeaderFooter(block: BlockWidget): ParagraphWidget {
        const headerFooter: HeaderFooterWidget = block.containerWidget as HeaderFooterWidget;
        let nextBlock: BlockWidget;
        if (headerFooter.headerFooterType.indexOf('Header') !== -1) {
            nextBlock = headerFooter.page.footerWidget.firstChild as BlockWidget;
        } else if (headerFooter.page.nextPage) {
            const nextPage: Page = headerFooter.page.nextPage;
            const headerWidget: HeaderFooterWidget = nextPage.headerWidget;
            headerWidget.page = nextPage;
            if (nextPage.footerWidget) {
                nextPage.footerWidget.page = nextPage;
            }
            nextBlock = headerWidget.firstChild as BlockWidget;
        } else {
            return undefined;
        }
        if (nextBlock instanceof ParagraphWidget) {
            return nextBlock;
        } else {
            return this.getFirstBlockInFirstCell(nextBlock as TableWidget) as ParagraphWidget;
        }
    }
    /**
     * Get next paragraph for row
     *
     * @private
     * @param {BlockWidget} row - row
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getNextParagraphRow(row: BlockWidget): ParagraphWidget {
        if (!isNullOrUndefined(row.nextRenderedWidget)) {
            let cell: TableCellWidget = (row.nextRenderedWidget as TableRowWidget).childWidgets[0] as TableCellWidget;
            while (cell.childWidgets.length === 0 && !isNullOrUndefined(cell.previousSplitWidget) &&
            !isNullOrUndefined(cell.nextRenderedWidget) && cell.nextRenderedWidget instanceof TableCellWidget) {
                cell = cell.nextRenderedWidget as TableCellWidget;
            }
            const block: BlockWidget = cell.childWidgets[0] as BlockWidget;
            if (isNullOrUndefined(block)) {
                return this.getNextParagraphCell(cell);
            }
            return this.getFirstParagraphBlock(block);
        }
        return this.getNextParagraphBlock((row as TableRowWidget).ownerTable) as ParagraphWidget;
    }
    /**
     * @private
     * @param {TableWidget} table - table
     * @returns {BlockWidget} BlockWidget
     */
    public getFirstBlockInFirstCell(table: TableWidget): BlockWidget {
        if (table.childWidgets.length > 0) {
            const firstrow: TableRowWidget = table.childWidgets[0] as TableRowWidget;
            for (let i: number = 0; i < firstrow.childWidgets.length; i++) {
                const firstcell: TableCellWidget = firstrow.childWidgets[i as number] as TableCellWidget;
                if (firstcell.childWidgets.length > 0) {
                    return firstcell.childWidgets[0] as BlockWidget;
                }
            }
        }
        return undefined;
    }

    /**
     * Destroys the internal objects maintained for control.
     *
     * @private
     * @returns {void}
     */
    public destroy(): void {

        if (this.styles) {
            this.styles.destroy();
            this.styles = undefined;
        }
        if (this.stylesMap) {
            this.stylesMap.destroy();
            this.stylesMap = undefined;
        }
        if (this.characterFormat) {
            this.characterFormat.destroy();
            this.characterFormat = undefined;
        }
        if (this.themeFontLanguage) {
            this.themeFontLanguage.destroy();
            this.themeFontLanguage = undefined;
        }
        if (this.paragraphFormat) {
            this.paragraphFormat.destroy();
            this.paragraphFormat = undefined;
        }
        if (this.pages && this.pages.length > 0) {
            for (let i: number = 0; i < this.pages.length; i++) {
                const page: Page = this.pages[i as number];
                page.componentDestroy();
            }
            this.pages = [];
        }
        this.pages = undefined;
        if (this.lists && this.lists.length > 0) {
            for (let i: number = 0; i < this.lists.length; i++) {
                const list: WList = this.lists[Number(i)];
                list.destroy();
            }
            this.lists = [];
        }
        this.lists = undefined;
        if (this.abstractLists && this.abstractLists.length > 0) {
            for (let i: number = 0; i < this.abstractLists.length; i++) {
                const abstractList: WAbstractList = this.abstractLists[Number(i)];
                if (!isNullOrUndefined(abstractList)) {
                    abstractList.destroy();
                }
            }
        }
        this.abstractLists = [];
        this.abstractLists = undefined;
        this.fieldStacks = [];
        this.fieldStacks = undefined;
        this.splittedCellWidgets = [];
        this.splittedCellWidgets = undefined;
        this.fields = [];
        this.fields = undefined;
        if (!isNullOrUndefined(this.renderedLists)) {
            this.renderedLists.destroy();
        }
        this.renderedLists = undefined;
        if (!isNullOrUndefined(this.authors)) {
            this.authors.destroy();
        }
        this.authors = undefined;
        if (!isNullOrUndefined(this.revisionsInternal)) {
            this.revisionsInternal.destroy();
        }
        this.revisionsInternal = undefined;
        if (!isNullOrUndefined(this.preDefinedStyles)) {
            this.preDefinedStyles.destroy();
        }
        this.preDefinedStyles = undefined;
        if (!isNullOrUndefined(this.bookmarks)) {
            this.bookmarks.destroy();
        }
        this.bookmarks = undefined;
        if (!isNullOrUndefined(this.editRanges)) {
            this.editRanges.destroy();
        }
        this.editRanges = undefined;
        if (!isNullOrUndefined(this.customXmlData)) {
            this.customXmlData.destroy();
        }
        if (!isNullOrUndefined(this.images)) {
            this.images.destroy();
        }
        if (!isNullOrUndefined(this.fontSubstitutionTable)) {
            this.fontSubstitutionTable.destroy();
        }
        this.fontSubstitutionTable = undefined;
        this.customXmlData = undefined;
        this.images = undefined;
        this.blockToShift = undefined;

        if (this.comments && this.comments.length > 0) {
            for (let i: number = 0; i < this.comments.length; i++) {
                const comment: CommentElementBox = this.comments[Number(i)];
                comment.destroy();
            }
            this.comments = [];
        }
        this.comments = undefined;
        if (this.contentControlCollection && this.contentControlCollection.length > 0) {
            for (let i: number = 0; i < this.contentControlCollection.length; i++) {
                const contentControl: ContentControl = this.contentControlCollection[Number(i)];
                if (!isNullOrUndefined(contentControl)) {
                    contentControl.destroy();
                }
            }
        }
        this.contentControlCollection = [];
        this.contentControlCollection = undefined;
        this.renderedLevelOverrides = [];
        this.renderedLevelOverrides = undefined;
        this.headersFooters = [];
        this.headersFooters = undefined;
        this.listParagraphs = [];
        this.listParagraphs = undefined;
        this.formFields = [];
        this.formFields = undefined;
        this.fieldCollection = [];
        this.fieldCollection = undefined;
        this.userCollection = [];
        this.userCollection = undefined;
        if (this.footnotes) {
            this.footnotes.componentDestroy();
            this.footnotes = undefined;
        }
        if (this.endnotes) {
            this.endnotes.componentDestroy();
            this.endnotes = undefined;
        }
        this.footnoteCollection = [];
        this.footnoteCollection = undefined;
        this.endnoteCollection = [];
        this.endnoteCollection = undefined;

        if (this.layout) {
            this.layout.destroy();
        }
        this.layout = undefined;

        if (this.textHelper) {
            this.textHelper.destroy();
        }
        this.textHelper = undefined;
        if (!isNullOrUndefined(this.textMeasureHelper)) {
            this.textMeasureHelper.destroy();
            this.textMeasureHelper = undefined;
        }
        if (!isNullOrUndefined(this.parser)) {
            this.parser.destroy();
            this.parser = undefined;
        }
        if (!isNullOrUndefined(this.render)) {
            this.render.destroy();
            this.render = undefined;
        }
        if (!isNullOrUndefined(this.viewer)) {
            this.viewer.destroy();
            this.viewer = undefined;
        }
        if (!isNullOrUndefined(this.revisionHelper)) {
            this.revisionHelper.destroy();
            this.revisionHelper = undefined;
        }
        if (!isNullOrUndefined(this.themes)) {
            this.themes.destroy();
            this.themes = undefined;
        }
        if (!isNullOrUndefined(this.selectionCanvasIn) && !isNullOrUndefined(this.selectionCanvasIn.parentElement)) {
            this.selectionCanvasIn.parentElement.removeChild(this.selectionCanvasIn);
        }
        this.selectionCanvasIn = undefined;
        if (!isNullOrUndefined(this.containerCanvasIn) && !isNullOrUndefined(this.containerCanvasIn.parentElement)) {
            this.containerCanvasIn.parentElement.removeChild(this.containerCanvasIn);
        }
        this.containerCanvasIn = undefined;
        this.sections = [];
        this.sections = undefined;
        this.tableLefts = [];
        this.tableLefts = undefined;
        this.endBookmarksUpdated = [];
        this.endBookmarksUpdated = undefined;
        this.cachedPages = [];
        this.cachedPages = undefined;
        this.scheduledTimeouts = {};
        this.scheduledTimeouts = undefined;
        this.visibleBoundsIn = undefined;

        // Drop editor-owned references. Do not destroy them; the editor still owns them.
        this.editorProperties = undefined;
        this.documentEditorSettings = undefined;
        this.documentSettings = undefined;
        this.viewerContainer = undefined;
        this.pageContainer = undefined;
        this.elementIn = undefined;
        this.hostElement = undefined;
        this.selectionPage = undefined;
        this.selectionEndParagraph = undefined;
        this.selectionCharacterFormat = undefined;
        this.editorCharacterFormat = undefined;
        this.editorParagraphFormat = undefined;
        this.documentCharacterFormat = undefined;
        this.documentParagraphFormat = undefined;
        this.lockedPictureContentControl = undefined;
        this.L10n = undefined;
        this.defaultLocale = undefined;
        this.hooks.onRevisionConstructed = undefined;
        this.hooks.onUpdateScrollBars = undefined;
        this.hooks.onProcessAsyncPageUpdate = undefined;
        this.hooks.onPerformUpdateAfterLoad = undefined;
        this.hooks.onUpdateBookmarkCollection = undefined;
        this.hooks.onInsertContentControl = undefined;
        this.hooks.onCommentSelected = undefined;
        this.hooks.isBlockExistAfter = undefined;
        this.hooks.getSelectionOffsets = undefined;
        this.hooks.selectRange = undefined;
        this.hooks.onTriggerSpellChecker = undefined;
        this.hooks = undefined;

        this.heightInfoCollection = undefined;
        this.isRestartNumbering = false;
        this.currentDocumentLoadId = 0;
    }
    /**
     * @private
     * @param {ParagraphWidget} paragraph - paragraph
     * @returns {BorderRenderInfo} BorderRenderInfo
     */
    public canRenderBorder(paragraph: ParagraphWidget): BorderRenderInfo {
        let skipTopBorder: boolean = false;
        let skipBottomBorder: boolean = false;
        let isSameTopBorder: boolean;
        let isSameBottomBorder: boolean;
        let isSameLeftBorder: boolean;
        let isSameRightBorder: boolean;
        const previousBlock: BlockWidget = paragraph.previousRenderedWidget as BlockWidget;
        const nextBlock: BlockWidget = paragraph.nextRenderedWidget as BlockWidget;
        const previousSplitWidget: Widget = paragraph.previousSplitWidget;
        if (!isNullOrUndefined(previousBlock) && !isNullOrUndefined(previousSplitWidget) && previousBlock === previousSplitWidget) {
            skipTopBorder = true;
        }
        const nextSplitWidget: Widget = paragraph.nextSplitWidget;
        if (!isNullOrUndefined(nextBlock) && !isNullOrUndefined(nextSplitWidget) && nextBlock === nextSplitWidget) {
            skipBottomBorder = true;
        }
        if ((skipTopBorder && skipBottomBorder) ||
            (skipTopBorder && isNullOrUndefined(nextBlock)) ||
            (skipBottomBorder && isNullOrUndefined(previousBlock))) {
            return { skipTopBorder, skipBottomBorder };
        }
        const paragraphX: number = this.getParagraphLeftPosition(paragraph);
        let previousBlockX: number = 0;
        let nextBlockX: number = 0;
        if (!skipTopBorder && !isNullOrUndefined(previousBlock) && previousBlock instanceof ParagraphWidget) {
            previousBlockX = this.getParagraphLeftPosition(previousBlock);
        }
        if (!skipBottomBorder && !isNullOrUndefined(nextBlock) && nextBlock instanceof ParagraphWidget) {
            nextBlockX = this.getParagraphLeftPosition(nextBlock);
        }
        const topBorder: WBorder = paragraph.paragraphFormat.borders.top;
        const bottomBorder: WBorder = paragraph.paragraphFormat.borders.bottom;
        const leftBorder: WBorder = paragraph.paragraphFormat.borders.left;
        const rightBorder: WBorder = paragraph.paragraphFormat.borders.right;
        if (!skipTopBorder && !isNullOrUndefined(previousBlock) && previousBlock instanceof ParagraphWidget &&
        paragraphX === previousBlockX) {
            isSameTopBorder = this.checkEqualBorder(topBorder, previousBlock.paragraphFormat.borders.top);
            isSameBottomBorder = this.checkEqualBorder(bottomBorder, previousBlock.paragraphFormat.borders.bottom);
            isSameLeftBorder = this.checkEqualBorder(leftBorder, previousBlock.paragraphFormat.borders.left);
            isSameRightBorder = this.checkEqualBorder(rightBorder, previousBlock.paragraphFormat.borders.right);
            const horizontalBorder: WBorder = previousBlock.paragraphFormat.borders.horizontal;
            if (isSameTopBorder && isSameBottomBorder && isSameLeftBorder && isSameRightBorder
                && !isNullOrUndefined(horizontalBorder) && horizontalBorder.lineStyle === 'None') {
                skipTopBorder = true;
            }
        }
        if (!skipBottomBorder && !isNullOrUndefined(nextBlock) && nextBlock instanceof ParagraphWidget &&
        (paragraphX === nextBlockX || (this.layout.isInitialLoad && this.skipBottomBorder(paragraph, nextBlock)))) {
            isSameTopBorder = this.checkEqualBorder(topBorder, nextBlock.paragraphFormat.borders.top);
            isSameBottomBorder = this.checkEqualBorder(bottomBorder, nextBlock.paragraphFormat.borders.bottom);
            isSameLeftBorder = this.checkEqualBorder(leftBorder, nextBlock.paragraphFormat.borders.left);
            isSameRightBorder = this.checkEqualBorder(rightBorder, nextBlock.paragraphFormat.borders.right);
            if (isSameBottomBorder && isSameTopBorder && isSameLeftBorder && isSameRightBorder) {
                skipBottomBorder = true;
            }
        }
        return {
            'skipTopBorder': skipTopBorder,
            'skipBottomBorder': skipBottomBorder
        };
    }
    private checkEqualBorder(source: WBorder, dest: WBorder): boolean {
        if (!isNullOrUndefined(source) && !isNullOrUndefined(dest)) {
            return source.isEqualFormat(dest);
        } else {
            if (isNullOrUndefined(source) && isNullOrUndefined(dest)) {
                return true;
            } else {
                return false;
            }
        }
    }
    /**
     * @private
     * @param {ParagraphWidget} paragraphWidget - paragraphWidget
     * @returns {number} number
     */
    public getParagraphLeftPosition(paragraphWidget: ParagraphWidget): number {
        let hangingIndent: number = 0;
        let startX: number = 0;
        const firstLineIndent: number = paragraphWidget.paragraphFormat.firstLineIndent;
        if (firstLineIndent < 0) {
            hangingIndent = LayoutHelperMethods.convertPointToPixel(Math.abs(firstLineIndent));
            hangingIndent = parseFloat(hangingIndent.toFixed(5));
        }
        const textAlignment: TextAlignment = paragraphWidget.paragraphFormat.textAlignment;
        if (paragraphWidget.isEmpty() && ((textAlignment !== 'Left' && textAlignment !== 'Justify')
            || (textAlignment === 'Justify' && paragraphWidget.paragraphFormat.bidi))) {
            startX = paragraphWidget.clientX > hangingIndent ? paragraphWidget.clientX - hangingIndent : paragraphWidget.clientX;
        } else {
            startX = paragraphWidget.x > hangingIndent ? paragraphWidget.x - hangingIndent : paragraphWidget.x;
        }
        if (!isNullOrUndefined(startX)) {
            startX = parseFloat(startX.toFixed(2));
        }
        return startX;
    }
    /**
     * @private
     * @param {ParagraphWidget} paragraph - paragraph
     * @param {ParagraphWidget} nextWidget - nextWidget
     * @returns {boolean} boolean
     */
    public skipBottomBorder(paragraph: ParagraphWidget, nextWidget: ParagraphWidget): boolean {
        let currentIndent: number = 0;
        let previousIndent: number = 0;
        if (paragraph.paragraphFormat.leftIndent === nextWidget.paragraphFormat.leftIndent) {
            return true;
        } else {
            currentIndent = paragraph.paragraphFormat.firstLineIndent < 0 ? Math.abs(paragraph.paragraphFormat.firstLineIndent) : 0;
            previousIndent = nextWidget.paragraphFormat.firstLineIndent < 0 ? Math.abs(nextWidget.paragraphFormat.firstLineIndent) : 0;
            currentIndent = paragraph.paragraphFormat.leftIndent > currentIndent ? paragraph.paragraphFormat.leftIndent - currentIndent : 0;
            previousIndent = nextWidget.paragraphFormat.leftIndent > previousIndent ?
                nextWidget.paragraphFormat.leftIndent - previousIndent : 0;
            if (currentIndent === previousIndent) {
                return true;
            } else {
                return false;
            }
        }
    }
    /**
     * Get first paragraph in cell
     *
     * @private
     * @param {TableCellWidget} cell - cell
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getFirstParagraphInCell(cell: TableCellWidget): ParagraphWidget {
        const firstBlock: BlockWidget = cell.childWidgets[0] as BlockWidget;
        if (firstBlock instanceof ParagraphWidget) {
            return firstBlock as ParagraphWidget;
        } else {
            return this.getFirstParagraphInFirstCell((firstBlock as TableWidget));
        }
    }
    /**
     * Get first paragraph in first cell
     *
     * @private
     * @param {TableWidget} table - table
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getFirstParagraphInFirstCell(table: TableWidget): ParagraphWidget {
        if (!isNullOrUndefined(table.childWidgets) && table.childWidgets.length > 0) {
            const firstRow: TableRowWidget = table.childWidgets[0] as TableRowWidget;
            const cell: TableCellWidget = firstRow.childWidgets[0] as TableCellWidget;
            const block: BlockWidget = cell.childWidgets[0] as BlockWidget;
            return this.getFirstParagraphBlock(block);
        }
        return undefined;
    }
    /**
     * Get last paragraph in last cell
     *
     * @private
     * @param {TableWidget} table - table
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getLastParagraphInLastCell(table: TableWidget): ParagraphWidget {
        if (!isNullOrUndefined(table.childWidgets) && table.childWidgets.length > 0) {
            const lastrow: TableRowWidget = table.lastChild as TableRowWidget;
            const lastcell: TableCellWidget = lastrow.lastChild as TableCellWidget;
            const lastBlock: BlockWidget = lastcell.lastChild as BlockWidget;
            return this.getLastParagraphBlock(lastBlock);
        }
        return undefined;
    }
    /**
     * Get first paragraph in block
     *
     * @private
     * @param {BlockWidget} block - block
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getFirstParagraphBlock(block: BlockWidget): ParagraphWidget {
        if (block instanceof ParagraphWidget) {
            return block as ParagraphWidget;
        } else if (block instanceof TableWidget) {
            return this.getFirstParagraphInFirstCell(block as TableWidget);
        }
        return undefined;
    }
    /**
     * Get last paragraph in block
     *
     * @private
     * @param {BlockWidget} block - block
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getLastParagraphBlock(block: BlockWidget): ParagraphWidget {
        if (block instanceof ParagraphWidget) {
            return block as ParagraphWidget;
        } else if (block instanceof TableWidget) {
            return this.getLastParagraphInLastCell(block as TableWidget);
        }
        return undefined;
    }
    /**
     * Get last paragraph in first row
     *
     * @private
     * @param {TableWidget} table - table
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getLastParagraphInFirstRow(table: TableWidget): ParagraphWidget {
        if (table.childWidgets.length > 0) {
            const row: TableRowWidget = table.firstChild as TableRowWidget;
            const lastcell: TableCellWidget = row.lastChild as TableCellWidget;
            const lastBlock: BlockWidget = lastcell.lastChild as BlockWidget;
            return this.getLastParagraphBlock(lastBlock);
        }
        return undefined;
    }
    /**
     * Get first paragraph in last row
     *
     * @private
     * @param {TableWidget} table - table
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getFirstParagraphInLastRow(table: TableWidget): ParagraphWidget {
        if (table.childWidgets.length > 0) {
            const lastRow: TableRowWidget = table.childWidgets[table.childWidgets.length - 1] as TableRowWidget;
            const lastCell: TableCellWidget = lastRow.childWidgets[0] as TableCellWidget;
            const lastBlock: BlockWidget = lastCell.childWidgets[0] as BlockWidget;
            return this.getFirstParagraphBlock(lastBlock);
        }
        return undefined;
    }
    /**
     * Add the given WStyle Object ot stylesMap Dictionary
     *
     * @private
     * @param {WStyle} style - style
     * @returns {void}
     */
    /* eslint-disable  */
    public addToStylesMap(style: WStyle): void {
        const returnStyle: any = {};
        const returnStyleObject: any = {};
        const paraIcon: string = 'e-list-icon e-de-listview-icon e-de-e-paragraph-style-mark e-icons';
        const charIcon: string = 'e-list-icon e-de-listview-icon e-de-e-character-style-mark e-icons';
        const linkedIcon: string = 'e-list-icon e-de-listview-icon e-de-e-linked-style-mark e-icons';
        // StyleName for the dropDownItem
        if (!isNullOrUndefined(style)) {
            const styleName: string = this.L10n ? this.L10n.getConstant(style.name) : style.name;
            returnStyle.StyleName = (styleName === '') ? style.name : styleName;
            if (style.type == "Paragraph") {
                returnStyleObject.paragraphFormat = {};
                LayoutHelperMethods.writeParagraphFormat(returnStyleObject.paragraphFormat, true, (style as any).paragraphFormat);
            }
            returnStyleObject.characterFormat = {};
            LayoutHelperMethods.writeCharacterFormat(returnStyleObject.characterFormat, true, (style as any).characterFormat);
            // CSS Style for dropDownItem
            returnStyle.Style = this.parseStyle(JSON.stringify(returnStyleObject));
            // Setting type for segregating and adding iconcss
            if (!isNullOrUndefined(style.type)) {
                returnStyle.type = style.type;
                if (returnStyle.type == "Paragraph" && !isNullOrUndefined(style.link)) {
                    returnStyle.type = "Linked";
                }
            }
            // Adding IconCss to the dropDownItem
            if (returnStyle.type == "Paragraph") {
                returnStyle.IconClass = paraIcon;
            } else if (returnStyle.type == "Character") {
                returnStyle.IconClass = charIcon;
            } else {
                returnStyle.IconClass = linkedIcon;
            }
            if (this.stylesMap.get(returnStyle.type)) {
                this.stylesMap.get(returnStyle.type).push(returnStyle);
            } else {
                this.stylesMap.add(returnStyle.type, [returnStyle])
            }
        }
    }
    private parseStyle(style: string): string {
        let domStyle: string = '';
        const styleObj: any = JSON.parse(style);
        let textDecoration: string = '';
        if (!isNullOrUndefined(styleObj.characterFormat.baselineAlignment) && styleObj.characterFormat.baselineAlignment !== 'Normal') {
            let vAlign: string = '';
            switch (styleObj.characterFormat.baselineAlignment) {
                case 'Superscript':
                    vAlign = 'super';
                    break;
                case 'Subscript':
                    vAlign = 'sub';
                    break;
            }
            if (vAlign.length > 1) {
                domStyle += 'vertical-align:' + vAlign + ';';
            }
        }
        if (!isNullOrUndefined(styleObj.characterFormat.underline) && styleObj.characterFormat.underline !== 'None') {
            textDecoration += 'underline ';
        }
        if (!isNullOrUndefined(styleObj.characterFormat.strikethrough) && styleObj.characterFormat.strikethrough !== 'None') {
            textDecoration += 'line-through ';
        }
        if (!isNullOrUndefined(styleObj.characterFormat.fontSize)) {
            domStyle += 'font-size:' + styleObj.characterFormat.fontSize + 'px;';
        }
        if (!isNullOrUndefined(styleObj.characterFormat.fontFamily)) {
            domStyle += 'font-family:' + styleObj.characterFormat.fontFamily + ';';
        }
        if (!isNullOrUndefined(styleObj.characterFormat.bold) && styleObj.characterFormat.bold) {
            domStyle += 'font-weight:bold;';
        }
        if (!isNullOrUndefined(styleObj.characterFormat.italic) && styleObj.characterFormat.italic) {
            domStyle += 'font-style:italic;';
        }
        if (!isNullOrUndefined(styleObj.characterFormat.fontColor)) {
            if (styleObj.characterFormat.fontColor === '#00000000') {
                domStyle += 'color: ' + '#000000' + ';';
            } else {
                domStyle += 'color: ' + styleObj.characterFormat.fontColor + ';';
            }
        }
        if (textDecoration.length > 1) {
            domStyle += 'text-decoration:' + textDecoration + ';';
        }
        return domStyle;
    }
    /**
     * Get next valid element
     * @private
     * @param {ElementBox} inline - inline
     * @returns {ElementBox} ElementBox
     */
    public getNextValidElement(inline: ElementBox): ElementBox {
        let nextValidInline: ElementBox = undefined;
        if (inline instanceof BookmarkElementBox && inline.bookmarkType === 1) {
            return inline;
        }
        while (inline instanceof FieldElementBox) {
            if (inline.fieldType === 0 && !isNullOrUndefined((inline as FieldElementBox).fieldEnd)) {
                return isNullOrUndefined(nextValidInline) ? inline : nextValidInline;
            } else if (inline.fieldType === 1 && !isNullOrUndefined((inline as FieldElementBox).fieldBegin)) {
                nextValidInline = inline;
            }
            inline = inline.nextNode as ElementBox;
        }
        return (isNullOrUndefined(nextValidInline) ? inline : nextValidInline) as ElementBox;
    }
    /**
     * @private
     * @param {ElementBox} firstInline - firstInline
     * @returns {ElementBox} ElementBox
     */
    public getNextValidElementForField(firstInline: ElementBox): ElementBox {
        if (firstInline instanceof FieldElementBox && firstInline.fieldType === 0
            && LayoutHelperMethods.isLinkedFieldCharacter((firstInline as FieldElementBox))) {
            const fieldBegin: FieldElementBox = firstInline as FieldElementBox;
            if (isNullOrUndefined(fieldBegin.fieldSeparator)) {
                firstInline = fieldBegin.fieldEnd;
            } else {
                firstInline = fieldBegin.fieldSeparator;
            }
        }
        let nextValidInline: ElementBox = undefined;
        if (!isNullOrUndefined(firstInline.nextNode)) {
            nextValidInline = this.getNextValidElement((firstInline.nextNode as ElementBox)) as ElementBox;
        }
        return nextValidInline;
    }
    /**
     * @private
     * @returns {BodyWidget[]} BodyWidget[]
     */
    public combineSection(): BodyWidget[] {
        const sections: BodyWidget[] = [];
        let nextSection: BodyWidget = this.pages[0].bodyWidgets[0];
        if (this.isSelectionModule) {
            this.removeEmptyPages(true);
        }
        do {
            nextSection = this.combineSectionChild(nextSection, sections, false);
        } while (nextSection);
        for (let j: number = 0; j < this.pages.length; j++) {
            this.pages[j as number].destroy();
            j--;
        }
        return sections;
    }
    /**
     * @private
     * @param {BodyWidget} bodyWidget - bodyWidget
     * @param {BodyWidget[]} sections - sections
     * @param {boolean} destoryPage - destoryPage
     * @returns {BodyWidget} BodyWidget
     */
    public combineSectionChild(bodyWidget: BodyWidget, sections: BodyWidget[], destoryPage: boolean): BodyWidget {
        let previousBodyWidget: BodyWidget = bodyWidget;
        const temp: BodyWidget = new BodyWidget();
        let emptyBody: boolean = false;
        temp.sectionFormat = bodyWidget.sectionFormat;
        temp.index = previousBodyWidget.index;
        do {
            emptyBody = false;
            previousBodyWidget = bodyWidget;
            if (bodyWidget.lastChild) {
                (bodyWidget.lastChild as BlockWidget).combineWidget(this.viewer);
                if (this.layout.isMultiColumnDoc) {
                    this.removeEmptyPages();
                }
            }
            bodyWidget = bodyWidget.nextRenderedWidget as BodyWidget;
            for (let j: number = 0; j < previousBodyWidget.childWidgets.length; j++) {
                const block: BlockWidget = previousBodyWidget.childWidgets[j as number] as BlockWidget;
                if (block instanceof TableWidget) {
                    this.layout.clearTableWidget(block, true, true, true);
                } else {
                    block.x = 0;
                    block.y = 0;
                    block.width = 0;
                    block.height = 0;
                }
                temp.childWidgets.push(block);
                previousBodyWidget.childWidgets.splice(j, 1);
                j--;
                block.containerWidget = temp;
            }
            for (let i: number = 0; i < previousBodyWidget.page.bodyWidgets.length; i++) {
                if (previousBodyWidget.page.bodyWidgets[i as number].childWidgets.length === 0) {
                    emptyBody = true;
                } else {
                    emptyBody = false;
                    break;
                }
            }
            if (emptyBody && destoryPage) {
                previousBodyWidget.page.destroy();
            }
            // this.pages.splice(previousBodyWidget.page.index, 1);
        } while (bodyWidget && previousBodyWidget.index === bodyWidget.index);
        sections.push(temp);
        return bodyWidget;
    }
    /**
     * @private
     * @param {Widget} block - block
     * @returns {boolean} boolean
     */
    public isBlockInHeader(block: Widget): boolean {
        while (!(block.containerWidget instanceof HeaderFooterWidget)) {
            if (!block.containerWidget) {
                return false;
            }
            block = block.containerWidget as BlockWidget;
            if (block instanceof TextFrame) {
                block = block.containerShape.paragraph;
            }
        }
        return (block.containerWidget as HeaderFooterWidget).headerFooterType.indexOf('Header') !== -1;
    }
}
