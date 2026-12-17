import { setSerializedMember } from './annotation-contracts';
import { PdfViewer, PdfViewerBase, IRectangle, IPageAnnotations, IPoint, AnnotationType as AnnotType,
    ShapeLabelSettingsModel,
    AnnotationType,
    IPointBase,
    IAnnotationItem,
    MeasureShapeAnnotationBase,
    NumberFormat,
    AnnotationsSettings,
    Measure,
    AnnotBounds,
    AnnotPoint,
    DistanceSettings,
    VolumeSettings,
    RadiusSettings,
    AreaSettings,
    PerimeterSettings,
    PopupAnnotationBase} from '../../index';
import { NumericTextBox } from '@syncfusion/ej2-inputs';
import { PdfAnnotationBase } from '../drawing/pdf-annotation';
import { PdfAnnotationBaseModel, PdfBoundsModel, PdfFormFieldBaseModel } from '../drawing/pdf-annotation-model';
import { DecoratorShapes, PdfAnnotationType } from '../drawing/enum';
import { createElement, Browser, isNullOrUndefined, isBlazor } from '@syncfusion/ej2-base';
import { Dialog } from '@syncfusion/ej2-popups';
import { DropDownButton, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { PointModel, Point, Rect } from './../ej2-drawings/index';
import { PdfComment, PdfReview } from './sticky-notes-annotation';
import { LineHeadStyle, CalibrationUnit, AllowedInteraction, ISize, BorderStyle } from '../base';
import { AnnotationSelectorSettingsModel, MeasurementSettingsModel, RadiusSettingsModel,
    AnnotationSettingsModel } from '../pdfviewer-model';
import { ItemModel } from '@syncfusion/ej2-navigations';
import { cloneObject } from '../drawing/drawing-util';
import { resolveAppearanceImage } from './appearance-util';
import { AnnotationStatus } from '../base/pdfviewer-utlis';

/**
 * @hidden
 */
export interface IMeasureShapeAnnotation extends IAnnotationItem {
    bounds: IRectangle
    thickness: number
    borderStyle: string
    borderDashArray: number[]
    rotateAngle: string
    isCloudShape: boolean
    cloudIntensity: number
    vertexPoints: PointModel[]
    lineHeadStart: string
    lineHeadEnd: string
    rectangleDifference: string[]
    isLocked: boolean
    caption: boolean
    captionPosition: string
    leaderLineExtension: number
    leaderLength: number
    leaderLineOffset: number
    indent: string
    calibrate: IMeasure;
    id: string
    enableShapeLabel: boolean
    labelContent: string
    labelFillColor: string
    labelBorderColor: string
    fontColor: string
    fontSize: number
    labelBounds: IRectangle
    labelSettings?: ShapeLabelSettingsModel
    isAnnotationRotated: boolean
    pageNumber?: number
    layer?: string;
    hasPdfAppearance?: boolean;
    templateAppearanceImage?: HTMLImageElement;
    templateAppearanceId?: string;
    isAppearanceStale?: boolean;
    lineHeadStartStyle?: DecoratorShapes
    lineHeadEndStyle?: DecoratorShapes
    subType?: string
    label?: CalibrationUnit;
    width?: number;
    height?: number;
}

/**
 * @hidden
 */
export interface IMeasure {
    ratio: string | string[]
    x?: INumberFormat[]
    distance?: INumberFormat[]
    area?: INumberFormat[]
    angle?: INumberFormat[]
    volume?: INumberFormat[]
    targetUnitConversion?: number
    depth?: number
}

/**
 * @hidden
 */
export class MeasurementScaleRatio {
    id?: string
    annotName?: string
    displayUnit: CalibrationUnit
    unit: CalibrationUnit
    ratio: number
    destValue: number
    srcValue: number
    volumeDepth: number
    depthValue: number
    ratioString?: string | string[]
}

/**
 * @hidden
 */
export interface INumberFormat {
    unit: string
    conversionFactor: number
    fractionalType: string
    denominator: number
    formatDenominator: boolean
}

/**
 * @hidden
 */
export interface ICurrentValues {
    ratio: number
    unit: CalibrationUnit
    factor: number
    depth: number
}

/**
 * @hidden
 */
export interface ILabelSettings {
    borderColor: string
    fillColor: string
    fontColor: string
    fontSize: number
    labelContent: string
    labelHeight: number
    labelWidth: number
    opacity: number
    labelMaxWidth?: number
    labelOpacity?: number
}

/**
 * @hidden
 */
export interface IShapeLabelSettingsView extends ShapeLabelSettingsModel {
    labelHeight: number
    labelMaxWidth: number
    labelWidth: number
    labelOpacity: number
}

/**
 * The options of a measure annotation added through `addAnnotation`: one of
 * the measure settings (`DistanceSettings`, `PerimeterSettings`,
 * `AreaSettings`, `RadiusSettings`, `VolumeSettings`) or a plain annotation
 * settings object. It declares every member the measure service reads; each
 * settings class declares a subset, and callers may pass `vertexPoints` and
 * the volume `depth`.
 *
 * @hidden
 */
interface IMeasureAddAnnotationOptions extends AnnotationSettingsModel {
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
    leaderLength?: number;
    isPrint?: boolean;
    depth?: number;
    vertexPoints?: PointModel[];
    annotationSelectorSettings?: AnnotationSelectorSettingsModel;
}

/**
 * @hidden
 */
type TMeasureShapeAnnotationArray = IMeasureShapeAnnotation[] | PdfAnnotationBaseModel[] | MeasureShapeAnnotationBase[];

/**
 * @hidden
 */
export class MeasureAnnotation {
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;
    /**
     * @private
     */
    public currentAnnotationMode: string;
    /**
     * @private
     */
    public distanceOpacity: number;
    /**
     * @private
     */
    public perimeterOpacity: number;
    /**
     * @private
     */
    public areaOpacity: number;
    /**
     * @private
     */
    public radiusOpacity: number;
    /**
     * @private
     */
    public volumeOpacity: number;
    /**
     * @private
     */
    public distanceFillColor: string;
    /**
     * @private
     */
    public perimeterFillColor: string;
    /**
     * @private
     */
    public areaFillColor: string;
    /**
     * @private
     */
    public radiusFillColor: string;
    /**
     * @private
     */
    public volumeFillColor: string;
    /**
     * @private
     */
    public distanceStrokeColor: string;
    /**
     * @private
     */
    public perimeterStrokeColor: string;
    /**
     * @private
     */
    public areaStrokeColor: string;
    /**
     * @private
     */
    public radiusStrokeColor: string;
    /**
     * @private
     */
    public volumeStrokeColor: string;
    /**
     * @private
     */
    public distanceThickness: number;
    /**
     * @private
     */
    public leaderLength: number;
    /**
     * @private
     */
    public perimeterThickness: number;
    /**
     * @private
     */
    public areaThickness: number;
    /**
     * @private
     */
    public radiusThickness: number;
    /**
     * @private
     */
    public volumeThickness: number;
    /**
     * @private
     */
    public distanceDashArray: number | number[];
    /**
     * @private
     */
    public distanceStartHead: LineHeadStyle;
    /**
     * @private
     */
    public distanceEndHead: LineHeadStyle;
    /**
     * @private
     */
    public perimeterDashArray: number | number[];
    /**
     * @private
     */
    public perimeterStartHead: LineHeadStyle;
    /**
     * @private
     */
    public perimeterEndHead: LineHeadStyle;
    private unit: CalibrationUnit;
    /**
     * @private
     */
    public displayUnit: CalibrationUnit;
    /**
     * @private
     */
    public measureShapeCount: number = 0;
    /**
     * @private
     */
    public volumeDepth: number;
    private measureRatioObject: MeasurementScaleRatio;
    /**
     * @private
     */
    public isAddAnnotationProgramatically: boolean = false;
    private ratio: number;
    private srcValue: number;
    private destValue: number;
    private depthValue: number;
    private currentScaleRatio: MeasurementScaleRatio;
    private scaleRatioString: string;
    private scaleRatioDialog: Dialog;
    private sourceTextBox: NumericTextBox;
    private convertUnit: DropDownButton;
    private destTextBox: NumericTextBox;
    private dispUnit: DropDownButton;
    private depthTextBox: NumericTextBox;
    private depthUnit: DropDownButton;
    /**
     * @private
     */
    public scaleRatioCollection: MeasurementScaleRatio[] = [];
    private scaleRatioAddCollection: MeasurementScaleRatio[] = [];
    constructor(pdfviewer: PdfViewer, pdfViewerBase: PdfViewerBase) {
        this.pdfViewer = pdfviewer;
        this.pdfViewerBase = pdfViewerBase;
    }

    /**
     * @private
     * @returns {number} - number
     */
    public get pixelToPointFactor(): number {
        return  (72 / 96);
    }

    /**
     * @param {IMeasureShapeAnnotation[] | PdfAnnotationBaseModel[] | MeasureShapeAnnotationBase[]} shapeAnnotations - It describes about the shape annotations
     * @param {number} pageNumber - It describes about the page number
     * @param {boolean} isImportAction - It describes about whether the isImportAction is true or not
     * @param {boolean} isAnnotOrderAction - It describes about whether the isAnnotOrderAction is true or not
     * @private
     * @returns {void}
     */
    public renderMeasureShapeAnnotations(shapeAnnotations: TMeasureShapeAnnotationArray,
                                         pageNumber: number, isImportAction?: boolean,  isAnnotOrderAction?: boolean): void {
        if (shapeAnnotations) {
            if (shapeAnnotations.length >= 1) {
                const measureAnnots: IAnnotationItem[] = this.pdfViewer.annotation.getStoredAnnotations(pageNumber, shapeAnnotations as IAnnotationItem[], '_annotations_shape_measure');
                if (!measureAnnots || isImportAction || isAnnotOrderAction) {
                    for (let i: number = 0; i < shapeAnnotations.length; i++) {
                        const annotation: MeasureShapeAnnotationBase =
                            shapeAnnotations[parseInt(i.toString(), 10)] as MeasureShapeAnnotationBase;
                        let annotationObject: IMeasureShapeAnnotation = null;
                        this.measureShapeCount = this.measureShapeCount + 1;
                        (annotation as PdfAnnotationBaseModel).annotationAddMode = this.pdfViewer.annotationModule.
                            findAnnotationMode(annotation, pageNumber, annotation.AnnotType);
                        let isAnnotationRotated: boolean;
                        if (annotation.ShapeAnnotationType) {
                            if (isImportAction) {
                                if (this.pdfViewerBase.isJsonImported) {
                                    annotation.Bounds =  this.pdfViewerBase.
                                        importJsonForRotatedDocuments((annotation).Rotate,
                                                                      pageNumber, annotation.Bounds,
                                                                      annotation.AnnotationRotation);
                                    isAnnotationRotated = this.pdfViewerBase.isPageRotated;
                                }
                            }
                            let vertexPoints: IPoint[] = null;
                            if (annotation.VertexPoints) {
                                vertexPoints = [];
                                if (isImportAction && this.pdfViewerBase.isJsonImported) {
                                    vertexPoints = this.pdfViewerBase.
                                        calculateVertexPoints(annotation.Rotate, pageNumber, annotation.VertexPoints,
                                                              annotation.AnnotationRotation);
                                } else {
                                    for (let j: number = 0; j < annotation.VertexPoints.length; j++) {
                                        const x: number = !isNullOrUndefined(annotation.VertexPoints[parseInt(j.toString(), 10)].X) ?
                                            annotation.VertexPoints[parseInt(j.toString(), 10)].X :
                                            (annotation.VertexPoints[parseInt(j.toString(), 10)] as PdfBoundsModel).x;
                                        const y: number = !isNullOrUndefined(annotation.VertexPoints[parseInt(j.toString(), 10)].Y) ?
                                            annotation.VertexPoints[parseInt(j.toString(), 10)].Y :
                                            (annotation.VertexPoints[parseInt(j.toString(), 10)]  as PdfBoundsModel).y;
                                        const point: IPoint = { x: x, y: y };
                                        vertexPoints.push(point);
                                    }
                                }
                            }
                            if (annotation.Bounds && annotation.EnableShapeLabel === true) {
                                annotation.LabelBounds = this.pdfViewer.annotationModule.
                                    inputElementModule.calculateLabelBoundsFromLoadedDocument(annotation.Bounds);
                                annotation.LabelBorderColor = annotation.LabelBorderColor ?
                                    annotation.LabelBorderColor : annotation.StrokeColor;
                                annotation.FontColor = annotation.FontColor ? annotation.FontColor : annotation.StrokeColor;
                                annotation.LabelFillColor = annotation.LabelFillColor ? annotation.LabelFillColor : annotation.FillColor;
                                annotation.FontSize = annotation.FontSize ? annotation.FontSize : 16;
                                annotation.LabelSettings = annotation.LabelSettings ? annotation.LabelSettings :
                                    this.pdfViewer.shapeLabelSettings;
                            }
                            annotation.AnnotationSettings = annotation.AnnotationSettings ? annotation.AnnotationSettings :
                                this.pdfViewer.annotationModule.updateAnnotationSettings(annotation);
                            if (isImportAction) {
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
                            (annotation as PdfAnnotationBaseModel).allowedInteractions = annotation.AllowedInteractions ?
                                annotation.AllowedInteractions as AllowedInteraction[] :
                                this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation as
                                    PdfAnnotationBaseModel) as AllowedInteraction[];
                            const isPrint: boolean = annotation.IsPrint;
                            const measureObject: IMeasure = {
                                ratio: annotation.Calibrate.Ratio, x: this.getNumberFormatArray(annotation.Calibrate.X),
                                distance: this.getNumberFormatArray(annotation.Calibrate.Distance),
                                area: this.getNumberFormatArray(annotation.Calibrate.Area),
                                angle: this.getNumberFormatArray(annotation.Calibrate.Angle),
                                volume: this.getNumberFormatArray(annotation.Calibrate.Volume),
                                targetUnitConversion: annotation.Calibrate.TargetUnitConversion
                            };
                            if (annotation.Calibrate.Depth) {
                                measureObject.depth = annotation.Calibrate.Depth;
                            }
                            const left: number = !isNullOrUndefined(annotation.Bounds.X) ? annotation.Bounds.X : annotation.Bounds.x;
                            const top: number = !isNullOrUndefined(annotation.Bounds.Y) ? annotation.Bounds.Y : annotation.Bounds.y;
                            const width: number = annotation.Bounds.Width ? annotation.Bounds.Width : annotation.Bounds.width;
                            const height: number = annotation.Bounds.Height ? annotation.Bounds.Height : annotation.Bounds.height;
                            let status: AnnotationStatus;
                            if (this.pdfViewerBase.isAnnotationImport) {
                                status = AnnotationStatus.NewlyAdded;
                            }
                            annotationObject = {
                                id: 'measure' + this.measureShapeCount, annotationIndex: annotation.AnnotationIndex, shapeAnnotationType: annotation.ShapeAnnotationType, author: annotation.Author, allowedInteractions: (annotation as PdfAnnotationBaseModel).allowedInteractions, modifiedDate: annotation.ModifiedDate, subject: annotation.Subject,
                                note: annotation.Note, strokeColor: this.pdfViewer.annotation.rgbaToHex(annotation.StrokeColor),
                                fillColor: this.pdfViewer.annotation.rgbaToHex(annotation.FillColor),
                                opacity: annotation.Opacity, thickness: annotation.Thickness,
                                rectangleDifference: annotation.RectangleDifference,
                                borderStyle: annotation.BorderStyle,
                                borderDashArray: this.pdfViewer.annotation.getBorderDashArray(annotation.BorderDashArray),
                                rotateAngle: annotation.RotateAngle, isCloudShape: annotation.IsCloudShape,
                                cloudIntensity: annotation.CloudIntensity, vertexPoints: vertexPoints,
                                lineHeadStart: annotation.LineHeadStart, lineHeadEnd: annotation.LineHeadEnd,
                                isLocked: annotation.IsLocked, pageNumber: pageNumber,
                                bounds: { left: left, top: top, width: width, height: height, right: annotation.Bounds.Right,
                                    bottom: annotation.Bounds.Bottom },
                                caption: annotation.Caption, captionPosition: annotation.CaptionPosition, calibrate: measureObject,
                                leaderLength: annotation.LeaderLength, leaderLineExtension: annotation.LeaderLineExtension,
                                leaderLineOffset: annotation.LeaderLineOffset, indent: annotation.Indent,
                                annotName: annotation.AnnotName, comments: this.pdfViewer.annotationModule.
                                    getAnnotationComments(annotation.Comments, annotation,
                                                          annotation.Author),
                                review: {state: annotation.State, stateModel: annotation.StateModel,
                                    modifiedDate: annotation.ModifiedDate, author: annotation.Author },
                                labelContent: annotation.LabelContent, enableShapeLabel: annotation.EnableShapeLabel,
                                labelFillColor: annotation.LabelFillColor,
                                fontColor: annotation.FontColor, labelBorderColor: annotation.LabelBorderColor,
                                fontSize: annotation.FontSize,
                                labelBounds: annotation.LabelBounds as IRectangle,
                                annotationSelectorSettings: this.getSettings(annotation),
                                labelSettings: annotation.LabelSettings, annotationSettings: annotation.AnnotationSettings,
                                customData: this.pdfViewer.annotation.getCustomData(annotation),
                                isPrint: annotation.IsPrint, isCommentLock: annotation.IsCommentLock,
                                isAnnotationRotated: isAnnotationRotated,
                                originalName: annotation.OriginalName ? annotation.OriginalName : null,
                                status: !isNullOrUndefined(annotation.Status) ? annotation.Status : status,
                                layer: annotation.Layer
                            };
                            let vPoints: PointModel[] = annotationObject.vertexPoints;
                            if (vertexPoints == null) {
                                vPoints = [];
                            }
                            const annotationSelectorSettings: AnnotationSelectorSettingsModel = typeof (annotation.AnnotationSelectorSettings) === 'string' ? JSON.parse(annotation.AnnotationSelectorSettings) : annotation.AnnotationSelectorSettings;
                            if (isNullOrUndefined(annotation.AnnotationSelectorSettings)) {
                                this.pdfViewerBase.annotationSelectorSettingLoad(annotation);
                            }
                            else {
                                annotation.AnnotationSelectorSettings = annotationSelectorSettings;
                            }
                            (annotation as PdfAnnotationBaseModel).allowedInteractions = annotation.AllowedInteractions ?
                                annotation.AllowedInteractions as AllowedInteraction[] : this.pdfViewer.annotationModule.
                                    updateAnnotationAllowedInteractions(annotation as PdfAnnotationBaseModel) as AllowedInteraction[];
                            const annot: PdfAnnotationBaseModel = {
                                id: 'measure' + this.measureShapeCount, annotationIndex: annotation.AnnotationIndex, shapeAnnotationType: this.getShapeType(annotationObject), author: annotationObject.author, allowedInteractions: (annotation as PdfAnnotationBaseModel).allowedInteractions, modifiedDate: annotationObject.modifiedDate,
                                subject: annotationObject.subject, notes: annotationObject.note, fillColor: annotationObject.fillColor,
                                strokeColor: annotationObject.strokeColor, opacity: annotationObject.opacity,
                                thickness: annotationObject.thickness, borderStyle: annotationObject.borderStyle, borderDashArray: this.pdfViewer.annotation.getBorderDashArray(annotationObject.borderDashArray), rotateAngle: parseFloat(annotationObject.rotateAngle.split('Angle')[1]),
                                isCloudShape: annotationObject.isCloudShape, cloudIntensity: annotationObject.cloudIntensity,
                                taregetDecoraterShapes: this.pdfViewer.annotation.getArrowType(annotationObject.lineHeadEnd),
                                sourceDecoraterShapes: this.pdfViewer.annotation.getArrowType(annotationObject.lineHeadStart),
                                vertexPoints: vPoints, bounds: { x: annotationObject.bounds.left, y: annotationObject.bounds.top,
                                    width: annotationObject.bounds.width, height: annotationObject.bounds.height },
                                leaderHeight: annotationObject.leaderLength, pageIndex: pageNumber,
                                annotName: annotationObject.annotName, comments: annotationObject.comments,
                                review: annotationObject.review,
                                measureType: this.getMeasureType(annotationObject),
                                labelContent: annotation.LabelContent, enableShapeLabel: annotation.EnableShapeLabel,
                                labelFillColor: annotation.LabelFillColor,
                                fontColor: annotation.FontColor, labelBorderColor: annotation.LabelBorderColor,
                                fontSize: annotation.FontSize,
                                labelBounds: annotation.LabelBounds as PdfBoundsModel,
                                annotationSelectorSettings: annotation.AnnotationSelectorSettings,
                                annotationSettings: annotationObject.annotationSettings,
                                annotationAddMode: (annotation as PdfAnnotationBaseModel).annotationAddMode,
                                isPrint: isPrint, isCommentLock: annotationObject.isCommentLock, customData: annotationObject.customData,
                                status: !isNullOrUndefined(annotation.Status) ? annotation.Status : status, layer: annotationObject.layer,
                                hasPdfAppearance: annotation.hasPdfAppearance,
                                templateAppearanceImage: annotation.templateAppearanceImage,
                                templateAppearanceId: annotation.templateAppearanceId,
                                isAppearanceStale: annotation.isAppearanceStale
                            };
                            if (this.scaleRatioCollection) {
                                const matchedScaleRatio: MeasurementScaleRatio = this.scaleRatioCollection.find(
                                    (item: MeasurementScaleRatio) => item.annotName === annot.annotName
                                );
                                if (matchedScaleRatio && matchedScaleRatio.id === undefined) {
                                    matchedScaleRatio.id = annot.id;
                                }
                            }
                            this.pdfViewer.annotation.storeAnnotations(pageNumber, annotationObject, '_annotations_shape_measure', isImportAction);
                            const previousAnnot: PdfAnnotationBaseModel = (this.pdfViewer.nameTable)[annot.id];
                            const addedAnnot: PdfAnnotationBaseModel = this.pdfViewer.add(annot as PdfAnnotationBase);
                            if (isImportAction) {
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
                            const nameTableAnnot: PdfAnnotationBaseModel = this.pdfViewer.nameTable[annot.id] as PdfAnnotationBaseModel;
                            if (nameTableAnnot && nameTableAnnot.wrapper && nameTableAnnot.wrapper.bounds &&
                                (annot.measureType === 'Distance' || annot.measureType === 'Perimeter' ||
                                    annot.measureType === 'Area' || annot.measureType === 'Volume')) {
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
                                    (existingAnnot as IMeasureShapeAnnotation).bounds.left = wrapperBounds.x;
                                    (existingAnnot as IMeasureShapeAnnotation).bounds.top = wrapperBounds.y;
                                    (existingAnnot as IMeasureShapeAnnotation).bounds.width = wrapperBounds.width;
                                    (existingAnnot as IMeasureShapeAnnotation).bounds.height = wrapperBounds.height;
                                    (existingAnnot as IMeasureShapeAnnotation).bounds.right = wrapperBounds.right;
                                    (existingAnnot as IMeasureShapeAnnotation).bounds.bottom = wrapperBounds.bottom;
                                }
                            }
                            if (this.isAddAnnotationProgramatically) {
                                const settings: AnnotationsSettings = {
                                    opacity: annot.opacity, strokeColor: annot.strokeColor, thickness: annot.thickness,
                                    modifiedDate: annot.modifiedDate,
                                    width: annot.bounds.width, height: annot.bounds.height
                                };
                                this.pdfViewer.fireAnnotationAdd(annot.pageIndex, annot.annotName,
                                                                 (annotation as MeasureShapeAnnotationBase).ShapeAnnotationType as
                                                                     AnnotationType,
                                                                 annot.bounds, settings);
                            }
                        }
                    }
                }
            } else if ((shapeAnnotations as PdfAnnotationBaseModel).shapeAnnotationType) {
                const annotationObject: IMeasureShapeAnnotation = this.createAnnotationObject(shapeAnnotations as PdfAnnotationBaseModel);
                this.updateScaleRatioCollection();
                const measureSettings: MeasurementSettingsModel = this.pdfViewer.measurementSettings;
                if (measureSettings.conversionUnit !== 'in' || measureSettings.displayUnit !== 'in' || measureSettings.scaleRatio !== 1) {
                    const ratioString: string[] = (annotationObject.calibrate.ratio as string).split('=').map((ratioString: string) => ratioString.trim());
                    const [srcValueStr, unit] = ratioString[0].split(' ');
                    const [destValueStr, displayUnit] = ratioString[1].split(' ');
                    const destValue: number = parseFloat(destValueStr);
                    const depthValue: number = measureSettings.depth ? measureSettings.depth : 96;
                    const srcValue: number = parseFloat(srcValueStr);
                    const scaleRatio: MeasurementScaleRatio = {
                        annotName: annotationObject.annotName,
                        displayUnit: displayUnit as CalibrationUnit,
                        unit: unit as CalibrationUnit,
                        ratio: destValue / srcValue,
                        destValue: destValue,
                        srcValue: srcValue,
                        volumeDepth: depthValue,
                        depthValue: depthValue,
                        ratioString: ratioString
                    };
                    this.scaleRatioCollection.push(scaleRatio);
                } else if (!isNullOrUndefined(this.measureRatioObject)) {
                    this.measureRatioObject['id'] = annotationObject.id;
                    this.measureRatioObject['annotName'] = annotationObject.annotName;
                    this.scaleRatioCollection.push({ ...this.measureRatioObject });
                } else {
                    const srcValue: number = (this.sourceTextBox && this.sourceTextBox.value) ? this.sourceTextBox.value : 1;
                    const destValue: number = (this.destTextBox && this.destTextBox.value) ? this.destTextBox.value : 1;
                    this.measureRatioObject = {
                        id: annotationObject.id,
                        annotName: annotationObject.annotName,
                        displayUnit: this.displayUnit,
                        unit: this.unit,
                        depthValue: this.volumeDepth,
                        volumeDepth: this.volumeDepth,
                        ratioString: srcValue + ' ' + this.unit + ' = ' + destValue + ' ' + this.displayUnit,
                        ratio: destValue / srcValue
                    } as MeasurementScaleRatio;
                    this.scaleRatioCollection.push({ ...this.measureRatioObject });
                    this.scaleRatioAddCollection.push({ ...this.measureRatioObject });
                }
                this.pdfViewer.annotationModule.isFormFieldShape = false;
                this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_shape_measure', isImportAction);
                if (shapeAnnotations)
                {
                    (shapeAnnotations as PdfAnnotationBaseModel).customData = annotationObject.customData;
                }
                this.pdfViewer.annotationModule.triggerAnnotationAdd(shapeAnnotations as PdfAnnotationBaseModel);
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
            selector = this.getSelector(annotation.Subject);
        }
        return selector;
    }

    /**
     * @param {AnnotType} type - It describes about the annotation type
     * @private
     * @returns {void}
     */
    public setAnnotationType(type: AnnotType): void {
        let author: string = 'Guest';
        let subject: string = '';
        let borderDashArray: number[] = [];
        let borderStyle: string = '';
        let cloudIntensity: number = 0;
        let customData: object;
        this.updateMeasureproperties();
        this.pdfViewerBase.disableTextSelectionMode();
        switch (type) {
        case 'Distance': {
            this.currentAnnotationMode = 'Distance';
            const modifiedDateDist: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.distanceSettings.author ? this.pdfViewer.distanceSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.distanceSettings.subject ? this.pdfViewer.distanceSettings.subject : 'Distance calculation';
            customData = !isNullOrUndefined(this.pdfViewer.annotationSettings.customData) ?
                this.pdfViewer.annotationSettings.customData : this.pdfViewer.distanceSettings.customData ?
                    this.pdfViewer.distanceSettings.customData : null;
            borderDashArray = this.pdfViewer.distanceSettings.borderDashArray ? this.pdfViewer.distanceSettings.borderDashArray : [];
            borderStyle = this.pdfViewer.annotation.getBorderStyle(undefined, borderDashArray);
            this.pdfViewer.drawingObject = {
                sourceDecoraterShapes: this.pdfViewer.annotation.getArrowType(this.distanceStartHead),
                taregetDecoraterShapes: this.pdfViewer.annotation.getArrowType(this.distanceEndHead), measureType: 'Distance',
                fillColor: this.distanceFillColor, notes: '', strokeColor: this.distanceStrokeColor, leaderHeight: this.leaderLength,
                opacity: this.distanceOpacity, thickness: this.distanceThickness, borderDashArray: borderDashArray,
                shapeAnnotationType: 'Distance', author: author, subject: subject, isCommentLock: false, customData: customData, borderStyle: borderStyle
            };
            this.pdfViewer.tool = 'Distance';
            break;
        }
        case 'Perimeter': {
            this.currentAnnotationMode = 'Perimeter';
            const modifiedDatePeri: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.perimeterSettings.author ? this.pdfViewer.perimeterSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.perimeterSettings.subject ? this.pdfViewer.perimeterSettings.subject : 'Perimeter calculation';
            borderDashArray = this.pdfViewer.perimeterSettings.borderDashArray ? this.pdfViewer.perimeterSettings.borderDashArray : [];
            borderStyle = this.pdfViewer.annotation.getBorderStyle(undefined, borderDashArray);
            this.pdfViewer.drawingObject = {
                shapeAnnotationType: 'LineWidthArrowHead', fillColor: this.perimeterFillColor, notes: '', strokeColor: this.perimeterStrokeColor, opacity: this.perimeterOpacity,
                thickness: this.perimeterThickness, sourceDecoraterShapes: this.pdfViewer.annotation.getArrowType(this.perimeterStartHead),
                taregetDecoraterShapes: this.pdfViewer.annotation.getArrowType(this.perimeterEndHead), measureType: 'Perimeter', borderDashArray: borderDashArray,
                author: author, subject: subject, isCommentLock: false, customData: customData,
                borderStyle: borderStyle, cloudIntensity: cloudIntensity
            };
            this.pdfViewer.tool = 'Perimeter';
            break;
        }
        case 'Area': {
            this.currentAnnotationMode = 'Area';
            const modifiedDateArea: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.areaSettings.author ? this.pdfViewer.areaSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.areaSettings.subject ? this.pdfViewer.areaSettings.subject : 'Area calculation';
            cloudIntensity = this.pdfViewer.areaSettings.cloudIntensity ?
                this.pdfViewer.annotation.getCloudIntensity(this.pdfViewer.areaSettings.cloudIntensity) : 1;
            borderDashArray = this.pdfViewer.areaSettings.borderDashArray ?
                this.pdfViewer.areaSettings.borderDashArray : [];
            borderStyle = this.pdfViewer.areaSettings.borderStyle ?
                this.pdfViewer.annotation.getBorderStyle(this.pdfViewer.areaSettings.borderStyle.toString(), borderDashArray) : 'Solid';
            this.pdfViewer.drawingObject = {
                shapeAnnotationType: 'Polygon', fillColor: this.areaFillColor, notes: '', strokeColor: this.areaStrokeColor,
                thickness: this.areaThickness, opacity: this.areaOpacity, measureType: 'Area',
                modifiedDate: modifiedDateArea, borderDashArray: borderDashArray,
                author: author, subject: subject, isCommentLock: false, customData: customData,
                borderStyle: borderStyle, cloudIntensity: cloudIntensity
            };
            this.pdfViewer.tool = 'Polygon';
            break;
        }
        case 'Radius': {
            this.currentAnnotationMode = 'Radius';
            const modifiedDateRad: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.radiusSettings.author ? this.pdfViewer.radiusSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.radiusSettings.subject ? this.pdfViewer.radiusSettings.subject : 'Radius calculation';
            customData = !isNullOrUndefined(this.pdfViewer.annotationSettings.customData) ?
                this.pdfViewer.annotationSettings.customData : this.pdfViewer.radiusSettings.customData ?
                    this.pdfViewer.radiusSettings.customData : null;
            cloudIntensity = this.pdfViewer.radiusSettings.cloudIntensity ?
                this.pdfViewer.annotation.getCloudIntensity(this.pdfViewer.radiusSettings.cloudIntensity) : 1;
            borderDashArray = this.pdfViewer.radiusSettings.borderDashArray ? this.pdfViewer.radiusSettings.borderDashArray : [];
            borderStyle = this.pdfViewer.radiusSettings.borderStyle ? this.pdfViewer.annotation.getBorderStyle(this.pdfViewer.radiusSettings.borderStyle, borderDashArray) : 'Solid';
            this.pdfViewer.drawingObject = {
                shapeAnnotationType: 'Radius', fillColor: this.radiusFillColor, notes: '', strokeColor: this.radiusStrokeColor, opacity: this.radiusOpacity,
                thickness: this.radiusThickness, measureType: 'Radius', modifiedDate: modifiedDateRad, borderDashArray: borderDashArray,
                author: author, subject: subject, isCommentLock: false, customData: customData,
                borderStyle: borderStyle, cloudIntensity: cloudIntensity
            };
            this.pdfViewer.tool = 'DrawTool';
            break;
        }
        case 'Volume': {
            this.currentAnnotationMode = 'Volume';
            const modifiedDateVol: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            author = (this.pdfViewer.annotationSettings.author !== 'Guest') ? this.pdfViewer.annotationSettings.author : this.pdfViewer.volumeSettings.author ? this.pdfViewer.volumeSettings.author : 'Guest';
            subject = (this.pdfViewer.annotationSettings.subject !== '' && !isNullOrUndefined(this.pdfViewer.annotationSettings.subject)) ? this.pdfViewer.annotationSettings.subject : this.pdfViewer.volumeSettings.subject ? this.pdfViewer.volumeSettings.subject : 'Volume calculation';
            cloudIntensity = this.pdfViewer.volumeSettings.cloudIntensity ?
                this.pdfViewer.annotation.getCloudIntensity(this.pdfViewer.volumeSettings.cloudIntensity) : 1;
            borderDashArray = this.pdfViewer.volumeSettings.borderDashArray ? this.pdfViewer.volumeSettings.borderDashArray : [];
            borderStyle = this.pdfViewer.volumeSettings.borderStyle ? this.pdfViewer.annotation.getBorderStyle(this.pdfViewer.volumeSettings.borderStyle, borderDashArray) : 'Solid';
            this.pdfViewer.drawingObject = {
                shapeAnnotationType: 'Polygon', notes: '', fillColor: this.volumeFillColor, strokeColor: this.volumeStrokeColor,
                opacity: this.volumeOpacity, thickness: this.volumeThickness, measureType: 'Volume',
                modifiedDate: modifiedDateVol, borderDashArray: borderDashArray,
                author: author, subject: subject, isCommentLock: false, customData: customData,
                borderStyle: borderStyle, cloudIntensity: cloudIntensity
            };
            this.pdfViewer.tool = 'Polygon';
            break;
        }
        }
    }

    private updateMeasureproperties(): void {
        this.distanceFillColor = this.pdfViewer.distanceSettings.fillColor ? this.pdfViewer.distanceSettings.fillColor : '#ffffff00';
        this.distanceStrokeColor = this.pdfViewer.distanceSettings.strokeColor ? this.pdfViewer.distanceSettings.strokeColor : '#ff0000';
        this.distanceOpacity = !isNullOrUndefined(this.pdfViewer.distanceSettings.opacity) ? this.pdfViewer.distanceSettings.opacity : 1;
        this.distanceThickness = this.pdfViewer.distanceSettings.thickness ? this.pdfViewer.distanceSettings.thickness : 1;
        this.distanceDashArray = this.pdfViewer.distanceSettings.borderDashArray ? this.pdfViewer.distanceSettings.borderDashArray : 0;
        this.leaderLength = this.pdfViewer.distanceSettings.leaderLength != null ? this.pdfViewer.distanceSettings.leaderLength : 40;
        this.distanceStartHead = this.pdfViewer.distanceSettings.lineHeadStartStyle ? this.pdfViewer.distanceSettings.lineHeadStartStyle : 'Closed';
        this.distanceEndHead = this.pdfViewer.distanceSettings.lineHeadEndStyle ? this.pdfViewer.distanceSettings.lineHeadEndStyle : 'Closed';
        this.perimeterFillColor = this.pdfViewer.perimeterSettings.fillColor ? this.pdfViewer.perimeterSettings.fillColor : '#ffffff00';
        this.perimeterStrokeColor = this.pdfViewer.perimeterSettings.strokeColor ? this.pdfViewer.perimeterSettings.strokeColor : '#ff0000';
        this.perimeterOpacity = !isNullOrUndefined(this.pdfViewer.perimeterSettings.opacity) ? this.pdfViewer.perimeterSettings.opacity : 1;
        this.perimeterThickness = this.pdfViewer.perimeterSettings.thickness ? this.pdfViewer.perimeterSettings.thickness : 1;
        this.perimeterDashArray = this.pdfViewer.perimeterSettings.borderDashArray ? this.pdfViewer.perimeterSettings.borderDashArray : [];
        this.perimeterStartHead = this.pdfViewer.perimeterSettings.lineHeadStartStyle ? this.pdfViewer.perimeterSettings.lineHeadStartStyle : 'Open';
        this.perimeterEndHead = this.pdfViewer.perimeterSettings.lineHeadEndStyle ? this.pdfViewer.perimeterSettings.lineHeadEndStyle : 'Open';
        this.areaFillColor = this.pdfViewer.areaSettings.fillColor ? this.pdfViewer.areaSettings.fillColor : '#ffffff00';
        this.areaStrokeColor = this.pdfViewer.areaSettings.strokeColor ? this.pdfViewer.areaSettings.strokeColor : '#ff0000';
        this.areaOpacity = !isNullOrUndefined(this.pdfViewer.areaSettings.opacity) ? this.pdfViewer.areaSettings.opacity : 1;
        this.areaThickness = this.pdfViewer.areaSettings.thickness ? this.pdfViewer.areaSettings.thickness : 1;
        this.radiusFillColor = this.pdfViewer.radiusSettings.fillColor ? this.pdfViewer.radiusSettings.fillColor : '#ffffff00';
        this.radiusStrokeColor = this.pdfViewer.radiusSettings.strokeColor ? this.pdfViewer.radiusSettings.strokeColor : '#ff0000';
        this.radiusOpacity = !isNullOrUndefined(this.pdfViewer.radiusSettings.opacity) ? this.pdfViewer.radiusSettings.opacity : 1;
        this.radiusThickness = this.pdfViewer.radiusSettings.thickness ? this.pdfViewer.radiusSettings.thickness : 1;
        this.volumeFillColor = this.pdfViewer.volumeSettings.fillColor ? this.pdfViewer.volumeSettings.fillColor : '#ffffff00';
        this.volumeStrokeColor = this.pdfViewer.volumeSettings.strokeColor ? this.pdfViewer.volumeSettings.strokeColor : '#ff0000';
        this.volumeOpacity = !isNullOrUndefined(this.pdfViewer.volumeSettings.opacity) ? this.pdfViewer.volumeSettings.opacity : 1;
        this.volumeThickness = this.pdfViewer.volumeSettings.thickness ? this.pdfViewer.volumeSettings.thickness : 1;
        const scaleRatioObject: MeasurementScaleRatio = this.scaleRatioAddCollection[this.scaleRatioAddCollection.length - 1];
        if (this.currentScaleRatio && this.currentScaleRatio.unit !== this.pdfViewer.measurementSettings.conversionUnit.toLowerCase()) {
            this.unit = this.currentScaleRatio.unit;
        } else if (this.pdfViewer.measurementSettings.conversionUnit.toLowerCase() !== 'in') {
            this.unit = this.pdfViewer.measurementSettings.conversionUnit.toLowerCase() as CalibrationUnit;
        } else if (scaleRatioObject){
            this.unit = scaleRatioObject.unit;
        } else {
            this.unit = this.pdfViewer.measurementSettings.conversionUnit.toLowerCase() as CalibrationUnit;
        }
        if (this.currentScaleRatio && this.currentScaleRatio.displayUnit !==
            this.pdfViewer.measurementSettings.conversionUnit.toLowerCase()) {
            this.displayUnit = this.currentScaleRatio.displayUnit;
        } else if (this.pdfViewer.measurementSettings.displayUnit.toLowerCase() !== 'in') {
            this.displayUnit = this.pdfViewer.measurementSettings.displayUnit.toLowerCase() as CalibrationUnit;
        } else if (scaleRatioObject){
            this.displayUnit = scaleRatioObject.displayUnit;
        } else {
            this.displayUnit = this.pdfViewer.measurementSettings.displayUnit.toLowerCase() as CalibrationUnit;
        }
        if (this.currentScaleRatio && this.currentScaleRatio.ratio !==  this.pdfViewer.measurementSettings.scaleRatio) {
            this.ratio = this.currentScaleRatio.ratio;
        } else if ( this.pdfViewer.measurementSettings.scaleRatio !== 1) {
            this.ratio = this.pdfViewer.measurementSettings.scaleRatio;
        } else if (scaleRatioObject) {
            this.ratio = scaleRatioObject.ratio;
        } else if (isNullOrUndefined(this.ratio) || this.ratio === this.pdfViewer.measurementSettings.scaleRatio) {
            this.ratio = this.pdfViewer.measurementSettings.scaleRatio;
        }
        if (this.currentScaleRatio && this.currentScaleRatio.volumeDepth !== this.pdfViewer.measurementSettings.depth) {
            this.volumeDepth = this.currentScaleRatio.volumeDepth;
        } else if (this.pdfViewer.measurementSettings.scaleRatio !== 1) {
            this.volumeDepth = this.pdfViewer.measurementSettings.depth;
        } else if (scaleRatioObject) {
            this.volumeDepth = scaleRatioObject.volumeDepth;
        } else {
            this.volumeDepth = this.pdfViewer.measurementSettings.depth ? this.pdfViewer.measurementSettings.depth : 96;
        }
        this.scaleRatioString = '1 ' + this.unit + ' = ' + this.ratio.toString() + ' ' + this.displayUnit;
        this.currentScaleRatio = null;
    }

    private createAnnotationObject(annotationModel: PdfAnnotationBaseModel): IMeasureShapeAnnotation {
        let bound: IRectangle;
        let labelBound: IRectangle;
        const annotationName: string = this.pdfViewer.annotation.createGUID();
        const commentsDivid: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.addComments('shape_measure', (annotationModel.pageIndex + 1), annotationModel.measureType);
        let commentElement: HTMLElement;
        if (commentsDivid) {
            commentElement = (this.pdfViewer.element as HTMLElement).querySelector('[id="' + commentsDivid + '"]');
            if (commentElement) {
                commentElement.id = annotationName;
            }
        }
        annotationModel.annotName = annotationName;
        // eslint-disable-next-line
        annotationModel.author = annotationModel && annotationModel.author != 'Guest' ? annotationModel.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('measure', annotationModel.subject);
        this.pdfViewer.annotation.stickyNotesAnnotationModule.addTextToComments(annotationName, annotationModel.notes);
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
        const borderDashArray: number[] = this.pdfViewer.annotation.getBorderDashArray(annotationModel.borderDashArray);
        const measure: IMeasure = { ratio: this.scaleRatioString, x: [this.createNumberFormat('x')], distance: [this.createNumberFormat('d')], area: [this.createNumberFormat('a')] };
        if (annotationModel.measureType === 'Volume') {
            measure.depth = this.volumeDepth;
        }
        const annotationSettings: AnnotationSettingsModel = this.pdfViewer.annotationModule.findAnnotationSettings(annotationModel, true);
        const allowedInteractions: AllowedInteraction[] =
            this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotationModel) as AllowedInteraction[];
        annotationModel.isPrint = (annotationSettings as IMeasureShapeAnnotation).isPrint;
        const setting: IShapeLabelSettingsView = this.pdfViewer.shapeLabelSettings as IShapeLabelSettingsView;
        const labelSettings: ILabelSettings = { borderColor: annotationModel.labelBorderColor, fillColor: annotationModel.labelFillColor,
            fontColor: setting.fontColor, fontSize: setting.fontSize, labelContent: annotationModel.labelContent,
            labelHeight: setting.labelHeight, labelWidth: setting.labelMaxWidth, opacity: setting.labelOpacity
        };
        return {
            id: annotationModel.id, shapeAnnotationType: this.getShapeAnnotType(annotationModel.measureType),
            author: annotationModel.author, allowedInteractions: allowedInteractions,
            subject: annotationModel.subject, note: annotationModel.notes, strokeColor: annotationModel.strokeColor,
            fillColor: annotationModel.fillColor, opacity: annotationModel.opacity, thickness: annotationModel.thickness,
            borderStyle: annotationModel.borderStyle, borderDashArray: borderDashArray, bounds: bound,
            modifiedDate: this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime(),
            rotateAngle: 'RotateAngle' + annotationModel.rotateAngle, isCloudShape: annotationModel.isCloudShape, cloudIntensity: annotationModel.cloudIntensity,
            vertexPoints: annotationModel.vertexPoints, lineHeadStart: this.pdfViewer.annotation.
                getArrowTypeForCollection(annotationModel.sourceDecoraterShapes),
            lineHeadEnd: this.pdfViewer.annotation.getArrowTypeForCollection(annotationModel.taregetDecoraterShapes),
            rectangleDifference: [], isLocked: annotationSettings.isLock,
            leaderLength: annotationModel.leaderHeight, leaderLineExtension: 2, leaderLineOffset: 0, calibrate: measure, caption: true, captionPosition: 'Top',
            indent: this.getIndent(annotationModel.measureType), annotName: annotationName, comments: [], review: { state: '', stateModel: '', modifiedDate: this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime(), author: annotationModel.author},
            labelContent: annotationModel.labelContent, enableShapeLabel: annotationModel.enableShapeLabel,
            labelFillColor: annotationModel.labelFillColor,
            labelBorderColor: annotationModel.labelBorderColor, fontColor: annotationModel.fontColor, fontSize: annotationModel.fontSize,
            labelBounds: labelBound,  annotationSelectorSettings: this.getSelector(annotationModel.shapeAnnotationType,
                                                                                   annotationModel.measureType),
            labelSettings: labelSettings, annotationSettings: annotationSettings,
            customData: this.pdfViewer.annotation.getMeasureData(annotationModel.subject), isPrint: annotationModel.isPrint,
            isCommentLock: annotationModel.isCommentLock, isAnnotationRotated: false,
            pageNumber: annotationModel.pageIndex, status: AnnotationStatus.NewlyAdded,
            layer: annotationModel.layer
        };
    }

    private getSelector( type: string, measureType?: string) : AnnotationSelectorSettingsModel {
        const selector: AnnotationSelectorSettingsModel = cloneObject(this.pdfViewer.annotationSelectorSettings);
        this.pdfViewerBase.updateSelector(selector, type, measureType);
        return selector;
    }

    private getShapeAnnotType(measureType: string): string {
        let annotationType: string;
        switch (measureType) {
        case 'Distance':
            annotationType = 'Line';
            break;
        case 'Perimeter':
            annotationType = 'Polyline';
            break;
        case 'Area':
        case 'Volume':
            annotationType = 'Polygon';
            break;
        case 'Radius':
            annotationType = 'Circle';
            break;
        }
        return annotationType;
    }

    private getShapeType(shape: IMeasureShapeAnnotation): PdfAnnotationType {
        let shapeType: PdfAnnotationType;
        if (shape.shapeAnnotationType === 'Line') {
            shapeType = 'Distance';
        } else if (shape.shapeAnnotationType === 'Polyline') {
            shapeType = 'LineWidthArrowHead';
        } else if (shape.shapeAnnotationType === 'Polygon' && shape.indent === 'PolygonDimension') {
            shapeType = 'Polygon';
        } else if ((shape.shapeAnnotationType === 'Polygon' && shape.indent === 'PolygonRadius') || shape.shapeAnnotationType === 'Circle') {
            shapeType = 'Radius';
        } else if (shape.shapeAnnotationType === 'Polygon' && shape.indent === 'PolygonVolume') {
            shapeType = 'Polygon';
        }
        return shapeType;
    }

    /**
     * @private
     * @param {IMeasureShapeAnnotation} shape - It describes about the shape annotation
     * @returns {string} - string
     */
    public getMeasureType(shape: IMeasureShapeAnnotation): string {
        let measureType: string;
        if (shape.shapeAnnotationType === 'Line') {
            measureType = 'Distance';
        } else if (shape.shapeAnnotationType === 'Polyline') {
            measureType = 'Perimeter';
        } else if (shape.shapeAnnotationType === 'Polygon' && shape.indent === 'PolygonDimension') {
            measureType = 'Area';
        } else if ((shape.shapeAnnotationType === 'Polygon' && shape.indent === 'PolygonRadius') || shape.shapeAnnotationType === 'Circle') {
            measureType = 'Radius';
        } else if (shape.shapeAnnotationType === 'Polygon' && shape.indent === 'PolygonVolume') {
            measureType = 'Volume';
        }
        return measureType;
    }

    private getIndent(measureType: string): string {
        let indent: string;
        switch (measureType) {
        case 'Distance':
            indent = 'LineDimension';
            break;
        case 'Perimeter':
            indent = 'PolyLineDimension';
            break;
        case 'Area':
            indent = 'PolygonDimension';
            break;
        case 'Radius':
            indent = 'PolygonRadius';
            break;
        case 'Volume':
            indent = 'PolygonVolume';
            break;
        }
        return indent;
    }


    private getNumberFormatArray(list: NumberFormat[]): INumberFormat[] {
        const numberFormatArray: INumberFormat[] = [];
        if (list) {
            for (let i: number = 0; i < list.length; i++) {
                numberFormatArray[parseInt(i.toString(), 10)] = { unit: list[parseInt(i.toString(), 10)].Unit,
                    fractionalType: list[parseInt(i.toString(), 10)].FractionalType,
                    conversionFactor: list[parseInt(i.toString(), 10)].ConversionFactor,
                    denominator: list[parseInt(i.toString(), 10)].Denominator,
                    formatDenominator: list[parseInt(i.toString(), 10)].FormatDenominator };
            }
        }
        return numberFormatArray;
    }

    private createNumberFormat(type: string): INumberFormat {
        let cFactor: number = 1;
        let unit: string = this.displayUnit;
        if (type === 'x') {
            cFactor = this.getFactor(this.unit);
        }
        if (type === 'a') {
            unit = 'sq ' + this.displayUnit;
        }
        const numberFormat: INumberFormat = { unit: unit, fractionalType: 'D', conversionFactor: cFactor, denominator: 100, formatDenominator: false };
        return numberFormat;
    }

    /**
     * @private
     * @returns {string} - string
     */
    public saveMeasureShapeAnnotations(): string {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_shape_measure');
        const annotations: IMeasureShapeAnnotation[][] = [];
        for (let j: number = 0; j < this.pdfViewerBase.pageCount; j++) {
            annotations[parseInt(j.toString(), 10)] = [];
        }
        if (storeObject && !this.pdfViewer.annotationSettings.skipDownload) {
            let annotationCollection: IPageAnnotations[] = JSON.parse(JSON.stringify(storeObject)) as IPageAnnotations[];
            for (let i: number = 0; i < annotationCollection.length; i++) {
                let newArray: IMeasureShapeAnnotation[] = [];
                const pageAnnotationObject: IPageAnnotations = annotationCollection[parseInt(i.toString(), 10)];
                if (pageAnnotationObject) {
                    for (let z: number = 0; pageAnnotationObject.annotations.length > z; z++) {
                        if (this.pdfViewer.printModule && this.pdfViewer.printModule.canPrint &&
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)].isPrint === false) {
                            pageAnnotationObject.annotations.splice(parseInt(z.toString(), 10), 1);
                            z--;
                            continue;
                        }
                        this.pdfViewer.annotationModule.updateModifiedDate(pageAnnotationObject.annotations[parseInt(z.toString(), 10)]);
                        const measureAnnotation: IMeasureShapeAnnotation =
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)] as IMeasureShapeAnnotation;
                        if (this.pdfViewerBase.isJsonExported) {
                            if (measureAnnotation.isAnnotationRotated) {
                                measureAnnotation.bounds =
                                 this.pdfViewer.annotation.getBounds(measureAnnotation.bounds, pageAnnotationObject.pageIndex);
                                measureAnnotation.vertexPoints =
                                 this.pdfViewer.annotation.getVertexPoints(measureAnnotation.vertexPoints, pageAnnotationObject.pageIndex);
                            } else {
                                const pageDetails: ISize = this.pdfViewerBase.pageSize[pageAnnotationObject.pageIndex];
                                if (pageDetails) {
                                    pageAnnotationObject.annotations[parseInt(z.toString(), 10)].annotationRotation = pageDetails.rotation;
                                }
                            }
                        }
                        setSerializedMember(measureAnnotation, 'bounds',
                                            JSON.stringify(this.pdfViewer.annotation. getBounds(
                                                measureAnnotation.bounds, pageAnnotationObject.pageIndex)));
                        const strokeColorString: string = pageAnnotationObject.annotations[parseInt(z.toString(), 10)].strokeColor;
                        pageAnnotationObject.annotations[parseInt(z.toString(), 10)].strokeColor =
                         JSON.stringify(this.getRgbCode(strokeColorString));
                        const fillColorString: string = pageAnnotationObject.annotations[parseInt(z.toString(), 10)].fillColor;
                        pageAnnotationObject.annotations[parseInt(z.toString(), 10)].fillColor =
                         JSON.stringify(this.getRgbCode(fillColorString));

                        setSerializedMember(measureAnnotation, 'vertexPoints',
                                            JSON.stringify(this.pdfViewer.annotation. getVertexPoints(
                                                measureAnnotation.vertexPoints, pageAnnotationObject.pageIndex)));
                        if (measureAnnotation.rectangleDifference !== null) {

                            setSerializedMember(measureAnnotation, 'rectangleDifference',
                                                JSON.stringify(measureAnnotation.rectangleDifference));
                        }
                        setSerializedMember(measureAnnotation, 'calibrate', this.getStringifiedMeasure(measureAnnotation.calibrate));
                        if (measureAnnotation.enableShapeLabel === true) {
                            setSerializedMember(measureAnnotation, 'labelBounds',
                                                JSON.stringify(this.pdfViewer.annotationModule.inputElementModule.calculateLabelBounds(
                                                    JSON.parse( String(measureAnnotation.bounds)), pageAnnotationObject.pageIndex)));
                            const labelFillColorString: string =
                            measureAnnotation.labelFillColor;
                            measureAnnotation.labelFillColor =
                             JSON.stringify(this.getRgbCode(labelFillColorString));
                            const labelBorderColorString: string =
                             measureAnnotation.labelBorderColor;
                            measureAnnotation.labelBorderColor =
                             JSON.stringify(this.getRgbCode(labelBorderColorString));
                            measureAnnotation.labelSettings.fillColor = labelFillColorString;
                            const fontColorString: string =
                             measureAnnotation.labelSettings.fontColor;
                            measureAnnotation.fontColor =
                             JSON.stringify(this.getRgbCode(fontColorString));
                        }
                    }
                    newArray = pageAnnotationObject.annotations as IMeasureShapeAnnotation[];
                }
                annotations[pageAnnotationObject.pageIndex] = newArray;
            }
            annotationCollection = null;
        }
        return JSON.stringify(annotations);
    }

    /**
     * @private
     * @returns {void}
     */
    public createScaleRatioWindow(): void {
        if (!isBlazor()) {
            const elementID: string = this.pdfViewer.element.id;
            const dialogDiv: HTMLElement = createElement('div', { id: elementID + '_scale_ratio_window', className: 'e-pv-scale-ratio-window' });
            this.pdfViewerBase.pageContainer.appendChild(dialogDiv);
            const contentElement: HTMLElement = this.createRatioUI();
            this.scaleRatioDialog = new Dialog({
                showCloseIcon: true, closeOnEscape: false, isModal: true, header: this.pdfViewer.localeObj.getConstant('Scale Ratio'),
                target: this.pdfViewer.element, content: contentElement, close: () => {
                    this.sourceTextBox.destroy();
                    this.convertUnit.destroy();
                    this.destTextBox.destroy();
                    this.dispUnit.destroy();
                    this.scaleRatioDialog.destroy();
                    const dialogElement: HTMLElement = this.pdfViewerBase.getElement('_scale_ratio_window');
                    dialogElement.parentElement.removeChild(dialogElement);
                }
            });
            if (!Browser.isDevice || this.pdfViewer.enableDesktopMode) {
                this.scaleRatioDialog.buttons = [
                    { buttonModel: { content: this.pdfViewer.localeObj.getConstant('OK'), isPrimary: true }, click: this.onOkClicked.bind(this) },
                    { buttonModel: { content: this.pdfViewer.localeObj.getConstant('Cancel') }, click: this.onCancelClicked.bind(this) }
                ];
            } else {
                this.scaleRatioDialog.buttons = [
                    { buttonModel: { content: this.pdfViewer.localeObj.getConstant('Cancel') }, click: this.onCancelClicked.bind(this) },
                    { buttonModel: { content: this.pdfViewer.localeObj.getConstant('OK'), isPrimary: true }, click: this.onOkClicked.bind(this) }
                ];
            }
            if (this.pdfViewer.enableRtl) {
                this.scaleRatioDialog.enableRtl = true;
            }
            this.scaleRatioDialog.appendTo(dialogDiv);
            this.updateScaleRatioCollection();
            if (this.scaleRatioCollection.length === 1) {
                const existing: MeasurementScaleRatio = this.scaleRatioCollection[0];
                if (
                    Object.keys(existing).length === 2 &&
                    Object.prototype.hasOwnProperty.call(existing, 'id') &&
                    Object.prototype.hasOwnProperty.call(existing, 'annotName')
                ) {
                    Object.assign(existing, {
                        ratio: this.destTextBox.value / this.sourceTextBox.value,
                        unit: this.getContent(this.convertUnit.content),
                        displayUnit: this.getContent(this.dispUnit.content),
                        destValue: this.destTextBox.value,
                        srcValue: this.sourceTextBox.value,
                        volumeDepth: this.depthTextBox.value,
                        depthValue: this.depthTextBox.value,
                        ratioString: this.sourceTextBox.value + ' ' + this.unit + ' = ' + this.destTextBox.value + ' ' + this.displayUnit
                    });
                }
            }
            if (this.pdfViewer.selectedItems.annotations[0] && this.scaleRatioAddCollection.length === 1 &&
                this.scaleRatioAddCollection[0].displayUnit === 'in' && this.scaleRatioAddCollection[0].unit === 'in'
                && this.scaleRatioAddCollection[0].destValue === 1 && this.scaleRatioAddCollection[0].srcValue === 1
                && this.scaleRatioAddCollection[0].depthValue === 96) {
                this.convertUnit.content = 'in';
                this.dispUnit.content = 'in';
                this.depthUnit.content = 'in';
                this.destTextBox.value = 1;
                this.depthTextBox.value = 96;
                this.sourceTextBox.value = 1;
            } else if (this.pdfViewer.selectedItems.annotations[0]) {
                let unit: string;
                let displayUnit: string;
                if (this.scaleRatioCollection.length > 0) {
                    for (let i: number = 0; i < this.scaleRatioCollection.length; i++) {
                        if (this.scaleRatioCollection[parseInt(i.toString(), 10)].annotName ===
                            this.pdfViewer.selectedItems.annotations[0].annotName) {
                            const measureRatioObject: MeasurementScaleRatio = this.scaleRatioCollection[parseInt(i.toString(), 10)];
                            unit = measureRatioObject.unit;
                            displayUnit = measureRatioObject.displayUnit;
                            this.convertUnit.content = this.createContent(this.pdfViewer.localeObj.getConstant(unit)).outerHTML;
                            this.dispUnit.content = this.createContent(this.pdfViewer.localeObj.getConstant(displayUnit)).outerHTML;
                            this.depthUnit.content = this.createContent(this.pdfViewer.localeObj.getConstant(displayUnit)).outerHTML;
                            this.destTextBox.value = measureRatioObject.destValue ? measureRatioObject.destValue : 1;
                            this.depthTextBox.value = measureRatioObject.depthValue;
                            this.sourceTextBox.value = measureRatioObject.srcValue ? measureRatioObject.srcValue : 1;
                            break;
                        }
                    }
                }
            } else {
                if (!isNullOrUndefined(this.measureRatioObject)) {
                    this.convertUnit.content = this.createContent(this.pdfViewer.localeObj.getConstant(this.measureRatioObject.unit ?
                        this.measureRatioObject.unit : this.unit)).outerHTML;
                    this.dispUnit.content = this.createContent(this.pdfViewer.localeObj.getConstant(this.measureRatioObject.displayUnit ?
                        this.measureRatioObject.displayUnit : this.displayUnit)).outerHTML;
                    this.depthUnit.content = this.createContent(this.pdfViewer.localeObj.getConstant(this.measureRatioObject.displayUnit ?
                        this.measureRatioObject.displayUnit : this.displayUnit)).outerHTML;
                    this.destTextBox.value = this.measureRatioObject.destValue ? this.measureRatioObject.destValue : 1;
                    this.depthTextBox.value = this.measureRatioObject.depthValue;
                    this.sourceTextBox.value = this.measureRatioObject.srcValue ? this.measureRatioObject.srcValue : 1;
                } else {
                    this.convertUnit.content = this.createContent(this.pdfViewer.localeObj.getConstant(this.unit)).outerHTML;
                    this.dispUnit.content = this.createContent(this.pdfViewer.localeObj.getConstant(this.displayUnit)).outerHTML;
                    this.depthUnit.content = this.createContent(this.pdfViewer.localeObj.getConstant(this.displayUnit)).outerHTML;
                }
            }
        } else {
            this.pdfViewer._dotnetInstance.invokeMethodAsync('OpenScaleRatioDialog');
        }
    }

    private updateScaleRatioCollection(): void {
        if (this.scaleRatioCollection.length === 0) {
            for (let i: number = 0; i < this.pdfViewer.annotations.length; i++) {
                const annotation: IMeasureShapeAnnotation =
                    this.pdfViewer.annotations[parseInt(i.toString(), 10)] as IMeasureShapeAnnotation;
                if (annotation.subject === 'Distance calculation' || annotation.subject  === 'Perimeter calculation' || annotation.subject === 'Area calculation' || annotation.subject === 'Radius calculation' || annotation.subject === 'Volume calculation') {
                    const ratioString: string[] = (annotation.calibrate.ratio as string).split('=').map((ratioString: string) => ratioString.trim());
                    const [srcValueStr, unit] = ratioString[0].split(' ');
                    const [destValueStr, displayUnit] = ratioString[1].split(' ');
                    const destValue: number = parseFloat(destValueStr);
                    let depthValue: number;
                    const srcValue: number = parseFloat(srcValueStr);
                    if (this.pdfViewer.annotations[parseInt(i.toString(), 10)].subject === 'Volume calculation') {
                        depthValue =
                            (this.pdfViewer.annotations[parseInt(i.toString(), 10)] as IMeasureShapeAnnotation).calibrate.depth;
                    } else {
                        depthValue = 96;
                    }
                    if (!isNullOrUndefined(this.sourceTextBox)) {
                        this.sourceTextBox.value = parseFloat(srcValueStr);
                    }
                    const scaleRatio: MeasurementScaleRatio = {
                        id: annotation.uniqueKey,
                        annotName: annotation.annotationId,
                        displayUnit: displayUnit as CalibrationUnit,
                        unit: unit as CalibrationUnit,
                        ratio: destValue / srcValue,
                        destValue: destValue,
                        srcValue: srcValue,
                        volumeDepth: depthValue,
                        depthValue: depthValue,
                        ratioString: ratioString
                    };
                    this.scaleRatioCollection.push(scaleRatio);
                }
            }
        }
    }


    private createRatioUI(): HTMLElement {
        const element: HTMLElement = createElement('div');
        const elementID: string = this.pdfViewer.element.id;
        const items: { [key: string]: Object }[] = [{ text: this.pdfViewer.localeObj.getConstant('pt'), label: 'pt' }, { text: this.pdfViewer.localeObj.getConstant('in'), label: 'in' }, { text: this.pdfViewer.localeObj.getConstant('mm'), label: 'mm' }, { text: this.pdfViewer.localeObj.getConstant('cm'), label: 'cm' }, { text: this.pdfViewer.localeObj.getConstant('p'), label: 'p' }, { text: this.pdfViewer.localeObj.getConstant('ft'), label: 'ft' }, { text: this.pdfViewer.localeObj.getConstant('ft_in'), label: 'ft_in' }, { text: this.pdfViewer.localeObj.getConstant('m'), label: 'm' }];
        const labelText: HTMLElement = createElement('div', { id: elementID + '_scale_ratio_label', className: 'e-pv-scale-ratio-text' });
        labelText.textContent = this.pdfViewer.localeObj.getConstant('Scale Ratio');
        element.appendChild(labelText);
        const sourceContainer: HTMLElement = createElement('div', { id: elementID + '_scale_src_container' });
        element.appendChild(sourceContainer);
        const srcInputElement: HTMLElement = this.createInputElement('input', 'e-pv-scale-ratio-src-input', elementID + '_src_input', sourceContainer);
        this.sourceTextBox = new NumericTextBox({ value: 1, format: '##', cssClass: 'e-pv-scale-ratio-src-input', min: 1, max: 100000 }, (srcInputElement as HTMLInputElement));
        const srcUnitElement: HTMLElement = this.createInputElement('button', 'e-pv-scale-ratio-src-unit', elementID + '_src_unit', sourceContainer);
        this.convertUnit = new DropDownButton({ items: items, cssClass: 'e-pv-scale-ratio-src-unit' }, (srcUnitElement as HTMLButtonElement));
        this.convertUnit.select = this.convertUnitSelect.bind(this);
        const destinationContainer: HTMLElement = createElement('div', { id: elementID + '_scale_dest_container' });
        const destInputElement: HTMLElement = this.createInputElement('input', 'e-pv-scale-ratio-dest-input', elementID + '_dest_input', destinationContainer);
        this.destTextBox = new NumericTextBox({ value: 1, format: '##', cssClass: 'e-pv-scale-ratio-dest-input', min: 1, max: 100000 }, (destInputElement as HTMLInputElement));
        const destUnitElement: HTMLElement = this.createInputElement('button', 'e-pv-scale-ratio-dest-unit', elementID + '_dest_unit', destinationContainer);
        this.dispUnit = new DropDownButton({ items: items, cssClass: 'e-pv-scale-ratio-dest-unit' }, (destUnitElement as HTMLButtonElement));
        this.dispUnit.select = this.dispUnitSelect.bind(this);
        element.appendChild(destinationContainer);
        const depthLabelText: HTMLElement = createElement('div', { id: elementID + '_depth_label', className: 'e-pv-depth-text' });
        depthLabelText.textContent = this.pdfViewer.localeObj.getConstant('Depth');
        element.appendChild(depthLabelText);
        const depthContainer: HTMLElement = createElement('div', { id: elementID + '_depth_container' });
        element.appendChild(depthContainer);
        const depthInputElement: HTMLElement = this.createInputElement('input', 'e-pv-depth-input', elementID + '_depth_input', depthContainer);
        this.depthTextBox = new NumericTextBox({ value: this.volumeDepth, format: '##', cssClass: 'e-pv-depth-input', min: 1 }, (depthInputElement as HTMLInputElement));
        const depthUnitElement: HTMLElement = this.createInputElement('button', 'e-pv-depth-unit', elementID + '_depth_unit', depthContainer);
        this.depthUnit = new DropDownButton({ items: items, cssClass: 'e-pv-depth-unit' }, (depthUnitElement as HTMLButtonElement));
        this.depthUnit.select = this.depthUnitSelect.bind(this);
        const selectedAnnot: PdfAnnotationBaseModel = this.pdfViewer.selectedItems.annotations[0];
        if (selectedAnnot && selectedAnnot.measureType !== 'Volume') {
            if (this.depthTextBox) {
                this.depthTextBox.enabled = false;
            }
            if (this.depthUnit) {
                this.depthUnit.disabled = true;
            }
        }
        return element;
    }

    private convertUnitSelect(args: MenuEventArgs): void {
        this.convertUnit.content = this.createContent(args.item.text).outerHTML;
    }

    private dispUnitSelect(args: MenuEventArgs): void {
        this.dispUnit.content = this.createContent(args.item.text).outerHTML;
        this.depthUnit.content = this.createContent(args.item.text).outerHTML;
    }

    private depthUnitSelect(args: MenuEventArgs): void {
        this.depthUnit.content = this.createContent(args.item.text).outerHTML;
    }

    private createContent(text: string): HTMLElement {
        const divElement: HTMLElement = createElement('div', { className: 'e-pv-scale-unit-content' });
        divElement.textContent = text;
        return divElement;
    }

    private createInputElement(input: string, className: string, idString: string, parentElement: HTMLElement): HTMLElement {
        const container: HTMLElement = createElement('div', { id: idString + '_container', className: className + '-container' });
        const textBoxInput: HTMLElement = createElement(input, { id: idString });
        if (input === 'input') {
            (textBoxInput as HTMLInputElement).type = 'text';
        }
        container.appendChild(textBoxInput);
        parentElement.appendChild(container);
        return textBoxInput;
    }

    /**
     * @private
     * @returns {void}
     */
    public onOkClicked(): void {
        const unit: CalibrationUnit =  this.getContent(this.convertUnit.content) as CalibrationUnit;
        const displayUnit: CalibrationUnit = this.getContent(this.dispUnit.content) as CalibrationUnit;
        if (isBlazor()) {
            const unitElement: HTMLElement = document.querySelector('#' + this.pdfViewer.element.id + '_src_unit');
            const displayElement: HTMLElement = document.querySelector('#' + this.pdfViewer.element.id + '_dest_unit');
            const sourceTextBox: HTMLInputElement = document.querySelector('#' + this.pdfViewer.element.id + '_ratio_input');
            const destTextBox: HTMLInputElement = document.querySelector('#' + this.pdfViewer.element.id + '_dest_input');
            const depthTextBox: HTMLInputElement = document.querySelector('#' + this.pdfViewer.element.id + '_depth_input');
            if (unitElement && displayElement && sourceTextBox && destTextBox && depthTextBox) {
                this.unit = (unitElement as HTMLInputElement).value as CalibrationUnit;
                this.displayUnit = (displayElement as HTMLInputElement).value as CalibrationUnit;
                this.ratio = parseInt(destTextBox.value, 10) / parseInt(sourceTextBox.value, 10);
                this.volumeDepth = parseInt(depthTextBox.value, 10);
            }
            this.scaleRatioString = parseInt(sourceTextBox.value, 10) + ' ' + this.unit + ' = ' + parseInt(destTextBox.value, 10) + ' ' + this.displayUnit;
            this.updateMeasureValues(this.scaleRatioString, this.displayUnit, this.unit, this.volumeDepth);
        } else if (this.pdfViewer.selectedItems.annotations[0]) {
            for (let i: number = 0; i < this.scaleRatioCollection.length; i++) {
                if (this.scaleRatioCollection[parseInt(i.toString(), 10)].annotName ===
                this.pdfViewer.selectedItems.annotations[0].annotName
                    && this.scaleRatioCollection[parseInt(i.toString(), 10)].displayUnit === this.getContent(this.dispUnit.content) &&
                    this.scaleRatioCollection[parseInt(i.toString(), 10)].unit === this.getContent(this.convertUnit.content) &&
                    this.scaleRatioCollection[parseInt(i.toString(), 10)].destValue === this.destTextBox.value &&
                    this.scaleRatioCollection[parseInt(i.toString(), 10)].srcValue === this.sourceTextBox.value &&
                    this.scaleRatioCollection[parseInt(i.toString(), 10)].volumeDepth === this.depthTextBox.value) {
                    const measureRatioObject: MeasurementScaleRatio = this.scaleRatioCollection[parseInt(i.toString(), 10)];
                    this.updateRatioValues(measureRatioObject.unit, measureRatioObject.displayUnit, measureRatioObject.ratio,
                                           measureRatioObject.volumeDepth, measureRatioObject.srcValue, measureRatioObject.destValue);
                } else if (this.scaleRatioCollection[parseInt(i.toString(), 10)].annotName ===
                this.pdfViewer.selectedItems.annotations[0].annotName) {
                    const measureRatioObject: MeasurementScaleRatio = this.scaleRatioCollection[parseInt(i.toString(), 10)];
                    measureRatioObject.ratio = this.destTextBox.value / this.sourceTextBox.value;
                    measureRatioObject.unit = this.getContent(this.convertUnit.content) as CalibrationUnit;
                    measureRatioObject.displayUnit = this.getContent(this.dispUnit.content) as CalibrationUnit;
                    measureRatioObject.destValue = this.destTextBox.value;
                    measureRatioObject.srcValue = this.sourceTextBox.value;
                    measureRatioObject.volumeDepth = this.depthTextBox.value;
                    measureRatioObject.depthValue = this.depthTextBox.value;
                    measureRatioObject.ratioString = this.sourceTextBox.value + ' ' + measureRatioObject.unit + ' = ' + this.destTextBox.value + ' ' + measureRatioObject.displayUnit;
                    const volumeDepth: number = this.depthTextBox.value;
                    const scaleRatioString: string = this.sourceTextBox.value + ' ' + unit + ' = ' + this.destTextBox.value + ' ' + displayUnit;
                    this.scaleRatioDialog.hide();
                    const originalUnit: CalibrationUnit = this.restoreUnit(this.convertUnit, unit);
                    const originalDisplayUnit: CalibrationUnit = this.restoreUnit(this.dispUnit, displayUnit);
                    this.updateMeasureValues(scaleRatioString, originalDisplayUnit, originalUnit, volumeDepth);
                }
            }
        } else {
            this.measureRatioObject = {
                ratio: this.destTextBox.value / this.sourceTextBox.value,
                unit: unit,
                displayUnit: displayUnit,
                destValue: this.destTextBox.value,
                srcValue: this.sourceTextBox.value,
                volumeDepth: this.depthTextBox.value,
                depthValue: this.depthTextBox.value,
                ratioString: this.sourceTextBox.value + ' ' + unit + ' = ' + this.destTextBox.value + ' ' + displayUnit
            };
            this.scaleRatioAddCollection.push(this.measureRatioObject);
            this.currentScaleRatio = this.measureRatioObject;
            this.updateRatioValues(this.measureRatioObject.unit, this.measureRatioObject.displayUnit, this.measureRatioObject.ratio,
                                   this.measureRatioObject.volumeDepth, this.measureRatioObject.srcValue,
                                   this.measureRatioObject.destValue);
        }
    }

    private updateRatioValues(unit: CalibrationUnit, displayUnit: CalibrationUnit, ratio: number, volumeDepth: number,
                              srcValue: number, destValue: number): void {
        this.unit = unit;
        this.displayUnit = displayUnit;
        this.ratio = destValue / srcValue;
        this.destValue = destValue;
        this.srcValue = srcValue;
        this.volumeDepth = volumeDepth;
        this.depthValue = volumeDepth;
        this.scaleRatioString = srcValue + ' ' + unit + ' = ' + destValue + ' ' + displayUnit;
        this.scaleRatioDialog.hide();
        const originalUnit: CalibrationUnit = this.restoreUnit(this.convertUnit, this.unit);
        const originalDisplayUnit: CalibrationUnit = this.restoreUnit(this.dispUnit, this.displayUnit);
        this.updateMeasureValues(this.scaleRatioString, originalDisplayUnit, originalUnit, this.volumeDepth);
    }

    private restoreUnit(dropdownObject: DropDownButton, currentUnit: CalibrationUnit): CalibrationUnit {
        let calibUnit: CalibrationUnit;
        for (let i: number = 0; i < dropdownObject.items.length; i++) {
            const convertUnitItem: ItemModel = dropdownObject.items[parseInt(i.toString(), 10)];
            if (currentUnit === convertUnitItem.text) {
                calibUnit = (convertUnitItem as IMeasureShapeAnnotation).label;
            }
        }
        return calibUnit;
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.currentAnnotationMode = null;
        this.distanceOpacity = null;
        this.perimeterOpacity = null;
        this.areaOpacity = null;
        this.radiusOpacity = null;
        this.volumeOpacity = null;
        this.distanceFillColor = null;
        this.perimeterFillColor = null;
        this.areaFillColor = null;
        this.radiusFillColor = null;
        this.volumeFillColor = null;
        this.distanceStrokeColor = null;
        this.perimeterStrokeColor = null;
        this.areaStrokeColor = null;
        this.radiusStrokeColor = null;
        this.volumeStrokeColor = null;
        this.distanceThickness = null;
        this.leaderLength = null;
        this.perimeterThickness = null;
        this.areaThickness = null;
        this.radiusThickness = null;
        this.volumeThickness = null;
        this.distanceDashArray = null;
        this.distanceStartHead = null;
        this.distanceEndHead = null;
        this.perimeterDashArray = null;
        this.perimeterStartHead = null;
        this.perimeterEndHead = null;
        this.unit = null;
        this.displayUnit = null;
        this.measureShapeCount = null;
        this.volumeDepth = null;
        this.isAddAnnotationProgramatically = null;
        this.ratio = null;
        this.srcValue = null;
        this.destValue = null;
        this.scaleRatioString = null;
        this.scaleRatioDialog = null;
        this.sourceTextBox = null;
        this.convertUnit = null;
        this.destTextBox = null;
        this.dispUnit = null;
        this.depthTextBox = null;
        this.depthUnit = null;
        this.scaleRatioCollection = null;
        this.scaleRatioAddCollection = null;
    }

    /**
     * @param {string} ratio - It describes about the ratio
     * @param {CalibrationUnit} displayUnit - It describes about the display unit
     * @param {CalibrationUnit} conversionUnit - It describes about the conversion unit
     * @param {number} depth - It describes about the depth
     * @private
     * @returns {void}
     */
    public updateMeasureValues(ratio: string, displayUnit: CalibrationUnit, conversionUnit: CalibrationUnit, depth: number): void {
        this.scaleRatioString = ratio;
        this.displayUnit = displayUnit;
        this.unit = conversionUnit;
        this.volumeDepth = depth;
        for (let i: number = 0; i < this.pdfViewerBase.pageCount; i++) {
            let pageAnnotations: IMeasureShapeAnnotation[] = this.getAnnotations(i, null);
            if (pageAnnotations) {
                for (let j: number = 0; j < pageAnnotations.length; j++) {
                    pageAnnotations = this.getAnnotations(i, null);
                    if (this.pdfViewer.selectedItems.annotations[0] && this.pdfViewer.selectedItems.annotations[0].id) {
                        const measureObject: IMeasureShapeAnnotation = pageAnnotations[parseInt(j.toString(), 10)];
                        const matchedRatio: MeasurementScaleRatio = this.scaleRatioCollection.find(
                            (item: MeasurementScaleRatio) => item.annotName === measureObject.annotName);
                        if (pageAnnotations[parseInt(j.toString(), 10)].annotName ===
                            this.pdfViewer.selectedItems.annotations[0].annotName) {
                            if (!measureObject.annotationSettings.isLock && matchedRatio) {
                                measureObject.calibrate.ratio = matchedRatio.ratioString;
                                measureObject.calibrate.x[0].unit = matchedRatio.displayUnit;
                                measureObject.calibrate.distance[0].unit = matchedRatio.displayUnit;
                                measureObject.calibrate.area[0].unit = matchedRatio.displayUnit;
                                measureObject.calibrate.x[0].conversionFactor = this.getFactor(conversionUnit);
                                if (measureObject.indent === 'PolygonVolume') {
                                    measureObject.calibrate.depth = matchedRatio.volumeDepth;
                                }
                                pageAnnotations[parseInt(j.toString(), 10)] = measureObject;
                                if (pageAnnotations[parseInt(j.toString(), 10)].status !== 'NewlyAdded') {
                                    pageAnnotations[parseInt(j.toString(), 10)].status = AnnotationStatus.ExistingModified;
                                }
                                this.manageAnnotations(pageAnnotations, i);
                                this.pdfViewer.annotation.isSkipLastAction = true;
                                this.pdfViewer.annotation.updateCalibrateValues(this.getAnnotationBaseModel(measureObject.id));
                            }
                        }
                    }
                }
            }
            this.pdfViewer.annotation.renderAnnotations(i, null, null, null, null, false);
        }
    }

    private getAnnotationBaseModel(id: string): PdfAnnotationBaseModel {
        let annotationBase: PdfAnnotationBaseModel = null;
        for (let i: number = 0; i < this.pdfViewer.annotationObjects.length; i++) {
            if (id === this.pdfViewer.annotationObjects[parseInt(i.toString(), 10)].id) {
                annotationBase = this.pdfViewer.annotationObjects[parseInt(i.toString(), 10)];
                break;
            }
        }
        return annotationBase;
    }

    private getContent(unit: string): string {
        return unit.split('</div>')[0].split('">')[1];
    }

    /**
     * @param value
     * @param {PdfAnnotationBaseModel | IMeasureShapeAnnotation} currentAnnot
     * @private
     */

    public setConversion(value: number, currentAnnot: PdfAnnotationBaseModel | IMeasureShapeAnnotation): string {
        let values: ICurrentValues;
        if (currentAnnot) {
            let pageIndex: number = (currentAnnot as PdfAnnotationBaseModel).pageIndex;
            if (currentAnnot.id === 'diagram_helper') {
                pageIndex = (currentAnnot as PdfAnnotationBaseModel).pageIndex ? (currentAnnot as PdfAnnotationBaseModel).pageIndex :
                    this.pdfViewerBase.activeElements.activePageID;
                currentAnnot = this.getCurrentObject(pageIndex, null, currentAnnot.annotName);
            }
            if (currentAnnot) {
                values = this.getCurrentValues(currentAnnot.id, pageIndex);
            } else {
                values = this.getCurrentValues();
            }
        } else {
            values = this.getCurrentValues();
        }
        const scaledValue: number = value * values.ratio;
        return this.convertPointToUnits(values.factor, scaledValue, values.unit);
    }

    private onCancelClicked(): void {
        this.scaleRatioDialog.hide();
    }

    /**
    /**
     * @param {string} property - It describes about the property
     * @param {number} pageNumber - It describes about the page number
     * @param {PdfAnnotationBaseModel} annotationBase - It describes about the annotation base
     * @param {boolean} isNewlyAdded - It describes about whether the isNewlyAdded is true or not
     * @private
     * @returns {IMeasureShapeAnnotation} - IMeasureShapeAnnotation
     */
    public modifyInCollection(property: string, pageNumber: number,
                              annotationBase: PdfAnnotationBaseModel, isNewlyAdded?: boolean): IMeasureShapeAnnotation {
        const formFieldType: string = annotationBase.formFieldAnnotationType;
        if (!isNullOrUndefined(formFieldType) && formFieldType !== ''){
            this.pdfViewer.annotationModule.isFormFieldShape = true;
        }
        else{
            this.pdfViewer.annotationModule.isFormFieldShape = false;
        }
        let currentAnnotObject: IMeasureShapeAnnotation = null;
        let isEdited: boolean = false;
        const pageAnnotations: IMeasureShapeAnnotation[] = this.getAnnotations(pageNumber, null);
        if (pageAnnotations != null && annotationBase) {
            for (let i: number = 0; i < pageAnnotations.length; i++) {
                if (annotationBase.id === pageAnnotations[parseInt(i.toString(), 10)].id) {
                    if (property === 'bounds') {
                        this.pdfViewerBase.isBounds =
                        this.pdfViewerBase.boundsCalculation(pageAnnotations[parseInt(i.toString(), 10)].bounds,
                                                             annotationBase.wrapper.bounds);
                        if (this.pdfViewerBase.isBounds) {
                            this.pdfViewer.annotationModule.stickyNotesAnnotationModule.updateAnnotationModifiedDate(annotationBase, true);
                            if (pageAnnotations[parseInt(i.toString(), 10)].shapeAnnotationType === 'Line' || pageAnnotations[parseInt(i.toString(), 10)].shapeAnnotationType === 'Polyline') {
                                pageAnnotations[parseInt(i.toString(), 10)].vertexPoints = annotationBase.vertexPoints;
                                pageAnnotations[parseInt(i.toString(), 10)].bounds =
                                {
                                    left: annotationBase.wrapper.bounds.x, top: annotationBase.wrapper.bounds.y,
                                    width: annotationBase.wrapper.bounds.width, height: annotationBase.wrapper.bounds.height,
                                    right: annotationBase.wrapper.bounds.right, bottom: annotationBase.wrapper.bounds.bottom
                                };
                            } else if (pageAnnotations[parseInt(i.toString(), 10)].shapeAnnotationType === 'Polygon') {
                                pageAnnotations[parseInt(i.toString(), 10)].vertexPoints = annotationBase.vertexPoints;
                                pageAnnotations[parseInt(i.toString(), 10)].bounds =
                                {
                                    left: annotationBase.wrapper.bounds.x, top: annotationBase.wrapper.bounds.y,
                                    width: annotationBase.wrapper.bounds.width,
                                    height: annotationBase.wrapper.bounds.height, right: annotationBase.wrapper.bounds.right,
                                    bottom: annotationBase.wrapper.bounds.bottom
                                };
                            } else {
                                pageAnnotations[parseInt(i.toString(), 10)].bounds =
                                {
                                    left: annotationBase.bounds.x, top: annotationBase.bounds.y, width: annotationBase.bounds.width,
                                    height: annotationBase.bounds.height, right: annotationBase.bounds.right,
                                    bottom: annotationBase.bounds.bottom
                                };
                            }
                        }
                        if (pageAnnotations[parseInt(i.toString(), 10)].enableShapeLabel === true && annotationBase.wrapper) {
                            pageAnnotations[parseInt(i.toString(), 10)].labelBounds =
                             this.pdfViewer.annotationModule.inputElementModule.calculateLabelBounds(annotationBase.wrapper.bounds);
                        }
                        if (annotationBase.hasPdfAppearance) {
                            pageAnnotations[parseInt(i.toString(), 10)].hasPdfAppearance = annotationBase.hasPdfAppearance;
                            pageAnnotations[parseInt(i.toString(), 10)].isAppearanceStale = annotationBase.isAppearanceStale;
                            pageAnnotations[parseInt(i.toString(), 10)].templateAppearanceImage = annotationBase.templateAppearanceImage;
                            pageAnnotations[parseInt(i.toString(), 10)].templateAppearanceId = annotationBase.templateAppearanceId;
                        }
                    } else if (property === 'fill') {
                        if (annotationBase.measureType === 'Perimeter' || annotationBase.shapeAnnotationType === 'Polyline') {
                            pageAnnotations[i as number].fillColor = annotationBase.fillColor;
                            if (this.pdfViewer.enableShapeLabel) {
                                pageAnnotations[i as number].labelFillColor = annotationBase.fillColor;
                            }
                        } else {
                            pageAnnotations[parseInt(i.toString(), 10)].fillColor = annotationBase.wrapper.children[0].style.fill;
                            if (this.pdfViewer.enableShapeLabel) {
                                pageAnnotations[parseInt(i.toString(), 10)].labelFillColor = annotationBase.wrapper.children[0].style.fill;
                            }
                        }
                    } else if (property === 'stroke') {
                        pageAnnotations[parseInt(i.toString(), 10)].strokeColor = annotationBase.wrapper.children[0].style.strokeColor;
                    } else if (property === 'opacity') {
                        pageAnnotations[parseInt(i.toString(), 10)].opacity = annotationBase.wrapper.children[0].style.opacity;
                    } else if (property === 'thickness') {
                        pageAnnotations[parseInt(i.toString(), 10)].thickness = annotationBase.wrapper.children[0].style.strokeWidth;
                    } else if (property === 'dashArray') {
                        pageAnnotations[parseInt(i.toString(), 10)].borderDashArray = annotationBase.borderDashArray as number[];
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
                    } else if (property === 'leaderLength') {
                        pageAnnotations[parseInt(i.toString(), 10)].leaderLength = annotationBase.leaderHeight;
                    } else if (property === 'notes') {
                        pageAnnotations[parseInt(i.toString(), 10)].note = annotationBase.notes;
                        if (pageAnnotations[parseInt(i.toString(), 10)].enableShapeLabel === true) {
                            isEdited = true;
                            pageAnnotations[parseInt(i.toString(), 10)].labelContent = annotationBase.notes;
                        }
                    } else if (property === 'delete') {
                        currentAnnotObject = pageAnnotations.splice(i, 1)[0];
                        // Preserve the position in annotation module map for re-insertion during collaborative modify
                        if (currentAnnotObject && currentAnnotObject.annotName && this.pdfViewer.annotation.isModifyAction) {
                            this.pdfViewer.annotation.storedAnnotationIndexes.set(currentAnnotObject.annotName, i);
                        }
                        break;
                    } else if (property === 'labelContent') {
                        isEdited = true;
                        pageAnnotations[parseInt(i.toString(), 10)].note = annotationBase.labelContent;
                        pageAnnotations[parseInt(i.toString(), 10)].labelContent = annotationBase.labelContent;
                        break;
                    } else if (property === 'fontColor') {
                        pageAnnotations[parseInt(i.toString(), 10)].fontColor = annotationBase.fontColor;
                    } else if (property === 'fontSize') {
                        pageAnnotations[parseInt(i.toString(), 10)].fontSize = annotationBase.fontSize;
                    }
                    if (property === 'fill' || property === 'stroke' || property === 'opacity' || property === 'thickness' || property === 'dashArray' || property === 'borderStyle' || property === 'cloudIntensity' || property === 'startArrow' || property === 'endArrow' || property === 'leaderLength' || property === 'labelContent' || property === 'fontColor' || property === 'fontSize') {
                        this.pdfViewer.annotationModule.invalidateAppearanceImage(annotationBase);
                        this.pdfViewer.annotationModule.invalidateAppearanceImage(pageAnnotations[parseInt(i.toString(), 10)]);
                        this.pdfViewer.drawing.refreshCanvasDiagramLayer(null, pageNumber);
                        const drawingObject: PdfAnnotationBaseModel = this.pdfViewer.nameTable[annotationBase.id];
                        if (drawingObject) {
                            drawingObject.isAppearanceStale = true;
                            drawingObject.templateAppearanceImage = null;
                        }
                    }

                    if (this.pdfViewerBase.isBounds) {
                        pageAnnotations[parseInt(i.toString(), 10)].modifiedDate =
                            this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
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
        if (!isNewlyAdded && isEdited) {
            this.pdfViewerBase.updateDocumentEditedProperty(true);
        }
        return currentAnnotObject;
    }

    /**
     * @param {number} pageNumber -It describes about the page number
     * @param {IMeasureShapeAnnotation} annotationBase - It describes about the annotation base
     * @private
     * @returns {void}
     */
    public addInCollection(pageNumber: number, annotationBase: IMeasureShapeAnnotation): void {
        const pageAnnotations: IMeasureShapeAnnotation[] = this.getAnnotations(pageNumber, null);
        if (pageAnnotations) {
            pageAnnotations.push(annotationBase);
        }
        this.manageAnnotations(pageAnnotations, pageNumber);
    }

    private manageAnnotations(pageAnnotations: IMeasureShapeAnnotation[], pageNumber: number): void {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_shape_measure');
        if (storeObject) {
            this.pdfViewer.annotationsCollection.delete(this.pdfViewerBase.documentId + '_annotations_shape_measure');
            const index: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageNumber);
            if (index != null && storeObject[parseInt(index.toString(), 10)]) {
                storeObject[parseInt(index.toString(), 10)].annotations = pageAnnotations;
            }
            this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_shape_measure', storeObject);
        }
    }

    private getAnnotations(pageIndex: number, shapeAnnotations: IMeasureShapeAnnotation[]): IMeasureShapeAnnotation[] {
        let annotationCollection: IMeasureShapeAnnotation[];
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_shape_measure');
        if (storeObject) {
            const index: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageIndex);
            if (index != null && storeObject[parseInt(index.toString(), 10)]) {
                annotationCollection = storeObject[parseInt(index.toString(), 10)].annotations as IMeasureShapeAnnotation[];
            } else {
                annotationCollection = shapeAnnotations;
            }
        } else {
            annotationCollection = shapeAnnotations;
        }
        return annotationCollection;
    }

    private getCurrentObject(pageNumber: number, id: string, annotName?: string): IMeasureShapeAnnotation {
        let currentAnnotObject: IMeasureShapeAnnotation = null;
        const pageAnnotations: IMeasureShapeAnnotation[] = this.getAnnotations(pageNumber, null);
        if (pageAnnotations != null) {
            for (let i: number = 0; i < pageAnnotations.length; i++) {
                if (id) {
                    if (id === pageAnnotations[parseInt(i.toString(), 10)].id) {
                        currentAnnotObject = pageAnnotations[parseInt(i.toString(), 10)];
                        break;
                    }
                } else if (annotName) {
                    if (annotName === pageAnnotations[parseInt(i.toString(), 10)].annotName) {
                        currentAnnotObject = pageAnnotations[parseInt(i.toString(), 10)];
                        break;
                    }
                }
            }
        }
        return currentAnnotObject;
    }

    private getCurrentValues(id?: string, pageNumber?: number): ICurrentValues {
        let ratio: number;
        let unit: CalibrationUnit;
        let factor: number;
        let depth: number;
        if (id && !isNaN(pageNumber)) {
            const currentAnnotObject: IMeasureShapeAnnotation = this.getCurrentObject(pageNumber, id);
            if (currentAnnotObject) {
                ratio = this.getCurrentRatio(currentAnnotObject.calibrate.ratio as string);
                unit = currentAnnotObject.calibrate.x[0].unit as CalibrationUnit;
                factor = currentAnnotObject.calibrate.x[0].conversionFactor;
                depth = currentAnnotObject.calibrate.depth;
            } else {
                ratio = this.ratio;
                unit = this.displayUnit;
                factor = this.getFactor(this.unit);
                depth = this.volumeDepth;
            }
        } else {
            ratio = this.ratio;
            unit = this.displayUnit;
            factor = this.getFactor(this.unit);
            depth = this.volumeDepth;
        }
        return { ratio: ratio, unit: unit, factor: factor, depth: depth };
    }

    private getCurrentRatio(ratioString: string): number {
        const stringArray: string[] = ratioString.split(' ');
        if (stringArray[3] === '=') {
            return parseFloat(stringArray[4]) / parseFloat(stringArray[0]);
        } else {
            return parseFloat(stringArray[3]) / parseFloat(stringArray[0]);
        }
    }

    /**
     * @param {PointModel} points - It describes about the points
     * @param {string} id - It describes about the id
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {string} - string
     */
    public calculateArea(points: PointModel[], id?: string, pageNumber?: number): string {
        const values: ICurrentValues = this.getCurrentValues(id, pageNumber);
        const area: number = this.getArea(points, values.factor, values.unit) * values.ratio;
        if (values.unit === 'ft_in') {
            let calculateValue: number | string | string[] = Math.round(area * 100) / 100;
            if (calculateValue >= 12) {
                calculateValue = (Math.round(calculateValue / 12 * 100) / 100).toString();
                calculateValue =  calculateValue.split('.');
                if (calculateValue[1]) {
                    let inchValue: number | string = 0;
                    if (calculateValue[1].charAt(1)) {
                        inchValue = parseInt(calculateValue[1].charAt(0), 10) + '.' + parseInt(calculateValue[1].charAt(1), 10);
                        inchValue = Math.round(Number(inchValue));
                    } else {
                        inchValue = calculateValue[1];
                    }
                    if (!inchValue) {
                        return (calculateValue[0] + ' ' + this.pdfViewer.localeObj.getConstant('sq') + ' ' + this.pdfViewer.localeObj.getConstant('ft'));
                    } else {
                        return (calculateValue[0] + ' ' + this.pdfViewer.localeObj.getConstant('sq') + ' ' + this.pdfViewer.localeObj.getConstant('ft') + ' ' + inchValue + ' ' + this.pdfViewer.localeObj.getConstant('in'));
                    }
                } else {
                    return(calculateValue[0] + ' ' + this.pdfViewer.localeObj.getConstant('sq') + ' ' + this.pdfViewer.localeObj.getConstant('ft'));
                }
            } else {
                return (Math.round(area * 100) / 100) + ' ' + this.pdfViewer.localeObj.getConstant('sq') + ' ' + this.pdfViewer.localeObj.getConstant('in');
            }
        }
        if (values.unit === 'm') {
            return ((area * 100) / 100) + ' ' + this.pdfViewer.localeObj.getConstant('sq') + ' ' + this.pdfViewer.localeObj.getConstant(values.unit);
        }
        return (Math.round(area * 100) / 100) + ' ' + this.pdfViewer.localeObj.getConstant('sq') + ' ' + this.pdfViewer.localeObj.getConstant(values.unit);
    }

    private getArea(points: PointModel[], factor: number, unit: string): number {
        let area: number = 0;
        let j: number = points.length - 1;
        for (let i: number = 0; i < points.length; i++) {
            area += (points[parseInt(j.toString(), 10)].x * this.pixelToPointFactor *
             factor + points[parseInt(i.toString(), 10)].x * this.pixelToPointFactor * factor) *
              (points[parseInt(j.toString(), 10)].y * this.pixelToPointFactor * factor - points[parseInt(i.toString(), 10)].y *
               this.pixelToPointFactor * factor);
            j = i;
        }
        if (unit === 'ft_in') {
            return (Math.abs((area) * 2.0));
        } else {
            return (Math.abs((area) / 2.0));
        }
    }

    /**
     * @param {PointModel} points - It describes about the points
     * @param {string} id - It describes about the id
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {string} - string
     */
    public calculateVolume(points: PointModel[], id?: string, pageNumber?: number): string {
        const values: ICurrentValues = this.getCurrentValues(id, pageNumber);
        const depth: number = values.depth ? values.depth : this.volumeDepth;
        const area: number = this.getArea(points, values.factor, values.unit);
        const volume: number = area * ((depth * this.convertUnitToPoint(values.unit)) * values.factor) * values.ratio;
        if (values.unit === 'ft_in') {
            let calculateValue: number | string | string[] = Math.round(volume * 100) / 100;
            if (calculateValue >= 12) {
                calculateValue = (Math.round(calculateValue / 12 * 100) / 100).toString();
                calculateValue = calculateValue.split('.');
                if (calculateValue[1]) {
                    let inchValue: number | string = 0;
                    if (calculateValue[1].charAt(1)) {
                        inchValue = parseInt(calculateValue[1].charAt(0), 10) + '.' + parseInt(calculateValue[1].charAt(1), 10);
                        inchValue = Math.round(Number(inchValue));
                    } else {
                        inchValue = calculateValue[1];
                    }
                    if (!inchValue) {
                        return (calculateValue[0] + ' ' + this.pdfViewer.localeObj.getConstant('cu') + ' ' + this.pdfViewer.localeObj.getConstant('ft'));
                    } else {
                        return (calculateValue[0] + ' ' + this.pdfViewer.localeObj.getConstant('cu') + ' ' + this.pdfViewer.localeObj.getConstant('ft') + ' ' + inchValue + ' ' + this.pdfViewer.localeObj.getConstant('in'));
                    }
                } else {
                    return(calculateValue[0] + ' ' + this.pdfViewer.localeObj.getConstant('cu') + ' ' + this.pdfViewer.localeObj.getConstant('ft'));
                }
            } else {
                return (Math.round(volume * 100) / 100) + ' ' + this.pdfViewer.localeObj.getConstant('cu') + ' ' + this.pdfViewer.localeObj.getConstant('in');
            }
        }
        return (Math.round(volume * 100) / 100) + ' ' + this.pdfViewer.localeObj.getConstant('cu') + ' ' + this.pdfViewer.localeObj.getConstant(values.unit);
    }

    /**
     * @param {PdfAnnotationBaseModel} pdfAnnotationBase - It describes about the pdf annotation base
     * @private
     * @returns {string} - string
     */
    public calculatePerimeter(pdfAnnotationBase: PdfAnnotationBaseModel): string {
        const perimeter: number = Point.getLengthFromListOfPoints(pdfAnnotationBase.vertexPoints);
        return this.setConversion(perimeter * this.pixelToPointFactor, pdfAnnotationBase);
    }

    private getFactor(unit: CalibrationUnit): number {
        let factor: number;
        switch (unit) {
        case 'in':
            factor = (1 / 72);
            break;
        case 'cm':
            factor = (1 / 28.346);
            break;
        case 'mm':
            factor = (1 / 2.835);
            break;
        case 'pt':
            factor = 1;
            break;
        case 'p':
            factor = 1 / 12;
            break;
        case 'ft':
            factor = 1 / 864;
            break;
        case 'ft_in':
            factor = 1 / 72;
            break;
        case 'm':
            factor = (1 / 2834.64567);
            break;
        }
        return factor;
    }

    private convertPointToUnits(factor: number, value: number, unit: CalibrationUnit): string {
        let convertedValue: string;
        if (unit === 'ft_in') {
            let calculateValue: number | string | string[] = Math.round((value * factor) * 100) / 100;
            if (calculateValue >= 12) {
                calculateValue = (Math.round(calculateValue / 12 * 100) / 100).toString();
                calculateValue = calculateValue.split('.');
                if (calculateValue[1]) {
                    let inchValue: number | string = 0;
                    if (calculateValue[1].charAt(1)) {
                        inchValue = parseInt(calculateValue[1].charAt(0), 10) + '.' + parseInt(calculateValue[1].charAt(1), 10);
                        inchValue = Math.round(Number(inchValue));
                    } else {
                        inchValue = calculateValue[1];
                    }
                    if (!inchValue) {
                        convertedValue = calculateValue[0] + ' ' + this.pdfViewer.localeObj.getConstant('ft');
                    } else {
                        convertedValue = calculateValue[0] + ' ' + this.pdfViewer.localeObj.getConstant('ft') + ' ' + inchValue + ' ' + this.pdfViewer.localeObj.getConstant('in');
                    }
                } else {
                    convertedValue = calculateValue[0] + ' ' + this.pdfViewer.localeObj.getConstant('ft');
                }
            } else {
                convertedValue = Math.round((value * factor) * 100) / 100 + ' ' + this.pdfViewer.localeObj.getConstant('in');
            }
        } else {
            convertedValue = Math.round((value * factor) * 100) / 100 + ' ' + this.pdfViewer.localeObj.getConstant(unit);
        }
        return convertedValue;
    }

    private convertUnitToPoint(unit: string): number {
        let factor: number;
        switch (unit) {
        case 'in':
            factor = 72;
            break;
        case 'cm':
            factor = 28.346;
            break;
        case 'mm':
            factor = 2.835;
            break;
        case 'pt':
            factor = 1;
            break;
        case 'p':
            factor = 12;
            break;
        case 'ft':
            factor = 864;
            break;
        case 'ft_in':
            factor = 72;
            break;
        case 'm':
            factor = 2834.64567;
            break;
        }
        return factor;
    }

    private getStringifiedMeasure(measure: IMeasure): string {
        if (!isNullOrUndefined(measure)) {
            setSerializedMember(measure, 'angle', JSON.stringify(measure.angle));
            setSerializedMember(measure, 'area', JSON.stringify(measure.area));
            setSerializedMember(measure, 'distance', JSON.stringify(measure.distance));
            setSerializedMember(measure, 'volume', JSON.stringify(measure.volume));
        }
        return JSON.stringify(measure);
    }

    private getRgbCode(colorString: string): Object {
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
        const a: number = parseInt(stringArray[3], 10);
        return { r: r, g: g, b: b, a: a };
    }

    /**
     * @param {MeasureShapeAnnotationBase} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {void} - void
     */
    public saveImportedMeasureAnnotations(annotation: MeasureShapeAnnotationBase, pageNumber: number): void {
        let annotationObject: IMeasureShapeAnnotation = null;
        let vertexPoints: IPoint[] = null;
        if (annotation.VertexPoints) {
            vertexPoints = [];
            for (let j: number = 0; j < annotation.VertexPoints.length; j++) {
                const point: IPoint = { x: annotation.VertexPoints[parseInt(j.toString(), 10)].X,
                    y: annotation.VertexPoints[parseInt(j.toString(), 10)].Y };
                vertexPoints.push(point);
            }
        }
        const measureObject: IMeasure = {
            ratio: annotation.Calibrate.Ratio, x: this.getNumberFormatArray(annotation.Calibrate.X),
            distance: this.getNumberFormatArray(annotation.Calibrate.Distance),
            area: this.getNumberFormatArray(annotation.Calibrate.Area),
            angle: this.getNumberFormatArray(annotation.Calibrate.Angle),
            volume: this.getNumberFormatArray(annotation.Calibrate.Volume),
            targetUnitConversion: annotation.Calibrate.TargetUnitConversion
        };
        if (annotation.Calibrate.Depth) {
            measureObject.depth = annotation.Calibrate.Depth;
        }
        if (annotation.Bounds && annotation.EnableShapeLabel === true) {
            annotation.LabelBounds =
             this.pdfViewer.annotationModule.inputElementModule.
                 calculateLabelBoundsFromLoadedDocument(annotation.Bounds);
            annotation.LabelBorderColor = annotation.LabelBorderColor ? annotation.LabelBorderColor : annotation.StrokeColor;
            annotation.FontColor = annotation.FontColor ? annotation.FontColor : annotation.StrokeColor;
            annotation.LabelFillColor = annotation.LabelFillColor ? annotation.LabelFillColor : annotation.FillColor;
            annotation.FontSize = annotation.FontSize ? annotation.FontSize : 16;
            annotation.LabelSettings = annotation.LabelSettings ? annotation.LabelSettings : this.pdfViewer.shapeLabelSettings;
        }
        (annotation).allowedInteractions = annotation.AllowedInteractions ?
            annotation.AllowedInteractions as AllowedInteraction[] :
            this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation as
                PdfAnnotationBaseModel) as AllowedInteraction[];
        annotation.AnnotationSettings = annotation.AnnotationSettings ?
            annotation.AnnotationSettings : this.pdfViewer.annotationModule.updateAnnotationSettings(annotation);
        annotation.Author = this.pdfViewer.annotationModule.updateAnnotationAuthor('measure', annotation.Subject, annotation);
        annotationObject = {
            id: 'measure', shapeAnnotationType: annotation.ShapeAnnotationType, author: annotation.Author, allowedInteractions: (annotation).allowedInteractions, modifiedDate: annotation.ModifiedDate, subject: annotation.Subject,
            note: annotation.Note, strokeColor: annotation.StrokeColor, fillColor: annotation.FillColor,
            opacity: annotation.Opacity, thickness: annotation.Thickness, rectangleDifference: annotation.RectangleDifference,
            borderStyle: annotation.BorderStyle, borderDashArray: annotation.BorderDashArray as number[],
            rotateAngle: annotation.RotateAngle, isCloudShape: annotation.IsCloudShape,
            cloudIntensity: annotation.CloudIntensity, vertexPoints: vertexPoints,
            lineHeadStart: annotation.LineHeadStart, lineHeadEnd: annotation.LineHeadEnd, isLocked: annotation.IsLocked,
            bounds: { left: annotation.Bounds.X, top: annotation.Bounds.Y, width: annotation.Bounds.Width,
                height: annotation.Bounds.Height, right: annotation.Bounds.Right, bottom: annotation.Bounds.Bottom },
            caption: annotation.Caption, captionPosition: annotation.CaptionPosition, calibrate: measureObject,
            leaderLength: annotation.LeaderLength, leaderLineExtension: annotation.LeaderLineExtension,
            leaderLineOffset: annotation.LeaderLineOffset, indent: annotation.Indent, annotName: annotation.AnnotName,
            comments: this.pdfViewer.annotationModule.getAnnotationComments(
                annotation.Comments, annotation, annotation.Author),
            review: {state: annotation.State, stateModel: annotation.StateModel, modifiedDate: annotation.ModifiedDate,
                author: annotation.Author},
            labelContent: annotation.LabelContent, enableShapeLabel: annotation.EnableShapeLabel, labelFillColor: annotation.LabelFillColor,
            labelBorderColor: annotation.LabelBorderColor, fontColor: annotation.FontColor, fontSize: annotation.FontSize,
            labelBounds: annotation.LabelBounds as IRectangle, annotationSelectorSettings: this.getSettings(annotation),
            labelSettings: annotation.LabelSettings, annotationSettings: annotation.AnnotationSettings,
            customData: this.pdfViewer.annotation.getCustomData(annotation), isPrint: annotation.IsPrint,
            isCommentLock: annotation.IsCommentLock, isAnnotationRotated: false,
            status: annotation.status,
            annotationIndex: annotation.AnnotationIndex,
            layer: annotation.Layer
        };
        this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_shape_measure');
    }

    /**
     * @param {MeasureShapeAnnotationBase} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number value
     * @private
     * @returns {IMeasureShapeAnnotation} - IMeasureShapeAnnotation
     */
    public updateMeasureAnnotationCollections(annotation: MeasureShapeAnnotationBase, pageNumber: number): IMeasureShapeAnnotation {
        let annotationObject: IMeasureShapeAnnotation = null;
        let vertexPoints: IPoint[] = null;
        if (annotation.VertexPoints) {
            vertexPoints = [];
            for (let j: number = 0; j < annotation.VertexPoints.length; j++) {
                const point: IPoint = { x: annotation.VertexPoints[parseInt(j.toString(), 10)].X,
                    y: annotation.VertexPoints[parseInt(j.toString(), 10)].Y };
                vertexPoints.push(point);
            }
        }
        const measureObject: IMeasure = {
            ratio: annotation.Calibrate.Ratio, x: this.getNumberFormatArray(annotation.Calibrate.X),
            distance: this.getNumberFormatArray(annotation.Calibrate.Distance),
            area: this.getNumberFormatArray(annotation.Calibrate.Area),
            angle: this.getNumberFormatArray(annotation.Calibrate.Angle), volume: this.getNumberFormatArray(annotation.Calibrate.Volume),
            targetUnitConversion: annotation.Calibrate.TargetUnitConversion
        };
        if (annotation.Calibrate.Depth) {
            measureObject.depth = annotation.Calibrate.Depth;
        }
        if (annotation.Bounds && annotation.EnableShapeLabel === true) {
            annotation.LabelBounds =
             this.pdfViewer.annotationModule.inputElementModule.
                 calculateLabelBoundsFromLoadedDocument(annotation.Bounds);
            annotation.LabelBorderColor = annotation.LabelBorderColor ? annotation.LabelBorderColor : annotation.StrokeColor;
            annotation.FontColor = annotation.FontColor ? annotation.FontColor : annotation.StrokeColor;
            annotation.LabelFillColor = annotation.LabelFillColor ? annotation.LabelFillColor : annotation.FillColor;
            annotation.FontSize = annotation.FontSize ? annotation.FontSize : 16;
            const settings: IShapeLabelSettingsView = this.pdfViewer.shapeLabelSettings as IShapeLabelSettingsView;
            const labelSettings: ILabelSettings =
             { borderColor: annotation.StrokeColor, fillColor: annotation.FillColor, fontColor: annotation.FontColor,
                 fontSize: annotation.FontSize, labelContent: annotation.LabelContent, labelHeight: settings.labelHeight,
                 labelWidth: settings.labelWidth, opacity: annotation.Opacity
             };
            annotation.LabelSettings = annotation.LabelSettings ? annotation.LabelSettings : labelSettings;
        }
        (annotation).allowedInteractions = annotation.AllowedInteractions ?
            annotation.AllowedInteractions as AllowedInteraction[] :
            this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation as
                PdfAnnotationBaseModel) as AllowedInteraction[];
        if (!annotation.AnnotationSelectorSettings) {
            // `annotationSelectorSettingLoad` updates the viewer's selector settings and returns nothing,
            // so a missing value stays unset.
            this.pdfViewerBase.annotationSelectorSettingLoad(annotation);
            annotation.AnnotationSelectorSettings = undefined;
        }
        annotation.AnnotationSettings = annotation.AnnotationSettings ?
            annotation.AnnotationSettings : { minWidth: 0, minHeight: 0,
                // eslint-disable-next-line security/detect-object-injection
                maxHeight: this.pdfViewerBase.pageSize[pageNumber].height,
                // eslint-disable-next-line security/detect-object-injection
                maxWidth: this.pdfViewerBase.pageSize[pageNumber].width, isPrint: true, isLock: false };
        if (annotation.IsLocked) {
            annotation.AnnotationSettings.isLock = annotation.IsLocked;
        }
        annotationObject = {
            id: 'measure', shapeAnnotationType: annotation.ShapeAnnotationType, annotationIndex: annotation.AnnotationIndex,
            author: annotation.Author, allowedInteractions: (annotation).allowedInteractions,
            modifiedDate: annotation.ModifiedDate, subject: annotation.Subject,
            note: annotation.Note, strokeColor: annotation.StrokeColor, fillColor: annotation.FillColor,
            opacity: annotation.Opacity, thickness: annotation.Thickness, rectangleDifference: annotation.RectangleDifference,
            borderStyle: annotation.BorderStyle, borderDashArray: annotation.BorderDashArray,
            rotateAngle: annotation.RotateAngle, isCloudShape: annotation.IsCloudShape,
            cloudIntensity: annotation.CloudIntensity, vertexPoints: vertexPoints, lineHeadStart: annotation.LineHeadStart,
            lineHeadEnd: annotation.LineHeadEnd, isLocked: annotation.IsLocked,
            bounds: { left: annotation.Bounds.X, top: annotation.Bounds.Y, width: annotation.Bounds.Width,
                height: annotation.Bounds.Height, right: annotation.Bounds.Right, bottom: annotation.Bounds.Bottom },
            caption: annotation.Caption, captionPosition: annotation.CaptionPosition, calibrate: measureObject,
            leaderLength: annotation.LeaderLength, leaderLineExtension: annotation.LeaderLineExtension,
            leaderLineOffset: annotation.LeaderLineOffset, indent: annotation.Indent, annotationId: annotation.AnnotName,
            comments: this.pdfViewer.annotationModule.getAnnotationComments(
                annotation.Comments, annotation, annotation.Author),
            review: {state: annotation.State, stateModel: annotation.StateModel, modifiedDate: annotation.ModifiedDate,
                author: annotation.Author},
            labelContent: annotation.LabelContent, enableShapeLabel: annotation.EnableShapeLabel, labelFillColor: annotation.LabelFillColor,
            labelBorderColor: annotation.LabelBorderColor, fontColor: annotation.FontColor, fontSize: annotation.FontSize,
            labelBounds: annotation.LabelBounds, pageNumber: pageNumber, annotationSelectorSettings: annotation.AnnotationSelectorSettings,
            labelSettings: (annotation).labelSettings,
            annotationSettings: annotation.AnnotationSettings,
            customData: this.pdfViewer.annotation.getCustomData(annotation), isPrint: annotation.IsPrint,
            isCommentLock: annotation.IsCommentLock
        } as IMeasureShapeAnnotation;
        return annotationObject;
    }

    /**
     * This method used to add annotations with using program.
     *
     * @param {AnnotationType} annotationType - It describes the annotation type
     * @param {DistanceSettings} annotationObject - It describes type of annotation object
     * @param {IPoint} offset - It describes about the annotation bounds or location
     * @returns {object} - object
     * @private
     */
    public updateAddAnnotationDetails(annotationType: AnnotationType, annotationObject: IMeasureAddAnnotationOptions,
                                      offset: IPoint): Object
    {
        //Creating new object if annotationObject is null
        if (!annotationObject)
        {
            annotationObject = { offset: { x: 10, y: 10}, pageNumber: 0, width: undefined,
                height: undefined};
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
        let measureAnnotationType: string = '';
        let shapeAnnotationType: string = '';
        let subject: string = '';
        let isArrow: boolean = false;
        let vertexPoints: IPoint[] = [];
        //Creating the CurrentDate and Annotation name
        const currentDateString: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
        const annotationName: string = this.pdfViewer.annotation.createGUID();
        if (annotationType === 'Distance')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.lineSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.lineSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('measure', annotationType);
            allowedInteractions = this.pdfViewer.lineSettings.allowedInteractions ?
                this.pdfViewer.lineSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            measureAnnotationType = 'LineDimension';
            shapeAnnotationType = 'Line';
            subject = this.pdfViewer.lineSettings.subject !== '' ? this.pdfViewer.lineSettings.subject : this.pdfViewer.annotationSettings.subject !== '' ? this.pdfViewer.annotationSettings.subject : 'Distance calculation' ;
            isArrow = true;
            if (annotationObject.vertexPoints)
            {
                vertexPoints = annotationObject.vertexPoints as IPoint[];
                if (vertexPoints.length === 1) {
                    const createVertexPoint: IPoint = {
                        x: vertexPoints[0].x + 100,
                        y: vertexPoints[0].y
                    };
                    vertexPoints.push(createVertexPoint);
                }
            }
            else
            {vertexPoints = [{x: offset.x, y: offset.y}, {x: offset.x + 100, y: offset.y}]; }
            annotationObject.width =
                annotationObject.width ?
                    annotationObject.width : 1;
            annotationObject.height =
                annotationObject.height ?
                    annotationObject.height : 1;
        }
        else if (annotationType === 'Perimeter')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.arrowSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.arrowSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('measure', annotationType);
            allowedInteractions = this.pdfViewer.arrowSettings.allowedInteractions ?
                this.pdfViewer.arrowSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            measureAnnotationType = 'PolyLineDimension';
            shapeAnnotationType = 'Polyline';
            subject = this.pdfViewer.arrowSettings.subject !== '' ? this.pdfViewer.arrowSettings.subject : this.pdfViewer.annotationSettings.subject !== '' ? this.pdfViewer.annotationSettings.subject : 'Perimeter calculation';
            isArrow = true;
            if (annotationObject.vertexPoints)
            {
                vertexPoints = annotationObject.vertexPoints as IPoint[];
                if (vertexPoints.length === 1) {
                    let createVertexPoint: IPoint = {
                        x: vertexPoints[0].x + 85,
                        y: vertexPoints[0].y
                    };
                    vertexPoints.push(createVertexPoint);
                    createVertexPoint = {
                        x: vertexPoints[0].x + 86,
                        y: vertexPoints[0].y + 62
                    };
                    vertexPoints.push(createVertexPoint);
                }
            }
            else
            {vertexPoints = [{ x: offset.x, y: offset.y},
                { x: offset.x + 85, y: offset.y},
                { x: offset.x + 86, y: offset.y + 62}]; }
            annotationObject.width =
                annotationObject.width ?
                    annotationObject.width : 1;
            annotationObject.height =
                annotationObject.height ?
                    annotationObject.height : 1;
        }
        else if (annotationType === 'Area')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.rectangleSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.rectangleSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('measure', annotationType);
            allowedInteractions = this.pdfViewer.rectangleSettings.allowedInteractions ?
                this.pdfViewer.rectangleSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            measureAnnotationType = 'PolygonDimension';
            shapeAnnotationType = 'Polygon';
            subject = this.pdfViewer.rectangleSettings.subject !== '' ? this.pdfViewer.rectangleSettings.subject : this.pdfViewer.annotationSettings.subject !== '' ? this.pdfViewer.annotationSettings.subject : 'Area calculation';
            if (annotationObject.vertexPoints)
            {
                vertexPoints = annotationObject.vertexPoints as IPoint[];
                if (vertexPoints.length === 1) {
                    let createVertexPoint: IPoint = {
                        x: vertexPoints[0].x + 88,
                        y: vertexPoints[0].y - 1
                    };
                    vertexPoints.push(createVertexPoint);
                    createVertexPoint = {
                        x: vertexPoints[0].x + 89,
                        y: vertexPoints[0].y + 53
                    };
                    vertexPoints.push(createVertexPoint);
                    vertexPoints.push(vertexPoints[0]);
                }
            }
            else
            {vertexPoints = [{x: offset.x, y: offset.y},
                { x: offset.x + 88, y: offset.y - 1},
                { x: offset.x + 89, y: offset.y + 53},
                { x: offset.x, y: offset.y}]; }
            annotationObject.width =
                annotationObject.width ?
                    annotationObject.width : 1;
            annotationObject.height =
                annotationObject.height ?
                    annotationObject.height : 1;
        }
        else if (annotationType === 'Radius')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.circleSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.circleSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('measure', annotationType);
            allowedInteractions = this.pdfViewer.circleSettings.allowedInteractions ?
                this.pdfViewer.circleSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            measureAnnotationType = 'PolygonRadius';
            shapeAnnotationType = 'Circle';
            subject = this.pdfViewer.circleSettings.subject !== '' ? this.pdfViewer.circleSettings.subject : this.pdfViewer.annotationSettings.subject !== '' ? this.pdfViewer.annotationSettings.subject : 'Radius calculation';
            annotationObject.width =
                annotationObject.width ?
                    annotationObject.width : 100;
            annotationObject.height =
                annotationObject.height ?
                    annotationObject.height : 100;
            vertexPoints = null;
        }
        else if (annotationType === 'Volume')
        {
            //Creating annotation settings
            annotationSelectorSettings = this.pdfViewer.polygonSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotationSelectorSettings);
            annotationSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.polygonSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('measure', annotationType);
            allowedInteractions = this.pdfViewer.polygonSettings.allowedInteractions ?
                this.pdfViewer.polygonSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            measureAnnotationType = 'PolygonVolume';
            shapeAnnotationType = 'Polygon';
            subject =  this.pdfViewer.polygonSettings.subject !== '' ? this.pdfViewer.polygonSettings.subject : this.pdfViewer.annotationSettings.subject !== '' ? this.pdfViewer.annotationSettings.subject : 'Volume calculation';
            if (annotationObject.vertexPoints)
            {
                vertexPoints = annotationObject.vertexPoints as IPoint[];
                if (vertexPoints.length === 1) {
                    let createVertexPoint: IPoint = {
                        x: vertexPoints[0].x,
                        y: vertexPoints[0].y + 109
                    };
                    vertexPoints.push(createVertexPoint);
                    createVertexPoint = {
                        x: vertexPoints[0].x + 120,
                        y: vertexPoints[0].y + 109
                    };
                    vertexPoints.push(createVertexPoint);
                    createVertexPoint = {
                        x: vertexPoints[0].x + 120,
                        y: vertexPoints[0].y - 1
                    };
                    vertexPoints.push(createVertexPoint);
                    vertexPoints.push(vertexPoints[0]);
                }
            }
            else
            {vertexPoints = [
                { x: offset.x, y: offset.y},
                { x: offset.x, y: offset.y + 109},
                { x: offset.x + 120, y: offset.y + 109},
                { x: offset.x + 120, y: offset.y - 1},
                { x: offset.x, y: offset.y}]; }
            annotationObject.width =
                annotationObject.width ?
                    annotationObject.width : 1;
            annotationObject.height =
                annotationObject.height ?
                    annotationObject.height : 1;
        }
        annotationSettings.isLock = annotationObject.isLock ? annotationObject.isLock : annotationSettings.isLock;
        annotationSettings.minHeight = annotationObject.minHeight ? annotationObject.minHeight : annotationSettings.minHeight;
        annotationSettings.minWidth = annotationObject.minWidth ? annotationObject.minWidth : annotationSettings.minWidth;
        annotationSettings.maxWidth = annotationObject.maxWidth ? annotationObject.maxWidth : annotationSettings.maxWidth;
        annotationSettings.maxHeight = annotationObject.maxHeight ? annotationObject.maxHeight : annotationSettings.maxHeight;
        //Calculating area for all the measurements
        const convUnit: CalibrationUnit = (this.pdfViewer.measurementSettings.conversionUnit
            ? this.pdfViewer.measurementSettings.conversionUnit.toLowerCase()
            : 'in') as CalibrationUnit;
        const dispUnit: string = this.pdfViewer.measurementSettings.displayUnit ?
            this.pdfViewer.measurementSettings.displayUnit.toLowerCase() : 'in';
        const scaleRatioVal: number = this.pdfViewer.measurementSettings.scaleRatio ?
            this.pdfViewer.measurementSettings.scaleRatio : 1;
        const measureAnnotationObject: IMeasureAddAnnotationOptions = annotationObject;
        const measureAnnotation: IMeasureAddAnnotationOptions = annotationObject;
        const depthVal: number = measureAnnotation.depth ? measureAnnotation.depth :
            this.pdfViewer.measurementSettings.depth
                ? this.pdfViewer.measurementSettings.depth : 96;
        const values: ICurrentValues = {
            depth: depthVal,
            factor: this.getFactor(convUnit),
            ratio: scaleRatioVal,
            unit: dispUnit as CalibrationUnit
        };
        let notes: string = '';
        if (vertexPoints || annotationType === 'Radius' || annotationType === 'Volume')
        {
            if (annotationType === 'Distance' || annotationType === 'Perimeter' || annotationType === 'Radius')
            {
                let length: number = 0;
                if (annotationType === 'Radius')
                {
                    length = (annotationObject.width / 2) * this.pixelToPointFactor;
                }
                else
                {
                    for (let i: number = 0; i < vertexPoints.length - 1; i++) {
                        length += Math.sqrt(Math.pow((vertexPoints[parseInt(i.toString(), 10)].x - vertexPoints[i + 1].x), 2)
                         + Math.pow((vertexPoints[parseInt(i.toString(), 10)].y - vertexPoints[i + 1].y), 2));
                    }
                    length = length * this.pixelToPointFactor;
                }
                const scaledValue: number = length * values.ratio;
                notes = this.convertPointToUnits(values.factor, scaledValue, values.unit);
            }
            else if (annotationType === 'Area' || annotationType === 'Volume' )
            {
                let area: number = 0;
                let j: number = vertexPoints.length - 1;
                for (let i: number = 0; i < vertexPoints.length; i++) {
                    area += (vertexPoints[parseInt(j.toString(), 10)].x * this.pixelToPointFactor *
                     values.factor + vertexPoints[parseInt(i.toString(), 10)].x * this.pixelToPointFactor *
                      values.factor) * (vertexPoints[parseInt(j.toString(), 10)].y * this.pixelToPointFactor *
                       values.factor - vertexPoints[parseInt(i.toString(), 10)].y * this.pixelToPointFactor * values.factor);
                    j = i;
                }
                area = (Math.abs((area) / 2.0));
                if (annotationType === 'Volume')
                {
                    area = area * ((values.depth * this.convertUnitToPoint(values.unit)) * values.factor) * values.ratio;
                    notes = Math.round(area * 100) / 100 + this.pdfViewer.localeObj.getConstant('cu') + ' ' + this.pdfViewer.localeObj.getConstant(values.unit);
                }
                else
                {notes = Math.round(area * 100) / 100 + this.pdfViewer.localeObj.getConstant('sq') + ' ' + this.pdfViewer.localeObj.getConstant(values.unit); }
            }
        }
        //Converting points model into vertex property
        // The annotation model stores the vertex points with the server casing (X, Y); null when there are none.
        let annotationVertexPoints: AnnotPoint[] = null;
        if (vertexPoints) {
            const convertedVertexPoints: IPointBase[] = this.pdfViewer.annotation.getVertexPointsXY(vertexPoints);
            annotationVertexPoints = convertedVertexPoints;
        }
        //Creating Annotation objects with it's proper properties
        const measureShapeAnnotation: MeasureShapeAnnotationBase[] = [];
        let borderDashArray: number[] = [];
        if (this.pdfViewer.annotation.isBorderStyleSupported(annotationType)) {
            borderDashArray = this.pdfViewer.annotation.getBorderDashArray(annotationObject.borderDashArray);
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
            AnnotType: 'shape_measure',
            AnnotationSelectorSettings: annotationObject.annotationSelectorSettings ?
                annotationObject.annotationSelectorSettings : annotationSelectorSettings,
            AnnotationSettings: annotationSettings,
            Author: annotationObject.author ? annotationObject.author : 'Guest',
            BorderDashArray: borderDashArray ? borderDashArray : [],
            BorderStyle: borderStyle,
            Bounds: {X: offset.x, Y: offset.y, Width: measureAnnotationObject.width, Height: measureAnnotationObject.height,
                Left: offset.x, Top: offset.y, Location: {X: offset.x, Y: offset.y},
                Size: {Height: measureAnnotationObject.height, IsEmpty: false, Width: measureAnnotationObject.width}},
            Calibrate: {
                Area: [{ConversionFactor: 1, Denominator: 100, FormatDenominator: false, FractionalType: 'D', Unit: 'sq ' + dispUnit}],
                Depth: depthVal,
                Distance: [{ConversionFactor: 1, Denominator: 100, FormatDenominator: false, FractionalType: 'D', Unit: dispUnit}],
                Ratio: '1 ' + convUnit + ' = ' + scaleRatioVal + ' ' + dispUnit,
                TargetUnitConversion: 0,
                Volume: null,
                X : [{ConversionFactor: this.getFactor(convUnit), Denominator: 100, FormatDenominator: false, FractionalType: 'D', Unit: dispUnit}]
            } as Measure,
            Caption: true,
            CaptionPosition: 'Top',
            CloudIntensity: this.pdfViewer.annotation.getCloudIntensity(measureAnnotationObject.cloudIntensity),
            Comments: null,
            CustomData: measureAnnotationObject.customData ? measureAnnotationObject.customData : null,
            CreatedDate: currentDateString,
            EnableShapeLabel: false,
            ExistingCustomData: null,
            FillColor: annotationObject.fillColor ? annotationObject.fillColor : '#ffffff00',
            FontColor: null,
            FontSize: 0,
            Indent: measureAnnotationType,
            IsCloudShape: false,
            IsCommentLock: false,
            IsLocked : annotationObject.isLock ? annotationObject.isLock : false,
            IsPrint: !isNullOrUndefined(annotationObject.isPrint) ? annotationObject.isPrint : true,
            LabelBorderColor: null,
            LabelBounds: {X: 0, Y: 0, Width: 0, Height: 0} as AnnotBounds,
            LabelContent: null,
            LabelFillColor: null,
            LabelSettings: null,
            LeaderLength: !isNullOrUndefined(measureAnnotationObject.leaderLength) ? measureAnnotationObject.leaderLength : 40,
            LeaderLineExtension: 0,
            LeaderLineOffset : 0,
            LineHeadStart: measureAnnotationObject.lineHeadStartStyle ? measureAnnotationObject.lineHeadStartStyle : isArrow ? 'ClosedArrow' : 'None',
            LineHeadEnd: measureAnnotationObject.lineHeadEndStyle ? measureAnnotationObject.lineHeadEndStyle : isArrow ? 'ClosedArrow' : 'None',
            ModifiedDate: '',
            Note: notes,
            Opacity: !isNullOrUndefined(annotationObject.opacity) ? annotationObject.opacity : 1,
            RectangleDifference: [],
            RotateAngle: 'RotateAngle0',
            ShapeAnnotationType: shapeAnnotationType,
            State: '',
            StateModel: '',
            Status: AnnotationStatus.NewlyAdded,
            StrokeColor: annotationObject.strokeColor ? annotationObject.strokeColor : '#ff0000',
            Subject: annotationObject.subject ? annotationObject.subject : subject,
            Thickness: annotationObject.thickness ? annotationObject.thickness : 1,
            VertexPoints : annotationVertexPoints
        } as MeasureShapeAnnotationBase;
        //Adding the annotation object to an array and return it
        const ratioString: string[] = shape.Calibrate.Ratio.split('=').map((ratioString: string) => ratioString.trim());
        const [srcValueStr, unit] = ratioString[0].split(' ');
        const [destValueStr, displayUnit] = ratioString[1].split(' ');
        const destValue: number = parseFloat(destValueStr);
        const depthValue: number = depthVal;
        const srcValue: number = parseFloat(srcValueStr);
        const scaleRatio: MeasurementScaleRatio = {
            annotName: shape.AnnotName,
            displayUnit: displayUnit as CalibrationUnit,
            unit: unit as CalibrationUnit,
            ratio: destValue / srcValue,
            destValue: destValue,
            srcValue: srcValue,
            volumeDepth: depthValue,
            depthValue: depthValue,
            ratioString: ratioString
        };
        this.scaleRatioCollection.push(scaleRatio);
        measureShapeAnnotation[0] = shape;
        return {measureShapeAnnotation};
    }

    /**
     * Validates and normalizes min/max width and height constraints for Radius settings.
     * @private
     * @param {RadiusSettingsModel} settings - represents the radiusSettings
     * @returns {void}
     */
    public validateRadiusSettings(settings?: RadiusSettingsModel): void {
        const radius: RadiusSettingsModel = !isNullOrUndefined(settings) ?
            settings : this.pdfViewer.radiusSettings;
        if (radius && (radius.minHeight || radius.minWidth || radius.maxHeight || radius.maxWidth)) {
            this.pdfViewerBase.normalizeMinMaxPair(radius, 'minWidth', 'maxWidth');
            this.pdfViewerBase.normalizeMinMaxPair(radius, 'minHeight', 'maxHeight');
        }
    }
    /**
     * Prepare measure annotation for XFDF export by applying save transformations
     * @param {IMeasureShapeAnnotation} annotation - annotation object
     * @private
     * @returns {void}
     */
    public stringifyMeasureAnnotation(annotation: IMeasureShapeAnnotation): void {
        // The stored measure annotation carries the page index of its drawing object.
        const pageLocated: { annotName?: string; pageIndex?: number } = annotation;
        const pageIndex: number = pageLocated.pageIndex;
        setSerializedMember(annotation, 'bounds', JSON.stringify(this.pdfViewer.annotation.getBounds(annotation.bounds, pageIndex)));
        const strokeColorString: string = annotation.strokeColor;
        annotation.strokeColor = JSON.stringify(this.getRgbCode(strokeColorString));
        const fillColorString: string = annotation.fillColor;
        annotation.fillColor = JSON.stringify(this.getRgbCode(fillColorString));
        setSerializedMember(annotation, 'vertexPoints',
                            JSON.stringify(this.pdfViewer.annotation. getVertexPoints(annotation.vertexPoints, pageIndex)));
        if (annotation.rectangleDifference !== null) {
            setSerializedMember(annotation, 'rectangleDifference', JSON.stringify(annotation.rectangleDifference));
        }
        setSerializedMember(annotation, 'calibrate', this.getStringifiedMeasure(annotation.calibrate));
        if (annotation.enableShapeLabel === true) {
            setSerializedMember(annotation, 'labelBounds',
                                JSON.stringify(this.pdfViewer.annotationModule.inputElementModule. calculateLabelBounds(
                                    JSON.parse(String(annotation.bounds)), pageIndex)));
            const labelFillColorString: string = annotation.labelFillColor;
            annotation.labelFillColor = JSON.stringify(this.getRgbCode(labelFillColorString));
            const labelBorderColorString: string = annotation.labelBorderColor;
            annotation.labelBorderColor = JSON.stringify(this.getRgbCode(labelBorderColorString));
            annotation.labelSettings.fillColor = labelFillColorString;
            const fontColorString: string = annotation.labelSettings.fontColor;
            annotation.fontColor = JSON.stringify(this.getRgbCode(fontColorString));
        }
    }
}
