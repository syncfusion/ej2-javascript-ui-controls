import { setSerializedMember } from '../annotation/annotation-contracts';
import { optionRawText } from './dropdown-format';
import { FormFieldModel, FormFields, IFormField, IFormFieldCollection, IFormFieldBound, PdfRenderedFields, PdfViewer, TextItem, IAnnotationItem, RGBA, SignatureAnnotationBase } from '../index';
import { PdfViewerBase, IPageAnnotations } from '../index';
import { createElement, isNullOrUndefined, isBlazor, SanitizeHtmlHelper, Browser, enableRipple, DomElements } from '@syncfusion/ej2-base';
import { Dialog, BeforeCloseEventArgs } from '@syncfusion/ej2-popups';
import { PdfAnnotationBaseModel, PdfBoundsModel, PdfFormFieldBaseModel } from '../drawing/pdf-annotation-model';
import { PdfAnnotationBase } from '../drawing/pdf-annotation';
import { splitArrayCollection, processPathData, getPathString, cornersPointsBeforeRotation, PointModel } from './../ej2-drawings/index';
import { Container } from '../ej2-drawings/core/containers/container';
import { PathSegment } from '../ej2-drawings/rendering/canvas-interface';
import { TextBox } from '@syncfusion/ej2-inputs';
import { cloneObject } from '../drawing/drawing-util';
import { CheckBox, ChangeEventArgs as CheckBoxChangeEventArgs } from '@syncfusion/ej2-buttons';
import { Tab, SelectEventArgs, TabItemModel, HeaderModel, SelectingEventArgs } from '@syncfusion/ej2-navigations';
import { Button } from '@syncfusion/ej2-buttons';
import { PdfAnnotationType } from '../drawing';
import { SignatureIndicatorSettingsModel, AnnotationSettingsModel, SignatureDialogSettingsModel } from '../pdfviewer-model';
import { DisplayMode, FormFieldType, SignatureType, SignatureDialogType } from './types';
import { SignatureDialogEventArgs, SignatureDialogTabChangeEventArgs } from './events-helper';
import { AnnotationSettings, HandWrittenSignatureSettings, IPoint, AnnotationSelectorSettingsModel } from '../index';
import { DiagramHtmlElement } from '../drawing/html-element';
import { AnnotationStatus } from './pdfviewer-utlis';
import { ISignatureAnnotationPayload } from '../annotation/annotation-contracts';
enableRipple(true);

/**
 * Represents the details of a signature annotation in the PDF document.
 */
export interface PdfSignAnnotation {
    strokeColor: string
    opacity: number
    bounds: PdfRect
    /**
     * The 0-based index of the page that holds the signature.
     */
    pageIndex: number
    shapeAnnotationType: string
    thickness: number
    id: string
    data: string
    signatureName: string
    fontFamily?: string
    fontSize?: string | number
    status?: string
    annotationIndex: number
    uniqueKey?: string
    /**
     * The 1-based number of the page that holds the signature (`pageIndex` + 1).
     */
    pageNumber?: number
    annotationId?: string
    width?: number;
    height?: number;
}

/**
 * Represents the bounds information of a signature annotation.
 */
export interface PdfRect {
    left: number
    top: number
    width: number
    height: number
    x?: number
    y?: number
}

/**
 * Defines the bounds of a saved signature image.
 *
 * @hidden
 */
export interface ISignatureImageBounds {
    height: number
    width: number
}
/**
 * Defines a single saved signature image entry.
 *
 * @hidden
 */
export interface ISignatureImage {
    id: string
    imageData: string
    signatureType: string
    fontFamily?: string
    bounds: ISignatureImageBounds
}
/**
 * Defines a saved signature collection entry, holding the rendered signature
 * images along with the flag that marks whether it is an initial.
 *
 * @hidden
 */
export interface ISignatureCollection {
    image: ISignatureImage[]
    isInitial: boolean
}
/**
 * Defines the saved signature output entry, keyed by the signature identifier.
 *
 * @hidden
 */
export interface ISignatureOutput {
    [key: string]: string
}
/**
 * Defines the font style applied to a type signature.
 *
 * @hidden
 */
export interface ISignatureFontStyle {
    FontName: string
}
/* eslint-disable valid-jsdoc */
/**
 * The client side members a rendered form field (`PdfRenderedFields`) carries once it has been
 * edited in the viewer. `uniqueID` is shared with `PdfRenderedFields`.
 *
 * @hidden
 */
type IRenderedFieldClientMembers = Pick<FormFieldModel, 'isMultiline' | 'insertSpaces' | 'isTransparent' | 'rotateAngle' |
'options' | 'signatureType' | 'tooltip' | 'signatureIndicatorSettings'> & { uniqueID?: string };

/**
 *
 * @param {Event} e - The event object.
 * @param {object} args - Additional arguments passed to the event handler.
 * @hidden
 * @returns {void}
 */
export class Signature {
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;
    private mouseDetection: boolean;
    private mouseMoving: boolean = true;
    private canvasTouched: boolean = false;
    private signatureImageWidth : number;
    private signatureImageHeight: number;
    private oldX: number;
    private mouseX: number;
    private oldY: number;
    private mouseY: number;
    private imageSignatureDataUrl: string = '' ;
    private drawSignatureDataUrl : string = '';
    private newObject: number[] = [];
    /**
     * @private
     */
    public outputString: string = '';
    /**
     * @private
     */
    public drawOutputString: string = '';
    /**
     * @private
     */
    public imageOutputString: string = '';
    /**
     * @private
     */
    public signatureDialog: Dialog;
    private signDialogContext: SignatureDialogEventArgs;
    /**
     * @private
     */
    public signaturecollection: ISignatureCollection[] = [];
    /**
     * @private
     */
    public outputcollection: ISignatureOutput[] = [];
    /**
     * @private
     */
    public signAnnotationIndex: number[] = [];
    /**
     * @private
     */
    public fontName: string;
    private fontsign: HTMLElement[] = [];
    private signfontStyle: ISignatureFontStyle[] = [];
    private signtypevalue: string;
    private signfont: string;
    private signHeight: string;
    private signWidth: string;
    /**
     * @private
     */
    public signaturetype: string;
    private tabObj: Tab;
    private isSaveSignature: boolean = false;
    private isSaveInitial: boolean = false;
    private isInitialFiledSaveSignature: boolean = false;
    private isSignatureFieldsSaveSignature: boolean = false;
    private saveCheckboxSelection: Map<string, boolean> = new Map<string, boolean>();
    private issaveTypeSignature : boolean = false;
    private issaveImageSignature : boolean = false;
    private issaveTypeInitial : boolean = false;
    private issaveImageInitial : boolean = false;
    private saveSignatureTypeString : string = '';
    private saveInitialTypeString : string = '';
    private saveTypeString : string = '';
    private signatureTypeString : string = '';
    private initialTypeString : string = '';
    private saveUploadString : string = '';
    private saveSignatureUploadString : string = '';
    private saveInitialUploadString : string = '';
    private signatureUploadString : string = '';
    private initialUploadString : string = '';
    private clearUploadString : boolean = false;
    private textValue : string = '';
    private signatureDrawString: string = '';
    private initialDrawString: string = '';
    /**
     * @private
     */
    public signatureTextContentTop: number = 0.2;
    /**
     * @private
     */
    public signatureTextContentLeft: number = 0.7;
    private saveSignatureString: string = '';
    private saveInitialString : string = '';
    /**
     * @private
     */
    public saveImageString: string = '';
    private _currentTargetElement: HTMLElement | null = null;

    /**
     * @deprecated - This API is obsolete. Use `currentTargetElement` instead.
     */
    public get currentTarget(): any {
        return this._currentTargetElement;
    }

    public set currentTarget(value: any) {
        this._currentTargetElement = value as HTMLElement | null;
    }

    /**
     * Gets or sets the signature field element that opened the signature dialog.
     */
    public get currentTargetElement(): HTMLElement | null {
        return this._currentTargetElement;
    }

    public set currentTargetElement(value: HTMLElement | null) {
        this._currentTargetElement = value;
    }
    private _signatureFields:  FormFieldModel[] = [];

    /**
     * @deprecated - This API is obsolete. Use `signatureFields` instead.
     */
    public get signatureFieldCollection(): any {
        return this._signatureFields;
    }

    public set signatureFieldCollection(value: any) {
        this._signatureFields = value as  FormFieldModel[];
    }

    /**
     * Gets or sets the signature and initial fields retrieved by
     * `getSignatureFields()` and `getSignatureFieldCollection()`.
     * Use this property to access the previously retrieved fields without
     * fetching them again.
     */
    public get signatureFields():  FormFieldModel[] {
        return this._signatureFields;
    }

    public set signatureFields(
        value:  FormFieldModel[]
    ) {
        this._signatureFields = value;
    }
    private signatureImageString: string = '';
    private initialImageString: string = '';
    /**
     * @private
     */
    public maxSaveLimit: number = 5;
    /**
     * @private
     */
    public isAddAnnotationProgramatically: boolean;
    /**
     * @private
     */
    public signatureFontSizeConstent: number = 1.35;
    /**
     * @private
     */
    public  paddingDifferenceValue : number = 10;
    private rotateAngle: number
    /**
     * Initialize the constructor of blazorUIadapater.
     *
     * @private
     * @param { PdfViewer } pdfViewer - Specified PdfViewer class.
     * @param { PdfViewerBase } pdfViewerBase - The pdfViewerBase.
     */
    constructor(pdfViewer: PdfViewer, pdfViewerBase: PdfViewerBase) {
        this.pdfViewer = pdfViewer;
        this.pdfViewerBase = pdfViewerBase;
    }
    /**
     * @private
     * @returns {void}
     */
    public createSignaturePanel(): void {
        const maximumWidth: number = 750;
        this.imageSignatureDataUrl = '';
        this.drawSignatureDataUrl = '';
        if (!isBlazor()) {
            const elementID: string = this.pdfViewer.element.id;
            const dialogDiv: HTMLElement = createElement('div', { id: elementID + '_signature_window', className: 'e-pv-signature-window' });
            dialogDiv.style.display = 'block';
            this.pdfViewerBase.pageContainer.appendChild(dialogDiv);
            const appearanceTab: HTMLElement = this.createSignatureCanvas();
            let signaturePanelHeader: string;
            if (!this.pdfViewerBase.isToolbarSignClicked) {
                if (this.pdfViewerBase.isInitialField) {
                    signaturePanelHeader = this.pdfViewer.localeObj.getConstant('HandwrittenInitialDialogHeaderText');
                } else {
                    signaturePanelHeader = this.pdfViewer.localeObj.getConstant('HandwrittenSignatureDialogHeaderText');
                }
            } else {
                if (this.pdfViewerBase.isInitialField) {
                    signaturePanelHeader = this.pdfViewer.localeObj.getConstant('InitialFieldDialogHeaderText');
                } else {
                    signaturePanelHeader = this.pdfViewer.localeObj.getConstant('SignatureFieldDialogHeaderText');
                }
            }
            if (this.signatureDialog) {
                this.signatureDialog.content = appearanceTab;
            } else {
                this.signatureDialog = new Dialog({
                    showCloseIcon: true, closeOnEscape: false, isModal: true, header: signaturePanelHeader, cssClass: 'e-pv-signature-dialog-height',
                    target: this.pdfViewerBase.mainContainer, content: appearanceTab, width: '750px', visible: false, allowDragging: true,
                    open: (): void => {
                        this.pdfViewer.fireSignatureDialogEvent('signatureDialogAfterOpen', this.createSignDialogArgs());
                    },
                    beforeClose: (args: BeforeCloseEventArgs): void => {
                        const closeArgs: SignatureDialogEventArgs = this.createSignDialogArgs();
                        if (!this.pdfViewer.fireSignatureDialogEvent('signatureDialogBeforeClose', closeArgs)) {
                            args.cancel = true;
                            return;
                        }
                        this.clearSignatureCanvas();
                        this.signatureDialog.destroy();
                        this.signatureDialog = null;
                        if (this.tabObj) {
                            this.tabObj.destroy();
                        }
                        const signatureWindow: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_signature_window');
                        if (signatureWindow) {
                            if (signatureWindow.parentNode) {
                                signatureWindow.parentNode.removeChild(signatureWindow);
                            } else {
                                signatureWindow.parentElement.removeChild(signatureWindow);
                            }
                        }
                        if (!this.pdfViewerBase.isToolbarSignClicked && !this.pdfViewerBase.drawSignatureWithTool &&
                            this.pdfViewer.formFieldsModule && !isNullOrUndefined(this.pdfViewer.formFieldsModule.currentTarget)) {
                            this.pdfViewer.fireFocusOutFormField(this.pdfViewer.formFieldsModule.currentTarget.name, '');
                        }
                        this.pdfViewerBase.isToolbarSignClicked = false;
                        this.setFocus();
                        closeArgs.cancel = false;
                        this.pdfViewer.fireSignatureDialogEvent('signatureDialogAfterClose', closeArgs);
                    }
                });
                this.signDialogContext = this.getSignDialogContext();
                this.signatureDialog.buttons = [
                    { buttonModel: { content: this.pdfViewer.localeObj.getConstant('Clear'), disabled: true, cssClass: 'e-pv-clearbtn' }, click: this.clearSignatureCanvas.bind(this) },
                    { buttonModel: { content: this.pdfViewer.localeObj.getConstant('Cancel'), cssClass: 'e-pv-cancelbtn' }, click: this.closeSignaturePanel.bind(this) },
                    { buttonModel: { content: this.pdfViewer.localeObj.getConstant('Create'), isPrimary: true, disabled: true, cssClass: 'e-pv-createbtn' }, click: this.addSignatureInPage.bind(this) }
                ];
                this.signatureDialog.appendTo(dialogDiv);
                this.pdfViewer.fireSignatureDialogEvent('signatureDialogCreated', this.createSignDialogArgs());
                if (!this.pdfViewer.fireSignatureDialogEvent('signatureDialogBeforeOpen', this.createSignDialogArgs())) {
                    this.signatureDialog.destroy();
                    this.signatureDialog = null;
                    if (this.tabObj) {
                        this.tabObj.destroy();
                    }
                    if (dialogDiv.parentNode) {
                        dialogDiv.parentNode.removeChild(dialogDiv);
                    }
                    this.pdfViewerBase.isToolbarSignClicked = false;
                    return;
                }
                this.signatureDialog.show();
            }
            if (this.pdfViewer.element.offsetWidth < maximumWidth)
            {this.updateCanvasSize(); }
            if (this.pdfViewer.enableRtl){
                this.signatureDialog.enableRtl = this.pdfViewer.enableRtl;
            }
            const checkboxItem: (TabItemModel & { header: HeaderModel & { label: string } }) =
                ((this.signatureDialog.content as DomElements).ej2_instances[0] as Tab).
                    items[0] as TabItemModel & { header: HeaderModel & { label: string } };
            if (checkboxItem.header.label === 'DRAW') {
                const drawCheckbox: HTMLElement = document.getElementById('checkbox');
                this.hideSignatureCheckbox(drawCheckbox);
            } else if (checkboxItem.header.label === 'TYPE') {
                const typeCheckbox: HTMLElement = document.getElementById('checkbox1');
                this.hideSignatureCheckbox(typeCheckbox);
            } else {
                const imageCheckbox: HTMLElement = document.getElementById('checkbox2');
                this.hideSignatureCheckbox(imageCheckbox);
            }
            this.setSignatureCanvasWidth();
        } else {
            const canvas: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_');
            if (canvas) {
                if (!this.pdfViewerBase.pageContainer.querySelector('.e-pv-signature-window')) {
                    const elementID: string = this.pdfViewer.element.id;
                    const dialogDiv: HTMLElement = createElement('div', { id: elementID + '_signature_window', className: 'e-pv-signature-window' });
                    dialogDiv.style.display = 'block';
                    this.pdfViewerBase.pageContainer.appendChild(dialogDiv);
                }
                canvas.addEventListener('mousedown', this.signaturePanelMouseDown.bind(this));
                canvas.addEventListener('mousemove', this.signaturePanelMouseMove.bind(this));
                canvas.addEventListener('mouseup', this.signaturePanelMouseUp.bind(this));
                canvas.addEventListener('mouseleave', this.signaturePanelMouseUp.bind(this));
                canvas.addEventListener('touchstart', this.signaturePanelMouseDown.bind(this));
                canvas.addEventListener('touchmove', this.signaturePanelMouseMove.bind(this));
                canvas.addEventListener('touchend', this.signaturePanelMouseUp.bind(this));
                this.clearSignatureCanvas();
            }
            this.pdfViewer._dotnetInstance.invokeMethodAsync('OpenSignaturePanel', this.pdfViewerBase.isToolbarSignClicked);
        }
        this.drawSavedSignature();
    }

    private setSignatureCanvasWidth(): void {
        const appearanceElement: HTMLElement = document.getElementById(this.pdfViewer.element.id + 'Signature_appearance');
        if (appearanceElement) {
            const apperanceTabWidth: number = appearanceElement.clientWidth;
            const pathcanvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
            if (pathcanvas) {
                pathcanvas.width = apperanceTabWidth;
                pathcanvas.style.width = apperanceTabWidth + 'px';
            }
            const uploadCanvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureuploadCanvas_') as HTMLCanvasElement;
            if (uploadCanvas) {
                uploadCanvas.width = apperanceTabWidth;
                uploadCanvas.style.width = apperanceTabWidth + 'px';
            }
            const textDiv: HTMLElement & { width?: number } = document.getElementById(this.pdfViewer.element.id + '_font_appearance');
            if (textDiv) {
                textDiv.width = apperanceTabWidth;
                textDiv.style.width = apperanceTabWidth + 'px';
            }
        }
    }
    private drawSavedSignature(): void {
        if (!this.pdfViewerBase.isToolbarSignClicked && (this.isSaveSignature || this.isSaveInitial))  {
            if (!this.pdfViewerBase.isInitialField && this.isSaveSignature){
                this.outputString = this.saveSignatureString;
            }
            else if (this.pdfViewerBase.isInitialField && this.isSaveInitial){
                this.outputString = this.saveInitialString;
            }
            const canvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
            if (canvas) {
                const context: CanvasRenderingContext2D = canvas.getContext('2d');
                const image: HTMLImageElement = new Image();
                image.onload = (): void => {
                    context.drawImage(image, 0, 0);
                };
                if (!this.pdfViewerBase.isInitialField && this.isSaveSignature){
                    image.src = this.signatureDrawString;
                }
                else if (this.pdfViewerBase.isInitialField && this.isSaveInitial){
                    image.src = this.initialDrawString;
                }
            }
            const checkbox: HTMLInputElement = document.getElementById(this.pdfViewer.element.id + '_signatureCheckBox') as HTMLInputElement;
            if (checkbox) {
                checkbox.checked = true;
            }
            const hasSavedForDialog: boolean = this.pdfViewerBase.isInitialField ? this.isSaveInitial : this.isSaveSignature;
            if (hasSavedForDialog) {
                this.enableCreateButton(false);
                this.enableClearbutton(false);
            }
        }
    }

    private drawSavedTypeSignature(): string {
        let output: string = '';
        if (!this.pdfViewerBase.isToolbarSignClicked && (this.issaveTypeSignature || this.issaveTypeInitial)) {
            if (!this.pdfViewerBase.isInitialField && this.issaveTypeSignature) {
                output = this.saveSignatureTypeString;
            }
            else {
                output = this.saveInitialTypeString;
            }
        }
        return output;
    }

    private drawSavedImageSignature(): string {
        let output: string = '';
        if (!this.pdfViewerBase.isToolbarSignClicked && (this.issaveImageSignature || this.issaveImageInitial)) {
            if (!this.pdfViewerBase.isInitialField && this.issaveImageSignature) {
                output = this.saveSignatureUploadString;
            } else {
                output = this.saveInitialUploadString;
            }
        }
        return output;
    }

    private hideSignatureCheckbox(checkbox: HTMLElement): void {
        const dialogSettings: SignatureDialogSettingsModel = this.getSaveSignatureDialogSettings();
        if (dialogSettings && dialogSettings.hideSaveSignature) {
            this.hideCheckboxParent(checkbox);
        }
    }

    private getSaveSignatureDialogSettings(): SignatureDialogSettingsModel {
        if (this.pdfViewerBase.isToolbarSignClicked) {
            return this.pdfViewerBase.isInitialField ? this.pdfViewer.handWrittenSignatureSettings.initialDialogSettings :
                this.pdfViewer.handWrittenSignatureSettings.signatureDialogSettings;
        }
        return this.pdfViewerBase.isInitialField ? this.pdfViewer.initialFieldSettings.initialDialogSettings :
            this.pdfViewer.signatureFieldSettings.signatureDialogSettings;
    }

    private appendSaveSignatureCheckbox(parentElement: HTMLElement, checkboxId: string, label: string, isSaved: boolean): void {
        const dialogSettings: SignatureDialogSettingsModel = this.getSaveSignatureDialogSettings();
        const selectionKey: string = (this.pdfViewerBase.isToolbarSignClicked ? 'handwritten' : 'field') +
            (this.pdfViewerBase.isInitialField ? '_initial_' : '_signature_') + checkboxId;
        const isChecked: boolean = isSaved || (!isNullOrUndefined(dialogSettings) && dialogSettings.isSaveSignatureChecked === true);
        const input: HTMLInputElement = document.createElement('input');
        input.type = 'checkbox';
        input.id = checkboxId;
        parentElement.appendChild(input);
        const checkBoxObj: CheckBox = new CheckBox({
            label: label,
            checked: isChecked,
            disabled: !isNullOrUndefined(dialogSettings) && dialogSettings.enableSaveSignature === false,
            change: (args: CheckBoxChangeEventArgs): void => {
                this.saveCheckboxSelection.set(selectionKey, args.checked);
            }
        });
        checkBoxObj.appendTo(input);
    }

    private saveSignatureCheckbox(): boolean {
        if (this.pdfViewerBase.isToolbarSignClicked) {
            return false;
        } else {
            if (this.pdfViewerBase.isInitialField) {
                if (this.pdfViewer.initialFieldSettings.initialDialogSettings &&
                     this.pdfViewer.initialFieldSettings.initialDialogSettings.hideSaveSignature) {
                    return false;
                } else {
                    return this.isInitialFiledSaveSignature;
                }
            } else {
                if (this.pdfViewer.signatureFieldSettings.signatureDialogSettings &&
                     this.pdfViewer.signatureFieldSettings.signatureDialogSettings.hideSaveSignature) {
                    return false;
                } else {
                    return this.isSignatureFieldsSaveSignature;
                }
            }
        }
    }

    private hideCheckboxParent(checkbox: HTMLElement): void {
        if (checkbox) {
            checkbox.parentElement.style.display = 'none';
        }
    }

    private saveSignatureImage(): void {
        const checkbox: HTMLInputElement = document.getElementById(this.pdfViewer.element.id + '_signatureCheckBox') as HTMLInputElement;
        if (checkbox && checkbox.checked) {
            if (this.outputString !== '') {
                if (!this.pdfViewerBase.isInitialField){
                    this.isSaveSignature = true;
                    this.saveSignatureString = this.outputString;
                }
                else{
                    this.isSaveInitial = true;
                    this.saveInitialString = this.outputString;
                }
                const canvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
                this.saveImageString = canvas.toDataURL();
                if (!this.pdfViewerBase.isInitialField){
                    this.signatureImageString = this.saveImageString;
                }
                else{
                    this.initialImageString = this.saveImageString;
                }
            }
        } else {
            if (this.isSaveSignature && !this.pdfViewerBase.isInitialField) {
                this.isSaveSignature = false;
                this.saveSignatureString = '';
                this.saveImageString = '';
                this.signatureImageString = '';
            }
            else if (this.isSaveInitial && this.pdfViewerBase.isInitialField){
                this.isSaveInitial = false;
                this.saveInitialString = '';
                this.saveImageString = '';
                this.initialImageString = '';
            }
            this.clearSignatureCanvas();
        }
    }

    /**
     * @param {string} type - It describes about the type
     * @private
     * @returns {void}
     */
    public addSignature(type?: string): void {
        let annot: PdfAnnotationBaseModel;
        if (this.pdfViewerBase.isToolbarSignClicked) {
            const annotationName: string = this.pdfViewer.annotation.createGUID();
            this.pdfViewerBase.currentSignatureAnnot = null;
            this.pdfViewerBase.isSignatureAdded = true;
            const pageIndex: number = this.pdfViewerBase.currentPageNumber - 1;
            const thickness: number = this.pdfViewer.handWrittenSignatureSettings.thickness ?
                this.pdfViewer.handWrittenSignatureSettings.thickness : 1;
            const opacity: number = this.pdfViewer.handWrittenSignatureSettings.opacity ?
                this.pdfViewer.handWrittenSignatureSettings.opacity : 1;
            const strokeColor: string = this.pdfViewer.handWrittenSignatureSettings.strokeColor ? this.pdfViewer.handWrittenSignatureSettings.strokeColor : '#000000';
            const fontSize:  number =  16;
            const fontFamily: string = 'Helvetica';
            const signatureBounds: PdfBoundsModel = this.updateSignatureAspectRatio(this.outputString, true, null, null,
                                                                                    this.pdfViewerBase.isInitialField);
            const canvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
            this.saveImageString = canvas.toDataURL();
            if (!this.pdfViewerBase.isInitialField){
                this.signatureImageString = this.saveImageString;
            }
            else{
                this.initialImageString = this.saveImageString;
            }
            annot = {
                id: 'sign' + this.pdfViewerBase.signatureCount, bounds: signatureBounds, pageIndex: pageIndex, data: this.outputString, fontFamily: fontFamily, fontSize: fontSize,
                shapeAnnotationType: 'HandWrittenSignature', opacity: opacity, strokeColor: strokeColor, thickness: thickness, signatureName: annotationName
            };
            this.pdfViewerBase.currentSignatureAnnot = annot;
            let checkbox: HTMLInputElement;
            if (isBlazor()) {
                checkbox = document.getElementById(this.pdfViewer.element.id + '_signatureCheckBox') as HTMLInputElement;
            } else {
                checkbox = document.getElementById('checkbox') as HTMLInputElement;
            }
            if (checkbox && checkbox.checked) {
                this.addSignatureCollection();
            }
            this.hideSignaturePanel();
            this.pdfViewerBase.isToolbarSignClicked = false;
        } else {
            const checkbox: HTMLInputElement = document.getElementById('checkbox') as HTMLInputElement;
            const typeCheckbox: HTMLInputElement = document.getElementById('checkbox1') as HTMLInputElement;
            const imageCheckbox: HTMLInputElement = document.getElementById('checkbox2') as HTMLInputElement;
            let isSignatureAdded: boolean = false;
            if (!isSignatureAdded) {
                const canvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
                this.saveImageString = canvas.toDataURL();
                if (checkbox) {
                    if (checkbox.checked) {
                        if (!this.pdfViewerBase.isInitialField) {
                            this.isSaveSignature = true;
                            this.signatureDrawString = this.saveImageString;
                            this.saveSignatureString = this.outputString;
                        }
                        else {
                            this.isSaveInitial = true;
                            this.initialDrawString = this.saveImageString;
                            this.saveInitialString = this.outputString;
                        }
                        this.checkSaveFiledSign(this.pdfViewerBase.isInitialField, true);
                    } else {
                        if (!this.pdfViewerBase.isInitialField) {
                            this.isSaveSignature = false;
                            this.saveSignatureString = '';
                        }
                        else {
                            this.isSaveInitial = false;
                            this.saveInitialString = '';
                        }
                        this.checkSaveFiledSign(this.pdfViewerBase.isInitialField, false);
                    }
                }
                this.saveTypeSignature(typeCheckbox);
                this.saveUploadSignature(imageCheckbox);
                if (!this.pdfViewerBase.isInitialField){
                    this.signatureImageString = this.saveImageString;
                }
                else{
                    this.initialImageString = this.saveImageString;
                }
                this.drawSignature(null, null, this.pdfViewerBase.currentTarget as HTMLElement, null);
                isSignatureAdded = true;
            }
        }
    }

    /**
     * @param {string} data - It describes about the data
     * @param {boolean} isSignature - It describes about the whether the isSignature is true or not
     * @param {HTMLElement} currentField - It describes about the current field
     * @param {ISignatureFieldData} currentData - It describes about the current data
     * @private
     * @returns {PdfBoundsModel} - bounds of the signature
     */
    public updateSignatureAspectRatio(data: string, isSignature?: boolean, currentField?: HTMLElement,
                                      currentData?: { LineBounds?: IFormFieldBound, RotationAngle?: string | number },
                                      isInitialField?: boolean):
        PdfBoundsModel {
        const collectionData: Object[] = processPathData(data);
        const csData: Object[] = splitArrayCollection(collectionData);
        let minimumX: number = -1;
        let minimumY: number = -1;
        let maximumX: number = -1;
        let maximumY: number = -1;
        const signatureCanvas: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_');
        let signatureCavasWidth: number = 0;
        let signatureCavasHeight: number = 0;
        for (let m: number = 0; m < csData.length; m++) {
            const val: PathSegment = csData[parseInt(m.toString(), 10)] as PathSegment;
            if (minimumX === -1) {
                minimumX = parseFloat(val.x.toString());
                maximumX = parseFloat(val.x.toString());
                minimumY = parseFloat(val.y.toString());
                maximumY = parseFloat(val.y.toString());
            } else {
                const point1: number = parseFloat(val.x.toString());
                const point2: number = parseFloat(val.y.toString());
                if (minimumX >= point1) {
                    minimumX = point1;
                }
                if (minimumY >= point2) {
                    minimumY = point2;
                }
                if (maximumX <= point1) {
                    maximumX = point1;
                }
                if (maximumY <= point2) {
                    maximumY = point2;
                }
            }
        }
        signatureCavasWidth = signatureCanvas ? signatureCanvas.clientWidth : 650;
        signatureCavasHeight = signatureCanvas ? signatureCanvas.clientHeight : 300;
        const newdifferenceX: number = maximumX - minimumX;
        const newdifferenceY: number = maximumY - minimumY;
        const signBounds: { currentLeftDiff: number, currentTopDiff: number, currentWidth: number, currentHeight: number } =
            this.calculateSignatureBounds(signatureCavasWidth, signatureCavasHeight, newdifferenceX,
                                          newdifferenceY, isSignature, currentField, currentData, isInitialField);
        if (isSignature) {
            const zoomvalue: number = this.pdfViewerBase.getZoomFactor();
            const pageIndex: number = this.pdfViewerBase.currentPageNumber - 1;
            const pageDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_pageDiv_' + pageIndex);
            const currentLeft: number = ((parseFloat(pageDiv.style.width) / 2) - (signBounds.currentWidth / 2)) / zoomvalue;
            const currentTop: number = ((parseFloat(pageDiv.style.height) / 2) - (signBounds.currentHeight / 2)) / zoomvalue;
            return { x: currentLeft, y: currentTop, width: signBounds.currentWidth, height: signBounds.currentHeight };
        } else {
            return { left: signBounds.currentLeftDiff, top: signBounds.currentTopDiff, width: signBounds.currentWidth,
                height: signBounds.currentHeight };
        }
    }

    private calculateSignatureBounds(signatureCavasWidth: number, signatureCavasHeight: number, newdifferenceX: number,
                                     newdifferenceY: number, isSignature: boolean, currentField?: HTMLElement,
                                     currentData?: { LineBounds?: IFormFieldBound, RotationAngle?: string | number },
                                     isInitialField?: boolean):
        { currentLeftDiff: number, currentTopDiff: number, currentWidth: number, currentHeight: number } {
        const ratioX: number = newdifferenceX / signatureCavasWidth;
        const ratioY: number = newdifferenceY / signatureCavasHeight;
        const zoomvalue: number = this.pdfViewerBase.getZoomFactor();
        let currentWidth: number = 0;
        let currentHeight: number = 0;
        let isSignatureStretched: boolean = false;
        let isHeightStretched: boolean = false;
        let leftDifference: number = 0;
        let topDifference: number = 0;
        if (isSignature) {
            currentWidth = this.pdfViewer.handWrittenSignatureSettings.width ? this.pdfViewer.handWrittenSignatureSettings.width : 150;
            currentHeight = this.pdfViewer.handWrittenSignatureSettings.height ? this.pdfViewer.handWrittenSignatureSettings.height : 100;
        } else {
            const fieldWidth: number = currentField ? currentField.style.width === '100%' ? currentField.clientWidth : parseFloat(currentField.style.width) : this.ConvertPointToPixel(currentData.LineBounds.Width);
            const fieldHeight: number = currentField ? currentField.style.height === '100%' ? currentField.clientHeight : parseFloat(currentField.style.height) : this.ConvertPointToPixel(currentData.LineBounds.Height);
            const fieldWidthRatio: number = fieldWidth / fieldHeight;
            const fieldHeightRatio: number = fieldHeight / fieldWidth;
            const canvasWidthRatio: number = signatureCavasWidth / signatureCavasHeight;
            const canvasHeightRatio: number = signatureCavasHeight / signatureCavasWidth;
            const fieldOffsetParent: HTMLElement = currentField ? currentField.offsetParent as HTMLElement : null;
            const fieldRotation: string | number = currentField ?
                (fieldOffsetParent.offsetParent as HTMLElement).style.transform ?
                    (fieldOffsetParent.offsetParent as HTMLElement).style.transform : currentField.style.transform :
                currentData.RotationAngle;
            if ((fieldWidthRatio > canvasWidthRatio) || (fieldHeightRatio > canvasWidthRatio) ||
             ((Math.abs(fieldWidthRatio - fieldHeightRatio)) <= 1)) {
                let ratioDifference: number = 0;
                if ((fieldHeightRatio > canvasWidthRatio) || ((Math.abs(fieldWidthRatio - fieldHeightRatio)) <= 1)) {
                    isHeightStretched = true;
                    ratioDifference = fieldHeightRatio / canvasHeightRatio;
                } else {
                    isSignatureStretched = true;
                    ratioDifference = fieldWidthRatio / canvasWidthRatio;
                }
                if (fieldRotation === 'rotate(90deg)' || fieldRotation === 'rotate(270deg)') {
                    currentWidth = fieldHeight / zoomvalue;
                    currentHeight = fieldWidth / zoomvalue;
                }
                else {
                    if (isSignatureStretched) {
                        leftDifference = fieldWidth / zoomvalue;
                        currentWidth = (fieldWidth / ratioDifference) / zoomvalue;
                        currentHeight = fieldHeight / zoomvalue;
                    }
                    if (isHeightStretched) {
                        topDifference = fieldHeight / zoomvalue;
                        currentWidth = fieldWidth / zoomvalue;
                        currentHeight = (fieldHeight / ratioDifference) / zoomvalue;
                    }
                }
            } else {
                if (fieldRotation === 'rotate(90deg)' || fieldRotation === 'rotate(270deg)') {
                    currentWidth = fieldHeight / zoomvalue;
                    currentHeight = fieldWidth / zoomvalue;
                } else {
                    currentWidth = fieldWidth / zoomvalue;
                    currentHeight = fieldHeight / zoomvalue;
                }
            }
        }
        let currentLeftDiff: number = (signatureCavasWidth - newdifferenceX) / 2;
        let currentTopDiff: number = (signatureCavasHeight - newdifferenceY) / 2;
        if (isSignatureStretched) {
            currentLeftDiff = (currentLeftDiff / signatureCavasWidth) * leftDifference;
            const leftValueDiff: number = ((leftDifference * ratioX) - (currentWidth * ratioX)) / 2;
            currentLeftDiff = currentLeftDiff + leftValueDiff;
            currentTopDiff = (currentTopDiff / signatureCavasHeight) * currentHeight;
        } else if (isHeightStretched) {
            currentLeftDiff = (currentLeftDiff / signatureCavasWidth) * currentWidth;
            currentTopDiff = (currentTopDiff / signatureCavasHeight) * topDifference;
            const topValueDiff: number = ((topDifference * ratioY) - (currentHeight * ratioY)) / 2;
            currentTopDiff = currentTopDiff + topValueDiff;
        } else {
            currentLeftDiff = (currentLeftDiff / signatureCavasWidth) * currentWidth;
            currentTopDiff = (currentTopDiff / signatureCavasHeight) * currentHeight;
        }
        if (this.pdfViewer.getFieldFitMode(!!isInitialField) !== 'Stretch')
        {
            currentWidth = currentWidth * ratioX;
            currentHeight = currentHeight * ratioY;
        }
        return { currentLeftDiff: currentLeftDiff, currentTopDiff: currentTopDiff, currentWidth: currentWidth,
            currentHeight: currentHeight };
    }

    private rotateSignaturePath(path: PathSegment[], angle: number): PathSegment[] {
        return path.map((segment: PathSegment): PathSegment => {
            const x: number = parseFloat(segment.x.toString());
            const y: number = parseFloat(segment.y.toString());
            if (angle === 90) {
                return { command: segment.command, x: -y, y: x };
            } else if (angle === 180) {
                return { command: segment.command, x: -x, y: -y };
            }
            return { command: segment.command, x: y, y: -x };
        });
    }

    /**
     * @param {string} id - It describes about the id value
     * @private
     * @returns {void}
     */
    public setFocus(id?: string): void {
        if (!id) {
            if (this.currentTargetElement) {
                document.getElementById(this.currentTargetElement.id).focus();
            }
        } else {
            this.removeFocus();
            const signatureElement: HTMLElement = document.getElementById(id);
            signatureElement.classList.add('e-pv-signature-focus');
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public removeFocus(): void {
        if (this.signatureFields) {
            let signatureFields: (IFormFieldCollection | FormFieldModel | PdfRenderedFields)[] = this.signatureFields;
            if (signatureFields.length === 0) {
                signatureFields = this.getSignatureFields();
            }
            for (let i: number = 0; i < this.signatureFields.length; i++) {
                const signatureFieldId: string = this.pdfViewer.formDesignerModule ?
                    ((this.signatureFields[parseInt(i.toString(), 10)] as IFormFieldCollection).FormField as
                        { uniqueID?: string }).uniqueID :
                    (this.signatureFields[parseInt(i.toString(), 10)] as unknown as PdfRenderedFields).uniqueID;
                const signatureElement: HTMLElement = document.getElementById(signatureFieldId);
                if (signatureElement) {
                    signatureElement.classList.remove('e-pv-signature-focus');
                }
            }
            if (this.pdfViewer.formFieldsModule.currentTarget){
                this.pdfViewer.formFieldsModule.currentTarget.classList.remove('e-pv-signature-focus');
            }
        }
    }

    /**
     * @deprecated - This API is obsolete. Use `getSignatureFields` instead.
     * @returns {any[]} - any[]
     */
    public getSignField(): any[] {
        if (this.pdfViewer.formDesignerModule) {
            this.signatureFields = this.pdfViewer.formDesignerModule.
                getFormDesignerSignField(this.signatureFields as FormFieldModel[]);
        } else {
            this.signatureFields = this.getSignatureFieldCollection() as  FormFieldModel[];
        }
        return this.signatureFields;
    }

    /**
     * Gets all signature and initial fields, including fields loaded from the document
     * and fields added using the form designer. This method refreshes `signatureFields`
     * with the complete set of signature fields.
     *
     * @returns {FormFieldModel[]} - All signature and initial fields.
     */
    public getSignatureFields():  FormFieldModel[] {
        if (this.pdfViewer.formDesignerModule) {
            this.signatureFields = this.pdfViewer.formDesignerModule.
                getFormDesignerSignField(this.signatureFields as FormFieldModel[]);
        } else {
            this.signatureFields = this.getSignatureFieldCollection() as  FormFieldModel[];
        }
        return this.signatureFields;
    }

    /**
     * @deprecated - This API is obsolete. Use `getSignatureFieldCollection` instead.
     * @returns {any[]} - any[]
     */
    public getFormFieldSignField(): any[] {
        const data: string = this.pdfViewerBase.getItemFromSessionStorage('_formfields');
        if (data) {
            const formFieldsData: PdfRenderedFields[] = JSON.parse(data);
            for (let i: number = 0; i < formFieldsData.length; i++) {
                const currentData: PdfRenderedFields = formFieldsData[parseInt(i.toString(), 10)];
                if (currentData.Name === 'SignatureField' || currentData.Name === 'InitialField') {
                    currentData.uniqueID = this.pdfViewer.element.id + 'input_' + currentData.PageIndex + '_' + i;
                    this.signatureFields.push(currentData as unknown as FormFieldModel);
                }
            }
        }
        return this.signatureFields;
    }

    /**
     * Gets only the signature and initial fields loaded from the document.
     * Fields added using the form designer are not included. This method refreshes
     * `signatureFields` with the fields retrieved from the document.
     *
     * @returns {FormFieldModel[]} - Signature and initial fields loaded from the document.
     */
    public getSignatureFieldCollection():  FormFieldModel[] {
        const data: string = this.pdfViewerBase.getItemFromSessionStorage('_formfields');
        if (data) {
            const formFieldsData: PdfRenderedFields[] = JSON.parse(data);
            for (let i: number = 0; i < formFieldsData.length; i++) {
                const currentData: PdfRenderedFields = formFieldsData[parseInt(i.toString(), 10)];
                if (currentData.Name === 'SignatureField' || currentData.Name === 'InitialField') {
                    currentData.uniqueID = this.pdfViewer.element.id + 'input_' + currentData.PageIndex + '_' + i;
                    this.signatureFields.push(currentData as unknown as  FormFieldModel);
                }
            }
        }
        return this.signatureFields;
    }

    private checkSaveFiledSign(initialField: boolean, saveSign: boolean): void {
        if (initialField) {
            this.isInitialFiledSaveSignature = saveSign;
        } else {
            this.isSignatureFieldsSaveSignature = saveSign;
        }
    }

    /**
     * @param {string} signatureType - It describes about the signature type
     * @param {string} value - It describes about the value
     * @param {HTMLInputElement} target - It describes about the target
     * @param {string} fontname - It describes about the font name
     * @param {PdfBoundsModel} signBounds - It contains a signatureBounds
     * @private
     * @returns {void}
     */
    public drawSignature(signatureType?: string | SignatureType[], value?: string, target?: HTMLInputElement | HTMLElement | IFormField,
                         fontname?: string, signBounds?: PdfBoundsModel): void {
        let annot: PdfAnnotationBaseModel;
        // eslint-disable-next-line
        const proxy: Signature = this;
        let bounds: PdfBoundsModel;
        let targetBounds: DOMRect;
        let parentElementBounds: DOMRect;
        let data: string;
        if (this.pdfViewer.formDesigner) {
            data = this.pdfViewerBase.getItemFromSessionStorage('_formDesigner');
        } else {
            data = this.pdfViewerBase.getItemFromSessionStorage('_formfields');
        }
        const formFieldsData: (IFormFieldCollection | PdfRenderedFields)[] = JSON.parse(data);
        let targetName: string;
        if (this.pdfViewer.formDesignerModule) {
            targetName = this.currentTargetElement && this.currentTargetElement.offsetParent ?
                (this.currentTargetElement.offsetParent as HTMLInputElement).name :
                this.currentTargetElement ? (this.currentTargetElement as HTMLInputElement).name :
                    (target as HTMLInputElement).name ? (target as HTMLInputElement).name :
                        ((target as HTMLInputElement).offsetParent as HTMLInputElement).name;
        }
        else {
            if (this.pdfViewer.formFieldsModule) {
                targetName = this.pdfViewer.formFieldsModule.currentTarget ?
                    this.pdfViewer.formFieldsModule.currentTarget.name : (target as HTMLInputElement).name ? (
                        target as HTMLInputElement).name : ((target as HTMLInputElement).offsetParent as HTMLInputElement).name;
            }
        }
        for (let i: number = 0; i < formFieldsData.length; i++) {
            const fieldName: string = this.pdfViewer.formDesigner ? (formFieldsData[parseInt(i.toString(), 10)] as IFormFieldCollection).
                FormField.name : (formFieldsData[parseInt(i.toString(), 10)] as PdfRenderedFields).FieldName;
            if (this.pdfViewer.formDesigner ? fieldName === targetName : fieldName === targetName &&
                (!isNullOrUndefined((formFieldsData[parseInt(i.toString(), 10)] as PdfRenderedFields).ActualFieldName))) {
                target = this.pdfViewer.formDesigner ? document.getElementById((formFieldsData[parseInt(i.toString(), 10)] as IFormFieldCollection).Key.split('_')[0]) as HTMLInputElement : document.getElementById((formFieldsData[parseInt(i.toString(), 10)] as PdfRenderedFields).uniqueID) as HTMLInputElement;
                const currentField: HTMLElement = target as HTMLElement;
                let signatureAdd: boolean = true;
                this.pdfViewer.annotationObjects.filter(function (item: PdfAnnotationBase): void {
                    if (!isNullOrUndefined(currentField) && item.id === target.id + '_content') {
                        signatureAdd = false;
                    }
                });
                if (!isNullOrUndefined(currentField)) {
                    const elementId: string = (currentField.offsetParent as HTMLElement).offsetParent.id.split('_')[0];
                    const signatureField: PdfAnnotationBase = (this.pdfViewer.nameTable[`${elementId}`] as PdfAnnotationBase);
                    if (target && target.offsetParent && signatureField) {
                        targetBounds = target.getBoundingClientRect() as DOMRect;
                        parentElementBounds = ((target.offsetParent as HTMLElement).offsetParent as HTMLElement).offsetParent.
                            getBoundingClientRect() as DOMRect;
                        this.pdfViewerBase.drawSignatureWithTool = true;
                        if (target.nextSibling && (target.nextSibling as HTMLElement).id.indexOf('initial') !== -1) {
                            this.pdfViewer.isInitialFieldToolbarSelection = true;
                        }
                    }
                    let currentValue: string = value ? value : this.pdfViewerBase.signatureModule.outputString;
                    if (signatureType === 'Path' && !this.pdfViewer.drawing.isPasted && !this.pdfViewer.annotation.isUndoAction) {
                        if (value && this.pdfViewerBase.signatureModule.outputString === '' && (typeof value === 'string' && value.trim().startsWith('['))) {
                            const parsenew: Object[] = JSON.parse(currentValue);
                            const newArray: Object[] = splitArrayCollection(parsenew);
                            currentValue = getPathString(newArray);
                        }
                    }
                    const isInitialField: boolean = this.isInitialFieldTarget(signatureField);
                    let currentFont: string = fontname ? fontname : this.pdfViewerBase.signatureModule.fontName;
                    const zoomvalue: number = this.pdfViewerBase.getZoomFactor();
                    const currentWidth: number = this.pdfViewerBase.drawSignatureWithTool ?
                        targetBounds.width / zoomvalue : parseFloat(currentField.style.width) / zoomvalue;
                    const currentHeight: number = this.pdfViewerBase.drawSignatureWithTool ?
                        targetBounds.height / zoomvalue : parseFloat(currentField.style.height) / zoomvalue;
                    const currentLeft: number = this.pdfViewerBase.drawSignatureWithTool ?
                        ((targetBounds.left - parentElementBounds.left)) / zoomvalue : parseFloat(currentField.style.left) / zoomvalue;
                    const currentTop: number = this.pdfViewerBase.drawSignatureWithTool ?
                        ((targetBounds.top - parentElementBounds.top)) / zoomvalue : parseFloat(currentField.style.top) / zoomvalue;
                    const currentPage: number = this.pdfViewerBase.drawSignatureWithTool ? target.nextElementSibling ? parseFloat(target.nextElementSibling.id.split('_')[1]) : parseFloat(currentField.id.split('_')[1]) : parseFloat(currentField.id.split('_')[1]);
                    const currentIndex: number = this.pdfViewerBase.drawSignatureWithTool ? target.nextElementSibling ? parseFloat(target.nextElementSibling.id.split('_')[2]) : parseFloat(currentField.id.split('_')[2]) : parseFloat(currentField.id.split('_')[2]);
                    let signString: string = this.pdfViewerBase.signatureModule.saveImageString;
                    let signatureFontFamily: string;
                    let signatureFontSize: number;
                    let rotateAngleString: string = ((currentField.offsetParent as HTMLElement).offsetParent as HTMLElement).style.
                        transform ?
                        ((currentField.offsetParent as HTMLElement).offsetParent as HTMLElement).style.transform : currentField.style.
                            transform;
                    rotateAngleString = rotateAngleString.substring(rotateAngleString.indexOf('(') + 1, rotateAngleString.indexOf('d'));
                    const rotateAngle: number = rotateAngleString ? parseInt(rotateAngleString, 10) : 0;
                    if (signatureType === 'Type' || signatureType === 'Text') {
                        if (!currentFont) {
                            currentFont = 'Helvetica';
                        }
                        bounds = this.getSignBounds(currentIndex, rotateAngle, currentPage, zoomvalue, currentLeft,
                                                    currentTop, currentWidth, currentHeight);
                        if (this.pdfViewer.getFieldFitMode(isInitialField) === 'Default') {
                            bounds = this.getDefaultBoundsforSign(bounds);
                        }
                        annot = {
                            id: currentField.id, bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }, pageIndex: currentPage, data: currentValue, modifiedDate: '',
                            shapeAnnotationType: 'SignatureText', opacity: 1, rotateAngle: rotateAngle, annotName: 'SignatureText', comments: [], review: { state: '', stateModel: '', modifiedDate: '', author: '' }, fontFamily: currentFont, fontSize: bounds.height / this.signatureFontSizeConstent
                        };
                        if (annot.shapeAnnotationType === 'SignatureText') {
                            const textWidth: number = this.pdfViewerBase.getTextWidth(annot.data, annot.fontSize, annot.fontFamily);
                            let widthRatio: number = 1;
                            if (textWidth > bounds.width)
                            {widthRatio = bounds.width / textWidth; }
                            annot.fontSize = this.pdfViewerBase.getFontSize(Math.floor((annot.fontSize * widthRatio)));
                        }
                        signString = annot.data;
                        signatureFontFamily = annot.fontFamily;
                        signatureFontSize = annot.fontSize;
                    } else if (signatureType === 'Image') {
                        bounds = this.getSignBounds(currentIndex, rotateAngle, currentPage, zoomvalue,
                                                    currentLeft, currentTop, currentWidth, currentHeight);
                        const newBounds: PdfBoundsModel = Object.freeze(bounds);
                        const image: HTMLImageElement = new Image();
                        const currentTarget: HTMLElement = target;
                        image.src = currentValue;
                        const isCollaborativeImport: boolean = proxy.pdfViewer.formFieldsModule &&
                            proxy.pdfViewer.formFieldsModule.isCollaborativeImport;
                        image.onload = function (): void {
                            const editableBounds: PdfBoundsModel = Object.isFrozen(newBounds) ? { ...newBounds } : newBounds;
                            // The image loads asynchronously, after the collaborative import flag is reset.
                            if (isCollaborativeImport && proxy.pdfViewer.formFieldsModule) {
                                proxy.pdfViewer.formFieldsModule.isCollaborativeImport = true;
                            }
                            try {
                                proxy.imageOnLoad(editableBounds, image, currentValue, currentPage, rotateAngle,
                                                  currentField, signatureField, signString, signatureFontFamily,
                                                  signatureFontSize, currentTarget, fieldName);
                            } finally {
                                if (isCollaborativeImport && proxy.pdfViewer.formFieldsModule) {
                                    proxy.pdfViewer.formFieldsModule.isCollaborativeImport = false;
                                }
                            }
                        };
                    }
                    else {
                        if ((currentValue.indexOf('base64')) !== -1) {
                            bounds = this.getSignBounds(currentIndex, rotateAngle, currentPage, zoomvalue,
                                                        currentLeft, currentTop, currentWidth, currentHeight);
                            if (this.pdfViewer.getFieldFitMode(isInitialField) === 'Default') {
                                bounds = this.getDefaultBoundsforSign(bounds);
                            }
                            annot = {
                                id: currentField.id, bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }, pageIndex: currentPage, data: currentValue, modifiedDate: '',
                                shapeAnnotationType: 'SignatureImage', opacity: 1, rotateAngle: rotateAngle, annotName: 'SignatureField', comments: [], review: { state: '', stateModel: '', modifiedDate: '', author: '' }
                            };
                            signString = annot.data;
                        } else {
                            if (!isNullOrUndefined(signBounds)) {
                                bounds = signBounds;
                            }
                            else if (this.pdfViewer.getFieldFitMode(isInitialField) === 'Default') {
                                const signatureBounds: PdfBoundsModel = this.pdfViewerBase.signatureModule.
                                    updateSignatureAspectRatio(currentValue, false, currentField, null, isInitialField);
                                bounds = this.getSignBounds(currentIndex, rotateAngle, currentPage, zoomvalue,
                                                            currentLeft, currentTop, signatureBounds.width, signatureBounds.height, true);
                                bounds.x = bounds.x + signatureBounds.left;
                                bounds.y = bounds.y + signatureBounds.top;
                            } else {
                                bounds = this.getSignBounds(currentIndex, rotateAngle, currentPage, zoomvalue,
                                                            currentLeft, currentTop, currentWidth, currentHeight);
                            }
                            annot = {
                                id: currentField.id, bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }, pageIndex: currentPage, data: currentValue, modifiedDate: '',
                                shapeAnnotationType: 'Path', opacity: 1, rotateAngle: rotateAngle, annotName: 'SignatureField', comments: [], review: { state: '', stateModel: '', modifiedDate: '', author: '' }
                            };
                        }
                    }
                    if (this.pdfViewerBase.drawSignatureWithTool && signatureField && signatureType !== 'Image') {
                        annot.id = signatureField.id + '_content';
                        const obj: PdfAnnotationBaseModel = this.pdfViewer.add(annot as PdfAnnotationBase);
                        if (signatureField.wrapper.children[1] && obj.wrapper.id === signatureField.wrapper.children[1].id) {
                            if (!isNullOrUndefined(signatureField.wrapper.children[1]) && signatureField.wrapper.children[1].relativeMode === 'Point') {
                                signatureField.wrapper.children.splice(1, 1);
                            }
                        }
                        signatureField.wrapper.children.push(obj.wrapper);
                    } else if (signatureType !== 'Image') {
                        this.pdfViewer.add(annot as PdfAnnotationBase);
                    }
                    if (annot && annot.shapeAnnotationType === 'Path' && currentValue !== '') {
                        this.pdfViewerBase.currentSignatureAnnot = annot;
                        const position: { currentHeight: number, currentWidth: number,
                            currentLeft: number, currentTop: number } = { currentHeight: currentHeight, currentWidth: currentWidth,
                            currentLeft: currentLeft, currentTop: currentTop };
                        this.pdfViewerBase.signatureModule.addSignatureCollection(bounds, position);
                        signString = this.pdfViewerBase.signatureModule.saveImageString;
                        this.pdfViewerBase.currentSignatureAnnot = null;
                    }
                    if (signatureType !== 'Image') {
                        const canvass: HTMLElement = this.pdfViewerBase.getAnnotationCanvas('_annotationCanvas_', currentPage);
                        this.pdfViewer.renderDrawing(canvass as HTMLCanvasElement, currentPage);
                        this.pdfViewerBase.signatureModule.showSignatureDialog(false);
                        if (currentField.className === 'e-pdfviewer-signatureformfields e-pv-signature-focus') {
                            currentField.className = 'e-pdfviewer-signatureformfields-signature e-pv-signature-focus';
                        } else {
                            currentField.className = 'e-pdfviewer-signatureformfields-signature';
                        }
                        this.updateSignatureIndicator(currentField, true);
                        if (this.pdfViewerBase.drawSignatureWithTool && signatureField) {
                            const key: string = (target.offsetParent as HTMLElement).offsetParent.id.split('_')[0] + '_content';
                            annot.bounds = { x: bounds.x * zoomvalue, y: bounds.y * zoomvalue,
                                width: bounds.width * zoomvalue, height: bounds.height * zoomvalue };
                            this.updateSignatureDataInSession(annot, key);
                        } else {
                            this.updateDataInSession(currentField, annot.data, annot.bounds, signatureFontFamily, signatureFontSize);
                        }
                        currentField.style.pointerEvents = 'none';
                        if (this.pdfViewer.annotation && !this.pdfViewer.annotation.isUndoActionImageLoad) {
                            this.pdfViewer.annotation.addAction(annot.pageIndex, null, annot, 'FormField Value Change', '', annot, annot);
                        }
                        if (annot.shapeAnnotationType === 'Path' || annot.shapeAnnotationType === 'SignatureText') {
                            this.pdfViewer.fireSignatureAdd(annot.pageIndex, annot.id, annot.shapeAnnotationType,
                                                            annot.bounds, annot.opacity, null, null, signString);
                        }
                        this.pdfViewer.fireFocusOutFormField(!isNullOrUndefined((currentField as HTMLInputElement).name) ? (
                            currentField as HTMLInputElement).name : fieldName,
                                                             currentValue);
                        if (this.pdfViewer.annotation) {
                            this.pdfViewer.annotation.isUndoActionImageLoad = false;
                        }
                    }
                }
            }
        }
        if (signatureType !== 'Image'){
            this.pdfViewerBase.signatureModule.hideSignaturePanel();
            this.pdfViewerBase.drawSignatureWithTool = false;
            this.pdfViewer.isInitialFieldToolbarSelection = false;
        }
    }

    private isInitialFieldTarget(signatureField: PdfAnnotationBase): boolean {
        return this.pdfViewer.isInitialFieldToolbarSelection || this.pdfViewerBase.isInitialField === true ||
            (!isNullOrUndefined(signatureField) && signatureField.formFieldAnnotationType === 'InitialField');
    }

    //  EJ2-62918- Image signature width is wrong while adding programmatically and it is fixed by adding an onload event.
    //  A function was added and it was called
    private imageOnLoad(bounds: PdfBoundsModel, image: HTMLImageElement, currentValue: string, currentPage: number,
                        rotateAngle: number, currentField: HTMLElement, signatureField: PdfAnnotationBase,
                        signString: string, signatureFontFamily: string,
                        signatureFontSize: number, target: HTMLElement, fieldName: string): void {
        if (target && target.offsetParent && signatureField) {
            this.pdfViewerBase.drawSignatureWithTool = true;
            if (target.nextSibling && (target.nextSibling as HTMLElement).id.indexOf('initial') !== -1) {
                this.pdfViewer.isInitialFieldToolbarSelection = true;
            }
        }
        if (this.pdfViewer.getFieldFitMode(this.isInitialFieldTarget(signatureField)) === 'Default'){
            const padding: number = Math.min(bounds.height / this.paddingDifferenceValue, bounds.width / this.paddingDifferenceValue);
            const maxHeight: number = bounds.height - padding;
            const maxWidth: number = bounds.width - padding;
            const imageWidth: number = image.width;
            const imageHeight: number = image.height;
            const beforeWidth: number = bounds.width;
            const beforeHeight: number = bounds.height;
            const ratio: number = Math.min(maxWidth / imageWidth, maxHeight / imageHeight);
            bounds.width = imageWidth * ratio;
            bounds.height = imageHeight * ratio;
            bounds.x = bounds.x + (beforeWidth - bounds.width) / 2;
            bounds.y = bounds.y + (beforeHeight - bounds.height) / 2;
        }
        const annot: PdfAnnotationBaseModel = {
            id: currentField.id, bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }, pageIndex: currentPage, data: currentValue, modifiedDate: '',
            shapeAnnotationType: 'SignatureImage', opacity: 1, rotateAngle: rotateAngle, annotName: 'SignatureField', comments: [], review: { state: '', stateModel: '', modifiedDate: '', author: '' }
        };
        signString = annot.data;
        if (this.pdfViewerBase.drawSignatureWithTool && signatureField) {
            annot.id = signatureField.id + '_content';
            const obj: PdfAnnotationBaseModel = this.pdfViewer.add(annot as PdfAnnotationBase);
            if (signatureField.wrapper.children[1] && obj.wrapper.id === signatureField.wrapper.children[1].id) {
                if (!isNullOrUndefined(signatureField.wrapper.children[1]) && signatureField.wrapper.children[1].relativeMode === 'Point') {
                    signatureField.wrapper.children.splice(1, 1);
                }
            }
            signatureField.wrapper.children.push(obj.wrapper);
        } else {
            this.pdfViewer.add(annot as PdfAnnotationBase);
        }
        const canvass: HTMLElement = this.pdfViewerBase.getAnnotationCanvas('_annotationCanvas_', currentPage);
        this.pdfViewer.renderDrawing(canvass as HTMLCanvasElement, currentPage);
        this.pdfViewerBase.signatureModule.showSignatureDialog(false);
        if (currentField.className === 'e-pdfviewer-signatureformfields e-pv-signature-focus') {
            currentField.className = 'e-pdfviewer-signatureformfields-signature e-pv-signature-focus';
        } else {
            currentField.className = 'e-pdfviewer-signatureformfields-signature';
        }
        this.updateSignatureIndicator(currentField, true);
        if (this.pdfViewerBase.drawSignatureWithTool && signatureField) {
            const zoomvalue: number = this.pdfViewerBase.getZoomFactor();
            const key: string = (target.offsetParent as HTMLElement).offsetParent.id.split('_')[0] + '_content';
            annot.bounds = {x: bounds.x * zoomvalue, y: bounds.y * zoomvalue, width: bounds.width * zoomvalue,
                height : bounds.height * zoomvalue };
            this.updateSignatureDataInSession(annot, key);
        } else {
            this.updateDataInSession(currentField, annot.data, annot.bounds, signatureFontFamily, signatureFontSize);
        }
        currentField.style.pointerEvents = 'none';
        if (this.pdfViewer.annotation && !this.pdfViewer.annotation.isUndoActionImageLoad) {
            this.pdfViewer.annotation.addAction(annot.pageIndex, null, annot, 'FormField Value Change', '', annot, annot);
        }
        if ( annot.shapeAnnotationType === 'SignatureImage'){
            this.pdfViewer.fireSignatureAdd(annot.pageIndex, annot.id, annot.shapeAnnotationType, annot.bounds,
                                            annot.opacity, null, null, signString);
        }
        this.pdfViewer.fireFocusOutFormField(!isNullOrUndefined((currentField as HTMLInputElement).name) ? (
            currentField as HTMLInputElement).name : fieldName,
                                             currentValue);
        this.pdfViewerBase.signatureModule.hideSignaturePanel();
        this.pdfViewerBase.drawSignatureWithTool = false;
        this.pdfViewer.isInitialFieldToolbarSelection = false;
        this.pdfViewer.annotation.isUndoActionImageLoad = false;
    }

    /**
     * @param {PdfAnnotationBaseModel} annot - It describes the signature annotation to be updated
     * @param {string} key - It describes the session storage key
     * @param {boolean} isExistingFieldRender - It describes whether the signature is being rendered from an existing field value during document load.
     * @returns {void}
     */
    public updateSignatureDataInSession(annot: PdfAnnotationBaseModel, key: string, isExistingFieldRender?: boolean): void {
        const data: string = this.pdfViewerBase.getItemFromSessionStorage('_formDesigner');
        const formFieldsData: IFormFieldCollection[] = JSON.parse(data);
        // A drawn signature added on a rotated page is rotated with the page and keeps its bounds and strokes in the
        // unrotated frame. A signature loaded from the document keeps them in the displayed frame, which is the frame
        // the save expects, so the saved record is turned into the displayed frame as well.
        const pageRotation: number = this.pdfViewerBase.pageSize[annot.pageIndex] ?
            this.pdfViewerBase.pageSize[annot.pageIndex].rotation : 0;
        const isRotatedPathSign: boolean = annot.shapeAnnotationType === 'Path' && pageRotation !== 0 &&
            annot.rotateAngle === pageRotation * 90;
        let signatureBound: PdfBoundsModel = annot.bounds;
        if (isRotatedPathSign && pageRotation !== 2) {
            signatureBound = { x: annot.bounds.x + annot.bounds.width / 2 - annot.bounds.height / 2,
                y: annot.bounds.y + annot.bounds.height / 2 - annot.bounds.width / 2,
                width: annot.bounds.height, height: annot.bounds.width };
        }
        if (!isNullOrUndefined(formFieldsData)){
            for (let i: number = 0; i < formFieldsData.length; i++) {
                if (formFieldsData[parseInt(i.toString(), 10)].Key === key) {
                    const formFieldIndex: number = this.pdfViewer.formFieldCollection.findIndex((el: PdfFormFieldBaseModel) => el.id ===
                        (formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).id.split('_')[0]);
                    if (annot.shapeAnnotationType === 'SignatureText') {
                        (formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).signatureType = 'Text';
                        (this.pdfViewer.nameTable[`${key}`.split('_')[0]] as PdfFormFieldBaseModel).signatureType = 'Text';
                        (this.pdfViewerBase.formFieldCollection[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).signatureType = 'Text';
                        (this.pdfViewer.nameTable[`${key}`] as PdfFormFieldBaseModel).signatureType = 'Text';
                        (formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).fontFamily = annot.fontFamily === 'TimesRoman' ? 'Times New Roman' : annot.fontFamily;
                        (this.pdfViewerBase.formFieldCollection[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel)
                            .fontFamily = annot.fontFamily;
                        (this.pdfViewer.nameTable[`${key}`] as PdfFormFieldBaseModel).fontFamily = annot.fontFamily;
                        (this.pdfViewer.nameTable[`${key}`.split('_')[0]] as PdfFormFieldBaseModel).fontFamily = annot.fontFamily;
                        (formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).fontSize = annot.fontSize;
                        (this.pdfViewerBase.formFieldCollection[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel)
                            .fontSize = annot.fontSize;
                        (this.pdfViewer.nameTable[`${key}`] as PdfFormFieldBaseModel).fontSize = annot.fontSize;
                        (this.pdfViewer.nameTable[`${key}`.split('_')[0]] as PdfFormFieldBaseModel).fontSize = annot.fontSize;
                        if (formFieldIndex > -1) {
                            this.pdfViewer.formFieldCollection[parseInt(formFieldIndex.toString(), 10)].signatureType = 'Text';
                        }
                    } else if (annot.shapeAnnotationType === 'SignatureImage') {
                        (formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).signatureType = 'Image';
                        (formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).fontFamily = 'Helvetica';
                        (this.pdfViewerBase.formFieldCollection[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).signatureType = 'Image';
                        (this.pdfViewerBase.formFieldCollection[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).fontFamily = 'Helvetica';
                        (this.pdfViewer.nameTable[`${key}`] as PdfFormFieldBaseModel).signatureType = 'Image';
                        if (formFieldIndex > -1) {
                            this.pdfViewer.formFieldCollection[parseInt(formFieldIndex.toString(), 10)].signatureType = 'Image';
                        }
                    } else {
                        (formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).signatureType = 'Path';
                        (this.pdfViewerBase.formFieldCollection[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).signatureType = 'Path';
                        (this.pdfViewer.nameTable[`${key}`] as PdfFormFieldBaseModel).signatureType = 'Path';
                        if (formFieldIndex > -1) {
                            this.pdfViewer.formFieldCollection[parseInt(formFieldIndex.toString(), 10)].signatureType = 'Path';
                        }
                    }
                    (formFieldsData[parseInt(i.toString(), 10)].FormField as IFormField).signatureBound = signatureBound;
                    (this.pdfViewerBase.formFieldCollection[parseInt(i.toString(), 10)].FormField as
                                                                     IFormField).signatureBound = signatureBound;
                    ((this.pdfViewer.nameTable)[`${key}`]  as IFormField).signatureBound = signatureBound;
                    if (formFieldIndex > -1) {
                        (this.pdfViewer.formFieldCollection[parseInt(formFieldIndex.toString(), 10)] as
                                                                     IFormField).signatureBound = signatureBound;
                    }
                    if (annot.shapeAnnotationType === 'Path') {
                        const collectionData: object[] = processPathData(annot.data);
                        const csData: object[] = splitArrayCollection(collectionData);
                        const recordedData: object[] = isRotatedPathSign ?
                            this.rotateSignaturePath(csData as PathSegment[], annot.rotateAngle) : csData;
                        (formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).value =
                            JSON.stringify(recordedData);
                        (this.pdfViewer.nameTable[`${key}`] as PdfFormFieldBaseModel).value = annot.data;
                        (this.pdfViewer.nameTable[key.split('_')[0]] as PdfFormFieldBaseModel).value = annot.data;
                        (this.pdfViewerBase.formFieldCollection[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel)
                            .value = JSON.stringify(recordedData);
                        if (formFieldIndex > -1) {
                            this.pdfViewer.formFieldCollection[parseInt(formFieldIndex.toString(), 10)].value =
                                JSON.stringify(recordedData);
                        }
                    } else {
                        (formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel).value = annot.data;
                        (this.pdfViewerBase.formFieldCollection[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel)
                            .value = annot.data;
                        (this.pdfViewer.nameTable[key.split('_')[0]] as PdfFormFieldBaseModel).value = annot.data;
                        (this.pdfViewer.nameTable[`${key}`] as PdfFormFieldBaseModel).value = annot.data;
                        if (formFieldIndex > -1) {
                            this.pdfViewer.formFieldCollection[parseInt(formFieldIndex.toString(), 10)].value = annot.data;
                        }
                    }
                    this.pdfViewer.formDesigner.updateFormFieldCollections(
                        formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel);
                    if (!isExistingFieldRender) {
                        this.pdfViewer.formDesigner.updateFormFieldPropertiesChanges('formFieldPropertiesChange', formFieldsData[parseInt(i.toString(), 10)].FormField as PdfFormFieldBaseModel, true, false, false,
                                                                                     false, false, false, false, false, false, false, false, false, false, false, false, false,  '', formFieldsData[parseInt(i.toString(), 10)].FormField.value);
                    }
                }
                if (formFieldsData[parseInt(i.toString(), 10)].Key === annot.id) {
                    (formFieldsData[parseInt(i.toString(), 10)].FormField as IFormField).signatureBound = signatureBound;
                }
            }
        }
        this.pdfViewerBase.setItemInSessionStorage(formFieldsData, '_formDesigner');
    }

    /**
     * @param {PdfBoundsModel} bounds - It describes about the bounds
     * @private
     * @returns {PdfBoundsModel} - PdfBoundsModel
     */
    public getDefaultBoundsforSign(bounds: PdfBoundsModel): PdfBoundsModel{
        return { x: bounds.x + 4, y: bounds.y + 4, width: bounds.width - 8, height: bounds.height - 8 };
    }

    /**
     * @param {number} currentIndex - It describes about the current index
     * @param {number} rotateAngle - It describes about the rorate angle
     * @param {number} currentPage - It describes about the current page
     * @param {number} zoomvalue - It describes about the zoom value
     * @param {number} currentLeft - It describes about the current left
     * @param {number} currentTop - It describes about the current top
     * @param {number} currentWidth - It describes about the current width
     * @param {number} currentHeight - It describes about the current height
     * @param {boolean} isDraw - It describes about the isDraw
     * @private
     * @returns {PdfBoundsModel} - PdfBoundsModel
     */
    public getSignBounds(currentIndex: number, rotateAngle: number, currentPage: number, zoomvalue: number,
                         currentLeft: number, currentTop: number, currentWidth: number, currentHeight: number,
                         isDraw?: boolean): PdfBoundsModel {
        let bounds: PdfBoundsModel;
        const signatureId: string = this.pdfViewer.isInitialFieldToolbarSelection ? 'initialIcon' : 'signIcon';
        const signIcon: HTMLElement = document.getElementById(signatureId + '_' + currentPage + '_' + currentIndex);
        const signLeft: number = signIcon ? parseFloat(signIcon.style.left) * zoomvalue : 0;
        let difference: number = (currentLeft * zoomvalue) - (signLeft / zoomvalue);
        if (rotateAngle === 90 || rotateAngle === 270) {
            this.rotateAngle = 0;
            if (signIcon.style.left !== '') {
                if (isDraw) {
                    return bounds = { x: currentLeft - (difference / zoomvalue) - zoomvalue,
                        y: currentTop + (difference / zoomvalue) + zoomvalue, width: currentWidth, height: currentHeight };
                }
                else {
                    return bounds = { x: currentLeft - (difference / zoomvalue) - zoomvalue,
                        y: currentTop + (difference / zoomvalue) + zoomvalue, width: currentHeight, height: currentWidth };
                }
            }
            else {
                difference = 10;
                if (isDraw) {
                    return bounds = { x: currentLeft - currentWidth, y: currentTop + currentWidth,
                        width: currentHeight, height: currentWidth };
                } else {
                    return bounds = { x: currentLeft - currentWidth - difference / 2, y: currentTop + currentWidth + difference,
                        width: currentHeight, height: currentWidth };
                }
            }
        } else {
            this.rotateAngle = 0;
            return bounds = { x: currentLeft, y: currentTop, width: currentWidth, height: currentHeight };
        }
    }

    /**
     * @param {Element} target - It describes about the target
     * @param {string} signaturePath - It describes about the signature path
     * @param {PdfBoundsModel} signatureBounds - It describes about the signature bounds
     * @param {string} signatureFontFamily - It describes about the signature font family
     * @param {number} signatureFontSize   - It describes about the signature font size
     * @param {boolean} isUpdateSameField - It describes about the isUpdateSameField
     * @private
     * @returns {void}
     */
    public updateDataInSession(target: Element | HTMLElement | HTMLInputElement | PdfRenderedFields, signaturePath?: string,
                               signatureBounds?: PdfBoundsModel, signatureFontFamily?: string,
                               signatureFontSize?: number, isUpdateSameField: boolean = false): void {
        this.updateDataInSessionCore(target, signaturePath, signatureBounds, signatureFontFamily, signatureFontSize, isUpdateSameField);
        // Every committed value flows through here; refresh the calculated fields from the new session.
        if (this.pdfViewer.formFieldsModule && !this.pdfViewer.formDesignerModule) {
            this.pdfViewer.formFieldsModule.recalculateFields();
        }
    }

    private updateDataInSessionCore(target: Element | HTMLElement | HTMLInputElement | PdfRenderedFields, signaturePath?: string,
                                    signatureBounds?: PdfBoundsModel, signatureFontFamily?: string,
                                    signatureFontSize?: number, isUpdateSameField: boolean = false): void {
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        let filterFields: PdfRenderedFields[] = [];
        let fieldsByName: string = ' ';
        let filterFieldName: string[] = [];
        let filterArrayLength: number = 0;
        const data: string = this.pdfViewerBase.getItemFromSessionStorage('_formfields');
        if (data && !this.pdfViewer.formDesignerModule){
            const FormFieldsData: PdfRenderedFields[] = JSON.parse(data);
            filterFields = FormFieldsData.filter((item: PdfRenderedFields) => item.uniqueID === (target as HTMLElement).id);
            if (filterFields.length > 0){
                fieldsByName = filterFields[0].FieldName;
                filterFieldName = FormFieldsData.filter((item: PdfRenderedFields) => item.FieldName === fieldsByName).
                    map((item: PdfRenderedFields) => item.FieldName);
                filterArrayLength = filterFieldName.length;
            }
            for (let m: number = 0; m < FormFieldsData.length; m++) {
                const currentData: PdfRenderedFields = FormFieldsData[parseInt(m.toString(), 10)];
                if (currentData.uniqueID === (target as HTMLInputElement).id || fieldsByName === currentData.FieldName ) {
                    if (target && (target as HTMLInputElement).type === 'text' || (target as HTMLInputElement).type === 'password' || (target as HTMLInputElement).type === 'textarea') {
                        const signField: HTMLElement = target as HTMLElement;
                        if (signField.classList.contains('e-pdfviewer-signatureformfields') || signField.classList.contains('e-pdfviewer-signatureformfields-signature')) {
                            if (signaturePath) {
                                currentData.Value = signaturePath;
                            }
                            if (signatureBounds) {
                                if (!isNullOrUndefined(currentData.uniqueID) && fieldsByName === currentData.FieldName
                                    && (target as HTMLInputElement).id === currentData.uniqueID) {
                                    currentData.Bounds = signatureBounds as IFormFieldBound;
                                }
                                else {
                                    const boundWidth: number = this.ConvertPointToPixel(currentData.LineBounds.Width);
                                    const boundHeight: number = this.ConvertPointToPixel(currentData.LineBounds.Height);
                                    const boundX: number = this.ConvertPointToPixel(currentData.LineBounds.X);
                                    const boundY: number = this.ConvertPointToPixel(currentData.LineBounds.Y);
                                    const currentHeight: number = signatureBounds.height;
                                    const currenWidth: number = signatureBounds.width;
                                    const newX: number = boundX + ((boundWidth - currenWidth) / 2);
                                    const newY: number = boundY + ((boundHeight - currentHeight) / 2);
                                    (currentData.Bounds as PdfBoundsModel) = { x : newX, y: newY, height: currentHeight,
                                        width: currenWidth};
                                }
                            }
                            if (signatureFontFamily) {
                                currentData.FontFamily = signatureFontFamily;
                                currentData.FontSize = signatureFontSize;
                            }
                        } else {
                            currentData.Text = (target as HTMLInputElement).value;
                            currentData.Value = (target as HTMLInputElement).value;
                            if (!isNullOrUndefined((target as {multiline?: boolean}).multiline)) {
                                currentData.Multiline = (target as {multiline?: boolean}).multiline;
                            }
                        }
                    } else if ((target as HTMLInputElement).type === 'radio') {
                        if (currentData.uniqueID === (target as HTMLInputElement).id) {
                            const targetRadioButton: string = (target as HTMLInputElement).id;
                            const filterRadioButtonSameName: PdfRenderedFields[] = FormFieldsData.filter(
                                (sameNameRadioButtonField: PdfRenderedFields) => (sameNameRadioButtonField.GroupName === (target as HTMLInputElement).name) && sameNameRadioButtonField.Name === 'RadioButton');
                            for (let l: number = 0; l < filterRadioButtonSameName.length; l++) {
                                const currentType: PdfRenderedFields = filterRadioButtonSameName[parseInt(l.toString(), 10)];
                                if (currentType.uniqueID !== targetRadioButton) {
                                    currentType.Selected = false;
                                }
                                const currentTarget: HTMLElement = document.getElementById(currentType.uniqueID);
                                if (currentTarget) {
                                    if (targetRadioButton !== currentTarget.id) {
                                        // Clears the `Selected` flag that the field data keeps as an expando on the element.
                                        const radioElement: HTMLElement & { Selected?: boolean } = currentTarget;
                                        radioElement.Selected = false;
                                    }
                                }
                            }
                            if (currentData.Value === '' || currentData.Value !== (target as HTMLInputElement).value) {
                                currentData.Value = (target as HTMLInputElement).value;
                            }
                            if ((target as HTMLInputElement).value === currentData.Value
                                || (target as HTMLInputElement).id === currentData.uniqueID) {
                                currentData.Selected = true;
                                if (!isNullOrUndefined((target as {selected?: boolean}).selected)) {
                                    currentData.Selected = (target as {selected?: boolean}).selected;
                                }
                                break;
                            }
                            else {
                                currentData.Selected = false;
                            }
                        }
                    } else if ((target as HTMLInputElement).type === 'checkbox') {
                        const targetCheckBox : string = (target as HTMLInputElement).id;
                        const filterCheckBoxSameName : PdfRenderedFields[] = FormFieldsData.filter((sameNameCheckboxField: PdfRenderedFields) => (sameNameCheckboxField.GroupName === (target as HTMLInputElement).name) && sameNameCheckboxField.Name === 'CheckBox');
                        for (let l: number = 0; l < filterCheckBoxSameName.length; l++) {
                            const currentType: PdfRenderedFields = filterCheckBoxSameName[parseInt(l.toString(), 10)];
                            const currentTarget: HTMLInputElement = document.getElementById(currentType.uniqueID) as HTMLInputElement;
                            if (currentTarget && currentTarget.id === currentData.uniqueID) {
                                currentData.Selected = currentTarget.checked ? true : false;
                            } else if (!currentTarget) {
                                if ((target as HTMLInputElement).value === currentData.Value
                                    && (target as HTMLInputElement).name === currentData.GroupName) {
                                    currentData.Selected = (target as HTMLInputElement).checked ? true : false;
                                } else {
                                    currentData.Selected = false;
                                }
                            }
                        }
                        if ((target as HTMLInputElement).id === currentData.uniqueID) {
                            currentData.Selected = (target as HTMLInputElement).checked ? true : false;
                        }
                        if (currentData.Value === ''){
                            currentData.Value = (target as HTMLInputElement).value;
                        }
                    } else if ((target as HTMLInputElement).type === 'select-one' && (target as HTMLInputElement).size === 0) {
                        if ((target as HTMLSelectElement).selectedIndex < 0) {
                            (target as HTMLSelectElement).selectedIndex = currentData.selectedIndex;
                        }
                        const currentValue: string = optionRawText((target as HTMLSelectElement).options[(
                            target as HTMLSelectElement).selectedIndex]);
                        const childrens: HTMLCollection = (target as HTMLInputElement).children;
                        for (let k: number = 0; k < childrens.length; k++) {
                            if (optionRawText(childrens[parseInt(k.toString(), 10)] as HTMLOptionElement) === currentValue) {
                                currentData.SelectedValue = currentValue;
                                currentData.selectedIndex = (target as HTMLSelectElement).selectedIndex;
                            }
                        }
                        const ddIndex: number = currentData.ComboBoxList ? currentData.ComboBoxList.findIndex((item: TextItem) =>
                            (item.itemValue) === (target as HTMLInputElement).value
                        ) : 0;
                        currentData.selectedIndex = ddIndex > -1 ? ddIndex : (target as HTMLSelectElement).selectedIndex;
                        currentData.SelectedList = [currentData.selectedIndex];
                    } else if ((target as HTMLInputElement).type === 'select-multiple' || (target as HTMLInputElement).size > 0) {
                        const currentValue: HTMLCollectionOf<HTMLOptionElement> = (target as HTMLSelectElement).selectedOptions;
                        currentData.SelectedList = [];
                        for (let z: number = 0; z < currentValue.length; z++) {
                            const childrens: HTMLCollection = (target as HTMLInputElement).children;
                            for (let k: number = 0; k < childrens.length; k++) {
                                if (childrens[parseInt(k.toString(), 10)] === currentValue[parseInt(z.toString(), 10)]) {
                                    currentData.SelectedList.push(k);
                                }
                            }
                        }
                        currentData.SelectedValue = (target as HTMLInputElement).value;
                        const index: number = currentData.TextList ? currentData.TextList.findIndex((item: TextItem) =>
                            (item.itemValue) === (target as HTMLInputElement).value
                        ) : 0;
                        currentData.selectedIndex = index > -1 ? index : 0;
                        currentData.SelectedList = [currentData.selectedIndex];
                    }
                    if ((target as HTMLInputElement).disabled) {
                        currentData.IsReadonly = true;
                    }
                    currentData.IsRequired = (target as {Required?: boolean}).Required ? (target as {Required?: boolean}).Required : ((
                        target as {required?: boolean}).required ? (target as {required?: boolean}).required : false);
                    currentData.ToolTip = (target as {tooltip?: string}).tooltip ? (target as {tooltip?: string}).tooltip : '';
                    this.pdfViewerBase.signatureModule.updateFormFieldsCollection(currentData);
                    filterArrayLength--;
                    if (filterArrayLength === 0)
                    {break; }
                } else if (!isUpdateSameField) {
                    if (target && (target as HTMLInputElement).getAttribute('list') != null && (target as HTMLInputElement).type === 'text' && currentData.uniqueID === (target as HTMLInputElement).list.id) {
                        currentData.SelectedValue = (target as HTMLInputElement).value;
                    }
                } else if (isUpdateSameField) {
                    currentData.SelectedValue = (target as PdfRenderedFields).Text;
                }
                this.pdfViewerBase.signatureModule.updateFormFieldsCollection(currentData);
            }
            this.pdfViewerBase.sessionStorageManager.removeItem(this.pdfViewerBase.documentId + '_formfields');
            this.pdfViewerBase.setItemInSessionStorage(FormFieldsData, '_formfields');
        }
        if (this.pdfViewer.formDesignerModule && target && (target as HTMLInputElement).id) {
            const selectedItem: PdfFormFieldBaseModel = this.pdfViewer.nameTable[(target as HTMLInputElement).id.split('_')[0]];
            if (selectedItem && selectedItem.wrapper && selectedItem.wrapper.children[0]) {
                selectedItem.value = (target as HTMLInputElement).value;
                const point: PointModel = cornersPointsBeforeRotation(selectedItem.wrapper.children[0]).topLeft;
                this.pdfViewer.formDesignerModule.
                    updateFormDesignerFieldInSessionStorage(point, selectedItem.wrapper.children[0] as DiagramHtmlElement,
                                                            selectedItem.formFieldAnnotationType, selectedItem);
            }
        }
    }

    /**
     * Shows or hides the signature/initial indicator label of a field.
     * The label is shown only while the field holds no value and is hidden as soon as
     * a signature/initial is captured, so that it never overlaps the drawn content.
     *
     * @param {HTMLElement} fieldElement - The signature/initial field element
     * @param {boolean} isHidden - Whether the indicator label has to be hidden
     * @public
     * @returns {void}
     */
    public updateSignatureIndicator(fieldElement: HTMLElement, isHidden: boolean): void {
        if (!fieldElement) {
            return;
        }
        const indicatorElement: HTMLElement = this.getSignatureIndicatorElement(fieldElement);
        if (indicatorElement) {
            indicatorElement.style.visibility = isHidden ? 'hidden' : 'visible';
        }
    }

    /**
     * Resolves the signature/initial indicator label element of the given field.
     * In the viewer the field id ends with "input_pageIndex_index" and the indicator is the
     * "signIcon_pageIndex_index" element rendered on the text layer. In the designer the
     * indicator is the next sibling of the field element.
     *
     * @param {HTMLElement} fieldElement - The signature/initial field element
     * @private
     * @returns {HTMLElement} - The indicator label element, if it is present
     */
    private getSignatureIndicatorElement(fieldElement: HTMLElement): HTMLElement {
        if (!fieldElement) {
            return null;
        }
        const fieldId: string = fieldElement.id;
        if (fieldId) {
            const idParts: string[] = fieldId.split('_');
            const pageIndex: string = idParts[idParts.length - 2];
            const fieldIndex: string = idParts[idParts.length - 1];
            const indicator: HTMLElement = document.getElementById('signIcon_' + pageIndex + '_' + fieldIndex) ||
                document.getElementById('initialIcon_' + pageIndex + '_' + fieldIndex);
            if (indicator) {
                return indicator;
            }
        }
        const nextSibling: HTMLElement = fieldElement.nextElementSibling as HTMLElement;
        if (nextSibling && (nextSibling.id.indexOf('signIcon_') === 0 || nextSibling.id.indexOf('initialIcon_') === 0)) {
            return nextSibling;
        }
        const parentIndicator: HTMLElement = fieldElement.parentElement ?
            fieldElement.parentElement.querySelector('[id^="signIcon_"], [id^="initialIcon_"]') as HTMLElement : null;
        return parentIndicator;
    }

    /**
     * @param {PdfRenderedFields} formField - It describes about the form field
     * @private
     * @returns {void}
     */
    public updateFormFieldsCollection(formField: PdfRenderedFields): void {
        const type: FormFieldType = formField['Name'] as FormFieldType;
        let bounds: IFormFieldBound;
        if (formField.LineBounds) {
            if (isNullOrUndefined(formField.Bounds)) {
                bounds = this.updateBoundsValue(formField.LineBounds) as IFormFieldBound;
            }
            else {
                bounds = formField.Bounds;
            }
        }
        // A field that was edited on the client carries the client side members next to the server ones.
        const clientField: IRenderedFieldClientMembers = formField;
        const textList: TextItem[] = (formField.Name === 'DropDown') ? formField.ComboBoxList as TextItem[] : formField.TextList;
        const formFieldCollection: FormFieldModel = {
            name: this.retriveFieldName(formField), id: formField.uniqueID, isReadOnly: formField.IsReadonly,
            isRequired: formField.IsRequired, isPrint: formField.IsPrint !== false, isSelected: formField.Selected,
            isChecked: type === 'RadioButton' ? false : formField.Selected, type: type, value: type === 'ListBox' || type === 'DropDown' ?
                formField.SelectedValue : (type === 'Textbox' || type === 'Password' ) ? formField.Text : formField.Value, fontName: formField.FontFamily ? formField.FontFamily : '',
            pageIndex: formField.PageIndex, pageNumber: formField.PageIndex + 1, isMultiline: clientField.isMultiline ?
                clientField.isMultiline : formField.Multiline,
            insertSpaces: clientField.insertSpaces ?
                clientField.insertSpaces : formField.InsertSpaces,
            isTransparent: clientField.isTransparent ? clientField.isTransparent :
                formField.IsTransparent, rotateAngle: clientField.rotateAngle ? clientField.rotateAngle : formField.RotationAngle,
            selectedIndex: formField.selectedIndex ? [formField.selectedIndex] : formField.SelectedList,
            options: clientField.options ? clientField.options : textList ? textList : [],
            bounds: bounds,
            signatureType: clientField.signatureType ? clientField.signatureType : '' as unknown as SignatureType[], zIndex: formField.zIndex, tooltip: clientField.tooltip ?
                clientField.tooltip : formField.ToolTip ? formField.ToolTip : '', signatureIndicatorSettings: clientField.signatureIndicatorSettings ?
                clientField.signatureIndicatorSettings : '' as SignatureIndicatorSettingsModel
        };
        this.pdfViewer.formFieldCollections[this.pdfViewer.formFieldCollections.
            findIndex((el: FormFieldModel) => el.id === formFieldCollection.id)] = formFieldCollection;
    }

    private updateBoundsValue(lineBounds: IFormFieldBound): PdfBoundsModel | IFormFieldBound {
        const bounds: PdfBoundsModel = {
            x: this.ConvertPointToPixel(lineBounds.X), y: this.ConvertPointToPixel(lineBounds.Y),
            width: this.ConvertPointToPixel(lineBounds.Width), height: this.ConvertPointToPixel(lineBounds.Height)
        };
        return bounds;
    }

    /**
     * @param {PdfRenderedFields} currentData - It describes about the current data
     * @private
     * @returns {string} - string
     */
    public retriveFieldName(currentData: PdfRenderedFields): string {
        let currentField: string;
        switch (currentData['Name']) {
        case 'Textbox':
        case 'Password':
        case 'SignatureField':
        case 'InitialField':
            currentField = currentData.FieldName;
            break;
        case 'RadioButton':
        case 'CheckBox':
        case 'DropDown':
        case 'ListBox':
        case 'Button':
            currentField = currentData.ActualFieldName;
            break;
        }
        return currentField;
    }

    private addSignatureInPage(): void {
        if (!this.pdfViewer.fireSignatureDialogEvent('signatureDialogCreateButtonClick', this.createSignDialogArgs())) {
            return;
        }
        if (this.signaturetype === 'Draw') {
            this.addSignature();
        } else if (this.signaturetype === 'Type') {
            this.typeAddSignature();
        } else {
            this.imageAddSignature();
        }
        this.drawOutputString = '';
        this.imageOutputString = '';
    }
    private typeAddSignature(type? : string): void {
        if (this.pdfViewerBase.isToolbarSignClicked) {
            const zoomvalue: number = this.pdfViewerBase.getZoomFactor();
            let annot: PdfAnnotationBaseModel = null;
            const annotationName: string = this.pdfViewer.annotation.createGUID();
            this.pdfViewerBase.currentSignatureAnnot = null;
            this.pdfViewerBase.isSignatureAdded = true;
            const pageIndex: number = this.pdfViewerBase.currentPageNumber - 1;
            const pageDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_pageDiv_' + pageIndex);
            const thickness: number = this.pdfViewer.handWrittenSignatureSettings.thickness ?
                this.pdfViewer.handWrittenSignatureSettings.thickness : 1;
            const opacity: number = !isNullOrUndefined(this.pdfViewer.handWrittenSignatureSettings.opacity) ?
                this.pdfViewer.handWrittenSignatureSettings.opacity : 1;
            const strokeColor: string = this.pdfViewer.handWrittenSignatureSettings.strokeColor ? this.pdfViewer.handWrittenSignatureSettings.strokeColor : '#000000';
            const fontSize:  number =  16;
            let currentLeft: number = 0;
            let currentTop: number = 0;
            let currentHeight: number = 65;
            let currentWidth: number = 200;
            if (!isNullOrUndefined(this.pdfViewer.handWrittenSignatureSettings.height) && (this.pdfViewer.getFieldFitMode(this.pdfViewerBase.isInitialField) === 'Stretch' ))
            {
                currentHeight = this.pdfViewer.handWrittenSignatureSettings.height;
            }
            if (!isNullOrUndefined(this.pdfViewer.handWrittenSignatureSettings.width) && (this.pdfViewer.getFieldFitMode(this.pdfViewerBase.isInitialField) === 'Stretch' ))
            {
                currentWidth = this.pdfViewer.handWrittenSignatureSettings.width;
            }
            currentLeft = ((parseFloat(pageDiv.style.width) / 2) - (currentWidth / 2)) / zoomvalue;
            currentTop = ((parseFloat(pageDiv.style.height) / 2) - (currentHeight / 2)) / zoomvalue;
            const zoomFactor: number = this.pdfViewerBase.getZoomFactor();
            if (!this.signtypevalue) {
                this.updateSignatureTypeValue(true);
            }
            const inputValue: string = this.signtypevalue;
            if (this.pdfViewer.enableHtmlSanitizer && this.outputString) {
                this.outputString = SanitizeHtmlHelper.sanitize(this.outputString);
            }
            annot = {
                id: 'Typesign' + this.pdfViewerBase.signatureCount, bounds: {
                    left: currentLeft / zoomFactor, top: currentTop / zoomFactor, x: currentLeft / zoomFactor,
                    y: currentTop / zoomFactor, width: currentWidth, height: currentHeight
                }, pageIndex: pageIndex, dynamicText: inputValue, data: this.pdfViewerBase.signatureModule.outputString, shapeAnnotationType: 'SignatureText',
                opacity: opacity, strokeColor: strokeColor, thickness: thickness, fontSize: fontSize, fontFamily: this.fontName,
                signatureName: annotationName
            };
            this.pdfViewerBase.currentSignatureAnnot = annot;
            let checkbox: HTMLInputElement;
            if (isBlazor()) {
                checkbox = document.getElementById(this.pdfViewer.element.id + '_signatureCheckBox') as HTMLInputElement;
            } else {
                checkbox = document.getElementById('checkbox1') as HTMLInputElement;
            }
            if (checkbox && checkbox.checked) {
                this.addSignatureCollection();
            }
            this.signtypevalue = '';
            this.hideSignaturePanel();
            this.pdfViewerBase.isToolbarSignClicked = false;
        } else {
            const checkbox: HTMLInputElement = document.getElementById('checkbox') as HTMLInputElement;
            const typeCheckbox: HTMLInputElement = document.getElementById('checkbox1') as HTMLInputElement;
            const imageCheckbox: HTMLInputElement = document.getElementById('checkbox2') as HTMLInputElement;
            let isSignatureAdded: boolean = false;
            if (!isSignatureAdded) {
                this.saveDrawSignature(checkbox);
                this.saveUploadSignature(imageCheckbox);
                const canvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
                if (canvas) {
                    this.saveTypeString = canvas.toDataURL();
                }
                this.updateSignatureTypeValue();
                if (this.pdfViewer.enableHtmlSanitizer && this.textValue) {
                    this.textValue = SanitizeHtmlHelper.sanitize(this.textValue);
                }
                if (typeCheckbox && typeCheckbox.checked) {
                    if (!this.pdfViewerBase.isInitialField) {
                        this.isSaveSignature = true;
                        this.signatureImageString = this.saveTypeString;
                        this.saveSignatureTypeString = this.textValue;
                        this.issaveTypeSignature = true;
                    }
                    else {
                        this.isSaveInitial = true;
                        this.initialImageString = this.saveTypeString;
                        this.saveInitialTypeString = this.textValue;
                        this.issaveTypeInitial = true;
                    }
                }
                else {
                    if (!this.pdfViewerBase.isInitialField) {
                        this.isSaveSignature = false;
                        this.saveSignatureTypeString = '';
                        this.issaveTypeSignature = false;
                    }
                    else {
                        this.isSaveInitial = false;
                        this.saveInitialTypeString = '';
                        this.issaveTypeInitial = false;
                    }
                }
                if (!this.pdfViewerBase.isInitialField) {
                    this.signatureTypeString = this.saveTypeString;
                }
                else {
                    this.initialTypeString = this.saveTypeString;
                }
                this.drawSignature('Type', this.textValue, this.pdfViewerBase.currentTarget as HTMLElement);
                isSignatureAdded = true;
                this.hideSignaturePanel();
            }
        }
    }

    private imageAddSignature(type? : string): void {
        if (this.pdfViewerBase.isToolbarSignClicked) {
            const zoomvalue: number = this.pdfViewerBase.getZoomFactor();
            let annot: PdfAnnotationBaseModel = null;
            const annotationName: string = this.pdfViewer.annotation.createGUID();
            this.pdfViewerBase.currentSignatureAnnot = null;
            this.pdfViewerBase.isSignatureAdded = true;
            const pageIndex: number = this.pdfViewerBase.currentPageNumber - 1;
            const pageDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_pageDiv_' + pageIndex);
            const thickness: number = this.pdfViewer.handWrittenSignatureSettings.thickness ?
                this.pdfViewer.handWrittenSignatureSettings.thickness : 1;
            const opacity: number = this.pdfViewer.handWrittenSignatureSettings.opacity ?
                this.pdfViewer.handWrittenSignatureSettings.opacity : 1;
            const strokeColor: string = this.pdfViewer.handWrittenSignatureSettings.strokeColor ? this.pdfViewer.handWrittenSignatureSettings.strokeColor : '#000000';
            const fontSize:  number =  16;
            let currentLeft: number = 0;
            let currentTop: number = 0;
            const standardImageRatio: number = 100;
            let currentHeight: number = 0;
            let currentWidth: number = 0;
            if (this.pdfViewer.enableHtmlSanitizer && this.outputString) {
                this.outputString = SanitizeHtmlHelper.sanitize(this.outputString);
            }
            if (!isNullOrUndefined(this.pdfViewer.handWrittenSignatureSettings.height) && (this.pdfViewer.getFieldFitMode(this.pdfViewerBase.isInitialField) === 'Stretch' ))
            {
                currentHeight = this.pdfViewer.handWrittenSignatureSettings.height;
            }
            else if (this.signatureImageHeight >= this.signatureImageWidth)
            {
                currentHeight = ((this.signatureImageHeight / this.signatureImageHeight) * standardImageRatio);
            }
            else
            {
                currentHeight = ((this.signatureImageHeight / this.signatureImageWidth) * standardImageRatio);
            }
            if (!isNullOrUndefined(this.pdfViewer.handWrittenSignatureSettings.width) && (this.pdfViewer.getFieldFitMode(this.pdfViewerBase.isInitialField) === 'Stretch' ))
            {
                currentWidth = this.pdfViewer.handWrittenSignatureSettings.width;
            }
            else if (this.signatureImageHeight >= this.signatureImageWidth)
            {
                currentWidth = ((this.signatureImageWidth / this.signatureImageHeight) * standardImageRatio);
            }
            else
            {
                currentWidth = ((this.signatureImageWidth / this.signatureImageWidth) * standardImageRatio);
            }
            currentLeft = ((parseFloat(pageDiv.style.width) / 2) - (currentWidth / 2)) / zoomvalue;
            currentTop = ((parseFloat(pageDiv.style.height) / 2) - (currentHeight / 2)) / zoomvalue;
            const zoomFactor: number = this.pdfViewerBase.getZoomFactor();
            const inputValue: string = this.signtypevalue;
            annot = {
                id: 'Typesign' + this.pdfViewerBase.signatureCount, bounds: {
                    left: currentLeft / zoomFactor, top: currentTop / zoomFactor, x: currentLeft / zoomFactor,
                    y: currentTop / zoomFactor, width: currentWidth, height: currentHeight
                }, pageIndex: pageIndex, dynamicText: inputValue, data: this.pdfViewerBase.signatureModule.outputString, shapeAnnotationType: 'SignatureImage',
                opacity: opacity, strokeColor: strokeColor, thickness: thickness, fontSize: fontSize, fontFamily: this.fontName,
                signatureName: annotationName
            };
            this.pdfViewerBase.currentSignatureAnnot = annot;
            let checkbox: HTMLInputElement;
            if (isBlazor()) {
                checkbox = document.getElementById(this.pdfViewer.element.id + '_signatureCheckBox') as HTMLInputElement;
            } else {
                checkbox = document.getElementById('checkbox2') as HTMLInputElement;
            }
            if (checkbox && checkbox.checked) {
                this.addSignatureCollection();
            }
            this.hideSignaturePanel();
            this.pdfViewerBase.isToolbarSignClicked = false;
        } else {
            const checkbox: HTMLInputElement = document.getElementById('checkbox') as HTMLInputElement;
            const typeCheckbox: HTMLInputElement = document.getElementById('checkbox1') as HTMLInputElement;
            const imageCheckbox: HTMLInputElement = document.getElementById('checkbox2') as HTMLInputElement;
            let isSignatureAdded: boolean = false;
            if (!isSignatureAdded) {
                this.saveDrawSignature(checkbox);
                this.saveTypeSignature(typeCheckbox);
                const canvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
                if (canvas) {
                    this.saveUploadString = canvas.toDataURL();
                }
                if (this.pdfViewer.enableHtmlSanitizer && this.outputString) {
                    this.outputString = SanitizeHtmlHelper.sanitize(this.outputString);
                }
                if (imageCheckbox && imageCheckbox.checked) {
                    if (!this.pdfViewerBase.isInitialField) {
                        this.isSaveSignature = true;
                        this.signatureImageString = this.saveUploadString;
                        this.saveSignatureUploadString = this.outputString;
                        this.issaveImageSignature = true;
                    }
                    else {
                        this.isSaveInitial = true;
                        this.initialImageString = this.saveUploadString;
                        this.saveInitialUploadString = this.outputString;
                        this.issaveImageInitial = true;
                    }
                }
                else {
                    if (!this.pdfViewerBase.isInitialField) {
                        this.isSaveSignature = false;
                        this.saveSignatureUploadString = '';
                        this.issaveImageSignature = false;
                    }
                    else {
                        this.isSaveInitial = false;
                        this.saveInitialUploadString = '';
                        this.issaveImageInitial = false;
                    }
                }
                if (!this.pdfViewerBase.isInitialField) {
                    this.signatureUploadString = this.saveUploadString;
                }
                else {
                    this.initialUploadString = this.saveUploadString;
                }
                this.drawSignature('Image', '', this.pdfViewerBase.currentTarget as HTMLElement);
                isSignatureAdded = true;
                this.hideSignaturePanel();
            }
        }
    }

    private saveDrawSignature(checkbox: HTMLInputElement): void {
        if (checkbox) {
            if (checkbox.checked) {
                if (this.drawOutputString !== '') {
                    const canvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
                    this.saveImageString = canvas.toDataURL();
                    if (!this.pdfViewerBase.isInitialField) {
                        this.saveSignatureString = this.drawOutputString;
                        this.signatureDrawString = this.saveImageString;
                    }
                    else {
                        this.saveInitialString = this.drawOutputString;
                        this.initialDrawString = this.saveImageString;
                    }
                    this.checkSaveFiledSign(this.pdfViewerBase.isInitialField, true);
                }
            } else {
                if (!this.pdfViewerBase.isInitialField) {
                    this.saveSignatureString = '';
                }
                else {
                    this.saveInitialString = '';
                }
                this.checkSaveFiledSign(this.pdfViewerBase.isInitialField, false);
            }
        }
    }

    private saveTypeSignature(typeCheckbox: HTMLInputElement): void {
        if (typeCheckbox) {
            if (typeCheckbox.checked) {
                this.updateSignatureTypeValue();
                if (this.textValue !== '') {
                    if (!this.pdfViewerBase.isInitialField) {
                        this.issaveTypeSignature = true;
                        this.saveSignatureTypeString = this.textValue;
                    }
                    else {
                        this.issaveTypeInitial = true;
                        this.saveInitialTypeString = this.textValue;
                    }
                }
            } else {
                if (!this.pdfViewerBase.isInitialField) {
                    this.saveSignatureTypeString = '';
                    this.issaveTypeSignature = false;
                }
                else {
                    this.saveInitialTypeString = '';
                    this.issaveTypeInitial = false;
                }
            }
        }
    }

    private saveUploadSignature(imageCheckbox: HTMLInputElement): void {
        if (imageCheckbox) {
            if (imageCheckbox.checked) {
                const imageCanvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureuploadCanvas_') as HTMLCanvasElement;
                const uploadString: string = imageCanvas.toDataURL();
                const imageString: string = document.getElementById(this.pdfViewer.element.id + '_e-pv-upload-button').style.visibility === 'hidden' ? uploadString : '';
                if (imageString !== '') {
                    if (!this.pdfViewerBase.isInitialField) {
                        this.issaveImageSignature = true;
                        this.saveSignatureUploadString = imageString;
                    }
                    else {
                        this.issaveImageInitial = true;
                        this.saveInitialUploadString = imageString;
                    }
                }
            } else {
                if (!this.pdfViewerBase.isInitialField) {
                    this.saveSignatureUploadString = '';
                    this.issaveImageSignature = false;
                }
                else {
                    this.saveInitialUploadString = '';
                    this.issaveImageInitial = false;
                }
            }
        }
    }

    private updateSignatureTypeValue(isType?: boolean): void {
        const fontElements: NodeListOf<HTMLElement> = document.querySelectorAll<HTMLElement>('.e-pv-font-sign');
        if (fontElements) {
            for (let j: number = 0; j < fontElements.length; j++) {
                if (fontElements[parseInt(j.toString(), 10)] && fontElements[parseInt(j.toString(), 10)].style.borderColor === 'red') {
                    if (this.pdfViewerBase.isToolbarSignClicked){
                        if (isType) {
                            this.signtypevalue = fontElements[parseInt(j.toString(), 10)].textContent;
                            this.outputString = fontElements[parseInt(j.toString(), 10)].textContent;
                        }
                        else {
                            this.outputString = fontElements[parseInt(j.toString(), 10)].textContent;
                        }
                    }else{
                        if (isType){
                            this.signtypevalue = fontElements[parseInt(j.toString(), 10)].textContent;
                            this.textValue = fontElements[parseInt(j.toString(), 10)].textContent;
                        }else{
                            this.textValue = fontElements[parseInt(j.toString(), 10)].textContent;
                        }
                    }
                    try {
                        this.fontName = JSON.parse(fontElements[parseInt(j.toString(), 10)].style.fontFamily);
                    } catch (e) {
                        this.fontName = fontElements[parseInt(j.toString(), 10)].style.fontFamily;
                    }
                }
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public hideSignaturePanel(): void {
        if (this.signatureDialog) {
            this.signatureDialog.hide();
        }
    }

    private bindTypeSignatureClickEvent(): void {
        if (isBlazor()) {
            for (let i: number = 0; i < 4; i++) {
                const fontElement: HTMLElement = document.querySelector('#' + this.pdfViewer.element.id + '_font_signature' + i);
                if (fontElement) {
                    fontElement.addEventListener('click', this.typeSignatureclicked.bind(this));
                }
            }
        }
    }

    private bindDrawSignatureClickEvent(): void {
        const canvas: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_');
        if (canvas) {
            canvas.addEventListener('mousedown', this.signaturePanelMouseDown.bind(this));
            canvas.addEventListener('mousemove', this.signaturePanelMouseMove.bind(this));
            canvas.addEventListener('mouseup', this.signaturePanelMouseUp.bind(this));
            canvas.addEventListener('mouseleave', this.signaturePanelMouseUp.bind(this));
            canvas.addEventListener('touchstart', this.signaturePanelMouseDown.bind(this));
            canvas.addEventListener('touchmove', this.signaturePanelMouseMove.bind(this));
            canvas.addEventListener('touchend', this.signaturePanelMouseUp.bind(this));
        }
    }

    private typeSignatureclicked(event: MouseEvent): void {
        const eventTarget: HTMLElement = event.target as HTMLElement;
        if (eventTarget) {
            for (let i: number = 0; i < 4; i++) {
                const fontElement: HTMLElement = document.querySelector('#' + this.pdfViewer.element.id + '_font_signature' + i);
                if (fontElement) {
                    fontElement.style.borderColor = '';
                }
            }
            eventTarget.style.borderColor = 'red';
            this.outputString = eventTarget.textContent;
            try {
                this.fontName = JSON.parse(eventTarget.style.fontFamily);
            } catch (e) {
                this.fontName = eventTarget.style.fontFamily;
            }
            this.enableCreateButton(false);
        }
    }

    private createSignatureCanvas(): HTMLElement {
        const previousField: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_');
        const field: HTMLElement = document.getElementById(this.pdfViewer.element.id + 'Signature_appearance');
        if (previousField) {
            previousField.remove();
        }
        if (field) {
            field.remove();
        }
        let canvasHeight: number = 305;
        const viewerHeight: number = this.pdfViewer.element.clientHeight;
        if (viewerHeight <= 500) {
            canvasHeight = 250;
        } else if (viewerHeight > 500 && viewerHeight <= 750) {
            canvasHeight = 275;
        }
        const appearanceDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'Signature_appearance', className: 'e-pv-signature-apperance', styles: 'margin-top:30px' });
        const canvas: HTMLCanvasElement = createElement('canvas', { id: this.pdfViewer.element.id + '_signatureCanvas_', className: 'e-pv-signature-canvas' }) as HTMLCanvasElement;
        canvas.classList.add('e-pv-canvas-signature');
        canvas.height = canvasHeight;
        canvas.style.height = canvasHeight + 'px';
        canvas.style.border = '1px dotted #bdbdbd';
        canvas.style.backgroundColor = 'white';
        canvas.style.boxSizing = 'border-box';
        canvas.style.borderRadius = '2px';
        canvas.addEventListener('mousedown', this.signaturePanelMouseDown.bind(this));
        canvas.addEventListener('mousemove', this.signaturePanelMouseMove.bind(this));
        canvas.addEventListener('mouseup', this.signaturePanelMouseUp.bind(this));
        canvas.addEventListener('mouseleave', this.signaturePanelMouseLeave.bind(this));
        canvas.addEventListener('touchstart', this.signaturePanelMouseDown.bind(this));
        canvas.addEventListener('touchmove', this.signaturePanelMouseMove.bind(this));
        canvas.addEventListener('touchend', this.signaturePanelMouseUp.bind(this));
        appearanceDiv.appendChild(canvas);
        let saveCheckBoxContent: string;
        if (this.pdfViewerBase.isToolbarSignClicked && !this.pdfViewerBase.isInitialField) {
            saveCheckBoxContent = this.pdfViewer.localeObj.getConstant('Save Signature');
        } else {
            saveCheckBoxContent = this.pdfViewerBase.isInitialField ? this.pdfViewer.localeObj.getConstant('Save Initial') : this.pdfViewer.localeObj.getConstant('Save Signature');
        }
        if (!this.pdfViewerBase.isInitialField){
            this.isSaveSignature = this.saveSignatureCheckbox();
        }
        else{
            this.isSaveInitial = this.saveSignatureCheckbox();
        }
        if (!this.pdfViewer.hideSaveSignature) {
            this.appendSaveSignatureCheckbox(appearanceDiv, 'checkbox', saveCheckBoxContent,
                                             this.pdfViewerBase.isInitialField ? this.isSaveInitial : this.isSaveSignature);
        }
        //if (!this.pdfViewerBase.isToolbarSignClicked) {
        const typeDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'type_appearance', className: 'e-pv-signature-apperance', styles: 'margin-top:6px' });
        const inputText: HTMLInputElement = document.createElement('input');
        if (!this.pdfViewerBase.isInitialField && this.issaveTypeSignature && !this.pdfViewerBase.isToolbarSignClicked) {
            inputText.value = this.drawSavedTypeSignature();
        }
        else if (this.pdfViewerBase.isInitialField && this.issaveTypeInitial && !this.pdfViewerBase.isToolbarSignClicked) {
            inputText.value = this.drawSavedTypeSignature();
        }
        inputText.type = 'text';
        inputText.id = this.pdfViewer.element.id + '_e-pv-Signtext-box';
        typeDiv.appendChild(inputText);
        const inputobj: TextBox = new TextBox({
            placeholder: this.pdfViewer.localeObj.getConstant('Enter Signature as Name'),
            floatLabelType: 'Auto'
        });
        inputobj.appendTo(inputText);
        const fontDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_font_appearance', className: 'e-pv-font-appearance-style' });
        fontDiv.classList.add('e-pv-canvas-signature');
        fontDiv.style.height = (canvasHeight - 35) + 'px';
        fontDiv.style.border = '1px dotted #bdbdbd';
        fontDiv.style.boxSizing = 'border-box';
        fontDiv.style.borderRadius = '2px';
        fontDiv.style.backgroundColor = 'white';
        fontDiv.style.color = 'black';
        fontDiv.style.marginTop = '8px';
        fontDiv.style.paddingRight = '0px';
        typeDiv.appendChild(fontDiv);
        if (!this.pdfViewer.hideSaveSignature) {
            this.appendSaveSignatureCheckbox(typeDiv, 'checkbox1', saveCheckBoxContent, !this.pdfViewerBase.isToolbarSignClicked &&
                (this.pdfViewerBase.isInitialField ? this.issaveTypeInitial : this.issaveTypeSignature));
        }
        inputobj.addEventListener('input', this.renderSignatureText.bind(this));
        this.enableCreateButton(true);
        const tab: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'Signature_tab' });
        const uploadDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'upload_appearance', className: 'e-pv-signature-apperance', styles: 'padding-top:30px' });
        const button: HTMLDivElement = document.createElement('div');
        button.id = this.pdfViewer.element.id + '_e-pv-upload-button';
        uploadDiv.appendChild(button);
        const uploadButton: Button = new Button({ cssClass: 'e-pv-sign-upload', content: this.pdfViewer.localeObj.getConstant('Browse Signature Image') });
        uploadButton.appendTo(button);
        uploadButton.element.style.position = 'absolute';
        const uploadCanvas: HTMLCanvasElement = createElement('canvas', { id: this.pdfViewer.element.id + '_signatureuploadCanvas_', className: 'e-pv-signature-uploadcanvas' }) as HTMLCanvasElement;
        if (this.pdfViewer.element.offsetWidth > 750) {
            uploadCanvas.width = 714;
        } else {
            uploadCanvas.width = this.pdfViewer.element.offsetWidth - 35;
        }
        uploadCanvas.classList.add('e-pv-canvas-signature');
        uploadCanvas.height = canvasHeight;
        uploadCanvas.style.height = canvasHeight + 'px';
        uploadButton.element.style.left = ((uploadCanvas.width / 2) - 50) + 'px';
        uploadButton.element.style.top = ((parseFloat(uploadCanvas.style.height) / 2) + 20) + 'px';
        uploadCanvas.style.border = '1px dotted #bdbdbd';
        uploadCanvas.style.backgroundColor = 'transparent';
        uploadCanvas.style.boxSizing = 'border-box';
        uploadCanvas.style.borderRadius = '2px';
        uploadCanvas.style.zIndex = '0';
        let imageUploadString: string = '';
        if (!this.pdfViewerBase.isInitialField && this.issaveImageSignature && !this.pdfViewerBase.isToolbarSignClicked) {
            imageUploadString = this.drawSavedImageSignature();
        }
        else if (this.pdfViewerBase.isInitialField && this.issaveImageInitial && !this.pdfViewerBase.isToolbarSignClicked) {
            imageUploadString = this.drawSavedImageSignature();
        }
        if (imageUploadString !== '' && !this.pdfViewerBase.isToolbarSignClicked) {
            this.clearUploadString = false;
            const ctx: CanvasRenderingContext2D = uploadCanvas.getContext('2d');
            const image: HTMLImageElement = new Image();
            image.src = imageUploadString;
            image.onload = function (): void {
                ctx.drawImage(image, 0, 0, uploadCanvas.width, uploadCanvas.height);
            };
            uploadButton.element.style.display = 'hidden';
        }
        uploadDiv.appendChild(uploadCanvas);
        if (!this.pdfViewer.hideSaveSignature) {
            this.appendSaveSignatureCheckbox(uploadDiv, 'checkbox2', saveCheckBoxContent, !this.pdfViewerBase.isToolbarSignClicked &&
                (this.pdfViewerBase.isInitialField ? this.issaveImageInitial : this.issaveImageSignature));
        }
        button.addEventListener('click', this.uploadSignatureImage.bind(this));
        this.signfontStyle = [{ FontName: 'Helvetica' }, { FontName: 'Times New Roman' }, { FontName: 'Courier' }, { FontName: 'Symbol' }];
        const fontSignature: HTMLElement[] = [];
        if (this.pdfViewerBase.isToolbarSignClicked && !isNullOrUndefined(this.pdfViewer.handWrittenSignatureSettings.typeSignatureFonts)) {
            for (let j: number = 0; j < 4; j++) {
                if (!isNullOrUndefined(this.pdfViewer.handWrittenSignatureSettings.typeSignatureFonts[parseInt(j.toString(), 10)])) {
                    this.signfontStyle[parseInt(j.toString(), 10)].FontName =
                     this.pdfViewer.handWrittenSignatureSettings.typeSignatureFonts[parseInt(j.toString(), 10)];
                }
            }
        }
        this.setCustomFonts();
        for (let i: number = 0; i < this.signfontStyle.length; i++) {
            fontSignature[parseInt(i.toString(), 10)] = document.createElement('div');
            fontSignature[parseInt(i.toString(), 10)].id = '_font_signature' + i + '';
            fontSignature[parseInt(i.toString(), 10)].classList.add('e-pv-font-sign');
            fontSignature[parseInt(i.toString(), 10)].classList.add('e-pv-signature-text');
            fontSignature[parseInt(i.toString(), 10)].style.lineHeight = '1.5';
            fontSignature[parseInt(i.toString(), 10)].tabIndex = -1;
            if (canvasHeight === 275) {
                fontSignature[parseInt(i.toString(), 10)].style.fontSize = '13px';
                fontSignature[parseInt(i.toString(), 10)].style.height = '78px';
                fontSignature[parseInt(i.toString(), 10)].style.lineHeight = '1.3';
            }
            else if (canvasHeight === 250) {
                fontSignature[parseInt(i.toString(), 10)].style.fontSize = '12px';
                fontSignature[parseInt(i.toString(), 10)].style.height = '68px';
                fontSignature[parseInt(i.toString(), 10)].style.lineHeight = '1.2';
            }
        }
        this.fontsign = fontSignature;
        // eslint-disable-next-line
        const proxy: Signature = this;
        let items: TabItemModel[] = [];
        if (this.pdfViewerBase.isToolbarSignClicked) {
            if (this.pdfViewerBase.isInitialField) {
                items = this.showHideSignatureTab((this.pdfViewer.handWrittenSignatureSettings.initialDialogSettings  ?
                    this.pdfViewer.handWrittenSignatureSettings.initialDialogSettings : this.pdfViewer.initialDialogSettings) &&
                      (this.pdfViewer.handWrittenSignatureSettings.initialDialogSettings ?
                          this.pdfViewer.handWrittenSignatureSettings.initialDialogSettings.displayMode :
                          this.pdfViewer.initialDialogSettings.displayMode), appearanceDiv, typeDiv, uploadDiv);
            } else {
                items = this.showHideSignatureTab((this.pdfViewer.handWrittenSignatureSettings.signatureDialogSettings ?
                    this.pdfViewer.handWrittenSignatureSettings.signatureDialogSettings :
                    this.pdfViewer.signatureDialogSettings) && (this.pdfViewer.handWrittenSignatureSettings.signatureDialogSettings ?
                    this.pdfViewer.handWrittenSignatureSettings.signatureDialogSettings.displayMode :
                    this.pdfViewer.signatureDialogSettings.displayMode) , appearanceDiv, typeDiv, uploadDiv);
            }
        } else {
            if (this.pdfViewerBase.isInitialField) {
                items = this.showHideSignatureTab((this.pdfViewer.initialFieldSettings.initialDialogSettings ?
                    this.pdfViewer.initialFieldSettings.initialDialogSettings.displayMode : 7), appearanceDiv, typeDiv, uploadDiv);
            } else {
                items = this.showHideSignatureTab((this.pdfViewer.signatureFieldSettings.signatureDialogSettings ?
                    this.pdfViewer.signatureFieldSettings.signatureDialogSettings.displayMode : 7), appearanceDiv, typeDiv, uploadDiv);
            }
        }
        this.tabObj = new Tab({
            selected: (args: SelectEventArgs): void => {
                proxy.handleSelectEvent(args);
            },
            selecting: (args: SelectingEventArgs): void => {
                proxy.select(args);
            },
            items: items
        });
        this.tabObj.appendTo(tab);
        if ((items[0].header as HeaderModel & { label: string }).label === 'DRAW') {
            this.signaturetype = 'Draw';
        } else if ((items[0].header as HeaderModel & { label: string }).label === 'TYPE') {
            this.signaturetype = 'Type';
        } else {
            this.signaturetype = 'Image';
        }
        return tab;
        // } else {
        //     return appearanceDiv;
        // }
    }

    //to set custom fonts for specific settings
    public setCustomFonts(): void {
        if (!this.pdfViewerBase.isToolbarSignClicked && !isNullOrUndefined(this.pdfViewer.signatureFieldSettings.typeSignatureFonts)) {
            if (!this.pdfViewerBase.isInitialField) {
                for (let j: number = 0; j < 4; j++) {
                    if (!isNullOrUndefined(this.pdfViewer.signatureFieldSettings.typeSignatureFonts[parseInt(j.toString(), 10)])) {
                        this.signfontStyle[parseInt(j.toString(), 10)].FontName =
                            this.pdfViewer.signatureFieldSettings.typeSignatureFonts[parseInt(j.toString(), 10)];
                    }
                }
            }
        }
        if (!this.pdfViewerBase.isToolbarSignClicked && !isNullOrUndefined(this.pdfViewer.initialFieldSettings.typeInitialFonts)) {
            if (this.pdfViewerBase.isInitialField) {
                for (let j: number = 0; j < 4; j++) {
                    if (!isNullOrUndefined(this.pdfViewer.initialFieldSettings.typeInitialFonts[parseInt(j.toString(), 10)])) {
                        this.signfontStyle[parseInt(j.toString(), 10)].FontName =
                            this.pdfViewer.initialFieldSettings.typeInitialFonts[parseInt(j.toString(), 10)];
                    }
                }
            }
        }
    }

    private select: (e: SelectingEventArgs) => void = function (e: SelectingEventArgs): void {
        if (this.canvasTouched) {
            this.mouseMoving = true;
            this.canvasTouched = false;
        }
        if (e.isSwiped && this.signaturetype === 'Draw' && this.mouseMoving) {
            e.cancel = true;
            this.mouseMoving = false;
        }
        if (!e.cancel && this.tabObj && this.signatureDialog) {
            const previousTab: string = this.getSignDialogTabName(e.selectedIndex);
            const currentTab: string = this.getSignDialogTabName(e.selectingIndex);
            if (previousTab && currentTab && previousTab !== currentTab) {
                const tabArgs: SignatureDialogTabChangeEventArgs = { previousTab: previousTab, currentTab: currentTab, cancel: false };
                if (!this.pdfViewer.fireSignatureDialogTabChange(tabArgs)) {
                    e.cancel = true;
                }
            }
        }
    };

    private getSignDialogTabName(index: number): string {
        const item: TabItemModel = this.tabObj.items[parseInt(index.toString(), 10)];
        const label: string = item ? (item.header as HeaderModel & { label: string }).label : null;
        return label ? label.charAt(0).toUpperCase() + label.slice(1).toLowerCase() : null;
    }

    private getSignDialogContext(): SignatureDialogEventArgs {
        const isInitial: boolean = this.pdfViewerBase.isInitialField;
        const context: SignatureDialogEventArgs = {
            dialogType: this.pdfViewerBase.isToolbarSignClicked ?
                (isInitial ? SignatureDialogType.HandWrittenInitial : SignatureDialogType.HandWrittenSignature) :
                (isInitial ? SignatureDialogType.InitialField : SignatureDialogType.SignatureField)
        };
        const target: HTMLInputElement = this.pdfViewer.formDesignerModule ? this.pdfViewerBase.currentTarget :
            this.pdfViewer.formFieldsModule ? this.pdfViewer.formFieldsModule.currentTarget : null;
        if (!this.pdfViewerBase.isToolbarSignClicked && !isNullOrUndefined(target)) {
            context.fieldId = target.id;
            const formFields: FormFieldModel[] = this.pdfViewer.formFieldCollections;
            const field: FormFieldModel = formFields ? formFields.filter((formField: FormFieldModel): boolean =>
                formField.id === target.id)[0] : null;
            if (field) {
                context.pageNumber = field.pageIndex + 1;
                context.fieldName  = field.name;
            }
        }
        return context;
    }

    private createSignDialogArgs(): SignatureDialogEventArgs {
        const args: SignatureDialogEventArgs = { ...this.signDialogContext, cancel: false };
        if (this.signatureDialog) {
            args.element = this.signatureDialog.element;
        }
        return args;
    }

    private handleSelectEvent(e: SelectEventArgs): void {
        let headerText: string = '';
        const maximumWidth: number = 750;
        const tabInstance: Tab = (document.getElementById(this.pdfViewer.element.id + 'Signature_tab') as DomElements).ej2_instances[0] as Tab;
        if (tabInstance) {
            if (tabInstance.items.length > 0) {
                for (let i: number = 0; i < tabInstance.items.length; i++) {
                    const headerValue: string = tabInstance.items[parseInt(i.toString(), 10)].header.text as string;
                    if (headerValue === e.selectedItem.textContent) {
                        headerText = (tabInstance.items[parseInt(i.toString(), 10)].header as HeaderModel & { label: string }).label;
                    }
                }
            }
        }
        this.clearSignatureCanvas(e);
        if (headerText.toLocaleLowerCase() === 'draw') {
            this.signaturetype = 'Draw';
            this.enableCreateSignatureButton();
            const drawCheckbox: HTMLElement = document.getElementById('checkbox');
            this.hideSignatureCheckbox(drawCheckbox);
        } else if (headerText.toLocaleLowerCase() === 'type') {
            const canvas : HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
            if (canvas) {
                this.drawSignatureDataUrl = canvas.toDataURL();
            }
            this.updateSignatureTypeValue();
            this.signaturetype = 'Type';
            this.enableCreateSignatureButton();
            const typeCheckbox: HTMLElement = document.getElementById('checkbox1');
            this.hideSignatureCheckbox(typeCheckbox);
            const textbox: HTMLInputElement = document.getElementById(this.pdfViewer.element.id + '_e-pv-Signtext-box') as HTMLInputElement;
            if (!this.pdfViewerBase.isInitialField && this.saveSignatureTypeString !== '' && textbox.value !== '' && !this.pdfViewerBase.isToolbarSignClicked) {
                this.renderSignatureText();
            } else if (this.pdfViewerBase.isInitialField && this.saveInitialTypeString !== '' && textbox.value !== '' && !this.pdfViewerBase.isToolbarSignClicked) {
                this.renderSignatureText();
            }
        } else if (headerText.toLocaleLowerCase() === 'upload') {
            const canvas : HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
            if (canvas) {
                this.drawSignatureDataUrl = canvas.toDataURL();
            }
            this.signaturetype = 'Image';
            this.enableCreateSignatureButton();
            const imageCheckbox: HTMLElement = document.getElementById('checkbox2');
            this.hideSignatureCheckbox(imageCheckbox);
            const signbutton: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_e-pv-upload-button');
            if (this.saveSignatureUploadString !== '' && !this.pdfViewerBase.isInitialField  && !this.clearUploadString && !this.pdfViewerBase.isToolbarSignClicked) {
                this.enableCreateButton(false);
                signbutton.style.visibility = 'hidden';
                this.outputString = this.saveSignatureUploadString;
            }
            if (this.saveInitialUploadString !== '' && this.pdfViewerBase.isInitialField  && !this.clearUploadString && !this.pdfViewerBase.isToolbarSignClicked) {
                this.enableCreateButton(false);
                signbutton.style.visibility = 'hidden';
                this.outputString = this.saveInitialUploadString;
            }
        }
        if (this.pdfViewer.element.offsetWidth < maximumWidth)
        {this.updateCanvasSize(); }
        this.drawSignOnTabSwitch();
        if (headerText.toLocaleLowerCase() === 'upload' && this.imageSignatureDataUrl)
        {
            this.imageSignOnTabSwitch();
        }
    }

    private enableCreateSignatureButton(): void {
        if (this.pdfViewerBase.isToolbarSignClicked || this.signaturetype !== 'Type'){
            if (this.outputString !== '') {
                this.enableCreateButton(false);
            }
            else {
                this.enableCreateButton(true);
            }
        }else{
            if (this.textValue !== '') {
                this.enableCreateButton(false);
            }
            else {
                this.enableCreateButton(true);
            }
        }
    }

    private showHideSignatureTab(displayMode: DisplayMode, appearanceDiv: HTMLElement,
                                 typeDiv: HTMLElement, uploadDiv: HTMLElement): TabItemModel[] {
        const items: TabItemModel[] = [];
        if (displayMode & DisplayMode.Draw) {
            items.push({
                header: { 'text': this.pdfViewer.localeObj.getConstant('Draw-hand Signature'), 'label': 'DRAW' } as HeaderModel & { label: string },
                content: appearanceDiv
            });
        }
        if (displayMode & DisplayMode.Text) {
            items.push({
                header: { 'text': this.pdfViewer.localeObj.getConstant('Type Signature'), 'label': 'TYPE' } as HeaderModel & { label: string },
                content: typeDiv
            });
        }
        if (displayMode & DisplayMode.Upload) {
            items.push({
                header: { 'text': this.pdfViewer.localeObj.getConstant('Upload Signature'), 'label': 'UPLOAD' } as HeaderModel & { label: string },
                content: uploadDiv
            });
        }
        return items;
    }

    /**
     * @private
     * @returns {void}
     */
    public createSignatureFileElement(): void {
        const signImage: HTMLInputElement = createElement('input', { id: this.pdfViewer.element.id + '_signElement', styles: 'position:fixed; left:-100em', attrs: { 'type': 'file' } }) as HTMLInputElement;
        signImage.setAttribute('accept', '.jpg,.jpeg,.png');
        signImage.style.visibility = 'hidden';
        signImage.setAttribute('aria-label', 'Upload signature image');
        document.body.appendChild(signImage);
        signImage.addEventListener('change', this.addStampImage);
    }

    private uploadSignatureImage(): void {
        let signImage: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_signElement');
        if (isNullOrUndefined(signImage)) {
            this.createSignatureFileElement();
            signImage = document.getElementById(this.pdfViewer.element.id + '_signElement');
        }
        if (signImage) {
            signImage.click();
        }
    }

    private addStampImage = (args: Event): void => {
        // eslint-disable-next-line
        const proxy: Signature = this;
        const upoadedFiles: FileList = (args.target as HTMLInputElement).files;
        if (upoadedFiles[0] !== null) {
            const uploadedFile: File = upoadedFiles[0];
            if (uploadedFile.type.split('/')[0] === 'image') {
                const reader: FileReader = new FileReader();
                reader.onload = (e: ProgressEvent): void => {
                    const readerResult: string = (e.currentTarget as FileReader).result as string;
                    const canvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureuploadCanvas_') as HTMLCanvasElement;
                    const context: CanvasRenderingContext2D = canvas.getContext('2d');
                    const image: HTMLImageElement = new Image();
                    // eslint-disable-next-line
                    const proxy: Signature = this;
                    image.onload = (): void => {
                        const signbutton: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_e-pv-upload-button');
                        signbutton.style.visibility = 'hidden';
                        context.drawImage(image, 0, 0, canvas.width, canvas.height);
                        proxy.enableCreateButton(false);
                        proxy.outputString = image.src;
                        proxy.signatureImageHeight = image.naturalHeight;
                        proxy.signatureImageWidth = image.naturalWidth;
                    };
                    image.src = readerResult;
                    proxy.outputString = readerResult;
                    // Legacy property kept for backward compatibility; it is not part of the class shape.
                    (proxy as Signature & { switchTabImageSignature?: string }).switchTabImageSignature = readerResult;
                };
                reader.readAsDataURL(uploadedFile);
            }
        }
        (args.target as HTMLInputElement).value = '';
        (args.currentTarget as HTMLInputElement).value = '';
    };

    private renderSignatureText(): void {
        const maximumWidth: number = 750;
        let enableButtons: boolean;
        const fontDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_font_appearance');
        const textBox: HTMLInputElement = document.getElementById(this.pdfViewer.element.id + '_e-pv-Signtext-box') as HTMLInputElement;
        for (let i: number = 0; i < this.signfontStyle.length; i++) {
            this.fontsign[parseInt(i.toString(), 10)].innerHTML = textBox.value;
            this.fontsign[parseInt(i.toString(), 10)].style.fontFamily = this.signfontStyle[parseInt(i.toString(), 10)].FontName;
            if (this.fontName !== '' && this.signfontStyle[parseInt(i.toString(), 10)].FontName === this.fontName){
                this.fontsign[parseInt(i.toString(), 10)].classList.add('e-pv-selected-fontdiv');
                this.fontsign[parseInt(i.toString(), 10)].style.borderColor = 'red';
            }
            else if (isNullOrUndefined(this.fontName) &&
                     !isNullOrUndefined(this.signfontStyle[parseInt(i.toString(), 10)].FontName) && i === 0) {
                this.fontsign[parseInt(i.toString(), 10)].classList.add('e-pv-selected-fontdiv');
                this.fontsign[parseInt(i.toString(), 10)].style.borderColor = 'red';
            }
            fontDiv.appendChild(this.fontsign[parseInt(i.toString(), 10)]);
        }
        for (let i: number = 0; i < this.signfontStyle.length; i++) {
            const clickSign: HTMLElement = document.getElementById('_font_signature' + i + '');
            clickSign.addEventListener('click', this.typeSignatureclick.bind(this));
        }
        if (textBox.value.trim() === '') {
            enableButtons = true;
        }
        else {
            enableButtons = false;
        }
        this.enableCreateButton(enableButtons);
        this.enableClearbutton(enableButtons);
        if (this.pdfViewer.element.offsetWidth < maximumWidth)
        {this.updateCanvasSize(); }
        this.drawSignOnTabSwitch();
    }

    private typeSignatureclick(event: MouseEvent): void {
        const eventTarget: HTMLElement = event.target as HTMLElement;
        if (eventTarget.textContent.trim() !== '') {
            const createButton: DomElements = document.getElementsByClassName('e-pv-createbtn')[0] as DomElements;
            if (createButton && createButton.ej2_instances && createButton.ej2_instances.length && createButton.ej2_instances[0]) {
                (createButton.ej2_instances[0] as { disabled: boolean }).disabled = false;
            }
            for (let i: number = 0; i < 4; i++) {
                const fontElement: HTMLElement = document.getElementById('_font_signature' + i + '');
                if (fontElement) {
                    fontElement.style.borderColor = '';
                    fontElement.classList.remove('e-pv-selected-fontdiv');
                }
            }
            eventTarget.classList.add('e-pv-selected-fontdiv');
            eventTarget.style.borderColor = 'red';
            this.outputString = eventTarget.textContent;
            try {
                this.fontName = JSON.parse(eventTarget.style.fontFamily);
            } catch (e) {
                this.fontName = eventTarget.style.fontFamily;
            }
        }
    }

    /**
     * @param {PdfBoundsModel} bounds - It describes about the bounds value
     * @param {ISignaturePosition} position - It describes about the position
     * @private
     * @returns {void}
     */
    public addSignatureCollection(bounds?: PdfBoundsModel, position?: { currentHeight: number, currentWidth: number,
        currentLeft: number, currentTop: number }): void {
        let minimumX: number = -1;
        let minimumY: number = -1;
        let maximumX: number = -1;
        let maximumY: number = -1;
        const collectionData: Object[] = processPathData(this.outputString);
        const newCanvas: HTMLCanvasElement = document.createElement('canvas');
        const context: CanvasRenderingContext2D = newCanvas.getContext('2d');
        let imageString: string;
        const signatureType: string = this.pdfViewerBase.currentSignatureAnnot.shapeAnnotationType;
        if (signatureType === 'HandWrittenSignature') {
            if (collectionData.length !== 0) {
                for (let k: number = 0; k < collectionData.length; k++) {
                    const val: PathSegment = collectionData[parseInt(k.toString(), 10)] as PathSegment;
                    if (minimumX === -1) {
                        minimumX = (val.x);
                        maximumX = (val.x);
                        minimumY = (val.y);
                        maximumY = (val.y);
                    } else {
                        const point1: number = (val.x);
                        const point2: number = (val.y);
                        if (minimumX >= point1) {
                            minimumX = point1;
                        }
                        if (minimumY >= point2) {
                            minimumY = point2;
                        }
                        if (maximumX <= point1) {
                            maximumX = point1;
                        }
                        if (maximumY <= point2) {
                            maximumY = point2;
                        }
                    }
                }
                const newdifferenceX: number = maximumX - minimumX;
                const newdifferenceY: number = maximumY - minimumY;
                let differenceX: number = newdifferenceX / 100;
                let differenceY: number = newdifferenceY / 100;
                let left: number = 0;
                let top: number = 0;
                if (bounds) {
                    newCanvas.width = position.currentWidth;
                    newCanvas.height = position.currentHeight;
                    differenceX = newdifferenceX / (bounds.width);
                    differenceY = newdifferenceY / (bounds.height);
                    left = bounds.x - position.currentLeft;
                    top = bounds.y - position.currentTop;
                } else {
                    newCanvas.width = 100;
                    newCanvas.height = 100;
                }
                context.beginPath();
                for (let n: number = 0; n < collectionData.length; n++) {
                    const val: PathSegment = collectionData[parseInt(n.toString(), 10)] as PathSegment;
                    const point1: number = ((val.x - minimumX) / differenceX) + left;
                    const point2: number = ((val.y - minimumY) / differenceY) + top;
                    if (val.command === 'M') {
                        context.moveTo(point1, point2);
                    } else if (val.command === 'L') {
                        context.lineTo(point1, point2);
                    }
                }
                context.stroke();
                context.closePath();
                imageString = newCanvas.toDataURL();
            }
        }
        else if (signatureType === 'SignatureText') {
            imageString = this.outputString;
        } else {
            imageString = this.outputString;
        }
        if (bounds) {
            this.saveImageString = imageString;
        } else {
            const signCollection: ISignatureOutput = {};
            signCollection['sign_' + this.pdfViewerBase.imageCount] = this.outputString;
            this.outputcollection.push(signCollection);
            const signBounds: ISignatureImageBounds = {
                height: this.pdfViewerBase.currentSignatureAnnot.bounds.height,
                width: this.pdfViewerBase.currentSignatureAnnot.bounds.width
            };
            const signature: ISignatureImage[] = [];
            signature.push({ id: 'sign_' + this.pdfViewerBase.imageCount, imageData: imageString, signatureType: signatureType, fontFamily: this.pdfViewerBase.currentSignatureAnnot.fontFamily, bounds: signBounds });
            this.signaturecollection.push({ image: signature, isInitial: this.pdfViewerBase.isInitialField });
            this.pdfViewerBase.imageCount++;
        }
    }

    /**
     * @private]
     * @param {number} limit - The limit.
     * @returns {number} - Returns number.
     */
    public getSaveLimit(limit: number): number {
        if (limit > this.maxSaveLimit) {
            limit = this.maxSaveLimit;
        } else if (limit < 1) {
            limit = 1;
        }
        return limit;
    }

    /**
     * @private
     * @returns {void}
     */
    public RenderSavedSignature(event?: MouseEvent): void {
        this.pdfViewerBase.signatureCount++;
        const zoomvalue: number = this.pdfViewerBase.getZoomFactor();
        let annot: PdfAnnotationBaseModel;
        if (this.pdfViewerBase.isAddedSignClicked) {
            const annotationName: string = this.pdfViewer.annotation.createGUID();
            this.pdfViewerBase.currentSignatureAnnot = null;
            this.pdfViewerBase.isSignatureAdded = true;
            const pageIndex: number = this.pdfViewerBase.currentPageNumber - 1;
            const pageDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_pageDiv_' + pageIndex);
            let currentLeft: number = 0;
            let currentTop: number = 0;
            let currentWidth: number = this.pdfViewer.handWrittenSignatureSettings.width ?
                this.pdfViewer.handWrittenSignatureSettings.width : 100;
            let currentHeight: number = this.pdfViewer.handWrittenSignatureSettings.height ?
                this.pdfViewer.handWrittenSignatureSettings.height : 100;
            const thickness: number = this.pdfViewer.handWrittenSignatureSettings.thickness ?
                this.pdfViewer.handWrittenSignatureSettings.thickness : 1;
            const opacity: number = !isNullOrUndefined(this.pdfViewer.handWrittenSignatureSettings.opacity) ?
                this.pdfViewer.handWrittenSignatureSettings.opacity : 1;
            const strokeColor: string = this.pdfViewer.handWrittenSignatureSettings.strokeColor ? this.pdfViewer.handWrittenSignatureSettings.strokeColor : '#000000';
            currentLeft = ((parseFloat(pageDiv.style.width) / 2) - (currentWidth / 2)) / zoomvalue;
            currentTop = ((parseFloat(pageDiv.style.height) / 2) - (currentHeight / 2)) / zoomvalue;
            let keyString: string = '';
            let signatureType: PdfAnnotationType;
            let signatureFontFamily: string;
            let bounds: ISignatureImageBounds;
            for (let collection: number = 0; collection < this.outputcollection.length; collection++) {
                const collectionAddedsign: ISignatureOutput = this.outputcollection[parseInt(collection.toString(), 10)];
                const eventTarget: HTMLElement = event.target as HTMLElement;
                if (eventTarget && eventTarget.id === 'sign_' + collection || eventTarget && eventTarget.id === 'sign_border' + collection) {
                    keyString = collectionAddedsign['sign_' + collection];
                    break;
                }
            }
            for (let signatureIndex: number = 0; signatureIndex < this.signaturecollection.length; signatureIndex++) {
                const eventTarget: HTMLElement = event.target as HTMLElement;
                const signatureId: string = this.signaturecollection[parseInt(signatureIndex.toString(), 10)].image[0].id.split('_')[1];
                if (eventTarget && eventTarget.id === 'sign_' + signatureId || eventTarget && eventTarget.id === 'sign_border' + signatureId) {
                    const signatureImage: ISignatureImage = this.signaturecollection[parseInt(signatureIndex.toString(), 10)].image[0];
                    signatureType = signatureImage.signatureType as PdfAnnotationType;
                    signatureFontFamily = signatureImage.fontFamily;
                    bounds = signatureImage.bounds;
                    break;
                }
            }
            if (signatureType === 'HandWrittenSignature') {
                const signatureBounds: PdfBoundsModel = this.updateSignatureAspectRatio(keyString, true, null, null,
                                                                                        this.pdfViewerBase.isInitialField);
                if (bounds.width !== signatureBounds.width && bounds.height !== signatureBounds.height) {
                    currentWidth =  bounds.width;
                    currentHeight =  bounds.height;
                }
                else {
                    currentWidth = signatureBounds.width ? signatureBounds.width : currentWidth;
                    currentHeight = signatureBounds.height ? signatureBounds.height : currentHeight;
                }
            } else {
                currentWidth =  bounds.width;
                currentHeight =  bounds.height;
            }
            annot = {
                id: 'sign' + this.pdfViewerBase.signatureCount, bounds: { x: currentLeft, y: currentTop, width: currentWidth, height: currentHeight }, pageIndex: pageIndex, data: keyString,
                shapeAnnotationType: signatureType, opacity: opacity, fontFamily: signatureFontFamily, strokeColor: strokeColor,
                thickness: thickness, signatureName: annotationName
            };
            this.pdfViewerBase.currentSignatureAnnot = annot;
            this.pdfViewerBase.isAddedSignClicked = false;
        } else {
            this.drawSignature();
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public updateCanvasSize(): void {
        const canvas: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_');
        this.setTabItemWidth(canvas);
        const uploadCanvas: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_signatureuploadCanvas_');
        this.setTabItemWidth(uploadCanvas);
        const fontAppearance: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_font_appearance');
        this.setTabItemWidth(fontAppearance);
    }

    private setTabItemWidth(canvas: HTMLElement & { width?: number }): void {
        let padding: number = 2;
        const maximumWidth: number = 750;
        const canvasWidth: number = 714;
        const margin: number = 50;
        const elem: Element = document.querySelector('.e-dlg-content');
        if (elem) {
            const style: CSSStyleDeclaration = getComputedStyle(elem);
            padding = padding + parseInt(style.paddingLeft, 10) + parseInt(style.paddingRight, 10);
        }
        if (canvas && this.signatureDialog && this.signatureDialog.visible) {
            if (canvas.tagName !== 'DIV') {
                const canvasEl: HTMLCanvasElement = canvas as HTMLCanvasElement;
                const context: CanvasRenderingContext2D = canvasEl.getContext('2d');
                const canvasContent: string = canvasEl.toDataURL();
                const image: HTMLImageElement = new Image();
                image.src = canvasContent;
                image.onload = (): void => {
                    context.drawImage(image, 0, 0, canvasEl.width, canvasEl.height);
                };
            }
            if (this.pdfViewer.element.parentElement.clientWidth > maximumWidth) {
                canvas.width = canvasWidth;
                canvas.style.width =  canvasWidth + 'px';
            } else {
                canvas.width = this.pdfViewer.element.parentElement.clientWidth - padding;
                canvas.style.width = canvas.width + 'px';
            }
        }
        const fontInnerDiv: HTMLCollectionOf<Element> = document.getElementsByClassName('e-pv-font-sign');
        if (canvas && fontInnerDiv && fontInnerDiv.length > 0) {
            for (let i: number = 0; i < fontInnerDiv.length; i++) {
                const fontDiv: HTMLElement = fontInnerDiv[parseInt(i.toString(), 10)] as HTMLElement;
                fontDiv.style.width = ((canvas.width / 2) - margin) + 'px';
            }
        }
    }

    private drawSignOnTabSwitch(): void {
        // eslint-disable-next-line
        const proxy: Signature = this;
        const image: HTMLImageElement = new Image();
        image.onload = (): void => {
            const canvas: HTMLCanvasElement = document.getElementById(proxy.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
            if (canvas) {
                const context: CanvasRenderingContext2D = canvas.getContext('2d');
                context.drawImage(image, 0, 0);
            }
        };
        image.src = this.drawSignatureDataUrl;
    }

    private imageSignOnTabSwitch(): void {
        // eslint-disable-next-line
        const proxy: Signature = this;
        const image: HTMLImageElement = new Image();
        image.onload = function (): void {
            const canvas: HTMLCanvasElement = document.getElementById(proxy.pdfViewer.element.id + '_signatureuploadCanvas_') as HTMLCanvasElement;
            if (canvas) {
                const context: CanvasRenderingContext2D = canvas.getContext('2d');
                const signbutton: HTMLElement = document.getElementById(proxy.pdfViewer.element.id + '_e-pv-upload-button');
                signbutton.style.visibility = 'hidden';
                context.drawImage(image, 0, 0, canvas.width, canvas.height);
                proxy.enableCreateButton(false);
                proxy.signatureImageHeight = image.naturalHeight;
                proxy.signatureImageWidth = image.naturalWidth;
            }
        };
        image.src = this.imageSignatureDataUrl;
    }

    private signaturePanelMouseDown(e: MouseEvent | TouchEvent): void {
        if (e.type !== 'contextmenu') {
            e.preventDefault();
            this.findMousePosition(e);
            this.mouseDetection = true;
            this.oldX = this.mouseX;
            this.oldY = this.mouseY;
            this.newObject = [];
            this.drawMousePosition(e);
            this.mouseMoving = true;
        }
    }

    private enableCreateButton(isEnable: boolean): void {
        const createbtn: DomElements = document.getElementsByClassName('e-pv-createbtn')[0] as DomElements;
        if (createbtn && createbtn.ej2_instances && createbtn.ej2_instances.length && createbtn.ej2_instances[0]) {
            (createbtn.ej2_instances[0] as { disabled: boolean }).disabled = isEnable;
        }
        this.enableClearbutton(isEnable);
    }

    private enableClearbutton(isEnable: boolean): void {
        const clearbtn: DomElements = document.getElementsByClassName('e-pv-clearbtn')[0] as DomElements;
        if (clearbtn && clearbtn.ej2_instances && clearbtn.ej2_instances.length && clearbtn.ej2_instances[0]) {
            (clearbtn.ej2_instances[0] as { disabled: boolean }).disabled = isEnable;
        }
    }

    private signaturePanelMouseMove(e: MouseEvent | TouchEvent): void {
        if (this.mouseDetection && this.signaturetype === 'Draw') {
            this.findMousePosition(e);
            this.enableCreateButton(false);
            this.drawMousePosition(e);
        }
    }

    private findMousePosition(event: MouseEvent | TouchEvent): void {
        let offsetX: number;
        let offsetY: number;
        if (event.type.indexOf('touch') !== -1)
        {
            event = event as TouchEvent;
            const element: HTMLElement = event.target as HTMLElement;
            const currentRect: ClientRect | DOMRect = element.getBoundingClientRect();
            this.mouseX = event.changedTouches[0].clientX - currentRect.left;
            this.mouseY = event.changedTouches[0].clientY - currentRect.top;
        }
        else {
            event = event as MouseEvent;
            this.mouseX = event.offsetX;
            this.mouseY = event.offsetY;
        }
    }

    private drawMousePosition(event: MouseEvent | TouchEvent): void {
        if (this.mouseDetection) {
            this.drawSignatureInCanvas();
            this.oldX = this.mouseX;
            this.oldY = this.mouseY;
        }
    }

    private drawSignatureInCanvas(): void {
        const canvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
        const context: CanvasRenderingContext2D = canvas.getContext('2d');
        context.beginPath();
        context.moveTo(this.oldX, this.oldY);
        context.lineTo(this.mouseX, this.mouseY);
        context.stroke();
        context.lineWidth = 2;
        context.arc(this.oldX, this.oldY, 2 / 2, 0, Math.PI * 2, true);
        context.closePath();
        this.newObject.push(this.mouseX, this.mouseY);
    }

    private signaturePanelMouseUp(event: MouseEvent): void {
        if (this.mouseDetection) {
            this.convertToPath(this.newObject);
        }
        this.mouseDetection = false;
        if (event.type === 'touchend'){
            this.canvasTouched = true;
        }
    }

    private signaturePanelMouseLeave(): void {
        if (this.mouseDetection) {
            this.convertToPath(this.newObject);
        }
        this.mouseDetection = false;
        this.mouseMoving = false;
    }

    private convertToPath(newObject: number[]): void {
        this.movePath(newObject[0], newObject[1]);
        this.linePath(newObject[0], newObject[1]);
        for (let n: number = 2; n < newObject.length; n = n + 2) {
            this.linePath(newObject[parseInt(n.toString(), 10)], newObject[n + 1]);
        }
    }

    private linePath(x: number, y: number): void {
        this.outputString += 'L' + x + ',' + y + ' ';
    }

    private movePath(x: number, y: number): void {
        this.outputString += 'M' + x + ',' + y + ' ';
    }

    /**
     * @param {SelectEventArgs | MouseEvent} type - It describes about the type
     * @private
     * @returns {void}
     */
    public clearSignatureCanvas(type?: SelectEventArgs | MouseEvent): void {
        if (type && (type as MouseEvent).currentTarget &&
            ((type as MouseEvent).currentTarget as HTMLElement).classList.contains('e-pv-clearbtn') &&
            !this.pdfViewer.fireSignatureDialogEvent('signatureDialogClearButtonClick', this.createSignDialogArgs())) {
            return;
        }
        let isCanvasClear: boolean = true;
        let drawObject: number[] = [];
        if (type && !isNullOrUndefined((type as SelectEventArgs).previousIndex) &&
            !isNullOrUndefined((type as SelectEventArgs).selectedIndex)) {
            isCanvasClear = false;
            if ((type as SelectEventArgs).previousIndex === 0) {
                this.drawOutputString = this.outputString;
                drawObject = this.newObject;
            }
            else if ((type as SelectEventArgs).previousIndex === 2) {
                this.imageOutputString = this.outputString;
            }
            this.outputString = '';
            this.newObject = [];
            if ((type as SelectEventArgs).selectedIndex === 0) {
                this.outputString = this.drawOutputString;
                this.newObject = drawObject;
            }
            else if ((type as SelectEventArgs).selectedIndex === 2) {
                this.outputString = this.imageOutputString;
            }
        }  else {
            this.outputString = '';
            this.newObject = [];
        }
        let isClearDrawTab: boolean = false;
        let isClearTypeTab: boolean = false;
        let isClearImageTab: boolean = false;
        if (type && (type as MouseEvent).currentTarget &&
            ((type as MouseEvent).currentTarget as HTMLElement).classList.contains('e-pv-clearbtn')) {
            isCanvasClear = false;
            if (this.signaturetype === 'Draw') {
                isClearDrawTab = true;
            } else if (this.signaturetype === 'Type') {
                isClearTypeTab = true;
                this.textValue = '';
            } else {
                isClearImageTab = true;
                this.clearUploadString = true;
            }
        }
        const canvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureCanvas_') as HTMLCanvasElement;
        if ((canvas && isCanvasClear) || (isClearDrawTab)) {
            const context: CanvasRenderingContext2D = canvas.getContext('2d');
            context.clearRect(0, 0, canvas.width, canvas.height);
        }
        const imageCanvas: HTMLCanvasElement = document.getElementById(this.pdfViewer.element.id + '_signatureuploadCanvas_') as HTMLCanvasElement;
        if (imageCanvas && isCanvasClear || (isClearImageTab)) {
            const context: CanvasRenderingContext2D = imageCanvas.getContext('2d');
            context.clearRect(0, 0, imageCanvas.width, imageCanvas.height);
            const signbutton: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_e-pv-upload-button');
            if (signbutton) {
                signbutton.style.visibility = '';
            }
        }
        const fontdiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_font_appearance');
        const textbox: HTMLInputElement = document.getElementById(this.pdfViewer.element.id + '_e-pv-Signtext-box') as HTMLInputElement;
        if ((fontdiv && textbox && isCanvasClear) || (isClearTypeTab)) {
            textbox.value = '';
            if (!isBlazor()) {
                fontdiv.innerHTML = '';
            }
        }
        this.enableCreateButton(true);
    }

    /**
     * @private
     * @returns {void}
     */
    public closeSignaturePanel(): void {
        if (!this.pdfViewer.fireSignatureDialogEvent('signatureDialogCancelButtonClick', this.createSignDialogArgs())) {
            return;
        }
        if (this.pdfViewerBase.currentTarget) {
            this.pdfViewerBase.drawSignatureWithTool = true;
        }
        this.clearSignatureCanvas();
        if (!isBlazor()) {
            this.signatureDialog.hide();
        }
        this.pdfViewerBase.isToolbarSignClicked = false;
        this.pdfViewerBase.drawSignatureWithTool = false;
        this.drawOutputString = '';
        this.imageOutputString = '';
    }

    /**
     * @private
     * @returns {string} - Returns the string.
     */
    public saveSignature(): string {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_sign');
        const annotations: PdfSignAnnotation[][] = [];
        for (let j: number = 0; j < this.pdfViewerBase.pageCount; j++) {
            annotations[parseInt(j.toString(), 10)] = [];
        }
        if (storeObject) {
            let annotationCollection: IPageAnnotations[] = JSON.parse(JSON.stringify(storeObject)) as IPageAnnotations[];
            for (let i: number = 0; i < annotationCollection.length; i++) {
                let newArray: PdfSignAnnotation[] = [];
                const pageAnnotationObject: IPageAnnotations = annotationCollection[parseInt(i.toString(), 10)];
                if (pageAnnotationObject) {
                    for (let z: number = 0; pageAnnotationObject.annotations.length > z; z++) {
                        if (this.pdfViewer.isSignatureEditable){
                            const signatureSettings: AnnotationSettings = this.pdfViewer.handWrittenSignatureSettings as AnnotationSettings;
                            const annotationSettings: AnnotationSettingsModel = this.pdfViewer.annotationSettings;
                            const annotationAuthor : string = ((signatureSettings).author !== 'Guest') ? (signatureSettings).author : annotationSettings.author ? annotationSettings.author : 'Guest';
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)].author = annotationAuthor;
                        }
                        const strokeColorString: string = pageAnnotationObject.annotations[parseInt(z.toString(), 10)].strokeColor ? pageAnnotationObject.annotations[parseInt(z.toString(), 10)].strokeColor : 'black';
                        pageAnnotationObject.annotations[parseInt(z.toString(), 10)].strokeColor =
                         JSON.stringify(this.getRgbCode(strokeColorString));
                        const signAnnotation: PdfSignAnnotation =
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)] as unknown as PdfSignAnnotation;
                        setSerializedMember(signAnnotation, 'bounds', JSON.stringify(this.pdfViewer.annotation.
                            getBounds(signAnnotation.bounds, pageAnnotationObject.pageIndex)));
                        if (pageAnnotationObject.annotations[parseInt(z.toString(), 10)].shapeAnnotationType === 'HandWrittenSignature' || (pageAnnotationObject.annotations[parseInt(z.toString(), 10)] as unknown as PdfSignAnnotation).signatureName === 'ink') {
                            const collectionData: Object[] =
                            processPathData(signAnnotation.data);
                            const csData: Object[] = splitArrayCollection(collectionData);
                            (signAnnotation.data = JSON.stringify(csData));
                        } else {
                            if (pageAnnotationObject.annotations[parseInt(z.toString(), 10)].shapeAnnotationType === 'SignatureText' &&
                                !this.checkDefaultFont(signAnnotation.fontFamily)) {
                                const bounds: PdfBoundsModel = JSON.parse(String(signAnnotation.bounds));
                                const scaleFactor: number = 3;
                                const fontSize: number = signAnnotation.fontSize as number;
                                const width: number = (bounds && bounds.width) || 150;
                                const height: number = (bounds && bounds.height) || (fontSize * 2.5);
                                const signTypeCanvas: HTMLCanvasElement = createElement('canvas') as HTMLCanvasElement;
                                signTypeCanvas.width = width * scaleFactor;
                                signTypeCanvas.height = height * scaleFactor;
                                const canvasContext: CanvasRenderingContext2D = signTypeCanvas.getContext('2d');
                                canvasContext.scale(scaleFactor, scaleFactor);
                                (canvasContext as CanvasRenderingContext2D & { textRendering: string }).textRendering = 'optimizeLegibility';
                                canvasContext.imageSmoothingEnabled = true;
                                canvasContext.imageSmoothingQuality = 'high';
                                canvasContext.textAlign = 'center';
                                canvasContext.font = fontSize + 'px ' + (pageAnnotationObject.annotations[parseInt(z.toString(), 10)] as unknown as PdfSignAnnotation).fontFamily;
                                const x: number = width / 2;
                                const y: number = (height / 2) + (fontSize * 0.4);
                                canvasContext.fillText(signAnnotation.data, x, y);
                                signAnnotation.data = JSON.stringify(
                                    signTypeCanvas.toDataURL('image/png', 1.0)
                                );
                                pageAnnotationObject.annotations[parseInt(z.toString(), 10)].shapeAnnotationType = 'SignatureImage';
                            } else {
                                signAnnotation.data =
                                    JSON.stringify(signAnnotation.data);
                            }
                        }
                    }
                    newArray = pageAnnotationObject.annotations as unknown as PdfSignAnnotation[];
                }
                annotations[pageAnnotationObject.pageIndex] = newArray;
            }
            annotationCollection = null;
        }
        return JSON.stringify(annotations);
    }

    /**
     *
     * @private
     * @returns {boolean}
     */
    public checkDefaultFont(fontName: string): boolean {
        if (fontName === 'Helvetica' || fontName === 'Times New Roman' || fontName === 'Courier' || fontName === 'Symbol') {
            return true;
        }
        return false;
    }

    /**
     * @param {string} colorString - It describes about the color string value
     * @private
     * @returns {RGBA} - RGBA
     */
    public getRgbCode(colorString: string): RGBA {
        /* eslint-disable-next-line security/detect-unsafe-regex */
        if (!colorString.match(/#([a-z0-9]+)/gi) && !colorString.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d+(?:\.\d+)?))?\)$/)) {
            colorString = this.pdfViewer.annotationModule.nameToHash(colorString);
        }
        let stringArray: string[] = colorString.split(',');
        if (isNullOrUndefined(stringArray[1])) {
            colorString = this.pdfViewer.annotationModule.getValue(colorString, 'rgba');
            stringArray = colorString.split(',');
        }
        const r: number = parseInt(stringArray[0].split('(')[1], 10);
        const g: number = parseInt(stringArray[1], 10);
        const b: number = parseInt(stringArray[2], 10);
        const a: number = parseInt(stringArray[3], 10);
        return { r: r, g: g, b: b, a: a };
    }

    /**
     * @private
     * @param {number} left - The left.
     * @param {number} top - The top.
     * @returns {void}
     */
    public renderSignature(left: number, top: number): void {
        let annot: PdfAnnotationBaseModel;
        let signatureData: string = '';
        const currentAnnotation: PdfAnnotationBaseModel = this.pdfViewerBase.currentSignatureAnnot;
        let annotationName: string = currentAnnotation.signatureName;
        if (annotationName === '' || isNullOrUndefined(annotationName)) {
            annotationName = this.pdfViewer.annotation.createGUID();
        }
        if (currentAnnotation) {
            if (this.pdfViewerBase.currentSignatureAnnot.shapeAnnotationType === 'HandWrittenSignature') {
                annot = {
                    id: currentAnnotation.id, bounds: { x: left, y: top, width: currentAnnotation.bounds.width,
                        height: currentAnnotation.bounds.height }, pageIndex: currentAnnotation.pageIndex, data: currentAnnotation.data,
                    shapeAnnotationType: 'HandWrittenSignature', opacity: currentAnnotation.opacity, fontFamily: currentAnnotation.fontFamily, fontSize: currentAnnotation.fontSize, strokeColor: currentAnnotation.strokeColor, thickness: currentAnnotation.thickness, signatureName: annotationName, annotationIndex: currentAnnotation.annotationIndex, status: AnnotationStatus.NewlyAdded
                };
            }
            if (this.pdfViewerBase.currentSignatureAnnot.shapeAnnotationType === 'SignatureText') {
                annot = {
                    id: currentAnnotation.id, bounds: { x: left, y: top, width: currentAnnotation.bounds.width,
                        height: currentAnnotation.bounds.height }, pageIndex: currentAnnotation.pageIndex, data: currentAnnotation.data,
                    shapeAnnotationType: 'SignatureText', opacity: currentAnnotation.opacity, fontFamily: currentAnnotation.fontFamily, fontSize: currentAnnotation.fontSize, strokeColor: currentAnnotation.strokeColor, thickness: currentAnnotation.thickness, signatureName: annotationName, annotationIndex: currentAnnotation.annotationIndex, status: AnnotationStatus.NewlyAdded
                };
            }
            else if (this.pdfViewerBase.currentSignatureAnnot.shapeAnnotationType === 'SignatureImage') {
                annot = {
                    id: currentAnnotation.id, bounds: { x: left, y: top, width: currentAnnotation.bounds.width,
                        height: currentAnnotation.bounds.height }, pageIndex: currentAnnotation.pageIndex, data: currentAnnotation.data,
                    shapeAnnotationType: 'SignatureImage', opacity: currentAnnotation.opacity, fontFamily: currentAnnotation.fontFamily, fontSize: currentAnnotation.fontSize, strokeColor: currentAnnotation.strokeColor, thickness: currentAnnotation.thickness, signatureName: annotationName, annotationIndex: currentAnnotation.annotationIndex, status: AnnotationStatus.NewlyAdded
                };
            }
            const obj: PdfAnnotationBaseModel = this.pdfViewer.add(annot as PdfAnnotationBase);
            const canvass: HTMLCanvasElement = this.pdfViewerBase.getAnnotationCanvas('_annotationCanvas_', currentAnnotation.pageIndex) as HTMLCanvasElement;
            this.pdfViewer.renderDrawing(canvass, currentAnnotation.pageIndex);
            if (Browser.isDevice && !this.pdfViewer.enableDesktopMode) {
                this.pdfViewer.select([obj.id]);
            }
            this.pdfViewerBase.signatureAdded = true;
            this.storeSignatureData(currentAnnotation.pageIndex, annot);
            if (this.signaturetype === 'Draw') {
                signatureData = this.saveImageString;
            }
            else
            {
                signatureData =  currentAnnotation.data;
            }
            this.pdfViewer.fireSignatureAdd(currentAnnotation.pageIndex, annotationName,
                                            currentAnnotation.shapeAnnotationType, currentAnnotation.bounds, currentAnnotation.opacity,
                                            currentAnnotation.strokeColor, currentAnnotation.thickness, signatureData);
            if (this.pdfViewer.annotation) {
                this.pdfViewer.annotation.onAnnotationMouseDown();
            }
            this.pdfViewerBase.currentSignatureAnnot = null;
            this.pdfViewerBase.signatureCount++;
        }
    }

    /**
     * @param {SignatureAnnotationBase[]} annotationCollection - It describes about the annotation collection
     * @param {number} pageIndex - It describes about the page index
     * @param {boolean} isImport - It describes about the whether the isImport is true or not
     * @param {boolean} isLastAnnot - It describes about the whether the isLastAnnot is true or not
     * @private
     * @returns {void}
     */
    public renderExistingSignature(annotationCollection: (SignatureAnnotationBase & { pageIndex?: number, IsSignature?: boolean })[],
                                   pageIndex: number, isImport: boolean, isLastAnnot?: boolean): void {
        let annot: PdfAnnotationBaseModel;
        let isAnnotationAdded: boolean = false;
        if (!isImport){
            for (let p: number = 0; p < this.signAnnotationIndex.length; p++){
                if (this.signAnnotationIndex[parseInt(p.toString(), 10)] === pageIndex){
                    isAnnotationAdded = true;
                    break;
                }
            }
        }
        if (annotationCollection && !isAnnotationAdded) {
            if (annotationCollection.length > 0 && this.signAnnotationIndex.indexOf(pageIndex) === -1) {
                this.signAnnotationIndex.push(pageIndex);
            }
            for (let n: number = 0; n < annotationCollection.length; n++) {
                const currentAnnotation: SignatureAnnotationBase & { pageIndex?: number, IsSignature?: boolean } =
                    annotationCollection[parseInt(n.toString(), 10)];
                if (currentAnnotation) {
                    let data: string = currentAnnotation.PathData;
                    if (isImport) {
                        if (currentAnnotation.IsSignature) {
                            data = currentAnnotation.PathData;
                        }
                        else if (currentAnnotation.AnnotationType === 'SignatureImage' || currentAnnotation.AnnotationType === 'SignatureText') {
                            data = JSON.parse(JSON.stringify(currentAnnotation.PathData));
                        }
                        else {
                            if (data.includes('command')) {
                                data = getPathString(JSON.parse(currentAnnotation.PathData));
                            }
                            else {
                                data = currentAnnotation.PathData;
                            }
                        }
                    }
                    this.outputString = data;
                    const calculateInkPosition: PdfBoundsModel = this.pdfViewer.annotationModule.inkAnnotationModule.
                        calculateInkSize(this.outputString);
                    this.outputString = '';
                    let rectDiff: number = 0;
                    let rectDifference: number = 1;
                    const bounds: IFormFieldBound & PdfBoundsModel = currentAnnotation.Bounds as IFormFieldBound & PdfBoundsModel;
                    if (calculateInkPosition && (currentAnnotation.AnnotationType === 'Ink' ||
                        currentAnnotation.AnnotationType === 'signature' || currentAnnotation.AnnotationType === 'Signature')) {
                        if (calculateInkPosition.height < 1) {
                            rectDiff = bounds.Height ? bounds.Height : bounds.height;
                            rectDifference = bounds.Height ? bounds.Height : bounds.height;
                        } else if (calculateInkPosition.width < 1) {
                            rectDiff = bounds.Width ? bounds.Width : bounds.width;
                            rectDifference = bounds.Width ? bounds.Width : bounds.width;
                        }
                    }
                    const currentLeft: number = !isNullOrUndefined(bounds.X) ? bounds.X + (rectDiff / 2) : bounds.x + (rectDiff / 2);
                    const currentTop: number = !isNullOrUndefined(bounds.Y) ? bounds.Y + (rectDiff / 2) : bounds.y + (rectDiff / 2);
                    const currentWidth: number = bounds.Width ? bounds.Width - (rectDifference - 1) : bounds.width - (rectDifference - 1);
                    const currentHeight: number = bounds.Height ? bounds.Height - (rectDifference - 1) :
                        bounds.height - (rectDifference - 1);
                    if (currentAnnotation.AnnotationType === 'SignatureText') {
                        annot = {
                            id: 'sign' + this.pdfViewerBase.signatureCount, bounds: { x: currentLeft, y: currentTop, width: currentWidth, height: currentHeight }, pageIndex: pageIndex, data: data, fontFamily: currentAnnotation.FontFamily, fontSize: currentAnnotation.FontSize,
                            shapeAnnotationType: 'SignatureText', opacity: currentAnnotation.Opacity, strokeColor: currentAnnotation.StrokeColor, thickness: currentAnnotation.Thickness, signatureName: currentAnnotation.SignatureName, annotationIndex: currentAnnotation.AnnotationIndex
                        };
                    }
                    else if (currentAnnotation.AnnotationType === 'SignatureImage') {
                        annot = {
                            id: 'sign' + this.pdfViewerBase.signatureCount, bounds: { x: currentLeft, y: currentTop, width: currentWidth, height: currentHeight }, pageIndex: pageIndex, data: data, shapeAnnotationType: 'SignatureImage', opacity: currentAnnotation.Opacity, strokeColor: currentAnnotation.StrokeColor, thickness: currentAnnotation.Thickness, signatureName: currentAnnotation.SignatureName, annotationIndex: currentAnnotation.AnnotationIndex
                        };
                    }
                    else{
                        annot = {
                            id: 'sign' + this.pdfViewerBase.signatureCount, bounds: { x: currentLeft, y: currentTop, width: currentWidth, height: currentHeight }, pageIndex: pageIndex, data: data, shapeAnnotationType: 'HandWrittenSignature', opacity: currentAnnotation.Opacity, strokeColor: currentAnnotation.StrokeColor, thickness: currentAnnotation.Thickness, signatureName: currentAnnotation.SignatureName ? currentAnnotation.SignatureName : 'ink', annotationIndex: currentAnnotation.AnnotationIndex
                        };
                    }
                }
                if (annot.shapeAnnotationType === 'SignatureText' && this.isAddAnnotationProgramatically) {
                    const textWidth: number = this.pdfViewerBase.getTextWidth(annot.data, annot.fontSize, annot.fontFamily);
                    let widthRatio: number = 1;
                    if (textWidth > annot.bounds.width) {
                        widthRatio = annot.bounds.width / textWidth;
                    }
                    annot.fontSize = this.pdfViewerBase.getFontSize(Math.floor((annot.fontSize * widthRatio)));
                    const defaultFontSize: number = 32;
                    annot.bounds.height = annot.fontSize < defaultFontSize ? annot.fontSize * 2 : annot.bounds.height;
                    annot.thickness = 0;
                }
                this.pdfViewer.add(annot as PdfAnnotationBase);
                if (this.isAddAnnotationProgramatically) {
                    annot.status = AnnotationStatus.NewlyAdded;
                    this.pdfViewer.fireSignatureAdd(annot.pageIndex, annot.signatureName,
                                                    annot.shapeAnnotationType, annot.bounds, annot.opacity,
                                                    annot.strokeColor, annot.thickness, annot.data);
                    this.isAddAnnotationProgramatically = false;
                }
                const canvasPageIndex: number = currentAnnotation.pageIndex ? currentAnnotation.pageIndex : currentAnnotation.PageNumber;
                const isNeedToRender: boolean = ((isImport && isLastAnnot) || isNullOrUndefined(isImport) ||
                        !isImport) ? true : false;
                if (isNeedToRender) {
                    const canvass: HTMLCanvasElement = this.pdfViewerBase.getAnnotationCanvas('_annotationCanvas_', canvasPageIndex) as HTMLCanvasElement;
                    this.pdfViewer.renderDrawing(canvass, annot.pageIndex);
                }
                this.storeSignatureData(annot.pageIndex, annot);
                this.pdfViewerBase.currentSignatureAnnot = null;
                this.pdfViewerBase.signatureCount++;
            }
        }
    }

    /**
     * @param {number} pageNumber -It describes about the page number value
     * @param {PdfAnnotationBaseModel | PdfRenderedFields} annotations - It describes about the annotations
     * @private
     * @returns {void}
     */
    public storeSignatureData(pageNumber: number, annotations: PdfAnnotationBaseModel | PdfRenderedFields): void {
        const isRendered: boolean = !!(annotations as PdfAnnotationBaseModel).bounds;
        const pageIndexInput: number = !isNullOrUndefined((annotations as PdfAnnotationBaseModel).pageIndex) ?
            (annotations as PdfAnnotationBaseModel).pageIndex : (annotations as PdfRenderedFields).PageIndex;
        this.pdfViewer.annotation.addAction(pageIndexInput, null, annotations as PdfAnnotationBase, 'Addition', '',
                                            annotations as PdfAnnotationBase, annotations);
        let annotation: PdfSignAnnotation = null;
        let left: number;
        let top: number;
        let width: number;
        let height: number;
        let pageIndex: number;
        const zoomvalue: number = this.pdfViewerBase.getZoomFactor();
        if (isRendered){
            const bounds: PdfBoundsModel = (annotations as PdfAnnotationBaseModel).bounds;
            left = bounds.left ? bounds.left : bounds.x;
            top = bounds.top ? bounds.top : bounds.y;
            width = bounds.width;
            height = bounds.height;
            pageIndex = (annotations as PdfAnnotationBaseModel).pageIndex;
        }
        else{
            const renderedBounds: IFormFieldBound & { left?: number, top?: number, x?: number, y?: number } =
                (annotations as PdfRenderedFields).Bounds;
            const renderedLine: IFormFieldBound = (annotations as PdfRenderedFields).LineBounds;
            left = renderedBounds.left ? renderedBounds.left : renderedBounds.x;
            top = renderedBounds.top ? renderedBounds.top : renderedBounds.y;
            width = renderedLine.Width;
            height = renderedLine.Height;
            pageIndex = (annotations as PdfRenderedFields).PageIndex;
        }
        const annotWrapper: Container = (annotations as PdfAnnotationBaseModel).wrapper;
        if (annotWrapper && annotWrapper.bounds) {
            left = annotWrapper.bounds.left;
            top = annotWrapper.bounds.top;
        }
        if ((annotations as PdfAnnotationBaseModel).shapeAnnotationType === 'SignatureText' && annotWrapper && annotWrapper.children &&
            annotWrapper.children.length > 1 && annotWrapper.children[1]) {
            left = left + annotWrapper.pivot.x + (this.signatureTextContentLeft - (this.signatureTextContentTop *
                 (zoomvalue - (zoomvalue / this.signatureTextContentLeft))));
            top = top + ((annotWrapper.children[1].bounds.y - top) - (annotWrapper.children[1].bounds.y - top) / 3) +
             annotWrapper.pivot.y + (this.signatureTextContentTop * zoomvalue);
        }
        const annotModel: PdfAnnotationBaseModel = annotations as PdfAnnotationBaseModel;
        const renderedAnnot: PdfRenderedFields = annotations as PdfRenderedFields;
        annotation = {
            id: annotModel.id ? annotModel.id : null, bounds: { left: left, top: top, width: width, height: height }, shapeAnnotationType: annotModel.shapeAnnotationType ? annotModel.shapeAnnotationType : 'ink', opacity: annotModel.opacity ? annotModel.opacity : 1, thickness: annotModel.thickness ? annotModel.thickness : 1, strokeColor: annotModel.strokeColor ? annotModel.strokeColor : null, pageIndex: pageIndex, data: annotModel.data ? annotModel.data : renderedAnnot.Value, fontSize: annotModel.fontSize ? annotModel.fontSize : null, fontFamily: annotModel.fontFamily ? annotModel.fontFamily : null, signatureName: annotModel.signatureName ? annotModel.signatureName : renderedAnnot.Name, annotationIndex: annotModel.annotationIndex ? annotModel.annotationIndex : null, status: annotModel.status ? annotModel.status : null
        };
        const sessionSize: number = this.pdfViewerBase.sessionStorageManager.getWindowSessionStorageSize();
        const currentAnnotation: number = Math.round(JSON.stringify(annotation).length / 1024);
        if ((sessionSize + currentAnnotation) > 4500) {
            this.pdfViewerBase.isStorageExceed = true;
            if (!(this.pdfViewerBase.isFormStorageExceed) && this.pdfViewer.formFieldsModule){
                this.pdfViewer.formFieldsModule.clearFormFieldStorage();
            }
        }
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_sign');
        let index: number = 0;
        if (!storeObject) {
            this.storeSignatureCollections(annotation, pageNumber);
            const shapeAnnotation: IPageAnnotations = { pageIndex: pageNumber, annotations: [] };
            shapeAnnotation.annotations.push(annotation as unknown as IAnnotationItem);
            index = shapeAnnotation.annotations.indexOf(annotation as unknown as IAnnotationItem);
            const annotationCollection: IPageAnnotations[] = [];
            annotationCollection.push(shapeAnnotation);
            this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_sign', annotationCollection);
        } else {
            this.storeSignatureCollections(annotation, pageNumber);
            this.pdfViewer.annotationsCollection.delete(this.pdfViewerBase.documentId + '_annotations_sign');
            const pageIndex: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageNumber);
            if (!isNullOrUndefined(pageIndex) && storeObject[parseInt(pageIndex.toString(), 10)]) {
                const pageAnnotations: IPageAnnotations = storeObject[parseInt(pageIndex.toString(), 10)] as IPageAnnotations;
                pageAnnotations.annotations.push(annotation as unknown as IAnnotationItem);
                index = pageAnnotations.annotations.indexOf(annotation as unknown as IAnnotationItem);
            } else {
                const markupAnnotation: IPageAnnotations = { pageIndex: pageNumber, annotations: [] };
                markupAnnotation.annotations.push(annotation as unknown as IAnnotationItem);
                index = markupAnnotation.annotations.indexOf(annotation as unknown as IAnnotationItem);
                storeObject.push(markupAnnotation);
            }
            this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_sign', storeObject);
        }
    }

    /**
     * @param {string} property - It describes about the property value
     * @param {number} pageNumber - It describes about the page number
     * @param {PdfAnnotationBase | PdfAnnotationBaseModel} annotationBase - It describes about the annotation base
     * @param {boolean} isSignatureEdited - It describes about the whether the isSignatureEdited is true or not
     * @private
     * @returns {PdfSignAnnotation} - Isignannotation
     */
    public modifySignatureCollection(property: string, pageNumber: number,
                                     annotationBase: PdfAnnotationBase | PdfAnnotationBaseModel,
                                     isSignatureEdited?: boolean): PdfSignAnnotation {
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        let currentAnnotObject: PdfSignAnnotation = null;
        const pageAnnotations: PdfSignAnnotation[] = this.getAnnotations(pageNumber, null);
        const zoomvalue: number = this.pdfViewerBase.getZoomFactor();
        if (pageAnnotations != null && annotationBase) {
            for (let i: number = 0; i < pageAnnotations.length; i++) {
                if (annotationBase.id === pageAnnotations[parseInt(i.toString(), 10)].id) {
                    if (property === 'bounds') {
                        let top: number;
                        let left: number;
                        if (annotationBase.shapeAnnotationType === 'SignatureText' && annotationBase.wrapper && annotationBase.wrapper.children[1]) {
                            top = annotationBase.wrapper.children[0].bounds.y;
                            left = annotationBase.wrapper.children[0].bounds.x + annotationBase.wrapper.pivot.x +
                             (this.signatureTextContentLeft - (this.signatureTextContentTop * (zoomvalue -
                                 (zoomvalue / this.signatureTextContentLeft))));
                            top = top + ((annotationBase.wrapper.children[1].bounds.y - top) -
                             (annotationBase.wrapper.children[1].bounds.y - top) / 3) + annotationBase.wrapper.pivot.y +
                              (this.signatureTextContentTop * zoomvalue);
                            pageAnnotations[parseInt(i.toString(), 10)].bounds =
                             { left: left, top: top, width: annotationBase.bounds.width, height: annotationBase.bounds.height };
                        } else {
                            pageAnnotations[parseInt(i.toString(), 10)].bounds =
                             { left: annotationBase.wrapper.bounds.left, top: annotationBase.wrapper.bounds.top,
                                 width: annotationBase.bounds.width, height: annotationBase.bounds.height };
                        }
                        pageAnnotations[parseInt(i.toString(), 10)].fontSize = annotationBase.fontSize;
                    } else if (property === 'stroke') {
                        pageAnnotations[parseInt(i.toString(), 10)].strokeColor = annotationBase.wrapper.children[0].style.strokeColor;
                    } else if (property === 'opacity') {
                        pageAnnotations[parseInt(i.toString(), 10)].opacity = annotationBase.wrapper.children[0].style.opacity;
                    } else if (property === 'thickness') {
                        pageAnnotations[parseInt(i.toString(), 10)].thickness = annotationBase.wrapper.children[0].style.strokeWidth;
                    } else if (property === 'delete') {
                        this.updateSignatureCollection(pageAnnotations[parseInt(i.toString(), 10)]);
                        currentAnnotObject = pageAnnotations.splice(i, 1)[0];
                        break;
                    }
                    if (property && property !== 'delete') {
                        this.storeSignatureCollections(pageAnnotations[parseInt(i.toString(), 10)], pageNumber);
                    }
                    if (pageAnnotations[parseInt(i.toString(), 10)].status !== 'NewlyAdded') {
                        pageAnnotations[parseInt(i.toString(), 10)].status = AnnotationStatus.ExistingModified;
                    }
                    if (isSignatureEdited) {
                        pageAnnotations[parseInt(i.toString(), 10)].opacity = annotationBase.wrapper.children[0].style.opacity;
                        pageAnnotations[parseInt(i.toString(), 10)].strokeColor = annotationBase.wrapper.children[0].style.strokeColor;
                        pageAnnotations[parseInt(i.toString(), 10)].thickness = annotationBase.wrapper.children[0].style.strokeWidth;
                        pageAnnotations[parseInt(i.toString(), 10)].bounds =
                             { left: annotationBase.wrapper.bounds.left, top: annotationBase.wrapper.bounds.top,
                                 width: annotationBase.bounds.width, height: annotationBase.bounds.height };
                        pageAnnotations[parseInt(i.toString(), 10)].fontSize = annotationBase.fontSize;
                        this.storeSignatureCollections(pageAnnotations[parseInt(i.toString(), 10)], pageNumber);
                        break;
                    }
                }
            }
            this.manageAnnotations(pageAnnotations, pageNumber);
        }
        return currentAnnotObject;
    }

    /**
     * @param {PdfSignAnnotation} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {void}
     */
    public storeSignatureCollections(annotation: PdfSignAnnotation, pageNumber: number): void {
        const collectionDetails: { isExisting: boolean, position: number } =
            this.checkSignatureCollection(annotation);
        const selectAnnotation: PdfSignAnnotation & { annotName?: string } = cloneObject(annotation) as
            PdfSignAnnotation & { annotName?: string };
        selectAnnotation.annotationId = annotation.signatureName;
        selectAnnotation.pageNumber = pageNumber;
        delete selectAnnotation.annotName;
        if (annotation.id) {
            selectAnnotation.uniqueKey = annotation.id;
            delete selectAnnotation.id;
        }
        let alreadyExists: boolean = false;
        for (let i: number = 0; i < this.pdfViewer.signatures.length; i++) {
            const item: PdfSignAnnotation = this.pdfViewer.signatures[parseInt(i.toString(), 10)];
            if (item.pageIndex === selectAnnotation.pageIndex &&
                item.bounds.x === selectAnnotation.bounds.left &&
                item.bounds.y === selectAnnotation.bounds.top &&
                item.bounds.width === selectAnnotation.bounds.width &&
                item.bounds.height === selectAnnotation.bounds.height) {
                alreadyExists = true;
                break;
            }
        }
        if (!alreadyExists) {
            if (collectionDetails.isExisting) {
                this.pdfViewer.signatures.splice(collectionDetails.position, 0, selectAnnotation);
            } else {
                this.pdfViewer.signatures.push(selectAnnotation);
            }
        }
    }

    private checkSignatureCollection(signature: PdfSignAnnotation): { isExisting: boolean, position: number } {
        const collections: PdfSignAnnotation[] = this.pdfViewer.signatures;
        if (collections && signature) {
            for (let i: number = 0; i < collections.length; i++) {
                const signatureName: string = collections[parseInt(i.toString(), 10)].annotationId ?
                    collections[parseInt(i.toString(), 10)].annotationId : collections[parseInt(i.toString(), 10)].signatureName;
                if (signatureName === signature.signatureName &&
                    (collections[parseInt(i.toString(), 10)].pageNumber === signature.pageNumber ||
                    collections[parseInt(i.toString(), 10)].pageNumber === signature.pageIndex)) {
                    this.pdfViewer.signatures.splice(i, 1);
                    return { isExisting: true, position: i };
                }
            }
        }
        return { isExisting: false, position: null };
    }

    /**
     * @param {PdfSignAnnotation} signature - It describes about the signature
     * @private
     * @returns {void}
     */
    public updateSignatureCollection(signature: PdfSignAnnotation): void {
        const collections: PdfSignAnnotation[] = this.pdfViewer.signatures;
        if (collections && signature) {
            for (let i: number = 0; i < collections.length; i++) {
                if (collections[parseInt(i.toString(), 10)].annotationId === signature.signatureName &&
                    (collections[parseInt(i.toString(), 10)].pageNumber === signature.pageNumber ||
                    collections[parseInt(i.toString(), 10)].pageNumber === signature.pageIndex)) {
                    this.pdfViewer.signatures.splice(i, 1);
                    break;
                }
            }
        }
    }

    /**
     * @param {number} pageNumber - It describes about the page number
     * @param {PdfSignAnnotation} signature - It describes about the signature
     * @private
     * @returns {void}
     */
    public addInCollection(pageNumber: number, signature: PdfSignAnnotation | PdfAnnotationBaseModel | IAnnotationItem): void {
        if (signature) {
            this.storeSignatureCollections(signature as PdfSignAnnotation, pageNumber);
            const pageSignatures: PdfSignAnnotation[] = this.getAnnotations(pageNumber, null);
            if (pageSignatures) {
                pageSignatures.push(signature as PdfSignAnnotation);
            }
            this.manageAnnotations(pageSignatures, pageNumber);
        }
    }

    /**
     * @param {number} pageIndex - This is current page number
     * @param {PdfSignAnnotation[]}  shapeAnnotations - This is annotations
     * @private
     * @returns {PdfSignAnnotation[]}
     */
    public getAnnotations(pageIndex: number, shapeAnnotations: PdfSignAnnotation[]): PdfSignAnnotation[] {
        let annotationCollection: PdfSignAnnotation[];
        const storeObject: IPageAnnotations[] =  this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_sign');
        if (storeObject) {
            const index: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageIndex);
            if (!isNullOrUndefined(index) && storeObject[parseInt(index.toString(), 10)]) {
                annotationCollection = storeObject[parseInt(index.toString(), 10)].annotations as unknown as PdfSignAnnotation[];
            } else {
                annotationCollection = shapeAnnotations;
            }
        } else {
            annotationCollection = shapeAnnotations;
        }
        return annotationCollection;
    }

    /**
     * @param {PdfSignAnnotation[]} pageAnnotations - This is annotation
     * @param {number}  pageNumber - This is current page number
     * @private
     * @returns {void}
     */
    public manageAnnotations(pageAnnotations: PdfSignAnnotation[], pageNumber: number): void {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_sign');
        if (storeObject) {
            this.pdfViewer.annotationsCollection.delete(this.pdfViewerBase.documentId + '_annotations_sign');
            const index: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageNumber);
            if (index != null && storeObject[parseInt(index.toString(), 10)]) {
                storeObject[parseInt(index.toString(), 10)].annotations = pageAnnotations as unknown as IAnnotationItem[];
            }
            this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_sign', storeObject);
        }
    }

    /**
     * @private
     * @param {boolean} isShow - Returns the true or false.
     * @returns {void}
     */
    public showSignatureDialog(isShow: boolean): void {
        if (isShow) {
            this.createSignaturePanel();
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public setAnnotationMode(): void {
        this.pdfViewerBase.isToolbarSignClicked = true;
        this.pdfViewerBase.isInitialField = false;
        this.showSignatureDialog(true);
    }

    /**
     * @private
     * @returns {void}
     */
    public setInitialMode(): void {
        this.pdfViewerBase.isToolbarSignClicked = true;
        this.pdfViewerBase.isInitialField = true;
        this.showSignatureDialog(true);
    }

    /**
     * @param {number} number - Number value
     * @private
     * @returns {number} - number
     */
    public ConvertPointToPixel(number: number): number {
        return (number * (96 / 72));
    }

    /**
     * @param {SignatureAnnotationBase} signature - It describes about the signature
     * @param {number} pageIndex - It describes about the page index
     * @param {boolean} isImport - It describes about the whether the isImport is true or not
     * @private
     * @returns {PdfAnnotationBaseModel} - PdfAnnotationBaseModel
     */
    public updateSignatureCollections(signature: SignatureAnnotationBase | ISignatureAnnotationPayload,
                                      pageIndex: number, isImport?: boolean): PdfAnnotationBaseModel {
        let annot: PdfAnnotationBaseModel;
        if (signature) {
            const bounds: IFormFieldBound = signature.Bounds as IFormFieldBound;
            const currentLeft: number = bounds.X;
            const currentTop: number = bounds.Y;
            const currentWidth: number = bounds.Width;
            const currentHeight: number = bounds.Height;
            let data: string = signature.PathData;
            if (isImport) {
                data = getPathString(JSON.parse(signature.PathData));
            }
            annot = {
                id: 'sign' + signature.SignatureName, annotationIndex: signature.AnnotationIndex,
                bounds: { x: currentLeft, y: currentTop, width: currentWidth, height: currentHeight }, pageIndex: pageIndex, data: data,
                shapeAnnotationType: 'HandWrittenSignature', opacity: signature.Opacity, strokeColor: signature.StrokeColor, thickness: signature.Thickness, signatureName: signature.SignatureName
            };
            return annot;
        }
        return undefined;
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.pdfViewer.annotationsCollection.delete('_annotations_sign');
        const signImage: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_signElement');
        if (signImage) {
            signImage.removeEventListener('change', this.addStampImage);
            if (signImage.parentElement)
            {signImage.parentElement.removeChild(signImage); }
        }
        if (this.signatureDialog)
        {this.signatureDialog.destroy(); }
        if (!this.pdfViewerBase.isLocaleChanged) {
            this.mouseDetection = null;
            this.mouseMoving = true;
            this.canvasTouched = false;
            this.signatureImageWidth = null;
            this.signatureImageHeight = null;
            this.oldX = null;
            this.mouseX = null;
            this.oldY = null;
            this.mouseY = null;
            this.imageSignatureDataUrl = '';
            this.drawSignatureDataUrl = '';
            this.newObject = [];
            this.outputString = '';
            this.drawOutputString = '';
            this.imageOutputString = '';
            this.signatureDialog = null;
            this.signaturecollection = [];
            this.outputcollection = [];
            this.signAnnotationIndex = [];
            this.fontName = '';
            this.fontsign = [];
            this.signfontStyle = [];
            this.signtypevalue = '';
            this.signfont = '';
            this.signHeight = '';
            this.signWidth = '';
            this.signaturetype = '';
            this.tabObj = null;
            this.isSaveSignature = false;
            this.isSaveInitial = false;
            this.isInitialFiledSaveSignature = false;
            this.isSignatureFieldsSaveSignature = false;
            this.saveCheckboxSelection.clear();
            this.issaveTypeSignature = false;
            this.issaveImageSignature = false;
            this.issaveTypeInitial = false;
            this.issaveImageInitial = false;
            this.saveSignatureTypeString = '';
            this.saveInitialTypeString = '';
            this.saveTypeString = '';
            this.signatureTypeString = '';
            this.initialTypeString = '';
            this.saveUploadString = '';
            this.saveSignatureUploadString = '';
            this.saveInitialUploadString = '';
            this.signatureUploadString = '';
            this.initialUploadString = '';
            this.clearUploadString = false;
            this.textValue = '';
            this.signatureDrawString = '';
            this.initialDrawString = '';
            this.signatureTextContentTop = 0.2;
            this.signatureTextContentLeft = 0.7;
            this.saveSignatureString = '';
            this.saveInitialString = '';
            this.saveImageString = '';
            this.currentTargetElement = null;
            this.signatureFields = [];
            this.signatureImageString = '';
            this.initialImageString = '';
            this.maxSaveLimit = 5;
            this.isAddAnnotationProgramatically = null;
        }
    }

    /**
     * This method was used to add signature programmatically
     *
     * @param {HandWrittenSignatureSettings} annotationObject - It describes type of annotation object
     * @param {IPoint} offset - It describes about the signature bounds or location
     * @param {number} pageNumber - It describes about the signature page number
     * @returns {object} - object
     * @private
     */
    public updateSignatureDetails(annotationObject: HandWrittenSignatureSettings, offset: IPoint, pageNumber: number): Object {
        //Creating new object if annotationObject is null
        if (!annotationObject) {
            annotationObject = { offset: { x: 10, y: 10 }, pageNumber: 0,
                width: undefined, height: undefined } as HandWrittenSignatureSettings;
            offset = annotationObject.offset;
        }
        else if (!annotationObject.offset) {
            offset = { x: 10, y: 10 };
        }
        else {
            offset = annotationObject.offset;
        }
        const signatureId: string = this.pdfViewer.annotation.createGUID();
        const annotationSettings: AnnotationSettingsModel = this.pdfViewer.annotation.
            updateSettings(this.pdfViewer.handWrittenSignatureSettings);
        const annotationSelectorSettings: AnnotationSelectorSettingsModel =
        this.pdfViewer.handWrittenSignatureSettings.annotationSelectorSettings;
        this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
        annotationObject.width = annotationObject.width ? annotationObject.width :
            this.pdfViewer.handWrittenSignatureSettings.width ? this.pdfViewer.handWrittenSignatureSettings.width : 150;
        annotationObject.height =
        annotationObject.height ? annotationObject.height : this.pdfViewer.handWrittenSignatureSettings.height ?
            this.pdfViewer.handWrittenSignatureSettings.height : 100;
        annotationObject.thickness =
        annotationObject.thickness ? annotationObject.thickness : this.pdfViewer.handWrittenSignatureSettings.thickness ?
            this.pdfViewer.handWrittenSignatureSettings.thickness : 1;
        annotationObject.opacity =
        annotationObject.opacity ? annotationObject.opacity : this.pdfViewer.handWrittenSignatureSettings.opacity ?
            this.pdfViewer.handWrittenSignatureSettings.opacity : 1;
        annotationObject.strokeColor = annotationObject.strokeColor ? annotationObject.strokeColor : this.pdfViewer.handWrittenSignatureSettings.strokeColor ? this.pdfViewer.handWrittenSignatureSettings.strokeColor : '#000000';
        annotationObject.path = annotationObject.path ? annotationObject.path : this.pdfViewer.handWrittenSignatureSettings.path ? this.pdfViewer.handWrittenSignatureSettings.path : '';
        annotationObject.canSave = annotationObject.canSave ? annotationObject.canSave : false;
        annotationObject.signatureItem = annotationObject.signatureItem ? annotationObject.signatureItem : ['Signature'];
        annotationObject.fontFamily = annotationObject.fontFamily ? annotationObject.fontFamily : 'Helvetica';
        let displayMode: number;
        let signatureLimit: number;
        let initialLimit: number;
        if (annotationObject.signatureItem[0] === 'Initial') {
            displayMode = annotationObject.initialDialogSettings.displayMode ? annotationObject.initialDialogSettings.displayMode : 1;
            initialLimit = annotationObject.saveInitialLimit ? annotationObject.saveInitialLimit :
                this.pdfViewer.handWrittenSignatureSettings.saveInitialLimit;
            this.pdfViewer.handWrittenSignatureSettings.saveInitialLimit =
            this.pdfViewer.handWrittenSignatureSettings.saveInitialLimit < initialLimit ? initialLimit :
                this.pdfViewer.handWrittenSignatureSettings.saveInitialLimit;
        }
        else {
            displayMode = annotationObject.signatureDialogSettings.displayMode ? annotationObject.signatureDialogSettings.displayMode : 1;
            signatureLimit = annotationObject.saveSignatureLimit ? annotationObject.saveSignatureLimit :
                this.pdfViewer.handWrittenSignatureSettings.saveSignatureLimit;
            this.pdfViewer.handWrittenSignatureSettings.saveSignatureLimit =
            this.pdfViewer.handWrittenSignatureSettings.saveSignatureLimit < signatureLimit ? signatureLimit :
                this.pdfViewer.handWrittenSignatureSettings.saveSignatureLimit;
        }
        const signatureAnnotation: (Partial<SignatureAnnotationBase> & { AnnotationSettings: AnnotationSettingsModel,
            AnnotationSelectorSettings: AnnotationSelectorSettingsModel, Status: AnnotationStatus })[] = [];
        let annotType: string;
        if (displayMode === 1) {
            annotType = 'signature';
            let pathData: string = annotationObject.path ? annotationObject.path : '';
            if (!isNullOrUndefined(pathData)) {
                // Check whether the given path of the ink annotation is starts with Move path or Line path.
                if (pathData[0] === 'M' || pathData[0] === 'L') {
                    const collectionData: Object[] = processPathData(pathData);
                    const csData: Object[] = splitArrayCollection(collectionData);
                    pathData = JSON.stringify(csData);
                }
                else {
                    pathData = getPathString(JSON.parse(pathData));
                }
            }
            annotationObject.path = pathData;
        }
        if (displayMode === 2) {
            annotationObject.height = 65;
            annotType = 'SignatureText';
        }
        if (displayMode === 4) {
            annotType = 'SignatureImage';
        }

        //Adding the annotation object to an array and return it
        const signature: Partial<SignatureAnnotationBase> & { AnnotationSettings: AnnotationSettingsModel,
            AnnotationSelectorSettings: AnnotationSelectorSettingsModel, Status: AnnotationStatus } = {
            SignatureName: signatureId,
            AnnotationSettings: annotationSettings,
            AnnotationType: annotType,
            AnnotationSelectorSettings: annotationObject.annotationSelectorSettings ?
                annotationObject.annotationSelectorSettings : annotationSelectorSettings,
            Opacity: annotationObject.opacity,
            PathData: annotationObject.path,
            PageNumber: pageNumber,
            FontFamily: annotationObject.fontFamily,
            FontSize: 32,
            StrokeColor: annotationObject.strokeColor,
            Status: AnnotationStatus.NewlyAdded,
            Thickness: annotationObject.thickness,
            Bounds: { x: offset.x, y: offset.y, width: annotationObject.width, height: annotationObject.height }
        };
        signatureAnnotation[0] = signature;

        //To save the programmatically added signature
        if (annotationObject.canSave) {
            const bounds: PdfBoundsModel = { x: offset.x, y: offset.y, width: annotationObject.width, height: annotationObject.height };
            this.pdfViewerBase.currentSignatureAnnot = null;
            this.outputString = annotationObject.path;
            this.pdfViewerBase.isInitialField = annotationObject.signatureItem[0] === 'Initial' ? true : false;
            let annot: PdfAnnotationBaseModel;
            if (displayMode === 1){
                annot = {
                    id: 'sign' + this.pdfViewerBase.signatureCount, bounds: bounds, pageIndex: annotationObject.pageNumber, data: this.outputString,
                    shapeAnnotationType: 'HandWrittenSignature', opacity: annotationObject.opacity, strokeColor: annotationObject.strokeColor, thickness: annotationObject.thickness, signatureName: signatureId, status: AnnotationStatus.NewlyAdded
                };
            }
            else if (displayMode === 2){
                annot = {
                    id: 'sign' + this.pdfViewerBase.signatureCount, bounds: bounds, pageIndex: annotationObject.pageNumber, data: this.outputString, fontFamily: annotationObject.fontFamily, fontSize: 32,
                    shapeAnnotationType: 'SignatureText', signatureName: signatureId, status: AnnotationStatus.NewlyAdded
                };
            }
            else if (displayMode === 4){
                annot = {
                    id: 'sign' + this.pdfViewerBase.signatureCount, bounds: bounds, pageIndex: annotationObject.pageNumber, data: this.outputString,
                    shapeAnnotationType: 'SignatureImage', signatureName: signatureId, status: AnnotationStatus.NewlyAdded
                };
            }
            this.pdfViewerBase.currentSignatureAnnot = annot;
            this.addSignatureCollection();
            this.outputString = '';
        }
        return { signatureAnnotation };
    }
}
