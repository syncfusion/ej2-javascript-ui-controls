import { Browser, isNullOrUndefined } from '@syncfusion/ej2-base';
import { Rect, Size } from './../ej2-drawings/index';
import { PdfAnnotationBorder, PdfDocument, PdfPage, PdfRotationAngle, PdfSquareAnnotation, PdfAnnotationFlag, _PdfDictionary, _PdfName, _PdfReference, PdfBorderEffectStyle, PdfBorderEffect, PdfAnnotationState, PdfAnnotationStateModel, PdfCircleAnnotation, PdfPopupAnnotation, PdfPopupAnnotationCollection, PdfLineAnnotation, PdfLineEndingStyle, PdfFont, PdfFontStyle, PdfFontFamily, PdfStandardFont, PdfStringFormat, PdfTextAlignment, PdfRubberStampAnnotation, PdfPen, PdfBrush, PdfGraphics, PdfVerticalAlignment, PdfGraphicsState, PdfPath, PdfRubberStampAnnotationIcon, PdfBitmap, PdfImage, PdfPolyLineAnnotation, PdfCircleMeasurementType, PdfPopupIcon, PdfFreeTextAnnotation, PdfBorderStyle, PdfAnnotationCollection, PdfRectangleAnnotation, PdfPolygonAnnotation, PdfEllipseAnnotation, PdfTextMarkupAnnotation, PdfAnnotation, PdfInkAnnotation, PdfLineIntent, PdfAppearance, PdfTemplate, PdfTextMarkupAnnotationType, PdfLineCaptionType, PdfMeasurementUnit, PdfAnnotationIntent, PdfTrueTypeFont, _decode, _PdfBaseStream, _annotationFlagsToString, _RtlRenderer, _UnicodeLine, _UnicodeTrueTypeFont, PdfRedactionAnnotation, Rectangle, Point, PdfColor, PdfForm, PdfField, PdfUriAnnotation, PdfDocumentLinkAnnotation, PdfDestinationMode, PdfDestination, PdfTextWebLinkAnnotation, _PdfCrossReference, _PdfPaddings} from '@syncfusion/ej2-pdf';
import { LineHeadStyle, PdfViewer, PdfViewerBase, SizeBase, PageRenderer, IPoint, AllowedInteraction, SquigglySettings, StrikethroughSettings, UnderlineSettings, StickyNotesSettings, StampSettings, InkAnnotationSettings, FreeTextSettings, PolygonSettings, AreaSettings, VolumeSettings, PerimeterSettings, RadiusSettings, DistanceSettings, LineSettings, ArrowSettings, RectangleSettings, CircleSettings, HighlightSettingsModel, AnnotationSettingsModel, AnnotationSelectorSettingsModel, ShapeLabelSettingsModel, PdfBoundsModel, IAnnotationList, CustomStampTextModel, IRectangle } from '../index';
import { getCanvasDataURL } from '../annotation/appearance-util';
import { AnnotationStatus, PdfViewerUtils } from '../base/pdfviewer-utlis';
import { IAnnotationBoundsContract } from '../annotation/annotation-contracts';
import { PointModel } from '../ej2-drawings/primitives/point-model';
import { PdfFontModel } from '../drawing/pdf-annotation-model';
import { PdfComment, PdfReview, IPointBase, IAnnotationItem, Annotation, IRectangleAnnotation } from '../annotation';
import { IMeasure, INumberFormat } from '../annotation/measure-annotation';

/**
 * A single entry of the annotation module's appearance cache, keyed by the
 * annotation's `templateAppearanceId` (its `NM` value).
 * @hidden
 */
type AppearanceCacheEntry = NonNullable<Annotation['appearanceCache']>[string];

/**
 * The bounds of an annotation as they arrive in the annotation payload.
 *
 * The payload carries the pixel rectangle of the annotation either with the
 * `left` / `top` spelling or with the `x` / `y` spelling of the rectangle
 * model, and the width / height are always present. The renderer reads the
 * bounds from the `left` / `top` spelling, so that is the one declared here.
 * @hidden
 */
interface IRendererBoundsPayload {
    left?: number;
    top?: number;
    width?: number;
    height?: number;
    x?: number;
    y?: number;
    right?: number;
    bottom?: number;
}

/**
 * The members that every annotation payload carries.
 *
 * The annotation payload is either the client side annotation model or the
 * annotation collection entry, and the two spell their members differently,
 * so the shared members are declared here as optional and each payload
 * declares the members that its annotation kind adds.
 * @hidden
 */
interface IAnnotationPayloadBase {
    shapeAnnotationType?: string;
    author?: string;
    subject?: string;
    note?: string;
    notes?: string;
    modifiedDate?: string;
    opacity?: number;
    annotName?: string;
    annotationId?: string;
    id?: string;
    originalName?: string;
    customData?: object;
    isPrint?: boolean;
    isCommentLock?: boolean;
    isLocked?: boolean;
    annotationIndex?: number;
    pageNumber?: number;
    pageIndex?: number;
    status?: AnnotationStatus;
    annotationRotation?: number;
    annotationSelectorSettings?: AnnotationSelectorSettingsModel;
    annotationSettings?: AnnotationSettingsModel | object;
    allowedInteractions?: AllowedInteraction | AllowedInteraction[];
    review?: PdfReview;
    comments?: PdfComment[];
}

/**
 * The shape annotation payload as it reaches the renderer.
 *
 * The renderer receives the annotation either as the client side annotation
 * model, whose bounds, colours and vertex points are JSON strings, or as the
 * annotation collection entry, whose bounds and vertex points are still
 * structured values. Both spellings are declared here and the renderer reads
 * the value it needs at each site.
 * @hidden
 */
interface IShapeAnnotationPayload extends IAnnotationPayloadBase {
    bounds?: IRendererBoundsPayload | PdfBoundsModel | string;
    vertexPoints?: PointModel[] | string;
    rectangleDifference?: string[] | string;
    strokeColor?: string;
    fillColor?: string;
    borderDashArray?: number[] | string;
    thickness?: number;
    rotateAngle?: string | number;
    borderStyle?: string;
    cloudIntensity?: number;
    lineHeadStart?: string;
    lineHeadEnd?: string;
    enableShapeLabel?: boolean;
    labelContent?: string;
    labelFillColor?: string;
    labelBorderColor?: string;
    fontColor?: string;
    fontSize?: number;
    fontFamily?: string;
    labelBounds?: IRendererBoundsPayload | PdfBoundsModel | string;
    shapeLabelName?: string;
    pageNumber?: number;
    annotationIndex?: number;
    review?: PdfReview;
    comments?: PdfComment[];
    layer?: string;
}

/**
 * The measure annotation payload as it reaches the renderer.
 *
 * The measure annotations carry the calibration of the measurement next to
 * the shape properties, and the calibration arrives as a JSON string.
 * @hidden
 */
interface IMeasureAnnotationPayload extends IShapeAnnotationPayload {
    calibrate?: IMeasure | string;
    caption?: boolean;
    captionPosition?: string;
    leaderLength?: number;
    leaderLineExtension?: number;
    leaderLineOffset?: number;
    indent?: string;
}

/**
 * The link annotation payload as it reaches the renderer.
 * @hidden
 */
interface ILinkAnnotationPayload extends IAnnotationPayloadBase {
    bounds?: IRendererBoundsPayload | PdfBoundsModel | string;
    destinationLocation?: IPoint | string;
    destinationPageIndex?: number;
    zoomValue?: number;
    url?: string;
    thickness?: number;
    strokeColor?: string;
    layer?: string;
}

/**
 * The redaction annotation payload as it reaches the renderer.
 *
 * The redaction bounds arrive as a single rectangle or as a list of
 * rectangles, depending on whether the redaction covers one region or
 * several, and the marker colours arrive as JSON strings.
 * @hidden
 */
interface IRedactionAnnotationPayload extends IAnnotationPayloadBase {
    bounds?: IRendererBoundsPayload | IRendererBoundsPayload[] | PdfBoundsModel | string;
    rotateAngle?: string | number;
    borderStyle?: string;
    borderDashArray?: number[] | string;
    thickness?: number;
    rectangleDifference?: string[] | string;
    fillColor?: string;
    markerFillColor?: string;
    markerBorderColor?: string;
    markerOpacity?: number;
    fontColor?: string;
    fontSize?: number;
    fontFamily?: string;
    textAlign?: string;
    overlayText?: string;
    isRepeat?: boolean;
    cloudIntensity?: number;
    isCloudShape?: boolean;
    annotType?: string;
    pageNumber?: number;
    annotationIndex?: number;
    review?: PdfReview;
    comments?: PdfComment[];
}

/**
 * The ink annotation payload as it reaches the renderer.
 *
 * The ink data arrives as the JSON serialised stroke segments of the ink
 * annotation and the bounds arrive either structured or serialised.
 * @hidden
 */
interface IInkAnnotationPayload extends IAnnotationPayloadBase {
    bounds?: IRendererBoundsPayload | PdfBoundsModel | string;
    data?: string;
    notes?: string;
    note?: string;
    thickness?: number;
    opacity?: number;
    strokeColor?: string;
    color?: PdfColor;
    rotationAngle?: string;
    pageNumber?: number;
    pageIndex?: number;
    annotationIndex?: number;
    review?: PdfReview;
    comments?: PdfComment[];
    /**
     * Whether the ink annotation is a Freehand Highlight. The stored ink
     * annotation (`IInkAnnotation`) carries the flag, and the renderer writes
     * the 'IT' (Intent) marker of the PDF annotation from it.
     */
    enableInkHighlight?: boolean;
    layer?: string;
}

/**
 * The text markup annotation payload as it reaches the renderer.
 *
 * The text markup annotation carries the colour of the markup, the segments
 * it covers and the rotation of the annotation.
 * @hidden
 */
interface ITextMarkupAnnotationPayload extends IAnnotationPayloadBase {
    bounds?: IRendererBoundsPayload | IRendererBoundsPayload[] | PdfBoundsModel | string;
    color?: string;
    textMarkupAnnotationType?: string;
    textMarkupContent?: string;
    annotationRotation?: number;
    annotationSettings?: AnnotationSettingsModel | object;
    pageNumber?: number;
    pageIndex?: number;
    annotationIndex?: number;
    review?: PdfReview;
    comments?: PdfComment[];
    layer?: string;
}

/**
 * A command of a standard stamp path (`M`, `L`, `C`, ...) with its points.
 * @hidden
 */
interface IStampPathCommand {
    command: string;
    x: number;
    y: number;
    x1?: number;
    y1?: number;
    x2?: number;
    y2?: number;
}

/**
 * The stamp annotation payload as it reaches the renderer.
 *
 * The stamp annotation carries the stamp path of the dynamic stamp, the
 * template of a custom text stamp and the bounds of the stamp wrapper.
 * @hidden
 */
interface IStampAnnotationPayload extends IAnnotationPayloadBase {
    bounds?: IRendererBoundsPayload | PdfBoundsModel | string;
    /**
     * The path of a standard stamp: the stamp module stores the parsed path
     * commands (`splitArrayCollection`) in the member it declares as text.
     */
    stampAnnotationPath?: string | IStampPathCommand[];
    stampAnnotationType?: string;
    stampFillcolor?: string;
    fillColor?: string;
    strokeColor?: string;
    icon?: string;
    isDynamicStamp?: boolean;
    dynamicText?: string;
    /**
     * The custom text stamp template. The annotation model declares the
     * template as the stamp text model while the renderer hands the template
     * to the PDF template, so both spellings are declared here.
     */
    template?: CustomStampTextModel | PdfTemplate | string;
    /**
     * The size of the custom text stamp template. The stamp module declares the
     * template size as a number while the renderer reads the width and the
     * height of the template, so the size is declared with both members.
     */
    templateSize?: number | { width?: number; height?: number; };
    wrapperBounds?: Rect;
    rotateAngle?: string | number;
    annotationSettings?: AnnotationSettingsModel | object;
    pageNumber?: number;
    pageIndex?: number;
    annotationIndex?: number;
    review?: PdfReview;
    comments?: PdfComment[];
    layer?: string;
}

/**
 * The sticky note payload as it reaches the renderer.
 * @hidden
 */
interface IPopupAnnotationPayload extends IAnnotationPayloadBase {
    bounds?: IRendererBoundsPayload | PdfBoundsModel | string;
    pageNumber?: number;
    annotationIndex?: number;
    review?: PdfReview;
    comments?: PdfComment[];
    layer?: string;
}

/**
 * The free text annotation payload as it reaches the renderer.
 *
 * The free text annotation carries the callout points, the font of the text
 * and the transparency flag, next to the text properties.
 * @hidden
 */
interface IFreeTextAnnotationPayload extends IAnnotationPayloadBase {
    bounds?: IRendererBoundsPayload | PdfBoundsModel | string;
    calloutLines?: PointModel[] | string;
    cloudIntensity?: number;
    dynamicText?: string;
    font?: PdfFontModel;
    fontColor?: string;
    fontSize?: number;
    fontFamily?: string;
    isTransparentSet?: boolean;
    lineEndingStyle?: string;
    padding?: number[];
    rectangleDifference?: string[] | string;
    borderDashArray?: number[] | string;
    borderStyle?: string;
    rotateAngle?: number;
    strokeColor?: string;
    fillColor?: string;
    textAlign?: string;
    thickness?: number;
    opacity?: number;
    pageNumber?: number;
    pageIndex?: number;
    annotationIndex?: number;
    review?: PdfReview;
    comments?: PdfComment[];
    layer?: string;
}

/**
 * The bounds of the link and the signature annotation.
 *
 * The link annotation and the signature annotation keep the rectangle of the
 * drawing module next to the annotation bounds, so their bounds name their
 * members in both spellings.
 * @hidden
 */
interface IRectangleBoundsShape {
    X?: number;
    Y?: number;
    Width?: number;
    Height?: number;
    Left?: number;
    Top?: number;
    Right?: number;
    Bottom?: number;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
}

/**
 * A value read from a PDF dictionary entry that holds a name (`_PdfName`,
 * which exposes `name`) or its text form.
 *
 * @hidden
 */
interface IPdfNameValue {
    name?: string;
    toString(): string;
}

/**
 * The bounds that an annotation holds on the runtime annotation models.
 *
 * The bounds are the pixel rectangle of the annotation. The runtime models
 * keep them either as the annotation bounds, whose members are named in the
 * PascalCase spelling, or as the rectangle of the drawing module, whose
 * members are named in the lower case spelling.
 * @hidden
 */
interface IAnnotationBoundsShape {
    X: number;
    Y: number;
    Width: number;
    Height: number;
    Left: number;
    Top: number;
    Right?: number;
    Bottom?: number;
    Location?: { X: number; Y: number; };
    Size?: { Width?: number; Height?: number; IsEmpty?: boolean; };
    x?: number;
    y?: number;
    width?: number;
    height?: number;
}

/**
 * The bounds of an annotation on the runtime annotation models.
 * @hidden
 */
type IAnnotationBounds = IAnnotationBoundsShape;

/**
 * The lock properties that the renderer reads from a loaded annotation.
 *
 * The runtime annotation models keep the lock, the comment lock and the print
 * flag of the annotation, and the renderer writes the flags of the PDF
 * annotation onto them.
 * @hidden
 */
interface IAnnotationLockHolder {
    IsLocked?: boolean;
    IsCommentLock?: boolean;
    IsPrint?: boolean;
    ShapeAnnotationType?: string;
    AnnotType?: string;
}

/**
 * The annotation name holder that the renderer makes unique.
 *
 * The runtime annotation models name their annotation with `AnnotName` and
 * keep the name that was replaced with `OriginalName`, while the PDF
 * annotation names its annotation with `name`.
 * @hidden
 */
interface IAnnotationNameHolder {
    AnnotName?: string;
    OriginalName?: string;
    SignatureName?: string;
    name?: string;
}

/**
 * The font collection that the renderer resolves a free text annotation with.
 *
 * The collection maps a font name onto the font stream of that font. The
 * font stream is a byte array when the collection was built from the
 * fallback fonts of the viewer and a base64 string when it was built from the
 * custom fonts, and the font helper accepts both.
 * @hidden
 */
interface IFontCollectionPayload {
    [key: string]: Uint8Array | string;
}

/**
 * AnnotationRenderer
 *
 * @hidden
 */
export class AnnotationRenderer {

    private annotNames: Set<string> = new Set<string>();
    private formats: string[] = ['M/d/yyyy h:mm:ss tt', 'M/d/yyyy, h:mm:ss tt', 'M/d/yyyy h:mm tt',
        'MM/dd/yyyy hh:mm:ss', 'M/d/yyyy h:mm:ss',
        'M/d/yyyy hh:mm tt', 'M/d/yyyy hh tt',
        'M/d/yyyy h:mm', 'M/d/yyyy h:mm',
        'MM/dd/yyyy hh:mm', 'M/dd/yyyy hh:mm', 'dd/M/yyyy h:mm:ss tt', 'dd/M/yyyy, h:mm:ss tt',
        'M/d/yy, h:mm:ss tt', 'yyyy/MM/dd, h:mm:ss tt', 'dd/MMM/yy, h:mm:ss tt',
        'yyyy-MM-dd, h:mm:ss tt', 'dd-MMM-yy, h:mm:ss tt', 'MM-dd-yy, h:mm:ss tt', 'YYYY-MM-DDTHH:mm:ss.sssZ', '±YYYYYY-MM-DDTHH:mm:ss.sssZ', 'yyyy-MM-ddTHH:mm:ss.fffZ'];

    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;
    private defaultWidth: number;
    private defaultHeight: number;
    // eslint-disable-next-line
    public m_renderer: PageRenderer;

    /**
     * @param {PdfViewer} pdfViewer - The PdfViewer.
     * @param {PdfViewerBase} pdfViewerBase - The PdfViewerBase.
     * @private
     */
    constructor(pdfViewer: PdfViewer, pdfViewerBase: PdfViewerBase) {
        this.pdfViewer = pdfViewer;
        this.pdfViewerBase = pdfViewerBase;
    }

    /**
     * @param {IShapeAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @param {boolean} isSpecificExport - export specific shape annotation
     * @private
     * @returns {PdfAnnotation} - returns shape annotation
     */
    public addShape(details: IShapeAnnotationPayload, page: PdfPage, isSpecificExport?: boolean): PdfAnnotation {
        const shapeAnnotation: IShapeAnnotationPayload = details;
        const isLock: boolean = this.checkAnnotationLock(shapeAnnotation);
        let lastAnnotation: PdfAnnotation = null;
        if (!isNullOrUndefined(shapeAnnotation.shapeAnnotationType) && shapeAnnotation.shapeAnnotationType === 'Line') {
            const points: PointModel[] = JSON.parse(shapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const startPoint: Point = {x: linePoints[0].x, y: linePoints[0].y};
            const endPoint: Point =  {x: linePoints[1].x, y: linePoints[1].y};
            const lineAnnotation: PdfLineAnnotation = new PdfLineAnnotation(startPoint, endPoint);
            lastAnnotation = lineAnnotation;
            if (!isNullOrUndefined(shapeAnnotation.note)) {
                lineAnnotation.text = shapeAnnotation.note.toString();
            }
            lineAnnotation.author = shapeAnnotation.author && shapeAnnotation.author.toString();
            lineAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(shapeAnnotation.subject)) {
                lineAnnotation.subject = shapeAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(shapeAnnotation.strokeColor)) {
                const strokeColor: { r: number; g: number; b: number } = JSON.parse(shapeAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                lineAnnotation.color = color;
            }
            if (!isNullOrUndefined(shapeAnnotation.fillColor)) {
                const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(shapeAnnotation.fillColor);
                if (!isNullOrUndefined(fillColor.r) && !isNullOrUndefined(fillColor.g) && !isNullOrUndefined(fillColor.b) &&
                    !isNullOrUndefined(fillColor.a) && fillColor.a > 0) {
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    lineAnnotation.innerColor = innerColor;
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                lineAnnotation.opacity = shapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
            lineBorder.width = shapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(shapeAnnotation.borderStyle);
            lineBorder.dash = shapeAnnotation.borderDashArray as number[];
            lineAnnotation.border = lineBorder;
            lineAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            lineAnnotation.lineEndingStyle.begin = this.getLineEndingStyle(shapeAnnotation.lineHeadStart);
            lineAnnotation.lineEndingStyle.end = this.getLineEndingStyle(shapeAnnotation.lineHeadEnd);
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                lineAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = shapeAnnotation.comments;
            const bounds: { left: number; top: number; width: number; height: number } = JSON.parse(shapeAnnotation.bounds as string);
            lineAnnotation.bounds = bounds as unknown as Rectangle;
            lineAnnotation.bounds.x = bounds.left;
            lineAnnotation.bounds.y = bounds.top;
            if (commentsDetails.length > 0) {
                for (let i: number = 0; i < commentsDetails.length; i++) {
                    lineAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                           lineAnnotation.bounds));
                }
            }
            const reviewDetails: PdfReview = shapeAnnotation.review;
            lineAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, lineAnnotation.bounds));
            this.preserveIsLockProperty(shapeAnnotation, lineAnnotation);
            if (!isNullOrUndefined(shapeAnnotation.layer)) {
                lineAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(shapeAnnotation.layer);
            }
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                lineAnnotation.setValues('CustomData', JSON.stringify(shapeAnnotation.customData));
            }
            if (shapeAnnotation.allowedInteractions && shapeAnnotation['allowedInteractions'] != null){
                lineAnnotation.setValues('AllowedInteractions', JSON.stringify(shapeAnnotation['allowedInteractions']));
            }
            if (shapeAnnotation.annotationSelectorSettings && shapeAnnotation['annotationSelectorSettings'] != null)
            {
                lineAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(shapeAnnotation['annotationSelectorSettings']));
            }
            if (shapeAnnotation.originalName) {
                lineAnnotation.name = shapeAnnotation.originalName;
            }
            if (!isNullOrUndefined(shapeAnnotation.isPrint)) {
                lineAnnotation._dictionary.set('IsPrint', shapeAnnotation.isPrint);
            }
            lineAnnotation.setAppearance(true);
            page.annotations.add(lineAnnotation);
        }
        else if (!isNullOrUndefined(shapeAnnotation.shapeAnnotationType) && shapeAnnotation.shapeAnnotationType === 'Square') {
            const bounds: Rect = JSON.parse(shapeAnnotation.bounds as string);
            if (isNullOrUndefined(bounds.left)) {
                (shapeAnnotation.bounds as IRendererBoundsPayload).left = 0;
            }
            if (isNullOrUndefined(bounds.top)) {
                (shapeAnnotation.bounds as IRendererBoundsPayload).top = 0;
            }
            const cropValues : PointBase = this.getCropBoxValue(page, false);
            const left: number = this.convertPixelToPoint(bounds.left);
            const top: number = this.convertPixelToPoint(bounds.top);
            const width: number = this.convertPixelToPoint(bounds.width);
            const height: number = this.convertPixelToPoint(bounds.height);
            let cropX : number = 0;
            let cropY : number = 0;
            if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }

            else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }
            const squareAnnotation: PdfSquareAnnotation = new PdfSquareAnnotation(
                {x: cropX + left, y: cropY + top, width: width, height: height});
            lastAnnotation = squareAnnotation;
            if (!isNullOrUndefined(shapeAnnotation.note)) {
                squareAnnotation.text = shapeAnnotation.note.toString();
            }
            squareAnnotation.author = shapeAnnotation.author && shapeAnnotation.author.toString();
            squareAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(shapeAnnotation.subject)) {
                squareAnnotation.subject = shapeAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(shapeAnnotation.strokeColor)) {
                const strokeColor: { r: number; g: number; b: number } = JSON.parse(shapeAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                squareAnnotation.color = color;
            }
            if (!isNullOrUndefined(shapeAnnotation.fillColor)) {
                const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(shapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)) {
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    squareAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    squareAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    squareAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                squareAnnotation.opacity = shapeAnnotation.opacity;
            }
            if (!isNullOrUndefined(shapeAnnotation.layer)) {
                squareAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(shapeAnnotation.layer);
            }
            const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
            lineBorder.width = shapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(shapeAnnotation.borderStyle);
            lineBorder.dash = shapeAnnotation.borderDashArray as number[];
            squareAnnotation.border = lineBorder;
            squareAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                squareAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = shapeAnnotation.comments;
            if (commentsDetails.length > 0) {
                for (let i: number = 0; i < commentsDetails.length; i++) {
                    squareAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                             squareAnnotation.bounds));
                }
            }
            const reviewDetails: PdfReview = shapeAnnotation.review;
            squareAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, squareAnnotation.bounds));
            if (!isNullOrUndefined(shapeAnnotation.borderStyle) && shapeAnnotation.borderStyle === 'Cloud') {
                const borderEffect: PdfBorderEffect = new PdfBorderEffect();
                borderEffect.style = PdfBorderEffectStyle.cloudy;
                borderEffect.intensity = shapeAnnotation.cloudIntensity;
                squareAnnotation.borderEffect = borderEffect;
                const rectDifferences: string[] = JSON.parse(shapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    squareAnnotation._dictionary.update('RD', rd);
                }
            }
            this.preserveIsLockProperty(shapeAnnotation, squareAnnotation);
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                squareAnnotation.setValues('CustomData', JSON.stringify(shapeAnnotation.customData));
            }
            if (shapeAnnotation.allowedInteractions && shapeAnnotation['allowedInteractions'] != null){
                squareAnnotation.setValues('AllowedInteractions', JSON.stringify(shapeAnnotation['allowedInteractions']));
            }
            if (shapeAnnotation.annotationSelectorSettings && shapeAnnotation['annotationSelectorSettings'] != null)
            {
                squareAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(shapeAnnotation['annotationSelectorSettings']));
            }
            if (shapeAnnotation.originalName) {
                squareAnnotation.name = shapeAnnotation.originalName;
            }
            if (!isNullOrUndefined(shapeAnnotation.isPrint)) {
                squareAnnotation._dictionary.set('IsPrint', shapeAnnotation.isPrint);
            }
            squareAnnotation.setAppearance(true);
            page.annotations.add(squareAnnotation);
        }
        else if (!isNullOrUndefined(shapeAnnotation.shapeAnnotationType) && shapeAnnotation.shapeAnnotationType === 'Circle') {
            const bounds: Rect = JSON.parse(shapeAnnotation.bounds as string);
            const left: number = !isNullOrUndefined(bounds.left) ? this.convertPixelToPoint(bounds.left) : 0;
            const top: number = !isNullOrUndefined(bounds.top) ? this.convertPixelToPoint(bounds.top) : 0;
            const width: number = !isNullOrUndefined(bounds.width) ? this.convertPixelToPoint(bounds.width) : 0;
            const height: number = !isNullOrUndefined(bounds.height) ? this.convertPixelToPoint(bounds.height) : 0;
            const cropValues : PointBase = this.getCropBoxValue(page, false);
            let cropX : number = 0;
            let cropY : number = 0;
            if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }
            else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }
            const circleAnnotation: PdfCircleAnnotation = new PdfCircleAnnotation(
                {x: cropX + left, y: cropY + top, width: width, height: height});
            lastAnnotation = circleAnnotation;
            if (!isNullOrUndefined(shapeAnnotation.note)) {
                circleAnnotation.text = shapeAnnotation.note.toString();
            }
            circleAnnotation.author = shapeAnnotation.author && shapeAnnotation.author.toString();
            circleAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(shapeAnnotation.subject)) {
                circleAnnotation.subject = shapeAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(shapeAnnotation.strokeColor)) {
                const strokeColor: { r: number; g: number; b: number } = JSON.parse(shapeAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                circleAnnotation.color = color;
            }
            if (!isNullOrUndefined(shapeAnnotation.fillColor)) {
                const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(shapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)) {
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    circleAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    circleAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    circleAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                circleAnnotation.opacity = shapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
            lineBorder.width = shapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(shapeAnnotation.borderStyle);
            lineBorder.dash = shapeAnnotation.borderDashArray as number[];
            circleAnnotation.border = lineBorder;
            circleAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                circleAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = shapeAnnotation.comments;
            if (commentsDetails.length > 0) {
                for (let i: number = 0; i < commentsDetails.length; i++) {
                    circleAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                             circleAnnotation.bounds));
                }
            }
            const reviewDetails: PdfReview = shapeAnnotation.review;
            circleAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, circleAnnotation.bounds));
            if (!isNullOrUndefined(shapeAnnotation.borderStyle) && shapeAnnotation.borderStyle === 'Cloud') {
                const borderEffect: PdfBorderEffect = new PdfBorderEffect();
                borderEffect.style = PdfBorderEffectStyle.cloudy;
                borderEffect.intensity = shapeAnnotation.cloudIntensity;
                circleAnnotation.borderEffect = borderEffect;
                const rectDifferences: string[] = JSON.parse(shapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    circleAnnotation._dictionary.update('RD', rd);
                }
            }
            this.preserveIsLockProperty(shapeAnnotation, circleAnnotation);
            if (!isNullOrUndefined(shapeAnnotation.layer)) {
                circleAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(shapeAnnotation.layer);
            }
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                circleAnnotation.setValues('CustomData', JSON.stringify(shapeAnnotation.customData));
            }
            if (shapeAnnotation.allowedInteractions && shapeAnnotation['allowedInteractions'] != null){
                circleAnnotation.setValues('AllowedInteractions', JSON.stringify(shapeAnnotation['allowedInteractions']));
            }
            if (shapeAnnotation.annotationSelectorSettings && shapeAnnotation['annotationSelectorSettings'] != null)
            {
                circleAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(shapeAnnotation['annotationSelectorSettings']));
            }
            if (shapeAnnotation.originalName) {
                circleAnnotation.name = shapeAnnotation.originalName;
            }
            if (!isNullOrUndefined(shapeAnnotation.isPrint)) {
                circleAnnotation._dictionary.set('IsPrint', shapeAnnotation.isPrint);
            }
            circleAnnotation.setAppearance(true);
            page.annotations.add(circleAnnotation);
        }
        else if (!isNullOrUndefined(shapeAnnotation.shapeAnnotationType) && shapeAnnotation.shapeAnnotationType === 'Polygon') {
            const points: PointModel[] = JSON.parse(shapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const bounds: Rect = JSON.parse(shapeAnnotation.bounds as string);
            if (isNullOrUndefined(bounds.left)) {
                (shapeAnnotation.bounds as IRendererBoundsPayload).left = 0;
            }
            if (isNullOrUndefined(bounds.top)) {
                (shapeAnnotation.bounds as IRendererBoundsPayload).top = 0;
            }
            const left: number = this.convertPixelToPoint(bounds.left);
            const top: number = this.convertPixelToPoint(bounds.top);
            const width: number = this.convertPixelToPoint(bounds.width);
            const height: number = this.convertPixelToPoint(bounds.height);
            const polygonAnnotation: PdfPolygonAnnotation = new PdfPolygonAnnotation(linePoints);
            lastAnnotation = polygonAnnotation;
            polygonAnnotation.bounds = new Rect(left, top, width, height);
            if (!isNullOrUndefined(shapeAnnotation.note)) {
                polygonAnnotation.text = shapeAnnotation.note.toString();
            }
            polygonAnnotation.author = shapeAnnotation.author && shapeAnnotation.author.toString();
            if (!isNullOrUndefined(shapeAnnotation.subject)) {
                polygonAnnotation.subject = shapeAnnotation.subject.toString();
            }
            polygonAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(shapeAnnotation.strokeColor)) {
                const strokeColor: { r: number; g: number; b: number } = JSON.parse(shapeAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                polygonAnnotation.color = color;
            }
            if (!isNullOrUndefined(shapeAnnotation.fillColor)) {
                const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(shapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)){
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    polygonAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    polygonAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    polygonAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                polygonAnnotation.opacity = shapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
            lineBorder.width = shapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(shapeAnnotation.borderStyle);
            lineBorder.dash = shapeAnnotation.borderDashArray as number[];
            polygonAnnotation.border = lineBorder;
            polygonAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                polygonAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = shapeAnnotation.comments;
            if (commentsDetails.length > 0) {
                for (let i: number = 0; i < commentsDetails.length; i++) {
                    polygonAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                              polygonAnnotation.bounds));
                }
            }
            const reviewDetails: PdfReview = shapeAnnotation.review;
            polygonAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, polygonAnnotation.bounds));
            if (!isNullOrUndefined(shapeAnnotation.borderStyle) && shapeAnnotation.borderStyle === 'Cloud') {
                const borderEffect: PdfBorderEffect = new PdfBorderEffect();
                borderEffect.style = PdfBorderEffectStyle.cloudy;
                borderEffect.intensity = shapeAnnotation.cloudIntensity;
                polygonAnnotation.borderEffect = borderEffect;
                const rectDifferences: string[] = JSON.parse(shapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    polygonAnnotation._dictionary.update('RD', rd);
                }
            }
            this.preserveIsLockProperty(shapeAnnotation, polygonAnnotation);
            if (!isNullOrUndefined(shapeAnnotation.layer)) {
                polygonAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(shapeAnnotation.layer);
            }
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                polygonAnnotation.setValues('CustomData', JSON.stringify(shapeAnnotation.customData));
            }
            if (!isNullOrUndefined(shapeAnnotation.allowedInteractions)) {
                polygonAnnotation.setValues('AllowedInteractions', JSON.stringify(shapeAnnotation.allowedInteractions));
            }
            if (shapeAnnotation.annotationSelectorSettings && shapeAnnotation['annotationSelectorSettings'] != null)
            {
                polygonAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(shapeAnnotation['annotationSelectorSettings']));
            }
            if (shapeAnnotation.originalName) {
                polygonAnnotation.name = shapeAnnotation.originalName;
            }
            if (!isNullOrUndefined(shapeAnnotation.isPrint)) {
                polygonAnnotation._dictionary.set('IsPrint', shapeAnnotation.isPrint);
            }
            polygonAnnotation.setAppearance(true);
            page.annotations.add(polygonAnnotation);
        }
        else if (!isNullOrUndefined(shapeAnnotation.shapeAnnotationType) && shapeAnnotation.shapeAnnotationType === 'Polyline') {
            const points: PointModel[] = JSON.parse(shapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const bounds: Rect = JSON.parse(shapeAnnotation.bounds as string);
            const polylineAnnotation: PdfPolyLineAnnotation = new PdfPolyLineAnnotation(linePoints);
            lastAnnotation = polylineAnnotation;
            polylineAnnotation.bounds = new Rect(
                this.convertPixelToPoint(bounds.left ? bounds.left : 0),
                this.convertPixelToPoint(bounds.top ? bounds.top : 0),
                this.convertPixelToPoint(bounds.width ? bounds.width : 0),
                this.convertPixelToPoint(bounds.height ? bounds.height : 0)
            );
            if (!isNullOrUndefined(shapeAnnotation.note)) {
                polylineAnnotation.text = shapeAnnotation.note.toString();
            }
            polylineAnnotation.author = shapeAnnotation.author && shapeAnnotation.author.toString();
            if (!isNullOrUndefined(shapeAnnotation.subject)) {
                polylineAnnotation.subject = shapeAnnotation.subject.toString();
            }
            polylineAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(shapeAnnotation.strokeColor)) {
                const strokeColor: { r: number; g: number; b: number } = JSON.parse(shapeAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                polylineAnnotation.color = color;
            }
            //A polyline is stroke-only: an empty fill colour means "no fill" and must not be parsed.
            if (!isNullOrUndefined(shapeAnnotation.fillColor) && shapeAnnotation.fillColor !== '') {
                const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(shapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)){
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    polylineAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    polylineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    polylineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                polylineAnnotation.opacity = shapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
            lineBorder.width = shapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(shapeAnnotation.borderStyle);
            lineBorder.dash = shapeAnnotation.borderDashArray as number[];
            polylineAnnotation.border = lineBorder;
            polylineAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            polylineAnnotation.beginLineStyle = this.getLineEndingStyle(shapeAnnotation.lineHeadStart);
            polylineAnnotation.endLineStyle = this.getLineEndingStyle(shapeAnnotation.lineHeadEnd);
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                polylineAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = shapeAnnotation.comments;
            if (commentsDetails.length > 0) {
                for (let i: number = 0; i < commentsDetails.length; i++) {
                    polylineAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                               polylineAnnotation.bounds));
                }
            }
            const reviewDetails: PdfReview = shapeAnnotation.review;
            polylineAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, polylineAnnotation.bounds));
            if (!isNullOrUndefined(shapeAnnotation.borderStyle) && shapeAnnotation.borderStyle === 'Cloud') {
                const dictionary: _PdfDictionary = new _PdfDictionary(page._crossReference);
                dictionary.update('S', _PdfName.get('C'));
                dictionary.update('I', shapeAnnotation.cloudIntensity);
                polylineAnnotation._dictionary.update('BE', dictionary);
                const rectDifferences: string[] = JSON.parse(shapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    polylineAnnotation._dictionary.update('RD', rd);
                }
            }
            this.preserveIsLockProperty(shapeAnnotation, polylineAnnotation);
            polylineAnnotation.setAppearance(true);
            if (!isNullOrUndefined(shapeAnnotation.layer)) {
                polylineAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(shapeAnnotation.layer);
            }
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                polylineAnnotation.setValues('CustomData', JSON.stringify(shapeAnnotation.customData));
            }
            if (!isNullOrUndefined(shapeAnnotation.allowedInteractions)) {
                polylineAnnotation.setValues('AllowedInteractions', JSON.stringify(shapeAnnotation.allowedInteractions));
            }
            if (shapeAnnotation.annotationSelectorSettings && shapeAnnotation['annotationSelectorSettings'] != null)
            {
                polylineAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(shapeAnnotation['annotationSelectorSettings']));
            }
            if (shapeAnnotation.originalName) {
                polylineAnnotation.name = shapeAnnotation.originalName;
            }
            if (!isNullOrUndefined(shapeAnnotation.isPrint)) {
                polylineAnnotation._dictionary.set('IsPrint', shapeAnnotation.isPrint);
            }
            page.annotations.add(polylineAnnotation);
        }
        if (!isNullOrUndefined(shapeAnnotation.enableShapeLabel)  && shapeAnnotation.enableShapeLabel ) {
            this.addLabelToAnnotations(shapeAnnotation, page);
        }
        if (isSpecificExport && !isNullOrUndefined(lastAnnotation)) {
            return lastAnnotation;
        }
        return undefined;
    }

    /**
     * @param {IShapeAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @private
     * @returns {void}
     */
    public updateShape(details: IShapeAnnotationPayload, page: PdfPage): void {
        const shapeAnnotation: IShapeAnnotationPayload = details;
        const isLock: boolean = this.checkAnnotationLock(shapeAnnotation);
        const pageNo: number = parseInt(shapeAnnotation['pageNumber'].toString(), 10);
        const annotationIndex: number = parseInt(shapeAnnotation['annotationIndex'].toString(), 10);
        const shapeLabelName: string = shapeAnnotation['shapeLabelName'];
        let annotation: PdfAnnotation;
        let shapeLableAnnotation: PdfAnnotation;
        const pdfAnnotations: PdfAnnotationCollection = page.annotations;
        const matchedAnnotation: IAnnotationList =
            this.pdfViewerBase.pdfAnnotationList.find((item: IAnnotationList) => item.annotationIndex === annotationIndex &&
                item.pageIndex === pageNo);
        for (let i: number = 0; i < pdfAnnotations.count; i++) {
            const currentAnnotation: PdfAnnotation = page.annotations.at(i);
            if (currentAnnotation._dictionary.objId === matchedAnnotation.annotation._dictionary.objId) {
                annotation = currentAnnotation;
                break;
            }
        }
        const matchedShapeLabelAnnotation: IAnnotationList =
            this.pdfViewerBase.pdfAnnotationList.find((item: IAnnotationList) => item.annotation.name === shapeLabelName);
        if (matchedShapeLabelAnnotation) {
            for (let i: number = 0; i < pdfAnnotations.count; i++) {
                const currentAnnotation: PdfAnnotation = page.annotations.at(i);
                if (currentAnnotation._dictionary.objId === matchedShapeLabelAnnotation.annotation._dictionary.objId) {
                    shapeLableAnnotation = currentAnnotation;
                    break;
                }
            }
        }
        if (!isNullOrUndefined(shapeAnnotation.shapeAnnotationType) && shapeAnnotation.shapeAnnotationType === 'Line' && (annotation instanceof PdfLineAnnotation)) {
            const points: PointModel[] = JSON.parse(shapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const lineAnnotation: PdfLineAnnotation = annotation;
            lineAnnotation.linePoints = linePoints;
            if (!isNullOrUndefined(shapeAnnotation.note)) {
                lineAnnotation.text = shapeAnnotation.note.toString();
            }
            lineAnnotation.author = shapeAnnotation.author && shapeAnnotation.author.toString();
            lineAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(shapeAnnotation.subject)) {
                lineAnnotation.subject = shapeAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(shapeAnnotation.strokeColor)) {
                const strokeColor: { [key: string]: number } = JSON.parse(shapeAnnotation.strokeColor);
                const color: PdfColor = { r: strokeColor.r, g: strokeColor.g, b: strokeColor.b };
                lineAnnotation.color = color;
            }
            if (!isNullOrUndefined(shapeAnnotation.fillColor)) {
                const fillColor: { [key: string]: number } = JSON.parse(shapeAnnotation.fillColor);
                if (!isNullOrUndefined(fillColor.r) && !isNullOrUndefined(fillColor.g) && !isNullOrUndefined(fillColor.b) &&
                    !isNullOrUndefined(fillColor.a) && fillColor.a > 0) {
                    const innerColor: PdfColor = { r: fillColor.r, g: fillColor.g, b: fillColor.b };
                    lineAnnotation.innerColor = innerColor;
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                lineAnnotation.opacity = shapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = lineAnnotation.border;
            lineBorder.width = shapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(shapeAnnotation.borderStyle);
            lineBorder.dash = shapeAnnotation.borderDashArray as number[];
            lineAnnotation.border = lineBorder;
            lineAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            lineAnnotation.lineEndingStyle.begin = this.getLineEndingStyle(shapeAnnotation.lineHeadStart);
            lineAnnotation.lineEndingStyle.end = this.getLineEndingStyle(shapeAnnotation.lineHeadEnd);
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                lineAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = shapeAnnotation.comments;
            const bounds: { left: number; top: number; width: number; height: number } = JSON.parse(shapeAnnotation.bounds as string);
            lineAnnotation.bounds.height = bounds.height;
            lineAnnotation.bounds.width = bounds.width;
            lineAnnotation.bounds.x = bounds.left;
            lineAnnotation.bounds.y = bounds.top;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(lineAnnotation.comments, commentsDetails, lineAnnotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(lineAnnotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        lineAnnotation.comments.add(this.addCommentsCollection(detail, lineAnnotation.bounds));
                    }
                }
            }
            const reviewDetails: PdfReview = shapeAnnotation.review;
            this.updateReviewCollections(lineAnnotation, reviewDetails, lineAnnotation.bounds);
            this.preserveIsLockProperty(shapeAnnotation, lineAnnotation);
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                lineAnnotation.setValues('CustomData', JSON.stringify(shapeAnnotation.customData));
            }
            if (!isNullOrUndefined(shapeAnnotation.layer)) {
                lineAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(shapeAnnotation.layer);
            }
            if (shapeAnnotation.allowedInteractions && shapeAnnotation['allowedInteractions'] != null) {
                lineAnnotation.setValues('AllowedInteractions', JSON.stringify(shapeAnnotation['allowedInteractions']));
            }
            if (this.shouldRegenerateAppearance(shapeAnnotation as IAnnotationItem)) {
                lineAnnotation.setAppearance(true);
            }
            lineAnnotation._dictionary._updated = true;
        }
        else if (!isNullOrUndefined(shapeAnnotation.shapeAnnotationType) && shapeAnnotation.shapeAnnotationType === 'Square' && (annotation instanceof PdfSquareAnnotation || annotation instanceof PdfRectangleAnnotation)) {
            const bounds: Rect = JSON.parse(shapeAnnotation.bounds as string);
            if (isNullOrUndefined(bounds.left)) {
                (shapeAnnotation.bounds as IRendererBoundsPayload).left = 0;
            }
            if (isNullOrUndefined(bounds.top)) {
                (shapeAnnotation.bounds as IRendererBoundsPayload).top = 0;
            }
            const cropValues: PointBase = this.getCropBoxValue(page, false);
            const left: number = this.convertPixelToPoint(bounds.left);
            const top: number = this.convertPixelToPoint(bounds.top);
            const width: number = this.convertPixelToPoint(bounds.width);
            const height: number = this.convertPixelToPoint(bounds.height);
            let cropX: number = 0;
            let cropY: number = 0;
            if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }

            else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }
            const squareAnnotation: PdfSquareAnnotation = annotation as PdfSquareAnnotation;
            const x: number = cropX + left;
            const y: number = cropY + top;
            squareAnnotation.bounds = { x: x, y: y, width: width, height: height };
            if (!isNullOrUndefined(shapeAnnotation.note)) {
                squareAnnotation.text = shapeAnnotation.note.toString();
            }
            squareAnnotation.author = shapeAnnotation.author && shapeAnnotation.author.toString();
            squareAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(shapeAnnotation.subject)) {
                squareAnnotation.subject = shapeAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(shapeAnnotation.strokeColor)) {
                const strokeColor: { [key: string]: number } = JSON.parse(shapeAnnotation.strokeColor);
                const color: PdfColor = { r: strokeColor.r, g: strokeColor.g, b: strokeColor.b };
                squareAnnotation.color = color;
            }
            if (!isNullOrUndefined(shapeAnnotation.fillColor)) {
                const fillColor: { [key: string]: number } = JSON.parse(shapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)) {
                    const innerColor: PdfColor = { r: fillColor.r, g: fillColor.g, b: fillColor.b };
                    squareAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    squareAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    squareAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                squareAnnotation.opacity = shapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = squareAnnotation.border;
            lineBorder.width = shapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(shapeAnnotation.borderStyle);
            lineBorder.dash = shapeAnnotation.borderDashArray as number[];
            squareAnnotation.border = lineBorder;
            squareAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                squareAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = shapeAnnotation.comments;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(squareAnnotation.comments, commentsDetails, squareAnnotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(squareAnnotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        squareAnnotation.comments.add(this.addCommentsCollection(detail, squareAnnotation.bounds));
                    }
                }
            }
            const reviewDetails: PdfReview = shapeAnnotation.review;
            this.updateReviewCollections(squareAnnotation, reviewDetails, squareAnnotation.bounds);
            if (!isNullOrUndefined(shapeAnnotation.borderStyle) && shapeAnnotation.borderStyle === 'Cloud') {
                const borderEffect: PdfBorderEffect = squareAnnotation.borderEffect;
                borderEffect.style = PdfBorderEffectStyle.cloudy;
                borderEffect.intensity = shapeAnnotation.cloudIntensity;
                squareAnnotation.borderEffect = borderEffect;
                const rectDifferences: string[] = JSON.parse(shapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    squareAnnotation._dictionary.update('RD', rd);
                }
            }
            else if (!isNullOrUndefined(squareAnnotation.borderEffect) &&
                     squareAnnotation.borderEffect.style === PdfBorderEffectStyle.cloudy) {
                squareAnnotation.borderEffect.style = PdfBorderEffectStyle.solid;
            }
            this.preserveIsLockProperty(shapeAnnotation, squareAnnotation);
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                squareAnnotation.setValues('CustomData', JSON.stringify(shapeAnnotation.customData));
            }
            if (shapeAnnotation.allowedInteractions && shapeAnnotation['allowedInteractions'] != null) {
                squareAnnotation.setValues('AllowedInteractions', JSON.stringify(shapeAnnotation['allowedInteractions']));
            }
            if (!isNullOrUndefined(shapeAnnotation.layer)) {
                squareAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(shapeAnnotation.layer);
            }
            if (this.shouldRegenerateAppearance(shapeAnnotation as IAnnotationItem)) {
                squareAnnotation.setAppearance(true);
            }
            squareAnnotation._dictionary._updated = true;
        }
        else if (!isNullOrUndefined(shapeAnnotation.shapeAnnotationType) && shapeAnnotation.shapeAnnotationType === 'Circle' && (annotation instanceof PdfCircleAnnotation || annotation instanceof PdfEllipseAnnotation)) {
            const bounds: Rect = JSON.parse(shapeAnnotation.bounds as string);
            const left: number = !isNullOrUndefined(bounds.left) ? this.convertPixelToPoint(bounds.left) : 0;
            const top: number = !isNullOrUndefined(bounds.top) ? this.convertPixelToPoint(bounds.top) : 0;
            const width: number = !isNullOrUndefined(bounds.width) ? this.convertPixelToPoint(bounds.width) : 0;
            const height: number = !isNullOrUndefined(bounds.height) ? this.convertPixelToPoint(bounds.height) : 0;
            const cropValues : PointBase = this.getCropBoxValue(page, false);
            let cropX : number = 0;
            let cropY : number = 0;
            if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }
            else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }
            const circleAnnotation: PdfCircleAnnotation = annotation as PdfCircleAnnotation;
            const x: number = cropX + left;
            const y: number = cropY + top;
            circleAnnotation.bounds = {x: x, y: y, width: width, height: height};
            if (!isNullOrUndefined(shapeAnnotation.note)) {
                circleAnnotation.text = shapeAnnotation.note.toString();
            }
            circleAnnotation.author = shapeAnnotation.author && shapeAnnotation.author.toString();
            circleAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(shapeAnnotation.subject)) {
                circleAnnotation.subject = shapeAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(shapeAnnotation.strokeColor)) {
                const strokeColor: { [key: string]: number } = JSON.parse(shapeAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                circleAnnotation.color = color;
            }
            if (!isNullOrUndefined(shapeAnnotation.fillColor)) {
                const fillColor: { [key: string]: number } = JSON.parse(shapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)){
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    circleAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    circleAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    circleAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                circleAnnotation.opacity = shapeAnnotation.opacity;
            }
            if (!isNullOrUndefined(shapeAnnotation.layer)) {
                circleAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(shapeAnnotation.layer);
            }
            const lineBorder: PdfAnnotationBorder = circleAnnotation.border;
            lineBorder.width = shapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(shapeAnnotation.borderStyle);
            lineBorder.dash = shapeAnnotation.borderDashArray as number[];
            circleAnnotation.border = lineBorder;
            circleAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                circleAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = shapeAnnotation.comments;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(circleAnnotation.comments, commentsDetails, circleAnnotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(circleAnnotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        circleAnnotation.comments.add(this.addCommentsCollection(detail, circleAnnotation.bounds));
                    }
                }
            }
            const reviewDetails: PdfReview = shapeAnnotation.review;
            this.updateReviewCollections(circleAnnotation, reviewDetails, circleAnnotation.bounds);
            if (!isNullOrUndefined(shapeAnnotation.borderStyle) && shapeAnnotation.borderStyle === 'Cloud') {
                const borderEffect: PdfBorderEffect = circleAnnotation.borderEffect;
                borderEffect.style = PdfBorderEffectStyle.cloudy;
                borderEffect.intensity = shapeAnnotation.cloudIntensity;
                circleAnnotation.borderEffect = borderEffect;
                const rectDifferences: string[] = JSON.parse(shapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    circleAnnotation._dictionary.update('RD', rd);
                }
            }
            else if (!isNullOrUndefined(circleAnnotation.borderEffect) &&
                     circleAnnotation.borderEffect.style === PdfBorderEffectStyle.cloudy) {
                circleAnnotation.borderEffect.style = PdfBorderEffectStyle.solid;
            }
            this.preserveIsLockProperty(shapeAnnotation, circleAnnotation);
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                circleAnnotation.setValues('CustomData', JSON.stringify(shapeAnnotation.customData));
            }
            if (shapeAnnotation.allowedInteractions && shapeAnnotation['allowedInteractions'] != null){
                circleAnnotation.setValues('AllowedInteractions', JSON.stringify(shapeAnnotation['allowedInteractions']));
            }
            if (this.shouldRegenerateAppearance(shapeAnnotation as IAnnotationItem)) {
                circleAnnotation.setAppearance(true);
            }
            circleAnnotation._dictionary._updated = true;
        }
        else if (!isNullOrUndefined(shapeAnnotation.shapeAnnotationType) && shapeAnnotation.shapeAnnotationType === 'Polygon' && (annotation instanceof PdfPolygonAnnotation)) {
            const points: PointModel[] = JSON.parse(shapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const bounds: Rect = JSON.parse(shapeAnnotation.bounds as string);
            if (isNullOrUndefined(bounds.left)) {
                (shapeAnnotation.bounds as IRendererBoundsPayload).left = 0;
            }
            if (isNullOrUndefined(bounds.top)) {
                (shapeAnnotation.bounds as IRendererBoundsPayload).top = 0;
            }
            const left: number = this.convertPixelToPoint(bounds.left);
            const top: number = this.convertPixelToPoint(bounds.top);
            const width: number = this.convertPixelToPoint(bounds.width);
            const height: number = this.convertPixelToPoint(bounds.height);
            const polygonAnnotation: PdfPolygonAnnotation = annotation;
            polygonAnnotation._points = linePoints;
            polygonAnnotation.bounds = {x: left, y: top, width: width, height: height};
            if (!isNullOrUndefined(shapeAnnotation.note)) {
                polygonAnnotation.text = shapeAnnotation.note.toString();
            }
            polygonAnnotation.author = shapeAnnotation.author && shapeAnnotation.author.toString();
            if (!isNullOrUndefined(shapeAnnotation.subject)) {
                polygonAnnotation.subject = shapeAnnotation.subject.toString();
            }
            polygonAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(shapeAnnotation.strokeColor)) {
                const strokeColor: { [key: string]: number } = JSON.parse(shapeAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                polygonAnnotation.color = color;
            }
            if (!isNullOrUndefined(shapeAnnotation.fillColor)) {
                const fillColor: { [key: string]: number } = JSON.parse(shapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)){
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    polygonAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    polygonAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    polygonAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                polygonAnnotation.opacity = shapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = polygonAnnotation.border;
            lineBorder.width = shapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(shapeAnnotation.borderStyle);
            lineBorder.dash = shapeAnnotation.borderDashArray as number[];
            polygonAnnotation.border = lineBorder;
            polygonAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                polygonAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = shapeAnnotation.comments;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(polygonAnnotation.comments, commentsDetails, polygonAnnotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(polygonAnnotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        polygonAnnotation.comments.add(this.addCommentsCollection(detail, polygonAnnotation.bounds));
                    }
                }
            }
            const reviewDetails: PdfReview = shapeAnnotation.review;
            this.updateReviewCollections(polygonAnnotation, reviewDetails, polygonAnnotation.bounds);
            if (!isNullOrUndefined(shapeAnnotation.borderStyle) && shapeAnnotation.borderStyle === 'Cloud') {
                const borderEffect: PdfBorderEffect = polygonAnnotation.borderEffect;
                borderEffect.style = PdfBorderEffectStyle.cloudy;
                borderEffect.intensity = shapeAnnotation.cloudIntensity;
                polygonAnnotation.borderEffect = borderEffect;
                const rectDifferences: string[] = JSON.parse(shapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    polygonAnnotation._dictionary.update('RD', rd);
                }
            }
            else if (!isNullOrUndefined(polygonAnnotation.borderEffect)
                     && polygonAnnotation.borderEffect.style === PdfBorderEffectStyle.cloudy) {
                polygonAnnotation.borderEffect.style = PdfBorderEffectStyle.solid;
            }
            this.preserveIsLockProperty(shapeAnnotation, polygonAnnotation);
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                polygonAnnotation.setValues('CustomData', JSON.stringify(shapeAnnotation.customData));
            }
            if (!isNullOrUndefined(shapeAnnotation.allowedInteractions)) {
                polygonAnnotation.setValues('AllowedInteractions', JSON.stringify(shapeAnnotation.allowedInteractions));
            }
            if (!isNullOrUndefined(shapeAnnotation.layer)) {
                polygonAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(shapeAnnotation.layer);
            }
            if (this.shouldRegenerateAppearance(shapeAnnotation as IAnnotationItem)) {
                polygonAnnotation.setAppearance(true);
            }
            polygonAnnotation._dictionary._updated = true;
        }
        else if (!isNullOrUndefined(shapeAnnotation.shapeAnnotationType) && shapeAnnotation.shapeAnnotationType === 'Polyline' && (annotation instanceof PdfPolyLineAnnotation)) {
            const points: PointModel[] = JSON.parse(shapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const bounds: Rect = JSON.parse(shapeAnnotation.bounds as string);
            const polylineAnnotation: PdfPolyLineAnnotation = annotation;
            polylineAnnotation._points = linePoints;
            polylineAnnotation.bounds = {
                x: this.convertPixelToPoint(bounds.left ? bounds.left : 0),
                y: this.convertPixelToPoint(bounds.top ? bounds.top : 0),
                width: this.convertPixelToPoint(bounds.width ? bounds.width : 0),
                height: this.convertPixelToPoint(bounds.height ? bounds.height : 0) };
            if (!isNullOrUndefined(shapeAnnotation.note)) {
                polylineAnnotation.text = shapeAnnotation.note.toString();
            }
            polylineAnnotation.author = shapeAnnotation.author && shapeAnnotation.author.toString();
            if (!isNullOrUndefined(shapeAnnotation.subject)) {
                polylineAnnotation.subject = shapeAnnotation.subject.toString();
            }
            polylineAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(shapeAnnotation.strokeColor)) {
                const strokeColor: { [key: string]: number } = JSON.parse(shapeAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                polylineAnnotation.color = color;
            }
            if (!isNullOrUndefined(shapeAnnotation.fillColor)) {
                const fillColor: { [key: string]: number } = JSON.parse(shapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)){
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    polylineAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    polylineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    polylineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                polylineAnnotation.opacity = shapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = polylineAnnotation.border;
            lineBorder.width = shapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(shapeAnnotation.borderStyle);
            lineBorder.dash = shapeAnnotation.borderDashArray as number[];
            polylineAnnotation.border = lineBorder;
            polylineAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            polylineAnnotation.beginLineStyle = this.getLineEndingStyle(shapeAnnotation.lineHeadStart);
            polylineAnnotation.endLineStyle = this.getLineEndingStyle(shapeAnnotation.lineHeadEnd);
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                polylineAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = shapeAnnotation.comments;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(polylineAnnotation.comments, commentsDetails, polylineAnnotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(polylineAnnotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        polylineAnnotation.comments.add(this.addCommentsCollection(detail, polylineAnnotation.bounds));
                    }
                }
            }
            const reviewDetails: PdfReview = shapeAnnotation.review;
            this.updateReviewCollections(polylineAnnotation, reviewDetails, polylineAnnotation.bounds);
            if (!isNullOrUndefined(shapeAnnotation.borderStyle) && shapeAnnotation.borderStyle === 'Cloud') {
                const dictionary: _PdfDictionary = polylineAnnotation._dictionary;
                dictionary.update('S', _PdfName.get('C'));
                dictionary.update('I', shapeAnnotation.cloudIntensity);
                polylineAnnotation._dictionary.update('BE', dictionary);
                const rectDifferences: string[] = JSON.parse(shapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    polylineAnnotation._dictionary.update('RD', rd);
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.layer)) {
                polylineAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(shapeAnnotation.layer);
            }
            this.preserveIsLockProperty(shapeAnnotation, polylineAnnotation);
            if (this.shouldRegenerateAppearance(shapeAnnotation as IAnnotationItem)) {
                polylineAnnotation.setAppearance(true);
            }
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                polylineAnnotation.setValues('CustomData', JSON.stringify(shapeAnnotation.customData));
            }
            if (!isNullOrUndefined(shapeAnnotation.allowedInteractions)) {
                polylineAnnotation.setValues('AllowedInteractions', JSON.stringify(shapeAnnotation.allowedInteractions));
            }
            polylineAnnotation._dictionary._updated = true;
        }
        if (!isNullOrUndefined(shapeAnnotation.enableShapeLabel)  && shapeAnnotation.enableShapeLabel &&
        (shapeLableAnnotation instanceof PdfFreeTextAnnotation)) {
            const labelBounds: { [Key: string]: number } = JSON.parse(shapeAnnotation.labelBounds.toString());
            const left: number = this.convertPixelToPoint(labelBounds.left);
            let top: number = this.convertPixelToPoint(labelBounds.top);
            if (shapeAnnotation.shapeAnnotationType === 'Line') {
                top = top - 5;
            }
            const labelWidth: number = this.convertPixelToPoint(labelBounds.width);
            const labelHeight: number = this.convertPixelToPoint(labelBounds.height);
            const freeTextAnnotation: PdfFreeTextAnnotation = shapeLableAnnotation;
            freeTextAnnotation.bounds = {x: left, y: top, width: labelWidth, height: labelHeight};
            freeTextAnnotation.author = shapeAnnotation.author;
            let dateValue: Date;
            if (!isNullOrUndefined(shapeAnnotation.modifiedDate) && !isNaN(Date.parse(shapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(shapeAnnotation.modifiedDate));
                freeTextAnnotation.modifiedDate = dateValue;
            }
            freeTextAnnotation._dictionary.set('NM', shapeAnnotation.annotName.toString() + 'freeText');
            freeTextAnnotation.lineEndingStyle = PdfLineEndingStyle.openArrow;
            freeTextAnnotation.annotationIntent = PdfAnnotationIntent.freeTextTypeWriter;
            let fontSize: number = 0;
            if (!isNullOrUndefined(shapeAnnotation.fontSize)) {
                fontSize = parseFloat(shapeAnnotation.fontSize.toString());
            }
            fontSize = !isNullOrUndefined(fontSize) && !isNaN(fontSize) && fontSize > 0 ? fontSize : 16;
            const modifiedFontSize: number = this.convertPixelToPoint(fontSize);
            const fontFamily: PdfFontFamily = this.getFontFamily(shapeAnnotation.fontFamily);
            const fontJson: { [key: string]: boolean } = {};
            const fontStyle: PdfFontStyle = this.getFontStyle(fontJson);
            freeTextAnnotation.font = new PdfStandardFont(fontFamily, modifiedFontSize, fontStyle);
            freeTextAnnotation.subject = 'Text Box';
            freeTextAnnotation.text = '';
            if (!isNullOrUndefined(shapeAnnotation.labelContent)) {
                if (shapeAnnotation.labelContent.toString() !== null) {
                    freeTextAnnotation.text = shapeAnnotation.labelContent.toString();
                }
            }
            freeTextAnnotation.rotationAngle = this.getRotateAngle(shapeAnnotation.rotateAngle);
            if (Object.prototype.hasOwnProperty.call(shapeAnnotation, 'thickness')) {
                if (!isNullOrUndefined(shapeAnnotation.thickness)) {
                    const thickness: number = parseInt(shapeAnnotation.thickness.toString(), 10);
                    freeTextAnnotation.border.width = thickness;
                }
            }
            freeTextAnnotation.opacity = 1.0;
            if (Object.prototype.hasOwnProperty.call(shapeAnnotation, 'opacity')) {
                if (!isNullOrUndefined(shapeAnnotation.opacity)) {
                    freeTextAnnotation.opacity = parseFloat(shapeAnnotation.opacity.toString());
                }
            }
            const color: { [key: string]: number } = JSON.parse(shapeAnnotation.labelBorderColor);
            const color1: PdfColor = {r: color.r, g: color.g, b: color.b};
            freeTextAnnotation.borderColor = color1;
            const fillColor: { [key: string]: number } = JSON.parse(shapeAnnotation.labelFillColor);
            const color2: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
            freeTextAnnotation.color = color2;
            const textMarkupColor: { [key: string]: number } = JSON.parse(shapeAnnotation.fontColor);
            const color3: PdfColor = {r: textMarkupColor.r, g: textMarkupColor.g, b: textMarkupColor.b};
            freeTextAnnotation.textMarkUpColor = color3;
            const commentsDetails: PdfComment[] = freeTextAnnotation.comments as unknown as PdfComment[];
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                for (let j: number = 0; j < freeTextAnnotation.comments.count; j++) {
                    const detail: PdfComment = commentsDetails.find((d: PdfComment) => d.commentsIndex === j);
                    if (detail && detail.commentStatus === 'ExistingModified') {
                        this.updateCommentsCollection(detail, freeTextAnnotation.comments.at(j), freeTextAnnotation.bounds);
                    }
                }
                // Step 2: Remove comments not present in commentsDetails
                for (let j: number = freeTextAnnotation.comments.count - 1; j >= 0; j--) {
                    if (validIndices.indexOf(j) === -1) {
                        freeTextAnnotation.comments.removeAt(j);
                    }
                }
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        freeTextAnnotation.comments.add(this.addCommentsCollection(detail, freeTextAnnotation.bounds));
                    }
                }
            }
            if (!isNullOrUndefined(shapeAnnotation.customData)) {
                freeTextAnnotation.setValues('CustomData', shapeAnnotation.customData as unknown as string);
            }
            freeTextAnnotation._dictionary._updated = true;
        }
    }

    /**
     * @param {ILinkAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @param {PdfDocument} loadedDocument - loadedDocument
     * @private
     * @returns {void}
     */
    public addLink(details: ILinkAnnotationPayload, page: PdfPage, loadedDocument: PdfDocument): void {
        const linkAnnotation: ILinkAnnotationPayload = details;
        if (!isNullOrUndefined(linkAnnotation.shapeAnnotationType) && linkAnnotation.shapeAnnotationType === 'Link') {
            const bounds: Rect = JSON.parse(linkAnnotation.bounds as string);
            if (isNullOrUndefined(bounds.left)) {
                (linkAnnotation.bounds as IRendererBoundsPayload).left = 0;
            }
            if (isNullOrUndefined(bounds.top)) {
                (linkAnnotation.bounds as IRendererBoundsPayload).top = 0;
            }
            const cropValues: PointBase = this.getCropBoxValue(page, false);
            const left: number = this.convertPixelToPoint(bounds.left);
            const top: number = this.convertPixelToPoint(bounds.top);
            const width: number = this.convertPixelToPoint(bounds.width);
            const height: number = this.convertPixelToPoint(bounds.height);
            let cropX: number = 0;
            let cropY: number = 0;
            if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }

            else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }
            if (!isNullOrUndefined(linkAnnotation.url) && linkAnnotation.url.trim() !== '') {
                const linkAnnotations: PdfUriAnnotation = new PdfUriAnnotation({ x: cropX + left, y: cropY + top,
                    width: width, height: height }, linkAnnotation.url);
                linkAnnotations._dictionary.set('NM', linkAnnotation.annotName.toString());
                if (!isNullOrUndefined(linkAnnotation.subject)) {
                    linkAnnotations.subject = linkAnnotation.subject.toString();
                }
                if (!isNullOrUndefined(linkAnnotation.strokeColor)) {
                    const strokeColor: { r: number; g: number; b: number; a: number } = JSON.parse(linkAnnotation.strokeColor);
                    const color: PdfColor = { r: strokeColor.r, g: strokeColor.g, b: strokeColor.b };
                    linkAnnotations.color = color;
                    if (strokeColor.a === 0) {
                        linkAnnotations.border.width = 0;
                    }
                }
                const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
                lineBorder.width = linkAnnotation.thickness;
                if (linkAnnotation.thickness === 0) {
                    linkAnnotations.border.width = linkAnnotation.thickness;
                }
                linkAnnotations.border = lineBorder;
                if (!isNullOrUndefined(linkAnnotation.layer)) {
                    linkAnnotations.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(linkAnnotation.layer);
                }
                linkAnnotations.setAppearance(true);
                page.annotations.add(linkAnnotations);
            }
            else if (!isNullOrUndefined(linkAnnotation.destinationPageIndex)) {
                const destinationPage: PdfPage = loadedDocument.getPage(parseInt(linkAnnotation.destinationPageIndex.toString(), 10));
                const destinationBounds: IPoint = JSON.parse(linkAnnotation.destinationLocation as string);
                if (isNullOrUndefined(destinationBounds.x)) {
                    (linkAnnotation.destinationLocation as IPoint).x = 0;
                }
                if (isNullOrUndefined(destinationBounds.y)) {
                    (linkAnnotation.destinationLocation as IPoint).y = 0;
                }
                const destinationCropValues: PointBase = this.getCropBoxValue(destinationPage, false);
                const destinationBoundsLeft: number = this.convertPixelToPoint(destinationBounds.x);
                const destinationBoundsTop: number = this.convertPixelToPoint(destinationBounds.y);
                let destinationBoundsCropX: number = 0;
                let destinationBoundsCropY: number = 0;
                if (destinationCropValues.x !== 0 && destinationCropValues.y !== 0 &&
                    destinationCropValues.x === destinationBoundsLeft) {
                    destinationBoundsCropX = destinationCropValues.x;
                    destinationBoundsCropY = destinationCropValues.y;
                }

                else if (destinationCropValues.x === 0 && destinationPage.cropBox[2] === destinationPage.size.width
                         && destinationCropValues.y === destinationPage.size.height) {
                    destinationBoundsCropX = destinationCropValues.x;
                    destinationBoundsCropY = destinationCropValues.y;
                }
                const linkAnnotations: PdfDocumentLinkAnnotation = new PdfDocumentLinkAnnotation({ x: cropX + left,
                    y: cropY + top, width: width, height: height });
                const destination: PdfDestination = new PdfDestination();
                destination.zoom = linkAnnotation.zoomValue;
                destination.page = destinationPage;
                destination.mode = PdfDestinationMode.location;
                destination.location = { x: destinationBoundsCropX + destinationBoundsLeft,
                    y: destinationBoundsCropY + destinationBoundsTop };
                linkAnnotations.destination = destination;
                linkAnnotations._dictionary.set('NM', linkAnnotation.annotName.toString());
                if (!isNullOrUndefined(linkAnnotation.subject)) {
                    linkAnnotations.subject = linkAnnotation.subject.toString();
                }
                if (!isNullOrUndefined(linkAnnotation.strokeColor)) {
                    const strokeColor: { r: number; g: number; b: number; a: number } = JSON.parse(linkAnnotation.strokeColor);
                    const color: PdfColor = { r: strokeColor.r, g: strokeColor.g, b: strokeColor.b };
                    linkAnnotations.color = color;
                    if (strokeColor.a === 0) {
                        linkAnnotations.border.width = 0;
                    }
                }
                const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
                lineBorder.width = linkAnnotation.thickness;
                if (linkAnnotation.thickness === 0) {
                    linkAnnotations.border.width = linkAnnotation.thickness;
                }
                if (!isNullOrUndefined(linkAnnotation.layer)) {
                    linkAnnotations.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(linkAnnotation.layer);
                }
                linkAnnotations.border = lineBorder;
                linkAnnotations.setAppearance(true);
                page.annotations.add(linkAnnotations);
            }
            else {
                const linkAnnotations: PdfDocumentLinkAnnotation = new PdfDocumentLinkAnnotation({ x: cropX + left,
                    y: cropY + top, width: width, height: height });
                const destination: PdfDestination = new PdfDestination();
                linkAnnotations.destination = destination;
                linkAnnotations._dictionary.set('NM', linkAnnotation.annotName.toString());
                if (!isNullOrUndefined(linkAnnotation.subject)) {
                    linkAnnotations.subject = linkAnnotation.subject.toString();
                }
                if (!isNullOrUndefined(linkAnnotation.strokeColor)) {
                    const strokeColor: { r: number; g: number; b: number; a: number } = JSON.parse(linkAnnotation.strokeColor);
                    const color: PdfColor = { r: strokeColor.r, g: strokeColor.g, b: strokeColor.b };
                    linkAnnotations.color = color;
                    if (strokeColor.a === 0) {
                        linkAnnotations.border.width = 0;
                    }
                }
                const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
                lineBorder.width = linkAnnotation.thickness;
                if (linkAnnotation.thickness === 0) {
                    linkAnnotations.border.width = linkAnnotation.thickness;
                }
                if (!isNullOrUndefined(linkAnnotation.layer)) {
                    linkAnnotations.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(linkAnnotation.layer);
                }
                linkAnnotations.border = lineBorder;
                linkAnnotations.setAppearance(true);
                page.annotations.add(linkAnnotations);
            }
        }
    }

    /**
     * @param {IRedactionAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @param {boolean} canRedact - canRedact
     * @param {boolean} isSpecificExport - export specific redact annotation
     * @private
     * @returns {PdfRedactionAnnotation} - returns redaction annotation
     */
    public addRedact(details: IRedactionAnnotationPayload, page: PdfPage, canRedact: boolean,
                     isSpecificExport?: boolean): PdfRedactionAnnotation {
        const redactionAnnotation: IRedactionAnnotationPayload = details;
        const isLock: boolean = this.checkAnnotationLock(redactionAnnotation);
        const parsedBounds: { left?: number; top?: number; x?: number; y?: number; width?: number; height?: number }[] =
            JSON.parse(redactionAnnotation.bounds as string);
        let left: number;
        let top: number;
        let width: number;
        let height: number;
        const boundsCollection: Rect[] = [];
        if (parsedBounds.length > 1) {
            for (let i: number = 0; i < parsedBounds.length; i++){
                const bound:  {[key: string]: number} = parsedBounds[parseInt(i.toString(), 10)];
                const cropValues: PointBase = this.getCropBoxValue(page, true);
                if (!isNullOrUndefined(bound['left']) || !isNullOrUndefined(bound['x'])){
                    const left: number = bound['left'] ? bound['left'] : bound['x'];
                    const top: number = bound['top'] ? bound['top'] : bound['y'];
                    boundsCollection.push(new Rect(cropValues.x + this.convertPixelToPoint(left), cropValues.y + this.convertPixelToPoint(top), Object.prototype.hasOwnProperty.call(bound, 'width') ? this.convertPixelToPoint(bound['width']) : 0, Object.prototype.hasOwnProperty.call(bound, 'height') ? this.convertPixelToPoint(bound['height']) : 0));
                }
            }
            left = this.convertPixelToPoint(boundsCollection[0].left);
            top = this.convertPixelToPoint(boundsCollection[0].top);
            width = this.convertPixelToPoint(boundsCollection[0].width);
            height = this.convertPixelToPoint(boundsCollection[0].height);
        } else {
            // The parsed payload is either a single bounds object or a one-element array
            // of bounds objects; `width` is only present on the object form.
            const boundShape: { left?: number; top?: number; x?: number; y?: number; width?: number; height?: number } =
                parsedBounds as { left?: number; top?: number; x?: number; y?: number; width?: number; height?: number };
            const singleBound: { left?: number; top?: number; x?: number; y?: number; width?: number; height?: number } =
                isNullOrUndefined(boundShape.width) ? parsedBounds[0] : boundShape;
            left = this.convertPixelToPoint(singleBound.left);
            top = this.convertPixelToPoint(singleBound.top);
            width = this.convertPixelToPoint(singleBound.width);
            height = this.convertPixelToPoint(singleBound.height);
        }
        const cropValues : PointBase = this.getCropBoxValue(page, false);
        let cropX : number = 0;
        let cropY : number = 0;
        if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        const redactAnnotation: PdfRedactionAnnotation = new PdfRedactionAnnotation({x: 0, y: 0, width: 0, height: 0});
        if (boundsCollection.length > 0) {
            redactAnnotation.bounds = { x: boundsCollection[0].x, y: boundsCollection[0].y,
                width: boundsCollection[0].width, height: boundsCollection[0].height };
        } else {
            redactAnnotation.bounds = { x: cropX + left, y: cropY + top,
                width: width, height: height };
        }
        if (!isNullOrUndefined(redactionAnnotation.note)) {
            redactAnnotation.text = redactionAnnotation.note.toString();
        }
        redactAnnotation.author = redactionAnnotation.author && redactionAnnotation.author.toString();
        redactAnnotation._dictionary.set('NM', redactionAnnotation.annotName.toString());
        if (!isNullOrUndefined(redactionAnnotation.subject)) {
            redactAnnotation.subject = redactionAnnotation.subject.toString();
        }

        // Redaction-specific properties
        redactAnnotation.opacity = canRedact ? 1 : redactionAnnotation.markerOpacity;
        if (!isNullOrUndefined(redactionAnnotation.fillColor)) {
            const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(redactionAnnotation.fillColor);
            if (!this.isTransparentColor(fillColor)) {
                const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                redactAnnotation.innerColor = innerColor;
            }
            if (fillColor.a < 1 && fillColor.a > 0) {
                redactAnnotation._dictionary.update('FillOpacity', fillColor.a);
                fillColor.a = 1;
            }
            else {
                redactAnnotation._dictionary.update('FillOpacity', fillColor.a);
            }
        }
        if (!isNullOrUndefined(redactionAnnotation.markerFillColor)) {
            const markerFillColor: { r: number; g: number; b: number; a: number } = JSON.parse(redactionAnnotation.markerFillColor);
            if (!this.isTransparentColor(markerFillColor)) {
                const innerColor: PdfColor = {r: markerFillColor.r, g: markerFillColor.g, b: markerFillColor.b};
                redactAnnotation.appearanceFillColor = innerColor;
            }
            if (markerFillColor.a < 1 && markerFillColor.a > 0) {
                redactAnnotation._dictionary.update('FillOpacity', markerFillColor.a);
                markerFillColor.a = 1;
            }
            else {
                redactAnnotation._dictionary.update('FillOpacity', markerFillColor.a);
            }
        }
        if (!isNullOrUndefined(redactionAnnotation.markerBorderColor) && !canRedact) {
            const markerBorderColor: { [key: string]: number } = JSON.parse(redactionAnnotation.markerBorderColor);
            const color: PdfColor = {r: markerBorderColor.r, g: markerBorderColor.g, b: markerBorderColor.b};
            redactAnnotation.borderColor = color;
        }
        redactAnnotation.overlayText = redactionAnnotation.overlayText + ' ';
        redactAnnotation.repeatText = redactionAnnotation.isRepeat;
        // Font properties
        if (!isNullOrUndefined(redactionAnnotation.fontColor)) {
            const fontColor: { [key: string]: number } = JSON.parse(redactionAnnotation.fontColor);
            const color: PdfColor = {r: fontColor.r, g: fontColor.g, b: fontColor.b};
            redactAnnotation.textColor = color;
        }
        const fontFamily: PdfFontFamily = this.getFontFamily(redactionAnnotation.fontFamily);
        redactAnnotation.font = new PdfStandardFont(fontFamily, (redactionAnnotation.fontSize) * 72 / 96);
        redactAnnotation.textAlignment = this.getPdfTextAlignment(redactionAnnotation.textAlign.toString().toLowerCase());
        const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
        lineBorder.width = redactionAnnotation.thickness;
        lineBorder.style = this.getBorderStyle(redactionAnnotation.borderStyle);
        lineBorder.dash = redactionAnnotation.borderDashArray as number[];
        redactAnnotation.border = lineBorder;
        redactAnnotation.rotationAngle = this.getRotateAngle(redactionAnnotation.rotateAngle);
        if (boundsCollection.length > 0){
            // Don't need to set bounds explicitly for text markup annotation
            const boundArrayCollection: Rectangle[] = [];
            for (let i: number = 0; i < boundsCollection.length; i++) {
                const { x, y, width, height } = boundsCollection[parseInt(i.toString(), 10)];
                if (x !== 0 && y !== 0 && width !== 0 && height !== 0) {
                    boundArrayCollection.push({x: x, y: y, width: width, height: height});
                }
            }
            redactAnnotation.boundsCollection = boundArrayCollection;
        }
        let dateValue: Date;
        if (!isNullOrUndefined(redactionAnnotation.modifiedDate) && !isNaN(Date.parse(redactionAnnotation.modifiedDate))) {
            dateValue = new Date(Date.parse(redactionAnnotation.modifiedDate));
            redactAnnotation.modifiedDate = dateValue;
        }
        const commentsDetails: PdfComment[] = redactionAnnotation.comments;
        if (commentsDetails.length > 0) {
            for (let i: number = 0; i < commentsDetails.length; i++) {
                redactAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                         redactAnnotation.bounds));
            }
        }
        const reviewDetails: PdfReview = redactionAnnotation.review;
        redactAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, redactAnnotation.bounds));
        if (!isNullOrUndefined(redactionAnnotation.isCloudShape) && redactionAnnotation.isCloudShape) {
            const borderEffect: PdfBorderEffect = new PdfBorderEffect();
            borderEffect.style = PdfBorderEffectStyle.cloudy;
            borderEffect.intensity = redactionAnnotation.cloudIntensity;
            const rectDifferences: string[] = JSON.parse(redactionAnnotation.rectangleDifference as string);
            if (rectDifferences && rectDifferences.length > 0) {
                const rd: number[] = this.getRDValues(rectDifferences);
                redactAnnotation._dictionary.update('RD', rd);
            }
        }
        this.preserveIsLockProperty(redactionAnnotation, redactAnnotation);
        if (!isNullOrUndefined(redactionAnnotation.customData)) {
            redactAnnotation.setValues('CustomData', JSON.stringify(redactionAnnotation.customData));
        }
        if (redactionAnnotation.allowedInteractions && redactionAnnotation['allowedInteractions'] != null){
            redactAnnotation.setValues('AllowedInteractions', JSON.stringify(redactionAnnotation['allowedInteractions']));
        }
        if (!isNullOrUndefined(redactionAnnotation.annotType)) {
            redactAnnotation.setValues('RedactionType', (redactionAnnotation.annotType));
        }
        if (redactionAnnotation.originalName) {
            redactAnnotation.name = redactionAnnotation.originalName;
        }
        if (!isNullOrUndefined(redactionAnnotation.isPrint)) {
            redactAnnotation._dictionary.set('IsPrint', redactionAnnotation.isPrint);
        }
        redactAnnotation.setAppearance(true);
        page.annotations.add(redactAnnotation);
        if (isSpecificExport) {
            return redactAnnotation;
        }
        return undefined;
    }

    /**
     * @param {IRedactionAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @param {boolean} canRedact - canRedact
     * @private
     * @returns {void}
     */
    public updateRedact(details: IRedactionAnnotationPayload, page: PdfPage, canRedact: boolean): void {
        const redactionAnnotation: IRedactionAnnotationPayload = details;
        const pageNo: number = parseInt(redactionAnnotation['pageNumber'].toString(), 10);
        const annotationIndex: number = parseInt(redactionAnnotation['annotationIndex'].toString(), 10);
        let annotation: PdfAnnotation;
        const pdfAnnotations: PdfAnnotationCollection = page.annotations;
        const matchedAnnotation: IAnnotationList =
            this.pdfViewerBase.pdfAnnotationList.find((item: IAnnotationList) => item.annotationIndex === annotationIndex &&
                item.pageIndex === pageNo);
        for (let i: number = 0; i < pdfAnnotations.count; i++) {
            const currentAnnotation: PdfAnnotation = page.annotations.at(i);
            if (currentAnnotation._dictionary.objId === matchedAnnotation.annotation._dictionary.objId) {
                annotation = currentAnnotation;
                break;
            }
        }
        const isLock: boolean = this.checkAnnotationLock(redactionAnnotation);
        const parsedBounds: { left?: number; top?: number; x?: number; y?: number; width?: number; height?: number }[] =
            JSON.parse(redactionAnnotation.bounds as string);
        let left: number;
        let top: number;
        let width: number;
        let height: number;
        const boundsCollection: Rect[] = [];
        if (parsedBounds.length > 1) {
            for (let i: number = 0; i < parsedBounds.length; i++){
                const bound:  {[key: string]: number} = parsedBounds[parseInt(i.toString(), 10)];
                const cropValues: PointBase = this.getCropBoxValue(page, true);
                if (!isNullOrUndefined(bound['left']) || !isNullOrUndefined(bound['x'])){
                    const left: number = bound['left'] ? bound['left'] : bound['x'];
                    const top: number = bound['top'] ? bound['top'] : bound['y'];
                    boundsCollection.push(new Rect(cropValues.x + this.convertPixelToPoint(left), cropValues.y + this.convertPixelToPoint(top), Object.prototype.hasOwnProperty.call(bound, 'width') ? this.convertPixelToPoint(bound['width']) : 0, Object.prototype.hasOwnProperty.call(bound, 'height') ? this.convertPixelToPoint(bound['height']) : 0));
                }
            }
            left = this.convertPixelToPoint(boundsCollection[0].left);
            top = this.convertPixelToPoint(boundsCollection[0].top);
            width = this.convertPixelToPoint(boundsCollection[0].width);
            height = this.convertPixelToPoint(boundsCollection[0].height);
        } else {
            // The parsed payload is either a single bounds object or a one-element array
            // of bounds objects; `width` is only present on the object form.
            const boundShape: { left?: number; top?: number; x?: number; y?: number; width?: number; height?: number } =
                parsedBounds as { left?: number; top?: number; x?: number; y?: number; width?: number; height?: number };
            const singleBound: { left?: number; top?: number; x?: number; y?: number; width?: number; height?: number } =
                isNullOrUndefined(boundShape.width) ? parsedBounds[0] : boundShape;
            left = this.convertPixelToPoint(singleBound.left);
            top = this.convertPixelToPoint(singleBound.top);
            width = this.convertPixelToPoint(singleBound.width);
            height = this.convertPixelToPoint(singleBound.height);
        }
        const cropValues : PointBase = this.getCropBoxValue(page, false);
        let cropX : number = 0;
        let cropY : number = 0;
        if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        if (annotation instanceof PdfRedactionAnnotation) {
            const redactAnnotation: PdfRedactionAnnotation = annotation;
            if (boundsCollection.length > 0) {
                redactAnnotation.bounds = {
                    x: boundsCollection[0].x, y: boundsCollection[0].y,
                    width: boundsCollection[0].width, height: boundsCollection[0].height
                };
            } else {
                redactAnnotation.bounds = {
                    x: cropX + left, y: cropY + top,
                    width: width, height: height
                };
            }
            if (!isNullOrUndefined(redactionAnnotation.note)) {
                redactAnnotation.text = redactionAnnotation.note.toString();
            }
            redactAnnotation.author = redactionAnnotation.author && redactionAnnotation.author.toString();
            redactAnnotation._dictionary.set('NM', redactionAnnotation.annotName.toString());
            if (!isNullOrUndefined(redactionAnnotation.subject)) {
                redactAnnotation.subject = redactionAnnotation.subject.toString();
            }

            // Redaction-specific properties
            redactAnnotation.opacity = canRedact ? 1 : redactionAnnotation.markerOpacity;
            if (!isNullOrUndefined(redactionAnnotation.fillColor)) {
                const fillColor: { [key: string]: number } = JSON.parse(redactionAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)) {
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    redactAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    redactAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    redactAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(redactionAnnotation.markerFillColor)) {
                const markerFillColor: { [key: string]: number } = JSON.parse(redactionAnnotation.markerFillColor);
                if (!this.isTransparentColor(markerFillColor)) {
                    const innerColor: PdfColor = {r: markerFillColor.r, g: markerFillColor.g, b: markerFillColor.b};
                    redactAnnotation.appearanceFillColor = innerColor;
                }
                if (markerFillColor.a < 1 && markerFillColor.a > 0) {
                    redactAnnotation._dictionary.update('FillOpacity', markerFillColor.a);
                    markerFillColor.a = 1;
                }
                else {
                    redactAnnotation._dictionary.update('FillOpacity', markerFillColor.a);
                }
            }
            if (!isNullOrUndefined(redactionAnnotation.markerBorderColor) && !canRedact) {
                const markerBorderColor: { [key: string]: number } = JSON.parse(redactionAnnotation.markerBorderColor);
                const color: PdfColor = {r: markerBorderColor.r, g: markerBorderColor.g, b: markerBorderColor.b};
                redactAnnotation.borderColor = color;
            }
            redactAnnotation.overlayText = redactionAnnotation.overlayText + ' ';
            redactAnnotation.repeatText = redactionAnnotation.isRepeat;
            // Font properties
            if (!isNullOrUndefined(redactionAnnotation.fontColor)) {
                const fontColor: { [key: string]: number } = JSON.parse(redactionAnnotation.fontColor);
                const color: PdfColor = {r: fontColor.r, g: fontColor.g, b: fontColor.b};
                redactAnnotation.textColor = color;
            }
            const fontFamily: PdfFontFamily = this.getFontFamily(redactionAnnotation.fontFamily);
            redactAnnotation.font = new PdfStandardFont(fontFamily, (redactionAnnotation.fontSize) * 72 / 96);
            redactAnnotation.textAlignment = this.getPdfTextAlignment(redactionAnnotation.textAlign.toString().toLowerCase());
            const lineBorder: PdfAnnotationBorder = redactAnnotation.border;
            lineBorder.width = redactionAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(redactionAnnotation.borderStyle);
            lineBorder.dash = redactionAnnotation.borderDashArray as number[];
            redactAnnotation.border = lineBorder;
            redactAnnotation.rotationAngle = this.getRotateAngle(redactionAnnotation.rotateAngle);
            if (boundsCollection.length > 0) {
                // Don't need to set bounds explicitly for text markup annotation
                const boundArrayCollection: Rectangle[] = [];
                for (let i: number = 0; i < boundsCollection.length; i++) {
                    const { x, y, width, height } = boundsCollection[parseInt(i.toString(), 10)];
                    if (x !== 0 && y !== 0 && width !== 0 && height !== 0) {
                        boundArrayCollection.push({x: x, y: y, width: width, height: height});
                    }
                }
                redactAnnotation.boundsCollection = boundArrayCollection;
            }
            let dateValue: Date;
            if (!isNullOrUndefined(redactionAnnotation.modifiedDate) && !isNaN(Date.parse(redactionAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(redactionAnnotation.modifiedDate));
                redactAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = redactionAnnotation.comments;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                for (let j: number = 0; j < redactAnnotation.comments.count; j++) {
                    const detail: PdfComment = commentsDetails.find((d: PdfComment) => d.commentsIndex === j);
                    if (detail && detail.commentStatus === 'ExistingModified') {
                        this.updateCommentsCollection(detail, redactAnnotation.comments.at(j), redactAnnotation.bounds);
                    }
                }
                // Step 2: Remove comments not present in commentsDetails
                for (let j: number = redactAnnotation.comments.count - 1; j >= 0; j--) {
                    if (validIndices.indexOf(j) === -1) {
                        redactAnnotation.comments.removeAt(j);
                    }
                }
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        redactAnnotation.comments.add(this.addCommentsCollection(detail, redactAnnotation.bounds));
                    }
                }
            }
            const reviewDetails: PdfReview = redactionAnnotation.review;
            this.updateReviewCollections(redactAnnotation, reviewDetails, redactAnnotation.bounds);
            if (!isNullOrUndefined(redactionAnnotation.isCloudShape) && redactionAnnotation.isCloudShape) {
                const borderEffect: PdfBorderEffect = redactAnnotation._borderEffect;
                borderEffect.style = PdfBorderEffectStyle.cloudy;
                borderEffect.intensity = redactionAnnotation.cloudIntensity;
                const rectDifferences: string[] = JSON.parse(redactionAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    redactAnnotation._dictionary.update('RD', rd);
                }
            }
            this.preserveIsLockProperty(redactionAnnotation, redactAnnotation);
            if (!isNullOrUndefined(redactionAnnotation.customData)) {
                redactAnnotation.setValues('CustomData', JSON.stringify(redactionAnnotation.customData));
            }
            if (redactionAnnotation.allowedInteractions && redactionAnnotation['allowedInteractions'] != null) {
                redactAnnotation.setValues('AllowedInteractions', JSON.stringify(redactionAnnotation['allowedInteractions']));
            }
            if (!isNullOrUndefined(redactionAnnotation.annotType)) {
                redactAnnotation.setValues('RedactionType', (redactionAnnotation.annotType));
            }
            if (this.shouldRegenerateAppearance(redactionAnnotation as IAnnotationItem)) {
                redactAnnotation.setAppearance(true);
            }
            redactAnnotation._dictionary._updated = true;
        }
    }

    /**
     * @private
     * @param {IInkAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @param {boolean} isSpecificExport - export specific annotation
     * @returns {PdfInkAnnotation} - returns ink annotation
     */
    public saveInkSignature(details: IInkAnnotationPayload, page: PdfPage, isSpecificExport?: boolean): PdfInkAnnotation {
        const inkSignatureAnnotation: IInkAnnotationPayload = details;
        const bounds: Rect = JSON.parse(inkSignatureAnnotation.bounds as string);
        const stampObjects: { command: string; x: number; y: number }[] = JSON.parse(inkSignatureAnnotation.data.toString());
        const rotationAngle: number = this.getInkRotateAngle(page.rotation.toString());
        const left: number = this.convertPixelToPoint(bounds.x);
        const top: number = this.convertPixelToPoint(bounds.y);
        let width: number = this.convertPixelToPoint(bounds.width);
        let height: number = this.convertPixelToPoint(bounds.height);
        width = width > 0 ? width : 1;
        height = height > 0 ? height : 1;
        const opacity: number = inkSignatureAnnotation.opacity;
        const thickness: number = parseInt(inkSignatureAnnotation.thickness.toString(), 10);
        if (!isNullOrUndefined(inkSignatureAnnotation.strokeColor)) {
            const strokeColor: { r: number; g: number; b: number } = JSON.parse(inkSignatureAnnotation.strokeColor);
            const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
            inkSignatureAnnotation.color = color;
        }
        let minimumX: number = -1;
        let minimumY: number = -1;
        let maximumX: number = -1;
        let maximumY: number = -1;
        const drawingPath: PdfPath = new PdfPath();
        for (let p: number = 0; p < stampObjects.length; p++) {
            const val: { command: string; x: number; y: number } = stampObjects[parseInt(p.toString(), 10)];
            drawingPath.addLine({x: val.x, y: val.y}, {x: 0, y: 0});
        }
        const rotatedPath: Path = this.getRotatedPathForMinMax(drawingPath._points, rotationAngle);
        for (let k: number = 0; k < rotatedPath.points.length; k += 2) {
            const value: number[] = rotatedPath.points[parseInt(k.toString(), 10)];
            if (minimumX === -1) {
                minimumX = value[0];
                minimumY = value[1];
                maximumX = value[0];
                maximumY = value[1];
            }
            else {
                const point1: number = value[0];
                const point2: number = value[1];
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
        let newDifferenceX: number = (maximumX - minimumX) / width;
        let newDifferenceY: number = (maximumY - minimumY) / height;
        if (newDifferenceX === 0 || isNaN(newDifferenceX)) {
            newDifferenceX = 1;
        }
        if (newDifferenceY === 0 || isNaN(newDifferenceY)) {
            newDifferenceY = 1;
        }
        let linePoints: Point[] = [];
        let isNewValues: number = 0;
        if (rotationAngle !== 0) {
            for (let j: number = 0; j < stampObjects.length; j++) {
                const val: { command: string; x: number; y: number } = stampObjects[parseInt(j.toString(), 10)];
                const path: string = val['command'].toString();
                if (path === 'M' && j !== isNewValues) {
                    isNewValues = j;
                    break;
                }
                linePoints.push({x: (parseFloat(val['x'].toString())), y: (parseFloat(val['y'].toString()))});
            }
            const rotatedPoints: PdfPath = this.getRotatedPath(linePoints, rotationAngle);
            linePoints = [];
            for (let z: number = 0; z < rotatedPoints._points.length; z += 2) {
                linePoints.push({
                    x: (rotatedPoints._points[parseInt(z.toString(), 10)].x - minimumX) / newDifferenceX + left,
                    y: page.size.height - (rotatedPoints._points[parseInt(z.toString(), 10)].y - minimumY) / newDifferenceY - top
                });
            }
        }
        else {
            for (let j: number = 0; j < stampObjects.length; j++) {
                const val: { command: string; x: number; y: number } = stampObjects[parseInt(j.toString(), 10)];
                const path: string = val['command'].toString();
                if (path === 'M' && j !== isNewValues) {
                    isNewValues = j;
                    break;
                }
                const newX: number = ((val.y - minimumY) / newDifferenceY);
                linePoints.push({x: ((val.x - minimumX) / newDifferenceX) + left, y: page.size.height - newX - top});
            }
        }
        const colors: PdfColor = {r: inkSignatureAnnotation.color.r, g: inkSignatureAnnotation.color.g,
            b: inkSignatureAnnotation.color.b};
        const inkAnnotation: PdfInkAnnotation = new PdfInkAnnotation({x: left, y: top, width: width, height: height}, linePoints);
        let bound: Rect = new Rect();
        bound = new Rect(inkAnnotation.bounds.x, (page.size.height - (inkAnnotation.bounds.y + inkAnnotation.bounds.height)),
                         inkAnnotation.bounds.width, inkAnnotation.bounds.height);
        inkAnnotation.bounds = bound;
        inkAnnotation.color = colors;
        linePoints = [];
        if (isNewValues > 0) {
            if (rotationAngle !== 0) {
                const pathCollection: Point[][] = [];
                for (let i: number = isNewValues; i < stampObjects.length; i++) {
                    const val: { command: string; x: number; y: number } = stampObjects[parseInt(i.toString(), 10)];
                    const path: string = val['command'].toString();
                    if (path === 'M' && i !== isNewValues) {
                        pathCollection.push(linePoints);
                        linePoints = [];
                    }
                    linePoints.push({x: val['x'], y: val['y']});
                }
                if (linePoints.length > 0) {
                    pathCollection.push(linePoints);
                }
                for (let g: number = 0; g < pathCollection.length; g++) {
                    let graphicsPoints: Point[] = [];
                    const pointsCollections: Point[] = pathCollection[parseInt(g.toString(), 10)];
                    if (pointsCollections.length > 0) {
                        const rotatedPoints: PdfPath = this.getRotatedPath(pointsCollections, rotationAngle);
                        for (let z: number = 0; z < rotatedPoints._points.length; z += 2) {
                            graphicsPoints.push({
                                x: (rotatedPoints._points[parseInt(z.toString(), 10)].x - minimumX) / newDifferenceX + left,
                                y: page.size.height - (rotatedPoints._points[parseInt(z.toString(), 10)].y - minimumY) /
                                newDifferenceY - top
                            });
                        }
                        inkAnnotation.inkPointsCollection.push(graphicsPoints);
                    }
                    graphicsPoints = [];
                }
            }
            else {
                for (let i: number = isNewValues; i < stampObjects.length; i++) {
                    const val: { command: string; x: number; y: number } = stampObjects[parseInt(i.toString(), 10)];
                    const path: string = val['command'].toString();
                    if (path === 'M' && i !== isNewValues) {
                        inkAnnotation.inkPointsCollection.push(linePoints);
                        linePoints = [];
                    }
                    const newX: number = ((val['y'] - minimumY) / newDifferenceY);
                    linePoints.push({x: (val['x'] - minimumX) / newDifferenceX + left, y: page.size.height - newX - top});
                }
                if (linePoints.length > 0) {
                    inkAnnotation.inkPointsCollection.push(linePoints);
                }
            }
        }
        const isLock: boolean = this.checkAnnotationLock(inkSignatureAnnotation);
        inkAnnotation.author = inkSignatureAnnotation.author && inkSignatureAnnotation.author.toString();
        if (!isNullOrUndefined(inkSignatureAnnotation.subject) && inkSignatureAnnotation.subject !== '') {
            inkAnnotation.subject = inkSignatureAnnotation.subject.toString();
        }
        if (!isNullOrUndefined(inkSignatureAnnotation.note)) {
            inkAnnotation.text = inkSignatureAnnotation.note.toString();
        }
        else if (!isNullOrUndefined(inkSignatureAnnotation.notes)) {
            inkAnnotation.text = inkSignatureAnnotation.notes.toString();
        }
        if (!isNullOrUndefined(inkSignatureAnnotation.layer)) {
            inkAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(inkSignatureAnnotation.layer);
        }
        let dateValue: Date;
        if (!isNullOrUndefined(inkSignatureAnnotation.modifiedDate) && !isNaN(Date.parse(inkSignatureAnnotation.modifiedDate))) {
            dateValue = new Date(Date.parse(inkSignatureAnnotation.modifiedDate));
            inkAnnotation.modifiedDate = dateValue;
        }
        const reviewDetails: PdfReview = inkSignatureAnnotation.review;
        inkAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, inkAnnotation.bounds));
        const commentsDetails: PdfComment[] = inkSignatureAnnotation.comments;
        if (commentsDetails.length > 0) {
            for (let i: number = 0; i < commentsDetails.length; i++) {
                inkAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)], inkAnnotation.bounds));
            }
        }
        this.preserveIsLockProperty(inkSignatureAnnotation, inkAnnotation);
        inkAnnotation.border.width = thickness;
        inkAnnotation.opacity = opacity;
        inkAnnotation._isEnableControlPoints = false;
        inkAnnotation._dictionary.set('NM', inkSignatureAnnotation.annotName.toString());
        inkAnnotation.rotationAngle = this.getRotateAngle(inkSignatureAnnotation.rotationAngle);
        if (inkSignatureAnnotation.allowedInteractions && inkSignatureAnnotation.allowedInteractions != null) {
            inkAnnotation.setValues('AllowedInteractions', JSON.stringify(inkSignatureAnnotation.allowedInteractions));
        }
        if (!isNullOrUndefined(inkSignatureAnnotation.customData)) {
            inkAnnotation.setValues('CustomData', JSON.stringify(inkSignatureAnnotation.customData));
        }
        if (!isNullOrUndefined(inkSignatureAnnotation.annotationSelectorSettings) && inkSignatureAnnotation['annotationSelectorSettings'] != null) {
            inkAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(inkSignatureAnnotation['annotationSelectorSettings']));
        }
        if (inkSignatureAnnotation.originalName) {
            inkAnnotation.name = inkSignatureAnnotation.originalName;
        }
        if (!isNullOrUndefined(inkSignatureAnnotation.isPrint)) {
            inkAnnotation._dictionary.set('IsPrint', inkSignatureAnnotation.isPrint);
        }
        // R-18 / Phase 3: Persist the Freehand Highlight marker. When the
        // in-memory ink annotation object carries enableInkHighlight = true
        // (set by addInk / updateAddAnnotationDetails), write the IT
        // (Intent) entry to the PDF annotation dictionary. The marker
        // survives Save → Export → Import → Reload and is used by
        // loadInkAnnotation (Phase 3) to restore enableInkHighlight on the
        // in-memory object on the next load. Mirrors the existing
        // setValues('CustomData'|'AllowedInteractions'|'AnnotationSelectorSettings',
        // …) pattern above.
        if (!isNullOrUndefined(inkSignatureAnnotation.enableInkHighlight) &&
            inkSignatureAnnotation.enableInkHighlight) {
            inkAnnotation._dictionary.update('IT', new _PdfName('InkHighlight'));
        }
        inkAnnotation.setAppearance(true);
        page.annotations.add(inkAnnotation);
        if (isSpecificExport) {
            return inkAnnotation;
        }
        return inkSignatureAnnotation as unknown as PdfInkAnnotation;
    }

    /**
     * @private
     * @param {IInkAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @returns {void}
     */
    public updateInkSignature(details: IInkAnnotationPayload, page: PdfPage): void {
        const inkSignatureAnnotation: IInkAnnotationPayload = details;
        const pageNo: number = inkSignatureAnnotation['pageNumber']
            ? parseInt(inkSignatureAnnotation['pageNumber'].toString(), 10)
            : parseInt(inkSignatureAnnotation['pageIndex'].toString(), 10);
        const annotationIndex: number = parseInt(inkSignatureAnnotation['annotationIndex'].toString(), 10);
        let annotation: PdfAnnotation;
        const pdfAnnotations: PdfAnnotationCollection = page.annotations;
        const matchedAnnotation: IAnnotationList =
            this.pdfViewerBase.pdfAnnotationList.find((item: IAnnotationList) => item.annotationIndex === annotationIndex &&
                item.pageIndex === pageNo);
        for (let i: number = 0; i < pdfAnnotations.count; i++) {
            const currentAnnotation: PdfAnnotation = page.annotations.at(i);
            if (currentAnnotation._dictionary.objId === matchedAnnotation.annotation._dictionary.objId) {
                annotation = currentAnnotation;
                break;
            }
        }
        const bounds: Rect = JSON.parse(inkSignatureAnnotation.bounds as string);
        const stampObjects: { command: string; x: number; y: number }[] = JSON.parse(inkSignatureAnnotation.data.toString());
        const rotationAngle: number = this.getInkRotateAngle(page.rotation.toString());
        const left: number = this.convertPixelToPoint(bounds.x);
        const top: number = this.convertPixelToPoint(bounds.y);
        let width: number = this.convertPixelToPoint(bounds.width);
        let height: number = this.convertPixelToPoint(bounds.height);
        width = width > 0 ? width : 1;
        height = height > 0 ? height : 1;
        const opacity: number = inkSignatureAnnotation.opacity;
        const thickness: number = parseInt(inkSignatureAnnotation.thickness.toString(), 10);
        if (!isNullOrUndefined(inkSignatureAnnotation.strokeColor)) {
            const strokeColor: { [key: string]: number } = JSON.parse(inkSignatureAnnotation.strokeColor);
            const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
            inkSignatureAnnotation.color = color;
        }
        let minimumX: number = -1;
        let minimumY: number = -1;
        let maximumX: number = -1;
        let maximumY: number = -1;
        const drawingPath: PdfPath = new PdfPath();
        for (let p: number = 0; p < stampObjects.length; p++) {
            const val: { command: string; x: number; y: number } = stampObjects[parseInt(p.toString(), 10)];
            drawingPath.addLine({x: val.x, y: val.y}, {x: 0, y: 0});
        }
        const rotatedPath: Path = this.getRotatedPathForMinMax(drawingPath._points, rotationAngle);
        for (let k: number = 0; k < rotatedPath.points.length; k += 2) {
            const value: number[] = rotatedPath.points[parseInt(k.toString(), 10)];
            if (minimumX === -1) {
                minimumX = value[0];
                minimumY = value[1];
                maximumX = value[0];
                maximumY = value[1];
            }
            else {
                const point1: number = value[0];
                const point2: number = value[1];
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
        let newDifferenceX: number = (maximumX - minimumX) / width;
        let newDifferenceY: number = (maximumY - minimumY) / height;
        if (newDifferenceX === 0 || isNaN(newDifferenceX)) {
            newDifferenceX = 1;
        }
        if (newDifferenceY === 0 || isNaN(newDifferenceY)) {
            newDifferenceY = 1;
        }
        let linePoints: Point[] = [];
        const isNewValues: number = 0;
        const segments: { command: string; x: number; y: number }[][] = [];
        let currentSegment: { command: string; x: number; y: number }[] = [];
        if (rotationAngle !== 0) {
            for (let j: number = 0; j < stampObjects.length; j++) {
                const val: { command: string; x: number; y: number } = stampObjects[parseInt(j.toString(), 10)];
                const path: string = val['command'].toString();
                if (path === 'M' && currentSegment.length > 0) {
                    segments.push(currentSegment);
                    currentSegment = [];
                }
                currentSegment.push(val);
                linePoints.push({x: (parseFloat(val['x'].toString())), y: (parseFloat(val['y'].toString()))});
            }
            if (currentSegment.length > 0) {
                segments.push(currentSegment);
            }
            const rotatedPoints: PdfPath = this.getRotatedPath(linePoints, rotationAngle);
            linePoints = [];
            for (let z: number = 0; z < rotatedPoints._points.length; z += 2) {
                linePoints.push({
                    x: (rotatedPoints._points[parseInt(z.toString(), 10)].x - minimumX) / newDifferenceX + left,
                    y: page.size.height - (rotatedPoints._points[parseInt(z.toString(), 10)].y - minimumY) / newDifferenceY - top
                });
            }
        }
        else {
            for (let j: number = 0; j < stampObjects.length; j++) {
                const val: { command: string; x: number; y: number } = stampObjects[parseInt(j.toString(), 10)];
                const path: string = val['command'].toString();
                if (path === 'M' && currentSegment.length > 0) {
                    segments.push(currentSegment);
                    currentSegment = [];
                }
                currentSegment.push(val);
                const newX: number = ((val.y - minimumY) / newDifferenceY);
                linePoints.push({x: (val.x - minimumX) / newDifferenceX + left, y: page.size.height - newX - top});
            }
            if (currentSegment.length > 0) {
                segments.push(currentSegment);
            }
        }
        const colors: PdfColor = {r: inkSignatureAnnotation.color.r, g: inkSignatureAnnotation.color.g,
            b: inkSignatureAnnotation.color.b};
        if (annotation instanceof PdfInkAnnotation) {
            const inkAnnotation: PdfInkAnnotation = annotation;
            inkAnnotation.color = colors;
            const newBounds: Rectangle = { x: left, y: top, width: width, height: height };

            // Calculate ink points collection from segments
            const newInkPoints: Point[][] = this.buildInkPointsCollection(segments, rotationAngle, minimumX, minimumY,
                                                                          newDifferenceX, newDifferenceY, left, top, page.size.height);

            // Check if geometry has changed (bounds, drawing data, rotation)
            const geometryChanged: boolean = this.hasInkAnnotationGeometryChanged(inkAnnotation, newBounds, page.rotation, newInkPoints);

            if (geometryChanged) {
                inkAnnotation.bounds = newBounds;
                // Clear existing stroke data in place to avoid duplicate rendering
                inkAnnotation._points = [];
                if (inkAnnotation.inkPointsCollection) {
                    (inkAnnotation.inkPointsCollection as Point[][]).length = 0;
                }
                // Apply new ink points collection
                inkAnnotation.inkPointsCollection = newInkPoints;
            }
            const isLock: boolean = this.checkAnnotationLock(inkSignatureAnnotation);
            inkAnnotation.author = inkSignatureAnnotation.author && inkSignatureAnnotation.author.toString();
            if (!isNullOrUndefined(inkSignatureAnnotation.subject) && inkSignatureAnnotation.subject !== '') {
                inkAnnotation.subject = inkSignatureAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(inkSignatureAnnotation.note)) {
                inkAnnotation.text = inkSignatureAnnotation.note.toString();
            }
            else if (!isNullOrUndefined(inkSignatureAnnotation.notes)) {
                inkAnnotation.text = inkSignatureAnnotation.notes.toString();
            }

            let dateValue: Date;
            if (!isNullOrUndefined(inkSignatureAnnotation.modifiedDate) && !isNaN(Date.parse(inkSignatureAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(inkSignatureAnnotation.modifiedDate));
                inkAnnotation.modifiedDate = dateValue;
            }
            const reviewDetails: PdfReview = inkSignatureAnnotation.review;
            this.updateReviewCollections(inkAnnotation, reviewDetails, inkAnnotation.bounds);
            const commentsDetails: PdfComment[] = inkSignatureAnnotation.comments;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(inkAnnotation.comments, commentsDetails, inkAnnotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(inkAnnotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        inkAnnotation.comments.add(this.addCommentsCollection(detail, inkAnnotation.bounds));
                    }
                }
            }
            if (!isNullOrUndefined(inkSignatureAnnotation.layer)) {
                inkAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(inkSignatureAnnotation.layer);
            }
            this.preserveIsLockProperty(inkSignatureAnnotation, inkAnnotation);
            inkAnnotation.border.width = thickness;
            inkAnnotation.opacity = opacity;
            inkAnnotation._isEnableControlPoints = false;
            inkAnnotation._dictionary.set('NM', inkSignatureAnnotation.annotName.toString());
            inkAnnotation.rotationAngle = this.getRotateAngle(inkSignatureAnnotation.rotationAngle);
            if (!isNullOrUndefined(inkSignatureAnnotation.customData)) {
                inkAnnotation.setValues('CustomData', JSON.stringify(inkSignatureAnnotation.customData));
            }
            // R-18 / Phase 3: Update path — keep the IT (Intent) marker in sync
            // with the in-memory enableInkHighlight flag. Mirrors the save path in
            // saveInkSignature. Without this, updating an existing Freehand
            // Highlight (e.g. dragging the bounds, changing color) would drop
            // the marker and the annotation would silently degrade to plain Ink
            // on the next Save → Reload cycle.
            if (!isNullOrUndefined(inkSignatureAnnotation.enableInkHighlight) &&
                inkSignatureAnnotation.enableInkHighlight) {
                inkAnnotation._dictionary.update('IT', new _PdfName('InkHighlight'));
            }
            if (this.shouldRegenerateAppearance(inkSignatureAnnotation as IAnnotationItem)) {
                inkAnnotation.setAppearance(true);
            }
            inkAnnotation._dictionary._updated = true;
        }
    }

    private buildInkPointsCollection(segments: { command: string; x: number; y: number }[][], rotationAngle: number,
                                     minimumX: number, minimumY: number, newDifferenceX: number, newDifferenceY: number,
                                     left: number, top: number, pageHeight: number): Point[][] {
        // Calculates ink points collection from segments based on rotation angle.
        // Builds a collection of point arrays representing individual strokes.
        const newInkPoints: Point[][] = [];
        for (let s: number = 0; s < segments.length; s++) {
            const segment: { command: string; x: number; y: number }[] = segments[(s as number)];
            if (!segment || segment.length < 2) {
                continue;
            }
            if (rotationAngle !== 0) {
                const pointArray: Point[] = [];
                for (let i: number = 0; i < segment.length; i++) {
                    const val: { command: string; x: number; y: number } = segment[(i as number)];
                    if (!val || val.x === undefined || val.y === undefined) {
                        continue;
                    }
                    pointArray.push({
                        x: parseFloat(val.x.toString()),
                        y: parseFloat(val.y.toString())
                    });
                }
                if (pointArray.length < 2) {
                    continue;
                }
                const rotatedPoints: PdfPath = this.getRotatedPath(pointArray, rotationAngle);
                if (!rotatedPoints || !rotatedPoints._points) {
                    continue;
                }
                const graphicsPoints: Point[] = [];
                for (let z: number = 0; z < rotatedPoints._points.length; z += 2) {
                    const pt: Point = rotatedPoints._points[(z as number)];
                    if (!pt || pt.x === undefined || pt.y === undefined) {
                        continue;
                    }
                    graphicsPoints.push({
                        x: (pt.x - minimumX) / newDifferenceX + left,
                        y: pageHeight - (pt.y - minimumY) / newDifferenceY - top
                    });
                }
                if (graphicsPoints.length >= 2) {
                    newInkPoints.push(graphicsPoints);
                }
            } else {
                const graphicsPoints: Point[] = [];
                for (let i: number = 0; i < segment.length; i++) {
                    const val: { command: string; x: number; y: number } = segment[(i as number)];
                    if (!val || val.x === undefined || val.y === undefined) {
                        continue;
                    }
                    const newX: number = ((val.y - minimumY) / newDifferenceY);
                    graphicsPoints.push({
                        x: (val.x - minimumX) / newDifferenceX + left,
                        y: pageHeight - newX - top
                    });
                }
                if (graphicsPoints.length >= 2) {
                    newInkPoints.push(graphicsPoints);
                }
            }
        }
        return newInkPoints;
    }

    private hasInkAnnotationGeometryChanged(
        inkAnnotation: PdfInkAnnotation, newBounds: Rectangle, pageRotation: number, newInkPoints?: Point[][]
    ): boolean {
        // Compares ink annotation bounds, rotation, and drawing data to determine if geometry has changed.

        // Compare bounds
        const currentBounds: Rectangle = inkAnnotation.bounds;
        const boundsChanged: boolean = Math.abs(currentBounds.x - newBounds.x) > 0 ||
                                       Math.abs(currentBounds.y - newBounds.y) > 0 ||
                                       Math.abs(currentBounds.width - newBounds.width) > 0 ||
                                       Math.abs(currentBounds.height - newBounds.height) > 0;

        if (boundsChanged) {
            return true;
        }

        // If rotation angle changed, geometry is effectively changed
        const newRotationAngle: PdfRotationAngle = this.getInkRotateAngle(pageRotation.toString());
        if (Math.abs(inkAnnotation.rotationAngle - newRotationAngle) > 0) {
            return true;
        }

        // Check if ink points collection has changed - detects erasing and point modifications
        if (newInkPoints !== undefined && newInkPoints !== null) {
            const newPointsLength: number = newInkPoints.length;

            // Get existing ink points collection length (number of strokes)
            let existingPointsLength: number = 0;
            if (inkAnnotation.inkPointsCollection && inkAnnotation.inkPointsCollection.length > 0) {
                existingPointsLength = inkAnnotation.inkPointsCollection.length;
            }

            // If stroke count changed, geometry has changed (indicates erasing or new strokes)
            if (newPointsLength !== existingPointsLength) {
                return true;
            }
            else if (newPointsLength === existingPointsLength && newPointsLength > 0) {
                // If stroke count is the same, compare the sub-array lengths (points per stroke)
                // This detects when points are erased from individual strokes
                for (let i: number = 0; i < newPointsLength; i++) {
                    const newSubArrayLength: number = newInkPoints[parseInt(i.toString(), 10)].length;
                    const existingSubArrayLength: number = inkAnnotation.inkPointsCollection[parseInt(i.toString(), 10)].length;

                    if (newSubArrayLength !== existingSubArrayLength) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    /**
     * @private
     * @param {number[]} linePoints - points
     * @param {number} rotationAngle - rotateAngle
     * @returns {PdfPath} - graphicsPath
     */
    public getRotatedPath(linePoints: Point[], rotationAngle: number): PdfPath {
        const docPath: Path = this.getRotatedPoints(linePoints, rotationAngle);
        const graphicsPath: PdfPath = new PdfPath();
        for (let j: number = 0; j < docPath.points.length; j += 2) {
            graphicsPath.addLine({x: docPath.points[parseInt(j.toString(), 10)][0], y: docPath.points[parseInt(j.toString(), 10)][1]},
                                 {x: docPath.points[parseInt((j + 1).toString(), 10)][0], y: docPath.points[j + 1][1]});
        }
        return graphicsPath;
    }

    private getRotationMatrix(angleInDegrees: number): [number, number, number][] {
        const angleInRadians: number = angleInDegrees * (Math.PI / 180);
        const cosTheta: number = Math.cos(angleInRadians);
        const sinTheta: number = Math.sin(angleInRadians);
        return [
            [cosTheta, -sinTheta, 0],
            [sinTheta, cosTheta, 0],
            [0, 0, 1]
        ];
    }

    private getRotatedPoints(pointsCollection: Point[], rotationAngle: number): Path {
        const graphicsPath: Path = new Path();
        for (let j: number = 0; j < pointsCollection.length; j++) {
            graphicsPath.moveTo(pointsCollection[parseInt(j.toString(), 10)].x, pointsCollection[parseInt((j).toString(), 10)].y);
            graphicsPath.lineTo(0, 0);
        }
        const rotationMatrix: [number, number, number][] = this.getRotationMatrix(rotationAngle);
        graphicsPath.transform(rotationMatrix);
        return graphicsPath;
    }

    /**
     * Rotates a path based on the provided points collection and rotation angle.
     * @param {Point[]} pointsCollection - The collection of points to be rotated.
     * @param {number} rotationAngle - The angle to rotate the points, in degrees.
     * @returns {Path} - The rotated graphics path.
     * @private
     */
    public getRotatedPathForMinMax(pointsCollection: Point[], rotationAngle: number): Path {
        const graphicsPath: Path = new Path();
        for (let j: number = 0; j < pointsCollection.length; j += 2) {
            graphicsPath.moveTo(pointsCollection[parseInt(j.toString(), 10)].x, pointsCollection[parseInt(j.toString(), 10)].y);
            graphicsPath.lineTo(pointsCollection[parseInt((j + 1).toString(), 10)].x,
                                pointsCollection[parseInt((j + 1).toString(), 10)].y);
        }
        const rotationMatrix: [number, number, number][] = this.getRotationMatrix(rotationAngle);
        graphicsPath.transform(rotationMatrix);
        return graphicsPath;
    }

    /**
     * @param {ITextMarkupAnnotationPayload} details -details
     * @param {PdfDocument} loadedDocument - loadedDocument
     * @param {boolean} isSpecificExport - export specific sticky notes annotation
     * @private
     * @returns {PdfTextMarkupAnnotation} - returns textmarkup annotation
     */
    public addTextMarkup(details: ITextMarkupAnnotationPayload, loadedDocument: PdfDocument,
                         isSpecificExport?: boolean): PdfTextMarkupAnnotation {
        const markupAnnotation: ITextMarkupAnnotationPayload = details;
        const pageNo: number = !isNullOrUndefined(markupAnnotation['pageNumber']) ? parseInt(markupAnnotation['pageNumber'].toString(), 10)
            : parseInt(markupAnnotation['pageIndex'].toString(), 10);
        const page: PdfPage = loadedDocument.getPage(pageNo);
        const annotationtypes: PdfTextMarkupAnnotation = new PdfTextMarkupAnnotation();
        switch (markupAnnotation.textMarkupAnnotationType.toString()){
        case 'Highlight':
            annotationtypes.textMarkupType = PdfTextMarkupAnnotationType.highlight;
            break;
        case 'Strikethrough':
            annotationtypes.textMarkupType = PdfTextMarkupAnnotationType.strikeOut;
            break;
        case 'Underline':
            annotationtypes.textMarkupType = PdfTextMarkupAnnotationType.underline;
            break;
        case 'Squiggly':
            annotationtypes.textMarkupType = PdfTextMarkupAnnotationType.squiggly;
            break;
        }
        const bounds: {[key: string]: number}[] = JSON.parse(markupAnnotation.bounds as string);
        const boundsCollection: Rect[] = [];
        for (let i: number = 0; i < bounds.length; i++){
            const bound:  {[key: string]: number} = bounds[parseInt(i.toString(), 10)];
            const cropValues: PointBase = this.getCropBoxValue(page, true);
            if (!isNullOrUndefined(bound['left'])){
                boundsCollection.push(new Rect(cropValues.x + this.convertPixelToPoint(bound['left']), cropValues.y + this.convertPixelToPoint(bound['top']), Object.prototype.hasOwnProperty.call(bound, 'width') ? this.convertPixelToPoint(bound['width']) : 0, Object.prototype.hasOwnProperty.call(bound, 'height') ? this.convertPixelToPoint(bound['height']) : 0));
            }
        }
        const annotation: PdfTextMarkupAnnotation = new PdfTextMarkupAnnotation(null, {x: 0, y: 0, width: 0, height: 0});
        if (boundsCollection.length > 0) {
            annotation.bounds = { x: boundsCollection[0].x, y: boundsCollection[0].y,
                width: boundsCollection[0].width, height: boundsCollection[0].height };
        }
        annotation.textMarkupType = annotationtypes.textMarkupType;
        const isLock: boolean = this.checkAnnotationLock(markupAnnotation);
        annotation.author = markupAnnotation.author && markupAnnotation.author.toString();
        if (!isNullOrUndefined(markupAnnotation.subject) && markupAnnotation.subject !== '') {
            annotation.subject = markupAnnotation.subject.toString();
        }
        if (!isNullOrUndefined(markupAnnotation.note) ) {
            annotation.text = markupAnnotation.note.toString();
        }
        if (!isNullOrUndefined(markupAnnotation.annotationRotation)){
            // The rotation is kept as an expando member of the PDF annotation.
            const rotatableAnnotation: PdfTextMarkupAnnotation & { rotateAngle?: PdfRotationAngle } = annotation;
            rotatableAnnotation.rotateAngle =
                this.getRotateAngle(markupAnnotation.annotationRotation);
        }
        let dateValue: Date;
        if (!isNullOrUndefined(markupAnnotation.modifiedDate) && !isNaN(Date.parse(markupAnnotation.modifiedDate))) {
            dateValue = new Date(Date.parse(markupAnnotation.modifiedDate));
            annotation.modifiedDate = dateValue;
        }
        annotation._dictionary.set('NM', markupAnnotation.annotName.toString());
        if (!isNullOrUndefined(markupAnnotation.color)) {
            const annotColor: { r: number; g: number; b: number } = JSON.parse(markupAnnotation.color);
            const color: PdfColor = {r: annotColor.r, g: annotColor.g, b: annotColor.b};
            annotation.color = color;
        }
        if (!isNullOrUndefined(markupAnnotation.opacity)) {
            annotation.opacity = markupAnnotation.opacity;
        }
        if (boundsCollection.length > 0){
            // Don't need to set bounds explicitly for text markup annotation
            const boundArrayCollection: Rectangle[] = [];
            for (let i: number = 0; i < boundsCollection.length; i++) {
                const { x, y, width, height } = boundsCollection[parseInt(i.toString(), 10)];
                if (x !== 0 && y !== 0 && width !== 0 && height !== 0) {
                    boundArrayCollection.push({x: x, y: y, width: width, height: height});
                }
            }
            annotation.boundsCollection = boundArrayCollection;
        }
        const commentsDetails: PdfComment[] = markupAnnotation.comments;
        if (commentsDetails.length > 0) {
            for (let i: number = 0; i < commentsDetails.length; i++) {
                annotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)], annotation.bounds));
            }
        }
        const reviewDetails: PdfReview = markupAnnotation.review;
        annotation.reviewHistory.add(this.addReviewCollections(reviewDetails, annotation.bounds));
        if (!isNullOrUndefined(markupAnnotation.color)) {
            const annotColor: { r: number; g: number; b: number } = JSON.parse(markupAnnotation.color);
            const color: PdfColor = {r: annotColor.r, g: annotColor.g, b: annotColor.b};
            annotation.textMarkUpColor = color;
        }
        this.preserveIsLockProperty(markupAnnotation, annotation);
        if (!isNullOrUndefined(markupAnnotation.layer)) {
            annotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(markupAnnotation.layer);
        }
        if (!isNullOrUndefined(markupAnnotation.customData)) {
            annotation.setValues('CustomData', JSON.stringify(markupAnnotation.customData));
        }
        if (!isNullOrUndefined(markupAnnotation.allowedInteractions)) {
            annotation.setValues('AllowedInteractions', JSON.stringify(markupAnnotation.allowedInteractions));
        }
        if (!isNullOrUndefined(markupAnnotation.textMarkupContent)) {
            annotation._dictionary.set('TextMarkupContent', markupAnnotation.textMarkupContent.toString());
        }
        if (markupAnnotation.originalName) {
            annotation.name = markupAnnotation.originalName;
        }
        if (!isNullOrUndefined(markupAnnotation.isPrint)) {
            annotation._dictionary.set('IsPrint', markupAnnotation.isPrint);
        }
        if (this.shouldRegenerateAppearance(markupAnnotation as IAnnotationItem)) {
            annotation.setAppearance(true);
        }
        page.annotations.add(annotation);
        if (isSpecificExport) {
            return annotation;
        }
        return undefined;
    }

    /**
     * @param {ITextMarkupAnnotationPayload} details -details
     * @param {PdfDocument} loadedDocument - loadedDocument
     * @private
     * @returns {void}
     */
    public updateTextMarkup(details: ITextMarkupAnnotationPayload, loadedDocument: PdfDocument): void{
        const markupAnnotation: ITextMarkupAnnotationPayload = details;
        const pageNo: number = parseInt(markupAnnotation['pageNumber'].toString(), 10);
        const annotationIndex: number = parseInt(markupAnnotation['annotationIndex'].toString(), 10);
        const page: PdfPage = loadedDocument.getPage(pageNo);
        const pdfAnnotations: PdfAnnotationCollection = page.annotations;
        const matchedAnnotation: IAnnotationList =
            this.pdfViewerBase.pdfAnnotationList.find((item: IAnnotationList) => item.annotationIndex === annotationIndex &&
                item.pageIndex === pageNo);
        let annotationtypes: PdfAnnotation;
        for (let i: number = 0; i < pdfAnnotations.count; i++) {
            const currentAnnotation: PdfAnnotation = page.annotations.at(i);
            if (currentAnnotation._dictionary.objId === matchedAnnotation.annotation._dictionary.objId) {
                annotationtypes = currentAnnotation;
                break;
            }
        }
        if (annotationtypes instanceof PdfTextMarkupAnnotation) {
            switch (markupAnnotation.textMarkupAnnotationType.toString()) {
            case 'Highlight':
                annotationtypes.textMarkupType = PdfTextMarkupAnnotationType.highlight;
                break;
            case 'Strikethrough':
                annotationtypes.textMarkupType = PdfTextMarkupAnnotationType.strikeOut;
                break;
            case 'Underline':
                annotationtypes.textMarkupType = PdfTextMarkupAnnotationType.underline;
                break;
            case 'Squiggly':
                annotationtypes.textMarkupType = PdfTextMarkupAnnotationType.squiggly;
                break;
            }
            const bounds: { [key: string]: number }[] = JSON.parse(markupAnnotation.bounds as string);
            const boundsCollection: Rect[] = [];
            for (let i: number = 0; i < bounds.length; i++) {
                const bound: { [key: string]: number } = bounds[parseInt(i.toString(), 10)];
                const cropValues: PointBase = this.getCropBoxValue(page, true);
                if (!isNullOrUndefined(bound['left'])) {
                    boundsCollection.push(new Rect(cropValues.x + this.convertPixelToPoint(bound['left']), cropValues.y + this.convertPixelToPoint(bound['top']), Object.prototype.hasOwnProperty.call(bound, 'width') ? this.convertPixelToPoint(bound['width']) : 0, Object.prototype.hasOwnProperty.call(bound, 'height') ? this.convertPixelToPoint(bound['height']) : 0));
                }
            }
            const annotation: PdfTextMarkupAnnotation = annotationtypes;
            if (boundsCollection.length > 0) {
                annotation.bounds = {
                    x: boundsCollection[0].x, y: boundsCollection[0].y,
                    width: boundsCollection[0].width, height: boundsCollection[0].height
                };
            }
            annotation.textMarkupType = annotationtypes.textMarkupType;
            const isLock: boolean = (markupAnnotation.annotationSettings as AnnotationSettingsModel).isLock;
            annotation.author = markupAnnotation.author && markupAnnotation.author.toString();
            if (!isNullOrUndefined(markupAnnotation.subject) && markupAnnotation.subject !== '') {
                annotation.subject = markupAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(markupAnnotation.note)) {
                annotation.text = markupAnnotation.note.toString();
            }
            if (!isNullOrUndefined(markupAnnotation.annotationRotation)) {
                // The rotation is kept as an expando member of the PDF annotation.
                const rotatableAnnotation: PdfTextMarkupAnnotation & { rotateAngle?: PdfRotationAngle } = annotation;
                rotatableAnnotation.rotateAngle =
                    this.getRotateAngle(markupAnnotation.annotationRotation);
            }
            let dateValue: Date;
            if (!isNullOrUndefined(markupAnnotation.modifiedDate) && !isNaN(Date.parse(markupAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(markupAnnotation.modifiedDate));
                annotation.modifiedDate = dateValue;
            }
            annotation._dictionary.set('NM', markupAnnotation.annotName.toString());
            if (!isNullOrUndefined(markupAnnotation.color)) {
                const annotColor: { [key: string]: number } = JSON.parse(markupAnnotation.color);
                const color: PdfColor = {r: annotColor.r, g: annotColor.g, b: annotColor.b};
                annotation.color = color;
            }
            if (!isNullOrUndefined(markupAnnotation.opacity)) {
                annotation.opacity = markupAnnotation.opacity;
            }
            if (!isNullOrUndefined(markupAnnotation.layer)) {
                annotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(markupAnnotation.layer);
            }
            if (boundsCollection.length > 0) {
                // Don't need to set bounds explicitly for text markup annotation
                const boundArrayCollection: Rectangle[] = [];
                for (let i: number = 0; i < boundsCollection.length; i++) {
                    const { x, y, width, height } = boundsCollection[parseInt(i.toString(), 10)];
                    if (x !== 0 && y !== 0 && width !== 0 && height !== 0) {
                        boundArrayCollection.push({x: x, y: y, width: width, height: height});
                    }
                }
                annotation.boundsCollection = boundArrayCollection;
            }
            const commentsDetails: PdfComment[] = markupAnnotation.comments;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(annotation.comments, commentsDetails, annotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(annotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        annotation.comments.add(this.addCommentsCollection(detail, annotation.bounds));
                    }
                }
            }
            const reviewDetails: PdfReview = markupAnnotation.review;
            this.updateReviewCollections(annotation, reviewDetails, annotation.bounds);
            if (!isNullOrUndefined(markupAnnotation.color)) {
                const annotColor: { [key: string]: number } = JSON.parse(markupAnnotation.color);
                const color: PdfColor = {r: annotColor.r, g: annotColor.g, b: annotColor.b};
                annotation.textMarkUpColor = color;
            }
            this.preserveIsLockProperty(markupAnnotation, annotation);
            if (!isNullOrUndefined(markupAnnotation.customData)) {
                annotation.setValues('CustomData', JSON.stringify(markupAnnotation.customData));
            }
            if (!isNullOrUndefined(markupAnnotation.allowedInteractions)) {
                annotation.setValues('AllowedInteractions', JSON.stringify(markupAnnotation.allowedInteractions));
            }
            if (!isNullOrUndefined(markupAnnotation.textMarkupContent)) {
                annotation._dictionary.set('TextMarkupContent', markupAnnotation.textMarkupContent.toString());
            }
            if (this.shouldRegenerateAppearance(markupAnnotation as IAnnotationItem)) {
                annotation.setAppearance(true);
            }
            annotation._dictionary._updated = true;
        }
    }

    /**
     * @private
     * @param {PdfPage} page - page
     * @param {boolean} isPath - path
     * @returns {PointBase} - points
     */
    public getCropBoxValue( page: PdfPage, isPath: boolean): PointBase
    {
        let cropBoxX: number = 0;
        let cropBoxY: number = 0;
        if (page != null)
        {
            cropBoxX = !isPath ? page.cropBox[0] : 0;
            cropBoxY = !isPath ? page.cropBox[1] : 0;
        }
        return {x: cropBoxX, y: cropBoxY};
    }

    private getBothCropBoxValue(page: PdfPage): number[] {
        const cropBoxX: number = page.cropBox[0];
        const cropBoxY: number = page.cropBox[1];
        return [cropBoxX, cropBoxY];
    }

    private preserveIsLockProperty(annotation: IAnnotationPayloadBase, annotPDF: PdfAnnotation): void {
        let isLock: boolean = this.checkAnnotationLock(annotation);
        let isPrint: boolean = false;
        let isCommentLock: boolean = false;
        if (annotation.isCommentLock && annotation['isCommentLock'] !== null) {
            isCommentLock = Boolean(annotation['isCommentLock'].toString());
        }
        if (annotation.isPrint && annotation['isPrint'] !== null) {
            isPrint = Boolean(annotation['isPrint'].toString());
        }
        if ((!isNullOrUndefined(annotation.isLocked) && annotation.isLocked) || isLock) {
            isLock = true;
        }
        if (isLock && isCommentLock && isPrint) {
            annotPDF.flags = PdfAnnotationFlag.locked | PdfAnnotationFlag.print | PdfAnnotationFlag.readOnly;
        }
        else if (isLock && isCommentLock) {
            annotPDF.flags = PdfAnnotationFlag.locked | PdfAnnotationFlag.readOnly;
        }
        else if (isLock && isPrint) {
            annotPDF.flags = PdfAnnotationFlag.locked | PdfAnnotationFlag.print;
        }
        else if (isCommentLock && isPrint) {
            annotPDF.flags = PdfAnnotationFlag.print | PdfAnnotationFlag.readOnly;
        }
        else if (isLock) {
            annotPDF.flags = PdfAnnotationFlag.locked;
        }
        else if (isCommentLock) {
            annotPDF.flags = PdfAnnotationFlag.readOnly;
        }
        else {
            annotPDF.flags = PdfAnnotationFlag.print;
        }
    }

    /**
     * @private
     * @param {IStampAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @param {boolean} isSpecificExport - It describes about export specific annotation
     * @returns {PdfRubberStampAnnotation} - returns stamp annotation
     */
    public addCustomStampAnnotation(details: IStampAnnotationPayload, page: PdfPage, isSpecificExport?: boolean): PdfRubberStampAnnotation {
        const stampAnnotation: IStampAnnotationPayload = details;
        const bounds: Rect = JSON.parse(stampAnnotation.bounds as string);
        const pageNo: number = !isNullOrUndefined(stampAnnotation['pageNumber']) ? parseInt(stampAnnotation['pageNumber'].toString(), 10) : parseInt(stampAnnotation['pageIndex'].toString(), 10);
        const cropValues : PointBase = this.getCropBoxValue(page, false);
        let left: number = 0;
        let top: number = 0;
        let lastStampAnnotation: PdfRubberStampAnnotation = null;
        const graphics: PdfGraphics = page.graphics;
        const isTemplate: boolean = (!isNullOrUndefined(stampAnnotation.template) &&
            stampAnnotation.template !== '') ? true : false;
        if (Object.prototype.hasOwnProperty.call(stampAnnotation, 'wrapperBounds') && !isTemplate) {
            const wrapperBounds: Rect = stampAnnotation.wrapperBounds;
            const boundsXY: Rect = this.calculateBoundsXY(wrapperBounds, bounds, pageNo, page);
            left = boundsXY.x;
            top = boundsXY.y;
        }
        else {
            left = this.convertPixelToPoint(bounds.left);
            top = this.convertPixelToPoint(bounds.top);
        }
        let cropX : number = 0;
        let cropY : number = 0;
        if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        left += cropX;
        top += cropY;
        let width: number = this.convertPixelToPoint(bounds.width);
        let height: number = this.convertPixelToPoint(bounds.height);
        if (!isNullOrUndefined(stampAnnotation.stampAnnotationType) && (stampAnnotation.stampAnnotationType === 'image') && (stampAnnotation.stampAnnotationPath !== ' ') && !isTemplate) {
            if (page.rotation === PdfRotationAngle.angle90 || page.rotation === PdfRotationAngle.angle270) {
                width = this.convertPixelToPoint((bounds.height));
                height = this.convertPixelToPoint((bounds.width));
            }
        }
        const opacity: number = stampAnnotation.opacity;
        const rotateAngle: number = stampAnnotation.rotateAngle as number;
        let isLock: boolean = false;
        if (Object.prototype.hasOwnProperty.call(stampAnnotation, 'annotationSettings') && !isNullOrUndefined(stampAnnotation.annotationSettings)) {
            const annotationSettings: AnnotationSettingsModel = stampAnnotation.annotationSettings as AnnotationSettingsModel;
            if (!isNullOrUndefined(annotationSettings.isLock)) {
                isLock = annotationSettings.isLock;
            }
        }
        if (!isNullOrUndefined(stampAnnotation.stampAnnotationType) && (stampAnnotation.stampAnnotationType === 'image') && (stampAnnotation.stampAnnotationPath !== ' ') || isTemplate) {
            const rubberStampAnnotation: PdfRubberStampAnnotation = new PdfRubberStampAnnotation(
                {x: left, y: top, width: width, height: height});
            page.annotations.add(rubberStampAnnotation);
            lastStampAnnotation = rubberStampAnnotation;
            if (isTemplate) {
                const appearance: PdfTemplate = rubberStampAnnotation.appearance.normal;
                const dictionary: _PdfDictionary = new _PdfDictionary(page._crossReference);
                const state: PdfGraphicsState = appearance.graphics.save();
                appearance.graphics.setTransparency(opacity);
                const template: PdfTemplate = new PdfTemplate(stampAnnotation.template as _PdfBaseStream,
                                                              dictionary._crossReference);
                template._isExported = true;
                template._appearance = stampAnnotation.template as string;
                template._crossReference = dictionary._crossReference;
                template._size = {width: (stampAnnotation.templateSize as { width?: number; height?: number; }).width,
                    height: (stampAnnotation.templateSize as { width?: number; height?: number; }).height};
                const bounds: Rectangle = {x: 0, y: 0, width: width, height: height };
                appearance.graphics.drawTemplate(template, bounds);
                appearance.graphics.restore(state);
            }
            else {
                if (stampAnnotation && stampAnnotation['stampAnnotationPath'] && stampAnnotation['stampAnnotationPath'].toString() !== '') {
                    const imageUrl: string = (stampAnnotation['stampAnnotationPath'].toString()).split(',')[1];
                    const bytes: Uint8Array = _decode(imageUrl, false) as Uint8Array;
                    let bitmap: PdfImage;
                    if (bytes && bytes.length > 2 && ((bytes[0] === 255 && bytes[1] === 216) || (bytes[0] === 137 && bytes[1] === 80 &&
                        bytes[2] === 78 && bytes[3] === 71 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10))) {
                        bitmap = new PdfBitmap(bytes);
                        const appearance: PdfTemplate = rubberStampAnnotation.appearance.normal;
                        const state: PdfGraphicsState = appearance.graphics.save();
                        appearance.graphics.setTransparency(opacity);
                        const bounds: Rectangle = {
                            x: 0,
                            y: 0,
                            width: width,
                            height: height
                        };
                        appearance.graphics.drawImage(bitmap, bounds);
                        appearance.graphics.restore(state);
                    }
                    else {
                        const appearance: PdfAppearance = rubberStampAnnotation.appearance;
                        const filterAnnot: PdfRubberStampAnnotation[] =
                            this.pdfViewerBase.pngData.filter((nameStamp: PdfRubberStampAnnotation) =>
                                nameStamp.name === stampAnnotation.annotName);
                        const dictionary: _PdfDictionary = filterAnnot[0]._dictionary.get('AP');
                        const pngDictionary: _PdfBaseStream = dictionary.get('N');
                        appearance.normal = new PdfTemplate(pngDictionary, page._crossReference);
                    }
                    rubberStampAnnotation.rotationAngle = 0;
                    this.setRotateAngle(this.getRubberStampRotateAngle(page.rotation, rotateAngle), rubberStampAnnotation);
                }
            }
            rubberStampAnnotation.opacity = opacity;
            if (!isNullOrUndefined(stampAnnotation.note)) {
                rubberStampAnnotation.text = stampAnnotation.note.toString();
            }
            rubberStampAnnotation._dictionary.set('NM', stampAnnotation.annotName.toString());
            let dateValue: Date;
            if (!isNullOrUndefined(stampAnnotation.modifiedDate) && !isNaN(Date.parse(stampAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(stampAnnotation.modifiedDate));
                rubberStampAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = stampAnnotation.comments;
            if (commentsDetails.length > 0) {
                for (let i: number = 0; i < commentsDetails.length; i++) {
                    rubberStampAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                                  rubberStampAnnotation.bounds));
                }
            }
            const reviewDetails: PdfReview = stampAnnotation.review;
            rubberStampAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, rubberStampAnnotation.bounds));
            if (!isNullOrUndefined(stampAnnotation.layer)) {
                rubberStampAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(stampAnnotation.layer);
            }
            if (!isNullOrUndefined(stampAnnotation.author) && stampAnnotation.author) {
                rubberStampAnnotation.author = stampAnnotation.author.toString();
            }
            if (!isNullOrUndefined(stampAnnotation.subject) && stampAnnotation.subject) {
                rubberStampAnnotation.subject = stampAnnotation.subject.toString();
            }
            this.preserveIsLockProperty(stampAnnotation, rubberStampAnnotation);
            if (!isNullOrUndefined(stampAnnotation.allowedInteractions) && stampAnnotation.allowedInteractions !== 'null') {
                rubberStampAnnotation.setValues('AllowedInteractions', JSON.stringify(stampAnnotation.allowedInteractions));
            }
            if (!isNullOrUndefined(stampAnnotation.customData)) {
                rubberStampAnnotation.setValues('CustomData', JSON.stringify(stampAnnotation.customData));
            }
            if (!isNullOrUndefined(stampAnnotation.annotationSelectorSettings) && stampAnnotation['annotationSelectorSettings'] != null) {
                rubberStampAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(stampAnnotation['annotationSelectorSettings']));
            }
            if (!isNullOrUndefined(stampAnnotation.icon)){
                rubberStampAnnotation.setValues('iconName', stampAnnotation.icon);
            }
            if (!isNullOrUndefined(stampAnnotation.isPrint)) {
                rubberStampAnnotation._dictionary.set('IsPrint', stampAnnotation.isPrint);
            }
        }
        else {
            const icon: string = stampAnnotation.icon.toString();
            const stampColor: string = stampAnnotation.stampFillcolor.toString();
            const fillColor: string = !isNullOrUndefined(stampAnnotation.fillColor) ? stampAnnotation.fillColor.toString() : '#192760';
            const isDynamic: string = stampAnnotation.isDynamicStamp.toString();
            let textBrush: PdfBrush = new PdfBrush({r: 0, g: 0, b: 0});
            let colors: PdfColor;
            if (fillColor === '#192760') {
                colors = {r: 25, g: 39, b: 96};
            }
            else if (fillColor === '#516c30') {
                colors = {r: 81, g: 108, b: 48};
            }
            else if (fillColor === '#8a251a') {
                colors = {r: 138, g: 37, b: 26};
            }
            textBrush = new PdfBrush(colors);
            let stampBrush: PdfBrush = new PdfBrush({r: 0, g: 0, b: 0});
            let stampcolors: PdfColor;
            if (stampColor === '#e6eddf') {
                stampcolors = {r: 230, g: 237, b: 223};
            }
            else if (stampColor === '#f6dedd') {
                stampcolors = {r: 246, g: 222, b: 221};
            }
            else if (stampColor === '#dce3ef') {
                stampcolors = {r: 220, g: 227, b: 239};
            }
            textBrush = new PdfBrush(colors);
            stampBrush = new PdfBrush(stampcolors);
            const pens: PdfPen = new PdfPen(colors, 1);
            let rectangle: Rect = new Rect(left, top, width, height);
            if (page.rotation === PdfRotationAngle.angle90 || page.rotation === PdfRotationAngle.angle270) {
                rectangle = new Rect(left, top, height, width);
            }
            const rubberStampAnnotation: PdfRubberStampAnnotation = new PdfRubberStampAnnotation;
            rubberStampAnnotation.bounds = rectangle;
            if (!isNullOrUndefined(stampAnnotation.subject) && stampAnnotation.subject) {
                rubberStampAnnotation.subject = stampAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(stampAnnotation.note)) {
                rubberStampAnnotation.text = stampAnnotation.note.toString();
            }
            rubberStampAnnotation._dictionary.set('NM', stampAnnotation.annotName.toString());
            let dateValue: Date;
            if (!isNullOrUndefined(stampAnnotation.modifiedDate) && !isNaN(Date.parse(stampAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(stampAnnotation.modifiedDate));
                rubberStampAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = stampAnnotation.comments;
            if (commentsDetails.length > 0) {
                for (let i: number = 0; i < commentsDetails.length; i++) {
                    rubberStampAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                                  rubberStampAnnotation.bounds));
                }
            }
            const reviewDetails: PdfReview = stampAnnotation.review;
            rubberStampAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, rubberStampAnnotation.bounds));
            let isIconExists: boolean = false;
            if (isDynamic !== 'true') {
                isIconExists = this.getIconName(stampAnnotation, icon, rubberStampAnnotation);
            }
            let graphicsPath: PdfPath;
            if (icon.trim() === 'Accepted' || icon.trim() === 'Rejected') {
                graphicsPath = this.drawStampAsPath(stampAnnotation.stampAnnotationPath as IStampPathCommand[],
                                                    rubberStampAnnotation, textBrush, stampBrush);
            }
            else if (isIconExists) {
                if (page.rotation === PdfRotationAngle.angle90 || page.rotation === PdfRotationAngle.angle270) {
                    rubberStampAnnotation.bounds = rectangle;
                }
                rubberStampAnnotation.rotationAngle = 0;
                this.setRotateAngle(this.getRubberStampRotateAngle(page.rotation, rotateAngle), rubberStampAnnotation);
            }
            if (!isNullOrUndefined(stampAnnotation.modifiedDate) && !isNaN(Date.parse(stampAnnotation.modifiedDate))) {
                let dateValue: Date;
                if (!isNullOrUndefined(stampAnnotation.modifiedDate) && !isNaN(Date.parse(stampAnnotation.modifiedDate))) {
                    dateValue = new Date(Date.parse(stampAnnotation.modifiedDate));
                    rubberStampAnnotation.modifiedDate = dateValue;
                }
            }
            rubberStampAnnotation.opacity = opacity;
            rubberStampAnnotation.author = stampAnnotation.author && stampAnnotation.author.toString();
            this.preserveIsLockProperty(stampAnnotation, rubberStampAnnotation);
            if (!isNullOrUndefined(stampAnnotation.layer)) {
                rubberStampAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(stampAnnotation.layer);
            }
            if (stampAnnotation.allowedInteractions && stampAnnotation['allowedInteractions'] !== 'null') {
                rubberStampAnnotation.setValues('AllowedInteractions', JSON.stringify(stampAnnotation.allowedInteractions));
            }
            if (!isNullOrUndefined(stampAnnotation.customData)) {
                rubberStampAnnotation.setValues('CustomData', JSON.stringify(stampAnnotation.customData));
            }
            if (!isNullOrUndefined(stampAnnotation.annotationSelectorSettings) && stampAnnotation['annotationSelectorSettings'] != null) {
                rubberStampAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(stampAnnotation['annotationSelectorSettings']));
            }
            if (!isNullOrUndefined(stampAnnotation.rotateAngle)) {
                rubberStampAnnotation.setValues('rotateAngle', stampAnnotation.rotateAngle.toString());
            }
            if (!isNullOrUndefined(stampAnnotation.icon)){
                rubberStampAnnotation.setValues('iconName', stampAnnotation.icon.toString());
            }
            if (stampAnnotation.originalName) {
                rubberStampAnnotation.name = stampAnnotation.originalName;
            }
            if (!isNullOrUndefined(stampAnnotation.isPrint)) {
                rubberStampAnnotation._dictionary.set('IsPrint', stampAnnotation.isPrint);
            }
            page.annotations.add(rubberStampAnnotation);
            lastStampAnnotation = rubberStampAnnotation;
            if (!isIconExists) {
                const appearance: PdfTemplate = rubberStampAnnotation.appearance.normal;
                const state: PdfGraphicsState = appearance.graphics.save();
                appearance.graphics.setTransparency(opacity);
                const isVectorStamp: boolean = icon.trim() === 'Accepted' || icon.trim() === 'Rejected';
                if (!isVectorStamp) {
                    const cornerRadius: number = Math.min(10, (rectangle.width - 1) / 2, (rectangle.height - 1) / 2);
                    appearance.graphics.drawRoundedRectangle({x: 0.5, y: 0.5, width: rectangle.width - 1,
                        height: rectangle.height - 1}, cornerRadius, pens, stampBrush);
                }
                if (isDynamic === 'true') {
                    const text: string = stampAnnotation.dynamicText.toString();
                    this.renderDynamicStamp(rubberStampAnnotation, icon, text, textBrush, rectangle, pens, page);
                    rubberStampAnnotation._dictionary.set('Name', _PdfName.get('#23D' + icon.split(' ').join('')));
                }
                else {
                    this.retriveDefaultWidth(icon.trim());
                    this.renderSignHereStamp(rubberStampAnnotation, rectangle, icon, textBrush, page, pens, graphicsPath);
                }
                appearance.graphics.restore(state);
                rubberStampAnnotation.rotationAngle = 0;
                this.setRotateAngle(this.getRubberStampRotateAngle(page.rotation, rotateAngle), rubberStampAnnotation);
            }
        }
        if (isSpecificExport && !isNullOrUndefined(lastStampAnnotation)) {
            return lastStampAnnotation;
        }
        return undefined;
    }

    /**
     * @private
     * @param {IStampAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @returns {void}
     */
    public updateCustomStampAnnotation(details: IStampAnnotationPayload, page: PdfPage): void {
        const stampAnnotation: IStampAnnotationPayload = details;
        const bounds: Rect = JSON.parse(stampAnnotation.bounds as string);
        const pageNo: number = parseInt(stampAnnotation['pageNumber'].toString(), 10);
        const annotationIndex: number = parseInt(stampAnnotation['annotationIndex'].toString(), 10);
        let annotation: PdfAnnotation;
        const pdfAnnotations: PdfAnnotationCollection = page.annotations;
        const matchedAnnotation: IAnnotationList =
            this.pdfViewerBase.pdfAnnotationList.find((item: IAnnotationList) => item.annotationIndex === annotationIndex &&
                item.pageIndex === pageNo);
        for (let i: number = 0; i < pdfAnnotations.count; i++) {
            const currentAnnotation: PdfAnnotation = page.annotations.at(i);
            if (currentAnnotation._dictionary.objId === matchedAnnotation.annotation._dictionary.objId) {
                annotation = currentAnnotation;
                break;
            }
        }
        const cropValues : PointBase = this.getCropBoxValue(page, false);
        let left: number = 0;
        let top: number = 0;
        const graphics: PdfGraphics = page.graphics;
        const isTemplate: boolean = (!isNullOrUndefined(stampAnnotation.template) &&
            stampAnnotation.template !== '') ? true : false;
        if (Object.prototype.hasOwnProperty.call(stampAnnotation, 'wrapperBounds') && !isTemplate) {
            const wrapperBounds: Rect = stampAnnotation.wrapperBounds;
            const boundsXY: Rect = this.calculateBoundsXY(wrapperBounds, bounds, pageNo, page);
            left = boundsXY.x;
            top = boundsXY.y;
        }
        else {
            left = this.convertPixelToPoint(bounds.left);
            top = this.convertPixelToPoint(bounds.top);
        }
        let cropX : number = 0;
        let cropY : number = 0;
        if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        left += cropX;
        top += cropY;
        let width: number = this.convertPixelToPoint(bounds.width);
        let height: number = this.convertPixelToPoint(bounds.height);
        if (!isNullOrUndefined(stampAnnotation.stampAnnotationType) && (stampAnnotation.stampAnnotationType === 'image') && (stampAnnotation.stampAnnotationPath !== ' ') && !isTemplate) {
            if (page.rotation === PdfRotationAngle.angle90 || page.rotation === PdfRotationAngle.angle270) {
                width = this.convertPixelToPoint((bounds.height));
                height = this.convertPixelToPoint((bounds.width));
            }
        }
        const opacity: number = stampAnnotation.opacity;
        const rotateAngle: number = stampAnnotation.rotateAngle as number;
        let isLock: boolean = false;
        if (Object.prototype.hasOwnProperty.call(stampAnnotation, 'annotationSettings') && !isNullOrUndefined(stampAnnotation.annotationSettings)) {
            const annotationSettings: AnnotationSettingsModel = stampAnnotation.annotationSettings as AnnotationSettingsModel;
            if (!isNullOrUndefined(annotationSettings.isLock)) {
                isLock = annotationSettings.isLock;
            }
        }
        if (annotation instanceof PdfRubberStampAnnotation) {
            if (!isNullOrUndefined(stampAnnotation.stampAnnotationType) && (stampAnnotation.stampAnnotationType === 'image') && (stampAnnotation.stampAnnotationPath !== ' ') || isTemplate) {
                const rubberStampAnnotation: PdfRubberStampAnnotation = annotation;
                const isOpacityChanged: boolean = !isNullOrUndefined(opacity) &&
                    Math.abs(rubberStampAnnotation.opacity - opacity) > 0.001;
                rubberStampAnnotation.bounds = {x: left, y: top, width: width, height: height};
                rubberStampAnnotation._dictionary._updated = true;
                rubberStampAnnotation.opacity = opacity;
                if (isOpacityChanged) {
                    this.redrawStampAppearance(rubberStampAnnotation, stampAnnotation, width, height, opacity, page, isTemplate);
                }
                if (!isNullOrUndefined(stampAnnotation.note)) {
                    rubberStampAnnotation.text = stampAnnotation.note.toString();
                }
                rubberStampAnnotation._dictionary.set('NM', stampAnnotation.annotName.toString());
                let dateValue: Date;
                if (!isNullOrUndefined(stampAnnotation.modifiedDate) && !isNaN(Date.parse(stampAnnotation.modifiedDate))) {
                    dateValue = new Date(Date.parse(stampAnnotation.modifiedDate));
                    rubberStampAnnotation.modifiedDate = dateValue;
                }
                const commentsDetails: PdfComment[] = stampAnnotation.comments;
                if (commentsDetails.length > 0) {
                    const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                    // Step 1: Update existing comments
                    this.updateCommentsRecursively(rubberStampAnnotation.comments, commentsDetails, rubberStampAnnotation.bounds);
                    // Step 2: Remove comments not present in commentsDetails
                    const validAnnotNames: Set<string> = new Set(
                        commentsDetails.map(function (detail: PdfComment): string {
                            return detail.annotName;
                        })
                    );
                    this.removeDeletedCommentsRecursively(rubberStampAnnotation.comments, validAnnotNames);
                    // Step 3: Add new comments
                    for (const detail of commentsDetails) {
                        if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                            rubberStampAnnotation.comments.add(this.addCommentsCollection(detail, rubberStampAnnotation.bounds));
                        }
                    }
                }
                const reviewDetails: PdfReview = stampAnnotation.review;
                this.updateReviewCollections(rubberStampAnnotation, reviewDetails, rubberStampAnnotation.bounds);
                if (!isNullOrUndefined(stampAnnotation.layer)) {
                    rubberStampAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(stampAnnotation.layer);
                }
                if (!isNullOrUndefined(stampAnnotation.author) && stampAnnotation.author) {
                    rubberStampAnnotation.author = stampAnnotation.author.toString();
                }
                if (!isNullOrUndefined(stampAnnotation.subject) && stampAnnotation.subject) {
                    rubberStampAnnotation.subject = stampAnnotation.subject.toString();
                }
                this.preserveIsLockProperty(stampAnnotation, rubberStampAnnotation);
                if (!isNullOrUndefined(stampAnnotation.customData)) {
                    rubberStampAnnotation.setValues('CustomData', JSON.stringify(stampAnnotation.customData));
                }
                if (!isNullOrUndefined(stampAnnotation.icon)) {
                    rubberStampAnnotation.setValues('iconName', stampAnnotation.icon);
                }
            }
        }
    }

    private redrawStampAppearance(rubberStampAnnotation: PdfRubberStampAnnotation, stampAnnotation: IStampAnnotationPayload,
                                  width: number, height: number, opacity: number, page: PdfPage, isTemplate: boolean): void {
        const bounds: Rectangle = { x: 0, y: 0, width: width, height: height };
        let normal: PdfTemplate;
        if (isTemplate) {
            // Same drawing as addCustomStampAnnotation: the stored template has its own CA/ca removed
            // (PageRenderer.findStampTemplate), so the opacity is applied once.
            normal = new PdfTemplate(bounds, page._crossReference);
            const dictionary: _PdfDictionary = new _PdfDictionary(page._crossReference);
            const state: PdfGraphicsState = normal.graphics.save();
            normal.graphics.setTransparency(opacity);
            const template: PdfTemplate = new PdfTemplate(stampAnnotation.template as _PdfBaseStream, dictionary._crossReference);
            template._isExported = true;
            template._appearance = stampAnnotation.template as string;
            template._crossReference = dictionary._crossReference;
            template._size = {width: (stampAnnotation.templateSize as { width?: number; height?: number; }).width,
                height: (stampAnnotation.templateSize as { width?: number; height?: number; }).height};
            normal.graphics.drawTemplate(template, bounds);
            normal.graphics.restore(state);
        } else if (stampAnnotation && stampAnnotation['stampAnnotationPath'] && stampAnnotation['stampAnnotationPath'].toString() !== '') {
            const imageUrl: string = (stampAnnotation['stampAnnotationPath'].toString()).split(',')[1];
            const bytes: Uint8Array = imageUrl ? _decode(imageUrl, false) as Uint8Array : null;
            // Only a PNG or JPEG image can be redrawn, as in addCustomStampAnnotation.
            if (bytes && bytes.length > 7 && ((bytes[0] === 255 && bytes[1] === 216) || (bytes[0] === 137 && bytes[1] === 80 &&
                bytes[2] === 78 && bytes[3] === 71 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10))) {
                normal = new PdfTemplate(bounds, page._crossReference);
                const state: PdfGraphicsState = normal.graphics.save();
                normal.graphics.setTransparency(opacity);
                normal.graphics.drawImage(new PdfBitmap(bytes), bounds);
                normal.graphics.restore(state);
            }
        }
        if (normal) {
            const appearance: PdfAppearance = new PdfAppearance(bounds, rubberStampAnnotation);
            appearance.normal = normal;
            rubberStampAnnotation._appearance = appearance;
            rubberStampAnnotation.setAppearance(true);
        }
    }

    private setRotateAngle(rotateAngle: number, annot: PdfRubberStampAnnotation): void {
        if (rotateAngle !== annot.rotate) {
            if (rotateAngle < 0) {
                rotateAngle = 360 + rotateAngle;
            }
            if (rotateAngle >= 360) {
                rotateAngle = 360 - rotateAngle;
            }
            annot._dictionary.update('Rotate', rotateAngle);
        }
    }

    /**
     * @param {IMeasureAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @param {boolean} isSpecificExport - export specific measure annotation
     * @private
     * @returns {PdfAnnotation} - returns measure annotation
     */
    public addMeasure(details: IMeasureAnnotationPayload, page: PdfPage, isSpecificExport?: boolean): PdfAnnotation {
        const measureShapeAnnotation: IMeasureAnnotationPayload = details;
        let lastAnnotation: PdfAnnotation = null;
        if (!isNullOrUndefined(measureShapeAnnotation.shapeAnnotationType) && measureShapeAnnotation.shapeAnnotationType === 'Line') {
            const points: PointModel[] = JSON.parse(measureShapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const startPoint: Point = {x: linePoints[0].x, y: linePoints[0].y};
            const endPoint: Point =  {x: linePoints[1].x, y: linePoints[1].y};
            const lineAnnotation: PdfLineAnnotation = new PdfLineAnnotation(startPoint, endPoint);
            if (!isNullOrUndefined(measureShapeAnnotation.note)) {
                lineAnnotation.text = measureShapeAnnotation.note.toString();
            }
            lineAnnotation.author = measureShapeAnnotation.author && measureShapeAnnotation.author.toString();
            if (!isNullOrUndefined(measureShapeAnnotation.subject)) {
                lineAnnotation.subject = measureShapeAnnotation.subject.toString();
            }
            lineAnnotation.lineIntent = PdfLineIntent.lineDimension;
            if (!isNullOrUndefined(measureShapeAnnotation.annotName)) {
                lineAnnotation.name = measureShapeAnnotation.annotName.toString();
            }
            if (!isNullOrUndefined(measureShapeAnnotation.strokeColor)) {
                const strokeColor: { r: number; g: number; b: number } = JSON.parse(measureShapeAnnotation.strokeColor);
                lineAnnotation.color = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
            }
            if (!isNullOrUndefined(measureShapeAnnotation.fillColor)) {
                const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(measureShapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)) {
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    lineAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    lineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    lineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(measureShapeAnnotation.opacity)) {
                lineAnnotation.opacity = measureShapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
            lineBorder.width = measureShapeAnnotation.thickness;
            if (!isNullOrUndefined(measureShapeAnnotation.borderStyle) && measureShapeAnnotation.borderStyle !== '') {
                lineBorder.style = this.getBorderStyle(measureShapeAnnotation.borderStyle);
            }
            if (!isNullOrUndefined(measureShapeAnnotation.borderDashArray)) {
                lineBorder.dash = measureShapeAnnotation.borderDashArray as number[];
            }
            lineAnnotation.border = lineBorder;
            lineAnnotation.rotationAngle = this.getRotateAngle(measureShapeAnnotation.rotateAngle);
            lineAnnotation.lineEndingStyle.begin = this.getLineEndingStyle(measureShapeAnnotation.lineHeadStart);
            lineAnnotation.lineEndingStyle.end = this.getLineEndingStyle(measureShapeAnnotation.lineHeadEnd);
            let dateValue: Date;
            if (!isNullOrUndefined(measureShapeAnnotation.modifiedDate) && !isNaN(Date.parse(measureShapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(measureShapeAnnotation.modifiedDate));
                lineAnnotation.modifiedDate = dateValue;
            }
            lineAnnotation.caption.type = this.getCaptionType(measureShapeAnnotation.captionPosition);
            const hasUniCode: boolean = /[\u0600-\u06FF]/.test(lineAnnotation.text);
            lineAnnotation.caption.cap = !hasUniCode && measureShapeAnnotation.caption;
            lineAnnotation.leaderExt = this.convertPixelToPoint(measureShapeAnnotation.leaderLength);
            lineAnnotation.leaderLine = this.convertPixelToPoint(measureShapeAnnotation.leaderLineExtension);
            const commentsDetails: PdfComment[] = measureShapeAnnotation.comments;
            const bounds: { left: number; top: number; width: number; height: number } =
                JSON.parse(measureShapeAnnotation.bounds as string);
            lineAnnotation.bounds = bounds as unknown as Rectangle;
            lineAnnotation.bounds.x = bounds.left;
            lineAnnotation.bounds.y = bounds.top;
            if (commentsDetails.length > 0) {
                for (let i: number = 0; i < commentsDetails.length; i++) {
                    lineAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                           lineAnnotation.bounds));
                }
            }
            const reviewDetails: PdfReview = measureShapeAnnotation.review;
            lineAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, lineAnnotation.bounds));
            lineAnnotation._dictionary.update('LLO', measureShapeAnnotation.leaderLineOffset);
            this.preserveIsLockProperty(measureShapeAnnotation, lineAnnotation);
            const measureDetail: IMeasure = JSON.parse(measureShapeAnnotation.calibrate as string);
            if (!isNullOrUndefined(measureDetail)) {
                lineAnnotation._dictionary.set('Measure', this.setMeasureDictionary(measureDetail));
            }
            if (!isNullOrUndefined(measureShapeAnnotation.layer)) {
                lineAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(measureShapeAnnotation.layer);
            }
            if (!isNullOrUndefined(measureShapeAnnotation.customData)) {
                lineAnnotation.setValues('CustomData', JSON.stringify(measureShapeAnnotation.customData));
            }
            if (measureShapeAnnotation.allowedInteractions && measureShapeAnnotation['allowedInteractions'] != null){
                lineAnnotation.setValues('AllowedInteractions', JSON.stringify(measureShapeAnnotation['allowedInteractions']));
            }
            if (measureShapeAnnotation.annotationSelectorSettings && measureShapeAnnotation['annotationSelectorSettings'] != null) {
                lineAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(measureShapeAnnotation['annotationSelectorSettings']));
            }
            if (measureShapeAnnotation.originalName) {
                lineAnnotation.name = measureShapeAnnotation.originalName;
            }
            if (!isNullOrUndefined(measureShapeAnnotation.isPrint)) {
                lineAnnotation._dictionary.set('IsPrint', measureShapeAnnotation.isPrint);
            }
            lineAnnotation.setAppearance(true);
            page.annotations.add(lineAnnotation);
            lastAnnotation = lineAnnotation;
        }
        else if (!isNullOrUndefined(measureShapeAnnotation.shapeAnnotationType) && measureShapeAnnotation.shapeAnnotationType === 'Polyline') {
            const points: PointModel[] = JSON.parse(measureShapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const polylineAnnotation: PdfPolyLineAnnotation = new PdfPolyLineAnnotation(linePoints);
            polylineAnnotation.author = measureShapeAnnotation.author && measureShapeAnnotation.author.toString();
            if (!isNullOrUndefined(measureShapeAnnotation.note)) {
                polylineAnnotation.text = measureShapeAnnotation.note.toString();
            }
            polylineAnnotation._dictionary.set('NM', measureShapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(measureShapeAnnotation.subject)) {
                polylineAnnotation.subject = measureShapeAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(measureShapeAnnotation.strokeColor)) {
                const strokeColor: { r: number; g: number; b: number } = JSON.parse(measureShapeAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                polylineAnnotation.color = color;
            }
            if (!isNullOrUndefined(measureShapeAnnotation.fillColor)) {
                const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(measureShapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)) {
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    polylineAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    polylineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    polylineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(measureShapeAnnotation.opacity)) {
                polylineAnnotation.opacity = measureShapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
            lineBorder.width = measureShapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(measureShapeAnnotation.borderStyle);
            lineBorder.dash = measureShapeAnnotation.borderDashArray as number[];
            polylineAnnotation.border = lineBorder;
            polylineAnnotation.rotationAngle = this.getRotateAngle(measureShapeAnnotation.rotateAngle);
            polylineAnnotation.beginLineStyle = this.getLineEndingStyle(measureShapeAnnotation.lineHeadStart);
            polylineAnnotation.endLineStyle = this.getLineEndingStyle(measureShapeAnnotation.lineHeadEnd);
            let dateValue: Date;
            if (!isNullOrUndefined(measureShapeAnnotation.modifiedDate) && !isNaN(Date.parse(measureShapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(measureShapeAnnotation.modifiedDate));
                polylineAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = measureShapeAnnotation.comments;
            const bounds: { left: number; top: number; width: number; height: number } =
                JSON.parse(measureShapeAnnotation.bounds as string);
            polylineAnnotation.bounds = bounds as unknown as Rectangle;
            polylineAnnotation.bounds.x = bounds.left;
            polylineAnnotation.bounds.y = bounds.top;
            if (commentsDetails.length > 0) {
                for (let i: number = 0; i < commentsDetails.length; i++) {
                    polylineAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                               polylineAnnotation.bounds));
                }
            }
            polylineAnnotation.lineExtension = this.convertPixelToPoint(measureShapeAnnotation.leaderLength);
            const reviewDetails: PdfReview = measureShapeAnnotation.review;
            polylineAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, polylineAnnotation.bounds));
            polylineAnnotation._dictionary.set('IT', _PdfName.get(measureShapeAnnotation.indent.toString()));
            if (!isNullOrUndefined(measureShapeAnnotation.borderStyle) && measureShapeAnnotation.borderStyle === 'Cloud') {
                const dictionary: _PdfDictionary = new _PdfDictionary(page._crossReference);
                dictionary.update('S', _PdfName.get('C'));
                dictionary.update('I', measureShapeAnnotation.cloudIntensity);
                polylineAnnotation._dictionary.update('BE', dictionary);
                const rectDifferences: string[] = JSON.parse(measureShapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    polylineAnnotation._dictionary.update('RD', rd);
                }
            }
            this.preserveIsLockProperty(measureShapeAnnotation, polylineAnnotation);
            const measureDetail: IMeasure = JSON.parse(measureShapeAnnotation.calibrate as string);
            if (!isNullOrUndefined(measureShapeAnnotation.layer)) {
                polylineAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(measureShapeAnnotation.layer);
            }
            if (!isNullOrUndefined(measureDetail)) {
                polylineAnnotation._dictionary.set('Measure', this.setMeasureDictionary(measureDetail));
            }
            if (!isNullOrUndefined(measureShapeAnnotation.customData)) {
                polylineAnnotation.setValues('CustomData', JSON.stringify(measureShapeAnnotation.customData));
            }
            if (measureShapeAnnotation.allowedInteractions && measureShapeAnnotation['allowedInteractions'] !== null){
                polylineAnnotation.setValues('AllowedInteractions', JSON.stringify(measureShapeAnnotation['allowedInteractions']));
            }
            if (measureShapeAnnotation.annotationSelectorSettings && measureShapeAnnotation['annotationSelectorSettings'] != null) {
                polylineAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(measureShapeAnnotation['annotationSelectorSettings']));
            }
            if (measureShapeAnnotation.originalName) {
                polylineAnnotation.name = measureShapeAnnotation.originalName;
            }
            if (!isNullOrUndefined(measureShapeAnnotation.isPrint)) {
                polylineAnnotation._dictionary.set('IsPrint', measureShapeAnnotation.isPrint);
            }
            polylineAnnotation.setAppearance(true);
            page.annotations.add(polylineAnnotation);
            lastAnnotation = polylineAnnotation;
        }
        else if (!isNullOrUndefined(measureShapeAnnotation.shapeAnnotationType) && (measureShapeAnnotation.shapeAnnotationType as string) === 'Polyline' &&
                (measureShapeAnnotation.shapeAnnotationType as string) === 'PolygonRadius' || (measureShapeAnnotation.shapeAnnotationType === 'Circle')) {
            const circleMeasurementAnnotation: PdfCircleAnnotation = this.addCircleMeasurementAnnotation(measureShapeAnnotation, page);
            if (measureShapeAnnotation.originalName) {
                circleMeasurementAnnotation.name = measureShapeAnnotation.originalName;
            }
            if (!isNullOrUndefined(measureShapeAnnotation.layer)) {
                circleMeasurementAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(measureShapeAnnotation.layer);
            }
            page.annotations.add(circleMeasurementAnnotation);
            lastAnnotation = circleMeasurementAnnotation;
        } else if (!isNullOrUndefined(measureShapeAnnotation.shapeAnnotationType) && (measureShapeAnnotation.shapeAnnotationType === 'Polygon') && measureShapeAnnotation.indent !== 'PolygonRadius') {
            const points: PointModel[] = JSON.parse(measureShapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const polygonAnnotation: PdfPolygonAnnotation = new PdfPolygonAnnotation(linePoints);
            polygonAnnotation.author = measureShapeAnnotation.author && measureShapeAnnotation.author.toString();
            if (!isNullOrUndefined(measureShapeAnnotation.note)) {
                polygonAnnotation.text = measureShapeAnnotation.note.toString();
            }
            if (!isNullOrUndefined(measureShapeAnnotation.annotName)) {
                polygonAnnotation.name = measureShapeAnnotation.annotName.toString();
            }
            if (!isNullOrUndefined(measureShapeAnnotation.subject)) {
                polygonAnnotation.subject = measureShapeAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(measureShapeAnnotation.strokeColor)) {
                const strokeColor: { r: number; g: number; b: number } = JSON.parse(measureShapeAnnotation.strokeColor);
                polygonAnnotation.color = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
            }
            if (!isNullOrUndefined(measureShapeAnnotation.fillColor)) {
                const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(measureShapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)) {
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    polygonAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    polygonAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    polygonAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(measureShapeAnnotation.opacity)) {
                polygonAnnotation.opacity = measureShapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
            lineBorder.width = measureShapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(measureShapeAnnotation.borderStyle);
            if (!isNullOrUndefined(measureShapeAnnotation.borderDashArray)) {
                lineBorder.dash = measureShapeAnnotation.borderDashArray as number[];
            }
            polygonAnnotation.border = lineBorder;
            polygonAnnotation._dictionary.update('IT', _PdfName.get(measureShapeAnnotation.indent.toString()));
            polygonAnnotation.rotationAngle = this.getRotateAngle(measureShapeAnnotation.rotateAngle);
            let dateValue: Date;
            if (!isNullOrUndefined(measureShapeAnnotation.modifiedDate) && !isNaN(Date.parse(measureShapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(measureShapeAnnotation.modifiedDate));
                polygonAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = measureShapeAnnotation.comments;
            const bounds: { left: number; top: number; width: number; height: number } =
                JSON.parse(measureShapeAnnotation.bounds as string);
            polygonAnnotation.bounds = bounds as unknown as Rectangle;
            polygonAnnotation.bounds.x = bounds.left;
            polygonAnnotation.bounds.y = bounds.top;
            if (commentsDetails.length > 0) {
                for (let i: number = 0; i < commentsDetails.length; i++) {
                    polygonAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                              polygonAnnotation.bounds));
                }
            }
            polygonAnnotation.lineExtension = this.convertPixelToPoint(measureShapeAnnotation.leaderLength);
            const reviewDetails: PdfReview = measureShapeAnnotation.review;
            polygonAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, polygonAnnotation.bounds));
            if (!isNullOrUndefined(measureShapeAnnotation.borderStyle) && measureShapeAnnotation.borderStyle === 'Cloud') {
                polygonAnnotation.borderEffect.style = PdfBorderEffectStyle.cloudy;
                polygonAnnotation.borderEffect.intensity = measureShapeAnnotation['cloudIntensity'];
                const rectDifferences: string[] = JSON.parse(measureShapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    polygonAnnotation._dictionary.update('RD', rd);
                }
            }
            this.preserveIsLockProperty(measureShapeAnnotation, polygonAnnotation);
            const measureDetail: IMeasure = JSON.parse(measureShapeAnnotation.calibrate as string);
            if (!isNullOrUndefined(measureDetail)) {
                polygonAnnotation._dictionary.set('Measure', this.setMeasureDictionary(measureDetail));
                if (measureShapeAnnotation['indent'] === 'PolygonVolume' && Object.prototype.hasOwnProperty.call(measureDetail, 'depth')) {
                    polygonAnnotation._dictionary.update('Depth', measureDetail['depth']);
                }
            }
            if (!isNullOrUndefined(measureShapeAnnotation.customData)) {
                polygonAnnotation.setValues('CustomData', JSON.stringify(measureShapeAnnotation.customData));
            }
            if (measureShapeAnnotation.allowedInteractions && measureShapeAnnotation['allowedInteractions'] != null){
                polygonAnnotation.setValues('AllowedInteractions', JSON.stringify(measureShapeAnnotation['allowedInteractions']));
            }
            if (measureShapeAnnotation.annotationSelectorSettings && measureShapeAnnotation['annotationSelectorSettings'] != null) {
                polygonAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(measureShapeAnnotation['annotationSelectorSettings']));
            }
            if (measureShapeAnnotation.originalName) {
                polygonAnnotation.name = measureShapeAnnotation.originalName;
            }
            if (!isNullOrUndefined(measureShapeAnnotation.isPrint)) {
                polygonAnnotation._dictionary.set('IsPrint', measureShapeAnnotation.isPrint);
            }
            if (!isNullOrUndefined(measureShapeAnnotation.layer)) {
                polygonAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(measureShapeAnnotation.layer);
            }
            polygonAnnotation.setAppearance(true);
            page.annotations.add(polygonAnnotation);
            lastAnnotation = polygonAnnotation;
        }
        if (!isNullOrUndefined(measureShapeAnnotation.enableShapeLabel)  && measureShapeAnnotation.enableShapeLabel ) {
            this.addLabelToAnnotations(measureShapeAnnotation, page);
        }
        if (isSpecificExport && !isNullOrUndefined(lastAnnotation)) {
            return lastAnnotation;
        }
        return undefined;
    }

    /**
     * @param {IShapeAnnotationPayload} annot - annotation details
     * @param {PdfPage} page - page
     * @returns {void}
     */
    private addLabelToAnnotations(annot: IShapeAnnotationPayload, page: PdfPage): void {
        const labelBounds: { [Key: string]: number } = JSON.parse(annot.labelBounds.toString());
        const left: number = this.convertPixelToPoint(labelBounds.left);
        let top: number = this.convertPixelToPoint(labelBounds.top);
        if (annot.shapeAnnotationType === 'Line') {
            top = top - 5;
        }
        const labelWidth: number = this.convertPixelToPoint(labelBounds.width);
        const labelHeight: number = this.convertPixelToPoint(labelBounds.height);
        const annotation: PdfFreeTextAnnotation = new PdfFreeTextAnnotation({ x: left, y: top, width: labelWidth, height: labelHeight });
        annotation.author = annot.author;
        let dateValue: Date;
        if (!isNullOrUndefined(annot.modifiedDate) && !isNaN(Date.parse(annot.modifiedDate))) {
            dateValue = new Date(Date.parse(annot.modifiedDate));
            annotation.modifiedDate = dateValue;
        }
        annotation._dictionary.set('NM', annot.annotName.toString() + 'freeText');
        annotation.lineEndingStyle = PdfLineEndingStyle.openArrow;
        annotation.annotationIntent = PdfAnnotationIntent.freeTextTypeWriter;
        let fontSize: number = 0;
        if (!isNullOrUndefined(annot.fontSize)) {
            fontSize = parseFloat(annot.fontSize.toString());
        }
        fontSize = !isNullOrUndefined(fontSize) && !isNaN(fontSize) && fontSize > 0 ? fontSize : 16;
        const fontFamily: PdfFontFamily = this.getFontFamily(annot.fontFamily);
        const fontJson: { [key: string]: boolean } = {};
        const fontStyle: PdfFontStyle = this.getFontStyle(fontJson);
        const modifiedFontSize: number = this.convertPixelToPoint(fontSize);
        annotation.font = new PdfStandardFont(fontFamily, modifiedFontSize, fontStyle);
        annotation.subject = 'Text Box';
        annotation.text = '';
        if (!isNullOrUndefined(annot.labelContent)) {
            if (annot.labelContent.toString() !== null) {
                annotation.text = annot.labelContent.toString();
            }
        }
        annotation.rotationAngle = this.getRotateAngle(annot.rotateAngle);
        annotation.border = new PdfAnnotationBorder();
        if (Object.prototype.hasOwnProperty.call(annot, 'thickness')) {
            if (!isNullOrUndefined(annot.thickness)) {
                const thickness: number = parseInt(annot.thickness.toString(), 10);
                annotation.border.width = thickness;
            }
        }
        annotation.opacity = 1.0;
        if (Object.prototype.hasOwnProperty.call(annot, 'opacity')) {
            if (!isNullOrUndefined(annot.opacity)) {
                annotation.opacity = parseFloat(annot.opacity.toString());
            }
        }
        const color: { [key: string]: number } = JSON.parse(annot.labelBorderColor);
        const color1: PdfColor = { r: color.r, g: color.g, b: color.b };
        annotation.borderColor = color1;
        const fillColor: { [key: string]: number } = JSON.parse(annot.labelFillColor);
        const color2: PdfColor = { r: fillColor.r, g: fillColor.g, b: fillColor.b };
        annotation.color = color2;
        const textMarkupColor: { [key: string]: number } = JSON.parse(annot.fontColor);
        const color3: PdfColor = { r: textMarkupColor.r, g: textMarkupColor.g, b: textMarkupColor.b };
        annotation.textMarkUpColor = color3;
        const commentsDetails: { length?: number; [index: number]: PdfComment; } =
            annotation.comments as unknown as { length?: number; [index: number]: PdfComment; };
        if (commentsDetails.length > 0) {
            for (let i: number = 0; i < commentsDetails.length; i++) {
                annotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)], annotation.bounds));
            }
        }
        if (!isNullOrUndefined(annot.customData)) {
            annotation.setValues('CustomData', annot.customData as unknown as string);
        }
        if (!isNullOrUndefined(annot.isPrint)) {
            annotation._dictionary.set('IsPrint', annot.isPrint);
        }
        page.annotations.add(annotation);
    }

    /**
     * @param {IMeasureAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @private
     * @returns {void}
     */
    public updateMeasure(details: IMeasureAnnotationPayload, page: PdfPage): void {
        const measureShapeAnnotation: IMeasureAnnotationPayload = details;
        const pageNo: number = parseInt(measureShapeAnnotation['pageNumber'].toString(), 10);
        const annotationIndex: number = parseInt(measureShapeAnnotation['annotationIndex'].toString(), 10);
        let annotation: PdfAnnotation;
        const pdfAnnotations: PdfAnnotationCollection = page.annotations;
        const matchedAnnotation: IAnnotationList =
            this.pdfViewerBase.pdfAnnotationList.find((item: IAnnotationList) => item.annotationIndex === annotationIndex &&
                item.pageIndex === pageNo);
        for (let i: number = 0; i < pdfAnnotations.count; i++) {
            const currentAnnotation: PdfAnnotation = page.annotations.at(i);
            if (currentAnnotation._dictionary.objId === matchedAnnotation.annotation._dictionary.objId) {
                annotation = currentAnnotation;
                break;
            }
        }
        if (!isNullOrUndefined(measureShapeAnnotation.shapeAnnotationType) && measureShapeAnnotation.shapeAnnotationType === 'Line' && (annotation instanceof PdfLineAnnotation)) {
            const points: PointModel[] = JSON.parse(measureShapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const lineAnnotation: PdfLineAnnotation = annotation;
            lineAnnotation.linePoints = linePoints;
            if (!isNullOrUndefined(measureShapeAnnotation.note)) {
                lineAnnotation.text = measureShapeAnnotation.note.toString();
            }
            lineAnnotation.author = measureShapeAnnotation.author && measureShapeAnnotation.author.toString();
            if (!isNullOrUndefined(measureShapeAnnotation.subject)) {
                lineAnnotation.subject = measureShapeAnnotation.subject.toString();
            }
            lineAnnotation.lineIntent = PdfLineIntent.lineDimension;
            if (!isNullOrUndefined(measureShapeAnnotation.annotName)) {
                lineAnnotation.name = measureShapeAnnotation.annotName.toString();
            }
            if (!isNullOrUndefined(measureShapeAnnotation.strokeColor)) {
                const strokeColor: { [key: string]: number } = JSON.parse(measureShapeAnnotation.strokeColor);
                lineAnnotation.color = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
            }
            if (!isNullOrUndefined(measureShapeAnnotation.fillColor)) {
                const fillColor: { [key: string]: number } = JSON.parse(measureShapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)){
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    lineAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    lineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    lineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(measureShapeAnnotation.opacity)) {
                lineAnnotation.opacity = measureShapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = lineAnnotation.border;
            lineBorder.width = measureShapeAnnotation.thickness;
            if (!isNullOrUndefined(measureShapeAnnotation.borderStyle) && measureShapeAnnotation.borderStyle !== '') {
                lineBorder.style = this.getBorderStyle(measureShapeAnnotation.borderStyle);
            }
            if (!isNullOrUndefined(measureShapeAnnotation.borderDashArray)) {
                lineBorder.dash = measureShapeAnnotation.borderDashArray as number[];
            }
            lineAnnotation.border = lineBorder;
            lineAnnotation.rotationAngle = this.getRotateAngle(measureShapeAnnotation.rotateAngle);
            lineAnnotation.lineEndingStyle.begin = this.getLineEndingStyle(measureShapeAnnotation.lineHeadStart);
            lineAnnotation.lineEndingStyle.end = this.getLineEndingStyle(measureShapeAnnotation.lineHeadEnd);
            let dateValue: Date;
            if (!isNullOrUndefined(measureShapeAnnotation.modifiedDate) && !isNaN(Date.parse(measureShapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(measureShapeAnnotation.modifiedDate));
                lineAnnotation.modifiedDate = dateValue;
            }
            lineAnnotation.caption.type = this.getCaptionType(measureShapeAnnotation.captionPosition);
            const hasUniCode: boolean = /[\u0600-\u06FF]/.test(lineAnnotation.text);
            lineAnnotation.caption.cap = !hasUniCode && measureShapeAnnotation.caption;
            lineAnnotation.leaderExt = this.convertPixelToPoint(measureShapeAnnotation.leaderLength);
            lineAnnotation.leaderLine = this.convertPixelToPoint(measureShapeAnnotation.leaderLineExtension);
            const commentsDetails: PdfComment[] = measureShapeAnnotation.comments;
            const bounds: { left: number; top: number; width: number; height: number } =
                JSON.parse(measureShapeAnnotation.bounds as string);
            lineAnnotation.bounds.height = bounds.height;
            lineAnnotation.bounds.width = bounds.width;
            lineAnnotation.bounds.x = bounds.left;
            lineAnnotation.bounds.y = bounds.top;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(lineAnnotation.comments, commentsDetails, lineAnnotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(lineAnnotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        lineAnnotation.comments.add(this.addCommentsCollection(detail, lineAnnotation.bounds));
                    }
                }
            }
            const reviewDetails: PdfReview = measureShapeAnnotation.review;
            this.updateReviewCollections(lineAnnotation, reviewDetails, lineAnnotation.bounds);
            lineAnnotation._dictionary.update('LLO', measureShapeAnnotation.leaderLineOffset);
            this.preserveIsLockProperty(measureShapeAnnotation, lineAnnotation);
            if (!isNullOrUndefined(measureShapeAnnotation.layer)) {
                lineAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(measureShapeAnnotation.layer);
            }
            const measureDetail: IMeasure = JSON.parse(measureShapeAnnotation.calibrate as string);
            if (!isNullOrUndefined(measureDetail)) {
                lineAnnotation._dictionary.set('Measure', this.setMeasureDictionary(measureDetail));
            }
            if (!isNullOrUndefined(measureShapeAnnotation.customData)) {
                lineAnnotation.setValues('CustomData', JSON.stringify(measureShapeAnnotation.customData));
            }
            if (measureShapeAnnotation.allowedInteractions && measureShapeAnnotation['allowedInteractions'] != null){
                lineAnnotation.setValues('AllowedInteractions', JSON.stringify(measureShapeAnnotation['allowedInteractions']));
            }
            if (this.shouldRegenerateAppearance(measureShapeAnnotation as IAnnotationItem)) {
                lineAnnotation.setAppearance(true);
            }
            lineAnnotation._dictionary._updated = true;
        }
        else if (!isNullOrUndefined(measureShapeAnnotation.shapeAnnotationType) && measureShapeAnnotation.shapeAnnotationType === 'Polyline' && (annotation instanceof PdfPolyLineAnnotation)) {
            const points: PointModel[] = JSON.parse(measureShapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const polylineAnnotation: PdfPolyLineAnnotation = annotation;
            polylineAnnotation._points = linePoints;
            polylineAnnotation.author = measureShapeAnnotation.author && measureShapeAnnotation.author.toString();
            if (!isNullOrUndefined(measureShapeAnnotation.note)) {
                polylineAnnotation.text = measureShapeAnnotation.note.toString();
            }
            polylineAnnotation._dictionary.set('NM', measureShapeAnnotation.annotName.toString());
            if (!isNullOrUndefined(measureShapeAnnotation.subject)) {
                polylineAnnotation.subject = measureShapeAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(measureShapeAnnotation.strokeColor)) {
                const strokeColor: { [key: string]: number } = JSON.parse(measureShapeAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                polylineAnnotation.color = color;
            }
            if (!isNullOrUndefined(measureShapeAnnotation.fillColor)) {
                const fillColor: { [key: string]: number } = JSON.parse(measureShapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)){
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    polylineAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    polylineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    polylineAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(measureShapeAnnotation.opacity)) {
                polylineAnnotation.opacity = measureShapeAnnotation.opacity;
            }
            if (!isNullOrUndefined(measureShapeAnnotation.layer)) {
                polylineAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(measureShapeAnnotation.layer);
            }
            const lineBorder: PdfAnnotationBorder = polylineAnnotation.border;
            lineBorder.width = measureShapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(measureShapeAnnotation.borderStyle);
            lineBorder.dash = measureShapeAnnotation.borderDashArray as number[];
            polylineAnnotation.border = lineBorder;
            polylineAnnotation.rotationAngle = this.getRotateAngle(measureShapeAnnotation.rotateAngle);
            polylineAnnotation.beginLineStyle = this.getLineEndingStyle(measureShapeAnnotation.lineHeadStart);
            polylineAnnotation.endLineStyle = this.getLineEndingStyle(measureShapeAnnotation.lineHeadEnd);
            let dateValue: Date;
            if (!isNullOrUndefined(measureShapeAnnotation.modifiedDate) && !isNaN(Date.parse(measureShapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(measureShapeAnnotation.modifiedDate));
                polylineAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = measureShapeAnnotation.comments;
            const bounds: { left: number; top: number; width: number; height: number } =
                JSON.parse(measureShapeAnnotation.bounds as string);
            polylineAnnotation.bounds = bounds as unknown as Rectangle;
            polylineAnnotation.bounds.x = bounds.left;
            polylineAnnotation.bounds.y = bounds.top;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(polylineAnnotation.comments, commentsDetails, polylineAnnotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(polylineAnnotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        polylineAnnotation.comments.add(this.addCommentsCollection(detail, polylineAnnotation.bounds));
                    }
                }
            }
            polylineAnnotation.lineExtension = this.convertPixelToPoint(measureShapeAnnotation.leaderLength);
            const reviewDetails: PdfReview = measureShapeAnnotation.review;
            this.updateReviewCollections(polylineAnnotation, reviewDetails, polylineAnnotation.bounds);
            polylineAnnotation._dictionary.set('IT', _PdfName.get(measureShapeAnnotation.indent.toString()));
            if (!isNullOrUndefined(measureShapeAnnotation.borderStyle) && measureShapeAnnotation.borderStyle === 'Cloud') {
                const dictionary: _PdfDictionary = new _PdfDictionary(page._crossReference);
                dictionary.update('S', _PdfName.get('C'));
                dictionary.update('I', measureShapeAnnotation.cloudIntensity);
                polylineAnnotation._dictionary.update('BE', dictionary);
                const rectDifferences: string[] = JSON.parse(measureShapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    polylineAnnotation._dictionary.update('RD', rd);
                }
            }
            this.preserveIsLockProperty(measureShapeAnnotation, polylineAnnotation);
            const measureDetail: IMeasure = JSON.parse(measureShapeAnnotation.calibrate as string);
            if (!isNullOrUndefined(measureDetail)) {
                polylineAnnotation._dictionary.set('Measure', this.setMeasureDictionary(measureDetail));
            }
            if (!isNullOrUndefined(measureShapeAnnotation.customData)) {
                polylineAnnotation.setValues('CustomData', JSON.stringify(measureShapeAnnotation.customData));
            }
            if (measureShapeAnnotation.allowedInteractions && measureShapeAnnotation['allowedInteractions'] !== null){
                polylineAnnotation.setValues('AllowedInteractions', JSON.stringify(measureShapeAnnotation['allowedInteractions']));
            }
            if (this.shouldRegenerateAppearance(measureShapeAnnotation as IAnnotationItem)) {
                polylineAnnotation.setAppearance(true);
            }
            polylineAnnotation._dictionary._updated = true;

        }
        else if (!isNullOrUndefined(measureShapeAnnotation.shapeAnnotationType) && (measureShapeAnnotation.shapeAnnotationType as string) === 'Polyline' &&
                (measureShapeAnnotation.shapeAnnotationType as string) === 'PolygonRadius' || (measureShapeAnnotation.shapeAnnotationType === 'Circle')) {
            const bounds: Rect = JSON.parse(measureShapeAnnotation.bounds as string);
            const cropValues: PointBase = this.getCropBoxValue(page, false);
            const left: number = this.convertPixelToPoint(bounds.left);
            const top: number = this.convertPixelToPoint(bounds.top);
            const width: number = this.convertPixelToPoint(bounds.width);
            const height: number = this.convertPixelToPoint(bounds.height);
            if (isNullOrUndefined(bounds.left)) {
                (measureShapeAnnotation.bounds as IRendererBoundsPayload).left = 0;
            }
            if (isNullOrUndefined(bounds.top)) {
                (measureShapeAnnotation.bounds as IRendererBoundsPayload).top = 0;
            }
            let cropX: number = 0;
            let cropY: number = 0;
            if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }
            else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
                cropX = cropValues.x;
                cropY = cropValues.y;
            }
            if (annotation instanceof PdfCircleAnnotation) {
                const circleAnnotation: PdfCircleAnnotation = annotation;
                const x: number = cropX + left;
                const y: number = cropY + top;
                circleAnnotation.bounds = { x: x, y: y, width: width, height: height };
                if (!isNullOrUndefined(measureShapeAnnotation.note)) {
                    circleAnnotation.text = measureShapeAnnotation.note.toString();
                }
                circleAnnotation.author = measureShapeAnnotation.author && measureShapeAnnotation.author.toString();
                circleAnnotation._dictionary.set('NM', measureShapeAnnotation.annotName.toString());
                if (!isNullOrUndefined(measureShapeAnnotation.subject)) {
                    circleAnnotation.subject = measureShapeAnnotation.subject.toString();
                }
                if (!isNullOrUndefined(measureShapeAnnotation.strokeColor)) {
                    const strokeColor: { [key: string]: number } = JSON.parse(measureShapeAnnotation.strokeColor);
                    const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                    circleAnnotation.color = color;
                }
                if (!isNullOrUndefined(measureShapeAnnotation.fillColor)) {
                    const fillColor: { [key: string]: number } = JSON.parse(measureShapeAnnotation.fillColor);
                    if (!this.isTransparentColor(fillColor)) {
                        const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                        circleAnnotation.innerColor = innerColor;
                    }
                    if (fillColor.a < 1 && fillColor.a > 0) {
                        circleAnnotation._dictionary.update('FillOpacity', fillColor.a);
                        fillColor.a = 1;
                    }
                    else {
                        circleAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    }
                }
                if (!isNullOrUndefined(measureShapeAnnotation.opacity)) {
                    circleAnnotation.opacity = measureShapeAnnotation.opacity;
                }
                const lineBorder: PdfAnnotationBorder = circleAnnotation.border;
                lineBorder.width = measureShapeAnnotation.thickness;
                lineBorder.style = this.getBorderStyle(measureShapeAnnotation.borderStyle);
                lineBorder.dash = measureShapeAnnotation.borderDashArray as number[];
                circleAnnotation.border = lineBorder;
                circleAnnotation.rotationAngle = this.getRotateAngle(measureShapeAnnotation.rotateAngle);
                let dateValue: Date;
                if (!isNullOrUndefined(measureShapeAnnotation.modifiedDate) && !isNaN(Date.parse(measureShapeAnnotation.modifiedDate))) {
                    dateValue = new Date(Date.parse(measureShapeAnnotation.modifiedDate));
                    circleAnnotation.modifiedDate = dateValue;
                }
                const commentsDetails: PdfComment[] = measureShapeAnnotation.comments;
                if (commentsDetails.length > 0) {
                    const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                    // Step 1: Update existing comments
                    this.updateCommentsRecursively(circleAnnotation.comments, commentsDetails, circleAnnotation.bounds);
                    // Step 2: Remove comments not present in commentsDetails
                    const validAnnotNames: Set<string> = new Set(
                        commentsDetails.map(function (detail: PdfComment): string {
                            return detail.annotName;
                        })
                    );
                    this.removeDeletedCommentsRecursively(circleAnnotation.comments, validAnnotNames);
                    // Step 3: Add new comments
                    for (const detail of commentsDetails) {
                        if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                            circleAnnotation.comments.add(this.addCommentsCollection(detail, circleAnnotation.bounds));
                        }
                    }
                }
                const reviewDetails: PdfReview = measureShapeAnnotation.review;
                this.updateReviewCollections(circleAnnotation, reviewDetails, circleAnnotation.bounds);
                if (!isNullOrUndefined(measureShapeAnnotation.borderStyle) && measureShapeAnnotation.borderStyle === 'Cloud') {
                    const borderEffect: PdfBorderEffect = circleAnnotation.borderEffect;
                    borderEffect.style = PdfBorderEffectStyle.cloudy; borderEffect.intensity = measureShapeAnnotation.cloudIntensity;
                    circleAnnotation.borderEffect = borderEffect;
                    const rectDifferences: string[] = JSON.parse(measureShapeAnnotation.rectangleDifference as string);
                    if (rectDifferences && rectDifferences.length > 0) {
                        const rd: number[] = this.getRDValues(rectDifferences);
                        circleAnnotation._dictionary.update('RD', rd);
                    }
                }
                else if (!isNullOrUndefined(circleAnnotation.borderEffect) &&
                         circleAnnotation.borderEffect.style === PdfBorderEffectStyle.cloudy) {
                    circleAnnotation.borderEffect.style = PdfBorderEffectStyle.solid;
                }
                this.preserveIsLockProperty(measureShapeAnnotation, circleAnnotation);
                circleAnnotation.measureType = PdfCircleMeasurementType.radius;
                const measureDetail: IMeasure = JSON.parse(measureShapeAnnotation.calibrate as string);
                if (!isNullOrUndefined(measureDetail)) {
                    circleAnnotation._dictionary.set('Measure', this.setMeasureDictionary(measureDetail));
                }
                if (!isNullOrUndefined(measureShapeAnnotation.customData)) {
                    circleAnnotation.setValues('CustomData', JSON.stringify(measureShapeAnnotation.customData));
                }
                if (this.shouldRegenerateAppearance(measureShapeAnnotation as IAnnotationItem)) {
                    circleAnnotation.setAppearance(true);
                }
                if (!isNullOrUndefined(measureShapeAnnotation.layer)) {
                    circleAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(measureShapeAnnotation.layer);
                }
                circleAnnotation._dictionary._updated = true;
            }
        } else if (!isNullOrUndefined(measureShapeAnnotation.shapeAnnotationType) && (measureShapeAnnotation.shapeAnnotationType === 'Polygon') && measureShapeAnnotation.indent !== 'PolygonRadius' && (annotation instanceof PdfPolygonAnnotation)) {
            const points: PointModel[] = JSON.parse(measureShapeAnnotation.vertexPoints as string);
            const linePoints: Point[] = this.getSaveVertexPoints(points, page);
            const polygonAnnotation: PdfPolygonAnnotation = annotation;
            polygonAnnotation._points = linePoints;
            polygonAnnotation.author = measureShapeAnnotation.author && measureShapeAnnotation.author.toString();
            if (!isNullOrUndefined(measureShapeAnnotation.note)) {
                polygonAnnotation.text = measureShapeAnnotation.note.toString();
            }
            if (!isNullOrUndefined(measureShapeAnnotation.annotName)) {
                polygonAnnotation.name = measureShapeAnnotation.annotName.toString();
            }
            if (!isNullOrUndefined(measureShapeAnnotation.subject)) {
                polygonAnnotation.subject = measureShapeAnnotation.subject.toString();
            }
            if (!isNullOrUndefined(measureShapeAnnotation.strokeColor)) {
                const strokeColor: { [key: string]: number } = JSON.parse(measureShapeAnnotation.strokeColor);
                polygonAnnotation.color = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
            }
            if (!isNullOrUndefined(measureShapeAnnotation.fillColor)) {
                const fillColor: { [key: string]: number } = JSON.parse(measureShapeAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)){
                    const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    polygonAnnotation.innerColor = innerColor;
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    polygonAnnotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    polygonAnnotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(measureShapeAnnotation.opacity)) {
                polygonAnnotation.opacity = measureShapeAnnotation.opacity;
            }
            const lineBorder: PdfAnnotationBorder = polygonAnnotation.border;
            lineBorder.width = measureShapeAnnotation.thickness;
            lineBorder.style = this.getBorderStyle(measureShapeAnnotation.borderStyle);
            if (!isNullOrUndefined(measureShapeAnnotation.borderDashArray)) {
                lineBorder.dash = measureShapeAnnotation.borderDashArray as number[];
            }
            polygonAnnotation.border = lineBorder;
            polygonAnnotation._dictionary.update('IT', _PdfName.get(measureShapeAnnotation.indent.toString()));
            polygonAnnotation.rotationAngle = this.getRotateAngle(measureShapeAnnotation.rotateAngle);
            let dateValue: Date;
            if (!isNullOrUndefined(measureShapeAnnotation.modifiedDate) && !isNaN(Date.parse(measureShapeAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(measureShapeAnnotation.modifiedDate));
                polygonAnnotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = measureShapeAnnotation.comments;
            const bounds: { left: number; top: number; width: number; height: number } =
                JSON.parse(measureShapeAnnotation.bounds as string);
            polygonAnnotation.bounds = bounds as unknown as Rectangle;
            polygonAnnotation.bounds.x = bounds.left;
            polygonAnnotation.bounds.y = bounds.top;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(polygonAnnotation.comments, commentsDetails, polygonAnnotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(polygonAnnotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        polygonAnnotation.comments.add(this.addCommentsCollection(detail, polygonAnnotation.bounds));
                    }
                }
            }
            if (!isNullOrUndefined(measureShapeAnnotation.layer)) {
                polygonAnnotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(measureShapeAnnotation.layer);
            }
            polygonAnnotation.lineExtension = this.convertPixelToPoint(measureShapeAnnotation.leaderLength);
            const reviewDetails: PdfReview = measureShapeAnnotation.review;
            this.updateReviewCollections(polygonAnnotation, reviewDetails, polygonAnnotation.bounds);
            if (!isNullOrUndefined(measureShapeAnnotation.borderStyle) && measureShapeAnnotation.borderStyle === 'Cloud') {
                polygonAnnotation.borderEffect.style = PdfBorderEffectStyle.cloudy;
                polygonAnnotation.borderEffect.intensity = measureShapeAnnotation['cloudIntensity'];
                const rectDifferences: string[] = JSON.parse(measureShapeAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    polygonAnnotation._dictionary.update('RD', rd);
                }
            }
            else if (!isNullOrUndefined(polygonAnnotation.borderEffect) &&
                     polygonAnnotation.borderEffect.style === PdfBorderEffectStyle.cloudy) {
                polygonAnnotation.borderEffect.style = PdfBorderEffectStyle.solid;
            }
            this.preserveIsLockProperty(measureShapeAnnotation, polygonAnnotation);
            const measureDetail: IMeasure = JSON.parse(measureShapeAnnotation.calibrate as string);
            if (!isNullOrUndefined(measureDetail)) {
                polygonAnnotation._dictionary.set('Measure', this.setMeasureDictionary(measureDetail));
                if (measureShapeAnnotation['indent'] === 'PolygonVolume' && Object.prototype.hasOwnProperty.call(measureDetail, 'depth')) {
                    polygonAnnotation._dictionary.update('Depth', measureDetail['depth']);
                }
            }
            if (!isNullOrUndefined(measureShapeAnnotation.customData)) {
                polygonAnnotation.setValues('CustomData', JSON.stringify(measureShapeAnnotation.customData));
            }
            if (measureShapeAnnotation.allowedInteractions && measureShapeAnnotation['allowedInteractions'] != null){
                polygonAnnotation.setValues('AllowedInteractions', JSON.stringify(measureShapeAnnotation['allowedInteractions']));
            }
            if (this.shouldRegenerateAppearance(measureShapeAnnotation as IAnnotationItem)) {
                polygonAnnotation.setAppearance(true);
            }
            polygonAnnotation._dictionary._updated = true;
        }
    }

    /**
     * @param {IPopupAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @param {boolean} isSpecificExport - export specific sticky notes annotation
     * @private
     * @returns {PdfPopupAnnotation} - returns sticky notes annotation
     */
    public addStickyNotes(details: IPopupAnnotationPayload, page: PdfPage, isSpecificExport?: boolean): PdfPopupAnnotation {
        const popUpAnnotation: IPopupAnnotationPayload = details;
        const bounds: Rect = JSON.parse(popUpAnnotation.bounds as string);
        const cropValues : PointBase = this.getCropBoxValue(page, false);
        const left: number = this.convertPixelToPoint(bounds.left);
        const top: number = this.convertPixelToPoint(bounds.top);
        const width: number = this.convertPixelToPoint(bounds.width);
        const height: number = this.convertPixelToPoint(bounds.height);
        let cropX : number = 0;
        let cropY : number = 0;
        if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        const annotation: PdfPopupAnnotation = new PdfPopupAnnotation(null,
                                                                      {x: cropX + left, y: cropY + top, width: width, height: height});
        annotation.author = popUpAnnotation['author'] && popUpAnnotation['author'].toString();
        if (popUpAnnotation['note'] != null) {
            annotation.text = popUpAnnotation['note'].toString();
        }
        if (popUpAnnotation['subject'] != null) {
            annotation.subject = popUpAnnotation['subject'].toString();
        }
        annotation._dictionary.set('NM', popUpAnnotation.annotName.toString());
        let dateValue: Date;
        if (!isNullOrUndefined(popUpAnnotation.modifiedDate) && !isNaN(Date.parse(popUpAnnotation.modifiedDate))) {
            dateValue = new Date(Date.parse(popUpAnnotation.modifiedDate));
            annotation.modifiedDate = dateValue;
        }
        const commentsDetails: PdfComment[] = popUpAnnotation.comments;
        if (commentsDetails.length > 0) {
            for (let i: number = 0; i < commentsDetails.length; i++) {
                annotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)], annotation.bounds));
            }
        }
        const reviewDetails: PdfReview = popUpAnnotation.review;
        annotation.reviewHistory.add(this.addReviewCollections(reviewDetails, annotation.bounds));
        const color: PdfColor = {r: 255, g: 255, b: 51};
        annotation.color = color;
        annotation.opacity = popUpAnnotation.opacity;
        annotation.icon = PdfPopupIcon.comment;
        this.preserveIsLockProperty(popUpAnnotation, annotation);
        if (!isNullOrUndefined(popUpAnnotation.customData)) {
            annotation.setValues('CustomData', JSON.stringify(popUpAnnotation.customData));
        }
        if (popUpAnnotation.originalName) {
            annotation.name = popUpAnnotation.originalName;
        }
        if (!isNullOrUndefined(popUpAnnotation.layer)) {
            annotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(popUpAnnotation.layer);
        }
        if (!isNullOrUndefined(popUpAnnotation.isPrint)) {
            annotation.setValues('IsPrint', popUpAnnotation.isPrint.toString());
        }
        annotation.setAppearance(true);
        page.annotations.add(annotation);
        if (isSpecificExport) {
            return annotation;
        }
        return undefined;
    }

    /**
     * @param {IPopupAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @private
     * @returns {void}
     */
    public updateStickyNotes(details: IPopupAnnotationPayload, page: PdfPage): void {
        const popUpAnnotation: IPopupAnnotationPayload = details;
        const pageNo: number = parseInt(popUpAnnotation['pageNumber'].toString(), 10);
        const annotationIndex: number = parseInt(popUpAnnotation['annotationIndex'].toString(), 10);
        let stickyNotesAnnotation: PdfAnnotation;
        const pdfAnnotations: PdfAnnotationCollection = page.annotations;
        const matchedAnnotation: IAnnotationList =
            this.pdfViewerBase.pdfAnnotationList.find((item: IAnnotationList) => item.annotationIndex === annotationIndex &&
                item.pageIndex === pageNo);
        for (let i: number = 0; i < pdfAnnotations.count; i++) {
            const currentAnnotation: PdfAnnotation = page.annotations.at(i);
            if (currentAnnotation._dictionary.objId === matchedAnnotation.annotation._dictionary.objId) {
                stickyNotesAnnotation = currentAnnotation;
                break;
            }
        }
        const bounds: Rect = JSON.parse(popUpAnnotation.bounds as string);
        const cropValues : PointBase = this.getCropBoxValue(page, false);
        const left: number = this.convertPixelToPoint(bounds.left);
        const top: number = this.convertPixelToPoint(bounds.top);
        const width: number = this.convertPixelToPoint(bounds.width);
        const height: number = this.convertPixelToPoint(bounds.height);
        let cropX : number = 0;
        let cropY : number = 0;
        if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        if (stickyNotesAnnotation instanceof PdfPopupAnnotation) {
            const annotation: PdfPopupAnnotation = stickyNotesAnnotation;
            const x: number = cropX + left;
            const y: number = cropY + top;
            annotation.bounds = {x: x, y: y, width: width, height: height};
            annotation.author = popUpAnnotation['author'] && popUpAnnotation['author'].toString();
            if (popUpAnnotation['note'] != null) {
                annotation.text = popUpAnnotation['note'].toString();
            }
            if (popUpAnnotation['subject'] != null) {
                annotation.subject = popUpAnnotation['subject'].toString();
            }
            annotation._dictionary.set('NM', popUpAnnotation.annotName.toString());
            let dateValue: Date;
            if (!isNullOrUndefined(popUpAnnotation.modifiedDate) && !isNaN(Date.parse(popUpAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(popUpAnnotation.modifiedDate));
                annotation.modifiedDate = dateValue;
            }
            const commentsDetails: PdfComment[] = popUpAnnotation.comments;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(annotation.comments, commentsDetails, annotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(annotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        annotation.comments.add(this.addCommentsCollection(detail, annotation.bounds));
                    }
                }
            }
            if (!isNullOrUndefined(popUpAnnotation.layer)) {
                annotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(popUpAnnotation.layer);
            }
            const reviewDetails: PdfReview = popUpAnnotation.review;
            this.updateReviewCollections(annotation, reviewDetails, annotation.bounds);
            const color: PdfColor = {r: 255, g: 255, b: 51};
            annotation.color = color;
            const isOpacityChanged: boolean = !isNullOrUndefined(popUpAnnotation.opacity) &&
                Math.abs(annotation.opacity - popUpAnnotation.opacity) > 0.001;
            annotation.opacity = popUpAnnotation.opacity;
            if (isOpacityChanged) {
                this.redrawStickyNoteAppearance(annotation);
            }
            annotation.icon = PdfPopupIcon.comment;
            this.preserveIsLockProperty(popUpAnnotation, annotation);
            if (!isNullOrUndefined(popUpAnnotation.customData)) {
                annotation.setValues('CustomData', JSON.stringify(popUpAnnotation.customData));
            }
            annotation._dictionary._updated = true;
        }
    }

    private redrawStickyNoteAppearance(annotation: PdfPopupAnnotation): void {
        const template: PdfTemplate = annotation._createPopupAppearance();
        if (isNullOrUndefined(template) || isNullOrUndefined(template._content)) {
            return;
        }
        const crossReference: _PdfCrossReference = annotation._crossReference;
        let appearance: _PdfDictionary = annotation._dictionary.has('AP') ? annotation._dictionary.get('AP') : null;
        if (isNullOrUndefined(appearance)) {
            appearance = new _PdfDictionary(crossReference);
            annotation._dictionary.update('AP', appearance);
        }
        const reference: _PdfReference = crossReference._getNextReference();
        template._content.dictionary._updated = true;
        template._content.reference = reference;
        crossReference._cacheMap.set(reference, template._content);
        appearance.set('N', reference);
        appearance._updated = true;
    }

    private updateCommentsRecursively(pdfComments: PdfPopupAnnotationCollection, commentsDetails: PdfComment[],
                                      bounds: Rectangle): void {
        if (!pdfComments || typeof pdfComments.count !== 'number') {
            return;
        }
        for (let i: number = 0; i < pdfComments.count; i++) {
            const pdfComment: PdfPopupAnnotation = pdfComments.at(i);
            if (!pdfComment) {
                continue;
            }
            const detail: PdfComment = commentsDetails.find((d: PdfComment) => {
                return d.annotName === pdfComment._dictionary.get('NM');
            });
            if (detail && detail.commentStatus === 'ExistingModified') {
                this.updateCommentsCollection(
                    detail,
                    pdfComment,
                    bounds
                );
            }
            if (pdfComment.comments && pdfComment.comments.count > 0) {
                this.updateCommentsRecursively(
                    pdfComment.comments,
                    commentsDetails,
                    bounds
                );
            }
        }
    }

    private removeDeletedCommentsRecursively(pdfComments: PdfPopupAnnotationCollection, validAnnotNames: Set<string>): void {
        if (!pdfComments || typeof pdfComments.count !== 'number' || typeof pdfComments.removeAt !== 'function') {
            return;
        }
        for (let i: number = pdfComments.count - 1; i >= 0; i--) {
            const popup: PdfPopupAnnotation = pdfComments.at(i);
            if (!popup) {
                continue;
            }
            const popupAnnotName: string = this.getPopupAnnotName(popup);
            if (!popupAnnotName || !validAnnotNames.has(popupAnnotName)) {
                pdfComments.removeAt(i);
                continue;
            }
            if (popup.comments && typeof popup.comments.count === 'number') {
                this.removeDeletedCommentsRecursively(popup.comments, validAnnotNames);
            }
        }
    }

    private getPopupAnnotName(popup: PdfPopupAnnotation): string | undefined {
        if (!popup || !popup._dictionary || typeof popup._dictionary.get !== 'function') {
            return undefined;
        }
        if (!popup._dictionary.has('NM')) {
            return undefined;
        }
        const nmValue: IPdfNameValue | string = popup._dictionary.get('NM');
        if (isNullOrUndefined(nmValue)) {
            return undefined;
        }
        return String(nmValue);
    }

    private static hasDynamicText(freeTextAnnotation: IFreeTextAnnotationPayload): boolean {
        return Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'dynamicText') &&
               !isNullOrUndefined(freeTextAnnotation.dynamicText.toString());
    }

    private static setFontFromKeys(freeTextAnnotation: IFreeTextAnnotationPayload, annotation: PdfFreeTextAnnotation,
                                   textFont: IFontCollectionPayload, fontSize: number, fontStyle: PdfFontStyle): void {
        const font: PdfTrueTypeFont = PdfViewerUtils.tryGetFontFromKeys(textFont,
                                                                        freeTextAnnotation.dynamicText.toString(), fontSize, fontStyle);
        if (!isNullOrUndefined(font)) {
            annotation.font = font;
            annotation.setAppearance(true);
        }
        else {
            annotation.setAppearance(false);
        }
    }


    /**
     * @param {IFreeTextAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @param {string} textFont - textFont
     * @param {boolean} isSpecificExport - export specific freetext annotation
     * @private
     * @returns {PdfFreeTextAnnotation} - returns freetext annotation
     */
    public addFreeText(details: IFreeTextAnnotationPayload, page: PdfPage, textFont?: IFontCollectionPayload,
                       isSpecificExport?: boolean): PdfFreeTextAnnotation {
        const freeTextAnnotation: IFreeTextAnnotationPayload = details;
        const bounds: Rect = JSON.parse(freeTextAnnotation.bounds as string);
        const cropValues : PointBase = this.getCropBoxValue(page, false);
        const left: number = this.convertPixelToPoint(bounds.left);
        const top: number = this.convertPixelToPoint(bounds.top);
        const width: number = this.convertPixelToPoint(bounds.width);
        const height: number = this.convertPixelToPoint(bounds.height);
        let cropX : number = 0;
        let cropY : number = 0;
        if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        const annotation: PdfFreeTextAnnotation = new PdfFreeTextAnnotation(
            {x: cropX + left, y: cropY + top, width: width, height: height});
        annotation.setAppearance(true);
        annotation.author = freeTextAnnotation['author'] && freeTextAnnotation['author'].toString();
        let dateValue: Date;
        if (!isNullOrUndefined(freeTextAnnotation.modifiedDate) && !isNaN(Date.parse(freeTextAnnotation.modifiedDate))) {
            dateValue = new Date(Date.parse(freeTextAnnotation.modifiedDate));
            annotation.modifiedDate = dateValue;
        }
        const reviewDetails: PdfReview = freeTextAnnotation.review;
        annotation.reviewHistory.add(this.addReviewCollections(reviewDetails, annotation.bounds));
        annotation._dictionary.set('NM', freeTextAnnotation.annotName.toString());
        if (freeTextAnnotation.calloutLines) {
            const points: Point[] = typeof freeTextAnnotation.calloutLines === 'string' ?
                JSON.parse(freeTextAnnotation.calloutLines  as string) as Point[] : freeTextAnnotation.calloutLines as Point[];
            annotation.calloutLines = this.getRotatedCalloutPoints(points, page);
            annotation.lineEndingStyle = this.getLineEndingStyle(freeTextAnnotation.lineEndingStyle ?
                freeTextAnnotation.lineEndingStyle : 'Open');
            annotation.annotationIntent = PdfAnnotationIntent.freeTextCallout;
        } else {
            annotation.lineEndingStyle = PdfLineEndingStyle.openArrow;
            annotation.annotationIntent = PdfAnnotationIntent.freeTextTypeWriter;
        }
        let fontSize: number = 0;
        if (!isNullOrUndefined(freeTextAnnotation.fontSize)) {
            fontSize = parseFloat(freeTextAnnotation.fontSize.toString());
        }
        fontSize = !isNullOrUndefined(fontSize) && !isNaN(fontSize) && fontSize > 0 ? fontSize : 16; //default 16px
        const fontFamily: PdfFontFamily = this.getFontFamily(freeTextAnnotation.fontFamily);
        let fontJson: {[key: string]: boolean} = {};
        if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'font') && !isNullOrUndefined(freeTextAnnotation.font)) {
            fontJson = freeTextAnnotation.font as {[key: string]: boolean};
        }
        const fontStyle: PdfFontStyle = this.getFontStyle(fontJson);
        annotation.font = new PdfStandardFont(fontFamily, this.convertPixelToPoint(fontSize), fontStyle);
        if (AnnotationRenderer.hasDynamicText(freeTextAnnotation)) {
            if (!isNullOrUndefined(textFont) && Object.keys(textFont).length > 0) {
                const fontKey: string = PdfViewerUtils.getFontKey(textFont, freeTextAnnotation.fontFamily.toLowerCase());
                if (!isNullOrUndefined(fontKey)) {
                    const fontStream: string = PdfViewerUtils.processFontStream(textFont[`${fontKey}`]) as string;
                    const font: PdfTrueTypeFont = new PdfTrueTypeFont(fontStream, this.convertPixelToPoint(fontSize), fontStyle);
                    const glyphPresent: boolean = PdfViewerUtils.isSupportedFont(freeTextAnnotation.dynamicText.toString(), font);
                    annotation.setAppearance(glyphPresent);
                    if (glyphPresent) {
                        annotation.font = font;
                    } else {
                        AnnotationRenderer.setFontFromKeys(freeTextAnnotation, annotation, textFont, fontSize, fontStyle);
                    }
                } else {
                    AnnotationRenderer.setFontFromKeys(freeTextAnnotation, annotation, textFont, fontSize, fontStyle);
                }
            }
            else {
                try {
                    annotation.font.measureString(freeTextAnnotation.dynamicText.toString());
                }
                catch (e) {
                    annotation.setAppearance(false);
                }
            }
        }
        if (freeTextAnnotation['subject'] != null) {
            annotation.subject = freeTextAnnotation['subject'].toString();
        }
        // Markup Text
        annotation.text = '';
        if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'dynamicText') && !isNullOrUndefined(freeTextAnnotation.dynamicText.toString())) {
            // Markup Text
            annotation.text = freeTextAnnotation.dynamicText.toString();
        }
        const rotateAngle: string = 'RotateAngle' + Math.abs(freeTextAnnotation.rotateAngle);
        annotation.rotationAngle = this.getRotateAngle(rotateAngle);
        const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
        const pxThickness: number = !isNullOrUndefined(freeTextAnnotation.thickness) ? freeTextAnnotation.thickness : 1;
        lineBorder.width = pxThickness * (72 / 96);
        if (!isNullOrUndefined(freeTextAnnotation.borderStyle) && freeTextAnnotation.borderStyle !== '') {
            lineBorder.style = this.getBorderStyle(freeTextAnnotation.borderStyle);
        }
        if (!isNullOrUndefined(freeTextAnnotation.borderDashArray)) {
            lineBorder.dash = freeTextAnnotation.borderDashArray as number[];
        }
        annotation.border = lineBorder;
        if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'padding') && !isNullOrUndefined(freeTextAnnotation.padding)){
            // let padding: PdfPaddings = new PdfPaddings(); // PdfPaddings not exist in ej2-pdf
            // annotation.setPaddings(padding);  // setPaddings not exist
        }
        if (!isNullOrUndefined(freeTextAnnotation.borderStyle) && freeTextAnnotation.borderStyle === 'Cloud') {
            const borderEffect: PdfBorderEffect = annotation.borderEffect;
            borderEffect.style = PdfBorderEffectStyle.cloudy;
            borderEffect.intensity = freeTextAnnotation.cloudIntensity;
            annotation.borderEffect = borderEffect;
            if (freeTextAnnotation.rectangleDifference) {
                const rectDifferences: string[] = JSON.parse(freeTextAnnotation.rectangleDifference as string);
                if (rectDifferences && rectDifferences.length > 0) {
                    const rd: number[] = this.getRDValues(rectDifferences);
                    annotation._dictionary.update('RD', rd);
                }
            }
        }
        annotation.opacity = !isNullOrUndefined(freeTextAnnotation.opacity) ? freeTextAnnotation.opacity : 1;
        if (!isNullOrUndefined(freeTextAnnotation.strokeColor)) {
            const strokeColor: { r: number; g: number; b: number } = JSON.parse(freeTextAnnotation.strokeColor);
            const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
            annotation.borderColor = color;
            // Modified Implementation for setting border width for transparent border
            if (!this.isTransparentColor(strokeColor)) {
                annotation.border.width = !isNullOrUndefined(freeTextAnnotation.thickness) ? freeTextAnnotation.thickness : 0;
            }
        }
        if (!isNullOrUndefined(freeTextAnnotation.fillColor)) {
            const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(freeTextAnnotation.fillColor);
            if (!this.isTransparentColor(fillColor)){
                const color: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                if (freeTextAnnotation.isTransparentSet) {
                    annotation.color = undefined;
                }
                else {
                    annotation.color = color;
                }
            }
            if (fillColor.a < 1 && fillColor.a > 0) {
                annotation._dictionary.update('FillOpacity', fillColor.a);
                fillColor.a = 1;
            }
            else {
                annotation._dictionary.update('FillOpacity', fillColor.a);
            }
        }
        if (!isNullOrUndefined(freeTextAnnotation.fontColor)) {
            const textMarkupColor: { [key: string]: number } = JSON.parse(freeTextAnnotation.fontColor);
            if (!this.isTransparentColor(textMarkupColor)){
                const fontColor: PdfColor = {r: textMarkupColor.r, g: textMarkupColor.g, b: textMarkupColor.b};
                annotation.textMarkUpColor = fontColor;
            }
        }
        if (!(annotation.border.width > 0)) {
            // With no border the PDF engine gives the text the full width; apply the inset it uses for a 1px border
            // so the text wraps the same way as in the viewer.
            const inset: number = 1.5;
            annotation._setPaddings(new _PdfPaddings(inset, inset, inset, inset));
        }
        const commentsDetails: PdfComment[] = freeTextAnnotation.comments;
        if (commentsDetails.length > 0) {
            for (let i: number = 0; i < commentsDetails.length; i++) {
                annotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)], annotation.bounds));
            }
        }
        this.preserveIsLockProperty(freeTextAnnotation, annotation);
        if (!isNullOrUndefined(freeTextAnnotation.layer)) {
            annotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(freeTextAnnotation.layer);
        }
        if (!isNullOrUndefined(freeTextAnnotation.customData)) {
            annotation.setValues('CustomData', JSON.stringify(freeTextAnnotation.customData));
        }
        if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'textAlign') && !isNullOrUndefined(freeTextAnnotation.textAlign))
        {
            annotation.textAlignment = this.getPdfTextAlignment(freeTextAnnotation.textAlign.toString().toLowerCase());
        }
        if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'allowedInteractions') && !isNullOrUndefined(freeTextAnnotation.allowedInteractions))
        {
            annotation.setValues('AllowedInteractions', JSON.stringify(freeTextAnnotation.allowedInteractions));
        }
        if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'annotationSelectorSettings') && !isNullOrUndefined(freeTextAnnotation['annotationSelectorSettings']))
        {
            annotation.setValues('AnnotationSelectorSettings', JSON.stringify(freeTextAnnotation['annotationSelectorSettings']));
        }
        if (freeTextAnnotation.originalName) {
            annotation.name = freeTextAnnotation.originalName;
        }
        if (!isNullOrUndefined(freeTextAnnotation.isPrint)) {
            annotation._dictionary.set('IsPrint', freeTextAnnotation.isPrint);
        }
        page.annotations.add(annotation);
        if (isSpecificExport) {
            return annotation;
        }
        return undefined;
    }

    /**
     * @param {IFreeTextAnnotationPayload} details - details
     * @param {PdfPage} page - page
     * @param {string} textFont - textFont
     * @private
     * @returns {void}
     */
    public updateFreeText(details: IFreeTextAnnotationPayload, page: PdfPage, textFont?: IFontCollectionPayload): void {
        const freeTextAnnotation: IFreeTextAnnotationPayload = details;
        const pageNo: number = freeTextAnnotation['pageNumber']
            ? parseInt(freeTextAnnotation['pageNumber'].toString(), 10)
            : parseInt(freeTextAnnotation['pageIndex'].toString(), 10);
        const annotationIndex: number = parseInt(freeTextAnnotation['annotationIndex'].toString(), 10);
        let freeTextPdfAnnotation: PdfAnnotation;
        const pdfAnnotations: PdfAnnotationCollection = page.annotations;
        const matchedAnnotation: IAnnotationList =
            this.pdfViewerBase.pdfAnnotationList.find((item: IAnnotationList) => item.annotationIndex === annotationIndex &&
                item.pageIndex === pageNo);
        for (let i: number = 0; i < pdfAnnotations.count; i++) {
            const currentAnnotation: PdfAnnotation = page.annotations.at(i);
            if (currentAnnotation._dictionary.objId === matchedAnnotation.annotation._dictionary.objId) {
                freeTextPdfAnnotation = currentAnnotation;
                break;
            }
        }
        const bounds: Rect = JSON.parse(freeTextAnnotation.bounds as string);
        const cropValues : PointBase = this.getCropBoxValue(page, false);
        const left: number = this.convertPixelToPoint(bounds.left);
        const top: number = this.convertPixelToPoint(bounds.top);
        const width: number = this.convertPixelToPoint(bounds.width);
        const height: number = this.convertPixelToPoint(bounds.height);
        let cropX : number = 0;
        let cropY : number = 0;
        if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        if (freeTextPdfAnnotation instanceof PdfFreeTextAnnotation) {
            const annotation: PdfFreeTextAnnotation = freeTextPdfAnnotation;
            const x: number = cropX + left;
            const y: number = cropY + top;
            let textBoxBounds: Rectangle;
            if (freeTextAnnotation.calloutLines) {
                annotation._textBoxBounds = { x: x, y: y, width: width, height: height };
                textBoxBounds = annotation._textBoxBounds;
            }
            else {
                annotation.bounds = { x: x, y: y, width: width, height: height };
                textBoxBounds = annotation.bounds;
            }
            if (this.shouldRegenerateAppearance(freeTextAnnotation as IAnnotationItem)) {
                annotation.setAppearance(true);
            }
            if (isNullOrUndefined(freeTextAnnotation['author'])) {
                freeTextAnnotation['author'] = 'Guest';
            }
            annotation.author = freeTextAnnotation['author'] && freeTextAnnotation['author'].toString();
            let dateValue: Date;
            if (!isNullOrUndefined(freeTextAnnotation.modifiedDate) && !isNaN(Date.parse(freeTextAnnotation.modifiedDate))) {
                dateValue = new Date(Date.parse(freeTextAnnotation.modifiedDate));
                annotation.modifiedDate = dateValue;
            }
            const reviewDetails: PdfReview = freeTextAnnotation.review;
            annotation.reviewHistory.add(this.addReviewCollections(reviewDetails, textBoxBounds));
            annotation._dictionary.set('NM', freeTextAnnotation.annotName.toString());
            if (freeTextAnnotation.calloutLines) {
                const points: PointModel[] = JSON.parse(freeTextAnnotation.calloutLines as string);
                const calloutPoints: { x: number; y: number }[] = [];
                for (let index: number = 0; index < points.length; index++) {
                    const x: number = this.convertPixelToPoint(points[parseInt(index.toString(), 10)].x);
                    const y: number = this.convertPixelToPoint(points[parseInt(index.toString(), 10)].y);
                    const newPoint: { x: number; y: number } = { x: x, y: y };
                    if (index < calloutPoints.length) {
                        // eslint-disable-next-line security/detect-object-injection
                        calloutPoints[index] = newPoint;
                    } else {
                        calloutPoints.push(newPoint);
                    }
                }
                annotation.calloutLines = calloutPoints;
                annotation.lineEndingStyle = this.getLineEndingStyle(freeTextAnnotation.lineEndingStyle ?
                    freeTextAnnotation.lineEndingStyle : 'Open');
                annotation.annotationIntent = PdfAnnotationIntent.freeTextCallout;
            } else {
                annotation.lineEndingStyle = PdfLineEndingStyle.openArrow;
                annotation.annotationIntent = PdfAnnotationIntent.freeTextTypeWriter;
            }
            let fontSize: number = 0;
            if (!isNullOrUndefined(freeTextAnnotation.fontSize)) {
                fontSize = parseFloat(freeTextAnnotation.fontSize.toString());
            }
            fontSize = !isNullOrUndefined(fontSize) && !isNaN(fontSize) && fontSize > 0 ? fontSize : 16; //default 16px
            const fontFamily: PdfFontFamily = this.getFontFamily(freeTextAnnotation.fontFamily);
            let fontJson: { [key: string]: boolean } = {};
            if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'font') && !isNullOrUndefined(freeTextAnnotation.font)) {
                fontJson = freeTextAnnotation.font as { [key: string]: boolean };
            }
            const fontStyle: PdfFontStyle = this.getFontStyle(fontJson);
            annotation.font = new PdfStandardFont(fontFamily, this.convertPixelToPoint(fontSize), fontStyle);
            if (AnnotationRenderer.hasDynamicText(freeTextAnnotation)) {
                if (!isNullOrUndefined(textFont) && Object.keys(textFont).length > 0) {
                    const fontKey: string = PdfViewerUtils.getFontKey(textFont, freeTextAnnotation.fontFamily.toLowerCase());
                    if (!isNullOrUndefined(fontKey)) {
                        const fontStream: string = PdfViewerUtils.processFontStream(textFont[`${fontKey}`]) as string;
                        const font: PdfTrueTypeFont = new PdfTrueTypeFont(fontStream, this.convertPixelToPoint(fontSize), fontStyle);
                        const glyphPresent: boolean = PdfViewerUtils.isSupportedFont(freeTextAnnotation.dynamicText.toString(), font);
                        annotation.setAppearance(glyphPresent);
                        if (glyphPresent) {
                            annotation.font = font;
                        } else {
                            AnnotationRenderer.setFontFromKeys(freeTextAnnotation, annotation, textFont, fontSize, fontStyle);
                        }
                    } else {
                        AnnotationRenderer.setFontFromKeys(freeTextAnnotation, annotation, textFont, fontSize, fontStyle);
                    }
                }
                else {
                    try {
                        annotation.font.measureString(freeTextAnnotation.dynamicText.toString());
                    }
                    catch (e) {
                        annotation.setAppearance(false);
                    }
                }
            }
            if (freeTextAnnotation['subject'] != null) {
                annotation.subject = freeTextAnnotation['subject'].toString();
            }
            // Markup Text
            annotation.text = '';
            if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'dynamicText') && !isNullOrUndefined(freeTextAnnotation.dynamicText.toString())) {
                // Markup Text
                annotation.text = freeTextAnnotation.dynamicText.toString();
            }
            const rotateAngle: string = 'RotateAngle' + Math.abs(freeTextAnnotation.rotateAngle);
            const desiredRotation: PdfRotationAngle = this.getRotateAngle(rotateAngle);
            const adjustedValue: PdfRotationAngle = (desiredRotation - annotation.rotationAngle + 4) % 4;
            annotation.rotationAngle = adjustedValue;
            const lineBorder: PdfAnnotationBorder = annotation.border;
            lineBorder.width = !isNullOrUndefined(freeTextAnnotation.thickness) ? freeTextAnnotation.thickness : 1;
            lineBorder.style = this.getBorderStyle(freeTextAnnotation.borderStyle);
            lineBorder.dash = freeTextAnnotation.borderDashArray as number[];
            annotation.border = lineBorder;
            annotation.border.width = lineBorder.width;
            if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'padding') && !isNullOrUndefined(freeTextAnnotation.padding)) {
                // let padding: PdfPaddings = new PdfPaddings(); // PdfPaddings not exist in ej2-pdf
                // annotation.setPaddings(padding);  // setPaddings not exist
            }
            if (!isNullOrUndefined(freeTextAnnotation.borderStyle) && freeTextAnnotation.borderStyle === 'Cloud') {
                const borderEffect: PdfBorderEffect = annotation.borderEffect;
                borderEffect.style = PdfBorderEffectStyle.cloudy;
                borderEffect.intensity = freeTextAnnotation.cloudIntensity;
                annotation.borderEffect = borderEffect;
                if (freeTextAnnotation.rectangleDifference) {
                    const rectDifferences: string[] = JSON.parse(freeTextAnnotation.rectangleDifference as string);
                    if (rectDifferences && rectDifferences.length > 0) {
                        const rd: number[] = this.getRDValues(rectDifferences);
                        annotation._dictionary.update('RD', rd);
                    }
                }
            }
            else if (!isNullOrUndefined(annotation.borderEffect) && annotation.borderEffect.style === PdfBorderEffectStyle.cloudy) {
                annotation.borderEffect.style = PdfBorderEffectStyle.solid;
            }
            annotation.opacity = !isNullOrUndefined(freeTextAnnotation.opacity) ? freeTextAnnotation.opacity : 1;
            if (!isNullOrUndefined(freeTextAnnotation.strokeColor)) {
                const strokeColor: { [key: string]: number } = JSON.parse(freeTextAnnotation.strokeColor);
                const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
                annotation.borderColor = color;
                // Modified Implementation for setting border width for transparent border
                if (!this.isTransparentColor(strokeColor)) {
                    annotation.border.width = !isNullOrUndefined(freeTextAnnotation.thickness) ? freeTextAnnotation.thickness : 0;
                }
            }
            if (!isNullOrUndefined(freeTextAnnotation.fillColor)) {
                const fillColor: { [key: string]: number } = JSON.parse(freeTextAnnotation.fillColor);
                if (!this.isTransparentColor(fillColor)) {
                    const color: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                    if (freeTextAnnotation.isTransparentSet) {
                        annotation.color = undefined;
                    }
                    else {
                        annotation.color = color;
                    }
                }
                if (fillColor.a < 1 && fillColor.a > 0) {
                    annotation._dictionary.update('FillOpacity', fillColor.a);
                    fillColor.a = 1;
                }
                else {
                    annotation._dictionary.update('FillOpacity', fillColor.a);
                }
            }
            if (!isNullOrUndefined(freeTextAnnotation.fontColor)) {
                const textMarkupColor: { [key: string]: number } = JSON.parse(freeTextAnnotation.fontColor);
                if (!this.isTransparentColor(textMarkupColor)) {
                    const fontColor: PdfColor = {r: textMarkupColor.r, g: textMarkupColor.g, b: textMarkupColor.b};
                    annotation.textMarkUpColor = fontColor;
                }
            }
            const commentsDetails: PdfComment[] = freeTextAnnotation.comments;
            if (commentsDetails.length > 0) {
                const validIndices: number[] = commentsDetails.map((detail: PdfComment) => detail.commentsIndex);
                // Step 1: Update existing comments
                this.updateCommentsRecursively(annotation.comments, commentsDetails, annotation.bounds);
                // Step 2: Remove comments not present in commentsDetails
                const validAnnotNames: Set<string> = new Set(
                    commentsDetails.map(function (detail: PdfComment): string {
                        return detail.annotName;
                    })
                );
                this.removeDeletedCommentsRecursively(annotation.comments, validAnnotNames);
                // Step 3: Add new comments
                for (const detail of commentsDetails) {
                    if (detail.commentStatus === 'NewlyAdded' && detail.shapeAnnotationType === '') {
                        annotation.comments.add(this.addCommentsCollection(detail, textBoxBounds));
                    }
                }
            }
            this.preserveIsLockProperty(freeTextAnnotation, annotation);
            if (!isNullOrUndefined(freeTextAnnotation.layer)) {
                annotation.layer = this.pdfViewer.pdfRendererModule.findAnnotationLayerById(freeTextAnnotation.layer);
            }
            if (!isNullOrUndefined(freeTextAnnotation.customData)) {
                annotation.setValues('CustomData', JSON.stringify(freeTextAnnotation.customData));
            }
            if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'textAlign') && !isNullOrUndefined(freeTextAnnotation.textAlign)) {
                annotation.textAlignment = this.getPdfTextAlignment(freeTextAnnotation.textAlign.toString().toLowerCase());
            }
            if (Object.prototype.hasOwnProperty.call(freeTextAnnotation, 'allowedInteractions') && !isNullOrUndefined(freeTextAnnotation.allowedInteractions)) {
                annotation.setValues('AllowedInteractions', JSON.stringify(freeTextAnnotation.allowedInteractions));
            }
            annotation._dictionary._updated = true;
        }
    }
    private getPathBounds(Path: PdfPath): { x: number; y: number; width: number; height: number; } {
        if (!Path || !Path._points || Path._points.length === 0) {
            return null;
        }
        let minX: number = Number.MAX_VALUE;
        let minY: number = Number.MAX_VALUE;
        let maxX: number = Number.MIN_VALUE;
        let maxY: number = Number.MIN_VALUE;
        for (let i: number = 0; i < Path._points.length; i++) {
            const point: Point = Path._points[parseInt(i.toString(), 10)];
            if (!point) { continue; }
            if (point.x < minX) { minX = point.x; }
            if (point.y < minY) { minY = point.y; }
            if (point.x > maxX) { maxX = point.x; }
            if (point.y > maxY) { maxY = point.y; }
        }
        if (!isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY)) {
            return null;
        }
        return { x: minX, y: minY, width: Math.max(0, maxX - minX), height: Math.max(0, maxY - minY) };
    }

    private scalePathToBounds(
        path: PdfPath,
        target: { x: number; y: number; width: number; height: number; },
        preserveAspect: boolean = true,
        padding: number = 0,
        align: 'center'
    ): void {
        const src: {
            x: number;
            y: number;
            width: number;
            height: number;
        } = this.getPathBounds(path);
        if (!src || src.width === 0 || src.height === 0) {
            // Nothing to scale
            return;
        }

        // Available area after padding
        const availW: number = Math.max(0, target.width - 2 * padding);
        const availH: number = Math.max(0, target.height - 2 * padding);
        if (availW === 0 || availH === 0) {
            return;
        }

        // Compute scale
        let sx: number = availW / src.width;
        let sy: number = availH / src.height;
        if (preserveAspect) {
            const s: number = Math.min(sx, sy);
            sx = s;
            sy = s;
        }

        // Final content size after scaling
        const scaledW: number = src.width * sx;
        const scaledH: number = src.height * sy;

        // Base translation (top-left padding inside target)
        let tx: number = target.x + padding;
        let ty: number = target.y + padding;

        // Adjust by alignment inside the free space
        const extraX: number = availW - scaledW;
        const extraY: number = availH - scaledH;

        if (align) {
            tx += extraX / 2;
            ty += extraY / 2;
        }
        // Normalize -> scale -> translate (in-place)
        for (let i: number = 0; i < path._points.length; i++) {
            const p: Point = path._points[parseInt(i.toString(), 10)];
            const nx: number = (p.x - src.x) * sx + tx;
            const ny: number = (p.y - src.y) * sy + ty;
            p.x = nx;
            p.y = ny;
        }
    }

    private renderSignHereStamp(rubberStampAnnotation: PdfRubberStampAnnotation, rectangle: Rect, icon: string, textBrush:
    PdfBrush, page: PdfPage, pens: PdfPen, graphicsPath: PdfPath): void {
        const stringFormat: PdfStringFormat = new PdfStringFormat();
        const font: PdfFont = new PdfStandardFont(PdfFontFamily.helvetica,
                                                  Math.max(1, this.pdfViewer.annotationModule.calculateFontSize(icon.toUpperCase(),
                                                                                                                rectangle) - 6),
                                                  PdfFontStyle.bold | PdfFontStyle.italic);
        stringFormat.alignment = PdfTextAlignment.center;
        stringFormat.lineAlignment = PdfVerticalAlignment.middle;
        const appearance: PdfTemplate = rubberStampAnnotation.appearance.normal;
        const padding: number = Math.min(5, rectangle.width * 0.05);
        const pointsval: Rectangle = { x: padding, y: 0, width: rectangle.width - padding * 2, height: rectangle.height };
        if (graphicsPath) {
            this.scalePathToBounds(
                graphicsPath,
                { x: 0, y: 0, width: rectangle.width, height: rectangle.height },
                true,      // preserve aspect ratio
                0,         // padding in points (optional)
                'center'   // alignment when aspect is preserved (optional)
            );
            rubberStampAnnotation.appearance.normal.graphics.drawPath(graphicsPath, null, textBrush);
        } else {
            appearance.graphics.drawString(icon.toUpperCase(), font, pointsval, null, textBrush, stringFormat);
        }
    }

    /**
     * Converts a number array into an array of Point arrays.
     *
     * @private
     * @param {number[]} pointValues - Array of arrays containing numeric coordinates.
     * @returns {Rectangle} Array of Rectangle arrays.
     */
    private convertNumberToRectangle(pointValues: number[]): Rectangle {
        const pointsval: Rectangle = {
            x: pointValues[0],
            y: pointValues[1],
            width: pointValues[2],
            height: pointValues[3]
        };
        return pointsval;
    }

    private retriveDefaultWidth(subject: string): void {
        switch (subject.trim()) {
        case 'Witness':
            this.defaultWidth = 97.39;
            this.defaultHeight = 16.84;
            break;
        case 'Initial Here':
            this.defaultWidth = 153.345;
            this.defaultHeight = 16.781;
            break;
        case 'Sign Here':
            this.defaultWidth = 130.306;
            this.defaultHeight = 16.899;
            break;
        default:
            this.defaultWidth = 0;
            this.defaultHeight = 0;
            break;
        }
    }

    private renderDynamicStamp(rubberStampAnnotation: PdfRubberStampAnnotation, icon: string, text: string, textBrush: PdfBrush,
                               rectangle: Rect, pens: PdfPen, page: PdfPage): void {
        const stringFormat: PdfStringFormat = new PdfStringFormat();
        stringFormat.alignment = PdfTextAlignment.left;
        stringFormat.lineAlignment = PdfVerticalAlignment.middle;
        let stampFont: PdfFont = null;
        let detailsFont: PdfFont = null;
        let hasUniCode: Boolean = false;
        const regex: RegExp = /[\u0600-\u06FF]/;
        const flag: Boolean = regex.test(text);
        if (flag) {
            hasUniCode = true;
        }
        const pixelWidth: number = this.convertPointToPixel(rectangle.width);
        const iconFontSize: number = Math.max(1, this.convertPixelToPoint(
            this.calculateDynamicStampFontSize(icon.toUpperCase(), pixelWidth, true)));
        const detailsFontSize: number = Math.max(1, this.convertPixelToPoint(
            this.calculateDynamicStampFontSize(text, pixelWidth, false)));
        if (hasUniCode) {
            const arialFontData: string = this.pdfViewer.getFontData('arial');
            stampFont = new PdfTrueTypeFont(arialFontData, iconFontSize,
                                            PdfFontStyle.bold | PdfFontStyle.italic);
            detailsFont = new PdfTrueTypeFont(arialFontData, detailsFontSize,
                                              PdfFontStyle.bold | PdfFontStyle.italic);
        }
        else {
            stampFont = new PdfStandardFont(PdfFontFamily.helvetica,
                                            Math.max(1, Browser.isDevice && Browser.isAndroid ?
                                                this.pdfViewer.annotationModule.calculateFontSize(icon.toUpperCase(), rectangle, true) - 2 :
                                                this.pdfViewer.annotationModule.calculateFontSize(icon.toUpperCase(), rectangle, true) - 2),
                                            PdfFontStyle.bold | PdfFontStyle.italic);
            detailsFont = new PdfStandardFont(PdfFontFamily.helvetica,
                                              Math.max(1, this.pdfViewer.annotationModule.calculateFontSize(text, rectangle) - 2),
                                              PdfFontStyle.bold | PdfFontStyle.italic);
        }
        const appearance: PdfTemplate = rubberStampAnnotation.appearance.normal;
        const padding: number = Math.min(5, rectangle.width * 0.1);
        const contentWidth: number = rectangle.width - padding * 2;
        const iconRowHeight: number = rectangle.height * 0.60;
        const detailRowHeight: number = rectangle.height - iconRowHeight;
        const stampTypeBoundsVal: Rectangle = { x: padding, y: 0, width: contentWidth, height: iconRowHeight };
        const stampTimeStampboundsVal: Rectangle = { x: padding, y: iconRowHeight, width: contentWidth, height: detailRowHeight };
        appearance.graphics.drawString(icon.toUpperCase(), stampFont, stampTypeBoundsVal, null, textBrush, stringFormat);
        appearance.graphics.drawString(text, detailsFont, stampTimeStampboundsVal, null, textBrush, stringFormat);
    }

    private calculateDynamicStampFontSize(text: string, width: number, isIcon: boolean): number {
        let measuredWidth: number = width;
        if (isIcon) {
            const upperText: string = text.toUpperCase();
            if (upperText === 'REVISED' || upperText === 'REVIEWED' || upperText === 'RECEIVED' || upperText === 'APPROVED') {
                measuredWidth = width / 2;
            }
            else if (upperText === 'CONFIDENTIAL' || upperText === 'NOT APPROVED') {
                measuredWidth = width * (3 / 4);
            }
        }
        const padding: number = measuredWidth * 0.02;
        const innerWidth: number = Math.max(0, measuredWidth - 2 * padding);
        const canvas: HTMLCanvasElement = document.createElement('canvas');
        const context: CanvasRenderingContext2D = canvas.getContext('2d');
        let textWidth: number = 0;
        let fontSize: number = 0;
        while (innerWidth > textWidth) {
            context.font = 'bold italic ' + fontSize + 'px Helvetica';
            textWidth = context.measureText(text).width;
            fontSize += 0.1;
        }
        return fontSize - 0.1;
    }

    private calculateBoundsXY(wrapperBounds: Rect, bounds: Rect, pageNo: number, pdfPageBase: PdfPage): Rect {
        const boundsXY: Rect = new Rect();
        const pageSize: Size = this.pdfViewer.pdfRendererModule.getPageSize(pageNo);
        if (pdfPageBase.rotation === PdfRotationAngle.angle90) {
            boundsXY.x = this.convertPixelToPoint(wrapperBounds.y);
            boundsXY.y = this.convertPixelToPoint(pageSize.width - wrapperBounds.x - wrapperBounds.width);
        }
        else if (pdfPageBase.rotation === PdfRotationAngle.angle180) {
            boundsXY.x = this.convertPixelToPoint(pageSize.width - wrapperBounds.x - wrapperBounds.width);
            boundsXY.y = this.convertPixelToPoint(pageSize.height - wrapperBounds.y - wrapperBounds.height);
        }
        else if (pdfPageBase.rotation === PdfRotationAngle.angle270) {
            boundsXY.x = this.convertPixelToPoint(pageSize.height - wrapperBounds.y - wrapperBounds.height);
            boundsXY.y = this.convertPixelToPoint(wrapperBounds.x);
        }
        else {
            boundsXY.x = this.convertPixelToPoint(wrapperBounds.x);
            boundsXY.y = this.convertPixelToPoint(wrapperBounds.y);
        }
        return boundsXY;
    }

    private setMeasurementUnit(unit: string): PdfMeasurementUnit {
        let measurementUnit: PdfMeasurementUnit;
        switch (unit) {
        case 'cm':
            measurementUnit = PdfMeasurementUnit.centimeter;
            break;
        case 'in':
            measurementUnit = PdfMeasurementUnit.inch;
            break;
        case 'mm':
            measurementUnit = PdfMeasurementUnit.millimeter;
            break;
        case 'pt':
            measurementUnit = PdfMeasurementUnit.point;
            break;
        case 'p':
            measurementUnit = PdfMeasurementUnit.pica;
            break;
        }
        return measurementUnit;
    }

    private getRubberStampRotateAngle(angleEnum: PdfRotationAngle, rotationAngle: number): number {
        let angle: number = 0;
        switch (angleEnum) {
        case 0:
            angle = 0;
            break;
        case 1:
            angle = 90;
            break;
        case 2:
            angle = 180;
            break;
        case 3:
            angle = 270;
            break;
        default:
            break;
        }
        angle -= rotationAngle;
        return angle;
    }

    private getFontFamily(fontFamily: string): PdfFontFamily {
        let font: PdfFontFamily = PdfFontFamily.helvetica;
        fontFamily = !isNullOrUndefined(fontFamily) && fontFamily !== '' ? fontFamily : 'Helvetica';
        switch (fontFamily) {
        case 'Helvetica':
            font = PdfFontFamily.helvetica;
            break;
        case 'Courier':
            font = PdfFontFamily.courier;
            break;
        case 'Times New Roman':
            font = PdfFontFamily.timesRoman;
            break;
        case 'Symbol':
            font = PdfFontFamily.symbol;
            break;
        case 'ZapfDingbats':
            font = PdfFontFamily.zapfDingbats;
            break;
        default:
            break;
        }
        return font;
    }

    private getFontStyle(fontJson: {[key: string]: boolean}): PdfFontStyle{
        let fontStyle: PdfFontStyle = PdfFontStyle.regular;
        if (!isNullOrUndefined(fontJson)){
            if (fontJson.isBold){
                fontStyle = fontStyle | PdfFontStyle.bold;
            }
            if (fontJson.isItalic){
                fontStyle = fontStyle | PdfFontStyle.italic;
            }
            if (fontJson.isStrikeout){
                fontStyle = fontStyle | PdfFontStyle.strikeout;
            }
            if (fontJson.isUnderline){
                fontStyle = fontStyle | PdfFontStyle.underline;
            }
        }
        return fontStyle;
    }

    private getPdfTextAlignment(alignment: string): PdfTextAlignment {
        let textAlignment: PdfTextAlignment = PdfTextAlignment.left;
        switch (alignment) {
        case 'center':
            textAlignment = PdfTextAlignment.center;
            break;
        case 'right':
            textAlignment = PdfTextAlignment.right;
            break;
        case 'justify':
            textAlignment = PdfTextAlignment.justify;
            break;
        default:
            break;
        }
        return textAlignment;
    }

    private drawStampAsPath(resultObjects: IStampPathCommand[],
                            rubberStampAnnotation: PdfRubberStampAnnotation, textBrush: PdfBrush,
                            stampBrush: PdfBrush): PdfPath {
        let currentPoint: PointBase = { x: 0, y: 0 };
        const graphicsPath: PdfPath = new PdfPath();
        const stampObjects: { command: string; x: number; y: number; x1?: number; y1?: number; x2?: number; y2?: number }[] =
            resultObjects;
        for (let index: number = 0; index < stampObjects.length; index++) {
            const val: { command: string; x: number; y: number; x1?: number; y1?: number; x2?: number; y2?: number } =
                stampObjects[parseInt(index.toString(), 10)];
            const path: string = val.command.toString();
            if (path === 'M') {
                graphicsPath.startFigure();
                currentPoint = { x: val.x, y: val.y };
            }
            if (path === 'L') {
                const array: PointBase[] = [
                    currentPoint, { x: val.x, y: val.y }
                ];
                this.transformPoints(array);
                const array1: PointBase[] = [
                    { x: array[0].x, y: array[0].y }, { x: array[1].x, y: array[1].y }
                ];
                graphicsPath.addLine({x: this.convertPixelToPoint(array1[0].x), y: this.convertPixelToPoint(array1[0].y)},
                                     {x: this.convertPixelToPoint(array1[1].x), y: this.convertPixelToPoint(array1[1].y)});
                currentPoint = { x: val.x, y: val.y };
            }
            if (path === 'C') {
                const start: PointBase = currentPoint;
                const cp1: PointBase = { x: val.x1, y: val.y1 };
                const cp2: PointBase = { x: val.x2, y: val.y2 };
                const end: PointBase = { x: val.x, y: val.y };
                const pts: PointBase[] = [start, cp1, cp2, end];
                this.transformPoints(pts);
                graphicsPath.addBezier(
                    { x: this.convertPixelToPoint(pts[0].x), y: this.convertPixelToPoint(pts[0].y) }, // start
                    { x: this.convertPixelToPoint(pts[1].x), y: this.convertPixelToPoint(pts[1].y) }, // cp1
                    { x: this.convertPixelToPoint(pts[2].x), y: this.convertPixelToPoint(pts[2].y) }, // cp2
                    { x: this.convertPixelToPoint(pts[3].x), y: this.convertPixelToPoint(pts[3].y) }  // end
                );

                currentPoint = end; currentPoint = { x: val.x, y: val.y };
            }
            if (path === 'Z' || path === 'z') {
                graphicsPath.closeFigure();
            }

        }
        return graphicsPath;
    }

    private transformPoints(points: PointBase[]): void {
        if (!isNullOrUndefined(points)) {
            for (let i: number = 0; i < points.length; i++) {
                points[parseInt(i.toString(), 10)] = this.transform(points[parseInt(i.toString(), 10)]);
            }
        }
    }

    private transform(point: PointBase): PointBase {
        const x: number = point.x;
        const y: number = point.y;
        return { x, y };
    }

    private getIconName(stampAnnotation: IStampAnnotationPayload, subject: string,
                        rubberStampAnnotation: PdfRubberStampAnnotation): boolean {
        let iconExists: boolean = true;
        switch (subject.trim()) {
        case 'Approved':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.approved;
            break;
        case 'Confidential':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.confidential;
            break;
        case 'Not Approved':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.notApproved;
            break;
        case 'Draft':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.draft;
            break;
        case 'Final':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.final;
            break;
        case 'Completed':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.completed;
            break;
        case 'For Public Release':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.forPublicRelease;
            break;
        case 'Not For Public Release':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.notForPublicRelease;
            break;
        case 'For Comment':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.forComment;
            break;
        case 'Void':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.void;
            break;
        case 'Preliminary Results':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.preliminaryResults;
            break;
        case 'Information Only':
            rubberStampAnnotation.icon = PdfRubberStampAnnotationIcon.informationOnly;
            break;
        default:
            iconExists = false;
            break;
        }
        return iconExists;
    }

    private addCircleMeasurementAnnotation(measureShapeAnnotation: IMeasureAnnotationPayload, page: PdfPage): PdfCircleAnnotation {
        const bounds: Rect = JSON.parse(measureShapeAnnotation.bounds as string);
        const cropValues : PointBase = this.getCropBoxValue(page, false);
        const left: number = this.convertPixelToPoint(bounds.left);
        const top: number = this.convertPixelToPoint(bounds.top);
        const width: number = this.convertPixelToPoint(bounds.width);
        const height: number = this.convertPixelToPoint(bounds.height);
        if (isNullOrUndefined(bounds.left)) {
            (measureShapeAnnotation.bounds as IRendererBoundsPayload).left = 0;
        }
        if (isNullOrUndefined(bounds.top)) {
            (measureShapeAnnotation.bounds as IRendererBoundsPayload).top = 0;
        }
        let cropX : number = 0;
        let cropY : number = 0;
        if (cropValues.x !== 0 && cropValues.y !== 0 && cropValues.x === left) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        else if (cropValues.x === 0 && page.cropBox[2] === page.size.width && cropValues.y === page.size.height) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        const circleAnnotation: PdfCircleAnnotation = new PdfCircleAnnotation(
            {x: cropX + left, y: cropY + top, width: width, height: height});
        if (!isNullOrUndefined(measureShapeAnnotation.note)) {
            circleAnnotation.text = measureShapeAnnotation.note.toString();
        }
        circleAnnotation.author = measureShapeAnnotation.author && measureShapeAnnotation.author.toString();
        circleAnnotation._dictionary.set('NM', measureShapeAnnotation.annotName.toString());
        if (!isNullOrUndefined(measureShapeAnnotation.subject)) {
            circleAnnotation.subject = measureShapeAnnotation.subject.toString();
        }
        if (!isNullOrUndefined(measureShapeAnnotation.strokeColor)) {
            const strokeColor: { r: number; g: number; b: number } = JSON.parse(measureShapeAnnotation.strokeColor);
            const color: PdfColor = {r: strokeColor.r, g: strokeColor.g, b: strokeColor.b};
            circleAnnotation.color = color;
        }
        if (!isNullOrUndefined(measureShapeAnnotation.fillColor)) {
            const fillColor: { r: number; g: number; b: number; a: number } = JSON.parse(measureShapeAnnotation.fillColor);
            if (!this.isTransparentColor(fillColor)){
                const innerColor: PdfColor = {r: fillColor.r, g: fillColor.g, b: fillColor.b};
                circleAnnotation.innerColor = innerColor;
            }
            if (fillColor.a < 1 && fillColor.a > 0) {
                circleAnnotation._dictionary.update('FillOpacity', fillColor.a);
                fillColor.a = 1;
            }
            else {
                circleAnnotation._dictionary.update('FillOpacity', fillColor.a);
            }
        }
        if (!isNullOrUndefined(measureShapeAnnotation.opacity)) {
            circleAnnotation.opacity = measureShapeAnnotation.opacity;
        }
        const lineBorder: PdfAnnotationBorder = new PdfAnnotationBorder();
        lineBorder.width = measureShapeAnnotation.thickness;
        lineBorder.style = this.getBorderStyle(measureShapeAnnotation.borderStyle);
        lineBorder.dash = measureShapeAnnotation.borderDashArray as number[];
        circleAnnotation.border = lineBorder;
        circleAnnotation.rotationAngle = this.getRotateAngle(measureShapeAnnotation.rotateAngle);
        let dateValue: Date;
        if (!isNullOrUndefined(measureShapeAnnotation.modifiedDate) && !isNaN(Date.parse(measureShapeAnnotation.modifiedDate))) {
            dateValue = new Date(Date.parse(measureShapeAnnotation.modifiedDate));
            circleAnnotation.modifiedDate = dateValue;
        }
        const commentsDetails: PdfComment[] = measureShapeAnnotation.comments;
        if (commentsDetails.length > 0) {
            for (let i: number = 0; i < commentsDetails.length; i++) {
                circleAnnotation.comments.add(this.addCommentsCollection(commentsDetails[parseInt(i.toString(), 10)],
                                                                         circleAnnotation.bounds));
            }
        }
        const reviewDetails: PdfReview = measureShapeAnnotation.review;
        circleAnnotation.reviewHistory.add(this.addReviewCollections(reviewDetails, circleAnnotation.bounds));
        if (!isNullOrUndefined(measureShapeAnnotation.borderStyle) && measureShapeAnnotation.borderStyle === 'Cloud') {
            const borderEffect: PdfBorderEffect = new PdfBorderEffect();
            borderEffect.style = PdfBorderEffectStyle.cloudy; borderEffect.intensity = measureShapeAnnotation.cloudIntensity;
            circleAnnotation.borderEffect = borderEffect;
            const rectDifferences: string[] = JSON.parse(measureShapeAnnotation.rectangleDifference as string);
            if (rectDifferences && rectDifferences.length > 0) {
                const rd: number[] = this.getRDValues(rectDifferences);
                circleAnnotation._dictionary.update('RD', rd);
            }
        }
        circleAnnotation._dictionary.update('IT', _PdfName.get(measureShapeAnnotation.indent.toString()));
        this.preserveIsLockProperty(measureShapeAnnotation, circleAnnotation);
        circleAnnotation.measureType = PdfCircleMeasurementType.radius;
        const measureDetail: IMeasure = JSON.parse(measureShapeAnnotation.calibrate as string);
        if (measureShapeAnnotation.allowedInteractions && measureShapeAnnotation.allowedInteractions != null) {
            circleAnnotation.setValues('AllowedInteractions', JSON.stringify(measureShapeAnnotation.allowedInteractions));
        }
        if (!isNullOrUndefined(measureDetail)) {
            circleAnnotation._dictionary.set('Measure', this.setMeasureDictionary(measureDetail));
        }
        if (!isNullOrUndefined(measureShapeAnnotation.customData)) {
            circleAnnotation.setValues('CustomData', JSON.stringify(measureShapeAnnotation.customData));
        }
        if (!isNullOrUndefined(measureShapeAnnotation.annotationSelectorSettings) && measureShapeAnnotation['annotationSelectorSettings'] != null) {
            circleAnnotation.setValues('AnnotationSelectorSettings', JSON.stringify(measureShapeAnnotation['annotationSelectorSettings']));
        }
        if (!isNullOrUndefined(measureShapeAnnotation.isPrint)) {
            circleAnnotation._dictionary.set('IsPrint', measureShapeAnnotation.isPrint);
        }
        circleAnnotation.setAppearance(true);
        return circleAnnotation;
    }

    private setMeasureDictionary(measureDetail: IMeasure): _PdfDictionary {
        const measureDictionary: _PdfDictionary = new _PdfDictionary();
        measureDictionary.set('Type', 'Measure');
        measureDictionary.set('R', measureDetail.ratio);
        if (!isNullOrUndefined(measureDetail.x)) {
            const xNumberFormat: _PdfDictionary[] = this.createNumberFormat(measureDetail.x);
            measureDictionary.set('X', xNumberFormat);
        }
        if (!isNullOrUndefined(measureDetail.distance)) {
            const dNumberFormat: _PdfDictionary[] = this.createNumberFormat(JSON.parse(String(measureDetail.distance)));
            measureDictionary.set('D', dNumberFormat);
        }
        if (!isNullOrUndefined(measureDetail.area)) {
            const aNumberFormat: _PdfDictionary[] = this.createNumberFormat(JSON.parse(String(measureDetail.area)));
            measureDictionary.set('A', aNumberFormat);
        }
        if (!isNullOrUndefined(measureDetail.angle)) {
            const tNumberFormat: _PdfDictionary[] = this.createNumberFormat(JSON.parse(String(measureDetail.angle)));
            measureDictionary.set('T', tNumberFormat);
        }
        if (!isNullOrUndefined(measureDetail.volume)) {
            const vNumberFormat: _PdfDictionary[] = this.createNumberFormat(JSON.parse(String(measureDetail.volume)));
            measureDictionary.set('V', vNumberFormat);
        }
        return measureDictionary;
    }

    private createNumberFormat(numberFormatList: INumberFormat[]): _PdfDictionary[] {
        const numberFormats: _PdfDictionary[] = [];
        if (isNullOrUndefined(numberFormatList) || numberFormatList.length === 0) {
            return undefined;
        }
        for (let index: number = 0; index < numberFormatList.length; index++) {
            const numberFormatDictionary: _PdfDictionary = new _PdfDictionary();
            const numberFormat: INumberFormat = numberFormatList[parseInt(index.toString(), 10)];
            numberFormatDictionary.set('Type', 'NumberFormat');
            numberFormatDictionary.set('U', numberFormat.unit);
            numberFormatDictionary.set('F', numberFormat.fractionalType);
            numberFormatDictionary.set('D', numberFormat.denominator);
            numberFormatDictionary.set('C', numberFormat.conversionFactor);
            numberFormatDictionary.set('FD', numberFormat.formatDenominator);
            numberFormats.push(numberFormatDictionary);
        }
        return numberFormats;
    }

    private checkAnnotationLock(annotation: IAnnotationPayloadBase): boolean {
        let isLock: boolean = false;
        if (!isNullOrUndefined(annotation.annotationSettings)) {
            const annotationSettings: AnnotationSettingsModel = annotation.annotationSettings as AnnotationSettingsModel;
            if (!isNullOrUndefined(annotationSettings.isLock)){
                isLock = annotationSettings.isLock;
            }
        }
        return isLock;
    }

    private getSaveVertexPoints(points: PointModel[], page: PdfPage): Point[] {
        const pageHeight: number = page.size.height;
        const pointList: Point[] = [];
        for (let index: number = 0; index < points.length; index++) {
            const x: number = this.convertPixelToPoint(points[parseInt(index.toString(), 10)].x);
            // pointList.push(x);
            const y: number = pageHeight - this.convertPixelToPoint(points[parseInt(index.toString(), 10)].y);
            pointList.push({x: x, y: y});
        }
        return pointList;
    }

    private getLineEndingStyle(endingStyle: string): PdfLineEndingStyle {
        let style: PdfLineEndingStyle = PdfLineEndingStyle.none;
        switch (endingStyle) {
        case 'Square':
            style = PdfLineEndingStyle.square;
            break;
        case 'ClosedArrow':
        case 'Closed':
            style = PdfLineEndingStyle.closedArrow;
            break;
        case 'RClosedArrow':
            style = PdfLineEndingStyle.rClosedArrow;
            break;
        case 'OpenArrow':
        case 'Open':
            style = PdfLineEndingStyle.openArrow;
            break;
        case 'ROpenArrow':
            style = PdfLineEndingStyle.rOpenArrow;
            break;
        case 'Butt':
            style = PdfLineEndingStyle.butt;
            break;
        case 'Circle':
        case 'Round':
            style = PdfLineEndingStyle.circle;
            break;
        case 'Diamond':
            style = PdfLineEndingStyle.diamond;
            break;
        case 'Slash':
            style = PdfLineEndingStyle.slash;
            break;
        }
        return style;

    }
    private getCaptionType(captionPosition: string): PdfLineCaptionType {
        let captionType: PdfLineCaptionType = PdfLineCaptionType.inline;
        switch (captionPosition) {
        case 'Inline':
            captionType = PdfLineCaptionType.inline;
            break;
        case 'Top':
            captionType = PdfLineCaptionType.top;
            break;
        }
        return captionType;
    }

    private addReviewCollections(popupAnnotation: PdfReview, bounds: Rectangle): PdfPopupAnnotation {
        const annotation: PdfPopupAnnotation = new PdfPopupAnnotation(null,
                                                                      {x: bounds.x, y: bounds.y, width: bounds.width,
                                                                          height: bounds.height});
        if (popupAnnotation['state'] != null) {
            annotation.state = this.getReviewState(popupAnnotation['state'].toString());
            annotation.stateModel = PdfAnnotationStateModel.review;
        }
        return annotation;
    }

    private updateReviewCollections(popupAnnotation: PdfAnnotation, annotations: PdfReview,
                                    bounds: Rectangle): PdfPopupAnnotation {
        let annotation: PdfPopupAnnotation;
        if (popupAnnotation &&
        popupAnnotation._reviewHistory &&
        popupAnnotation._reviewHistory._collection &&
        popupAnnotation._reviewHistory._collection[0]) {
            annotation = popupAnnotation._reviewHistory._collection[0];
        }

        if (annotations['state'] != null && !isNullOrUndefined(annotation)) {
            annotation.bounds = {x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height};
            annotation.state = this.getReviewState(annotations['state'].toString());
            annotation.stateModel = PdfAnnotationStateModel.review;
        }
        return annotation;
    }

    private updateCommentsCollection(popupAnnotation: PdfComment, annotations: PdfPopupAnnotation,
                                     bounds: Rectangle): PdfPopupAnnotation {
        const annotation: PdfPopupAnnotation = annotations;
        annotation.text = popupAnnotation.note;
        annotation.author = popupAnnotation.author;
        annotation.subject = popupAnnotation.subject;
        if (!isNullOrUndefined(popupAnnotation.note)) {
            annotation.text = popupAnnotation['note'].toString();
        }
        else {
            annotation._annotFlags = PdfAnnotationFlag.print;
        }
        const reviewDetails: PdfReview = popupAnnotation.review;
        this.updateReviewCollections(annotation, reviewDetails, bounds);
        let dateValue: Date;
        if (!isNullOrUndefined(popupAnnotation.modifiedDate) && !isNaN(Date.parse(popupAnnotation.modifiedDate))) {
            dateValue = new Date(Date.parse(popupAnnotation.modifiedDate));
            annotation.modifiedDate = dateValue;
        }
        if (!isNullOrUndefined(popupAnnotation.annotName))
        {
            annotation._dictionary.set('NM', popupAnnotation.annotName.toString());
        }
        return annotation;
    }

    private addCommentsCollection(popupAnnotation: PdfComment, bounds: Rectangle): PdfPopupAnnotation {
        const annotation: PdfPopupAnnotation = new PdfPopupAnnotation();
        annotation.text = popupAnnotation.note;
        annotation.author = popupAnnotation.author;
        annotation.subject = popupAnnotation.subject;
        if (!isNullOrUndefined(popupAnnotation.note)) {
            annotation.text = popupAnnotation['note'].toString();
        }
        else {
            annotation._annotFlags = PdfAnnotationFlag.print;
        }
        const reviewDetails: PdfReview = popupAnnotation.review;
        annotation.reviewHistory.add(this.addReviewCollections(reviewDetails, bounds));
        let dateValue: Date;
        if (!isNullOrUndefined(popupAnnotation.modifiedDate) && !isNaN(Date.parse(popupAnnotation.modifiedDate))) {
            dateValue = new Date(Date.parse(popupAnnotation.modifiedDate));
            annotation.modifiedDate = dateValue;
        }
        if (!isNullOrUndefined(popupAnnotation.annotName))
        {
            annotation._dictionary.set('NM', popupAnnotation.annotName.toString());
        }
        return annotation;
    }

    private getReviewState(state: string): PdfAnnotationState {
        let reviewState: PdfAnnotationState;
        switch (state) {
        case 'Accepted':
            reviewState = PdfAnnotationState.accepted;
            break;
        case 'Cancelled':
            reviewState = PdfAnnotationState.cancel;
            break;
        case 'Completed':
            reviewState = PdfAnnotationState.completed;
            break;
        case 'Rejected':
            reviewState = PdfAnnotationState.rejected;
            break;
        case 'None':
            reviewState = PdfAnnotationState.none;
            break;
        default:
            reviewState = PdfAnnotationState.unmarked;
            break;
        }
        return reviewState;
    }

    private convertPixelToPoint(value: number): number {
        return (value * 72 / 96);
    }

    private convertPointToPixel(value: number): number {
        return (value * 96 / 72);
    }

    private isTransparentColor(fillColor: { [key: string]: number }): boolean {
        return fillColor && fillColor.a === 0;
    }

    private getRDValues(values: string[]): number[] {
        const rectDifference: number[] = [];
        for (let i: number = 0; i < values.length; i++) {
            rectDifference.push(parseFloat(values[parseInt(i.toString(), 10)]));
        }
        return rectDifference;
    }

    private getRotateAngle(angleString: string | number): PdfRotationAngle {
        let angle: PdfRotationAngle = PdfRotationAngle.angle0;
        switch (angleString) {
        case 'RotateAngle0':
            angle = PdfRotationAngle.angle0;
            break;
        case 'RotateAngle180':
            angle = PdfRotationAngle.angle180;
            break;
        case 'RotateAngle270':
            angle = PdfRotationAngle.angle270;
            break;
        case 'RotateAngle90':
            angle = PdfRotationAngle.angle90;
            break;
        }
        return angle;
    }

    /**
     * Returns the transformed callout annotation points based on the page rotation.
     *
     * @param {PointModel[]} points - Collection of callout points to be rotated.
     * @param {PdfPage} page - The PDF page containing rotation information.
     * @returns {Point[]} An array of rotated callout points adjusted for the page orientation.
     * @private
     */
    private getRotatedCalloutPoints(points: PointModel[], page: PdfPage): Point[] {
        const pointList: Point[] = [];
        const pageRotation: PdfRotationAngle = page.rotation;
        const pageWidth: number = page.size.width;
        const pageHeight: number = page.size.height;
        const cropValues: PointBase = this.getCropBoxValue(page, false);
        for (let index: number = 0; index < points.length; index++) {
            const rawX: number = this.convertPixelToPoint(points[parseInt(index.toString(), 10)].x);
            const rawY: number = this.convertPixelToPoint(points[parseInt(index.toString(), 10)].y);
            let x: number = rawX;
            let y: number = rawY;
            if (pageRotation === PdfRotationAngle.angle90) { // 90°
                x = rawY;
                y = pageHeight - rawX;
            } else if (pageRotation === PdfRotationAngle.angle180) { // 180°
                x = pageWidth - rawX;
                y = pageHeight - rawY;
            } else if (pageRotation === PdfRotationAngle.angle270) { // 270°
                x = pageWidth - rawY;
                y = rawX;
            }
            pointList.push({ x: x + cropValues.x, y: y + cropValues.y });
        }
        return pointList;
    }

    /**
     * @private
     * @param {string} angleString - height
     * @returns {number} - angle
     */
    public getInkRotateAngle(angleString: string): number {
        let angle: number = 0;
        switch (angleString) {
        case '0':
            angle = 0;
            break;
        case '1':
            angle = -90;
            break;
        case '2':
            angle = -180;
            break;
        case '3':
            angle = -270;
            break;
        }
        return angle;
    }

    /**
     * @private
     * @param {PdfInkAnnotation} inkAnnot - inkAnnot
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {number} pageNumber - pageNumber
     * @param {PdfPage} loadedPage - loadedPage
     * @param {index} index - index
     * @returns {void}
     */
    public loadSignature(inkAnnot: PdfInkAnnotation, height: number, width: number, pageRotation: number, pageNumber: number,
                         loadedPage: PdfPage, index: number): SignatureAnnotationBase {
        const signature: SignatureAnnotationBase = new SignatureAnnotationBase();
        let outputstring: string = '';
        if (!isNullOrUndefined(inkAnnot.inkPointsCollection)) {
            for (let index: number = 0; index < inkAnnot.inkPointsCollection.length; index++) {
                const inkList: Point[] = inkAnnot.inkPointsCollection[parseInt(index.toString(), 10)];
                for (let j: number = 0; j < inkList.length; j++) {
                    let x: number;
                    let y: number;
                    if (inkAnnot._page.rotation === PdfRotationAngle.angle90) {
                        x = inkList[j as number].y;
                        y = inkList[j as number].x;
                    }
                    else if (inkAnnot._page.rotation === PdfRotationAngle.angle180) {
                        x = inkAnnot._page.size.width - inkList[j as number].x;
                        y = inkList[j as number].y;
                    }
                    else if (inkAnnot._page.rotation === PdfRotationAngle.angle270) {
                        x = inkAnnot._page.size.width - inkList[j as number].y;
                        y = inkAnnot._page.size.height - inkList[j as number].x;
                    }
                    else {
                        x = inkList[j as number].x;
                        y = inkAnnot._page.size.height - inkList[j as number].y;
                    }
                    if (j === 0) {
                        outputstring += 'M' + x + ',' + y + ' ';
                    }
                    else {
                        outputstring += 'L' + x + ',' + y + ' ';
                    }
                }
            }
        }
        signature.AnnotationType = 'Signature';
        signature.AnnotationIndex = index;
        signature.Bounds = this.getBounds(inkAnnot.bounds, height, width, pageRotation);
        signature.Opacity = inkAnnot.opacity;
        signature.Thickness = inkAnnot.border.width;
        signature.PathData = outputstring;
        signature.StrokeColor = 'rgba(' + inkAnnot.color.r + ',' + inkAnnot.color.g + ',' + inkAnnot.color.b + ',' + this.getTransparentValue(inkAnnot.color) + ')';
        signature.PageNumber = pageNumber;
        signature.SignatureName = inkAnnot.name;
        this.ensureUniqueAnnotName(signature);
        signature.templateAppearanceId = (inkAnnot._dictionary.get('NM')) as string;
        const appearanceEntry: AppearanceCacheEntry | undefined =
            this.pdfViewer.annotationModule && (this.pdfViewer.annotationModule as Annotation).appearanceCache &&
            (this.pdfViewer.annotationModule as Annotation).appearanceCache[signature.templateAppearanceId];
        if (appearanceEntry && appearanceEntry.appearanceImage instanceof HTMLImageElement) {
            signature.hasPdfAppearance = true;
            signature.templateAppearanceImage = appearanceEntry.appearanceImage;
        }
        return signature;
    }

    /**
     * @private
     * @param {PdfInkAnnotation} inkAnnot - inkAnnot
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - PageRotation
     * @param {number} pageNumber - number
     * @param {PdfPage} loadedPage - loadedPage
     * @param {index} index - index
     * @returns {void}
     */
    public loadInkAnnotation(inkAnnot: PdfInkAnnotation, height: number, width: number, pageRotation: number, pageNumber: number,
                             loadedPage: PdfPage, index: number): InkSignatureAnnotation {
        const signature: InkSignatureAnnotation = new InkSignatureAnnotation();
        let outputstring: string = '';
        if (!isNullOrUndefined(inkAnnot.inkPointsCollection)) {
            for (let index: number = 0; index < inkAnnot.inkPointsCollection.length; index++) {
                const inkList: Point[] = inkAnnot.inkPointsCollection[parseInt(index.toString(), 10)];
                for (let j: number = 0; j < inkList.length; j++) {
                    let x: number;
                    let y: number;
                    if (inkAnnot._page.rotation === PdfRotationAngle.angle90) {
                        x = inkList[j as number].y;
                        y = inkList[j as number].x;
                    }
                    else if (inkAnnot._page.rotation === PdfRotationAngle.angle180) {
                        x = inkAnnot._page.size.width - inkList[j as number].x;
                        y = inkList[j as number].y;
                    }
                    else if (inkAnnot._page.rotation === PdfRotationAngle.angle270) {
                        x = inkAnnot._page.size.width - inkList[j as number].y;
                        y = inkAnnot._page.size.height - inkList[j as number].x;
                    }
                    else {
                        x = inkList[j as number].x;
                        y = inkAnnot._page.size.height - inkList[j as number].y;
                    }
                    if (j === 0) {
                        outputstring += 'M' + x + ',' + y + ' ';
                    }
                    else {
                        outputstring += 'L' + x + ',' + y + ' ';
                    }
                }
            }
        }
        signature.Author = inkAnnot.author;
        signature.AnnotationIndex = index;
        signature.Subject = inkAnnot.subject;
        if (!isNullOrUndefined(inkAnnot.modifiedDate)) {
            signature.ModifiedDate = this.formatDate(inkAnnot.modifiedDate);
        }
        else {
            signature.ModifiedDate = this.formatDate(new Date());
        }
        signature.Note = this.getValidNoteContent(inkAnnot.text);
        for (let i: number = 0; i < inkAnnot.reviewHistory.count; i++) {
            signature.State = this.getStateString(inkAnnot.reviewHistory.at(parseInt(i.toString(), 10)).state);
            signature.StateModel = this.getStateModelString(inkAnnot.reviewHistory.at(parseInt(i.toString(), 10)).stateModel);
        }
        if (isNullOrUndefined(signature.State) || isNullOrUndefined(signature.StateModel)) {
            signature.State = 'Unmarked';
            signature.StateModel = 'None';
        }
        signature.Comments = new Array<PopupAnnotationBase>();
        for (let i: number = 0; i < inkAnnot.comments.count; i++) {
            const childComment: PopupAnnotationBase = this.loadPopupAnnotation(inkAnnot.comments.at(i), height, width,
                                                                               pageRotation, null, i);
            signature.Comments.push(childComment);
            this.addChildComments(childComment, signature.Comments);
        }
        signature.AnnotationType = 'Ink';
        signature.AnnotType = 'Ink';
        this.updateIsLockProperty(signature, inkAnnot);
        signature.Bounds = this.getBounds(inkAnnot.bounds, height, width, pageRotation);
        if (inkAnnot.bounds.y < 0) {
            const cropRect: Rect = new Rect(inkAnnot.bounds.x, loadedPage.cropBox[1] + inkAnnot.bounds.y, inkAnnot.bounds.width,
                                            inkAnnot.bounds.height);
            signature.Bounds = this.getBounds(cropRect, height, width, pageRotation);
        }
        signature.Opacity = inkAnnot.opacity;
        signature.Thickness = inkAnnot.border.width;
        signature.PathData = outputstring;
        signature.StrokeColor = 'rgba(' + inkAnnot.color.r + ',' + inkAnnot.color.g + ',' + inkAnnot.color.b + ',' + this.getTransparentValue(inkAnnot.color) + ')';
        signature.PageNumber = pageNumber;
        signature.AnnotName = inkAnnot.name;
        this.ensureUniqueAnnotName(signature);
        if (inkAnnot._dictionary.has('OC') && !isNullOrUndefined(inkAnnot.layer)) {
            signature.Layer = inkAnnot.layer._layerId;
        }
        if (inkAnnot._dictionary.has('AllowedInteractions')) {
            const allowedInteractions: string[] = inkAnnot.getValues('AllowedInteractions');
            const text: string = allowedInteractions[0];
            signature.AllowedInteractions = JSON.parse(text);
        } else if (inkAnnot._dictionary.has('allowedinteractions')) {
            const allowedInteractions: string[] = inkAnnot.getValues('allowedinteractions');
            const text: string = allowedInteractions[0];
            signature.AllowedInteractions = JSON.parse(text);
        }
        if (signature.IsLocked && this.pdfViewer.annotationSettings.allowedInteractions) {
            signature.AllowedInteractions = this.updateAllowedInteractionsWithSettings(signature, inkAnnot);
        }
        // R-18: Freehand Highlight detection. The PDF marker 'IT' = 'InkHighlight'
        // is written by saveInkSignature / updateInkSignature. The marker is the
        // primary source of truth for Syncfusion-authored PDFs and survives Save
        // → Export → Import → Reload. The detection happens here; the
        // render-time subject fallback for non-Syncfusion sources lives in
        // Drawing.refreshCanvasDiagramLayer (drawing.ts) and reads the
        // subject from uniqueObject.subject on the EJ2 wrapper.
        if (inkAnnot._dictionary.has('IT') && !isNullOrUndefined(inkAnnot._dictionary.get('IT'))) {
            const itValue: IPdfNameValue = inkAnnot._dictionary.get('IT');
            const itString: string = (itValue && typeof itValue.name === 'string') ? itValue.name :
                (itValue && typeof itValue.toString === 'function') ? itValue.toString() : '';
            if (itString === 'InkHighlight' || itString === '/InkHighlight') {
                signature.enableInkHighlight = true;
            }
        }
        if (inkAnnot._dictionary.has('CustomData') && !isNullOrUndefined(inkAnnot._dictionary.get('CustomData'))) {
            const customData: string = inkAnnot._dictionary.get('CustomData');
            if (customData != null) {
                signature.ExistingCustomData = customData;
            }
        }
        if ((inkAnnot._dictionary.has('AnnotationSelectorSettings') || inkAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(inkAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(inkAnnot._dictionary.get('annotationselectorsettings'))))) {
            const AnnotationSelectorSettings: string = inkAnnot._dictionary.get('AnnotationSelectorSettings') ? inkAnnot._dictionary.get('AnnotationSelectorSettings') : inkAnnot._dictionary.get('annotationselectorsettings');
            signature.AnnotationSelectorSettings = AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
        }
        if (inkAnnot._dictionary.has('IsPrint')) {
            signature.IsPrint = inkAnnot._dictionary.get('IsPrint');
        }
        signature.templateAppearanceId = (inkAnnot._dictionary.get('NM')) as string;
        const appearanceEntry: AppearanceCacheEntry | undefined =
            this.pdfViewer.annotationModule && (this.pdfViewer.annotationModule as Annotation).appearanceCache &&
            (this.pdfViewer.annotationModule as Annotation).appearanceCache[signature.templateAppearanceId];
        if (appearanceEntry && appearanceEntry.appearanceImage instanceof HTMLImageElement) {
            signature.hasPdfAppearance = true;
            signature.templateAppearanceImage = appearanceEntry.appearanceImage;
        }
        return signature;
    }

    /**
     * @param {PdfSquareAnnotation} squareAnnot - squareAnnot
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {PdfFreeTextAnnotation} shapeFreeText - shapeFreeText
     * @param {index} index - index
     * @private
     * @returns {void}
     */
    public loadSquareAnnotation(squareAnnot: PdfSquareAnnotation, height: number, width: number, pageRotation: number,
                                shapeFreeText: PdfFreeTextAnnotation, index: number): ShapeAnnotationBase {
        const shapeAnnotation: ShapeAnnotationBase = new ShapeAnnotationBase();
        shapeAnnotation.ShapeAnnotationType = 'Square';
        shapeAnnotation.Author = squareAnnot.author;
        shapeAnnotation.AnnotationIndex = index;
        shapeAnnotation.AnnotName = squareAnnot.name;
        this.ensureUniqueAnnotName(shapeAnnotation);
        shapeAnnotation.Subject = squareAnnot.subject;
        if (!isNullOrUndefined(squareAnnot.modifiedDate)) {
            shapeAnnotation.ModifiedDate = this.formatDate(squareAnnot.modifiedDate);
        }
        else {
            shapeAnnotation.ModifiedDate = this.formatDate(new Date());
        }
        shapeAnnotation.Note = this.getValidNoteContent(squareAnnot.text);
        shapeAnnotation.Thickness = squareAnnot.border.width;
        shapeAnnotation.BorderStyle = this.getBorderStylesString(squareAnnot.border.style);
        shapeAnnotation.BorderDashArray = squareAnnot.border.dash ? squareAnnot.border.dash : [];
        shapeAnnotation.Opacity = squareAnnot.opacity;
        shapeAnnotation.RotateAngle = this.getRotateAngleString(squareAnnot.rotate);
        shapeAnnotation.AnnotType = 'shape';
        for (let i: number = 0; i < squareAnnot.reviewHistory.count; i++) {
            shapeAnnotation.State = this.getStateString(squareAnnot.reviewHistory.at(parseInt(i.toString(), 10)).state);
            shapeAnnotation.StateModel = this.getStateModelString(squareAnnot.reviewHistory.at(parseInt(i.toString(), 10)).stateModel);
        }
        if (isNullOrUndefined(shapeAnnotation.State) || isNullOrUndefined(shapeAnnotation.StateModel)) {
            shapeAnnotation.State = 'Unmarked';
            shapeAnnotation.StateModel = 'None';
        }

        shapeAnnotation.Comments = new Array<PopupAnnotationBase>();
        for (let i: number = 0; i < squareAnnot.comments.count; i++) {
            const childComment: PopupAnnotationBase = this.loadPopupAnnotation(squareAnnot.comments.at(i), height, width,
                                                                               pageRotation, null, i);
            shapeAnnotation.Comments.push(childComment);
            this.addChildComments(childComment, shapeAnnotation.Comments);
        }
        shapeAnnotation.Bounds = this.getBounds(squareAnnot.bounds, height, width, pageRotation);
        shapeAnnotation.LineHeadStart = 'None';
        shapeAnnotation.LineHeadEnd = 'None';
        if (!isNullOrUndefined(squareAnnot.borderEffect)) {
            if (squareAnnot.borderEffect.style === PdfBorderEffectStyle.cloudy) {
                shapeAnnotation.IsCloudShape = true;
                shapeAnnotation.CloudIntensity = squareAnnot.borderEffect.intensity;
                shapeAnnotation.BorderStyle = 'Cloud';
            }
            else {
                shapeAnnotation.IsCloudShape = false;
                shapeAnnotation.CloudIntensity = 0;
            }
        }
        else {
            shapeAnnotation.IsCloudShape = false;
            shapeAnnotation.CloudIntensity = 0;
        }
        if (squareAnnot._dictionary.has('RD') && !isNullOrUndefined(squareAnnot._dictionary.get('RD'))) {
            shapeAnnotation.RectangleDifference = squareAnnot._dictionary.get('RD');
        }
        else {
            shapeAnnotation.RectangleDifference = new Array<string>();
        }
        if (squareAnnot._dictionary.has('OC') && !isNullOrUndefined(squareAnnot.layer)) {
            shapeAnnotation.Layer = squareAnnot.layer._layerId;
        }
        this.updateIsLockProperty(shapeAnnotation, squareAnnot);
        if (squareAnnot._dictionary.has('AllowedInteractions')) {
            const allowedInteractions: string[] = squareAnnot.getValues('AllowedInteractions');
            const text: string = allowedInteractions[0];
            shapeAnnotation.AllowedInteractions = JSON.parse(text);
        } else if (squareAnnot._dictionary.has('allowedinteractions')) {
            const allowedInteractions: string[] = squareAnnot.getValues('allowedinteractions');
            const text: string = allowedInteractions[0];
            shapeAnnotation.AllowedInteractions = JSON.parse(text);
        }
        if (shapeAnnotation.IsLocked && this.pdfViewer.annotationSettings.allowedInteractions) {
            shapeAnnotation.AllowedInteractions = this.updateAllowedInteractionsWithSettings(shapeAnnotation, squareAnnot);
        }
        shapeAnnotation.StrokeColor = !isNullOrUndefined(squareAnnot.color) ? 'rgba(' + squareAnnot.color.r + ',' + squareAnnot.color.g + ',' + squareAnnot.color.b + ',' + this.getTransparentValue(squareAnnot.color) + ')' : 'rgba(0,0,0,1)';
        let fillOpacity: number = this.getTransparentValue(squareAnnot.color);
        if (squareAnnot._dictionary.has('FillOpacity') && !isNullOrUndefined(squareAnnot._dictionary.get('FillOpacity'))) {
            fillOpacity = parseInt(squareAnnot._dictionary.get('FillOpacity').toString(), 10);
        }
        fillOpacity = squareAnnot.innerColor ? fillOpacity : 0;
        squareAnnot.innerColor = squareAnnot.innerColor ? squareAnnot.innerColor : {r: 255, g: 255, b: 255};
        shapeAnnotation.FillColor = 'rgba(' + squareAnnot.innerColor.r + ',' + squareAnnot.innerColor.g + ',' + squareAnnot.innerColor.b + ',' + fillOpacity + ')';
        shapeAnnotation.EnableShapeLabel = false;
        if (shapeFreeText != null) {
            shapeAnnotation.ShapeLabelName = shapeFreeText.name;
            shapeAnnotation.EnableShapeLabel = true;
            shapeAnnotation.LabelContent = shapeFreeText.text;
            shapeAnnotation.LabelFillColor = 'rgba(' + shapeFreeText.color.r + ',' + shapeFreeText.color.g + ',' + shapeFreeText.color.b + ',' + this.getTransparentValue(shapeFreeText.color) + ')';
            shapeAnnotation.FontColor = 'rgba(' + shapeFreeText.textMarkUpColor.r + ',' + shapeFreeText.textMarkUpColor.g + ',' + shapeFreeText.textMarkUpColor.b + ',' + this.getTransparentValue(shapeFreeText.textMarkUpColor) + ')';
            shapeAnnotation.LabelBorderColor = 'rgba(' + shapeFreeText.borderColor.r + ',' + shapeFreeText.borderColor.g + ',' + shapeFreeText.borderColor.b + ',' + this.getTransparentValue(shapeFreeText.borderColor) + ')';
            const modifiedFontSize: number = this.convertPointToPixel(shapeFreeText.font.size);
            shapeAnnotation.FontSize = modifiedFontSize;
        }
        if (squareAnnot._dictionary.has('CustomData') && !isNullOrUndefined(squareAnnot._dictionary.get('CustomData'))) {
            const customData: string = squareAnnot._dictionary.get('CustomData');
            if (customData != null) {
                shapeAnnotation.ExistingCustomData = customData;
            }
        }
        if ((squareAnnot._dictionary.has('AnnotationSelectorSettings') || squareAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(squareAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(squareAnnot._dictionary.get('annotationselectorsettings'))))) {
            const AnnotationSelectorSettings: string = squareAnnot._dictionary.get('AnnotationSelectorSettings') ? squareAnnot._dictionary.get('AnnotationSelectorSettings') : squareAnnot._dictionary.get('annotationselectorsettings');
            shapeAnnotation.AnnotationSelectorSettings = AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
        }
        if (squareAnnot._dictionary.has('IsPrint')) {
            shapeAnnotation.IsPrint = squareAnnot._dictionary.get('IsPrint');
        }
        shapeAnnotation.templateAppearanceId = (squareAnnot._dictionary.get('NM')) as string;
        const appearanceEntry: AppearanceCacheEntry | undefined =
            this.pdfViewer.annotationModule && (this.pdfViewer.annotationModule as Annotation).appearanceCache &&
            (this.pdfViewer.annotationModule as Annotation).appearanceCache[shapeAnnotation.templateAppearanceId];
        if (appearanceEntry && appearanceEntry.appearanceImage instanceof HTMLImageElement) {
            shapeAnnotation.hasPdfAppearance = true;
            shapeAnnotation.templateAppearanceImage = appearanceEntry.appearanceImage;
        }
        return shapeAnnotation;
    }

    /**
     * @param {PdfUriAnnotation} linkAnnot - linkAnnot
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {number} pageNumber - pageNumber
     * @param {index} index - index
     * @private
     * @returns {void}
     */
    public loadLinkAnnotation(linkAnnot: PdfUriAnnotation | PdfDocumentLinkAnnotation | PdfTextWebLinkAnnotation, height: number,
                              width: number, pageRotation: number, pageNumber: number, index: number): LinkAnnotationBase {
        const linkAnnotation: LinkAnnotationBase = new LinkAnnotationBase();
        linkAnnotation.ShapeAnnotationType = 'Link';
        linkAnnotation.AnnotationIndex = index;
        linkAnnotation.AnnotName = linkAnnot.name;
        this.ensureUniqueAnnotName(linkAnnot);
        linkAnnotation.Subject = linkAnnot.subject;
        linkAnnotation.Thickness = linkAnnot.border.width;
        linkAnnotation.AnnotType = 'link';
        if (linkAnnot instanceof PdfDocumentLinkAnnotation) {
            if (!isNullOrUndefined(linkAnnot.destination)) {
                linkAnnotation.DestinationPageIndex = linkAnnot.destination.pageIndex;
                if (!isNullOrUndefined(linkAnnotation.DestinationPageIndex)) {
                    const page: PdfPage = this.pdfViewer.pdfRendererModule.loadedDocument.
                        getPage(parseInt(linkAnnotation.DestinationPageIndex.toString(), 10));
                    const pageRotation: PdfRotationAngle = page.rotation;
                    const pageSize: Size = this.pdfViewer.pdfRenderer.getPageSize(linkAnnotation.DestinationPageIndex);
                    linkAnnotation.DestinationLocation = this.getLocation(linkAnnot.destination.location,
                                                                          pageSize.height, pageSize.width, pageRotation);
                    linkAnnotation.ZoomValue = linkAnnot.destination.zoom;
                }
            }
        }
        else if (linkAnnot instanceof PdfUriAnnotation) {
            linkAnnotation.Url = linkAnnot.uri;
        }
        else if (linkAnnot instanceof PdfTextWebLinkAnnotation) {
            linkAnnotation.Url = linkAnnot.url;
        }
        if (linkAnnot._dictionary.has('OC') && !isNullOrUndefined(linkAnnot.layer)) {
            linkAnnotation.Layer = linkAnnot.layer._layerId;
        }
        linkAnnotation.Bounds = this.getBounds(linkAnnot.bounds, height, width, pageRotation);
        linkAnnotation.StrokeColor = !isNullOrUndefined(linkAnnot.color) ? 'rgba(' + linkAnnot.color.r + ',' + linkAnnot.color.g + ',' + linkAnnot.color.b + ',' + this.getTransparentValue(linkAnnot.color) + ')' : 'rgba(0,0,0,0)';
        return linkAnnotation;
    }

    /**
     * @param {PdfRedactionAnnotation} redactAnnot - squareAnnot
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {PdfPage} page - page
     * @param {index} index - index
     * @private
     * @returns {void}
     */
    public loadRedactionAnnotation(redactAnnot: PdfRedactionAnnotation, height: number,
                                   width: number, pageRotation: number, page: PdfPage, index: number): RedactionAnnotationBase {
        const redactionAnnotation: RedactionAnnotationBase = new RedactionAnnotationBase();
        redactionAnnotation.ShapeAnnotationType = 'Redaction';
        redactionAnnotation.Author = redactAnnot.author;
        redactionAnnotation.AnnotName = redactAnnot.name;
        this.ensureUniqueAnnotName(redactionAnnotation);
        redactionAnnotation.Subject = redactAnnot.subject;
        redactionAnnotation.AnnotationIndex = index;
        if (!isNullOrUndefined(redactAnnot.modifiedDate)) {
            redactionAnnotation.ModifiedDate = this.formatDate(redactAnnot.modifiedDate);
        }
        else {
            redactionAnnotation.ModifiedDate = this.formatDate(new Date());
        }
        redactionAnnotation.Note = this.getValidNoteContent(redactAnnot.text);
        redactionAnnotation.Thickness = redactAnnot.border.width;
        redactionAnnotation.BorderStyle = this.getBorderStylesString(redactAnnot.border.style);
        redactionAnnotation.BorderDashArray = redactAnnot.border.dash ? redactAnnot.border.dash : [];
        redactionAnnotation.MarkerOpacity = redactAnnot.opacity;
        redactionAnnotation.RotateAngle = this.getRotateAngleString(redactAnnot.rotate);
        redactionAnnotation.AnnotType = 'redaction';
        redactionAnnotation.RedactionType = 'redaction';
        if ((redactAnnot._dictionary.has('RedactionType') || redactAnnot._dictionary.has('redactiontype')) &&
        (!isNullOrUndefined(redactAnnot._dictionary.get('RedactionType')) ||
        !isNullOrUndefined(redactAnnot._dictionary.get('redactiontype'))))
        {
            const customData: string = redactAnnot._dictionary.get('RedactionType') ?
                redactAnnot._dictionary.get('RedactionType') : redactAnnot._dictionary.get('redactiontype');
            if (customData != null && customData === 'TextRedaction')
            {
                redactionAnnotation.RedactionType = 'textRedact';
            }
        }
        for (let i: number = 0; i < redactAnnot.reviewHistory.count; i++) {
            redactionAnnotation.State = this.getStateString(redactAnnot.reviewHistory.at(parseInt(i.toString(), 10)).state);
            redactionAnnotation.StateModel = this.getStateModelString(redactAnnot.reviewHistory.at(parseInt(i.toString(), 10)).stateModel);
        }
        if (isNullOrUndefined(redactionAnnotation.State) || isNullOrUndefined(redactionAnnotation.StateModel)) {
            redactionAnnotation.State = 'Unmarked';
            redactionAnnotation.StateModel = 'None';
        }

        redactionAnnotation.Comments = new Array<PopupAnnotationBase>();
        for (let i: number = 0; i < redactAnnot.comments.count; i++) {
            const annot: PopupAnnotationBase = this.loadPopupAnnotation(redactAnnot.comments.at(i), height, width, pageRotation, null, i);
            redactionAnnotation.Comments.push(annot);
        }
        if (redactionAnnotation.RedactionType === 'textRedact') {
            const quadPoints: string[] = redactAnnot._dictionary.has('QuadPoints') ? redactAnnot._dictionary.get('QuadPoints') : [];
            let bounds: AnnotBounds[] = [];
            if (pageRotation === 0) {
                for (let i: number = 0; i < redactAnnot.boundsCollection.length; i++) {
                    const boundsObject: Rectangle = redactAnnot.boundsCollection[parseInt(i.toString(), 10)];
                    bounds.push(this.getBounds(boundsObject, height, width, pageRotation));
                }
            } else {
                bounds = this.getTextMarkupBounds(quadPoints, height, width, pageRotation, page);
            }
            if (redactAnnot.boundsCollection && redactAnnot.boundsCollection.length === 0 && redactAnnot.bounds) {
                const boundsObject: Rectangle = {
                    x: redactAnnot.bounds.x, y: redactAnnot.bounds.y,
                    width: redactAnnot.bounds.width, height: redactAnnot.bounds.height
                };
                bounds.push(this.getBounds(boundsObject, height, width, pageRotation));
            }
            redactionAnnotation.Bounds = bounds;
        } else {
            redactionAnnotation.Bounds = this.getBounds(redactAnnot.bounds, height, width, pageRotation);
        }
        redactionAnnotation.LineHeadStart = 'None';
        redactionAnnotation.LineHeadEnd = 'None';
        redactionAnnotation.IsCloudShape = false;
        redactionAnnotation.CloudIntensity = 0;
        if (redactAnnot._dictionary.has('RD') && !isNullOrUndefined(redactAnnot._dictionary.get('RD'))) {
            redactionAnnotation.RectangleDifference = redactAnnot._dictionary.get('RD');
        }
        else {
            redactionAnnotation.RectangleDifference = new Array<string>();
        }
        this.updateIsLockProperty(redactionAnnotation, redactAnnot);
        if (redactAnnot._dictionary.has('AllowedInteractions')) {
            const allowedInteractions: string[] = redactAnnot.getValues('AllowedInteractions');
            const text: string = allowedInteractions[0];
            redactionAnnotation.AllowedInteractions = JSON.parse(text);
        }
        redactionAnnotation.MarkerBorderColor = !isNullOrUndefined(redactAnnot.borderColor) ? 'rgba(' + redactAnnot.borderColor.r + ',' + redactAnnot.borderColor.g + ',' + redactAnnot.borderColor.b + ',' + this.getTransparentValue(redactAnnot.borderColor) + ')' : 'rgba(0,0,0,1)';
        let fillOpacity: number = this.getTransparentValue(redactAnnot.color);
        if (redactAnnot._dictionary.has('FillOpacity') && !isNullOrUndefined(redactAnnot._dictionary.get('FillOpacity'))) {
            fillOpacity = parseInt(redactAnnot._dictionary.get('FillOpacity').toString(), 10);
        }
        fillOpacity = redactAnnot.innerColor ? fillOpacity : 0;
        if (isNullOrUndefined(redactAnnot.appearanceFillColor)) {
            redactionAnnotation.MarkerOpacity = 0;
        }
        redactAnnot.innerColor = redactAnnot.innerColor ? redactAnnot.innerColor : {r: 255, g: 255, b: 255};
        redactAnnot.appearanceFillColor = redactAnnot.appearanceFillColor ? redactAnnot.appearanceFillColor : {r: 255, g: 255, b: 255};
        redactionAnnotation.MarkerFillColor = 'rgba(' + redactAnnot.appearanceFillColor.r + ',' + redactAnnot.appearanceFillColor.g + ',' + redactAnnot.appearanceFillColor.b + ',' + fillOpacity + ')';
        redactionAnnotation.FillColor = 'rgba(' + redactAnnot.innerColor.r + ',' + redactAnnot.innerColor.g + ',' + redactAnnot.innerColor.b + ',' + 1 + ')';
        if (redactAnnot.textColor) {
            redactionAnnotation.FontColor = 'rgba(' + redactAnnot.textColor.r + ',' + redactAnnot.textColor.g + ',' + redactAnnot.textColor.b + ',' + this.getTransparentValue(redactAnnot.textColor) + ')';
        }
        redactionAnnotation.FontSize = redactAnnot.font ? redactAnnot.font.size : 12;
        if (redactAnnot.font) {
            redactionAnnotation.FontFamily = this.getFontFamilyString((redactAnnot.font as PdfStandardFont)._fontFamily);
        } else {
            redactionAnnotation.FontFamily = redactAnnot._obtainFontDetails().name;
        }
        redactionAnnotation.OverlayText = redactAnnot.overlayText;
        redactionAnnotation.IsRepeat = redactAnnot.repeatText;
        redactionAnnotation.TextAlignment = this.getTextAlignmentString(redactAnnot.textAlignment);
        if (redactAnnot._dictionary.has('CustomData') && !isNullOrUndefined(redactAnnot._dictionary.get('CustomData'))) {
            const customData: string = redactAnnot._dictionary.get('CustomData');
            if (customData != null) {
                redactionAnnotation.ExistingCustomData = customData;
            }
        }
        return redactionAnnotation;
    }

    /**
     * @param {PdfLineAnnotation} lineAnnot - lineAnnot
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {PdfFreeTextAnnotation} shapeFreeText - shapeFreeText
     * @param {index} index - index
     * @private
     * @returns {void}
     */
    public loadLineAnnotation(lineAnnot: PdfLineAnnotation, height: number, width: number, pageRotation: number,
                              shapeFreeText: PdfFreeTextAnnotation, index: number): ShapeAnnotationBase {
        const shapeAnnotation: ShapeAnnotationBase = new ShapeAnnotationBase();
        shapeAnnotation.ShapeAnnotationType = 'Line';
        shapeAnnotation.Author = lineAnnot.author;
        shapeAnnotation.AnnotationIndex = index;
        shapeAnnotation.AnnotName = lineAnnot.name;
        this.ensureUniqueAnnotName(shapeAnnotation);
        shapeAnnotation.Subject = lineAnnot.subject;
        if (!isNullOrUndefined(lineAnnot.modifiedDate)) {
            shapeAnnotation.ModifiedDate = this.formatDate(lineAnnot.modifiedDate);
        }
        else {
            shapeAnnotation.ModifiedDate = this.formatDate(new Date());
        }
        shapeAnnotation.Note = this.getValidNoteContent(lineAnnot.text);
        shapeAnnotation.Thickness = lineAnnot.border.width;
        shapeAnnotation.BorderStyle = this.getBorderStylesString(lineAnnot.border.style);
        shapeAnnotation.BorderDashArray = lineAnnot.border.dash ? lineAnnot.border.dash : [];
        shapeAnnotation.Opacity = lineAnnot.opacity;
        shapeAnnotation.RotateAngle = this.getRotateAngleString(lineAnnot.rotate);
        shapeAnnotation.AnnotType = 'shape';
        shapeAnnotation.EnableShapeLabel = false;
        if (shapeFreeText != null) {
            shapeAnnotation.ShapeLabelName = shapeFreeText.name;
            shapeAnnotation.EnableShapeLabel = true;
            shapeAnnotation.LabelContent = shapeFreeText.text;
            shapeAnnotation.LabelFillColor = 'rgba(' + shapeFreeText.color.r + ',' + shapeFreeText.color.g + ',' + shapeFreeText.color.b + ',' + this.getTransparentValue(shapeFreeText.color) + ')';
            shapeAnnotation.FontColor = 'rgba(' + shapeFreeText.textMarkUpColor.r + ',' + shapeFreeText.textMarkUpColor.g + ',' + shapeFreeText.textMarkUpColor.b + ',' + this.getTransparentValue(shapeFreeText.textMarkUpColor) + ')';
            shapeAnnotation.LabelBorderColor = 'rgba(' + shapeFreeText.borderColor.r + ',' + shapeFreeText.borderColor.g + ',' + shapeFreeText.borderColor.b + ',' + this.getTransparentValue(shapeFreeText.borderColor) + ')';
            const modifiedFontSize: number = this.convertPointToPixel(shapeFreeText.font.size);
            shapeAnnotation.FontSize = modifiedFontSize;
            shapeAnnotation.FontFamily = this.getFontFamilyString((shapeFreeText.font as PdfStandardFont)._fontFamily);
        }
        for (let i: number = 0; i < lineAnnot.reviewHistory.count; i++) {
            shapeAnnotation.State = this.getStateString(lineAnnot.reviewHistory.at(parseInt(i.toString(), 10)).state);
            shapeAnnotation.StateModel = this.getStateModelString(lineAnnot.reviewHistory.at(parseInt(i.toString(), 10)).stateModel);
        }
        if (isNullOrUndefined(shapeAnnotation.State) || isNullOrUndefined(shapeAnnotation.StateModel)) {
            shapeAnnotation.State = 'Unmarked';
            shapeAnnotation.StateModel = 'None';
        }

        shapeAnnotation.Comments = new Array<PopupAnnotationBase>();
        for (let i: number = 0; i < lineAnnot.comments.count; i++) {
            const childComment: PopupAnnotationBase = this.loadPopupAnnotation(lineAnnot.comments.at(i), height, width,
                                                                               pageRotation, null, i);
            shapeAnnotation.Comments.push(childComment);
            this.addChildComments(childComment, shapeAnnotation.Comments);
        }
        shapeAnnotation.Bounds = this.getBounds(lineAnnot.bounds, height, width, pageRotation);
        shapeAnnotation.LineHeadStart = this.getLineEndingStyleString(lineAnnot.lineEndingStyle.begin);
        shapeAnnotation.LineHeadEnd = this.getLineEndingStyleString(lineAnnot.lineEndingStyle.end);
        if (!isNullOrUndefined(lineAnnot._borderEffect)) {
            if (lineAnnot._borderEffect.style === PdfBorderEffectStyle.cloudy) {
                shapeAnnotation.IsCloudShape = true;
                shapeAnnotation.CloudIntensity = lineAnnot._borderEffect.intensity;
            } else {
                shapeAnnotation.IsCloudShape = false;
                shapeAnnotation.CloudIntensity = 0;
            }
        } else {
            shapeAnnotation.IsCloudShape = false;
            shapeAnnotation.CloudIntensity = 0;
        }
        shapeAnnotation.VertexPoints = this.getLinePoints(lineAnnot.linePoints, height, width, pageRotation, lineAnnot._page);
        if (lineAnnot._dictionary.has('RD') && !isNullOrUndefined(lineAnnot._dictionary.get('RD'))) {
            shapeAnnotation.RectangleDifference = lineAnnot._dictionary.get('RD');
        } else {
            shapeAnnotation.RectangleDifference = new Array<string>();
        }
        if (lineAnnot._dictionary.has('OC') && !isNullOrUndefined(lineAnnot.layer)) {
            shapeAnnotation.Layer = lineAnnot.layer._layerId;
        }
        this.updateIsLockProperty(shapeAnnotation, lineAnnot);
        if (lineAnnot._dictionary.has('AllowedInteractions')) {
            const allowedInteractions: string[] = lineAnnot.getValues('AllowedInteractions');
            const text: string = allowedInteractions[0];
            shapeAnnotation.AllowedInteractions = JSON.parse(text);
        } else if (lineAnnot._dictionary.has('allowedinteractions')) {
            const allowedInteractions: string[] = lineAnnot.getValues('allowedinteractions');
            const text: string = allowedInteractions[0];
            shapeAnnotation.AllowedInteractions = JSON.parse(text);
        }
        if (shapeAnnotation.IsLocked && this.pdfViewer.annotationSettings.allowedInteractions) {
            shapeAnnotation.AllowedInteractions = this.updateAllowedInteractionsWithSettings(shapeAnnotation, lineAnnot);
        }
        const color: PdfColor = !isNullOrUndefined(lineAnnot.color) ? lineAnnot.color : {r: 0, g: 0, b: 0};
        shapeAnnotation.StrokeColor = 'rgba(' + color.r + ',' + color.g + ',' + color.b + ',' + this.getTransparentValue(color) + ')';
        let fillOpacity: number = this.getTransparentValue(lineAnnot.color);
        if (lineAnnot._dictionary.has('FillOpacity') && !isNullOrUndefined(lineAnnot._dictionary.get('FillOpacity'))) {
            fillOpacity = parseInt(lineAnnot._dictionary.get('FillOpacity').toString(), 10);
        }
        fillOpacity = lineAnnot.innerColor ? fillOpacity : 0;
        lineAnnot.innerColor = lineAnnot.innerColor ? lineAnnot.innerColor : {r: 255, g: 255, b: 255};
        shapeAnnotation.FillColor = 'rgba(' + lineAnnot.innerColor.r + ',' + lineAnnot.innerColor.g + ',' + lineAnnot.innerColor.b + ',' + fillOpacity + ')';
        if (lineAnnot._dictionary.has('CustomData') && !isNullOrUndefined(lineAnnot._dictionary.get('CustomData'))) {
            const customData: string = lineAnnot._dictionary.get('CustomData');
            if (customData != null) {
                shapeAnnotation.ExistingCustomData = customData;
            }
        }
        if ((lineAnnot._dictionary.has('AnnotationSelectorSettings') || lineAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(lineAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(lineAnnot._dictionary.get('annotationselectorsettings'))))) {
            const AnnotationSelectorSettings: string = lineAnnot._dictionary.get('AnnotationSelectorSettings') ? lineAnnot._dictionary.get('AnnotationSelectorSettings') : lineAnnot._dictionary.get('annotationselectorsettings');
            shapeAnnotation.AnnotationSelectorSettings = AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
        }
        if (lineAnnot._dictionary.has('IsPrint')) {
            shapeAnnotation.IsPrint = lineAnnot._dictionary.get('IsPrint');
        }
        shapeAnnotation.templateAppearanceId = (lineAnnot._dictionary.get('NM')) as string;
        const appearanceEntry: AppearanceCacheEntry | undefined =
            this.pdfViewer.annotationModule && (this.pdfViewer.annotationModule as Annotation).appearanceCache &&
            (this.pdfViewer.annotationModule as Annotation).appearanceCache[shapeAnnotation.templateAppearanceId];
        if (appearanceEntry && appearanceEntry.appearanceImage instanceof HTMLImageElement) {
            shapeAnnotation.hasPdfAppearance = true;
            shapeAnnotation.templateAppearanceImage = appearanceEntry.appearanceImage;
        }
        if (lineAnnot.lineIntent === PdfLineIntent.lineArrow || !lineAnnot._dictionary.has('Measure')) {
            return shapeAnnotation;
        } else {
            const measureShapeAnnotation: MeasureShapeAnnotationBase = new MeasureShapeAnnotationBase(shapeAnnotation);
            if (lineAnnot._dictionary.has('Measure')) {
                measureShapeAnnotation.Calibrate = this.getMeasureObject(lineAnnot);
            }
            measureShapeAnnotation.AnnotationIndex = index;
            measureShapeAnnotation.Indent = this.getLineIndentString(lineAnnot.lineIntent);
            measureShapeAnnotation.Caption = lineAnnot.caption.cap;
            measureShapeAnnotation.LeaderLength = this.convertPointToPixel(lineAnnot.leaderExt);
            measureShapeAnnotation.LeaderLineExtension = this.convertPointToPixel(lineAnnot.leaderLine);
            measureShapeAnnotation.ExistingCustomData = shapeAnnotation.ExistingCustomData;
            if (lineAnnot._dictionary.has('LLO')) {
                measureShapeAnnotation.LeaderLineOffset = Number(lineAnnot._dictionary.get('LLO'));
            } else {
                measureShapeAnnotation.LeaderLineOffset = 0;
            }
            measureShapeAnnotation.CaptionPosition = this.getCaptionTypeString(lineAnnot.caption.type);
            if (lineAnnot.flags === PdfAnnotationFlag.readOnly) {
                measureShapeAnnotation.IsCommentLock = true;
            } else {
                measureShapeAnnotation.IsCommentLock = false;
            }
            if (lineAnnot.flags === PdfAnnotationFlag.print) {
                measureShapeAnnotation.IsPrint = true;
            }
            if (lineAnnot._dictionary.has('OC') && !isNullOrUndefined(lineAnnot.layer)) {
                measureShapeAnnotation.Layer = lineAnnot.layer._layerId;
            }
            if (lineAnnot._dictionary.has('CustomData') && !isNullOrUndefined(lineAnnot._dictionary.get('CustomData'))) {
                const customData: string = lineAnnot._dictionary.get('CustomData');
                if (customData != null) {
                    measureShapeAnnotation.ExistingCustomData = customData;
                }
            }
            if ((lineAnnot._dictionary.has('AnnotationSelectorSettings') || lineAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(lineAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(lineAnnot._dictionary.get('annotationselectorsettings'))))) {
                const AnnotationSelectorSettings: string = lineAnnot._dictionary.get('AnnotationSelectorSettings') ? lineAnnot._dictionary.get('AnnotationSelectorSettings') : lineAnnot._dictionary.get('annotationselectorsettings');
                measureShapeAnnotation.AnnotationSelectorSettings =
                    AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
            }
            if (lineAnnot._dictionary.has('IsPrint')) {
                measureShapeAnnotation.IsPrint = lineAnnot._dictionary.get('IsPrint');
            }
            return measureShapeAnnotation;
        }
    }

    private getTransparentValue(color: PdfColor): number {
        return (color && color.isTransparent === true) ? 0 : 1;
    }

    private getLinePoints(points: Point[], pageHeight: number, pageWidth: number, pageRotation: number, page: PdfPage): AnnotPoint[] {
        const linePoints: AnnotPoint[] = [];
        let startingPoint: AnnotPoint = new AnnotPoint(points[0].x, points[0].y);
        let endingPoint: AnnotPoint = new AnnotPoint(points[1].x, points[1].y);
        const cropBox: number[] = this.getBothCropBoxValue(page);
        let cropBoxX: number = 0;
        let cropBoxY: number = 0;
        if (!(cropBox[0] === 0 && (page as PdfPage).cropBox[2] === page.size.width && cropBox[1] === page.size.height)) {
            cropBoxX = cropBox[0];
            cropBoxY = cropBox[1];
        }
        if (pageRotation === 0) {
            startingPoint = { X: this.convertPointToPixel(points[0].x) - this.convertPointToPixel(cropBoxX),
                Y: (pageHeight - this.convertPointToPixel(points[0].y)) + this.convertPointToPixel(cropBoxY) };
            endingPoint = { X: this.convertPointToPixel(points[1].x) - this.convertPointToPixel(cropBoxX),
                Y: (pageHeight - this.convertPointToPixel(points[1].y)) + this.convertPointToPixel(cropBoxY) };
        } else if (pageRotation === 1) {
            startingPoint = { X: this.convertPointToPixel(points[0].y), Y: this.convertPointToPixel(points[0].x) };
            endingPoint = { X: this.convertPointToPixel(points[1].y), Y: this.convertPointToPixel(points[1].x) };
        } else if (pageRotation === 2) {
            startingPoint = { X: pageWidth - this.convertPointToPixel(points[0].x), Y: this.convertPointToPixel(points[0].y) };
            endingPoint = { X: pageWidth - this.convertPointToPixel(points[1].x), Y: this.convertPointToPixel(points[1].y) };
        } else if (pageRotation === 3) {
            startingPoint = { X: (pageWidth - this.convertPointToPixel(points[0].y)),
                Y: (pageHeight - this.convertPointToPixel(points[0].x)) };
            endingPoint = { X: pageWidth - this.convertPointToPixel(points[1].y), Y: pageHeight - this.convertPointToPixel(points[1].x) };
        }
        linePoints.push(startingPoint);
        linePoints.push(endingPoint);
        return linePoints;
    }

    /**
     * @param {PdfEllipseAnnotation} ellipseAnnot - ellipseAnnot
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {PdfFreeTextAnnotation} shapeFreeText - shapeFreeTezt
     * @param {index} index - index
     * @private
     * @returns {void}
     */
    public loadEllipseAnnotation(ellipseAnnot: PdfEllipseAnnotation, height: number, width: number,
                                 pageRotation: number, shapeFreeText: PdfFreeTextAnnotation, index: number): ShapeAnnotationBase {
        const shapeAnnotation: ShapeAnnotationBase = new ShapeAnnotationBase();
        shapeAnnotation.ShapeAnnotationType = 'Circle';
        shapeAnnotation.Author = ellipseAnnot.author;
        shapeAnnotation.AnnotationIndex = index;
        shapeAnnotation.AnnotName = ellipseAnnot.name;
        this.ensureUniqueAnnotName(shapeAnnotation);
        shapeAnnotation.Subject = ellipseAnnot.subject;
        if (!isNullOrUndefined(ellipseAnnot.modifiedDate)) {
            shapeAnnotation.ModifiedDate = this.formatDate(ellipseAnnot.modifiedDate);
        }
        else {
            shapeAnnotation.ModifiedDate = this.formatDate(new Date());
        }
        shapeAnnotation.Note = this.getValidNoteContent(ellipseAnnot.text);
        shapeAnnotation.Thickness = ellipseAnnot.border.width;
        shapeAnnotation.BorderStyle = this.getBorderStylesString(ellipseAnnot.border.style);
        shapeAnnotation.BorderDashArray = ellipseAnnot.border.dash ? ellipseAnnot.border.dash : [];
        shapeAnnotation.Opacity = ellipseAnnot.opacity;
        shapeAnnotation.RotateAngle = this.getRotateAngleString(ellipseAnnot.rotate);
        shapeAnnotation.AnnotType = 'shape';
        for (let i: number = 0; i < ellipseAnnot.reviewHistory.count; i++) {
            shapeAnnotation.State = this.getStateString(ellipseAnnot.reviewHistory.at(parseInt(i.toString(), 10)).state);
            shapeAnnotation.StateModel = this.getStateModelString(ellipseAnnot.reviewHistory.at(parseInt(i.toString(), 10)).stateModel);
        }
        if (isNullOrUndefined(shapeAnnotation.State) || isNullOrUndefined(shapeAnnotation.StateModel)) {
            shapeAnnotation.State = 'Unmarked';
            shapeAnnotation.StateModel = 'None';
        }
        shapeAnnotation.Comments = new Array<PopupAnnotationBase>();
        for (let i: number = 0; i < ellipseAnnot.comments.count; i++) {
            const childComment: PopupAnnotationBase = this.loadPopupAnnotation(ellipseAnnot.comments.at(i), height, width,
                                                                               pageRotation, null, i);
            shapeAnnotation.Comments.push(childComment);
            this.addChildComments(childComment, shapeAnnotation.Comments);
        }
        shapeAnnotation.Bounds = this.getBounds(ellipseAnnot.bounds, height, width, pageRotation);
        shapeAnnotation.LineHeadStart = 'None';
        shapeAnnotation.LineHeadEnd = 'None';
        if (!isNullOrUndefined(ellipseAnnot.borderEffect)) {
            if (ellipseAnnot.borderEffect && ellipseAnnot.borderEffect.style === PdfBorderEffectStyle.cloudy) {
                shapeAnnotation.IsCloudShape = true;
                shapeAnnotation.BorderStyle = 'Cloud';
                shapeAnnotation.CloudIntensity = ellipseAnnot.borderEffect.intensity;
            }
            else {
                shapeAnnotation.IsCloudShape = false;
                shapeAnnotation.CloudIntensity = 0;
            }
        }
        else {
            shapeAnnotation.IsCloudShape = false;
            shapeAnnotation.CloudIntensity = 0;
        }
        if (ellipseAnnot._dictionary.has('RD') && !isNullOrUndefined(ellipseAnnot._dictionary.get('RD'))) {
            shapeAnnotation.RectangleDifference = ellipseAnnot._dictionary.get('RD');
        }
        else {
            shapeAnnotation.RectangleDifference = new Array<string>();
        }
        if (ellipseAnnot._dictionary.has('OC') && !isNullOrUndefined(ellipseAnnot.layer)) {
            shapeAnnotation.Layer = ellipseAnnot.layer._layerId;
        }
        this.updateIsLockProperty(shapeAnnotation, ellipseAnnot);
        if (ellipseAnnot._dictionary.has('AllowedInteractions')) {
            const allowedInteractions: string[] = ellipseAnnot.getValues('AllowedInteractions');
            const text: string = allowedInteractions[0];
            shapeAnnotation.AllowedInteractions = JSON.parse(text);
        } else if (ellipseAnnot._dictionary.has('allowedinteractions')) {
            const allowedInteractions: string[] = ellipseAnnot.getValues('allowedinteractions');
            const text: string = allowedInteractions[0];
            shapeAnnotation.AllowedInteractions = JSON.parse(text);
        }
        if (shapeAnnotation.IsLocked && this.pdfViewer.annotationSettings.allowedInteractions) {
            shapeAnnotation.AllowedInteractions = this.updateAllowedInteractionsWithSettings(shapeAnnotation, ellipseAnnot);
        }
        shapeAnnotation.StrokeColor = 'rgba(' + ellipseAnnot.color.r + ',' + ellipseAnnot.color.g + ',' + ellipseAnnot.color.b + ',' + this.getTransparentValue(ellipseAnnot.color) + ')';
        let fillOpacity: number = this.getTransparentValue(ellipseAnnot.color);
        if (ellipseAnnot._dictionary.has('FillOpacity') && !isNullOrUndefined(ellipseAnnot._dictionary.get('FillOpacity'))) {
            fillOpacity = parseInt(ellipseAnnot._dictionary.get('FillOpacity').toString(), 10);
        }
        fillOpacity = ellipseAnnot.innerColor ? fillOpacity : 0;
        ellipseAnnot.innerColor = ellipseAnnot.innerColor ? ellipseAnnot.innerColor : {r: 255, g: 255, b: 255};
        shapeAnnotation.FillColor = 'rgba(' + ellipseAnnot.innerColor.r + ',' + ellipseAnnot.innerColor.g + ',' + ellipseAnnot.innerColor.b + ',' + fillOpacity + ')';
        shapeAnnotation.EnableShapeLabel = false;
        if (shapeFreeText != null) {
            shapeAnnotation.ShapeLabelName = shapeFreeText.name;
            shapeAnnotation.EnableShapeLabel = true;
            shapeAnnotation.LabelContent = shapeFreeText.text;
            shapeAnnotation.LabelFillColor = 'rgba(' + shapeFreeText.color.r + ',' + shapeFreeText.color.g + ',' + shapeFreeText.color.b + ',' + this.getTransparentValue(shapeFreeText.color) + ')';
            shapeAnnotation.FontColor = 'rgba(' + shapeFreeText.textMarkUpColor.r + ',' + shapeFreeText.textMarkUpColor.g + ',' + shapeFreeText.textMarkUpColor.b + ',' + this.getTransparentValue(shapeFreeText.textMarkUpColor) + ')';
            shapeAnnotation.LabelBorderColor = 'rgba(' + shapeFreeText.borderColor.r + ',' + shapeFreeText.borderColor.g + ',' + shapeFreeText.borderColor.b + ',' + this.getTransparentValue(shapeFreeText.borderColor) + ')';
            const modifiedFontSize: number = this.convertPointToPixel(shapeFreeText.font.size);
            shapeAnnotation.FontSize = modifiedFontSize;
        }
        if (ellipseAnnot._dictionary.has('CustomData') && !isNullOrUndefined(ellipseAnnot._dictionary.get('CustomData'))) {
            const customData: string = ellipseAnnot._dictionary.get('CustomData');
            if (customData != null) {
                shapeAnnotation.ExistingCustomData = customData;
            }
        }
        if ((ellipseAnnot._dictionary.has('AnnotationSelectorSettings') || ellipseAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(ellipseAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(ellipseAnnot._dictionary.get('annotationselectorsettings'))))) {
            const AnnotationSelectorSettings: string = ellipseAnnot._dictionary.get('AnnotationSelectorSettings') ? ellipseAnnot._dictionary.get('AnnotationSelectorSettings') : ellipseAnnot._dictionary.get('annotationselectorsettings');
            shapeAnnotation.AnnotationSelectorSettings = AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
        }
        if (ellipseAnnot._dictionary.has('IsPrint')) {
            shapeAnnotation.IsPrint = ellipseAnnot._dictionary.get('IsPrint');
        }
        shapeAnnotation.templateAppearanceId = (ellipseAnnot._dictionary.get('NM')) as string;
        const appearanceEntry: AppearanceCacheEntry | undefined =
            this.pdfViewer.annotationModule && (this.pdfViewer.annotationModule as Annotation).appearanceCache &&
            (this.pdfViewer.annotationModule as Annotation).appearanceCache[shapeAnnotation.templateAppearanceId];
        if (appearanceEntry && appearanceEntry.appearanceImage instanceof HTMLImageElement) {
            shapeAnnotation.hasPdfAppearance = true;
            shapeAnnotation.templateAppearanceImage = appearanceEntry.appearanceImage;
        }
        if (ellipseAnnot._dictionary.has('Measure')) {
            shapeAnnotation.FillColor = 'rgba(' + ellipseAnnot.innerColor.r + ',' + ellipseAnnot.innerColor.g + ',' + ellipseAnnot.innerColor.b + ',' + fillOpacity + ')';
            const measureShapeAnnotation: MeasureShapeAnnotationBase = new MeasureShapeAnnotationBase(shapeAnnotation);
            measureShapeAnnotation.Calibrate = this.getMeasureObject(ellipseAnnot as PdfAnnotation);
            if (ellipseAnnot._dictionary.has('IT')) {
                const entry: IPdfNameValue = ellipseAnnot._dictionary.get('IT');
                if (entry instanceof _PdfName) {
                    measureShapeAnnotation.Indent = entry.name;
                }
            }
            else {
                measureShapeAnnotation.Indent = 'PolyLineDimension';
            }
            measureShapeAnnotation.AnnotationIndex = index;
            measureShapeAnnotation.Caption = false;
            measureShapeAnnotation.LeaderLength = 0;
            measureShapeAnnotation.LeaderLineExtension = 0;
            measureShapeAnnotation.LeaderLineOffset = 0;
            measureShapeAnnotation.CaptionPosition = '';
            if (ellipseAnnot.flags === PdfAnnotationFlag.readOnly) {
                measureShapeAnnotation.IsCommentLock = true;
            }
            else {
                measureShapeAnnotation.IsCommentLock = false;
            }
            if (ellipseAnnot.flags === PdfAnnotationFlag.print) {
                measureShapeAnnotation.IsPrint = true;
            }
            if (ellipseAnnot._dictionary.has('CustomData') && !isNullOrUndefined(ellipseAnnot._dictionary.get('CustomData'))) {
                const customData: string = ellipseAnnot._dictionary.get('CustomData');
                if (customData != null) {
                    measureShapeAnnotation.ExistingCustomData = customData;
                }
            }
            if ((ellipseAnnot._dictionary.has('AnnotationSelectorSettings') || ellipseAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(ellipseAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(ellipseAnnot._dictionary.get('annotationselectorsettings'))))) {
                const AnnotationSelectorSettings: string = ellipseAnnot._dictionary.get('AnnotationSelectorSettings') ? ellipseAnnot._dictionary.get('AnnotationSelectorSettings') : ellipseAnnot._dictionary.get('annotationselectorsettings');
                shapeAnnotation.AnnotationSelectorSettings = AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
            }
            if (ellipseAnnot._dictionary.has('IsPrint')) {
                measureShapeAnnotation.IsPrint = ellipseAnnot._dictionary.get('IsPrint');
            }
            if (ellipseAnnot._dictionary.has('OC') && !isNullOrUndefined(ellipseAnnot.layer)) {
                measureShapeAnnotation.Layer = ellipseAnnot.layer._layerId;
            }
            return measureShapeAnnotation;
        }
        else {
            return shapeAnnotation;
        }
    }

    /**
     * @param {PdfPolygonAnnotation} polygonAnnot - polygonAnnot
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {PdfFreeTextAnnotation} shapeFreeText - shapeFreeText
     * @param {index} index - index
     * @private
     * @returns {void}
     */
    public loadPolygonAnnotation(polygonAnnot: PdfPolygonAnnotation, height: number, width: number, pageRotation: number,
                                 shapeFreeText: PdfFreeTextAnnotation, index: number): ShapeAnnotationBase {
        const shapeAnnotation: ShapeAnnotationBase = new ShapeAnnotationBase();
        shapeAnnotation.ShapeAnnotationType = 'Polygon';
        shapeAnnotation.Author = polygonAnnot.author;
        shapeAnnotation.AnnotationIndex = index;
        shapeAnnotation.AnnotName = polygonAnnot.name;
        this.ensureUniqueAnnotName(shapeAnnotation);
        shapeAnnotation.Subject = polygonAnnot.subject;
        if (!isNullOrUndefined(polygonAnnot.modifiedDate)){
            shapeAnnotation.ModifiedDate = this.formatDate(polygonAnnot.modifiedDate);
        }
        else{
            shapeAnnotation.ModifiedDate = this.formatDate(new Date());
        }
        shapeAnnotation.Note = this.getValidNoteContent(polygonAnnot.text);
        shapeAnnotation.Thickness = polygonAnnot.border.width;
        shapeAnnotation.BorderStyle = this.getBorderStylesString(polygonAnnot.border.style);
        shapeAnnotation.BorderDashArray = polygonAnnot.border.dash ? polygonAnnot.border.dash : [];
        shapeAnnotation.Opacity = polygonAnnot.opacity;
        shapeAnnotation.RotateAngle = this.getRotateAngleString(polygonAnnot.rotate);
        shapeAnnotation.AnnotType = 'shape';
        for (let i: number = 0; i < polygonAnnot.reviewHistory.count; i++)
        {
            shapeAnnotation.State = this.getStateString(polygonAnnot.reviewHistory.at(parseInt(i.toString(), 10)).state);
            shapeAnnotation.StateModel = this.getStateModelString(polygonAnnot.reviewHistory.at(parseInt(i.toString(), 10)).stateModel);
        }
        if (isNullOrUndefined(shapeAnnotation.State) || isNullOrUndefined(shapeAnnotation.StateModel))
        {
            shapeAnnotation.State = 'Unmarked';
            shapeAnnotation.StateModel = 'None';
        }
        shapeAnnotation.Comments = new Array<PopupAnnotationBase>();
        for (let i: number = 0; i < polygonAnnot.comments.count; i++)
        {
            const childComment: PopupAnnotationBase = this.loadPopupAnnotation(polygonAnnot.comments.at(i), height, width,
                                                                               pageRotation, null, i);
            shapeAnnotation.Comments.push(childComment);
            this.addChildComments(childComment, shapeAnnotation.Comments);
        }
        shapeAnnotation.Bounds = this.getBounds(polygonAnnot.bounds, height, width, pageRotation);
        if (!isNullOrUndefined(polygonAnnot._dictionary.get('Vertices'))){
            shapeAnnotation.VertexPoints = this.getVertexPoints(polygonAnnot._dictionary.get('Vertices'), width, height, pageRotation, polygonAnnot._page);
        }
        if (!isNullOrUndefined(shapeAnnotation.VertexPoints) && JSON.stringify(shapeAnnotation.VertexPoints[0]) !==
        JSON.stringify(shapeAnnotation.VertexPoints[shapeAnnotation.VertexPoints.length - 1])){
            shapeAnnotation.VertexPoints.push(shapeAnnotation.VertexPoints[0]);
        }
        shapeAnnotation.StrokeColor = 'rgba(' + polygonAnnot.color.r + ',' + polygonAnnot.color.g + ',' + polygonAnnot.color.b + ',' + this.getTransparentValue(polygonAnnot.color) + ')';
        let fillOpacity: number = this.getTransparentValue(polygonAnnot.color);
        if (polygonAnnot._dictionary.has('FillOpacity') && !isNullOrUndefined(polygonAnnot._dictionary.get('FillOpacity'))) {
            fillOpacity = parseInt(polygonAnnot._dictionary.get('FillOpacity').toString(), 10);
        }
        fillOpacity = polygonAnnot.innerColor ? fillOpacity : 0;
        polygonAnnot.innerColor = polygonAnnot.innerColor ? polygonAnnot.innerColor : {r: 255, g: 255, b: 255};
        shapeAnnotation.FillColor = 'rgba(' + polygonAnnot.innerColor.r + ',' + polygonAnnot.innerColor.g + ',' + polygonAnnot.innerColor.b + ',' + fillOpacity + ')';
        shapeAnnotation.LineHeadStart = 'None';
        shapeAnnotation.LineHeadEnd = 'None';
        shapeAnnotation.EnableShapeLabel = false;
        if (shapeFreeText != null){
            shapeAnnotation.ShapeLabelName = shapeFreeText.name;
            shapeAnnotation.EnableShapeLabel = true;
            shapeAnnotation.LabelContent = shapeFreeText.text;
            shapeAnnotation.LabelFillColor = 'rgba(' + shapeFreeText.color.r + ',' + shapeFreeText.color.g + ',' + shapeFreeText.color.b + ',' + this.getTransparentValue(shapeFreeText.color) + ')';
            shapeAnnotation.FontColor = 'rgba(' + shapeFreeText.textMarkUpColor.r + ',' + shapeFreeText.textMarkUpColor.g + ',' + shapeFreeText.textMarkUpColor.b + ',' + this.getTransparentValue(shapeFreeText.textMarkUpColor) + ')';
            shapeAnnotation.LabelBorderColor = 'rgba(' + shapeFreeText.borderColor.r + ',' + shapeFreeText.borderColor.g + ',' + shapeFreeText.borderColor.b + ',' + this.getTransparentValue(shapeFreeText.borderColor) + ')';
            const modifiedFontSize: number = this.convertPointToPixel(shapeFreeText.font.size);
            shapeAnnotation.FontSize = modifiedFontSize;
        }
        if (!isNullOrUndefined(polygonAnnot.borderEffect)){
            if (polygonAnnot.borderEffect.style === PdfBorderEffectStyle.cloudy){
                shapeAnnotation.IsCloudShape = true;
                shapeAnnotation.BorderStyle = 'Cloud';
                shapeAnnotation.CloudIntensity = polygonAnnot.borderEffect.intensity;
            }
            else{
                shapeAnnotation.IsCloudShape = false;
                shapeAnnotation.CloudIntensity = 0;
            }
        }
        else{
            shapeAnnotation.IsCloudShape = false;
            shapeAnnotation.CloudIntensity = 0;
        }
        if (polygonAnnot._dictionary.has('RD') && !isNullOrUndefined(polygonAnnot._dictionary.get('RD'))){
            shapeAnnotation.RectangleDifference = polygonAnnot._dictionary.get('RD');
        }
        else{
            shapeAnnotation.RectangleDifference = new Array<string>();
        }
        if (polygonAnnot._dictionary.has('OC') && !isNullOrUndefined(polygonAnnot.layer)) {
            shapeAnnotation.Layer = polygonAnnot.layer._layerId;
        }
        this.updateIsLockProperty(shapeAnnotation, polygonAnnot);
        if (polygonAnnot._dictionary.has('CustomData') && !isNullOrUndefined(polygonAnnot._dictionary.get('CustomData')))
        {
            const customData: string = polygonAnnot._dictionary.get('CustomData');
            if (customData != null)
            {
                shapeAnnotation.ExistingCustomData = customData;
            }
        }
        if (polygonAnnot._dictionary.has('AllowedInteractions')) {
            const allowedInteractions: string[] = polygonAnnot.getValues('AllowedInteractions');
            const text: string = allowedInteractions[0];
            shapeAnnotation.AllowedInteractions = JSON.parse(text);
        } else if (polygonAnnot._dictionary.has('allowedinteractions')) {
            const allowedInteractions: string[] = polygonAnnot.getValues('allowedinteractions');
            const text: string = allowedInteractions[0];
            shapeAnnotation.AllowedInteractions = JSON.parse(text);
        }
        if (shapeAnnotation.IsLocked && this.pdfViewer.annotationSettings.allowedInteractions) {
            shapeAnnotation.AllowedInteractions = this.updateAllowedInteractionsWithSettings(shapeAnnotation, polygonAnnot);
        }
        if ((polygonAnnot._dictionary.has('AnnotationSelectorSettings') || polygonAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(polygonAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(polygonAnnot._dictionary.get('annotationselectorsettings'))))) {
            const AnnotationSelectorSettings: string = polygonAnnot._dictionary.get('AnnotationSelectorSettings') ? polygonAnnot._dictionary.get('AnnotationSelectorSettings') : polygonAnnot._dictionary.get('annotationselectorsettings');
            shapeAnnotation.AnnotationSelectorSettings = AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
        }
        if (polygonAnnot._dictionary.has('IsPrint')) {
            shapeAnnotation.IsPrint = polygonAnnot._dictionary.get('IsPrint');
        }
        shapeAnnotation.templateAppearanceId = (polygonAnnot._dictionary.get('NM')) as string;
        const appearanceEntry: AppearanceCacheEntry | undefined =
            this.pdfViewer.annotationModule && (this.pdfViewer.annotationModule as Annotation).appearanceCache &&
            (this.pdfViewer.annotationModule as Annotation).appearanceCache[shapeAnnotation.templateAppearanceId];
        if (appearanceEntry && appearanceEntry.appearanceImage instanceof HTMLImageElement) {
            shapeAnnotation.hasPdfAppearance = true;
            shapeAnnotation.templateAppearanceImage = appearanceEntry.appearanceImage;
        }
        if (polygonAnnot._dictionary.has('Measure')) {
            const measureShapeAnnotation: MeasureShapeAnnotationBase = new MeasureShapeAnnotationBase(shapeAnnotation);
            if (polygonAnnot._dictionary.has('IT') && !isNullOrUndefined(polygonAnnot._dictionary.get('IT'))) {
                const indent: string = polygonAnnot._dictionary.get('IT').name;
                const hasDepth: boolean =
                    (polygonAnnot._dictionary.has('Depth') &&
                        !isNullOrUndefined(polygonAnnot._dictionary.get('Depth'))) ||
                    (polygonAnnot._dictionary.has('depth') &&
                        !isNullOrUndefined(polygonAnnot._dictionary.get('depth')));
                if (indent && indent !== 'PolygonCloud') {
                    measureShapeAnnotation.Indent = indent;
                } else if (hasDepth) {
                    measureShapeAnnotation.Indent = 'PolygonVolume';
                } else {
                    measureShapeAnnotation.Indent = 'PolygonDimension';
                }
            } else {
                measureShapeAnnotation.Indent = 'PolygonDimension';
            }
            measureShapeAnnotation.Calibrate = this.getMeasureObject(polygonAnnot);
            if (isNullOrUndefined(measureShapeAnnotation.Calibrate)) {
                return shapeAnnotation;
            }
            if (measureShapeAnnotation.Indent === 'PolygonVolume') {
                let depthKey: 'Depth' | 'depth' | null = null;
                if (polygonAnnot._dictionary.has('Depth')
                    && !isNullOrUndefined(polygonAnnot._dictionary.get('Depth'))) {
                    depthKey = 'Depth';
                } else if (polygonAnnot._dictionary.has('depth')
                    && !isNullOrUndefined(polygonAnnot._dictionary.get('depth'))) {
                    depthKey = 'depth';
                }
                if (depthKey) {
                    measureShapeAnnotation.Calibrate.Depth = polygonAnnot._dictionary.get(depthKey);
                }
            }
            if (polygonAnnot._dictionary.has('OC') && !isNullOrUndefined(polygonAnnot.layer)) {
                measureShapeAnnotation.Layer = polygonAnnot.layer._layerId;
            }
            measureShapeAnnotation.AnnotationIndex = index;
            measureShapeAnnotation.Caption = false;
            measureShapeAnnotation.LeaderLength = this.convertPointToPixel(polygonAnnot.lineExtension);
            measureShapeAnnotation.LeaderLineExtension = 0;
            measureShapeAnnotation.LeaderLineOffset = 0;
            measureShapeAnnotation.CaptionPosition = '';
            if (polygonAnnot.flags === PdfAnnotationFlag.readOnly) {
                measureShapeAnnotation.IsCommentLock = true;
            } else {
                measureShapeAnnotation.IsCommentLock = false;
            }
            if (polygonAnnot.flags === PdfAnnotationFlag.print) {
                measureShapeAnnotation.IsPrint = true;
            }
            if (polygonAnnot._dictionary.has('CustomData') && !isNullOrUndefined(polygonAnnot._dictionary.get('CustomData'))) {
                const customData: string = polygonAnnot._dictionary.get('CustomData');
                if (!isNullOrUndefined(customData)) {
                    measureShapeAnnotation.ExistingCustomData = customData;
                }
            }
            if ((polygonAnnot._dictionary.has('AnnotationSelectorSettings') || polygonAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(polygonAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(polygonAnnot._dictionary.get('annotationselectorsettings'))))) {
                const AnnotationSelectorSettings: string = polygonAnnot._dictionary.get('AnnotationSelectorSettings') ? polygonAnnot._dictionary.get('AnnotationSelectorSettings') : polygonAnnot._dictionary.get('annotationselectorsettings');
                measureShapeAnnotation.AnnotationSelectorSettings =
                    AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
            }
            if (polygonAnnot._dictionary.has('IsPrint')) {
                measureShapeAnnotation.IsPrint = polygonAnnot._dictionary.get('IsPrint');
            }
            return measureShapeAnnotation;
        } else {
            return shapeAnnotation;
        }
    }

    /**
     * @param {PdfPolyLineAnnotation} polyLineAnnot - polyLineAnnot
     * @param {number} height -height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {PdfFreeTextAnnotation} shapeFreeText - shapeFreeText
     * @param {index} index - index
     * @private
     * @returns {void}
     */
    public loadPolylineAnnotation(polyLineAnnot: PdfPolyLineAnnotation, height: number, width: number,
                                  pageRotation: number, shapeFreeText: PdfFreeTextAnnotation, index: number): ShapeAnnotationBase {
        const shapeAnnotation: ShapeAnnotationBase = new ShapeAnnotationBase();
        shapeAnnotation.ShapeAnnotationType = 'Polyline';
        shapeAnnotation.Author = polyLineAnnot.author;
        shapeAnnotation.AnnotationIndex = index;
        shapeAnnotation.AnnotName = polyLineAnnot.name;
        this.ensureUniqueAnnotName(shapeAnnotation);
        shapeAnnotation.Subject = polyLineAnnot.subject;
        if (!isNullOrUndefined(polyLineAnnot.modifiedDate)){
            shapeAnnotation.ModifiedDate = this.formatDate(polyLineAnnot.modifiedDate);
        }
        else{
            shapeAnnotation.ModifiedDate = this.formatDate(new Date());
        }
        shapeAnnotation.Note = this.getValidNoteContent(polyLineAnnot.text);
        shapeAnnotation.Thickness = polyLineAnnot.border.width;
        shapeAnnotation.BorderStyle = this.getBorderStylesString(polyLineAnnot.border.style);
        shapeAnnotation.BorderDashArray = polyLineAnnot.border.dash ? polyLineAnnot.border.dash : [];
        shapeAnnotation.Opacity = polyLineAnnot.opacity;
        shapeAnnotation.RotateAngle = this.getRotateAngleString(polyLineAnnot.rotate);
        shapeAnnotation.AnnotType = 'shape';
        if (!isNullOrUndefined(polyLineAnnot.reviewHistory)) {
            for (let i: number = 0; i < polyLineAnnot.reviewHistory.count; i++) {
                shapeAnnotation.State = this.getStateString(polyLineAnnot.reviewHistory.at(parseInt(i.toString(), 10)).state);

                shapeAnnotation.StateModel = this.getStateModelString(polyLineAnnot.reviewHistory.at(parseInt(i.toString(), 10)).
                    stateModel);
            }
        }
        if (isNullOrUndefined(shapeAnnotation.State) || isNullOrUndefined(shapeAnnotation.StateModel))
        {
            shapeAnnotation.State = 'Unmarked';
            shapeAnnotation.StateModel = 'None';
        }
        shapeAnnotation.Comments = new Array<PopupAnnotationBase>();
        if (!isNullOrUndefined(polyLineAnnot.comments)) {
            for (let i: number = 0; i < polyLineAnnot.comments.count; i++) {
                const childComment: PopupAnnotationBase = this.loadPopupAnnotation(polyLineAnnot.comments.at(i), height, width,
                                                                                   pageRotation, null, i);
                shapeAnnotation.Comments.push(childComment);
                this.addChildComments(childComment, shapeAnnotation.Comments);
            }
        }
        shapeAnnotation.Bounds = this.getBounds(polyLineAnnot.bounds, height, width, pageRotation);
        if (!isNullOrUndefined(polyLineAnnot._dictionary.get('Vertices'))){
            shapeAnnotation.VertexPoints = this.getVertexPoints(polyLineAnnot._dictionary.get('Vertices'), width, height, pageRotation, polyLineAnnot._page);
        }
        shapeAnnotation.StrokeColor = 'rgba(' + polyLineAnnot.color.r + ',' + polyLineAnnot.color.g + ',' + polyLineAnnot.color.b + ',' + this.getTransparentValue(polyLineAnnot.color) + ')';
        let fillOpacity: number = this.getTransparentValue(polyLineAnnot.color);
        if (polyLineAnnot._dictionary.has('FillOpacity') && !isNullOrUndefined(polyLineAnnot._dictionary.get('FillOpacity'))) {
            fillOpacity = parseInt(polyLineAnnot._dictionary.get('FillOpacity').toString(), 10);
        }
        fillOpacity = polyLineAnnot.innerColor ? fillOpacity : 0;
        polyLineAnnot.innerColor = polyLineAnnot.innerColor ? polyLineAnnot.innerColor : {r: 255, g: 255, b: 255};
        //A polyline created through the viewer is stroke-only, so any inner colour carried by
        //the PDF is not projected onto its runtime model.
        shapeAnnotation.FillColor = 'rgba(' + polyLineAnnot.innerColor.r + ',' + polyLineAnnot.innerColor.g + ',' + polyLineAnnot.innerColor.b + ',' + fillOpacity + ')';
        shapeAnnotation.LineHeadStart = this.getLineEndingStyleString(polyLineAnnot.beginLineStyle);
        shapeAnnotation.LineHeadEnd = this.getLineEndingStyleString(polyLineAnnot.endLineStyle);
        shapeAnnotation.EnableShapeLabel = false;
        if (shapeFreeText != null){
            shapeAnnotation.ShapeLabelName = shapeFreeText.name;
            shapeAnnotation.EnableShapeLabel = true;
            shapeAnnotation.LabelContent = shapeFreeText.text;
            shapeAnnotation.LabelFillColor = 'rgba(' + shapeFreeText.color.r + ',' + shapeFreeText.color.g + ',' + shapeFreeText.color.b + ',' + this.getTransparentValue(shapeFreeText.color) + ')';
            shapeAnnotation.FontColor = 'rgba(' + shapeFreeText.textMarkUpColor.r + ',' + shapeFreeText.textMarkUpColor.g + ',' + shapeFreeText.textMarkUpColor.b + ',' + this.getTransparentValue(shapeFreeText.textMarkUpColor) + ')';
            shapeAnnotation.LabelBorderColor = 'rgba(' + shapeFreeText.borderColor.r + ',' + shapeFreeText.borderColor.g + ',' + shapeFreeText.borderColor.b + ',' + this.getTransparentValue(shapeFreeText.borderColor) + ')';
            const modifiedFontSize: number = this.convertPointToPixel(shapeFreeText.font.size);
            shapeAnnotation.FontSize = modifiedFontSize;
        }
        if (!isNullOrUndefined(polyLineAnnot._borderEffect)){
            if (polyLineAnnot._borderEffect.style === PdfBorderEffectStyle.cloudy){
                shapeAnnotation.IsCloudShape = true;
                shapeAnnotation.CloudIntensity = polyLineAnnot._borderEffect.intensity;
            }
            else{
                shapeAnnotation.IsCloudShape = false;
                shapeAnnotation.CloudIntensity = 0;
            }
        }
        else{
            shapeAnnotation.IsCloudShape = false;
            shapeAnnotation.CloudIntensity = 0;
        }
        if (polyLineAnnot._dictionary.has('RD') && !isNullOrUndefined(polyLineAnnot._dictionary.get('RD'))){
            shapeAnnotation.RectangleDifference = polyLineAnnot._dictionary.get('RD');
        }
        else{
            shapeAnnotation.RectangleDifference = new Array<string>();
        }
        if (polyLineAnnot._dictionary.has('OC') && !isNullOrUndefined(polyLineAnnot.layer)) {
            shapeAnnotation.Layer = polyLineAnnot.layer._layerId;
        }
        this.updateIsLockProperty(shapeAnnotation, polyLineAnnot);
        if (polyLineAnnot._dictionary.has('CustomData') && !isNullOrUndefined(polyLineAnnot._dictionary.get('CustomData')))
        {
            const customData: string = polyLineAnnot._dictionary.get('CustomData');
            if (customData != null)
            {
                shapeAnnotation.ExistingCustomData = customData;
            }
        }
        if (polyLineAnnot._dictionary.has('AllowedInteractions')) {
            const allowedInteractions: string[] = polyLineAnnot.getValues('AllowedInteractions');
            const text: string = allowedInteractions[0];
            shapeAnnotation.AllowedInteractions = JSON.parse(text);
        } else if (polyLineAnnot._dictionary.has('allowedinteractions')) {
            const allowedInteractions: string[] = polyLineAnnot.getValues('allowedinteractions');
            const text: string = allowedInteractions[0];
            shapeAnnotation.AllowedInteractions = JSON.parse(text);
        }
        if (shapeAnnotation.IsLocked && this.pdfViewer.annotationSettings.allowedInteractions) {
            shapeAnnotation.AllowedInteractions = this.updateAllowedInteractionsWithSettings(shapeAnnotation, polyLineAnnot);
        }
        if ((polyLineAnnot._dictionary.has('AnnotationSelectorSettings') || polyLineAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(polyLineAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(polyLineAnnot._dictionary.get('annotationselectorsettings'))))) {
            const AnnotationSelectorSettings: string = polyLineAnnot._dictionary.get('AnnotationSelectorSettings') ? polyLineAnnot._dictionary.get('AnnotationSelectorSettings') : polyLineAnnot._dictionary.get('annotationselectorsettings');
            shapeAnnotation.AnnotationSelectorSettings = AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
        }
        if (polyLineAnnot._dictionary.has('IsPrint')) {
            shapeAnnotation.IsPrint = polyLineAnnot._dictionary.get('IsPrint');
        }
        shapeAnnotation.templateAppearanceId = (polyLineAnnot._dictionary.get('NM')) as string;
        const appearanceEntry: AppearanceCacheEntry | undefined =
            this.pdfViewer.annotationModule && (this.pdfViewer.annotationModule as Annotation).appearanceCache &&
            (this.pdfViewer.annotationModule as Annotation).appearanceCache[shapeAnnotation.templateAppearanceId];
        if (appearanceEntry && appearanceEntry.appearanceImage instanceof HTMLImageElement) {
            shapeAnnotation.hasPdfAppearance = true;
            shapeAnnotation.templateAppearanceImage = appearanceEntry.appearanceImage;

        }
        if (polyLineAnnot._dictionary.has('Measure')) {
            shapeAnnotation.FillColor = 'rgba(' + polyLineAnnot.innerColor.r + ',' + polyLineAnnot.innerColor.g + ',' + polyLineAnnot.innerColor.b + ',' + fillOpacity + ')';
            const measureShapeAnnotation: MeasureShapeAnnotationBase = new MeasureShapeAnnotationBase(shapeAnnotation);
            measureShapeAnnotation.Calibrate = this.getMeasureObject(polyLineAnnot as PdfAnnotation);
            if (polyLineAnnot._dictionary.has('IT')) {
                measureShapeAnnotation.Indent = polyLineAnnot._dictionary.get('IT').name;
            }
            else {
                measureShapeAnnotation.Indent = 'PolyLineDimension';
            }
            measureShapeAnnotation.AnnotationIndex = index;
            measureShapeAnnotation.Caption = false;
            measureShapeAnnotation.LeaderLength = this.convertPointToPixel(polyLineAnnot.lineExtension);
            measureShapeAnnotation.LeaderLineExtension = 0;
            measureShapeAnnotation.LeaderLineOffset = 0;
            measureShapeAnnotation.CaptionPosition = '';
            if (polyLineAnnot.flags === PdfAnnotationFlag.readOnly) {
                measureShapeAnnotation.IsCommentLock = true;
            }
            else {
                measureShapeAnnotation.IsCommentLock = false;
            }
            if (polyLineAnnot.flags === PdfAnnotationFlag.print) {
                measureShapeAnnotation.IsPrint = true;
            }
            if (polyLineAnnot._dictionary.has('CustomData') && !isNullOrUndefined(polyLineAnnot._dictionary.get('CustomData'))) {
                const customData: string = polyLineAnnot._dictionary.get('CustomData');
                if (customData != null) {
                    measureShapeAnnotation.ExistingCustomData = customData;
                }
            }
            if ((polyLineAnnot._dictionary.has('AnnotationSelectorSettings') || polyLineAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(polyLineAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(polyLineAnnot._dictionary.get('annotationselectorsettings'))))) {
                const AnnotationSelectorSettings: string = polyLineAnnot._dictionary.get('AnnotationSelectorSettings') ? polyLineAnnot._dictionary.get('AnnotationSelectorSettings') : polyLineAnnot._dictionary.get('annotationselectorsettings');
                measureShapeAnnotation.AnnotationSelectorSettings =
                    AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
            }
            if (polyLineAnnot._dictionary.has('IsPrint')) {
                measureShapeAnnotation.IsPrint = polyLineAnnot._dictionary.get('IsPrint');
            }
            if (polyLineAnnot._dictionary.has('OC') && !isNullOrUndefined(polyLineAnnot.layer)) {
                measureShapeAnnotation.Layer = polyLineAnnot.layer._layerId;
            }
            return measureShapeAnnotation;
        }
        else {
            return shapeAnnotation;
        }
    }

    /**
     * @private
     * @param {PdfRubberStampAnnotation} annotation - annotation
     * @param {number} pageNumber - pageNumber
     * @param {index} index - index
     * @returns {void}
     */
    public loadSignatureImage(annotation: PdfRubberStampAnnotation, pageNumber: number, index: number): SignatureAnnotationBase {
        const stampAnnotation: PdfRubberStampAnnotation = annotation as PdfRubberStampAnnotation;
        const formsFields: SignatureAnnotationBase = new SignatureAnnotationBase();
        formsFields.SignatureName = stampAnnotation.name;
        formsFields.AnnotationIndex = index;
        let dictionary: _PdfDictionary = annotation._dictionary.get('AP');
        if (dictionary === null) {
            const pdfReference: { Object?: _PdfDictionary; } = annotation._dictionary.get('AP');
            if (pdfReference !== null && pdfReference.Object !== null) {
                dictionary = pdfReference.Object;
            }
        }
        if (dictionary !== null && dictionary.has('N') ){
            this.m_renderer.findStampImage(annotation);
        }
        formsFields.Bounds = new Rect(stampAnnotation.bounds.x, stampAnnotation.bounds.y, stampAnnotation.bounds.width,
                                      stampAnnotation.bounds.height);
        formsFields.PathData = this.m_renderer.imageData;
        formsFields.AnnotationType = 'SignatureImage';
        formsFields.PageNumber = pageNumber;
        formsFields.Opacity = stampAnnotation.opacity;
        formsFields.StrokeColor = 'rgba(' + stampAnnotation.color.r + ',' + stampAnnotation.color.g + ',' + stampAnnotation.color.b + ',' + this.getTransparentValue(stampAnnotation.color) + ')';
        return formsFields;
    }

    private getMeasureObject(annotation: PdfAnnotation): Measure {
        const measureObject : Measure = new Measure();
        let measureDictionary : _PdfDictionary;
        if (annotation._dictionary.has('Measure')) {
            measureDictionary = annotation._dictionary.get('Measure');
        }
        if (measureDictionary.has('R')) {
            measureObject.Ratio = measureDictionary.get('R');
        }
        else{
            return null;
        }
        let xList: NumberFormat[];
        if (measureDictionary.has('X')) {
            xList = this.getMeasureValues(measureDictionary.getArray('X'));
        }
        measureObject.X = xList;
        let distanceList: NumberFormat[];
        if (measureDictionary.has('D')) {
            distanceList = this.getMeasureValues(measureDictionary.getArray('D'));
        }
        measureObject.Distance = distanceList;
        let areaList: NumberFormat[];
        if (measureDictionary.has('A')) {
            areaList = this.getMeasureValues(measureDictionary.getArray('A'));
        }
        measureObject.Area = areaList;
        let angleList: NumberFormat[];
        if (measureDictionary.has('T')) {
            angleList = this.getMeasureValues(measureDictionary.getArray('T'));
        }
        measureObject.Angle = angleList;
        let volumeList: NumberFormat[];
        if (measureDictionary.has('V')) {
            volumeList = this.getMeasureValues(measureDictionary.getArray('V'));
        }
        measureObject.Volume = volumeList;
        if (!isNullOrUndefined(measureDictionary) && measureDictionary.has('TargetUnitConversion')) {
            measureObject.TargetUnitConversion = measureDictionary.get('TargetUnitConversion').FloatValue;
        }
        else {
            measureObject.TargetUnitConversion = 0;
        }
        return measureObject;
    }

    private getMeasureValues(arrayValues: _PdfDictionary[]): NumberFormat[] {
        const measureValuesArray: NumberFormat[] = new Array<NumberFormat>();
        if (!isNullOrUndefined(arrayValues)) {
            for (let index: number = 0; index < arrayValues.length; index++) {
                const measureFormat: _PdfDictionary = arrayValues[parseInt(index.toString(), 10)];
                const measureValue: NumberFormat = new NumberFormat();
                if (!isNullOrUndefined(measureFormat)) {
                    if (measureFormat.has('D') && !isNullOrUndefined(measureFormat.get('D'))) {
                        measureValue.Denominator = measureFormat.get('D');
                    }
                    if (measureFormat.has('C') && !isNullOrUndefined(measureFormat.get('C'))) {
                        measureValue.ConversionFactor = measureFormat.get('C');
                    }
                    if (measureFormat.has('F') && !isNullOrUndefined(measureFormat.get('F'))) {
                        const fObject: _PdfName = measureFormat.get('F');
                        if (typeof fObject === 'object' && !isNullOrUndefined(fObject.name)) {
                            measureValue.FractionalType = fObject.name;
                        }
                    }
                    else {
                        measureValue.FractionalType = 'D';
                    }
                    if (measureFormat.has('FD') && !isNullOrUndefined(measureFormat.get('FD'))) {
                        measureValue.FormatDenominator = measureFormat.get('FD');
                    }
                    if (measureFormat.has('U') && !isNullOrUndefined(measureFormat.get('U'))) {
                        measureValue.Unit = measureFormat.get('U');
                    }
                }
                measureValuesArray.push(measureValue);
            }
        }
        return measureValuesArray;
    }

    private getVertexPoints(vertices: number[], pageWidth: number, pageHeight: number, pageRotation: number, page: PdfPage): AnnotPoint[] {
        const vertexPoints: AnnotPoint[] = [];
        const cropBox: number[] = this.getBothCropBoxValue(page);
        let cropBoxX: number = 0;
        let cropBoxY: number = 0;
        if (!(cropBox[0] === 0 && (page as PdfPage).cropBox[2] === page.size.width && cropBox[1] === page.size.height)) {
            cropBoxX = cropBox[0];
            cropBoxY = cropBox[1];
        }
        if (pageRotation === 0) {
            for (let i: number = 0; i < vertices.length; i++) {
                const point: AnnotPoint = { X: this.convertPointToPixel(vertices[parseInt(i.toString(), 10)]) -
                    this.convertPointToPixel(cropBoxX), Y: (pageHeight - this.convertPointToPixel(vertices[i + 1])) +
                    this.convertPointToPixel(cropBoxY) };
                i = i + 1;
                vertexPoints.push(point);
            }
        } else if (pageRotation === 1){
            for (let i: number = 0; i < vertices.length; i ++) {
                const point: AnnotPoint = { X: this.convertPointToPixel(vertices[i + 1]),
                    Y: this.convertPointToPixel(vertices[parseInt(i.toString(), 10)]) };
                i = i + 1;
                vertexPoints.push(point);
            }
        } else if (pageRotation === 2){
            for (let i: number = 0; i < vertices.length; i ++) {
                const point: AnnotPoint = { X: pageWidth - this.convertPointToPixel(vertices[parseInt(i.toString(), 10)]),
                    Y: this.convertPointToPixel(vertices[i + 1]) };
                i = i + 1;
                vertexPoints.push(point);
            }
        } else if (pageRotation === 3){
            for (let i: number = 0; i < vertices.length; i ++) {
                const point: AnnotPoint = { X: pageWidth - this.convertPointToPixel(vertices[i + 1]),
                    Y: pageHeight - this.convertPointToPixel(vertices[parseInt(i.toString(), 10)]) };
                i = i + 1;
                vertexPoints.push(point);
            }
        }
        return vertexPoints;
    }

    private getLineIndentString(lineIntent: PdfLineIntent): string {
        switch (lineIntent) {
        case PdfLineIntent.lineArrow:
            return 'LineArrow';
        case PdfLineIntent.lineDimension:
            return 'LineDimension';
        }
    }

    private getCaptionTypeString(captionType: PdfLineCaptionType): string {
        switch (captionType) {
        case PdfLineCaptionType.inline:
            return 'Inline';
        case PdfLineCaptionType.top:
            return 'Top';
        }
    }

    private getLineEndingStyleString(lineEndingStyle: PdfLineEndingStyle): string {
        switch (lineEndingStyle) {
        case PdfLineEndingStyle.none:
            return 'None';
        case PdfLineEndingStyle.butt:
            return 'Butt';
        case PdfLineEndingStyle.circle:
            return 'Circle';
        case PdfLineEndingStyle.closedArrow:
            return 'ClosedArrow';
        case PdfLineEndingStyle.diamond:
            return 'Diamond';
        case PdfLineEndingStyle.openArrow:
            return 'OpenArrow';
        case PdfLineEndingStyle.rClosedArrow:
            return 'RClosedArrow';
        case PdfLineEndingStyle.rOpenArrow:
            return 'ROpenArrow';
        case PdfLineEndingStyle.slash:
            return 'Slash';
        case PdfLineEndingStyle.square:
            return 'Square';
        }
    }

    private getBorderStylesString(borderStyle: PdfBorderStyle): string {
        switch (borderStyle) {
        case PdfBorderStyle.solid:
            return 'Solid';
        case PdfBorderStyle.dashed:
            return 'Dashed';
        case PdfBorderStyle.beveled:
            return 'Beveled';
        case PdfBorderStyle.inset:
            return 'Inset';
        case PdfBorderStyle.underline:
            return 'Underline';
        case PdfBorderStyle.dot:
            return 'Dot';
        default:
            return 'None';
        }
    }

    private getBorderStyle(borderStyle: string): PdfBorderStyle {
        let style: PdfBorderStyle = PdfBorderStyle.solid;
        switch (borderStyle) {
        case 'Solid':
            style = PdfBorderStyle.solid;
            break;
        case 'Dashed':
            style = PdfBorderStyle.dashed;
            break;
        case 'Beveled':
            style = PdfBorderStyle.beveled;
            break;
        case 'Inset':
            style = PdfBorderStyle.inset;
            break;
        case 'Underline':
            style = PdfBorderStyle.underline;
            break;
        case 'Dot':
            style = PdfBorderStyle.dot;
            break;
        }
        return style;
    }

    private getRotateAngleString(angle: PdfRotationAngle): string {
        switch (angle) {
        case PdfRotationAngle.angle0:
            return 'RotateAngle0';
        case PdfRotationAngle.angle90:
            return 'RotateAngle90';
        case PdfRotationAngle.angle180:
            return 'RotateAngle180';
        case PdfRotationAngle.angle270:
            return 'RotateAngle270';
        default:
            return 'RotateAngle0';
        }
    }

    private getValidNoteContent(note: string): string {
        if (isNullOrUndefined(note) || note === '' || note === ' ') {
            return '';
        }
        return note;
    }

    private getBounds(bounds: { x: number; y: number; width: number; height: number }, pageHeight: number,
                      pageWidth: number, pageRotation: number): AnnotBounds {
        let bound: AnnotBounds;
        if (pageRotation === 0) {
            bound = new AnnotBounds(this.convertPointToPixel(bounds.x), this.convertPointToPixel(bounds.y),
                                    this.convertPointToPixel(bounds.width), this.convertPointToPixel(bounds.height));
        }
        else if (pageRotation === 1) {
            bound = new AnnotBounds(pageWidth - this.convertPointToPixel(bounds.y) - this.convertPointToPixel(bounds.height),
                                    this.convertPointToPixel(bounds.x), this.convertPointToPixel(bounds.height),
                                    this.convertPointToPixel(bounds.width));
        }
        else if (pageRotation === 2) {
            bound = new AnnotBounds(pageWidth - this.convertPointToPixel(bounds.x) - this.convertPointToPixel(bounds.width),
                                    pageHeight - this.convertPointToPixel(bounds.y) - this.convertPointToPixel(bounds.height),
                                    this.convertPointToPixel(bounds.width), this.convertPointToPixel(bounds.height));
        }
        else if (pageRotation === 3) {
            bound = new AnnotBounds(this.convertPointToPixel(bounds.y), pageHeight - this.convertPointToPixel(bounds.x) -
            this.convertPointToPixel(bounds.width), this.convertPointToPixel(bounds.height), this.convertPointToPixel(bounds.width));
        }
        return bound;
    }

    private getLocation(location: IPoint, pageHeight: number, pageWidth: number, pageRotation: number
    ): IPointBase {
        let point: IPointBase;

        if (pageRotation === 0) {
            point = {
                X: this.convertPointToPixel(location.x),
                Y: this.convertPointToPixel(location.y)
            };
        }
        else if (pageRotation === 1) {
            point = {
                X: this.convertPointToPixel(location.y),
                Y: this.convertPointToPixel(location.x)
            };
        }
        else if (pageRotation === 2) {
            point = {
                X: pageWidth - this.convertPointToPixel(location.x),
                Y: this.convertPointToPixel(location.y)
            };
        }
        else {
            point = {
                X: this.convertPointToPixel(location.y),
                Y: pageHeight - this.convertPointToPixel(location.x)
            };
        }

        return point;
    }
    /**
     * @private
     * @param {PdfPopupAnnotation} popupAnnot - popupAnnot
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {index} index - index
     * @param {commentsIndex} commentsIndex - commentsIndex
     * @param {isStickyNote} isStickyNote - check for sticky note
     * @returns {void}
     */
    public loadPopupAnnotation(popupAnnot: PdfPopupAnnotation, height: number, width: number, pageRotation: number,
                               index: number, commentsIndex: number, isStickyNote?: boolean): PopupAnnotationBase {
        const popupAnnotation: PopupAnnotationBase = new PopupAnnotationBase();
        popupAnnotation.Author = popupAnnot.author;
        popupAnnotation.Subject = popupAnnot.subject;
        popupAnnotation.AnnotationIndex = index;
        popupAnnotation.CommentsIndex = commentsIndex;
        if (popupAnnot._dictionary.has('Subtype') && !isNullOrUndefined(popupAnnot._dictionary.get('Subtype')) && !isNullOrUndefined(popupAnnot._dictionary.get('Subtype').name)) {
            popupAnnotation.SubType = popupAnnot._dictionary.get('Subtype').name.toString();
        }
        if (popupAnnot._dictionary.has('Type') && !isNullOrUndefined(popupAnnot._dictionary.get('Type')) && !isNullOrUndefined(popupAnnot._dictionary.get('Type').name)) {
            popupAnnotation.Type = popupAnnot._dictionary.get('Type').name.toString();
        }
        if (popupAnnot._dictionary.has('IRT') && !isNullOrUndefined(popupAnnot._dictionary.get('IRT'))) {
            const reference: { Reference?: _PdfReference; } = popupAnnot._dictionary.get('IRT');
            if (reference != null) {
                popupAnnotation.Reference = reference.Reference;
            }
        }
        popupAnnotation.AnnotName = popupAnnot.name;
        this.ensureUniqueAnnotName(popupAnnotation);
        if (!isNullOrUndefined(popupAnnot.modifiedDate)) {
            popupAnnotation.ModifiedDate = this.formatDate(popupAnnot.modifiedDate);
        }
        else {
            popupAnnotation.ModifiedDate = this.formatDate(new Date());
        }
        popupAnnotation.Note = this.getValidNoteContent(popupAnnot.text);
        popupAnnotation.AnnotType = 'sticky';
        this.updateIsLockProperty(popupAnnotation, popupAnnot);
        popupAnnotation.Icon = this.getPopupIconString(popupAnnot.icon);
        popupAnnotation.State = this.getStateString(popupAnnot.state);
        popupAnnotation.StateModel = this.getStateModelString(popupAnnot.stateModel);
        popupAnnotation.Size = new SizeBase(popupAnnot.bounds.width, popupAnnot.bounds.height);
        popupAnnot.color = popupAnnot.color ? popupAnnot.color : {r: 0, g: 0, b: 0};
        popupAnnotation.Color = new AnnotColor(popupAnnot.color.r, popupAnnot.color.g, popupAnnot.color.b);
        popupAnnotation.Opacity = popupAnnot.opacity;
        popupAnnotation.StrokeColor = 'rgba(' + popupAnnotation.Color.R + ',' + popupAnnotation.Color.G + ',' + popupAnnotation.Color.B + ',' + 1 + ')';
        popupAnnotation.Bounds = this.getBounds(popupAnnot.bounds, height, width, pageRotation);
        for (let i: number = 0; i < popupAnnot.reviewHistory.count; i++) {
            popupAnnotation.State = this.getStateString(popupAnnot.reviewHistory.at(parseInt(i.toString(), 10)).state);
            popupAnnotation.StateModel = this.getStateModelString(popupAnnot.reviewHistory.at(parseInt(i.toString(), 10)).stateModel);
        }
        if (isNullOrUndefined(popupAnnotation.State) || popupAnnotation.State === 'None' || isNullOrUndefined(popupAnnotation.StateModel)) {
            popupAnnotation.State = 'Unmarked';
            popupAnnotation.StateModel = 'None';
        }
        popupAnnotation.Comments = new Array<PopupAnnotationBase>();
        if (popupAnnot._dictionary.has('CustomData') && !isNullOrUndefined(popupAnnot._dictionary.get('CustomData'))) {
            const customData: string = popupAnnot._dictionary.get('CustomData');
            if (customData != null) {
                popupAnnotation.ExistingCustomData = customData;
            }
        }
        for (let i: number = 0; i < popupAnnot.comments.count; i++) {
            const childComment: PopupAnnotationBase = this.loadPopupAnnotation(popupAnnot.comments.at(i), height, width,
                                                                               pageRotation, null, i);
            popupAnnotation.Comments.push(childComment);
            if (isStickyNote) {
                this.addChildComments(childComment, popupAnnotation.Comments);
            }
        }
        popupAnnotation.templateAppearanceId = (popupAnnot._dictionary.get('NM')) as string;
        const appearanceEntry: AppearanceCacheEntry | undefined =
            this.pdfViewer.annotationModule && (this.pdfViewer.annotationModule as Annotation).appearanceCache &&
            (this.pdfViewer.annotationModule as Annotation).appearanceCache[popupAnnotation.templateAppearanceId];
        if (appearanceEntry && appearanceEntry.appearanceImage instanceof HTMLImageElement) {
            popupAnnotation.hasPdfAppearance = true;
            popupAnnotation.templateAppearanceImage = appearanceEntry.appearanceImage;
        }
        if (popupAnnot._dictionary.has('OC') && !isNullOrUndefined(popupAnnot.layer)) {
            popupAnnotation.Layer = popupAnnot.layer._layerId;
        }
        return popupAnnotation;
    }

    /**
     * @private
     * @param {PopupAnnotationBase} comment - parent comment
     * @param { PopupAnnotationBase[]} comments - nested comments
     * @returns {void}
     */
    public addChildComments(comment: PopupAnnotationBase, comments: PopupAnnotationBase[]): void {
        for (let i: number = 0; i < comment.Comments.length; i++) {
            comments.push(comment.Comments[parseInt(i.toString(), 10)]);
            this.addChildComments(comment.Comments[parseInt(i.toString(), 10)], comments);
        }
    }

    /**
     * @param {PdfFreeTextAnnotation} freeTextAnnot - freeTextAnnot
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {PdfPage} page - page
     * @param {index} index - index
     * @private
     * @returns {void}
     */
    public loadFreeTextAnnotation(freeTextAnnot: PdfFreeTextAnnotation, height: number, width: number,
                                  pageRotation: number, page: PdfPage, index: number): FreeTextAnnotationBase {
        const freeTextAnnotation: FreeTextAnnotationBase = new FreeTextAnnotationBase();
        freeTextAnnotation.AnnotationIntent = this.getAnnotationIntentString(freeTextAnnot.annotationIntent); // returns wrong value
        freeTextAnnotation.AnnotationFlags = this.getAnnotationFlagsString(freeTextAnnot.flags);
        freeTextAnnotation.Author = freeTextAnnot.author;
        freeTextAnnotation.AnnotationIndex = index;
        freeTextAnnotation.AnnotName = freeTextAnnot.name;
        this.ensureUniqueAnnotName(freeTextAnnotation);
        if (isNullOrUndefined(freeTextAnnotation.AnnotName) || freeTextAnnotation.AnnotName === ''){
            freeTextAnnotation.AnnotName = Math.abs(Math.random()).toString(36).substring(2);
        }
        freeTextAnnotation.AnnotType = 'Text Box';
        freeTextAnnotation.FreeTextAnnotationType = 'Text Box';
        if (freeTextAnnot.borderColor) {
            freeTextAnnotation.BorderColor = new AnnotColor(freeTextAnnot.borderColor.r, freeTextAnnot.borderColor.g,
                                                            freeTextAnnot.borderColor.b);
        }
        else {
            freeTextAnnotation.BorderColor = new AnnotColor(255, 255, 255);
        }
        if (!isNullOrUndefined(freeTextAnnot._dictionary.get('CL')) && this.isFreeTextCallout(freeTextAnnot)) {
            freeTextAnnotation.CalloutLines = this.getVertexPoints(freeTextAnnot._dictionary.get('CL'), width, height, pageRotation, freeTextAnnot._page);
        }
        freeTextAnnotation.LineEndingStyle = this.getLineEndingStyleString(freeTextAnnot.lineEndingStyle);
        const backgroundColor: PdfColor = freeTextAnnot.color ? freeTextAnnot.color : {r: 0, g: 0, b: 0};
        if (isNullOrUndefined(freeTextAnnot.color)) {
            freeTextAnnotation.IsTransparentSet = true;
        }
        freeTextAnnotation.Color = new AnnotColor(backgroundColor.r, backgroundColor.g, backgroundColor.b);
        freeTextAnnotation.Flatten = freeTextAnnot.flatten;
        freeTextAnnotation.FlattenPopups = !isNullOrUndefined(freeTextAnnot.flattenPopups) ? freeTextAnnot.flattenPopups : false; // returns undefined
        if ((freeTextAnnot.font as PdfStandardFont)._fontFamily === 2) {
            freeTextAnnotation.FontFamily = this.getFontFamilyString((freeTextAnnot.font as PdfStandardFont)._fontFamily);
        } else {
            freeTextAnnotation.FontFamily = freeTextAnnot._obtainFontDetails().name;
        }
        freeTextAnnotation.FontSize = this.convertPointToPixel(freeTextAnnot.font.size);
        freeTextAnnotation.Font = new FontBase(freeTextAnnot.font, freeTextAnnotation.FontFamily); // need to be checked
        freeTextAnnotation.Thickness = freeTextAnnot.border.width;
        freeTextAnnotation.BorderStyle = this.getBorderStylesString(freeTextAnnot.border.style);
        freeTextAnnotation.BorderDashArray = freeTextAnnot.border.dash ? freeTextAnnot.border.dash : [];
        if (freeTextAnnot.borderColor) {
            freeTextAnnotation.StrokeColor = 'rgba(' + freeTextAnnot.borderColor.r + ',' + freeTextAnnot.borderColor.g + ',' + freeTextAnnot.borderColor.b + ',' + this.getTransparentValue(freeTextAnnot.borderColor) + ')';
        }
        else {
            freeTextAnnotation.StrokeColor = 'rgba(255, 255, 255, 1)';
        }
        let fillOpacity: number;
        if (freeTextAnnot._dictionary.has('FillOpacity') && !isNullOrUndefined(freeTextAnnot._dictionary.get('FillOpacity'))) {
            fillOpacity = parseInt(freeTextAnnot._dictionary.get('FillOpacity').toString(), 10);
        }
        fillOpacity = freeTextAnnot.color ? (!isNullOrUndefined(fillOpacity) ? fillOpacity : 1) : 0;
        freeTextAnnotation.FillColor = 'rgba(' + backgroundColor.r + ',' + backgroundColor.g + ',' + backgroundColor.b + ',' + fillOpacity + ')';
        freeTextAnnotation.Layer = freeTextAnnot._dictionary.has('Layer') ? freeTextAnnot._dictionary.get('Layer') : null;
        // freeTextAnnotation.Location = freeTextAnnot._dictionary.has('Location') ? freeTextAnnot._dictionary.get('Location') : JSON.stringify({X: freeTextAnnot.bounds.x ,Y: freeTextAnnot.bounds.y});
        freeTextAnnotation.Location = freeTextAnnot._dictionary.has('Location') ? freeTextAnnot._dictionary.get('Location') : '{X=' + freeTextAnnot.bounds.x + ',Y=' + freeTextAnnot.bounds.y + '}';
        freeTextAnnotation.MarkupText = freeTextAnnot.text;
        if (!isNullOrUndefined(freeTextAnnot.modifiedDate)) {
            freeTextAnnotation.ModifiedDate = this.formatDate(freeTextAnnot.modifiedDate);
        }
        else {
            freeTextAnnotation.ModifiedDate = this.formatDate(new Date());
        }
        freeTextAnnotation.Name = 'freeText';
        freeTextAnnotation.Opacity = freeTextAnnot.opacity;
        if (freeTextAnnot._dictionary.has('Rotation') && !isNullOrUndefined(freeTextAnnot._dictionary.get('Rotation'))){
            freeTextAnnotation.Rotate = parseInt(freeTextAnnot._dictionary.get('Rotation'), 10);
        }
        if (freeTextAnnot._dictionary.has('Rotate') && !isNullOrUndefined(freeTextAnnot._dictionary.get('Rotate'))){
            freeTextAnnotation.Rotate = parseInt(freeTextAnnot._dictionary.get('Rotate'), 10);
        }
        if (!isNullOrUndefined(freeTextAnnot.subject)){
            freeTextAnnotation.Subject = freeTextAnnot.subject;
        }
        else{
            freeTextAnnotation.Subject = 'Text Box';
        }
        freeTextAnnotation.Text = freeTextAnnot.text;
        freeTextAnnotation.MarkupText = freeTextAnnot.text;
        freeTextAnnotation.TextAlign = this.getTextAlignmentString(freeTextAnnot.textAlignment);
        if (isNullOrUndefined(freeTextAnnotation.State) || freeTextAnnotation.State === 'None' || isNullOrUndefined(freeTextAnnotation.StateModel)) {
            freeTextAnnotation.State = 'Unmarked';
            freeTextAnnotation.StateModel = 'None';
        }
        freeTextAnnotation.FontColor = !isNullOrUndefined(freeTextAnnot.textMarkUpColor) ? 'rgba(' + freeTextAnnot.textMarkUpColor.r + ',' + freeTextAnnot.textMarkUpColor.g + ',' + freeTextAnnot.textMarkUpColor.b + ',' + this.getTransparentValue(freeTextAnnot.textMarkUpColor) + ')' : 'rgba(0, 0, 0, 1)';
        for (let i: number = 0; i < freeTextAnnot.reviewHistory.count; i++) {
            freeTextAnnotation.State = this.getStateString(freeTextAnnot.reviewHistory.at(parseInt(i.toString(), 10)).state);
            freeTextAnnotation.StateModel = this.getStateModelString(freeTextAnnot.reviewHistory.at(parseInt(i.toString(), 10)).stateModel);
        }
        freeTextAnnotation.Comments = new Array<PopupAnnotationBase>();
        for (let i: number = 0; i < freeTextAnnot.comments.count; i++) {
            const childComment: PopupAnnotationBase = this.loadPopupAnnotation(freeTextAnnot.comments.at(i), height, width,
                                                                               pageRotation, null, i);
            freeTextAnnotation.Comments.push(childComment);
            this.addChildComments(childComment, freeTextAnnotation.Comments);
        }
        const actualBounds: Rectangle = !isNullOrUndefined(freeTextAnnotation.CalloutLines) ?
            freeTextAnnot._textBoxBounds : freeTextAnnot.bounds;
        freeTextAnnotation.Bounds = this.getBounds(actualBounds, height, width, pageRotation);
        if (freeTextAnnotation.Bounds.Y < 0){
            const cropRect: Rectangle = {x: actualBounds.x, y: page.cropBox[1] + actualBounds.y,
                width: actualBounds.width, height: actualBounds.height};
            freeTextAnnotation.Bounds = this.getBounds(cropRect, height, width, pageRotation);
        }
        if (!isNullOrUndefined(freeTextAnnot.borderEffect)) {
            if (freeTextAnnot.borderEffect.style === PdfBorderEffectStyle.cloudy) {
                freeTextAnnotation.IsCloudShape = true;
                freeTextAnnotation.CloudIntensity = freeTextAnnot.borderEffect.intensity;
                freeTextAnnotation.BorderStyle = 'Cloud';
            }
            else {
                freeTextAnnotation.IsCloudShape = false;
                freeTextAnnotation.CloudIntensity = 0;
            }
        }
        else {
            freeTextAnnotation.IsCloudShape = false;
            freeTextAnnotation.CloudIntensity = 0;
        }
        freeTextAnnotation.PageRotation = pageRotation;
        this.updateIsLockProperty(freeTextAnnotation, freeTextAnnot);
        if (freeTextAnnot._dictionary.has('CustomData') && !isNullOrUndefined(freeTextAnnot._dictionary.get('CustomData'))) {
            const customData: string = freeTextAnnot._dictionary.get('CustomData');
            if (customData != null) {
                freeTextAnnotation.ExistingCustomData = customData;
            }
        }
        if (freeTextAnnot._dictionary.has('OC') && !isNullOrUndefined(freeTextAnnot.layer)) {
            freeTextAnnotation.Layer = freeTextAnnot.layer._layerId;
        }
        if (freeTextAnnot._dictionary.has('AllowedInteractions')) {
            const allowedInteractions: string[] = freeTextAnnot.getValues('AllowedInteractions');
            const text: string = allowedInteractions[0];
            freeTextAnnotation.AllowedInteractions = JSON.parse(text);
        } else if (freeTextAnnot._dictionary.has('allowedinteractions')) {
            const allowedInteractions: string[] = freeTextAnnot.getValues('allowedinteractions');
            const text: string = allowedInteractions[0];
            freeTextAnnotation.AllowedInteractions = JSON.parse(text);
        }
        if (freeTextAnnotation.IsLocked && this.pdfViewer.annotationSettings.allowedInteractions) {
            freeTextAnnotation.AllowedInteractions = this.updateAllowedInteractionsWithSettings(freeTextAnnotation, freeTextAnnot);
        }
        if ((freeTextAnnot._dictionary.has('AnnotationSelectorSettings') || freeTextAnnot._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(freeTextAnnot._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(freeTextAnnot._dictionary.get('annotationselectorsettings'))))) {
            const AnnotationSelectorSettings: string = freeTextAnnot._dictionary.get('AnnotationSelectorSettings') ? freeTextAnnot._dictionary.get('AnnotationSelectorSettings') : freeTextAnnot._dictionary.get('annotationselectorsettings');
            freeTextAnnotation.AnnotationSelectorSettings = AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
        }
        if (freeTextAnnot._dictionary.has('IsPrint')) {
            freeTextAnnotation.IsPrint = freeTextAnnot._dictionary.get('IsPrint');
        }
        freeTextAnnotation.templateAppearanceId = (freeTextAnnot._dictionary.get('NM')) as string;
        const annotationIT: string = freeTextAnnot._dictionary.get('IT');
        if (!freeTextAnnotation.templateAppearanceId) {
            freeTextAnnotation.templateAppearanceId = Math.abs(index).toString(36);
        }
        const appearanceEntry: AppearanceCacheEntry | undefined =
            this.pdfViewer.annotationModule && (this.pdfViewer.annotationModule as Annotation).appearanceCache &&
            (this.pdfViewer.annotationModule as Annotation).appearanceCache[freeTextAnnotation.templateAppearanceId];
        if (appearanceEntry && appearanceEntry.appearanceImage instanceof HTMLImageElement) {
            freeTextAnnotation.hasPdfAppearance = true;
            freeTextAnnotation.templateAppearanceImage = appearanceEntry.appearanceImage;
        }
        return freeTextAnnotation;
    }

    private isFreeTextCallout(freeTextAnnot: PdfFreeTextAnnotation): boolean {
        if (!freeTextAnnot._dictionary.has('IT') || isNullOrUndefined(freeTextAnnot._dictionary.get('IT'))) {
            return false;
        }
        const itValue: IPdfNameValue = freeTextAnnot._dictionary.get('IT');
        const itString: string = (itValue && typeof itValue.name === 'string') ? itValue.name :
            (itValue && typeof itValue.toString === 'function') ? itValue.toString() : '';
        return itString === 'FreeTextCallout' || itString === '/FreeTextCallout';
    }

    private getTextAlignmentString(textAlignment: PdfTextAlignment): string {
        switch (textAlignment) {
        case PdfTextAlignment.left:
            return 'Left';
        case PdfTextAlignment.right:
            return 'Right';
        case PdfTextAlignment.center:
            return 'Center';
        case PdfTextAlignment.justify:
            return 'Justify';
        default:
            return 'Left';
        }
    }

    /**
     * @param {PdfFreeTextAnnotation} inkAnnot - inkAnnot
     * @param {number} pageNumber - pageNumber
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {number} index - index
     * @private
     * @returns {void}
     */
    public loadSignatureText(inkAnnot: PdfFreeTextAnnotation, pageNumber: number, height: number,
                             width: number, pageRotation: number, index: number): SignatureAnnotationBase {
        const formFields: SignatureAnnotationBase = new SignatureAnnotationBase();
        formFields.SignatureName = inkAnnot.name;
        formFields.Bounds = this.getBounds(inkAnnot.bounds, width, height, pageRotation);
        formFields.AnnotationType = 'SignatureText';
        formFields.AnnotationIndex = index;
        formFields.FontFamily = this.getFontFamilyString((inkAnnot.font as PdfStandardFont)._fontFamily);
        formFields.FontSize = this.convertPointToPixel(inkAnnot.font.size);
        formFields.PathData = inkAnnot.text;
        formFields.PageNumber = pageNumber;
        formFields.StrokeColor = 'rgba(' + inkAnnot.textMarkUpColor.r + ',' + inkAnnot.textMarkUpColor.g + ',' + inkAnnot.textMarkUpColor.b + ',' + this.getTransparentValue(inkAnnot.textMarkUpColor) + ')';
        formFields.Opacity = inkAnnot.opacity;
        formFields.Thickness = 1;
        return formFields;
    }

    private getFontFamilyString(fontFamily: PdfFontFamily): string {
        switch (fontFamily) {
        case PdfFontFamily.helvetica:
            return 'Helvetica';
        case PdfFontFamily.timesRoman:
            return 'Times New Roman';
        case PdfFontFamily.courier:
            return 'Courier';
        case PdfFontFamily.symbol:
            return 'Symbol';
        case PdfFontFamily.zapfDingbats:
            return 'ZapfDingbats';
        default:
            return 'Helvetica';
        }
    }

    private getAnnotationFlagsString(flags: PdfAnnotationFlag): string {
        switch (flags) {
        case PdfAnnotationFlag.default:
            return 'Default';
        case PdfAnnotationFlag.invisible:
            return 'Invisible';
        case PdfAnnotationFlag.hidden:
            return 'Hidden';
        case PdfAnnotationFlag.print:
            return 'Print';
        case PdfAnnotationFlag.noZoom:
            return 'NoZoom';
        case PdfAnnotationFlag.noRotate:
            return 'NoRotate';
        case PdfAnnotationFlag.noView:
            return 'NoView';
        case PdfAnnotationFlag.readOnly:
            return 'ReadOnly';
        case PdfAnnotationFlag.locked:
            return 'Locked';
        case PdfAnnotationFlag.toggleNoView:
            return 'ToggleNoView';
        default:
            return 'Default';
        }
    }

    private getAnnotationIntentString(annotationIntent: PdfAnnotationIntent): string {
        switch (annotationIntent) {
        case PdfAnnotationIntent.freeTextCallout:
            return 'FreeTextCallout';
        case PdfAnnotationIntent.freeTextTypeWriter:
            return 'FreeTextTypeWriter';
        case PdfAnnotationIntent.none:
            return 'None';
        }
    }

    private getStateString(state: PdfAnnotationState): string {
        switch (state) {
        case PdfAnnotationState.accepted:
            return 'Accepted';
        case PdfAnnotationState.rejected:
            return 'Rejected';
        case PdfAnnotationState.cancel:
            return 'Cancelled';
        case PdfAnnotationState.completed:
            return 'Completed';
        case PdfAnnotationState.none:
            return 'None';
        case PdfAnnotationState.unmarked:
            return 'Unmarked';
        case PdfAnnotationState.marked:
            return 'Marked';
        case PdfAnnotationState.unknown:
            return 'Unknown';
        default:
            return null;
        }
    }

    private getStateModelString(stateModel: PdfAnnotationStateModel): string {
        switch (stateModel) {
        case PdfAnnotationStateModel.review:
            return 'Review';
        case PdfAnnotationStateModel.marked:
            return 'Marked';
        case PdfAnnotationStateModel.none:
            return 'None';
        default:
            return 'None';
        }
    }

    private getPopupIconString(icon: PdfPopupIcon): string {
        switch (icon) {
        case PdfPopupIcon.comment:
            return 'Comment';
        case PdfPopupIcon.help:
            return 'Help';
        case PdfPopupIcon.insert:
            return 'Insert';
        case PdfPopupIcon.key:
            return 'Key';
        case PdfPopupIcon.newParagraph:
            return 'NewParagraph';
        case PdfPopupIcon.note:
            return 'Note';
        case PdfPopupIcon.paragraph:
            return 'Paragraph';
        default:
            return null;
        }
    }

    private formatDate(date: Date): string {

        const month: string = this.datePadding(date.getMonth() + 1); // Months are zero-based
        const day: string = this.datePadding(date.getDate());
        const year: number = date.getFullYear();
        const hours: string = this.datePadding(date.getHours());
        const minutes: string = this.datePadding(date.getMinutes());
        const seconds: string = this.datePadding(date.getSeconds());
        return `${month}/${day}/${year} ${hours}:${minutes}:${seconds}`;
    }

    // Pad the numbers with leading zeros if they are single digits
    private datePadding(number: number): string {
        return number < 10 ? ('0' + number) : number.toString();
    }

    /**
     * @param {string} jsonObject - jsonObject
     * @param {PdfDocument} loadedDocument - loadedDocument
     * @private
     * @returns {void}
     */
    public removeSignatureTypeAnnot(jsonObject: { [key: string]: string | boolean }, loadedDocument: PdfDocument): void {
        if (
            (Object.prototype.hasOwnProperty.call(jsonObject, 'isAnnotationsExist') &&
                JSON.parse(jsonObject['isAnnotationsExist'] as string)) ||
            (Object.prototype.hasOwnProperty.call(jsonObject, 'isFormFieldAnnotationsExist') &&
                JSON.parse(jsonObject['isFormFieldAnnotationsExist'] as string))
        ) {
            const annotationPageList: string = jsonObject.annotationsPageList ? jsonObject.annotationsPageList as string : '';
            const formFieldsPageList: string = jsonObject.formFieldsPageList ? jsonObject.formFieldsPageList as string : '[]';
            if (annotationPageList.length !== 0) {
                const removeAnnotList: (number | { pageIndex: number; annotationIndex: number | null })[] =
                    JSON.parse(annotationPageList);
                if (jsonObject['action'] === 'ExportAnnotations' || jsonObject['action'] === 'ImportAnnotations') {
                    for (let i: number = 0; i < removeAnnotList.length; i++) {
                        const loadedPageNo: string = removeAnnotList[parseInt(i.toString(), 10)].toString();
                        // Removing annotations from the page.
                        const page: PdfPage = loadedDocument.getPage(parseInt(loadedPageNo, 10));
                        const oldPageAnnotations: PdfAnnotationCollection = page.annotations;
                        const totalAnnotation: number = parseInt(oldPageAnnotations.count.toString(), 10);
                        for (let m: number = totalAnnotation - 1; m >= 0; m--) {
                            const annotation: PdfAnnotation = oldPageAnnotations.at(m);
                            if (
                                annotation instanceof PdfFreeTextAnnotation ||
                                annotation instanceof PdfInkAnnotation ||
                                annotation instanceof PdfLineAnnotation ||
                                annotation instanceof PdfRubberStampAnnotation ||
                                annotation instanceof PdfTextMarkupAnnotation ||
                                annotation instanceof PdfPopupAnnotation ||
                                annotation instanceof PdfSquareAnnotation ||
                                annotation instanceof PdfCircleAnnotation ||
                                annotation instanceof PdfEllipseAnnotation ||
                                annotation instanceof PdfPolygonAnnotation ||
                                annotation instanceof PdfRectangleAnnotation ||
                                annotation instanceof PdfPolyLineAnnotation ||
                                annotation instanceof PdfRedactionAnnotation
                            ) {
                                oldPageAnnotations.remove(annotation);
                            }
                        }
                    }
                }
                else {
                    // Sort removeAnnotList first by pageIndex (ascending), then by annotationIndex (descending)
                    removeAnnotList.sort((a: number | { pageIndex: number; annotationIndex: number | null },
                                          b: number | { pageIndex: number; annotationIndex: number | null }) => {
                        const aEntry: { pageIndex: number; annotationIndex: number | null } =
                            a as { pageIndex: number; annotationIndex: number | null };
                        const bEntry: { pageIndex: number; annotationIndex: number | null } =
                            b as { pageIndex: number; annotationIndex: number | null };
                        if (aEntry.pageIndex !== bEntry.pageIndex) {
                            return aEntry.pageIndex - bEntry.pageIndex; // Sort by pageIndex ascending
                        }
                        return bEntry.annotationIndex! - aEntry.annotationIndex!; // Sort by annotationIndex descending for same page
                    });
                    let lastProcessedLinkPage: number = -1;
                    for (let i: number = 0; i < removeAnnotList.length; i++) { // Iterate in forward order now
                        const removeAnnotEntry: { pageIndex: number; annotationIndex: number | null } =
                            removeAnnotList[parseInt(i.toString(), 10)] as { pageIndex: number; annotationIndex: number | null };
                        const loadedPageNo: number = removeAnnotEntry.pageIndex;
                        const annotationIndex: number = removeAnnotEntry.annotationIndex!;
                        const matchedAnnotation: IAnnotationList =
                            this.pdfViewerBase.pdfAnnotationList.find((item: IAnnotationList) => item.annotationIndex === annotationIndex &&
                            item.pageIndex === loadedPageNo);
                        if (!matchedAnnotation) {
                            continue;
                        }
                        const pageIndex: number = parseInt(loadedPageNo.toString(), 10);
                        const page: PdfPage = loadedDocument.getPage(pageIndex);
                        const annotation: PdfAnnotation = matchedAnnotation.annotation;
                        const isLinkAnnotation: boolean =
                            annotation instanceof PdfUriAnnotation ||
                            annotation instanceof PdfDocumentLinkAnnotation ||
                            annotation instanceof PdfTextWebLinkAnnotation;
                        if (isLinkAnnotation) {
                            // Process the same page only once.
                            if (lastProcessedLinkPage === pageIndex) {
                                continue;
                            }
                            lastProcessedLinkPage = pageIndex;
                            for (let j: number = page.annotations.count - 1; j >= 0; j--) {
                                const currentAnnotation: PdfAnnotation = page.annotations.at(j);
                                if (currentAnnotation instanceof PdfUriAnnotation ||
                                    currentAnnotation instanceof PdfDocumentLinkAnnotation ||
                                    currentAnnotation instanceof PdfTextWebLinkAnnotation) {
                                    page.annotations.removeAt(j);
                                }
                            }
                        }
                        else {
                            let annotation: PdfAnnotation;
                            for (let i: number = 0; i < page.annotations.count; i++) {
                                const currentAnnotation: PdfAnnotation = page.annotations.at(i);
                                if (currentAnnotation._dictionary.objId === matchedAnnotation.annotation._dictionary.objId) {
                                    annotation = currentAnnotation;
                                    break;
                                }
                            }
                            if (
                                annotation instanceof PdfFreeTextAnnotation ||
                                annotation instanceof PdfInkAnnotation ||
                                annotation instanceof PdfLineAnnotation ||
                                annotation instanceof PdfRubberStampAnnotation ||
                                annotation instanceof PdfTextMarkupAnnotation ||
                                annotation instanceof PdfPopupAnnotation ||
                                annotation instanceof PdfSquareAnnotation ||
                                annotation instanceof PdfCircleAnnotation ||
                                annotation instanceof PdfEllipseAnnotation ||
                                annotation instanceof PdfPolygonAnnotation ||
                                annotation instanceof PdfRectangleAnnotation ||
                                annotation instanceof PdfPolyLineAnnotation ||
                                annotation instanceof PdfRedactionAnnotation
                            ) {
                                page.annotations.remove(annotation);
                            }
                        }
                    }
                }
            }
            if (formFieldsPageList.length !== 0) {
                const removeAnnotList: number[] = JSON.parse(formFieldsPageList);
                for (let i: number = 0; i < removeAnnotList.length; i++) {
                    const loadedPageNo: string = removeAnnotList[parseInt(i.toString(), 10)].toString();
                    // Removing formfields from the page.
                    const page: PdfPage = loadedDocument.getPage(parseInt(loadedPageNo, 10) - 1);
                    const oldPageAnnotations: PdfAnnotationCollection = page.annotations;
                    const totalAnnotation: number = parseInt(oldPageAnnotations.count.toString(), 10);
                    const loadedForm: PdfForm = loadedDocument.form;
                    const totalFields: PdfField[] = loadedForm._getFields();
                    for (let m: number = totalAnnotation - 1; m >= 0; m--) {
                        const annotation: PdfAnnotation = oldPageAnnotations.at(m);
                        if (
                            annotation instanceof PdfFreeTextAnnotation ||
                            annotation instanceof PdfInkAnnotation ||
                            annotation instanceof PdfLineAnnotation ||
                            annotation instanceof PdfRubberStampAnnotation ||
                            annotation instanceof PdfTextMarkupAnnotation ||
                            annotation instanceof PdfPopupAnnotation ||
                            annotation instanceof PdfSquareAnnotation ||
                            annotation instanceof PdfCircleAnnotation ||
                            annotation instanceof PdfEllipseAnnotation ||
                            annotation instanceof PdfPolygonAnnotation ||
                            annotation instanceof PdfRectangleAnnotation ||
                            annotation instanceof PdfPolyLineAnnotation
                        ) {
                            const annotationName: string | undefined = annotation._dictionary.get('T');
                            const mKey: boolean = annotation._dictionary.has('M');
                            const matchedField: PdfField | undefined = typeof annotationName === 'string' ? totalFields.find((item: PdfField) => item.actualName === annotationName) : undefined;
                            if (matchedField && !mKey) {
                                oldPageAnnotations.remove(annotation);
                            }
                        }
                    }
                }
            }
        }
    }

    /**
     * @private
     * @param {IAnnotationLockHolder} annotation - annotation
     * @param {PdfAnnotation} AnnotFromPDF - AnnotFromPDF
     * @returns {void}
     */
    public updateIsLockProperty(annotation: IAnnotationLockHolder, AnnotFromPDF: PdfAnnotation): void {
        const annotFlags: string = _annotationFlagsToString(AnnotFromPDF.flags);
        if (!isNullOrUndefined(annotFlags) && annotFlags.includes('locked')) {
            annotation.IsLocked = true;
        }
        else {
            annotation.IsLocked = false;
        }
        this.updateIsLockPropertyWithSettings(annotation, AnnotFromPDF);
        if (!isNullOrUndefined(annotFlags) && (annotFlags.includes('readOnly') || annotFlags.includes('readonly'))) {
            annotation.IsCommentLock = true;
        }
        else {
            annotation.IsCommentLock = false;
        }
        if (!isNullOrUndefined(annotFlags) && annotFlags.includes('print')) {
            annotation.IsPrint = true;
        }
    }

    private getIsLockedValue(annotation: IAnnotationLockHolder,
                             annotFromPDF: PdfAnnotation,
                             type: string): boolean {
        const settings: AnnotationSettingsModel = this.getSettingsForType(annotation, annotFromPDF, type);
        if (settings && settings.isLock === true) {
            return true;
        }
        if (this.pdfViewer.annotationSettings && this.pdfViewer.annotationSettings.isLock === true) {
            return true;
        }
        return annotation.IsLocked || false;
    }

    private getSettingsForType(annotation: IAnnotationLockHolder,
                               annotFromPDF: PdfAnnotation,
                               type: string): RectangleSettings | CircleSettings | RadiusSettings |
        DistanceSettings | LineSettings | ArrowSettings | PerimeterSettings | VolumeSettings |
        AreaSettings | PolygonSettings | FreeTextSettings | InkAnnotationSettings |
        StampSettings | StickyNotesSettings | HighlightSettingsModel | UnderlineSettings |
        StrikethroughSettings | SquigglySettings | null {
        const textMarkupAnnotation: TextMarkupAnnotationBase = annotation as TextMarkupAnnotationBase;
        const lineAnnotation: PdfLineAnnotation = annotFromPDF as PdfLineAnnotation;
        switch (type) {
        case 'textMarkup':
            switch (textMarkupAnnotation.TextMarkupAnnotationType) {
            case 'Highlight':
                return this.pdfViewer.highlightSettings;
            case 'Underline':
                return this.pdfViewer.underlineSettings;
            case 'Strikethrough':
                return this.pdfViewer.strikethroughSettings;
            case 'Squiggly':
                return this.pdfViewer.squigglySettings;
            }
            break;
        case 'Square':
            return this.pdfViewer.rectangleSettings;
        case 'Circle':
            return annotFromPDF._dictionary.has('Measure') ? this.pdfViewer.radiusSettings : this.pdfViewer.circleSettings;
        case 'Line':
            if (annotFromPDF._dictionary.has('Measure')) {
                return this.pdfViewer.distanceSettings;
            }
            return lineAnnotation.lineEndingStyle.begin === 0 ? this.pdfViewer.lineSettings : this.pdfViewer.arrowSettings;
        case 'Polyline':
            return this.pdfViewer.perimeterSettings;
        case 'Polygon':
            if (annotFromPDF._dictionary.has('Measure')) {
                const intent: string = annotFromPDF._dictionary.has('IT') &&
                    !isNullOrUndefined(annotFromPDF._dictionary.get('IT'))
                    ? annotFromPDF._dictionary.get('IT').name
                    : 'PolygonDimension';
                return intent === 'PolygonVolume' ? this.pdfViewer.volumeSettings : this.pdfViewer.areaSettings;
            }
            return this.pdfViewer.polygonSettings;
        case 'Text Box':
            return this.pdfViewer.freeTextSettings;
        case 'Ink':
            return this.pdfViewer.inkAnnotationSettings;
        case 'stamp':
            return this.pdfViewer.stampSettings;
        case 'sticky':
            return this.pdfViewer.stickyNotesSettings;
        }
        return null;
    }

    private updateIsLockPropertyWithSettings(annotation: IAnnotationLockHolder,
                                             annotFromPDF: PdfAnnotation): void {
        const type: string = !isNullOrUndefined((annotation as ShapeAnnotationBase).ShapeAnnotationType) ?
            (annotation as ShapeAnnotationBase).ShapeAnnotationType : annotation.AnnotType;
        annotation.IsLocked = this.getIsLockedValue(annotation, annotFromPDF, type);
    }

    private updateAllowedInteractionsWithSettings(annotation: IAnnotationLockHolder,
                                                  annotFromPDF: PdfAnnotation): string[] {
        const type: string = !isNullOrUndefined((annotation as ShapeAnnotationBase).ShapeAnnotationType) ?
            (annotation as ShapeAnnotationBase).ShapeAnnotationType : annotation.AnnotType;
        return this.getAllowedInteractionsForType(annotation, annotFromPDF, type);
    }

    private getAllowedInteractionsForType(annotation: IAnnotationLockHolder,
                                          annotFromPDF: PdfAnnotation,
                                          type: string): string[] {
        const settings: AnnotationSettingsModel = this.getSettingsForType(annotation, annotFromPDF, type);
        if (settings && settings.isLock === true && settings.allowedInteractions) {
            return settings.allowedInteractions;
        }
        if (this.pdfViewer.annotationSettings && this.pdfViewer.annotationSettings.isLock === true &&
            this.pdfViewer.annotationSettings.allowedInteractions) {
            return this.pdfViewer.annotationSettings.allowedInteractions;
        }
        return (annotation as InkSignatureAnnotation | ShapeAnnotationBase |
        FreeTextAnnotationBase | TextMarkupAnnotationBase).AllowedInteractions;
    }

    /**
     * Whether the wrapper geometry should be written back to the /AP appearance stream.
     *
     * `setAppearance(true)` regenerates the /AP stream from the current geometry. When the
     * annotation is still rendered from its original PDF appearance template, that
     * regeneration replaces the original /AP with a geometry derived one, so the saved PDF,
     * the print output and the download stop matching what the viewer shows.
     *
     * The geometry is written back only when the annotation is actually rendered from that
     * geometry - when the cached appearance image is stale because the user edited or
     * resized the annotation, or when the annotation never had an appearance template.
     *
     * @param {IAnnotationItem} annotation - The annotation the update path is acting on.
     * @private
     * @returns {boolean} True when the appearance stream should be regenerated.
     */
    private shouldRegenerateAppearance(annotation: IAnnotationItem): boolean {
        if (isNullOrUndefined(annotation)) {
            return true;
        }
        // After a JSON round trip the live image is gone but the data URL survives, so both
        // forms have to be accepted as "the original /AP template is present".
        const hasAppearanceTemplate: boolean =
            !!(annotation.templateAppearanceImage || annotation.templateAppearanceId);
        const isAppearanceTemplateActive: boolean =
            !!annotation.hasPdfAppearance && hasAppearanceTemplate && !annotation.isAppearanceStale;
        return !isAppearanceTemplateActive;
    }

    /**
     * Whether the wrapper geometry should be written back to the /AP appearance stream.
     *
     * `setAppearance(true)` regenerates the /AP stream from the current geometry. When the
     * annotation is still rendered from its original PDF appearance template, that
     * regeneration replaces the original /AP with a geometry derived one, so the saved PDF,
     * the print output and the download stop matching what the viewer shows.
     *
     * The geometry is written back only when the annotation is actually rendered from that
     * geometry - when the cached appearance image is stale because the user edited or
     * resized the annotation, or when the annotation never had an appearance template.
     *
     * @param {IAnnotationNameHolder} annotation - The annotation the update path is acting on.
     * @private
     * @returns {void}
     */
    public ensureUniqueAnnotName(annotation: IAnnotationNameHolder): void {
        if (!annotation || !annotation.AnnotName) { return; }
        const original: string = annotation.AnnotName;
        if (this.annotNames.has(original)) {
            annotation.OriginalName = original;
            let suffix: number = 1;
            let candidate: string = `${original}_${suffix}`;
            while (this.annotNames.has(candidate)) {
                suffix++;
                candidate = `${original}_${suffix}`;
            }
            annotation.AnnotName = candidate;
        }
        this.annotNames.add(annotation.AnnotName);
    }

    /**
     * @param {PdfTextMarkupAnnotation} textMarkup - textMarkup
     * @param {number} height - height
     * @param {number} width - width
     * @param {number} pageRotation - pageRotation
     * @param {PdfPage} page - page
     * @param {index} index - index
     * @private
     * @returns {void}
     */
    public loadTextMarkupAnnotation(textMarkup: PdfTextMarkupAnnotation, height: number, width: number, pageRotation: number,
                                    page: PdfPage, index: number): TextMarkupAnnotationBase {
        const markupAnnotation: TextMarkupAnnotationBase = new TextMarkupAnnotationBase();
        markupAnnotation.TextMarkupAnnotationType = this.getMarkupAnnotTypeString(textMarkup.textMarkupType);
        if (markupAnnotation.TextMarkupAnnotationType === 'StrikeOut') {
            markupAnnotation.TextMarkupAnnotationType = 'Strikethrough';
        }
        markupAnnotation.Author = textMarkup.author;
        markupAnnotation.AnnotationIndex = index;
        markupAnnotation.Subject = textMarkup.subject;
        markupAnnotation.AnnotName = textMarkup.name;
        this.ensureUniqueAnnotName(markupAnnotation);
        markupAnnotation.Note = textMarkup.text ? textMarkup.text : '';
        markupAnnotation.Rect = new RectangleBase(textMarkup.bounds.x, textMarkup.bounds.y,
                                                  textMarkup.bounds.width + textMarkup.bounds.x,
                                                  textMarkup.bounds.height + textMarkup.bounds.y);
        markupAnnotation.Opacity = textMarkup.opacity;
        markupAnnotation.Color = '#' + (1 << 24 | textMarkup.color.r << 16 | textMarkup.color.g << 8 | textMarkup.color.b).toString(16).slice(1);
        if (!isNullOrUndefined(textMarkup.modifiedDate)) {
            markupAnnotation.ModifiedDate = this.formatDate(textMarkup.modifiedDate);
        }
        else{
            markupAnnotation.ModifiedDate = this.formatDate(new Date());
        }
        markupAnnotation.AnnotationRotation = textMarkup.rotationAngle;
        const quadPoints: string[] = textMarkup._dictionary.has('QuadPoints') ? textMarkup._dictionary.get('QuadPoints') : [];
        let bounds: AnnotBounds[] = [];
        if (pageRotation === 0) {
            for (let i: number = 0; i < textMarkup.boundsCollection.length; i++) {
                const boundsObject: Rectangle = textMarkup.boundsCollection[parseInt(i.toString(), 10)];
                bounds.push(this.getBounds(boundsObject, boundsObject.height, boundsObject.width, pageRotation));
            }
        } else {
            bounds = this.getTextMarkupBounds(quadPoints, height, width, pageRotation, page);
        }
        if (textMarkup.boundsCollection && textMarkup.boundsCollection.length === 0 && textMarkup.bounds) {
            const boundsObject: Rectangle = {
                x: textMarkup.bounds.x, y: textMarkup.bounds.y,
                width: textMarkup.bounds.width, height: textMarkup.bounds.height
            };
            bounds.push(this.getBounds(boundsObject, height, width, pageRotation));
        }
        markupAnnotation.Bounds = bounds;
        markupAnnotation.AnnotType = 'textMarkup';
        for (let i: number = 0; i < textMarkup.reviewHistory.count; i++)
        {
            markupAnnotation.State = this.getStateString(textMarkup.reviewHistory.at(parseInt(i.toString(), 10)).state);
            markupAnnotation.StateModel = this.getStateModelString(textMarkup.reviewHistory.at(parseInt(i.toString(), 10)).stateModel);
        }
        if (isNullOrUndefined(markupAnnotation.State) || isNullOrUndefined(markupAnnotation.StateModel))
        {
            markupAnnotation.State = 'Unmarked';
            markupAnnotation.StateModel = 'None';
        }
        markupAnnotation.Comments = new Array<PopupAnnotationBase>();
        for (let i: number = 0; i < textMarkup.comments.count; i++)
        {
            const childComment: PopupAnnotationBase = this.loadPopupAnnotation(textMarkup.comments.at(i), height, width,
                                                                               pageRotation, null, i);
            markupAnnotation.Comments.push(childComment);
            this.addChildComments(childComment, markupAnnotation.Comments);
        }
        this.updateIsLockProperty(markupAnnotation, textMarkup);
        if (textMarkup._dictionary.has('CustomData') && !isNullOrUndefined(textMarkup._dictionary.get('CustomData')))
        {
            const customData: string = textMarkup._dictionary.get('CustomData');
            if (customData != null)
            {
                markupAnnotation.ExistingCustomData = customData;
            }
        }
        if (textMarkup._dictionary.has('OC') && !isNullOrUndefined(textMarkup.layer)) {
            markupAnnotation.Layer = textMarkup.layer._layerId;
        }
        if (textMarkup._dictionary.has('AllowedInteractions')) {
            const allowedInteractions: string[] = textMarkup.getValues('AllowedInteractions');
            const text: string = allowedInteractions[0];
            markupAnnotation.AllowedInteractions = JSON.parse(text);
        } else if (textMarkup._dictionary.has('allowedinteractions')) {
            const allowedInteractions: string[] = textMarkup.getValues('allowedinteractions');
            const text: string = allowedInteractions[0];
            markupAnnotation.AllowedInteractions = JSON.parse(text);
        }
        if (markupAnnotation.IsLocked && this.pdfViewer.annotationSettings.allowedInteractions) {
            markupAnnotation.AllowedInteractions = this.updateAllowedInteractionsWithSettings(markupAnnotation, textMarkup);
        }
        if (textMarkup._dictionary.has('TextMarkupContent')) {
            const textMarkupData: string[] = textMarkup.getValues('TextMarkupContent');
            if (!isNullOrUndefined(textMarkupData)) {
                markupAnnotation.TextMarkupContent = textMarkupData[0];
            }
        }
        if (textMarkup._dictionary.has('IsPrint')) {
            markupAnnotation.IsPrint = (textMarkup._dictionary.get('IsPrint')) as boolean;
        }
        markupAnnotation.templateAppearanceId = (textMarkup._dictionary.get('NM')) as string;
        const appearanceEntry: AppearanceCacheEntry | undefined =
            this.pdfViewer.annotationModule && (this.pdfViewer.annotationModule as Annotation).appearanceCache &&
            (this.pdfViewer.annotationModule as Annotation).appearanceCache[markupAnnotation.templateAppearanceId];
        if (appearanceEntry && appearanceEntry.appearanceImage instanceof HTMLImageElement) {
            markupAnnotation.hasPdfAppearance = true;
            markupAnnotation.templateAppearanceImage = appearanceEntry.appearanceImage;
        }
        return markupAnnotation;
    }

    private getTextMarkupBounds(quadPoints: string[], pageHeight: number, pageWidth: number, pageRotation: number,
                                page: PdfPage): AnnotBounds[] {
        let x: number = 0;
        let y: number = 0;
        let width: number = 0;
        let height: number = 0;
        const annotationBoundList: AnnotBounds[] = [];
        const cropValues : PointBase = this.getCropBoxValue(page, false);
        let cropX : number = 0;
        let cropY : number = 0;
        if (cropValues.x !== 0 && cropValues.y !== 0 ) {
            cropX = cropValues.x;
            cropY = cropValues.y;
        }
        if (!isNullOrUndefined(quadPoints)){
            for (let k: number = 0; k < quadPoints.length; k++){
                if (pageRotation === 0){
                    x = this.convertPointToPixel(parseInt(quadPoints[parseInt(k.toString(), 10)], 10) - cropX);
                    y = pageHeight - this.convertPointToPixel(parseInt(quadPoints[k + 1], 10) + cropY);
                    height = this.convertPointToPixel(parseInt(quadPoints[k + 3], 10) - parseInt(quadPoints[k + 7], 10));
                    width = this.convertPointToPixel(parseInt(quadPoints[k + 6], 10) - parseInt(quadPoints[k + 4], 10));
                }
                else if (pageRotation === 1){
                    x = this.convertPointToPixel(parseInt(quadPoints[k + 5], 10));
                    y = this.convertPointToPixel(parseInt(quadPoints[parseInt(k.toString(), 10)], 10));
                    height = this.convertPointToPixel(parseInt(quadPoints[k + 6], 10) - parseInt(quadPoints[k + 4], 10));
                    width = this.convertPointToPixel(parseInt(quadPoints[k + 3], 10) - parseInt(quadPoints[k + 7], 10));
                }
                else if (pageRotation === 2){
                    x = pageWidth - this.convertPointToPixel(parseInt(quadPoints[k + 2], 10));
                    y = this.convertPointToPixel(parseInt(quadPoints[k + 5], 10));
                    height = this.convertPointToPixel(parseInt(quadPoints[k + 3], 10) - parseInt(quadPoints[k + 7], 10));
                    width = this.convertPointToPixel(parseInt(quadPoints[k + 6], 10) - parseInt(quadPoints[k + 4], 10));
                }
                else{
                    x = pageWidth - this.convertPointToPixel(parseInt(quadPoints[k + 1], 10));
                    y = pageHeight - this.convertPointToPixel(parseInt(quadPoints[k + 6], 10));
                    height = this.convertPointToPixel(parseInt(quadPoints[k + 6], 10) - parseInt(quadPoints[k + 4], 10));
                    width = this.convertPointToPixel(parseInt(quadPoints[k + 3], 10) - parseInt(quadPoints[k + 7], 10));
                }
                const bounds: AnnotBounds = new AnnotBounds(x, y, width, height);
                k = k + 7;
                annotationBoundList.push(bounds);
            }
        }
        return annotationBoundList;
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.formats = null;
        this.defaultWidth = null;
        this.defaultHeight = null;
        // eslint-disable-next-line
        this.m_renderer = null;
        if (this.annotNames) {
            this.annotNames.clear();
        }
    }

    private getMarkupAnnotTypeString(textMarkupType: PdfTextMarkupAnnotationType): string{
        let type: string = '';
        switch (textMarkupType) {
        case PdfTextMarkupAnnotationType.highlight:
            type = 'Highlight';
            break;
        case PdfTextMarkupAnnotationType.strikeOut:
            type = 'StrikeOut';
            break;
        case PdfTextMarkupAnnotationType.underline:
            type = 'Underline';
            break;
        case PdfTextMarkupAnnotationType.squiggly:
            type = 'Squiggly';
            break;
        }
        return type;
    }

}

/**
 *
 * @hidden
 */
export class PointBase {
    x: number;
    y: number;
    constructor(x: number, y: number) {
        this.x = x;
        this.y = y;
    }
}

/**
 *
 * @hidden
 */
export class FreeTextAnnotationBase {
    /** Set when the free text annotation was added through `addAnnotation`. */
    public isAddAnnotationProgramatically?: boolean;
    /** The callout line ending style carried by an imported callout. */
    public lineEndingStyle?: LineHeadStyle;
    /** The client side annotation type, carried once the annotation has been rendered. */
    public shapeAnnotationType?: string;
    public Author: string;
    public AnnotationIndex: number;
    public AnnotationSelectorSettings: AnnotationSelectorSettingsModel = null;
    public MarkupText: string;
    public TextMarkupColor: string = null;
    public Color: AnnotColor = null;
    public Font: FontBase = null;
    public BorderColor: AnnotColor;
    public BorderDashArray: number | number[];
    public BorderStyle: string;
    public IsCloudShape: boolean;
    public CloudIntensity: number;
    public Border: PdfAnnotationBorder = null;
    public LineEndingStyle: string = null;
    public AnnotationFlags: string = null;
    public IsCommentLock: boolean;
    public IsLocked: boolean;
    public Text: string;
    public Opacity: number;
    public CalloutLines: AnnotPoint[] = null;
    public ModifiedDate: string = null;
    public AnnotName: string;
    public AnnotType: string;
    public Name: string;
    public Comments: PopupAnnotationBase[] = null;
    public AnnotationIntent: string;
    public CreatedDate: string = null;
    public Flatten: boolean;
    public FlattenPopups: boolean;
    public InnerColor: string = null;
    public Layer: string = '';
    public Location: string;
    public Page: PdfPage = null;
    public PageTags: string = null;
    public ReviewHistory: string  = null;
    public Rotate: number = 0;
    public Size: SizeBase;
    public Subject: string;
    public State: string;
    public StateModel: string;
    public StrokeColor: string;
    public FillColor: string;
    public Thickness: number;
    public FontColor: string;
    public FontSize: number;
    public FontFamily: string;
    public FreeTextAnnotationType: string;
    public TextAlign: string;
    public Note: string = null;
    public CustomData: { [key: string]: unknown } = null;
    public AnnotationSettings: AnnotationSettingsModel = null;
    public AllowedInteractions: string[];
    public IsPrint: boolean = true;
    public IsReadonly: boolean = false;
    public ExistingCustomData: string = null;
    public Bounds: AnnotBounds =  null;
    public PageRotation: number = 0;
    public IsTransparentSet: boolean = false;
    public hasPdfAppearance: boolean = false;
    public templateAppearanceImage: HTMLImageElement;
    public isAppearanceStale: boolean = false;
    public templateAppearanceId: string = null;
    public Status: AnnotationStatus;
    public OriginalName: string;
    public VertexPoints: AnnotPoint[];
    public IsLock: boolean;
}

/**
 *
 * @hidden
 */
export class InkSignatureAnnotation {
    public Bounds: IAnnotationBounds;
    public AnnotationIndex: number;
    public AnnotationType: string;
    public CustomData: { [key: string]: unknown };
    public Opacity: number;
    public StrokeColor: string;
    public Thickness: number;
    public PathData: string;
    public IsLocked: boolean;
    public IsCommentLock: boolean;
    public PageNumber: number;
    public AnnotName: string;
    public Author: string;
    public ModifiedDate: string;
    public Subject: string;
    public Note: string;
    public State: string;
    public StateModel: string;
    public AnnotationSelectorSettings: AnnotationSelectorSettingsModel;
    public AnnotationSettings: AnnotationSettingsModel;
    public AllowedInteractions: string[];
    public Comments: PopupAnnotationBase[];
    public AnnotType: string;
    public IsPrint: boolean;
    public ExistingCustomData: string;
    public Layer: string = '';
    public hasPdfAppearance: boolean = false;
    public templateAppearanceImage: HTMLImageElement;
    public isAppearanceStale: boolean = false;
    public templateAppearanceId: string = null;
    public IsPathData: boolean;
    public Status: AnnotationStatus;
    public OriginalName: string;
    public pageIndex: number;
    public allowedInteractions: AllowedInteraction[];
    public ShapeAnnotationType: string;
    public status: AnnotationStatus;
    /**
     * @hidden
     * Freehand Highlight marker restored from the PDF 'IT' = 'InkHighlight' entry
     * by loadInkAnnotation. Not part of the PDF spec; used only to route the
     * stroke to the blend canvas on reload.
     */
    public enableInkHighlight: boolean = false;
    constructor() {
        this.AnnotationType = null;
        this.Bounds = null;
        this.CustomData = null;
        this.Opacity = 0;
        this.StrokeColor = null;
        this.Thickness = null;
        this.PathData = null;
        this.IsLocked = null;
        this.IsCommentLock = null;
        this.PageNumber = null;
        this.AnnotName = null;
        this.Author = null;
        this.ModifiedDate = null;
        this.Subject = null;
        this.Note = null;
        this.State = null;
        this.StateModel = null;
        this.AnnotationSelectorSettings = null;
        this.AnnotationSettings = null;
        this.AllowedInteractions = null;
        this.Comments = null;
        this.AnnotType = null;
        this.IsPrint = null;
        this.ExistingCustomData = null;
    }
}

/**
 *
 * @hidden
 */
export class ShapeAnnotationBase {
    public ShapeAnnotationType: string;
    public Author: string;
    public AnnotationIndex: number;
    public AnnotationSelectorSettings: AnnotationSelectorSettingsModel;
    public ModifiedDate: string;
    public Subject: string;
    public Note: string;
    public IsCommentLock: boolean;
    public StrokeColor: string;
    public FillColor: string;
    public Opacity: number;
    public Bounds: IAnnotationBounds;
    public Thickness: number;
    public BorderStyle: string;
    public BorderDashArray: number | number[];
    public RotateAngle: string;
    public IsCloudShape: boolean;
    public CloudIntensity: number;
    public RectangleDifference: string[];
    public Layer: string = '';
    public VertexPoints: AnnotPoint[]; // for line, polyline, and polygon annotations
    public LineHeadStart: string; // only for line and polyline annotations
    public LineHeadEnd: string; // only for line and polyline annotations
    public IsLocked: boolean;
    public AnnotName: string;
    public Comments: PopupAnnotationBase[];
    public State: string;
    public StateModel: string;
    public AnnotType: string;
    public EnableShapeLabel: boolean;
    public LabelContent: string;
    public LabelFillColor: string;
    public LabelBorderColor: string;
    public FontColor: string;
    public FontSize: number;
    public FontFamily: string;
    public CustomData: { [key: string]: unknown };
    /**
     * The label bounds: `AnnotBounds` until the label is laid out, then the
     * rectangle computed by `calculateLabelBoundsFromLoadedDocument`.
     */
    public LabelBounds: AnnotBounds | IRectangleAnnotation;
    public LabelSettings: ShapeLabelSettingsModel;
    public AnnotationSettings: AnnotationSettingsModel;
    public AllowedInteractions: string[];
    public IsPrint: boolean;
    public ExistingCustomData: string;
    public AnnotationRotation: number;
    public ShapeLabelName: string;
    public hasPdfAppearance: boolean = false;
    public templateAppearanceImage: HTMLImageElement;
    public isAppearanceStale: boolean = false;
    public templateAppearanceId: string = null;
    constructor() {
        this.LabelBounds = new AnnotBounds(0, 0, 0, 0);
        this.LabelContent = null;
        this.LabelFillColor = null;
        this.LabelBorderColor = null;
        this.LabelSettings = null;
        this.FontColor = null;
        this.FontSize = 0;
        this.FontFamily = null;
        this.AnnotationSettings = null;
        this.AnnotationSelectorSettings = null;
        this.VertexPoints = null;
        this.CustomData = null;
        this.ExistingCustomData = null;
        this.IsPrint = true;
        this.AllowedInteractions = null;
        this.AnnotationRotation = 0;
    }
}

/**
 *
 * @hidden
 */
export class LinkAnnotationBase {
    /** The destination of a link that was stored on the client (either casing). */
    public destinationLocation?: IAnnotationBoundsContract;
    /** The client side id of a stored link. */
    public id?: string;
    /** The status of a stored link. */
    public status?: AnnotationStatus;
    public ShapeAnnotationType: string;
    public AnnotationIndex: number;
    public Subject: string;
    public StrokeColor: string;
    public Bounds: IRectangleBoundsShape;
    public Thickness: number;
    public AnnotName: string;
    public AnnotType: string;
    public Url: string;
    public DestinationLocation: {
        X?: number;
        Y?: number;
        x?: number;
        y?: number;
    };
    public DestinationPageIndex: number;
    public ZoomValue: number;
    public CustomData: Object;
    public IsPrint: boolean;
    public Layer: string;
}

/**
 *
 * @hidden
 */
export class RedactionAnnotationBase {
    public ShapeAnnotationType: string;
    public AnnotationIndex: number;
    public Author: string;
    public AnnotationSelectorSettings: AnnotationSelectorSettingsModel;
    public ModifiedDate: string;
    public Subject: string;
    public Note: string;
    public IsCommentLock: boolean;
    public Bounds: IAnnotationBounds | IAnnotationBounds[];
    public Thickness: number;
    public BorderStyle: string;
    public BorderDashArray: number | number[];
    public RotateAngle: string;
    public IsCloudShape: boolean;
    public CloudIntensity: number;
    public RectangleDifference: string[];
    public VertexPoints: AnnotPoint[]; // for line, polyline, and polygon annotations
    public LineHeadStart: string; // only for line and polyline annotations
    public LineHeadEnd: string; // only for line and polyline annotations
    public IsLocked: boolean;
    public AnnotName: string;
    public Comments: PopupAnnotationBase[];
    public State: string;
    public StateModel: string;
    public AnnotType: string;
    public CustomData: { [key: string]: unknown };
    public AnnotationSettings: AnnotationSettingsModel;
    public AllowedInteractions: string[];
    public IsPrint: boolean;
    public ExistingCustomData: string;
    public AnnotationRotation: number;
    public FontColor: string;
    public FontSize: number;
    public FontFamily: string;
    public TextAlignment: string;
    public MarkerOpacity: number;
    public MarkerFillColor: string;
    public MarkerBorderColor: string;
    public FillColor: string;
    public IsRepeat: boolean;
    public OverlayText: string;
    public RedactionType: string;
    // The redaction payload carries these identity and lifecycle fields in addition to the
    // ones declared above. They are read by the redaction module while the annotation is
    // imported, so they are declared here to keep the payload self-describing.
    public TextAlign: string;
    public IsReadonly: boolean;
    public OriginalName: string;
    public Status: AnnotationStatus;
    public allowedInteractions: AllowedInteraction[];
    public annotationAddMode: string;
    public annotName: string;
    public id: string;
    public pageIndex: number;
    public pageNumber: number;
    public isPrint: boolean;
    public fillColor: string;
    public Id: string;
    /** The creation date of a redaction created through `addAnnotation`. */
    public CreatedDate?: string;
    /** The bounds of an imported redaction (older payloads name the member `Bound`). */
    public Bound?: AnnotBounds;
    public status: AnnotationStatus;
    constructor() {
        this.TextAlignment = null;
        this.MarkerOpacity = 1;
        this.MarkerBorderColor = null;
        this.MarkerFillColor = null;
        this.FillColor = null;
        this.IsRepeat = false;
        this.OverlayText = null;
        this.FontColor = null;
        this.FontSize = 0;
        this.FontFamily = null;
        this.AnnotationSettings = null;
        this.AnnotationSelectorSettings = null;
        this.VertexPoints = null;
        this.CustomData = null;
        this.ExistingCustomData = null;
        this.IsPrint = true;
        this.AllowedInteractions = null;
        this.AnnotationRotation = 0;
    }
}

/**
 *
 * @hidden
 */
export class MeasureShapeAnnotationBase{
    /** The client side status of a stored measure annotation. */
    public status?: AnnotationStatus;
    /**
     * MeasureShapeAnnotation
     */
    public ShapeAnnotationType: string;
    public Author: string;
    public AnnotationIndex: number;
    public AnnotationSelectorSettings: AnnotationSelectorSettingsModel;
    public ModifiedDate: string;
    public Subject: string;
    public Note: string;
    public IsCommentLock: boolean;
    public StrokeColor: string;
    public FillColor: string;
    public Opacity: number;
    public Bounds: IAnnotationBounds;
    public Thickness: number;
    public BorderStyle: string;
    public BorderDashArray: number | number[];
    public RotateAngle: string;
    public IsCloudShape: boolean;
    public CloudIntensity: number;
    public RectangleDifference: string[];
    public Layer: string = '';
    public VertexPoints: AnnotPoint[]; // for line, polyline, and polygon annotations
    public LineHeadStart: string; // only for line and polyline annotations
    public LineHeadEnd: string; // only for line and polyline annotations
    public IsLocked: boolean;
    public AnnotName: string;
    public Comments: PopupAnnotationBase[];
    public State: string;
    public StateModel: string;
    public AnnotType: string;
    public EnableShapeLabel: boolean;
    public LabelContent: string;
    public LabelFillColor: string;
    public LabelBorderColor: string;
    public FontColor: string;
    public FontSize: number;
    public FontFamily: string;
    public CustomData: { [key: string]: unknown };
    /**
     * The label bounds: `AnnotBounds` until the label is laid out, then the
     * rectangle computed by `calculateLabelBoundsFromLoadedDocument`.
     */
    public LabelBounds: AnnotBounds | IRectangleAnnotation;
    public LabelSettings: ShapeLabelSettingsModel;
    public AnnotationSettings: AnnotationSettingsModel;
    public AllowedInteractions: string[];
    public IsPrint: boolean;
    public ExistingCustomData: string;
    public AnnotationRotation: number;
    public ShapeLabelName: string;
    public hasPdfAppearance: boolean = false;
    public templateAppearanceImage: HTMLImageElement;
    public isAppearanceStale: boolean = false;
    public templateAppearanceId: string = null;
    public CreatedDate: string;
    public Status: AnnotationStatus;
    public Rotate: number;
    public OriginalName: string;
    // The shape payload carries these lowercase runtime fields that the shape module
    // serialises during export (stringifyShapeAnnotation) and during dash-array updates.
    public borderDashArray: number | number[];
    public bounds: PdfBoundsModel;
    public strokeColor: string;
    public fillColor: string;
    public vertexPoints: AnnotPoint[] | PointModel[];
    public rectangleDifference: string[];
    public enableShapeLabel: boolean;
    public labelBounds: AnnotBounds | PdfBoundsModel;
    public labelFillColor: string;
    public labelBorderColor: string;
    public labelSettings: ShapeLabelSettingsModel;
    public fontColor: string;
    // The shape module resolves these lowercase runtime fields while the imported
    // annotation is rendered (renderShapeAnnotations / updateShapeAnnotationCollections).
    public allowedInteractions: AllowedInteraction[];
    public annotationAddMode: string;
    constructor(shapeAnnotation: ShapeAnnotationBase) {
        this.LabelBounds = new AnnotBounds(0, 0, 0, 0);
        this.LabelContent = null;
        this.LabelFillColor = null;
        this.LabelBorderColor = null;
        this.LabelSettings = null;
        this.FontColor = null;
        this.FontSize = 0;
        this.FontFamily = null;
        this.AnnotationSettings = null;
        this.AnnotationSelectorSettings = null;
        this.VertexPoints = null;
        this.CustomData = null;
        this.ExistingCustomData = null;
        this.IsPrint = true;
        this.AllowedInteractions = null;
        this.AnnotationRotation = 0;
        this.Author = shapeAnnotation.Author;
        this.AnnotationSelectorSettings = shapeAnnotation.AnnotationSelectorSettings;
        this.BorderDashArray = shapeAnnotation.BorderDashArray;
        this.BorderStyle = shapeAnnotation.BorderStyle;
        this.Bounds = shapeAnnotation.Bounds;
        this.CloudIntensity = shapeAnnotation.CloudIntensity;
        this.FillColor = shapeAnnotation.FillColor;
        this.IsCloudShape = shapeAnnotation.IsCloudShape;
        this.IsLocked = shapeAnnotation.IsLocked;
        this.LineHeadEnd = shapeAnnotation.LineHeadEnd;
        this.LineHeadStart = shapeAnnotation.LineHeadStart;
        this.ModifiedDate = shapeAnnotation.ModifiedDate;
        this.Note = shapeAnnotation.Note;
        this.Opacity = shapeAnnotation.Opacity;
        this.RectangleDifference = shapeAnnotation.RectangleDifference;
        this.Layer = '';
        this.RotateAngle = shapeAnnotation.RotateAngle;
        this.ShapeAnnotationType = shapeAnnotation.ShapeAnnotationType;
        this.StrokeColor = shapeAnnotation.StrokeColor;
        this.Subject = shapeAnnotation.Subject;
        this.Thickness = shapeAnnotation.Thickness;
        this.VertexPoints = shapeAnnotation.VertexPoints;
        this.AnnotName = shapeAnnotation.AnnotName;
        this.Comments = shapeAnnotation.Comments;
        this.State = shapeAnnotation.State;
        this.StateModel = shapeAnnotation.StateModel;
        this.AnnotType = 'shape_measure';
        this.AnnotationSettings = shapeAnnotation.AnnotationSettings;
        this.EnableShapeLabel = shapeAnnotation.EnableShapeLabel;
        this.AllowedInteractions = shapeAnnotation.AllowedInteractions;
        this.AnnotationRotation = shapeAnnotation.AnnotationRotation;
        this.hasPdfAppearance = shapeAnnotation.hasPdfAppearance;
        this.templateAppearanceImage = shapeAnnotation.templateAppearanceImage;
        this.templateAppearanceId = shapeAnnotation.templateAppearanceId;
        this.isAppearanceStale = shapeAnnotation.isAppearanceStale;
        if (shapeAnnotation.EnableShapeLabel === true) {
            this.LabelContent = shapeAnnotation.LabelContent;
            this.LabelFillColor = shapeAnnotation.LabelFillColor;
            this.FontColor = shapeAnnotation.FontColor;
            this.LabelBorderColor = shapeAnnotation.LabelBorderColor;
            this.FontSize = shapeAnnotation.FontSize;
            this.LabelSettings = shapeAnnotation.LabelSettings;
            this.LabelBounds = shapeAnnotation.LabelBounds;
        }
    }
    public Indent: string;
    public Caption: boolean;
    public CaptionPosition: string;
    public LeaderLineExtension: number;
    public LeaderLength: number;
    public LeaderLineOffset: number;
    public Calibrate: Measure;
}

/**
 *
 * @hidden
 */
export class SignatureAnnotationBase{
    public AnnotationType: string;
    public Bounds: IRectangleBoundsShape;
    public AnnotationIndex: number;
    public Opacity: number;
    public StrokeColor: string;
    public Thickness: number;
    public PathData: string = null;
    public PageNumber: number;
    public SignatureName: string;
    public ExistingCustomData: string = null;
    public FontFamily: string;
    public FontSize: number;
    public hasPdfAppearance: boolean = false;
    public templateAppearanceImage: HTMLImageElement;
    public isAppearanceStale: boolean = false;
    public templateAppearanceId: string = null;
}

/**
 *
 * @hidden
 */
export class Measure {
    public Ratio: string = '';
    public X: NumberFormat[] = [];
    public Distance: NumberFormat[] = [];
    public Area: NumberFormat[]  = [];
    public Angle: NumberFormat[] = [];
    public Volume: NumberFormat[] = [];
    public TargetUnitConversion: number = 0;
    public Depth: number = 0;
}

/**
 *
 * @hidden
 */
export class NumberFormat {
    public Unit: string;
    public ConversionFactor: number;
    public FractionalType: string;
    public Denominator: number;
    public FormatDenominator: boolean;
    constructor() {
        this.Unit = '';
        this.ConversionFactor = 0;
        this.FractionalType = '';
        this.Denominator = 0;
        this.FormatDenominator = false;
    }
}

/**
 *
 * @hidden
 */
export class PopupAnnotationBase {
    public Author: string;
    public AnnotationIndex: number;
    public AnnotationSelectorSettings: AnnotationSelectorSettingsModel;
    public ModifiedDate: string;
    public Subject: string;
    public IsLock: boolean;
    public IsCommentLock: boolean;
    public AnnotationFlags: string;
    public Note: string;
    public Type: string;
    public SubType: string;
    public AnnotName: string;
    public Icon: string;
    public CommentsIndex: number;
    public Comments: PopupAnnotationBase[];
    public State: string;
    public StateModel: string;
    public Opacity: number;
    public StrokeColor: string;
    public Color: AnnotColor;
    public Reference: _PdfReference;
    public AnnotType: string;
    public CustomData: { [key: string]: unknown };
    public AnnotationSettings: AnnotationSettingsModel;
    public IsPrint: boolean;
    public ExistingCustomData: string;
    public Bounds: AnnotBounds;
    public Size: SizeBase;
    public IsLocked: boolean;
    public hasPdfAppearance: boolean = false;
    public templateAppearanceImage: HTMLImageElement;
    public isAppearanceStale: boolean = false;
    public templateAppearanceId: string = null;
    public Layer: string = '';
    constructor() {
        this.AnnotationFlags = null;
        this.AnnotationSelectorSettings = null;
        this.AnnotationSettings = null;
        this.ExistingCustomData = null;
        this.CustomData = null;
        this.IsPrint = false;
    }
}

/**
 *
 * @hidden
 */
export class TextMarkupAnnotationBase{
    TextMarkupAnnotationType: string;
    AnnotationIndex: number;
    AnnotationSelectorSettings: AnnotationSelectorSettingsModel;
    Author: string;
    ModifiedDate: string;
    Subject: string;
    Note: string;
    IsCommentLock: boolean;
    Bounds: AnnotBounds[];
    Color: string;
    Opacity: number;
    Rect: RectangleBase;
    AnnotName: string;
    Comments: PopupAnnotationBase[];
    State: string;
    StateModel: string;
    AnnotType: string;
    CustomData: { [key: string]: unknown };
    ExistingCustomData: string;
    IsMultiSelect: boolean;
    AnnotNameCollection: string[];
    AnnotpageNumbers: number[];
    AnnotationSettings: AnnotationSettingsModel;
    AllowedInteractions: string[];
    IsPrint: boolean;
    IsLocked: boolean;
    TextMarkupContent: string;
    AnnotationRotation: number;
    Layer: string = '';
    hasPdfAppearance: boolean = false;
    templateAppearanceImage: HTMLImageElement;
    isAppearanceStale: boolean = false;
    templateAppearanceId: string = null;
    // The text markup payload also carries the rotation, the client-side interaction list and
    // the annotation identity fields that the redaction module reads while importing.
    public Rotate: number;
    public textMarkupContent: string;
    public allowedInteractions: AllowedInteraction[];
    public annotationAddMode: string;
    public annotName: string;
    public shapeAnnotationType: string;
    constructor() {
        this.AnnotationSelectorSettings = null;
        this.AnnotationSettings = null;
        this.ExistingCustomData = null;
        this.CustomData = null;
        this.IsPrint = true;
        this.IsMultiSelect = false;
        this.AnnotpageNumbers = null;
        this.AnnotNameCollection = null;
    }
}

/**
 *
 * @hidden
 */
export class PdfLayer {
    //PdfLayer
}

/**
 *
 * @hidden
 */
export class AnnotPoint {
    public X: number;
    public Y: number;
    constructor(_X: number, _Y: number) {
        this.X = _X;
        this.Y = _Y;
    }
}

/**
 *
 * @hidden
 */
export class AnnotBounds {
    public X: number;
    public Y: number;
    public Width: number;
    public Height: number;
    public Location: {
        X: number;
        Y: number;
    };
    public Size: SizeBase;
    public Left: number;
    public Top: number;
    public Right: number;
    public Bottom: number;
    constructor(_X: number, _Y: number, _Width: number, _Height: number) {
        this.X = _X;
        this.Y = _Y;
        this.Width = _Width;
        this.Height = _Height;
        this.Location = {
            X: _X,
            Y: _Y
        };
        this.Size = {
            IsEmpty: false,
            Width: _Width,
            Height: _Height
        };
        this.Left = _X;
        this.Top = _Y;
        this.Right = _X + _Width;
        this.Bottom = _Y + _Height;
    }
}

/**
 *
 * @hidden
 */
export class AnnotColor {
    public R: number;
    public G: number;
    public B: number;
    public IsEmpty: boolean = true;
    constructor(_R: number, _G: number, _B: number) {
        this.R = _R;
        this.G = _G;
        this.B = _B;
        if (this.R !== 0 || this.G !== 0 || this.B !== 0) {
            this.IsEmpty = false;
        }
    }
}

/**
 *
 * @hidden
 */
export class FontBase{
    public Bold: boolean;
    public FontFamily : PdfFontFamily;
    public Height: number;
    public Italic: boolean;
    public Name: string;
    public Size: number;
    public Strikeout: boolean;
    public Style: PdfFontStyle;
    public Underline: boolean;
    constructor(pdfFont: PdfFont, fontFamilyString: string) {
        this.Bold = pdfFont.isBold;
        this.FontFamily = (pdfFont as PdfStandardFont)._fontFamily;
        this.Height = pdfFont.height;
        this.Italic = pdfFont.isItalic;
        this.Name = fontFamilyString;
        this.Size = pdfFont.size;
        this.Strikeout = pdfFont.isStrikeout;
        this.Style = pdfFont.style;
        this.Underline = pdfFont.isUnderline;
    }
}

/**
 *
 * @hidden
 */
export class Path {
    points: [number, number][];
    constructor() {
        this.points = [];
    }
    moveTo(x: number, y: number): void {
        this.points.push([x, y]);
    }
    lineTo(x: number, y: number): void {
        this.points.push([x, y]);
    }
    transform(matrix: [number, number, number][]): void {
        this.points = this.points.map(([x, y]: [number, number]): [number, number] => {
            const newX: number = matrix[0][0] * x + matrix[0][1] * y + matrix[0][2];
            const newY: number = matrix[1][0] * x + matrix[1][1] * y + matrix[1][2];
            return [newX, newY];
        });
    }
}

/**
 *
 * @hidden
 */
export class RectangleBase{
    /**
     * Value of `left`.
     *
     * @private
     */
    left: number;
    /**
     * Value of `top`.
     *
     * @private
     */
    top: number;
    /**
     * Value of `right`.
     *
     * @private
     */
    right: number;
    /**
     * Value of `bottom`.
     *
     * @private
     */
    bottom: number;
    /**
     * @param {number} left - left
     * @param {number} top - top
     * @param {number} right - right
     * @param {number} bottom - bottom
     * @private
     */
    constructor(left: number, top: number, right: number, bottom: number){
        this.left = left;
        this.top = top;
        this.right = right;
        this.bottom = bottom;
        this.width = right - left;
        this.height = bottom - top;
    }
    /**
     * Gets a value of width
     */
    readonly width: number;
    /**
     * Gets a value of height
     */
    readonly height: number;
}
