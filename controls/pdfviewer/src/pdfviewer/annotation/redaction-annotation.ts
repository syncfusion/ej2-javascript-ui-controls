import { IAccordionHostElement, IAnnotationBoundsContract, IAnnotationParentContract, ILegacyCanvasRenderingContext2D } from './annotation-contracts';
import { setSerializedMember } from './annotation-contracts';
import { AllowedInteraction, AnnotationSelectorSettingsModel, RedactionSettingsModel, AnnotationType, PdfComment, IPageAnnotations, IPoint, IRectangle, PdfReview, PdfAnnotationBase, PdfAnnotationBaseModel, PdfBoundsModel, PdfViewer, PdfViewerBase, updateColorWithOpacity, ITextMarkupAnnotation, ISize, IAnnotationItem } from '../../index';
import { Browser, isBlazor, isNullOrUndefined } from '@syncfusion/ej2-base';
import { PdfAnnotationType } from '../drawing/enum';
import { Container } from './../ej2-drawings/index';
import { AnnotationStatus } from '../base/pdfviewer-utlis';
import { AnnotationBaseSettings, AnnotBoundsRect, IRect, IRectangleAnnotation } from './annotation';
import { AnnotBounds, PopupAnnotationBase, RedactionAnnotationBase, TextMarkupAnnotationBase } from '../pdf-base/annotation-renderer';
import { ITextMarkupBoundData, TextMarkupAnnotation } from './text-markup-annotation';
import { TSerializedAnnotation } from './annotation-contracts';

/**
 * The bounds of a redaction annotation.
 *
 * A redaction annotation is described by a single rectangle. The rectangle is
 * written with the `left` / `top` spelling and it is read back with both the
 * `left` / `top` and the `x` / `y` spelling, so every member is declared here
 * and the readers pick whichever spelling is present.
 * @hidden
 */
export interface IRedactionBounds extends IRectangle {
    x?: number;
    y?: number;
}

/**
 * Interface for Redaction Annotation
 *
 * @hidden
 */
export interface IRedactionAnnotation extends IAnnotationItem {
    bounds: IRectangle | IRectangle[];
    rotateAngle: string;
    isLocked: boolean;
    pageNumber: number;
    annotationId: string;
    overlayText: string;
    isRepeat: boolean;
    fontColor: string;
    fontSize: number;
    fontFamily: string;
    textAlign: string;
    markerFillColor: string;
    markerBorderColor: string;
    markerOpacity: number;
    id?: string;
    pageIndex?: number;
    isReadonly?: boolean;
    redactionContent?: string;
    annotationAddMode?: string;
    isLock?: boolean;
    useOverlayText?: boolean;
}

/**
 * The redaction appearance members (marker, overlay text and font) that the
 * redaction service reads from and writes to an annotation. They are read from
 * the client side `IRedactionAnnotation`, the drawing model
 * (`PdfAnnotationBaseModel`) and the imported `RedactionAnnotationBase`; the
 * latter carries them with the server casing, so the camel case members are
 * optional.
 *
 * @hidden
 */
type IRedactionAppearanceContract = Partial<Pick<IRedactionAnnotation, 'annotName' | 'fillColor' | 'fontColor' | 'isRepeat' |
'overlayText' | 'fontSize' | 'fontFamily' | 'textAlign' | 'markerFillColor' | 'markerBorderColor' | 'markerOpacity'>>;

/**
 * The export record of a redaction annotation: the bounds are written as JSON text.
 *
 * @hidden
 */
type TSerializedRedaction = TSerializedAnnotation<IRedactionAnnotation, 'bounds'>;

/**
 * RedactionAnnotation class to handle redaction annotations
 *
 * @hidden
 */
export class Redaction {
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;

    /**
     * @private
     */
    public redactionFillColor: string;
    /**
     * @private
     */
    public redactionPageNumbers: number[] = [];
    /**
     * @private
     */
    public redactionFontColor: string;

    /**
     * @private
     */
    public redactionFontSize: number;

    /**
     * @private
     */
    public redactionFontFamily: string;

    /**
     * @private
     */
    public textAlign: string;

    /**
     * @private
     */
    public redactionMarkerFillColor: string;

    /**
     * @private
     */
    public redactionBorderColor: string;

    /**
     * @private
     */
    public redactionOutlineOpacity: number;

    /**
     * @private
     */
    public redactionCount: number = 0;

    /**
     * @private
     */
    public isAddAnnotationProgramatically: boolean = false;

    /**
     * @private
     */
    public isRepeat: boolean = false;

    /**
     * @private
     */
    public overlayText: string = '';

    /**
     * @private
     */
    public isRedactionHovered: boolean = false;
    private previousTool: string = '';
    private isAnnotationHoverd: boolean = false;
    private orginalFillColor: string;
    private orginalBorderColor: string;
    private orginalOpacity: number;
    private hoveredRedactionAnnotName: string = '';

    /**
     * @private
     */
    public hoveredRedactionId: string = '';

    /**
     * Update annotation details for programmatic addition
     * @param {RedactionSettingsModel} options - The redaction settings
     * @param {IPoint} offset - The offset point
     * @returns {Object} The redaction annotation object
     * @private
     */
    public updateAddAnnotationDetails(options: RedactionSettingsModel, offset: IPoint): Object {
        if (!options) {
            offset = options.bound || { x: 10, y: 10 };
        } else {
            offset.x = options.bound && !isNullOrUndefined(options.bound.x) ? options.bound.x : 10;
            offset.y = options.bound && !isNullOrUndefined(options.bound.y) ? options.bound.y : 10;
        }
        // Initialize the annotation settings
        const annotationSelectorSettings: AnnotationSelectorSettingsModel = options.annotationSelectorSettings ||
            (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.annotationSelectorSettings) ||
            this.pdfViewer.annotationSelectorSettings;
        const annotationSettings: RedactionSettingsModel = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.redactionSettings);
        const allowedInteractions: AllowedInteraction[] = options.allowedInteractions ||
            (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.allowedInteractions) ||
            this.pdfViewer.annotationSettings.allowedInteractions;
        // Creating the CurrentDate and Annotation name
        const currentDateString: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
        const annotationName: string = 'redaction_' + this.pdfViewer.annotation.createGUID();
        // Get properties from options or default values
        const pageNumber: number = options.pageNumber !== undefined ? options.pageNumber : 0;
        const author: string = options.author ||
            (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.author) ||
            this.pdfViewer.annotationSettings.author ||
            'Guest';
        const markerFillColor: string = this.pdfViewer.annotationModule.hexToRgba((options as AnnotationBaseSettings).markerFillColor ||
            (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.markerFillColor) ||
            'rgba(255, 255, 255, 1)');
        const fillColor: string = this.pdfViewer.annotationModule.hexToRgba(options.fillColor ||
            (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.fillColor) ||
            'rgba(0, 0, 0, 0)');
        const markerBorderColor: string = this.pdfViewer.annotationModule.
            hexToRgba((options as AnnotationBaseSettings).markerBorderColor ||
                (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.markerBorderColor) ||
                'rgba(255, 0, 0, 1)');
        const markerOpacity: number = (options as AnnotationBaseSettings).markerOpacity ||
            (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.markerOpacity) ||
            1;
        const isPrint: boolean = !isNullOrUndefined(options.isPrint) ?
            !!options.isPrint :
            (this.pdfViewer.redactionSettings && !isNullOrUndefined(this.pdfViewer.redactionSettings.isPrint)) ?
                !!this.pdfViewer.redactionSettings.isPrint :
                true;
        const isLock: boolean = !isNullOrUndefined(options.isLock) ?
            !!options.isLock :
            (this.pdfViewer.redactionSettings && !isNullOrUndefined(this.pdfViewer.redactionSettings.isLock)) ?
                !!this.pdfViewer.redactionSettings.isLock :
                false;
        const overlayText: string = (options as AnnotationBaseSettings).overlayText ||
            (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.overlayText) ||
            '';
        const fontColor: string = this.pdfViewer.annotationModule.hexToRgba(options.fontColor ||
            (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.fontColor) ||
            'rgba(255, 0, 0, 1)');
        const fontSize: number = !isNullOrUndefined(options.fontSize) ?
            options.fontSize || 10 :
            (this.pdfViewer.redactionSettings && !isNullOrUndefined(this.pdfViewer.redactionSettings.fontSize)) ?
                this.pdfViewer.redactionSettings.fontSize || 10 :
                10;
        const fontFamily: string = options.fontFamily ||
            (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.fontFamily) ||
            'Helvetica';
        const textAlign: string = options.textAlignment ||
            (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.textAlignment) ||
            'center';
        // Set width and height
        const width: number = options.bound ? options.bound.width : 100;
        const height: number = options.bound ? options.bound.height : 50;
        // Update annotation settings
        annotationSettings.isLock = isLock;
        annotationSettings.minHeight = options.minHeight || 0;
        annotationSettings.minWidth = options.minWidth || 0;
        annotationSettings.maxWidth = options.maxWidth || 0;
        annotationSettings.maxHeight = options.maxHeight || 0;
        // Creating Redaction Annotation object with its proper properties
        const redactionAnnotation: RedactionAnnotationBase[] = [];
        // The literal carries the members of the new redaction; the remaining members of
        // 'RedactionAnnotationBase' are filled in when the annotation is rendered.
        const redactionLiteral: RedactionAnnotationBase = {
            Id: ('redaction' + this.redactionCount++) || 'redaction_' + this.pdfViewer.annotation.createGUID(),
            AllowedInteractions: options.allowedInteractions || allowedInteractions,
            AnnotName: annotationName,
            AnnotType: 'redaction',
            AnnotationSelectorSettings: annotationSelectorSettings,
            AnnotationSettings: annotationSettings,
            Author: author,
            Bounds: {
                X: offset.x,
                Y: offset.y,
                Width: width,
                Height: height,
                Left: offset.x, Top: offset.y,
                Location: { X: offset.x, Y: offset.y },
                Size: { Height: height, IsEmpty: false, Width: width }
            },
            Comments: [] as PopupAnnotationBase[],
            CustomData: options.customData || null,
            CreatedDate: currentDateString,
            ExistingCustomData: null as string,
            FillColor: fillColor,
            FontColor: fontColor,
            FontSize: fontSize,
            FontFamily: fontFamily,
            IsCommentLock: false,
            IsLocked: isLock,
            IsPrint: isPrint,
            MarkerFillColor: markerFillColor,
            MarkerBorderColor: markerBorderColor,
            MarkerOpacity: markerOpacity,
            ModifiedDate: currentDateString,
            Note: '',
            OverlayText: overlayText,
            IsRepeat: (options as AnnotationBaseSettings).isRepeat || false,
            RotateAngle: 'RotateAngle0',
            ShapeAnnotationType: 'Redaction',
            State: '',
            StateModel: 'Review',
            Status: AnnotationStatus.NewlyAdded,
            Subject: 'Redaction',
            TextAlign: textAlign
        } as RedactionAnnotationBase;
        const redaction: RedactionAnnotationBase = redactionLiteral;
        // Adding the annotation object to an array
        redactionAnnotation[0] = redaction;
        // Create the annotation collection for the page if it doesn't exist
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_redaction');
        let annotObject: IPageAnnotations[] = [];
        if (storeObject) {
            annotObject = JSON.parse(JSON.stringify(storeObject));
        }
        // Create annotation object for storage
        const annotationObject: IRedactionAnnotation = {
            shapeAnnotationType: 'Redaction',
            author: author,
            modifiedDate: currentDateString,
            subject: 'Redaction',
            note: '',
            bounds: {
                left: offset.x,
                top: offset.y,
                width: width,
                height: height,
                right: offset.x + width,
                bottom: offset.y + height
            },
            rotateAngle: '0',
            isLocked: isLock,
            annotName: annotationName,
            pageNumber: pageNumber,
            annotationId: annotationName,
            annotationSelectorSettings: annotationSelectorSettings,
            customData: options.customData || {},
            overlayText: overlayText,
            isRepeat: (options as AnnotationBaseSettings).isRepeat || false,
            fontColor: fontColor,
            fillColor: fillColor,
            fontSize: fontSize,
            fontFamily: fontFamily,
            textAlign: textAlign,
            markerFillColor: markerFillColor,
            markerBorderColor: markerBorderColor,
            markerOpacity: markerOpacity,
            isPrint: isPrint,
            id: redactionLiteral.Id,
            comments: [],
            review: {} as PdfReview,
            isCommentLock: false,
            isReadonly: false,
            annotationSettings: annotationSettings,
            allowedInteractions: allowedInteractions,
            status: AnnotationStatus.NewlyAdded
        };
        const index: number = this.pdfViewer.annotation.getPageCollection(annotObject, pageNumber);
        if (index === -1 || !annotObject[index as number]) {
            const pageAnnotations: IPageAnnotations = {
                pageIndex: pageNumber,
                annotations: [annotationObject]
            };
            annotObject.push(pageAnnotations);
        } else {
            annotObject[index as number].annotations.push(annotationObject);
        }
        redactionLiteral.Id = annotationObject.id;
        // Return the annotation in the correct format for the pdfAnnotation object
        return { redactionAnnotation };
    }

    /**
     * Handle redaction annotation hover
     * @param {PdfAnnotationBaseModel} annotation - The annotation being hovered
     * @param {number} pageIndex - The page index
     * @param {IRedactionAnnotation} currentAnnot - currentAnnot
     * @returns {void}
     * @private
     */
    public handleRedactionHover(annotation: PdfAnnotationBaseModel, pageIndex: number, currentAnnot?: IRedactionAnnotation): void {
        const currentAnnotationId: string = (annotation.id as string) || '';
        this.previousTool = this.pdfViewer.tool;
        this.hoveredRedactionAnnotName = annotation.annotName;
        let selectedAnnotationIsRedaction: boolean = false;
        if (this.pdfViewer.selectedItems.annotations && this.pdfViewer.selectedItems.annotations.length > 0 && this.pdfViewer.selectedItems.annotations[0].id === 'diagram_helper') {
            selectedAnnotationIsRedaction = true;
        }
        if (currentAnnotationId !== 'diagram_helper' && this.hoveredRedactionId !== 'diagram_helper' && !selectedAnnotationIsRedaction) {
            // If hovering over a different annotation than before, reset the previous one
            if (this.isRedactionHovered && this.hoveredRedactionId !== currentAnnotationId) {
                this.resetRedactionHover();
            }
            // Apply hover effect to the current annotation
            if (!this.isRedactionHovered || this.hoveredRedactionId !== currentAnnotationId) {
                // Store the original fill color
                annotation.originalFillColor = annotation.markerFillColor || '';
                // Change the fill color to yellow on hover
                if (annotation.wrapper && annotation.wrapper.children && annotation.wrapper.children.length > 0 && annotation.fillColor) {
                    const fillColor: string = updateColorWithOpacity(annotation.fillColor, 1);
                    annotation.wrapper.children[0].style.fill = fillColor;
                    annotation.wrapper.children[0].style.strokeColor = fillColor;
                    annotation.wrapper.children[0].style.opacity = 1;
                }
                if (annotation.annotationAddMode === 'TextRedaction') {
                    this.orginalFillColor = annotation.markerFillColor;
                    this.orginalBorderColor = annotation.markerBorderColor;
                    this.orginalOpacity = annotation.markerOpacity;
                }
                // Render overlay text if it exists
                if (annotation.overlayText) {
                    this.pdfViewer.annotation.redactionOverlayTextModule.renderRedactionOverlayText(annotation, currentAnnot);
                }
                this.isAnnotationHoverd = true;
                // Re-render the annotation with the new color
                const canvasElement: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_annotationCanvas_' + pageIndex);
                if (canvasElement) {
                    this.pdfViewer.renderDrawing(canvasElement as HTMLCanvasElement, pageIndex);
                }
                this.isAnnotationHoverd = false;
                // Set flag to prevent re-rendering on every mouse move
                this.isRedactionHovered = true;
                this.hoveredRedactionId = currentAnnotationId;
            }
        }
    }

    /**
     * Reset redaction annotation hover state
     * @returns {void}
     * @private
     */
    public resetRedactionHover(): void {
        if (this.isRedactionHovered) {
            this.pdfViewer.tool = this.previousTool;
            this.previousTool = '';
            this.isAnnotationHoverd = false;
            // Check in selectedItems.annotations
            if (this.pdfViewer.selectedItems && this.pdfViewer.selectedItems.annotations) {
                for (let i: number = 0; i < this.pdfViewer.selectedItems.annotations.length; i++) {
                    const annotation: PdfAnnotationBaseModel = this.pdfViewer.selectedItems.annotations[i as number];
                    if (annotation && annotation.shapeAnnotationType === 'Redaction') {
                        // Remove overlay text
                        if (annotation.overlayText) {
                            this.pdfViewer.annotation.redactionOverlayTextModule.removeRedactionOverlayText(annotation);
                        }
                        // Reset fill color
                        if (annotation.originalFillColor) {
                            if (annotation.wrapper && annotation.wrapper.children && annotation.wrapper.children.length > 0) {
                                const opacity: number = annotation.markerOpacity > 1 ? annotation.markerOpacity / 100 :
                                    annotation.markerOpacity;
                                const fillColor: string = updateColorWithOpacity(
                                    annotation.originalFillColor, annotation.markerOpacity as number);
                                annotation.wrapper.children[0].style.fill = fillColor;
                                annotation.wrapper.children[0].style.strokeColor = annotation.markerBorderColor;
                                annotation.wrapper.children[0].style.opacity = opacity;
                            }
                            delete annotation.originalFillColor;
                        }
                        // Re-render the annotation with the original color
                        const canvasElement: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_annotationCanvas_' + annotation.pageIndex);
                        if (canvasElement) {
                            this.pdfViewer.renderDrawing(canvasElement as HTMLCanvasElement, annotation.pageIndex);
                        }
                    }
                }
            }
            // Also check in nameTable
            if (this.pdfViewer.nameTable) {
                // If we have a specific hovered redaction ID, only reset that one
                if (this.hoveredRedactionId && this.pdfViewer.nameTable[this.hoveredRedactionId]) {
                    const annotation: PdfAnnotationBaseModel = this.pdfViewer.nameTable[this.hoveredRedactionId];
                    if (annotation && annotation.shapeAnnotationType === 'Redaction') {
                        // Remove overlay text
                        if (annotation.overlayText) {
                            this.pdfViewer.annotation.redactionOverlayTextModule.removeRedactionOverlayText(annotation);
                        }
                        // Reset fill color
                        if (annotation.originalFillColor) {
                            if (annotation.wrapper && annotation.wrapper.children && annotation.wrapper.children.length > 0) {
                                const opacity: number = annotation.markerOpacity > 1 ? annotation.markerOpacity / 100 :
                                    annotation.markerOpacity;
                                const fillColor: string = updateColorWithOpacity(annotation.originalFillColor, annotation.markerOpacity);
                                annotation.wrapper.children[0].style.fill = fillColor;
                                annotation.wrapper.children[0].style.strokeColor = annotation.markerBorderColor;
                                annotation.wrapper.children[0].style.opacity = opacity;
                            }
                            delete annotation.originalFillColor;
                        }
                        // Re-render the annotation with the original color
                        const canvasElement: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_annotationCanvas_' + annotation.pageIndex);
                        if (canvasElement) {
                            this.pdfViewer.renderDrawing(canvasElement as HTMLCanvasElement, annotation.pageIndex);
                        }
                    }
                } else {
                    // Otherwise check all annotations in the nameTable
                    for (const key in this.pdfViewer.nameTable) {
                        if (Object.prototype.hasOwnProperty.call(this.pdfViewer.nameTable, key)) {
                            const annotation: PdfAnnotationBaseModel = this.pdfViewer.nameTable[key as string];
                            if (annotation && annotation.shapeAnnotationType === 'Redaction') {
                                // Remove overlay text
                                if (annotation.overlayText) {
                                    this.pdfViewer.annotation.redactionOverlayTextModule.removeRedactionOverlayText(annotation);
                                }
                                // Reset fill color
                                if (annotation.originalFillColor) {
                                    if (annotation.wrapper && annotation.wrapper.children && annotation.wrapper.children.length > 0) {
                                        const opacity: number = annotation.markerOpacity > 1 ? annotation.markerOpacity / 100 :
                                            annotation.markerOpacity;
                                        const fillColor: string = updateColorWithOpacity(
                                            annotation.originalFillColor, annotation.markerOpacity);
                                        annotation.wrapper.children[0].style.fill = fillColor;
                                        annotation.wrapper.children[0].style.strokeColor = annotation.markerBorderColor;
                                        annotation.wrapper.children[0].style.opacity = opacity;
                                    }
                                    delete annotation.originalFillColor;
                                }
                                // Re-render the annotation with the original color
                                const canvasElement: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_annotationCanvas_' + annotation.pageIndex);
                                if (canvasElement) {
                                    this.pdfViewer.renderDrawing(canvasElement as HTMLCanvasElement, annotation.pageIndex);
                                }
                            }
                        }
                    }
                }
            }
            // Reset the hover state
            this.isRedactionHovered = false;
            this.hoveredRedactionId = '';
        }
    }

    /**
     * Constructor for RedactionAnnotation class
     * @param {PdfViewer} pdfviewer - The PDF Viewer instance
     * @param {PdfViewerBase} pdfViewerBase - The PDF Viewer Base instance
     */
    constructor(pdfviewer: PdfViewer, pdfViewerBase: PdfViewerBase) {
        this.pdfViewer = pdfviewer;
        this.pdfViewerBase = pdfViewerBase;
        this.initializeRedactionProperties();
    }

    /**
     * Initialize redaction properties with default values or from settings
     * @returns {void}
     * @private
     */
    private initializeRedactionProperties(): void {
        if (this.pdfViewer.redactionSettings) {
            this.redactionFillColor = this.pdfViewer.redactionSettings.markerFillColor || 'rgba(0, 0, 0, 1)';
            this.redactionMarkerFillColor = this.pdfViewer.redactionSettings.markerFillColor || 'rgba(255, 255, 255, 1)';
            this.redactionBorderColor = this.pdfViewer.redactionSettings.markerBorderColor || 'rgba(255, 0, 0, 1)';
            this.redactionOutlineOpacity = this.pdfViewer.redactionSettings.markerOpacity || 1;
        } else {
            this.redactionFillColor = 'rgba(0, 0, 0, 1)';
            this.redactionMarkerFillColor = 'rgba(255, 255, 255, 1)';
            this.redactionBorderColor = 'rgba(255, 0, 0, 1)';
            this.redactionOutlineOpacity = 1;
        }
        this.redactionPageNumbers = [];
    }

    /**
     * Render redaction annotations on the page
     * @param {RedactionAnnotationBase[]} redactionAnnotations - The redaction annotations to render
     * @param {number} pageNumber - The page number to render on
     * @param {boolean} isImportAction - Whether this is an import action
     * @param {boolean} isAnnotOrderAction - Whether this is an isAnnotOrderAction
     * @returns {void}
     * @private
     */
    public renderRedactionAnnotations(redactionAnnotations: RedactionAnnotationBase[] | IRedactionAnnotation[] | PdfAnnotationBaseModel,
                                      pageNumber: number, isImportAction?: boolean, isAnnotOrderAction?: boolean): void {
        let isAdded: boolean = false;
        // The caller passes either the imported payload list or a single client annotation model.
        // Split the two shapes up front so that each branch works with one concrete type.
        const importedAnnotations: RedactionAnnotationBase[] = Array.isArray(redactionAnnotations) ?
            redactionAnnotations as RedactionAnnotationBase[] : [];
        const singleAnnotation: PdfAnnotationBaseModel = Array.isArray(redactionAnnotations) ?
            null : redactionAnnotations as PdfAnnotationBaseModel;
        if (!isImportAction) {
            for (let p: number = 0; p < this.redactionPageNumbers.length; p++) {
                if (this.redactionPageNumbers[parseInt(p.toString(), 10)] === pageNumber) {
                    const pageAnnotations: IRedactionAnnotation[] = this.getAnnotations(pageNumber, null);
                    // Check if annotation already exists
                    if (pageAnnotations !== null && redactionAnnotations) {
                        for (let k: number = 0; k < pageAnnotations.length; k++) {
                            for (let l: number = 0; l < pageAnnotations.length; l++) {
                                const redactAnnot: RedactionAnnotationBase = importedAnnotations[l as number] ?
                                    importedAnnotations[l as number] : singleAnnotation as RedactionAnnotationBase;
                                const annotationName: string = redactAnnot.annotName ?
                                    redactAnnot.annotName : redactAnnot.AnnotName;
                                const pageAnnotation: IAnnotationParentContract = pageAnnotations[k as number];
                                const pageAnnotationName: string = pageAnnotation.annotName ?
                                    pageAnnotation.annotName : pageAnnotation.AnnotName;
                                if (pageAnnotationName && annotationName && pageAnnotationName === annotationName) {
                                    isAdded = true;
                                    break;
                                }
                            }
                            if (isAdded) {
                                break;
                            }
                        }
                    }
                    break;
                }
            }
        }
        if (redactionAnnotations && (!isAdded || isAnnotOrderAction)) {
            if (importedAnnotations.length > 0) {
                this.redactionPageNumbers.push(pageNumber);
                for (let i: number = 0; i < importedAnnotations.length; i++) {
                    const annotation: RedactionAnnotationBase = importedAnnotations[i as number];
                    annotation.annotationAddMode =
                        this.pdfViewer.annotationModule.findAnnotationMode(annotation, pageNumber, annotation.AnnotType);

                    let annotationObject: IRedactionAnnotation = {} as IRedactionAnnotation;
                    const position: AnnotBounds = annotation.Bound ?
                        annotation.Bound : annotation.Bounds as AnnotBounds;
                    const author: string = annotation.Author || '';

                    annotation.AnnotationSettings = annotation.AnnotationSettings ?
                        annotation.AnnotationSettings : this.pdfViewer.annotationModule.updateAnnotationSettings(annotation);
                    if (isImportAction) {
                        annotation.AnnotationSettings = { minHeight: 0, minWidth: 0,
                            // eslint-disable-next-line security/detect-object-injection
                            maxHeight: this.pdfViewerBase.pageSize[pageNumber].height,
                            // eslint-disable-next-line security/detect-object-injection
                            maxWidth: this.pdfViewerBase.pageSize[pageNumber].width,
                            isPrint: true, isLock: false
                        };
                    }

                    annotation.allowedInteractions = annotation.AllowedInteractions ?
                        annotation.AllowedInteractions as AllowedInteraction[] :
                        this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);

                    let isPrint: boolean = true;
                    if (!isNullOrUndefined(annotation.IsPrint)) {
                        isPrint = annotation.IsPrint;
                    } else {
                        isPrint = !isNullOrUndefined(annotation.isPrint) ?
                            annotation.isPrint : annotation.AnnotationSettings.isPrint;
                    }

                    if (annotation.IsLocked) {
                        annotation.AnnotationSettings.isLock = annotation.IsLocked;
                    }
                    let status: AnnotationStatus;
                    if (this.pdfViewerBase.isAnnotationImport) {
                        status = AnnotationStatus.NewlyAdded;
                    }
                    // Create redaction annotation object
                    annotationObject = {
                        shapeAnnotationType: 'Redaction',
                        author: author,
                        modifiedDate: annotation.ModifiedDate || new Date().toLocaleString(),
                        subject: annotation.Subject || '',
                        note: annotation.Note || '',
                        bounds: {
                            left: position.X,
                            top: position.Y,
                            width: position.Width,
                            height: position.Height,
                            right: position.Right,
                            bottom: position.Bottom
                        },
                        rotateAngle: annotation.RotateAngle || '0',
                        isLocked: annotation.IsLocked || false,
                        annotName: annotation.AnnotName,
                        pageNumber: pageNumber,
                        annotationSelectorSettings: annotation.AnnotationSelectorSettings || this.pdfViewer.annotationSelectorSettings,
                        customData: this.pdfViewer.annotation.getCustomData(annotation),
                        overlayText: annotation.OverlayText || '',
                        isRepeat: annotation.IsRepeat,
                        fontColor: annotation.FontColor || 'rgba(255, 0, 0, 1)',
                        fillColor: annotation.FillColor || 'rgba(0, 0, 0, 1)',
                        fontSize: annotation.FontSize || 14,
                        fontFamily: annotation.FontFamily || 'Helvetica',
                        textAlign: annotation.TextAlign || 'center',
                        markerFillColor: annotation.MarkerFillColor || 'rgba(255, 255, 255, 1)',
                        markerBorderColor: annotation.MarkerBorderColor || 'rgba(255, 0, 0, 1)',
                        markerOpacity: !isNullOrUndefined(annotation.MarkerOpacity) ? annotation.MarkerOpacity : 1,
                        opacity: !isNullOrUndefined(annotation.MarkerOpacity) ? (annotation.MarkerOpacity > 1
                            ? annotation.MarkerOpacity / 100
                            : annotation.MarkerOpacity) : 1,
                        annotationSettings: annotation.AnnotationSettings,
                        allowedInteractions: annotation.allowedInteractions,
                        isPrint: isPrint,
                        annotationId: annotation.AnnotName || '',
                        id: (annotation.Id || ('redaction' + this.redactionCount++) ||
                            this.pdfViewer.annotationModule.createGUID() || 'redaction_id') as string,
                        comments: this.pdfViewer.annotationModule.getAnnotationComments(
                            annotation.Comments, annotation, annotation.Author),
                        review: {
                            state: annotation.State, stateModel: annotation.StateModel,
                            modifiedDate: annotation.ModifiedDate, author: annotation.Author
                        } as PdfReview,
                        isCommentLock: false,
                        isReadonly: annotation.IsReadonly || false,
                        annotationIndex: annotation.AnnotationIndex,
                        originalName: annotation.OriginalName ?
                            annotation.OriginalName : null,
                        status: !isNullOrUndefined(annotation.Status) ?
                            annotation.Status : status
                    };

                    // Create PdfAnnotationBaseModel for redaction
                    const annot: PdfAnnotationBaseModel = {
                        author: author,
                        annotationIndex: annotation.AnnotationIndex,
                        modifiedDate: annotationObject.modifiedDate,
                        annotName: annotationObject.annotName,
                        pageIndex: pageNumber,
                        bounds: {
                            x: position.X,
                            y: position.Y,
                            width: position.Width,
                            height: position.Height
                        },
                        strokeColor: annotationObject.markerBorderColor,
                        fillColor: annotationObject.fillColor,
                        thickness: 1,
                        comments: this.pdfViewer.annotationModule.getAnnotationComments(
                            annotation.Comments, annotation, annotation.Author),
                        id: annotationObject.id,
                        shapeAnnotationType: 'Redaction',
                        annotType: 'Redaction',
                        subject: annotationObject.subject,
                        notes: annotationObject.note,
                        annotationSelectorSettings: annotationObject.annotationSelectorSettings,
                        annotationSettings: annotationObject.annotationSettings,
                        annotationAddMode: annotation.annotationAddMode,
                        allowedInteractions: annotation.allowedInteractions,
                        isLocked: annotation.IsLocked,
                        isPrint: isPrint,
                        overlayText: annotationObject.overlayText,
                        isRepeat: annotationObject.isRepeat,
                        markerFillColor: annotationObject.markerFillColor,
                        markerBorderColor: annotationObject.markerBorderColor || 'rgba(255, 0, 0, 1)',
                        markerOpacity: !isNullOrUndefined(annotation.MarkerOpacity) ? annotation.MarkerOpacity : 1,
                        opacity: annotationObject.opacity,
                        fontColor: annotationObject.fontColor,
                        fontSize: annotationObject.fontSize,
                        fontFamily: annotationObject.fontFamily,
                        textAlign: annotationObject.textAlign,
                        status: annotationObject.status
                    } as PdfAnnotationBaseModel;

                    // Add the annotation to the viewer
                    this.pdfViewer.add(annot as PdfAnnotationBase);

                    // // Draw the redaction annotation
                    this.drawRedactionAnnotation(pageNumber, annot);

                    // Store in session storage
                    this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_redaction', isImportAction);

                    // Fire annotation add event if needed
                    if (this.isAddAnnotationProgramatically) {
                        const settings: { shapeAnnotationType: string; markerBorderColor: string; markerFillColor: string;
                            opacity: number; overlayText: string; fontColor: string; fontSize: number; fontFamily: string;
                            textAlign: string; author: string; subject: string; modifiedDate: string; } = {
                            shapeAnnotationType: annotationObject.shapeAnnotationType,
                            markerBorderColor: annot.strokeColor,
                            markerFillColor: annotationObject.markerFillColor,
                            opacity: annot.opacity,
                            overlayText: annotationObject.overlayText || '',
                            fontColor: annotationObject.fontColor,
                            fontSize: annotationObject.fontSize || 14,
                            fontFamily: annotationObject.fontFamily,
                            textAlign: annotationObject.textAlign,
                            author: author,
                            subject: annotationObject.subject,
                            modifiedDate: annotationObject.modifiedDate
                        };
                        this.pdfViewer.fireAnnotationAdd(annot.pageIndex || 0, annot.annotName || '', 'Redaction', annot.bounds, settings);
                    }
                }
                if (this.pdfViewer.toolbarModule && this.pdfViewer.toolbarModule.redactionToolbarModule) {
                    this.pdfViewer.toolbarModule.redactionToolbarModule.showHideRedactIcon(true);
                }
            }
            else if (singleAnnotation && singleAnnotation.shapeAnnotationType &&
                singleAnnotation.shapeAnnotationType === 'Redaction') {
                const annotation: IRedactionAnnotation = this.createAnnotationObject(singleAnnotation);
                // The runtime value carries an empty string for annotations that are not form fields,
                // which is outside the declared `FormFieldAnnotationType` union.
                const formFieldAnnotationType: string = singleAnnotation.formFieldAnnotationType as string;
                if (!isNullOrUndefined(formFieldAnnotationType) && formFieldAnnotationType !== '') {
                    this.pdfViewer.annotationModule.isFormFieldShape = true;
                }
                else {
                    this.pdfViewer.annotationModule.isFormFieldShape = false;
                }
                if (annotation) {
                    this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotation, '_annotations_redaction', isImportAction);
                    this.pdfViewer.annotationModule.triggerAnnotationAdd(singleAnnotation);
                }
            }
        }
    }
    private createAnnotationObject(annotation: PdfAnnotationBaseModel): IRedactionAnnotation {
        let bounds: IRectangle;
        const annotationName: string = this.pdfViewer.annotation.createGUID();
        if (!annotation.formFieldAnnotationType) {
            const commentsDivid: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.addComments('redaction', (annotation.pageIndex + 1),
                                                                                                            annotation.shapeAnnotationType);
            if (commentsDivid) {
                const commentElement: HTMLElement = (this.pdfViewer.element as HTMLElement).querySelector('[id="' + commentsDivid + '"]');
                if (commentElement) {
                    commentElement.id = annotationName;
                }
            }
        }
        if (annotation.id) {
            const obj: PdfAnnotationBaseModel = this.pdfViewer.nameTable[annotation.id] as PdfAnnotationBaseModel;
            this.updateRedactionProperties(obj);
        }
        annotation.annotName = annotationName;
        if (annotation.wrapper.bounds) {
            bounds = {
                left: annotation.wrapper.bounds.x,
                top: annotation.wrapper.bounds.y, height: annotation.wrapper.bounds.height, width: annotation.wrapper.bounds.width,
                right: annotation.wrapper.bounds.right, bottom: annotation.wrapper.bounds.bottom
            };
        } else {
            bounds = {
                left: 0, top: 0, height: 0, width: 0, right: 0, bottom: 0
            };
        }
        const annotationObject: IRedactionAnnotation = {
            shapeAnnotationType: 'Redaction',
            status: AnnotationStatus.NewlyAdded,
            author: annotation.author,
            modifiedDate: annotation.modifiedDate || new Date().toLocaleString(),
            subject: annotation.subject || '',
            note: annotation.notes || '',
            bounds: bounds,
            rotateAngle: (annotation.rotateAngle || '0').toString(),
            isLocked: annotation.isLock || false,
            annotName: annotation.annotName,
            pageNumber: annotation.pageIndex,
            annotationSelectorSettings: annotation.annotationSelectorSettings || this.pdfViewer.annotationSelectorSettings,
            customData: this.pdfViewer.redactionSettings.customData || {},
            overlayText: annotation.overlayText || '',
            isRepeat: annotation.isRepeat,
            fontColor: annotation.fontColor || 'rgba(255, 0, 0, 1)',
            fillColor: annotation.fillColor || 'rgba(0, 0, 0, 1)',
            fontSize: annotation.fontSize || 14,
            fontFamily: annotation.fontFamily || 'Helvetica',
            textAlign: annotation.textAlign || 'center',
            markerFillColor: annotation.markerFillColor || 'rgba(255, 255, 255, 1)',
            markerBorderColor: annotation.markerBorderColor || 'rgba(255, 0, 0, 1)',
            markerOpacity: annotation.markerOpacity || 1,
            annotationSettings: annotation.annotationSettings,
            allowedInteractions: this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation) as AllowedInteraction[],
            isPrint: annotation.isPrint,
            annotationId: annotation.annotName || '',
            id: annotation.id || '',
            comments: annotation.comments,
            isCommentLock: annotation.isCommentLock,
            isReadonly: annotation.isReadonly || false,
            review: {
                state: '',
                stateModel: '' ,
                modifiedDate: this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime(),
                author: annotation.author
            } as PdfReview
        };
        this.updateRedactionProperties(annotationObject);
        return annotationObject;
    }

    private updateRedactionProperties(annotation: IRedactionAppearanceContract): void {
        if (!this.pdfViewer.redactionSettings) {
            return;
        }
        const rs: RedactionSettingsModel = this.pdfViewer.redactionSettings;
        annotation.fillColor = !isNullOrUndefined(rs.fillColor) ? rs.fillColor : !isNullOrUndefined(annotation.fillColor) ? annotation.fillColor : 'rgba(0, 0, 0, 1)';
        annotation.fontColor = !isNullOrUndefined(rs.fontColor) ? rs.fontColor : !isNullOrUndefined(annotation.fontColor) ? annotation.fontColor : 'rgba(255, 0, 0, 1)';
        annotation.isRepeat = !isNullOrUndefined(rs.isRepeat) ? rs.isRepeat :
            !isNullOrUndefined(annotation.isRepeat) ? annotation.isRepeat : false;
        annotation.overlayText = !isNullOrUndefined(rs.overlayText) ? rs.overlayText : !isNullOrUndefined(annotation.overlayText) ? annotation.overlayText : '';
        annotation.fontSize = !isNullOrUndefined(rs.fontSize) ? rs.fontSize :
            !isNullOrUndefined(annotation.fontSize) ? annotation.fontSize : 14;
        annotation.fontFamily = !isNullOrUndefined(rs.fontFamily) ? rs.fontFamily : !isNullOrUndefined(annotation.fontFamily) ? annotation.fontFamily : 'Helvetica';
        annotation.textAlign = !isNullOrUndefined(rs.textAlignment) ? rs.textAlignment : !isNullOrUndefined(annotation.textAlign) ? annotation.textAlign : 'center';
        annotation.markerFillColor = !isNullOrUndefined(rs.markerFillColor) ? rs.markerFillColor : !isNullOrUndefined(annotation.markerFillColor) ? annotation.markerFillColor : 'rgba(255, 255, 255, 1)';
        annotation.markerBorderColor = !isNullOrUndefined(rs.markerBorderColor) ? rs.markerBorderColor : !isNullOrUndefined(annotation.markerBorderColor) ? annotation.markerBorderColor : 'rgba(255, 0, 0, 1)';
        annotation.markerOpacity = !isNullOrUndefined(rs.markerOpacity) ? rs.markerOpacity :
            !isNullOrUndefined(annotation.markerOpacity) ? annotation.markerOpacity : 1;
    }
    private drawRedactionAnnotation(pageNumber: number, annotation: PdfAnnotationBaseModel, canvas?: HTMLCanvasElement): void {
        if (canvas) {
            this.pdfViewer.renderDrawing(canvas, pageNumber);
        } else {
            const canvasElement: HTMLElement = this.pdfViewerBase.getAnnotationCanvas('_annotationCanvas_', pageNumber);
            if (canvasElement) {
                this.pdfViewer.renderDrawing(canvasElement as HTMLCanvasElement, pageNumber);
            }
        }
    }

    /**
     * Get annotation settings specific to redaction
     * @param {IRedactionAppearanceContract} annotation - The annotation to get settings for
     * @returns {AnnotationBaseSettings} The annotation settings
     * @private
     */
    public getSettings(annotation: IRedactionAppearanceContract): AnnotationBaseSettings {
        const settings: AnnotationBaseSettings = {
            bounds: new AnnotBoundsRect(),
            markerFillColor: annotation.markerFillColor || this.redactionFillColor,
            markerBorderColor: annotation.markerBorderColor || this.redactionBorderColor,
            markerOpacity: annotation.markerOpacity || this.redactionOutlineOpacity,
            overlayText: annotation.overlayText || '',
            fontColor: annotation.fontColor || 'rgba(255, 0, 0, 1)',
            fontSize: annotation.fontSize || 14,
            fontFamily: annotation.fontFamily || 'Helvetica',
            textAlignment: annotation.textAlign || 'center'
        };
        return settings;
    }

    /**
     * Set annotation type to Redaction
     * @param {AnnotationType} type - The annotation type
     * @returns {void}
     * @private
     */
    public setAnnotationType(type: AnnotationType): void {
        if (type === 'Redaction') {
            this.initializeRedactionProperties();
            // this.pdfViewerBase.disableTextSelectionMode();

            const modifiedDate: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            const author: string = (this.pdfViewer.annotationSettings.author !== 'Guest') ?
                this.pdfViewer.annotationSettings.author :
                (this.pdfViewer.redactionSettings && this.pdfViewer.redactionSettings.author) ?
                    this.pdfViewer.redactionSettings.author : 'Guest';
            const opacity: number = this.pdfViewer.redactionSettings.markerOpacity ? (this.pdfViewer.redactionSettings.markerOpacity > 1 ?
                (this.pdfViewer.redactionSettings.markerOpacity / 100) : this.pdfViewer.redactionSettings.markerOpacity) : 1;
            this.pdfViewer.drawingObject = {
                shapeAnnotationType: 'Redaction',
                // type: 'Redaction',
                strokeColor: this.redactionBorderColor,
                fillColor: this.pdfViewer.redactionSettings.fillColor || 'rgba(0, 0, 0, 1)',
                fontColor: this.pdfViewer.redactionSettings.fontColor || 'rgba(255, 0, 0, 1)',
                opacity: opacity,
                notes: '',
                thickness: 1,
                fontSize: 14,
                fontFamily: 'Helvetica',
                borderDashArray: [],
                textAlign: 'center',
                modifiedDate: modifiedDate,
                author: author,
                subject: 'Redaction',
                overlayText: this.pdfViewer.redactionSettings.overlayText || '',
                markerFillColor: this.redactionMarkerFillColor,
                markerBorderColor: this.redactionBorderColor,
                markerOpacity: this.redactionOutlineOpacity,
                isCommentLock: false
            };
            this.pdfViewer.tool = 'DrawTool';
        }
    }

    /**
     * Update redaction annotation collections
     * @param {RedactionAnnotationBase} annotation - The annotation to update
     * @param {number} pageNumber - The page number
     * @returns {IRedactionAnnotation | null} The updated annotation object
     * @private
     */
    public updateRedactionAnnotationCollections(annotation: RedactionAnnotationBase, pageNumber: number): IRedactionAnnotation | null {
        let currentAnnotObject: IRedactionAnnotation | null = null;
        if (annotation) {
            let isLock: boolean = false;
            if (annotation.IsLocked) {
                isLock = annotation.IsLocked;
            }
            const author: string = annotation.Author || '';
            const allowedInteractions: AllowedInteraction[] = (annotation.AllowedInteractions as AllowedInteraction[]) ||
                this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
            const annotationBound: AnnotBounds = annotation.Bound;
            if (annotationBound) {
                const annotationObject: IRedactionAnnotation = {
                    id: 'redaction' + this.redactionCount++,
                    shapeAnnotationType: 'Redaction',
                    annotationIndex: annotation.AnnotationIndex,
                    author: author,
                    modifiedDate: annotation.ModifiedDate || new Date().toLocaleString(),
                    subject: annotation.Subject || '',
                    note: annotation.Note || '',
                    overlayText: annotation.OverlayText || '',
                    fontColor: annotation.FontColor || 'rgba(255, 0, 0, 1)',
                    fontSize: annotation.FontSize || 14,
                    fontFamily: annotation.FontFamily || 'Helvetica',
                    textAlign: annotation.TextAlign || 'center',
                    markerFillColor: annotation.MarkerFillColor || 'rgba(255, 255, 255, 1)',
                    markerBorderColor: annotation.MarkerBorderColor || 'rgba(255, 0, 0, 1)',
                    markerOpacity: annotation.MarkerOpacity || 1,
                    fillColor: annotation.fillColor || 'rgba(0, 0, 0, 1)',
                    isRepeat: annotation.IsRepeat || false,
                    bounds: {
                        left: annotationBound.X,
                        top: annotationBound.Y,
                        width: annotationBound.Width,
                        height: annotationBound.Height,
                        right: annotationBound.Right,
                        bottom: annotationBound.Bottom
                    },
                    rotateAngle: annotation.RotateAngle || '0',
                    isLocked: isLock,
                    annotationId: annotation.AnnotName,
                    pageNumber: pageNumber,
                    customData: this.pdfViewer.annotation.getCustomData(annotation),
                    allowedInteractions: allowedInteractions,
                    annotName: annotation.AnnotName,
                    annotationSelectorSettings: this.getSelector('Redaction', annotation.Subject),
                    annotationSettings: annotation.AnnotationSettings ||
                    // eslint-disable-next-line security/detect-object-injection
                        { minWidth: 0, minHeight: 0, maxHeight: this.pdfViewerBase.pageSize[pageNumber].height,
                            // eslint-disable-next-line security/detect-object-injection
                            maxWidth: this.pdfViewerBase.pageSize[pageNumber].width, isPrint: true, isLock: false },
                    isPrint: annotation.IsPrint !== undefined ? annotation.IsPrint : true,
                    comments: annotation.Comments ? this.pdfViewer.annotationModule.getAnnotationComments(
                        annotation.Comments, annotation, annotation.Author) : [],
                    review: {
                        state: annotation.State,
                        stateModel: annotation.StateModel,
                        modifiedDate: annotation.ModifiedDate,
                        author: annotation.Author
                    },
                    isCommentLock: annotation.IsCommentLock,
                    // Add the missing properties:
                    isReadonly: annotation.IsReadonly || false
                };
                if (annotationObject.isLocked) {
                    annotationObject.annotationSettings.isLock = annotationObject.isLocked;
                }
                currentAnnotObject = annotationObject;
            }
        }
        return currentAnnotObject;
    }

    /**
     * Modify redaction annotation in collection
     * @param {string} property - The property to modify
     * @param {number} pageNumber - The page number
     * @param {PdfAnnotationBaseModel} annotationBase - The annotation to modify
     * @returns {IRedactionAnnotation | null} The modified annotation
     * @private
     */
    public modifyInCollection(property: string, pageNumber: number, annotationBase: PdfAnnotationBaseModel): IRedactionAnnotation | null {
        // The runtime value carries an empty string for annotations that are not form fields,
        // which is outside the declared `FormFieldAnnotationType` union.
        const formFieldAnnotationType: string = annotationBase.formFieldAnnotationType as string;
        if (!isNullOrUndefined(formFieldAnnotationType) && formFieldAnnotationType !== '') {
            this.pdfViewer.annotationModule.isFormFieldShape = true;
        } else {
            this.pdfViewer.annotationModule.isFormFieldShape = false;
        }
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        let currentAnnotObject: IRedactionAnnotation | null = null;

        if (annotationBase) {
            if (property === 'bounds') {
                this.pdfViewer.annotationModule.stickyNotesAnnotationModule.updateAnnotationModifiedDate(annotationBase, true);
            }
        }
        const pageAnnotations: IRedactionAnnotation[] = this.getAnnotations(pageNumber, null);
        if (pageAnnotations != null && annotationBase) {
            for (let i: number = 0; i < pageAnnotations.length; i++) {
                if (annotationBase.id === pageAnnotations[i as number].id ||
                    annotationBase.annotName === pageAnnotations[i as number].annotName) {
                    if (property === 'bounds') {
                        pageAnnotations[i as number].bounds = {
                            // x: annotationBase.bounds.x,
                            // y: annotationBase.bounds.y,
                            left: annotationBase.bounds.x,
                            top: annotationBase.bounds.y,
                            height: annotationBase.bounds.height,
                            width: annotationBase.bounds.width,
                            right: annotationBase.bounds.right ? annotationBase.bounds.right : annotationBase.wrapper.bounds.right,
                            bottom: annotationBase.bounds.bottom ? annotationBase.bounds.bottom : annotationBase.wrapper.bounds.bottom
                        };
                    } else if (property === 'fillColor') {
                        pageAnnotations[i as number].fillColor = annotationBase.fillColor;
                    } else if (property === 'useOverlayText') {
                        pageAnnotations[i as number].useOverlayText = annotationBase.useOverlayText;
                    } else if (property === 'isRepeat') {
                        pageAnnotations[i as number].isRepeat = annotationBase.isRepeat;
                    } else if (property === 'fill') {
                        pageAnnotations[i as number].markerFillColor = annotationBase.wrapper.children[0].style.fill;
                    } else if (property === 'stroke') {
                        pageAnnotations[i as number].markerBorderColor = annotationBase.wrapper.children[0].style.strokeColor;
                    } else if (property === 'opacity') {
                        pageAnnotations[i as number].markerOpacity = annotationBase.markerOpacity;
                    } else if (property === 'overlayText') {
                        pageAnnotations[i as number].overlayText = annotationBase.overlayText;
                    } else if (property === 'fontColor') {
                        pageAnnotations[i as number].fontColor = annotationBase.fontColor;
                    } else if (property === 'fontSize') {
                        pageAnnotations[i as number].fontSize = annotationBase.fontSize;
                    } else if (property === 'fontFamily') {
                        pageAnnotations[i as number].fontFamily = annotationBase.fontFamily;
                    } else if (property === 'textAlign') {
                        pageAnnotations[i as number].textAlign = annotationBase.textAlign;
                    } else if (property === 'notes') {
                        pageAnnotations[i as number].note = annotationBase.notes;
                    } else if (property === 'delete') {
                        currentAnnotObject = pageAnnotations.splice(i, 1)[0];
                        // Preserve the position in annotation module map for re-insertion during collaborative modify
                        if (currentAnnotObject && currentAnnotObject.annotName && this.pdfViewer.annotation.isModifyAction) {
                            this.pdfViewer.annotation.storedAnnotationIndexes.set(currentAnnotObject.annotName, i);
                        }
                        break;
                    } else if (property === 'isLock') {
                        if (pageAnnotations[i as number].annotationSettings) {
                            pageAnnotations[i as number].annotationSettings.isLock = annotationBase.isLock;
                        }
                        pageAnnotations[i as number].isLock = annotationBase.isLock;
                    } else if (property === 'allowedInteractions') {
                        pageAnnotations[i as number].allowedInteractions = annotationBase.allowedInteractions;
                    } else if (property === 'isPrint') {
                        if (pageAnnotations[i as number].annotationSettings) {
                            pageAnnotations[i as number].annotationSettings.isPrint = annotationBase.isPrint;
                        }
                        pageAnnotations[i as number].isPrint = annotationBase.isPrint;
                    }
                    if (pageAnnotations[i as number].status !== 'NewlyAdded') {
                        pageAnnotations[i as number].status = AnnotationStatus.ExistingModified;
                    }
                    this.pdfViewer.annotationModule.storeAnnotationCollections(pageAnnotations[i as number], pageNumber);
                }
            }
            this.manageAnnotations(pageAnnotations, pageNumber);
        }
        return currentAnnotObject;
    }

    /**
     * Add redaction annotation to collection
     * @param {number} pageNumber - The page number
     * @param {IRedactionAnnotation} annotationBase - The annotation to add
     * @returns {void} - void
     * @private
     */
    public addInCollection(pageNumber: number, annotationBase: IRedactionAnnotation): void {
        const pageAnnotations: IRedactionAnnotation[] = this.getAnnotations(pageNumber, null);
        if (pageAnnotations) {
            pageAnnotations.push(annotationBase);
        }
        this.manageAnnotations(pageAnnotations, pageNumber);
    }

    /**
     * Manage annotations in storage
     * @param {IRedactionAnnotation[]} pageAnnotations - The annotations for the page
     * @param {number} pageNumber - The page number
     * @returns {void} - void
     * @private
     */
    private manageAnnotations(pageAnnotations: IRedactionAnnotation[], pageNumber: number): void {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_redaction');
        if (storeObject) {
            this.pdfViewer.annotationsCollection.delete(this.pdfViewerBase.documentId + '_annotations_redaction');
            const index: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageNumber);
            if (index != null && storeObject[parseInt(index.toString(), 10)]) {
                storeObject[parseInt(index.toString(), 10)].annotations = pageAnnotations;
            }
            this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_redaction', storeObject);
        }
    }

    /**
     * Save imported redaction annotations
     * @param {RedactionAnnotationBase} annotation - The annotation to save
     * @param {number} pageIndex - The page index
     * @returns {void} - void
     * @private
     */
    public saveImportedRedactionAnnotations(annotation: RedactionAnnotationBase, pageIndex: number): void {
        if (annotation) {
            const annotationObject: IRedactionAnnotation = {
                shapeAnnotationType: 'Redaction',
                annotationIndex: annotation.AnnotationIndex,
                status: annotation.status,
                author: annotation.Author || '',
                modifiedDate: annotation.ModifiedDate || new Date().toLocaleString(),
                subject: annotation.Subject || '',
                note: annotation.Note || '',
                bounds: {
                    // x: annotation.Bounds.X,
                    // y: annotation.Bounds.Y,
                    left: (annotation.Bounds as AnnotBounds).X,
                    top: (annotation.Bounds as AnnotBounds).Y,
                    width: (annotation.Bounds as AnnotBounds).Width,
                    height: (annotation.Bounds as AnnotBounds).Height,
                    right: (annotation.Bounds as AnnotBounds).X + (annotation.Bounds as AnnotBounds).Width,
                    bottom: (annotation.Bounds as AnnotBounds).Y + (annotation.Bounds as AnnotBounds).Height
                },
                rotateAngle: annotation.RotateAngle || '0',
                isLocked: annotation.IsLocked || false,
                annotName: annotation.AnnotName,
                pageNumber: pageIndex,
                annotationId: annotation.AnnotName,
                annotationSelectorSettings: annotation.AnnotationSelectorSettings || this.pdfViewer.annotationSelectorSettings,
                customData: this.pdfViewer.annotation.getCustomData(annotation),
                overlayText: annotation.OverlayText || '',
                isRepeat: annotation.IsRepeat || false,
                fontColor: annotation.FontColor || 'rgba(255, 0, 0, 1)',
                fillColor: annotation.FillColor || 'rgba(0, 0, 0, 1)',
                fontSize: annotation.FontSize || 14,
                fontFamily: annotation.FontFamily || 'Helvetica',
                textAlign: annotation.TextAlign || 'center',
                markerFillColor: annotation.MarkerFillColor || 'rgba(255, 255, 255, 1)',
                markerBorderColor: annotation.MarkerBorderColor || 'rgba(255, 0, 0, 1)',
                markerOpacity: annotation.MarkerOpacity || 1,
                isPrint: annotation.IsPrint !== undefined ? annotation.IsPrint : true,
                id: (annotation.Id ||
                    this.pdfViewer.annotationModule.createGUID() || 'redaction_id') as string,
                comments: this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation, annotation.Author),
                review: {
                    state: annotation.State,
                    stateModel: annotation.StateModel,
                    modifiedDate: annotation.ModifiedDate,
                    author: annotation.Author
                },
                isCommentLock: annotation.IsCommentLock || false,
                isReadonly: annotation.IsReadonly || false,
                annotationSettings: annotation.AnnotationSettings || this.pdfViewer.annotationModule.updateAnnotationSettings(annotation),
                allowedInteractions: (annotation.AllowedInteractions as AllowedInteraction[]) ||
                    this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation)
            };

            // Create PdfAnnotationBaseModel for redaction
            const annot: PdfAnnotationBaseModel = {
                author: annotationObject.author,
                annotationIndex: annotationObject.annotationIndex,
                modifiedDate: annotationObject.modifiedDate,
                annotName: annotationObject.annotName,
                pageIndex: pageIndex,
                bounds: {
                    left: (annotationObject.bounds as IRectangle).left,
                    top: (annotationObject.bounds as IRectangle).top,
                    width: (annotationObject.bounds as IRectangle).width,
                    height: (annotationObject.bounds as IRectangle).height
                },
                strokeColor: annotationObject.markerBorderColor,
                fillColor: annotationObject.fillColor,
                opacity: annotationObject.markerOpacity,
                thickness: 1,
                id: annotationObject.annotName,
                shapeAnnotationType: 'Redaction',
                annotType: 'Redaction',
                subject: annotationObject.subject,
                notes: annotationObject.note,
                annotationSelectorSettings: annotationObject.annotationSelectorSettings,
                annotationSettings: annotationObject.annotationSettings,
                annotationAddMode: 'Imported Annotation',
                isLocked: annotationObject.isLocked,
                isPrint: annotationObject.isPrint,
                overlayText: annotationObject.overlayText,
                isRepeat: annotationObject.isRepeat,
                markerFillColor: annotationObject.markerFillColor,
                markerBorderColor: annotationObject.markerBorderColor,
                markerOpacity: annotationObject.markerOpacity,
                fontColor: annotationObject.fontColor,
                fontSize: annotationObject.fontSize,
                fontFamily: annotationObject.fontFamily,
                textAlign: annotationObject.textAlign
            } as PdfAnnotationBaseModel;

            // Add the annotation to the viewer
            this.pdfViewer.add(annot as PdfAnnotationBase);

            // Store in session storage
            this.pdfViewer.annotationModule.storeAnnotations(pageIndex, annotationObject, '_annotations_redaction');
        }
    }

    /**
     * Get selector settings for redaction annotation
     * @param {string} type - The annotation type
     * @param {string} subject - The annotation subject
     * @returns {AnnotationSelectorSettingsModel} The selector settings
     * @private
     */
    private getSelector(type: string, subject: string): AnnotationSelectorSettingsModel {
        return {
            resizerShape: 'Square',
            resizerSize: 8,
            resizerFillColor: '#FF4081',
            resizerBorderColor: '#FF4081',
            selectionBorderColor: '#FF4081'
        };
    }

    /**
     * Save redaction annotations to JSON format for export
     * @returns {string} JSON string of redaction annotations
     * @private
     */
    public saveRedactionAnnotations(): string {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_redaction');
        const annotations: TSerializedRedaction[][] = [];
        for (let j: number = 0; j < this.pdfViewerBase.pageCount; j++) {
            annotations[j as number] = [];
        }
        if (storeObject && !this.pdfViewer.annotationSettings.skipDownload) {
            const annotationCollection: IPageAnnotations[] = JSON.parse(JSON.stringify(storeObject)) as IPageAnnotations[];
            for (let i: number = 0; i < annotationCollection.length; i++) {
                let newArray: TSerializedRedaction[] = [];
                const pageAnnotationObject: IPageAnnotations = annotationCollection[i as number];
                if (pageAnnotationObject) {
                    const serializedAnnotations: TSerializedRedaction[] = [];
                    for (let z: number = 0; pageAnnotationObject.annotations.length > z; z++) {
                        if (this.pdfViewer.printModule && this.pdfViewer.printModule.canPrint &&
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)].isPrint === false) {
                            pageAnnotationObject.annotations.splice(parseInt(z.toString(), 10), 1);
                            z--;
                            continue;
                        }
                        this.pdfViewer.annotationModule.updateModifiedDate(pageAnnotationObject.annotations[z as number]);
                        let bounds: PdfBoundsModel =
                            (pageAnnotationObject.annotations[z as number] as IRedactionAnnotation).bounds as PdfBoundsModel;
                        if (((pageAnnotationObject.annotations[z as number] as IRedactionAnnotation).bounds as IRectangle[]).length > 1) {
                            bounds = (this.combineBounds(pageAnnotationObject.annotations[z as number] as IRedactionAnnotation,
                                                         true)) as PdfBoundsModel;
                        }
                        const redactionAnnotation: IRedactionAnnotation =
                            pageAnnotationObject.annotations[z as number] as IRedactionAnnotation;
                        // Convert properties to the expected format. The bounds are written as
                        // JSON text into the export record, the stored annotation keeps its rectangle.
                        const serializedBounds: string = JSON.stringify(this.pdfViewer.annotation
                            .getBounds(bounds as IRectangle, pageAnnotationObject.pageIndex));
                        const markerFillColorString: string = redactionAnnotation.markerFillColor || '';
                        redactionAnnotation.markerFillColor =
                            JSON.stringify(this.getRgbCode(markerFillColorString));

                        const markerBorderColorString: string = redactionAnnotation.markerBorderColor || '';
                        redactionAnnotation.markerBorderColor =
                            JSON.stringify(this.getRgbCode(markerBorderColorString));

                        const fillColorString: string = pageAnnotationObject.annotations[z as number].fillColor || '';
                        pageAnnotationObject.annotations[z as number].fillColor = JSON.stringify(this.getRgbCode(fillColorString));

                        const opacity: number = redactionAnnotation.markerOpacity > 1 ?
                            redactionAnnotation.markerOpacity / 100 :
                            redactionAnnotation.markerOpacity;
                        redactionAnnotation.markerOpacity = opacity;

                        if (redactionAnnotation.fontColor) {
                            const fontColorString: string = redactionAnnotation.fontColor || '';
                            redactionAnnotation.fontColor = JSON.stringify(this.getRgbCode(fontColorString));
                        }
                        if (isNullOrUndefined(pageAnnotationObject.annotations[z as number].status) && this.pdfViewerBase.canRedact) {
                            pageAnnotationObject.annotations[z as number].status = AnnotationStatus.ExistingModified;
                        }
                        serializedAnnotations.push({ ...redactionAnnotation, bounds: serializedBounds });
                    }
                    newArray = serializedAnnotations;
                }
                annotations[pageAnnotationObject.pageIndex] = newArray;
            }
        }
        return JSON.stringify(annotations);
    }


    /**
     * Save redaction annotations to JSON format for export
     * @param {IRedactionAnnotation} newAnnotation - new annotation
     * @param {boolean} canSaved - can saved
     * @private
     * @returns {PdfBoundsModel[]} - JSON string of redaction annotations
     */
    public combineBounds(newAnnotation: IRedactionAnnotation, canSaved?: boolean): PdfBoundsModel[] {
        const combineBounds: PdfBoundsModel[] = [];
        let newBounds: IAnnotationBoundsContract[] = [];
        let x: number = 0;
        let y: number = 0;
        let width: number = 0;
        let height: number = 0;
        let currentTop: number = 0;
        let nextTop: number = 0;
        let currentLeft: number = 0;
        let nextLeft: number = 0;
        let currentRotation: number = 0;
        let isEqual: boolean = false;
        for (let i: number = 0; i < (newAnnotation.bounds as IRectangle[]).length; i++) {
            const newAnnotationBounds: IAnnotationBoundsContract = (newAnnotation.bounds as IRectangle[])[parseInt(i.toString(), 10)];
            const nextAnnotationBounds: IAnnotationBoundsContract = (newAnnotation.bounds as IRectangle[])[i + 1];
            currentTop = newAnnotationBounds.top ?
                newAnnotationBounds.top : newAnnotationBounds.Top;
            nextTop = !isNullOrUndefined(nextAnnotationBounds) ? nextAnnotationBounds.top ?
                nextAnnotationBounds.top : nextAnnotationBounds.Top : 0;
            currentLeft = newAnnotationBounds.left ?
                newAnnotationBounds.left : newAnnotationBounds.Left;
            nextLeft = !isNullOrUndefined(nextAnnotationBounds) ? nextAnnotationBounds.left ?
                nextAnnotationBounds.left : nextAnnotationBounds.Left : 0;
            const pageIndex: number = newAnnotation.pageNumber ? newAnnotation.pageNumber : newAnnotation.pageIndex as number;
            // eslint-disable-next-line security/detect-object-injection
            const pageRotate: number = this.pdfViewerBase.pageSize[pageIndex].rotation as number;
            currentRotation = !isNullOrUndefined(newAnnotationBounds.rotation) ? newAnnotationBounds.rotation as number :
                pageRotate ? pageRotate : 0;
            const rotation180Exists: boolean = (currentRotation === 0) || (currentRotation === 2) || (currentRotation === 180);
            if (rotation180Exists) {
                const currentRight: number = newAnnotationBounds.right ?
                    newAnnotationBounds.right : newAnnotationBounds.Right;
                const nextRight: number = !isNullOrUndefined(nextAnnotationBounds) ?
                    nextAnnotationBounds.right ? nextAnnotationBounds.right : nextAnnotationBounds.Right : 0;
                isEqual = ((nextRight === 0 || Math.abs(currentLeft - nextRight) < 0.5) ||
                    (nextLeft === 0 || Math.abs(currentRight - nextLeft) < 0.5));
            }
            else {
                const currentBottom: number = newAnnotationBounds.bottom ? newAnnotationBounds.bottom :
                    newAnnotationBounds.Bottom;
                const nextBottom: number = !isNullOrUndefined(nextAnnotationBounds) ? nextAnnotationBounds.bottom ?
                    nextAnnotationBounds.bottom : nextAnnotationBounds.Bottom : 0;
                isEqual = (nextBottom === 0 || (Math.abs(nextBottom - currentTop) < 0.5) || Math.abs(nextTop - currentBottom) < 0.5);
            }
            if ((newAnnotation.bounds as IRectangle[]).length > 1 && i < (newAnnotation.bounds as IRectangle[]).length - 1 &&
                (currentTop === nextTop || currentLeft === nextLeft) && isEqual) {
                newBounds.push(newAnnotationBounds);
            } else {
                if (i === (newAnnotation.bounds as IRectangle[]).length - 1 || (newAnnotation.bounds as IRectangle[]).length >= 1) {
                    newBounds.push(newAnnotationBounds);
                }
                if (newBounds.length >= 1) {
                    x = newBounds.reduce((min: number, rect: IAnnotationBoundsContract) => (rect.left ? rect.left :
                        rect.Left || 0) < min ?
                        (rect.left ? rect.left : rect.Left || 0) : min, Infinity);
                    y = newBounds.reduce((min: number, rect: IAnnotationBoundsContract) => (rect.top ? rect.top :
                        rect.Top || 0) < min ?
                        (rect.top ? rect.top : rect.Top || 0) : min, Infinity);
                    if (!this.pdfViewerBase.clientSideRendering || rotation180Exists) {
                        if (!rotation180Exists) {
                            width = newBounds[0].width ? newBounds[0].width : newBounds[0].Width;
                        }
                        else {
                            height = newBounds[0].height ? newBounds[0].height : newBounds[0].Height;
                        }
                        for (let j: number = 0; j < newBounds.length; j++) {
                            const currentBounds: IAnnotationBoundsContract = newBounds[parseInt(j.toString(), 10)];
                            if (!rotation180Exists) {
                                height += currentBounds.height ?
                                    currentBounds.height : currentBounds.Height;
                            }
                            else if ((!isNaN(currentBounds.width) && currentBounds.width > 0) ||
                                (!isNaN(currentBounds.Width) &&
                                currentBounds.Width > 0)) {
                                width += currentBounds.width ?
                                    currentBounds.width : currentBounds.Width;
                            }
                        }
                    }
                    else {
                        width += newBounds[0].width ? newBounds[0].width : newBounds[0].Width;
                        height = newBounds.reduce((sum: number, rect: IAnnotationBoundsContract) => sum + (rect.height ? rect.height :
                            rect.Height || 0), 0);
                    }
                    if (width !== 0 && height !== 0) {
                        const zoomFactor: number = this.pdfViewerBase.getZoomFactor();
                        const factor: number = canSaved ? 1 : zoomFactor;
                        const bounds: PdfBoundsModel = {
                            x: this.getMagnifiedValue(x - 0.5, factor),
                            y: this.getMagnifiedValue(y - 0.5, factor),
                            width: this.getMagnifiedValue(width + 0.5, factor),
                            height: this.getMagnifiedValue(height + 0.5, factor),
                            left: this.getMagnifiedValue(x - 0.5, factor),
                            top: this.getMagnifiedValue(y - 0.5, factor)
                        };
                        combineBounds.push(bounds);
                    }
                    newBounds = [];
                    width = 0;
                    height = 0;
                }
            }
        }
        return combineBounds;
    }

    /**
     * @private
     * @returns {void}
     */
    public deleteTextRedactAnnotation(): void {
        if (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.annotations) {
            return;
        }
        if (this.pdfViewer.toolbarModule && this.pdfViewer.toolbarModule.redactionToolbarModule) {
            this.pdfViewer.toolbarModule.redactionToolbarModule.clear();
        }
        const textMarkUpModule: TextMarkupAnnotation = this.pdfViewer.annotationModule.textMarkupAnnotationModule;
        if (textMarkUpModule.currentTextMarkupAnnotation) {
            let isLock: boolean = false;
            if (textMarkUpModule.currentTextMarkupAnnotation.annotationSettings) {
                isLock = textMarkUpModule.currentTextMarkupAnnotation.annotationSettings.isLock;
                if (this.pdfViewer.annotationModule.checkAllowedInteractions('Delete', textMarkUpModule.currentTextMarkupAnnotation)) {
                    isLock = false;
                }
            }
            if (!isLock) {
                let deletedAnnotation: IRedactionAnnotation = null;
                textMarkUpModule.showHideDropletDiv(true);
                const pageAnnotations: IRedactionAnnotation[] =
                    this.getAnnotations(textMarkUpModule.selectTextMarkupCurrentPage, null);
                if (pageAnnotations) {
                    for (let i: number = 0; i < pageAnnotations.length; i++) {
                        if (textMarkUpModule.currentTextMarkupAnnotation.annotName ===
                            pageAnnotations[parseInt(i.toString(), 10)].annotName) {
                            deletedAnnotation = pageAnnotations.splice(i, 1)[0];
                            this.pdfViewer.annotationModule.addAction(textMarkUpModule.selectTextMarkupCurrentPage, i, deletedAnnotation, 'Text Markup Deleted', null);
                            textMarkUpModule.currentAnnotationIndex = i;
                            this.pdfViewer.annotation.stickyNotesAnnotationModule.findPosition(deletedAnnotation, 'textMarkup');
                            const removeDiv: HTMLElement = document.getElementById(deletedAnnotation.annotName);
                            if (removeDiv) {
                                if (removeDiv.parentElement.childElementCount === 1) {
                                    this.pdfViewer.annotationModule.stickyNotesAnnotationModule.updateAccordionContainer(removeDiv);
                                } else {
                                    removeDiv.remove();
                                }
                            }
                        }
                    }
                    this.pdfViewer.annotationModule.updateAnnotationCollection(textMarkUpModule.currentTextMarkupAnnotation);
                    this.manageAnnotations(pageAnnotations, textMarkUpModule.selectTextMarkupCurrentPage);
                    this.pdfViewer.annotationModule.updateImportAnnotationCollection(textMarkUpModule.currentTextMarkupAnnotation, textMarkUpModule.currentTextMarkupAnnotation.pageNumber, 'Redaction');
                    const annotationId: string = textMarkUpModule.currentTextMarkupAnnotation.annotName;
                    const annotationBounds: IRedactionAnnotation['bounds'] =
                        textMarkUpModule.currentTextMarkupAnnotation.bounds as IRedactionAnnotation['bounds'];
                    textMarkUpModule.currentTextMarkupAnnotation = null;
                    this.pdfViewer.annotationModule.renderAnnotations(textMarkUpModule.selectTextMarkupCurrentPage, null, null, null);
                    this.pdfViewerBase.updateDocumentEditedProperty(true);
                    textMarkUpModule.currentAnnotationIndex = null;
                    textMarkUpModule.selectTextMarkupCurrentPage = null;
                    if (Browser.isDevice && !this.pdfViewer.enableDesktopMode) {
                        this.pdfViewer.toolbarModule.annotationToolbarModule.hideMobileAnnotationToolbar();
                        this.pdfViewer.toolbarModule.showToolbar(true);
                    }
                }
            }
        }
    }

    /**
     * @param {MouseEvent} event - It describes about the event
     * @private
     * @returns {void}
     */
    public onTextRedactMouseMove(event: MouseEvent): void {
        const eventTarget: HTMLElement = event.target as HTMLElement;
        let pageIndex: number = parseInt(eventTarget.id.split('_text_')[1], 10) || parseInt(eventTarget.id.split('_textLayer_')[1], 10) || parseInt(eventTarget.id.split('_annotationCanvas_')[1], 10);
        if (event.target && (eventTarget.id.indexOf('_text') > -1 || eventTarget.id.indexOf('_annotationCanvas') > -1 || eventTarget.classList.contains('e-pv-hyperlink')) && this.pdfViewer.annotation) {
            pageIndex = this.pdfViewer.annotation.getEventPageNumber(event);
            const canvas: HTMLElement = this.pdfViewerBase.getElement('_annotationCanvas_' + pageIndex);
            const currentAnnot: IRedactionAnnotation = this.getCurrentMarkupAnnotation(event.clientX, event.clientY, pageIndex, canvas);
            if (currentAnnot) {
                let annotObject: PdfAnnotationBaseModel;
                const annotationKeys: string[] = Object.keys(this.pdfViewer.nameTable);
                for (let i: number = 0; i < annotationKeys.length; i++) {
                    annotObject = this.pdfViewer.nameTable[annotationKeys[parseInt(i.toString(), 10)]];
                    if (!isNullOrUndefined(annotObject) && currentAnnot.annotationId === annotObject.annotName){
                        annotObject = this.pdfViewer.nameTable[annotationKeys[parseInt(i.toString(), 10)]];
                        break;
                    }
                }
                this.handleRedactionHover(annotObject, (annotObject as { pageNumber: number }).pageNumber, currentAnnot);
                this.pdfViewerBase.isRedactionMousedOver = true;
            }
            else {
                this.resetRedactionHover();
                this.pdfViewerBase.isRedactionMousedOver = false;
            }
        }
    }

    /**
     * @param {TouchEvent} event - It describes about the event
     * @private
     * @returns {void}
     */
    public onTextRedactAnnotationTouchEnd(event: TouchEvent): void {
        const pageNumber: number = this.pdfViewer.annotationModule.getEventPageNumber(event);
        if (!isNullOrUndefined(pageNumber) && !isNaN(pageNumber)) {
            this.pdfViewer.annotationModule.textMarkupAnnotationModule.clearCurrentAnnotationSelection(pageNumber);
            const touchCanvas: HTMLElement = this.pdfViewerBase.getElement('_annotationCanvas_' + pageNumber);
            this.clearCurrentSelectedAnnotation();
            const currentAnnot: IRedactionAnnotation = this.getCurrentMarkupAnnotation(event.touches[0].clientX,
                                                                                       event.touches[0].clientY, pageNumber,
                                                                                       touchCanvas);
            if (currentAnnot) {
                this.onTextRedactTouchEnd(currentAnnot, touchCanvas, event, pageNumber);
            }
        } else if (Browser.isDevice && !this.pdfViewer.enableDesktopMode) {
            this.clearAnnotationSelection(pageNumber);
        } else {
            this.pdfViewer.annotationModule.textMarkupAnnotationModule.clearCurrentAnnotation();
            this.pdfViewer.annotationModule.textMarkupAnnotationModule.clearCurrentAnnotationSelection(pageNumber);
        }
    }

    private onTextRedactTouchEnd(currentAnnot: IRedactionAnnotation, touchCanvas: HTMLElement, event: TouchEvent,
                                 pageNumber: number): void {
        let isLock: boolean = false;
        if (currentAnnot.annotationSettings && currentAnnot.annotationSettings.isLock) {
            isLock = currentAnnot.annotationSettings.isLock;
        }
        if (!isLock) {
            this.pdfViewer.annotationModule.textMarkupAnnotationModule.selectAnnotation(currentAnnot, touchCanvas, pageNumber, event);
            this.pdfViewer.annotationModule.textMarkupAnnotationModule.selectTextMarkupCurrentPage = pageNumber;
            const accordionExpand: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + (pageNumber + 1));
            if (accordionExpand) {
                const accordionHost: IAccordionHostElement = accordionExpand;
                accordionHost.ej2_instances[0].expandItem(true);
            }
            const comments: HTMLElement = document.getElementById(currentAnnot.annotName);
            if (comments) {
                if (!Browser.isDevice) {
                    (comments.firstChild as HTMLElement).click();
                }
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public clearCurrentSelectedAnnotation(): void {
        this.clearAnnotationSelection(this.pdfViewer.currentPageNumber - 1);
    }

    /**
     * @param {number} pageNumber - It describes about the pageNumber
     * @private
     * @returns {void}
     */
    public clearAnnotationSelection(pageNumber: number): void {
        // Styles need to be applied to both canvases. The 'blendAnnotationsIntoCanvas' is used for highlight annotations.
        const canvasIds: string[] = [
            '_annotationCanvas_' + pageNumber,
            '_blendAnnotationsIntoCanvas_' + pageNumber
        ];
        canvasIds.forEach((id: string) => {
            const canvas: HTMLElement = this.pdfViewerBase.getElement(id);
            if (canvas) {
                const context: CanvasRenderingContext2D = (canvas as HTMLCanvasElement).getContext('2d');
                context.setLineDash([]);
                this.pdfViewer.annotationModule.renderAnnotations(pageNumber, null, null, null);
            }
        });
    }

    /**
     * @param {MouseEvent} event - It describes about the event
     * @private
     * @returns {void}
     */
    public onTextRedactAnnotationMouseUp(event: MouseEvent): void {
        const pageNumber: number = this.pdfViewer.annotationModule.getEventPageNumber(event);
        if (!isNullOrUndefined(pageNumber) && !isNaN(pageNumber)) {
            const canvas: HTMLElement = this.pdfViewerBase.getElement('_annotationCanvas_' + pageNumber);
            this.clearCurrentSelectedAnnotation();
            const currentAnnot: IRedactionAnnotation = this.getCurrentMarkupAnnotation(event.clientX, event.clientY, pageNumber, canvas);
            if (currentAnnot && !window.getSelection().toString()) {
                this.onTextRedactMouseUp(currentAnnot, event, canvas, pageNumber);
            }
        }
    }


    private getCurrentMarkupAnnotation(clientX: number, clientY: number, pageNumber: number, canvas: HTMLElement): IRedactionAnnotation {
        const currentTextRedactAnnotations: IRedactionAnnotation[] = [];
        if (canvas) {
            let canvasParentPosition: DOMRect = canvas.parentElement.getBoundingClientRect() as DOMRect;
            if (canvas.clientWidth !== canvas.parentElement.clientWidth) {
                canvasParentPosition = canvas.getBoundingClientRect() as DOMRect;
            }
            const leftClickPosition: number = clientX - canvasParentPosition.left;
            const topClickPosition: number = clientY - canvasParentPosition.top;
            const annotationList: IRedactionAnnotation[] = this.getAnnotations(pageNumber, null);
            let isAnnotationGot: boolean = false;
            if (annotationList) {
                for (let i: number = 0; i < annotationList.length; i++) {
                    const annotation: IRedactionAnnotation = annotationList[parseInt(i.toString(), 10)];
                    for (let j: number = 0; j < (annotation.bounds as IRectangle[]).length; j++) {
                        const bound: IAnnotationBoundsContract = (annotation.bounds as IRectangle[])[parseInt(j.toString(), 10)];
                        const left: number = bound.left ? bound.left : bound.Left;
                        const top: number = bound.top ? bound.top : bound.Top;
                        const width: number = bound.width ? bound.width : bound.Width;
                        const height: number = bound.height ? bound.height : bound.Height;
                        if (leftClickPosition >= this.getMagnifiedValue(left, this.pdfViewerBase.getZoomFactor()) &&
                            leftClickPosition <= this.getMagnifiedValue(left + width, this.pdfViewerBase.getZoomFactor()) &&
                            topClickPosition >= this.getMagnifiedValue(top, this.pdfViewerBase.getZoomFactor()) &&
                            topClickPosition <= this.getMagnifiedValue(top + height, this.pdfViewerBase.getZoomFactor())) {
                            currentTextRedactAnnotations.push(annotation);
                            isAnnotationGot = true;
                        } else {
                            if (isAnnotationGot) {
                                isAnnotationGot = false;
                                break;
                            }
                        }
                    }
                }
            }
            let currentAnnot: IRedactionAnnotation = null;
            if (currentTextRedactAnnotations.length > 1) {
                currentAnnot = this.compareCurrentAnnotations(currentTextRedactAnnotations);
            } else if (currentTextRedactAnnotations.length === 1) {
                currentAnnot = currentTextRedactAnnotations[0];
            }
            return currentAnnot;
        } else {
            return null;
        }
    }

    private compareCurrentAnnotations(annotations: IRedactionAnnotation[]): IRedactionAnnotation {
        let previousX: number;
        let currentAnnotation: IRedactionAnnotation = null;
        for (let i: number = 0; i < annotations.length; i++) {
            if (i === annotations.length - 1) {
                break;
            }
            const firstAnnotBounds: IAnnotationBoundsContract[] =
                annotations[parseInt(i.toString(), 10)].bounds as IAnnotationBoundsContract[];
            const firstXposition: number = firstAnnotBounds[0].left ? firstAnnotBounds[0].left :
                firstAnnotBounds[0].Left;
            const firstYposition: number = firstAnnotBounds[0].top ? firstAnnotBounds[0].top :
                firstAnnotBounds[0].Top;
            const secondAnnotBounds: IAnnotationBoundsContract[] = annotations[i + 1].bounds as IAnnotationBoundsContract[];
            const secondXposition: number = secondAnnotBounds[0].left ? secondAnnotBounds[0].left :
                secondAnnotBounds[0].Left;
            const secondYposition: number = secondAnnotBounds[0].top ? secondAnnotBounds[0].top :
                secondAnnotBounds[0].Top;
            if ((firstXposition < secondXposition) || (firstYposition < secondYposition)) {
                previousX = secondXposition;
                currentAnnotation = annotations[i + 1];
            } else {
                previousX = firstXposition;
                currentAnnotation = annotations[parseInt(i.toString(), 10)];
            }
            if (previousX && (i === (annotations.length - 2))) {
                if ((previousX === firstXposition) && (previousX === secondXposition)) {
                    previousX = secondXposition;
                    currentAnnotation = annotations[i + 1];
                }
            }
        }
        return currentAnnotation;
    }

    private onTextRedactMouseUp(currentAnnot: IRedactionAnnotation, event: MouseEvent, canvas: HTMLElement,
                                pageNumber: number): void {
        let isLock: boolean = false;
        let isSelection: boolean = false;
        if (currentAnnot.annotationSettings && currentAnnot.annotationSettings.isLock) {
            isLock = currentAnnot.annotationSettings.isLock;
            if (isLock && this.pdfViewer.annotationModule.checkAllowedInteractions('Select', currentAnnot)) {
                isLock = false;
                if (this.pdfViewer.annotationModule.checkAllowedInteractions('PropertyChange', currentAnnot)) {
                    isSelection = false;
                } else {
                    isSelection = true;
                }
            }
        }
        if (!isLock) {
            const canvasParentPosition: DOMRect = canvas.parentElement.getBoundingClientRect() as DOMRect;
            const leftClickPosition: number = event.clientX - canvasParentPosition.left;
            const topClickPosition: number = event.clientY - canvasParentPosition.top;
            this.pdfViewer.annotation.textMarkupAnnotationModule.annotationClickPosition = { x: leftClickPosition, y: topClickPosition };
            this.pdfViewer.annotation.textMarkupAnnotationModule.selectAnnotation(currentAnnot, canvas, pageNumber, event);
            this.pdfViewer.toolbarModule.redactionToolbarModule.showHideDeleteIcon(true);
            const commentPanelDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_commantPanel');
            if (commentPanelDiv && commentPanelDiv.style.display === 'block') {
                const accordionExpand: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + (pageNumber + 1));
                if (accordionExpand) {
                    const accordionHost: IAccordionHostElement = accordionExpand;
                    accordionHost.ej2_instances[0].expandItem(true);
                }
                const comments: HTMLElement = document.getElementById(currentAnnot.annotName);
                if (comments) {
                    (comments.firstChild as HTMLElement).click();
                }
            }
            if (!isBlazor()) {
                if (this.pdfViewer.toolbarModule && this.pdfViewer.toolbarModule.redactionToolbarModule) {
                    this.pdfViewer.toolbarModule.redactionToolbarModule.isToolbarHidden = true;
                    this.pdfViewer.toolbarModule.redactionToolbarModule.
                        showRedactionToolbar(this.pdfViewer.toolbarModule.redactionItem);
                }
                if (currentAnnot) {
                    let annotObject: PdfAnnotationBaseModel;
                    const annotationKeys: string[] = Object.keys(this.pdfViewer.nameTable);
                    for (let i: number = 0; i < annotationKeys.length; i++) {
                        annotObject = this.pdfViewer.nameTable[annotationKeys[parseInt(i.toString(), 10)]];
                        if (!isNullOrUndefined(annotObject) && currentAnnot.annotationId === annotObject.annotName){
                            annotObject = this.pdfViewer.nameTable[annotationKeys[parseInt(i.toString(), 10)]];
                            break;
                        }
                    }
                }
            }
        }
    }

    /**
     * @param {RedactionAnnotationBase[]} textRedactAnnotations - It describes about the text markup annotations
     * @param {number} pageNumber - It describes about the page number
     * @param {boolean} isImportTextMarkup - It describes about the isImportTextMarkup
     * @param {boolean} isAnnotOrderAction - It describes about the isAnnotOrderAction
     * @private
     * @returns {void}
     */
    public renderTextRedactAnnotationsInPage(textRedactAnnotations: RedactionAnnotationBase[] | IRedactionAnnotation[], pageNumber: number,
                                             isImportTextMarkup?: boolean, isAnnotOrderAction?: boolean): void {
        const canvasId: string = '_annotationCanvas_';
        const canvas: HTMLElement = this.pdfViewerBase.getAnnotationCanvas(canvasId, pageNumber);
        if (isImportTextMarkup) {
            this.renderTextRedactAnnotations(null, pageNumber, canvas, this.pdfViewerBase.getZoomFactor());
            this.renderTextRedactAnnotations(textRedactAnnotations, pageNumber, canvas, this.pdfViewerBase.getZoomFactor(), true);
            if (textRedactAnnotations && this.pdfViewer.toolbarModule && this.pdfViewer.toolbarModule.redactionToolbarModule
                && textRedactAnnotations.length > 0) {
                this.pdfViewer.toolbarModule.redactionToolbarModule.showHideRedactIcon(true);
            }
        } else {
            this.renderTextRedactAnnotations(textRedactAnnotations, pageNumber, canvas, this.pdfViewerBase.getZoomFactor(),
                                             null, isAnnotOrderAction);
        }
    }

    // eslint-disable-next-line jsdoc/require-returns-check
    /**
     * @param {RedactionAnnotationBase[]} textRedactAnnotations - It describes about the text markup annotations
     * @param {number} pageNumber - It describes about the page number
     * @param {HTMLElement} canvas - It describe the canvas.
     * @param {number} factor - It describe the zoom factor.
     * @param {boolean} isImportAction - It describes about the isImportTextMarkup
     * @param {boolean} isAnnotOrderAction - It describes about the isAnnotOrderAction
     * @private
     * @returns {PdfAnnotationBaseModel} - redaction annotation
     */
    public renderTextRedactAnnotations(textRedactAnnotations: RedactionAnnotationBase[] | IRedactionAnnotation[],
                                       pageNumber: number, canvas: HTMLElement,
                                       factor: number, isImportAction?: boolean,
                                       isAnnotOrderAction?: boolean): PdfAnnotationBaseModel | null {
        if (canvas) {
            const context: CanvasRenderingContext2D = (canvas as HTMLCanvasElement).getContext('2d');
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.setLineDash([]);
            // Keep redaction draws aligned when annotation canvas backing store is capped.
            const renderScale: number = this.pdfViewerBase.getAnnotationRenderScale(
                canvas as HTMLCanvasElement, pageNumber, factor);
            if (renderScale !== 1) {
                context.scale(renderScale, renderScale);
            }
            // The text redaction annotations arrive either as the runtime
            // models or as the stored annotation payloads, so the collection
            // holds both shapes and the annotation name is read from whichever
            // spelling is present.
            let annotations: (RedactionAnnotationBase | IRedactionAnnotation)[];
            if (!isImportAction && !isAnnotOrderAction) {
                annotations = this.getAnnotations<RedactionAnnotationBase | IRedactionAnnotation>(pageNumber, textRedactAnnotations);
            } else {
                annotations = textRedactAnnotations;
            }
            if (textRedactAnnotations) {
                textRedactAnnotations.forEach((textMarkupAnnotation: RedactionAnnotationBase | IRedactionAnnotation): void => {
                    const exists: boolean = annotations.some(
                        (existingAnnotation: RedactionAnnotationBase | IRedactionAnnotation): boolean => {
                            const existingName: string = (existingAnnotation as RedactionAnnotationBase).annotName ?
                                (existingAnnotation as RedactionAnnotationBase).annotName :
                                (existingAnnotation as RedactionAnnotationBase).AnnotName;
                            const annotationName: string = (textMarkupAnnotation as RedactionAnnotationBase).annotName ?
                                (textMarkupAnnotation as RedactionAnnotationBase).annotName :
                                (textMarkupAnnotation as RedactionAnnotationBase).AnnotName;
                            return existingName === annotationName;
                        });
                    if (!exists) {
                        annotations.push(textMarkupAnnotation);
                    }
                });
            }
            if (annotations) {
                const distinctAnnotations: (RedactionAnnotationBase | IRedactionAnnotation)[] = [];
                for (let i: number = 0; i < annotations.length; i++) {
                    let duplicateFound: boolean = false;
                    const currentName: string = (annotations[parseInt(i.toString(), 10)] as RedactionAnnotationBase).annotName ?
                        (annotations[parseInt(i.toString(), 10)] as RedactionAnnotationBase).annotName :
                        (annotations[parseInt(i.toString(), 10)] as RedactionAnnotationBase).AnnotName;
                    for (let j: number = 0; j < distinctAnnotations.length; j++) {
                        const distinctEntry: RedactionAnnotationBase =
                            distinctAnnotations[parseInt(j.toString(), 10)] as RedactionAnnotationBase;
                        const distinctName: string = distinctEntry.annotName ? distinctEntry.annotName : distinctEntry.AnnotName;
                        if (currentName === distinctName) {
                            duplicateFound = true;
                            break;
                        }
                    }
                    if (!duplicateFound) {
                        distinctAnnotations.push(annotations[parseInt(i.toString(), 10)]);
                    }
                }
                annotations = distinctAnnotations;
            }
            if (annotations) {
                for (let i: number = 0; i < annotations.length; i++) {
                    // The text-redact payload carries both `RedactionAnnotationBase` fields
                    // (AllowedInteractions, IsLocked, MarkerOpacity, ...) and the
                    // `TextMarkupAnnotationBase` fields (TextMarkupAnnotationType, Rotate,
                    // TextMarkupContent, ...) that the renderer reads, so type each item as the
                    // intersection.
                    const annotation: RedactionAnnotationBase & TextMarkupAnnotationBase =
                        annotations[parseInt(i.toString(), 10)] as RedactionAnnotationBase & TextMarkupAnnotationBase;
                    if ((annotation).annotName === this.hoveredRedactionAnnotName) {
                        if (!this.isRedactionHovered && this.isAnnotationHoverd) {
                            const fillColor: string = updateColorWithOpacity(
                                (annotation).fillColor, 1);
                            annotation.MarkerFillColor = fillColor;
                            annotation.MarkerBorderColor = fillColor;
                            annotation.MarkerOpacity = 1;
                            this.isAnnotationHoverd = false;
                        } else {
                            if (this.orginalFillColor) {
                                const fillColor: string = updateColorWithOpacity(this.orginalFillColor, annotation.MarkerOpacity as number);
                                annotation.MarkerFillColor = fillColor;
                                annotation.MarkerBorderColor = this.orginalBorderColor;
                                annotation.MarkerOpacity = this.orginalOpacity;
                                // Remove overlay text
                                if (annotation.OverlayText) {
                                    this.pdfViewer.annotation.redactionOverlayTextModule.removeRedactionOverlayText(annotation);
                                }
                            }
                        }
                    }
                    let annotationObject: IRedactionAnnotation = null;
                    let isAnnotationRotated: boolean;
                    if (annotation.RedactionType === 'textRedact' ||
                        annotation.TextMarkupAnnotationType) {
                        if (isImportAction) {
                            if (this.pdfViewerBase.isJsonImported) {
                                const newArray: AnnotBounds[] = [];
                                for (let i: number = 0; i < (annotation.Bounds as AnnotBounds[]).length; i++) {
                                    (annotation.Bounds as AnnotBounds[])[parseInt(i.toString(), 10)] =  this.pdfViewerBase.
                                        importJsonForRotatedDocuments(annotation.Rotate, pageNumber,
                                                                      (annotation.Bounds as AnnotBounds[])[parseInt(i.toString(), 10)],
                                                                      annotation.AnnotationRotation);
                                    (annotation.Bounds as AnnotBounds[])[parseInt(i.toString(), 10)].Left =
                                        (annotation.Bounds as AnnotBounds[])[parseInt(i.toString(), 10)].X;
                                    (annotation.Bounds as AnnotBounds[])[parseInt(i.toString(), 10)].Top =
                                        (annotation.Bounds as AnnotBounds[])[parseInt(i.toString(), 10)].Y;
                                    newArray.push((annotation.Bounds as AnnotBounds[])[parseInt(i.toString(), 10)]);
                                }
                                annotation.Bounds = newArray;
                                isAnnotationRotated = this.pdfViewerBase.isPageRotated;
                            }
                        }
                        annotation.annotationAddMode = this.pdfViewer.annotationModule.
                            findAnnotationMode(annotation, pageNumber, annotation.AnnotType);
                        annotation.allowedInteractions = annotation.AllowedInteractions ?
                            annotation.AllowedInteractions as AllowedInteraction[] :
                            this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
                        annotation.AnnotationSettings = annotation.AnnotationSettings ? annotation.AnnotationSettings :
                            this.pdfViewer.annotationModule.updateAnnotationSettings(annotation);
                        if (annotation.IsLocked) {
                            annotation.AnnotationSettings.isLock = annotation.IsLocked;
                        }
                        annotationObject = {
                            shapeAnnotationType: 'Redaction', annotationIndex: annotation.AnnotationIndex, annotType: 'TextRedaction',
                            fillColor: annotation.FillColor,
                            allowedInteractions: annotation.allowedInteractions,
                            markerOpacity: annotation.MarkerOpacity,
                            bounds: annotation.Bounds as unknown as IRectangle[], author: annotation.Author, subject: annotation.Subject,
                            modifiedDate: annotation.ModifiedDate, note: annotation.Note, annotationId: annotation.AnnotName,
                            annotName: annotation.AnnotName, id: annotation.AnnotName, comments:
                            this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation, annotation.Author),
                            review: { state: annotation.State, stateModel: annotation.StateModel,
                                modifiedDate: annotation.ModifiedDate, author: annotation.Author }, pageNumber: pageNumber,
                            pageIndex: pageNumber, redactionContent: annotation.TextMarkupContent,
                            annotationSelectorSettings: this.getSettings(annotation),
                            customData: this.pdfViewer.annotation.getCustomData(annotation), annotationAddMode:
                                annotation.annotationAddMode,
                            annotationSettings: annotation.AnnotationSettings,
                            isLocked: annotation.IsLocked, isPrint: annotation.IsPrint, isCommentLock: annotation.IsCommentLock,
                            rotateAngle: annotation.AnnotationRotation,
                            markerBorderColor: annotation.MarkerBorderColor,
                            markerFillColor: annotation.MarkerFillColor,
                            fontFamily: annotation.FontFamily,
                            fontSize: annotation.FontSize,
                            textAlign: annotation.TextAlignment,
                            fontColor: annotation.FontColor,
                            isRepeat: annotation.IsRepeat,
                            overlayText: annotation.OverlayText
                        } as unknown as IRedactionAnnotation;
                        if (isNullOrUndefined(annotation.TextMarkupContent) &&
                            isNullOrUndefined(annotation.textMarkupContent)) {
                            const markedBounds: AnnotBounds[] = annotation.Bounds as AnnotBounds[];
                            const storedData: { pageText: string } = this.pdfViewerBase.getStoredData(pageNumber, true);
                            if (isNullOrUndefined(storedData)) {
                                this.pdfViewerBase.requestForTextExtraction(pageNumber, annotationObject);
                            }
                            else {
                                const pageCharText: string[] = storedData.pageText.split('');
                                const characterBounds: IRectangleAnnotation[] = this.pdfViewerBase.textLayer.
                                    characterBound[parseInt(pageNumber.toString(), 10)];
                                const textMarkupContent: string = this.pdfViewerBase.
                                    textMarkUpContent(markedBounds, pageCharText, characterBounds);
                                annotationObject.redactionContent = textMarkupContent;
                            }
                        }
                        if (annotation.annotName !== this.hoveredRedactionAnnotName) {
                            this.pdfViewer.add(annotationObject as unknown as PdfAnnotationBase);
                            this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_redaction');
                        }
                        if (this.isAddAnnotationProgramatically) {
                            const settings: { shapeAnnotationType: string; markerBorderColor: string; markerFillColor: string;
                                opacity: number; overlayText: string; fontColor: string; fontSize: number; fontFamily: string;
                                textAlign: string; author: string; subject: string; modifiedDate: string; } = {
                                shapeAnnotationType: annotation.shapeAnnotationType,
                                markerBorderColor: annotation.MarkerBorderColor,
                                markerFillColor: annotation.MarkerFillColor,
                                opacity: annotation.MarkerOpacity,
                                overlayText: annotation.OverlayText || '',
                                fontColor: annotation.FontColor,
                                fontSize: annotation.FontSize || 14,
                                fontFamily: annotation.FontFamily,
                                textAlign: annotation.TextAlignment,
                                author: annotation.Author,
                                subject: annotation.Subject,
                                modifiedDate: annotation.ModifiedDate
                            };
                            this.pdfViewer.fireAnnotationAdd(annotationObject.pageNumber, annotationObject.annotName,
                                                             'Redaction', annotationObject.bounds, settings);
                        }
                    }
                    if (annotation.RedactionType !== 'redaction') {
                        annotationObject = annotationObject ? annotationObject : annotation as unknown as IRedactionAnnotation;
                    }
                    this.drawTextRedactAnnotation(annotationObject, factor, pageNumber, context);
                }
            }
        }
        return null;
    }


    private getAddedAnnotation(type: string, color: string, opacity: number, bounds: IRectangle[], author: string, subject: string,
                               predefinedDate: string, note: string, isCommentLock: boolean, rect: ITextMarkupBoundData, pageNumber: number,
                               textContent: string,
                               startIndex: number, endIndex: number, isMultiSelect?: boolean, allowedInteractions?: AllowedInteraction[],
                               annotationRotate?: number): IRedactionAnnotation {
        const modifiedDate: string = predefinedDate ? predefinedDate : this.pdfViewer.annotation.
            stickyNotesAnnotationModule.getDateAndTime();
        const annotationName: string = this.pdfViewer.annotation.createGUID();
        const commentsDivid: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.addComments('textMarkup', pageNumber + 1, type);
        if (commentsDivid) {
            const commentElement: HTMLElement = (this.pdfViewer.element as HTMLElement).querySelector('[id="' + commentsDivid + '"]');
            if (commentElement) {
                commentElement.id = annotationName;
            }
        }
        const annotationSettings: object =   this.pdfViewer.annotationSettings;
        const isPrint: boolean = true;
        const annotation: IRedactionAnnotation = {
            shapeAnnotationType: type, status: AnnotationStatus.NewlyAdded, fillColor: this.pdfViewer.redactionSettings.fillColor,
            markerOpacity: opacity,
            bounds: bounds, author: author, annotType: 'TextRedaction',
            allowedInteractions: allowedInteractions, subject: subject, modifiedDate: modifiedDate, note: note,
            annotName: annotationName, id: annotationName, comments: [], review: { state: '', stateModel: '', author: author, modifiedDate: modifiedDate },
            pageNumber: pageNumber, pageIndex: pageNumber, redactionContent: textContent,  annotationId: annotationName,
            annotationSelectorSettings: this.pdfViewer.redactionSettings.annotationSelectorSettings,
            customData: this.pdfViewer.annotation.getTextMarkupData(subject), annotationAddMode: 'TextRedaction',
            annotationSettings: annotationSettings, isPrint: isPrint, isCommentLock: isCommentLock,
            rotateAngle: annotationRotate.toString(), markerBorderColor: this.pdfViewer.redactionSettings.markerBorderColor,
            markerFillColor: color, fontFamily: this.pdfViewer.redactionSettings.fontFamily,
            fontSize: this.pdfViewer.redactionSettings.fontSize,
            textAlign: this.pdfViewer.redactionSettings.textAlignment,
            fontColor: this.pdfViewer.redactionSettings.fontColor,
            isRepeat: this.pdfViewer.redactionSettings.isRepeat,
            overlayText: this.pdfViewer.redactionSettings.overlayText,
            isLocked: false
        } as IRedactionAnnotation;
        annotation.annotationSettings = this.pdfViewer.annotationModule.updateAnnotationSettings(annotation);
        const isSkip: boolean = false;
        // Add the annotation to the viewer
        this.pdfViewer.add(annotation as unknown as PdfAnnotationBase);
        const storedIndex: number = this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotation, '_annotations_redaction');
        this.pdfViewer.annotationModule.addAction(pageNumber, storedIndex, annotation, 'Addition', null);
        return annotation;
    }

    private getPageContext(pageNumber: number, canvasId: string): CanvasRenderingContext2D {
        let canvas: HTMLElement;
        if (canvasId === '_annotationCanvas_') {
            canvas = this.pdfViewerBase.getAnnotationCanvas(canvasId, pageNumber);
        } else {
            canvas = this.pdfViewerBase.getElement(canvasId + pageNumber);
        }
        let context: CanvasRenderingContext2D = null;
        if (canvas) {
            context = (canvas as HTMLCanvasElement).getContext('2d');
        }
        return context;
    }

    private getMagnifiedValue(value: number, factor: number): number {
        return value * factor;
    }

    private drawTextRedactAnnotation(newAnnotation: IRedactionAnnotation, zoomFactor: number, pageNumber: number,
                                     newcanvas?: CanvasRenderingContext2D): void {
        if (newAnnotation && newAnnotation.bounds && !isNullOrUndefined((newAnnotation.bounds as IRectangle[]).length)) {
            let newBounds: IAnnotationBoundsContract[] = [];
            let x: number = 0;
            let y: number = 0;
            let width: number = 0;
            let height: number = 0;
            let currentTop: number = 0;
            let nextTop: number = 0;
            let currentLeft: number = 0;
            let nextLeft: number = 0;
            let currentRotation: number = 0;
            let isEqual: boolean = false;
            const annotationBounds: IAnnotationBoundsContract[] = newAnnotation.bounds as IAnnotationBoundsContract[];
            for (let i: number = 0; i < annotationBounds.length; i++) {
                const newAnnotationBounds: IAnnotationBoundsContract = annotationBounds[parseInt(i.toString(), 10)];
                const nextAnnotationBounds: IAnnotationBoundsContract = annotationBounds[i + 1];
                currentTop = newAnnotationBounds.top ?
                    newAnnotationBounds.top : newAnnotationBounds.Top;
                nextTop = !isNullOrUndefined(nextAnnotationBounds) ? nextAnnotationBounds.top ?
                    nextAnnotationBounds.top : nextAnnotationBounds.Top : 0;
                currentLeft = newAnnotationBounds.left ?
                    newAnnotationBounds.left : newAnnotationBounds.Left;
                nextLeft = !isNullOrUndefined(nextAnnotationBounds) ? nextAnnotationBounds.left ?
                    nextAnnotationBounds.left : nextAnnotationBounds.Left : 0;
                const pageRotate: number = this.pdfViewerBase.pageSize[newAnnotation.pageNumber].rotation;
                currentRotation = !isNullOrUndefined(newAnnotationBounds.rotation) ?
                    newAnnotationBounds.rotation : pageRotate ? pageRotate : 0;
                const rotation180Exists: boolean = (currentRotation === 0) || (currentRotation === 2) || (currentRotation === 180);
                if (rotation180Exists) {
                    const currentRight: number = newAnnotationBounds.right ?
                        newAnnotationBounds.right : newAnnotationBounds.Right;
                    const nextRight: number = !isNullOrUndefined(nextAnnotationBounds) ?
                        nextAnnotationBounds.right ? nextAnnotationBounds.right : nextAnnotationBounds.Right
                        : 0;
                    isEqual = ((nextRight === 0 || Math.abs(currentLeft - nextRight) < 0.5) ||
                        (nextLeft === 0 || Math.abs(currentRight - nextLeft) < 0.5));
                }
                else {
                    const currentBottom: number = newAnnotationBounds.bottom ? newAnnotationBounds.bottom :
                        newAnnotationBounds.Bottom;
                    const nextBottom: number = !isNullOrUndefined(nextAnnotationBounds) ? nextAnnotationBounds.bottom ?
                        nextAnnotationBounds.bottom : nextAnnotationBounds.Bottom : 0;
                    isEqual = (nextBottom === 0 || (Math.abs(nextBottom - currentTop) < 0.5) || Math.abs(nextTop - currentBottom) < 0.5);
                }
                if (annotationBounds.length > 1 && i < annotationBounds.length - 1 && (currentTop === nextTop ||
                    currentLeft === nextLeft) && isEqual) {
                    newBounds.push(newAnnotationBounds);
                } else {
                    if (i === annotationBounds.length - 1 || annotationBounds.length >= 1) {
                        newBounds.push(newAnnotationBounds);
                    }
                    if (newBounds.length >= 1) {
                        x = newBounds.reduce((min: number, rect: IAnnotationBoundsContract) => (rect.left ? rect.left :
                            rect.Left || 0) < min ?
                            (rect.left ? rect.left : rect.Left || 0) : min, Infinity);
                        y = newBounds.reduce((min: number, rect: IAnnotationBoundsContract) => (rect.top ? rect.top :
                            rect.Top || 0) < min ?
                            (rect.top ? rect.top : rect.Top || 0) : min, Infinity);
                        if (!this.pdfViewerBase.clientSideRendering || rotation180Exists) {
                            if (!rotation180Exists) {
                                width = newBounds[0].width ? newBounds[0].width : newBounds[0].Width;
                            }
                            else {
                                height = newBounds[0].height ? newBounds[0].height : newBounds[0].Height;
                            }
                            for (let j: number = 0; j < newBounds.length; j++) {
                                const currentBounds: IAnnotationBoundsContract = newBounds[parseInt(j.toString(), 10)];
                                if (!rotation180Exists) {
                                    height += currentBounds.height ?
                                        currentBounds.height : currentBounds.Height;
                                }
                                else if ((!isNaN(currentBounds.width) && currentBounds.width > 0) ||
                                    (!isNaN(currentBounds.Width) &&
                                    currentBounds.Width > 0)) {
                                    width += currentBounds.width ?
                                        currentBounds.width : currentBounds.Width;
                                }
                            }
                        }
                        else {
                            width += newBounds[0].width ? newBounds[0].width : newBounds[0].Width;
                            height = newBounds.reduce((sum: number, rect: IAnnotationBoundsContract) => sum + (rect.height ? rect.height :
                                rect.Height || 0), 0);
                        }
                        if (width !== 0 && height !== 0) {
                            this.renderTextRedactAnnotation(newcanvas, this.getMagnifiedValue(x - 0.5, zoomFactor),
                                                            this.getMagnifiedValue(y - 0.5, zoomFactor),
                                                            this.getMagnifiedValue(width + 0.5, zoomFactor),
                                                            this.getMagnifiedValue(height + 0.5, zoomFactor),
                                                            newAnnotation.markerOpacity, newAnnotation.markerFillColor,
                                                            newAnnotation.markerBorderColor, zoomFactor, pageNumber);
                        }
                        newBounds = [];
                        width = 0;
                        height = 0;
                    }
                }
            }
        }
    }

    private renderTextRedactAnnotation(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number,
                                       opacity: number, color: string, borderColor: string, zoomFactor: number, pageIndex: number): void {
        let ratio : number;
        if (context.canvas.id === this.pdfViewer.element.id + '_print_annotation_layer_' + pageIndex) {
            ratio = this.pdfViewerBase.getZoomRatio(zoomFactor);
        } else {
            ratio = this.pdfViewerBase.getZoomRatio();
        }
        if (context) {
            context.beginPath();
            context.rect(x * ratio, y * ratio, width * ratio, height * ratio);
            context.closePath();
            context.globalAlpha = opacity;
            context.fillStyle = color;
            context.strokeStyle = borderColor;
            context.lineWidth = 1;
            const legacyContext: ILegacyCanvasRenderingContext2D = context;
            legacyContext.msFillRule = 'nonzero';
            context.fill();
            context.stroke();
            context.save();
        }
    }

    /**
     * Draws a text redaction annotation on the specified page.
     * This method handles the visual representation of text redactions, typically used to obscure sensitive information.
     * It processes the annotation bounds, calculates positioning based on zoom factors, and manages rendering logic.
     *
     * @param {string} type - The annotation type (e.g., 'Redaction')
     * @param {IRectangle[]} bounds - The bounding rectangles defining the redaction area(s) on the page
     * @param {number} pageNumber - The page number where the redaction should be applied
     * @param {ITextMarkupBoundData} rect - Deprecated/unused parameter retained for backward compatibility
     * @param {number} factor - The current zoom factor for magnifying annotation dimensions
     * @param {string} textContent - The sensitive text content being redacted
     * @param {number} startIndex - The starting character index of the redacted text in the document
     * @param {number} endIndex - The ending character index of the redacted text in the document
     * @param {boolean} [isMultiSelect] - Indicates whether multiple text selections are being redacted
     * @param {HTMLElement} [targetElement] - The DOM element associated with the redaction (e.g., text layer)
     * @private
     *
     * @returns {void}
     */
    public drawTextRedact(type: string, bounds: IRectangle[], pageNumber: number, rect: ITextMarkupBoundData, factor: number,
                          textContent: string, startIndex: number, endIndex: number, isMultiSelect?: boolean,
                          targetElement?: HTMLElement): void {
        let annotation: IRedactionAnnotation = null;
        let author: string = 'Guest';
        let subject: string;
        let context: CanvasRenderingContext2D =  this.getPageContext(pageNumber, '_annotationCanvas_');
        const modifiedDate: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
        let allowedInteractions: AllowedInteraction[];
        const pageDetails: ISize = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)];
        const annotationRotate: number = 0;
        const pageRotation: number = this.pdfViewerBase.getAngle(pageDetails.rotation);
        if (isNullOrUndefined(context)) {
            const pageDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_pageDiv_' + pageNumber);
            if (pageDiv && pageDetails && pageDetails.width && pageDetails.height) {
                // If the 'blendAnnotationsIntoCanvas' is not implemented, it should be created to highlight annotations.
                const canvas: HTMLElement = this.pdfViewer.annotationModule.createBlendAnnotationsIntoCanvas(pageDiv, pageDetails.width,
                                                                                                             pageDetails.height,
                                                                                                             pageNumber);
                context = (canvas as HTMLCanvasElement).getContext('2d');
            }
        }
        if (context) {
            context.setLineDash([]);
            subject = (this.pdfViewer.highlightSettings.subject !== '' && this.pdfViewer.highlightSettings.subject) ? this.pdfViewer.highlightSettings.subject : this.pdfViewer.annotationSettings.subject ? this.pdfViewer.annotationSettings.subject : 'Highlight';
            author = (this.pdfViewer.highlightSettings.author !== 'Guest' && this.pdfViewer.highlightSettings.author) ? this.pdfViewer.highlightSettings.author : this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
            allowedInteractions = this.pdfViewer.highlightSettings.allowedInteractions ?
                this.pdfViewer.highlightSettings.allowedInteractions as AllowedInteraction[] :
                [AllowedInteraction.None];
            const opacity: number = this.pdfViewer.redactionSettings.markerOpacity ? (this.pdfViewer.redactionSettings.markerOpacity > 1 ?
                (this.pdfViewer.redactionSettings.markerOpacity / 100) : this.pdfViewer.redactionSettings.markerOpacity) : 1;
            annotation = this.getAddedAnnotation(type, this.pdfViewer.redactionSettings.markerFillColor, opacity, bounds, author, subject, modifiedDate, '', false, rect, pageNumber, textContent, startIndex, endIndex, isMultiSelect, allowedInteractions, annotationRotate);
            if (annotation) {
                this.drawTextRedactAnnotation(annotation, factor, pageNumber, context);
            }
            if (annotation) {
                this.pdfViewerBase.updateDocumentEditedProperty(true);
                const settings: { shapeAnnotationType: string; markerBorderColor: string; markerFillColor: string;
                    opacity: number; overlayText: string; fontColor: string; fontSize: number; fontFamily: string;
                    textAlign: string; author: string; subject: string; modifiedDate: string; } = {
                    shapeAnnotationType: annotation.shapeAnnotationType,
                    markerBorderColor: annotation.markerBorderColor,
                    markerFillColor: annotation.markerFillColor,
                    opacity: annotation.markerOpacity,
                    overlayText: annotation.overlayText || '',
                    fontColor: annotation.fontColor,
                    fontSize: annotation.fontSize || 14,
                    fontFamily: annotation.fontFamily,
                    textAlign: annotation.textAlign,
                    author: annotation.author,
                    subject: annotation.subject,
                    modifiedDate: annotation.modifiedDate
                };
                this.pdfViewer.fireAnnotationAdd(pageNumber, annotation.annotName, 'Redaction',
                                                 annotation.bounds, settings, textContent, startIndex, endIndex);
            }
        }
    }

    private getRgbCode(colorString: string): { r: number; g: number; b: number; a: number; } {
        // eslint-disable-next-line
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
        const a: number = parseFloat(stringArray[3]);
        return { r: r, g: g, b: b, a: a };
    }

    /**
     * Retrieves the collection of redaction annotations for a given page.
     * If stored annotations exist for the page, they are returned; otherwise,
     * the provided redactionAnnotations array is used. This handles both stored
     * annotations (from session/local storage) and programmatically provided ones.
     *
     * @param {number} pageIndex - The page index to retrieve annotations for
     * @param {T[] | null} redactionAnnotations - Optional default annotations to use if no stored annotations exist
     * @private
     *
     * @returns {(T | IRedactionAnnotation)[]} The array of redaction annotations for the specified page
     */
    public getAnnotations<T extends object = IRedactionAnnotation>(pageIndex: number, redactionAnnotations: T[] | null):
    (T | IRedactionAnnotation)[] {
        let annotationCollection: (T | IRedactionAnnotation)[] = [];
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_redaction');
        if (storeObject) {
            const annotObject: IPageAnnotations[] = JSON.parse(JSON.stringify(storeObject)) as IPageAnnotations[];
            const index: number = this.pdfViewer.annotationModule.getPageCollection(annotObject, pageIndex);
            if (index != null && annotObject[parseInt(index.toString(), 10)]) {
                // The '_annotations_redaction' store only holds redaction annotations.
                annotationCollection = annotObject[parseInt(index.toString(), 10)].annotations as IRedactionAnnotation[];
            } else {
                annotationCollection = redactionAnnotations;
            }
        } else {
            annotationCollection = redactionAnnotations;
        }
        return annotationCollection;
    }

    /**
     * Validates and normalizes min/max width and height constraints for Redaction settings.
     * @private
     * @param {RedactionSettingsModel} settings - represents the redactionSeettings
     * @returns {void}
     */
    public validateRedactionSettings(settings?: RedactionSettingsModel): void {
        const redaction: RedactionSettingsModel = !isNullOrUndefined(settings) ?
            settings : this.pdfViewer.redactionSettings;
        if (redaction && (redaction.minHeight || redaction.minWidth || redaction.maxHeight || redaction.maxWidth)) {
            this.pdfViewerBase.normalizeMinMaxPair(redaction, 'minWidth', 'maxWidth');
            this.pdfViewerBase.normalizeMinMaxPair(redaction, 'minHeight', 'maxHeight');
        }
    }

    /**
     * Prepare redaction annotation for XFDF export by applying save transformations
     * @param {IRedactionAnnotation} annotation - annotation object
     * @private
     * @returns {void}
     */
    public stringifyRedactionAnnotation(annotation: IRedactionAnnotation): void {
        let bounds: PdfBoundsModel = annotation.bounds as PdfBoundsModel;
        if ((annotation.bounds as IRectangle[]).length > 1) {
            bounds = this.combineBounds(annotation, true) as PdfBoundsModel;
        }
        // Convert properties to the expected format
        setSerializedMember(annotation, 'bounds',
                            JSON.stringify(this.pdfViewer.annotation .getBounds(bounds as IRectangle, (annotation).pageIndex as number)));
        const markerFillColorString: string = annotation.markerFillColor || '';
        annotation.markerFillColor =
            JSON.stringify(this.getRgbCode(markerFillColorString));

        const markerBorderColorString: string = annotation.markerBorderColor || '';
        annotation.markerBorderColor =
            JSON.stringify(this.getRgbCode(markerBorderColorString));

        const fillColorString: string = annotation.fillColor || '';
        annotation.fillColor = JSON.stringify(this.getRgbCode(fillColorString));

        const opacity: number = annotation.markerOpacity > 1 ?
            annotation.markerOpacity / 100 :
            annotation.markerOpacity;
        annotation.markerOpacity = opacity;

        if (annotation.fontColor) {
            const fontColorString: string = annotation.fontColor || '';
            annotation.fontColor = JSON.stringify(this.getRgbCode(fontColorString));
        }
    }
}
