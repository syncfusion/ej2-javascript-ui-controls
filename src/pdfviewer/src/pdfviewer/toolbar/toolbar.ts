import { createElement, Browser, isBlazor, isNullOrUndefined, initializeCSPTemplate, initializeTelemetryFeature } from '@syncfusion/ej2-base';
import { Toolbar as tool, ClickEventArgs, ItemModel as IToolItem, BeforeOpenCloseMenuEventArgs, MenuItemModel } from '@syncfusion/ej2-navigations';
import { NumericTextBox } from '@syncfusion/ej2-inputs';
import { ComboBox, ChangeEventArgs, SelectEventArgs } from '@syncfusion/ej2-dropdowns';
import { PdfViewer, PdfViewerBase, AnnotationToolbar, CustomToolbarItemModel, IActionElements, IDocument, ICustomStampItems, CustomStampModel } from '../index';
import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';
import { DropDownButton, ItemModel, OpenCloseMenuEventArgs, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { ToolbarItem, FormFieldDataFormat } from '../base/types';
import { FormDesignerToolbar } from './formdesigner-toolbar';
import { RedactionToolbar } from './redaction-toolbar';
import { DomElements } from '@syncfusion/ej2-base';

/**
 * Represents the index range occupied by a toolbar item within the toolbar items collection.
 *
 * @private
 */
interface IToolbarItemIndex {
    item: ToolbarItem | 'CollaborativeUsers';
    startIndex: number;
    endIndex: number;
}

/**
 * Represents an item with an identifier and an associated percentage value.
 *
 * @hidden
 */
interface IItem {
    [key: string]: Object;
    percent: string,
    id: string
}

/**
 * @private
 */
interface CollabTrigger extends HTMLElement {
    __collabClickHandler?: (event: MouseEvent) => void;
}

/* eslint-disable valid-jsdoc */
/**
 * Toolbar module
 *
 * @param {string} args - args
 * @param {Event} event - args
 * @returns {void}
 */
export class Toolbar {
    /**
     * @private
     */
    public toolbar: tool;
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;
    private currentPageBox: NumericTextBox;
    private zoomDropDown: ComboBox;
    private currentPageBoxElement: HTMLElement;
    /**
     * @private
     */
    public uploadedFile: string | Uint8Array;
    /**
     * @private
     */
    public uploadedDocumentName: string;
    /**
     * @private
     */
    public toolbarElement: HTMLElement;
    private itemsContainer: HTMLElement;
    private openDocumentItem: HTMLElement;
    private firstPageItem: HTMLElement;
    private previousPageItem: HTMLElement;
    private nextPageItem: HTMLElement;
    private lastPageItem: HTMLElement;
    private zoomInItem: HTMLElement;
    private zoomOutItem: HTMLElement;
    private totalPageItem: HTMLElement;
    private downloadItem: HTMLElement;
    private zoomDropdownItem: HTMLElement;
    /**
     * @private
     */
    public submitItem: HTMLElement;
    private fileInputElement: HTMLElement;
    public textSelectItem: HTMLElement;
    public panItem: HTMLElement;
    private printItem: HTMLElement;
    /**
     * @private
     */
    public textSearchItem: HTMLElement;
    private undoItem: HTMLElement;
    private redoItem: HTMLElement;
    /**
     * @private
     */
    public commentItem: HTMLElement;
    /**
     * @private
     */
    public annotationItem: HTMLElement;
    /**
     * @private
     */
    public formDesignerItem: HTMLElement;
    /**
     * @private
     */
    public redactionItem: HTMLElement;
    private moreOptionItem: HTMLElement;
    private organizePageItem: HTMLElement;
    /**
     * @private
     */
    public annotationToolbarModule: AnnotationToolbar;
    /**
     * @private
     */
    public redactionToolbarModule: RedactionToolbar;
    /**
     * @private
     */
    public formDesignerToolbarModule: FormDesignerToolbar;
    /**
     * @private
     */
    public moreDropDown: DropDownButton;
    private isPageNavigationToolDisabled: boolean = false;
    private isMagnificationToolDisabled: boolean = false;
    /**
     * @private
     */
    public isSelectionToolDisabled: boolean = false;
    private isScrollingToolDisabled: boolean = false;
    private isOpenBtnVisible: boolean = true;
    private isNavigationToolVisible: boolean = true;
    private isMagnificationToolVisible: boolean = true;
    private isSelectionBtnVisible: boolean = true;
    private isScrollingBtnVisible: boolean = true;
    private isDownloadBtnVisible: boolean = true;
    private isPrintBtnVisible: boolean = true;
    private isSearchBtnVisible: boolean = true;
    /**
     * @private
     */
    public isTextSearchBoxDisplayed: boolean = false;
    /**
     * @private
     */
    public updateZoomDropDown: boolean = false;
    private isUndoRedoBtnsVisible: boolean = true;
    private isAnnotationEditBtnVisible: boolean = true;
    private isRedactionEditBtnVisible: boolean = true;
    private isFormDesignerEditBtnVisible: boolean = true;
    private isCommentBtnVisible: boolean = true;
    private isSubmitbtnvisible: boolean = true;
    private toolItems: IToolItem[] = [];
    private itemsIndexArray: IToolbarItemIndex[] = [];

    /**
     * @private
     */
    public PanElement: HTMLElement;

    /**
     * @private
     */
    public SelectToolElement: HTMLElement;

    /**
     * @private
     */
    public CommentElement: HTMLElement;

    /**
     * @param {PdfViewer} viewer - It describes about the viewer
     * @param {PdfViewerBase} viewerBase - It describes about the viewer base
     * @private
     * @returns {void}
     */
    constructor(viewer: PdfViewer, viewerBase: PdfViewerBase) {
        this.pdfViewer = viewer;
        this.pdfViewerBase = viewerBase;
    }

    /**
     * @param {string} width - It describes about the width
     * @private
     * @returns {HTMLElement} - html element
     */
    public intializeToolbar(width: string, skipToolbarCreation?: boolean): HTMLElement {
        let toolbarDiv: HTMLElement;
        if (!isBlazor()) {
            toolbarDiv = this.createToolbar(width, skipToolbarCreation);
        } else {
            if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
                toolbarDiv = this.pdfViewer.element.querySelector('.e-pv-toolbar');
                this.toolbarElement = toolbarDiv;
            }
        }
        const isIE: boolean = !!(document as IDocument).documentMode;
        if (isIE) {
            if (isBlazor()) {
                this.pdfViewerBase.blazorUIAdaptor.totalPageElement.classList.add('e-pv-total-page-ms');
            } else {
                if (!Browser.isDevice) {
                    this.totalPageItem.classList.add('e-pv-total-page-ms');
                }
            }
        }
        this.createFileElement(toolbarDiv);
        this.wireEvent();
        if (!isBlazor()) {
            this.updateToolbarItems();
            if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
                this.applyToolbarSettings();
                if (!skipToolbarCreation || isNullOrUndefined(skipToolbarCreation)) {
                    this.initialEnableItems();
                }
                const isAnyToolbarVisible: boolean = this.pdfViewer.isAnnotationToolbarVisible ||
                    this.pdfViewer.isFormDesignerToolbarVisible || this.pdfViewer.isRedactionToolbarVisible;
                if (!isAnyToolbarVisible) {
                    this.pdfViewerBase.navigationPane.adjustPane();
                }
            } else {
                this.initialEnableItems();
            }
            if (this.pdfViewer.annotationModule && !skipToolbarCreation) {
                this.annotationToolbarModule = new AnnotationToolbar(this.pdfViewer, this.pdfViewerBase, this);
                if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
                    this.annotationToolbarModule.initializeAnnotationToolbar();
                }
            }
            if (this.pdfViewer.annotationModule && !skipToolbarCreation) {
                this.redactionToolbarModule = new RedactionToolbar(this.pdfViewer, this.pdfViewerBase, this);
                if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
                    this.redactionToolbarModule.initializeRedactionToolbar();
                }
            }
            if (this.pdfViewer.formDesignerModule && !skipToolbarCreation) {
                this.formDesignerToolbarModule = new FormDesignerToolbar(this.pdfViewer, this.pdfViewerBase, this);
                if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
                    this.formDesignerToolbarModule.initializeFormDesignerToolbar();
                }
            }
            if (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.comments) {
                this.enableToolbarItem(['CommentTool'], false);
            }
            if (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.annotations) {
                this.enableToolbarItem(['AnnotationEditTool'], false);
                this.enableToolbarItem(['CommentTool'], false);
                if (this.pdfViewer.isAnnotationToolbarVisible) {
                    this.showAnnotationToolbar(false);
                }
            }
        } else {
            if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
                this.initialEnableItems();
                this.pdfViewerBase.navigationPane.adjustPane();
                if (this.pdfViewer.enableToolbar) {
                    this.bindOpenIconEvent();
                }
            }
            this.PanElement = document.getElementById(this.pdfViewer.element.id + '_handTool').children[0] as HTMLElement;
            this.PanElement.classList.add('e-pv-tbar-btn');
            this.SelectToolElement = document.getElementById(this.pdfViewer.element.id + '_selectTool').children[0] as HTMLElement;
            this.SelectToolElement.classList.add('e-pv-tbar-btn');
            this.CommentElement = document.getElementById(this.pdfViewer.element.id + '_comment').children[0] as HTMLElement;
            this.CommentElement.classList.add('e-pv-tbar-btn');
            this.annotationToolbarModule = new AnnotationToolbar(this.pdfViewer, this.pdfViewerBase, this);
            if (this.pdfViewer.enableToolbar && this.pdfViewer.enableAnnotationToolbar ||
                (this.pdfViewer.enableDesktopMode && Browser.isDevice)) {
                this.annotationToolbarModule.afterAnnotationToolbarCreationInBlazor();
            }
        }
        return toolbarDiv;
    }

    /**
     * Get annotation toolbar module.
     *
     * @private
     * @returns {AnnotationToolbar}
     */
    public getAnnotationToolbarModule(): AnnotationToolbar {
        return new AnnotationToolbar(this.pdfViewer, this.pdfViewerBase, this);
    }

    /**
     * Get form designer toolbar module.
     *
     * @private
     * @returns {FormDesignerToolbar}
     */
    public getFormDesignerToolbarModule(): FormDesignerToolbar {
        return new FormDesignerToolbar(this.pdfViewer, this.pdfViewerBase, this);
    }

    /**
     * Get redaction toolbar module.
     *
     * @private
     * @returns {RedactionToolbar}
     */
    public getRedactionToolbarModule(): RedactionToolbar {
        return new RedactionToolbar(this.pdfViewer, this.pdfViewerBase, this);
    }

    private bindOpenIconEvent(): void {
        const openElement: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_open');
        if (openElement) {
            openElement.addEventListener('click', this.openFileDialogBox.bind(this));
        }
    }

    private InitializeMobileToolbarInBlazor(): void {
        const toolbarDiv: HTMLElement = this.pdfViewer.element.querySelector('.e-pv-mobile-toolbar');
        this.createFileElement(toolbarDiv);
        this.wireEvent();
    }
    /**
     * Shows or remove the toolbar in the PdfViewer.
     *
     * @param  {boolean} enableToolbar - If set true , its show the Toolbar
     * @returns {void}
     */
    public showToolbar(enableToolbar: boolean): void {
        let toolbar: HTMLElement;
        if (!isNullOrUndefined(this.toolbarElement)) {
            toolbar = this.toolbarElement;
        }
        if (enableToolbar) {
            if (!isNullOrUndefined(toolbar) && !(this.pdfViewerBase.navigationPane &&
                this.pdfViewerBase.navigationPane.isNavigationToolbarVisible)) {
                toolbar.style.display = 'block';
                this.adjustToolbar(Browser.isDevice);
            }
            const toolbarContainer: HTMLElement = this.pdfViewerBase.getElement('_toolbarContainer');
            if (toolbarContainer) {
                let toolbarHeight: number = toolbarContainer.clientHeight;
                if (toolbarHeight === 0) {
                    toolbarHeight = parseFloat(window.getComputedStyle(toolbarContainer)['height']) + 1;
                }
                this.pdfViewerBase.toolbarHeight = toolbarHeight;
            }
            if ((Browser.isDevice && !this.pdfViewer.enableDesktopMode) && this.pdfViewer.toolbarModule &&
            this.pdfViewer.toolbarModule.annotationToolbarModule) {
                this.pdfViewer.toolbarModule.annotationToolbarModule.hideMobileAnnotationToolbar();
            }
        } else {
            this.pdfViewerBase.toolbarHeight = 0;
            if (enableToolbar) {
                if (Browser.isDevice && this.pdfViewer.toolbarModule.annotationToolbarModule.toolbar) {
                    this.annotationToolbarModule.toolbarCreated = false;
                    this.annotationToolbarModule.adjustMobileViewer();
                    this.pdfViewer.toolbarModule.annotationToolbarModule.toolbar.element.style.display = 'none';
                }
                if (Browser.isDevice && this.annotationToolbarModule.propertyToolbar) {
                    this.annotationToolbarModule.propertyToolbar.element.style.display = 'none';
                }
            }
            if (!isNullOrUndefined(toolbar)) {
                toolbar.style.display = 'none';
                this.adjustToolbar(Browser.isDevice);
            }
        }
    }

    /**
     * Helper method to adjust toolbar.
     * @param isDevice A boolean indicating if the current environment is a mobile device.
     * @returns {void}
     */
    private adjustToolbar(isDevice: boolean): void {
        if (this.pdfViewer.toolbarModule && this.pdfViewer.toolbarModule.annotationToolbarModule) {
            if (isDevice) {
                this.annotationToolbarModule.adjustMobileViewer();
            } else {
                this.annotationToolbarModule.adjustViewer(true);
            }
        }
    }

    /**
     * Shows or remove the Navigation toolbar in the PdfViewer.
     *
     * @param  {boolean} enableNavigationToolbar - If set true , its show the Navigation Toolbar
     * @returns {void}
     */
    public showNavigationToolbar(enableNavigationToolbar: boolean): void {
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            const navigationToolbar: HTMLElement = this.pdfViewerBase.navigationPane.sideBarToolbar;
            const navigationToolbarSplitter: HTMLElement = this.pdfViewerBase.navigationPane.sideBarToolbarSplitter;
            if (enableNavigationToolbar) {
                if (!isNullOrUndefined(navigationToolbar)) {
                    navigationToolbar.style.display = 'block';
                }
                if (!isNullOrUndefined(navigationToolbarSplitter)) {
                    navigationToolbarSplitter.style.display = 'block';
                }
                if (this.pdfViewerBase.navigationPane.isBookmarkOpen || this.pdfViewerBase.navigationPane.isThumbnailOpen) {
                    this.pdfViewerBase.navigationPane.clear();
                }
            } else {
                if (!isNullOrUndefined(navigationToolbar)) {
                    navigationToolbar.style.display = 'none';
                }
                if (!isNullOrUndefined(navigationToolbarSplitter)) {
                    navigationToolbarSplitter.style.display = 'none';
                }
                if (this.pdfViewerBase.navigationPane.isBookmarkOpen || this.pdfViewerBase.navigationPane.isThumbnailOpen) {
                    this.pdfViewerBase.navigationPane.updateViewerContainerOnClose();
                }
            }
        }
    }

    /**
     * Shows or hides the annotation toolbar in the PdfViewer.
     *
     * @param  {boolean} enableAnnotationToolbar - If set true , its show the annotation Toolbar
     * @returns {void}
     */
    public showAnnotationToolbar(enableAnnotationToolbar: boolean): void {
        if (enableAnnotationToolbar && this.pdfViewer.readOnlySettings && !this.pdfViewer.readOnlySettings.annotations) {
            this.annotationToolbarModule.isToolbarHidden = true;
            this.annotationToolbarModule.showAnnotationToolbar(null, false, true);
        } else {
            if (this.annotationToolbarModule.toolbarElement && this.annotationToolbarModule.toolbarElement.style.display !== 'none') {
                this.annotationToolbarModule.isToolbarHidden = false;
                this.annotationToolbarModule.showAnnotationToolbar(null, false, false);
            }
        }
    }

    /**
     * Shows /hides the redaction toolbar in the PdfViewer.
     * This redaction customization feature shall be available only when the PDF Viewer is operating in Standalone Mode.
     *
     * @param  {boolean} enableRedactionToolbar - If set true , its show the redaction Toolbar
     *
     * **Remarks:**
     * This method toggles the visibility of the redaction annotation toolbar in the PDF Viewer.
     * It allows the user to control the toolbar's visibility based on their interactions with the viewer.
     * @returns {void}
     */
    public showRedactionToolbar(enableRedactionToolbar: boolean): void {
        if (enableRedactionToolbar  && this.pdfViewerBase.clientSideRendering) {
            this.redactionToolbarModule.isToolbarHidden = true;
            this.redactionToolbarModule.showRedactionToolbar(null, false, true);
        } else {
            this.redactionToolbarModule.isToolbarHidden = false;
            this.redactionToolbarModule.showRedactionToolbar(null, false, false);
        }
    }

    /**
     * Shows /hides the the toolbar items in the PdfViewer
     *
     * @param  {string[]} items - Defines the toolbar items in the toolbar
     * @param  {boolean} isVisible - If set true, then its show the toolbar Items
     * @returns {void}
     */
    public showToolbarItem(items: (CustomToolbarItemModel | ToolbarItem)[], isVisible: boolean): void {
        for (let i: number = 0; i < items.length; i++) {
            switch (items[parseInt(i.toString(), 10)]) {
            case 'OpenOption':
                this.showOpenOption(isVisible);
                break;
            case 'PageNavigationTool':
                this.showPageNavigationTool(isVisible);
                break;
            case 'MagnificationTool':
                this.showMagnificationTool(isVisible);
                break;
            case 'SelectionTool':
                this.showSelectionTool(isVisible);
                break;
            case 'PanTool':
                this.showScrollingTool(isVisible);
                break;
            case 'DownloadOption':
                this.showDownloadOption(isVisible);
                break;
            case 'PrintOption':
                this.showPrintOption(isVisible);
                break;
            case 'SearchOption':
                this.showSearchOption(isVisible);
                break;
            case 'UndoRedoTool':
                this.showUndoRedoTool(isVisible);
                break;
            case 'AnnotationEditTool':
                this.showAnnotationEditTool(isVisible);
                break;
            case 'RedactionEditTool':
                this.showRedactionEditTool(isVisible);
                break;
            case 'FormDesignerEditTool':
                this.showFormDesignerEditTool(isVisible);
                break;
            case 'CommentTool':
                this.showCommentOption(isVisible);
                break;
            case 'SubmitForm':
                this.showSubmitForm(isVisible);
                break;
            case 'OrganizePagesTool':
                this.showPageOrganizerToolbar(isVisible);
                break;
            default: {
                const item: IToolItem = (items[parseInt(i.toString(), 10)]) as IToolItem;
                let element: HTMLElement;
                let toolbarItemElement: HTMLElement;
                if (item.template && typeof item.template === 'string') {
                    const match: RegExpMatchArray = item.template.match(/id="([^"]+)"/);
                    const id: string = match ? match[1] : null;
                    element = !isNullOrUndefined(id) ? document.getElementById(id) : null;
                    if (element) {
                        toolbarItemElement = element.parentElement.parentElement;
                        if (toolbarItemElement && !isNullOrUndefined(this.toolbar)) {
                            this.toolbar.hideItem(toolbarItemElement, !isVisible);
                        }
                    }
                }
                else if (item.id || typeof item.template === 'object') {
                    let id: string;
                    if (typeof item.template === 'object' && !isNullOrUndefined((item.template as {id: string}).id)) {
                        id = (item.template as {id: string}).id;
                    }
                    else {
                        id = item.id;
                    }
                    element = document.getElementById(id);
                    if (element) {
                        toolbarItemElement = element.parentElement;
                        const hasIcon: HTMLElement = document.querySelector(`#${id}`).closest('.e-control-wrapper') as HTMLElement;
                        if (!isNullOrUndefined(hasIcon)) {
                            toolbarItemElement = toolbarItemElement.parentElement;
                        }
                        if (toolbarItemElement && !isNullOrUndefined(this.toolbar)) {
                            this.toolbar.hideItem(toolbarItemElement, !isVisible);
                        }
                    }
                }
                else if (!isNullOrUndefined(item.prefixIcon)) {
                    const className: string = item.prefixIcon.replace(/\s+/g, '.');
                    element = document.querySelector(`.${className}`);
                    if (element && element.parentElement && element.parentElement) {
                        toolbarItemElement = element.parentElement.parentElement;
                    }
                    if (toolbarItemElement && !isNullOrUndefined(this.toolbar)) {
                        this.toolbar.hideItem(toolbarItemElement, !isVisible);
                    }
                }
                if (toolbarItemElement) {
                    const hasSeparator: boolean =
                        toolbarItemElement.nextElementSibling && toolbarItemElement.nextElementSibling.classList.length > 0 &&
                        toolbarItemElement.nextElementSibling.classList.contains('e-separator');
                    if (hasSeparator) {
                        this.toolbar.hideItem(toolbarItemElement.nextElementSibling, !isVisible);
                    }
                }
                break;
            }
            }
        }
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            this.applyHideToToolbar(true, this.itemsIndexArray[0].endIndex + 1, this.itemsIndexArray[0].endIndex + 1);
            this.applyHideToToolbar(true, this.itemsIndexArray[1].endIndex + 1, this.itemsIndexArray[1].endIndex + 1);
            this.applyHideToToolbar(true, this.itemsIndexArray[2].endIndex + 1, this.itemsIndexArray[2].endIndex + 1);
            this.applyHideToToolbar(true, this.itemsIndexArray[4].endIndex + 1, this.itemsIndexArray[4].endIndex + 1);
            this.applyHideToToolbar(true, this.itemsIndexArray[5].endIndex + 1, this.itemsIndexArray[5].endIndex + 1);
        }
        else {
            this.applyHideToToolbar(true, 1, 1);
            this.applyHideToToolbar(true, 8, 8);
            this.applyHideToToolbar(true, 12, 12);
            this.applyHideToToolbar(true, 15, 15);
        }
        this.showSeparator(items);
    }

    /**
     * Shows or hides the the toolbar items in the PdfViewer.
     *
     * @param  {string[]} items - Defines the toolbar items in the toolbar
     * @param  {boolean} isEnable - If set true, then its Enable the toolbar Items
     * @returns {void}
     */
    public enableToolbarItem(items: (CustomToolbarItemModel | ToolbarItem)[], isEnable: boolean): void {
        for (let i: number = 0; i < items.length; i++) {
            switch (items[parseInt(i.toString(), 10)]) {
            case 'OpenOption':
                this.enableOpenOption(isEnable);
                break;
            case 'PageNavigationTool':
                this.isPageNavigationToolDisabled = !isEnable;
                this.enablePageNavigationTool(isEnable);
                break;
            case 'MagnificationTool':
                this.isMagnificationToolDisabled = isEnable;
                this.enableMagnificationTool(isEnable);
                break;
            case 'SelectionTool':
                this.isSelectionToolDisabled = isEnable;
                this.enableSelectionTool(isEnable);
                break;
            case 'PanTool':
                this.isScrollingToolDisabled = isEnable;
                this.enableScrollingTool(isEnable);
                break;
            case 'DownloadOption':
                this.enableDownloadOption(isEnable);
                break;
            case 'PrintOption':
                this.enablePrintOption(isEnable);
                break;
            case 'SearchOption':
                this.enableSearchOption(isEnable);
                break;
            case 'UndoRedoTool':
                this.enableUndoRedoTool(isEnable);
                break;
            case 'AnnotationEditTool':
                this.enableAnnotationEditTool(isEnable);
                break;
            case 'RedactionEditTool':
                this.enableRedactionEditTool(isEnable);
                break;
            case 'FormDesignerEditTool':
                this.enableFormDesignerEditTool(isEnable);
                break;
            case 'CommentTool':
                this.enableCommentsTool(isEnable);
                break;
            case 'OrganizePagesTool':
                this.enableOrganizePagesButton(isEnable);
                break;
            default: {
                const item: IToolItem = (items[parseInt(i.toString(), 10)]) as IToolItem;
                let element: HTMLElement;
                let toolbarItemElement: HTMLElement;
                if (item.template && typeof item.template === 'string') {
                    const match: RegExpMatchArray = item.template.match(/id="([^"]+)"/);
                    const id: string = match ? match[1] : null;
                    element = !isNullOrUndefined(id) ? document.getElementById(id) : null;
                    if (element) {
                        toolbarItemElement = element.parentElement.parentElement;
                        if (toolbarItemElement && !isNullOrUndefined(this.toolbar)) {
                            this.enableItems(toolbarItemElement, isEnable);
                        }
                    }
                }
                else if (item.id || typeof item.template === 'object') {
                    let id: string;
                    if (typeof item.template === 'object' && !isNullOrUndefined((item.template as {id: string}).id)) {
                        id = (item.template as {id: string}).id;
                    }
                    else {
                        id = item.id;
                    }
                    element = document.getElementById(id);
                    if (element) {
                        toolbarItemElement = element.parentElement;
                        const hasIcon: HTMLElement = document.querySelector(`#${id}`).closest('.e-control-wrapper') as HTMLElement;
                        if (!isNullOrUndefined(hasIcon)) {
                            toolbarItemElement = toolbarItemElement.parentElement;
                        }
                        if (toolbarItemElement && !isNullOrUndefined(this.toolbar)) {
                            this.enableItems(toolbarItemElement, isEnable);
                        }
                    }
                }
                else if (!isNullOrUndefined(item.prefixIcon)) {
                    const className: string = item.prefixIcon.replace(/\s+/g, '.');
                    element = document.querySelector(`.${className}`);
                    toolbarItemElement = element.parentElement.parentElement;
                    if (toolbarItemElement && !isNullOrUndefined(this.toolbar)) {
                        this.enableItems(toolbarItemElement, isEnable);
                    }
                }
                break;
            }
            }
        }
    }

    /**
     * @param {string} restrictionSummary - It describes about the restriction summary
     * @param {boolean} isEnable - It describes about the isEnable boolean value
     * @private
     * @returns {void}
     */
    public DisableToolbarItems(restrictionSummary: string, isEnable: boolean): void {
        switch (restrictionSummary) {
        case 'Print':
            this.enablePrintOption(isEnable);
            break;
        case 'CopyContent':
            this.isSelectionToolDisabled = isEnable;
            this.enableSelectionTool(isEnable);
            if (isEnable) {
                this.pdfViewerBase.initiateTextSelectMode();
                this.updateInteractionTools(isEnable);
            } else {
                this.pdfViewerBase.initiatePanning();
                this.updateInteractionTools(isEnable);
            }
            break;
        case 'EditAnnotations':
            this.enableAnnotationEditTool(isEnable);
            if (this.annotationToolbarModule && !this.annotationToolbarModule.isToolbarHidden) {
                this.annotationToolbarModule.showAnnotationToolbar();
            }
            break;
        }
    }

    private showOpenOption(enableOpenOption: boolean): void {
        this.isOpenBtnVisible = enableOpenOption;
        //For mobile devices, the default previous value for OpenOption has been passed as (0,0).
        this.applyHideToToolbar(enableOpenOption, !isNullOrUndefined(this.itemsIndexArray[0]) ?
            this.itemsIndexArray[0].startIndex : 0, !isNullOrUndefined(this.itemsIndexArray[0]) ? this.itemsIndexArray[0].endIndex : 0);
    }

    private showPageNavigationTool(enablePageNavigationTool: boolean): void {
        this.isNavigationToolVisible = enablePageNavigationTool;
        //For mobile devices, the default previous value for PageNavigationTool has been passed as (2,7).
        this.applyHideToToolbar(enablePageNavigationTool, !isNullOrUndefined(this.itemsIndexArray[1]) ?
            this.itemsIndexArray[1].startIndex : 2, !isNullOrUndefined(this.itemsIndexArray[1]) ? this.itemsIndexArray[1].endIndex : 7);
    }

    private showMagnificationTool(enableMagnificationTool: boolean): void {
        this.isMagnificationToolVisible = enableMagnificationTool;
        //For mobile devices, the default previous value for MagnificationTool has been passed as (9,11).
        this.applyHideToToolbar(enableMagnificationTool, !isNullOrUndefined(this.itemsIndexArray[2]) ?
            this.itemsIndexArray[2].startIndex : 9, !isNullOrUndefined(this.itemsIndexArray[2]) ? this.itemsIndexArray[2].endIndex : 11);
    }

    private showSelectionTool(enableSelectionTool: boolean): void {
        this.isSelectionBtnVisible = enableSelectionTool;
        //For mobile devices, the default previous value for SelectionTool has been passed as (13,13).
        this.applyHideToToolbar(enableSelectionTool, !isNullOrUndefined(this.itemsIndexArray[3]) ?
            this.itemsIndexArray[3].startIndex : 13, !isNullOrUndefined(this.itemsIndexArray[3]) ? this.itemsIndexArray[3].endIndex : 13);
    }

    private showScrollingTool(enableScrollingTool: boolean): void {
        this.isScrollingBtnVisible = enableScrollingTool;
        //For mobile devices, the default previous value for ScrollingTool has been passed as (14,14).
        this.applyHideToToolbar(enableScrollingTool, !isNullOrUndefined(this.itemsIndexArray[4]) ?
            this.itemsIndexArray[4].startIndex : 14, !isNullOrUndefined(this.itemsIndexArray[4]) ? this.itemsIndexArray[4].endIndex : 14);
    }

    private showDownloadOption(enableDownloadOption: boolean): void {
        this.isDownloadBtnVisible = enableDownloadOption;
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            //The itemsIndexArray is null, the default previous value for DownloadOption has been passed as (26,26).
            this.applyHideToToolbar(enableDownloadOption, !isNullOrUndefined(this.itemsIndexArray[13]) ?
                this.itemsIndexArray[13].startIndex : 27, !isNullOrUndefined(this.itemsIndexArray[13]) ?
                this.itemsIndexArray[13].endIndex : 27);
        } else {
            // In mobile mode, Download is an item of the More menu, not a toolbar item.
            this.updateMobileDownloadMenuItem(document.getElementById(this.pdfViewer.element.id + '_menu_download'));
        }
    }

    private updateMobileDownloadMenuItem(element: HTMLElement): void {
        if (isNullOrUndefined(element)) {
            return;
        }
        element.style.display = this.isDownloadBtnVisible ? '' : 'none';
        if (this.isDownloadBtnVisible) {
            element.removeAttribute('aria-hidden');
        } else {
            element.setAttribute('aria-hidden', 'true');
        }
        // e-disabled also keeps a hidden item out of the menu's keyboard navigation.
        if (!this.isDownloadBtnVisible || !this.pdfViewer.enableDownload) {
            element.classList.add('e-disabled');
        } else {
            element.classList.remove('e-disabled');
        }
    }

    private showPageOrganizerToolbar(enablePageOrganizer: boolean): void {
        if (Browser.isDevice && !this.pdfViewer.enableDesktopMode) {
            this.applyHideToToolbar(enablePageOrganizer, 4, 4);
        }
    }

    private showPrintOption(enablePrintOption: boolean): void {
        this.isPrintBtnVisible = enablePrintOption;
        //For mobile devices, the default previous value for PrintOption has been passed as (25,25).
        this.applyHideToToolbar(enablePrintOption, !isNullOrUndefined(this.itemsIndexArray[12]) ?
            this.itemsIndexArray[12].startIndex : 26, !isNullOrUndefined(this.itemsIndexArray[12]) ?
            this.itemsIndexArray[12].endIndex : 26);
    }

    private showSearchOption(enableSearchOption: boolean): void {
        this.isSearchBtnVisible = enableSearchOption;
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            //The itemsIndexArray is null, the default previous value for SearchOption has been passed as (22,22).
            this.applyHideToToolbar(enableSearchOption, !isNullOrUndefined(this.itemsIndexArray[8]) ?
                this.itemsIndexArray[8].startIndex : 22, !isNullOrUndefined(this.itemsIndexArray[8]) ?
                this.itemsIndexArray[8].endIndex : 22);
        } else {
            this.applyHideToToolbar(enableSearchOption, 7, 7);
        }
    }

    private showUndoRedoTool(isEnable: boolean): void {
        this.isUndoRedoBtnsVisible = isEnable;
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            //The itemsIndexArray is null, the default previous value for PageNavigationTool has been passed as (16,17).
            this.applyHideToToolbar(isEnable, !isNullOrUndefined(this.itemsIndexArray[5]) ? this.itemsIndexArray[5].startIndex : 16,
                                    !isNullOrUndefined(this.itemsIndexArray[5]) ? this.itemsIndexArray[5].endIndex : 17);
        } else {
            this.applyHideToToolbar(isEnable, 2, 3);
        }
    }

    private showCommentOption(isEnable: boolean): void {
        if (!this.pdfViewer.enableStickyNotesAnnotation) {
            this.isCommentBtnVisible = isEnable;
            //For mobile devices, the default previous value for CommentOption has been passed as (18,19).
            this.applyHideToToolbar(this.pdfViewer.enableStickyNotesAnnotation, !isNullOrUndefined(this.itemsIndexArray[6]) ?
                this.itemsIndexArray[6].startIndex : 18, !isNullOrUndefined(this.itemsIndexArray[6]) ?
                this.itemsIndexArray[6].endIndex : 19);
        } else {
            this.isCommentBtnVisible = isEnable;
            //For mobile devices, the default previous value for CommentOption has been passed as (18,19).
            this.applyHideToToolbar(isEnable, !isNullOrUndefined(this.itemsIndexArray[6]) ? this.itemsIndexArray[6].startIndex : 18,
                                    !isNullOrUndefined(this.itemsIndexArray[6]) ? this.itemsIndexArray[6].endIndex : 19);
        }
    }

    private showAnnotationEditTool(isEnable: boolean): void {
        this.isAnnotationEditBtnVisible = isEnable;
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            //The itemsIndexArray is null, the default previous value for AnnotationEditTool has been passed as (23,23).
            this.applyHideToToolbar(isEnable, !isNullOrUndefined(this.itemsIndexArray[9]) ?
                this.itemsIndexArray[9].startIndex : 23, !isNullOrUndefined(this.itemsIndexArray[9]) ?
                this.itemsIndexArray[9].endIndex : 23);
        } else {
            this.applyHideToToolbar(isEnable, 5, 5);
        }
    }

    private showRedactionEditTool(isEnable: boolean): void {
        this.isRedactionEditBtnVisible = isEnable;
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            //The itemsIndexArray is null, the default previous value for AnnotationEditTool has been passed as (23,23).
            this.applyHideToToolbar(isEnable, !isNullOrUndefined(this.itemsIndexArray[10]) ?
                this.itemsIndexArray[10].startIndex : 24, !isNullOrUndefined(this.itemsIndexArray[10]) ?
                this.itemsIndexArray[10].endIndex : 24);
        } else {
            this.applyHideToToolbar(isEnable, 6, 6);
        }
    }

    private showFormDesignerEditTool(isEnable: boolean): void {
        this.isFormDesignerEditBtnVisible = isEnable;
        //For mobile devices, the default previous value for FormDesignerEditTool has been passed as (24,24).
        this.applyHideToToolbar(isEnable, !isNullOrUndefined(this.itemsIndexArray[11]) ?
            this.itemsIndexArray[11].startIndex : 25, !isNullOrUndefined(this.itemsIndexArray[11]) ?
            this.itemsIndexArray[11].endIndex : 25);
    }

    private showSubmitForm(isEnable: boolean): void {
        this.isSubmitbtnvisible = isEnable;
        //For mobile devices, the default previous value for SubmitForm has been passed as (20,21).
        this.applyHideToToolbar(isEnable, !isNullOrUndefined(this.itemsIndexArray[7]) ?
            this.itemsIndexArray[7].startIndex : 20, !isNullOrUndefined(this.itemsIndexArray[7]) ?
            this.itemsIndexArray[7].endIndex : 21);
    }

    private enableOpenOption(enableOpenOption: boolean): void {
        this.enableItems(this.openDocumentItem.parentElement, enableOpenOption);
    }

    private enablePageNavigationTool(enablePageNavigationTool: boolean): void {
        this.enableItems(this.firstPageItem.parentElement, enablePageNavigationTool);
        this.enableItems(this.previousPageItem.parentElement, enablePageNavigationTool);
        this.enableItems(this.nextPageItem.parentElement, enablePageNavigationTool);
        this.enableItems(this.lastPageItem.parentElement, enablePageNavigationTool);
        this.currentPageBox.readonly = !enablePageNavigationTool;
    }

    private enableMagnificationTool(enableMagnificationTool: boolean): void {
        this.enableItems(this.zoomInItem.parentElement, enableMagnificationTool);
        this.enableItems(this.zoomOutItem.parentElement, enableMagnificationTool);
        this.zoomDropDown.readonly = !enableMagnificationTool;
    }

    private enableSelectionTool(enableSelectionTool: boolean): void {
        if (this.textSelectItem && this.textSelectItem.parentElement) {
            this.enableItems(this.textSelectItem.parentElement, enableSelectionTool);
        }
    }

    private enableScrollingTool(enableScrollingTool: boolean): void {
        this.enableItems(this.panItem.parentElement, enableScrollingTool);
    }

    private enableDownloadOption(enableDownloadOption: boolean): void {
        if (!isNullOrUndefined(this.downloadItem)) {
            this.enableItems(this.downloadItem.parentElement, enableDownloadOption);
        }
    }

    private enablePrintOption(enablePrintOption: boolean): void {
        this.enableItems(this.printItem.parentElement, enablePrintOption);
    }

    private enableSearchOption(enableSearchOption: boolean): void {
        this.enableItems(this.textSearchItem.parentElement, enableSearchOption);
    }

    /**
     * @param {boolean} isEnable - It describes about the isEnable boolean value
     * @private
     * @returns {void}
     */
    public enableUndoRedoTool(isEnable: boolean): void {
        if (!isNullOrUndefined(this.undoItem) && !isNullOrUndefined(this.redoItem)) {
            this.enableItems(this.undoItem.parentElement, isEnable);
            this.enableItems(this.redoItem.parentElement, isEnable);
        }
    }

    private enableAnnotationEditTool(isEnable: boolean): void {
        if (!isNullOrUndefined(this.annotationItem) &&
        !isNullOrUndefined(this.annotationItem.parentElement)) {
            this.enableItems(this.annotationItem.parentElement, isEnable);
        }
    }

    private enableRedactionEditTool(isEnable: boolean): void {
        if (!isNullOrUndefined(this.redactionItem)) {
            this.enableItems(this.redactionItem.parentElement, isEnable);
        }
    }

    private enableFormDesignerEditTool(isEnable: boolean): void {
        if (!isNullOrUndefined(this.formDesignerItem)) {
            this.enableItems(this.formDesignerItem.parentElement, isEnable);
        }
    }

    private enableCommentsTool(isEnable: boolean): void {
        if (this.pdfViewer.enableStickyNotesAnnotation && !isNullOrUndefined(this.commentItem)) {
            this.enableItems(this.commentItem.parentElement, isEnable);
        }
    }

    private enableOrganizePagesButton(isEnable: boolean): void {
        if (!isNullOrUndefined(this.organizePageItem) && !isNullOrUndefined(this.organizePageItem.parentElement) &&
         this.pdfViewer.enablePageOrganizer) {
            this.enableItems(this.organizePageItem.parentElement, isEnable);
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public resetToolbar(): void {
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            if (!isNullOrUndefined(this.currentPageBox)) {
                this.currentPageBox.min = 0;
                this.currentPageBox.value = 0;
                this.currentPageBox.dataBind();
            }
            this.updateTotalPage();
            this.updateToolbarItems();
            if ( this.pdfViewer.toolbarModule && this.annotationToolbarModule) {
                this.pdfViewer.toolbarModule.annotationToolbarModule.updateFontSizeInIcon(16);
            }
            if (this.annotationToolbarModule) {
                this.annotationToolbarModule.clear();
            } else {
                if (this.annotationToolbarModule) {
                    if (this.annotationToolbarModule.propertyToolbar) {
                        this.annotationToolbarModule.propertyToolbar.destroy();
                    }
                    const commentsContainer: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_commentscontentcontainer');
                    if (commentsContainer) {
                        commentsContainer.innerHTML = '';
                    }
                }
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public updateToolbarItems(): void {
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            if (this.toolbar) {
                if (this.pdfViewerBase.pageCount === 0) {
                    this.enableItems(this.downloadItem.parentElement, false);
                    this.enableItems(this.printItem.parentElement, false);
                    this.enableItems(this.commentItem.parentElement, false);
                    this.updateUndoRedoButtons();
                    this.updateNavigationButtons();
                    this.enableItems(this.zoomInItem.parentElement, false);
                    this.enableItems(this.zoomOutItem.parentElement, false);
                    if (this.pdfViewer.magnificationModule) {
                        this.zoomDropDown.readonly = true;
                    }
                    this.enableItems(this.submitItem.parentElement, false);
                    this.toolbar.enableItems(this.pdfViewerBase.getElement('_currentPageInputContainer'), false);
                    this.enableItems(this.pdfViewerBase.getElement('_zoomDropDownContainer'), false);
                    this.enableItems(this.textSelectItem.parentElement, false);
                    this.enableItems(this.annotationItem.parentElement, false);
                    this.enableItems(this.redactionItem.parentElement, false);
                    this.enableItems(this.formDesignerItem.parentElement, false);
                    this.enableItems(this.panItem.parentElement, false);
                    this.enableItems(this.textSearchItem.parentElement, false);
                    this.deSelectItem(this.annotationItem);
                    if (this.annotationToolbarModule && this.pdfViewer.enableAnnotation) {
                        this.annotationToolbarModule.resetToolbar();
                    }
                    this.deSelectItem(this.formDesignerItem);
                    if (this.formDesignerToolbarModule && this.pdfViewer.enableFormDesigner) {
                        this.formDesignerToolbarModule.resetFormDesignerToolbar();
                    }
                    this.deSelectItem(this.redactionItem);
                    if (this.redactionToolbarModule) {
                        this.redactionToolbarModule.resetToolbar();
                    }
                } else if (this.pdfViewerBase.pageCount > 0) {
                    const obj: HTMLElement = this.pdfViewerBase.getElement('_currentPageInputContainer');
                    if (obj) {
                        this.enableItems(this.downloadItem.parentElement, true);
                        this.enableItems(this.printItem.parentElement, true);
                        this.toolbar.enableItems(this.pdfViewerBase.getElement('_currentPageInputContainer'), true);
                        this.enableItems(this.pdfViewerBase.getElement('_zoomDropDownContainer'), true);
                        this.updateUndoRedoButtons();
                        this.updateNavigationButtons();
                        this.updateZoomButtons();
                        if (this.pdfViewer.magnificationModule) {
                            this.zoomDropDown.readonly = false;
                        }
                        this.updateInteractionItems();
                        // modify this condition if new annotation types are added.
                        if (this.pdfViewer.annotationModule && this.pdfViewer.enableAnnotation &&
                            this.pdfViewer.readOnlySettings && !this.pdfViewer.readOnlySettings.annotations) {
                            this.enableItems(this.annotationItem.parentElement, true);
                        }
                        if (this.pdfViewer.formDesignerModule && this.pdfViewer.enableFormDesigner &&
                            this.pdfViewer.readOnlySettings && !this.pdfViewer.readOnlySettings.formFields) {
                            this.enableItems(this.formDesignerItem.parentElement, true);
                        }
                        if (this.pdfViewer.annotation && this.pdfViewer.annotation.redactionAnnotationModule) {
                            this.enableItems(this.redactionItem.parentElement, true);
                        }
                        if (this.pdfViewer.textSearchModule && this.pdfViewer.enableTextSearch) {
                            this.enableItems(this.textSearchItem.parentElement, true);
                        }
                        if (this.pdfViewer.annotationModule && this.pdfViewer.enableStickyNotesAnnotation &&
                            this.pdfViewer.readOnlySettings && !this.pdfViewer.readOnlySettings.annotations) {
                            this.enableItems(this.commentItem.parentElement, true);
                        }
                    }
                }
                if (this.pdfViewer.toolbarSettings.annotationToolbarItems) {
                    if (this.pdfViewer.toolbarSettings.annotationToolbarItems.length === 0 ||
                         !this.pdfViewer.annotationModule || !this.pdfViewer.enableAnnotationToolbar) {
                        this.enableToolbarItem(['AnnotationEditTool'], false);
                    }
                }
                if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems) {
                    if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems.length === 0 ||
                         !this.pdfViewer.formDesignerModule || !this.pdfViewer.enableFormDesignerToolbar) {
                        this.enableToolbarItem(['FormDesignerEditTool'], false);
                    }
                }
                if (this.pdfViewer.toolbarSettings.redactionToolbarItems) {
                    if (this.pdfViewer.toolbarSettings.redactionToolbarItems.length === 0 ||
                        this.pdfViewer.annotation && !this.pdfViewer.annotation.redactionAnnotationModule ||
                        !this.pdfViewer.enableRedactionToolbar) {
                        this.enableToolbarItem(['RedactionEditTool'], false);
                    }
                }
                if (!this.pdfViewer.enableDownload) {
                    this.enableDownloadOption(false);
                }
                if (!this.pdfViewer.enablePrint) {
                    this.enablePrintOption(false);
                }
            }
        } else {
            if (this.pdfViewerBase.pageCount === 0) {
                this.enableItems(this.textSearchItem.parentElement, false);
                this.enableItems(this.moreOptionItem.parentElement, false);
                this.enableItems(this.annotationItem.parentElement, false);
                this.enableItems(this.redactionItem.parentElement, false);
            } else if (this.pdfViewerBase.pageCount > 0) {
                if (this.pdfViewer.textSearchModule && this.pdfViewer.enableTextSearch) {
                    this.enableItems(this.textSearchItem.parentElement, true);
                }
                this.enableItems(this.moreOptionItem.parentElement, true);
                if (this.pdfViewer.annotationModule && this.pdfViewer.enableAnnotation &&
                    this.pdfViewer.readOnlySettings && !this.pdfViewer.readOnlySettings.annotations) {
                    this.enableItems(this.annotationItem.parentElement, true);
                }
                if (this.pdfViewer.annotation && this.pdfViewer.annotation.redactionAnnotationModule &&
                    this.pdfViewer.enableRedactionToolbar) {
                    this.enableItems(this.redactionItem.parentElement, true);
                }
                if (!this.pdfViewer.annotationModule || !this.pdfViewer.enableAnnotationToolbar) {
                    this.enableToolbarItem(['AnnotationEditTool'], false);
                }
                if (!this.pdfViewer.annotationModule || !this.pdfViewer.enableRedactionToolbar) {
                    this.enableToolbarItem(['RedactionEditTool'], false);
                }
                this.updateUndoRedoButtons();
                if (this.pdfViewer && this.pdfViewer.element && this.pdfViewer.element.id && this.pdfViewer.isAnnotationToolbarVisible) {
                    const annotationId: string = this.pdfViewer.element.id + '_annotationIcon';
                    this.annotationToolbarModule.createAnnotationToolbarForMobile(annotationId);
                }
                if (this.pdfViewer && this.pdfViewer.element && this.pdfViewer.element.id && this.pdfViewer.isRedactionToolbarVisible) {
                    const redactionId: string = this.pdfViewer.element.id + '_redactionIcon';
                    this.redactionToolbarModule.createRedactionToolbarForMobile(redactionId);
                }
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public updateNavigationButtons(): void {
        if (this.pdfViewer.navigationModule && !this.isPageNavigationToolDisabled) {
            if (this.pdfViewerBase.pageCount === 0 || (this.pdfViewerBase.currentPageNumber === 1 && this.pdfViewerBase.pageCount === 1)) {
                this.enableItems(this.firstPageItem.parentElement, false);
                this.enableItems(this.previousPageItem.parentElement, false);
                this.enableItems(this.nextPageItem.parentElement, false);
                this.enableItems(this.lastPageItem.parentElement, false);
            } else if (this.pdfViewerBase.currentPageNumber === 1 && this.pdfViewerBase.pageCount > 0) {
                this.enableItems(this.firstPageItem.parentElement, false);
                this.enableItems(this.previousPageItem.parentElement, false);
                this.enableItems(this.nextPageItem.parentElement, true);
                this.enableItems(this.lastPageItem.parentElement, true);
            } else if (this.pdfViewerBase.currentPageNumber === this.pdfViewerBase.pageCount && this.pdfViewerBase.pageCount > 0) {
                this.enableItems(this.firstPageItem.parentElement, true);
                this.enableItems(this.previousPageItem.parentElement, true);
                this.enableItems(this.nextPageItem.parentElement, false);
                this.enableItems(this.lastPageItem.parentElement, false);
            } else if (this.pdfViewerBase.currentPageNumber > 1 && this.pdfViewerBase.currentPageNumber < this.pdfViewerBase.pageCount) {
                this.enableItems(this.firstPageItem.parentElement, true);
                this.enableItems(this.previousPageItem.parentElement, true);
                this.enableItems(this.nextPageItem.parentElement, true);
                this.enableItems(this.lastPageItem.parentElement, true);
            }
        } else {
            this.enableItems(this.firstPageItem.parentElement, false);
            this.enableItems(this.previousPageItem.parentElement, false);
            this.enableItems(this.nextPageItem.parentElement, false);
            this.enableItems(this.lastPageItem.parentElement, false);
            this.currentPageBox.readonly = true;
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public updateZoomButtons(): void {
        if (this.pdfViewer.magnificationModule && !this.isMagnificationToolDisabled && (!Browser.isDevice ||
             this.pdfViewer.enableDesktopMode)) {
            if (this.pdfViewer.minZoom != null || this.pdfViewer.maxZoom != null) {
                if (this.pdfViewer.minZoom === this.pdfViewer.maxZoom && this.pdfViewer.magnificationModule.zoomFactor ===
                    this.pdfViewer.minZoom / 100) {
                    this.enableItems(this.zoomInItem.parentElement, false);
                    this.enableItems(this.zoomOutItem.parentElement, false);
                } else if (this.pdfViewer.magnificationModule.zoomFactor <= this.pdfViewer.minZoom / 100) {
                    this.enableItems(this.zoomInItem.parentElement, true);
                    this.enableItems(this.zoomOutItem.parentElement, false);
                } else if (this.pdfViewer.magnificationModule.zoomFactor >= this.pdfViewer.maxZoom / 100) {
                    this.enableItems(this.zoomInItem.parentElement, false);
                    this.enableItems(this.zoomOutItem.parentElement, true);
                } else {
                    this.enableItems(this.zoomInItem.parentElement, true);
                    this.enableItems(this.zoomOutItem.parentElement, true);
                }
            }
            else {
                if (this.pdfViewer.magnificationModule.zoomFactor <= 0.1) {
                    this.enableItems(this.zoomInItem.parentElement, true);
                    this.enableItems(this.zoomOutItem.parentElement, false);
                } else if (this.pdfViewer.magnificationModule.zoomFactor >= 4) {
                    this.enableItems(this.zoomInItem.parentElement, false);
                    this.enableItems(this.zoomOutItem.parentElement, true);
                } else {
                    this.enableItems(this.zoomInItem.parentElement, true);
                    this.enableItems(this.zoomOutItem.parentElement, true);
                }
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public updateUndoRedoButtons(): void {
        if (this.pdfViewer.annotationModule) {
            if (this.pdfViewerBase.pageCount > 0) {
                if (isBlazor()) {
                    this.enableCollectionAvailableInBlazor(this.pdfViewer.annotationModule.actionCollection, 'undo');
                    this.enableCollectionAvailableInBlazor(this.pdfViewer.annotationModule.redoCollection, 'redo');
                } else {
                    if (!isNullOrUndefined(this.undoItem) && !isNullOrUndefined(this.undoItem.parentElement)) {
                        this.enableCollectionAvailable(this.pdfViewer.annotationModule.actionCollection, this.undoItem.parentElement);
                        if (this.hasAvailableAction(this.pdfViewer.annotationModule.actionCollection)) {
                            this.undoItem.setAttribute('tabindex', '0');
                        }
                        else {
                            this.undoItem.setAttribute('tabindex', '-1');
                        }
                    }
                    if (!isNullOrUndefined(this.redoItem) && !isNullOrUndefined(this.redoItem.parentElement)) {
                        this.enableCollectionAvailable(this.pdfViewer.annotationModule.redoCollection, this.redoItem.parentElement);
                        if (this.hasAvailableAction(this.pdfViewer.annotationModule.redoCollection)) {
                            this.redoItem.setAttribute('tabindex', '0');
                        }
                        else {
                            this.redoItem.setAttribute('tabindex', '-1');
                        }
                    }
                }
            } else {
                if (isBlazor()) {
                    //this.pdfViewer._dotnetInstance.invokeMethodAsync('DisableUndoRedoButton', null);
                    this.pdfViewerBase.blazorUIAdaptor.disableUndoRedoButton();
                } else {
                    this.disableUndoRedoButtons();
                }
            }
        } else {
            if (isBlazor()) {
                //this.pdfViewer._dotnetInstance.invokeMethodAsync('DisableUndoRedoButton', null);
                this.pdfViewerBase.blazorUIAdaptor.disableUndoRedoButton();
            } else {
                this.disableUndoRedoButtons();
            }
        }
    }

    private hasAvailableAction(collection: IActionElements[]): boolean {
        return collection.length > 0 &&
            !this.pdfViewer.annotationModule.isReadOnlyAction(collection[collection.length - 1]);
    }

    private enableCollectionAvailable(collection: IActionElements[], item: HTMLElement): void {
        if (this.hasAvailableAction(collection)) {
            this.toolbar.enableItems(item, true);
        } else {
            this.toolbar.enableItems(item, false);
        }
    }

    private enableCollectionAvailableInBlazor(collection: IActionElements[], item: string): void {
        if (this.hasAvailableAction(collection)) {
            //this.pdfViewer._dotnetInstance.invokeMethodAsync('UpdateUndoRedoButton', item, true);
            this.pdfViewerBase.blazorUIAdaptor.updateUndoRedoButton(item, true);
        } else {
            // this.pdfViewer._dotnetInstance.invokeMethodAsync('UpdateUndoRedoButton', item, false);
            this.pdfViewerBase.blazorUIAdaptor.updateUndoRedoButton(item, false);
        }
    }
    private disableUndoRedoButtons(): void {
        if (!isNullOrUndefined(this.undoItem)) {
            this.enableItems(this.undoItem.parentElement, false);
        }
        if (!isNullOrUndefined(this.redoItem)) {
            this.enableItems(this.redoItem.parentElement, false);
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        if (!isBlazor()) {
            this.unWireEvent();
            this.destroyComponent();
            if (this.moreDropDown) {
                this.moreDropDown.destroy();
            }
            if (this.annotationToolbarModule) {
                this.annotationToolbarModule.destroy();
            }
            if (this.formDesignerToolbarModule) {
                this.formDesignerToolbarModule.destroy();
            }
            if (this.redactionToolbarModule) {
                this.redactionToolbarModule.destroy();
            }
            if (this.toolbar) {
                this.toolbar.destroy();
            }
            if (this.toolbarElement) {
                this.toolbarElement.parentElement.removeChild(this.toolbarElement);
            }
        }
    }

    private destroyComponent(): void {
        const componentElement: HTMLElement[] = [this.openDocumentItem, this.firstPageItem, this.previousPageItem, this.nextPageItem,
            this.lastPageItem, this.currentPageBoxElement, this.zoomOutItem, this.zoomInItem, this.zoomDropdownItem, this.textSelectItem,
            this.panItem, this.submitItem, this.undoItem, this.redoItem, this.commentItem, this.textSearchItem, this.annotationItem,
            this.redactionItem, this.formDesignerItem, this.printItem, this.downloadItem];
        for (let i: number = 0; i < componentElement.length; i++) {
            if (componentElement[parseInt(i.toString(), 10)]) {
                this.destroyDependentComponent(componentElement[parseInt(i.toString(), 10)] as DomElements);
            }
        }
    }

    private destroyDependentComponent(component: DomElements): void {
        if (component.ej2_instances) {
            for (let i: number = component.ej2_instances.length - 1; i >= 0; i--) {
                (component.ej2_instances[parseInt(i.toString(), 10)] as {destroy(): void}).destroy();
            }
        }
    }

    /**
     * @param {number} pageIndex - It describes about the page index
     * @private
     * @returns {void}
     */
    public updateCurrentPage(pageIndex: number): void {
        if (this.pdfViewerBase.pageCount > 0) {
            if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
                if (!isBlazor()) {
                    if (!isNullOrUndefined(this.currentPageBox)) {
                        if (this.currentPageBox.value === pageIndex) {
                            (this.currentPageBoxElement as HTMLInputElement).value = pageIndex.toString();
                        }
                        this.currentPageBox.value = pageIndex;
                        this.currentPageBox.dataBind();
                    }
                } else {
                    //this.pdfViewer._dotnetInstance.invokeMethodAsync('OnPageChanged', pageIndex);
                    this.pdfViewerBase.blazorUIAdaptor.pageChanged(pageIndex);
                }
                this.pdfViewerBase.currentPageNumber = pageIndex;
                this.pdfViewer.currentPageNumber = pageIndex;
                if (pageIndex === this.pdfViewerBase.pageCount) {
                    this.updateNavigationButtons();
                }
            } else {
                this.pdfViewerBase.mobileSpanContainer.innerHTML = pageIndex.toString();
                this.pdfViewerBase.mobilecurrentPageContainer.innerHTML = pageIndex.toString();
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public updateTotalPage(): void {
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            if (this.pdfViewerBase.pageCount > 0) {
                if (!isNullOrUndefined(this.currentPageBox)) {
                    this.currentPageBox.min = 1;
                    this.currentPageBox.dataBind();
                }
            }
            if (!isNullOrUndefined(this.totalPageItem))
            {this.totalPageItem.textContent = this.pdfViewer.localeObj.getConstant('of') + this.pdfViewerBase.pageCount.toString(); }
        }
    }

    /**
     * @param {event} event - It describes about the event
     * @private
     * @returns {void}
     */
    public openFileDialogBox(event: Event): void {
        event.preventDefault();
        this.fileInputElement.click();
    }

    private createToolbar(controlWidth: string | number, skipToolbarCreation?: boolean): HTMLElement {
        if (skipToolbarCreation) {
            this.toolItems = [];
            this.itemsIndexArray = [];
            this.toolbarElement.classList.remove('e-rtl');
        }
        else {
            this.toolbarElement = createElement('div', { id: this.pdfViewer.element.id + '_toolbarContainer', className: 'e-pv-toolbar' });
            this.pdfViewerBase.viewerMainContainer.appendChild(this.toolbarElement);
        }
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            this.toolbar = new tool({
                clicked: this.toolbarClickHandler, width: '', height: '', overflowMode: 'Popup', cssClass: 'e-pv-toolbar-scroll',
                items: this.createToolbarItems(), created: () => {
                    this.createZoomDropdown();
                    this.createNumericTextBox();
                    this.toolbar.refreshOverflow();
                }
            });
            this.toolbar.isStringTemplate = true;
            if (this.pdfViewer.enableRtl) {
                this.toolbar.enableRtl = true;
            }
            this.toolbar.appendTo(this.toolbarElement);
            this.applyToolbarSettings();
            this.afterToolbarCreation();
            this.updateTotalPage();
            this.toolbarElement.addEventListener('keydown', this.onToolbarKeydown);
            this.toolbarElement.setAttribute('aria-label', 'Toolbar');
        } else {
            this.createToolbarItemsForMobile();
            this.afterToolbarCreationInMobile();
            if (this.pdfViewer.enableRtl) {
                this.toolbar.enableRtl = true;
            }
            this.applyToolbarSettingsForMobile();
            this.disableUndoRedoButtons();
        }
        return this.toolbarElement;
    }

    /**
     * Create a custom toolbar item in the PdfViewer
     *
     * @param  {number} startIndex - It describes about the start index
     * @returns {void}
     */
    private createCustomItem(startIndex: number): void {
        if (!isNullOrUndefined(this.pdfViewer.toolbarSettings)) {
            if (isNullOrUndefined(this.pdfViewer.toolbarSettings.toolbarItems)) {
                this.pdfViewer.toolbarSettings.toolbarItems = ['OpenOption', 'PageNavigationTool', 'MagnificationTool', 'SelectionTool',
                    'PanTool', 'UndoRedoTool', 'CommentTool', 'SubmitForm', 'SearchOption', 'AnnotationEditTool',
                    'FormDesignerEditTool', 'PrintOption', 'DownloadOption'];
            }
            if (isNullOrUndefined(this.pdfViewer.toolbarSettings.annotationToolbarItems)) {
                this.pdfViewer.toolbarSettings.annotationToolbarItems = ['HighlightTool', 'UnderlineTool', 'StrikethroughTool', 'SquigglyTool',
                    'ColorEditTool', 'OpacityEditTool', 'AnnotationDeleteTool', 'StampAnnotationTool', 'HandWrittenSignatureTool',
                    'InkAnnotationTool', 'InkEraserTool', 'FreehandHighlightTool', 'LinkTool', 'StartArrowAnnotationTool', 'ShapeTool', 'CalibrateTool', 'BorderStyleAnnotationTool', 'StrokeColorEditTool', 'ThicknessEditTool',
                    'FreeTextAnnotationTool', 'CalloutAnnotationTool', 'FontFamilyAnnotationTool', 'FontSizeAnnotationTool', 'FontStylesAnnotationTool',
                    'FontAlignAnnotationTool', 'FontColorAnnotationTool', 'CommentPanelTool'];
            }
            if (isNullOrUndefined(this.pdfViewer.toolbarSettings.formDesignerToolbarItems)) {
                this.pdfViewer.toolbarSettings.formDesignerToolbarItems = ['TextboxTool', 'PasswordTool', 'CheckBoxTool',
                    'RadioButtonTool', 'DropdownTool', 'ListboxTool', 'DrawSignatureTool', 'ButtonTool', 'DeleteTool', 'BarcodeTool', 'DateTimeTool'];
            }
            if (isNullOrUndefined(this.pdfViewer.toolbarSettings.redactionToolbarItems)) {
                this.pdfViewer.toolbarSettings.redactionToolbarItems = ['MarkForRedaction', 'RedactPages', 'RedactionPanel', 'Redact', 'RemoveAnnotation', 'CommentPanel', 'Close'];
            }
            if (isNullOrUndefined(this.pdfViewer.toolbarSettings.showTooltip)) {
                this.pdfViewer.toolbarSettings.showTooltip = true;
            }
        }
        for (let j: number = startIndex; j < this.pdfViewer.toolbarSettings.toolbarItems.length; j++) {
            if (typeof (this.pdfViewer.toolbarSettings.toolbarItems[parseInt(j.toString(), 10)]) === 'object') {
                const customToolbarItem: IToolItem =
                 (this.pdfViewer.toolbarSettings.toolbarItems[parseInt(j.toString(), 10)] as IToolItem);
                if (!isNullOrUndefined(customToolbarItem.prefixIcon) && customToolbarItem.prefixIcon !== '') {
                    customToolbarItem.prefixIcon += ' e-pv-icon';
                }
                //Generate a text button template
                if ((isNullOrUndefined(customToolbarItem.prefixIcon) || customToolbarItem.prefixIcon === '') && isNullOrUndefined(customToolbarItem.template)) {
                    const customButton: HTMLButtonElement = document.createElement('button');
                    customButton.id = 'Custom';
                    customButton.className = 'e-tbar-btn';
                    customButton.style.fontSize = '14px';
                    const customSpan: HTMLSpanElement = document.createElement('span');
                    customSpan.textContent = !isNullOrUndefined(customToolbarItem.text) ? customToolbarItem.text : 'Custom Toolbar Item';
                    customButton.appendChild(customSpan);
                    customToolbarItem.template = customButton;
                }
                this.toolItems.push(customToolbarItem);
                if (isNullOrUndefined(customToolbarItem.align) || customToolbarItem.align === 'Left') {
                    this.toolItems.push({ type: 'Separator', align: 'Left' });
                }
            }
            else {
                break;
            }
        }
    }

    private createToolbarItems(): ItemModel[] {
        const currentPageInputTemplate: string = this.createCurrentPageInputTemplate();
        const totalPageTemplate: string = this.createTotalPageTemplate();
        const zoomDropDownTemplateString: string = this.createZoomDropdownElement();
        const submitButton: HTMLButtonElement = document.createElement('button');
        submitButton.id = this.pdfViewer.element.id + '_submitForm';
        submitButton.className = 'e-tbar-btn';
        submitButton.style.fontSize = '15px';
        const spanElement: HTMLSpanElement = document.createElement('span');
        spanElement.id = this.pdfViewer.element.id + '_submitFormSpan';
        spanElement.className = 'e-tbar-btn-text e-pv-submitform-text';
        spanElement.textContent = this.pdfViewer.localeObj.getConstant('SubmitForm');
        submitButton.appendChild(spanElement);
        const defaultToolbarOrder: (ToolbarItem | 'CollaborativeUsers')[] = ['OpenOption', 'PageNavigationTool', 'MagnificationTool', 'SelectionTool', 'PanTool', 'UndoRedoTool', 'CommentTool', 'SubmitForm', 'SearchOption', 'AnnotationEditTool', 'RedactionEditTool', 'FormDesignerEditTool', 'PrintOption', 'DownloadOption', 'CollaborativeUsers'];
        for (let i: number = 0; i < defaultToolbarOrder.length; i++) {
            if (i === 0) {
                this.createCustomItem(i);
            }
            const toolbarItemOrder: number = i;
            switch (toolbarItemOrder) {
            case 0:
                this.itemsIndexArray.push({ item: 'OpenOption', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                this.toolItems.push({ prefixIcon: 'e-pv-open-document-icon e-pv-icon', cssClass: 'e-pv-open-document-container', id: this.pdfViewer.element.id + '_open', text: this.pdfViewer.localeObj.getConstant('Open text'), align: 'Left' });
                this.toolItems.push({ type: 'Separator', align: 'Left', cssClass: 'e-pv-open-separator-container' });
                break;
            case 1:
                if (!this.pdfViewer.enableRtl) {
                    this.itemsIndexArray.push({ item: 'PageNavigationTool', startIndex: this.toolItems.length, endIndex: this.toolItems.length + 5 });
                    this.toolItems.push({ prefixIcon: 'e-pv-first-page-navigation-icon e-pv-icon', cssClass: 'e-pv-first-page-navigation-container', id: this.pdfViewer.element.id + '_firstPage', text: this.pdfViewer.localeObj.getConstant('First text'), align: 'Left' });
                    this.toolItems.push({ prefixIcon: 'e-pv-previous-page-navigation-icon e-pv-icon', cssClass: 'e-pv-previous-page-navigation-container', id: this.pdfViewer.element.id + '_previousPage', text: this.pdfViewer.localeObj.getConstant('Previous text'), align: 'Left' });
                    this.toolItems.push({ prefixIcon: 'e-pv-next-page-navigation-icon e-pv-icon', cssClass: 'e-pv-next-page-navigation-container', id: this.pdfViewer.element.id + '_nextPage', text: this.pdfViewer.localeObj.getConstant('Next text'), align: 'Left' });
                    this.toolItems.push({ prefixIcon: 'e-pv-last-page-navigation-icon e-pv-icon', cssClass: 'e-pv-last-page-navigation-container', id: this.pdfViewer.element.id + '_lastPage', text: this.pdfViewer.localeObj.getConstant('Last text'), align: 'Left' });
                    this.toolItems.push({ template: currentPageInputTemplate, align: 'Left', cssClass: 'e-pv-current-page-container' });
                    this.toolItems.push({ template: totalPageTemplate, align: 'Left', cssClass: 'e-pv-total-page-container' });
                } else {
                    this.itemsIndexArray.push({ item: 'PageNavigationTool', startIndex: this.toolItems.length, endIndex: this.toolItems.length + 5 });
                    this.toolItems.push({ prefixIcon: 'e-pv-last-page-navigation-icon e-pv-icon', cssClass: 'e-pv-last-page-navigation-container', id: this.pdfViewer.element.id + '_firstPage', text: this.pdfViewer.localeObj.getConstant('First text'), align: 'Left' });
                    this.toolItems.push({ prefixIcon: 'e-pv-next-page-navigation-icon e-pv-icon', cssClass: 'e-pv-next-page-navigation-container', id: this.pdfViewer.element.id + '_previousPage', text: this.pdfViewer.localeObj.getConstant('Previous text'), align: 'Left' });
                    this.toolItems.push({ prefixIcon: 'e-pv-previous-page-navigation-icon e-pv-icon', cssClass: 'e-pv-previous-page-navigation-container', id: this.pdfViewer.element.id + '_nextPage', text: this.pdfViewer.localeObj.getConstant('Next text'), align: 'Left' });
                    this.toolItems.push({ prefixIcon: 'e-pv-first-page-navigation-icon e-pv-icon', cssClass: 'e-pv-first-page-navigation-container', id: this.pdfViewer.element.id + '_lastPage', text: this.pdfViewer.localeObj.getConstant('Last text'), align: 'Left' });
                    this.toolItems.push({ template: totalPageTemplate, align: 'Left', cssClass: 'e-pv-total-page-container' });
                    this.toolItems.push({ template: currentPageInputTemplate, align: 'Left', cssClass: 'e-pv-current-page-container' });
                }
                this.toolItems.push({ type: 'Separator', align: 'Left', cssClass: 'e-pv-navigation-separator-container' });
                break;
            case 2:
                this.itemsIndexArray.push({ item: 'MagnificationTool', startIndex: this.toolItems.length, endIndex: this.toolItems.length + 2 });
                this.toolItems.push({ prefixIcon: 'e-pv-zoom-out-icon e-pv-icon', cssClass: 'e-pv-zoom-out-container', id: this.pdfViewer.element.id + '_zoomOut', text: this.pdfViewer.localeObj.getConstant('Zoom out text'), align: 'Left' });
                this.toolItems.push({ prefixIcon: 'e-pv-zoom-in-icon e-pv-icon', cssClass: 'e-pv-zoom-in-container', id: this.pdfViewer.element.id + '_zoomIn', text: this.pdfViewer.localeObj.getConstant('Zoom in text'), align: 'Left' });
                this.toolItems.push({ template: zoomDropDownTemplateString, cssClass: 'e-pv-zoom-drop-down-container', align: 'Left' });
                this.toolItems.push({ type: 'Separator', align: 'Left', cssClass: 'e-pv-magnification-separator-container' });
                break;
            case 3:
                this.itemsIndexArray.push({ item: 'SelectionTool', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                this.toolItems.push({ prefixIcon: 'e-pv-text-select-tool-icon e-pv-icon', cssClass: 'e-pv-text-select-tool-container', id: this.pdfViewer.element.id + '_selectTool', text: this.pdfViewer.localeObj.getConstant('Selection text') });
                break;
            case 4:
                this.itemsIndexArray.push({ item: 'PanTool', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                this.toolItems.push({ prefixIcon: 'e-pv-pan-tool-icon e-pv-icon', cssClass: 'e-pv-pan-tool-container', id: this.pdfViewer.element.id + '_handTool', text: this.pdfViewer.localeObj.getConstant('Pan text') });
                this.toolItems.push({ type: 'Separator', align: 'Left', cssClass: 'e-pv-pan-separator-container' });
                break;
            case 5:
                this.itemsIndexArray.push({ item: 'UndoRedoTool', startIndex: this.toolItems.length, endIndex: this.toolItems.length + 1 });
                this.toolItems.push({ prefixIcon: 'e-pv-undo-icon e-pv-icon', cssClass: 'e-pv-undo-container', id: this.pdfViewer.element.id + '_undo', text: this.pdfViewer.localeObj.getConstant('Undo'), align: 'Left' });
                this.toolItems.push({ prefixIcon: 'e-pv-redo-icon e-pv-icon', cssClass: 'e-pv-redo-container', id: this.pdfViewer.element.id + '_redo', text: this.pdfViewer.localeObj.getConstant('Redo'), align: 'Left' });
                this.toolItems.push({ type: 'Separator', align: 'Left', cssClass: 'e-pv-undo-separator-container' });
                break;
            case 6:
                this.itemsIndexArray.push({ item: 'CommentTool', startIndex: this.toolItems.length, endIndex: this.toolItems.length + 1 });
                this.toolItems.push({ prefixIcon: 'e-pv-comment-icon e-pv-icon', cssClass: 'e-pv-comment-container', id: this.pdfViewer.element.id + '_comment', text: this.pdfViewer.localeObj.getConstant('Add Comments'), align: 'Left' });
                this.toolItems.push({ type: 'Separator', align: 'Left', cssClass: 'e-pv-comment-separator-container' });
                break;
            case 7:
                this.itemsIndexArray.push({ item: 'SubmitForm', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                this.toolItems.push({ template: submitButton, cssClass: 'e-pv-submit', align: 'Left' });
                break;
            case 8:
                this.itemsIndexArray.push({ item: 'SearchOption', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                this.toolItems.push({ prefixIcon: 'e-pv-text-search-icon e-pv-icon', cssClass: 'e-pv-text-search-container', id: this.pdfViewer.element.id + '_search', text: this.pdfViewer.localeObj.getConstant('Search text'), align: 'Right' });
                break;
            case 9:
                this.itemsIndexArray.push({ item: 'AnnotationEditTool', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                this.toolItems.push({ prefixIcon: 'e-pv-annotation-icon e-pv-icon', cssClass: 'e-pv-annotation-container', id: this.pdfViewer.element.id + '_annotation', text: this.pdfViewer.localeObj.getConstant('Annotation Edit text'), align: 'Right' });
                break;
            case 10:
                this.itemsIndexArray.push({ item: 'RedactionEditTool', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                this.toolItems.push({ prefixIcon: 'e-pv-redaction-icon e-pv-icon', cssClass: 'e-pv-redaction-container', id: this.pdfViewer.element.id + '_redaction', text: this.pdfViewer.localeObj.getConstant('Redaction'), align: 'Right' });
                break;
            case 11:
                this.itemsIndexArray.push({ item: 'FormDesignerEditTool', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                this.toolItems.push({ prefixIcon: 'e-pv-formdesigner-icon e-pv-icon', cssClass: 'e-pv-formdesigner-container', id: this.pdfViewer.element.id + '_formdesigner', text: this.pdfViewer.localeObj.getConstant('FormDesigner Edit text'), align: 'Right' });
                break;
            case 12:
                this.itemsIndexArray.push({ item: 'PrintOption', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                this.toolItems.push({ prefixIcon: 'e-pv-print-document-icon e-pv-icon', cssClass: 'e-pv-print-document-container', id: this.pdfViewer.element.id + '_print', text: this.pdfViewer.localeObj.getConstant('Print text'), align: 'Right' });
                break;
            case 13:
                this.itemsIndexArray.push({ item: 'DownloadOption', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                this.toolItems.push({ prefixIcon: 'e-pv-download-document-icon e-pv-icon', cssClass: 'e-pv-download-document-container', id: this.pdfViewer.element.id + '_download', text: this.pdfViewer.localeObj.getConstant('Download'), align: 'Right' });
                break;
            case 14:
                // Only add CollaborativeUsers item if in collaborative editing mode
                if (this.pdfViewer.isCollaborativeEditing && this.pdfViewer.collaborativeUsers &&
                    this.pdfViewer.collaborativeUsers.length > 0) {
                    this.itemsIndexArray.push({ item: 'CollaborativeUsers', startIndex: this.toolItems.length, endIndex: this.toolItems.length });
                    const avatarTemplate: string = this.createCollaborativeUsersTemplate();
                    this.toolItems.push({ type: 'Separator', align: 'Right', cssClass: 'e-pv-collaborator-separator-container' });
                    this.toolItems.push({ template: avatarTemplate, cssClass: 'e-pv-collaborative-users-container',
                        id: this.pdfViewer.element.id + '_users', align: 'Right' });
                }
                break;
            }
            for (let k: number = 0; k < this.pdfViewer.toolbarSettings.toolbarItems.length; k++) {
                if (defaultToolbarOrder[parseInt(i.toString(), 10)] ===
                this.pdfViewer.toolbarSettings.toolbarItems[parseInt(k.toString(), 10)]) {
                    if (typeof (this.pdfViewer.toolbarSettings.toolbarItems[k + 1]) === 'object') {
                        this.createCustomItem(k + 1);
                    }
                    else {
                        break;
                    }
                }
            }
        }
        return this.toolItems;
    }

    private afterToolbarCreationInMobile(): void {
        this.itemsContainer = this.toolbar.element.childNodes[0] as HTMLElement;
        this.itemsContainer.id = this.pdfViewer.element.id + '_toolbarItemsContainer';
        this.openDocumentItem = this.addClassToolbarItem('_open', 'e-pv-open-document', this.pdfViewer.localeObj.getConstant('Open'));
        this.undoItem = this.addClassToolbarItem('_undo', 'e-pv-undo', this.pdfViewer.localeObj.getConstant('Undo'));
        this.redoItem = this.addClassToolbarItem('_redo', 'e-pv-redo', this.pdfViewer.localeObj.getConstant('Redo'));
        this.annotationItem = this.addClassToolbarItem('_annotation', 'e-pv-annotation', this.pdfViewer.localeObj.getConstant('Annotation'));
        this.redactionItem = this.addClassToolbarItem('_redaction', 'e-pv-redaction', this.pdfViewer.localeObj.getConstant('Redaction'));
        this.textSearchItem = this.addClassToolbarItem('_search', 'e-pv-text-search', this.pdfViewer.localeObj.getConstant('Text Search'));
    }

    private afterToolbarCreation(): void {
        const isMac: boolean = /ipad|iphone|ipod|mac/.test(navigator.userAgent.toLowerCase()) ? true : false;
        this.itemsContainer = this.toolbar.element.childNodes[0] as HTMLElement;
        this.itemsContainer.id = this.pdfViewer.element.id + '_toolbarItemsContainer';
        this.openDocumentItem = this.addClassToolbarItem('_open', 'e-pv-open-document', this.pdfViewer.localeObj.getConstant('Open') + (isMac ? ' (⌘+O)' : ' (Ctrl+O)'));
        this.undoItem = this.addClassToolbarItem('_undo', 'e-pv-undo', this.pdfViewer.localeObj.getConstant('Undo') + (isMac ? ' (⌘+Z)' : ' (Ctrl+Z)'));
        this.redoItem = this.addClassToolbarItem('_redo', 'e-pv-redo', this.pdfViewer.localeObj.getConstant('Redo') + (isMac ? ' (⌘+Y)' : ' (Ctrl+Y)'));
        if (!this.pdfViewer.enableRtl) {
            this.firstPageItem = this.addClassToolbarItem('_firstPage', 'e-pv-first-page-navigation', this.pdfViewer.localeObj.getConstant('Go To First Page') + (isMac ? ' (⌘+← or ⌘+↑)' : ' (Ctrl+← or Ctrl+↑)'));
            this.previousPageItem = this.addClassToolbarItem('_previousPage', 'e-pv-previous-page-navigation', this.pdfViewer.localeObj.getConstant('Previous Page') + (' (←)'));
            this.nextPageItem = this.addClassToolbarItem('_nextPage', 'e-pv-next-page-navigation', this.pdfViewer.localeObj.getConstant('Next Page') + (' (→)'));
            this.lastPageItem = this.addClassToolbarItem('_lastPage', 'e-pv-last-page-navigation', this.pdfViewer.localeObj.getConstant('Go To Last Page') + (isMac ? ' (⌘+→ or ⌘+↓)' : ' (Ctrl+→ or Ctrl+↓)'));
        } else {
            this.firstPageItem = this.addClassToolbarItem('_firstPage', 'e-pv-last-page-navigation', this.pdfViewer.localeObj.getConstant('Go To First Page') + (isMac ? ' (⌘+← or ⌘+↑)' : ' (Ctrl+← or Ctrl+↑)'));
            this.previousPageItem = this.addClassToolbarItem('_previousPage', 'e-pv-next-page-navigation', this.pdfViewer.localeObj.getConstant('Previous Page') + (' (←)'));
            this.nextPageItem = this.addClassToolbarItem('_nextPage', 'e-pv-previous-page-navigation', this.pdfViewer.localeObj.getConstant('Next Page') + (' (→)'));
            this.lastPageItem = this.addClassToolbarItem('_lastPage', 'e-pv-first-page-navigation', this.pdfViewer.localeObj.getConstant('Go To Last Page') + (isMac ? ' (⌘+→ or ⌘+↓)' : ' (Ctrl+→ or Ctrl+↓)'));
        }
        this.zoomOutItem = this.addClassToolbarItem('_zoomOut', 'e-pv-zoom-out', this.pdfViewer.localeObj.getConstant('Zoom Out') + (isMac ? ' (⌘+Minus)' : ' (Ctrl+Minus)'));
        this.zoomInItem = this.addClassToolbarItem('_zoomIn', 'e-pv-zoom-in', this.pdfViewer.localeObj.getConstant('Zoom In') + (isMac ? ' (⌘+Plus)' : ' (Ctrl+Plus)'));
        this.textSelectItem = this.addClassToolbarItem('_selectTool', 'e-pv-text-select-tool', this.pdfViewer.localeObj.getConstant('Text Selection') + (isMac ? ' (⇧+V)' : ' (Shift+V)'));
        this.panItem = this.addClassToolbarItem('_handTool', 'e-pv-pan-tool', this.pdfViewer.localeObj.getConstant('Panning') + (isMac ? ' (⇧+H)' : ' (Shift+H)'));
        this.commentItem = this.addClassToolbarItem('_comment', 'e-pv-comment', this.pdfViewer.localeObj.getConstant('Add Comments'));
        this.textSearchItem = this.addClassToolbarItem('_search', 'e-pv-text-search', this.pdfViewer.localeObj.getConstant('Text Search') + (isMac ? ' (⌘+F)' : ' (Ctrl+F)'));
        this.textSearchItem.setAttribute('aria-label', this.pdfViewer.localeObj.getConstant('Search text'));
        this.annotationItem = this.addClassToolbarItem('_annotation', 'e-pv-annotation', this.pdfViewer.localeObj.getConstant('Annotation') + (isMac ? ' (⌘+⇧+A)' : ' (Ctrl+Shift+A)'));
        this.annotationItem.setAttribute('aria-label', this.pdfViewer.localeObj.getConstant('Annotation Edit text'));
        this.formDesignerItem = this.addClassToolbarItem('_formdesigner', 'e-pv-formdesigner', this.pdfViewer.localeObj.getConstant('FormDesigner'));
        this.redactionItem = this.addClassToolbarItem('_redaction', 'e-pv-redaction', this.pdfViewer.localeObj.getConstant('Redaction'));
        this.printItem = this.addClassToolbarItem('_print', 'e-pv-print-document', this.pdfViewer.localeObj.getConstant('Print') + (isMac ? ' (⌘+P)' : ' (Ctrl+P)'));
        this.downloadItem = this.addClassToolbarItem('_download', 'e-pv-download-document', this.pdfViewer.localeObj.getConstant('Download file') + (isMac ? ' (⌘+S)' : ' (Ctrl+S)'));
        this.zoomDropdownItem = this.pdfViewerBase.getElement('_zoomDropDown');
        this.createTooltip(this.zoomDropdownItem, this.pdfViewer.localeObj.getConstant('Zoom'));
        this.zoomDropdownItem.setAttribute('aria-label', this.pdfViewer.localeObj.getConstant('Zoom'));
        this.addPropertiesToolItemContainer(this.zoomDropdownItem.parentElement.parentElement, null, '_zoomDropDownContainer');
        this.createTooltip(this.currentPageBoxElement, this.pdfViewer.localeObj.getConstant('Page Number') + (isMac ? ' (⌘+G)' : ' (Ctrl+G)'));
        this.currentPageBoxElement.setAttribute('aria-label', this.pdfViewer.localeObj.getConstant('Page Number'));
        this.submitItem = this.pdfViewerBase.getElement('_submitForm');
        this.addPropertiesToolItemContainer(this.submitItem.parentElement, 'e-pv-submit', '_submitFormContainer');
        this.createTooltip(this.submitItem, this.pdfViewer.localeObj.getConstant('SubmitForm'));
        this.submitItem.setAttribute('aria-label', this.pdfViewer.localeObj.getConstant('SubmitForm'));
        const currentPageInputContainer: HTMLElement = this.currentPageBoxElement && this.currentPageBoxElement.parentElement ?
            this.currentPageBoxElement.parentElement.parentElement : null;
        if (currentPageInputContainer) {
            this.addPropertiesToolItemContainer(currentPageInputContainer, 'e-pv-current-page-container', '_currentPageInputContainer');
            currentPageInputContainer.style.minWidth = '20px';
        }
        this.totalPageItem = this.pdfViewerBase.getElement('_totalPage');
        this.addPropertiesToolItemContainer(this.totalPageItem.parentElement, 'e-pv-total-page-container', '_totalPageContainer');
        this.createCustomItemTooltip();
    }

    private createCustomItemTooltip(): void {
        for (let x: number = 0; x < this.pdfViewer.toolbarSettings.toolbarItems.length; x++) {
            const toolbarItem: IToolItem = this.pdfViewer.toolbarSettings.toolbarItems[parseInt(x.toString(), 10)] as IToolItem;
            let id: string;
            if (typeof (toolbarItem) === 'object' && (toolbarItem as IToolItem).tooltipText) {
                if (toolbarItem.template) {
                    let match: RegExpMatchArray;
                    if (typeof toolbarItem.template === 'string') {
                        match = toolbarItem.template.match(/id="([^"]+)"/);
                        id = match ? match[1] : null;
                    }
                    else if (toolbarItem.template instanceof HTMLElement) {
                        id = (toolbarItem.template.id ? toolbarItem.template.id : (toolbarItem.id ? toolbarItem.id : null));
                    }
                }
                else {
                    id = toolbarItem.id;
                }

                if (id) {
                    const element: HTMLElement = document.getElementById(id);
                    if (element) {
                        element.title = '';
                        element.parentElement.title = '';
                        element.classList.add('e-popup-text', 'e-pv-tbar-btn');
                        this.createTooltip(element, toolbarItem.tooltipText);
                        if (toolbarItem.template) {
                            const styles: CSSStyleDeclaration = window.getComputedStyle(element);
                            element.style.color = styles.color;
                        }
                    }
                }
            }
        }
    }

    /**
     * @param {string} idString - It describes about the idString value
     * @param {string} className - It describes about the class name
     * @param {string} tooltipText - It describes about the tooltip text
     * @private
     * @returns {HTMLElement} - html element
     */
    public addClassToolbarItem(idString: string, className: string, tooltipText: string): HTMLElement {
        const element: HTMLElement = this.pdfViewerBase.getElement(idString);
        element.classList.add(className);
        element.classList.add('e-pv-tbar-btn');
        element.setAttribute('aria-label', tooltipText);
        element.parentElement.classList.add(className + '-container');
        element.parentElement.classList.add('e-popup-text');
        element.parentElement.id = this.pdfViewer.element.id + idString + 'Container';
        if (element.childNodes.length > 0) {
            const spanElement: HTMLElement = element.childNodes[0] as HTMLElement;
            spanElement.id = this.pdfViewer.element.id + idString + 'Icon';
            spanElement.classList.remove('e-icons');
            spanElement.classList.remove('e-btn-icon');
            if (this.pdfViewer.enableRtl) {
                spanElement.classList.add('e-right');
            }
            const textElement: HTMLElement = element.childNodes[1] as HTMLElement;
            if (textElement) {
                if (textElement.classList.contains('e-tbar-btn-text')) {
                    textElement.id = this.pdfViewer.element.id + idString + 'Text';
                }
            }
        }
        element.style.width = '';
        this.createTooltip(element, tooltipText);
        return element;
    }

    private addPropertiesToolItemContainer(element: HTMLElement, className: string, idString: string): void {
        if (className !== null) {
            element.classList.add(className);
        }
        element.classList.add('e-popup-text');
        element.id = this.pdfViewer.element.id + idString;
    }

    private createZoomDropdownElement(): string {
        const zoomDropdownElement: HTMLElement = this.createToolbarItem('input', this.pdfViewer.element.id + '_zoomDropDown', null);
        return zoomDropdownElement.outerHTML;
    }

    /**
     * @private
     * @returns {void}
     */
    public createZoomDropdown(): void {
        // eslint-disable-next-line
        const proxy: Toolbar = this;
        let minZoom: number = proxy.pdfViewer.minZoom;
        let maxZoom: number = proxy.pdfViewer.maxZoom;
        const items: IItem[] = [];
        const zoomValues: number[] = [10, 25, 50, 75, 100, 125, 150, 200, 400];
        if (minZoom != null && maxZoom != null && minZoom > maxZoom) {
            const tempZoomValue: number = maxZoom;
            maxZoom = minZoom;
            minZoom = tempZoomValue;
        }
        if (minZoom != null || maxZoom != null) {
            const isWithinRange: (zoom: number) => boolean = (zoom: number): boolean => {
                return (minZoom == null || zoom >= minZoom) && (maxZoom == null || zoom <= maxZoom);
            };
            let idCounter: number = 0;
            if (minZoom != null && !items.some((item: IItem) => parseInt(item.id, 10) === minZoom)) {
                items.push({ percent: minZoom + '%', id: idCounter.toString() });
                idCounter++;
            }
            for (let i: number = 0; i < zoomValues.length; i++) {
                const zoom: number = zoomValues[parseInt(i.toString(), 10)];
                if (isWithinRange(zoom) && zoom !== minZoom && zoom !== maxZoom) {
                    items.push({ percent: zoom + '%', id: idCounter.toString() });
                    idCounter++;
                }
            }
            if (maxZoom != null && !items.some((item: IItem) => parseInt(item.id, 10) === maxZoom) && maxZoom !== minZoom) {
                items.push({ percent: maxZoom + '%', id: idCounter.toString() });
                idCounter++;
            }
            items.sort((a: IItem, b: IItem) => parseInt(a.id, 10) - parseInt(b.id, 10));
        }
        else {
            items.push({ percent: '10%', id: '0' }, { percent: '35%', id: '1' }, { percent: '50%', id: '2' }, { percent: '75%', id: '3' }, { percent: '100%', id: '4' }, { percent: '125%', id: '5' }, { percent: '150%', id: '6' }, { percent: '200%', id: '7' }, { percent: '400%', id: '8' });
        }
        items.push({ percent: proxy.pdfViewer.localeObj.getConstant('Fit Page'), id: 'fitPage' }, { percent: proxy.pdfViewer.localeObj.getConstant('Fit Width'), id: 'fitWidth' }, { percent: proxy.pdfViewer.localeObj.getConstant('Automatic'), id: 'automatic' });
        if (!proxy.updateZoomDropDown) {
            if (!proxy.pdfViewer.enableRtl) {
                proxy.zoomDropDown = new ComboBox({
                    dataSource: items, text: '100%', fields: { text: 'percent', value: 'id' }, readonly: true, cssClass: 'e-pv-zoom-drop-down', popupHeight: '450px', showClearButton: false, open: proxy.openZoomDropdown.bind(proxy), select: function (args: SelectEventArgs): void {
                        if (args.e.type === 'keydown' && (args.itemData as {percent: string}).percent !== (proxy.zoomDropDown.element as HTMLInputElement).value) {
                            proxy.zoomDropDownChange((proxy.zoomDropDown.element as HTMLInputElement).value);
                            args.cancel = true;
                        }
                    }
                });
            } else {
                proxy.zoomDropDown = new ComboBox({
                    dataSource: items, text: '100%', enableRtl: true, fields: { text: 'percent', value: 'id' }, readonly: true, cssClass: 'e-pv-zoom-drop-down-rtl', popupHeight: '450px', showClearButton: false, open: proxy.openZoomDropdown.bind(proxy), select: function (args: SelectEventArgs): void {
                        if (args.e.type === 'keydown' && (args.itemData as {percent: string}).percent !== (proxy.zoomDropDown.element as HTMLInputElement).value) {
                            proxy.zoomDropDownChange((proxy.zoomDropDown.element as HTMLInputElement).value);
                            args.cancel = true;
                        }
                    }
                });
            }
            proxy.zoomDropDown.appendTo(proxy.pdfViewerBase.getElement('_zoomDropDown'));
        } else {
            if (proxy.zoomDropDown) {
                proxy.zoomDropDown.dataSource = items;
                proxy.zoomDropDown.dataBind(); // re-render with new data
                const updateValue: IItem = items.find((i: IItem) => i.percent === proxy.pdfViewer.magnificationModule.zoomFactor * 100 + '%');
                proxy.zoomDropDown.value = updateValue ? updateValue.id : null;
            }
        }
    }

    private createCurrentPageInputTemplate(): string {
        const goToPageElement: HTMLElement = this.createToolbarItem('input', this.pdfViewer.element.id + '_currentPageInput', null);
        return goToPageElement.outerHTML;
    }

    private createTotalPageTemplate(): string {
        const totalPageElement: HTMLElement = this.createToolbarItem('span', this.pdfViewer.element.id + '_totalPage', 'e-pv-total-page');
        return totalPageElement.outerHTML;
    }

    /**
     * Shared palette used for the per-user border / badge color when more than two
     * collaborators are present. Shared between desktop and mobile refresh routines
     * so the visual design stays in sync.
     * @private
     */
    private randomColor: string[] = [
        '#EF4444',
        '#F59E0B',
        '#8B5CF6',
        '#EC4899',
        '#06B6D4',
        '#10B981',
        '#F97316'
    ];

    /**
     * Normalises the raw image value supplied by the collaboration server so it
     * can be assigned directly to the `src` attribute of an `<img>` element.
     *
     * The server may deliver the avatar in one of three shapes:
     *   - a fully-qualified URL (`https://...`, `http://...`)
     *   - a `blob:` URL produced by `URL.createObjectURL`
     *   - a Base64 payload, either as a complete `data:image/...;base64,` URI
     *     or as the raw Base64 body alone (no scheme/header)
     *
     * Browsers cannot resolve a bare Base64 string as an `<img>` `src`, so any
     * value that does not already carry a `data:` / `http(s):` / `blob:` prefix
     * is treated as a raw PNG Base64 payload and prefixed accordingly.
     * @param {string | undefined} raw - the value supplied by the server payload
     * @private
     * @returns {string | undefined} a `src`-ready URL, or `undefined` for empty input
     */
    private normalizeAvatarImage(raw: string | undefined): string | undefined {
        if (!raw) {
            return undefined;
        }
        const trimmed: string = raw.trim();
        if (/^(data:|https?:\/\/|blob:)/i.test(trimmed)) {
            return trimmed;
        }
        return 'data:image/png;base64,' + trimmed;
    }

    /**
     * Returns the border color used to render a collaborator at the given index.
     * The first two slots are reserved for the primary/secondary brand colors
     * to keep the visual hierarchy stable; the remaining indices fall back to a
     * randomly chosen accent from the shared palette.
     * @param {number} index - zero-based position of the user in the list
     * @private
     * @returns {string} the hex color for the user border
     */
    private getCollaboratorBorderColor(index: number): string {
        if (index === 0) {
            return '#1f7d9c';
        }
        if (index === 1) {
            return '#15803D';
        }
        const palette: string[] = this.randomColor;
        return palette[Math.floor(Math.random() * palette.length)];
    }

    /**
     * Renders a single `<li>` row for the user list popup. Used by both the desktop
     * and mobile refresh routines to keep the row markup, hover behavior and color
     * scheme identical.
     * @param {{ name: string; image: string }} user - the collaborator to render
     * @param {number} index - zero-based position of the user (drives border color)
     * @param {boolean} includeSecondaryFallbackColor - when true (desktop), the
     *  secondary index-1 slot falls back to a brand background. When false (mobile),
     *  only the primary slot uses the brand color; secondary+ indices are randomized.
     * @private
     * @returns {HTMLElement} the populated `<li>` element ready to be appended
     */
    private createCollaboratorListItem(
        user: { name: string; image: string; connectionId: string },
        index: number,
        includeSecondaryFallbackColor: boolean
    ): HTMLElement {
        const borderColor: string = this.getCollaboratorBorderColor(index);
        const listItem: HTMLElement = createElement('li', { className: 'e-pv-list-user' });
        const userAvatar: HTMLElement = createElement('div', {
            className: 'e-pv-user-popup-avatar',
            styles: 'border: 2px solid ' + borderColor + ';'
        });
        const avatarSrc: string | undefined = this.normalizeAvatarImage(user.image);
        if (avatarSrc) {
            const avatarImg: HTMLImageElement = createElement('img', {
                attrs: {
                    src: avatarSrc,
                    alt: user.name
                },
                styles: 'width: 100%; height: 100%; object-fit: cover;'
            }) as HTMLImageElement;
            userAvatar.appendChild(avatarImg);
        } else {
            userAvatar.textContent = this.getUserInitials(user.name);
            userAvatar.classList.add('e-pv-avatar-text');
            if (index === 0) {
                userAvatar.style.backgroundColor = '#5a4cf0';
            } else if (includeSecondaryFallbackColor && index === 1) {
                userAvatar.style.backgroundColor = '#985e2b';
            } else {
                const palette: string[] = this.randomColor;
                userAvatar.style.backgroundColor = palette[Math.floor(Math.random() * palette.length)];
            }
        }
        const userName: HTMLElement = createElement('span', {
            className: 'e-pv-user-name',
            styles: 'font-weight: 500; color: #111827;'
        });
        userName.textContent = user.name;
        listItem.appendChild(userAvatar);
        listItem.appendChild(userName);
        listItem.addEventListener('mouseenter', () => {
            listItem.style.backgroundColor = '#f5f5f5';
        });
        listItem.addEventListener('mouseleave', () => {
            listItem.style.backgroundColor = 'transparent';
        });
        return listItem;
    }

    /**
     * Populates the given `<ul>` with a list item for every collaborative user.
     * The last item has its bottom border removed so the popup doesn't double up
     * with the container's own border. Shared between desktop and mobile.
     * @param {HTMLElement} userList - the `<ul>` element to populate
     * @param {boolean} includeSecondaryFallbackColor - forwarded to
     *  {@link createCollaboratorListItem} to control the index-1 background color
     * @private
     * @returns {void}
     */
    private populateCollaboratorUserList(userList: HTMLElement, includeSecondaryFallbackColor: boolean): void {
        userList.innerHTML = '';
        const users: { name: string; image: string; connectionId: string }[] = this.pdfViewer.collaborativeUsers;
        for (let index: number = 0; index < users.length; index++) {
            const listItem: HTMLElement = this.createCollaboratorListItem(
                users[parseInt(index.toString(), 10)],
                index,
                includeSecondaryFallbackColor
            );
            userList.appendChild(listItem);
        }
        const lastItem: HTMLElement = userList.lastElementChild as HTMLElement;
        if (lastItem) {
            lastItem.style.borderBottom = 'none';
        }
    }

    /**
     * Toggles the visibility of a collaborator popup element when the trigger
     * is clicked. Uses the trigger's own `click` listener so it works for both
     * the desktop avatar group and the mobile users icon.
     * @param {HTMLElement} trigger - the element whose click toggles the popup
     * @param {HTMLElement} popup - the popup element to show or hide
     * @private
     * @returns {void}
     */
    private toggleCollaboratorPopup(trigger: HTMLElement, popup: HTMLElement): void {
        if (!trigger || !popup) {
            return;
        }
        const triggerElement: CollabTrigger = trigger as CollabTrigger;
        const previous: ((event: MouseEvent) => void) | undefined = triggerElement.__collabClickHandler;
        if (previous) {
            trigger.removeEventListener('click', previous);
        }
        let isInsideOverflow: boolean = false;
        const clickHandler: (event: MouseEvent) => void = (event: MouseEvent): void => {
            if (this.toolbar && this.toolbarElement) {
                const overflowPopup: HTMLElement = document.getElementById(
                    this.toolbarElement.id + '_popup'
                );
                if (overflowPopup && overflowPopup.classList.contains('e-toolbar-pop')
                    && overflowPopup.contains(trigger)) {
                    isInsideOverflow = true;
                    if (popup.parentNode !== document.body) {
                        document.body.appendChild(popup);
                    }
                    overflowPopup.style.display = 'none';
                    const popupNavIcon: HTMLElement = this.toolbarElement.querySelector(
                        '.e-hor-nav .e-icons'
                    );
                    if (popupNavIcon) {
                        popupNavIcon.classList.remove('e-popup-down-icon');
                        popupNavIcon.classList.add('e-popup-up-icon');
                    }
                    // Position the popup directly under the primary toolbar.
                    const anchorRect: DOMRect = this.toolbarElement.getBoundingClientRect() as DOMRect;
                    popup.style.top = anchorRect.bottom + 'px';
                    popup.classList.add('e-control', 'e-css');
                } else {
                    isInsideOverflow = false;
                }
            }
            const isOpen: boolean = popup.style.display === 'block';
            popup.style.display = isOpen ? 'none' : 'block';
        };
        trigger.addEventListener('click', clickHandler);
        triggerElement.__collabClickHandler = clickHandler;
    }

    /**
     * Installs a document-level capture listener that closes the popup when the
     * user clicks outside the supplied root element. Removes any previously
     * installed listener for the same popup first to avoid duplicates.
     * @param {string} popupId - the id of the popup element to close
     * @param {string} rootId - the id of the root element considered "inside"
     * @private
     * @returns {void}
     */
    private closeCollaboratorPopupOnOutsideClick(popupId: string, rootId: string): void {
        const handler: (event: Event) => void = (event: Event): void => {
            const popup: HTMLElement = document.getElementById(popupId);
            const root: HTMLElement = document.getElementById(rootId);
            if (popup && popup.style.display === 'block' && root && !root.contains(event.target as Node)) {
                popup.style.display = 'none';
            }
        };
        document.removeEventListener('click', handler);
        document.addEventListener('click', handler);
        // Mobile/touch devices
        document.removeEventListener('touchstart', handler);
        document.addEventListener('touchstart', handler);
    }

    private createMobileCollaborativeUsersTemplate(): string {
        // Mobile users container (shows icon + user count)
        const mobileUsersContainer: HTMLElement = createElement('div', {
            id: this.pdfViewer.element.id + '_mobileUsersContainer',
            className: 'e-pv-mobile-user-container'
        });
        // Users icon button
        const usersIconBtn: HTMLElement = createElement('button', {
            id: this.pdfViewer.element.id + '_mobileUsersIcon',
            className: 'e-tbar-btn e-pv-userIcon',
            styles: 'position: relative;'
        });
        const iconSpan: HTMLElement = createElement('span', {
            className: 'e-pv-users-icon e-pv-icon'
        });
        usersIconBtn.appendChild(iconSpan);
        const mobileUserPopup: HTMLElement = createElement('div', {
            id: this.pdfViewer.element.id + '_mobileUserPopup',
            className: 'e-pv-mobile-user-popup'
        });
        const mobileUserList: HTMLElement = createElement('ul', {
            className: 'e-pv-mobile-user-list',
            id: this.pdfViewer.element.id + '_mobileUserList'
        });
        mobileUserPopup.appendChild(mobileUserList);
        mobileUsersContainer.appendChild(usersIconBtn);
        mobileUsersContainer.appendChild(mobileUserPopup);
        return mobileUsersContainer.outerHTML;
    }

    private createCollaborativeUsersTemplate(): string {
        const avatarGroupContainer: HTMLElement = createElement('div', {
            id: this.pdfViewer.element.id + '_avatarGroup',
            className: 'e-pv-toolbar-avatar-group'
        });
        const avatarContainer: HTMLElement = createElement('div', {
            id: this.pdfViewer.element.id + '_avatarContainer',
            className: 'e-pv-avatar-container'
        });
        avatarGroupContainer.appendChild(avatarContainer);
        const userPopup: HTMLElement = createElement('div', {
            id: this.pdfViewer.element.id + '_userPopup',
            className: 'e-pv-user-popup'
        });
        const userList: HTMLElement = createElement('ul', {
            className: 'e-pv-user-list',
            id: this.pdfViewer.element.id + '_userList'
        });
        userPopup.appendChild(userList);
        avatarGroupContainer.appendChild(userPopup);
        return avatarGroupContainer.outerHTML;
    }

    /**
     * @private
     * Refreshes the toolbar avatar display based on collaborativeUsers list
     * Shows 1 avatar for 1 user, 2 avatars for 2 users, and 2 avatars + count badge for 3+ users
     * @returns {void}
     */
    public refreshToolbarAvatars(): void {
        const avatarGroupId: string = this.pdfViewer.element.id + '_avatarGroup';
        const avatarContainerId: string = this.pdfViewer.element.id + '_avatarContainer';
        const userListId: string = this.pdfViewer.element.id + '_userList';
        const userPopupId: string = this.pdfViewer.element.id + '_userPopup';

        const avatarGroup: HTMLElement = document.getElementById(avatarGroupId);
        const avatarContainer: HTMLElement = document.getElementById(avatarContainerId);
        const userList: HTMLElement = document.getElementById(userListId);
        const userPopup: HTMLElement = document.getElementById(userPopupId);
        if (!avatarGroup || !avatarContainer || !userList || !userPopup) {
            return;
        }
        avatarContainer.innerHTML = '';
        const userCount: number = this.pdfViewer.collaborativeUsers.length;
        if (userCount === 0) {
            this.hideCollaborativeUsersToolbar();
            return;
        }
        avatarGroup.style.display = 'flex';
        const displayCount: number = Math.min(2, userCount);
        for (let i: number = 0; i < displayCount; i++) {
            const user: { name: string; image: string; connectionId: string } =
            this.pdfViewer.collaborativeUsers[parseInt(i.toString(), 10)];
            const avatar: HTMLElement = createElement('div', {
                className: 'e-avatar e-avatar-circle e-pv-collaborative-avatar',
                styles: 'margin-left: ' + (i > 0 ? '-12px' : '0') + ';'
            });
            if (i === 0) {
                avatar.style.border = '2px solid #1f7d9c';
            }
            else if (i === 1) {
                avatar.style.border = '2px solid #15803D';
            }
            const avatarSrc: string | undefined = this.normalizeAvatarImage(user.image);
            if (avatarSrc) {
                const img: HTMLImageElement = createElement('img', {
                    className: 'avatar-image',
                    attrs: {
                        src: avatarSrc,
                        alt: user.name,
                        title: user.name
                    },
                    styles: 'width: 100%; height: 100%; object-fit: cover;'
                }) as HTMLImageElement;
                avatar.appendChild(img);
            } else {
                avatar.textContent = this.getUserInitials(user.name);
                avatar.classList.add('e-pv-avatar-text');
                if (i === 0) {
                    avatar.style.backgroundColor = '#5a4cf0';
                }
                else if (i === 1) {
                    avatar.style.backgroundColor = '#985e2b';
                }
            }
            avatarContainer.appendChild(avatar);
        }
        // Add badge for 3+ users
        if (userCount > 2) {
            const badge: HTMLElement = createElement('div', {
                className: 'e-pv-avatar-count-badge'
            });
            badge.textContent = `+${userCount - 2}`;
            avatarContainer.appendChild(badge);
        }
        this.populateCollaboratorUserList(userList, true);
        this.toggleCollaboratorPopup(avatarContainer, userPopup);
        this.closeCollaboratorPopupOnOutsideClick(userPopupId, avatarGroupId);
    }

    /**
     * @private
     * Shows the CollaborativeUsers toolbar item when collaborative editing starts.
     * This is called when the first user join event is received.
     * @returns {void}
     */
    public showCollaborativeUsersToolbar(): void {
        if (!this.toolbar) {
            return;
        }
        // Check if CollaborativeUsers item already exists
        const existingItem: IToolItem = this.toolItems.find((item: IToolItem) =>
            item.cssClass === 'e-pv-collaborative-users-container'
        );
        if (!existingItem) {
            // Recreate toolbar with new items to add the CollaborativeUsers item
            this.toolbar.destroy();
            this.intializeToolbar('100', true);
        } else {
            // Item exists, just refresh the avatars based on updated collaborativeUsers collection
            this.refreshToolbarAvatars();
        }
    }

    /**
     * @private
     * Hides the CollaborativeUsers toolbar item when the collaboration session ends.
     * Removes the separator + users container from `toolItems` / `itemsIndexArray`
     * and rebuilds the toolbar via {@link updateToolbar} so the gated item branch
     * (`isCollaborativeEditing`) is re-evaluated and the empty placeholders are
     * dropped from the rendered toolbar.
     * @returns {void}
     */
    public hideCollaborativeUsersToolbar(): void {
        if (!this.toolbar) {
            return;
        }
        const hasCollabItem: boolean = this.toolItems.some((item: IToolItem) =>
            item.cssClass === 'e-pv-collaborative-users-container' ||
            item.cssClass === 'e-pv-collaborator-separator-container'
        );
        if (!hasCollabItem) {
            return;
        }
        this.toolItems = this.toolItems.filter((item: IToolItem) =>
            item.cssClass !== 'e-pv-collaborative-users-container' &&
            item.cssClass !== 'e-pv-collaborator-separator-container'
        );
        this.itemsIndexArray = this.itemsIndexArray.filter((entry: IToolbarItemIndex) => entry.item !== 'CollaborativeUsers');
        this.updateToolbar();
    }

    /**
     * @param {string} name - It describes about the user name
     * @returns {string} - the first two initials from the user name.
     */
    private getUserInitials(name: string): string {
        if (!name) {
            return '';
        }
        const parts: string[] = name.trim().split(/\s+/);
        if (parts.length >= 2) {
            return (
                parts[0].charAt(0) +
                parts[1].charAt(0)
            ).toUpperCase();
        }
        return parts[0].substring(0, 2).toUpperCase();
    }

    /**
     * @private
     * Refreshes mobile collaborative users display.
     * Mobile-specific UI design:
     *   - Toolbar shows a SINGLE avatar (first user) with a +N badge at bottom-right when more users join.
     *   - Avatar border styling matches the desktop toolbar (#1f7d9c for first user, #15803D for second).
     *   - Popup lists all active users with the same per-user border colors as desktop.
     */
    public refreshMobileCollaborativeAvatars(): void {
        const mobileUsersContainerId: string = this.pdfViewer.element.id + '_mobileUsersContainer';
        const mobileUserListId: string = this.pdfViewer.element.id + '_mobileUserList';
        const mobileUserPopupId: string = this.pdfViewer.element.id + '_mobileUserPopup';
        const mobileUsersContainer: HTMLElement = document.getElementById(mobileUsersContainerId);
        const mobileUserList: HTMLElement = document.getElementById(mobileUserListId);
        const mobileUserPopup: HTMLElement = document.getElementById(mobileUserPopupId);
        if (!mobileUsersContainer || !mobileUserList || !mobileUserPopup) {
            return;
        }
        const userCount: number = this.pdfViewer.collaborativeUsers.length;

        // Hide container if no users
        if (userCount === 0) {
            mobileUsersContainer.style.display = 'none';
            return;
        }
        // Show container
        mobileUsersContainer.style.display = 'block';
        // Display only first user in toolbar (mobile-specific: single avatar)
        const usersIconBtn: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_mobileUsersIcon');
        if (usersIconBtn) {
            // Clear existing avatar display. The previous selector `.mobile-first-user-avatar`
            // did not match the actual className (`e-pv-mobile-first-user-avatar`), so prior
            // refreshes leaked avatar nodes onto the icon button. Wipe the button contents to
            // guarantee a single avatar at any time.
            usersIconBtn.innerHTML = '';
            const firstUser: { name: string; image: string; connectionId: string } = this.pdfViewer.collaborativeUsers[0];
            const firstUserBorderColor: string = this.getCollaboratorBorderColor(0);
            const firstUserAvatar: HTMLElement = createElement('div', {
                className: 'e-pv-mobile-first-user-avatar',
                styles: 'border: 2px solid ' + firstUserBorderColor + ';'
            });
            const firstUserCrop: HTMLElement = createElement('div', {
                className: 'e-pv-mobile-first-user-crop'
            });
            const firstUserSrc: string | undefined = this.normalizeAvatarImage(firstUser.image);
            if (firstUserSrc) {
                const img: HTMLImageElement = createElement('img', {
                    className: 'avatar-image',
                    attrs: {
                        src: firstUserSrc,
                        alt: firstUser.name,
                        title: firstUser.name
                    },
                    styles: 'width: 100%; height: 100%; object-fit: cover; display: block;'
                }) as HTMLImageElement;
                firstUserCrop.appendChild(img);
            } else {
                firstUserCrop.textContent = this.getUserInitials(firstUser.name);
                firstUserCrop.classList.add('e-pv-avatar-text');
                firstUserCrop.style.backgroundColor = '#5a4cf0';
            }
            firstUserAvatar.appendChild(firstUserCrop);

            // Add "+N" badge if more than 1 user (mobile-specific: positioned at bottom-right,
            if (userCount > 1) {
                const badge: HTMLElement = createElement('div', {
                    className: 'e-pv-mobile-user-badge'
                });
                badge.textContent = `+${userCount - 1}`;
                firstUserAvatar.appendChild(badge);
            }
            usersIconBtn.appendChild(firstUserAvatar);
        }
        this.populateCollaboratorUserList(mobileUserList, false);
        this.toggleCollaboratorPopup(usersIconBtn, mobileUserPopup);
        this.closeCollaboratorPopupOnOutsideClick(mobileUserPopupId, mobileUsersContainerId);
    }

    private createNumericTextBox(): void {
        this.currentPageBox = new NumericTextBox({ value: 0, format: '##', cssClass: 'e-pv-current-page-box', showSpinButton: false });
        this.currentPageBoxElement = this.pdfViewerBase.getElement('_currentPageInput') as HTMLElement;
        this.currentPageBox.appendTo(this.currentPageBoxElement);
    }

    private onToolbarKeydown = (event: KeyboardEvent): void => {
        const isSkip: boolean = event.key === 'Tab' || event.shiftKey === true || event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'ArrowLeft' || event.key === 'ArrowRight';
        const targetId: string = (event.target as HTMLElement).id;
        const customItem: IToolItem[] = this.toolItems.filter((toolItem: IToolItem) => toolItem.id === targetId);
        if (!(targetId === this.pdfViewer.element.id + '_currentPageInput' || targetId === this.pdfViewer.element.id + '_zoomDropDown' || customItem.length > 0) && !isSkip) {
            event.preventDefault();
            event.stopPropagation();
        }
    };

    private createToolbarItemsForMobile(): void {
        this.toolbarElement.classList.add('e-pv-mobile-toolbar');
        const template: string = '<button id="' + this.pdfViewer.element.id + '_more_option" class="e-tbar-btn"></button>';
        const isCollaborativeEditing: boolean = this.pdfViewer.isCollaborativeEditing;
        const mobileUsersTemplate: string = isCollaborativeEditing ? this.createMobileCollaborativeUsersTemplate() : '';
        const items: IToolItem[] = [
            { prefixIcon: 'e-pv-open-document-icon e-pv-icon', tooltipText: this.pdfViewer.localeObj.getConstant('Open'), id: this.pdfViewer.element.id + '_open' },
            { type: 'Separator', align: 'Left' },
            { prefixIcon: 'e-pv-undo-icon e-pv-icon', tooltipText: this.pdfViewer.localeObj.getConstant('Undo'), id: this.pdfViewer.element.id + '_undo' },
            { prefixIcon: 'e-pv-redo-icon e-pv-icon', tooltipText: this.pdfViewer.localeObj.getConstant('Redo'), id: this.pdfViewer.element.id + '_redo' },
            {
                tooltipText: 'Organize PDF', id: this.pdfViewer.element.id + '_menu_organize',
                prefixIcon: 'e-pv-organize-view-icon e-pv-icon', align: 'Right',
                disabled: true
            },
            { prefixIcon: 'e-pv-annotation-icon e-pv-icon', cssClass: 'e-pv-annotation-container', tooltipText: this.pdfViewer.localeObj.getConstant('Annotation'), id: this.pdfViewer.element.id + '_annotation', align: 'Right' },
            { prefixIcon: 'e-pv-redaction-icon e-pv-icon', cssClass: 'e-pv-redaction-container', tooltipText: this.pdfViewer.localeObj.getConstant('Redaction'), id: this.pdfViewer.element.id + '_redaction', align: 'Right' },
            { prefixIcon: 'e-pv-text-search-icon e-pv-icon', tooltipText: this.pdfViewer.localeObj.getConstant('Text Search'), id: this.pdfViewer.element.id + '_search', align: 'Right' }, { template: template, align: 'Right' }
        ];
        if (isCollaborativeEditing) {
            items.push({ type: 'Separator', align: 'Right', cssClass: 'e-pv-mobile-users-separator-container' });
            items.push({ template: mobileUsersTemplate, align: 'Right', cssClass: 'e-pv-mobile-users-container', id: this.pdfViewer.element.id + '_users' });
        }
        this.toolbar = new tool({
            items: items as ItemModel[], clicked: this.toolbarClickHandler, width: '', height: '', overflowMode: 'Popup'
        });
        this.toolbar.isStringTemplate = true;
        this.toolbar.appendTo(this.toolbarElement);
        this.openDocumentItem = this.pdfViewerBase.getElement('_open');
        this.openDocumentItem.classList.add('e-pv-open-document');
        this.openDocumentItem.firstElementChild.id = this.pdfViewer.element.id + '_openIcon';
        this.annotationItem = this.pdfViewerBase.getElement('_annotation');
        this.annotationItem.classList.add('e-pv-annotation');
        this.annotationItem.firstElementChild.id = this.pdfViewer.element.id + '_annotationIcon';
        this.redactionItem = this.pdfViewerBase.getElement('_redaction');
        this.redactionItem.classList.add('e-pv-redaction');
        this.redactionItem.firstElementChild.id = this.pdfViewer.element.id + '_redactionIcon';
        this.organizePageItem = this.pdfViewerBase.getElement('_menu_organize');
        this.organizePageItem.classList.add('e-pv-organize-view');
        this.annotationItem.firstElementChild.id = this.pdfViewer.element.id + '_organize-view' + '_icon';
        this.textSearchItem = this.pdfViewerBase.getElement('_search');
        this.textSearchItem.classList.add('e-pv-text-search');
        this.textSearchItem.firstElementChild.id = this.pdfViewer.element.id + '_searchIcon';
        this.undoItem = this.pdfViewerBase.getElement('_undo');
        this.undoItem.classList.add('e-pv-undo');
        this.redoItem = this.pdfViewerBase.getElement('_redo');
        this.redoItem.classList.add('e-pv-redo');
        this.redoItem.firstElementChild.id = this.pdfViewer.element.id + '_redoIcon';
        this.undoItem.firstElementChild.id = this.pdfViewer.element.id + '_undoIcon';
        this.createMoreOption(this.pdfViewer.element.id + '_more_option');
    }

    private createMoreOption(idString: string): void {
        this.moreOptionItem = document.getElementById(idString);
        const items: ItemModel[] = [
            {
                text: this.pdfViewer.localeObj.getConstant('Download'), id: this.pdfViewer.element.id + '_menu_download',
                iconCss: 'e-icons e-pv-download-document-icon e-pv-icon'
            },
            {
                text: this.pdfViewer.localeObj.getConstant('Bookmarks'), id: this.pdfViewer.element.id + '_menu_bookmarks',
                iconCss: 'e-icons e-pv-bookmark-icon e-pv-icon'
            }
        ];
        this.moreDropDown = new DropDownButton({
            items: items, iconCss: 'e-pv-more-icon e-pv-icon', cssClass: 'e-caret-hide',
            open: (args: OpenCloseMenuEventArgs) => {
                const dropdownButtonPosition: DOMRect = this.moreDropDown.element.getBoundingClientRect() as DOMRect;
                if (!this.pdfViewer.enableRtl) {
                    args.element.parentElement.style.left = dropdownButtonPosition.left + dropdownButtonPosition.width - args.element.parentElement.offsetWidth + 'px';
                }
            }, select: (args: MenuEventArgs) => {
                switch (args.item.id) {
                case this.pdfViewer.element.id + '_menu_download':
                    this.pdfViewerBase.download();
                    break;
                case this.pdfViewer.element.id + '_menu_bookmarks':
                    if (this.pdfViewerBase.navigationPane) {
                        this.pdfViewerBase.navigationPane.showBookmarksPaneMobile();
                    }
                    break;
                default:
                    break;
                }
            }, beforeItemRender: (args: MenuEventArgs) => {
                if (args.item.id === this.pdfViewer.element.id + '_menu_bookmarks') {
                    if (!this.pdfViewer.bookmarkViewModule || !this.pdfViewer.bookmarkViewModule.bookmarks) {
                        args.element.classList.add('e-disabled');
                    } else {
                        args.element.classList.remove('e-disabled');
                    }
                }
                else if (args.item.id === this.pdfViewer.element.id + '_menu_download') {
                    this.updateMobileDownloadMenuItem(args.element);
                }
            }, close: (args: OpenCloseMenuEventArgs) => {
                this.moreOptionItem.blur();
                this.pdfViewerBase.focusViewerContainer();
            }
        });
        this.moreDropDown.appendTo('#' + idString);
    }

    private createToolbarItem(elementName: string, id: string, className: string): HTMLElement {
        const toolbarItem: HTMLElement = createElement(elementName, { id: id });
        if (className !== null) {
            toolbarItem.className = className;
        }
        if (elementName === 'input' && id !== this.pdfViewer.element.id + '_zoomDropDown') {
            (toolbarItem as HTMLInputElement).type = 'text';
        }
        return toolbarItem;
    }

    /**
     * @param {HTMLElement} toolbarItem - It describes about the toolbar item
     * @param {string} tooltipText - It describes about the tooltip text
     * @private
     * @returns {void}
     */
    public createTooltip(toolbarItem: HTMLElement, tooltipText: string): void {
        if (tooltipText !== null) {
            const tooltip: Tooltip = new Tooltip({
                content: initializeCSPTemplate(
                    function (): string { return tooltipText; }
                ), opensOn: 'Hover', beforeOpen: this.onTooltipBeforeOpen.bind(this)
            });
            tooltip.appendTo(toolbarItem);
        }
    }

    private onTooltipBeforeOpen(args: TooltipEventArgs): void {
        if (!this.pdfViewer.toolbarSettings.showTooltip && this.toolbarElement.contains(args.target)) {
            args.cancel = true;
        }
        if (this.annotationToolbarModule) {
            if (!this.pdfViewer.toolbarSettings.showTooltip && ((this.annotationToolbarModule.toolbarElement &&
                this.annotationToolbarModule.toolbarElement.contains(args.target)) ||
                (this.annotationToolbarModule.shapeToolbarElement &&
                    this.annotationToolbarModule.shapeToolbarElement.contains(args.target)) ||
                (args.target && args.target.closest &&
                    (args.target.closest('.e-pv-shapes-toolbar'))))) {
                args.cancel = true;
            }
        }
        if (this.formDesignerToolbarModule) {
            if (!this.pdfViewer.toolbarSettings.showTooltip && (this.formDesignerToolbarModule.toolbarElement &&
                this.formDesignerToolbarModule.toolbarElement.contains(args.target))) {
                args.cancel = true;
            }
        }
        if (this.redactionToolbarModule) {
            if (!this.pdfViewer.toolbarSettings.showTooltip && (this.redactionToolbarModule.toolbarElement &&
                this.redactionToolbarModule.toolbarElement.contains(args.target))) {
                args.cancel = true;
            }
        }
    }

    private createFileElement(toolbarElement: HTMLElement): void {
        if (toolbarElement) {
            if (!isBlazor()) {
                this.fileInputElement = createElement('input', { id: this.pdfViewer.element.id + '_fileUploadElement', styles: 'position:fixed; left:-100em', attrs: { 'type': 'file' } });
                this.fileInputElement.setAttribute('accept', '.pdf');
                this.fileInputElement.setAttribute('aria-label', 'file upload element');
                this.fileInputElement.setAttribute('tabindex', '-1');
            } else {
                this.fileInputElement = this.pdfViewer.element.querySelector('.e-pv-fileupload-element');
            }
            if (toolbarElement) {
                toolbarElement.appendChild(this.fileInputElement);
            }
        }
    }

    private wireEvent(): void {
        if (this.fileInputElement) {
            this.fileInputElement.addEventListener('change', this.loadDocument);
        }
        if (!isBlazor()) {
            if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
                this.toolbarElement.addEventListener('mouseup', this.toolbarOnMouseup.bind(this));
                this.currentPageBoxElement.addEventListener('focusout', this.textBoxFocusOut);
                this.currentPageBoxElement.addEventListener('keypress', this.navigateToPage);
                this.zoomDropDown.change = this.zoomPercentSelect.bind(this);
                this.zoomDropDown.element.addEventListener('keypress', this.onZoomDropDownInput.bind(this));
                this.zoomDropDown.element.addEventListener('click', this.onZoomDropDownInputClick.bind(this));
            }
        }
    }

    private unWireEvent(): void {
        if (this.fileInputElement) {
            this.fileInputElement.removeEventListener('change', this.loadDocument);
        }
        if ((!Browser.isDevice || this.pdfViewer.enableDesktopMode) && !isBlazor()) {
            if (!isNullOrUndefined(this.toolbarElement)) {
                this.toolbarElement.removeEventListener('mouseup', this.toolbarOnMouseup.bind(this));
            }
            if (!isNullOrUndefined(this.currentPageBoxElement)) {
                this.currentPageBoxElement.removeEventListener('focusout', this.textBoxFocusOut);
                this.currentPageBoxElement.removeEventListener('keypress', this.navigateToPage);
            }
            if (!isNullOrUndefined(this.zoomDropDown)) {
                this.zoomDropDown.removeEventListener('change', this.zoomPercentSelect);
                this.zoomDropDown.element.removeEventListener('keypress', this.onZoomDropDownInput);
                this.zoomDropDown.element.removeEventListener('click', this.onZoomDropDownInputClick);
            }

        }
    }

    /**
     * @param {number} viewerWidth - It describes about the viewer width
     * @private
     * @returns {void}
     */
    public onToolbarResize(viewerWidth: number): void {
        if (Browser.isDevice && !this.pdfViewer.enableDesktopMode) {
            this.pdfViewerBase.navigationPane.toolbarResize();
        } else {
            if (!isNullOrUndefined(this.toolbar)) {
                this.toolbar.refreshOverflow();
            }
        }
    }

    private toolbarOnMouseup(event: MouseEvent): void {
        if (event.target === this.itemsContainer || event.target === this.toolbarElement) {
            this.pdfViewerBase.focusViewerContainer();
        }
    }

    private applyHideToToolbar(show: boolean, startIndex: number, endIndex: number): void {
        const isHide: boolean = !show;
        for (let index: number = startIndex; index <= endIndex; index++) {
            if (!isNullOrUndefined(this.toolbar) && this.toolbar.items[parseInt(index.toString(), 10)]) {
                const className: string = this.toolbar.items[parseInt(index.toString(), 10)].cssClass;
                if (className && className !== '') {
                    // Querying the toolbar item
                    const element: Element = this.toolbar.element.querySelector('.' + className);
                    if (element) {
                        this.toolbar.hideItem(element, isHide);
                    }
                } else {
                    this.toolbar.hideItem(index, isHide);
                }
            }
        }
    }

    private toolbarClickHandler = (args: ClickEventArgs): void => {
        const isKeyBoardEvent: boolean = args.originalEvent && (args.originalEvent as PointerEvent).pointerType !== 'mouse' && (args.originalEvent as PointerEvent).pointerType !== 'touch';
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            if (args.originalEvent.target === this.zoomDropdownItem.parentElement.childNodes[1] ||
                 args.originalEvent.target === this.zoomDropdownItem.parentElement.childNodes[2]) {
                args.cancel = true;
            } else if ((args.originalEvent.target as HTMLElement).id === this.pdfViewer.element.id + '_openIcon') {
                const tooltipData: DOMStringMap = (args.originalEvent.target as HTMLElement).parentElement.dataset;
                if (tooltipData && tooltipData.tooltipId) {
                    const tooltipElement: HTMLElement = document.getElementById(tooltipData.tooltipId);
                    if (tooltipElement) {
                        tooltipElement.style.display = 'none';
                    }
                }
            }
        }
        this.handleToolbarBtnClick(args, isKeyBoardEvent);
        const targetElement: HTMLElement = args.originalEvent.target as HTMLElement;
        let customItem: IToolItem[] = [];
        if (!isNullOrUndefined(args.item)) {
            customItem = this.toolItems.filter((toolItem: IToolItem) => toolItem.id === args.item.id);
        }
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            if (!(args.originalEvent.target === this.zoomDropdownItem.parentElement.childNodes[1] ||
                 args.originalEvent.target === this.zoomDropdownItem.parentElement.childNodes[2] ||
                  args.originalEvent.target === this.currentPageBoxElement ||
                  args.originalEvent.target === this.textSearchItem.childNodes[0] || customItem.length > 0)) {
                if (!isKeyBoardEvent && targetElement.parentElement.id !== this.pdfViewer.element.id + '_toolbarContainer_nav' && targetElement.id !== this.pdfViewer.element.id + '_toolbarContainer_nav') {
                    (args.originalEvent.target as HTMLElement).blur();
                    this.pdfViewerBase.focusViewerContainer();
                }
            }
        } else {
            (args.originalEvent.target as HTMLElement).blur();
            this.pdfViewerBase.focusViewerContainer();
        }
    };

    private handleOpenIconClick(args: ClickEventArgs, isKeyBoardEvent?: boolean): void {
        this.fileInputElement.click();
        if (Browser.isDevice && !this.pdfViewer.enableDesktopMode && !isKeyBoardEvent) {
            if (!isBlazor()) {
                (args.originalEvent.target as HTMLElement).blur();
            }
            this.pdfViewerBase.focusViewerContainer();
        }
    }

    private handleToolbarBtnClick(args: ClickEventArgs, isKeyBoardEvent?: boolean): void {
        this.addInkAnnotation();
        this.deSelectCommentAnnotation();
        switch ((args.originalEvent.target as HTMLElement).id || (!isNullOrUndefined(args.item as HTMLElement) &&
         (args.item as HTMLElement).id)) {
        case this.pdfViewer.element.id + '_open':
        case this.pdfViewer.element.id + '_openIcon': case this.pdfViewer.element.id + '_openText':
            this.handleOpenIconClick(args, isKeyBoardEvent);
            break;
        case this.pdfViewer.element.id + '_download':
        case this.pdfViewer.element.id + '_downloadIcon': case this.pdfViewer.element.id + '_downloadText':
            this.pdfViewerBase.download();
            break;
        case this.pdfViewer.element.id + '_print':
        case this.pdfViewer.element.id + '_printIcon': case this.pdfViewer.element.id + '_printText':
            if (this.pdfViewer.printModule) {
                this.pdfViewer.firePrintStart();
            }
            break;
        case this.pdfViewer.element.id + '_undo':
        case this.pdfViewer.element.id + '_undoIcon': case this.pdfViewer.element.id + '_undoText':
            if (this.pdfViewer.annotationModule) {
                this.pdfViewer.annotationModule.undo();
            }
            break;
        case this.pdfViewer.element.id + '_redo':
        case this.pdfViewer.element.id + '_redoIcon': case this.pdfViewer.element.id + '_redoText':
            if (this.pdfViewer.annotationModule) {
                this.pdfViewer.annotationModule.redo();
            }
            break;
        case this.pdfViewer.element.id + '_firstPage':
        case this.pdfViewer.element.id + '_firstPageIcon':
        case this.pdfViewer.element.id + '_firstPageText':
            if (this.pdfViewer.navigationModule) {
                this.pdfViewer.navigationModule.goToFirstPage();
            }
            break;
        case this.pdfViewer.element.id + '_previousPage':
        case this.pdfViewer.element.id + '_previousPageIcon':
        case this.pdfViewer.element.id + '_previousPageText':
            if (this.pdfViewer.navigationModule) {
                this.pdfViewer.navigationModule.goToPreviousPage();
            }
            break;
        case this.pdfViewer.element.id + '_nextPage':
        case this.pdfViewer.element.id + '_nextPageIcon':
        case this.pdfViewer.element.id + '_nextPageText':
            if (this.pdfViewer.navigationModule) {
                this.pdfViewer.navigationModule.goToNextPage();
            }
            break;
        case this.pdfViewer.element.id + '_lastPage':
        case this.pdfViewer.element.id + '_lastPageIcon':
        case this.pdfViewer.element.id + '_lastPageText':
            if (this.pdfViewer.navigationModule) {
                this.pdfViewer.navigationModule.goToLastPage();
            }
            break;
        case this.pdfViewer.element.id + '_zoomIn':
        case this.pdfViewer.element.id + '_zoomInIcon':
        case this.pdfViewer.element.id + '_zoomInText':
            this.pdfViewer.magnificationModule.zoomIn();
            break;
        case this.pdfViewer.element.id + '_zoomOut':
        case this.pdfViewer.element.id + '_zoomOutIcon':
        case this.pdfViewer.element.id + '_zoomOutText':
            this.pdfViewer.magnificationModule.zoomOut();
            break;
        case this.pdfViewer.element.id + '_selectTool':
        case this.pdfViewer.element.id + '_selectToolIcon':
        case this.pdfViewer.element.id + '_selectToolText':
            if (!this.isSelectionToolDisabled) {
                this.pdfViewerBase.initiateTextSelectMode();
                this.updateInteractionTools(true);
                this.annotationToolbarModule.selectAnnotationDeleteItem(true);
            }
            break;
        case this.pdfViewer.element.id + '_handTool':
        case this.pdfViewer.element.id + '_handToolIcon':
        case this.pdfViewer.element.id + '_handToolText':
            if (!(this.isScrollingToolDisabled || this.getStampMode())) {
                if (this.pdfViewer.formDesignerModule) {
                    this.pdfViewer.formDesignerModule.exitFormFieldCreationMode();
                }
                this.pdfViewerBase.initiatePanning();
                this.updateInteractionTools(false);
                this.annotationToolbarModule.selectAnnotationDeleteItem(true);
            }
            break;
        case this.pdfViewer.element.id + '_search':
        case this.pdfViewer.element.id + '_searchIcon':
        case this.pdfViewer.element.id + '_searchText':
            this.textSearchButtonHandler();
            break;
        case this.pdfViewer.element.id + '_annotation':
        case this.pdfViewer.element.id + '_annotationIcon':
        case this.pdfViewer.element.id + '_annotationText':
            this.initiateAnnotationMode((args.originalEvent.target as HTMLElement).id, isKeyBoardEvent);
            break;
        case this.pdfViewer.element.id + '_redaction':
        case this.pdfViewer.element.id + '_redactionIcon':
        case this.pdfViewer.element.id + '_redactionText':
            this.initiateRedactionMode((args.originalEvent.target as HTMLElement).id, isKeyBoardEvent);
            break;
        case this.pdfViewer.element.id + '_formdesigner':
        case this.pdfViewer.element.id + '_formdesignerIcon':
        case this.pdfViewer.element.id + '_formdesignerText':
            this.initiateFormDesignerMode(isKeyBoardEvent);
            this.formDesignerToolbarModule.showHideDeleteIcon(false);
            break;
        case this.pdfViewer.element.id + '_comment':
        case this.pdfViewer.element.id + '_commentIcon':
        case this.pdfViewer.element.id + '_commentText':
            this.pdfViewerBase.isAddComment = true;
            this.pdfViewerBase.isCommentIconAdded = true;
            this.annotationToolbarModule.deselectAllItems();
            this.pdfViewerBase.initiateTextSelectMode();
            this.updateInteractionTools(true);
            this.pdfViewer.annotation.triggerAnnotationUnselectEvent();
            this.pdfViewer.annotation.triggerSignatureUnselectEvent();
            this.addComments(args.originalEvent.target as HTMLElement);
            break;
        case this.pdfViewer.element.id + '_submitForm':
        case this.pdfViewer.element.id + '_submitFormSpan': {
            let data: string;
            this.pdfViewerBase.exportFormFields(data, FormFieldDataFormat.Json);
            break;
        }
        case this.pdfViewer.element.id + '_menu_organize':
            if (!isNullOrUndefined(this.pdfViewer.pageOrganizer)) {
                this.pdfViewer.pageOrganizer.createOrganizeWindowForMobile();
            }
            break;
        default:
            this.pdfViewer.fireCustomToolbarClickEvent(args);
            break;
        }
    }

    public addInkAnnotation(): void {
        if (this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.inkAnnotationModule) {
            const currentPageNumber: number = parseInt(this.pdfViewer.annotationModule.inkAnnotationModule.currentPageNumber, 10);
            this.pdfViewer.annotationModule.inkAnnotationModule.drawInkAnnotation(currentPageNumber);
        }
        if (this.annotationToolbarModule) {
            this.pdfViewer.toolbar.annotationToolbarModule.deselectInkAnnotation();
            this.annotationToolbarModule.inkAnnotationSelected = false;
        }
    }

    public deSelectCommentAnnotation(): void {
        if (!isBlazor()) {
            this.pdfViewer.toolbar.deSelectItem(this.commentItem);
        } else {
            this.pdfViewer.toolbar.deSelectItem(this.CommentElement);
        }
        this.pdfViewerBase.isCommentIconAdded = false;
    }

    /**
     * @param {HTMLElement | ClickEventArgs} targetElement - It describes about the target element
     * @private
     * @returns {void}
     */
    public addComments(targetElement: HTMLElement | ClickEventArgs): void {
        if (!isBlazor()) {
            if ((targetElement as HTMLElement).id === this.pdfViewer.element.id + '_comment' || (targetElement as HTMLElement).id === this.pdfViewer.element.id + '_commentIcon' || (targetElement as HTMLElement).id === this.pdfViewer.element.id + '_commentText') {
                if (((targetElement as HTMLElement).id === this.pdfViewer.element.id + '_commentIcon' || (targetElement as HTMLElement).id === this.pdfViewer.element.id + '_commentText') && (targetElement as HTMLElement).parentElement) {
                    (targetElement as HTMLElement).parentElement.classList.add('e-pv-select');
                } else {
                    (targetElement as HTMLElement).classList.add('e-pv-select');
                }
            } else {
                if (this.pdfViewer.enableRtl) {
                    (targetElement as HTMLElement).className = 'e-pv-comment-selection-icon e-pv-icon e-icon-left e-right';
                } else {
                    (targetElement as HTMLElement).className = 'e-pv-comment-selection-icon e-pv-icon e-icon-left';
                }
            }
        } else {
            this.pdfViewerBase.isCommentIconAdded = true;
            this.pdfViewerBase.isAddComment = true;
            this.annotationToolbarModule.deselectAllItemsInBlazor();
            const commentsButton: HTMLElement = this.CommentElement;
            commentsButton.classList.add('e-pv-select');
        }
        this.updateStampItems();
        document.getElementById(this.pdfViewer.element.id + '_pageDiv_' + (this.pdfViewerBase.currentPageNumber - 1)).addEventListener('mousedown', this.pdfViewer.annotationModule.stickyNotesAnnotationModule.drawIcons.bind(this));
    }

    public openZoomDropdown(): void {
        // eslint-disable-next-line
        const toolbarData: Toolbar = this;
        if (document.fullscreen) {
            if (isBlazor()) {
                const fullscreenElement: Element = (document as IDocument).fullscreenElement;
                if (fullscreenElement && fullscreenElement.tagName !== 'BODY' && fullscreenElement.tagName !== 'HTML') {
                    setTimeout(() => {
                        const popupElement: HTMLElement = document.getElementById(toolbarData.pdfViewer.element.id + '_zoomCombo_popup');
                        const targetElement: HTMLElement = document.getElementById(toolbarData.toolbarElement.id);
                        if (popupElement && targetElement && (popupElement as DomElements).ej2_instances) {
                            targetElement.appendChild(popupElement);
                            ((popupElement as DomElements).ej2_instances[0] as { refreshPosition(): void; }).refreshPosition();
                        }
                    }, 100);
                }
            } else {
                const popupElement: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_zoomDropDown_popup');
                const targetElement: HTMLElement = document.getElementById(this.toolbarElement.id);
                if (popupElement) {
                    targetElement.appendChild(popupElement);
                }
            }
        }
    }

    private loadDocument = (args: Event): void => {
        const upoadedFiles: FileList = (args.target as HTMLInputElement).files;
        if ((args.target as HTMLInputElement).files[0] !== null) {
            const uploadedFile: File = upoadedFiles[0];
            if (uploadedFile) {
                this.uploadedDocumentName = uploadedFile.name;
                const reader: FileReader = new FileReader();
                if (this.pdfViewerBase.clientSideRendering) {
                    reader.readAsArrayBuffer(uploadedFile);
                } else {
                    reader.readAsDataURL(uploadedFile);
                }
                reader.onload = (e: ProgressEvent): void => {
                    (args.target as HTMLInputElement).value = null;
                    const uploadedFileUrl: string | ArrayBuffer = (e.currentTarget as FileReader).result;
                    this.pdfViewer.uploadedFileByteArray = new Uint8Array(uploadedFileUrl as ArrayBuffer);
                    if (isBlazor()) {
                        this.pdfViewer._dotnetInstance.invokeMethodAsync('LoadDocumentFromClient', uploadedFileUrl);
                    } else {
                        if (this.pdfViewerBase.clientSideRendering) {
                            this.uploadedFile = this.pdfViewer.uploadedFileByteArray;
                            this.pdfViewerBase.skipOnReload = true;
                            this.pdfViewer.load(this.pdfViewer.uploadedFileByteArray, null);
                            this.pdfViewerBase.isSkipDocumentPath = true;
                            this.pdfViewer.documentPath = this.pdfViewer.uploadedFileByteArray as unknown as string;
                            this.pdfViewerBase.documentPathByteArray = this.pdfViewer.documentPath;
                            this.pdfViewerBase.skipOnReload = false;
                        } else {
                            this.uploadedFile = uploadedFileUrl as string;
                            this.pdfViewer.load(uploadedFileUrl as string, null);
                            this.pdfViewerBase.isSkipDocumentPath = true;
                            this.pdfViewer.documentPath = uploadedFileUrl as string;
                            this.pdfViewerBase.documentPathByteArray = this.pdfViewer.documentPath;
                        }
                    }
                    if (!isNullOrUndefined(this.fileInputElement)) {
                        (this.fileInputElement as HTMLInputElement).value = '';
                    }
                };
            }
        }
    };

    private navigateToPage = (args: KeyboardEvent): void => {
        if (args.key === 'Enter' || args.code === 'Enter') {
            const enteredValue: number = parseInt((this.currentPageBoxElement as HTMLInputElement).value, 10);
            if (enteredValue !== null) {
                if (enteredValue > 0 && enteredValue <= this.pdfViewerBase.pageCount) {
                    if (this.pdfViewer.navigationModule) {
                        this.pdfViewer.navigationModule.goToPage(enteredValue);
                    }
                } else {
                    this.updateCurrentPage(this.pdfViewerBase.currentPageNumber);
                }
            } else {
                this.updateCurrentPage(this.pdfViewerBase.currentPageNumber);
            }
            setTimeout(() => {
                (this.currentPageBoxElement as HTMLInputElement).focus();
            }, 0);
        }
    };

    private textBoxFocusOut = (): void => {
        if (this.currentPageBox.value === null || this.currentPageBox.value >= this.pdfViewerBase.pageCount ||
             this.currentPageBox.value !== this.pdfViewerBase.currentPageNumber) {
            this.updateCurrentPage(this.pdfViewerBase.currentPageNumber);
        }
    };

    private onZoomDropDownInput(event: KeyboardEvent): boolean {
        const isDigit: boolean = event.key >= '0' && event.key <= '9';
        const allowedKeys: string[] = ['Backspace', 'Enter', ' ']; // Space is represented as ' '
        if (!isDigit && allowedKeys.indexOf(event.key) === -1){
            event.preventDefault();
            return false;
        } else {
            if (event.key === 'Enter' || event.code === 'Enter') {
                event.preventDefault();
                const value: string = (this.zoomDropDown.element as HTMLInputElement).value.trim();
                this.zoomDropDownChange(value);
            }
            return true;
        }
    }

    private onZoomDropDownInputClick(): void {
        (this.zoomDropDown.element as HTMLInputElement).select();
    }

    private zoomPercentSelect(args: ChangeEventArgs): void {
        if (this.pdfViewerBase.pageCount > 0) {
            if (args.isInteracted) {
                if (args.itemData) {
                    const zoomText: string = (args.itemData as {percent: string}).percent;
                    this.zoomDropDownChange(zoomText);
                }
            } else {
                this.updateZoomPercentage(this.pdfViewer.magnificationModule.zoomFactor);
            }
        }
    }

    private zoomDropDownChange(zoomText: string): void {
        if (zoomText !== this.pdfViewer.localeObj.getConstant('Fit Width') && zoomText !== this.pdfViewer.localeObj.getConstant('Fit Page') && zoomText !== this.pdfViewer.localeObj.getConstant('Automatic')) {
            this.pdfViewer.magnificationModule.isAutoZoom = false;
            this.pdfViewerBase.previousScrollbarWidth = this.pdfViewerBase.navigationPane.getViewerContainerScrollbarWidth();
            this.pdfViewer.magnificationModule.zoomTo(parseFloat(zoomText));
            this.updateZoomPercentage(this.pdfViewer.magnificationModule.zoomFactor);
            setTimeout(() => {
                this.zoomDropDown.focusOut();
            });
        } else if (zoomText === this.pdfViewer.localeObj.getConstant('Fit Width')) {
            this.pdfViewer.magnificationModule.isAutoZoom = false;
            this.pdfViewer.magnificationModule.fitToWidth();
            setTimeout(() => {
                this.zoomDropDown.focusOut();
            });
        } else if (zoomText === this.pdfViewer.localeObj.getConstant('Fit Page')) {
            this.pdfViewer.magnificationModule.fitToPage();
            this.pdfViewer.magnificationModule.isFitToPage = true;
            setTimeout(() => {
                this.zoomDropDown.focusOut();
            });
        } else if (zoomText === this.pdfViewer.localeObj.getConstant('Automatic')) {
            this.pdfViewer.magnificationModule.isAutoZoom = true;
            this.pdfViewer.magnificationModule.fitToAuto();
            setTimeout(() => {
                this.zoomDropDown.focusOut();
            });
        }
    }

    /**
     * @param {number} zoomFactor - It describes about the zoom factor
     * @private
     * @returns {void}
     */
    public updateZoomPercentage(zoomFactor: number): void {
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            const currentPercent: string = parseInt((zoomFactor * 100).toString(), 10) + '%';
            if (isBlazor()) {
                const blazorZoomDropDown: Element = this.pdfViewerBase.getElement('_zoomDropDown');
                if (blazorZoomDropDown && blazorZoomDropDown.children.length > 0) {
                    (blazorZoomDropDown.children[0].children[0] as HTMLInputElement).value = currentPercent;
                }
            } else if (!isNullOrUndefined(this.zoomDropDown)) {
                if (this.zoomDropDown.text === currentPercent) {
                    (this.zoomDropDown.element as HTMLInputElement).value = currentPercent;
                }
                if (this.zoomDropDown.index === 11) {
                    this.zoomDropDown.value = 4;
                }
                if (zoomFactor <= 0.25) {
                    this.pdfViewerBase.isMinimumZoom = true;
                } else {
                    this.pdfViewerBase.isMinimumZoom = false;
                }
                this.zoomDropDown.text = currentPercent;
                this.zoomDropDown.dataBind();
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public updateInteractionItems(): void {
        if (this.pdfViewer.textSelectionModule) {
            if (this.pdfViewer.enableTextSelection) {
                this.enableItems(this.textSelectItem.parentElement, true);
            } else {
                this.enableItems(this.textSelectItem.parentElement, false);
            }
        } else {
            this.enableItems(this.textSelectItem.parentElement, false);
        }
        this.enableItems(this.panItem.parentElement, true);
        if (this.pdfViewer.interactionMode === 'TextSelection' && this.pdfViewer.enableTextSelection) {
            this.selectItem(this.textSelectItem);
            this.textSelectItem.setAttribute('tabindex', '-1');
            this.deSelectItem(this.panItem);
            this.panItem.setAttribute('tabindex', '0');
            this.pdfViewerBase.initiateTextSelectMode();
        } else {
            this.selectItem(this.panItem);
            this.panItem.setAttribute('tabindex', '-1');
            this.deSelectItem(this.textSelectItem);
            this.textSelectItem.setAttribute('tabindex', '0');
            this.pdfViewerBase.initiatePanning();
        }
    }

    /**
     * @param {boolean} iskeyboardClick - It describes about the iskeyboardclick boolean value
     * @private
     * @returns {void}
     */
    public textSearchButtonHandler(iskeyboardClick?: boolean): void {
        initializeTelemetryFeature('Text Search', 'PDFViewer');
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            if (this.pdfViewer.textSearchModule && this.pdfViewerBase.pageCount > 0) {
                this.isTextSearchBoxDisplayed = !this.isTextSearchBoxDisplayed;
                this.pdfViewer.textSearchModule.showSearchBox(this.isTextSearchBoxDisplayed);
                if (this.isTextSearchBoxDisplayed) {
                    if (!isBlazor()) {
                        this.selectItem(this.textSearchItem);
                        this.textSearchItem.setAttribute('tabindex', '0');
                    }
                    const searchInputElement: HTMLInputElement = document.getElementById(this.pdfViewer.element.id + '_search_input') as HTMLInputElement;
                    searchInputElement.select();
                    searchInputElement.focus();
                } else {
                    if (!isBlazor()) {
                        this.deSelectItem(this.textSearchItem);
                        this.textSearchItem.blur();
                    } else {
                        const searchItem: HTMLElement = this.pdfViewerBase.getElement('_search') as HTMLElement;
                        if (iskeyboardClick) {
                            (searchItem.firstElementChild as HTMLElement).focus();
                        }
                        else {
                            (searchItem.firstElementChild as HTMLElement).blur();
                            this.pdfViewerBase.focusViewerContainer();
                        }
                    }
                }
            }
        } else {
            this.showToolbar(false);
            this.pdfViewerBase.navigationPane.createNavigationPaneMobile('search');
        }
    }

    /**
     * @param {string} id - It describes about the id value
     * @param {boolean} isKeyBoardEvent - It describes about the whether isKeyBoardEvent true or not
     * @private
     * @returns {void}
     */
    public initiateAnnotationMode(id?: string, isKeyBoardEvent?: boolean): void {
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            if (this.annotationToolbarModule && this.pdfViewer.enableAnnotationToolbar) {
                this.annotationToolbarModule.showAnnotationToolbar(this.annotationItem);
                this.pdfViewer.viewerBase.showAnnotationPropertiesToolbar(true);
                this.pdfViewer.toolbarModule.annotationToolbarModule.toolbar.refreshOverflow();
                if (isKeyBoardEvent || this.pdfViewer.toolbarModule.annotationToolbarModule.toolbar.items.length > 0) {
                    document.getElementById(this.pdfViewer.toolbarModule.annotationToolbarModule.toolbar.items[0].id).focus();
                }
                if (this.pdfViewer.isAnnotationToolbarVisible &&
                    (this.pdfViewer.isFormDesignerToolbarVisible || this.pdfViewer.isRedactionToolbarVisible)) {
                    const formDesignerMainDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_formdesigner_toolbar');
                    if (formDesignerMainDiv) {
                        formDesignerMainDiv.style.display = 'none';
                    }
                    const redactionMainDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_redaction_toolbar');
                    if (redactionMainDiv) {
                        redactionMainDiv.style.display = 'none';
                    }
                    if (this.formDesignerToolbarModule) {
                        this.formDesignerToolbarModule.isToolbarHidden = false;
                        this.formDesignerToolbarModule.showFormDesignerToolbar(this.formDesignerItem);
                    }
                    if (this.redactionToolbarModule) {
                        this.redactionToolbarModule.isToolbarHidden = false;
                        this.redactionToolbarModule.showRedactionToolbar(this.redactionItem);
                    }
                    this.annotationToolbarModule.adjustViewer(true);
                }
            }
        } else {
            if (!isBlazor()) {
                if (id === this.pdfViewer.element.id + '_annotation') {
                    id = this.pdfViewer.element.id + '_annotationIcon';
                }
                this.annotationToolbarModule.createAnnotationToolbarForMobile(id);
            }
        }
    }

    /**
     * @param {string} id - It describes about the id value
     * @param {boolean} isKeyBoardEvent - It describes about the whether isKeyBoardEvent true or not
     * @private
     * @returns {void}
     */
    public initiateRedactionMode(id?: string, isKeyBoardEvent?: boolean): void {
        if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
            if (this.redactionToolbarModule && this.pdfViewer.enableRedactionToolbar) {
                this.redactionToolbarModule.showRedactionToolbar(this.redactionItem);
                if (this.pdfViewer.isRedactionToolbarVisible &&
                    (this.pdfViewer.isAnnotationToolbarVisible || this.pdfViewer.isFormDesignerToolbarVisible)) {
                    const annotationMainDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_annotation_toolbar');
                    annotationMainDiv.style.display = 'none';
                    const formDesignerMainDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_formdesigner_toolbar');
                    if (formDesignerMainDiv) {
                        formDesignerMainDiv.style.display = 'none';
                    }
                    const commentPanel: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_commantPanel');
                    if (!isNullOrUndefined(commentPanel) && !isNullOrUndefined(this.pdfViewerBase.navigationPane)) {
                        if (commentPanel.style.display === 'block') {
                            this.pdfViewerBase.navigationPane.closeCommentPanelContainer();
                        }
                    }
                    if (this.annotationToolbarModule) {
                        this.annotationToolbarModule.isToolbarHidden = false;
                        this.annotationToolbarModule.showAnnotationToolbar(this.annotationItem);
                    }
                    if (this.formDesignerToolbarModule) {
                        this.formDesignerToolbarModule.isToolbarHidden = false;
                        this.formDesignerToolbarModule.showFormDesignerToolbar(this.formDesignerItem);
                    }
                    this.redactionToolbarModule.adjustViewer(true);
                }
                if (isKeyBoardEvent && this.pdfViewer.toolbarModule.redactionToolbarModule.toolbar.items.length > 0) {
                    document.getElementById(this.pdfViewer.toolbarModule.redactionToolbarModule.toolbar.items[0].id).focus();
                }
            }
        } else {
            if (!isBlazor()) {
                if (id === this.pdfViewer.element.id + '_redaction') {
                    id = this.pdfViewer.element.id + '_redactionIcon';
                }
                this.redactionToolbarModule.createRedactionToolbarForMobile(id);
            }
        }
    }

    private initiateFormDesignerMode(isKeyBoardEvent?: boolean): void {
        if (this.formDesignerToolbarModule && this.pdfViewer.enableFormDesignerToolbar) {
            this.formDesignerToolbarModule.showFormDesignerToolbar(this.formDesignerItem);
            if (this.pdfViewer.isFormDesignerToolbarVisible &&
                (this.pdfViewer.isAnnotationToolbarVisible || this.pdfViewer.isRedactionToolbarVisible)) {
                const annotationMainDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_annotation_toolbar');
                annotationMainDiv.style.display = 'none';
                const redactionMainDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_redaction_toolbar');
                if (redactionMainDiv) {
                    redactionMainDiv.style.display = 'none';
                }
                const commentPanel: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_commantPanel');
                if (!isNullOrUndefined(commentPanel) && !isNullOrUndefined(this.pdfViewerBase.navigationPane)) {
                    if (commentPanel.style.display === 'block') {
                        this.pdfViewerBase.navigationPane.closeCommentPanelContainer();
                    }
                }
                if (this.annotationToolbarModule) {
                    this.annotationToolbarModule.isToolbarHidden = false;
                    this.annotationToolbarModule.showAnnotationToolbar(this.annotationItem);
                }
                if (this.redactionToolbarModule) {
                    this.redactionToolbarModule.isToolbarHidden = false;
                    this.redactionToolbarModule.showRedactionToolbar(this.redactionItem);
                }
                this.formDesignerToolbarModule.adjustViewer(true);
            }
            if (isKeyBoardEvent && this.pdfViewer.toolbarModule.formDesignerToolbarModule.toolbar.items.length > 0) {
                document.getElementById(this.pdfViewer.toolbarModule.formDesignerToolbarModule.toolbar.items[0].id).focus();
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public DisableInteractionTools(): void {
        this.deSelectItem(this.textSelectItem);
        this.deSelectItem(this.panItem);
    }

    /**
     * @param {HTMLElement} element - It describes about the element value
     * @private
     * @returns {void}
     */
    public selectItem(element: HTMLElement): void {
        if (element) {
            element.classList.add('e-pv-select');
        }
    }

    /**
     * @param {HTMLElement} element - It describes about the element value
     * @private
     * @returns {void}
     */
    public deSelectItem(element: HTMLElement): void {
        if (element) {
            element.classList.remove('e-pv-select');
        }
    }

    /**
     * @param {boolean} isTextSelect - It describes about the isTextSelect boolean value
     * @private
     * @returns {void}
     */
    public updateInteractionTools(isTextSelect: boolean): void {
        const isBlazorPlatform: boolean = isBlazor();
        if (isTextSelect) {
            if (isBlazorPlatform) {
                this.selectItem(this.SelectToolElement);
                this.deSelectItem(this.PanElement);
            } else {
                this.selectItem(this.textSelectItem);
                if (!isNullOrUndefined(this.textSelectItem)) {
                    this.textSelectItem.setAttribute('tabindex', '-1');
                }
                this.deSelectItem(this.panItem);
                this.pdfViewer.interactionMode = 'TextSelection';
                if (!isNullOrUndefined(this.panItem)) {
                    this.panItem.setAttribute('tabindex', '0');
                }

            }
        } else {
            if (isBlazorPlatform) {
                this.selectItem(this.PanElement);
                this.deSelectItem(this.SelectToolElement);
            } else {
                this.selectItem(this.panItem);
                if (!isNullOrUndefined(this.panItem)) {
                    this.panItem.setAttribute('tabindex', '-1');
                }
                this.deSelectItem(this.textSelectItem);
                if (this.pdfViewer.formDesignerModule) {
                    this.pdfViewer.formDesignerModule.exitFormFieldCreationMode();
                }
                this.pdfViewer.interactionMode = 'Pan';
                if (!isNullOrUndefined(this.textSelectItem)) {
                    this.textSelectItem.setAttribute('tabindex', '0');
                }
            }
        }
    }

    private initialEnableItems(): void {
        if (this.pdfViewer.enableToolbar) {
            this.showToolbar(true);
        } else {
            this.showToolbar(false);
        }
        if (this.pdfViewer.enableNavigationToolbar) {
            this.showNavigationToolbar(true);
        } else {
            this.showNavigationToolbar(false);
        }
        if (this.pdfViewer.pageOrganizer) {
            this.showPageOrganizerToolbar(true);
        }
        else {
            this.showPageOrganizerToolbar(false);
        }
        if (!isBlazor()) {
            if (this.isPrintBtnVisible) {
                this.showPrintOption(true);
            } else {
                this.showPrintOption(false);
            }
            if (this.isDownloadBtnVisible) {
                this.showDownloadOption(true);
            } else {
                this.showDownloadOption(false);
            }
            if (this.isSearchBtnVisible) {
                this.showSearchOption(true);
            } else {
                this.showSearchOption(false);
            }
            if (this.isCommentBtnVisible) {
                this.showCommentOption(true);
            } else {
                this.showCommentOption(false);
            }
            if (this.isRedactionEditBtnVisible  && this.pdfViewerBase.clientSideRendering) {
                this.showRedactionEditTool(true);
            }
            else {
                this.showRedactionEditTool(false);
            }
        }
    }

    private showSeparator(toolbarItems: (CustomToolbarItemModel | ToolbarItem)[]): void {
        if (!this.isOpenBtnVisible || (!this.isNavigationToolVisible && !this.isMagnificationToolVisible &&
             !this.isSelectionBtnVisible && !this.isScrollingBtnVisible && !this.isUndoRedoBtnsVisible)) {
            //For mobile devices, the default previous value has been passed as (1,1).
            this.applyHideToToolbar(false, !isNullOrUndefined(this.itemsIndexArray[0]) ? this.itemsIndexArray[0].endIndex + 1 : 1,
                                    !isNullOrUndefined(this.itemsIndexArray[0]) ? this.itemsIndexArray[0].endIndex + 1 : 1);
        }
        if (((!this.isNavigationToolVisible && !this.isMagnificationToolVisible) && !this.isOpenBtnVisible) ||
            (this.isOpenBtnVisible && !this.isNavigationToolVisible) ||
            ((!this.isOpenBtnVisible && !this.isNavigationToolVisible) || (!this.isMagnificationToolVisible &&
                !this.isScrollingBtnVisible && !this.isSelectionBtnVisible))) {
            //For mobile devices, the default previous value has been passed as (8,8).
            this.applyHideToToolbar(false, !isNullOrUndefined(this.itemsIndexArray[1]) ? this.itemsIndexArray[1].endIndex + 1 : 8,
                                    !isNullOrUndefined(this.itemsIndexArray[1]) ? this.itemsIndexArray[1].endIndex + 1 : 8);
        }
        if ((!this.isMagnificationToolVisible && !this.isSelectionBtnVisible && !this.isScrollingBtnVisible) ||
            (this.isMagnificationToolVisible && (!this.isSelectionBtnVisible && !this.isScrollingBtnVisible)) ||
            (!this.isMagnificationToolVisible && (this.isSelectionBtnVisible || this.isScrollingBtnVisible))) {
            //For mobile devices, the default previous value has been passed as (12,12).
            this.applyHideToToolbar(false, !isNullOrUndefined(this.itemsIndexArray[2]) ?
                this.itemsIndexArray[2].endIndex + 1 : 12, !isNullOrUndefined(this.itemsIndexArray[2]) ?
                this.itemsIndexArray[2].endIndex + 1 : 12);
        }
        if (((!this.isMagnificationToolVisible && !this.isNavigationToolVisible && !this.isScrollingBtnVisible
            && !this.isSelectionBtnVisible) && this.isUndoRedoBtnsVisible || !this.isUndoRedoBtnsVisible)) {
            //For mobile devices, the default previous value has been passed as (15,15).
            this.applyHideToToolbar(false, !isNullOrUndefined(this.itemsIndexArray[4]) ?
                this.itemsIndexArray[4].endIndex + 1 : 15, !isNullOrUndefined(this.itemsIndexArray[4]) ?
                this.itemsIndexArray[4].endIndex + 1 : 15);
        }
        if ((!this.isUndoRedoBtnsVisible || (this.isUndoRedoBtnsVisible && !this.isCommentBtnVisible &&
             !this.isSubmitbtnvisible)) && (!isNullOrUndefined(this.itemsIndexArray[5]))) {
            this.applyHideToToolbar(false, this.itemsIndexArray[5].endIndex + 1, this.itemsIndexArray[5].endIndex + 1);
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public applyToolbarSettings(): void {
        const toolbarSettingsItems: (CustomToolbarItemModel | ToolbarItem)[] = this.pdfViewer.toolbarSettings.toolbarItems;
        if (toolbarSettingsItems) {
            if (toolbarSettingsItems.indexOf('OpenOption') !== -1) {
                this.showOpenOption(true);
            } else {
                this.showOpenOption(false);
            }
            if (toolbarSettingsItems.indexOf('PageNavigationTool') !== -1) {
                this.showPageNavigationTool(true);
            } else {
                this.showPageNavigationTool(false);
            }
            if (toolbarSettingsItems.indexOf('MagnificationTool') !== -1) {
                this.showMagnificationTool(true);
            } else {
                this.showMagnificationTool(false);
            }
            if (toolbarSettingsItems.indexOf('SelectionTool') !== -1) {
                this.showSelectionTool(true);
            } else {
                this.showSelectionTool(false);
            }
            if (toolbarSettingsItems.indexOf('PanTool') !== -1) {
                this.showScrollingTool(true);
            } else {
                this.showScrollingTool(false);
            }
            if (toolbarSettingsItems.indexOf('PrintOption') !== -1) {
                this.showPrintOption(true);
            } else {
                this.showPrintOption(false);
            }
            if (toolbarSettingsItems.indexOf('DownloadOption') !== -1) {
                this.showDownloadOption(true);
            } else {
                this.showDownloadOption(false);
            }
            if (toolbarSettingsItems.indexOf('SearchOption') !== -1) {
                this.showSearchOption(true);
            } else {
                this.showSearchOption(false);
            }
            if (toolbarSettingsItems.indexOf('UndoRedoTool') !== -1) {
                this.showUndoRedoTool(true);
            } else {
                this.showUndoRedoTool(false);
            }
            if (toolbarSettingsItems.indexOf('AnnotationEditTool') !== -1) {
                this.showAnnotationEditTool(true);
            } else {
                this.showAnnotationEditTool(false);
            }
            if (this.pdfViewerBase.clientSideRendering && toolbarSettingsItems.indexOf('RedactionEditTool') !== -1) {
                this.showRedactionEditTool(true);
            } else {
                this.showRedactionEditTool(false);
            }
            if (toolbarSettingsItems.indexOf('FormDesignerEditTool') !== -1) {
                this.showFormDesignerEditTool(true);
            } else {
                this.showFormDesignerEditTool(false);
            }
            if (toolbarSettingsItems.indexOf('CommentTool') !== -1) {
                this.showCommentOption(true);
            } else {
                this.showCommentOption(false);
            }
            if (toolbarSettingsItems.indexOf('SubmitForm') !== -1) {
                this.showSubmitForm(true);
            } else {
                this.showSubmitForm(false);
            }
            this.showSeparator(toolbarSettingsItems);
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public applyToolbarSettingsForMobile(): void {
        const toolbarSettingsItems: (CustomToolbarItemModel | ToolbarItem)[] = this.pdfViewer.toolbarSettings.toolbarItems;
        if (toolbarSettingsItems) {
            if (toolbarSettingsItems.indexOf('OpenOption') !== -1) {
                this.showOpenOption(true);
            } else {
                this.showOpenOption(false);
            }
            if (toolbarSettingsItems.indexOf('UndoRedoTool') !== -1) {
                this.showUndoRedoTool(true);
            } else {
                this.showUndoRedoTool(false);
            }
            if (toolbarSettingsItems.indexOf('AnnotationEditTool') !== -1) {
                this.showAnnotationEditTool(true);
            } else {
                this.showAnnotationEditTool(false);
            }
            if (this.pdfViewerBase.clientSideRendering && toolbarSettingsItems.indexOf('RedactionEditTool') !== -1) {
                this.showRedactionEditTool(true);
            } else {
                this.showRedactionEditTool(false);
            }
            if (toolbarSettingsItems.indexOf('SearchOption') !== -1) {
                this.showSearchOption(true);
            } else {
                this.showSearchOption(false);
            }
        }
    }

    private getStampMode(): boolean {
        if (this.pdfViewer.annotation && this.pdfViewer.annotation.stampAnnotationModule) {
            return this.pdfViewer.annotation.stampAnnotationModule.isStampAddMode;
        } else {
            return false;
        }
    }

    private stampBeforeOpen(args: BeforeOpenCloseMenuEventArgs): void {
        this.annotationToolbarModule.resetFreeTextAnnot();
        if (args.parentItem.text === '' && this.pdfViewer.customStampSettings.isAddToMenu && args.items.length > 0) {
            let currentElements: MenuItemModel = null;
            for (let i: number = 0; i < args.items.length; i++) {
                if (args.items[parseInt(i.toString(), 10)].text === 'Custom Stamp') {
                    args.items[parseInt(i.toString(), 10)].items = [];
                    currentElements = args.items[parseInt(i.toString(), 10)];
                    break;
                }
            }
            const elements: ICustomStampItems[] = this.pdfViewerBase.customStampCollection;
            const stampElements: CustomStampModel[] = this.pdfViewer.customStampSettings.customStamps;
            if (elements.length === 0 && stampElements && stampElements.length > 0) {
                for (let n: number = 0; n < stampElements.length; n++) {
                    elements.push({ customStampName: stampElements[parseInt(n.toString(), 10)].customStampName,
                        customStampImageSource: stampElements[parseInt(n.toString(), 10)].customStampImageSource });
                }
            }
            for (let m: number = 0; m < elements.length; m++) {
                if (currentElements != null) {
                    currentElements.items.push({ text: elements[parseInt(m.toString(), 10)].customStampName });
                }
            }
        }
    }

    private stampBeforeClose(args: BeforeOpenCloseMenuEventArgs, showItemOnClick: boolean): void {
        if ((args.parentItem && args.parentItem.text !== 'Custom Stamp' && args.parentItem.text !== 'Standard Business' && args.parentItem.text !== 'Dynamic' && args.parentItem.text !== 'Sign Here') || !args.parentItem) {
            showItemOnClick = true;
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public updateStampItems(): void {
        if (this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.stampAnnotationModule &&
             this.pdfViewer.annotationModule.stampAnnotationModule.isNewStampAnnot) {
            if (this.pdfViewer.selectedItems.annotations[0]) {
                this.pdfViewer.remove(this.pdfViewer.selectedItems.annotations[0]);
                this.pdfViewer.clearSelection(this.pdfViewer.currentPageNumber - 1);
                this.pdfViewer.renderDrawing();
                this.pdfViewerBase.tool = null;
            }
            this.pdfViewerBase.isAlreadyAdded = false;
            this.pdfViewer.annotationModule.stampAnnotationModule.isNewStampAnnot = false;
        }
    }

    private stampSelect(args: MenuEventArgs, stampParentID: string): void {
        this.pdfViewerBase.isAlreadyAdded = false;
        this.updateStampItems();
        if (args.item.text === 'Custom Stamp') {
            this.annotationToolbarModule.checkStampAnnotations();
            this.pdfViewer.annotation.stampAnnotationModule.isStampAddMode = true;
            const stampImage: HTMLElement = createElement('input', { id: this.pdfViewer.element.id + '_stampElement', styles: 'position:fixed; left:-100em', attrs: { 'type': 'file' } });
            stampImage.setAttribute('accept', '.jpg,.jpeg,.png');
            stampImage.style.visibility = 'hidden';
            document.body.appendChild(stampImage);
            stampImage.click();
            stampImage.addEventListener('change', this.annotationToolbarModule.addStampImageFromEvent);
            document.body.removeChild(stampImage);
        } else if (stampParentID === 'Custom Stamp' && args.item.text !== '') {
            const elements: ICustomStampItems[] = this.pdfViewerBase.customStampCollection;
            for (let n: number = 0; n < elements.length; n++) {
                if (elements[parseInt(n.toString(), 10)].customStampName === args.item.text) {
                    this.pdfViewer.annotationModule.stampAnnotationModule.customStampName = args.item.text;
                    this.annotationToolbarModule.checkStampAnnotations();
                    this.pdfViewer.annotation.stampAnnotationModule.isStampAddMode = true;
                    this.pdfViewer.annotationModule.stampAnnotationModule.isStampAnnotSelected = true;
                    this.pdfViewerBase.stampAdded = true;
                    this.pdfViewerBase.isAlreadyAdded = true;
                    this.pdfViewer.annotationModule.stampAnnotationModule.
                        createCustomStampAnnotation(elements[parseInt(n.toString(), 10)].customStampImageSource);
                    this.pdfViewerBase.stampAdded = false;
                }
            }
        } else if (args.item.text !== 'Dynamic' && args.item.text !== '' && args.item.text !== 'Standard Business' && (stampParentID === 'Sign Here' || args.item.text !== 'Sign Here')) {
            this.annotationToolbarModule.checkStampAnnotations();
            this.pdfViewer.annotation.stampAnnotationModule.isStampAddMode = true;
            this.pdfViewer.annotationModule.stampAnnotationModule.isStampAnnotSelected = true;
            this.pdfViewerBase.stampAdded = true;
            if (stampParentID === 'Dynamic') {
                this.pdfViewerBase.isDynamicStamp = true;
                this.pdfViewer.annotationModule.stampAnnotationModule.retrieveDynamicStampAnnotation(args.item.text);
            } else {
                this.pdfViewerBase.isDynamicStamp = false;
                this.pdfViewer.annotationModule.stampAnnotationModule.retrievestampAnnotation(args.item.text);
            }
        }
    }

    private enableItems(element: HTMLElement, isEnable: boolean): void {
        this.toolbar.enableItems(element, isEnable);
        if (element && element.id === this.pdfViewer.element.id + '_zoomDropDownContainer') {
            this.pdfViewerBase.getElement('_zoomDropDown').setAttribute('tabindex', isEnable ? '0' : '-1');
            this.pdfViewerBase.getElement('_zoomDropDown').setAttribute('data-tabindex', isEnable ? '0' : '-1');
        }
        else if (element.firstElementChild && element.id !== this.pdfViewer.element.id + '_zoomDropDownContainer') {
            element.firstElementChild.setAttribute('tabindex', isEnable ? '0' : '-1');
            element.firstElementChild.setAttribute('data-tabindex', isEnable ? '0' : '-1');
        }
    }

    /**
     * @private
     * @returns {string} - string
     */
    public getModuleName(): string {
        return 'Toolbar';
    }

    /**
     * @private
     * @returns {string} - string
     */
    public updateToolbar(): void {
        const selectedState: { [key: string]: boolean } = {};
        const selectedOnParent: { [key: string]: boolean } = {};
        let currentPageValue: number = 0;
        let zoomDropdownValue: string = '';
        let submitFormAriaDisabled: boolean = false;

        if (this.currentPageBox && !isNullOrUndefined(this.currentPageBox.value)) {
            currentPageValue = this.currentPageBox.value as number;
        }
        if (this.zoomDropDown && !isNullOrUndefined(this.zoomDropDown.value)) {
            zoomDropdownValue = this.zoomDropDown.value as string;
        }
        if (this.submitItem) {
            const ariaDisabled: string = this.submitItem.getAttribute('aria-disabled');
            submitFormAriaDisabled = ariaDisabled === 'true';
        }
        const captureSelected: (key: string, el: HTMLElement | null | undefined) => void = (key: string, el: HTMLElement) => {
            const onSelf: boolean = !!(el && el.classList.contains('e-pv-select'));
            const onParent: boolean = !!(el && el.parentElement && el.parentElement.classList.contains('e-pv-select'));
            const combined: boolean = onSelf || onParent;
            const parentOnly: boolean = onParent && !onSelf;
            switch (key) {
            case 'annotationItem':
                selectedState.annotationItem = combined;
                selectedOnParent.annotationItem = parentOnly;
                break;
            case 'redactionItem':
                selectedState.redactionItem = combined;
                selectedOnParent.redactionItem = parentOnly;
                break;
            case 'formDesignerItem':
                selectedState.formDesignerItem = combined;
                selectedOnParent.formDesignerItem = parentOnly;
                break;
            case 'textSelectItem':
                selectedState.textSelectItem = combined;
                selectedOnParent.textSelectItem = parentOnly;
                break;
            case 'panItem':
                selectedState.panItem = combined;
                selectedOnParent.panItem = parentOnly;
                break;
            case 'textSearchItem':
                selectedState.textSearchItem = combined;
                selectedOnParent.textSearchItem = parentOnly;
                break;
            case 'commentItem':
                selectedState.commentItem = combined;
                selectedOnParent.commentItem = parentOnly;
                break;
            default:
                break;
            }
        };
        captureSelected('annotationItem', this.annotationItem);
        captureSelected('redactionItem', this.redactionItem);
        captureSelected('formDesignerItem', this.formDesignerItem);
        captureSelected('textSelectItem', this.textSelectItem);
        captureSelected('panItem', this.panItem);
        captureSelected('textSearchItem', this.textSearchItem);
        captureSelected('commentItem', this.commentItem);
        if (this.toolbar) {
            this.toolbar.destroy();
            this.intializeToolbar('100', true);
        }
        const hasPanTool: boolean = !isNullOrUndefined(this.pdfViewer.toolbarSettings.toolbarItems) &&
            this.pdfViewer.toolbarSettings.toolbarItems.indexOf('PanTool') !== -1;

        // Restore selected states captured before rebuild (keeps visual enable/highlight)
        if (selectedState['annotationItem'] && this.annotationItem) {
            this.selectItem(selectedOnParent['annotationItem'] ? this.annotationItem.parentElement : this.annotationItem); }
        if (selectedState['redactionItem'] && this.redactionItem) {
            this.selectItem(selectedOnParent['redactionItem'] ? this.redactionItem.parentElement : this.redactionItem); }
        if (selectedState['formDesignerItem'] && this.formDesignerItem) {
            this.selectItem(selectedOnParent['formDesignerItem'] ? this.formDesignerItem.parentElement : this.formDesignerItem); }
        if (selectedState['textSelectItem'] && this.textSelectItem) {
            this.selectItem(selectedOnParent['textSelectItem'] ? this.textSelectItem.parentElement : this.textSelectItem); }
        if (selectedState['panItem'] && this.panItem) {
            if (hasPanTool) {
                this.selectItem(selectedOnParent['panItem'] ? this.panItem.parentElement : this.panItem);
            }
            else {
                this.selectItem(this.textSelectItem);
                this.textSelectItem.setAttribute('tabindex', '-1');
                this.pdfViewer.interactionMode = 'TextSelection';
                this.deSelectItem(this.panItem);
                this.panItem.setAttribute('tabindex', '0');
                this.pdfViewerBase.initiateTextSelectMode();
            }
        }
        if (selectedState['textSearchItem'] && this.textSearchItem) {
            this.selectItem(selectedOnParent['textSearchItem'] ? this.textSearchItem.parentElement : this.textSearchItem); }
        if (selectedState['commentItem'] && this.commentItem) {
            this.selectItem(selectedOnParent['commentItem'] ? this.commentItem.parentElement : this.commentItem); }
        if (this.currentPageBox && currentPageValue > 0) {
            this.currentPageBox.value = currentPageValue;
            this.currentPageBox.dataBind();
        }
        if (this.zoomDropDown && zoomDropdownValue !== '') {
            this.zoomDropDown.value = zoomDropdownValue;
            this.zoomDropDown.dataBind();
        }

        if (this.submitItem) {
            if (submitFormAriaDisabled) {
                this.enableItems(this.submitItem.parentElement, false);
            } else {
                this.enableItems(this.submitItem.parentElement, true);
            }
        }
    }
}
