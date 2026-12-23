import { Component, createElement, DomElements, isBlazor, isNullOrUndefined } from '@syncfusion/ej2-base';
import { ClickEventArgs } from '@syncfusion/ej2-buttons';
import { MenuEventArgs, Toolbar as Tool, ItemAlign, ItemType, ItemModel as IToolItem } from '@syncfusion/ej2-navigations';
import { PdfFormFieldBase, PdfFormFieldBaseModel, PdfViewer, PdfViewerBase, Toolbar } from '../index';
import { DropDownButton, ItemModel, DropDownButtonModel } from '@syncfusion/ej2-splitbuttons';

/**
 * @hidden
 */
export class FormDesignerToolbar {
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;
    /**
     * @private
     */
    public primaryToolbar: Toolbar;
    public toolbarElement: HTMLElement;
    private textboxItem: HTMLElement;
    private passwordItem: HTMLElement;
    private checkboxItem: HTMLElement;
    private radioButtonItem: HTMLElement;
    private dropdownItem: HTMLElement;
    private listboxItem: HTMLElement;
    private buttonItem: HTMLElement;
    private signatureItem: HTMLElement;
    private dateTimeItem: HTMLElement;
    private barcodeItem: HTMLElement;
    private deleteItem: HTMLElement;
    private closeItem: HTMLElement;
    /**
     * @private
     */
    public toolbar: Tool;

    /**
     * @private
     */
    public isToolbarHidden: boolean = false;
    private isTextboxBtnVisible: boolean = true;
    private isPasswordBtnVisible: boolean = true;
    private isCheckboxBtnVisible: boolean = true;
    private isRadiobuttonBtnVisible: boolean = true;
    private isDropdownBtnVisible: boolean = true;
    private isListboxBtnVisible: boolean = true;
    private isButtonBtnVisible: boolean = true;
    private isSignatureBtnVisible: boolean = true;
    private isDateTimeBtnVisible: boolean = true;
    private isBarcodeBtnVisible: boolean = true;
    private isDeleteBtnVisible: boolean = true;
    private toolbarBorderHeight: number = 1;
    /**
     * @private
     */
    public handWrittenSignatureItem: HTMLElement;
    constructor(viewer: PdfViewer, viewerBase: PdfViewerBase, toolbar: Toolbar) {
        this.pdfViewer = viewer;
        this.pdfViewerBase = viewerBase;
        this.primaryToolbar = toolbar;
    }

    public initializeFormDesignerToolbar(): void {
        this.toolbarElement = createElement('div', { id: this.pdfViewer.element.id + '_formdesigner_toolbar', className: 'e-pv-formdesigner-toolbar' });
        if (this.pdfViewer.isInsertBefore) {
            let toolbarContainer: HTMLElement;
            toolbarContainer = document.getElementById(this.pdfViewer.element.id + '_redaction_toolbar') as HTMLElement;
            if (isNullOrUndefined(toolbarContainer)) {
                toolbarContainer = document.getElementById(this.pdfViewer.element.id + '_annotation_toolbar') as HTMLElement;
                if (isNullOrUndefined(toolbarContainer)) {
                    toolbarContainer = document.getElementById(this.pdfViewer.element.id + 'toolbarContainer') as HTMLElement;
                }
            }
            if (toolbarContainer && toolbarContainer.parentNode === this.pdfViewerBase.viewerMainContainer) {
                this.pdfViewerBase.viewerMainContainer.insertBefore(this.toolbarElement, toolbarContainer.nextSibling);
            }
        } else {
            this.pdfViewerBase.viewerMainContainer.appendChild(this.toolbarElement);
        }
        this.toolbar = new Tool({
            width: '', height: '', overflowMode: 'Popup',
            items: this.createToolbarItems(), clicked: this.onToolbarClicked.bind(this)
        });
        //this.toolbar.isStringTemplate = true;
        if (this.pdfViewer.enableRtl) {
            this.toolbar.enableRtl = true;
        }
        this.toolbar.appendTo(this.toolbarElement);
        this.afterToolbarCreation();
        this.createSignContainer();
        this.applyFormDesignerToolbarSettings();
        //this.updateToolbarItems();
        this.showFormDesignerToolbar(null, true);
    }

    /**
     * @private
     * @returns {void}
     */
    public resetFormDesignerToolbar(): void {
        if (!this.toolbarElement) {
            return;
        }
        if (this.pdfViewer.isFormDesignerToolbarVisible && this.pdfViewer.enableFormDesignerToolbar &&
            !(this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.formFields)) {
            this.pdfViewer.designerMode = true;
            this.pdfViewer.formDesignerModule.setMode('designer');
            this.adjustViewer(false);
            this.toolbarElement.style.display = '';
            this.isToolbarHidden = false;
            this.adjustViewer(true);
            this.primaryToolbar.selectItem(this.primaryToolbar.formDesignerItem);
            this.pdfViewer.isFormDesignerToolbarVisible = true;
        }
        else {
            this.toolbarElement.style.display = 'none';
            this.isToolbarHidden = true;
            if (!this.pdfViewer.isAnnotationToolbarVisible && !this.pdfViewer.isRedactionToolbarVisible) {
                this.adjustViewer(true);
            }
            this.primaryToolbar.deSelectItem(this.primaryToolbar.formDesignerItem);
            this.pdfViewer.isFormDesignerToolbarVisible = false;
        }
    }
    /**
     * @param {HTMLElement} element - It describes about the element value
     * @param {boolean} isInitialLoading - It describes about the isInitialLoading boolean value
     * @private
     * @returns {void}
     */
    public showFormDesignerToolbar(element?: HTMLElement, isInitialLoading?: boolean): void {
        if (!this.toolbarElement) {
            return;
        }
        if (!this.isToolbarHidden || (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.formFields)) {
            if (element) {
                this.primaryToolbar.deSelectItem(element);
            } else {
                if (this.pdfViewer.enableToolbar) {
                    this.primaryToolbar.deSelectItem(this.primaryToolbar.formDesignerItem);
                }
            }
            this.adjustViewer(false);
            //this.deselectAllItems();
            if (this.pdfViewer.formFieldCollection) {
                const filteredFields: PdfFormFieldBaseModel[] = this.pdfViewer.formFieldCollection.filter(
                    (field: PdfFormFieldBaseModel) => {
                        return field.formFieldAnnotationType === 'Textbox' && field.isMultiline;
                    });
                filteredFields.forEach((field: PdfFormFieldBaseModel) => {
                    const resize: HTMLElement = document.getElementById(field.id);
                    if (resize) {
                        (resize as HTMLElement).style.pointerEvents = 'none';
                        (resize as HTMLElement).style.resize = 'none';
                    }
                });
            }
            this.toolbarElement.style.display = 'none';
            if (!isNullOrUndefined(this.pdfViewer.formDesignerModule)) {
                this.pdfViewer.formDesignerModule.setMode('edit');
            }
            if (!isInitialLoading) {
                this.pdfViewer.designerMode = false;
                this.pdfViewer.isFormDesignerToolbarVisible = false;
            }
        } else {
            const toolBarInitialStatus: string = this.toolbarElement.style.display;
            this.toolbarElement.style.display = 'block';
            this.pdfViewer.designerMode = true;
            if (!isNullOrUndefined(this.pdfViewer.formDesignerModule)) {
                this.pdfViewer.formDesignerModule.setMode('edit');
            }
            if (!isInitialLoading) {
                this.pdfViewer.isFormDesignerToolbarVisible = true;
            }
            if (element) {
                this.primaryToolbar.selectItem(element);
            } else {
                if (this.pdfViewer.enableToolbar) {
                    this.primaryToolbar.selectItem(this.primaryToolbar.formDesignerItem);
                }
            }
            if (toolBarInitialStatus === 'none') {
                this.adjustViewer(true);
            }
            if (this.pdfViewer.formFieldCollection) {
                const filteredFields: PdfFormFieldBaseModel[] = this.pdfViewer.formFieldCollection.filter(
                    (field: PdfFormFieldBaseModel) => {
                        return field.formFieldAnnotationType === 'Textbox' && field.isMultiline;
                    });
                filteredFields.forEach((field: PdfFormFieldBaseModel) => {
                    const resize: HTMLElement = document.getElementById(field.id);
                    if (resize) {
                        (resize as HTMLElement).style.pointerEvents = 'auto';
                        (resize as HTMLElement).style.resize = 'auto';
                    }
                });
            }
        }
        if (this.pdfViewer.magnification && this.pdfViewer.magnification.fitType === 'fitToPage') {
            this.pdfViewer.magnification.fitToPage();
        }
        //this.enableAnnotationAddTools(true);
        this.isToolbarHidden = !this.isToolbarHidden;
    }

    /**
     * @param {boolean} isAdjust - It describes about the isAdjust boolean value
     * @private
     * @returns {void}
     */
    public adjustViewer(isAdjust: boolean): void {
        let splitterElement: HTMLElement;
        let toolbarContainer: HTMLElement;
        let formDesignerToolbarHeight: number;
        if (isBlazor()) {
            splitterElement = this.pdfViewer.element.querySelector('.e-pv-sidebar-toolbar-splitter');
            toolbarContainer = this.pdfViewer.element.querySelector('.e-pv-toolbar');
            const formDesignerToolbarContainer: HTMLElement = this.pdfViewer.element.querySelector('.e-pv-formDesigner-toolbar');
            formDesignerToolbarHeight = this.getToolbarHeight(formDesignerToolbarContainer);
        } else {
            splitterElement = this.pdfViewerBase.getElement('_sideBarToolbarSplitter');
            toolbarContainer = this.pdfViewerBase.getElement('_toolbarContainer');
            formDesignerToolbarHeight = this.getToolbarHeight(this.toolbarElement);
        }
        let toolbarHeight: number = this.getToolbarHeight(toolbarContainer);
        const sideBarToolbar: HTMLElement = this.pdfViewerBase.navigationPane.sideBarToolbar;
        const sideBarContentContainer: HTMLElement = this.pdfViewerBase.navigationPane.sideBarContentContainer;
        const commentsContainer: HTMLElement = this.pdfViewerBase.navigationPane.commentPanelContainer;
        const commentPanelResizer: HTMLElement = this.pdfViewerBase.navigationPane.commentPanelResizer;
        let newToolbarHeight: string = '';
        if (isAdjust) {
            if (this.pdfViewer.enableToolbar) {
                sideBarToolbar.style.top = (toolbarHeight + formDesignerToolbarHeight) + 'px';
                sideBarContentContainer.style.top = (toolbarHeight + formDesignerToolbarHeight) + 'px';
                splitterElement.style.top = (toolbarHeight + formDesignerToolbarHeight) + 'px';
                commentsContainer.style.top = (toolbarHeight + formDesignerToolbarHeight) + 'px';
                commentPanelResizer.style.top = (toolbarHeight + formDesignerToolbarHeight) + 'px';
            } else {
                sideBarToolbar.style.top = (formDesignerToolbarHeight) + 'px';
                sideBarContentContainer.style.top = (formDesignerToolbarHeight) + 'px';
                splitterElement.style.top = (formDesignerToolbarHeight) + 'px';
                commentsContainer.style.top = (formDesignerToolbarHeight) + 'px';
                commentPanelResizer.style.top = (toolbarHeight + formDesignerToolbarHeight) + 'px';
            }
            if (!this.pdfViewer.enableToolbar) {
                toolbarHeight = 0;
            }
            this.pdfViewerBase.viewerContainer.style.height = this.updateViewerHeight(this.getElementHeight(this.pdfViewerBase.viewerContainer), (formDesignerToolbarHeight + toolbarHeight)) + 'px';
            newToolbarHeight = this.getNavigationToolbarHeight(formDesignerToolbarHeight + toolbarHeight);
            sideBarToolbar.style.height = newToolbarHeight;
            splitterElement.style.height = newToolbarHeight;
            commentPanelResizer.style.height = newToolbarHeight;
            sideBarContentContainer.style.height = newToolbarHeight;
        } else {
            if (this.pdfViewer.enableToolbar) {
                sideBarToolbar.style.top = toolbarHeight + 'px';
                sideBarContentContainer.style.top = toolbarHeight + 'px';
                splitterElement.style.top = toolbarHeight + 'px';
                commentsContainer.style.top = toolbarHeight + 'px';
                commentPanelResizer.style.top = toolbarHeight + 'px';
            } else {
                sideBarToolbar.style.top = 1 + 'px';
                sideBarToolbar.style.height = '100%';
                sideBarContentContainer.style.top = 1 + 'px';
                sideBarContentContainer.style.height = '100%';
                splitterElement.style.top = 1 + 'px';
                splitterElement.style.height = '100%';
                commentsContainer.style.top = 1 + 'px';
                commentsContainer.style.height = '100%';
                commentPanelResizer.style.top = 1 + 'px';
                commentPanelResizer.style.height = '100%';
            }
            if (!this.pdfViewer.enableToolbar) {
                toolbarHeight = 0;
            }
            this.pdfViewerBase.viewerContainer.style.height = this.updateViewerHeight(this.getElementHeight(this.pdfViewerBase.viewerContainer), formDesignerToolbarHeight) + 'px';
            newToolbarHeight = this.getNavigationToolbarHeight(toolbarHeight);
            sideBarToolbar.style.height = newToolbarHeight;
            splitterElement.style.height = newToolbarHeight;
            commentPanelResizer.style.height = newToolbarHeight;
            sideBarContentContainer.style.height = newToolbarHeight;
            if (this.pdfViewerBase.viewerContainer.style.height === '0px') {
                this.pdfViewerBase.viewerContainer.style.height = (parseInt(this.pdfViewer.element.style.height, 10) - parseInt(sideBarToolbar.style.top, 10)) + 'px';
            }
        }
    }

    private getElementHeight(element: HTMLElement): number {
        try {
            return element.getBoundingClientRect().height;
        } catch (error) {
            return 0;
        }
    }

    private updateViewerHeight(viewerHeight: number, toolbarHeight: number): number {
        return this.getElementHeight(this.pdfViewer.element) - toolbarHeight;
    }

    private resetViewerHeight(viewerHeight: number, toolbarHeight: number): number {
        return viewerHeight + toolbarHeight;
    }

    private getNavigationToolbarHeight(toolbarHeight: number): string {
        const height: number = this.pdfViewer.element.getBoundingClientRect().height;
        return (height !== 0) ? height - toolbarHeight + 'px' : '';
    }

    private updateContentContainerHeight(isAdjust: boolean, isBlazor?: boolean): void {
        let formDesignerToolbarHeight: number;
        if (isBlazor) {
            const formDesignerToolbarContainer: HTMLElement = this.pdfViewer.element.querySelector('.e-pv-formDesigner-toolbar');
            formDesignerToolbarHeight = this.getToolbarHeight(formDesignerToolbarContainer);
        } else {
            formDesignerToolbarHeight = this.getToolbarHeight(this.toolbarElement);
        }
        const sideBarClientRect: DOMRect = this.pdfViewerBase.navigationPane.sideBarContentContainer.getBoundingClientRect() as DOMRect;
        if (sideBarClientRect.height !== 0) {
            if (isAdjust) {
                this.pdfViewerBase.navigationPane.sideBarContentContainer.style.height = sideBarClientRect.height - formDesignerToolbarHeight + 'px';
            } else {
                this.pdfViewerBase.navigationPane.sideBarContentContainer.style.height = sideBarClientRect.height + formDesignerToolbarHeight + 'px';
            }
        }
    }

    private getToolbarHeight(element: HTMLElement): number {
        let toolbarHeight: number = element.getBoundingClientRect().height;
        if (toolbarHeight === 0 && element === this.pdfViewerBase.getElement('_toolbarContainer')) {
            // getComputedStyle gets the value from style and toolbar border height is added to it.
            toolbarHeight = parseFloat(window.getComputedStyle(element)['height']) + this.toolbarBorderHeight;
        }
        return toolbarHeight;
    }

    private createToolbarItems(): IItemModel[] {
        const signTemplate: string = this.getTemplate('button', '_formfield_signature', 'e-pv-annotation-handwritten-container');
        const items: IItemModel[] = [];
        items.push({ prefixIcon: 'e-pv-textbox-icon e-pv-icon', className: 'e-pv-annotation-shapes-container', id: this.pdfViewer.element.id + '_formdesigner_textbox', align: 'Left', attr: {'tabindex': 0, 'data-tabindex': 0} });
        items.push({ prefixIcon: 'e-pv-password-icon e-pv-icon', className: 'e-pv-annotation-shapes-container', id: this.pdfViewer.element.id + '_formdesigner_passwordfield', align: 'Left', attr: {'tabindex': 0, 'data-tabindex': 0} });
        items.push({ prefixIcon: 'e-pv-checkbox-icon e-pv-icon', className: 'e-pv-annotation-shapes-container', id: this.pdfViewer.element.id + '_formdesigner_checkbox', align: 'Left', attr: {'tabindex': 0, 'data-tabindex': 0} });
        items.push({ prefixIcon: 'e-pv-radiobutton-icon e-pv-icon', className: 'e-pv-annotation-shapes-container', id: this.pdfViewer.element.id + '_formdesigner_radiobutton', align: 'Left', attr: {'tabindex': 0, 'data-tabindex': 0} });
        items.push({ prefixIcon: 'e-pv-dropdown-icon e-pv-icon', className: 'e-pv-annotation-shapes-container', id: this.pdfViewer.element.id + '_formdesigner_dropdown', align: 'Left', attr: {'tabindex': 0, 'data-tabindex': 0} });
        items.push({ prefixIcon: 'e-pv-listbox-icon e-pv-icon', className: 'e-pv-annotation-shapes-container', id: this.pdfViewer.element.id + '_formdesigner_listbox', align: 'Left', attr: {'tabindex': 0, 'data-tabindex': 0} });
        items.push({ prefixIcon: 'e-pv-datetime-icon e-pv-icon', className: 'e-pv-annotation-shapes-container', id: this.pdfViewer.element.id + '_formdesigner_datetime', align: 'Left', attr: { 'tabindex': 0, 'data-tabindex': 0 } });
        items.push({ prefixIcon: 'e-pv-button-icon e-pv-icon', className: 'e-pv-annotation-shapes-container', id: this.pdfViewer.element.id + '_formdesigner_button', align: 'Left', attr: { 'tabindex': 0, 'data-tabindex': 0 } });
        items.push({ template: signTemplate, align: 'Left', attr: {'tabindex': 0, 'data-tabindex': 0} });
        items.push({ prefixIcon: 'e-pv-barcode-icon e-pv-icon', className: 'e-pv-annotation-shapes-container', id: this.pdfViewer.element.id + '_formdesigner_barcode', align: 'Left', attr: { 'tabindex': 0, 'data-tabindex': 0 } });
        items.push({ type: 'Separator', align: 'Left', attr: {'tabindex': 0, 'data-tabindex': 0} });
        items.push({ prefixIcon: 'e-pv-annotation-delete-icon e-pv-icon', className: 'e-pv-annotation-delete-container', id: this.pdfViewer.element.id + '_formdesigner_delete', align: 'Left', attr: {'tabindex': 0, 'data-tabindex': 0} });
        items.push({ prefixIcon: 'e-pv-annotation-tools-close-icon e-pv-icon', className: 'e-pv-annotation-tools-close-container', id: this.pdfViewer.element.id + '_formdesigner_close', align: 'Right', attr: {'tabindex': 0, 'data-tabindex': 0} });
        return items;
    }

    private createSignContainer(): void {
        this.handWrittenSignatureItem = this.pdfViewerBase.getElement('_formfield_signature');
        this.handWrittenSignatureItem.setAttribute('tabindex', '0');
        this.handWrittenSignatureItem.setAttribute('data-tabindex', '0');
        this.primaryToolbar.createTooltip(this.pdfViewerBase.getElement('_formfield_signature'), this.pdfViewer.localeObj.getConstant('HandwrittenSignatureDialogHeaderText'));
        let items: ItemModel[] = [];
        items = [
            {
                text: 'ADD SIGNATURE'
            },
            {
                separator: true
            },
            {
                text: 'ADD INITIAL'
            }];
        const saveOptions: DropDownButtonModel = {
            items: items,
            iconCss: 'e-pv-handwritten-icon e-pv-icon',
            cssClass: 'e-pv-handwritten-popup',
            beforeItemRender: (args: MenuEventArgs): void => {
                this.pdfViewer.clearSelection(this.pdfViewerBase.currentPageNumber - 1);
                if (args.element && args.element.className.indexOf('e-separator') !== -1) {
                    args.element.style.margin = '8px 0';
                    args.element.setAttribute('role', 'menuitem');
                    args.element.setAttribute('aria-label', 'separator');
                }
                if (args.item.text === 'ADD SIGNATURE') {
                    args.element.innerHTML = '';
                    const addInitialSpan: HTMLElement = createElement('button');
                    addInitialSpan.classList.add('e-control', 'e-btn', 'e-lib', 'e-outline', 'e-primary');
                    addInitialSpan.textContent = this.pdfViewer.localeObj.getConstant('SignatureFieldDialogHeaderText');
                    if (this.pdfViewer.locale === 'en-US') {
                        addInitialSpan.style.width = '130px';
                    } else {
                        addInitialSpan.style.width = 'auto';
                    }
                    addInitialSpan.style.height = '36px';
                    addInitialSpan.addEventListener('click', this.clickSignature.bind(this));
                    args.element.appendChild(addInitialSpan);
                    args.element.addEventListener('mouseover', this.hoverInitialBtn.bind(this));
                    args.element.style.width = '206px';
                    args.element.style.display = 'flex';
                    args.element.style.flexDirection = 'column';
                    args.element.style.height = 'auto';
                    args.element.style.alignItems = 'center';
                    args.element.setAttribute('role', 'menuitem');
                }
                if (args.item.text === 'ADD INITIAL') {
                    args.element.innerHTML = '';
                    const addInitialSpan: HTMLElement = createElement('button');
                    addInitialSpan.classList.add('e-control', 'e-btn', 'e-lib', 'e-outline', 'e-primary');
                    addInitialSpan.textContent = this.pdfViewer.localeObj.getConstant('InitialFieldDialogHeaderText');
                    if (this.pdfViewer.locale === 'en-US') {
                        addInitialSpan.style.width = '130px';
                    } else {
                        addInitialSpan.style.width = 'auto';
                    }
                    addInitialSpan.style.height = '36px';
                    addInitialSpan.addEventListener('click', this.clickInitial.bind(this));
                    args.element.appendChild(addInitialSpan);
                    args.element.addEventListener('mouseover', this.hoverInitialBtn.bind(this));
                    args.element.style.width = '206px';
                    args.element.style.display = 'flex';
                    args.element.style.flexDirection = 'column';
                    args.element.style.height = 'auto';
                    args.element.style.alignItems = 'center';
                    args.element.setAttribute('role', 'menuitem');
                }
            }
        };
        const drpDownBtn: DropDownButton = new DropDownButton(saveOptions);
        if (this.pdfViewer.enableRtl) {
            drpDownBtn.enableRtl = this.pdfViewer.enableRtl;
        }
        drpDownBtn.appendTo(this.handWrittenSignatureItem);
        this.handWrittenSignatureItem.setAttribute('aria-label', this.pdfViewer.localeObj.getConstant('FormField Signature'));
    }

    private hoverInitialBtn(event: ExtendedMouseEvent): void {
        const eventTarget: HTMLElement = event.target as HTMLElement;
        const currentFieldID: string = isNullOrUndefined(event.path) ?
            (event.composedPath()[0] as HTMLElement).id : (event.path[0] as HTMLElement).id;
        if (currentFieldID !== 'sign_' + currentFieldID.split('_')[1]
            && currentFieldID !== 'delete_' + currentFieldID.split('_')[1]) {
            let liElement: HTMLElement = document.getElementById(eventTarget.id);
            if (isNullOrUndefined(liElement)) {
                liElement = document.getElementById(eventTarget.parentElement.id);
            }
            if ((liElement as HTMLLIElement) != null && (eventTarget.id !== 'sign_' + eventTarget.id.split('_')[1] || eventTarget.id !== 'sign_border_' + eventTarget.id.split('_')[2])) {
                liElement.style.background = 'transparent';
                liElement.style.cursor = 'default';
            } else if ((liElement.parentElement as HTMLLIElement) != null && (eventTarget.id !== 'sign_' + eventTarget.id.split('_')[1] || eventTarget.id !== 'sign_border_' + eventTarget.id.split('_')[2])) {
                liElement.parentElement.style.background = 'transparent';
                liElement.parentElement.style.cursor = 'default';
            }
        }
    }
    private getTemplate(elementName: string, id: string, className: string): string {
        const element: HTMLElement = createElement(elementName, { id: this.pdfViewer.element.id + id });
        if (className) {
            element.className = className;
        }
        return element.outerHTML;
    }

    private onToolbarClicked(args: ClickEventArgs): void {
        if (args && (args as IToolbarClick).item && this.pdfViewer.formDesignerModule) {
            // Check datetime before textbox — id must not be treated as plain textbox.
            if ((args as IToolbarClick).item.id.indexOf('barcode') !== -1) {
                this.pdfViewer.formDesignerModule.isDateTimeToolPlacement = false;
                this.pdfViewer.formDesignerModule.setFormFieldMode('Barcode');
            } else if ((args as IToolbarClick).item.id.indexOf('datetime') !== -1) {
                this.pdfViewer.formDesignerModule.isDateTimeToolPlacement = true;
                this.pdfViewer.formDesignerModule.setFormFieldMode('Textbox');
            } else if ((args as IToolbarClick).item.id.indexOf('textbox') !== -1) {
                this.pdfViewer.formDesignerModule.isDateTimeToolPlacement = false;
                this.pdfViewer.formDesignerModule.setFormFieldMode('Textbox');
            } else if ((args as IToolbarClick).item.id.indexOf('passwordfield') !== -1) {
                this.pdfViewer.formDesignerModule.isDateTimeToolPlacement = false;
                this.pdfViewer.formDesignerModule.setFormFieldMode('Password');
            } else if ((args as IToolbarClick).item.id.indexOf('checkbox') !== -1) {
                this.pdfViewer.formDesignerModule.isDateTimeToolPlacement = false;
                this.pdfViewer.formDesignerModule.setFormFieldMode('CheckBox');
            } else if ((args as IToolbarClick).item.id.indexOf('radiobutton') !== -1) {
                this.pdfViewer.formDesignerModule.isDateTimeToolPlacement = false;
                this.pdfViewer.formDesignerModule.setFormFieldMode('RadioButton');
            } else if ((args as IToolbarClick).item.id.indexOf('dropdown') !== -1) {
                this.pdfViewer.formDesignerModule.isDateTimeToolPlacement = false;
                this.pdfViewer.formDesignerModule.setFormFieldMode('DropDown');
            } else if ((args as IToolbarClick).item.id.indexOf('listbox') !== -1) {
                this.pdfViewer.formDesignerModule.isDateTimeToolPlacement = false;
                this.pdfViewer.formDesignerModule.setFormFieldMode('ListBox');
            } else if ((args as IToolbarClick).item.id.indexOf('formdesigner_button') !== -1) {
                this.pdfViewer.formDesignerModule.setFormFieldMode('ButtonField');
            } else if ((args as IToolbarClick).item.id.indexOf('signature') !== -1) {
                this.pdfViewer.formDesignerModule.isDateTimeToolPlacement = false;
                this.pdfViewer.formDesignerModule.setFormFieldMode('SignatureField');
            } else if ((args as IToolbarClick).item.id.indexOf('close') !== -1) {
                this.pdfViewer.toolbarModule.formDesignerToolbarModule.
                    showFormDesignerToolbar(this.pdfViewer.toolbarModule.formDesignerItem);
            } else if ((args as IToolbarClick).item.id.indexOf('delete') !== -1) {
                this.pdfViewer.formDesignerModule.deleteFormField(this.pdfViewer.selectedItems.formFields[0]);
                this.showHideDeleteIcon(false);
            }
            if (this.pdfViewer.selectedItems.formFields.length > 0) {
                this.pdfViewer.clearSelection(this.pdfViewer.selectedItems.formFields[0].pageIndex);
            }
        }
    }

    private clickSignature(args: MouseEvent): void {
        this.pdfViewer.formDesignerModule.setFormFieldMode('SignatureField');
    }

    private clickInitial(args: MouseEvent): void {
        this.pdfViewer.isInitialFieldToolbarSelection = true;
        this.pdfViewer.formDesignerModule.setFormFieldMode('InitialField');
        this.pdfViewer.isInitialFieldToolbarSelection = false;
    }

    private afterToolbarCreation(): void {
        this.textboxItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_textbox', 'e-pv-formdesigner-textbox', this.pdfViewer.localeObj.getConstant('Textbox'));
        this.textboxItem.setAttribute('tabindex', '0');
        this.textboxItem.setAttribute('data-tabindex', '0');
        this.passwordItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_passwordfield', 'e-pv-formdesigner-passwordfield', this.pdfViewer.localeObj.getConstant('Password'));
        this.passwordItem.setAttribute('tabindex', '0');
        this.passwordItem.setAttribute('data-tabindex', '0');
        this.checkboxItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_checkbox', 'e-pv-formdesigner-checkbox', this.pdfViewer.localeObj.getConstant('Check Box'));
        this.checkboxItem.setAttribute('tabindex', '0');
        this.checkboxItem.setAttribute('data-tabindex', '0');
        this.radioButtonItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_radiobutton', 'e-pv-formdesigner-radiobutton', this.pdfViewer.localeObj.getConstant('Radio Button'));
        this.radioButtonItem.setAttribute('tabindex', '0');
        this.radioButtonItem.setAttribute('data-tabindex', '0');
        this.dropdownItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_dropdown', 'e-pv-formdesigner-dropdown', this.pdfViewer.localeObj.getConstant('Dropdown'));
        this.dropdownItem.setAttribute('tabindex', '0');
        this.dropdownItem.setAttribute('data-tabindex', '0');
        this.listboxItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_listbox', 'e-pv-formdesigner-listbox', this.pdfViewer.localeObj.getConstant('List Box'));
        this.buttonItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_button', 'e-pv-formdesigner-button', this.pdfViewer.localeObj.getConstant('Button'));
        this.buttonItem.setAttribute('tabindex', '0');
        this.buttonItem.setAttribute('data-tabindex', '0');
        this.listboxItem.setAttribute('tabindex', '0');
        this.listboxItem.setAttribute('data-tabindex', '0');
        //this.signatureItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_signature', 'e-pv-formdesigner-signature', this.pdfViewer.localeObj.getConstant('Signature'));
        let dateTimeTooltip: string = 'Date Time';
        try {
            const localeDateTime: string = this.pdfViewer.localeObj.getConstant('Date Time');
            if (localeDateTime && localeDateTime !== 'Date Time') {
                dateTimeTooltip = localeDateTime;
            }
        } catch (e) {
            dateTimeTooltip = 'Date Time';
        }
        this.dateTimeItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_datetime', 'e-pv-formdesigner-datetime', dateTimeTooltip);
        this.dateTimeItem.setAttribute('tabindex', '0');
        this.dateTimeItem.setAttribute('data-tabindex', '0');
        this.barcodeItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_barcode', 'e-pv-formdesigner-barcode', this.pdfViewer.localeObj.getConstant('Barcode'));
        this.barcodeItem.setAttribute('tabindex', '0');
        this.barcodeItem.setAttribute('data-tabindex', '0');
        this.deleteItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_delete', 'e-pv-formdesigner-delete', this.pdfViewer.localeObj.getConstant('Delete FormField'));
        this.closeItem = this.primaryToolbar.addClassToolbarItem('_formdesigner_close', 'e-pv-annotation-tools-close', this.pdfViewer.localeObj.getConstant('Close'));
        this.closeItem.setAttribute('tabindex', '0');
        this.closeItem.setAttribute('data-tabindex', '0');
        this.showHideDeleteIcon(false);
        //this.enableTextMarkupAnnotationPropertiesTools(false);
    }

    public showHideDeleteIcon(isEnable: boolean): void {
        if (this.toolbar) {
            this.toolbar.enableItems(this.deleteItem.parentElement, isEnable);
            this.deleteItem.setAttribute('tabindex', isEnable ? '0' : '-1');
            this.deleteItem.setAttribute('data-tabindex', isEnable ? '0' : '-1');
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public applyFormDesignerToolbarSettings(): void {
        if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems) {
            if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('TextboxTool') !== -1) {
                this.showTextboxTool(true);
            } else {
                this.showTextboxTool(false);
            }
            if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('PasswordTool') !== -1) {
                this.showPasswordTool(true);
            } else {
                this.showPasswordTool(false);
            }
            if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('CheckBoxTool') !== -1) {
                this.showCheckboxTool(true);
            } else {
                this.showCheckboxTool(false);
            }
            if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('RadioButtonTool') !== -1) {
                this.showRadioButtonTool(true);
            } else {
                this.showRadioButtonTool(false);
            }
            if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('DropdownTool') !== -1) {
                this.showDropdownTool(true);
            } else {
                this.showDropdownTool(false);
            }
            if (this.pdfViewerBase.clientSideRendering &&
                this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('DateTimeTool') !== -1) {
                this.showDateTimeTool(true);
            } else {
                this.showDateTimeTool(false);
            }
            if (this.pdfViewerBase.clientSideRendering &&
                this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('BarcodeTool') !== -1) {
                this.showBarcodeTool(true);
            } else {
                this.showBarcodeTool(false);
            }
            if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('ListboxTool') !== -1) {
                this.showListboxTool(true);
            } else {
                this.showListboxTool(false);
            }
            if (this.pdfViewerBase.clientSideRendering &&
                this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('ButtonTool') !== -1) {
                this.showButtonTool(true);
            } else {
                this.showButtonTool(false);
            }
            if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('DrawSignatureTool') !== -1) {
                this.showDrawSignatureTool(true);
            } else {
                this.showDrawSignatureTool(false);
            }
            if (this.pdfViewer.toolbarSettings.formDesignerToolbarItems.indexOf('DeleteTool') !== -1) {
                this.showDeleteTool(true);
            } else {
                this.showDeleteTool(false);
            }
            this.showSeparator();
        }
    }

    private showTextboxTool(isShow: boolean): void {
        this.isTextboxBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 0, 0);
    }

    private showPasswordTool(isShow: boolean): void {
        this.isPasswordBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 1, 1);
    }

    private showCheckboxTool(isShow: boolean): void {
        this.isCheckboxBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 2, 2);
    }

    private showRadioButtonTool(isShow: boolean): void {
        this.isRadiobuttonBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 3, 3);
    }

    private showDropdownTool(isShow: boolean): void {
        this.isDropdownBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 4, 4);
    }

    private showListboxTool(isShow: boolean): void {
        this.isListboxBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 5, 5);
    }

    private showButtonTool(isShow: boolean): void {
        this.isButtonBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 7, 7);
    }

    private showDrawSignatureTool(isShow: boolean): void {
        this.isSignatureBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 8, 8);
    }

    private showDateTimeTool(isShow: boolean): void {
        this.isDateTimeBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 6, 6);
    }

    private showBarcodeTool(isShow: boolean): void {
        this.isBarcodeBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 9, 9);
    }

    private showDeleteTool(isShow: boolean): void {
        this.isDeleteBtnVisible = isShow;
        this.applyHideToToolbar(isShow, 11, 11);
    }

    private showSeparator(): void {
        if ((!this.isSignatureBtnVisible && !this.isDateTimeBtnVisible && !this.isBarcodeBtnVisible) && !this.isDeleteBtnVisible) {
            this.applyHideToToolbar(false, 10, 10);
        }
    }

    private applyHideToToolbar(show: boolean, startIndex: number, endIndex: number): void {
        const isHide: boolean = !show;
        for (let index: number = startIndex; index <= endIndex; index++) {
            this.toolbar.hideItem(index, isHide);
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        const componentElement: HTMLElement[] = [this.textboxItem, this.passwordItem, this.checkboxItem, this.radioButtonItem,
            this.listboxItem, this.dropdownItem, this.buttonItem, this.barcodeItem, this.handWrittenSignatureItem, this.deleteItem];
        for (let i: number = 0; i < componentElement.length; i++) {
            if (componentElement[parseInt(i.toString(), 10)]) {
                this.destroyDependentComponent(componentElement[parseInt(i.toString(), 10)] as DomElements);
            }
        }
    }

    private destroyDependentComponent(component: DomElements): void {
        if (component.ej2_instances) {
            for (let i: number = component.ej2_instances.length - 1; i >= 0; i--) {
                (component.ej2_instances[parseInt(i.toString(), 10)] as { destroy(): void; }).destroy();
            }
        }
    }

    /**
     * @private
     * Updates the annotation Toolbar layout for RTL/LTR dynamically.
     * @returns {void}
     */
    public updateRtlForFormDesignerToolbar(): void {
        this.toolbar.enableRtl = this.pdfViewer.enableRtl;
        const fieldSignContainer: HTMLElement = document.getElementById(
            this.pdfViewer.element.id + '_formfield_signature');
        const fieldSign: DropDownButton = ((fieldSignContainer
            && (fieldSignContainer as DomElements).ej2_instances || []) as DropDownButton[])
            .find((i: DropDownButton) => i && i.getModuleName() === 'dropdown-btn');
        if (fieldSign) {
            fieldSign.enableRtl = this.pdfViewer.enableRtl ? true : false;
            fieldSign.dataBind();
            fieldSign.refresh();
        }
    }
}

interface IToolbarClick extends ClickEventArgs {
    item: IToolItem
}

/**
 * @private
 */
interface IItemModel {
    id?: string;
    className?: string;
    prefixIcon?: string;
    align?: ItemAlign;
    attr?: object;
    template?: string;
    type?: ItemType;
}

/**
 * @private
 */
interface ExtendedMouseEvent extends MouseEvent {
    path?: EventTarget[];
}
