import { createElement, Browser, isNullOrUndefined } from '@syncfusion/ej2-base';
import { ContextMenu as Context, MenuEventArgs, MenuItemModel, BeforeOpenCloseMenuEventArgs } from '@syncfusion/ej2-navigations';
import { PdfViewer, PdfViewerBase, IContextMenu, Layer, IPageAnnotations, LayerNode, Annotation, PdfAnnotationBaseModel, AnnotationsInternal, IAnnotationItem, AnnotationSettingsModel } from '../index';
import { ContextMenuItem } from './types';
import { AnnotationStatus } from './pdfviewer-utlis';
/**
 * ContextMenu module is used to handle the context menus used in the control.
 *
 * @hidden
 */
export class ContextMenu implements IContextMenu {
    /**
     * @private
     */
    public contextMenuObj: Context;
    /**
     * @private
     */
    public contextMenuElement: HTMLElement;
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;
    private copyContextMenu: MenuItemModel[] = [];
    private contextMenuList: MenuItemModel[] = [];
    private customMenuItems: MenuItemModel[] = [];
    private defaultLength: number;
    private filteredCustomItemsIds: string[] = [];
    private mainCustomItemsIds: string[] = [];
    private defaultContextMenuItems: any[] = [];
    private defaultCopyId: string;
    private defaultCutId: string;
    private defaultPasteId: string;
    private defaultDeleteId: string;
    private defaultCommentId: string;
    private defaultSelectId: string;
    private defaultEditId: string;
    /**
     * @private
     */
    public defaultUnderlineId: string;
    /**
     * @private
     */
    public defaultHighlightId: string;
    /**
     * @private
     */
    public defaultStrikethroughId: string;
    /**
     * @private
     */
    public defaultSquigglyId: string;
    private defaultScaleratioId: string;
    private defaultPropertiesId: string;
    private defaultLayerId: string;
    private defaultNoLayerId: string;
    /**
     * @private
     */
    public redactTextId: string;
    private applyRedactionsId: string;
    private copyShowCustomContextMenuBottom: any;
    public currentTarget: any;
    /**
     * The icon that marks the layer the selected annotation is assigned to.
     *
     * @private
     */
    private selectedLayerIconCss: string = 'e-icons e-check';
    private layerSubmenuStyleId: string = 'e-pv-layer-submenu-scroll-style';
    /**
     * @private
     */
    public previousAction: string;
    /**
     * Initialize the constructor of ontextmenu
     *
     * @param { PdfViewer } pdfViewer - Specified PdfViewer class.
     * @param { PdfViewerBase } pdfViewerBase - The pdfViewerBase.
     */
    constructor(pdfViewer: PdfViewer, pdfViewerBase: PdfViewerBase) {
        this.pdfViewer = pdfViewer;
        this.pdfViewerBase = pdfViewerBase;
        this.defaultCutId = this.pdfViewer.element.id + '_contextmenu_cut';
        this.defaultCopyId = this.pdfViewer.element.id + '_contextmenu_copy';
        this.defaultPasteId = this.pdfViewer.element.id + '_contextmenu_paste';
        this.defaultDeleteId = this.pdfViewer.element.id + '_contextmenu_delete';
        this.defaultSelectId = this.pdfViewer.element.id + '_contextmenu_select';
        this.defaultEditId = this.pdfViewer.element.id + '_contextmenu_edit';
        this.defaultCommentId = this.pdfViewer.element.id + '_contextmenu_comment';
        this.defaultUnderlineId = this.pdfViewer.element.id + '_contextmenu_underline';
        this.defaultHighlightId = this.pdfViewer.element.id + '_contextmenu_highlight';
        this.defaultStrikethroughId = this.pdfViewer.element.id + '_contextmenu_strikethrough';
        this.defaultSquigglyId = this.pdfViewer.element.id + '_contextmenu_squiggly';
        this.defaultScaleratioId = this.pdfViewer.element.id + '_contextmenu_scaleratio';
        this.defaultPropertiesId = this.pdfViewer.element.id + '_contextmenu_properties';
        this.defaultLayerId = this.pdfViewer.element.id + '_contextmenu_layer';
        this.defaultNoLayerId = this.pdfViewer.element.id + '_contextmenu_layer_none';
        this.redactTextId = this.pdfViewer.element.id + '_contextmenu_redactText';
        this.applyRedactionsId = this.pdfViewer.element.id + '_contextmenu_redact';
        this.copyContextMenu = [
            { text: this.pdfViewer.localeObj.getConstant('Cut'), iconCss: 'e-pv-cut-icon', id: this.defaultCutId },
            { text: this.pdfViewer.localeObj.getConstant('Copy'), iconCss: 'e-pv-copy-icon', id: this.defaultCopyId },
            { text: this.pdfViewer.localeObj.getConstant('Highlight context'), iconCss: 'e-pv-highlight-icon', id: this.defaultHighlightId },
            { text: this.pdfViewer.localeObj.getConstant('Underline context'), iconCss: 'e-pv-underline-icon', id: this.defaultUnderlineId },
            { text: this.pdfViewer.localeObj.getConstant('Strikethrough context'), iconCss: 'e-pv-strikethrough-icon', id: this.defaultStrikethroughId },
            { text: this.pdfViewer.localeObj.getConstant('Squiggly context'), iconCss: 'e-pv-squiggly-icon', id: this.defaultSquigglyId },
            { text: this.pdfViewer.localeObj.getConstant('Redact Text'), iconCss: 'e-pv-text-redact-icon', id: this.redactTextId },
            { text: this.pdfViewer.localeObj.getConstant('Apply Redactions'), iconCss: 'e-pv-redaction-icon', id: this.applyRedactionsId },
            { text: this.pdfViewer.localeObj.getConstant('Paste'), iconCss: 'e-pv-paste-icon', id: this.defaultPasteId },
            { text: this.pdfViewer.localeObj.getConstant('Select'), iconCss: 'e-pv-select-icon', id: this.defaultSelectId },
            { text: this.pdfViewer.localeObj.getConstant('Edit'), iconCss: 'e-pv-edit-icon', id: this.defaultEditId },
            { text: this.pdfViewer.localeObj.getConstant('Delete Context'), iconCss: 'e-pv-delete-icon', id: this.defaultDeleteId },
            { text: this.pdfViewer.localeObj.getConstant('Scale Ratio'), iconCss: 'e-pv-scale-ratio-icon', id: this.defaultScaleratioId },
            { separator: true, id: this.pdfViewer.element.id + '_context_menu_comment_separator' },
            { text: this.pdfViewer.localeObj.getConstant('Comment'), iconCss: 'e-pv-comment-icon', id: this.defaultCommentId },
            { separator: true, id: this.pdfViewer.element.id + '_context_menu_separator' },
            { text: this.pdfViewer.localeObj.getConstant('Properties'), iconCss: 'e-pv-property-icon', id: this.defaultPropertiesId }
        ];
        if (this.pdfViewerBase.clientSideRendering &&
            (!Browser.isDevice || this.pdfViewer.enableDesktopMode)) {
            this.copyContextMenu.push({
                text: this.pdfViewer.localeObj.getConstant('Layers'), iconCss: 'e-pv-layer-view-icon',
                id: this.defaultLayerId
            });
        }
        this.defaultLength = this.copyContextMenu.length;
    }
    /**
     * @private
     * @returns {void}
     */
    public createContextMenu(): void {
        if (this.contextMenuElement) {
            this.contextMenuElement = null;
        }
        this.contextMenuElement = createElement('ul', { id: this.pdfViewer.element.id + '_context_menu', className: 'e-pv-context-menu' });
        this.pdfViewer.element.appendChild(this.contextMenuElement);
        if (this.contextMenuObj) {
            this.contextMenuObj.destroy();
            this.contextMenuObj = null;
        }
        this.contextMenuObj = new Context({
            target: '#' + this.pdfViewerBase.viewerContainer.id, items: this.copyContextMenu,
            beforeOpen: this.contextMenuOnBeforeOpen.bind(this), beforeClose: this.contextMenuOnBeforeClose.bind(this),
            select: this.onMenuItemSelect.bind(this),
            created: this.contextMenuOnCreated.bind(this)
        });
        if (this.pdfViewer.enableRtl) {
            this.contextMenuObj.enableRtl = true;
        }
        this.contextMenuObj.appendTo(this.contextMenuElement);
        this.addLayerSubmenuScrollStyle();
        if (Browser.isDevice && !this.pdfViewer.enableDesktopMode) {
            this.contextMenuObj.animationSettings.effect = 'ZoomIn';
        } else {
            this.contextMenuObj.animationSettings.effect = 'SlideDown';
        }
    }

    /**
     * @param {string[]} items - It describes about the items
     * @param {boolean} isEnable - It describes about the isEnable boolean
     * @private
     * @returns {void}
     */
    public updateContextMenuItems(items: string[], isEnable: boolean): void {
        this.contextMenuObj.enableItems(items, isEnable, true);
    }

    private contextMenuOnCreated(args: Event): void {
        const items: string[] = [this.defaultHighlightId, this.defaultUnderlineId,
            this.defaultStrikethroughId, this.defaultSquigglyId, this.redactTextId];
        if (this.pdfViewer.annotationModule) {
            if (!this.pdfViewer.annotationModule.textMarkupAnnotationModule) {
                this.contextMenuObj.enableItems(items, false, true);
            }
        } else {
            this.contextMenuObj.enableItems(items, false, true);
        }
    }

    private setTarget(args: BeforeOpenCloseMenuEventArgs): HTMLElement {
        let target: HTMLElement = null;
        if (args.event && args.event.target) {
            target = args.event.target as HTMLElement;
            this.currentTarget = target;
        }
        return target;
    }

    private contextMenuOnBeforeClose(args: BeforeOpenCloseMenuEventArgs): void {
        if (this.pdfViewerBase.isContextMenuOpen) {
            args.cancel = true;
            this.pdfViewerBase.isContextMenuOpen = false;
        }
    }

    private contextMenuOnBeforeOpen(args: BeforeOpenCloseMenuEventArgs): void {
        if (this.pdfViewerBase.preventContextmenu) {
            this.pdfViewerBase.preventContextmenu = false;
            args.cancel = true;
        }
        if (this.copyContextMenu.length === this.defaultLength) {
            this.customMenuItems.push(...this.pdfViewer.customContextMenuItems);
            this.addCustomContextMenuItems();
        }
        else if (this.copyContextMenu.length !== this.defaultLength && this.copyShowCustomContextMenuBottom !==
             this.pdfViewer.showCustomContextMenuBottom){
            this.customMenuItems.forEach((menuItem: MenuItemModel) => {
                const index: number = this.copyContextMenu.findIndex((item: MenuItemModel) => item.id === menuItem.id);
                if (index !== -1) {
                    this.copyContextMenu.splice(index, 1);
                }
            });
            this.addCustomContextMenuItems();
        }
        const target: HTMLElement = this.setTarget(args);
        const currentAnnotSettings: any = this.pdfViewer.selectedItems.annotations.length !== 0 ?
            this.pdfViewer.selectedItems.annotations[0].annotationSettings : null;
        if (this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.freeTextAnnotationModule && this.pdfViewer.annotationModule.freeTextAnnotationModule.isInuptBoxInFocus && target && target.className === 'free-text-input' && target.tagName === 'TEXTAREA') {
            this.pdfViewerBase.isFreeTextContextMenu = true;
        }
        this.defaultContextMenuItems = [this.pdfViewer.localeObj.getConstant('Cut'), this.pdfViewer.localeObj.getConstant('Copy'), this.pdfViewer.localeObj.getConstant('Highlight context'),
            this.pdfViewer.localeObj.getConstant('Underline context'), this.pdfViewer.localeObj.getConstant('Strikethrough context'), this.pdfViewer.localeObj.getConstant('Squiggly context'),
            this.pdfViewer.localeObj.getConstant('Redact Text'),
            this.pdfViewer.localeObj.getConstant('Apply Redactions'),
            this.pdfViewer.localeObj.getConstant('Paste'),
            this.pdfViewer.localeObj.getConstant('Select'), this.pdfViewer.localeObj.getConstant('Edit'),
            this.pdfViewer.localeObj.getConstant('Delete Context'), this.pdfViewer.localeObj.getConstant('Scale Ratio'), this.pdfViewer.localeObj.getConstant('Comment'), this.pdfViewer.localeObj.getConstant('Properties')
        ];
        if (this.pdfViewerBase.clientSideRendering && (!Browser.isDevice || this.pdfViewer.enableDesktopMode) &&
            this.isLayerItemAvailable()) {
            this.contextMenuObj.hideItems([this.defaultLayerId], true);
        }
        const customItems: string[] = this.customMenuItems.length > 0 ?
            this.contextMenuObj.items.slice(
                this.pdfViewer.showCustomContextMenuBottom ? -this.customMenuItems.length : 0,
                this.pdfViewer.showCustomContextMenuBottom ?
                    this.contextMenuObj.items.length : this.customMenuItems.length).map((item: any) => item.text) : [];
        this.contextMenuObj.showItems(this.pdfViewer.showCustomContextMenuBottom ?
            this.defaultContextMenuItems.concat(customItems) : customItems.concat(this.defaultContextMenuItems));
        this.pdfViewerBase.getElement('_context_menu_separator').classList.remove('e-menu-hide');
        this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.remove('e-menu-hide');
        this.contextMenuObj.enableItems([this.defaultCutId, this.defaultCopyId, this.defaultPasteId, this.defaultDeleteId], true, true);
        const isSignFormFieldValue: boolean = this.pdfViewer.selectedItems.annotations.length !== 0 &&
            this.pdfViewerBase.checkSignatureFormField(this.pdfViewer.selectedItems.annotations[0].id);
        const isFormFieldSelected: boolean = this.pdfViewer.selectedItems.formFields.length !== 0;
        if (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.annotations && !isSignFormFieldValue &&
            !isFormFieldSelected &&
            (this.pdfViewer.selectedItems.annotations.length !== 0 ||
            (this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.textMarkupAnnotationModule &&
                this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation))) {
            args.cancel = true;
            return;
        }
        if (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.formFields && isSignFormFieldValue) {
            args.cancel = true;
            return;
        }
        if (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.formFields &&
            this.pdfViewer.selectedItems.formFields.length !== 0) {
            this.contextMenuObj.hideItems([this.defaultCutId, this.defaultDeleteId, this.defaultPropertiesId], true);
            this.contextMenuObj.enableItems([this.defaultCutId, this.defaultDeleteId, this.defaultPasteId], false, true);
        }
        if (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.comments && !this.pdfViewer.readOnlySettings.annotations) {
            this.contextMenuObj.hideItems([this.defaultCommentId], true);
        }
        if (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.annotations && !isSignFormFieldValue &&
            !isFormFieldSelected) {
            this.contextMenuObj.hideItems([this.defaultCutId, this.defaultDeleteId, this.defaultCommentId,
                this.defaultPropertiesId, this.defaultHighlightId, this.defaultUnderlineId, this.defaultStrikethroughId,
                this.defaultSquigglyId, this.redactTextId, this.applyRedactionsId], true);
            this.contextMenuObj.enableItems([this.defaultCutId, this.defaultDeleteId, this.defaultPasteId], false, true);
        }
        // Select and Edit are link-annotation-only actions. Hide them by default; the
        // link-annotation branch in the cascade below will re-show them when the
        // right-click actually landed on a link <a> element.
        this.contextMenuObj.hideItems([this.defaultSelectId, this.defaultEditId], true);
        if (!isNullOrUndefined(customItems) && this.customMenuItems.length !== 0) {
            if (isNullOrUndefined(args.parentItem)) {
                let commonIds: string[] = [];
                if (args.items.length < this.defaultLength) {
                    commonIds = args.items.map((item: any) => item.id);
                } else {
                    commonIds = this.customMenuItems.map((item: any) => item.id);
                }
                this.mainCustomItemsIds = commonIds.filter((id: string) => !isNullOrUndefined(id));
                this.filteredCustomItemsIds = this.mainCustomItemsIds;
                this.pdfViewer.firecustomContextMenuBeforeOpen(this.mainCustomItemsIds.filter((id: string) => commonIds.indexOf(id) > -1));
            } else {
                const subMenuIds: string[] =
                args.items.map((item: { id: string }) => item.id).filter((id: string) => !isNullOrUndefined(id));
                this.pdfViewer.firecustomContextMenuBeforeOpen(subMenuIds);
                this.filteredCustomItemsIds = [...(this.mainCustomItemsIds || []), ...subMenuIds];
            }
        }
        if (this.pdfViewer.annotationModule) {
            this.pdfViewer.annotationModule.checkContextMenuDeleteItem(this.contextMenuObj);
        }
        if (this.pdfViewer.textSelectionModule || this.pdfViewerBase.isShapeBasedAnnotationsEnabled()) {
            if (args.event || this.pdfViewerBase.isTouchDesignerMode) {
                const isClickWithinSelectionBounds: boolean = this.pdfViewerBase.isClickWithinSelectionBounds(args.event);
                if (this.pdfViewerBase.isFreeTextContextMenu) {
                    this.contextMenuObj.hideItems([this.defaultHighlightId, this.defaultUnderlineId, this.defaultStrikethroughId,
                        this.defaultSquigglyId, this.defaultPropertiesId, this.defaultCommentId,
                        this.defaultScaleratioId, this.defaultDeleteId, this.redactTextId, this.applyRedactionsId], true);
                    this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                    this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
                    if (this.pdfViewer.annotation.freeTextAnnotationModule &&
                         this.pdfViewer.annotation.freeTextAnnotationModule.isTextSelected) {
                        this.contextMenuObj.enableItems([this.defaultCopyId], true, true);
                        this.contextMenuObj.enableItems([this.defaultCutId], true, true);
                    } else {
                        this.contextMenuObj.enableItems([this.defaultCopyId], false, true);
                        this.contextMenuObj.enableItems([this.defaultCutId], false, true);
                        window.getSelection().removeAllRanges();
                    }
                    if (this.pdfViewer.annotation.freeTextAnnotationModule && this.pdfViewer.annotation.freeTextAnnotationModule.selectedText !== '') {
                        this.contextMenuObj.enableItems([this.defaultPasteId], true, true);
                    } else {
                        this.contextMenuObj.enableItems([this.defaultPasteId], false, true);
                    }
                } else if ((isClickWithinSelectionBounds && this.pdfViewer.textSelectionModule) || (this.pdfViewer.textSelectionModule && this.pdfViewer.textSelectionModule.selectionRangeArray.length > 0 && (this.pdfViewer.contextMenuSettings.contextMenuAction === 'MouseUp' || ((this.pdfViewer.contextMenuSettings.contextMenuAction === 'None' || this.pdfViewer.contextMenuSettings.contextMenuAction === 'RightClick') && this.pdfViewer.contextMenuOption === 'MouseUp')))) {
                    if ((!(args.event.target as HTMLElement).classList.contains('e-pv-maintaincontent') && (args.event.target as HTMLElement).classList.contains('e-pv-text') || (args.event.target as HTMLElement).classList.contains('e-pv-text-layer'))) {
                        if (this.pdfViewerBase.checkIsNormalText()) {
                            args.cancel = true;
                        }
                    } else if ((Browser.isIE || Browser.info.name === 'edge') && (args.event.target as HTMLElement).classList.contains('e-pv-page-container')) {
                        args.cancel = true;
                    }
                    this.contextMenuObj.hideItems([this.defaultCutId, this.defaultPasteId, this.defaultDeleteId,
                        this.defaultScaleratioId, this.defaultCommentId, this.defaultPropertiesId, this.applyRedactionsId], true);
                    if (!this.pdfViewerBase.clientSideRendering) {
                        this.contextMenuObj.hideItems([this.redactTextId], true);
                    }
                    this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                    this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
                } else if (this.pdfViewer.selectedItems.annotations.length !== 0 && (this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'HandWrittenSignature' || this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'SignatureText' || this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'SignatureImage' || this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Path')) {
                    this.onOpeningForShape(false, true);
                } else if (this.pdfViewer.selectedItems.annotations.length !== 0 && this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType !== 'Path' && !currentAnnotSettings.isLock && this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType !== 'Link' ) {
                    this.onOpeningForShape(true);
                } else if (this.pdfViewer.selectedItems.annotations.length !== 0 && this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType !== 'Path' && currentAnnotSettings.isLock) {
                    this.hideDefaultContextMenu();
                } else if (this.pdfViewer.selectedItems.formFields.length !== 0 &&
                     this.pdfViewer.selectedItems.formFields[0].formFieldAnnotationType && this.pdfViewer.designerMode) {
                    this.onOpeningForShape(true);
                    if (!isNullOrUndefined(this.pdfViewer.toolbar) &&
                     !isNullOrUndefined(this.pdfViewer.toolbar.formDesignerToolbarModule)) {
                        this.pdfViewer.toolbar.formDesignerToolbarModule.showHideDeleteIcon(true);
                    }
                } else if (this.customMenuItems.length !== 0 && this.pdfViewer.annotation.isShapeCopied &&
                    this.pdfViewer.selectedItems.annotations.length === 0 && this.pdfViewer.annotationModule &&
                    this.pdfViewer.annotationModule.textMarkupAnnotationModule &&
                    !this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation) {
                    this.onOpeningForShape(false);
                } else {
                    let target: any = this.pdfViewerBase.designerModetarget;
                    const annotationModule: any = this.pdfViewer.annotationModule;
                    if (args.event && args.event.target) {
                        target = args.event.target;
                    }
                    if (annotationModule && annotationModule.PdfLinkAnnotationModule &&
                         annotationModule.PdfLinkAnnotationModule.setContextMenuTarget && target) {
                        annotationModule.PdfLinkAnnotationModule.setContextMenuTarget(target as HTMLElement);
                    }
                    if (this.pdfViewer.annotation && this.pdfViewer.annotation.isShapeCopied && ((target).classList.contains('e-pv-text-layer') ||
                        (target).classList.contains('e-pv-text') || (target).classList.contains('e-pv-viewer-container')) && !this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation) {
                        this.onOpeningForShape(false);
                    } else if (this.pdfViewer.formDesigner && this.pdfViewer.formDesigner.isShapeCopied && ((target).classList.contains('e-pv-text-layer') ||
                        (target).classList.contains('e-pv-text'))) {
                        this.onOpeningForShape(false);
                    } else if (this.pdfViewerBase.isCalibrateAnnotationModule() &&
                     this.pdfViewer.annotationModule.measureAnnotationModule.currentAnnotationMode && !currentAnnotSettings) {
                        this.contextMenuObj.hideItems([this.defaultHighlightId, this.defaultUnderlineId,
                            this.defaultStrikethroughId, this.defaultSquigglyId, this.defaultPropertiesId,
                            this.redactTextId, this.applyRedactionsId], true);
                        this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                        this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.remove('e-menu-hide');
                        this.contextMenuObj.enableItems([this.defaultCutId, this.defaultCopyId, this.defaultPasteId,
                            this.defaultDeleteId, this.defaultCommentId], false, true);
                    } else if (annotationModule && annotationModule.textMarkupAnnotationModule &&
                         annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation &&
                         annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation.shapeAnnotationType === 'Redaction' &&
                          !annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation.annotationSettings.isLock) {
                        this.contextMenuObj.hideItems([this.defaultHighlightId, this.defaultUnderlineId, this.defaultStrikethroughId,
                            this.defaultSquigglyId, this.defaultCutId,
                            this.defaultCopyId, this.defaultPasteId, this.defaultScaleratioId, this.redactTextId], true);
                        this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                        this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.remove('e-menu-hide');
                        this.contextMenuObj.showItems([this.defaultDeleteId, this.defaultCommentId, this.defaultPropertiesId,
                            this.applyRedactionsId], true);
                    } else if (annotationModule && annotationModule.textMarkupAnnotationModule &&
                         annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation &&
                          !annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation.annotationSettings.isLock) {
                        this.contextMenuObj.hideItems([this.defaultHighlightId, this.defaultUnderlineId, this.defaultStrikethroughId,
                            this.defaultSquigglyId, this.defaultPropertiesId, this.defaultCutId,
                            this.defaultCopyId, this.defaultPasteId, this.defaultScaleratioId, this.redactTextId,
                            this.applyRedactionsId], true);
                        this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                        this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.remove('e-menu-hide');
                        this.contextMenuObj.showItems([this.defaultDeleteId, this.defaultCommentId], true);
                        this.showLayerItem();
                    } else if (annotationModule && annotationModule.PdfLinkAnnotationModule &&
                         annotationModule.PdfLinkAnnotationModule.hasContextMenuLinkTarget &&
                         annotationModule.PdfLinkAnnotationModule.hasContextMenuLinkTarget()) {
                        if (!isNullOrUndefined(this.pdfViewer.selectedItems) &&
                            !isNullOrUndefined(this.pdfViewer.selectedItems.annotations[0]) &&
                            this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Link') {
                            this.contextMenuObj.hideItems([this.defaultCutId, this.defaultCopyId, this.defaultPasteId,
                                this.defaultHighlightId, this.defaultUnderlineId, this.defaultStrikethroughId,
                                this.defaultSquigglyId, this.defaultScaleratioId, this.defaultCommentId,
                                this.defaultPropertiesId, this.redactTextId, this.applyRedactionsId, this.defaultSelectId], true);
                            this.contextMenuObj.showItems([this.defaultEditId, this.defaultDeleteId], true);
                            this.showLayerItem();
                        } else {
                            this.contextMenuObj.hideItems([this.defaultCutId, this.defaultCopyId, this.defaultPasteId,
                                this.defaultHighlightId, this.defaultUnderlineId, this.defaultStrikethroughId,
                                this.defaultSquigglyId, this.defaultScaleratioId, this.defaultCommentId,
                                this.defaultPropertiesId, this.redactTextId, this.applyRedactionsId], true);
                            this.contextMenuObj.showItems([this.defaultSelectId, this.defaultEditId,
                                this.defaultDeleteId], true);
                        }
                        this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                        this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
                    } else if (this.pdfViewer.selectedItems.annotations.length !== 0 &&
                        this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Link') {
                        this.contextMenuObj.hideItems([this.defaultCutId, this.defaultCopyId, this.defaultPasteId,
                            this.defaultHighlightId, this.defaultUnderlineId, this.defaultStrikethroughId,
                            this.defaultSquigglyId, this.defaultScaleratioId, this.defaultCommentId,
                            this.defaultPropertiesId, this.redactTextId, this.applyRedactionsId, this.defaultSelectId], true);
                        this.contextMenuObj.showItems([this.defaultEditId, this.defaultDeleteId], true);
                        this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                        this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
                        this.showLayerItem();
                    } else if (args.items && args.items.length > 0 && this.pdfViewer.textSelectionModule &&
                        this.pdfViewer.textSelectionModule.isTextSelection && isClickWithinSelectionBounds) {
                        this.contextMenuObj.hideItems([this.defaultCutId, this.defaultPasteId, this.defaultDeleteId,
                            this.defaultScaleratioId, this.defaultCommentId, this.defaultPropertiesId, this.applyRedactionsId], true);
                        this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                        this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
                    } else {
                        args.cancel = true;
                    }
                }
            } else if (this.pdfViewer.textSelectionModule && (this.pdfViewer.contextMenuOption === 'MouseUp')) {
                this.contextMenuObj.hideItems([this.defaultCutId, this.defaultPasteId, this.defaultDeleteId,
                    this.defaultScaleratioId, this.defaultCommentId, this.defaultPropertiesId, this.applyRedactionsId], true);
                this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
            } else {
                this.hideContextItems();
            }
            this.enableCommentPanelItem();
        } else {
            args.cancel = true;
        }
        if (this.pdfViewer.contextMenuSettings.contextMenuAction === 'None' || (this.pdfViewer.contextMenuSettings.contextMenuAction === 'RightClick' && this.pdfViewer.contextMenuOption === 'None') ||
            (this.pdfViewer.contextMenuSettings.contextMenuItems && this.pdfViewer.contextMenuSettings.contextMenuItems.length === 0)) {
            args.cancel = true;
        } else {
            this.contextMenuItems(args);
        }
        if (this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.restrictContextMenu()) {
            args.cancel = true;
        }
        if (this.pdfViewer.disableDefaultContextMenu === true) {
            this.hideDefaultContextMenu();
        }
        this.pdfViewerBase.isTouchDesignerMode = false;
    }
    private contextMenuItems(args: BeforeOpenCloseMenuEventArgs): void {
        if (this.pdfViewer.contextMenuSettings.contextMenuItems &&
            this.pdfViewer.contextMenuSettings.contextMenuItems.length) {
            const hideMenuItems: string[] = [];
            const contextMenuList: MenuItemModel[] = this.contextMenuCollection();
            const ul: HTMLElement = this.contextMenuObj.getRootElement();
            for (let j: number = 0; j < this.pdfViewer.contextMenuSettings.contextMenuItems.length; j++) {
                for (let i: number = 0; i < this.contextMenuList.length; i++) {
                    let menuItem: string = this.contextMenuList[parseInt(i.toString(), 10)].text;
                    switch (menuItem) {
                    case 'Highlight':
                        menuItem = 'Highlight context';
                        break;
                    case 'Underline':
                        menuItem = 'Underline context';
                        break;
                    case 'Strikethrough':
                        menuItem = 'Strikethrough context';
                        break;
                    case 'Squiggly':
                        menuItem = 'Squiggly context';
                        break;
                    case 'Delete':
                        menuItem = 'Delete Context';
                        break;
                    case 'Scale Ratio':
                        menuItem = 'Scale Ratio';
                        break;
                    case 'Comment':
                        this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
                        break;
                    case 'Properties':
                        this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                        break;
                    }
                    const menuName: string = this.contextMenuList[parseInt(i.toString(), 10)].text;
                    if (j === 0 && menuName !== ContextMenuItem[this.pdfViewer.contextMenuSettings.
                        contextMenuItems[parseInt(j.toString(), 10)]]) {
                        hideMenuItems.push(menuName);
                    }
                    if (j > 0 && menuName === ContextMenuItem[this.pdfViewer.contextMenuSettings.
                        contextMenuItems[parseInt(j.toString(), 10)]]) {
                        for (let k: number = 0; k < hideMenuItems.length; k++) {
                            if (hideMenuItems[parseInt(k.toString(), 10)] === menuName) {
                                if (this.pdfViewer.disableContextMenuItems && this.pdfViewer.disableContextMenuItems.length > 0) {
                                    let isDisabled: boolean = false;
                                    for (let l: number = 0; l < this.pdfViewer.disableContextMenuItems.length; l++) {
                                        if (hideMenuItems[parseInt(k.toString(), 10)] ===
                                         ContextMenuItem[this.pdfViewer.disableContextMenuItems[parseInt(l.toString(), 10)]]) {
                                            isDisabled = true;
                                        }
                                    }
                                    if (!isDisabled) {
                                        hideMenuItems.splice(k, 1);
                                    }
                                } else {
                                    hideMenuItems.splice(k, 1);
                                }
                            }
                        }
                    }
                }
            }
            // Also include any items specified via `disableContextMenuItems` so they get hidden
            if (this.pdfViewer.disableContextMenuItems && this.pdfViewer.disableContextMenuItems.length > 0) {
                for (let m: number = 0; m < this.pdfViewer.disableContextMenuItems.length; m++) {
                    const name: string = ContextMenuItem[this.pdfViewer.disableContextMenuItems[parseInt(m.toString(), 10)]];
                    if (!isNullOrUndefined(name) && hideMenuItems.indexOf(name) === -1) {
                        hideMenuItems.push(name);
                    }
                }
            }
            // Hide separators when Comment or Properties are being hidden
            if (hideMenuItems.indexOf('Comment') !== -1) {
                this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
            }
            if (hideMenuItems.indexOf('Properties') !== -1) {
                this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
            }
            const hideLocaleItem: string[] = this.processLocaleContent(hideMenuItems);
            this.contextMenuObj.hideItems(hideLocaleItem);
            if (this.getEnabledItemCount(ul) === 0) {
                args.cancel = true;
            }
        }
    }

    private processLocaleContent(hideMenuItems: string[]): string[] {
        const contextMenuLocaleContent: string[] = [];
        if (hideMenuItems.length > 0) {
            for (let i: number = 0; i < hideMenuItems.length; i++) {
                let menuItem: string = hideMenuItems[parseInt(i.toString(), 10)];
                switch (menuItem) {
                case 'Highlight':
                    menuItem = 'Highlight context';
                    break;
                case 'Underline':
                    menuItem = 'Underline context';
                    break;
                case 'Strikethrough':
                    menuItem = 'Strikethrough context';
                    break;
                case 'Squiggly':
                    menuItem = 'Squiggly context';
                    break;
                case 'TextRedact':
                    menuItem = 'Redact Text';
                    break;
                case 'Delete':
                    menuItem = 'Delete Context';
                    break;
                case 'ScaleRatio':
                    menuItem = 'Scale Ratio';
                    break;
                }
                contextMenuLocaleContent.push(this.pdfViewer.localeObj.getConstant(menuItem));
            }
        }
        return contextMenuLocaleContent;
    }

    private contextMenuCollection(): MenuItemModel[] {
        return this.contextMenuList = [{ text: 'Cut' }, { text: 'Copy' }, { text: 'Highlight' }, { text: 'Underline' }, { text: 'Strikethrough' },
            { text: 'Squiggly' }, { text: 'TextRedact' }, { text: 'Paste' }, { text: 'Delete' }, { text: 'ScaleRatio' }, { text: 'Comment' }, { text: 'Properties' }];
    }
    private getEnabledItemCount(ul: HTMLElement): number {
        let enabledItemCount: number = this.copyContextMenu.length;
        const liCollection: HTMLCollection = ul.children;
        for (let i: number = 0; i < liCollection.length; i++) {
            const li: any = liCollection[parseInt(i.toString(), 10)];
            if (li.classList.contains('e-menu-hide') || li.classList.contains('e-disabled')) {
                enabledItemCount = enabledItemCount - 1;
            }
        }
        return enabledItemCount;
    }

    private hideContextItems(): void {
        if (this.pdfViewer.selectedItems.annotations.length === 0) {
            this.contextMenuObj.hideItems([this.defaultCutId, this.defaultPasteId, this.defaultDeleteId,
                this.defaultScaleratioId, this.defaultPropertiesId], true);
            this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
        }
    }

    private enableCommentPanelItem(): void {
        if (this.pdfViewer.enableCommentPanel) {
            this.contextMenuObj.enableItems([this.defaultCommentId], true, true);
        } else {
            this.contextMenuObj.enableItems([this.defaultCommentId], false, true);
        }
        if (this.pdfViewer.selectedItems.formFields.length !== 0) {
            this.contextMenuObj.enableItems([this.defaultCommentId], false, true);
        }
    }

    private onOpeningForShape(isProp: boolean, isSignature?: boolean): void {
        if (this.pdfViewer.annotation && this.pdfViewer.annotation.isShapeCopied && this.pdfViewer.readOnlySettings &&
            !this.pdfViewer.readOnlySettings.annotations) {
            this.contextMenuObj.enableItems([this.defaultPasteId], true, true);
        } else if (this.pdfViewer.formDesigner && this.pdfViewer.formDesigner.isShapeCopied) {
            this.contextMenuObj.enableItems([this.defaultPasteId], true, true);
        } else {
            this.contextMenuObj.enableItems([this.defaultPasteId], false, true);
        }
        this.contextMenuObj.hideItems([this.defaultHighlightId, this.defaultUnderlineId, this.defaultStrikethroughId,
            this.defaultSquigglyId, this.defaultScaleratioId, this.redactTextId, this.applyRedactionsId], true);
        if (isProp) {
            if (this.pdfViewer.selectedItems.annotations.length !== 0 && (this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Distance' || this.pdfViewer.selectedItems.annotations[0].measureType === 'Perimeter' ||
                this.pdfViewer.selectedItems.annotations[0].subject === 'Perimeter calculation')) {
                this.contextMenuObj.showItems([this.defaultPropertiesId, this.defaultScaleratioId], true);
                this.showLayerItem();
            } else if (this.pdfViewer.selectedItems.annotations.length !== 0 && ((this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Polygon' && this.pdfViewer.selectedItems.annotations[0].measureType !== '') ||
                this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Radius')) {
                this.contextMenuObj.showItems([this.defaultScaleratioId], true);
                this.contextMenuObj.hideItems([this.defaultPropertiesId], true);
                this.showLayerItem();
            } else if (this.pdfViewer.selectedItems.annotations.length !== 0 &&
                (this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Redaction' ||
                    this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Line' ||
                    this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'LineWidthArrowHead' ||
                    this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Polyline')) {
                this.contextMenuObj.showItems([this.defaultPropertiesId], true);
                this.showLayerItem();
                if (this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Redaction') {
                    this.contextMenuObj.showItems([this.applyRedactionsId], true);
                }
            } else if (this.pdfViewer.selectedItems.formFields.length !== 0 &&
                this.pdfViewer.selectedItems.formFields[0].formFieldAnnotationType) {
                this.contextMenuObj.hideItems([this.defaultCommentId], true);
                this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                this.contextMenuObj.showItems([this.defaultPropertiesId], true);
            }
            else if (isNullOrUndefined(isSignature) && this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'Image' && !this.pdfViewer.selectedItems.annotations[0].id.startsWith('stamp')) {
                this.contextMenuObj.hideItems([this.defaultPropertiesId, this.defaultCommentId, this.defaultCutId, this.defaultDeleteId,
                    this.defaultCopyId, this.defaultPasteId], true);
                this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
            }
            else {
                this.showLayerItem();
                this.contextMenuObj.hideItems([this.defaultPropertiesId], true);
                this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
            }
        } else if (isSignature) {
            if ((this.pdfViewer.selectedItems.annotations[0].annotName === 'SignatureField' || this.pdfViewer.selectedItems.annotations[0].annotName === 'InitialField' || this.pdfViewer.selectedItems.annotations[0].annotName === 'SignatureText')) {
                this.contextMenuObj.hideItems([this.defaultPropertiesId, this.defaultCommentId, this.defaultCutId,
                    this.defaultCopyId, this.defaultPasteId], true);
                this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
            }
            else {
                this.contextMenuObj.hideItems([this.defaultPropertiesId, this.defaultCommentId], true);
                this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
                this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
            }
        } else {
            this.contextMenuObj.hideItems([this.defaultCutId, this.defaultCopyId, this.defaultDeleteId,
                this.defaultPropertiesId, this.defaultCommentId], true);
            this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
            this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
        }
    }
    public OnItemSelected(selectedMenu: string): void {
        this.pdfViewerBase.OnItemSelected(selectedMenu);
    }
    private onMenuItemSelect(args: MenuEventArgs): void {
        if (args.item.id === this.defaultNoLayerId || this.isLayerMenuItem(args.item.id)) {
            this.assignLayerToSelectedAnnotation(args.item.id);
            return;
        }
        const foundItem: string = this.filteredCustomItemsIds.find((item: any) => item === args.item.id);
        const matchingItemId: string = isNullOrUndefined(foundItem) ? undefined : foundItem.toString();
        if (matchingItemId) {
            this.pdfViewer.firecustomContextMenuSelect(matchingItemId);
        } else {
            this.pdfViewerBase.OnItemSelected(args.item.text);
        }
    }

    /**
     * Checks whether the given menu item id belongs to the layer submenu.
     *
     * @param {string} itemId - The id of the menu item.
     *
     * @private
     * @returns {boolean} True when the item is a layer item.
     */
    private isLayerMenuItem(itemId: string): boolean {
        if (isNullOrUndefined(itemId) || itemId === this.defaultNoLayerId) {
            return false;
        }
        if (isNullOrUndefined(this.pdfViewer.layerViewModule)) {
            return false;
        }
        return this.findLayerById(this.pdfViewer.layerViewModule.layerCollection, itemId) !== null;
    }

    /**
     * Finds a layer by its identifier.
     *
     * @param {LayerNode[]} layers - Nodes to search.
     * @param {string} layerId - Layer identifier.
     * @returns {Layer | null} The matching layer; otherwise, null.
     * @private
     */
    private findLayerById(layers: LayerNode[], layerId: string): Layer | null {
        if (isNullOrUndefined(layers) || isNullOrUndefined(layerId)) {
            return null;
        }
        for (const node of layers) {
            if (isNullOrUndefined(node)) {
                continue;
            }
            if (node instanceof Layer) {
                if (node.layerId === layerId) {
                    return node;
                }
            } else {
                const child: Layer | null = this.findLayerById(node.layers, layerId);
                if (!isNullOrUndefined(child)) {
                    return child;
                }
            }
        }
        return null;
    }

    /**
     * Returns the annotation that the Layers option applies to.
     *
     * @private
     * @returns {PdfAnnotationBaseModel | AnnotationsInternal | null} The selected annotation; null when nothing is selected.
     */
    private getLayerTargetAnnotation(): PdfAnnotationBaseModel | AnnotationsInternal | null {
        const annotationModule: Annotation = this.pdfViewer.annotationModule;
        if (!isNullOrUndefined(annotationModule) &&
            !isNullOrUndefined(annotationModule.textMarkupAnnotationModule) &&
            !isNullOrUndefined(annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation)) {
            return annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation;
        }
        const annotations: PdfAnnotationBaseModel[] = this.pdfViewer.selectedItems ?
            this.pdfViewer.selectedItems.annotations : [];
        if (isNullOrUndefined(annotations) || annotations.length === 0) {
            return null;
        }
        return annotations[0];
    }

    /**
     * Assigns the selected layer to the selected annotation and stores it in the
     * annotation collection, so the assignment is written to the document when it
     * is saved. The No Layer item removes the layer from the annotation.
     *
     * @param {string} layerId - The identifier of the layer to assign.
     *
     * @private
     * @returns {void}
     */
    private assignLayerToSelectedAnnotation(layerId: string): void {
        if (isNullOrUndefined(this.pdfViewer.layerViewModule)) {
            return;
        }
        const annotation: PdfAnnotationBaseModel | AnnotationsInternal = this.getLayerTargetAnnotation();
        if (isNullOrUndefined(annotation)) {
            return;
        }
        if (!isNullOrUndefined(annotation.annotationSettings) && (annotation.annotationSettings as AnnotationSettingsModel).isLock) {
            return;
        }
        const isNoLayer: boolean = layerId === this.defaultNoLayerId;
        const newLayerId: string = isNoLayer ? '' : layerId;
        const layer: Layer = isNoLayer ? null :
            this.findLayerById(this.pdfViewer.layerViewModule.layerCollection, layerId);
        if (!isNoLayer && isNullOrUndefined(layer)) {
            return;
        }
        (annotation as PdfAnnotationBaseModel).layer = newLayerId;
        this.updateAnnotationLayerInCollection(annotation, newLayerId);
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        this.pdfViewer.layerViewModule.applyLayerVisibility();
    }

    /**
     * Updates the layer of the annotation in the stored annotation collection.
     * @param {PdfAnnotationBaseModel | AnnotationsInternal} annotation - The selected annotation.
     * @param {string} layerId - The identifier of the layer to assign.
     * @returns {void}
     */
    private updateAnnotationLayerInCollection(annotation: PdfAnnotationBaseModel | AnnotationsInternal, layerId: string): void {
        const annotName: string = annotation.annotationId || annotation.annotName;
        let editAnnot: IAnnotationItem = null;
        this.pdfViewer.annotations.forEach((item: IAnnotationItem) => {
            if (!isNullOrUndefined(item) && (item.annotationId === annotName || item.annotName === annotName)) {
                item.layer = layerId;
                editAnnot = item;
            }
        });
        if (!isNullOrUndefined(editAnnot)) {
            this.pdfViewer.annotation.editAnnotation(editAnnot);
        }
    }

    /**
     * Rebuilds the submenu of the Layers option with the current layer
     * collection of the layer view module.
     *
     * The items of the context menu are rebound, because the menu renders its
     * items from the bound collection and a change of a single item model is     * not reflected in the already rendered menu.
     *
     * @private
     * @returns {void}
     */
    private updateLayerSubmenuItems(): void {
        const layerMenu: MenuItemModel = this.contextMenuObj.items.find(
            (item: MenuItemModel) => item.id === this.defaultLayerId
        );
        if (isNullOrUndefined(layerMenu)) {
            return;
        }
        const layerItems: MenuItemModel[] = [];
        const selectedLayerId: string = this.getSelectedAnnotationLayerId();
        const isNoLayerSelected: boolean = selectedLayerId === '';
        layerItems.push({
            text: this.pdfViewer.localeObj.getConstant('No Layer'),
            id: this.defaultNoLayerId,
            iconCss: isNoLayerSelected ? this.selectedLayerIconCss : undefined
        });
        this.addLayerMenuItems(
            this.pdfViewer.layerViewModule ? this.pdfViewer.layerViewModule.layerCollection : null,
            layerItems, selectedLayerId
        );
        layerMenu.items = layerItems;
        this.updateSelectedLayerIndicator();
    }

    /**
     * Marks the layer item of the assigned layer with the selected icon and the
     * checked state, so the current layer of the annotation is visible.
     *
     * @private
     * @returns {void}
     */
    private updateSelectedLayerIndicator(): void {
        const selectedLayerId: string = this.getSelectedAnnotationLayerId();
        const iconCss: string = this.selectedLayerIconCss;
        if (isNullOrUndefined(iconCss) || iconCss === '') {
            return;
        }
        const rootElement: HTMLElement = this.contextMenuObj.getRootElement();
        if (isNullOrUndefined(rootElement)) {
            return;
        }
        const layerItems: NodeListOf<Element> = rootElement.querySelectorAll('li.e-list-item');
        for (let i: number = 0; i < layerItems.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const item: HTMLElement = layerItems[i] as HTMLElement;
            const itemId: string = item.getAttribute('data-id') || item.id || '';
            const iconElement: HTMLElement = item.querySelector('.e-menu-icon') as HTMLElement;
            if (isNullOrUndefined(iconElement)) {
                continue;
            }
            const isSelected: boolean = itemId === this.defaultNoLayerId ?
                selectedLayerId === '' : (selectedLayerId !== '' && itemId === selectedLayerId);
            iconElement.classList.remove('e-icons', 'e-check', 'e-pv-layer-selected-icon');
            iconElement.setAttribute('aria-hidden', 'true');
            if (isSelected) {
                iconElement.classList.add(...iconCss.split(' '));
                iconElement.setAttribute('aria-checked', 'true');
            } else {
                iconElement.removeAttribute('aria-checked');
            }
        }
    }

    /**
     * Adds the layers of the layer tree as items of the context menu.
     *
     * @param {LayerNode[]} layers - Nodes to walk.
     * @param {MenuItemModel[]} items - Accumulator of menu items.
     * @param {string} selectedLayerId - Identifier of the layer
     * @returns {void}
     */
    private addLayerMenuItems(layers: LayerNode[], items: MenuItemModel[], selectedLayerId: string): void {
        if (isNullOrUndefined(layers)) {
            return;
        }
        for (const node of layers) {
            if (isNullOrUndefined(node)) {
                continue;
            }
            if (node instanceof Layer) {
                const isSelected: boolean = !isNullOrUndefined(selectedLayerId) &&
                    selectedLayerId !== '' && node.layerId === selectedLayerId;
                items.push({
                    text: node.name,
                    id: node.layerId,
                    iconCss: isSelected ? this.selectedLayerIconCss : undefined
                });
                continue;
            }
            if (node.layers && node.layers.length > 0) {
                this.addLayerMenuItems(node.layers, items, selectedLayerId);
            }
        }
    }

    private getSelectedAnnotationLayerId(): string {
        const annotation: PdfAnnotationBaseModel | AnnotationsInternal = this.getLayerTargetAnnotation();
        if (isNullOrUndefined(annotation)) {
            return '';
        }
        const layerValue: string = (annotation as PdfAnnotationBaseModel).layer;
        if (isNullOrUndefined(layerValue)) {
            return '';
        }
        return layerValue;
    }

    /**
     * Shows the Layers option of the context menu.
     *
     * @private
     * @returns {void}
     */
    private showLayerItem(): void {
        if (this.pdfViewerBase.clientSideRendering && (!Browser.isDevice || this.pdfViewer.enableDesktopMode)) {
            if (!this.isLayerItemAvailable()) {
                return;
            }
            if (isNullOrUndefined(this.pdfViewer.layerViewModule)) {
                this.contextMenuObj.hideItems([this.defaultLayerId], true);
                return;
            }
            const isLocked: boolean = this.pdfViewer.selectedItems.annotations.length !== 0 &&
                !isNullOrUndefined(this.pdfViewer.selectedItems.annotations[0]) &&
                this.pdfViewer.selectedItems.annotations[0].isLock;
            this.contextMenuObj.showItems([this.defaultLayerId], true);
            this.updateLayerSubmenuItems();
            this.contextMenuObj.enableItems([this.defaultLayerId], !isLocked, true);
        }
    }

    private isLayerItemAvailable(): boolean {
        return this.copyContextMenu.some((item: MenuItemModel) => item.id === this.defaultLayerId);
    }

    /**
     * Adds the scroll rule of the layer submenu to the document.
     *
     * @private
     * @returns {void}
     */
    private addLayerSubmenuScrollStyle(): void {
        if (document.getElementById(this.layerSubmenuStyleId)) {
            return;
        }
        const styleElement: HTMLStyleElement = document.createElement('style');
        styleElement.id = this.layerSubmenuStyleId;
        styleElement.textContent = `
            ul.e-ul:has(#${this.defaultNoLayerId}) {
                max-height: 240px;
                overflow-y: auto;
                overflow-x: hidden;
            }
        `;
        document.head.appendChild(styleElement);
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        if (this.contextMenuObj) {
            this.previousAction = '';
            this.contextMenuObj.destroy();
            this.contextMenuObj = null;
        }
        this.contextMenuElement = null;
        this.copyContextMenu = null;
        this.contextMenuList = null;
        this.customMenuItems = null;
        this.defaultLength = null;
        this.filteredCustomItemsIds = null;
        this.mainCustomItemsIds = null;
        this.defaultContextMenuItems = null;
        this.defaultCopyId = null;
        this.defaultCutId = null;
        this.defaultPasteId = null;
        this.defaultDeleteId = null;
        this.defaultCommentId = null;
        this.defaultUnderlineId = null;
        this.defaultHighlightId = null;
        this.redactTextId = null;
        this.defaultStrikethroughId = null;
        this.defaultScaleratioId = null;
        this.defaultPropertiesId = null;
        this.copyShowCustomContextMenuBottom = null;
        this.currentTarget = null;
        this.pdfViewer = null;
        this.pdfViewerBase = null;
        this.defaultLayerId = null;
        const styleElement: HTMLElement = document.getElementById(this.layerSubmenuStyleId);
        if (!isNullOrUndefined(styleElement) && !isNullOrUndefined(styleElement.parentElement)) {
            styleElement.parentElement.removeChild(styleElement);
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public close(): void {
        this.contextMenuObj.close();
    }
    /**
     * open the context menu.
     *
     * @param {number} top - The top.
     * @param {number} left - The left.
     * @param {HTMLElement} target - The target.
     * @returns {void}
     */
    public open(top: number, left: number, target: HTMLElement): void {
        this.contextMenuObj.open(top, left, target);
    }

    private addCustomContextMenuItems(): void {
        const idSet: Set<unknown> = new Set();
        this.customMenuItems = this.customMenuItems.reverse().filter((item: any) => !idSet.has(item.id) && idSet.add(item.id)).reverse();
        const length: number = this.customMenuItems.length;
        if (length > 0) {
            if (this.pdfViewer.showCustomContextMenuBottom === true) {
                for (let i: number = 0; i < length; i++) {
                    this.copyContextMenu.push(this.customMenuItems[parseInt(i.toString(), 10)]);
                }
            } else {
                for (let i: number = length - 1; i >= 0; i--) {
                    this.copyContextMenu.unshift(this.customMenuItems[parseInt(i.toString(), 10)]);
                }
            }
            this.contextMenuObj.items = this.copyContextMenu;
            this.contextMenuObj.dataBind();
        }
        this.copyShowCustomContextMenuBottom = this.pdfViewer.showCustomContextMenuBottom;
    }

    private hideDefaultContextMenu(): void {
        this.contextMenuObj.hideItems(this.defaultContextMenuItems);
        this.pdfViewerBase.getElement('_context_menu_separator').classList.add('e-menu-hide');
        this.pdfViewerBase.getElement('_context_menu_comment_separator').classList.add('e-menu-hide');
    }
}
