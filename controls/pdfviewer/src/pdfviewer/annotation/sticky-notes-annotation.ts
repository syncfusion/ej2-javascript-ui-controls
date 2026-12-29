import { IAnnotationBoundsContract } from './annotation-contracts';
import { setSerializedMember } from './annotation-contracts';
import { StickyNotesSettings } from './../pdfviewer';
import { PdfViewerBase, PdfViewer, IPageAnnotations, AjaxHandler, AllowedInteraction, IActionElements, CommentStatus, IPoint, AnnotBoundsRect, IRect, IAnnotationItem, IFreeTextAnnotation, IMeasureShapeAnnotation, AnnotationsInternal, ITextMarkupAnnotation, ILinkAnnotation, IInkAnnotation, IStampAnnotation, IShapeAnnotation, PdfSignAnnotation, Annotations, AnnotationsBase } from '../index';
import { createElement, Browser, DomElements, Internationalization, isBlazor, isNullOrUndefined, SanitizeHtmlHelper} from '@syncfusion/ej2-base';
import { Accordion, BeforeOpenCloseMenuEventArgs, ContextMenu as Context, MenuItemModel, MenuEventArgs } from '@syncfusion/ej2-navigations';
import { InPlaceEditor } from '@syncfusion/ej2-inplace-editor';
import { PdfAnnotationBase } from '../drawing/pdf-annotation';
import { PdfAnnotationBaseModel } from '../drawing/pdf-annotation-model';
import { cloneObject, cloneArray } from '../drawing/drawing-util';
import { resolveAppearanceImage } from './appearance-util';
import { AnnotationSelectorSettingsModel, AnnotationSettingsModel } from '../pdfviewer-model';
import { buildFilterPredicates, FilterPredicates } from './comment-filter-predicates';
import { CommentFilterSettings } from '../pdfviewer';
import { AnnotationStatus } from '../base/pdfviewer-utlis';
import { IRedactionAnnotation } from './redaction-annotation';
import { IImportedTextMarkupPayload } from './text-markup-annotation';
import {
    AnnotBounds,
    FreeTextAnnotationBase,
    InkSignatureAnnotation,
    LinkAnnotationBase,
    MeasureShapeAnnotationBase,
    PopupAnnotationBase,
    RedactionAnnotationBase,
    ShapeAnnotationBase,
    SignatureAnnotationBase,
    TextMarkupAnnotationBase
} from '../pdf-base/annotation-renderer';
import { StampAnnotationBase } from '../pdf-base/page-renderer';
import { IAnnotationCollection } from '../base/pdfviewer-base';
import { ISignatureAnnotationPayload, IAnnotationAppearanceContract, TSerializedAnnotation } from './annotation-contracts';
import { TextBox } from '@syncfusion/ej2-inputs';

/**
 * Shape of the `RenderAnnotationComments` service response.
 * @hidden
 */
export interface IAnnotationCommentsResponse {
    annotationDetails?: IAnnotationDocumentCollection[];
    uniqueId?: string;
    startPageIndex?: number;
    endPageIndex?: number;
    documentId?: string;
}

/**
 * Any of the annotation shapes that flow through the comment-panel mutation
 * API. The comment panel operates on every annotation kind, so its public
 * entry points accept the union of the shapes the sibling modules produce.
 * @hidden
 */
export type IAnnotationInput =
    | IAnnotationItem
    | IStoredAnnotation
    | PdfAnnotationBaseModel
    | ITextMarkupAnnotation
    | IRedactionAnnotation
    | IMeasureShapeAnnotation
    | IShapeAnnotation
    | IStampAnnotation
    | ILinkAnnotation
    | IInkAnnotation
    | IFreeTextAnnotation;

/**
 * An annotation as held in the viewer's stored annotation collection.
 * Carries the union of the members the comment panel reads across the
 * annotation kinds (sticky note, stamp, shape, free text, ink, link, redaction).
 * @hidden
 */
export interface IStoredAnnotation {
    annotName?: string;
    annotationId?: string;
    author?: string;
    subject?: string;
    note?: string;
    notes?: string;
    modifiedDate?: string;
    opacity?: number;
    shapeAnnotationType?: string;
    state?: string;
    stateModel?: string;
    pageNumber?: number;
    pageIndex?: number;
    randomId?: string;
    id?: string;
    rect?: IRect;
    bounds?: IStickyBounds & { x?: number; y?: number };
    dynamicText?: string;
    labelContent?: string;
    enableShapeLabel?: boolean;
    enableInkHighlight?: boolean;
    fontFamily?: string;
    fontColor?: string;
    font?: string;
    textAlign?: string;
    fontSize?: number;
    thickness?: number;
    vertexPoints?: object;
    calloutLines?: object;
    measureType?: string;
    calibrate?: object;
    isLock?: boolean;
    isReadonly?: boolean;
    isCommentLock?: boolean;
    isPrint?: boolean;
    status?: string;
    comments?: PdfComment[];
    annotationSettings?: AnnotationSettingsModel;
    annotationSelectorSettings?: AnnotationSelectorSettingsModel;
    review?: PdfReview;
    customData?: object;
    allowedInteractions?: AllowedInteraction | AllowedInteraction[];
}

/**
 * The public surface of the EJ2 InPlaceEditor that the comment panel
 * reads and writes. `valueEle` and `prevValue` are private on the component
 * but are part of the contract this module relies on.
 * @hidden
 */
export interface ICommentEditor {
    element: HTMLElement;
    value: string | number | boolean;
    valueEle: HTMLElement;
    prevValue?: string;
    enableEditMode?: boolean;
    actionSuccess?: (args: ICommentEditor) => void;
    appendTo(target: HTMLElement | string): void;
    created?: () => void;
    beginEdit?: () => void;
    dataBind?(): void;
    pdfViewerCommentsReadOnlyGuard?(): boolean;
    disabled?: boolean;
    cancel?: boolean
}

/**
 * Settings payload forwarded to the `annotationAdd` event.
 * @hidden
 */
export interface IAnnotationAddSettings {
    opacity?: number;
    borderColor?: string;
    borderWidth?: number;
    author?: string;
    subject?: string;
    modifiedDate?: string;
    fillColor?: string;
    fontSize?: number;
    width?: number;
    height?: number;
    fontColor?: string;
    fontFamily?: string;
    defaultText?: string;
    fontStyle?: string;
    textAlignment?: string;
}

/**
 * A single annotation entry as delivered by the comment service.
 * Carries the server (PascalCase) property names.
 * @hidden
 */
export interface IAnnotationCommentEntry {
    AnnotName?: string;
    AnnotationType?: string;
    ShapeAnnotationType?: string;
    AnnotType?: string;
    Author?: string;
    ModifiedDate?: string;
    Subject?: string;
    Note?: string;
    Text?: string;
    MarkupText?: string;
    Name?: string;
    State?: string;
    StateModel?: string;
    IsCommentLock?: boolean;
    IsPrint?: boolean;
    Opacity?: number;
    Comments?: IAnnotationCommentEntry[];
    customData?: object;
}

/**
 * The sticky-note payload as exchanged with the viewer.
 * Combines the server (PascalCase) property names used by the comment
 * service with the normalised (camelCase) names written back by the module.
 * @hidden
 */
export interface IStickyNotePayload extends IAnnotationCommentEntry, IAnnotationAppearanceContract {
    annotationId?: string;
    state?: string;
    stateModel?: string;
    review?: PdfReview;
    position?: number;
    indent?: boolean;
    dynamicText?: string;
    comments?: IAnnotationCommentEntry[];
    annotName?: string;
    author?: string;
    subject?: string;
    modifiedDate?: string;
    status?: AnnotationStatus;
    isPrint?: boolean;
    isCommentLock?: boolean;
    note?: string;
    notes?: string;
    isLock?: boolean;
    opacity?: number;
    pageIndex?: number;
    shapeAnnotationType?: string;
    annotationSettings?: AnnotationSettingsModel;
    annotationSelectorSettings?: AnnotationSelectorSettingsModel;
    id?: string;
    annotationAddMode?: string;
    allowedInteractions?: AllowedInteraction | AllowedInteraction[];
    AllowedInteraction?: AllowedInteraction | AllowedInteraction[];
    OriginalName?: string;
    Status?: AnnotationStatus;
    color?: string;
    AnnotationIndex?: number;
    AnnotationSettings?: AnnotationSettingsModel;
    AnnotationSelectorSettings?: AnnotationSelectorSettingsModel;
    AnnotType?: string;
    Bounds?: AnnotBounds;
    IsLock?: boolean;
    IsLocked?: boolean;
    IsPrint?: boolean;
    IsCommentLock?: boolean;
    Opacity?: number;
    State?: string;
    StateModel?: string;
    Note?: string;
    Subject?: string;
    Author?: string;
    ModifiedDate?: string;
    Comments?: IAnnotationCommentEntry[];
    CustomData?: object;
    color2?: string;
    Layer?: string;
}

/**
 * Page-level annotation collection as held in `pdfViewerBase.annotationComments`.
 * Each entry list holds server-shape annotations.
 * @hidden
 */
export interface IAnnotationDocumentCollection {
    textMarkupAnnotation: IAnnotationCommentEntry[];
    shapeAnnotation: IAnnotationCommentEntry[];
    measureShapeAnnotation: IAnnotationCommentEntry[];
    stampAnnotations: IAnnotationCommentEntry[];
    stickyNotesAnnotation: IAnnotationCommentEntry[];
    freeTextAnnotation: IAnnotationCommentEntry[];
    redactionAnnotation: IAnnotationCommentEntry[];
    // The signature annotations are held in their own payload, which carries
    // the members of the runtime signature model together with the
    // modification date that the comment panel displays.
    signatureAnnotation?: ISignatureAnnotationPayload[];
    signatureInkAnnotation?: IAnnotationCommentEntry[];
    linkAnnotation?: IAnnotationCommentEntry[];
    annotationOrder?: IAnnotationCommentEntry[];
}
/**
 * The export record of a sticky note annotation: the bounds are written as JSON text.
 * @hidden
 */
type TSerializedPopupAnnotation = TSerializedAnnotation<IPopupAnnotation, 'bounds'>;

/**
 * @hidden
 */
export interface IStickyBounds {
    left: number;
    top: number;
    width: number;
    height: number;
    right?: number;
    bottom?: number;
    X?: number;
    Y?: number;
    Width?: number;
    Height?: number;
    Left?: number;
    Top?: number;
    Right?: number;
    Bottom?: number;
}

/**
 * @hidden
 */
export interface IPopupAnnotation extends IAnnotationItem {
    pathData: string
    bounds: IStickyBounds;
    color: string;
    state: string;
    stateModel: string
    pageNumber: number
    id?: string
    hasPdfAppearance?: boolean;
    templateAppearanceImage?: HTMLImageElement;
    templateAppearanceId?: string;
    isAppearanceStale?: boolean;
    layer?: string;
}

/**
 * Represents a comment associated with an annotation.
 */
export interface PdfComment {
    author: string
    modifiedDate: string
    annotName: string
    subject: string
    parentId: string
    note: string
    state: string
    stateModel: string
    comments: PdfComment[]
    review: PdfReview
    shapeAnnotationType: string
    position?: number
    isLock: boolean
    commentsIndex?: number
    commentStatus?: AnnotationStatus
}

/**
 * Represents the review information associated with an annotation.
 */
export interface PdfReview {
    author: string
    state: string
    stateModel: string
    modifiedDate: string
    annotationId?: string
}

export interface ICommentPanelPageState {
    generation: number;
    status: 'idle' | 'rendering' | 'rendered';
    renderedCount: number;
    timerHandle: number | ReturnType<typeof setTimeout>;
    navigationTargetId?: string;
}

/**
 * StickyNotes module
 */
export class StickyNotesAnnotation {
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;
    private accordionContent: HTMLElement;
    private accordionPageContainer: HTMLElement;
    private accordionContentContainer: HTMLElement;
    private commentsContainer: HTMLElement;
    private commentMenuObj: Context;
    private moreButtonId : string = '';
    private commentsCount: number = 0;
    private commentsreplyCount: number = 0;
    private commentContextMenu: MenuItemModel[] = [];
    private isAccordionContainer: boolean = true;
    private isSetAnnotationType: boolean;
    private isNewcommentAdded: boolean;
    private isCreateContextMenu: boolean = false;
    private commentsRequestHandler: AjaxHandler;
    private selectAnnotationObj: { id: string; annotType: string; pageNumber: number };
    /**
     * @private
     */
    public isCommentsSelected: boolean = false;
    /**
     * @private
     */
    public isAnnotCommentClicked: boolean = false;
    /**
     * @private
     */
    public isAddAnnotationProgramatically: boolean = false;
    /**
     * @private
     */
    public isEditableElement: boolean = false;
    /**
     * @private
     */
    public accordionContainer: HTMLElement;
    /**
     * @private
     */
    public mainContainer: HTMLElement;
    /**
     * @private
     */
    public opacity: number;
    private isPageCommentsRendered: boolean = false;
    private isCommentsRendered: boolean = false;
    /**
     * @private
     */
    public isAnnotationRendered: boolean = false;
    private globalize: Internationalization;
    /**
     * @private
     */
    public textFromCommentPanel: boolean = false;
    private commentPanelRenderVersion: number = 0;
    private commentPanelPageState: { [pageIndex: number]: ICommentPanelPageState } = {};
    private commentPanelPendingPages: { [pageIndex: number]: IAnnotationCommentEntry[] } = {};
    private currentDocumentTotalAnnotations: number = 0;
    private commentPanelLazyRenderThreshold: number = 1000;

    /**
     * @param {PdfViewer} pdfViewer - It describes about the pdfviewer
     * @param {PdfViewerBase} pdfViewerBase - It describes about the pdfviewer base
     * @private
     */
    constructor(pdfViewer: PdfViewer, pdfViewerBase: PdfViewerBase) {
        this.pdfViewer = pdfViewer;
        this.pdfViewerBase = pdfViewerBase;
    }

    /**
     * @param {IStickyNotePayload[]} stickyAnnotations - It describes about the sticky annotations
     * @param {number} pageNumber - It describes about the page number
     * @param {HTMLElement} canvas - It describes about the canvas
     * @param {boolean} isImport - It describes about the isImport
     * @param {boolean} isLastAnnot - It describes about the isLastAnnot
     * @private
     * @returns {void}
     */
    public renderStickyNotesAnnotations(stickyAnnotations: IStickyNotePayload[], pageNumber: number, canvas?: HTMLElement,
                                        isImport?: boolean, isLastAnnot?: boolean): void {
        if (stickyAnnotations) {
            if (stickyAnnotations.length > 0) {
                for (let i: number = 0; i < stickyAnnotations.length; i++) {
                    const annotation: IStickyNotePayload = stickyAnnotations[parseInt(i.toString(), 10)];
                    let isAdded: boolean = false;
                    const pageAnnotations: IAnnotationItem[] = this.getAnnotations(pageNumber, null, 'sticky');
                    if (pageAnnotations !== null) {
                        for (let k: number = 0; k < pageAnnotations.length; k++) {
                            const annotationName: string = annotation.annotName ? annotation.annotName : annotation.AnnotName;
                            const pageAnnotationName: string = pageAnnotations[parseInt(k.toString(), 10)].annotName ?
                                pageAnnotations[parseInt(k.toString(), 10)].annotName :
                                (pageAnnotations[parseInt(k.toString(), 10)] as IStickyNotePayload).AnnotName;
                            if (pageAnnotationName && annotationName && pageAnnotationName === annotationName) {
                                isAdded = true;
                                break;
                            }
                        }
                    }
                    if (!isAdded) {
                        annotation.annotationAddMode =
                         this.pdfViewer.annotationModule.findAnnotationMode(annotation, pageNumber, annotation.AnnotType);
                        let annotationObject: IPopupAnnotation = null;
                        const position: AnnotBounds = annotation.Bounds;
                        const author: string = annotation.Author;
                        annotation.AnnotationSettings = annotation.AnnotationSettings ?
                            annotation.AnnotationSettings : this.pdfViewer.annotationModule.updateAnnotationSettings(annotation);
                        annotation.allowedInteractions = annotation.AllowedInteraction ?
                            annotation.AllowedInteraction : this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
                        let isPrint: boolean = true;
                        if (annotation.annotationAddMode === 'Imported Annotation') {
                            isPrint = annotation.IsPrint;
                        } else {
                            isPrint = (annotation.AnnotationSettings as AnnotationSettingsModel).isPrint;
                        }
                        if (annotation.IsLock || annotation.IsLocked) {
                            annotation.AnnotationSettings.isLock = annotation.IsLock ? annotation.IsLock : annotation.IsLocked;
                        }
                        let status: AnnotationStatus;
                        if (isImport) {
                            status = AnnotationStatus.NewlyAdded;
                        }
                        const annotOpacity: number = (!isNullOrUndefined(annotation.Opacity) && annotation.Opacity >= 0 &&
                            annotation.Opacity <= 1) ? annotation.Opacity : 1;
                        annotationObject = {
                            shapeAnnotationType: 'sticky', annotationIndex: annotation.AnnotationIndex, author: author, modifiedDate: annotation.ModifiedDate, subject: annotation.Subject, note: annotation.Note, opacity: annotOpacity, state: annotation.State, stateModel: annotation.StateModel,
                            pathData: '', comments: this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation, author), review: { state: annotation.State, stateModel: annotation.StateModel, modifiedDate: annotation.ModifiedDate, author: author }, pageNumber: pageNumber,
                            bounds: { left: annotation.Bounds.X, top: annotation.Bounds.Y, width: annotation.Bounds.Width,
                                height: annotation.Bounds.Height, right: annotation.Bounds.Right, bottom: annotation.Bounds.Bottom },
                            annotName: annotation.AnnotName, color: annotation.color,
                            annotationSelectorSettings: this.getSettings(annotation),
                            customData: this.pdfViewer.annotation.getCustomData(annotation),
                            annotationSettings: annotation.AnnotationSettings, allowedInteractions: annotation.allowedInteractions,
                            isPrint: isPrint, isCommentLock: annotation.IsCommentLock, id: annotation.AnnotName,
                            originalName: annotation.OriginalName ? annotation.OriginalName : null,
                            status: !isNullOrUndefined(annotation.Status) ? annotation.Status : status,
                            hasPdfAppearance: annotation.hasPdfAppearance,
                            templateAppearanceImage: annotation.templateAppearanceImage,
                            templateAppearanceId: annotation.templateAppearanceId,
                            isAppearanceStale: annotation.isAppearanceStale, layer: annotation.Layer
                        };
                        annotation.AnnotationSelectorSettings = annotation.AnnotationSelectorSettings ?
                            annotation.AnnotationSelectorSettings : this.pdfViewer.annotationSelectorSettings;
                        const annot: PdfAnnotationBaseModel = {
                            author: author, annotationIndex: annotation.AnnotationIndex, modifiedDate: annotationObject.modifiedDate, annotName: annotationObject.annotName, pageIndex: pageNumber, bounds: { x: position.Left, y: position.Top, width: position.Width, height: position.Height }, strokeColor: 'transparent', stampStrokeColor: '', data: this.setImageSource(), shapeAnnotationType: 'StickyNotes',
                            subject: annotationObject.subject, notes: annotationObject.note, opacity: annotOpacity,
                            id: annotationObject.annotName, fillColor: annotationObject.color,
                            annotationSelectorSettings: annotation.AnnotationSelectorSettings,
                            annotationSettings: annotationObject.annotationSettings,
                            annotationAddMode: annotation.annotationAddMode, isPrint: isPrint,
                            isCommentLock: annotationObject.isCommentLock,
                            status: !isNullOrUndefined(annotation.status) ? annotation.Status : status,
                            hasPdfAppearance: annotationObject.hasPdfAppearance,
                            templateAppearanceImage: annotationObject.templateAppearanceImage,
                            templateAppearanceId: annotationObject.templateAppearanceId,
                            isAppearanceStale: annotationObject.isAppearanceStale, layer: annotationObject.layer
                        };
                        if (canvas) {
                            this.drawStickyNotes(position.Left, position.Top, position.Width, position.Height, pageNumber, annot, canvas);
                        } else {
                            const previousAnnot: PdfAnnotationBaseModel  = this.pdfViewer.nameTable[annot.id];
                            const addedAnnot: PdfAnnotationBaseModel = this.pdfViewer.add(annot as PdfAnnotationBase);
                            if (isImport) {
                                this.pdfViewer.annotationModule.skipAppearanceForImport(annotationObject.annotName);
                                annot.hasPdfAppearance = false;
                                annot.templateAppearanceImage = null;
                                annot.templateAppearanceId = null;
                                annot.isAppearanceStale = false;
                                annotationObject.hasPdfAppearance = false;
                                annotationObject.templateAppearanceImage = null;
                                annotationObject.templateAppearanceId = null;
                                annotationObject.isAppearanceStale = false;
                            }
                            else if (!addedAnnot.templateAppearanceImage) {
                                const resolvedImage: HTMLImageElement = resolveAppearanceImage(annotationObject) ||
                                    (previousAnnot ? previousAnnot.templateAppearanceImage : null);
                                if (resolvedImage) {
                                    addedAnnot.templateAppearanceImage = resolvedImage;
                                    addedAnnot.hasPdfAppearance = true;
                                    annotationObject.templateAppearanceImage = resolvedImage;
                                    annotationObject.hasPdfAppearance = true;
                                }
                            }
                            const isNeedToRender: boolean = ((isImport && isLastAnnot) || isNullOrUndefined(isImport) ||
                        !isImport) ? true : false;
                            this.drawStickyNotes(position.Left, position.Top, position.Width, position.Height, pageNumber, annot,
                                                 null, isNeedToRender);
                            this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_sticky', isImport);
                        }
                        if (this.isAddAnnotationProgramatically)
                        {
                            const settings: IAnnotationAddSettings = {
                                opacity: annot.opacity, borderColor: annot.strokeColor, borderWidth: annot.thickness,
                                author: annotation.author, subject: annotation.subject, modifiedDate: annotation.modifiedDate,
                                fillColor: annot.fillColor, fontSize: annot.fontSize, width: annot.bounds.width,
                                height: annot.bounds.height, fontColor: annot.fontColor, fontFamily: annot.fontFamily,
                                defaultText: annot.dynamicText, fontStyle: annot.font as string, textAlignment: annot.textAlign
                            };
                            this.pdfViewer.fireAnnotationAdd(annot.pageIndex, annot.annotName, 'StickyNotes', annot.bounds, settings);
                        }
                    }
                }
            }
        }
    }

    /**
     * @param {IStickyNotePayload} annotation - It describes about the annotation
     * @private
     * @returns {AnnotationSelectorSettingsModel} - AnnotationSelectorSettingsModel
     */
    public getSettings(annotation: IStickyNotePayload): AnnotationSelectorSettingsModel {
        let selector: AnnotationSelectorSettingsModel = this.pdfViewer.annotationSelectorSettings;
        if (annotation.AnnotationSelectorSettings) {
            selector = typeof(annotation.AnnotationSelectorSettings) === 'string' ? JSON.parse(annotation.AnnotationSelectorSettings) : annotation.AnnotationSelectorSettings;
        } else if (this.pdfViewer.stickyNotesSettings.annotationSelectorSettings) {
            selector = this.pdfViewer.stickyNotesSettings.annotationSelectorSettings;
        }
        return selector;
    }

    /**
     * @param {number} X - It describes about the X
     * @param {number} Y - It describes about the Y
     * @param {number} width - It describes about the width
     * @param {number} height - It describes about the height
     * @param {number} pageIndex - It describes about the page index
     * @param {PdfAnnotationBaseModel} annotation - It describes about the annotation
     * @param {HTMLElement} canvas - It describes about the canvas
     * @param {boolean} isNeedToRender - It describes about the isNeedToRender
     * @private
     * @returns {void}
     */
    public drawStickyNotes(X: number, Y: number, width: number, height: number, pageIndex: number, annotation: PdfAnnotationBaseModel,
                           canvas?: HTMLElement, isNeedToRender?: boolean): void {
        let annot: PdfAnnotationBaseModel;
        let annotationObject: IPopupAnnotation = null;
        const image: HTMLImageElement = new Image();
        image.onload = (): void => {
            let commentsDivid: string;
            let annotationName: string;
            let author: string;
            if (!isNullOrUndefined(this.pdfViewer.annotationSettings.author)) {
                author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.stickyNotesSettings.author;
            } else {
                author = 'Guest';
            }
            const subject: string = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.stickyNotesSettings.subject ? this.pdfViewer.stickyNotesSettings.subject : 'Sticky Note';
            const annotationSettings: AnnotationSettingsModel =
                this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.stickyNotesSettings);
            let annotOpacity: number;
            if (annotation) {
                annotOpacity = (!isNullOrUndefined(annotation.opacity) && annotation.opacity >= 0 && annotation.opacity <= 1) ?
                    annotation.opacity : 1;
                annot = {
                    author: annotation.author, modifiedDate: annotation.modifiedDate, annotName: annotation.annotName, annotationSettings: annotation.annotationSettings && String(annotation.annotationSettings) !== '' ? annotation.annotationSettings : annotationSettings,
                    data: image.src, bounds: { x: X, y: Y, width: width, height: height }, subject: annotation.subject,
                    notes: annotation.notes, opacity: annotOpacity, id: annotation.annotName, shapeAnnotationType: 'StickyNotes', strokeColor: 'transparent', stampStrokeColor: '', pageIndex: annotation.pageIndex, isPrint: annotation.isPrint
                };
            } else {
                annotationName = this.pdfViewer.annotation.createGUID();
                commentsDivid = this.addComments('sticky', pageIndex + 1);
                if (commentsDivid) {
                    const commentElement: HTMLElement = (this.pdfViewer.element as HTMLElement).querySelector('[id="' + commentsDivid + '"]');
                    if (commentElement) {
                        commentElement.id = annotationName;
                    }
                }
                const annotationSelectorSettings: AnnotationSelectorSettingsModel =
                    this.pdfViewer.stickyNotesSettings.annotationSelectorSettings ?
                        this.pdfViewer.stickyNotesSettings.annotationSelectorSettings : this.pdfViewer.annotationSelectorSettings;
                const isPrint: boolean = this.pdfViewer.stickyNotesSettings.isPrint;
                annotOpacity = (!isNullOrUndefined(this.pdfViewer.stickyNotesSettings.opacity) &&
                    this.pdfViewer.stickyNotesSettings.opacity >= 0 &&
                    this.pdfViewer.stickyNotesSettings.opacity <= 1) ? this.pdfViewer.stickyNotesSettings.opacity : 1;
                annot = {
                    bounds: { x: X, y: Y, width: width, height: height }, pageIndex: pageIndex, data: image.src,
                    modifiedDate: this.getDateAndTime(), annotationSettings: annotationSettings,
                    shapeAnnotationType: 'StickyNotes', strokeColor: 'transparent', stampStrokeColor: '', annotName: annotationName, id: annotationName, opacity: annotOpacity, isPrint: isPrint
                };
                const isLock: boolean = this.pdfViewer.stickyNotesSettings.isLock ?
                    this.pdfViewer.stickyNotesSettings.isLock : this.pdfViewer.annotationSettings.isLock;
                const allowedInteractions: AllowedInteraction | AllowedInteraction[] =
                    this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
                annotationObject = {
                    author: author, allowedInteractions: allowedInteractions, modifiedDate: this.getDateAndTime(), subject: subject, shapeAnnotationType: 'sticky', pageNumber: pageIndex,
                    note: '', opacity: annotOpacity, pathData: '', state: '', stateModel: '', color: 'rgba(255,255,0)', comments: [], annotName: annotationName,
                    bounds: { left: X, top: Y, width: width, height: height }, review: { state: '', stateModel: '', modifiedDate: '', author: author },
                    annotationSelectorSettings: annotationSelectorSettings,
                    customData: this.pdfViewer.annotationModule.getData('sticky'), annotationSettings: { isLock: isLock }, isPrint: isPrint, isCommentLock: false, status: AnnotationStatus.NewlyAdded,
                    layer: ''
                };
            }
            if (!annotation) {
                this.pdfViewer.annotation.addAction(pageIndex, null, annot as PdfAnnotationBase, 'Addition', '', annot as PdfAnnotationBase, annot);
                this.pdfViewer.add(annot as PdfAnnotationBase);
                this.pdfViewer.annotationModule.storeAnnotations(pageIndex, annotationObject, '_annotations_sticky');
            }
            if (this.pdfViewerBase.isAddComment) {
                const bounds: IStickyBounds = { left: annot.bounds.x, top: annot.bounds.y, width: annot.bounds.width,
                    height: annot.bounds.height };
                this.pdfViewerBase.updateDocumentEditedProperty(true);
                const settings: IAnnotationAddSettings = { opacity: annot.opacity,
                    author: author, modifiedDate: annot.modifiedDate, subject: subject };
                this.pdfViewer.fireAnnotationAdd(annot.pageIndex, annot.annotName, 'StickyNotes', bounds, settings);
            }
            if (canvas) {
                this.pdfViewer.renderDrawing(canvas as HTMLCanvasElement, pageIndex);
            } else {
                if (isNullOrUndefined(isNeedToRender) || isNeedToRender) {
                    const canvass: HTMLCanvasElement = this.pdfViewerBase.getAnnotationCanvas('_annotationCanvas_', pageIndex) as HTMLCanvasElement;
                    this.pdfViewer.renderDrawing(canvass as HTMLCanvasElement, pageIndex);
                }
            }
            if (Browser.isDevice) {
                this.pdfViewer.select([annot.id], annot.annotationSelectorSettings);
            }
            this.pdfViewerBase.isAddComment = false;
        };
        image.src = this.setImageSource();
    }

    private setImageSource(): string {
        const imageSource: string = 'data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9Im5vIj8+CjxzdmcKICAgeG1sbnM6ZGM9Imh0dHA6Ly9wdXJsLm9yZy9kYy9lbGVtZW50cy8xLjEvIgogICB4bWxuczpjYz0iaHR0cDovL2NyZWF0aXZlY29tbW9ucy5vcmcvbnMjIgogICB4bWxuczpyZGY9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkvMDIvMjItcmRmLXN5bnRheC1ucyMiCiAgIHhtbG5zOnN2Zz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciCiAgIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIKICAgd2lkdGg9IjE2IgogICBoZWlnaHQ9IjE1IgogICB2aWV3Qm94PSIwIDAgNC4yMzMzMzMxIDMuOTY4NzQ5NyIKICAgdmVyc2lvbj0iMS4xIj4KICA8ZyBpZD0ibGF5ZXIxIj4KICAgIDxwYXRoCiAgICAgICBkPSJNIDMuODM4OSwwLjk0MTY3IEMgMy42NTM5LDAuNzAzNjcgMy40MTU5LDAuNTE3NjcgMy4xMjQ5LDAuMzg1NjcgMi44MDc5LDAuMjUzNjcgMi40ODk5LDAuMTczNjcgMi4xMTk5LDAuMTczNjcgMS43NDg5LDAuMTczNjcgMS40MzE5LDAuMjUzNjcgMS4xMTQyLDAuMzg1NjcgMC44MjMxNiwwLjUxNzY3IDAuNTg1MTYsMC43MDM2NyAwLjQwMDE2LDAuOTQxNjcgMC4yMTUxNiwxLjE3OTcgMC4xMzUxNiwxLjQxNzcgMC4xMzUxNiwxLjcwODcgMC4xMzUxNiwxLjk0NjcgMC4xODgxNiwyLjE1ODcgMC4zMjAxNiwyLjM0MzcgMC40NTMxNiwyLjU1NTcgMC42MTExNiwyLjcxMzcgMC44MjMxNiwyLjg0NjcgMC43OTIxNiwzLjE1NDcgMC42NTAxNiwzLjM4MjcgMC40NzkxNiwzLjU4NzcgMC40MjgxNiwzLjY2NzcgMC41MTcxNiwzLjc0MTcgMC42OTExNiwzLjcxOTcgMS4wODgyLDMuNjM5NyAxLjQwNDksMy40NTQ3IDEuNjQyOSwzLjE2MzcgMS44MDE5LDMuMTkwNyAxLjk2MDksMy4yMTY3IDIuMTE5OSwzLjIxNjcgMi40ODk5LDMuMjE2NyAyLjgwNzksMy4xMzc3IDMuMTI0OSwzLjAwNTcgMy40MTU5LDIuODcyNyAzLjY4MDksMi42ODc3IDMuODM4OSwyLjQ0OTcgNC4wMjQ5LDIuMjExNyA0LjEwMzksMS45NzM3IDQuMTAzOSwxLjY4MjcgNC4xMDM5LDEuNDE3NyA0LjAyNDksMS4xNTI3IDMuODM4OSwwLjk0MTY3IFoiCiAgICAgICBpZD0icGF0aDE1MjQiCiAgICAgICBzdHlsZT0iZmlsbDojZmZmNzAwO2ZpbGwtb3BhY2l0eToxO3N0cm9rZTojMDAwMDAwO3N0cm9rZS13aWR0aDowLjI2NDU4MztzdHJva2Utb3BhY2l0eToxIiAvPgogICAgPHBhdGgKICAgICAgIGQ9Ik0gMy4wNDI5LDEuNDE2NyBIIDEuMTkxMiBDIDEuMTExMiwxLjQxNjcgMS4wNTkyLDEuMzYzNyAxLjA1OTIsMS4yODM3IDEuMDU5MiwxLjIwNDcgMS4xMTEyLDEuMTUxNyAxLjE5MTIsMS4xNTE3IEggMy4wNDI5IEMgMy4xMjE5LDEuMTUxNyAzLjE3NDksMS4yMDQ3IDMuMTc0OSwxLjI4MzcgMy4xNzQ5LDEuMzYzNyAzLjEyMTksMS40MTY3IDMuMDQyOSwxLjQxNjcgWiIKICAgICAgIGlkPSJwYXRoMTUzNiIKICAgICAgIHN0eWxlPSJzdHJva2Utd2lkdGg6MC4yNjQ1ODMiIC8+CiAgICA8cGF0aAogICAgICAgZD0iTSAzLjA0MjksMS45NDU3IEggMS4xOTEyIEMgMS4xMTEyLDEuOTQ1NyAxLjA1OTIsMS44OTI3IDEuMDU5MiwxLjgxMjcgMS4wNTkyLDEuNzMzNyAxLjExMTIsMS42ODA3IDEuMTkxMiwxLjY4MDcgSCAzLjA0MjkgQyAzLjEyMTksMS42ODA3IDMuMTc0OSwxLjczMzcgMy4xNzQ5LDEuODEyNyAzLjE3NDksMS44OTI3IDMuMTIxOSwxLjk0NTcgMy4wNDI5LDEuOTQ1NyBaIgogICAgICAgaWQ9InBhdGgxNTQwIgogICAgICAgc3R5bGU9InN0cm9rZS13aWR0aDowLjI2NDU4MyIgLz4KICA8L2c+Cjwvc3ZnPgo=';
        return imageSource;
    }

    /**
     * @private
     * @returns {void}
     */
    public createRequestForComments(): void {
        let jsonObject: object;
        // eslint-disable-next-line
        const proxy: StickyNotesAnnotation = this;
        const startIndex: number = 0;
        const pageLimit: number = 20;
        let pageCount: number = proxy.pdfViewerBase.pageCount;
        if (!proxy.isCommentsRendered) {
            if (pageLimit < pageCount) {
                pageCount = pageLimit;
            } else {
                proxy.isPageCommentsRendered = true;
            }
        }
        if (!this.isCommentsRendered) {
            jsonObject = { pageStartIndex: startIndex.toString(), pageEndIndex: pageCount.toString(), hashId: this.pdfViewerBase.hashId, action: 'RenderAnnotationComments', elementId: this.pdfViewer.element.id, uniqueId: proxy.pdfViewerBase.documentId };
            proxy.isCommentsRendered = true;
        } else {
            jsonObject = { pageStartIndex: pageLimit.toString(), pageEndIndex: pageCount.toString(), hashId: this.pdfViewerBase.hashId, action: 'RenderAnnotationComments', elementId: this.pdfViewer.element.id, uniqueId: proxy.pdfViewerBase.documentId };
        }
        if (this.pdfViewerBase.jsonDocumentId) {
            (jsonObject as { documentId?: string }).documentId = this.pdfViewerBase.jsonDocumentId;
        }
        const url: string = this.pdfViewer.serviceUrl + '/' + this.pdfViewer.serverActionSettings.renderComments;
        proxy.commentsRequestHandler = new AjaxHandler(proxy.pdfViewer);
        proxy.commentsRequestHandler.url = url;
        proxy.commentsRequestHandler.mode = true;
        proxy.commentsRequestHandler.responseType = 'text';
        if (this.pdfViewerBase.clientSideRendering){
            const data : IAnnotationCommentsResponse =
                this.pdfViewer.pdfRendererModule.getAnnotationComments(jsonObject) as IAnnotationCommentsResponse;
            this.renderCommentsOnSuccess(data, proxy);
        }
        else{
            this.pdfViewerBase.requestCollection.push(this.commentsRequestHandler);
            proxy.commentsRequestHandler.send(jsonObject);
            proxy.commentsRequestHandler.onSuccess = function (result: { data: IAnnotationCommentsResponse | string }): void {
                // The service answers with the response object or with its JSON text.
                let data: IAnnotationCommentsResponse | string = result.data;
                const redirect: boolean = proxy.pdfViewerBase.checkRedirection(data);
                if (!redirect) {
                    if (data) {
                        if (typeof data !== 'object') {
                            try {
                                data = JSON.parse(String(data));
                                if (typeof data !== 'object') {
                                    data = JSON.parse(String(data));
                                }
                                if (typeof data !== 'object') {
                                    proxy.pdfViewerBase.onControlError(500, data as string,
                                                                       this.pdfViewer.serverActionSettings.renderComments);
                                    data = null;
                                }
                            } catch (error) {
                                proxy.pdfViewerBase.onControlError(500, data as string, this.pdfViewer.serverActionSettings.renderComments);
                                data = null;
                            }
                        }
                        proxy.renderCommentsOnSuccess(data as IAnnotationCommentsResponse, proxy);
                    }
                }
            };
            proxy.commentsRequestHandler.onFailure = function (result: { status: number; statusText: string }): void {
                this.pdfViewer.fireAjaxRequestFailed(result.status, result.statusText);
            };
            proxy.commentsRequestHandler.onError = function (result: { status: number; statusText: string }): void {
                proxy.pdfViewer.fireAjaxRequestFailed(result.status, result.statusText,
                                                      proxy.pdfViewer.serverActionSettings.renderComments);
            };
        }
    }

    private renderCommentsOnSuccess(data: IAnnotationCommentsResponse, proxy: StickyNotesAnnotation): void {
        if (data) {
            let isInitialRender: boolean = false;
            const annotationDetails: IAnnotationDocumentCollection[] = data.annotationDetails as IAnnotationDocumentCollection[];
            if (proxy.pdfViewerBase.annotationComments) {
                proxy.pdfViewerBase.annotationComments = annotationDetails;
            } else {
                proxy.pdfViewerBase.annotationComments = annotationDetails;
                isInitialRender = true;
            }
            if (data.annotationDetails && data.uniqueId === proxy.pdfViewerBase.documentId) {
                proxy.pdfViewer.fireAjaxRequestSuccess(this.pdfViewer.serverActionSettings.renderComments, data);
                proxy.isAnnotationRendered = true;
                let batchAnnotationCount: number = 0;
                const startPageIndex: number = data.startPageIndex;
                const endPageIndex: number = data.endPageIndex;
                if (data.annotationDetails && !isNullOrUndefined(startPageIndex) && !isNullOrUndefined(endPageIndex)) {
                    for (let k: number = startPageIndex; k < endPageIndex; k++) {
                        const pageDetail: IAnnotationDocumentCollection = data.annotationDetails[parseInt(k.toString(), 10)];
                        if (pageDetail && pageDetail.annotationOrder) {
                            batchAnnotationCount += pageDetail.annotationOrder.length;
                            if (batchAnnotationCount >= 1000) {
                                break;
                            }
                        }
                    }
                }
                proxy.currentDocumentTotalAnnotations += batchAnnotationCount;
                let annotationCollections: IAnnotationDocumentCollection[];
                if (proxy.pdfViewerBase.documentAnnotationCollections) {
                    annotationCollections = proxy.updateAnnotationsInDocumentCollections(proxy.pdfViewerBase.annotationComments,
                                                                                         proxy.pdfViewerBase.documentAnnotationCollections);
                } else {
                    const newCollection: IAnnotationDocumentCollection[] =
                        proxy.pdfViewerBase.createAnnotationsCollection();
                    annotationCollections = proxy.updateAnnotationsInDocumentCollections(proxy.pdfViewerBase.annotationComments,
                                                                                         newCollection);
                }
                proxy.pdfViewerBase.annotationComments = annotationCollections;
                proxy.pdfViewerBase.documentAnnotationCollections = annotationCollections;
                for (let i: number = data.startPageIndex; i < data.endPageIndex; i++) {
                    const newData: IAnnotationDocumentCollection = data.annotationDetails[parseInt(i.toString(), 10)];
                    proxy.pdfViewerBase.updateModifiedDateToLocalDate(newData, 'annotationOrder');
                    proxy.pdfViewerBase.updateModifiedDateToLocalDate(newData, 'freeTextAnnotation');
                    proxy.pdfViewerBase.updateModifiedDateToLocalDate(newData, 'measureShapeAnnotation');
                    proxy.pdfViewerBase.updateModifiedDateToLocalDate(newData, 'shapeAnnotation');
                    proxy.pdfViewerBase.updateModifiedDateToLocalDate(newData, 'signatureAnnotation');
                    proxy.pdfViewerBase.updateModifiedDateToLocalDate(newData, 'signatureInkAnnotation');
                    proxy.pdfViewerBase.updateModifiedDateToLocalDate(newData, 'stampAnnotations');
                    proxy.pdfViewerBase.updateModifiedDateToLocalDate(newData, 'stickyNotesAnnotation');
                    proxy.pdfViewerBase.updateModifiedDateToLocalDate(newData, 'textMarkupAnnotation');
                    proxy.pdfViewerBase.updateModifiedDateToLocalDate(newData, 'redactionAnnotation');
                }
                for (let j: number = data.startPageIndex; j < data.endPageIndex; j++) {
                    if (data.annotationDetails[parseInt(j.toString(), 10)]) {
                        proxy.renderAnnotationCollections(data.annotationDetails[parseInt(j.toString(), 10)], j, isInitialRender);
                    }
                }
                if (!proxy.isPageCommentsRendered) {
                    proxy.isPageCommentsRendered = true;
                    proxy.createRequestForComments();
                }
            }
        }
    }

    /**
     * @param {IAnnotationDocumentCollection[]} excistingAnnotation - It describes about the existing annotation
     * @param {IAnnotationDocumentCollection[]} newAnnotation - It describes about the new annotation
     * @private
     * @returns {IAnnotationDocumentCollection[]} - AnnotationDocumentCollection
     */
    public updateAnnotationsInDocumentCollections(excistingAnnotation: IAnnotationDocumentCollection[] | IAnnotationCollection[],
                                                  newAnnotation: IAnnotationDocumentCollection[] |
                                                  IAnnotationCollection[]): IAnnotationDocumentCollection[] {
        for (let i: number = 0; i < this.pdfViewerBase.pageCount; i++) {
            if (excistingAnnotation[parseInt(i.toString(), 10)] && newAnnotation[parseInt(i.toString(), 10)]) {
                if (excistingAnnotation[parseInt(i.toString(), 10)].textMarkupAnnotation &&
                 excistingAnnotation[parseInt(i.toString(), 10)].textMarkupAnnotation.length !== 0 &&
                  newAnnotation[parseInt(i.toString(), 10)].textMarkupAnnotation) {
                    for (let j: number = 0; j < excistingAnnotation[parseInt(i.toString(), 10)].textMarkupAnnotation.length; j++) {
                        this.updateDocumentAnnotationCollections(excistingAnnotation[parseInt(i.toString(), 10)].
                            textMarkupAnnotation[parseInt(j.toString(), 10)],
                                                                 newAnnotation[parseInt(i.toString(), 10)].textMarkupAnnotation);
                    }
                }
                if (excistingAnnotation[parseInt(i.toString(), 10)].shapeAnnotation &&
                 excistingAnnotation[parseInt(i.toString(), 10)].shapeAnnotation.length !== 0 &&
                  newAnnotation[parseInt(i.toString(), 10)].shapeAnnotation) {
                    for (let j: number = 0; j < excistingAnnotation[parseInt(i.toString(), 10)].shapeAnnotation.length; j++) {
                        this.updateDocumentAnnotationCollections(excistingAnnotation[parseInt(i.toString(), 10)].
                            shapeAnnotation[parseInt(j.toString(), 10)],
                                                                 newAnnotation[parseInt(i.toString(), 10)].shapeAnnotation);
                    }
                }
                if (excistingAnnotation[parseInt(i.toString(), 10)].linkAnnotation &&
                 excistingAnnotation[parseInt(i.toString(), 10)].linkAnnotation.length !== 0 &&
                  newAnnotation[parseInt(i.toString(), 10)].linkAnnotation) {
                    for (let j: number = 0; j < excistingAnnotation[parseInt(i.toString(), 10)].linkAnnotation.length; j++) {
                        this.updateDocumentAnnotationCollections(excistingAnnotation[parseInt(i.toString(), 10)].
                            linkAnnotation[parseInt(j.toString(), 10)],
                                                                 newAnnotation[parseInt(i.toString(), 10)].linkAnnotation);
                    }
                }
                if (excistingAnnotation[parseInt(i.toString(), 10)].redactionAnnotation &&
                 excistingAnnotation[parseInt(i.toString(), 10)].redactionAnnotation.length !== 0 &&
                  newAnnotation[parseInt(i.toString(), 10)].redactionAnnotation) {
                    for (let j: number = 0; j < excistingAnnotation[parseInt(i.toString(), 10)].redactionAnnotation.length; j++) {
                        this.updateDocumentAnnotationCollections(excistingAnnotation[parseInt(i.toString(), 10)].
                            redactionAnnotation[parseInt(j.toString(), 10)],
                                                                 newAnnotation[parseInt(i.toString(), 10)].redactionAnnotation);
                    }
                }
                if (excistingAnnotation[parseInt(i.toString(), 10)].measureShapeAnnotation &&
                 excistingAnnotation[parseInt(i.toString(), 10)].measureShapeAnnotation.length !== 0 &&
                  newAnnotation[parseInt(i.toString(), 10)].measureShapeAnnotation) {
                    for (let j: number = 0; j < excistingAnnotation[parseInt(i.toString(), 10)].measureShapeAnnotation.length; j++) {
                        this.updateDocumentAnnotationCollections(excistingAnnotation[parseInt(i.toString(), 10)].
                            measureShapeAnnotation[parseInt(j.toString(), 10)], newAnnotation[parseInt(i.toString(), 10)].
                            measureShapeAnnotation);
                    }
                }
                if (excistingAnnotation[parseInt(i.toString(), 10)].stampAnnotations &&
                 excistingAnnotation[parseInt(i.toString(), 10)].stampAnnotations.length !== 0 &&
                  newAnnotation[parseInt(i.toString(), 10)].stampAnnotations) {
                    for (let j: number = 0; j < excistingAnnotation[parseInt(i.toString(), 10)].stampAnnotations.length; j++) {
                        this.updateDocumentAnnotationCollections(excistingAnnotation[parseInt(i.toString(), 10)].
                            stampAnnotations[parseInt(j.toString(), 10)],
                                                                 newAnnotation[parseInt(i.toString(), 10)].stampAnnotations);
                    }
                }
                if (excistingAnnotation[parseInt(i.toString(), 10)].stickyNotesAnnotation &&
                 excistingAnnotation[parseInt(i.toString(), 10)].stickyNotesAnnotation.length !== 0 &&
                  newAnnotation[parseInt(i.toString(), 10)].stickyNotesAnnotation) {
                    for (let j: number = 0; j < excistingAnnotation[parseInt(i.toString(), 10)].stickyNotesAnnotation.length; j++) {
                        this.updateDocumentAnnotationCollections(excistingAnnotation[parseInt(i.toString(), 10)].
                            stickyNotesAnnotation[parseInt(j.toString(), 10)], newAnnotation[parseInt(i.toString(), 10)].
                            stickyNotesAnnotation);
                    }
                }
                if (excistingAnnotation[parseInt(i.toString(), 10)].freeTextAnnotation &&
                 excistingAnnotation[parseInt(i.toString(), 10)].freeTextAnnotation.length !== 0 &&
                  newAnnotation[parseInt(i.toString(), 10)].freeTextAnnotation) {
                    for (let j: number = 0; j < excistingAnnotation[parseInt(i.toString(), 10)].freeTextAnnotation.length; j++) {
                        this.updateDocumentAnnotationCollections(excistingAnnotation[parseInt(i.toString(), 10)].
                            freeTextAnnotation[parseInt(j.toString(), 10)], newAnnotation[parseInt(i.toString(), 10)].
                            freeTextAnnotation);
                    }
                }
                if (excistingAnnotation[parseInt(i.toString(), 10)].signatureAnnotation &&
                 excistingAnnotation[parseInt(i.toString(), 10)].signatureAnnotation.length !== 0 &&
                  newAnnotation[parseInt(i.toString(), 10)].signatureAnnotation) {
                    for (let j: number = 0; j < excistingAnnotation[parseInt(i.toString(), 10)].signatureAnnotation.length; j++) {
                        this.updateDocumentAnnotationCollections(excistingAnnotation[parseInt(i.toString(), 10)].
                            signatureAnnotation[parseInt(j.toString(), 10)], newAnnotation[parseInt(i.toString(), 10)].
                            signatureAnnotation);
                    }
                }
                if (excistingAnnotation[parseInt(i.toString(), 10)].signatureInkAnnotation &&
                 excistingAnnotation[parseInt(i.toString(), 10)].signatureInkAnnotation.length !== 0 &&
                  newAnnotation[parseInt(i.toString(), 10)].signatureInkAnnotation) {
                    for (let j: number = 0; j < excistingAnnotation[parseInt(i.toString(), 10)].signatureInkAnnotation.length; j++) {
                        this.updateDocumentAnnotationCollections(excistingAnnotation[parseInt(i.toString(), 10)].
                            signatureInkAnnotation[parseInt(j.toString(), 10)],
                                                                 newAnnotation[parseInt(i.toString(), 10)].signatureInkAnnotation);
                    }
                }
            }
        }
        return newAnnotation;
    }

    private updateDocumentAnnotationCollections(excistingAnnotation: IAnnotationCommentEntry,
                                                newAnnotation: IAnnotationCommentEntry[] | object[]): void {
        if (newAnnotation.length === 0) {
            newAnnotation.push(excistingAnnotation);
        } else {
            let isAdded: boolean = false;
            for (let i: number = 0; i < newAnnotation.length; i++) {
                // The collection entries are the stored annotations, so the
                // annotation name is read from the stored member.
                const newAnnotationName: string = (newAnnotation[parseInt(i.toString(), 10)] as IAnnotationCommentEntry).AnnotName;
                if ((excistingAnnotation.AnnotName && newAnnotationName) &&
                 (excistingAnnotation.AnnotName === newAnnotationName)) {
                    isAdded = true;
                    break;
                }
            }
            if (!isAdded) {
                newAnnotation.push(excistingAnnotation);
            }
        }
    }

    private renderAnnotationCollections(pageAnnotations: IAnnotationDocumentCollection, pageNumber: number,
                                        isInitialRender: boolean): void {
        const pageCollections: IAnnotationCommentEntry[] = [];
        const collection: IAnnotationCommentEntry[] = pageAnnotations.annotationOrder;
        let annotation: IAnnotationCommentEntry;
        const renderAnnot: boolean = !isInitialRender && !this.pdfViewerBase.clientSideRendering && !!pageCollections;
        if (!isNullOrUndefined(collection)) {
            for (let l: number = 0; l < collection.length; l++) {
                annotation = collection[parseInt(l.toString(), 10)];
                const type: any = annotation.AnnotType ? annotation.AnnotType : annotation.AnnotationType;
                if (this.pdfViewer.dateTimeFormat) {
                    annotation.ModifiedDate =
                     this.pdfViewer.annotationModule.stickyNotesAnnotationModule.getDateAndTime(annotation.ModifiedDate);
                }
                pageCollections.push(annotation);
                switch (type) {
                case 'textMarkup':
                    if (!isNullOrUndefined(this.pdfViewer.annotationModule) &&
                     (!isNullOrUndefined(this.pdfViewer.annotationModule.textMarkupAnnotationModule))) {
                        this.updateCollections(this.pdfViewer.annotationModule.textMarkupAnnotationModule.
                            updateTextMarkupAnnotationCollections(annotation as IImportedTextMarkupPayload, pageNumber),
                                               false, true);
                    }
                    break;
                case 'shape_measure':
                    if (!isNullOrUndefined(this.pdfViewer.annotationModule) &&
                     (!isNullOrUndefined(this.pdfViewer.annotationModule.measureAnnotationModule))) {
                        this.updateCollections(this.pdfViewer.annotationModule.measureAnnotationModule.
                            updateMeasureAnnotationCollections(annotation as MeasureShapeAnnotationBase, pageNumber),
                                               false, true);
                    }
                    break;
                case 'redaction':
                case 'textRedact':
                    // Add this new block for redaction annotations
                    if (pageAnnotations.redactionAnnotation && pageAnnotations.redactionAnnotation.length !== 0 &&
                        this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.redactionAnnotationModule) {
                        this.updateCollections(this.pdfViewer.annotationModule.redactionAnnotationModule
                            .updateRedactionAnnotationCollections(annotation as RedactionAnnotationBase, pageNumber),
                                               false, true);
                    }
                    break;
                case 'shape':
                    if (!isNullOrUndefined(this.pdfViewer.annotationModule) &&
                     (!isNullOrUndefined(this.pdfViewer.annotationModule.shapeAnnotationModule))) {
                        this.updateCollections(this.pdfViewer.annotationModule.shapeAnnotationModule.
                            updateShapeAnnotationCollections(annotation as MeasureShapeAnnotationBase, pageNumber), false, true);
                    }
                    break;
                case 'link':
                    if (!isNullOrUndefined(this.pdfViewer.annotationModule) &&
                     (!isNullOrUndefined(this.pdfViewer.annotationModule.PdfLinkAnnotationModule))) {
                        this.updateCollections(this.pdfViewer.annotationModule.PdfLinkAnnotationModule.
                            updateLinkAnnotationCollections(annotation as LinkAnnotationBase, pageNumber), false, true);
                    }
                    break;
                case 'sticky':
                    this.updateCollections(this.updateStickyNotesAnnotationCollections(annotation,
                                                                                       pageNumber), false, true);
                    break;
                case 'stamp':
                    if (!isNullOrUndefined(this.pdfViewer.annotationModule) &&
                     (!isNullOrUndefined(this.pdfViewer.annotationModule.stampAnnotationModule))) {
                        this.updateCollections(this.pdfViewer.annotationModule.stampAnnotationModule.
                            updateStampAnnotationCollections(annotation as StampAnnotationBase, pageNumber), false, true);
                    }
                    break;
                case 'Ink':
                    if (!isNullOrUndefined(this.pdfViewer.annotationModule) &&
                     (!isNullOrUndefined(this.pdfViewer.annotationModule.inkAnnotationModule))) {
                        this.updateCollections(this.pdfViewer.annotationModule.inkAnnotationModule.
                            updateInkCollections(annotation as InkSignatureAnnotation, pageNumber), false, true);
                    }
                    break;
                case 'Text Box':
                    if (!isNullOrUndefined(this.pdfViewer.annotationModule) &&
                     (!isNullOrUndefined(this.pdfViewer.annotationModule.freeTextAnnotationModule))) {
                        this.updateCollections(this.pdfViewer.annotationModule.freeTextAnnotationModule.
                            updateFreeTextAnnotationCollections(annotation as FreeTextAnnotationBase, pageNumber), false, true);
                    }
                    break;
                default:
                    break;
                }
            }
        }
        if (pageAnnotations.signatureAnnotation && pageAnnotations.signatureAnnotation.length !== 0) {
            for (let i: number = 0; i < pageAnnotations.signatureAnnotation.length; i++) {
                if (this.pdfViewer.dateTimeFormat) {
                    pageAnnotations.signatureAnnotation[parseInt(i.toString(), 10)].ModifiedDate =
                     this.pdfViewer.annotationModule.stickyNotesAnnotationModule.
                         getDateAndTime(pageAnnotations.signatureAnnotation[parseInt(i.toString(), 10)].ModifiedDate);
                }
                this.updateCollections(this.pdfViewerBase.signatureModule.
                    updateSignatureCollections(pageAnnotations.signatureAnnotation[parseInt(i.toString(), 10)], pageNumber), true, true);
            }
        }
        if (this.pdfViewer.toolbarModule) {
            this.renderAnnotationComments(pageCollections, pageNumber, annotation && (annotation as ShapeAnnotationBase).IsCloudShape);
        }
        if (isInitialRender || renderAnnot) {
            this.pdfViewer.viewerBase.isInitialLoad = true;
            for (let i: number = 0; i < this.pdfViewerBase.renderedPagesList.length; i++) {
                if (this.pdfViewerBase.renderedPagesList[parseInt(i.toString(), 10)] === pageNumber) {
                    this.pdfViewerBase.renderAnnotations(pageNumber, pageAnnotations, false);
                }
            }
            this.pdfViewer.viewerBase.isInitialLoad = false;
        }
    }

    /**
     * @param {Annotation} annotation - It describes about the annotation
     * @param {boolean} isSignature - It describes about the issignature
     *  @param {boolean} isInitialAnnotationLoad - It describes about the initial annotation load.
     * @private
     * @returns {void}
     */
    public updateCollections(annotation: IAnnotationItem | PdfSignAnnotation | PdfAnnotationBaseModel,
                             isSignature?: boolean, isInitialAnnotationLoad?: boolean): void {
        if (!annotation) {
            return;
        }
        if (isInitialAnnotationLoad && annotation) {
            if (isSignature) {
                this.pdfViewer.signatures.push(annotation as PdfSignAnnotation);
            } else {
                this.pdfViewer.annotations.push(annotation as IAnnotationItem);
            }
            return;
        }
        let isAdded: boolean = false;
        let collections: IAnnotationItem[] | PdfSignAnnotation[];
        if (isSignature) {
            collections = this.pdfViewer.signatures;
        } else {
            collections = this.pdfViewer.annotations;
        }
        if (collections && annotation) {
            for (let i: number = 0; i < collections.length; i++) {
                if (isSignature) {
                    if ((collections[parseInt(i.toString(), 10)] as PdfSignAnnotation).signatureName ===
                        (annotation as PdfSignAnnotation).signatureName &&
                        (collections[parseInt(i.toString(), 10)] as PdfSignAnnotation).pageNumber ===
                            (annotation as PdfSignAnnotation).pageIndex) {
                        isAdded = true;
                        break;
                    }
                }
                else {
                    type TPageNumberAnnotation = IMeasureShapeAnnotation | ILinkAnnotation | IRedactionAnnotation |
                    IShapeAnnotation | IStampAnnotation | IPopupAnnotation | ITextMarkupAnnotation;
                    const collectionAnnotation: IAnnotationItem = collections[parseInt(i.toString(), 10)] as IAnnotationItem;
                    if (collectionAnnotation.annotationId === (annotation as IAnnotationItem).annotationId &&
                        (collectionAnnotation as TPageNumberAnnotation).pageNumber ===
                        (annotation as TPageNumberAnnotation).pageNumber) {
                        isAdded = true;
                        break;
                    }
                }
            }
        }
        if (!isAdded && annotation) {
            if (isSignature) {
                this.pdfViewer.signatures.push(annotation as PdfSignAnnotation);
            } else {
                this.pdfViewer.annotations.push(annotation as IAnnotationItem);
            }
        }

    }

    /**
     * @param {IAnnotationCommentEntry[]} data - It describes about the data
     * @param {number} pageIndex - It describes about the page index
     * @param {boolean} isCloudShape - It describes about the isCloudShape
     * @private
     * @returns {void}
     */
    public renderAnnotationComments(data: IAnnotationCommentEntry[], pageIndex: number, isCloudShape?: boolean): void {
        pageIndex = pageIndex + 1;
        if (data) {
            if (data.length !== 0) {
                const hasNonLinkAnnotation: boolean = data.some(
                    (item: IAnnotationCommentEntry) => item.ShapeAnnotationType !== 'Link');
                if (!(data.length === 1 && (data[0].AnnotationType === 'Signature' || data[0].AnnotationType === 'signature')) && hasNonLinkAnnotation) {
                    this.createPageAccordion(pageIndex);
                }
                if (this.currentDocumentTotalAnnotations > this.commentPanelLazyRenderThreshold) {
                    this.bindAccordionExpandForPage(pageIndex);
                    this.commentPanelPendingPages[parseInt(pageIndex.toString(), 10)] = data;
                    this.commentPanelPageState[parseInt(pageIndex.toString(), 10)] = {
                        generation: this.commentPanelRenderVersion,
                        status: 'idle',
                        renderedCount: 0,
                        timerHandle: null
                    };
                }
                else {
                    for (let i: number = 0; i < data.length; i++) {
                        if (data[parseInt(i.toString(), 10)].ShapeAnnotationType !== 'Link' &&
                            data[parseInt(i.toString(), 10)].AnnotName &&
                            (data[parseInt(i.toString(), 10)].AnnotName.split('freeText').length === 1)) {
                            this.createCommentControlPanel(data[parseInt(i.toString(), 10)], pageIndex,
                                                           undefined, undefined, undefined, isCloudShape, undefined);
                        }
                    }
                }
                const newCommentsDiv: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-pv-new-comments-div');
                if (newCommentsDiv) {
                    for (let j: number = 0; j < newCommentsDiv.length; j++) {
                        newCommentsDiv[parseInt(j.toString(), 10)].style.display = 'none';
                    }
                }
            }
        }
    }

    private bindAccordionExpandForPage(pageIndex: number): void {
        const accordionContainer: DomElements = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageIndex) as DomElements;
        if (!accordionContainer || !accordionContainer.ej2_instances ||
            !accordionContainer.ej2_instances[0]) {
            return;
        }
        const widget: Accordion & { __commentPanelRenderBound?: boolean } =
            accordionContainer.ej2_instances[0] as Accordion & { __commentPanelRenderBound?: boolean };
        if (widget.__commentPanelRenderBound) {
            return;
        }
        widget.__commentPanelRenderBound = true;
        widget.addEventListener('expanding', () => {
            this.schedulePageCommentsRender(pageIndex);
        });
    }

    private schedulePageCommentsRender(pageIndex: number): void {
        const state: ICommentPanelPageState = this.commentPanelPageState[parseInt(pageIndex.toString(), 10)];
        const pending: IAnnotationCommentEntry[] = this.commentPanelPendingPages[parseInt(pageIndex.toString(), 10)];
        if (!state || !pending || state.status === 'rendered') {
            return;
        }
        if (state.status === 'rendering') {
            return;
        }
        const batchSize: number = Math.max(1, (this.pdfViewer as { commentPanelRenderBatchSize?: number })
            .commentPanelRenderBatchSize || 20);
        state.status = 'rendering';
        const moveAddedCommentsToEnd: () => void = () => {
            const accordionContent: HTMLElement | null = document.getElementById(`${this.pdfViewer.element.id}_accordioncontent${pageIndex}`);
            if (accordionContent) {
                const pendingNames: { [annotName: string]: boolean } = Object.create(null);
                for (let j: number = 0; j < pending.length; j++) {
                    if (pending[parseInt(j.toString(), 10)] && pending[parseInt(j.toString(), 10)].AnnotName) {
                        pendingNames[pending[parseInt(j.toString(), 10)].AnnotName] = true;
                    }
                }
                const addedCommentContainers: HTMLElement[] = [];
                for (let k: number = 0; k < accordionContent.children.length; k++) {
                    const child: HTMLElement = accordionContent.children[parseInt(k.toString(), 10)] as HTMLElement;
                    if (child.classList.contains('e-pv-comments-container') &&
                        !pendingNames[child.id]) {
                        addedCommentContainers.push(child);
                    }
                }
                for (let m: number = 0; m < addedCommentContainers.length; m++) {
                    accordionContent.appendChild(addedCommentContainers[parseInt(m.toString(), 10)]);
                }
            }
        };
        const flush: () => void = () => {
            if (state.renderedCount >= pending.length) {
                moveAddedCommentsToEnd();
                state.status = 'rendered';
                state.timerHandle = null;
                if (state.navigationTargetId) {
                    this.scrollCommentIntoView(state.navigationTargetId);
                    state.navigationTargetId = null;
                }
                return;
            }
            const end: number = Math.min(state.renderedCount + batchSize, pending.length);
            for (let i: number = state.renderedCount; i < end; i++) {
                const item: IAnnotationCommentEntry = pending[parseInt(i.toString(), 10)];
                if (item && item.ShapeAnnotationType !== 'Link' && item.AnnotName && (item.AnnotName.split('freeText').length === 1)) {
                    this.createCommentControlPanel(item, pageIndex);
                }
            }
            state.renderedCount = end;
            if (state.renderedCount >= pending.length) {
                moveAddedCommentsToEnd();
                state.status = 'rendered';
                state.timerHandle = null;
                if (state.navigationTargetId) {
                    this.scrollCommentIntoView(state.navigationTargetId);
                    state.navigationTargetId = null;
                }
                return;
            }
            state.timerHandle = setTimeout(flush, 0);
        };
        state.timerHandle = setTimeout(flush, 0);
    }

    private cancelPendingRenders(): void {
        for (const key of Object.keys(this.commentPanelPageState)) {
            const state: ICommentPanelPageState = this.commentPanelPageState[parseInt(key, 10)];
            if (state && state.timerHandle) {
                clearTimeout(state.timerHandle as ReturnType<typeof setTimeout>);
                state.timerHandle = null;
            }
        }
        this.commentPanelRenderVersion = this.commentPanelRenderVersion + 1;
    }

    private ensureCommentShellForAnnotation(annotName: string, pageNumber: number): HTMLElement | null {
        const existing: HTMLElement = document.getElementById(annotName);
        const state: ICommentPanelPageState = this.commentPanelPageState[parseInt(pageNumber.toString(), 10)];
        const pending: IAnnotationCommentEntry[] = this.commentPanelPendingPages[parseInt(pageNumber.toString(), 10)];
        if (existing && existing.classList.contains('e-pv-comments-container')) {
            if (state && pending && state.status !== 'rendered') {
                this.schedulePageCommentsRender(pageNumber);
            }
            return existing;
        }
        if (!state || !pending) {
            return null;
        }
        const accordion: DomElements = document.getElementById(`${this.pdfViewer.element.id}_accordionContainer${pageNumber}`) as DomElements;
        const accordionInstance: Accordion = accordion.ej2_instances[0] as Accordion;
        if (accordionInstance && typeof accordionInstance.expandItem === 'function') {
            accordionInstance.expandItem(true);
        }
        let targetIndex: number = -1;
        for (let i: number = state.renderedCount; i < pending.length; i++) {
            const item: IAnnotationCommentEntry = pending[parseInt(i.toString(), 10)];
            if (item.AnnotName === annotName) {
                targetIndex = i;
                break;
            }
        }
        if (targetIndex === -1) {
            return null;
        }
        const stop: number = targetIndex + 1;
        for (let i: number = state.renderedCount; i < stop; i++) {
            const item: IAnnotationCommentEntry = pending[parseInt(i.toString(), 10)];
            if (item && item.ShapeAnnotationType !== 'Link' && item.AnnotName && item.AnnotName.includes('freeText')) {
                this.createCommentControlPanel(item, pageNumber);
            }
        }
        state.renderedCount = stop;
        const target: HTMLElement = document.getElementById(annotName);
        this.schedulePageCommentsRender(pageNumber);
        return target;
    }

    /**
     * @private
     * @param {string} annotName - describes the annotation name
     * @param {number} pageIndex - describes the page number
     * @returns {void}
     */
    public showCommentsPanelForAnnotation(annotName: string, pageIndex: number): void {
        if (!this.pdfViewer.enableCommentPanel) {
            return;
        }
        const pageNumber: number = pageIndex + 1;
        this.pdfViewer.annotationModule.showCommentsPanel();
        const target: HTMLElement  = this.ensureCommentShellForAnnotation(annotName, pageNumber);
        if (!target) {
            return;
        }
        const state: ICommentPanelPageState = this.commentPanelPageState[parseInt(pageNumber.toString(), 10)];
        if (state && state.status !== 'rendered') {
            state.navigationTargetId = annotName;
        }
        const commentsContent: HTMLElement = this.pdfViewerBase.navigationPane.commentsContentContainer;
        if (commentsContent) {
            commentsContent.scrollTop += target.getBoundingClientRect().top - commentsContent.getBoundingClientRect().top;
        }
    }

    private scrollCommentIntoView(annotName: string): void {
        requestAnimationFrame((): void => {
            const target: HTMLElement = document.getElementById(annotName);
            const commentsContent: HTMLElement = this.pdfViewerBase.navigationPane.commentsContentContainer;
            if (!target || !commentsContent || commentsContent.clientHeight === 0) {
                return;
            }
            commentsContent.scrollTop += target.getBoundingClientRect().top - commentsContent.getBoundingClientRect().top;
            target.firstElementChild.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
    }

    /**
     * @private
     * Applies CSS-based filtering to comments in the panel based on filter settings
     * @param {CommentFilterSettings} filterSettings - The filter configuration
     * @returns {void}
     */
    public updateCommentPanelWithFilter(filterSettings: CommentFilterSettings): void {
        if (!filterSettings) {
            this.updateCommentPanelWithoutFilter();
            return;
        }

        const predicates: FilterPredicates = buildFilterPredicates(filterSettings);

        // Get all comment containers in the panel
        const commentContainers: NodeListOf<Element> = document.querySelectorAll('.e-pv-comments-container');
        commentContainers.forEach((container: HTMLElement) => {
            // Get the associated annotation data from pdfViewerBase
            const annotationName: string = container.id;
            const annotation: PdfAnnotationBaseModel | IAnnotationItem = this.getAnnotationByName(annotationName);

            if (annotation) {
                // Check if this annotation was added while filter was active - bypass filter if so
                const isNewAnnotation: boolean = this.pdfViewer.annotationModule &&
                    this.pdfViewer.annotationModule.isNewlyAddedAnnotation &&
                    this.pdfViewer.annotationModule.isNewlyAddedAnnotation(annotationName);

                if (isNewAnnotation) {
                    // New annotation - always show in panel
                    container.style.display = '';
                } else {
                    // Check if comment matches the filter predicate
                    const shouldShow: boolean = predicates.commentPredicate(annotation);
                    container.style.display = shouldShow ? '' : 'none';
                }

                // Apply filter to reply comments within this container
                const replies: NodeListOf<Element> = container.querySelectorAll('.e-pv-comments-container[data-parent-id]');
                replies.forEach((reply: HTMLElement) => {
                    const replyAnnotation: PdfAnnotationBaseModel | IAnnotationItem = this.getAnnotationByName(reply.id);
                    if (replyAnnotation) {
                        // Check if reply annotation is newly added
                        const replyIsNew: boolean = this.pdfViewer.annotationModule &&
                            this.pdfViewer.annotationModule.isNewlyAddedAnnotation &&
                            this.pdfViewer.annotationModule.isNewlyAddedAnnotation(reply.id);
                        if (replyIsNew) {
                            reply.style.display = '';
                        } else {
                            const replyShouldShow: boolean = predicates.commentPredicate(replyAnnotation);
                            reply.style.display = replyShouldShow ? '' : 'none';
                        }
                    }
                });
            }
        });

        // After applying filters, hide page containers with no visible annotations
        this.updatePageContainerVisibility();
    }

    /**
     * @private
     * Restores visibility of all comments in the panel (clears CSS filtering)
     * @returns {void}
     */
    public updateCommentPanelWithoutFilter(): void {
        const commentContainers: NodeListOf<Element> = document.querySelectorAll('.e-pv-comments-container');
        commentContainers.forEach((container: HTMLElement) => {
            container.style.display = '';
        });

        // Show all page containers (accordions)
        for (let pageIndex: number = 1; pageIndex <= this.pdfViewerBase.pageCount; pageIndex++) {
            const accordionContainer: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageIndex);
            if (accordionContainer) {
                accordionContainer.style.display = '';
            }
        }
    }

    /**
     * @private
     * Helper method to retrieve annotation data by AnnotName from the complete annotation collection
     * Searches through viewer.annotationCollection to include dynamically added annotations.
     * @param {string} annotationName - The annotation name to find
     * @returns {PdfAnnotationBaseModel} - The annotation object if found, null otherwise
     */
    private getAnnotationByName(annotationName: string): PdfAnnotationBaseModel | IAnnotationItem {
        if (!annotationName) {
            return null;
        }

        // Check if annotationCollection exists on the viewer
        if (!this.pdfViewer.annotations || this.pdfViewer.annotations.length === 0) {
            return null;
        }

        // Iterate through the complete annotation collection (includes dynamically added annotations)
        for (let i: number = 0; i < this.pdfViewer.annotations.length; i++) {
            const annotation: IAnnotationItem = this.pdfViewer.annotations[(i as number)];

            // Compare with AnnotName property
            if (annotation && annotation.annotationId === annotationName) {
                return annotation;
            }
        }

        return null;
    }

    /**
     * @private
     * Checks each page and hides its accordion container if all annotations are filtered out
     * @returns {void}
     */
    private updatePageContainerVisibility(): void {
        // Iterate through all pages to check visibility
        for (let pageIndex: number = 1; pageIndex <= this.pdfViewerBase.pageCount; pageIndex++) {
            const accordionContainer: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageIndex);

            if (accordionContainer) {
                // Get all comment containers (parent comments) within this page's accordion
                const pageComments: NodeListOf<HTMLElement> = accordionContainer.querySelectorAll('.e-pv-comments-container:not([data-parent-id])');

                // Check if all comments are hidden
                let allHidden: boolean = true;
                for (let i: number = 0; i < pageComments.length; i++) {
                    const comment: HTMLElement = pageComments[i as number];
                    if (comment.style.display !== 'none') {
                        allHidden = false;
                        break;
                    }
                }

                // Hide or show the accordion container based on visibility of its comments
                accordionContainer.style.display = allHidden ? 'none' : '';
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */

    public initializeAcccordionContainer(): void {
        const commentPanelText: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_commentsPanelText', className: 'e-pv-comments-panel-text' });
        if (isBlazor()) {
            const promise: Promise<string> = this.pdfViewer._dotnetInstance.invokeMethodAsync('GetLocaleText', 'PdfViewer_NoCommentsYet');
            promise.then((value: string) => {
                commentPanelText.textContent = value;
            });
        } else {
            commentPanelText.textContent = this.pdfViewer.localeObj.getConstant('No Comments Yet');
        }
        this.updateCommentPanelTextTop();
        this.pdfViewerBase.navigationPane.commentsContentContainer.appendChild(commentPanelText);
        this.accordionContentContainer = createElement('div', { id: this.pdfViewer.element.id + '_accordionContentContainer', className: 'e-pv-accordion-content-container' });
        this.pdfViewerBase.navigationPane.commentsContentContainer.appendChild(this.accordionContentContainer);
        this.pdfViewerBase.navigationPane.annotationMenuObj.enableItems([this.pdfViewer.localeObj.getConstant('Export Annotations')], false);
        this.pdfViewerBase.navigationPane.annotationMenuObj.enableItems([this.pdfViewer.localeObj.getConstant('Export XFDF')], false);
    }

    /**
     * @private
     * @returns {void}
     */
    public updateCommentPanelTextTop(): void {
        const commentPanelText: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_commentsPanelText');
        if (this.pdfViewerBase.navigationPane.commentPanelContainer && this.pdfViewerBase.navigationPane.commentPanelContainer.clientHeight && commentPanelText.style.display !== 'none') {
            commentPanelText.style.paddingTop = (this.pdfViewerBase.navigationPane.commentPanelContainer.clientHeight / 2) - 47 + 'px';
            commentPanelText.style.paddingLeft = (this.pdfViewerBase.navigationPane.commentPanelContainer.clientWidth) / 3 + 'px';
        }
    }

    /**
     * @param {number} pageIndex - It describes about the page index
     * @private
     * @returns {HTMLElement} - HTMLElement
     */
    public createPageAccordion(pageIndex: number): HTMLElement {
        const pageAccordionContainer: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageIndex);
        if (pageAccordionContainer === null) {
            this.accordionContent = createElement('div', { id: this.pdfViewer.element.id + '_accordioncontent' + pageIndex });
            this.accordionContent.style.zIndex = '1000';
            this.accordionPageContainer = createElement('div', { id: this.pdfViewer.element.id + '_accordionPageContainer' + pageIndex, className: 'e-pv-accordion-page-container' });
            this.accordionPageContainer.appendChild(this.accordionContent);
            this.pdfViewerBase.viewerMainContainer.appendChild(this.accordionPageContainer);
            this.accordionContainer = createElement('div', { id: this.pdfViewer.element.id + '_accordionContainer' + pageIndex, className: 'e-pv-accordion-container' });
            const pageAccordion: Accordion = new Accordion({
                items: [
                    { header: this.pdfViewer.localeObj.getConstant('Page') + ' ' + (pageIndex), expanded: this.currentDocumentTotalAnnotations < this.commentPanelLazyRenderThreshold, content: '#' + this.pdfViewer.element.id + '_accordioncontent' + pageIndex + '' }
                ]
            });
            pageAccordion.appendTo(this.accordionContainer);
            this.accordionContainer.style.order = 'pageIndex';
            this.alignAccordionContainer(this.accordionContainer, pageIndex);
            if (document.getElementById(this.pdfViewer.element.id + '_commentsPanelText')) {
                this.pdfViewerBase.navigationPane.annotationMenuObj.enableItems([this.pdfViewer.localeObj.getConstant('Export Annotations')], true);
                this.pdfViewerBase.navigationPane.annotationMenuObj.enableItems([this.pdfViewer.localeObj.getConstant('Export XFDF')], true);
                document.getElementById(this.pdfViewer.element.id + '_commentsPanelText').style.display = 'none';
            }
            if (document.getElementById(this.pdfViewer.element.id + '_accordionContentContainer')) {
                document.getElementById(this.pdfViewer.element.id + '_accordionContentContainer').style.display = 'block';
            }
            return this.accordionContainer;
        }
        return undefined;
    }

    private alignAccordionContainer(accordionDiv: HTMLElement, pageIndex: number): void {
        let isAdded: boolean = true;
        if (this.accordionContentContainer) {
            if (this.isAccordionContainer) {
                this.accordionContentContainer.appendChild(accordionDiv);
                isAdded = false;
            } else {
                for (let i: number = 1; i <= this.pdfViewerBase.pageCount; i++) {
                    const nextElement: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + i);
                    if (nextElement) {
                        if (pageIndex < i) {
                            this.accordionContentContainer.insertBefore(accordionDiv, nextElement);
                            isAdded = false;
                            break;
                        }
                    }
                }
            }
            if (isAdded) {
                this.accordionContentContainer.appendChild(accordionDiv);
                isAdded = false;
            }
            this.isAccordionContainer = false;
        }
    }

    /**
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {void}
     */
    public updateCommentPanelScrollTop(pageNumber: number): void {
        const accordionDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageNumber);
        if (accordionDiv) {
            const scrollValue: number = accordionDiv.offsetTop + accordionDiv.clientTop - 35;
            this.pdfViewerBase.navigationPane.commentsContentContainer.scrollTop = scrollValue;
        }
    }

    private getButtonState(editObj: ICommentEditor, commentTextBox: HTMLElement): void {
        const toggle: () => void = () => {
            if (editObj) {
                const saveBtn: DomElements = editObj.element.querySelector('.e-btn-save') as DomElements;
                const input: HTMLInputElement = editObj.element.querySelector('input.e-input, textarea.e-input') as HTMLInputElement;
                if (saveBtn) {
                    if (!saveBtn.ej2_instances[0] || !input) { return; }
                    if ((editObj).prevValue !== input.value.trim()) {
                        (saveBtn.ej2_instances[0] as { disabled: boolean }).disabled = input.value.trim().length === 0;
                    } else if (input.value === '') {
                        (saveBtn.ej2_instances[0] as { disabled: boolean }).disabled = true;
                    }
                    (saveBtn.ej2_instances[0] as { dataBind: () => void }).dataBind();
                }
            }
        };
        const onClear: () => void = () => {
            requestAnimationFrame(toggle);
        };
        const attachListeners: () => void = () => {
            const input: HTMLInputElement = editObj.element.querySelector('input.e-input, textarea.e-input') as HTMLInputElement;
            if (input) {
                input.addEventListener('input', toggle);
                input.addEventListener('change', toggle);
                toggle();
            }
            editObj.element.addEventListener('click', function (e: MouseEvent): void {
                const t: HTMLElement = e.target as HTMLElement;
                if (t && t.classList.contains('e-clear-icon')) {
                    onClear();
                }
            });
            editObj.element.addEventListener('pointerdown', function (e: PointerEvent): void {
                const t: HTMLElement = e.target as HTMLElement;
                if (t && t.classList.contains('e-clear-icon')) {
                    onClear();
                }
            });
        };
        requestAnimationFrame(attachListeners);
        if (commentTextBox) {
            commentTextBox.addEventListener('keyup', toggle);
        }
    }

    /**
     * @param {IStickyNotePayload} data - It describes about the data
     * @param {number} pageIndex - It describes about the page index
     * @param {string} type - It describes about the type
     * @param {string} annotationSubType - It describes about the annotation sub type
     * @param {boolean} isReRender - It describes about the isRenderer
     * @param {boolean} isCloudShape - It describes about the isCloudShape
     * @param {string} subject - It describes about the subject
     * @private
     * @returns {string} - string
     */
    public createCommentControlPanel(data: IStickyNotePayload, pageIndex: number, type?: string, annotationSubType?: string,
                                     isReRender?: boolean, isCloudShape?: boolean, subject?: string): string {
        const accordionContent: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordioncontent' + pageIndex);
        if (accordionContent) {
            const accordionExpand: DomElements = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageIndex) as DomElements;
            if (accordionExpand) {
                (accordionExpand.ej2_instances[0] as Accordion).expandItem(true);
            }
            this.commentsContainer = createElement('div', { id: this.pdfViewer.element.id + 'commentscontainer_' + pageIndex + '_' + this.commentsCount, className: 'e-pv-comments-container' });
            this.commentsContainer.accessKey = pageIndex.toString() + '_' + this.commentsCount;
            let isCommentsAdded: boolean = false;
            if (data) {
                this.commentsContainer.id = data.AnnotName;
                if (data.AnnotName) {
                    for (let j: number = 0; j < accordionContent.childElementCount; j++) {
                        if (accordionContent.children[parseInt(j.toString(), 10)].id === data.AnnotName) {
                            isCommentsAdded = true;
                            if (isReRender) {
                                // To remove the existing div element in the comment panel while importing the annotation with the same name. (EJ2-62092)
                                const id: HTMLElement = document.getElementById(accordionContent.children[parseInt(j.toString(), 10)].id);
                                id.remove();
                                isCommentsAdded = false;
                            }
                            break;
                        }
                    }
                }
                if (data.Name && data.Name === 'freeText') {
                    this.commentsContainer.setAttribute('name', 'freeText');
                } else {
                    this.commentsContainer.setAttribute('name', data.AnnotType);
                }
            }
            if (type) {
                this.commentsContainer.setAttribute('name', type);
            }
            this.commentsContainer.addEventListener('mousedown', this.commentsAnnotationSelect.bind(this));
            const commentDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_commentdiv_' + pageIndex + '_' + this.commentsCount, className: 'e-pv-comments-div' });
            this.commentsCount = this.commentsCount + 1;
            this.commentsContainer.appendChild(commentDiv);
            this.updateCommentPanelScrollTop(pageIndex);
            if (!isCommentsAdded) {
                accordionContent.appendChild(this.commentsContainer);
                const accordionContainer: HTMLElement =
                    document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageIndex);

                if (accordionContainer && accordionContainer.style.display === 'none') {
                    accordionContainer.style.display = '';
                }
            }
            let title: string;
            if (data) {
                title = this.commentsContainer.getAttribute('name');
                if (title === 'null') {
                    title = data.AnnotationType;
                }
                const commentSubject: string | undefined = subject || data.Subject || data.subject;
                this.createTitleContainer(commentDiv, title, pageIndex, data.Subject, data.ModifiedDate, data.Author,
                                          undefined, data, true, isCloudShape, commentSubject);
            } else {
                title = this.commentsContainer.getAttribute('name');
                this.createTitleContainer(commentDiv, title, pageIndex, annotationSubType, undefined, undefined, undefined, undefined,
                                          undefined, isCloudShape, subject);
            }
            const commentTextBox: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_commenttextbox_' + pageIndex + '_' + this.commentsCount, className: 'e-pv-comment-textbox', attrs: { 'role': 'textbox', 'aria-label': 'comment textbox' } });
            const enableAutoComplete: string = this.pdfViewer.enableAutoComplete ? 'on' : 'off';
            const editObj: ICommentEditor = new InPlaceEditor({
                mode: 'Inline',
                type: 'Text',
                model: { placeholder: this.pdfViewer.localeObj.getConstant('Add a comment') + '..' , htmlAttributes: { autocomplete: enableAutoComplete}},
                emptyText: '',
                editableOn: 'EditIconClick',
                saveButton: {
                    content: this.pdfViewer.localeObj.getConstant('Post'),
                    cssClass: 'e-outline',
                    disabled: true
                },
                cancelButton: {
                    content: this.pdfViewer.localeObj.getConstant('Cancel'),
                    cssClass: 'e-outline'
                },
                submitOnEnter: true,
                enableHtmlSanitizer: this.pdfViewer.enableHtmlSanitizer,
                enableHtmlParse: this.pdfViewer.enableHtmlSanitizer,
                actionBegin: (args: ICommentEditor): void => {
                    if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments ||
                        this.pdfViewer.readOnlySettings.annotations)) {
                        args.cancel = true;
                    }
                },
                beginEdit: (): void => {
                    if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments ||
                        this.pdfViewer.readOnlySettings.annotations)) {
                        editObj.enableEditMode = false;
                    }
                }
            }) as unknown as ICommentEditor;
            if (data && (!isNullOrUndefined(data.Note) || !isNullOrUndefined(data.Text))) {
                editObj.created = function (): void {
                    setTimeout(() => {
                        (editObj.element.querySelector('.e-editable-value') as HTMLElement).innerText = !isNullOrUndefined(data.Note) ? data.Note : !isNullOrUndefined(data.Text) ? data.Text : '' ;
                    });
                };
                const syncEditorValue: () => void = editObj.beginEdit;
                editObj.beginEdit = function (): void {
                    if (syncEditorValue) {
                        syncEditorValue();
                    }
                    editObj.value = (editObj).valueEle.textContent;
                    if (editObj.pdfViewerCommentsReadOnlyGuard && editObj.pdfViewerCommentsReadOnlyGuard()) {
                        editObj.enableEditMode = false;
                    }
                };
            }
            editObj.pdfViewerCommentsReadOnlyGuard = (): boolean => {
                return this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations;
            };
            editObj.appendTo(commentTextBox);
            const textBox: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-editable-inline');
            for (let j: number = 0; j < textBox.length; j++) {
                textBox[parseInt(j.toString(), 10)].style.display = 'none';
            }
            let lockState: boolean = false;
            if (!isNullOrUndefined(this.pdfViewer.annotationModule)) {
                if (type === 'textMarkup') {
                    if (annotationSubType === 'Highlight') {
                        lockState = this.pdfViewer.annotationModule.checkLockSettings(this.pdfViewer.highlightSettings.isLock);
                    } else if (annotationSubType === 'Underline') {
                        lockState = this.pdfViewer.annotationModule.checkLockSettings(this.pdfViewer.underlineSettings.isLock);
                    } else if (annotationSubType === 'Strikethrough') {
                        lockState = this.pdfViewer.annotationModule.checkLockSettings(this.pdfViewer.strikethroughSettings.isLock);
                    } else if (annotationSubType === 'Squiggly') {
                        lockState = this.pdfViewer.annotationModule.checkLockSettings(this.pdfViewer.squigglySettings.isLock);
                    }
                } else {
                    if (!isNullOrUndefined(this.pdfViewer.selectedItems.annotations) &&
                        this.pdfViewer.selectedItems.annotations.length === 1) {
                        const annotation: IAnnotationItem = this.pdfViewer.selectedItems.annotations[0] as IAnnotationItem;
                        lockState = this.pdfViewer.annotationModule.checkIsLockSettings(annotation);
                    }
                }
            }
            const commentPanel: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_commantPanel');
            if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments ||
                this.pdfViewer.readOnlySettings.annotations)) {
                editObj.disabled = true;
                editObj.dataBind();
            } else if (!data && type !== 'freeText' && !(type === 'shape_measure' && commentPanel.style.display === 'block') && !lockState) {
                editObj.enableEditMode = true;
            }
            if (editObj.enableEditMode && type === 'ink') {
                editObj.dataBind();
            }
            this.getButtonState(editObj, commentTextBox);
            editObj.actionSuccess = this.createCommentDiv.bind(this, editObj);
            commentDiv.appendChild(commentTextBox);
            if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments ||
                this.pdfViewer.readOnlySettings.annotations)) {
                commentTextBox.addEventListener('dblclick', (event: Event): void => {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    editObj.enableEditMode = false;
                }, true);
            }
            if (data) {
                editObj.value = !isNullOrUndefined(data.Note) ? data.Note : !isNullOrUndefined(data.Text) ? data.Text : '' ;
                const isCommentLocked: boolean = this.checkIslockProperty(data);
                if (isCommentLocked && data.Comments == null) {
                    this.createCommentDiv(this.commentsContainer);
                }
                if (data.Name === 'freeText') {
                    editObj.value = data.MarkupText;
                }
                if (data.State) {
                    const statusContainer: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_container', className: 'e-pv-status-container' });
                    const statusDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_div', className: 'e-pv-status-div' });
                    const statusSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + 'status' + '_icon' });
                    statusDiv.appendChild(statusSpan);
                    statusDiv.style.marginLeft = '22px';
                    statusContainer.appendChild(statusDiv);
                    commentDiv.appendChild(statusContainer);
                    this.updateStatusContainer(data.State, statusSpan, statusDiv, statusContainer);
                }
                if (data.Comments) {
                    for (let j: number = 0; j < data.Comments.length; j++) {
                        this.renderComments(data.Comments[parseInt(j.toString(), 10)], this.commentsContainer);
                    }
                    if (data.Note !== ' ' && data.Note !== '' && data.Note !== null) {
                        this.createCommentDiv(this.commentsContainer);
                    }
                    if (data.AnnotType === 'Text Box' && data.Text !== ' ' && data.Text !== '' && data.Text !== null) {
                        this.createCommentDiv(this.commentsContainer);
                    }
                }
                //Task Id: 874405. If a comment is added programmatically, create a reply div container.
                if (data.Note !== ' ' && data.Note !== '' && data.Note !== null) {
                    this.createCommentDiv(this.commentsContainer);
                }
                if (data.AnnotType === 'Text Box' && data.Text !== ' ' && data.Text !== '' && data.Text !== null) {
                    this.createCommentDiv(this.commentsContainer);
                }
            }
            this.isNewcommentAdded = true;
            commentDiv.addEventListener('click', this.commentsDivClickEvent.bind(this));
            commentDiv.addEventListener('mouseover', this.commentDivMouseOver.bind(this));
            commentDiv.addEventListener('mouseleave', this.commentDivMouseLeave.bind(this));
            commentDiv.addEventListener('mouseout', this.commentDivMouseLeave.bind(this));
            commentDiv.addEventListener('focusout', this.commentDivMouseLeave.bind(this));
            commentTextBox.addEventListener('dblclick', (event: MouseEvent): void => {
                if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments ||
                    this.pdfViewer.readOnlySettings.annotations)) {
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }
                this.openEditorElement(event);
            });
            commentTextBox.addEventListener('focusin', this.commentDivFocus.bind(this));
            return (this.commentsContainer.id);
        }
        return '';
    }

    private commentDivFocus(args: FocusEvent): void {
        if (isNullOrUndefined(this.pdfViewer.freeTextSettings.defaultText)) {
            this.pdfViewer.freeTextSettings.defaultText = 'Type here';
        }
        const focusTarget: HTMLInputElement = args.target as HTMLInputElement;
        if (!isNullOrUndefined(focusTarget) && !isNullOrUndefined(this.pdfViewer.freeTextSettings.defaultText) && this.pdfViewer.selectedItems && this.pdfViewer.selectedItems.annotations[0] && this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'FreeText' && focusTarget.value === this.pdfViewer.freeTextSettings.defaultText) {
            focusTarget.select();
        }
        if (!this.isNewcommentAdded) {
            if (args.relatedTarget !== null && (args.relatedTarget as HTMLElement).id === this.pdfViewer.element.id + '_viewerContainer') {
                args.preventDefault();
                focusTarget.blur();
            }
        }
        else {
            const pageNumber: number = this.pdfViewerBase.currentPageNumber;
            setTimeout(
                () => {
                    this.updateScrollPosition(pageNumber);
                }, 500);
        }
    }

    private updateScrollPosition(pageNumber: number): void {
        const accordionDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageNumber);
        if (accordionDiv && this.isNewcommentAdded) {
            let commentHeight: number = 0;
            const textBox: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-editable-inline');
            if (textBox[0]) {
                commentHeight = textBox[0].getBoundingClientRect().height;
            }
            const scrollValue: number = accordionDiv.offsetTop + accordionDiv.clientTop + commentHeight;
            if (this.pdfViewerBase.navigationPane.commentsContentContainer.scrollTop < scrollValue) {
                this.pdfViewerBase.navigationPane.commentsContentContainer.scrollTop = scrollValue;
            }
            this.isNewcommentAdded = false;
        }
    }

    private updateCommentsScrollTop(isCommentsAdded?: boolean): void {
        const accordionDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + this.pdfViewerBase.currentPageNumber);
        const commentsContainer: HTMLElement = document.querySelector('.e-pv-comments-border');
        let commentsHeight: number = 0;
        if (accordionDiv && commentsContainer) {
            commentsHeight = commentsContainer.getBoundingClientRect().height;
            let scrollValue: number;
            if (isCommentsAdded) {
                scrollValue = accordionDiv.offsetTop + commentsContainer.offsetTop + (commentsHeight / 4);
            } else {
                scrollValue = accordionDiv.offsetTop + commentsContainer.offsetTop - 70;
            }
            this.pdfViewerBase.navigationPane.commentsContentContainer.scrollTop = scrollValue;
        }
    }

    /**
     * @param {ICommentEditor} args - It describes about the args
     * @private
     * @returns {void}
     */
    public createCommentDiv(args: ICommentEditor | HTMLElement): void {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations)) {
            return;
        }
        const editorArgs: ICommentEditor = args as ICommentEditor;
        const elementArgs: HTMLElement = args as HTMLElement;
        let commentsContainer: HTMLElement;
        let titleContainer: HTMLElement;
        const newCommentDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_newcommentdiv_' + this.commentsCount + '_' + this.commentsreplyCount, className: 'e-pv-new-comments-div' });
        if (elementArgs.localName) {
            commentsContainer = elementArgs;
        } else {
            commentsContainer = editorArgs.valueEle.parentElement.parentElement.parentElement.parentElement;
            titleContainer = editorArgs.valueEle.parentElement.parentElement.previousSibling.childNodes[1] as HTMLElement;
        }
        const enableAutoComplete: string = this.pdfViewer.enableAutoComplete ? 'on' : 'off';
        const commentObj: ICommentEditor = new InPlaceEditor({
            mode: 'Inline',
            type: 'Text',
            value: '',
            editableOn: 'Click',
            model: { placeholder: this.pdfViewer.localeObj.getConstant('Add a reply') + '..' , htmlAttributes: { autocomplete: enableAutoComplete}},
            emptyText: this.pdfViewer.localeObj.getConstant('Add a reply'),
            saveButton: {
                content: this.pdfViewer.localeObj.getConstant('Post'),
                cssClass: 'e-outline',
                disabled: true
            },
            cancelButton: {
                content: this.pdfViewer.localeObj.getConstant('Cancel'),
                cssClass: 'e-outline'
            },
            submitOnEnter: true,
            enableHtmlSanitizer: this.pdfViewer.enableHtmlSanitizer,
            enableHtmlParse: this.pdfViewer.enableHtmlSanitizer
        }) as unknown as ICommentEditor;
        commentObj.appendTo(newCommentDiv);
        this.getButtonState(commentObj, newCommentDiv);
        if (editorArgs.valueEle) {
            if (this.pdfViewer.enableHtmlSanitizer && editorArgs.value){
                const sanitizedText: string = SanitizeHtmlHelper.sanitize(editorArgs.value as string);
                if (editorArgs.value === sanitizedText) {
                    editorArgs.value = sanitizedText;
                }
            }
            const annotationName: string = (editorArgs.valueEle.parentNode.parentNode.parentNode.parentNode as HTMLElement).id;
            const currentAnnotation: IAnnotationItem = this.pdfViewer.annotations.filter(function (annot: IAnnotationItem): boolean
            { return annot.annotationId === annotationName; })[0];
            if (!currentAnnotation) {
                return;
            }
            const span: HTMLElement = editorArgs.element.parentElement.childNodes[0].childNodes[1].childNodes[0] as HTMLElement;
            const type: string = commentsContainer.getAttribute('name');
            let subType: string;
            let subject: string;
            if (!isNullOrUndefined(currentAnnotation)) {
                if (type === 'textMarkup') {
                    if (this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.textMarkupAnnotationModule &&
                        this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation) {
                        subType = this.pdfViewer.annotationModule.textMarkupAnnotationModule.
                            currentTextMarkupAnnotation.textMarkupAnnotationType;
                    }
                } else if (type === 'customStamp') {
                    subType = (currentAnnotation as IStampAnnotation).stampAnnotationType;
                } else {
                    subType = currentAnnotation.shapeAnnotationType;
                }
                subject = currentAnnotation.subject;
            }
            const modifiedAuthor: string = (editorArgs.value !== editorArgs.prevValue) ?
                this.updatedAuthor(type, subType, currentAnnotation.author, subject) : span.textContent;
            span.textContent = modifiedAuthor;
            if ((editorArgs.value !== null && editorArgs.value !== '' && editorArgs.value !== ' ') || (editorArgs.value === '' && editorArgs.prevValue !== null && editorArgs.prevValue !== '')) {
                if (this.pdfViewer.selectedItems.annotations[0] && this.pdfViewer.selectedItems.annotations[0].shapeAnnotationType === 'FreeText') {
                    this.modifyTextProperty(editorArgs.value as string, editorArgs.prevValue,
                                            (editorArgs.valueEle.parentNode.parentNode.parentNode.parentNode as HTMLElement).id,
                                            modifiedAuthor);
                } else {
                    try {
                        this.modifyTextProperty(editorArgs.value as string, editorArgs.prevValue,
                                                (editorArgs.valueEle.parentNode.parentNode.parentNode.parentNode as HTMLElement).id,
                                                modifiedAuthor);
                    } catch (error) {
                        this.modifyTextProperty(editorArgs.value as string, editorArgs.prevValue);
                    }
                }
                // eslint-disable-next-line
                if (editorArgs.prevValue != editorArgs.value) {
                    this.updateModifiedDate(titleContainer);
                }
            }
            if (editorArgs.valueEle.parentElement.parentElement.parentElement.parentElement.childElementCount === 1) {
                if (editorArgs.value != null && editorArgs.value !== '') {
                    commentsContainer.appendChild(newCommentDiv);
                    setTimeout(
                        () => {
                            this.updateCommentsScrollTop(true);
                        }, 50);
                }
            }
        } else {
            commentsContainer.appendChild(newCommentDiv);
            setTimeout(
                () => {
                    this.updateCommentsScrollTop(true);
                }, 50);
        }
        commentObj.actionSuccess = this.saveCommentDiv.bind(this, commentObj);
    }

    /**
     * @param {string} type - It describes about type of annotation
     * @param {string} annotType - It describes about subType of annotation
     * @param {string} updatedAuthor - It gets the current annotation author
     * @param {string} subject - It describes about the subject
     * @private
     * @returns {string} - string
     */
    public updatedAuthor(type: string, annotType: string, updatedAuthor: string, subject?: string): string
    {
        let author: string;
        if (type === 'textMarkup') {
            if (annotType === 'Highlight') {
                author = (this.pdfViewer.highlightSettings.author !== 'Guest') ? this.pdfViewer.highlightSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if (annotType === 'Underline') {
                author = (this.pdfViewer.underlineSettings.author !== 'Guest') ? this.pdfViewer.underlineSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if (annotType === 'Strikethrough') {
                author = (this.pdfViewer.strikethroughSettings.author !== 'Guest') ?
                    this.pdfViewer.strikethroughSettings.author : this.pdfViewer.annotationSettings.author ?
                        this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if (annotType === 'Squiggly') {
                author = (this.pdfViewer.squigglySettings.author !== 'Guest') ?
                    this.pdfViewer.squigglySettings.author : this.pdfViewer.annotationSettings.author ?
                        this.pdfViewer.annotationSettings.author : 'Guest';
            }
        }
        else if (type === 'shape') {
            if ((annotType === 'Line' && subject === 'Line')) {
                author = (this.pdfViewer.lineSettings.author !== 'Guest') ? this.pdfViewer.lineSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if ((annotType === 'Line' && subject === 'Arrow')) {
                author = (this.pdfViewer.arrowSettings.author !== 'Guest') ? this.pdfViewer.arrowSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if ((annotType === 'Circle' && subject === 'Circle')) {
                author = (this.pdfViewer.circleSettings.author !== 'Guest') ? this.pdfViewer.circleSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if ((annotType === 'Square' && subject === 'Rectangle')) {
                author = (this.pdfViewer.rectangleSettings.author !== 'Guest') ? this.pdfViewer.rectangleSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if ((annotType === 'Polygon' && subject === 'Polygon')) {
                author = (this.pdfViewer.polygonSettings.author !== 'Guest') ? this.pdfViewer.polygonSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
        }
        else if (type === 'shape_measure') {
            if ((annotType === 'Line' && (subject === 'Line' || subject === 'Distance calculation'))) {
                author = (this.pdfViewer.distanceSettings.author !== 'Guest') ? this.pdfViewer.distanceSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if ((annotType === 'Polyline' && (subject === 'Arrow' || subject === 'Perimeter calculation'))) {
                author = (this.pdfViewer.perimeterSettings.author !== 'Guest') ? this.pdfViewer.perimeterSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if ((annotType === 'Circle' && (subject === 'Circle' || subject === 'Radius calculation'))) {
                author = (this.pdfViewer.radiusSettings.author !== 'Guest') ? this.pdfViewer.radiusSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if ((annotType === 'Polygon' && (subject === 'Rectangle' || subject === 'Area calculation'))) {
                author = (this.pdfViewer.areaSettings.author !== 'Guest') ? this.pdfViewer.areaSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if ((annotType === 'Polygon' && (subject === 'Polygon' || subject === 'Volume calculation'))) {
                author = (this.pdfViewer.volumeSettings.author !== 'Guest') ? this.pdfViewer.volumeSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
        }
        else {
            if (annotType === 'Ink') {
                author = (this.pdfViewer.inkAnnotationSettings.author !== 'Guest') ?
                    this.pdfViewer.inkAnnotationSettings.author : this.pdfViewer.annotationSettings.author ?
                        this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if (annotType === 'FreeText') {
                author = (this.pdfViewer.freeTextSettings.author !== 'Guest') ? this.pdfViewer.freeTextSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if (annotType === 'sticky') {
                author = (this.pdfViewer.stickyNotesSettings.author !== 'Guest') ?
                    this.pdfViewer.stickyNotesSettings.author : this.pdfViewer.annotationSettings.author ?
                        this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if (annotType === 'stamp') {
                author = (this.pdfViewer.stampSettings.author !== 'Guest') ? this.pdfViewer.stampSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
            else if (annotType === 'image') {
                author = (this.pdfViewer.customStampSettings.author !== 'Guest') ? this.pdfViewer.customStampSettings.author :
                    this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            }
        }
        if (!author) {
            author = this.pdfViewer.annotationSettings.author;
        }
        if ((author === '' || author === 'Guest') && (!isNullOrUndefined(updatedAuthor) && updatedAuthor !== 'Guest' && updatedAuthor !== '')) {
            author = updatedAuthor;
        }
        return author;
    }

    /**
     * @param {ICommentEditor} args - It describes about the args
     * @param {string} comment - It describes about the comment
     * @private
     * @returns {void}
     */
    public saveCommentDiv(args: ICommentEditor | HTMLElement, comment: string | string[]): void {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.annotations || this.pdfViewer.readOnlySettings.comments)) {
            return;
        }
        const editorArgs: ICommentEditor = args as ICommentEditor;
        const elementArgs: HTMLElement = args as HTMLElement;
        let commentsContainer: HTMLElement;
        let annotationAuthor: string;
        let lastElement: Node;
        let commentValue: string;
        if (this.pdfViewer.enableHtmlSanitizer && editorArgs.value){
            const sanitizedText: string = SanitizeHtmlHelper.sanitize(editorArgs.value as string);
            if (editorArgs.value === sanitizedText) {
                editorArgs.value = sanitizedText;
            }
        }
        if ((comment as { name?: string }).name && editorArgs.value !== '') {
            commentsContainer = editorArgs.valueEle.parentElement.parentElement.parentElement;
            lastElement = editorArgs.valueEle.parentElement.parentElement;
            commentValue = editorArgs.value as string;
        } else {
            commentsContainer = elementArgs;
            lastElement = commentsContainer.lastChild;
            commentValue = comment as string;
        }
        if (commentsContainer  && lastElement) {
            commentsContainer.removeChild(lastElement);
            const replyTextBox: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_replytextbox_'  + this.commentsCount + '_' + this.commentsreplyCount });
            this.commentsreplyCount = this.commentsreplyCount + 1;
            const replyCommentDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'replyDiv_' + this.commentsCount + '_' + this.commentsreplyCount, className: 'e-pv-reply-div' });
            replyCommentDiv.id = this.pdfViewer.annotation.createGUID();
            annotationAuthor = this.getAuthorName(this.pdfViewer.selectedItems.annotations[0], commentsContainer);
            this.createReplyDivTitleContainer(replyCommentDiv, null, annotationAuthor);
            replyCommentDiv.addEventListener('mouseover', this.commentDivMouseOver.bind(this));
            replyCommentDiv.addEventListener('mouseleave', this.commentDivMouseLeave.bind(this));
            replyCommentDiv.addEventListener('click', this.commentDivOnSelect.bind(this));
            replyTextBox.addEventListener('dblclick', this.openEditorElement.bind(this));
            replyCommentDiv.style.border = 1 + 'px';
            replyCommentDiv.style.borderColor = 'black';
            replyCommentDiv.style.zIndex = '1002';
            const enableAutoComplete: string = this.pdfViewer.enableAutoComplete ? 'on' : 'off';
            const saveObj: ICommentEditor = new InPlaceEditor({
                mode: 'Inline',
                type: 'Text',
                emptyText: '',
                editableOn: 'EditIconClick',
                model: { placeholder: this.pdfViewer.localeObj.getConstant('Add a reply') + '..' , htmlAttributes: { autocomplete: enableAutoComplete}},
                value: commentValue,
                saveButton: {
                    content: this.pdfViewer.localeObj.getConstant('Post'),
                    cssClass: 'e-outline',
                    disabled: true
                },
                cancelButton: {
                    content: this.pdfViewer.localeObj.getConstant('Cancel'),
                    cssClass: 'e-outline'
                },
                enableHtmlSanitizer: this.pdfViewer.enableHtmlSanitizer,
                enableHtmlParse: this.pdfViewer.enableHtmlSanitizer
            }) as unknown as ICommentEditor;
            saveObj.created = function (): void {
                setTimeout(() => {
                    (saveObj.element.querySelector('.e-editable-value') as HTMLElement).innerText = commentValue;
                });
            };
            saveObj.beginEdit = function (): void {
                saveObj.value = (saveObj).valueEle.textContent;
            };
            saveObj.appendTo(replyTextBox);
            saveObj.actionSuccess = this.modifyProperty.bind(this, saveObj);
            replyCommentDiv.appendChild(replyTextBox);
            replyCommentDiv.style.paddingLeft = 24 + 'px';
            commentsContainer.appendChild(replyCommentDiv);
            this.getButtonState(saveObj, replyTextBox);
            replyCommentDiv.addEventListener('click', this.commentsDivClickEvent.bind(this));
            replyCommentDiv.addEventListener('dblclick', this.commentsDivDoubleClickEvent.bind(this));
            this.createCommentDiv(replyCommentDiv.parentElement);
            this.modifyCommentsProperty(commentValue, replyCommentDiv.id, commentsContainer.id);
        }
    }

    private renderComments(data: IStickyNotePayload, commentDiv: HTMLElement, undoRedoAction?: boolean,
                           id?: string, isCommentAction?: boolean): void {
        let annotationAuthor: string;
        const replyTextBox: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_replytextbox_' + this.commentsCount + '_' + this.commentsreplyCount });
        this.commentsreplyCount = this.commentsreplyCount + 1;
        const replyDiv: HTMLElement = createElement('div', { id: 'replyDiv_' + this.commentsCount + '_' + this.commentsreplyCount, className: 'e-pv-reply-div' });
        if (undoRedoAction) {
            replyDiv.id = data.annotName;
            annotationAuthor = data.author;
        } else {
            replyDiv.id = data.AnnotName;
            annotationAuthor = data.Author;
        }
        replyDiv.style.border = 1 + 'px';
        replyDiv.style.borderColor = 'black';
        if (!annotationAuthor) {
            annotationAuthor = commentDiv.getAttribute('author');
        }
        if (undoRedoAction) {
            if (data.modifiedDate !== undefined) {
                this.createReplyDivTitleContainer(replyDiv, data.modifiedDate, annotationAuthor);
            } else {
                this.createReplyDivTitleContainer(replyDiv, null, annotationAuthor);
            }
        } else {
            this.createReplyDivTitleContainer(replyDiv, data.ModifiedDate, annotationAuthor);
        }
        replyDiv.addEventListener('mouseover', this.commentDivMouseOver.bind(this));
        replyDiv.addEventListener('mouseleave', this.commentDivMouseLeave.bind(this));
        replyDiv.addEventListener('click', this.commentDivOnSelect.bind(this));
        replyTextBox.addEventListener('dblclick', this.openEditorElement.bind(this));
        const enableAutoComplete: string = this.pdfViewer.enableAutoComplete ? 'on' : 'off';
        const saveObj: ICommentEditor = new InPlaceEditor({
            mode: 'Inline',
            type: 'Text',
            emptyText: '',
            editableOn: 'EditIconClick',
            model: { placeholder: this.pdfViewer.localeObj.getConstant('Add a reply') + '..' , htmlAttributes: { autocomplete: enableAutoComplete}},
            value: '',
            saveButton: {
                content: this.pdfViewer.localeObj.getConstant('Post'),
                cssClass: 'e-outline',
                disabled: true
            },
            cancelButton: {
                content: this.pdfViewer.localeObj.getConstant('Cancel'),
                cssClass: 'e-outline'
            },
            enableHtmlSanitizer: this.pdfViewer.enableHtmlSanitizer,
            enableHtmlParse: this.pdfViewer.enableHtmlSanitizer
        }) as unknown as ICommentEditor;
        if (undoRedoAction) {
            saveObj.value = data.note;
        } else {
            saveObj.value = data.Note;
        }
        saveObj.created = function(): void {
            setTimeout(() => {
                (saveObj.element.querySelector('.e-editable-value') as HTMLElement).innerText = undoRedoAction ? data ? data.note : '' : data ? data.Note : '';
            });
        };
        saveObj.beginEdit = function(): void {
            saveObj.value = (saveObj).valueEle.textContent;
        };
        saveObj.appendTo(replyTextBox);
        replyDiv.appendChild(replyTextBox);
        if (undoRedoAction) {
            data.State = data.state ? data.state : data.review && data.review.state ? data.review.state : null;
        }
        if (data.State) {
            const statusContainer: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_container', className: 'e-pv-status-container' });
            const statusDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_div', className: 'e-pv-status-div' });
            const statusSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + 'status' + '_icon' });
            statusDiv.appendChild(statusSpan);
            statusContainer.appendChild(statusDiv);
            replyDiv.appendChild(statusContainer);
            this.updateStatusContainer(data.State, statusSpan, statusDiv, statusContainer);
        }
        replyDiv.style.paddingLeft = 24 + 'px';
        this.getButtonState(saveObj, replyTextBox);
        if (undoRedoAction) {
            if (isCommentAction) {
                commentDiv.appendChild(replyDiv);
            } else {
                const commentsDiv: HTMLElement = document.getElementById(id);
                if (data.position) {
                    commentsDiv.insertBefore(replyDiv, commentsDiv.childNodes[data.position]);
                } else {
                    if (commentsDiv) {
                        if (commentsDiv.childElementCount > 1) {
                            commentsDiv.insertBefore(replyDiv, commentsDiv.childNodes[commentsDiv.childElementCount - 1]);
                        } else {
                            commentDiv.appendChild(replyDiv);
                        }
                    }
                }
            }
        } else {
            commentDiv.appendChild(replyDiv);
        }
        replyDiv.addEventListener('click', this.commentsDivClickEvent.bind(this));
        replyDiv.addEventListener('dblclick', this.commentsDivDoubleClickEvent.bind(this));
        saveObj.actionSuccess = this.modifyProperty.bind(this, saveObj);
    }

    /**
     * @param {IStickyNotePayload} data - It describes about the data
     * @param {number} pageIndex - It describes about the page index
     * @param {boolean} isCopy - It describes about the isCopy
     * @private
     * @returns {string} - string
     */
    public createCommentsContainer(data: IStickyNotePayload, pageIndex: number, isCopy?: boolean): string {
        let accordionContentContainer: DomElements = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageIndex) as DomElements;
        if (!accordionContentContainer) {
            const accordionPageContainer: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionPageContainer' + pageIndex);
            if (accordionPageContainer) {
                accordionPageContainer.parentElement.removeChild(accordionPageContainer);
            }
            accordionContentContainer = this.createPageAccordion(pageIndex) as DomElements;
            if (accordionContentContainer) {
                (accordionContentContainer.ej2_instances[0] as Accordion).expandItem(true);
            }
        }
        const accordionContent: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordioncontent' + pageIndex);
        this.commentsContainer = createElement('div', { id: this.pdfViewer.element.id + 'commentscontainer_' + pageIndex + '_' + this.commentsCount, className: 'e-pv-comments-container' });
        this.commentsContainer.accessKey = pageIndex.toString() + '_' + this.commentsCount;
        if (data) {
            this.commentsContainer.id = data.annotName ? data.annotName : data.annotationId;
        }
        this.commentsContainer.addEventListener('mousedown', this.commentsAnnotationSelect.bind(this));
        const commentDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_commentdiv_' + pageIndex + '_' + this.commentsCount, className: 'e-pv-comments-div' });
        this.commentsCount = this.commentsCount + 1;
        this.commentsContainer.appendChild(commentDiv);
        this.updateCommentPanelScrollTop(pageIndex);
        if (data && accordionContent) {
            if (data.position || data.position === 0) {
                accordionContent.insertBefore(this.commentsContainer, accordionContent.children[data.position]);
            } else {
                accordionContent.appendChild(this.commentsContainer);
            }
        }
        if (data && accordionContent) {
            if (data.indent) {
                this.commentsContainer.setAttribute('name', 'shape_measure');
                this.createTitleContainer(commentDiv, 'shape_measure', pageIndex, data.subject, data.modifiedDate, data.author,
                                          undefined, data, true);
            } else if (data.shapeAnnotationType === 'sticky' || data.shapeAnnotationType === 'stamp') {
                const annotType: string = this.createTitleContainer(commentDiv, data.shapeAnnotationType, pageIndex, null,
                                                                    data.modifiedDate, data.author, undefined, data, true);
                this.commentsContainer.setAttribute('name', annotType);
                if (annotType === 'sticky') {
                    if (!isCopy) {
                        this.addStickyNotesAnnotations((pageIndex - 1), data);
                    }
                }
            } else if (data.shapeAnnotationType === 'textMarkup') {
                this.commentsContainer.setAttribute('name', 'textMarkup');
                this.createTitleContainer(commentDiv, 'textMarkup', pageIndex, data.subject, data.modifiedDate, data.author,
                                          undefined, data, true);
            } else if (data.shapeAnnotationType === 'FreeText') {
                data.note = data.dynamicText;
                this.commentsContainer.setAttribute('name', 'freetext');
                this.createTitleContainer(commentDiv, 'freeText', pageIndex, data.subject, data.modifiedDate, undefined,
                                          undefined, data, false);
            } else if (data.shapeAnnotationType === 'Ink') {
                this.commentsContainer.setAttribute('name', 'ink');
                const isFreehand: boolean = (typeof data.subject === 'string' && /Free\s*Hand\s*Highlight/i.test(data.subject));
                const iconSubject: string = isFreehand ? 'Freehand Highlight' : data.subject;
                this.createTitleContainer(commentDiv, 'ink', pageIndex, data.subject, data.modifiedDate,
                                          undefined, undefined, data, false, undefined, iconSubject);
            } else if (data.shapeAnnotationType === 'Redaction') {
                this.commentsContainer.setAttribute('name', 'redaction');
                this.createTitleContainer(commentDiv, 'redaction', pageIndex, data.subject, data.modifiedDate, undefined,
                                          undefined, data, false);
            } else {
                this.commentsContainer.setAttribute('name', 'shape');
                if (data.shapeAnnotationType === 'Line') {
                    this.createTitleContainer(commentDiv, 'shape', pageIndex, data.subject, data.modifiedDate, data.author,
                                              undefined, data, true, (data as PdfAnnotationBaseModel).isCloudShape);
                } else {
                    this.createTitleContainer(commentDiv, 'shape', pageIndex, data.shapeAnnotationType, data.modifiedDate, data.author,
                                              undefined, data, true, (data as PdfAnnotationBaseModel).isCloudShape);
                }
            }
        }
        const commentTextBox: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_commenttextbox_' + pageIndex + '_' + this.commentsCount, className: 'e-pv-comment-textbox', attrs: { 'role': 'textbox', 'aria-label': 'comment textbox' } });
        const enableAutoComplete: string = this.pdfViewer.enableAutoComplete ? 'on' : 'off';
        const editObj: ICommentEditor = new InPlaceEditor({
            mode: 'Inline',
            type: 'Text',
            model: { placeholder: this.pdfViewer.localeObj.getConstant('Add a comment') + '..' , htmlAttributes: { autocomplete: enableAutoComplete}},
            emptyText: '',
            editableOn: 'EditIconClick',
            saveButton: {
                content: this.pdfViewer.localeObj.getConstant('Post'),
                cssClass: 'e-outline',
                disabled: true
            },
            cancelButton: {
                content: this.pdfViewer.localeObj.getConstant('Cancel'),
                cssClass: 'e-outline'
            },
            submitOnEnter: true,
            enableHtmlSanitizer: this.pdfViewer.enableHtmlSanitizer,
            enableHtmlParse: this.pdfViewer.enableHtmlSanitizer,
            actionBegin: (args: ICommentEditor): void => {
                if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments ||
                    this.pdfViewer.readOnlySettings.annotations)) {
                    args.cancel = true;
                }
            }
        }) as unknown as ICommentEditor;
        editObj.pdfViewerCommentsReadOnlyGuard = (): boolean => {
            return this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations;
        };
        const syncContainerEditorValue: () => void = editObj.beginEdit;
        editObj.beginEdit = (): void => {
            if (syncContainerEditorValue) {
                syncContainerEditorValue();
            }
            if (editObj.pdfViewerCommentsReadOnlyGuard()) {
                editObj.enableEditMode = false;
            }
        };
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations)) {
            editObj.disabled = true;
        }
        editObj.appendTo(commentTextBox);
        const textBox: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-editable-inline');
        for (let j: number = 0; j < textBox.length; j++) {
            textBox[parseInt(j.toString(), 10)].style.display = 'none';
        }
        commentTextBox.addEventListener('keydown', function (event: KeyboardEvent): void {
            if (editObj.element.querySelector('.e-btn-save')) {
                if ((event.srcElement as HTMLInputElement).value !== '') {
                    ((editObj.element.querySelector('.e-btn-save') as DomElements).ej2_instances[0] as { disabled: boolean }).disabled = false;
                } else {
                    ((editObj.element.querySelector('.e-btn-save') as DomElements).ej2_instances[0] as { disabled: boolean }).disabled = true;
                }
            }
        });
        editObj.actionSuccess = this.createCommentDiv.bind(this, editObj);
        commentDiv.appendChild(commentTextBox);
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations)) {
            commentTextBox.addEventListener('dblclick', (event: Event): void => {
                event.preventDefault();
                event.stopImmediatePropagation();
                editObj.enableEditMode = false;
            }, true);
        }
        if (data) {
            editObj.value = data.note || data.notes;
            const state: string = data.state ? data.state : data.review && data.review.state ? data.review.state : null;
            if (state) {
                const statusContainer: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_container', className: 'e-pv-status-container' });
                const statusDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_div', className: 'e-pv-status-div' });
                const statusSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + 'status' + '_icon' });
                statusDiv.appendChild(statusSpan);
                statusContainer.style.marginLeft = '22px';
                statusContainer.appendChild(statusDiv);
                commentDiv.appendChild(statusContainer);
                this.updateStatusContainer(state, statusSpan, statusDiv, statusContainer);
            }
            if (data.comments) {
                // Check if annotation is filtered out before rendering comments
                const hiddenAnnotationIds: string[] = this.pdfViewer.annotationModule.getHiddenAnnotationIds();
                const isFilteredOut: boolean = hiddenAnnotationIds && hiddenAnnotationIds.indexOf(data.annotName) > -1;
                for (let j: number = 0; j < data.comments.length; j++) {
                    this.renderComments(data.comments[parseInt(j.toString(), 10)], this.commentsContainer, true, null, true);
                }
                if (data.comments.length > 0) {
                    this.createCommentDiv(this.commentsContainer);
                }

                // If the annotation is filtered out, hide it from comment panel
                if (isFilteredOut && this.commentsContainer) {
                    this.commentsContainer.style.display = 'none';
                }
            }
        }
        commentDiv.addEventListener('click', this.commentsDivClickEvent.bind(this));
        commentDiv.addEventListener('mouseover', this.commentDivMouseOver.bind(this));
        commentDiv.addEventListener('mouseleave', this.commentDivMouseLeave.bind(this));
        commentDiv.addEventListener('mouseout', this.commentDivMouseLeave.bind(this));
        commentDiv.addEventListener('focusout', this.commentDivMouseLeave.bind(this));
        commentTextBox.addEventListener('dblclick', (event: MouseEvent): void => {
            if (this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            this.openEditorElement(event);
        });
        return (this.commentsContainer.id);
    }

    private modifyProperty(args: ICommentEditor): void {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations)) {
            if (args.cancel !== undefined) {
                args.cancel = true;
            }
            if (args.element && (args.element as DomElements).ej2_instances && (args.element as DomElements).ej2_instances[0] &&
                args.prevValue !== undefined) {
                ((args.element as DomElements).ej2_instances[0] as ICommentEditor).value = args.prevValue;
                ((args.element as DomElements).ej2_instances[0] as ICommentEditor).enableEditMode = false;
            }
            return;
        }
        if (args.value === args.prevValue) {
            return;
        }
        const commentElement: string = args.element.parentElement.id;
        const parentElement: string = args.element.parentElement.parentElement.id;
        const titleElement: HTMLElement = args.element.previousSibling.firstChild as HTMLElement;
        this.updateModifiedDate(titleElement);
        const currentAnnotation: IAnnotationItem = this.pdfViewer.annotations.filter(function (annot: IAnnotationItem): boolean
        { return annot.annotationId === parentElement; })[0];
        const type: string = args.element.parentElement.parentElement.getAttribute('name');
        let subType: string;
        let subject: string;
        if (!isNullOrUndefined(currentAnnotation)) {
            if (type === 'textMarkup') {
                if (this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.textMarkupAnnotationModule &&
                    this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation) {
                    subType = this.pdfViewer.annotationModule.textMarkupAnnotationModule.
                        currentTextMarkupAnnotation.textMarkupAnnotationType;
                }
            } else {
                subType = currentAnnotation.shapeAnnotationType;
            }
            subject = currentAnnotation.subject;
        }
        const author: string = (args.value !== args.prevValue) ? this.updatedAuthor(type, subType, currentAnnotation.author, subject) :
            titleElement.childNodes[0].textContent;
        titleElement.childNodes[0].textContent = author;
        this.modifyCommentsProperty(args.value as string, commentElement, parentElement, args.prevValue, author);
    }

    private getCommentIconSubType(annotationType: string, subject?: string,
                                  annotationData?: ITextMarkupAnnotation | IMeasureShapeAnnotation | IStickyNotePayload): string {
        if (this.isDefaultSubject(annotationType, subject)) {
            return subject;
        }
        return this.getTypeBasedSubType(annotationType, annotationData);
    }
    private isDefaultSubject(annotationType: string, subject?: string): boolean {
        if (isNullOrUndefined(subject) || subject === '') {
            return false;
        }
        const defaultSubjects: Map<string, string[]> = new Map<string, string[]>([
            ['shape', ['Line', 'LineWidthArrowHead', 'Arrow', 'Circle', 'Ellipse',
                'Oval', 'Rectangle', 'Square', 'Polygon', 'Polyline']],
            ['measure', ['Distance', 'Distance calculation', 'Perimeter', 'Perimeter calculation',
                'Radius', 'Radius calculation', 'Area', 'Area calculation',
                'Volume', 'Volume calculation']],
            ['textMarkup', ['Highlight', 'Underline', 'Strikethrough', 'Squiggly',
                'redaction', 'Redaction']],
            ['stamp', ['image', 'Image']],
            ['ink', ['Ink']],
            ['redaction', ['Redaction']],
            ['freeText', ['Text Box', 'Callout']],
            ['sticky', ['Sticky Note']]
        ]);
        const subjects: string[] | undefined = defaultSubjects.get(annotationType);
        return !isNullOrUndefined(subjects) && subjects.indexOf(subject) > -1;
    }
    private getTypeBasedSubType(annotationType: string,
                                annotationData?: ITextMarkupAnnotation | IMeasureShapeAnnotation | IStickyNotePayload): string | undefined {
        if (isNullOrUndefined(annotationData)) {
            return undefined;
        }
        if (annotationType === 'textMarkup') {
            // Imported text markup payloads carry the type with the server casing.
            const markupData: { annotName?: string; textMarkupAnnotationType?: string; TextMarkupAnnotationType?: string } =
                annotationData;
            const textMarkupType: string = markupData.textMarkupAnnotationType || markupData.TextMarkupAnnotationType;
            if (!isNullOrUndefined(textMarkupType) && textMarkupType !== '') {
                return textMarkupType;
            }
        }
        else if (annotationType === 'measure') {
            const indent: string = (annotationData as IMeasureShapeAnnotation).indent ||
                (annotationData as MeasureShapeAnnotationBase).Indent;
            if (!isNullOrUndefined(indent) && indent !== '') {
                switch (indent) {
                case 'LineDimension':
                    return 'Distance';
                case 'PolyLineDimension':
                    return 'Perimeter';
                case 'PolygonDimension':
                    return 'Area';
                case 'PolygonRadius':
                    return 'Radius';
                case 'PolygonVolume':
                    return 'Volume';
                default:
                    return indent;
                }
            }
        }
        const shapeType: string = (annotationData as IMeasureShapeAnnotation).shapeAnnotationType ||
            (annotationData as MeasureShapeAnnotationBase).ShapeAnnotationType;
        if (!isNullOrUndefined(shapeType) && shapeType !== '') {
            const lineHeadStart: string = (annotationData as IMeasureShapeAnnotation).lineHeadStart ||
                (annotationData as MeasureShapeAnnotationBase).LineHeadStart;
            const lineHeadEnd: string = (annotationData as IMeasureShapeAnnotation).lineHeadEnd ||
                (annotationData as MeasureShapeAnnotationBase).LineHeadEnd;
            if (shapeType === 'Line' && !isNullOrUndefined(lineHeadStart) && !isNullOrUndefined(lineHeadEnd) &&
                lineHeadStart !== 'None' && lineHeadEnd !== 'None') {
                return 'Arrow';
            }
            return shapeType;
        }
        const annotationSubType: string = (annotationData as IAnnotationCommentEntry).AnnotationType;
        if (!isNullOrUndefined(annotationSubType) && annotationSubType !== '') {
            return annotationSubType;
        }
        return undefined;
    }

    private createTitleContainer(commentsDivElement: HTMLElement, type: string, pageIndex: number, subType?: string,
                                 modifiedDate?: string, author?: string, note?: string, annotationData?: IStickyNotePayload,
                                 isAuthorProvided?: boolean, isCloudShape?: boolean, subject?: string): string {
        const annotationType: string = this.getAnnotationType(type);
        const commentTitleContainer: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_commentTitleConatiner_' + pageIndex + '_' + this.commentsCount, className: 'e-pv-comment-title-container' });
        const commentTypeSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + '_commenttype' + '_icon' + pageIndex + '_' + this.commentsCount });
        commentTypeSpan.style.opacity = '0.6';
        this.updateCommentIcon(commentTypeSpan, annotationType, this.getCommentIconSubType(annotationType, subType, annotationData),
                               isCloudShape, subject);
        let annotationAuthor: string;
        if (!isAuthorProvided) {
            annotationAuthor = this.pdfViewer.annotationModule.updateAnnotationAuthor(annotationType, subType);
        } else if (isNullOrUndefined(author) || author === '') {
            annotationAuthor = '';
        } else {
            annotationAuthor = author;
        }
        annotationAuthor = annotationAuthor.replace(/(\r\n|\n|\r)/gm, '');
        commentTypeSpan.style.padding = 8 + 'px';
        commentTypeSpan.style.cssFloat = 'left';
        commentTitleContainer.appendChild(commentTypeSpan);
        const commentsTitle: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_commentTitle_' + pageIndex + '_' + this.commentsCount, className: 'e-pv-comment-title' });
        const authorSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + '_commentAuthor' + pageIndex + '_' + this.commentsCount, className: 'e-pv-comment-author' });
        const dateSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + '_commentDate' + pageIndex + '_' + this.commentsCount, className: 'e-pv-comment-date' });
        if (!annotationAuthor) {
            authorSpan.textContent = '';
            if (!modifiedDate) {
                dateSpan.textContent = this.setModifiedDate();
            } else {
                dateSpan.textContent = this.convertUTCDateToLocalDate(modifiedDate);
            }
        } else if (!modifiedDate) {
            authorSpan.textContent = annotationAuthor;
            dateSpan.textContent = ' - ' + this.setModifiedDate();
        }
        else {
            authorSpan.textContent = annotationAuthor;
            dateSpan.textContent = ' - ' + this.convertUTCDateToLocalDate(modifiedDate);
        }
        commentTitleContainer.appendChild(commentsTitle);
        commentsTitle.appendChild(authorSpan);
        commentsTitle.appendChild(dateSpan);
        commentsTitle.style.whiteSpace = 'nowrap';
        commentsTitle.style.display = 'flex';
        commentsTitle.style.alignItems = 'baseline';
        authorSpan.style.whiteSpace = 'nowrap';
        authorSpan.style.overflow = 'hidden';
        authorSpan.style.textOverflow = 'ellipsis';
        if (annotationAuthor) {
            authorSpan.style.minWidth = '40px';
        } else {
            authorSpan.style.minWidth = '0px';
        }
        authorSpan.style.marginRight = '8px';
        this.moreButtonId = this.pdfViewer.element.id + '_more-options_'  + this.commentsCount + '_' + this.commentsreplyCount;
        const moreOptionsButton: HTMLElement = createElement('button', { id: this.moreButtonId, className: 'e-pv-more-options-button e-btn', attrs: { 'tabindex': '-1' } });
        moreOptionsButton.style.visibility = 'hidden';
        moreOptionsButton.style.zIndex = '1001';
        moreOptionsButton.setAttribute('type', 'button');
        moreOptionsButton.setAttribute('aria-label', 'more button');
        const moreOptionsButtonSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + '_more-options_icon', className: 'e-pv-more-icon e-pv-icon' });
        moreOptionsButton.appendChild(moreOptionsButtonSpan);
        moreOptionsButtonSpan.style.opacity = '0.87';
        commentTitleContainer.appendChild(moreOptionsButton);
        commentsDivElement.appendChild(commentTitleContainer);
        const commentsContainer: HTMLElement = commentsDivElement.parentElement;
        if (commentsContainer) {
            const author: string = this.pdfViewer.annotationModule.updateAnnotationAuthor(annotationType, subType);
            commentsContainer.setAttribute('author', author);
        }
        if (!this.isCreateContextMenu) {
            this.createCommentContextMenu();
        }
        this.isCreateContextMenu = true;
        if (commentsTitle.parentElement && commentsTitle.parentElement.clientWidth !== 0) {
            commentsTitle.style.maxWidth = (commentsTitle.parentElement.clientWidth - moreOptionsButton.clientWidth) + 'px';
        }
        else {
            commentsTitle.style.maxWidth = '258px';
        }
        commentTitleContainer.addEventListener('dblclick', this.openTextEditor.bind(this));
        moreOptionsButton.addEventListener('mouseup', this.moreOptionsClick.bind(this));
        return annotationType;
    }

    private createReplyDivTitleContainer(commentsDivElement: HTMLElement, modifiedDate?: string, annotationAuthor?: string): void {
        const replyTitleContainer: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_replyTitleConatiner_' + this.commentsCount + '_' + this.commentsreplyCount, className: 'e-pv-reply-title-container' });
        const replyTitle: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + '_replyTitle_' + this.commentsCount + '_' + this.commentsreplyCount, className: 'e-pv-reply-title' });
        if (!isNullOrUndefined(annotationAuthor)) {
            annotationAuthor = annotationAuthor.replace(/(\r\n|\n|\r)/gm, '');
        } else {
            annotationAuthor = '';
        }
        const replyAuthorSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + '_replyTitle_author' + '_' + this.commentsreplyCount, className: 'e-pv-reply-author' });
        const replyDateSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + '_replyTitle_date' + '_' + this.commentsreplyCount, className: 'e-pv-reply-date' });
        if (!annotationAuthor) {
            replyAuthorSpan.textContent = '';
            if (!modifiedDate) {
                replyDateSpan.textContent = this.setModifiedDate();
            } else {
                replyDateSpan.textContent = this.setExistingAnnotationModifiedDate(modifiedDate);
            }
        } else if (!modifiedDate) {
            replyAuthorSpan.textContent = annotationAuthor;
            replyDateSpan.textContent = ' - ' + this.setModifiedDate();
        }
        else {
            replyAuthorSpan.textContent = annotationAuthor;
            replyDateSpan.textContent = ' - ' + this.setExistingAnnotationModifiedDate(modifiedDate);
        }
        replyTitleContainer.appendChild(replyTitle);
        replyTitle.appendChild(replyAuthorSpan);
        replyTitle.appendChild(replyDateSpan);
        replyTitle.style.whiteSpace = 'nowrap';
        replyTitle.style.display = 'flex';
        replyAuthorSpan.style.whiteSpace = 'nowrap';
        replyAuthorSpan.style.overflow = 'hidden';
        replyAuthorSpan.style.textOverflow = 'ellipsis';
        if (annotationAuthor) {
            replyAuthorSpan.style.minWidth = '40px';
        } else {
            replyAuthorSpan.style.minWidth = '0px';
        }
        replyAuthorSpan.style.marginRight = '8px';
        this.moreButtonId = this.pdfViewer.element.id + '_more-options_'  + this.commentsCount + '_' + this.commentsreplyCount;
        const moreButton: HTMLElement = createElement('button', { id: this.moreButtonId, className: 'e-pv-more-options-button e-btn', attrs: { 'tabindex': '-1' } });
        moreButton.style.visibility = 'hidden';
        moreButton.style.zIndex = '1001';
        moreButton.setAttribute('type', 'button');
        moreButton.setAttribute('aria-label', 'more button');
        const moreButtonSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + '_more-options_icon', className: 'e-pv-more-icon e-pv-icon' });
        moreButton.appendChild(moreButtonSpan);
        moreButtonSpan.style.opacity = '0.87';
        replyTitleContainer.appendChild(moreButton);
        commentsDivElement.appendChild(replyTitleContainer);
        const parentCommentDiv: HTMLElement = document.querySelector('[class="e-pv-comment-author"]');
        const moreactionIcon: NodeListOf<Element> = document.querySelectorAll('[class="e-pv-more-options-button e-btn"]');
        if (parentCommentDiv && moreactionIcon[0] && parentCommentDiv.parentElement &&
            parentCommentDiv.parentElement.clientWidth !== 0) {
            replyTitle.style.maxWidth = (parseInt(parentCommentDiv.parentElement.style.maxWidth, 10) - (moreactionIcon[0]).clientWidth) + 'px';
        } else {
            replyTitle.style.maxWidth = '234px';
        }
        replyTitleContainer.addEventListener('dblclick', this.openTextEditor.bind(this));
        moreButton.addEventListener('mouseup', this.moreOptionsClick.bind(this));
    }

    private updateCommentIcon(commentSpan: HTMLElement, annotationType: string, annotationSubType?: string,
                              isCloudShape?: boolean, subject?: string): void {
        if (annotationType === 'sticky') {
            commentSpan.className = 'e-pv-comment-icon e-pv-icon';
        } else if (annotationType === 'stamp' || annotationType === 'customStamp') {
            commentSpan.className = 'e-pv-stamp-icon e-pv-icon';
        } else if (annotationType === 'shape') {
            if (annotationSubType === 'Line') {
                commentSpan.className = 'e-pv-shape-line-icon e-pv-icon';
            } else if (annotationSubType === 'LineWidthArrowHead' || annotationSubType === 'Arrow') {
                commentSpan.className = 'e-pv-shape-arrow-icon e-pv-icon';
            } else if (annotationSubType === 'Circle' || annotationSubType === 'Ellipse' || annotationSubType === 'Oval') {
                commentSpan.className = 'e-pv-shape-circle-icon e-pv-icon';
            } else if (annotationSubType === 'Rectangle' || annotationSubType === 'Square') {
                if (isCloudShape) {
                    commentSpan.className = 'e-pv-shape-cloud-icon e-pv-icon';
                } else {
                    commentSpan.className = 'e-pv-shape-rectangle-icon e-pv-icon';
                }
            } else if (annotationSubType === 'Polygon') {
                if (isCloudShape) {
                    commentSpan.className = 'e-pv-shape-cloud-icon e-pv-icon';
                } else {
                    commentSpan.className = 'e-pv-shape-pentagon-icon e-pv-icon';
                }
            } else if (annotationSubType === 'Polyline') {
                commentSpan.className = 'e-pv-shape-polyline-icon e-pv-icon';
            }
            else {
                commentSpan.className = 'e-pv-annotation-shape-icon e-pv-icon';
            }
        } else if (annotationType === 'measure') {
            if (annotationSubType === 'Distance' || annotationSubType === 'Distance calculation' || annotationSubType === 'Line') {
                commentSpan.className = 'e-pv-calibrate-distance-icon e-pv-icon';
            } else if (annotationSubType === 'Perimeter' || annotationSubType === 'Perimeter calculation' || annotationSubType === 'Arrow') {
                commentSpan.className = 'e-pv-calibrate-perimeter-icon e-pv-icon';
            } else if (annotationSubType === 'Radius' || annotationSubType === 'Radius calculation' || annotationSubType === 'Circle') {
                commentSpan.className = 'e-pv-calibrate-radius-icon e-pv-icon';
            } else if (annotationSubType === 'Area' || annotationSubType === 'Area calculation' || annotationSubType === 'Rectangle') {
                commentSpan.className = 'e-pv-calibrate-area-icon e-pv-icon';
            } else if (annotationSubType === 'Volume' || annotationSubType === 'Volume calculation' || annotationSubType === 'Polygon') {
                commentSpan.className = 'e-pv-calibrate-volume-icon e-pv-icon';
            } else {
                commentSpan.className = 'e-pv-annotation-calibrate-icon e-pv-icon';
            }
        } else if (annotationType === 'textMarkup') {
            if (annotationSubType === 'Highlight') {
                commentSpan.className = 'e-pv-highlight-icon e-pv-icon';
            } else if (annotationSubType === 'Underline') {
                commentSpan.className = 'e-pv-underline-icon e-pv-icon';
            } else if (annotationSubType === 'Strikethrough') {
                commentSpan.className = 'e-pv-strikethrough-icon e-pv-icon';
            } else if (annotationSubType === 'Squiggly') {
                commentSpan.className = 'e-pv-squiggly-icon e-pv-icon';
            } else if (annotationSubType === 'redaction' || annotationSubType === 'Redaction') {
                commentSpan.className = 'e-pv-text-redact-icon e-pv-icon';
            } else {
                commentSpan.className = 'e-pv-annotation-icon e-pv-icon';
            }
        } else if (annotationType === 'freeText') {
            if (annotationSubType === 'Callout') {
                commentSpan.className = 'e-pv-text-callout-icon e-pv-icon';
            }
            else {
                commentSpan.className = 'e-pv-freetext-icon e-pv-icon';
            }
        } else if (annotationType === 'ink' || annotationSubType === 'Ink') {
            const isFreehandHighlight: boolean = typeof subject === 'string' &&
                subject.replace(/\s+/g, '').toLowerCase() === 'freehandhighlight';
            if (isFreehandHighlight) {
                commentSpan.className = 'e-pv-freehand-highlight-icon e-pv-icon';
            } else {
                commentSpan.className = 'e-pv-inkannotation-icon e-pv-icon';
            }
        } else if (annotationType === 'redaction') {
            commentSpan.className = 'e-pv-text-redact-icon e-pv-icon';
        }
    }

    private updateStatusContainer(state: string, statusSpan: HTMLElement, statusDiv: HTMLElement, statusContainer: HTMLElement): void {
        if (state === 'Accepted') {
            statusDiv.style.backgroundColor = 'rgb(24,169,85)';
            statusSpan.className = 'e-pv-accepted-icon';
        } else if (state === 'Completed') {
            statusDiv.style.backgroundColor = 'rgb(0,122,255)';
            statusSpan.className = 'e-pv-completed-icon';
        } else if (state === 'Cancelled') {
            statusDiv.style.backgroundColor = 'rgb(245,103,0)';
            statusSpan.className = 'e-pv-cancelled-icon';
        } else if (state === 'Rejected') {
            statusDiv.style.backgroundColor = 'rgb(255,59,48)';
            statusSpan.className = 'e-pv-rejected-icon';
        } else {
            statusSpan.className = '';
            if (statusContainer && statusContainer.parentElement) {
                statusContainer.parentElement.removeChild(statusContainer);
            }
        }
    }

    /**
     * @param {HTMLElement} removeDiv -  It describes about the removeDiv
     * @private
     * @returns {void}
     */
    public updateAccordionContainer(removeDiv: HTMLElement): void {
        const pageNumber: number = parseInt(removeDiv.accessKey.split('_')[0], 10);
        const accordionContent: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageNumber);
        if (accordionContent) {
            accordionContent.parentElement.removeChild(accordionContent);
        }
        const accordionContentContainer: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContentContainer');
        if (accordionContentContainer) {
            if (accordionContentContainer.childElementCount === 0) {
                accordionContentContainer.style.display = 'none';
                if (document.getElementById(this.pdfViewer.element.id + '_commentsPanelText')) {
                    this.pdfViewerBase.navigationPane.annotationMenuObj.enableItems([this.pdfViewer.localeObj.getConstant('Export Annotations')], false);
                    this.pdfViewerBase.navigationPane.annotationMenuObj.enableItems([this.pdfViewer.localeObj.getConstant('Export XFDF')], false);
                    document.getElementById(this.pdfViewer.element.id + '_commentsPanelText').style.display = 'block';
                    this.updateCommentPanelTextTop();
                }
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public createCommentContextMenu(): void {
        this.commentContextMenu = [
            { text: this.pdfViewer.localeObj.getConstant('Edit') },
            { text: this.pdfViewer.localeObj.getConstant('Delete Context') },
            {
                text: this.pdfViewer.localeObj.getConstant('Set Status'), items: [{ text: this.pdfViewer.localeObj.getConstant('None') }, { text: this.pdfViewer.localeObj.getConstant('Accepted') }, { text: this.pdfViewer.localeObj.getConstant('Cancelled') }, { text: this.pdfViewer.localeObj.getConstant('Completed') }, { text: this.pdfViewer.localeObj.getConstant('Rejected') }]
            }];
        const commentMenuElement: HTMLElement = createElement('ul', { id: this.pdfViewer.element.id + '_comment_context_menu' });
        this.pdfViewer.element.appendChild(commentMenuElement);
        this.commentMenuObj = new Context({
            target: '#' + this.moreButtonId, items: this.commentContextMenu,
            beforeOpen: this.contextMenuBeforeOpen.bind(this),
            select: this.commentMenuItemSelect.bind(this)
        });
        if (this.pdfViewer.enableRtl) {
            this.commentMenuObj.enableRtl = true;
        }
        this.commentMenuObj.appendTo(commentMenuElement);
        if (Browser.isDevice && !this.pdfViewer.enableDesktopMode) {
            this.commentMenuObj.animationSettings.effect = 'ZoomIn';
        } else {
            this.commentMenuObj.animationSettings.effect = 'SlideDown';
        }
    }

    private contextMenuBeforeOpen(args: BeforeOpenCloseMenuEventArgs): void {
        let contextActiveDiv: DomElements;
        const contextDiv: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-pv-more-options-button');
        if (contextDiv) {
            for (let i: number = 0; i < contextDiv.length; i++) {
                if (contextDiv[parseInt(i.toString(), 10)].style.visibility === 'visible') {
                    contextActiveDiv = contextDiv[parseInt(i.toString(), 10)].parentElement.nextSibling as DomElements;
                }
            }
        }
        const isCommentLocked: boolean = this.checkIslockProperty(contextActiveDiv as HTMLElement) ||
        (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.comments);
        if (isCommentLocked) {
            this.commentMenuObj.enableItems([this.pdfViewer.localeObj.getConstant('Edit')], false);
            this.commentMenuObj.enableItems([this.pdfViewer.localeObj.getConstant('Delete Context')], false);
        } else {
            this.commentMenuObj.enableItems([this.pdfViewer.localeObj.getConstant('Edit')], true);
            this.commentMenuObj.enableItems([this.pdfViewer.localeObj.getConstant('Delete Context')], true);
        }
    }

    /**
     * @param {MenuEventArgs} args - It describes the argument for this method
     * @private
     * @returns {void}
     */
    public commentMenuItemSelect(args: MenuEventArgs): void {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.annotations || this.pdfViewer.readOnlySettings.comments)) {
            return;
        }
        let contextActiveDiv: DomElements;
        const contextDiv: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-pv-more-options-button');
        if (contextDiv) {
            for (let i: number = 0; i < contextDiv.length; i++) {
                if (contextDiv[parseInt(i.toString(), 10)].style.visibility === 'visible') {
                    contextActiveDiv = contextDiv[parseInt(i.toString(), 10)].parentElement.nextSibling as DomElements;
                }
            }
            if (args.item) {
                switch (args.item.text) {
                case this.pdfViewer.localeObj.getConstant('Edit'): {
                    const commentShow: NodeListOf<HTMLElement> = document.querySelectorAll('.e-pv-new-comments-div');
                    for (let i: number = 0; i < commentShow.length; i++) {
                        commentShow[parseInt(i.toString(), 10)].style.display = 'none';
                    }
                    (contextActiveDiv.ej2_instances[0] as InPlaceEditor).enableEditMode = true;
                    (contextActiveDiv.ej2_instances[0] as InPlaceEditor).dataBind();
                    break;
                }
                case this.pdfViewer.localeObj.getConstant('Delete Context'):
                    if (contextActiveDiv.parentElement.parentElement.firstChild === contextActiveDiv.parentElement) {
                        const annotationData: { annotation: IAnnotationItem; pageIndex: number } | null =
                            this.getAnnotationById(contextActiveDiv.parentElement.parentElement);
                        if (annotationData) {
                            const { annotation, pageIndex } = annotationData;
                            if (annotation) {
                                this.handleCommentDeletion(annotation);
                            }
                        }
                    } else {
                        this.modifyCommentDeleteProperty(contextActiveDiv.parentElement.parentElement, contextActiveDiv.parentElement);
                    }
                    break;
                case this.pdfViewer.localeObj.getConstant('Set Status'):
                    break;
                case this.pdfViewer.localeObj.getConstant('Accepted'): {
                    if ((contextActiveDiv.parentElement.lastChild as HTMLElement).id === this.pdfViewer.element.id + 'status_container') {
                        contextActiveDiv.parentElement.lastChild.remove();
                    }
                    const acceptedStatusDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_container', className: 'e-pv-status-container' });
                    const statusDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_div', className: 'e-pv-status-div' });
                    const statusSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + 'status' + '_icon', className: 'e-pv-accepted-icon' });
                    statusDiv.style.backgroundColor = 'rgb(24,169,85)';
                    statusDiv.appendChild(statusSpan);
                    acceptedStatusDiv.appendChild(statusDiv);
                    const isReply: boolean = !!contextActiveDiv.closest('.e-pv-reply, .e-pv-replies-container, .e-pv-reply-div, .e-pv-reply-item');
                    acceptedStatusDiv.style.marginLeft = isReply ? '0px' : '22px';
                    contextActiveDiv.parentElement.appendChild(acceptedStatusDiv);
                    this.modifyStatusProperty('Accepted', contextActiveDiv.parentElement);
                    break;
                }
                case this.pdfViewer.localeObj.getConstant('Completed'): {
                    if ((contextActiveDiv.parentElement.lastChild as HTMLElement).id === this.pdfViewer.element.id + 'status_container') {
                        contextActiveDiv.parentElement.lastChild.remove();
                    }
                    const completedStatusDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_container', className: 'e-pv-status-container' });
                    const statusElement: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_div', className: 'e-pv-status-div' });
                    const statusOptionSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + 'status' + '_icon', className: 'e-pv-completed-icon' });
                    statusElement.style.backgroundColor = 'rgb(0,122,255)';
                    statusElement.appendChild(statusOptionSpan);
                    completedStatusDiv.appendChild(statusElement);
                    const isReply: boolean = !!contextActiveDiv.closest('.e-pv-reply, .e-pv-replies-container, .e-pv-reply-div, .e-pv-reply-item');
                    completedStatusDiv.style.marginLeft = isReply ? '0px' : '22px';
                    contextActiveDiv.parentElement.appendChild(completedStatusDiv);
                    this.modifyStatusProperty('Completed', contextActiveDiv.parentElement);
                    break;
                }
                case this.pdfViewer.localeObj.getConstant('Cancelled'): {
                    if ((contextActiveDiv.parentElement.lastChild as HTMLElement).id === this.pdfViewer.element.id + 'status_container') {
                        contextActiveDiv.parentElement.lastChild.remove();
                    }
                    const cancelStatusDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_container', className: 'e-pv-status-container' });
                    const cancelStatusElement: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_div', className: 'e-pv-status-div' });
                    const cancelStatusSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + 'status' + '_icon', className: 'e-pv-cancelled-icon' });
                    cancelStatusElement.style.backgroundColor = 'rgb(245,103,0)';
                    cancelStatusElement.appendChild(cancelStatusSpan);
                    cancelStatusDiv.appendChild(cancelStatusElement);
                    const isReply: boolean = !!contextActiveDiv.closest('.e-pv-reply, .e-pv-replies-container, .e-pv-reply-div, .e-pv-reply-item');
                    cancelStatusDiv.style.marginLeft = isReply ? '0px' : '22px';
                    contextActiveDiv.parentElement.appendChild(cancelStatusDiv);
                    this.modifyStatusProperty('Cancelled', contextActiveDiv.parentElement);
                    break;
                }
                case this.pdfViewer.localeObj.getConstant('Rejected'): {
                    if ((contextActiveDiv.parentElement.lastChild as HTMLElement).id === this.pdfViewer.element.id + 'status_container') {
                        contextActiveDiv.parentElement.lastChild.remove();
                    }
                    const rejectedStatusDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_container', className: 'e-pv-status-container' });
                    const rejectedStatusElement: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_div', className: 'e-pv-status-div' });
                    const rejectedStatusSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + 'status' + '_icon', className: 'e-pv-rejected-icon' });
                    rejectedStatusElement.style.backgroundColor = 'rgb(255,59,48)';
                    rejectedStatusElement.appendChild(rejectedStatusSpan);
                    rejectedStatusDiv.appendChild(rejectedStatusElement);
                    const isReply: boolean = !!contextActiveDiv.closest('.e-pv-reply, .e-pv-replies-container, .e-pv-reply-div, .e-pv-reply-item');
                    rejectedStatusDiv.style.marginLeft = isReply ? '0px' : '22px';
                    contextActiveDiv.parentElement.appendChild(rejectedStatusDiv);
                    this.modifyStatusProperty('Rejected', contextActiveDiv.parentElement);
                    break;
                }
                case this.pdfViewer.localeObj.getConstant('None'):
                    if ((contextActiveDiv.parentElement.lastChild as HTMLElement).id === this.pdfViewer.element.id + 'status_container') {
                        contextActiveDiv.parentElement.lastChild.remove();
                    }
                    this.modifyStatusProperty('None', contextActiveDiv.parentElement);
                    break;
                default:
                    break;
                }
            }
        }
    }

    private handleCommentDeletion(annotation: IAnnotationItem): void {
        if (!isNullOrUndefined(annotation.note) && annotation.note !== '') {
            this.pdfViewer.fireCommentDelete(annotation.annotName, annotation.note, annotation);
        }
        this.pdfViewer.annotationModule.deleteAnnotation();
    }

    private getAnnotationById(element: HTMLElement): { annotation: IAnnotationItem; pageIndex: number } | null {
        const pageNumber: number = parseInt(element.accessKey.split('_')[0], 10);
        const pageIndex: number = pageNumber - 1;
        const annotType: string = element.getAttribute('name');
        const pageAnnotations: IAnnotationItem[] = this.getAnnotations(pageIndex, null, annotType);
        if (pageAnnotations) {
            const annotation: IAnnotationItem =
            pageAnnotations.find((annotation: IAnnotationItem) => annotation.annotName === element.id) || null;
            return { annotation, pageIndex };
        }
        return null;
    }

    private moreOptionsClick(event: MouseEvent, isMoreOptionClick?: boolean): void {
        if (this.pdfViewer.readOnlySettings &&
            (this.pdfViewer.readOnlySettings.comments ||
                this.pdfViewer.readOnlySettings.annotations)) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (document.getElementById(this.pdfViewer.element.id + '_comment_context_menu').style.display !== 'block') {
            this.pdfViewer.annotationModule.checkContextMenuDeleteItem(this.commentMenuObj);
            this.commentMenuObj.open(event.clientY, event.clientX, event.currentTarget as HTMLElement);
        }
        if (this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.inkAnnotationModule) {
            const currentPageNumber: number = parseInt(this.pdfViewer.annotationModule.inkAnnotationModule.currentPageNumber, 10);
            this.pdfViewer.annotationModule.inkAnnotationModule.drawInkAnnotation(currentPageNumber);
        }
    }

    private openTextEditor(event: MouseEvent): void {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations)) {
            if (event && event.preventDefault) {
                event.preventDefault();
                event.stopPropagation();
            }
            return;
        }
        const editorHost: HTMLElement = event.currentTarget as HTMLElement;
        const editorSibling: DomElements = editorHost.nextSibling as DomElements;
        const commentShow: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-pv-new-comments-div');
        for (let i: number = 0; i < commentShow.length; i++) {
            commentShow[parseInt(i.toString(), 10)].style.display = 'none';
        }
        const isCommentLocked: boolean = this.checkIslockProperty(editorSibling as HTMLElement);
        if (isCommentLocked) {
            (editorSibling.ej2_instances[0] as InPlaceEditor).enableEditMode = false;
        } else if (event.currentTarget && event.target) {
            const isLocked : boolean = this.checkAnnotationSettings(editorHost.id);
            if (!isLocked) {
                (editorSibling.ej2_instances[0] as InPlaceEditor).enableEditMode = true;
                (editorSibling.ej2_instances[0] as InPlaceEditor).dataBind();
            }
        } else {
            (editorSibling.ej2_instances[0] as InPlaceEditor).enableEditMode = true;
            (editorSibling.ej2_instances[0] as InPlaceEditor).dataBind();
        }
    }

    /**
     * @param {HTMLElement} commentEvent - It describes about the selected reply
     * @private
     * @returns {boolean} - boolean
     */
    public checkIslockProperty(commentEvent: HTMLElement | IStickyNotePayload): boolean {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.annotations || this.pdfViewer.readOnlySettings.comments)) {
            return true;
        }
        const annotCollection: IAnnotationItem[] = this.pdfViewer.annotations;
        let annotation: IAnnotationItem | PdfAnnotationBaseModel | AnnotationsInternal;
        if ((commentEvent as { IsCommentLock?: boolean }).IsCommentLock) {
            return true;
        }
        if (this.pdfViewer.annotationModule.textMarkupAnnotationModule &&
             this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation) {
            annotation = this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation;
        } else if (this.pdfViewer.selectedItems.annotations[0]) {
            annotation = this.pdfViewer.selectedItems.annotations[0];
        }
        for (let i: number = 0; i < annotCollection.length; i++) {
            const currentAnnotation: IAnnotationItem = annotCollection[parseInt(i.toString(), 10)];
            currentAnnotation.annotationSettings =
             !isNullOrUndefined(currentAnnotation.annotationSettings) ?
                 currentAnnotation.annotationSettings : {};
            const note: string = !isNullOrUndefined(currentAnnotation.note) ?
                currentAnnotation.note : (currentAnnotation as IFreeTextAnnotation).notes;
            if (currentAnnotation.annotationSettings.isLock &&
             ((commentEvent as HTMLElement).textContent === note ||
             (currentAnnotation as IFreeTextAnnotation).dynamicText === (commentEvent as HTMLElement).textContent)) {
                return true;
            }
            else if (currentAnnotation.isCommentLock &&
             ((this.pdfViewer.selectedItems.annotations[parseInt(i.toString(), 10)] &&
              this.pdfViewer.selectedItems.annotations[parseInt(i.toString(), 10)].isCommentLock) ||
               (this.pdfViewer.annotationModule.textMarkupAnnotationModule &&
                 this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation &&
                  this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation.isCommentLock))) {
                return true;
            }
            if (currentAnnotation.comments && currentAnnotation.comments.length) {
                for (let j: number = 0; j < currentAnnotation.comments.length; j++) {
                    type TPageNumberAnnotation = IMeasureShapeAnnotation | ILinkAnnotation | IRedactionAnnotation |
                    IShapeAnnotation | IStampAnnotation | IPopupAnnotation | ITextMarkupAnnotation;
                    if (annotation && currentAnnotation.annotationId === annotation.annotName &&
                        (currentAnnotation as TPageNumberAnnotation).pageNumber === (annotation as IPopupAnnotation).pageNumber) {
                        if (currentAnnotation.comments[parseInt(j.toString(), 10)].isLock ===
                            true && (commentEvent as HTMLElement).textContent === currentAnnotation.
                            comments[parseInt(j.toString(), 10)].note) {
                            return true;
                        }
                    }
                }
            }
        }
        return false;
    }

    private openEditorElement(event: MouseEvent): void {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations)) {
            if (event && event.preventDefault) {
                event.preventDefault();
                event.stopPropagation();
            }
            if (event && event.currentTarget && (event.currentTarget as DomElements).ej2_instances) {
                (event.currentTarget as any).ej2_instances[0].enableEditMode = false;
            }
            return;
        }
        const editorElement: DomElements = event.currentTarget as DomElements;
        const commentShow: NodeListOf<HTMLElement> = document.querySelectorAll('.e-pv-new-comments-div');
        for (let i: number = 0; i < commentShow.length; i++) {
            commentShow[parseInt(i.toString(), 10)].style.display = 'none';
        }
        const isCommentLocked: boolean = this.checkIslockProperty(editorElement as HTMLElement);
        if (isCommentLocked) {
            (editorElement.ej2_instances[0] as InPlaceEditor).enableEditMode = false;
        } else if (event.currentTarget && event.target) {
            const isLocked : boolean = this.checkAnnotationSettings(editorElement.id);
            if (!isLocked) {
                if (!isNullOrUndefined(this.pdfViewer.selectedItems) &&
                 this.pdfViewer.selectedItems.annotations[0] && this.pdfViewer.selectedItems.annotations[0].isReadonly) {
                    (editorElement.ej2_instances[0] as InPlaceEditor).enableEditMode = false;
                } else {
                    (editorElement.ej2_instances[0] as InPlaceEditor).enableEditMode = true;
                    (editorElement.ej2_instances[0] as InPlaceEditor).dataBind();
                }
            }
        } else {
            (editorElement.ej2_instances[0] as InPlaceEditor).enableEditMode = true;
            (editorElement.ej2_instances[0] as InPlaceEditor).dataBind();
        }
    }

    private commentsDivClickEvent(event: MouseEvent): void {
        const clickTarget: HTMLElement = event.currentTarget as HTMLElement;
        const annotation: IAnnotationItem | PdfAnnotationBaseModel | AnnotationsInternal =
            this.findAnnotationObject(clickTarget.parentElement.id);
        const isLocked: boolean = !isNullOrUndefined(annotation) ? ((annotation as IAnnotationItem).annotationSettings.isLock ||
            (annotation as { isLock?: boolean }).isLock) : false;
        if (!isLocked) {
            let isCommentsSelect: boolean = false;
            if (event.clientX === 0 && event.clientY === 0) {
                this.isSetAnnotationType = true;
            } else {
                this.isSetAnnotationType = false;
            }
            if ((event.target as HTMLElement).className === 'e-pv-more-icon e-pv-icon') {
                return null;
            }
            const x: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-pv-more-options-button');
            for (let i: number = 0; i < x.length; i++) {
                x[parseInt(i.toString(), 10)].style.visibility = 'hidden';
            }
            if (document.getElementById(this.pdfViewer.element.id + '_commantPanel').style.display === 'none') {
                this.pdfViewer.annotationModule.showCommentsPanel();
            }
            if (clickTarget.parentElement.classList.contains('e-pv-comments-border')) {
                isCommentsSelect = true;
            }
            if (!(this.pdfViewer.readOnlySettings &&
                (this.pdfViewer.readOnlySettings.comments ||
                    this.pdfViewer.readOnlySettings.annotations))) {
                (clickTarget.firstChild.lastChild as HTMLElement).style.visibility = 'visible';
            }
            const commentsContainer: NodeListOf<HTMLElement> = document.querySelectorAll('.e-pv-comments-border');
            if (commentsContainer) {
                for (let j: number = 0; j < commentsContainer.length; j++) {
                    commentsContainer[parseInt(j.toString(), 10)].classList.remove('e-pv-comments-border');
                }
            }
            clickTarget.parentElement.classList.add('e-pv-comments-border');
            const commentsContainerEl: HTMLElement = clickTarget.parentElement;
            const authorCompareType: string = commentsContainerEl.getAttribute('name') || '';
            const currentAnnotAuthor: string = annotation ? (annotation.author || 'Guest') : 'Guest';
            const authorCompareSubType: string = annotation ? (annotation.shapeAnnotationType || '') : '';
            const authorCompareSubject: string = annotation && annotation.subject ? annotation.subject : '';
            const effectiveViewerAuthor: string = this.updatedAuthor(
                authorCompareType, authorCompareSubType, currentAnnotAuthor, authorCompareSubject);
            const isAuthorMismatch: boolean = !!annotation && (effectiveViewerAuthor !== currentAnnotAuthor) &&
                this.pdfViewer.readOnlySettings && !this.pdfViewer.readOnlySettings.comments;
            const commentShow: NodeListOf<HTMLElement> = document.querySelectorAll('.e-pv-new-comments-div');
            for (let i: number = 0; i < commentShow.length; i++) {
                commentShow[parseInt(i.toString(), 10)].style.display = 'none';
            }
            const editElement: HTMLElement = commentsContainerEl.lastChild as HTMLElement;
            const commentsElement: HTMLElement = commentsContainerEl;
            if (editElement && !isAuthorMismatch && this.pdfViewer.readOnlySettings && !this.pdfViewer.readOnlySettings.comments
                && !this.pdfViewer.readOnlySettings.annotations) {
                editElement.style.display = 'block';
                const acMode: string = this.pdfViewer.enableAutoComplete ? 'on' : 'off';
                const editInputs: NodeListOf<HTMLElement> = editElement.querySelectorAll('input.e-input, textarea.e-input');
                if (editInputs && editInputs.length) {
                    editInputs.forEach((el: HTMLElement) => {
                        (el as HTMLInputElement).autocomplete = acMode;
                        el.setAttribute('autocomplete', acMode);
                    });
                }
                if (editElement.querySelector('.e-editable-inline')) {
                    if (!this.isEditableElement) {
                        (editElement.querySelector('.e-editable-inline') as HTMLElement).style.display = 'block';
                    }
                    for (let i: number = 0; i < commentsElement.childElementCount; i++) {
                        const activeElement: HTMLElement = commentsElement.childNodes[parseInt(i.toString(), 10)] as HTMLElement;
                        const textElement: HTMLElement = activeElement.querySelector('.e-editable-inline') as HTMLElement;
                        if (textElement) {
                            if (textElement.style.display === '') {
                                editElement.style.display = 'none';
                                (editElement.querySelector('.e-editable-inline') as HTMLElement).style.display = 'none';
                            }
                        }
                    }
                }
                if (this.isSetAnnotationType) {
                    if (!isCommentsSelect) {
                        this.updateCommentsScrollTop();
                    }
                }
            }
            if (isAuthorMismatch) {
                const existingReplyComposer: HTMLElement =
                    commentsContainerEl.querySelector('.e-pv-new-comments-div') as HTMLElement;
                if (!existingReplyComposer) {
                    this.createCommentDiv(commentsContainerEl);
                }
            }
            const lastChildEl: HTMLElement = commentsContainerEl.lastChild as HTMLElement;
            if (lastChildEl && lastChildEl.classList
                && lastChildEl.classList.contains('e-pv-new-comments-div') && !(this.pdfViewer.readOnlySettings &&
                    (this.pdfViewer.readOnlySettings.comments ||
                        this.pdfViewer.readOnlySettings.annotations))) {
                lastChildEl.style.display = 'block';
            }
            if (commentsContainerEl.childElementCount === 1 && !isAuthorMismatch && this.pdfViewer.readOnlySettings &&
                !this.pdfViewer.readOnlySettings.comments && !this.pdfViewer.readOnlySettings.annotations) {
                if (!this.pdfViewer.enableShapeLabel) {
                    ((clickTarget.childNodes[1] as DomElements).ej2_instances[0] as InPlaceEditor).enableEditMode = true;
                    ((clickTarget.childNodes[1] as DomElements).ej2_instances[0] as InPlaceEditor).dataBind();
                } else {
                    const type: string = commentsContainerEl.getAttribute('name');
                    if (this.isSetAnnotationType && type === 'shape') {
                        ((clickTarget.childNodes[1] as DomElements).ej2_instances[0] as InPlaceEditor).enableEditMode = false;
                    } else {
                        ((clickTarget.childNodes[1] as DomElements).ej2_instances[0] as InPlaceEditor).enableEditMode = true;
                        ((clickTarget.childNodes[1] as DomElements).ej2_instances[0] as InPlaceEditor).dataBind();
                    }
                }
            }
            let editModule: InPlaceEditor;
            if (event && event.currentTarget && clickTarget.childNodes[1])
            {
                editModule = (clickTarget.childNodes[1] as DomElements).ej2_instances[0] as InPlaceEditor;
            }
            if (event.currentTarget && clickTarget.id && editModule) {
                if (!(this.pdfViewer.readOnlySettings &&
                    (this.pdfViewer.readOnlySettings.comments ||
                        this.pdfViewer.readOnlySettings.annotations))) {
                    if (annotation && annotation.isCommentLock) {
                        editModule.enableEditMode = false;
                        const commentsContainer: HTMLElement = clickTarget.parentElement;
                        if (commentsContainer) {
                            const existingNewComment: NodeListOf<HTMLElement> =
                                commentsContainer.querySelectorAll<HTMLElement>('.e-pv-new-comments-div');
                            const nodes: Array<Element> = Array.from(existingNewComment);
                            const allDisplayNone: boolean = nodes.length > 0 && nodes.every((n: Element) => getComputedStyle(n).display === 'none');
                            if (existingNewComment.length === 0 || allDisplayNone) {
                                this.createCommentDiv(event.currentTarget as HTMLElement);
                            }
                        }
                    } else {
                        this.createCommentDiv(event.currentTarget as HTMLElement);
                    }
                }
                this.pdfViewer.fireCommentSelect(
                    clickTarget.id, ((clickTarget.childNodes[1] as DomElements).ej2_instances[0] as InPlaceEditor).value as string,
                    annotation);
            }
            this.commentDivOnSelect(event);
            event.preventDefault();
        }
    }

    private commentsDivDoubleClickEvent(event: MouseEvent): void {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations)) {
            if (event && event.preventDefault) {
                event.preventDefault();
                event.stopPropagation();
            }
            return;
        }
        const dblTarget: HTMLElement = event.currentTarget as HTMLElement;
        const commentShow: NodeListOf<HTMLElement> = document.querySelectorAll('.e-pv-new-comments-div');
        for (let i: number = 0; i < commentShow.length; i++) {
            commentShow[parseInt(i.toString(), 10)].style.display = 'none';
        }
        const isCommentLocked: boolean = this.checkIslockProperty(dblTarget.children[1] as HTMLElement);
        if (isCommentLocked) {
            if (dblTarget.childElementCount === 2) {
                ((dblTarget.lastChild as DomElements).ej2_instances[0] as InPlaceEditor).enableEditMode = false;
            } else {
                ((dblTarget.childNodes[1] as DomElements).ej2_instances[0] as InPlaceEditor).enableEditMode = false;
            }
        } else if (event.currentTarget && event.target) {
            const isLocked : boolean = this.checkAnnotationSettings(dblTarget.id);
            if (!isLocked) {
                if (dblTarget.childElementCount === 2) {
                    ((dblTarget.lastChild as DomElements).ej2_instances[0] as InPlaceEditor).enableEditMode = true;
                    ((dblTarget.lastChild as DomElements).ej2_instances[0] as InPlaceEditor).dataBind();
                } else {
                    ((dblTarget.childNodes[1] as DomElements).ej2_instances[0] as InPlaceEditor).enableEditMode = true;
                    ((dblTarget.childNodes[1] as DomElements).ej2_instances[0] as InPlaceEditor).dataBind();
                }
            }
        }
    }

    private commentDivOnSelect(event: MouseEvent): void {
        const commentSelect: NodeListOf<HTMLElement> = document.querySelectorAll('.e-pv-comments-select');
        for (let z: number = 0; z < commentSelect.length; z++) {
            commentSelect[parseInt(z.toString(), 10)].classList.remove('e-pv-comments-select');
        }
        const activeElement: HTMLElement = document.getElementById((event.currentTarget as HTMLElement).id);
        if (activeElement) {
            activeElement.classList.remove('e-pv-comments-hover');
            activeElement.classList.remove('e-pv-comments-leave');
            activeElement.classList.add('e-pv-comments-select');
            const siblingElement: HTMLElement = (event.currentTarget as HTMLElement).nextSibling as HTMLElement;
            if (siblingElement) {
                if (siblingElement.classList.contains('e-pv-new-comments-div')) {
                    const activeSiblingElement: HTMLElement = document.getElementById(siblingElement.id);
                    activeSiblingElement.classList.remove('e-pv-comments-hover');
                    activeSiblingElement.classList.remove('e-pv-comments-leave');
                    activeSiblingElement.classList.add('e-pv-comments-select');
                }
            }
        }
    }

    private commentDivMouseOver(event: MouseEvent): void {
        const activeElement: HTMLElement = document.getElementById((event.currentTarget as HTMLElement).id);
        if (activeElement) {
            activeElement.classList.remove('e-pv-comments-select');
            activeElement.classList.remove('e-pv-comments-leave');
            activeElement.classList.add('e-pv-comments-hover');
            const siblingElement: HTMLElement = (event.currentTarget as HTMLElement).nextSibling as HTMLElement;
            if (siblingElement) {
                if (siblingElement.classList.contains('e-pv-new-comments-div')) {
                    const activeSiblingElement: HTMLElement = document.getElementById(siblingElement.id);
                    activeSiblingElement.classList.remove('e-pv-comments-select');
                    activeSiblingElement.classList.remove('e-pv-comments-leave');
                    activeSiblingElement.classList.add('e-pv-comments-hover');
                }
            }
        }
    }

    private commentDivMouseLeave(event: MouseEvent): void {
        const activeElement: HTMLElement = document.getElementById((event.currentTarget as HTMLElement).id);
        if (activeElement) {
            activeElement.classList.remove('e-pv-comments-hover');
            activeElement.classList.remove('e-pv-comments-select');
            activeElement.classList.add('e-pv-comments-leave');
            const siblingElement: HTMLElement = (event.currentTarget as HTMLElement).nextSibling as HTMLElement;
            if (siblingElement) {
                if (siblingElement.classList.contains('e-pv-new-comments-div')) {
                    const activeSiblingElement: HTMLElement = document.getElementById(siblingElement.id);
                    activeSiblingElement.classList.remove('e-pv-comments-hover');
                    activeSiblingElement.classList.remove('e-pv-comments-select');
                    activeSiblingElement.classList.add('e-pv-comments-leave');
                }
            }
        }
    }

    /**
     * @param {MouseEvent} event -  It describes about the event
     * @private
     * @returns {void}
     */
    public drawIcons(event: MouseEvent): void {
        if (this.pdfViewerBase.isCommentIconAdded) {
            const pageIndex: number = this.pdfViewer.annotation.getEventPageNumber(event);
            const pageDiv: HTMLElement = this.pdfViewer.viewerBase.getElement('_pageDiv_' + pageIndex);
            const pageCurrentRect: DOMRect = this.pdfViewerBase.getElement('_pageDiv_' + pageIndex).getBoundingClientRect() as DOMRect;
            const zoomValue: number = this.pdfViewerBase.getZoomFactor();
            this.pdfViewer.annotationModule.isFormFieldShape = false;
            let xPosition: number;
            let yPosition: number;
            if ((pageCurrentRect.right - event.clientX) < 30 * zoomValue) {
                xPosition = (pageDiv.clientWidth - 30 * zoomValue) / zoomValue;
            }
            else {
                xPosition = (event.clientX - pageCurrentRect.left) / zoomValue;
            }
            if ((pageCurrentRect.bottom - event.clientY) > 30 * zoomValue) {
                yPosition = (event.clientY - pageCurrentRect.top) / zoomValue;
            }
            else {
                yPosition = (pageDiv.clientHeight - 30 * zoomValue) / zoomValue;
            }
            this.pdfViewer.annotation.stickyNotesAnnotationModule.
                drawStickyNotes(xPosition, yPosition, 30, 30, pageIndex, null);
            this.pdfViewerBase.isCommentIconAdded = false;
            let commentsButton: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_comment');
            if (isBlazor()) {
                commentsButton = commentsButton.children[0] as HTMLElement;
            }
            if (commentsButton && commentsButton.classList.contains('e-pv-select')) {
                commentsButton.classList.remove('e-pv-select');
            } else {
                const commentsIcon: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_commentIcon');
                if (commentsIcon) {
                    if (this.pdfViewer.enableRtl) {
                        commentsIcon.className = 'e-pv-comment-icon e-pv-icon e-icon-left e-right';
                    } else {
                        commentsIcon.className = 'e-pv-comment-icon e-pv-icon e-icon-left';
                    }
                }
            }
        }
    }

    /**
     * @param {string} annotationType - It describes about the annotation type
     * @param {number} pageNumber - It describes about the page number
     * @param {string} annotationSubType - It describes about the annotation sub type
     * @param {boolean} isCloudShape - It describes about the annotation isCloudShape
     * @param {string} subject - It describes about the annotation subject
     * @private
     * @returns {string} - string
     */
    public addComments(annotationType: string, pageNumber: number, annotationSubType?: string,
                       isCloudShape?: boolean, subject?: string): string {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments && this.pdfViewer.readOnlySettings.annotations)) {
            return null;
        }
        let commentsDivid: string;
        const accordion: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + pageNumber);
        if (accordion) {
            commentsDivid = this.pdfViewer.annotation.stickyNotesAnnotationModule.
                createCommentControlPanel(null, pageNumber, annotationType, annotationSubType, false, isCloudShape, subject);
        } else {
            this.pdfViewer.annotation.stickyNotesAnnotationModule.createPageAccordion(pageNumber);
            commentsDivid = this.pdfViewer.annotation.stickyNotesAnnotationModule.
                createCommentControlPanel(null, pageNumber, annotationType, annotationSubType, false, isCloudShape, subject);
        }
        return commentsDivid;
    }

    private commentsAnnotationSelect(event: MouseEvent): void {
        const selectTarget: HTMLElement = event.currentTarget as HTMLElement;
        const element: HTMLElement = selectTarget;
        const isLocked: boolean = this.checkAnnotationSettings(element.id);
        this.isAnnotCommentClicked = true;
        const annotObj: PdfAnnotationBaseModel | IAnnotationItem = this.getAnnotationByName(element.id);
        const cmpAuthor: string = annotObj ? (annotObj.author || 'Guest') : 'Guest';
        const cmpType: string = element.getAttribute('name') || '';
        const cmpSubType: string = annotObj ? (annotObj.shapeAnnotationType === 'stamp' ? ((annotObj as IStampAnnotation).stampAnnotationType || '') : (annotObj.shapeAnnotationType || '')) : '';
        const cmpSubject: string = annotObj && annotObj.subject ? annotObj.subject : '';
        const cmpEffectiveAuthor: string = this.updatedAuthor(cmpType, cmpSubType, cmpAuthor, cmpSubject);
        const isAuthorMismatchSelect: boolean = !!annotObj && (cmpEffectiveAuthor !== cmpAuthor);
        // When the isLock is set to true, it comes and checks whether the allowedInteractions is select and set the isLock to false, In that case if enters the condition and makes the comment panel to editable mode. So, have removed the condition in openEditorElement, commentsDivClickEvent, openTextEditor,commentAnnotationSelect methods. (Task id: 835410)
        if (!isLocked && this.pdfViewer.readOnlySettings && !this.pdfViewer.readOnlySettings.annotations &&
            !this.pdfViewer.readOnlySettings.comments) {
            if (element.classList.contains('e-pv-comments-border')) {
                const commentsDiv: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-pv-comments-div');
                for (let j: number = 0; j < commentsDiv.length; j++) {
                    commentsDiv[parseInt(j.toString(), 10)].style.minHeight = 60 + 'px';
                }
                const clickedTarget: HTMLElement = event.target as HTMLElement;
                if (selectTarget.childElementCount === 1 && clickedTarget.closest('.e-pv-comment-textbox')) {
                    if ((selectTarget.childNodes[0] as HTMLElement).querySelector('.e-editable-inline')) {
                        (selectTarget.childNodes[0] as HTMLElement).style.minHeight = (selectTarget.childNodes[0] as HTMLElement).clientHeight + 'px';
                    }
                }
            }
            if ((event.target as HTMLElement).className === 'e-pv-more-icon e-pv-icon' || (event.target as HTMLElement).className === 'e-pv-more-options-button e-btn') {
                event.preventDefault();
                return null;
            }
            const pageNumber: number = parseInt(element.accessKey.split('_')[0], 10);
            if (!element.classList.contains('e-pv-comments-border')) {
                const previouslyActiveContainers: NodeListOf<Element> =
                    (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-pv-comments-border');
                previouslyActiveContainers.forEach((prevContainer: Element): void => {
                    if (prevContainer === element) {
                        return;
                    }
                    const prevCommentTextBox: HTMLElement | null =
                        prevContainer.querySelector('.e-pv-comment-textbox') as HTMLElement;
                    if (prevCommentTextBox) {
                        const prevEditorInstances: Object[] = (prevCommentTextBox as DomElements).ej2_instances;
                        if (prevEditorInstances && prevEditorInstances.length > 0) {
                            const prevEditor: InPlaceEditor = prevEditorInstances[0] as InPlaceEditor;
                            if (prevEditor.enableEditMode) {
                                prevEditor.save();
                            }
                        }
                        const previousCommentsDiv: HTMLElement | null = prevContainer.querySelector('.e-pv-comments-div') as HTMLElement;
                        if (previousCommentsDiv) {
                            previousCommentsDiv.style.minHeight = '0px';
                        }
                    }
                });
                const commentsContainer: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-pv-comments-border');
                if (commentsContainer) {
                    for (let j: number = 0; j < commentsContainer.length; j++) {
                        commentsContainer[parseInt(j.toString(), 10)].classList.remove('e-pv-comments-border');
                    }
                }
                const commentsDiv: HTMLElement = (this.pdfViewer.element as HTMLElement).querySelector('[id="' + element.id + '"]') as HTMLElement;
                if (commentsDiv) {
                    const moreButtons: NodeListOf<HTMLElement> = (this.pdfViewer.element as HTMLElement).querySelectorAll('.e-pv-more-options-button[style*="visibility: visible"]');
                    moreButtons.forEach((moreButton: HTMLElement) => moreButton.style.visibility = 'hidden');
                    if ((event.target as HTMLElement).className === 'e-editable-value-wrapper') {
                        ((event.target as HTMLElement).parentElement.parentElement.firstChild.lastChild as HTMLElement).style.visibility = 'visible';
                    } else if ((event.target as HTMLElement).className === 'e-pv-reply-title' || (event.target as HTMLElement).className === 'e-pv-comment-title') {
                        ((event.target as HTMLElement).parentElement.lastChild as HTMLElement).style.visibility = 'visible';
                    } else if ((event.target as HTMLElement).className === 'e-editable-value') {
                        ((event.target as HTMLElement).parentElement.parentElement.parentElement.firstChild.lastChild as HTMLElement).style.visibility = 'visible';
                    }
                    commentsDiv.classList.add('e-pv-comments-border');
                }
                const commentTextBox: NodeListOf<HTMLElement> = document.querySelectorAll('.e-pv-new-comments-div');
                for (let j: number = 0; j < commentTextBox.length; j++) {
                    commentTextBox[parseInt(j.toString(), 10)].style.display = 'none';
                }
                if (commentsDiv && this.pdfViewer.readOnlySettings && !this.pdfViewer.readOnlySettings.comments) {
                    const currentTextBox: HTMLElement = commentsDiv.querySelector('.e-pv-new-comments-div') as HTMLElement;
                    if (currentTextBox) {
                        currentTextBox.style.display = 'block';
                    }
                    if (isAuthorMismatchSelect) {
                        const existingReplyComposerM: HTMLElement =
                            (commentsDiv as HTMLElement).querySelector('.e-pv-new-comments-div') as HTMLElement;
                        if (!existingReplyComposerM) {
                            this.createCommentDiv(commentsDiv);
                        }
                    }
                }
                const textDiv: HTMLElement = element.lastChild as HTMLElement;
                this.isEditableElement = false;
                if (textDiv.querySelector('.e-editable-inline')) {
                    textDiv.style.display = 'block';
                    (textDiv.querySelector('.e-editable-inline') as HTMLElement).style.display = 'block';
                    for (let i: number = 0; i < element.childElementCount; i++) {
                        const activeElement: HTMLElement = element.childNodes[parseInt(i.toString(), 10)] as HTMLElement;
                        const textElement: HTMLElement = activeElement.querySelector('.e-editable-inline') as HTMLElement;
                        if (textElement) {
                            if (textElement.style.display === '') {
                                if (textDiv.classList.contains('e-pv-new-comments-div')) {
                                    this.isEditableElement = true;
                                    textDiv.style.display = 'none';
                                    (textDiv.querySelector('.e-editable-inline') as HTMLElement).style.display = 'none';
                                }
                            }
                        }
                    }
                }
                this.isSetAnnotationType = false;
                if (selectTarget.childElementCount === 1 && this.pdfViewer.readOnlySettings &&
                    !this.pdfViewer.readOnlySettings.comments) {
                    const activeEditorElement: HTMLElement = selectTarget.childNodes[0].childNodes[1] as HTMLElement;
                    const activeEditor: InPlaceEditor = (activeEditorElement as DomElements).ej2_instances[0] as InPlaceEditor;
                    activeEditor.enableEditMode = true;
                    activeEditor.dataBind();
                    requestAnimationFrame((): void => {
                        if (activeEditor && activeEditor.enableEditMode === false) {
                            activeEditor.enableEditMode = true;
                            activeEditor.dataBind();
                        }
                    });
                }
            } else {
                this.isSetAnnotationType = true;
            }
            if (!this.isSetAnnotationType) {
                let annotType: string = element.getAttribute('name');
                if (annotType === 'null' || annotType === 'Ink') {
                    annotType = 'ink';
                }
                this.isCommentsSelected = false;
                this.setAnnotationType(element.id, annotType, pageNumber);
                if (!this.isCommentsSelected) {
                    this.selectAnnotationObj = { id: element.id, annotType: annotType, pageNumber: pageNumber };
                }
                if (this.pdfViewer.navigation) {
                    this.pdfViewer.navigationModule.goToPage(pageNumber);
                }
            }
        }
        else{
            const pageNumber: number = parseInt(element.accessKey.split('_')[0], 10);
            if (this.pdfViewer.navigation) {
                this.pdfViewer.navigationModule.goToPage(pageNumber);
            }
            let annotType: string = element.getAttribute('name');
            if (annotType === 'null' || annotType === 'Ink') {
                annotType = 'ink';
            }
            this.isCommentsSelected = false;
            this.setAnnotationType(element.id, annotType, pageNumber);
            if (!this.isCommentsSelected) {
                this.selectAnnotationObj = { id: element.id, annotType: annotType, pageNumber: pageNumber };
            }
        }
        this.isSetAnnotationType = false;
    }

    private findAnnotationObject(id: string): IAnnotationItem | PdfAnnotationBaseModel | AnnotationsInternal {
        if (this.pdfViewer.annotationModule.textMarkupAnnotationModule &&
             this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation) {
            return this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation;
        } else if (this.pdfViewer.selectedItems.annotations[0]) {
            return this.pdfViewer.selectedItems.annotations[0];
        }
        let annotationCollection: IAnnotationItem[] = this.pdfViewer.annotations;
        if (annotationCollection) {
            for (let i: number = 0; i < annotationCollection.length; i++) {
                if (annotationCollection[parseInt(i.toString(), 10)].annotationId &&
                 (annotationCollection[parseInt(i.toString(), 10)].annotationId === id)) {
                    if (annotationCollection[parseInt(i.toString(), 10)].shapeAnnotationType === 'textMarkup') {
                        return annotationCollection[parseInt(i.toString(), 10)];
                    } else {
                        annotationCollection = this.pdfViewer.annotationObjects as IAnnotationItem[];
                        for (let j: number = 0; j < annotationCollection.length; j++) {
                            if (annotationCollection[parseInt(j.toString(), 10)].annotName &&
                             (annotationCollection[parseInt(j.toString(), 10)].annotName === id)) {
                                return annotationCollection[parseInt(j.toString(), 10)];
                            }
                        }
                    }
                }
            }
        }
        return null;
    }

    private checkAnnotationSettings(annotId: string): boolean {
        const annotationCollection: IAnnotationItem[] = this.pdfViewer.annotations;
        if (annotationCollection) {
            const annot: IAnnotationItem =
            annotationCollection.find((annotation: IAnnotationItem) => annotation.annotationId === annotId);
            if (annot && annot.annotationSettings && annot.annotationSettings.isLock) {
                const getType: string = this.pdfViewer.annotation.measureAnnotationModule.getMeasureType(annot as IMeasureShapeAnnotation);
                if (!annot.isCommentLock && annot.comments.length === 0 && (isNullOrUndefined(annot.note) || annot.note === '') && annot.shapeAnnotationType !== 'FreeText')
                {return true; }
                else if ((!isNullOrUndefined(annot.comments) && annot.comments.length > 0 &&
                 annot.comments[0].isLock) || annot.isCommentLock) {
                    return true;
                }
                else if (annot.shapeAnnotationType === 'FreeText' && (annot as IFreeTextAnnotation).dynamicText !== '') {
                    return true;
                }
                else if (getType === 'Perimeter' || getType === 'Area' || getType === 'Radius' || getType === 'Volume' || getType === 'Distance') {
                    return true;
                }
                else {
                    return false;
                }
            } else {
                return false;
            }
        } else {
            return false;
        }
    }

    private updateCommentsContainerWidth(): void {
        const accordionContainer: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContentContainer');
        const commentsContentContainer: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_commentscontentcontainer');
        accordionContainer.style.width = commentsContentContainer.clientWidth + 'px';
    }

    /**
     * @param {number} pageIndex - It describes about the page index
     * @private
     * @returns {void}
     */
    public selectCommentsAnnotation(pageIndex: number): void {
        if (this.selectAnnotationObj && !this.isCommentsSelected) {
            if ((this.selectAnnotationObj.pageNumber - 1) === pageIndex) {
                this.isAnnotCommentClicked = true;
                this.setAnnotationType(this.selectAnnotationObj.id, this.selectAnnotationObj.annotType,
                                       this.selectAnnotationObj.pageNumber);
                this.selectAnnotationObj = null;
                this.isCommentsSelected = true;
            }
        }
    }

    private setAnnotationType(id: string, type: string, pageNumber: number): void {
        let typeString: string = (type === 'measure') ? 'shape_measure' : type;
        if (typeString === 'freeText') {
            typeString = 'freetext';
        } else if (typeString === 'customStamp') {
            typeString = 'stamp';
        }
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_' + typeString);
        if (storeObject) {
            const annotation: IAnnotationItem = this.pdfViewer.selectedItems.annotations[0] as IAnnotationItem;
            let storeCommentObject: IPageAnnotations[] = JSON.parse(JSON.stringify(storeObject)) as IPageAnnotations[];
            const index: number = this.pdfViewer.annotationModule.
                getPageCollection(storeCommentObject, (pageNumber - 1));
            if (index != null && storeCommentObject[parseInt(index.toString(), 10)]) {
                const pageCollections: IStoredAnnotation[] =
                    storeCommentObject[parseInt(index.toString(), 10)].annotations as IStoredAnnotation[];
                for (let i: number = 0; i < pageCollections.length; i++) {
                    const currentSelector: AnnotationSelectorSettingsModel =
                     pageCollections[parseInt(i.toString(), 10)].annotationSelectorSettings;
                    if (pageCollections[parseInt(i.toString(), 10)].annotName === id) {
                        if (annotation) {
                            this.pdfViewer.annotation.triggerAnnotationUnselectEvent();
                            this.pdfViewer.annotation.triggerSignatureUnselectEvent();
                        }
                        this.pdfViewer.clearSelection(pageNumber - 1);
                        if (type === 'textMarkup') {
                            if (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.annotations) {
                                return;
                            }
                            this.pdfViewer.annotationModule.textMarkupAnnotationModule.
                                clearCurrentAnnotationSelection(pageNumber - 1, true);
                            const canvasId: string = annotation && (annotation as ITextMarkupAnnotation).textMarkupAnnotationType === 'Highlight' ?
                                '_blendAnnotationsIntoCanvas_' : '_annotationCanvas_';
                            const canvas: HTMLElement = this.pdfViewerBase.getElement(canvasId + (pageNumber - 1));
                            this.pdfViewer.annotationModule.textMarkupAnnotationModule.
                                selectAnnotation(pageCollections[parseInt(i.toString(), 10)] as IAnnotationItem, canvas,
                                                 (pageNumber - 1));
                            this.pdfViewer.annotation.textMarkupAnnotationModule.currentTextMarkupAnnotation =
                             pageCollections[parseInt(i.toString(), 10)] as AnnotationsInternal;
                            this.pdfViewer.annotation.textMarkupAnnotationModule.selectTextMarkupCurrentPage = pageNumber - 1;
                            const currentAnnot: IStoredAnnotation =
                                this.pdfViewer.annotation.textMarkupAnnotationModule.currentTextMarkupAnnotation as IStoredAnnotation;
                            let isLock: boolean = false;
                            let canPropertyChange: boolean = false;
                            let canDelete: boolean = false;
                            if (!isNullOrUndefined(currentAnnot) && currentAnnot.annotationSettings &&
                                currentAnnot.annotationSettings.isLock) {
                                isLock = currentAnnot.annotationSettings.isLock;
                                if (!isNullOrUndefined(this.pdfViewer.annotationModule)) {
                                    canPropertyChange = this.pdfViewer.annotationModule.checkAllowedInteractions('PropertyChange', currentAnnot);
                                    canDelete = this.pdfViewer.annotationModule.checkAllowedInteractions('Delete', currentAnnot);
                                }
                            }
                            const isAnnotationReadOnly: boolean = !!(this.pdfViewer.readOnlySettings &&
                                this.pdfViewer.readOnlySettings.annotations);
                            if (!isAnnotationReadOnly && (!isLock || (isLock && canPropertyChange))) {
                                this.pdfViewer.annotation.textMarkupAnnotationModule.enableAnnotationPropertiesTool(true);
                            }
                            if (!isAnnotationReadOnly && isLock && canDelete && !isNullOrUndefined(this.pdfViewer.toolbar) &&
                                !isNullOrUndefined(this.pdfViewer.toolbar.annotationToolbarModule)) {
                                this.pdfViewer.toolbar.annotationToolbarModule.selectAnnotationDeleteItem(true);
                            }
                            if (!isAnnotationReadOnly && this.pdfViewer.toolbarModule && this.pdfViewer.enableAnnotationToolbar) {
                                this.pdfViewer.toolbarModule.annotationToolbarModule.isToolbarHidden = true;
                                this.pdfViewer.toolbarModule.annotationToolbarModule.
                                    showAnnotationToolbar(this.pdfViewer.toolbarModule.annotationItem);
                            }
                        } else if (type === 'stamp' || type === 'customStamp') {
                            this.pdfViewer.select([pageCollections[parseInt(i.toString(), 10)].randomId], currentSelector);
                            this.pdfViewer.annotation.onAnnotationMouseDown();
                        } else if (type === 'sticky') {
                            this.pdfViewer.select([pageCollections[parseInt(i.toString(), 10)].annotName], currentSelector);
                            this.pdfViewer.annotation.onAnnotationMouseDown();
                        } else if (type === 'ink') {
                            this.pdfViewer.select([pageCollections[parseInt(i.toString(), 10)].id], currentSelector);
                            this.pdfViewer.annotation.onAnnotationMouseDown();
                        } else {
                            this.pdfViewer.select([pageCollections[parseInt(i.toString(), 10)].id], currentSelector);
                            this.pdfViewer.annotation.onAnnotationMouseDown();
                        }
                        if (type === 'textMarkup') {
                            if (pageCollections[parseInt(i.toString(), 10)].rect || pageCollections[parseInt(i.toString(), 10)].bounds) {
                                let scrollValue: number = this.pdfViewerBase.pageSize[pageNumber - 1].top *
                                 this.pdfViewerBase.getZoomFactor() + (this.pdfViewer.annotationModule.
                                    getAnnotationTop(pageCollections[parseInt(i.toString(), 10)]) * this.pdfViewerBase.getZoomFactor());
                                const currentAnnotation: IStoredAnnotation = pageCollections[parseInt(i.toString(), 10)];
                                const zoomFactor: number = this.pdfViewerBase.getZoomFactor();
                                if (zoomFactor >= 2) {
                                    const boundingBox: IRect & { top?: number; left?: number } =
                                        this.pdfViewer.annotationModule.getTextMarkupBounds(currentAnnotation) as
                                        IRect & { top?: number; left?: number };
                                    if (boundingBox) {
                                        scrollValue = this.pdfViewerBase.pageSize[pageNumber - 1].top *
                                            zoomFactor + (boundingBox.top * zoomFactor);
                                    }
                                }
                                if (scrollValue) {
                                    const scroll: string = (scrollValue - 20).toString();
                                    this.pdfViewerBase.viewerContainer.scrollTop = parseInt(scroll, 10);
                                    // A stored text markup annotation keeps its bounds as a list of server rectangles.
                                    const storedTextMarkup: IAnnotationItem & { bounds?: IAnnotationBoundsContract[] } =
                                        storeCommentObject[parseInt(index.toString(), 10)].annotations[parseInt(i.toString(), 10)];
                                    const storedBounds: IAnnotationBoundsContract[] = storedTextMarkup.bounds;
                                    this.pdfViewerBase.viewerContainer.scrollLeft =
                                        (storedBounds[0].Left * this.pdfViewerBase.getZoomFactor()) - 20;
                                }
                            }
                        } else {
                            let top: number = pageCollections[parseInt(i.toString(), 10)].bounds.top;
                            let scrollLeft: number = ((pageCollections[parseInt(i.toString(), 10)].bounds as AnnotBoundsRect).left *
                            this.pdfViewerBase.getZoomFactor()) - 20;
                            if (type === 'ink') {
                                top = pageCollections[parseInt(i.toString(), 10)].bounds.y;
                                scrollLeft = ((pageCollections[parseInt(i.toString(), 10)].bounds as IRect).x *
                                this.pdfViewerBase.getZoomFactor()) - 20;
                            }
                            const scrollValue: number = this.pdfViewerBase.pageSize[pageNumber - 1].top *
                             this.pdfViewerBase.getZoomFactor() + ((top) * this.pdfViewerBase.getZoomFactor());

                            const scroll: string = (scrollValue - 20).toString();
                            this.pdfViewerBase.viewerContainer.scrollTop = parseInt(scroll, 10);
                            this.pdfViewerBase.viewerContainer.scrollLeft = scrollLeft;
                        }
                        this.isCommentsSelected = true;
                    }
                }
            }
            storeCommentObject = null;
        }
    }

    private modifyTextProperty(text: string, previousValue?: string, annotationName?: string, author?: string): void {
        let currentAnnotation: IStoredAnnotation;
        const module: { currentTextMarkupAnnotation?: IStoredAnnotation } =
            this.pdfViewer.annotationModule.textMarkupAnnotationModule as { currentTextMarkupAnnotation?: IStoredAnnotation };
        if (module && module.currentTextMarkupAnnotation) {
            currentAnnotation =
                this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation as IStoredAnnotation;
        }
        if (currentAnnotation) {
            if (currentAnnotation.annotName !== annotationName) {
                currentAnnotation = this.pdfViewer.selectedItems.annotations[0] as IStoredAnnotation;
            }
        } else {
            currentAnnotation = this.pdfViewer.selectedItems.annotations[0] as IStoredAnnotation;
        }
        if (isNullOrUndefined(currentAnnotation) && annotationName || (!isNullOrUndefined(currentAnnotation) &&
         currentAnnotation.annotName !== annotationName)) {
            currentAnnotation = this.pdfViewer.annotations.filter(function (annot: IAnnotationItem): boolean
            { return annot.annotationId === annotationName; })[0];
        }
        if (annotationName && (currentAnnotation.annotName !== annotationName)) {
            for (let i: number = 0; i < this.pdfViewer.annotationObjects.length; i++) {
                if (annotationName === this.pdfViewer.annotationObjects[parseInt(i.toString(), 10)].annotName) {
                    currentAnnotation = this.pdfViewer.annotationObjects[parseInt(i.toString(), 10)] as IStoredAnnotation;
                    break;
                }
            }
        }
        if (currentAnnotation) {
            currentAnnotation.annotName = !isNullOrUndefined(currentAnnotation.annotName) ?
                currentAnnotation.annotName : currentAnnotation.annotationId;
            const commentsDiv: HTMLElement = document.getElementById(currentAnnotation.annotName);
            if (commentsDiv) {
                let pageNumber: number;
                if (commentsDiv.accessKey.split('_')[0]) {
                    pageNumber = parseInt(commentsDiv.accessKey.split('_')[0], 10);
                } else {
                    pageNumber = this.pdfViewerBase.currentPageNumber;
                }
                const type: string = commentsDiv.getAttribute('name');
                const pageIndex: number = pageNumber - 1;
                let pageAnnotations: IAnnotationItem[];
                let isMeasure: boolean = false;
                if (currentAnnotation.shapeAnnotationType === 'FreeText' || (this.pdfViewer.enableShapeLabel && (type === 'shape' || type === 'shape_measure'))) {
                    let isTextAdded: boolean = false;
                    if (annotationName) {
                        if (currentAnnotation.annotName !== annotationName) {
                            this.pdfViewer.annotation.modifyDynamicTextValue(text, annotationName, previousValue);
                            isTextAdded = true;
                        }
                    }
                    if (!isTextAdded) {
                        if (currentAnnotation.shapeAnnotationType === 'FreeText') {
                            if (currentAnnotation.dynamicText !== text) {
                                this.textFromCommentPanel = true;
                                currentAnnotation.author = author;
                                this.pdfViewer.annotation.modifyDynamicTextValue(text, currentAnnotation.annotName, previousValue);
                            }
                            currentAnnotation.dynamicText = text;
                        } else {
                            this.pdfViewer.annotation.modifyDynamicTextValue(text, currentAnnotation.annotName, previousValue);
                            currentAnnotation.labelContent = text;
                            currentAnnotation.notes = text;
                        }
                        this.pdfViewer.nodePropertyChange(currentAnnotation as PdfAnnotationBaseModel, {});
                    }
                }
                if (currentAnnotation.measureType && currentAnnotation.measureType !== '') {
                    pageAnnotations = this.getAnnotations(pageIndex, null, 'shape_measure');
                    isMeasure = true;
                } else {
                    pageAnnotations = this.getAnnotations(pageIndex, null, currentAnnotation.shapeAnnotationType);
                }
                if (pageAnnotations !== null && currentAnnotation.shapeAnnotationType !== 'FreeText') {
                    for (let i: number = 0; i < pageAnnotations.length; i++) {
                        if (pageAnnotations[parseInt(i.toString(), 10)].annotName === currentAnnotation.annotName) {
                            const clonedObject: Object = cloneObject(pageAnnotations[parseInt(i.toString(), 10)]) as Object;
                            if (!isNullOrUndefined(text) && text !== '' || (!isNullOrUndefined(text) && text === '' &&
                                previousValue !== '')) {
                                if (pageAnnotations[parseInt(i.toString(), 10)].note !== text) {
                                    this.pdfViewer.annotation.addAction(pageIndex, i, pageAnnotations[parseInt(i.toString(), 10)], 'Text Property Added', '', clonedObject, pageAnnotations[parseInt(i.toString(), 10)]);
                                    currentAnnotation = pageAnnotations[parseInt(i.toString(), 10)];
                                    currentAnnotation.note = text;
                                    currentAnnotation.author = author;
                                    if (currentAnnotation.enableShapeLabel) {
                                        currentAnnotation.labelContent = text;
                                    }
                                    currentAnnotation.modifiedDate = this.getDateAndTime();
                                    const nameTableEntry: IStoredAnnotation = this.getAnnotationFromNameTable(currentAnnotation.annotName);
                                    if (nameTableEntry) {
                                        nameTableEntry.note = text;
                                        nameTableEntry.notes = text;
                                    }
                                    if (!isMeasure) {
                                        this.updateUndoRedoCollections(currentAnnotation, pageIndex);
                                    } else {
                                        this.updateUndoRedoCollections(currentAnnotation, pageIndex, 'shape_measure');
                                    }
                                    if (!previousValue || previousValue === '') {
                                        this.pdfViewer.fireCommentAdd(currentAnnotation.annotName, currentAnnotation.note,
                                                                      currentAnnotation);
                                    } else {
                                        this.pdfViewer.fireCommentEdit(currentAnnotation.annotName, currentAnnotation.note,
                                                                       currentAnnotation);
                                    }
                                    this.pdfViewer.annotation.triggerAnnotationPropChange(
                                        currentAnnotation as PdfAnnotationBaseModel, false, false, false, false);
                                    return;
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    /**
     * @param {Date} date - It describes about the date
     * @private
     * @returns {string} - string
     */
    public getDateAndTime(date?: Date | string): string {
        if (!date) {
            date = new Date();
        }
        if (this.pdfViewer.locale !== 'en-US') {
            this.globalize = new Internationalization('en-US');
        }
        else {
            this.globalize = new Internationalization();
        }
        const dateOptions: object = { format: 'M/d/yyyy h:mm:ss a', type: 'dateTime'};
        const dateTime: string = this.globalize.formatDate(new Date(date), dateOptions);
        return dateTime;
    }

    /**
     * @param {any} date - It describes about the date
     * @deprecated - This API is obsolete. Use `getDateTimeFormat` instead.
     * @returns {string} - string
     */
    public getDateAndTimeFormat(date?: any): string {
        if (!date) {
            date = new Date();
        }
        this.globalize = new Internationalization();
        if (!this.pdfViewer.dateTimeFormat || !/[yMdHhmsaE/\-:\s]+/.test(this.pdfViewer.dateTimeFormat)) {
            const dateOptions: object = { format: 'M/d/yyyy h:mm:ss a', type: 'dateTime' };
            const dateTime: string = this.globalize.formatDate(new Date(date), dateOptions);
            return this.getLocalizedModifiedDate(dateTime);
        }
        if (this.pdfViewer.dateTimeFormat === 'M/d/yyyy h:mm:ss a' &&
            (this.pdfViewer.locale !== 'en-US' && this.pdfViewer.locale !== 'en')) {
            const dateFormat: string = this.globalize.getDatePattern({
                skeleton: 'medium',
                type: 'date'
            });
            const timeFormat: string = this.globalize.getDatePattern({
                skeleton: 'medium',
                type: 'time'
            });
            const dateOptions: object = { format: dateFormat, type: 'date' };
            const timeOptions: object = { format: timeFormat, type: 'time' };
            const convertedDate: string = this.globalize.formatDate(new Date(date), dateOptions);
            const convertedTime: string = this.globalize.formatDate(new Date(date), timeOptions);
            return this.getLocalizedModifiedDate(convertedDate + ' ' + convertedTime);
        }
        else {
            const dateOptions: object = { format: this.pdfViewer.dateTimeFormat, type: 'dateTime' };
            const dateTime: string = this.globalize.formatDate(new Date(date), dateOptions);
            return this.getLocalizedModifiedDate(dateTime);
        }
    }

    /**
     * Converts the AM or PM indicator in the modified date to its localized value.
     *
     * @param {string} modifiedDate - Specifies the modified date to be localized.
     * @private
     * @returns {string} - Returns the modified date with the localized AM or PM indicator.
     */
    public getLocalizedModifiedDate(modifiedDate: string): string {
        if (!isNullOrUndefined(modifiedDate) && modifiedDate.indexOf('AM') !== -1) {
            return modifiedDate.replace('AM', this.pdfViewer.localeObj.getConstant('AM'));
        }
        if (!isNullOrUndefined(modifiedDate) && modifiedDate.indexOf('PM') !== -1) {
            return modifiedDate.replace('PM', this.pdfViewer.localeObj.getConstant('PM'));
        }
        return modifiedDate;
    }

    /**
     * Formats the specified date and time value into a string representation.
     *
     * @param {Date | string} date - The date value to be formatted. The current date is used when it is omitted.
     * @returns {string} Returns the formatted date and time string.
     */
    public getDateTimeFormat(date?: Date | string): string {
        if (!date) {
            date = new Date();
        }
        this.globalize = new Internationalization();
        if (!this.pdfViewer.dateTimeFormat || !/[yMdHhmsaE/\-:\s]+/.test(this.pdfViewer.dateTimeFormat)) {
            const dateOptions: object = { format: 'M/d/yyyy h:mm:ss a', type: 'dateTime' };
            const dateTime: string = this.globalize.formatDate(new Date(date), dateOptions);
            return this.getLocalizedModifiedDate(dateTime);
        }
        if (this.pdfViewer.dateTimeFormat === 'M/d/yyyy h:mm:ss a' &&
            (this.pdfViewer.locale !== 'en-US' && this.pdfViewer.locale !== 'en')) {
            const dateFormat: string = this.globalize.getDatePattern({
                skeleton: 'medium',
                type: 'date'
            });
            const timeFormat: string = this.globalize.getDatePattern({
                skeleton: 'medium',
                type: 'time'
            });
            const dateOptions: object = { format: dateFormat, type: 'date' };
            const timeOptions: object = { format: timeFormat, type: 'time' };
            const convertedDate: string = this.globalize.formatDate(new Date(date), dateOptions);
            const convertedTime: string = this.globalize.formatDate(new Date(date), timeOptions);
            return this.getLocalizedModifiedDate(convertedDate + ' ' + convertedTime);
        }
        else {
            const dateOptions: object = { format: this.pdfViewer.dateTimeFormat, type: 'dateTime' };
            const dateTime: string = this.globalize.formatDate(new Date(date), dateOptions);
            return this.getLocalizedModifiedDate(dateTime);
        }
    }

    private modifyCommentsProperty(text: string, annotName: string, parentElement: string, previousValue?: string,
                                   newAuthor?: string): void {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.annotations || this.pdfViewer.readOnlySettings.comments)) {
            const editorHost: HTMLElement = document.getElementById(annotName);
            const editor: HTMLElement = editorHost && editorHost.querySelector && editorHost.querySelector('.e-pv-comment-textbox');
            if (editor && (editor as DomElements).ej2_instances && (editor as DomElements).ej2_instances[0]) {
                ((editor as DomElements).ej2_instances[0] as ICommentEditor).enableEditMode = false;
                if (previousValue !== undefined) {
                    ((editor as DomElements).ej2_instances[0] as ICommentEditor).value = previousValue;
                }
            }
            return;
        }
        let currentAnnotation: IStoredAnnotation;
        if (this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation) {
            currentAnnotation =
                this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation as IStoredAnnotation;
        } else {
            currentAnnotation = this.pdfViewer.selectedItems.annotations[0] as IStoredAnnotation;
        }
        if (!currentAnnotation || (!isNullOrUndefined(currentAnnotation) && currentAnnotation.annotName !== parentElement)) {
            const annotationKeys: string[] = Object.keys(this.pdfViewer.nameTable);
            for (let i: number = 0; i < annotationKeys.length; i++) {
                const annotObject: IStoredAnnotation =
                    (this.pdfViewer.nameTable as { [key: string]: IStoredAnnotation })[annotationKeys[parseInt(i.toString(), 10)]];
                if (parentElement === annotObject.annotName){
                    currentAnnotation = annotObject;
                    break;
                }
            }
        }
        if (currentAnnotation) {
            const commentsDiv: HTMLElement = document.getElementById(currentAnnotation.annotName);
            const pageNumber: number = parseInt(commentsDiv.accessKey.split('_')[0], 10);
            const pageIndex: number = pageNumber - 1;
            let pageAnnotations: IAnnotationItem[];
            let isMeasure: boolean = false;
            const author: string = this.getAuthorName(currentAnnotation, commentsDiv);
            if ((currentAnnotation).measureType && (currentAnnotation).measureType !== '') {
                pageAnnotations = this.getAnnotations(pageIndex, null, 'shape_measure');
                isMeasure = true;
            } else {
                pageAnnotations = this.getAnnotations(pageIndex, null, currentAnnotation.shapeAnnotationType);
            }
            const existingNote: string = (currentAnnotation).notes
                || (currentAnnotation).note;
            if (pageAnnotations !== null) {
                for (let i: number = 0; i < pageAnnotations.length; i++) {
                    if (pageAnnotations[parseInt(i.toString(), 10)].annotName === currentAnnotation.annotName) {
                        currentAnnotation = pageAnnotations[parseInt(i.toString(), 10)];
                    }
                }
            }
            const clonedObject: Object = cloneObject(currentAnnotation) as Object;
            if (currentAnnotation.comments.length > 0) {
                let isComment: boolean = false;
                for (let j: number = 0; j < currentAnnotation.comments.length; j++) {
                    if (currentAnnotation.comments[parseInt(j.toString(), 10)].annotName === annotName) {
                        isComment = true;
                        currentAnnotation.comments[parseInt(j.toString(), 10)].note = text;
                        currentAnnotation.comments[parseInt(j.toString(), 10)].modifiedDate = this.getDateAndTime();
                        currentAnnotation.comments[parseInt(j.toString(), 10)].author = newAuthor;
                        if (currentAnnotation.status !== 'NewlyAdded') {
                            if (previousValue !== undefined) {
                                currentAnnotation.comments[parseInt(j.toString(), 10)].commentStatus = AnnotationStatus.ExistingModified;
                            }
                            else {
                                currentAnnotation.comments[parseInt(j.toString(), 10)].commentStatus = AnnotationStatus.NewlyAdded;
                            }
                        }
                        this.updateCommentInNameTable(parentElement, annotName, text, this.getDateAndTime(), newAuthor);
                    }
                }
                if (currentAnnotation.annotName === parentElement) {
                    const newArray: PdfComment = { annotName: annotName, parentId: parentElement, subject: currentAnnotation.subject, comments: [], author: author, note: text, shapeAnnotationType: '', state: '', stateModel: '', modifiedDate: this.getDateAndTime(), review: { state: '', stateModel: '', modifiedDate: this.getDateAndTime(), author: author }, isLock: false, commentStatus: null };
                    if (!isComment) {
                        currentAnnotation.comments[currentAnnotation.comments.length] = newArray;
                        if (currentAnnotation.status !== 'NewlyAdded') {
                            currentAnnotation.comments[currentAnnotation.comments.length - 1].commentStatus = AnnotationStatus.NewlyAdded;
                        }
                        this.addCommentToNameTable(parentElement, newArray);
                    }
                }
                if (!isNullOrUndefined(existingNote) && existingNote !== '') {
                    const targetProperty: string = currentAnnotation.note !== undefined ? 'note' : 'notes';
                    if (targetProperty === 'note' || targetProperty === 'notes') {
                        (currentAnnotation as { [key: string]: string })[`${targetProperty}`] = existingNote;
                        (clonedObject as { [key: string]: string })[`${targetProperty}`] = existingNote;
                    }
                }
            } else if (currentAnnotation.annotName === parentElement) {
                const newArray: PdfComment = { annotName: annotName, parentId: parentElement, subject: currentAnnotation.subject, comments: [], author: author, note: text, shapeAnnotationType: '', state: '', stateModel: '', modifiedDate: this.getDateAndTime(), review: { state: '', stateModel: '', modifiedDate: this.getDateAndTime(), author: author }, isLock: false, commentStatus: null  };
                currentAnnotation.comments[currentAnnotation.comments.length] = newArray;
                if (currentAnnotation.status !== 'NewlyAdded') {
                    currentAnnotation.comments[currentAnnotation.comments.length - 1].commentStatus = AnnotationStatus.NewlyAdded;
                }
                const annotationKeys: string[] = Object.keys(this.pdfViewer.nameTable);
                for (let i: number = 0; i < annotationKeys.length; i++) {
                    const annotObject: IStoredAnnotation =
                        (this.pdfViewer.nameTable as { [key: string]: IStoredAnnotation })[annotationKeys[parseInt(i.toString(), 10)]];
                    if (!isNullOrUndefined(annotObject) && parentElement === annotObject.annotName){
                        annotObject.comments[currentAnnotation.comments.length - 1] = newArray;
                        break;
                    }
                }
                this.addCommentToNameTable(parentElement, newArray);
                if (!isNullOrUndefined(existingNote) && existingNote !== '') {
                    const targetProperty: string = currentAnnotation.note !== undefined ? 'note' : 'notes';
                    if (targetProperty === 'note' || targetProperty === 'notes') {
                        (currentAnnotation as { [key: string]: string })[`${targetProperty}`] = existingNote;
                        (clonedObject as { [key: string]: string })[`${targetProperty}`] = existingNote;
                    }
                }
            }
            this.pdfViewer.annotation.addAction(pageIndex, null, currentAnnotation as PdfAnnotationBaseModel, 'Comments Property Added', '', clonedObject, currentAnnotation as PdfAnnotationBaseModel);
            if (!isMeasure) {
                this.updateUndoRedoCollections(currentAnnotation, pageIndex);
            } else {
                this.updateUndoRedoCollections(currentAnnotation, pageIndex, 'shape_measure');
            }
        }
        // Fire generic annotationPropertiesChange event for comment modifications
        this.pdfViewer.annotation.triggerAnnotationPropChange(currentAnnotation as PdfAnnotationBaseModel,
                                                              false, false, false, false);
        if (previousValue !== undefined) {
            this.pdfViewer.fireCommentEdit(annotName, text, currentAnnotation);
        } else {
            this.pdfViewer.fireCommentAdd(annotName, text, currentAnnotation);
        }
    }

    private getAnnotationFromNameTable(annotName: string): IStoredAnnotation {
        const table: { [key: string]: IStoredAnnotation } = this.pdfViewer.nameTable as { [key: string]: IStoredAnnotation };
        const keys: string[] = Object.keys(table);
        for (let i: number = 0; i < keys.length; i++) {
            const obj: IStoredAnnotation = table[keys[parseInt(i.toString(), 10)]];
            if (!isNullOrUndefined(obj) && obj.annotName === annotName) {
                return obj;
            }
        }
        return null;
    }

    private updateCommentInNameTable(parentAnnotName: string, childAnnotName: string,
                                     text: string, modifiedDate: string, author: string): boolean {
        const parent: IStoredAnnotation = this.getAnnotationFromNameTable(parentAnnotName);
        if (isNullOrUndefined(parent) || isNullOrUndefined(parent.comments)) {
            return false;
        }

        for (let i: number = 0; i < parent.comments.length; i++) {
            const c: PdfComment = parent.comments[parseInt(i.toString(), 10)];
            if (c && c.annotName === childAnnotName) {
                c.note = text;
                c.modifiedDate = modifiedDate;
                if (!isNullOrUndefined(author)) {
                    c.author = author;
                }
                return true;
            }
        }
        return false;
    }

    private addCommentToNameTable(parentAnnotName: string, comment: PdfComment): boolean {
        const parent: IStoredAnnotation = this.getAnnotationFromNameTable(parentAnnotName);
        if (isNullOrUndefined(parent)) {
            return false;
        }
        if (isNullOrUndefined(parent.comments)) {
            parent.comments = [];
        }
        parent.comments.push(comment);
        return true;
    }

    private modifyStatusProperty(text: string, statusElement: HTMLElement): void {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations)) {
            return;
        }
        let currentAnnotation: IStoredAnnotation;
        let commentsDiv: HTMLElement = null;
        let pageNumber: number;
        let pageIndex: number;
        let pageAnnotations: IAnnotationItem[];
        let isMeasure: boolean = false;
        let author: string = '';
        if (this.pdfViewer.annotation.textMarkupAnnotationModule.currentTextMarkupAnnotation) {
            currentAnnotation =
                this.pdfViewer.annotation.textMarkupAnnotationModule.currentTextMarkupAnnotation as IStoredAnnotation;
        } else {
            currentAnnotation = this.pdfViewer.selectedItems.annotations[0] as IStoredAnnotation;
        }
        if (currentAnnotation && currentAnnotation.annotName !== '') {
            commentsDiv = document.getElementById(currentAnnotation.annotName);
            pageNumber = parseInt(commentsDiv.accessKey.split('_')[0], 10);
            pageIndex = pageNumber - 1;
            author = commentsDiv.getAttribute('author');
        } else {
            let id: string = statusElement.id;
            const childNodes: NodeListOf<ChildNode> = statusElement.parentElement.childNodes;
            const replyCount: number = Array.from(childNodes)
                .filter((node: ChildNode) => (node as HTMLElement).classList.contains('e-pv-reply-div')).length;
            if (replyCount > 0 && statusElement.className.includes('e-pv-reply-div')) {
                id = (statusElement.parentElement.firstChild as HTMLElement).id;
            }
            let lastValue: string = id.split('_').pop();
            if (this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.actionCollection.length > 0) {
                const deleteCount: number = this.pdfViewer.annotationModule.actionCollection.filter((item: IActionElements) => item.action === 'Delete').length;
                lastValue = (parseFloat(lastValue) - deleteCount).toString();
            }
            currentAnnotation = this.pdfViewer.annotations[parseInt(lastValue, 10)];
            commentsDiv = document.getElementById(currentAnnotation.annotationId);
            pageNumber = parseInt(commentsDiv.accessKey.split('_')[0], 10);
            pageIndex = pageNumber - 1;
            author = commentsDiv.getAttribute('author');
        }
        if (currentAnnotation) {
            if ((currentAnnotation).measureType && (currentAnnotation).measureType !== '' || (!isNullOrUndefined((currentAnnotation).calibrate))) {
                pageAnnotations = this.getAnnotations(pageIndex, null, 'shape_measure');
                isMeasure = true;
            } else {
                pageAnnotations = this.getAnnotations(pageIndex, null, currentAnnotation.shapeAnnotationType);
            }
            if (pageAnnotations !== null) {
                for (let i: number = 0; i < pageAnnotations.length; i++) {
                    if (pageAnnotations[parseInt(i.toString(), 10)].annotName === (currentAnnotation.annotName ||
                        currentAnnotation.annotationId)) {
                        currentAnnotation = pageAnnotations[parseInt(i.toString(), 10)];
                    }
                }
            }
            const clonedObject: Object = cloneObject(currentAnnotation) as Object;
            if ((statusElement.parentElement.firstChild as HTMLElement).id === statusElement.id) {
                currentAnnotation.review = { state: text, stateModel: 'Review', author: author, modifiedDate: this.getDateAndTime(), annotationId: statusElement.id };
                currentAnnotation.state = text;
                currentAnnotation.stateModel = 'Review';
                this.pdfViewer.annotation.addAction(pageIndex, null, currentAnnotation as PdfAnnotationBaseModel, 'Status Property Added', '', clonedObject, currentAnnotation as PdfAnnotationBaseModel);
                this.pdfViewer.fireCommentStatusChanged(statusElement.id, currentAnnotation.note,
                                                        currentAnnotation,
                                                        (currentAnnotation as unknown as { state: CommentStatus }).state);
                this.pdfViewer.annotation.triggerAnnotationPropChange(currentAnnotation as PdfAnnotationBaseModel,
                                                                      false, false, false, false);
            } else {
                for (let j: number = 0; j < currentAnnotation.comments.length; j++) {
                    if (currentAnnotation.comments[parseInt(j.toString(), 10)].annotName === statusElement.id) {
                        const clonedObj: Object = cloneObject(currentAnnotation.comments[parseInt(j.toString(), 10)]) as Object;
                        currentAnnotation.comments[parseInt(j.toString(), 10)].state = text;
                        currentAnnotation.comments[parseInt(j.toString(), 10)].stateModel = 'Review';
                        currentAnnotation.comments[parseInt(j.toString(), 10)].review = { state: text, stateModel: 'Review', author: author, modifiedDate: this.getDateAndTime(), annotationId: statusElement.id };
                        this.pdfViewer.annotation.addAction(pageIndex, null,
                                                            currentAnnotation as PdfAnnotationBaseModel,
                                                            'Status Property Added', '', clonedObj,
                                                            currentAnnotation.comments[parseInt(j.toString(), 10)] as unknown as
                                                            IAnnotationItem);
                        if (!isNullOrUndefined(currentAnnotation.comments[parseInt(j.toString(), 10)].commentStatus)) {
                            if (currentAnnotation.comments[parseInt(j.toString(), 10)].commentStatus !== 'NewlyAdded') {
                                currentAnnotation.comments[parseInt(j.toString(), 10)].commentStatus = AnnotationStatus.ExistingModified;
                            }
                        }
                        else if (currentAnnotation.status !== 'NewlyAdded') {
                            currentAnnotation.comments[parseInt(j.toString(), 10)].commentStatus = AnnotationStatus.ExistingModified;
                        }
                        this.pdfViewer.fireCommentStatusChanged(currentAnnotation.comments[parseInt(j.toString(), 10)].annotName,
                                                                currentAnnotation.comments[parseInt(j.toString(), 10)].note,
                                                                currentAnnotation,
                                                                currentAnnotation.comments[parseInt(j.toString(), 10)].state as unknown as
                                                                CommentStatus);
                        this.pdfViewer.annotation.triggerAnnotationPropChange(currentAnnotation as PdfAnnotationBaseModel,
                                                                              false, false, false, false);
                    }
                }
            }
            if (!isMeasure) {
                this.updateUndoRedoCollections(currentAnnotation, pageIndex);
            } else {
                this.updateUndoRedoCollections(currentAnnotation, pageIndex, 'shape_measure');
            }
        }
    }

    /**
     * @param {HTMLElement} commentsElement - It describes about the comments element
     * @param {HTMLElement} replyElement - It describes about the reply element
     * @private
     * @returns {void}
     */
    public modifyCommentDeleteProperty(commentsElement: HTMLElement, replyElement: HTMLElement): void {
        if (this.pdfViewer.readOnlySettings && (this.pdfViewer.readOnlySettings.comments || this.pdfViewer.readOnlySettings.annotations)) {
            return;
        }
        const commentsParentElement: HTMLElement = document.getElementById(commentsElement.id);
        const annotationData: { annotation: IAnnotationItem; pageIndex: number } | null = this.getAnnotationById(commentsElement);
        if (commentsParentElement && annotationData) {
            const { annotation: currentAnnotation, pageIndex } = annotationData;
            // The clone keeps the shape of the annotation it is cloned from.
            let clonedAnnotation: IAnnotationItem;
            let clonedObject: Object;
            // Find the reply element's ID to match with annotName in comments array
            const replyElementId: string = replyElement.id;
            // Find the correct index in currentAnnotation.comments array by matching annotName
            let commentIndexInArray: number = -1;
            for (let j: number = 0; j < currentAnnotation.comments.length; j++) {
                if (currentAnnotation.comments[parseInt(j.toString(), 10)].annotName === replyElementId) {
                    commentIndexInArray = j;
                    break;
                }
            }
            // Only proceed if we found the comment in the array
            if (commentIndexInArray >= 0) {
                // eslint-disable-next-line security/detect-object-injection
                const comment: PdfComment = currentAnnotation.comments[commentIndexInArray];
                clonedAnnotation = cloneObject(currentAnnotation) as IAnnotationItem;
                clonedObject = cloneObject(comment);
                this.pdfViewer.fireCommentDelete(comment.annotName, comment.note, currentAnnotation);
                this.pdfViewer.annotation.triggerAnnotationPropChange(currentAnnotation as PdfAnnotationBaseModel,
                                                                      false, false, false, false);
                currentAnnotation.comments.splice(commentIndexInArray, 1);
                replyElement.remove();
                this.pdfViewer.annotation.addAction(
                    pageIndex,
                    null,
                    clonedAnnotation,
                    'Comments Reply Deleted',
                    '',
                    clonedObject,
                    currentAnnotation
                );
                this.updateUndoRedoCollections(currentAnnotation, pageIndex);
            }
        }
    }

    /**
     * @param {IAnnotationInput} annotation - It describes about the annotation
     * @private
     * @returns {void}
     */
    public updateOpacityValue(annotation: IAnnotationInput): void {
        const storedAnnotation: IStoredAnnotation = annotation as IStoredAnnotation;
        const pageAnnotations: IAnnotationItem[] =
        this.getAnnotations(storedAnnotation.pageIndex, null, storedAnnotation.shapeAnnotationType);
        this.pdfViewer.annotationModule.isFormFieldShape = false;
        const drawingAnnotation: PdfAnnotationBaseModel = annotation as PdfAnnotationBaseModel;
        // The cached PDF appearance image is a raster of the note as it was loaded and is drawn in place of
        // the note icon, so it cannot show the new opacity. Mark it stale so the icon (which carries the
        // opacity) is drawn. During undo/redo this applies the recorded snapshot value instead.
        this.pdfViewer.annotationModule.invalidateAppearanceImage(drawingAnnotation);
        if (pageAnnotations !== null) {
            for (let i: number = 0; i < pageAnnotations.length; i++) {
                if (pageAnnotations[parseInt(i.toString(), 10)].annotName === annotation.annotName) {
                    pageAnnotations[parseInt(i.toString(), 10)].opacity = annotation.opacity;
                    if (drawingAnnotation.hasPdfAppearance || drawingAnnotation.templateAppearanceImage) {
                        // Keep the stored copy (used by print, download and export) in step with the drawing object.
                        pageAnnotations[parseInt(i.toString(), 10)].isAppearanceStale = drawingAnnotation.isAppearanceStale;
                    }
                    this.updateUndoRedoCollections(pageAnnotations[parseInt(i.toString(), 10)],
                                                   (annotation as { pageIndex: number }).pageIndex);
                }
            }
        }
    }

    /**
     * Narrows the stored (serialized) view of an annotation back to the
     * annotation instance the undo / redo action was invoked with.
     *
     * The stored view is a structural description of the same object - the
     * action mutates the annotation in place and the stored view only names
     * the members that the action reads - so the instance that is narrowed
     * back is the one that was passed in.
     * @hidden
     * @param {IStoredAnnotation} annotation - The stored view of the annotation.
     * @returns {T} - The annotation instance the action was invoked with.
     */
    private asUndoRedoAnnotation<T extends IAnnotationInput>(annotation: IStoredAnnotation): T {
        return annotation as T;
    }

    /**
     * Restores the annotation that the undo / redo action operates on.
     *
     * The action is applied to the very annotation instance that was handed
     * in - the function only reads from it and writes the restored state back
     * onto it - so the instance that is returned is the same one, of the same
     * runtime shape, as the argument.
     * @param {IAnnotationInput} annotation - It describes about the annotation
     * @param {string} isAction - It describes about the isAction
     * @param {IAnnotationInput} undoAnnotation - It describes about the undo annotation
     * @private
     * @returns {IAnnotationInput} - the annotation the action was applied to
     */
    public undoAction<T extends IAnnotationInput>(annotation: T, isAction: string, undoAnnotation?: IAnnotationInput): T {
        let storedAnnotation: IStoredAnnotation = annotation as IStoredAnnotation;
        // falls through to the shared return below when the action is not handled
        if (isAction === 'Text Property Added') {
            if (storedAnnotation) {
                const commentsMainDiv: HTMLElement = document.getElementById(storedAnnotation.annotName);
                if (commentsMainDiv && commentsMainDiv.firstChild && commentsMainDiv.firstChild.firstChild &&
                    commentsMainDiv.firstChild.firstChild.nextSibling &&
                    (commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances) {
                    const pageNumber: number = parseInt(commentsMainDiv.accessKey.split('_')[0], 10);
                    const pageIndex: number = pageNumber - 1;
                    const clonedAnnotationObject: IStoredAnnotation = cloneObject(storedAnnotation) as IStoredAnnotation;
                    ((commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances[0] as InPlaceEditor).value =
                        (undoAnnotation as IStoredAnnotation).note;
                    ((commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances[0] as InPlaceEditor).dataBind();
                    const value: string = (undoAnnotation as IStoredAnnotation).note;
                    (storedAnnotation as IStoredAnnotation).note = value;
                    if (commentsMainDiv.childElementCount === 2) {
                        (commentsMainDiv.lastChild as HTMLElement).style.display = 'block';
                    }
                    this.updateUndoRedoCollections(storedAnnotation as IStoredAnnotation, pageIndex);
                    return this.asUndoRedoAnnotation<T>(clonedAnnotationObject);
                }
            }
        } else if (isAction === 'Comments Property Added') {
            if (storedAnnotation.comments.length > 0) {
                const commentsDiv: HTMLElement = document.getElementById(storedAnnotation.annotName);
                let pageIndex: number = this.pdfViewerBase.currentPageNumber - 1;
                if (commentsDiv) {
                    const pageNumber: number = parseInt(commentsDiv.accessKey.split('_')[0], 10);
                    pageIndex = pageNumber - 1;
                }
                const clonedAnnotationObject: IStoredAnnotation = cloneObject(storedAnnotation) as IStoredAnnotation;
                const comment: PdfComment = storedAnnotation.comments[storedAnnotation.comments.length - 1];
                const removeDiv: HTMLElement = document.getElementById(comment.annotName);
                if (removeDiv) {
                    removeDiv.remove();
                }
                storedAnnotation = undoAnnotation as IStoredAnnotation;
                this.updateUndoRedoCollections(storedAnnotation as IStoredAnnotation, pageIndex);
                return this.asUndoRedoAnnotation<T>(clonedAnnotationObject);
            }
        } else if (isAction === 'Status Property Added') {
            if (storedAnnotation) {
                const commentsDiv: HTMLElement = document.getElementById(storedAnnotation.annotName);
                let pageIndex: number = this.pdfViewerBase.currentPageNumber - 1;
                if (commentsDiv) {
                    const pageNumber: number = parseInt(commentsDiv.accessKey.split('_')[0], 10);
                    pageIndex = pageNumber - 1;
                }
                const clonedAnnotationObject: IStoredAnnotation = cloneObject(storedAnnotation) as IStoredAnnotation;
                if (storedAnnotation.annotName === (undoAnnotation).annotName) {
                    (storedAnnotation as IStoredAnnotation).review = (undoAnnotation).review;
                    (storedAnnotation as IStoredAnnotation).state = (undoAnnotation as IStoredAnnotation).state;
                    (storedAnnotation as IStoredAnnotation).stateModel = (undoAnnotation as IStoredAnnotation).stateModel;
                    this.pdfViewer.annotation.redoCommentsElement.push(storedAnnotation as IPopupAnnotation);
                } else {
                    for (let j: number = 0; j < storedAnnotation.comments.length; j++) {
                        if (storedAnnotation.comments[parseInt(j.toString(), 10)].annotName ===
                            (undoAnnotation).annotName) {
                            storedAnnotation.comments[parseInt(j.toString(), 10)].state =
                                (undoAnnotation as IStoredAnnotation).state;
                            storedAnnotation.comments[parseInt(j.toString(), 10)].stateModel =
                                (undoAnnotation as IStoredAnnotation).stateModel;
                            storedAnnotation.comments[parseInt(j.toString(), 10)].review =
                                (undoAnnotation).review;
                            this.pdfViewer.annotation.redoCommentsElement.push(
                                storedAnnotation.comments[parseInt(j.toString(), 10)] as unknown as IPopupAnnotation);
                            break;
                        }
                    }
                }
                const activeDiv: HTMLElement = document.getElementById((undoAnnotation).annotName);
                if (activeDiv && activeDiv.lastChild && (activeDiv.lastChild as HTMLElement).id === this.pdfViewer.element.id + 'status' + '_container') {
                    activeDiv.lastChild.remove();
                } else if (activeDiv && activeDiv.firstChild && activeDiv.firstChild.lastChild &&
                    (activeDiv.firstChild.lastChild as HTMLElement).id === this.pdfViewer.element.id + 'status' + '_container') {
                    activeDiv.firstChild.lastChild.remove();
                }
                const undoStored: IStoredAnnotation = undoAnnotation as IStoredAnnotation;
                const stateValue: string = undoStored.state || (undoStored.review && undoStored.review.state) || null;
                if (stateValue && stateValue !== 'None' && activeDiv) {
                    const statusContainer: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_container', className: 'e-pv-status-container' });
                    const statusDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_div', className: 'e-pv-status-div' });
                    const statusSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + 'status' + '_icon' });
                    statusDiv.appendChild(statusSpan);
                    statusContainer.appendChild(statusDiv);
                    if (storedAnnotation.annotName === (undoAnnotation).annotName) {
                        const isReply: boolean = !!activeDiv.closest('.e-pv-reply, .e-pv-replies-container, .e-pv-reply-div, .e-pv-reply-item');
                        statusContainer.style.marginLeft = isReply ? '0px' : '22px';
                        this.updateStatusContainer(stateValue, statusSpan, statusDiv, statusContainer);
                        if (activeDiv.firstChild) {
                            activeDiv.firstChild.appendChild(statusContainer);
                        }
                    } else {
                        for (let i: number = 0; i < storedAnnotation.comments.length; i++) {
                            if (storedAnnotation.comments[parseInt(i.toString(), 10)].annotName === undoAnnotation.annotName) {
                                this.updateStatusContainer(stateValue, statusSpan, statusDiv, statusContainer);
                                const statusElement: HTMLElement =
                                    document.getElementById((undoAnnotation).annotName);
                                statusElement.appendChild(statusContainer);
                                break;
                            }
                        }
                    }
                }
                this.updateUndoRedoCollections(storedAnnotation, pageIndex);
                return this.asUndoRedoAnnotation<T>(clonedAnnotationObject);
            }
        } else if (isAction === 'Comments Reply Deleted') {
            const commentsDiv: HTMLElement = document.getElementById(storedAnnotation.annotName);
            if (commentsDiv) {
                const pageNumber: number = parseInt(commentsDiv.accessKey.split('_')[0], 10);
                const pageIndex: number = pageNumber - 1;
                this.renderComments(undoAnnotation as IStickyNotePayload, commentsDiv, true, storedAnnotation.annotName);
                this.pdfViewer.annotation.redoCommentsElement.push(undoAnnotation as IPopupAnnotation);
                this.updateUndoRedoCollections(storedAnnotation as IAnnotationItem, pageIndex);
                return this.asUndoRedoAnnotation<T>(storedAnnotation);
            }
        } else if (isAction === 'dynamicText Change') {
            if (storedAnnotation) {
                const commentsMainDiv: HTMLElement = document.getElementById(storedAnnotation.annotName);
                if (commentsMainDiv && commentsMainDiv.firstChild && commentsMainDiv.firstChild.firstChild &&
                    commentsMainDiv.firstChild.firstChild.nextSibling &&
                    (commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances) {
                    ((commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances[0] as InPlaceEditor).value =
                        (undoAnnotation as IStoredAnnotation).dynamicText;
                    ((commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances[0] as InPlaceEditor).dataBind();
                    return this.asUndoRedoAnnotation<T>(storedAnnotation);
                }
            }
        }

        return this.asUndoRedoAnnotation<T>(storedAnnotation);
    }

    /**
     * @param {IAnnotationInput} annotation - It describes about the annotation
     * @param {string} isAction - It describes about the isAction
     * @param {IAnnotationInput} undoAnnotation - It describes about the undo annotation
     * @private
     * @returns {anIStoredAnnotationy} - IStoredAnnotation
     */
    public redoAction<T extends IAnnotationInput>(annotation: T, isAction: string, undoAnnotation?: IAnnotationInput): T {
        const storedAnnotation: IStoredAnnotation = annotation as IStoredAnnotation;
        // falls through to the shared return below when the action is not handled
        if (isAction === 'Text Property Added') {
            const commentsMainDiv: HTMLElement = document.getElementById(storedAnnotation.annotName);
            if (commentsMainDiv) {
                const pageNumber: number = parseInt(commentsMainDiv.accessKey.split('_')[0], 10);
                const pageIndex: number = pageNumber - 1;
                ((commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances[0] as InPlaceEditor).value =
                    storedAnnotation.note;
                ((commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances[0] as InPlaceEditor).dataBind();
                (commentsMainDiv.lastChild as HTMLElement).style.display = 'block';
                this.updateUndoRedoCollections(storedAnnotation, pageIndex);
                return this.asUndoRedoAnnotation<T>(storedAnnotation);
            }
        } else if (isAction === 'Comments Property Added') {
            const comment: PdfComment = storedAnnotation.comments[storedAnnotation.comments.length - 1];
            const commentsDiv: HTMLElement = document.getElementById(storedAnnotation.annotName);
            if (commentsDiv) {
                const pageNumber: number = parseInt(commentsDiv.accessKey.split('_')[0], 10);
                const pageIndex: number = pageNumber - 1;
                this.renderComments(comment as IStickyNotePayload, commentsDiv, true, storedAnnotation.annotName);
                this.updateUndoRedoCollections(storedAnnotation, pageIndex);
                return this.asUndoRedoAnnotation<T>(storedAnnotation);
            }
        } else if (isAction === 'Status Property Added') {
            const poppedItem: IPopupAnnotation = this.pdfViewer.annotation.redoCommentsElement.pop();
            let pageIndex: number = this.pdfViewerBase.currentPageNumber - 1;
            if (poppedItem) {
                const statusContainer: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_container', className: 'e-pv-status-container' });
                const statusDiv: HTMLElement = createElement('div', { id: this.pdfViewer.element.id + 'status' + '_div', className: 'e-pv-status-div' });
                const statusSpan: HTMLElement = createElement('span', { id: this.pdfViewer.element.id + 'status' + '_icon' });
                statusDiv.appendChild(statusSpan);
                statusContainer.appendChild(statusDiv);
                const activeDiv: HTMLElement = document.getElementById(storedAnnotation.annotName);
                if (activeDiv) {
                    const pageNumber: number = parseInt(activeDiv.accessKey.split('_')[0], 10);
                    pageIndex = pageNumber - 1;
                }
                if (storedAnnotation.annotName === poppedItem.annotName) {
                    const stateValue: string = storedAnnotation.state || (storedAnnotation.review && storedAnnotation.review.state) || null;
                    const activeFirstChild: HTMLElement = activeDiv.firstChild as HTMLElement;
                    for (let i: number = 0; i < activeFirstChild.children.length; i++) {
                        if (activeFirstChild.children[parseInt(i.toString(), 10)].id === this.pdfViewer.element.id + 'status_container') {
                            activeFirstChild.children[parseInt(i.toString(), 10)].parentElement.
                                removeChild(activeFirstChild.children[parseInt(i.toString(), 10)]);
                        }
                    }
                    if (stateValue && stateValue !== 'None') {
                        const isReply: boolean = !!activeDiv.closest('.e-pv-reply, .e-pv-replies-container, .e-pv-reply-div, .e-pv-reply-item');
                        statusContainer.style.marginLeft = isReply ? '0px' : '22px';
                        this.updateStatusContainer(stateValue, statusSpan, statusDiv, statusContainer);
                        activeFirstChild.appendChild(statusContainer);
                    }
                } else {
                    for (let i: number = 0; i < storedAnnotation.comments.length; i++) {
                        if (storedAnnotation.comments[parseInt(i.toString(), 10)].annotName === poppedItem.annotName) {
                            const commentStateValue: string = storedAnnotation.comments[parseInt(i.toString(), 10)].state ||
                            (storedAnnotation.comments[parseInt(i.toString(), 10)].review &&
                            storedAnnotation.comments[parseInt(i.toString(), 10)].review.state) || null;
                            const statusElement: HTMLElement = document.getElementById(poppedItem.annotName);
                            for (let i: number = 0; i < statusElement.children.length; i++) {
                                if (statusElement.children[parseInt(i.toString(), 10)].id === this.pdfViewer.element.id + 'status_container') {
                                    statusElement.children[parseInt(i.toString(), 10)].
                                        parentElement.removeChild(statusElement.children[parseInt(i.toString(), 10)]);
                                }
                            }
                            if (commentStateValue && commentStateValue !== 'None') {
                                this.updateStatusContainer(commentStateValue,
                                                           statusSpan, statusDiv, statusContainer);
                                if (statusElement) {
                                    statusElement.appendChild(statusContainer);
                                }
                            }
                        }
                    }
                }
            }
            this.updateUndoRedoCollections(storedAnnotation, pageIndex);
            return this.asUndoRedoAnnotation<T>(storedAnnotation);
        } else if (isAction === 'Comments Reply Deleted') {
            let pageIndex: number = this.pdfViewerBase.currentPageNumber - 1;
            const activeDiv: HTMLElement = document.getElementById(storedAnnotation.annotName);
            if (activeDiv) {
                const pageNumber: number = parseInt(activeDiv.accessKey.split('_')[0], 10);
                pageIndex = pageNumber - 1;
            }
            const poppedItem: IPopupAnnotation = this.pdfViewer.annotation.redoCommentsElement.pop();
            const clonedAnnotationObject: IStoredAnnotation = cloneObject(storedAnnotation) as IStoredAnnotation;
            for (let i: number = 0; i < storedAnnotation.comments.length; i++) {
                if (storedAnnotation.comments[parseInt(i.toString(), 10)].annotName === poppedItem.annotName) {
                    const replyElement: HTMLElement = document.getElementById(poppedItem.annotName);
                    storedAnnotation.comments.splice(i, 1);
                    replyElement.remove();
                }
            }
            this.updateUndoRedoCollections(storedAnnotation, pageIndex);
            return this.asUndoRedoAnnotation<T>(clonedAnnotationObject);
        } else if (isAction === 'dynamicText Change') {
            if (storedAnnotation) {
                const commentsMainDiv: HTMLElement = document.getElementById(storedAnnotation.annotName);
                if (commentsMainDiv && commentsMainDiv.firstChild && commentsMainDiv.firstChild.firstChild &&
                    commentsMainDiv.firstChild.firstChild.nextSibling &&
                    (commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances) {
                    ((commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances[0] as InPlaceEditor).value =
                        storedAnnotation.dynamicText;
                    ((commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances[0] as InPlaceEditor).dataBind();
                    return this.asUndoRedoAnnotation<T>(storedAnnotation);
                }
            }
        }
        return this.asUndoRedoAnnotation<T>(storedAnnotation);
    }

    /**
     * @param {IAnnotationInput} annotationBase - It describes about the annotationBase
     * @param {number} pageNumber - It describes about the pageNumber
     * @param {string} shapeType - It describes about the shapeType
     * @param {string} action - It describes about the action
     * @private
     * @returns {void} - void
     */
    public updateUndoRedoCollections(annotationBase: IAnnotationInput, pageNumber: number, shapeType?: string, action?: string): void {
        let annotationType: string = (!shapeType) ? annotationBase.shapeAnnotationType : shapeType;
        if ((annotationBase as { indent?: boolean | string }).indent && (annotationBase as { indent?: boolean | string }).indent !== '') {
            annotationType = 'shape_measure';
        }
        const pageAnnotations: IAnnotationItem[] = this.getAnnotations(pageNumber, null, annotationType);
        if (pageAnnotations !== null) {
            for (let i: number = 0; i < pageAnnotations.length; i++) {
                if ((annotationBase as IStoredAnnotation).annotName === pageAnnotations[parseInt(i.toString(), 10)].annotName) {
                    pageAnnotations[parseInt(i.toString(), 10)] = annotationBase as IAnnotationItem;
                    if (pageAnnotations[parseInt(i.toString(), 10)].status !== 'NewlyAdded') {
                        pageAnnotations[parseInt(i.toString(), 10)].status = AnnotationStatus.ExistingModified;
                    }
                    // Skip modify event during delete operations in collaborative editing
                    if (action === 'delete') {
                        this.pdfViewer.annotationModule.isSkipLastAction = true;
                    }
                    this.pdfViewer.annotationModule.storeAnnotationCollections(pageAnnotations[parseInt(i.toString(), 10)], pageNumber);
                    if (action === 'delete') {
                        this.pdfViewer.annotationModule.isSkipLastAction = false;
                    }
                    if (action) {
                        pageAnnotations.splice(i, 1);
                        this.deleteStickyNotesAnnotations(pageAnnotations, pageNumber);
                    }
                }
            }
            if (annotationType === 'shape_measure') {
                this.manageAnnotations(pageAnnotations, pageNumber, 'shape_measure');
            } else {
                this.manageAnnotations(pageAnnotations, pageNumber, annotationBase.shapeAnnotationType);
            }
        }
    }

    /**
     * @param {number} pageIndex - It describes about the page index
     * @param {string} type - It describes about the type
     * @param {boolean} action - It describes about the action
     * @private
     * @returns {void}
     */
    public addAnnotationComments(pageIndex: number, type: string, action?: boolean): void {
        const pageNumber: number = pageIndex + 1;
        let poppedItem: IPopupAnnotation;
        if (!action){
            poppedItem = this.pdfViewer.annotation.redoCommentsElement.pop();
        }
        else if (action){
            poppedItem = this.pdfViewer.annotation.undoCommentsElement.pop();
        }
        if (poppedItem) {
            // Check if this annotation is filtered out using getHiddenAnnotationIds
            const hiddenAnnotationIds: string[] = this.pdfViewer.annotationModule.getHiddenAnnotationIds();
            const isFilteredOut: boolean = hiddenAnnotationIds && hiddenAnnotationIds.indexOf(poppedItem.annotName) > -1;
            this.createCommentsContainer(poppedItem as IStickyNotePayload, pageNumber);

            // If annotation is filtered, hide it from comment panel and clear selection
            if (isFilteredOut) {
                const commentContainer: HTMLElement = document.getElementById(poppedItem.annotName);
                if (commentContainer) {
                    commentContainer.style.display = 'none';
                }
                // Clear selection to prevent selector from rendering
                this.pdfViewer.clearSelection(pageIndex);
            }
            this.updateUndoRedoCollections(poppedItem, pageIndex, type);
            if (poppedItem.shapeAnnotationType === 'textMarkup') {
                this.pdfViewer.annotationModule.storeAnnotationCollections(poppedItem, pageNumber - 1);
            }
        }
    }
    /**
     * @param {IAnnotationInput} annotation - It describes about the annotation
     * @param {string} type - It describes about the type
     * @param {string} action - It describes about the action
     * @param {boolean} isUndoAction - Ensures whether undo action is true or not
     * @private
     * @returns {void}
     */
    public findPosition(annotation: IAnnotationInput, type: string, action?: string, isUndoAction?: boolean): void {
        let index: number;
        const commentsDiv: HTMLElement = document.getElementById(annotation.annotName);
        if (commentsDiv) {
            const pageNumber: number = parseInt(commentsDiv.accessKey.split('_')[0], 10);
            const pageIndex: number = pageNumber - 1;
            const parentDiv: HTMLElement = commentsDiv.parentElement;
            for (let i: number = 0; i < parentDiv.childElementCount; i++) {
                if ((parentDiv.childNodes[parseInt(i.toString(), 10)] as HTMLElement).id ===
                    (annotation).annotName) {
                    index = i;
                }
            }
            if (type === 'Stamp' || type === 'Image') {
                type = 'stamp';
            } else if (type === 'FreeText') {
                type = 'freetext';
            } else if (type === 'StickyNotes' || type === 'sticky') {
                type = 'sticky';
            } else if (type === 'Ink') {
                type = 'ink';
            } else if (type === 'Link' || type === 'link') {
                type = 'link';
            } else if (type === 'Redaction' || type === 'redaction') {
                type = 'redaction';
            }
            const pageAnnotations: IAnnotationItem[] = this.getAnnotations(pageIndex, null, type);
            if (pageAnnotations !== null) {
                for (let i: number = 0; i < pageAnnotations.length; i++) {
                    if (pageAnnotations[parseInt(i.toString(), 10)].annotName === annotation.annotName) {
                        const clonedObject: Object = cloneObject(pageAnnotations[parseInt(i.toString(), 10)]) as Object;
                        (pageAnnotations[parseInt(i.toString(), 10)] as { position?: number }).position = index;
                        if (!isUndoAction) {
                            this.pdfViewer.annotation.undoCommentsElement.push(
                                pageAnnotations[parseInt(i.toString(), 10)] as IPopupAnnotation);
                        }
                        else{
                            this.pdfViewer.annotation.redoCommentsElement.push(
                                pageAnnotations[parseInt(i.toString(), 10)] as IPopupAnnotation);
                        }
                        if (type === 'sticky') {
                            this.updateUndoRedoCollections(clonedObject, pageIndex, null, action);
                        }
                    }
                }
            }
        }
    }

    private getAnnotations(pageIndex: number, shapeAnnotations: IAnnotationItem[], type: string): IAnnotationItem[] {
        let annotationCollection: IAnnotationItem[];
        if (type === 'Stamp' || type === 'stamp' || type === 'Image') {
            type = 'stamp';
        } else if (type === 'StickyNotes' || type === 'sticky') {
            type = 'sticky';
        } else if (type === 'textMarkup') {
            type = 'textMarkup';
        } else if (type === 'shape' || type === 'Line' || type === 'Radius' || type === 'Rectangle' || type === 'Ellipse'
            || type === 'Polygon' || type === 'Polyline' || type === 'LineWidthArrowHead' || type === 'Square' || type === 'Circle') {
            type = 'shape';
        } else if (type === 'FreeText' || type === 'freetext' || type === 'freeText') {
            type = 'freetext';
        } else if (type === 'ink' || type === 'Ink') {
            type = 'ink';
        } else if (type === 'link' || type === 'Link') {
            type = 'link';
        } else if (type === 'Redaction' || type === 'redaction') {
            type = 'redaction';
        } else {
            type = 'shape_measure';
        }
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_' + type);
        if (storeObject) {
            const annotObject: IPageAnnotations[] = JSON.parse(JSON.stringify(storeObject)) as IPageAnnotations[];
            const index: number = this.pdfViewer.annotationModule.getPageCollection(annotObject, pageIndex);
            if (index != null && annotObject[parseInt(index.toString(), 10)]) {
                annotationCollection = annotObject[parseInt(index.toString(), 10)].annotations;
            } else {
                annotationCollection = shapeAnnotations;
            }
        } else {
            annotationCollection = shapeAnnotations;
        }
        return annotationCollection;
    }

    private manageAnnotations(pageAnnotations: IAnnotationItem[], pageNumber: number, type: string): void {
        if (type === 'Stamp' || type === 'stamp') {
            type = 'stamp';
        } else if (type === 'Sticky' || type === 'sticky') {
            type = 'sticky';
        } else if (type === 'textMarkup') {
            type = 'textMarkup';
        } else if (type === 'shape' || type === 'Line' || type === 'Radius' || type === 'Rectangle' || type === 'Ellipse'
            || type === 'Polygon' || type === 'Polyline' || type === 'LineWidthArrowHead' || type === 'Square' || type === 'Circle') {
            type = 'shape';
        } else if (type === 'FreeText') {
            type = 'freetext';
        } else if (type === 'ink' || type === 'Ink') {
            type = 'ink';
        } else if (type === 'link' || type === 'Link') {
            type = 'link';
        } else if (type === 'redaction' || type === 'Redaction') {
            type = 'redaction';
        } else {
            type = 'shape_measure';
        }
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_' + type);
        if (storeObject) {
            this.pdfViewer.annotationsCollection.delete(this.pdfViewerBase.documentId + '_annotations_' + type);
            const index: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageNumber);
            if (index != null && storeObject[parseInt(index.toString(), 10)]) {
                storeObject[parseInt(index.toString(), 10)].annotations = pageAnnotations;
            }
            this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_' + type, storeObject);
        }
    }

    /**
     * @param {any} annotation - It describes about the annotation.
     * @param {any} id - It describes about the id.
     * @deprecated - This API is obsolete. Use `updateStickyNote` instead.
     * @returns {void} - void
     */
    public updateStickyNotes(annotation: any, id: any): void {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_sticky');
        if (storeObject) {
            const bounds: IStickyBounds & { x?: number; y?: number } =
                (annotation as IStoredAnnotation).bounds as IStickyBounds & { x?: number; y?: number };
            for (let k: number = 0; k < storeObject.length; k++) {
                const currentAnnot: IPageAnnotations = storeObject[parseInt(k.toString(), 10)];
                for (let j: number = 0; j < currentAnnot.annotations.length; j++) {
                    if (storeObject[parseInt(k.toString(), 10)].annotations[parseInt(j.toString(), 10)].annotName ===
                     annotation.annotName) {
                        this.pdfViewer.annotationsCollection.delete(this.pdfViewerBase.documentId + '_annotations_sticky');
                        const pageIndex: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, 0);
                        if (storeObject[parseInt(k.toString(), 10)]) {
                            (storeObject[parseInt(k.toString(), 10)].annotations[parseInt(j.toString(), 10)] as IPopupAnnotation).bounds =
                             { left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height,
                                 right: bounds.right, bottom: bounds.bottom };
                            if (storeObject[parseInt(k.toString(), 10)].annotations[parseInt(j.toString(), 10)].status !== 'NewlyAdded') {
                                storeObject[parseInt(k.toString(), 10)].annotations[parseInt(j.toString(), 10)].
                                    status = AnnotationStatus.ExistingModified;
                            }
                        }
                        this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_sticky', storeObject);
                        break;
                    }
                }
            }
        }
    }

    /**
     * Updates the sticky note associated with the specified annotation.
     *
     * @param {IAnnotationInput} annotation - The annotation for which the sticky note needs to be updated.
     * @param {string} id - The unique identifier of the sticky note.
     * @returns {void} This method does not return a value.
     */
    public updateStickyNote(annotation: IAnnotationInput, id: string): void {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_sticky');
        if (storeObject) {
            const bounds: IStickyBounds & { x?: number; y?: number } =
                (annotation as IStoredAnnotation).bounds as IStickyBounds & { x?: number; y?: number };
            for (let k: number = 0; k < storeObject.length; k++) {
                const currentAnnot: IPageAnnotations = storeObject[parseInt(k.toString(), 10)];
                for (let j: number = 0; j < currentAnnot.annotations.length; j++) {
                    if (storeObject[parseInt(k.toString(), 10)].annotations[parseInt(j.toString(), 10)].annotName ===
                     annotation.annotName) {
                        this.pdfViewer.annotationsCollection.delete(this.pdfViewerBase.documentId + '_annotations_sticky');
                        const pageIndex: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, 0);
                        if (storeObject[parseInt(k.toString(), 10)]) {
                            (storeObject[parseInt(k.toString(), 10)].annotations[parseInt(j.toString(), 10)] as IPopupAnnotation).bounds =
                             { left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height,
                                 right: bounds.right, bottom: bounds.bottom };
                            if (storeObject[parseInt(k.toString(), 10)].annotations[parseInt(j.toString(), 10)].status !== 'NewlyAdded') {
                                storeObject[parseInt(k.toString(), 10)].annotations[parseInt(j.toString(), 10)].
                                    status = AnnotationStatus.ExistingModified;
                            }
                        }
                        this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_sticky', storeObject);
                        break;
                    }
                }
            }
        }
    }

    public saveStickyAnnotations(): string {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_sticky');
        const annotations: TSerializedPopupAnnotation[][] = [];
        for (let j: number = 0; j < this.pdfViewerBase.pageCount; j++) {
            annotations[parseInt(j.toString(), 10)] = [];
        }
        if (storeObject && !this.pdfViewer.annotationSettings.skipDownload) {
            let annotationCollection: IPageAnnotations[] = JSON.parse(JSON.stringify(storeObject)) as IPageAnnotations[];
            for (let i: number = 0; i < annotationCollection.length; i++) {
                let newArray: TSerializedPopupAnnotation[] = [];
                const pageAnnotationObject: IPageAnnotations = annotationCollection[parseInt(i.toString(), 10)];
                if (pageAnnotationObject) {
                    const serializedAnnotations: TSerializedPopupAnnotation[] = [];
                    for (let z: number = 0; pageAnnotationObject.annotations.length > z; z++) {
                        if (this.pdfViewer.printModule && this.pdfViewer.printModule.canPrint &&
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)].isPrint === false) {
                            pageAnnotationObject.annotations.splice(parseInt(z.toString(), 10), 1);
                            z--;
                            continue;
                        }
                        this.pdfViewer.annotationModule.updateModifiedDate(pageAnnotationObject.annotations[parseInt(z.toString(), 10)]);
                        const popupAnnotation: IPopupAnnotation =
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)] as IPopupAnnotation;
                        // The bounds are written as JSON text into the export record, the stored
                        // annotation keeps its rectangle.
                        const serializedBounds: string =
                            JSON.stringify(this.pdfViewer.annotation.getBounds(popupAnnotation.bounds, pageAnnotationObject.pageIndex));
                        serializedAnnotations.push({ ...popupAnnotation, bounds: serializedBounds });
                    }
                    newArray = serializedAnnotations;
                }
                annotations[pageAnnotationObject.pageIndex] = newArray;
            }
            annotationCollection = null;
        }
        return JSON.stringify(annotations);
    }

    /**
     * @param {IAnnotationInput} annotation - It describes about the sticknotes annotation
     * @private
     * @returns {void}
     */
    public stringifyStickyNotesAnnotation(annotation: IAnnotationInput): void {
        const storedAnnotation: IStoredAnnotation = annotation as IStoredAnnotation;
        setSerializedMember(storedAnnotation, 'bounds',
                            JSON.stringify(this.pdfViewer.annotation.getBounds(
                                storedAnnotation.bounds as never, storedAnnotation.pageIndex)));
    }

    private deleteStickyNotesAnnotations(pageAnnotations: IAnnotationItem[], pageNumber: number): void {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_sticky');
        if (storeObject) {
            this.pdfViewer.annotationsCollection.delete(this.pdfViewerBase.documentId + '_annotations_sticky');
            const index: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageNumber);
            if (index != null && storeObject[parseInt(index.toString(), 10)]) {
                storeObject[parseInt(index.toString(), 10)].annotations = pageAnnotations;
            }
            this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_sticky', storeObject);
        }
    }

    public addStickyNotesAnnotations(pageNumber: number, annotationBase: IStickyNotePayload): void {
        const pageAnnotations: IPopupAnnotation[] = this.getAnnotations(pageNumber, null, 'sticky') as IPopupAnnotation[];
        if (pageAnnotations) {
            pageAnnotations.push(annotationBase as IPopupAnnotation);
        }
        this.manageAnnotations(pageAnnotations, pageNumber, 'sticky');
    }

    /**
     * @param {string} annotName - It describes about the annotName
     * @param {string} text - It describes about the text
     * @private
     * @returns {void}
     */
    public addTextToComments(annotName: string, text: string): void {
        const commentsMainDiv: HTMLElement = document.getElementById(annotName);
        if (commentsMainDiv && commentsMainDiv.firstChild && commentsMainDiv.firstChild.firstChild &&
            commentsMainDiv.firstChild.firstChild.nextSibling &&
            (commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances) {
            ((commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances[0] as InPlaceEditor).value = text;
            ((commentsMainDiv.firstChild.firstChild.nextSibling as DomElements).ej2_instances[0] as InPlaceEditor).dataBind();
        }
    }

    /**
     * @param {IAnnotationInput} newAnnotation - It describes about the new annotation
     * @param {IAnnotationInput} annotation - It describes about the annotation
     * @param {boolean} isCut - It describes about the isCut
     * @private
     * @returns {void}
     */
    public updateAnnotationCollection(newAnnotation: IAnnotationInput, annotation: IAnnotationInput, isCut: boolean): void {
        const type: string = this.findAnnotationType(annotation as PdfAnnotationBaseModel);
        let pageAnnotations: IAnnotationItem[] = this.getAnnotations((annotation as IStoredAnnotation).pageIndex, null, type);
        if (isCut) {
            pageAnnotations = this.pdfViewer.annotationModule.removedAnnotationCollection;
        }
        if (pageAnnotations !== null) {
            for (let i: number = 0; i < pageAnnotations.length; i++) {
                if (isCut && !pageAnnotations[parseInt(i.toString(), 10)].annotName) {
                    pageAnnotations[parseInt(i.toString(), 10)].annotName = pageAnnotations[parseInt(i.toString(), 10)].annotationId;
                }
                if (pageAnnotations[parseInt(i.toString(), 10)].annotName === annotation.annotName) {
                    const updateAnnotation: IStoredAnnotation =
                        cloneObject(pageAnnotations[parseInt(i.toString(), 10)]) as IStoredAnnotation;
                    updateAnnotation.annotName = (newAnnotation).annotName;
                    if (type === 'shape' || type === 'shape_measure' || type === 'freetext' || type === 'ink' || type === 'redaction') {
                        updateAnnotation.id = (newAnnotation).id;
                    }
                    if (type === 'stamp') {
                        updateAnnotation.randomId = (newAnnotation).id;
                    }
                    if (type === 'link') {
                        updateAnnotation.randomId = (newAnnotation).id;
                    }
                    if (type === 'ink') {
                        updateAnnotation.bounds.x = (newAnnotation as { bounds: { x: number } }).bounds.x;
                        updateAnnotation.bounds.y = (newAnnotation as { bounds: { y: number } }).bounds.y;
                        const sourceFlag: boolean | undefined =
                            (newAnnotation as IInkAnnotation).enableInkHighlight !== undefined
                                ? (newAnnotation as IInkAnnotation).enableInkHighlight
                                : (annotation as IInkAnnotation).enableInkHighlight;
                        if (sourceFlag === true || (updateAnnotation as IStoredAnnotation).enableInkHighlight === true) {
                            (updateAnnotation as IStoredAnnotation).enableInkHighlight = true;
                        }
                    } else {
                        updateAnnotation.bounds.left = (newAnnotation as { bounds: { x: number } }).bounds.x;
                        updateAnnotation.bounds.top = (newAnnotation as { bounds: { y: number } }).bounds.y;
                        updateAnnotation.bounds.x = (newAnnotation as { bounds: { x: number } }).bounds.x;
                        updateAnnotation.bounds.y = (newAnnotation as { bounds: { y: number } }).bounds.y;
                        updateAnnotation.vertexPoints = (newAnnotation as { vertexPoints?: object }).vertexPoints;
                        if (!isNullOrUndefined((newAnnotation as { calloutLines?: object }).calloutLines)) {
                            updateAnnotation.calloutLines = (newAnnotation as { calloutLines?: object }).calloutLines;
                        }
                    }
                    updateAnnotation.note = updateAnnotation.note ? updateAnnotation.note : '';
                    updateAnnotation.comments = updateAnnotation.comments && updateAnnotation.comments.length ?
                        cloneArray(updateAnnotation.comments) as PdfComment[] : [];
                    updateAnnotation.review = updateAnnotation.review ?
                        { state: updateAnnotation.review.state, stateModel: updateAnnotation.review.stateModel,
                            modifiedDate: updateAnnotation.review.modifiedDate, author: updateAnnotation.review.author,
                            annotationId: updateAnnotation.review.annotationId } :
                        { state: '', stateModel: '', modifiedDate: updateAnnotation.modifiedDate, author: updateAnnotation.author };
                    updateAnnotation.state = updateAnnotation.state ? updateAnnotation.state : '';
                    updateAnnotation.stateModel = updateAnnotation.stateModel ? updateAnnotation.stateModel : '';
                    updateAnnotation.pageNumber = (annotation as IStoredAnnotation).pageIndex;
                    updateAnnotation.status = AnnotationStatus.NewlyAdded;
                    this.pdfViewer.annotationModule.storeAnnotations((annotation as IStoredAnnotation).pageIndex, updateAnnotation as IAnnotationItem, '_annotations_' + type);
                    if (type !== 'link') {
                        this.createCommentsContainer(updateAnnotation as IStickyNotePayload,
                                                     (annotation as IStoredAnnotation).pageIndex + 1, true);
                    }
                    if (isCut) {
                        this.pdfViewer.annotationModule.removedAnnotationCollection = [];
                    }
                    break;
                }
            }
        }
    }

    private findAnnotationType(annotation: PdfAnnotationBaseModel): string {
        let annotType: string;
        if (annotation.measureType !== '') {
            annotType = 'shape_measure';
        } else {
            if (annotation.shapeAnnotationType === 'StickyNotes') {
                annotType = 'sticky';
            } else if (annotation.shapeAnnotationType === 'Stamp' || annotation.shapeAnnotationType === 'Image') {
                annotType = 'stamp';
            } else if (annotation.shapeAnnotationType === 'FreeText') {
                annotType = 'freetext';
            } else if (annotation.shapeAnnotationType === 'Ink') {
                annotType = 'ink';
            } else if (annotation.shapeAnnotationType === 'Link') {
                annotType = 'link';
            } else if (annotation.shapeAnnotationType === 'Redaction') {
                annotType = 'redaction';
            } else {
                annotType = 'shape';
            }
        }
        return annotType;
    }

    private setExistingAnnotationModifiedDate(date: string): string {
        let modifiedDateTime: string;
        if (date !== '') {
            modifiedDateTime = this.setModifiedDate(date);
        } else {
            modifiedDateTime = this.setModifiedDate();
        }
        return modifiedDateTime;
    }

    private updateModifiedTime(time: number, minutes: string): string {
        let modifiedTime: string;
        if (time >= 12) {
            if (time === 12) {
                modifiedTime = time + ':' + minutes + ' PM';
            } else {
                modifiedTime = (time - 12) + ':' + minutes + ' PM';
            }
        } else {
            modifiedTime = time + ':' + minutes + ' AM';
        }
        return modifiedTime;
    }

    private setModifiedDate(data?: string): string {
        let dateTime: string;
        if (data) {
            dateTime = this.getDateTimeFormat(data);
        } else {
            dateTime = this.getDateTimeFormat();
        }
        const date: Date = new Date(dateTime);
        let modifiedTime: string;
        const modifiedDate: string = dateTime.toString().split(' ').splice(0, dateTime.toString().split(' ').length).join(' ');
        if (date.toLocaleTimeString().split(' ').length === 2) {
            modifiedTime = date.toLocaleTimeString().split(' ')[0].split(':').splice(0, 2).join(':') + ' ' + date.toLocaleTimeString().split(' ')[1];
        }
        else {
            const time: number = parseInt(date.toLocaleTimeString().split(':')[0], 10);
            const minutes: string = date.toLocaleTimeString().split(':')[1];
            modifiedTime = this.updateModifiedTime(time, minutes);
        }
        const modifiedDateTime: string = modifiedDate ;
        return modifiedDateTime;
    }

    private convertUTCDateToLocalDate(date: Date | string): string{
        this.globalize = new Internationalization();
        if (this.pdfViewer.dateTimeFormat === 'M/d/yyyy h:mm:ss a' &&
            (this.pdfViewer.locale !== 'en-US' && this.pdfViewer.locale !== 'en')) {
            const dateFormat: string = this.globalize.getDatePattern({
                skeleton: 'medium',
                type: 'date'
            });
            const timeFormat: string = this.globalize.getDatePattern({
                skeleton: 'medium',
                type: 'time'
            });
            const dateOptions: object = { format: dateFormat, type: 'date' };
            const timeOptions: object = { format: timeFormat, type: 'time' };
            const convertedDate: string = this.globalize.formatDate(new Date(date), dateOptions);
            const convertedTime: string = this.globalize.formatDate(new Date(date), timeOptions);
            return this.getLocalizedModifiedDate(convertedDate + ' ' + convertedTime);
        }
        else {
            const dateOptions: object = { format: this.pdfViewer.dateTimeFormat, type: 'dateTime' };
            const dateTime: string = this.globalize.formatDate(new Date(date), dateOptions);
            return this.getLocalizedModifiedDate(dateTime);
        }
    }

    private updateModifiedDate(titleContainer: HTMLElement): void {
        if (titleContainer.id === this.pdfViewer.element.id + '_commenttype_icon') {
            titleContainer = titleContainer.nextSibling as HTMLElement;
        }
        const span: NodeListOf<HTMLElement> = titleContainer.querySelectorAll('span');
        span[1].textContent = ' - ' + this.setModifiedDate();
    }

    /**
     * @param {IAnnotationInput} annotation - It describes about the annotation
     * @param {boolean} isBounds - It describes about the isBoolean
     * @param {boolean} isUndoRedoAction - It describes about the isUndoRedoAction
     * @private
     * @returns {void}
     */
    public updateAnnotationModifiedDate(annotation: IAnnotationInput, isBounds?: boolean, isUndoRedoAction?: boolean): void {
        let titleContainer: HTMLElement;
        if (annotation) {
            const commentsContainer: HTMLElement = document.getElementById(annotation.annotName);
            if (commentsContainer) {
                if (!isBounds) {
                    titleContainer = commentsContainer.firstChild.firstChild.childNodes[1] as HTMLElement;
                    const span: NodeListOf<HTMLElement> = titleContainer.querySelectorAll('span');
                    span[1].textContent = ' - ' + this.setModifiedDate();
                } else {
                    const storedAnnotation: IStoredAnnotation = annotation as IStoredAnnotation;
                    const type: string = this.findAnnotationType(storedAnnotation as PdfAnnotationBaseModel);
                    const pageAnnotations: IAnnotationItem[] = this.getAnnotations(storedAnnotation.pageIndex, null, type);
                    if (pageAnnotations !== null && annotation) {
                        for (let i: number = 0; i < pageAnnotations.length; i++) {
                            if (storedAnnotation.annotName === pageAnnotations[parseInt(i.toString(), 10)].annotName) {
                                const storedBounds: IStickyBounds & { x?: number; y?: number } =
                                    storedAnnotation.bounds as IStickyBounds & { x?: number; y?: number };
                                const pageBounds: IStickyBounds =
                                    (pageAnnotations[parseInt(i.toString(), 10)] as IStoredAnnotation).bounds as IStickyBounds;
                                if (storedBounds.x !== pageBounds.left ||
                                 storedBounds.y !== pageBounds.top ||
                                  storedBounds.height !== pageBounds.height ||
                                   storedBounds.width !== pageBounds.width) {
                                    titleContainer = commentsContainer.firstChild.firstChild.childNodes[1] as HTMLElement;
                                    const span: NodeListOf<HTMLElement> = titleContainer.querySelectorAll('span');
                                    span[1].textContent = ' - ' + this.setModifiedDate();
                                }
                            }
                            if (pageAnnotations[parseInt(i.toString(), 10)].shapeAnnotationType === 'sticky') {
                                this.pdfViewer.annotationModule.
                                    storeAnnotationCollections(pageAnnotations[parseInt(i.toString(), 10)], storedAnnotation.pageIndex);
                            }
                        }
                    }
                }
                if (isUndoRedoAction) {
                    titleContainer = commentsContainer.firstChild.firstChild.childNodes[1] as HTMLElement;
                    if (annotation.modifiedDate !== undefined) {
                        const span: NodeListOf<HTMLElement> = titleContainer.querySelectorAll('span');
                        span[1].textContent = ' - ' + this.setExistingAnnotationModifiedDate(annotation.modifiedDate);
                    }
                }
            }
        }
    }

    /**
     * @param {IStickyNotePayload} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {void}
     */
    public saveImportedStickyNotesAnnotations(annotation: IStickyNotePayload, pageNumber: number): void {
        let annotationObject: IPopupAnnotation = null;
        const isLock: boolean = this.pdfViewer.stickyNotesSettings.isLock ?
            this.pdfViewer.stickyNotesSettings.isLock : this.pdfViewer.annotationSettings.isLock;
        const allowedInteractions: AllowedInteraction | AllowedInteraction[] =
            this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
        const annotOpacity: number = (!isNullOrUndefined(annotation.Opacity) && annotation.Opacity >= 0 && annotation.Opacity <= 1)  ?
            annotation.Opacity : 1;
        annotationObject = {
            shapeAnnotationType: 'sticky', author: annotation.Author, allowedInteractions: allowedInteractions, modifiedDate: annotation.ModifiedDate, subject: annotation.Subject, note: annotation.Note, opacity: annotOpacity, state: annotation.State, stateModel: annotation.StateModel,
            pathData: '', comments: this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation, annotation.Author), review: { state: annotation.State, stateModel: annotation.StateModel, modifiedDate: annotation.ModifiedDate, author: annotation.Author }, pageNumber: pageNumber,
            bounds: { left: annotation.Bounds.X, top: annotation.Bounds.Y, width: annotation.Bounds.Width,
                height: annotation.Bounds.Height, right: annotation.Bounds.Right, bottom: annotation.Bounds.Bottom },
            annotName: annotation.AnnotName, color: annotation.color,
            annotationSelectorSettings: this.getSettings(annotation),
            customData: this.pdfViewer.annotation.getCustomData(annotation),
            annotationSettings: { isLock: isLock }, isPrint: annotation.IsPrint,
            isCommentLock: annotation.IsCommentLock, status: annotation.Status,
            annotationIndex: annotation.AnnotationIndex, layer: annotation.Layer
        };
        this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_sticky', true);
    }

    /**
     * @param {IStickyNotePayload} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {IPopupAnnotation} - IPopupAnnotation
     */
    public updateStickyNotesAnnotationCollections(annotation: IStickyNotePayload, pageNumber: number): IPopupAnnotation {
        let annotationObject: IPopupAnnotation = null;
        let isLock: boolean = this.pdfViewer.stickyNotesSettings.isLock ?
            this.pdfViewer.stickyNotesSettings.isLock : this.pdfViewer.annotationSettings.isLock;
        const allowedInteractions: AllowedInteraction | AllowedInteraction[] = annotation.AllowedInteraction ?
            annotation.AllowedInteraction : this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
        if (annotation.IsLock) {
            isLock = annotation.isLock;
        }
        const annotOpacity: number = (!isNullOrUndefined(annotation.Opacity) && annotation.Opacity >= 0 && annotation.Opacity <= 1)  ?
            annotation.Opacity : 1;
        annotationObject = {
            shapeAnnotationType: 'sticky', annotationIndex: annotation.AnnotationIndex,
            author: annotation.Author, allowedInteractions: allowedInteractions,
            modifiedDate: annotation.ModifiedDate, subject: annotation.Subject, note: annotation.Note,
            opacity: annotOpacity, state: annotation.State, stateModel: annotation.StateModel,
            pathData: '', comments: this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation, annotation.Author), review: { state: annotation.State, stateModel: annotation.StateModel, modifiedDate: annotation.ModifiedDate, author: annotation.Author },
            bounds: { left: annotation.Bounds.X, top: annotation.Bounds.Y, width: annotation.Bounds.Width,
                height: annotation.Bounds.Height, right: annotation.Bounds.Right, bottom: annotation.Bounds.Bottom },
            annotationId: annotation.AnnotName, annotName: annotation.AnnotName, color: annotation.color, pageNumber: pageNumber,
            customData: this.pdfViewer.annotation.getCustomData(annotation),
            annotationSettings: { isLock: isLock }, isPrint: annotation.IsPrint, isCommentLock: annotation.IsCommentLock,
            layer: annotation.Layer
        };
        return annotationObject;
    }

    /**
     * @private
     * @returns {void}
     */
    public clear(): void {
        if (this.commentsContainer) {
            this.commentsContainer.removeEventListener('mousedown', this.commentsAnnotationSelect.bind(this));
        }
        this.commentsCount = 0;
        this.commentsreplyCount = 0;
        this.isAccordionContainer = true;
        this.isEditableElement = false;
        this.isCreateContextMenu = false;
        this.isPageCommentsRendered = false;
        this.isCommentsRendered = false;
        this.isAnnotationRendered = false;
        if (this.commentMenuObj) {
            this.commentMenuObj.destroy();
        }
        this.cancelPendingRenders();
        this.commentPanelPageState = {};
        this.commentPanelPendingPages = {};
        this.currentDocumentTotalAnnotations = 0;
        const accordionPages: NodeListOf<HTMLElement> = document.querySelectorAll('.e-pv-accordion-page-container');
        if (accordionPages) {
            for (let j: number = 0; j < accordionPages.length; j++) {
                (accordionPages[parseInt(j.toString(), 10)] as HTMLElement).remove();
            }
        }
        if (this.commentsRequestHandler) {
            this.commentsRequestHandler.clear();
        }
        this.accordionContent = null;
        this.accordionPageContainer = null;
        this.accordionContentContainer = null;
        this.commentsContainer = null;
        this.commentMenuObj = null;
        this.moreButtonId = null;
        this.commentContextMenu = null;
        this.isSetAnnotationType = null;
        this.isNewcommentAdded = null;
        this.commentsRequestHandler = null;
        this.selectAnnotationObj = null;
        this.isCommentsSelected = null;
        this.isAddAnnotationProgramatically = null;
        this.accordionContainer = null;
        this.mainContainer = null;
        this.globalize = null;
        this.textFromCommentPanel = null;
    }

    /**
     * @private
     * @returns {string} - string
     */
    public getModuleName(): string {
        return 'StickyNotesAnnotation';
    }

    /**
     * This method used to add annotations with using program.
     *
     * @param {StickyNotesSettings} annotationObject - It describes type of annotation object
     * @param {IPoint} offset - It describes about the annotation bounds or location
     * @returns {object} - object
     * @private
     */
    public updateAddAnnotationDetails(annotationObject: StickyNotesSettings, offset: IPoint): Object
    {
        //Creating new object if annotationObject is null
        if (!annotationObject)
        {
            annotationObject = { offset: { x: 1, y: 1}, pageNumber: 0} as StickyNotesSettings;
            offset = annotationObject.offset;
        }
        else if (!annotationObject.offset)
        {offset = { x: 1, y: 1}; }
        else
        {offset = annotationObject.offset; }
        //Creating the CurrentDate and Annotation name
        const currentDateString: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
        const annotationName: string = this.pdfViewer.annotation.createGUID();
        //Creating annotation settings
        const annotationSelectorSettings: AnnotationSelectorSettingsModel = this.pdfViewer.stickyNotesSettings.annotationSelectorSettings;
        this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
        const annotationSettings: AnnotationSettingsModel =
            this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.stickyNotesSettings);
        annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('sticky', (annotationSettings as AnnotationSettingsModel & { annotationSubType?: string }).annotationSubType);
        const allowedInteractions: AllowedInteraction | AllowedInteraction[] = this.pdfViewer.stickyNotesSettings.allowedInteractions ?
            this.pdfViewer.stickyNotesSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
        annotationSettings.isLock = annotationObject.isLock ? annotationObject.isLock : annotationSettings.isLock;
        //Creating Annotation objects with it's proper properties
        const stickyNotesAnnotation: IStickyNotePayload[] = [];
        const annotOpacity: number = (!isNullOrUndefined(annotationObject.opacity) && annotationObject.opacity >= 0 &&
            annotationObject.opacity <= 1)  ? annotationObject.opacity : 1;
        const stickyNotes: IStickyNotePayload =
        {
            AllowedInteractions: annotationObject.allowedInteractions ? annotationObject.allowedInteractions : allowedInteractions,
            AnnotName: annotationName,
            AnnotType: 'sticky',
            AnnotationFlags: null,
            AnnotationSelectorSettings: annotationObject.annotationSelectorSettings ?
                annotationObject.annotationSelectorSettings : annotationSelectorSettings,
            AnnotationSettings: annotationSettings,
            Author: annotationObject.author ? annotationObject.author : 'Guest',
            Bounds: {X: offset.x, Y: offset.y, Width: 30, Height: 30, Left: offset.x, Top: offset.y, Right: offset.x, Bottom: offset.y,
                Location: {X: offset.x, Y: offset.y}, Size: {Height: 30, IsEmpty: false, Width: 30}},
            Color: {IsEmpty: false, B: 51, Blue: 0.2, C: 0, G: 255},
            Comments: null,
            CreatedDate: currentDateString,
            CustomData: annotationObject.customData ? annotationObject.customData : null,
            ExistingCustomData: null,
            Icon: 'Comment',
            IsCommentLock: false,
            IsLock: annotationObject.isLock ? annotationObject.isLock : false,
            IsPrint: !isNullOrUndefined(annotationObject.isPrint) ? annotationObject.isPrint : true,
            ModifiedDate: '',
            Note: '',
            Opacity: annotOpacity,
            Reference: null,
            Size: {IsEmpty: true, Width: 0, Height: 0},
            State: '',
            StateModel: '',
            Status: AnnotationStatus.NewlyAdded,
            StrokeColor: null,
            SubType: null,
            Subject: annotationObject.subject ? annotationObject.subject : 'Sticky Note',
            Type: null
        } as IStickyNotePayload;
        //Adding the annotation object to an array and return it
        stickyNotesAnnotation[0] = stickyNotes;
        return {stickyNotesAnnotation};
    }

    /**
     * @param {string} type - It describes about the type
     * @private
     * @returns {string} - string
     */
    private getAnnotationType(type: string): string {
        let annotationType: string = 'annotation';
        if (type === 'stamp' || type === 'Stamp') {
            annotationType = 'stamp';
        } else if (type === 'customStamp' || type === 'Image') {
            annotationType = 'customStamp';
        } else if (type === 'shape' || type === 'Line' || type === 'Rectangle' || type === 'Ellipse'
            || type === 'Polygon' || type === 'Polyline' || type === 'LineWidthArrowHead' || type === 'Square' || type === 'Circle') {
            annotationType = 'shape';
        }
        else if (type === 'textMarkup') {
            annotationType = 'textMarkup';
        }
        else if (type === 'freeText' || type === 'FreeText') {
            annotationType = 'freeText';
        }
        else if (type === 'sticky' || type === 'StickyNotes') {
            annotationType = 'sticky';
        }
        else if (type === 'measure' || type === 'shape_measure' || type === 'Distance'
            || type === 'Perimeter' || type === 'Area' || type === 'Radius' || type === 'Volume') {
            annotationType = 'measure';
        }
        else if (type === 'ink' || type === 'Ink') {
            annotationType = 'ink';
        }
        else if (type === 'redaction') {
            annotationType = 'redaction';
        }
        return annotationType;
    }

    /**
     * @param {IAnnotationInput} annotation - It describes about the annotation
     * @param {HTMLElement} commonDiv - It describes about the commonDiv
     * @private
     * @returns {string} - string
     */
    private getAuthorName(annotation: IAnnotationInput, commonDiv: HTMLElement): string {
        let author: string;
        if (annotation){
            const storedAnnotation: IStoredAnnotation = annotation as IStoredAnnotation;
            let type: string = !isNullOrUndefined(storedAnnotation.measureType) && storedAnnotation.measureType !== '' ? storedAnnotation.measureType : storedAnnotation.shapeAnnotationType;
            const annotationType: string = this.getAnnotationType(type);
            if (type === 'textMarkup' && type === annotationType) {
                type = (annotation as ITextMarkupAnnotation).textMarkupAnnotationType;
            }
            author = this.pdfViewer.annotationModule.updateAnnotationAuthor(annotationType, type);
        }
        else{
            author =  commonDiv.getAttribute('author');
        }
        return author;
    }
}
