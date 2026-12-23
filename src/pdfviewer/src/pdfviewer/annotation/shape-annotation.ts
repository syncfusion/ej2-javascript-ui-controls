import { setSerializedMember } from './annotation-contracts';
import {
    PdfViewer, PdfViewerBase, IRectangle, IPageAnnotations, IPoint, PdfComment, PdfReview,
    AnnotationType as AnnotType, LineHeadStyle, ShapeLabelSettingsModel, AllowedInteraction, AnnotationType,
    IAnnotationItem,
    BorderStyle,
    AnnotBounds,
    MeasureShapeAnnotationBase,
    Annotation,
    IAppearanceCacheEntry,
    ILabelSettings,
    LineSettings,
    AreaSettings,
    ArrowSettings,
    RectangleSettings,
    CircleSettings,
    PolygonSettings,
    CloudSettings,
    Layer
} from '../../index';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { PointModel, Rect } from './../ej2-drawings/index';
import { PdfAnnotationBase } from '../drawing/pdf-annotation';
import { PdfAnnotationBaseModel, PdfBoundsModel } from '../drawing/pdf-annotation-model';
import { DecoratorShapes, PdfAnnotationType } from '../drawing/enum';
import {AnnotationSelectorSettingsModel, CircleSettingsModel, RectangleSettingsModel, AnnotationSettingsModel } from '../pdfviewer-model';
import { cloneObject } from '../drawing/drawing-util';
import { resolveAppearanceImage } from './appearance-util';
import { AnnotationStatus } from '../base/pdfviewer-utlis';
import { ISize } from '../base';

/**
 * The options of a shape annotation added through `addAnnotation`: one of the
 * shape settings (`LineSettings`, `ArrowSettings`, `RectangleSettings`,
 * `CircleSettings`, `PolygonSettings`, `CloudSettings`) or a plain annotation
 * settings object. It declares every member the shape service reads; the
 * settings classes declare a subset each, plus `vertexPoints` and
 * `isCloudShape`, which callers may pass for line and cloud shapes.
 *
 * @hidden
 */
interface IShapeAddAnnotationOptions extends AnnotationSettingsModel {
    offset?: IPoint;
    pageNumber?: number;
    width?: number;
    height?: number;
    opacity?: number;
    fillColor?: string;
    strokeColor?: string;
    thickness?: number;
    lineHeadStartStyle?: LineHeadStyle;
    lineHeadEndStyle?: LineHeadStyle;
    borderDashArray?: number[];
    borderStyle?: BorderStyle;
    cloudIntensity?: number;
    isCloudShape?: boolean;
    isPrint?: boolean;
    vertexPoints?: PointModel[];
    annotationSelectorSettings?: AnnotationSelectorSettingsModel;
    layer?: Layer;
}

/**
 * @hidden
 */
interface IShapeLabelAnnotation {
    fontColor?: string;
    labelContent?: string;
    labelFillColor?: string;
    fontSize?: number;
    opacity?: number;
    fontFamily?: string;
}

/**
 * @hidden
 */
export interface IShapeAnnotation extends IAnnotationItem {
    bounds: IRectangle
    thickness: number
    borderStyle: string
    borderDashArray: number | number[]
    rotateAngle: string
    isCloudShape: boolean
    cloudIntensity: number
    vertexPoints: PointModel[]
    lineHeadStart: string
    lineHeadEnd: string
    rectangleDifference: string[]
    isLocked: boolean
    id: string
    position?: string
    pageNumber: number
    enableShapeLabel: boolean
    labelContent: string
    labelFillColor: string
    labelBorderColor: string
    fontColor: string
    fontSize: number
    fontFamily : string
    labelBounds: IRectangle
    labelSettings?: ShapeLabelSettingsModel
    isAnnotationRotated: boolean,
    shapeLabelName?: string;
    hasPdfAppearance?: boolean;
    templateAppearanceImage?: HTMLImageElement;
    templateAppearanceId?: string;
    isAppearanceStale?: boolean;
    layer?: string;
    lineHeadStartStyle?: DecoratorShapes
    lineHeadEndStyle?: DecoratorShapes
    width?: number;
    height?: number;
}

/**
 * @hidden
 */
export class ShapeAnnotation {
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;
    /**
     * @private
     */
    public currentAnnotationMode: string;
    /**
     * @private
     */
    public lineOpacity: number;
    /**
     * @private
     */
    public arrowOpacity: number;
    /**
     * @private
     */
    public rectangleOpacity: number;
    /**
     * @private
     */
    public circleOpacity: number;
    /**
     * @private
     */
    public polygonOpacity: number;
    /**
     * @private
     */
    public cloudOpacity: number;
    /**
     * @private
     */
    public borderStyle: string;
    /**
     * @private
     */
    public borderDashArray: number[];
    /**
     * @private
     */
    public lineFillColor: string;
    /**
     * @private
     */
    public arrowFillColor: string;
    /**
     * @private
     */
    public rectangleFillColor: string;
    /**
     * @private
     */
    public circleFillColor: string;
    /**
     * @private
     */
    public polygonFillColor: string;
    /**
     * @private
     */
    public lineStrokeColor: string;
    /**
     * @private
     */
    public arrowStrokeColor: string;
    /**
     * @private
     */
    public rectangleStrokeColor: string;
    /**
     * @private
     */
    public circleStrokeColor: string;
    /**
     * @private
     */
    public polygonStrokeColor: string;
    /**
     * @private
     */
    public lineThickness: number;
    /**
     * @private
     */
    public arrowThickness: number;
    /**
     * @private
     */
    public rectangleThickness: number;
    /**
     * @private
     */
    public circleThickness: number;
    /**
     * @private
     */
    public polygonThickness: number;
    /**
     * @private
     */
    public polylineStrokeColor: string;
    /**
     * @private
     */
    public polylineThickness: number;
    /**
     * @private
     */
    public polylineOpacity: number;
    /**
     * @private
     */
    public polylineStartHead: LineHeadStyle;
    /**
     * @private
     */
    public polylineEndHead: LineHeadStyle;
    /**
     * @private
     */
    public lineDashArray: number | number[];
    /**
     * @private
     */
    public lineStartHead: LineHeadStyle;
    /**
     * @private
     */
    public lineEndHead: LineHeadStyle;
    /**
     * @private
     */
    public arrowDashArray: number | number[];
    /**
     * @private
     */
    public arrowStartHead: LineHeadStyle;
    /**
     * @private
     */
    public arrowEndHead: LineHeadStyle;
    /**
     * @private
     */
    public shapeCount: number = 0;
    /**
     * @private
     */
    public isAddAnnotationProgramatically: boolean = false;

    constructor(pdfviewer: PdfViewer, pdfViewerBase: PdfViewerBase) {
        this.pdfViewer = pdfviewer;
        this.pdfViewerBase = pdfViewerBase;
    }

    /**
     * Validates and normalizes min/max width and height constraints for Rectangle settings.
     * @private
     * @param {RectangleSettingsModel} settings - represents the rectangleSettings
     * @returns {void}
     */
    public validateRectangleSettings(settings?: RectangleSettingsModel): void {
        const rect: RectangleSettingsModel = !isNullOrUndefined(settings) ?
            settings : this.pdfViewer.rectangleSettings;
        if (rect && (rect.minHeight || rect.minWidth || rect.maxHeight || rect.maxWidth)) {
            this.pdfViewerBase.normalizeMinMaxPair(rect, 'minWidth', 'maxWidth');
            this.pdfViewerBase.normalizeMinMaxPair(rect, 'minHeight', 'maxHeight');
        }
    }

    /**
     * Validates and normalizes min/max width and height constraints for Circle settings.
     * @private
     * @param {CircleSettingsModel} settings - represents the circleSettings
     * @returns {void}
     */
    public validateCircleSettings(settings?: CircleSettingsModel): void {
        const circle: CircleSettingsModel = !isNullOrUndefined(settings) ?
            settings : this.pdfViewer.circleSettings;
        if (circle && (circle.minHeight || circle.minWidth || circle.maxHeight || circle.maxWidth)) {
            this.pdfViewerBase.normalizeMinMaxPair(circle, 'minWidth', 'maxWidth');
            this.pdfViewerBase.normalizeMinMaxPair(circle, 'minHeight', 'maxHeight');
        }
    }

    /**
     * @param {MeasureShapeAnnotationBase[] | PdfAnnotationBaseModel} shapeAnnotations - It describes about the shape annotations
     * @param {number} pageNumber - It describes about the page number
     * @param {boolean} isImportAcion - It describes about the whether the import action is true or not
     * @param {boolean} isAnnotOrderAction - It describes about the whether the annotation order action is true or not
     * @private
     * @returns {void}
     */
    public renderShapeAnnotations(shapeAnnotations: MeasureShapeAnnotationBase[] | IShapeAnnotation[] | PdfAnnotationBaseModel,
                                  pageNumber: number, isImportAcion?: boolean,
                                  isAnnotOrderAction?: boolean): void {
        if (shapeAnnotations) {
            if ((shapeAnnotations as MeasureShapeAnnotationBase[]).length >= 1) {
                const shapeAnnots: IAnnotationItem[] = this.pdfViewer.annotation.getStoredAnnotations(pageNumber, shapeAnnotations as MeasureShapeAnnotationBase[], '_annotations_shape');
                if (!shapeAnnots || isAnnotOrderAction || isImportAcion) {
                    for (let i: number = 0; i < (shapeAnnotations as MeasureShapeAnnotationBase[]).length; i++) {
                        const annotation: MeasureShapeAnnotationBase =
                            (shapeAnnotations as MeasureShapeAnnotationBase[])[parseInt(i.toString(), 10)];
                        annotation.annotationAddMode = this.pdfViewer.annotationModule.findAnnotationMode(annotation, pageNumber,
                                                                                                          annotation.AnnotType);
                        let annotationObject: IShapeAnnotation = null;
                        this.shapeCount = this.shapeCount + 1;
                        let isAnnotationRotated: boolean;
                        if (annotation.ShapeAnnotationType) {
                            if (isImportAcion) {
                                if (this.pdfViewerBase.isJsonImported) {
                                    annotation.Bounds =  this.pdfViewerBase.
                                        importJsonForRotatedDocuments(annotation.Rotate, pageNumber, annotation.Bounds,
                                                                      annotation.AnnotationRotation);
                                    isAnnotationRotated = this.pdfViewerBase.isPageRotated;
                                }
                            }
                            let vertexPoints: IPoint[] = null;
                            if (!isNullOrUndefined(annotation.VertexPoints)) {
                                vertexPoints = isImportAcion && this.pdfViewerBase.isJsonImported
                                    ? this.pdfViewerBase.calculateVertexPoints(annotation.Rotate, pageNumber, annotation.VertexPoints,
                                                                               annotation.AnnotationRotation)
                                    : annotation.VertexPoints.map((point: { X: number; x: number; Y: number; y: number; }) => ({
                                        x: !isNullOrUndefined(point.X) ? point.X : point.x,
                                        y: !isNullOrUndefined(point.Y) ? point.Y : point.y
                                    }));
                            }
                            if (annotation.Bounds && annotation.EnableShapeLabel === true) {
                                annotation.LabelBounds = this.pdfViewer.annotationModule.inputElementModule.
                                    calculateLabelBoundsFromLoadedDocument(annotation.Bounds);
                                annotation.LabelBorderColor = annotation.LabelBorderColor ? annotation.LabelBorderColor :
                                    annotation.StrokeColor;
                                annotation.FontColor = annotation.FontColor ? annotation.FontColor : annotation.StrokeColor;
                                annotation.LabelFillColor = annotation.LabelFillColor ? annotation.LabelFillColor : annotation.FillColor;
                                annotation.FontSize = annotation.FontSize ? annotation.FontSize : 16;
                                annotation.FontFamily = annotation.FontFamily ? annotation.FontFamily : 'Helvetica';
                                annotation.LabelSettings = annotation.LabelSettings ? annotation.LabelSettings :
                                    this.pdfViewer.shapeLabelSettings;
                            }
                            const annotationSelectorSettings: AnnotationSelectorSettingsModel = typeof (annotation.AnnotationSelectorSettings) === 'string' ? JSON.parse(annotation.AnnotationSelectorSettings) : annotation.AnnotationSelectorSettings;
                            if (isNullOrUndefined(annotationSelectorSettings)) {
                                this.pdfViewerBase.annotationSelectorSettingLoad(annotation);
                            }
                            else {
                                annotation.AnnotationSelectorSettings = annotationSelectorSettings;
                            }
                            annotation.AnnotationSettings = annotation.AnnotationSettings ?
                                annotation.AnnotationSettings : this.pdfViewer.annotationModule.updateAnnotationSettings(annotation);
                            if (isImportAcion) {
                                annotation.AnnotationSettings = { minHeight: 0, minWidth: 0,
                                    // eslint-disable-next-line security/detect-object-injection
                                    maxHeight: this.pdfViewerBase.pageSize[pageNumber].height,
                                    // eslint-disable-next-line security/detect-object-injection
                                    maxWidth: this.pdfViewerBase.pageSize[pageNumber].width,
                                    isPrint: true, isLock: false
                                };
                            }
                            if (annotation.IsLocked) {
                                annotation.AnnotationSettings.isLock = annotation.IsLocked;
                            }
                            annotation.allowedInteractions = annotation.AllowedInteractions ?
                                annotation.AllowedInteractions as AllowedInteraction[] :
                                this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
                            const left: number = !isNullOrUndefined(annotation.Bounds.X) ? annotation.Bounds.X : annotation.Bounds.x;
                            const top: number = !isNullOrUndefined(annotation.Bounds.Y) ? annotation.Bounds.Y : annotation.Bounds.y;
                            const width: number = annotation.Bounds.Width ? annotation.Bounds.Width : annotation.Bounds.width;
                            const height: number = annotation.Bounds.Height ? annotation.Bounds.Height : annotation.Bounds.height;
                            let status: AnnotationStatus;
                            if (this.pdfViewerBase.isAnnotationImport) {
                                status = AnnotationStatus.NewlyAdded;
                            }
                            annotationObject = {
                                id: 'shape' + this.shapeCount, annotationIndex: annotation.AnnotationIndex, shapeAnnotationType: annotation.ShapeAnnotationType, author: annotation.Author, allowedInteractions: annotation.allowedInteractions, modifiedDate: annotation.ModifiedDate, subject: annotation.Subject, pageNumber: pageNumber,
                                note: annotation.Note, strokeColor: this.pdfViewer.annotation.rgbaToHex(annotation.StrokeColor),
                                fillColor: this.pdfViewer.annotation.rgbaToHex(annotation.FillColor),
                                opacity: annotation.Opacity, thickness: annotation.Thickness, rectangleDifference:
                                  annotation.RectangleDifference, borderStyle: annotation.BorderStyle, borderDashArray:
                                   this.pdfViewer.annotation.getBorderDashArray(annotation.BorderDashArray),
                                rotateAngle: annotation.RotateAngle, isCloudShape: annotation.IsCloudShape,
                                cloudIntensity: annotation.CloudIntensity, vertexPoints: vertexPoints, lineHeadStart:
                                 annotation.LineHeadStart, lineHeadEnd: annotation.LineHeadEnd, isLocked: annotation.IsLocked,
                                comments: this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation,
                                                                                                annotation.Author),
                                review: {state: annotation.State, stateModel: annotation.StateModel,
                                    modifiedDate: annotation.ModifiedDate, author: annotation.Author },
                                annotName: annotation.AnnotName, bounds: { left: left, top: top, width: width,
                                    height: height, right: annotation.Bounds.Right, bottom: annotation.Bounds.Bottom },
                                labelContent: annotation.LabelContent, enableShapeLabel: annotation.EnableShapeLabel,
                                shapeLabelName: annotation.ShapeLabelName,
                                labelFillColor: annotation.LabelFillColor, fontColor: annotation.FontColor,
                                labelBorderColor: annotation.LabelBorderColor, fontSize:
                                annotation.FontSize, fontFamily: annotation.FontFamily,
                                labelBounds: annotation.LabelBounds as IRectangle,
                                annotationSelectorSettings: this.getSettings(annotation),
                                labelSettings: annotation.LabelSettings, annotationSettings: annotation.AnnotationSettings,
                                customData: this.pdfViewer.annotation.getCustomData(annotation), isPrint: annotation.IsPrint,
                                isCommentLock: annotation.IsCommentLock, isAnnotationRotated: isAnnotationRotated,
                                originalName: annotation.OriginalName ? annotation.OriginalName : null,
                                status: !isNullOrUndefined(annotation.Status) ? annotation.Status : status,
                                hasPdfAppearance: annotation.hasPdfAppearance,
                                templateAppearanceImage: annotation.templateAppearanceImage,
                                templateAppearanceId: annotation.templateAppearanceId,
                                isAppearanceStale: annotation.isAppearanceStale, layer: annotation.Layer
                            };
                            let vPoints: PointModel[] = annotationObject.vertexPoints;
                            if (vertexPoints == null) {
                                vPoints = [];
                            }
                            annotation.AnnotationSelectorSettings = annotation.AnnotationSelectorSettings ? typeof(annotation.AnnotationSelectorSettings) === 'string' ? JSON.parse(annotation.AnnotationSelectorSettings) : annotation.AnnotationSelectorSettings : this.pdfViewer.annotationSelectorSettings;
                            const annot: PdfAnnotationBaseModel = {
                                id: 'shape' + this.shapeCount, annotationIndex: annotation.AnnotationIndex, shapeAnnotationType: this.getShapeType(annotationObject), author: annotationObject.author, allowedInteractions: annotationObject.allowedInteractions as AllowedInteraction[], modifiedDate: annotationObject.modifiedDate, annotName: annotationObject.annotName,
                                subject: annotationObject.subject, notes: annotationObject.note, fillColor: annotationObject.fillColor,
                                strokeColor: annotationObject.strokeColor, opacity: annotationObject.opacity,
                                thickness: annotationObject.thickness, borderStyle: annotationObject.borderStyle, borderDashArray: this.pdfViewer.annotation.getBorderDashArray(annotationObject.borderDashArray), rotateAngle: parseFloat(annotationObject.rotateAngle.split('Angle')[1]), comments: annotationObject.comments, review: annotationObject.review,                            isCloudShape: annotationObject.isCloudShape, cloudIntensity: annotationObject.cloudIntensity, taregetDecoraterShapes: this.pdfViewer.annotation.getArrowType(annotationObject.lineHeadEnd),
                                sourceDecoraterShapes: this.pdfViewer.annotation.getArrowType(annotationObject.lineHeadStart),
                                vertexPoints: vPoints, bounds: { x: annotationObject.bounds.left, y: annotationObject.bounds.top,
                                    width: annotationObject.bounds.width, height: annotationObject.bounds.height },
                                pageIndex: annotationObject.pageNumber,
                                labelContent: annotation.LabelContent, enableShapeLabel: annotation.EnableShapeLabel,
                                shapeLabelName: annotation.ShapeLabelName,
                                labelFillColor: annotation.LabelFillColor,
                                fontColor: annotation.FontColor, labelBorderColor: annotation.LabelBorderColor,
                                fontSize: annotation.FontSize, fontFamily: annotation.FontFamily,
                                labelBounds: annotation.LabelBounds as PdfBoundsModel,
                                annotationSelectorSettings: annotation.AnnotationSelectorSettings,
                                annotationSettings: annotationObject.annotationSettings, annotationAddMode: annotation.annotationAddMode,
                                isPrint: annotation.IsPrint, isCommentLock: annotationObject.isCommentLock,
                                customData: annotationObject.customData,
                                status: !isNullOrUndefined(annotation.Status) ? annotation.Status : status,
                                hasPdfAppearance: annotation.hasPdfAppearance,
                                templateAppearanceImage: annotation.templateAppearanceImage,
                                templateAppearanceId: annotation.templateAppearanceId,
                                isAppearanceStale: annotation.isAppearanceStale, layer: annotationObject.layer
                            };
                            // The appearance image is a live HTMLImageElement that does not survive the
                            // JSON round trip of the annotation collection. Capture the existing entry
                            // before the add replaces it, then restore the image from the serialized
                            // data URL so that the print and download paths paint the same appearance.
                            const previousAnnot: PdfAnnotationBaseModel = this.pdfViewer.nameTable[annot.id];
                            const addedAnnot: PdfAnnotationBaseModel = this.pdfViewer.add(annot as PdfAnnotationBase);
                            if (isImportAcion) {
                                this.pdfViewer.annotationModule.skipAppearanceForImport(annotationObject.annotName);
                                addedAnnot.hasPdfAppearance = false;
                                addedAnnot.templateAppearanceImage = null;
                                addedAnnot.templateAppearanceId = null;
                                addedAnnot.isAppearanceStale = false;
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
                            this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_shape', isImportAcion);
                            const nameTableAnnot: PdfAnnotationBaseModel =
                                (this.pdfViewer.nameTable as { [key: string]: PdfAnnotationBaseModel })[annot.id];
                            if (nameTableAnnot && nameTableAnnot.wrapper && nameTableAnnot.wrapper.bounds &&
                                (annot.shapeAnnotationType === 'Line' || annot.shapeAnnotationType === 'Polygon' ||
                                    annot.shapeAnnotationType === 'Polyline' ||
                                    annot.shapeAnnotationType === 'LineWidthArrowHead')) {
                                let collectionIndex: number = -1;
                                const collection: IAnnotationItem[] = this.pdfViewer.annotations;
                                for (let j: number = 0; j < collection.length; j++) {
                                    if (collection[j as number].uniqueKey === annot.id) {
                                        collectionIndex = j;
                                        break;
                                    }
                                }
                                if (collectionIndex !== -1) {
                                    const existingAnnot: IAnnotationItem = collection[collectionIndex as number];
                                    const wrapperBounds: Rect = nameTableAnnot.wrapper.bounds;
                                    (existingAnnot as IShapeAnnotation).bounds.left = wrapperBounds.x;
                                    (existingAnnot as IShapeAnnotation).bounds.top = wrapperBounds.y;
                                    (existingAnnot as IShapeAnnotation).bounds.width = wrapperBounds.width;
                                    (existingAnnot as IShapeAnnotation).bounds.height = wrapperBounds.height;
                                    (existingAnnot as IShapeAnnotation).bounds.right = wrapperBounds.right;
                                    (existingAnnot as IShapeAnnotation).bounds.bottom = wrapperBounds.bottom;
                                }
                            }
                            if (this.isAddAnnotationProgramatically)
                            {
                                const settings: { opacity: number; strokeColor: string; thickness: number; modifiedDate: string;
                                    width: number; height: number; } = {
                                    opacity: annot.opacity, strokeColor: annot.strokeColor, thickness: annot.thickness,
                                    modifiedDate: annot.modifiedDate,
                                    width: annot.bounds.width, height: annot.bounds.height
                                };
                                this.pdfViewer.fireAnnotationAdd(annot.pageIndex, annot.annotName,
                                                                 annotation.ShapeAnnotationType as AnnotationType,
                                                                 annot.bounds, settings, null, null, null, annotationObject.labelSettings);
                            }
                        }
                    }
                }
            } else if ((shapeAnnotations as PdfAnnotationBaseModel).shapeAnnotationType) {
                const annotationBase: PdfAnnotationBaseModel = shapeAnnotations as PdfAnnotationBaseModel;
                const annotationObject: IShapeAnnotation = this.createAnnotationObject(annotationBase);
                if (!isNullOrUndefined(annotationBase.formFieldAnnotationType) && (annotationBase.formFieldAnnotationType as string) !== '')
                {this.pdfViewer.annotationModule.isFormFieldShape = true; }
                else
                {this.pdfViewer.annotationModule.isFormFieldShape = false; }
                this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_shape', isImportAcion);
                if (annotationBase) {
                    annotationBase.customData = annotationObject.customData;
                }
                this.pdfViewer.annotationModule.triggerAnnotationAdd(annotationBase);
            }
        }
    }

    /**
     * @param {MeasureShapeAnnotationBase} annotation - It describes about the annotation
     * @private
     * @returns {AnnotationSelectorSettingsModel} - AnnotationSelectorSettingsModel
     */
    public getSettings(annotation : MeasureShapeAnnotationBase) : AnnotationSelectorSettingsModel {
        let selector: AnnotationSelectorSettingsModel = this.pdfViewer.annotationSelectorSettings;
        if (annotation.AnnotationSelectorSettings) {
            selector = typeof(annotation.AnnotationSelectorSettings) === 'string' ? JSON.parse(annotation.AnnotationSelectorSettings) : annotation.AnnotationSelectorSettings;
        } else {
            selector = this.getSelector(annotation.ShapeAnnotationType, annotation.Subject);
        }
        return selector;
    }

    /**
     * @param {AnnotType} type - It describes about the annotation type
     * @private
     * @returns {void}
     */
    public setAnnotationType(type: AnnotType): void {
        this.updateShapeProperties();
        this.pdfViewerBase.disableTextSelectionMode();
        let author: string = 'Guest';
        let subject: string = '';
        let borderDashArray: number[] = [];
        let borderStyle: string = '';
        let cloudIntensity: number = null;
        let customData: object;
        switch (type) {
        case 'Line': {
            this.currentAnnotationMode = 'Line';
            const modifiedDateLine: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.lineSettings.author ? this.pdfViewer.lineSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.lineSettings.subject ? this.pdfViewer.lineSettings.subject : 'Line';
            customData = !isNullOrUndefined(this.pdfViewer.annotationSettings.customData) ?
                this.pdfViewer.annotationSettings.customData : this.pdfViewer.lineSettings.customData ?
                    this.pdfViewer.lineSettings.customData : null;
            borderDashArray = this.pdfViewer.lineSettings.borderDashArray ? this.pdfViewer.lineSettings.borderDashArray : [];
            borderStyle = this.pdfViewer.annotation.getBorderStyle(undefined, borderDashArray);
            this.pdfViewer.drawingObject = {
                shapeAnnotationType: this.setShapeType('Line'), fillColor: this.lineFillColor, notes: '', strokeColor: this.lineStrokeColor, opacity: this.lineOpacity,
                thickness: this.lineThickness, modifiedDate: modifiedDateLine, borderDashArray: borderDashArray,
                sourceDecoraterShapes: this.pdfViewer.annotation.getArrowType(this.lineStartHead.toString()),
                taregetDecoraterShapes: this.pdfViewer.annotation.getArrowType(this.lineEndHead.toString()),
                author: author, subject: subject, lineHeadStart: this.lineStartHead, lineHeadEnd: this.lineEndHead,
                isCommentLock: false, customData: customData, borderStyle: borderStyle
            };
            this.pdfViewer.tool = 'Line';
            break;
        }
        case 'Arrow': {
            this.currentAnnotationMode = 'Arrow';
            const modifiedDateArrow: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.arrowSettings.author ? this.pdfViewer.arrowSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.arrowSettings.subject ? this.pdfViewer.arrowSettings.subject : 'Arrow';
            customData = !isNullOrUndefined(this.pdfViewer.annotationSettings.customData) ?
                this.pdfViewer.annotationSettings.customData : this.pdfViewer.arrowSettings.customData ?
                    this.pdfViewer.arrowSettings.customData : null;
            borderDashArray = this.pdfViewer.arrowSettings.borderDashArray ? this.pdfViewer.arrowSettings.borderDashArray : [];
            borderStyle = this.pdfViewer.annotation.getBorderStyle(undefined, borderDashArray);
            this.pdfViewer.drawingObject = {
                shapeAnnotationType: this.setShapeType('Arrow'), opacity: this.arrowOpacity,
                sourceDecoraterShapes: this.pdfViewer.annotation.getArrowType(this.arrowStartHead.toString()),
                taregetDecoraterShapes: this.pdfViewer.annotation.getArrowType(this.arrowEndHead.toString()),
                fillColor: this.arrowFillColor, strokeColor: this.arrowStrokeColor, notes: '', thickness: this.arrowThickness,
                borderDashArray: borderDashArray, author: author, subject: subject,
                modifiedDate: modifiedDateArrow, lineHeadStart: this.arrowStartHead, lineHeadEnd: this.arrowEndHead,
                isCommentLock: false, customData: customData, borderStyle: borderStyle
            };
            this.pdfViewer.tool = 'Line';
            break;
        }
        case 'Rectangle': {
            this.currentAnnotationMode = 'Rectangle';
            const modifiedDateRect: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.rectangleSettings.author ? this.pdfViewer.rectangleSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.rectangleSettings.subject ? this.pdfViewer.rectangleSettings.subject : 'Rectangle';
            cloudIntensity = this.pdfViewer.rectangleSettings.cloudIntensity ?
                this.pdfViewer.annotation.getCloudIntensity(this.pdfViewer.rectangleSettings.cloudIntensity) : 1;
            customData = !isNullOrUndefined(this.pdfViewer.annotationSettings.customData) ?
                this.pdfViewer.annotationSettings.customData : this.pdfViewer.rectangleSettings.customData ?
                    this.pdfViewer.rectangleSettings.customData : null;
            borderDashArray = this.pdfViewer.rectangleSettings.borderDashArray ?
                this.pdfViewer.rectangleSettings.borderDashArray : [];
            borderStyle = this.pdfViewer.rectangleSettings.borderStyle ? this.pdfViewer.annotation.getBorderStyle(this.pdfViewer.rectangleSettings.borderStyle, borderDashArray) : 'Solid';
            this.pdfViewer.drawingObject = {
                shapeAnnotationType: this.setShapeType('Rectangle'), strokeColor: this.rectangleStrokeColor,
                fillColor: this.rectangleFillColor, opacity: this.rectangleOpacity, notes: '',
                thickness: this.rectangleThickness, borderDashArray: borderDashArray, modifiedDate: modifiedDateRect,
                author: author, subject: subject, isCommentLock: false, customData: customData,
                borderStyle: borderStyle, cloudIntensity: cloudIntensity
            };
            this.pdfViewer.tool = 'DrawTool';
            break;
        }
        case 'Circle': {
            this.currentAnnotationMode = 'Circle';
            const modifiedDateCir: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.circleSettings.author ? this.pdfViewer.circleSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.circleSettings.subject ? this.pdfViewer.circleSettings.subject : 'Circle';
            cloudIntensity = this.pdfViewer.circleSettings.cloudIntensity ?
                this.pdfViewer.annotation.getCloudIntensity(this.pdfViewer.circleSettings.cloudIntensity) : 1;
            customData = !isNullOrUndefined(this.pdfViewer.annotationSettings.customData) ?
                this.pdfViewer.annotationSettings.customData : this.pdfViewer.circleSettings.customData ?
                    this.pdfViewer.circleSettings.customData : null;
            borderDashArray = this.pdfViewer.circleSettings.borderDashArray ? this.pdfViewer.circleSettings.borderDashArray : [];
            borderStyle = this.pdfViewer.circleSettings.borderStyle ?
                this.pdfViewer.annotation.getBorderStyle(this.pdfViewer.circleSettings.borderStyle, borderDashArray) : 'Solid';
            this.pdfViewer.drawingObject = {
                shapeAnnotationType: this.setShapeType('Circle'), strokeColor: this.circleStrokeColor,
                fillColor: this.circleFillColor, opacity: this.circleOpacity, notes: '',
                thickness: this.circleThickness, borderDashArray: borderDashArray, modifiedDate: modifiedDateCir,
                author: author, subject: subject, isCommentLock: false, customData: customData,
                borderStyle: borderStyle, cloudIntensity: cloudIntensity
            };
            this.pdfViewer.tool = 'DrawTool';
            break;
        }
        case 'Polygon': {
            this.currentAnnotationMode = 'Polygon';
            const modifiedDatePolygon: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.polygonSettings.author ? this.pdfViewer.polygonSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.polygonSettings.subject ? this.pdfViewer.polygonSettings.subject : 'Polygon';
            customData = !isNullOrUndefined(this.pdfViewer.annotationSettings.customData) ?
                this.pdfViewer.annotationSettings.customData : this.pdfViewer.polygonSettings.customData ?
                    this.pdfViewer.polygonSettings.customData : null;
            cloudIntensity = this.pdfViewer.polygonSettings.cloudIntensity ?
                this.pdfViewer.annotation.getCloudIntensity(this.pdfViewer.polygonSettings.cloudIntensity) : 1;
            borderDashArray = this.pdfViewer.polygonSettings.borderDashArray ? this.pdfViewer.polygonSettings.borderDashArray : [];
            borderStyle = this.pdfViewer.polygonSettings.borderStyle ?
                this.pdfViewer.annotation.getBorderStyle(this.pdfViewer.polygonSettings.borderStyle, borderDashArray) : 'Solid';
            this.pdfViewer.drawingObject = {
                strokeColor: this.polygonStrokeColor, fillColor: this.polygonFillColor,
                opacity: this.polygonOpacity, thickness: this.polygonThickness, borderDashArray: borderDashArray,
                notes: '', author: author, subject: subject,
                modifiedDate: modifiedDatePolygon, borderStyle: borderStyle, isCommentLock: false, customData: customData,
                cloudIntensity: cloudIntensity
            };
            this.pdfViewer.tool = 'Polygon';
            break;
        }
        case 'Polyline': {
            this.currentAnnotationMode = 'Polyline';
            const modifiedDatePolyline: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.polylineSettings.author ? this.pdfViewer.polylineSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.polylineSettings.subject ? this.pdfViewer.polylineSettings.subject : 'Polyline';
            customData = !isNullOrUndefined(this.pdfViewer.annotationSettings.customData) ?
                this.pdfViewer.annotationSettings.customData : this.pdfViewer.polylineSettings.customData ?
                    this.pdfViewer.polylineSettings.customData : null;
            borderDashArray = this.pdfViewer.polylineSettings.borderDashArray ? this.pdfViewer.polylineSettings.borderDashArray : [];
            //Cloud is applicable only to closed shapes, so an open polyline always falls back to Solid/Dashed.
            borderStyle = this.pdfViewer.polylineSettings.borderStyle === BorderStyle.Cloud ? 'Solid' :
                this.pdfViewer.annotation.getBorderStyle(this.pdfViewer.polylineSettings.borderStyle, borderDashArray);
            this.polylineStrokeColor = this.pdfViewer.polylineSettings.strokeColor ? this.pdfViewer.polylineSettings.strokeColor : '#ff0000';
            this.polylineThickness = this.pdfViewer.polylineSettings.thickness > 0 ? this.pdfViewer.polylineSettings.thickness : 1;
            this.polylineOpacity = !isNullOrUndefined(this.pdfViewer.polylineSettings.opacity) ?
                this.pdfViewer.polylineSettings.opacity : 1;
            this.polylineStartHead = this.pdfViewer.polylineSettings.lineHeadStartStyle ?
                this.pdfViewer.polylineSettings.lineHeadStartStyle : 'None';
            this.polylineEndHead = this.pdfViewer.polylineSettings.lineHeadEndStyle ?
                this.pdfViewer.polylineSettings.lineHeadEndStyle : 'None';
            this.pdfViewer.drawingObject = {
                shapeAnnotationType: 'Polyline',
                strokeColor: this.polylineStrokeColor, notes: '',
                opacity: this.polylineOpacity, thickness: this.polylineThickness,
                borderDashArray: borderDashArray, author: author, subject: subject,
                modifiedDate: modifiedDatePolyline, isCommentLock: false, customData: customData,
                borderStyle: borderStyle, lineHeadStart: this.polylineStartHead, lineHeadEnd: this.polylineEndHead,
                sourceDecoraterShapes: this.pdfViewer.annotation.getArrowType(this.polylineStartHead.toString()),
                taregetDecoraterShapes: this.pdfViewer.annotation.getArrowType(this.polylineEndHead.toString())
            };
            this.pdfViewer.tool = 'Polyline';
            break;
        }
        case 'Cloud': {
            this.currentAnnotationMode = 'Polygon';
            const modifiedDatePolygon: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.cloudSettings.author ? this.pdfViewer.cloudSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.cloudSettings.subject ? this.pdfViewer.cloudSettings.subject : 'Polygon';
            customData = !isNullOrUndefined(this.pdfViewer.annotationSettings.customData) ?
                this.pdfViewer.annotationSettings.customData : this.pdfViewer.cloudSettings.customData ?
                    this.pdfViewer.cloudSettings.customData : null;
            borderStyle = 'Cloud';
            cloudIntensity = this.pdfViewer.cloudSettings.cloudIntensity ?
                this.pdfViewer.annotation.getCloudIntensity(this.pdfViewer.cloudSettings.cloudIntensity) : 1;
            this.pdfViewer.drawingObject = {
                strokeColor: this.polygonStrokeColor, fillColor: this.polygonFillColor,
                opacity: this.cloudOpacity, thickness: this.polygonThickness, borderDashArray: '0',
                notes: '', author: author, subject: subject,
                modifiedDate: modifiedDatePolygon, borderStyle: borderStyle.toString(), isCloudShape: true,
                isCommentLock: false, customData: customData, cloudIntensity: cloudIntensity
            };
            this.pdfViewer.tool = 'Polygon';
            break;
        }
        }
    }

    private updateShapeProperties(): void {
        this.lineFillColor = this.pdfViewer.lineSettings.fillColor ? this.pdfViewer.lineSettings.fillColor : '#ffffff00';
        this.lineStrokeColor = this.pdfViewer.lineSettings.strokeColor ? this.pdfViewer.lineSettings.strokeColor : '#ff0000';
        this.lineThickness = this.pdfViewer.lineSettings.thickness ? this.pdfViewer.lineSettings.thickness : 1;
        this.lineOpacity = !isNullOrUndefined(this.pdfViewer.lineSettings.opacity) ? this.pdfViewer.lineSettings.opacity : 1;
        this.lineDashArray = this.pdfViewer.lineSettings.borderDashArray ? this.pdfViewer.lineSettings.borderDashArray : 0;
        this.lineStartHead = this.pdfViewer.lineSettings.lineHeadStartStyle ? this.pdfViewer.lineSettings.lineHeadStartStyle : 'None';
        this.lineEndHead = this.pdfViewer.lineSettings.lineHeadEndStyle ? this.pdfViewer.lineSettings.lineHeadEndStyle : 'None';
        this.arrowFillColor = this.pdfViewer.arrowSettings.fillColor ? this.pdfViewer.arrowSettings.fillColor : '#ffffff00';
        this.arrowStrokeColor = this.pdfViewer.arrowSettings.strokeColor ? this.pdfViewer.arrowSettings.strokeColor : '#ff0000';
        this.arrowThickness = this.pdfViewer.arrowSettings.thickness ? this.pdfViewer.arrowSettings.thickness : 1;
        this.arrowOpacity = !isNullOrUndefined(this.pdfViewer.arrowSettings.opacity) ? this.pdfViewer.arrowSettings.opacity : 1;
        this.arrowDashArray = this.pdfViewer.arrowSettings.borderDashArray ? this.pdfViewer.arrowSettings.borderDashArray : 0;
        this.arrowStartHead = this.pdfViewer.arrowSettings.lineHeadStartStyle ? this.pdfViewer.arrowSettings.lineHeadStartStyle : 'Closed';
        this.arrowEndHead = this.pdfViewer.arrowSettings.lineHeadEndStyle ? this.pdfViewer.arrowSettings.lineHeadEndStyle : 'Closed';
        this.rectangleFillColor = this.pdfViewer.rectangleSettings.fillColor ? this.pdfViewer.rectangleSettings.fillColor : '#ffffff00';
        this.rectangleStrokeColor = this.pdfViewer.rectangleSettings.strokeColor ? this.pdfViewer.rectangleSettings.strokeColor : '#ff0000';
        this.rectangleThickness = this.pdfViewer.rectangleSettings.thickness ? this.pdfViewer.rectangleSettings.thickness : 1;
        this.rectangleOpacity = !isNullOrUndefined(this.pdfViewer.rectangleSettings.opacity) ? this.pdfViewer.rectangleSettings.opacity : 1;
        this.circleFillColor = this.pdfViewer.circleSettings.fillColor ? this.pdfViewer.circleSettings.fillColor : '#ffffff00';
        this.circleStrokeColor = this.pdfViewer.circleSettings.strokeColor ? this.pdfViewer.circleSettings.strokeColor : '#ff0000';
        this.circleThickness = this.pdfViewer.circleSettings.thickness ? this.pdfViewer.circleSettings.thickness : 1;
        this.circleOpacity = !isNullOrUndefined(this.pdfViewer.circleSettings.opacity) ? this.pdfViewer.circleSettings.opacity : 1;
        this.polygonFillColor = this.pdfViewer.polygonSettings.fillColor ? this.pdfViewer.polygonSettings.fillColor : '#ffffff00';
        this.polygonStrokeColor = this.pdfViewer.polygonSettings.strokeColor ? this.pdfViewer.polygonSettings.strokeColor : '#ff0000';
        this.polygonThickness = this.pdfViewer.polygonSettings.thickness ? this.pdfViewer.polygonSettings.thickness : 1;
        this.polygonOpacity = !isNullOrUndefined(this.pdfViewer.polygonSettings.opacity) ? this.pdfViewer.polygonSettings.opacity : 1;
    }

    private setShapeType(shape: string): PdfAnnotationType {
        let shapeType: PdfAnnotationType;
        switch (shape) {
        case 'Line':
            shapeType = 'Line';
            break;
        case 'Circle':
            shapeType = 'Ellipse';
            break;
        case 'Square':
            shapeType = 'Rectangle';
            break;
        case 'Polyline':
            shapeType = 'Line';
            break;
        case 'Arrow':
            shapeType = 'LineWidthArrowHead';
            break;
        }
        return shapeType;
    }

    private getShapeType(shape: IShapeAnnotation): PdfAnnotationType {
        let shapeType: PdfAnnotationType;
        switch (shape.shapeAnnotationType) {
        case 'Line':
            shapeType = 'Line';
            break;
        case 'Circle':
            shapeType = 'Ellipse';
            break;
        case 'Square':
            shapeType = 'Rectangle';
            break;
        case 'Polyline':
            shapeType = 'Polyline';
            break;
        case 'Polygon':
            shapeType = 'Polygon';
            break;
        }
        if (shape.shapeAnnotationType === 'Line' && (shape.lineHeadStart !== 'None' || shape.lineHeadEnd !== 'None')) {
            shapeType = 'LineWidthArrowHead';
        }
        return shapeType;
    }

    private getShapeAnnotType(shape: PdfAnnotationType): string {
        let shapeType: string;
        switch (shape) {
        case 'Line':
        case 'LineWidthArrowHead':
            shapeType = 'Line';
            break;
        case 'Rectangle':
            shapeType = 'Square';
            break;
        case 'Ellipse':
            shapeType = 'Circle';
            break;
        case 'Polygon':
            shapeType = 'Polygon';
            break;
        case 'Polyline':
            shapeType = 'Polyline';
            break;
        }
        return shapeType;
    }

    /**
     * @param {string} property - It describes about the property
     * @param {number} pageNumber - It describes about the page number
     * @param {PdfAnnotationBaseModel} annotationBase - It describes about the annotation base
     * @param {boolean} toolMoved - It describes about the tool moved
     * @private
     * @returns {IShapeAnnotation} - Ishapeannotation
     */
    public modifyInCollection(property: string, pageNumber: number, annotationBase: PdfAnnotationBaseModel,
                              toolMoved?: boolean): IShapeAnnotation {
        if (!isNullOrUndefined(annotationBase.formFieldAnnotationType) && (annotationBase.formFieldAnnotationType as string) !== '')
        {this.pdfViewer.annotationModule.isFormFieldShape = true; }
        else
        {this.pdfViewer.annotationModule.isFormFieldShape = false; }
        if (toolMoved) {
            this.pdfViewerBase.updateDocumentEditedProperty(true);
        }
        let currentAnnotObject: IShapeAnnotation = null;
        if (annotationBase) {
            if (property === 'bounds') {
                this.pdfViewer.annotationModule.stickyNotesAnnotationModule.updateAnnotationModifiedDate(annotationBase, true);
            }
        }
        const pageAnnotations: IShapeAnnotation[] = this.getAnnotations(pageNumber, null);
        if (pageAnnotations != null && annotationBase) {
            for (let i: number = 0; i < pageAnnotations.length; i++) {
                if (annotationBase.id === pageAnnotations[parseInt(i.toString(), 10)].id) {
                    if (property === 'bounds') {
                        this.pdfViewerBase.isBounds =
                        this.pdfViewerBase.boundsCalculation(pageAnnotations[parseInt(i.toString(), 10)].bounds,
                                                             annotationBase.wrapper.bounds);
                        if (this.pdfViewerBase.isBounds) {
                            if (pageAnnotations[parseInt(i.toString(), 10)].shapeAnnotationType === 'Line' ||
                                pageAnnotations[parseInt(i.toString(), 10)].shapeAnnotationType === 'Polyline') {
                                pageAnnotations[parseInt(i.toString(), 10)].vertexPoints = annotationBase.vertexPoints;
                                pageAnnotations[parseInt(i.toString(), 10)].bounds =
                                {
                                    left: annotationBase.wrapper.bounds.x, top: annotationBase.wrapper.bounds.y,
                                    width: annotationBase.wrapper.bounds.width,
                                    height: annotationBase.wrapper.bounds.height, right: annotationBase.wrapper.bounds.right,
                                    bottom: annotationBase.wrapper.bounds.bottom
                                };
                            } else if (pageAnnotations[parseInt(i.toString(), 10)].shapeAnnotationType === 'Polygon') {
                                pageAnnotations[parseInt(i.toString(), 10)].vertexPoints = annotationBase.vertexPoints;
                                pageAnnotations[parseInt(i.toString(), 10)].bounds = {
                                    left: annotationBase.wrapper.bounds.x,
                                    top: annotationBase.wrapper.bounds.y, width: annotationBase.wrapper.bounds.width,
                                    height: annotationBase.wrapper.bounds.height, right: annotationBase.wrapper.bounds.right,
                                    bottom: annotationBase.wrapper.bounds.bottom
                                };
                            } else {
                                pageAnnotations[parseInt(i.toString(), 10)].bounds = {
                                    left: annotationBase.bounds.x,
                                    top: annotationBase.bounds.y, width: annotationBase.bounds.width,
                                    height: annotationBase.bounds.height, right: annotationBase.bounds.right,
                                    bottom: annotationBase.bounds.bottom
                                };
                            }
                        }
                        if (pageAnnotations[parseInt(i.toString(), 10)].enableShapeLabel === true && annotationBase.wrapper) {
                            let labelTop: number = 0;
                            let labelLeft: number = 0;
                            let labelWidth: number = 0;
                            const labelHeight: number = 24.6;
                            const labelMaxWidth: number = 151;
                            if (annotationBase.wrapper.bounds.width) {
                                labelWidth = (annotationBase.wrapper.bounds.width / 2);
                                labelWidth = (labelWidth > 0 && labelWidth < labelMaxWidth) ? labelWidth : labelMaxWidth;
                            }
                            if (annotationBase.wrapper.bounds.left) {
                                labelLeft = ( annotationBase.wrapper.bounds.left + (annotationBase.wrapper.bounds.width / 2)
                                 - (labelWidth / 2) );
                            }
                            if (annotationBase.wrapper.bounds.top) {
                                labelTop = (annotationBase.wrapper.bounds.top + (annotationBase.wrapper.bounds.height / 2) - 12.3 );
                            }
                            pageAnnotations[parseInt(i.toString(), 10)].labelBounds =
                             { left: labelLeft, top: labelTop, width: labelWidth, height: labelHeight, right: 0, bottom: 0 };
                        }
                        if (annotationBase.hasPdfAppearance) {
                            pageAnnotations[parseInt(i.toString(), 10)].hasPdfAppearance = annotationBase.hasPdfAppearance;
                            pageAnnotations[parseInt(i.toString(), 10)].isAppearanceStale = annotationBase.isAppearanceStale;
                            pageAnnotations[parseInt(i.toString(), 10)].templateAppearanceImage = annotationBase.templateAppearanceImage;
                            pageAnnotations[parseInt(i.toString(), 10)].templateAppearanceId = annotationBase.templateAppearanceId;
                        }
                    } else if (property === 'fill') {
                        pageAnnotations[parseInt(i.toString(), 10)].fillColor = annotationBase.shapeAnnotationType === 'Polyline' ?
                            annotationBase.fillColor : annotationBase.wrapper.children[0].style.fill;
                    } else if (property === 'stroke') {
                        pageAnnotations[parseInt(i.toString(), 10)].strokeColor = annotationBase.wrapper.children[0].style.strokeColor;
                    } else if (property === 'opacity') {
                        pageAnnotations[parseInt(i.toString(), 10)].opacity = annotationBase.wrapper.children[0].style.opacity;
                    } else if (property === 'thickness') {
                        pageAnnotations[parseInt(i.toString(), 10)].thickness = annotationBase.wrapper.children[0].style.strokeWidth;
                    } else if (property === 'dashArray') {
                        pageAnnotations[parseInt(i.toString(), 10)].borderDashArray =
                            (annotationBase as MeasureShapeAnnotationBase).borderDashArray;
                    } else if (property === 'borderStyle') {
                        pageAnnotations[parseInt(i.toString(), 10)].borderStyle = annotationBase.borderStyle;
                    } else if (property === 'cloudIntensity') {
                        pageAnnotations[parseInt(i.toString(), 10)].cloudIntensity = annotationBase.cloudIntensity;
                    } else if (property === 'startArrow') {
                        pageAnnotations[parseInt(i.toString(), 10)].lineHeadStart =
                         this.pdfViewer.annotation.getArrowTypeForCollection(annotationBase.sourceDecoraterShapes);
                    } else if (property === 'endArrow') {
                        pageAnnotations[parseInt(i.toString(), 10)].lineHeadEnd =
                         this.pdfViewer.annotation.getArrowTypeForCollection(annotationBase.taregetDecoraterShapes);
                    } else if (property === 'notes') {
                        pageAnnotations[parseInt(i.toString(), 10)].note = annotationBase.notes;
                    } else if (property === 'delete') {
                        currentAnnotObject = pageAnnotations.splice(i, 1)[0];
                        // Preserve the position in annotation module map for re-insertion during collaborative modify
                        if (currentAnnotObject && currentAnnotObject.annotName && this.pdfViewer.annotation.isModifyAction) {
                            this.pdfViewer.annotation.storedAnnotationIndexes.set(currentAnnotObject.annotName, i);
                        }
                        break;
                    } else if (property === 'labelContent') {
                        pageAnnotations[parseInt(i.toString(), 10)].note = annotationBase.labelContent;
                        pageAnnotations[parseInt(i.toString(), 10)].labelContent = annotationBase.labelContent;
                    } else if (property === 'layer') {
                        pageAnnotations[parseInt(i.toString(), 10)].layer = annotationBase.layer;
                    } else if (property === 'fontColor') {
                        pageAnnotations[parseInt(i.toString(), 10)].fontColor = annotationBase.fontColor;
                    } else if (property === 'fontSize') {
                        pageAnnotations[parseInt(i.toString(), 10)].fontSize = annotationBase.fontSize;
                    }
                    if (this.pdfViewerBase.isBounds) {
                        pageAnnotations[parseInt(i.toString(), 10)].modifiedDate =
                            this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
                    }
                    if (property === 'fill' || property === 'stroke' || property === 'opacity' || property === 'thickness' || property === 'dashArray' || property === 'borderStyle' || property === 'cloudIntensity' || property === 'startArrow' || property === 'endArrow' || property === 'fontColor' || property === 'fontSize' || property === 'labelContent') {
                        this.pdfViewer.annotationModule.invalidateAppearanceImage(annotationBase);
                        this.pdfViewer.annotationModule.invalidateAppearanceImage(pageAnnotations[parseInt(i.toString(), 10)]);
                        this.pdfViewer.drawing.refreshCanvasDiagramLayer(null, pageNumber);
                        const drawingObject: PdfAnnotationBaseModel = this.pdfViewer.nameTable[annotationBase.id];
                        if (drawingObject) {
                            const annotModule: Annotation = this.pdfViewer.annotationModule;
                            if (annotModule.isUndoRedoAction && annotModule.isUndoAction) {
                                // Undo brings the appearance image back so print/download use it too.
                                const pageAnnot: IShapeAnnotation = pageAnnotations[parseInt(i.toString(), 10)];
                                const cacheEntry: IAppearanceCacheEntry = annotModule.appearanceCache[drawingObject.templateAppearanceId ||
                                    pageAnnot.templateAppearanceId || pageAnnot.annotName];
                                const restored: HTMLImageElement | ImageBitmap | undefined =
                                    drawingObject.templateAppearanceImage || pageAnnot.templateAppearanceImage ||
                                    (cacheEntry ? cacheEntry.appearanceImage : null);
                                if (restored) {
                                    drawingObject.templateAppearanceImage = restored as HTMLImageElement;
                                    pageAnnot.templateAppearanceImage = restored as HTMLImageElement ;
                                }
                            } else {
                                drawingObject.isAppearanceStale = true;
                                drawingObject.templateAppearanceImage = undefined;
                            }
                        }
                    }
                    if (annotationBase.hasPdfAppearance || annotationBase.templateAppearanceId || annotationBase.templateAppearanceImage) {
                        pageAnnotations[(i as number)].hasPdfAppearance = annotationBase.hasPdfAppearance;
                        pageAnnotations[(i as number)].isAppearanceStale = annotationBase.isAppearanceStale;
                        pageAnnotations[(i as number)].templateAppearanceImage = annotationBase.templateAppearanceImage;
                        pageAnnotations[(i as number)].templateAppearanceId = annotationBase.templateAppearanceId;
                    }
                    if (pageAnnotations[parseInt(i.toString(), 10)].status !== 'NewlyAdded') {
                        pageAnnotations[parseInt(i.toString(), 10)].status = AnnotationStatus.ExistingModified;
                    }
                    this.pdfViewer.annotationModule.storeAnnotationCollections(pageAnnotations[parseInt(i.toString(), 10)], pageNumber);
                }
            }
            this.manageAnnotations(pageAnnotations, pageNumber);
        }
        return currentAnnotObject;
    }

    /**
     * @param {number} pageNumber - It describes about the page number
     * @param {IShapeAnnotation} annotationBase - It describes about the annotation base
     * @private
     * @returns {void}
     */
    public addInCollection(pageNumber: number, annotationBase: IShapeAnnotation): void {
        const pageAnnotations: IShapeAnnotation[] = this.getAnnotations(pageNumber, null);
        if (pageAnnotations) {
            pageAnnotations.push(annotationBase);
        }
        this.manageAnnotations(pageAnnotations, pageNumber);
    }

    /**
     * @private
     * @returns {string} - string
     */
    public saveShapeAnnotations(): string {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_shape');
        const annotations: IShapeAnnotation[][] = [];
        for (let j: number = 0; j < this.pdfViewerBase.pageCount; j++) {
            annotations[parseInt(j.toString(), 10)] = [];
        }
        if (storeObject && !this.pdfViewer.annotationSettings.skipDownload) {
            let annotationCollection: IPageAnnotations[] = JSON.parse(JSON.stringify(storeObject)) as IPageAnnotations[];
            for (let i: number = 0; i < annotationCollection.length; i++) {
                let newArray: IShapeAnnotation[] = [];
                const pageAnnotationObject: IPageAnnotations = annotationCollection[parseInt(i.toString(), 10)];
                if (pageAnnotationObject) {
                    for (let z: number = 0; pageAnnotationObject.annotations.length > z; z++) {
                        const shapeAnnotation: IShapeAnnotation =
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)] as IShapeAnnotation;
                        if (!this.pdfViewerBase.checkFormFieldCollection(shapeAnnotation.id)) {
                            if (this.pdfViewer.printModule && this.pdfViewer.printModule.canPrint &&
                                pageAnnotationObject.annotations[parseInt(z.toString(), 10)].isPrint === false) {
                                pageAnnotationObject.annotations.splice(parseInt(z.toString(), 10), 1);
                                z--;
                                continue;
                            }
                            this.pdfViewer.annotationModule.updateModifiedDate(pageAnnotationObject.annotations[parseInt(z.toString(),
                                                                                                                         10)]);
                            if (this.pdfViewerBase.isJsonExported) {
                                if (shapeAnnotation.isAnnotationRotated) {
                                    shapeAnnotation.bounds =
                                     this.pdfViewer.annotation.getBounds(shapeAnnotation.bounds
                                         , pageAnnotationObject.pageIndex);
                                    shapeAnnotation.vertexPoints =
                                     this.pdfViewer.annotation.getVertexPoints(shapeAnnotation.vertexPoints,
                                                                               pageAnnotationObject.pageIndex);
                                } else {
                                    const pageDetails: ISize = this.pdfViewerBase.pageSize[pageAnnotationObject.pageIndex];
                                    if (pageDetails) {
                                        pageAnnotationObject.annotations[parseInt(z.toString(), 10)].annotationRotation =
                                         pageDetails.rotation;
                                    }
                                }
                            }
                            setSerializedMember(shapeAnnotation, 'bounds',
                                                JSON.stringify(this.pdfViewer.annotation.getBounds(
                                                    shapeAnnotation.bounds, pageAnnotationObject.pageIndex)));
                            const strokeColorString: string = pageAnnotationObject.annotations[parseInt(z.toString(), 10)].strokeColor;
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)].strokeColor =
                             JSON.stringify(this.getRgbCode(strokeColorString));
                            const fillColorString: string = pageAnnotationObject.annotations[parseInt(z.toString(), 10)].fillColor;
                            if (!isNullOrUndefined(fillColorString)) {
                                pageAnnotationObject.annotations[parseInt(z.toString(), 10)].fillColor =
                                 JSON.stringify(this.getRgbCode(fillColorString));
                            }
                            else {
                                pageAnnotationObject.annotations[parseInt(z.toString(), 10)].fillColor = 'transparent';
                            }
                            setSerializedMember(shapeAnnotation, 'vertexPoints',
                                                JSON.stringify(this.pdfViewer.annotation.getVertexPoints(
                                                    shapeAnnotation.vertexPoints, pageAnnotationObject.pageIndex)));
                            if (shapeAnnotation.rectangleDifference !== null) {
                                setSerializedMember(shapeAnnotation, 'rectangleDifference',
                                                    JSON.stringify(shapeAnnotation.rectangleDifference));
                            }
                            if (shapeAnnotation.enableShapeLabel === true) {
                                setSerializedMember(shapeAnnotation, 'labelBounds',
                                                    JSON.stringify(this.pdfViewer.annotationModule.inputElementModule. calculateLabelBounds(
                                                        JSON.parse(String(shapeAnnotation.bounds)))));
                                const labelFillColorString: string =
                                 shapeAnnotation.labelFillColor;
                                shapeAnnotation.labelFillColor =
                                 JSON.stringify(this.getRgbCode(labelFillColorString));
                                const labelBorderColorString: string =
                                 shapeAnnotation.labelBorderColor;
                                shapeAnnotation.labelBorderColor =
                                 JSON.stringify(this.getRgbCode(labelBorderColorString));
                                shapeAnnotation.labelSettings.fillColor = labelFillColorString;
                                const fontColorString: string =
                                 shapeAnnotation.labelSettings.fontColor;
                                shapeAnnotation.fontColor =
                                 JSON.stringify(this.getRgbCode(fontColorString));
                            }
                        } else{
                            // Marks the entry for removal by the filter below.
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)] = null;
                        }
                    }
                    pageAnnotationObject.annotations = pageAnnotationObject.annotations.filter((item: IAnnotationItem) => item);
                    newArray = pageAnnotationObject.annotations as IShapeAnnotation[];
                }
                annotations[pageAnnotationObject.pageIndex] = newArray;
            }
            annotationCollection = null;
        }
        return JSON.stringify(annotations);
    }

    private manageAnnotations(pageAnnotations: IShapeAnnotation[], pageNumber: number): void {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_shape');
        if (storeObject) {
            this.pdfViewer.annotationsCollection.delete(this.pdfViewerBase.documentId + '_annotations_shape');
            const index: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageNumber);
            if (index != null && storeObject[parseInt(index.toString(), 10)]) {
                storeObject[parseInt(index.toString(), 10)].annotations = pageAnnotations;
            }
            this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_shape', storeObject);
        }
    }

    private createAnnotationObject(annotationModel: PdfAnnotationBaseModel): IShapeAnnotation {
        let bound: IRectangle;
        let labelBound: IRectangle;
        const annotationName: string = this.pdfViewer.annotation.createGUID();
        if (!annotationModel.formFieldAnnotationType) {
            const commentsDivid: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.addComments(
                'shape',
                annotationModel.pageIndex + 1,
                annotationModel.shapeAnnotationType,
                !!annotationModel.isCloudShape || annotationModel.borderStyle === 'Cloud'
            );
            if (commentsDivid) {
                const commentElement: HTMLElement = (this.pdfViewer.element as HTMLElement).querySelector('[id="' + commentsDivid + '"]');
                if (commentElement) {
                    commentElement.id = annotationName;
                }
            }
        }
        annotationModel.annotName = annotationName;
        if (annotationModel.wrapper.bounds) {
            bound = {
                left: annotationModel.wrapper.bounds.x, top: annotationModel.wrapper.bounds.y,
                height: annotationModel.wrapper.bounds.height, width: annotationModel.wrapper.bounds.width,
                right: annotationModel.wrapper.bounds.right, bottom: annotationModel.wrapper.bounds.bottom
            };
            labelBound = this.pdfViewer.annotationModule.inputElementModule.calculateLabelBounds(annotationModel.wrapper.bounds);
        } else {
            bound = { left: 0, top: 0, height: 0, width: 0, right: 0, bottom: 0 };
            labelBound = { left: 0, top: 0, height: 0, width: 0, right: 0, bottom: 0 };
        }
        if (annotationModel.subject === 'Line' && annotationModel.shapeAnnotationType === 'Polygon') {
            annotationModel.author = this.pdfViewer.annotationModule.updateAnnotationAuthor('shape', 'Polygon');
        } else {
            // eslint-disable-next-line
            annotationModel.author = annotationModel && annotationModel.author != 'Guest' ? annotationModel.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('shape', annotationModel.subject);
        }
        this.pdfViewer.annotation.stickyNotesAnnotationModule.addTextToComments(annotationName, annotationModel.notes);
        const borderDashArray: number | number[] = this.pdfViewer.annotation.getBorderDashArray(annotationModel.borderDashArray);
        const annotationSettings: AnnotationSettingsModel = this.pdfViewer.annotationModule.findAnnotationSettings(annotationModel, true);
        annotationModel.isPrint = (annotationSettings as IAnnotationItem).isPrint;
        const setting: ShapeLabelSettingsModel = this.pdfViewer.shapeLabelSettings;
        const labelSettings: ILabelSettings = { borderColor: annotationModel.labelBorderColor, fillColor: annotationModel.labelFillColor,
            fontColor: setting.fontColor, fontSize: setting.fontSize,
            labelContent: annotationModel.labelContent, labelHeight: (setting as ILabelSettings).labelHeight,
            labelWidth: (setting as ILabelSettings).labelMaxWidth, opacity: (setting as ILabelSettings).labelOpacity
        };
        const isPolyline: boolean = annotationModel.shapeAnnotationType === 'Polyline';
        return {
            id: annotationModel.id, shapeAnnotationType: isPolyline ? 'Polyline' : this.getShapeAnnotType(annotationModel.shapeAnnotationType),
            author: annotationModel.author, allowedInteractions: this.pdfViewer.annotationModule.
                updateAnnotationAllowedInteractions(annotationModel) as AllowedInteraction[],  subject: annotationModel.subject,
            note: annotationModel.notes,
            strokeColor: annotationModel.strokeColor, annotName: annotationName, comments: [], review: { state: '', stateModel: '', modifiedDate: this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime(), author: annotationModel.author},
            fillColor: annotationModel.fillColor, opacity: annotationModel.opacity,
            thickness: annotationModel.thickness, pageNumber: annotationModel.pageIndex,
            borderStyle: annotationModel.borderStyle, borderDashArray: borderDashArray,
            bounds: bound, modifiedDate: this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime(),
            rotateAngle: 'RotateAngle' + annotationModel.rotateAngle, isCloudShape: annotationModel.isCloudShape, cloudIntensity: annotationModel.cloudIntensity,
            vertexPoints: annotationModel.vertexPoints, lineHeadStart:
             this.pdfViewer.annotation.getArrowTypeForCollection(annotationModel.sourceDecoraterShapes),
            lineHeadEnd: this.pdfViewer.annotation.getArrowTypeForCollection(annotationModel.taregetDecoraterShapes),
            rectangleDifference: [], isLocked: annotationSettings.isLock,
            labelContent: annotationModel.labelContent, enableShapeLabel: annotationModel.enableShapeLabel,
            labelFillColor: annotationModel.labelFillColor,
            fontColor: annotationModel.fontColor, labelBorderColor: annotationModel.labelBorderColor,
            fontSize: annotationModel.fontSize, fontFamily: annotationModel.fontFamily,
            labelBounds: labelBound, annotationSelectorSettings: this.getSelector(annotationModel.shapeAnnotationType,
                                                                                  annotationModel.subject ), labelSettings: labelSettings,
            annotationSettings: annotationSettings,
            customData: this.pdfViewer.annotation.getShapeData(annotationModel.shapeAnnotationType, annotationModel.subject),
            isPrint: annotationModel.isPrint, isCommentLock: annotationModel.isCommentLock, isAnnotationRotated: false,
            status: AnnotationStatus.NewlyAdded, layer: annotationModel.layer
        };
    }

    private getSelector(type: string, subject: string): AnnotationSelectorSettingsModel {
        const selector: AnnotationSelectorSettingsModel = cloneObject(this.pdfViewer.annotationSelectorSettings);
        this.pdfViewerBase.updateSelector(selector, type);
        return selector;
    }

    private getAnnotations(pageIndex: number, shapeAnnotations: IShapeAnnotation[] | null): IShapeAnnotation[] | null {
        let annotationCollection: IShapeAnnotation[] | null;
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_shape');
        if (storeObject) {
            const index: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageIndex);
            if (index != null && storeObject[parseInt(index.toString(), 10)]) {
                annotationCollection = storeObject[parseInt(index.toString(), 10)].annotations as IShapeAnnotation[];
            } else {
                annotationCollection = shapeAnnotations;
            }
        } else {
            annotationCollection = shapeAnnotations;
        }
        return annotationCollection;
    }

    private getRgbCode(colorString: string): { r: number; g: number; b: number; a: number } {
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
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.currentAnnotationMode = null;
        this.lineOpacity = null;
        this.arrowOpacity = null;
        this.rectangleOpacity = null;
        this.circleOpacity = null;
        this.polygonOpacity = null;
        this.cloudOpacity = null;
        this.lineFillColor = null;
        this.arrowFillColor = null;
        this.rectangleFillColor = null;
        this.circleFillColor = null;
        this.polygonFillColor = null;
        this.lineStrokeColor = null;
        this.arrowStrokeColor = null;
        this.rectangleStrokeColor = null;
        this.circleStrokeColor = null;
        this.polygonStrokeColor = null;
        this.lineThickness = null;
        this.arrowThickness = null;
        this.rectangleThickness = null;
        this.circleThickness = null;
        this.polygonThickness = null;
        this.polylineStrokeColor = null;
        this.polylineThickness = null;
        this.polylineOpacity = null;
        this.polylineStartHead = null;
        this.polylineEndHead = null;
        this.lineDashArray = null;
        this.lineStartHead = null;
        this.lineEndHead = null;
        this.arrowDashArray = null;
        this.arrowStartHead = null;
        this.arrowEndHead = null;
        this.shapeCount = null;
        this.isAddAnnotationProgramatically = null;
    }

    /**
     * @param {MeasureShapeAnnotationBase} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {void}
     */
    public saveImportedShapeAnnotations(annotation: MeasureShapeAnnotationBase, pageNumber: number): void {
        let annotationObject: IShapeAnnotation = null;
        let vertexPoints: IPoint[] = null;
        annotation.Author = this.pdfViewer.annotationModule.updateAnnotationAuthor('shape', annotation.Subject, annotation);
        if (annotation.VertexPoints) {
            vertexPoints = [];
            for (let j: number = 0; j < annotation.VertexPoints.length; j++) {
                const point: IPoint = { x: annotation.VertexPoints[parseInt(j.toString(), 10)].X,
                    y: annotation.VertexPoints[parseInt(j.toString(), 10)].Y };
                vertexPoints.push(point);
            }
        }
        if (annotation.Bounds && annotation.EnableShapeLabel === true) {
            annotation.LabelBounds = this.pdfViewer.annotationModule.
                inputElementModule.calculateLabelBoundsFromLoadedDocument(annotation.Bounds);
            annotation.LabelBorderColor = annotation.LabelBorderColor ? annotation.LabelBorderColor : annotation.StrokeColor;
            annotation.FontColor = annotation.FontColor ? annotation.FontColor : annotation.StrokeColor;
            annotation.LabelFillColor = annotation.LabelFillColor ? annotation.LabelFillColor : annotation.FillColor;
            annotation.FontSize = annotation.FontSize ? annotation.FontSize : 16;
            annotation.LabelSettings = annotation.LabelSettings ? annotation.LabelSettings : this.pdfViewer.shapeLabelSettings;
        }
        annotation.AnnotationSettings = annotation.AnnotationSettings ?
            annotation.AnnotationSettings : this.pdfViewer.annotationModule.updateAnnotationSettings(annotation);
        annotation.allowedInteractions = annotation.AllowedInteractions ? annotation.AllowedInteractions as AllowedInteraction[] :
            this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
        annotationObject = {
            id: 'shape', shapeAnnotationType: annotation.ShapeAnnotationType, author: annotation.Author, allowedInteractions: annotation.allowedInteractions, modifiedDate: annotation.ModifiedDate, subject: annotation.Subject, pageNumber: pageNumber,
            note: annotation.Note, strokeColor: annotation.StrokeColor, fillColor: annotation.FillColor,
            opacity: annotation.Opacity, thickness: annotation.Thickness, rectangleDifference: annotation.RectangleDifference,
            borderStyle: annotation.BorderStyle, borderDashArray: annotation.BorderDashArray,
            rotateAngle: annotation.RotateAngle, isCloudShape: annotation.IsCloudShape,
            cloudIntensity: annotation.CloudIntensity, vertexPoints: vertexPoints,
            lineHeadStart: annotation.LineHeadStart,
            lineHeadEnd: annotation.LineHeadEnd, isLocked: annotation.IsLocked,
            comments: this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation, annotation.Author),
            review: { state: annotation.State, stateModel: annotation.StateModel, modifiedDate: annotation.ModifiedDate,
                author: annotation.Author }, annotName: annotation.AnnotName,
            bounds: { left: annotation.Bounds.X, top: annotation.Bounds.Y, width: annotation.Bounds.Width,
                height: annotation.Bounds.Height, right: annotation.Bounds.Right, bottom: annotation.Bounds.Bottom },
            labelContent: annotation.LabelContent, enableShapeLabel: annotation.EnableShapeLabel,
            shapeLabelName: annotation.ShapeLabelName, labelFillColor: annotation.LabelFillColor,
            labelBorderColor: annotation.LabelBorderColor, fontColor: annotation.FontColor,
            fontSize: annotation.FontSize, fontFamily: annotation.FontFamily,
            labelBounds: annotation.LabelBounds as IRectangle, annotationSelectorSettings: this.getSettings(annotation),
            labelSettings: annotation.LabelSettings, annotationSettings: annotation.AnnotationSettings,
            customData: this.pdfViewer.annotation.getCustomData(annotation), isPrint: annotation.IsPrint,
            isCommentLock: annotation.IsCommentLock, isAnnotationRotated: false, status: (annotation as PdfAnnotationBaseModel).status,
            annotationIndex: annotation.AnnotationIndex, layer: annotation.Layer
        };
        this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_shape');
    }

    /**
     * @param {MeasureShapeAnnotationBase} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {IShapeAnnotation} - the shape annotation object
     */
    public updateShapeAnnotationCollections(annotation: MeasureShapeAnnotationBase, pageNumber: number): IShapeAnnotation {
        let annotationObject: IShapeAnnotation = null;
        let vertexPoints: IPoint[] = null;
        if (annotation.VertexPoints) {
            vertexPoints = [];
            for (let j: number = 0; j < annotation.VertexPoints.length; j++) {
                const point: IPoint = { x: annotation.VertexPoints[parseInt(j.toString(), 10)].X,
                    y: annotation.VertexPoints[parseInt(j.toString(), 10)].Y };
                vertexPoints.push(point);
            }
        }
        if (annotation.Bounds && annotation.EnableShapeLabel === true) {
            annotation.LabelBounds =
             this.pdfViewer.annotationModule.inputElementModule.calculateLabelBoundsFromLoadedDocument(annotation.Bounds);
            annotation.LabelBorderColor = annotation.LabelBorderColor ? annotation.LabelBorderColor : annotation.StrokeColor;
            annotation.FontColor = annotation.FontColor ? annotation.FontColor : annotation.StrokeColor;
            annotation.LabelFillColor = annotation.LabelFillColor ? annotation.LabelFillColor : annotation.FillColor;
            annotation.FontSize = annotation.FontSize ? annotation.FontSize : 16;
            const settings: ShapeLabelSettingsModel = this.pdfViewer.shapeLabelSettings;
            const labelSettings: ILabelSettings = { borderColor: annotation.StrokeColor, fillColor: annotation.FillColor,
                fontColor: annotation.FontColor, fontSize: annotation.FontSize, labelContent: annotation.LabelContent,
                labelHeight: (settings as ILabelSettings).labelHeight, labelWidth: (settings as ILabelSettings).labelWidth,
                opacity: annotation.Opacity
            };
            annotation.LabelSettings = annotation.LabelSettings ? annotation.LabelSettings : labelSettings;
        }
        annotation.AnnotationSettings = annotation.AnnotationSettings ? annotation.AnnotationSettings :
        // eslint-disable-next-line security/detect-object-injection
            { minWidth: 0, minHeight: 0, maxHeight: this.pdfViewerBase.pageSize[pageNumber].height,
                // eslint-disable-next-line security/detect-object-injection
                maxWidth: this.pdfViewerBase.pageSize[pageNumber].width, isPrint: true, isLock: false };
        if (annotation.IsLocked) {
            annotation.AnnotationSettings.isLock = annotation.IsLocked;
        }
        annotation.allowedInteractions = annotation.AllowedInteractions ? annotation.AllowedInteractions as AllowedInteraction[] :
            this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
        annotationObject = {
            id: 'shape', shapeAnnotationType: annotation.ShapeAnnotationType, annotationIndex: annotation.AnnotationIndex,
            author: annotation.Author, allowedInteractions: annotation.allowedInteractions,
            modifiedDate: annotation.ModifiedDate, subject: annotation.Subject,
            note: annotation.Note, strokeColor: annotation.StrokeColor, fillColor: annotation.FillColor, opacity: annotation.Opacity,
            thickness: annotation.Thickness, rectangleDifference: annotation.RectangleDifference,
            borderStyle: annotation.BorderStyle, borderDashArray: annotation.BorderDashArray, rotateAngle: annotation.RotateAngle,
            isCloudShape: annotation.IsCloudShape, cloudIntensity: annotation.CloudIntensity, vertexPoints: vertexPoints,
            lineHeadStart: annotation.LineHeadStart, lineHeadEnd: annotation.LineHeadEnd, isLocked: annotation.IsLocked,
            comments: this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation, annotation.Author),
            review: { state: annotation.State, stateModel: annotation.StateModel, modifiedDate: annotation.ModifiedDate,
                author: annotation.Author }, annotationId: annotation.AnnotName,
            bounds: { left: annotation.Bounds.X, top: annotation.Bounds.Y, width: annotation.Bounds.Width,
                height: annotation.Bounds.Height, right: annotation.Bounds.Right, bottom: annotation.Bounds.Bottom },
            labelContent: annotation.LabelContent, enableShapeLabel: annotation.EnableShapeLabel, labelFillColor: annotation.LabelFillColor,
            labelBorderColor: annotation.LabelBorderColor, fontColor: annotation.FontColor, fontSize: annotation.FontSize,
            fontFamily: annotation.FontFamily, labelBounds: annotation.LabelBounds as IRectangle,
            pageNumber: pageNumber, labelSettings: annotation.LabelSettings,
            annotationSettings: annotation.AnnotationSettings, customData: this.pdfViewer.annotation.getCustomData(annotation),
            isPrint: annotation.IsPrint, isCommentLock: annotation.IsCommentLock, isAnnotationRotated: false,
            annotName: annotation.AnnotName, layer: annotation.Layer
        };
        return annotationObject;
    }

    /**
     * This method is used to get the labelSettings values
     *
     * @param {IShapeLabelAnnotation} annotationObject  - It describes type of annotation object
     * @returns {ShapeLabelSettingsModel} - shape label settings
     */
    private getLabelSettingsValues(annotationObject: IShapeLabelAnnotation): ShapeLabelSettingsModel {
        const setting: ShapeLabelSettingsModel = this.pdfViewer.shapeLabelSettings;
        const fontColor: string = annotationObject.fontColor ? annotationObject.fontColor : setting.fontColor;
        const labelContent: string = annotationObject.labelContent ? annotationObject.labelContent : setting.labelContent;
        const fillColor: string = annotationObject.labelFillColor ? annotationObject.labelFillColor : setting.fillColor;
        const fontSize: number = annotationObject.fontSize ? annotationObject.fontSize : setting.fontSize;
        const opacity: number = annotationObject.opacity ? annotationObject.opacity : setting.opacity;
        const fontFamily: string = annotationObject.fontFamily ? annotationObject.fontFamily : setting.fontFamily;
        return { fontColor: fontColor, labelContent: labelContent, fillColor: fillColor, fontSize: fontSize,
            opacity: opacity, fontFamily: fontFamily };
    }

    /**
     * This method used to add annotations with using program.
     *
     * @param {AnnotationType} annotationType - It describes the annotation type
     * @param {IShapeAddAnnotationOptions} annotationObject - It describes type of annotation object
     * @param {IPoint} offset - It describes about the annotation bounds or location
     * @returns {object} - object
     * @private
     */
    public updateAddAnnotationDetails(annotationType: AnnotationType, annotationObject: IShapeAddAnnotationOptions,
                                      offset: IPoint): Object
    {
        //Creating new object if annotationObject is null
        if (!annotationObject)
        {
            annotationObject = { offset: { x: 10, y: 10}, pageNumber: 0, width: undefined, height: undefined};
            offset = annotationObject.offset;
        }
        else if (!annotationObject.offset)
        {offset = { x: 10, y: 10}; }
        else
        {offset = annotationObject.offset; }
        //Initialize the annotation settings
        let annotationSelectorSettings: AnnotationSelectorSettingsModel = null;
        let allowedInteractions: AllowedInteraction[] = null;
        let annotationSettings: AnnotationSettingsModel = null;
        let shapeAnnotationType: string = '';
        let isArrow: boolean = false;
        let vertexPoints: PointModel[] = null;
        let labelSettings: ShapeLabelSettingsModel = null;
        //Creating the CurrentDate and Annotation name
        const currentDateString: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
        const annotationName: string = this.pdfViewer.annotation.createGUID();
        if (annotationType === 'Line')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.lineSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.lineSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('shape', annotationType);
            allowedInteractions = this.pdfViewer.lineSettings.allowedInteractions ?
                this.pdfViewer.lineSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            shapeAnnotationType = 'Line';
            if (annotationObject.vertexPoints)
            {
                vertexPoints = annotationObject.vertexPoints;
                if (vertexPoints.length === 1) {
                    const createVertexPoint: PointModel = {
                        x: vertexPoints[0].x + 100,
                        y: vertexPoints[0].y
                    };
                    vertexPoints.push(createVertexPoint);
                }
            }
            else
            {vertexPoints = [{x: offset.x, y: offset.y}, {x: offset.x + 100, y: offset.y}]; }
            annotationObject.width = annotationObject.width ?
                annotationObject.width : 1;
            annotationObject.height = annotationObject.height ?
                annotationObject.height : 1;
            labelSettings = this.getLabelSettingsValues(annotationObject as IShapeLabelAnnotation);
        }
        else if (annotationType === 'Arrow')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.arrowSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.arrowSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('shape', annotationType);
            allowedInteractions = this.pdfViewer.arrowSettings.allowedInteractions ?
                this.pdfViewer.arrowSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            shapeAnnotationType = 'Line';
            isArrow = true;
            if (annotationObject.vertexPoints)
            {
                vertexPoints = annotationObject.vertexPoints as PointModel[];
                if (vertexPoints.length === 1) {
                    const createVertexPoint: PointModel = {
                        x: vertexPoints[0].x + 100,
                        y: vertexPoints[0].y
                    };
                    vertexPoints.push(createVertexPoint);
                }
            }
            else
            {vertexPoints = [{x: offset.x, y: offset.y}, {x: offset.x + 100, y: offset.y}]; }
            annotationObject.width = annotationObject.width ?
                annotationObject.width : 1;
            annotationObject.height = annotationObject.height ?
                annotationObject.height : 1;
            labelSettings = this.getLabelSettingsValues(annotationObject as IShapeLabelAnnotation);
        }
        else if (annotationType === 'Rectangle')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.rectangleSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.rectangleSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('shape', annotationType);
            allowedInteractions = this.pdfViewer.rectangleSettings.allowedInteractions ?
                this.pdfViewer.rectangleSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            shapeAnnotationType = 'Square';
            annotationObject.width = annotationObject.width ?
                annotationObject.width : 150;
            annotationObject.height = annotationObject.height ?
                annotationObject.height : 75;
            labelSettings = this.getLabelSettingsValues(annotationObject as IShapeLabelAnnotation);
            // Apply Cloud border only when caller explicitly opts in via borderStyle='Cloud'
            // (no fallback to viewer.cloudSettings for Rectangle; default remains Solid)
            if (annotationObject.borderStyle === 'Cloud') {
                annotationObject.isCloudShape = true;
                annotationObject.cloudIntensity =
                    !isNullOrUndefined(annotationObject.cloudIntensity) ?
                        annotationObject.cloudIntensity : 1;
            }
        }
        else if (annotationType === 'Circle')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.circleSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.circleSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('shape', annotationType);
            allowedInteractions = this.pdfViewer.circleSettings.allowedInteractions ?
                this.pdfViewer.circleSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            shapeAnnotationType = 'Circle';
            annotationObject.width = annotationObject.width ?
                annotationObject.width : 100;
            annotationObject.height = annotationObject.height ?
                annotationObject.height : 90;
            labelSettings = this.getLabelSettingsValues(annotationObject as IShapeLabelAnnotation);
        }
        else if (annotationType === 'Polygon')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.polygonSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.polygonSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('shape', annotationType);
            allowedInteractions = this.pdfViewer.polygonSettings.allowedInteractions ?
                this.pdfViewer.polygonSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            shapeAnnotationType = 'Polygon';
            labelSettings = this.getLabelSettingsValues(annotationObject as IShapeLabelAnnotation);
            if (annotationObject.vertexPoints)
            {
                vertexPoints = annotationObject.vertexPoints;
                if (vertexPoints.length === 1) {
                    let createVertexPoint: PointModel = {
                        x: vertexPoints[0].x + 42,
                        y: vertexPoints[0].y - 29
                    };
                    vertexPoints.push(createVertexPoint);
                    createVertexPoint = {
                        x: vertexPoints[0].x + 89,
                        y: vertexPoints[0].y - 1
                    };
                    vertexPoints.push(createVertexPoint);
                    createVertexPoint = {
                        x: vertexPoints[0].x + 78,
                        y: vertexPoints[0].y + 42
                    };
                    vertexPoints.push(createVertexPoint);
                    createVertexPoint = {
                        x: vertexPoints[0].x + 11,
                        y: vertexPoints[0].y + 42
                    };
                    vertexPoints.push(createVertexPoint);
                    vertexPoints.push(vertexPoints[0]);
                }
            }
            else
            {vertexPoints = [ {x: offset.x, y: offset.y}, {x: offset.x + 42, y: offset.y - 29},
                {x: offset.x + 89, y: offset.y - 1}, {x: offset.x + 78, y: offset.y + 42},
                {x: offset.x + 11, y: offset.y + 42}, {x: offset.x, y: offset.y}]; }
            annotationObject.width = annotationObject.width ?
                annotationObject.width : 1;
            annotationObject.height = annotationObject.height ?
                annotationObject.height : 1;
        }
        else if (annotationType === 'Polyline')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.polylineSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.polylineSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('shape', annotationType);
            allowedInteractions = this.pdfViewer.polylineSettings.allowedInteractions ?
                this.pdfViewer.polylineSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            shapeAnnotationType = 'Polyline';
            labelSettings = this.getLabelSettingsValues(annotationObject);
            //A polyline is an open path: the incoming vertices are used as-is and the
            //first vertex is never re-appended to close the path.
            vertexPoints = annotationObject.vertexPoints ? annotationObject.vertexPoints : null;
            annotationObject.width = annotationObject.width ? annotationObject.width : 1;
            annotationObject.height = annotationObject.height ? annotationObject.height : 1;
        }
        else if (annotationType === 'Cloud')
        {
            annotationSelectorSettings = this.pdfViewer.cloudSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.cloudSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('shape', annotationType);
            allowedInteractions = this.pdfViewer.cloudSettings.allowedInteractions ?
                this.pdfViewer.cloudSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            shapeAnnotationType = 'Polygon';
            labelSettings = this.getLabelSettingsValues(annotationObject as IShapeLabelAnnotation);
            annotationObject.width = annotationObject.width ?
                annotationObject.width : 100;
            annotationObject.height = annotationObject.height ?
                annotationObject.height : 50;
            annotationObject.borderStyle = BorderStyle.Cloud;
            annotationObject.isCloudShape = true;
            annotationObject.cloudIntensity =
                !isNullOrUndefined(annotationObject.cloudIntensity) ?
                    annotationObject.cloudIntensity as number :
                    this.pdfViewer.cloudSettings.cloudIntensity as number;
            if (annotationObject.vertexPoints)
            {
                vertexPoints = annotationObject.vertexPoints as PointModel[];
            }
            else
            {vertexPoints = [ {x: offset.x, y: offset.y}, {x: offset.x + 42, y: offset.y - 29},
                {x: offset.x + 89, y: offset.y - 1}, {x: offset.x + 78, y: offset.y + 42},
                {x: offset.x + 11, y: offset.y + 42}, {x: offset.x, y: offset.y}]; }
        }
        if (shapeAnnotationType === 'Polyline')
        {
            //A polyline is an open path of segments, so at least two vertices are required.
            //Unlike Line/Polygon no synthetic points are generated when the count is short.
            if (isNullOrUndefined(vertexPoints) || vertexPoints.length < 2)
            {return {shapeAnnotation: []}; }
            if (annotationObject.thickness <= 0)
            {return {shapeAnnotation: []}; }
            //Clamp the opacity into the supported range instead of rejecting the annotation.
            annotationObject.opacity = Math.min(Math.max(annotationObject.opacity, 0), 1);
            //A polyline is stroke-only: an incoming fill colour is dropped rather than stored.
            delete annotationObject.fillColor;
        }
        annotationSettings.isLock = annotationObject.isLock ? annotationObject.isLock : annotationSettings.isLock;
        annotationSettings.minHeight = annotationObject.minHeight ? annotationObject.minHeight : annotationSettings.minHeight;
        annotationSettings.minWidth = annotationObject.minWidth ? annotationObject.minWidth : annotationSettings.minWidth;
        annotationSettings.maxWidth = annotationObject.maxWidth ? annotationObject.maxWidth : annotationSettings.maxWidth;
        annotationSettings.maxHeight = annotationObject.maxHeight ? annotationObject.maxHeight : annotationSettings.maxHeight;
        //Converting points model into vertex property
        if (vertexPoints)
        {vertexPoints = this.pdfViewer.annotation.getVertexPointsXY(vertexPoints as IPoint[]) as PointModel[]; }
        //Creating Annotation objects with it's proper properties
        const shapeAnnotation: MeasureShapeAnnotationBase[] = [];
        let borderDashArray: number[] = [];
        if (this.pdfViewer.annotation.isBorderStyleSupported(annotationType)) {
            borderDashArray = this.pdfViewer.annotation.getBorderDashArray(
                annotationObject.borderDashArray);
        }
        let borderStyle: string = 'Solid';
        const annotType: AnnotationType = annotationType === 'Square' as AnnotationType ? 'Rectangle' : annotationType;
        const isCloudSupported: boolean = this.pdfViewer.annotation.isCloudBorderSupported(annotType);
        const isBorderStyleSupported: boolean = this.pdfViewer.annotation.isBorderStyleSupported(annotType);
        if (isCloudSupported || isBorderStyleSupported) {
            borderStyle = this.pdfViewer.annotation.getBorderStyle(
                annotationObject.borderStyle,
                borderDashArray
            );
        }
        if (
            (borderStyle === 'Cloud' && !isCloudSupported) ||
            (borderStyle === 'Dashed' && !isBorderStyleSupported)
        ) {
            borderStyle = 'Solid';
        }
        const shape: MeasureShapeAnnotationBase = {
            AllowedInteractions: annotationObject.allowedInteractions ? annotationObject.allowedInteractions : allowedInteractions,
            AnnotName: annotationName,
            AnnotType: 'shape',
            AnnotationSelectorSettings: annotationObject.annotationSelectorSettings ?
                annotationObject.annotationSelectorSettings : annotationSelectorSettings,
            AnnotationSettings: annotationSettings,
            Author: annotationObject.author ? annotationObject.author : 'Guest',
            BorderDashArray: borderDashArray ? borderDashArray : [],
            BorderStyle: borderStyle ? borderStyle : 'Solid',
            Bounds: {X: offset.x, Y: offset.y, Width: annotationObject.width,
                Height: annotationObject.height, Left: offset.x, Top: offset.y,
                Location: {X: offset.x, Y: offset.y}, Size: {Height: annotationObject.height,
                    IsEmpty: false, Width: annotationObject.width}},
            CloudIntensity: this.pdfViewer.annotation.getCloudIntensity(annotationObject.cloudIntensity),
            Comments: null,
            CustomData: annotationObject.customData ? annotationObject.customData : null,
            CreatedDate: currentDateString,
            EnableShapeLabel: this.pdfViewer.enableShapeLabel,
            ExistingCustomData: null,
            FillColor: annotationObject.fillColor ? annotationObject.fillColor : '#ffffff00',
            FontColor: labelSettings.fontColor,
            FontSize: labelSettings.fontSize,
            FontFamily: labelSettings.fontFamily,
            IsCloudShape: annotationObject.borderStyle === 'Cloud' && shapeAnnotationType !== 'Polyline',
            IsCommentLock: false,
            IsLocked : annotationObject.isLock ? annotationObject.isLock : false,
            IsPrint: !isNullOrUndefined(annotationObject.isPrint) ?
                annotationObject.isPrint : true,
            LabelBorderColor: (labelSettings as { borderColor?: string }).borderColor,
            LabelBounds: new AnnotBounds(0, 0, 0, 0),
            LabelContent: labelSettings.labelContent,
            LabelFillColor: labelSettings.fillColor,
            LabelSettings: labelSettings,
            LineHeadStart: annotationObject.lineHeadStartStyle ? annotationObject.lineHeadStartStyle : isArrow ? 'ClosedArrow' : 'None',
            LineHeadEnd: annotationObject.lineHeadEndStyle ? annotationObject.lineHeadEndStyle : isArrow ? 'ClosedArrow' : 'None',
            ModifiedDate: '',
            Note: (this.pdfViewer.enableShapeLabel && labelSettings.labelContent) ? labelSettings.labelContent : '',
            Opacity: !isNullOrUndefined(annotationObject.opacity) ?
                annotationObject.opacity : 1,
            RectangleDifference: null,
            RotateAngle: 'RotateAngle0',
            ShapeAnnotationType: shapeAnnotationType,
            State: '',
            StateModel: '',
            Status: AnnotationStatus.NewlyAdded,
            StrokeColor: annotationObject.strokeColor ? annotationObject.strokeColor : '#ff0000',
            Subject: annotationObject.subject ? annotationObject.subject : annotationType.toString(),
            Thickness: annotationObject.thickness ?
                annotationObject.thickness : 1,
            VertexPoints : vertexPoints
        } as MeasureShapeAnnotationBase;
        if (!isNullOrUndefined(annotationObject.layer) && annotationObject.layer.layerId !== '') {
            shape.Layer = annotationObject.layer.layerId;
        }
        //Adding the annotation object to an array and return it
        shapeAnnotation[0] = shape;
        return {shapeAnnotation};
    }
    /**
     * Prepare shape annotation for XFDF export by applying save transformations
     * @param {PdfAnnotationBaseModel} annotation - annotation object
     * @private
     * @returns {void}
     */
    public stringifyShapeAnnotation(annotation: PdfAnnotationBaseModel): void {
        const ann: MeasureShapeAnnotationBase = annotation as MeasureShapeAnnotationBase;
        setSerializedMember(ann, 'bounds',
                            JSON.stringify(this.pdfViewer.annotation.getBounds(ann.bounds as IRectangle, annotation.pageIndex)));
        const strokeColorString: string = ann.strokeColor;
        ann.strokeColor = JSON.stringify(this.getRgbCode(strokeColorString));
        const fillColorString: string = ann.fillColor;
        if (!isNullOrUndefined(fillColorString)) {
            ann.fillColor = JSON.stringify(this.getRgbCode(fillColorString));
        } else {
            ann.fillColor = 'transparent';
        }
        setSerializedMember(ann, 'vertexPoints',
                            JSON.stringify(this.pdfViewer.annotation.getVertexPoints(ann.vertexPoints, annotation.pageIndex)));
        if (ann.rectangleDifference !== null) {
            setSerializedMember(ann, 'rectangleDifference', JSON.stringify(ann.rectangleDifference));
        }
        if (ann.enableShapeLabel === true) {
            setSerializedMember(ann, 'labelBounds',
                                JSON.stringify(this.pdfViewer.annotationModule.inputElementModule.calculateLabelBounds(
                                    JSON.parse(String(ann.bounds)))));
            const labelFillColorString: string = ann.labelFillColor;
            ann.labelFillColor = JSON.stringify(this.getRgbCode(labelFillColorString));
            const labelBorderColorString: string = ann.labelBorderColor;
            ann.labelBorderColor = JSON.stringify(this.getRgbCode(labelBorderColorString));
            ann.labelSettings.fillColor = labelFillColorString;
            const fontColorString: string = ann.labelSettings.fontColor;
            ann.fontColor = JSON.stringify(this.getRgbCode(fontColorString));
        }
    }
}
