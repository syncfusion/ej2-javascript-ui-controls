import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { PdfViewer, PdfViewerBase, IRectBounds } from '../index';
import {AnnotationRenderer, ShapeAnnotationBase, PopupAnnotationBase, FreeTextAnnotationBase, MeasureShapeAnnotationBase, TextMarkupAnnotationBase, SignatureAnnotationBase, InkSignatureAnnotation, ImageStructureBase, RedactionAnnotationBase, LinkAnnotationBase  } from './index';
import { PdfDocument, PdfPage, PdfRotationAngle, PdfSquareAnnotation, PdfAnnotationFlag, PdfPopupAnnotation, PdfFreeTextAnnotation, PdfRubberStampAnnotation, PdfTextMarkupAnnotation, PdfInkAnnotation, PdfLineAnnotation, PdfRectangleAnnotation, PdfCircleAnnotation, PdfEllipseAnnotation, PdfPolygonAnnotation, PdfPolyLineAnnotation , PdfAnnotation, PdfAnnotationCollection, PdfAngleMeasurementAnnotation, _PdfDictionary, PdfRubberStampAnnotationIcon, PdfAnnotationState, PdfAnnotationStateModel, _ContentParser, _stringToBytes, _PdfRecord, _encode, _PdfBaseStream, PdfPageSettings, PdfMargins, PdfTemplate, _annotationFlagsToString, PdfRedactionAnnotation, PdfDocumentLinkAnnotation, PdfUriAnnotation, PdfTextWebLinkAnnotation, Rectangle } from '@syncfusion/ej2-pdf';
import { Matrix, Rect, Size } from './../ej2-drawings/index';
import { TaskPriorityLevel } from '../base/pdfviewer-utlis';
import { IPageAnnotations, IStampAnnotation } from '../annotation';
import { AnnotBounds } from './annotation-renderer';
import { PdfRenderedFields } from './form-fields-base';
import { AnnotationSelectorSettingsModel, AnnotationSettingsModel } from '../pdfviewer-model';

/**
 * A value of the JSON text that `PdfTemplate._appearance` holds (the serialized
 * appearance stream of a rubber stamp). `JSON.parse` can only produce these
 * shapes, so the appearance is walked with this structural type.
 *
 * @hidden
 */
type PdfJsonPrimitive = string | number | boolean | null;

/**
 * A JSON object of the serialized appearance stream.
 *
 * @hidden
 */
interface IPdfJsonObject {
    [key: string]: PdfJsonValue;
}

/**
 * @hidden
 */
interface PdfJsonValueArray extends Array<PdfJsonValue> {
    readonly length: number;
}

/**
 * Any JSON value of the serialized appearance stream.
 *
 * @hidden
 */
type PdfJsonValue = PdfJsonPrimitive | IPdfJsonObject | PdfJsonValueArray;


/**
 * PageRenderer
 *
 * @hidden
 */
export class PageRenderer{
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;
    /**
     * @private
     */
    public shapeAnnotationList: ShapeAnnotationBase[] = [];
    /**
     * @private
     */
    public linkAnnotationList: LinkAnnotationBase[] = [];
    /**
     * @private
     */
    public redactionAnnotationList: RedactionAnnotationBase[] = [];
    /**
     * @private
     */
    public textMarkupAnnotationList: TextMarkupAnnotationBase [] = [];
    /**
     * @private
     */
    public measureAnnotationList: MeasureShapeAnnotationBase[] = [];
    /**
     * @private
     */
    public stickyAnnotationList: PopupAnnotationBase [] = [];
    /**
     * @private
     */
    public rubberStampAnnotationList: StampAnnotationBase[] = [];
    /**
     * @private
     */
    public freeTextAnnotationList: FreeTextAnnotationBase[] = [];
    /**
     * @private
     */
    public signatureAnnotationList: SignatureAnnotationBase[] = [];
    /**
     * @private
     */
    public signatureInkAnnotationList: InkSignatureAnnotation[] = [];
    /**
     * @private
     */
    public annotationOrder: (ShapeAnnotationBase | MeasureShapeAnnotationBase | TextMarkupAnnotationBase |
    FreeTextAnnotationBase | PopupAnnotationBase | LinkAnnotationBase | RedactionAnnotationBase |
    SignatureAnnotationBase | InkSignatureAnnotation | StampAnnotationBase)[] = [];
    /**
     * @private
     */
    public hyperlinks: string[] = [];
    /**
     * @private
     */
    public imageData: string = '';
    /**
     * @private
     */
    public isMaskedImage: boolean = false;
    /**
     * @private
     */
    public hyperlinkBounds: AnnotBounds[] = [];
    /**
     * @private
     */
    public annotationDestPage: number[] = [];
    /**
     * @private
     */
    public annotationList: AnnotBounds[] = [];
    /**
     * @private
     */
    public annotationYPosition: number[] = [];
    /**
     * @private
     */
    public annotationXPosition: number[] = [];
    /**
     * @private
     */
    public linkPageZoom: number[] = [];
    /**
     * @private
     */
    public digitalSignaturePresent: boolean = false;
    private annotationCount: number = 0;
    /**
     * @private
     */
    public isAnnotationPresent: boolean = false;
    /**
     *
     * @private
     */
    public htmldata: Record<string, string | number | boolean>[] = [];
    /**
     *
     * @private
     */
    public renderingMode: number = 0;
    private textString: string = '';
    private currentFont: string;
    private baseFont: string = '';
    private fontSize: number = 0;
    /**
     *
     * @private
     */
    public Imagedata: string;
    private IsMaskedImage: boolean;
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
     * @param {number} pageNumber - pageNumber
     * @param {Size} pageSize - pageSize
     * @param {boolean} [skipLinkAnnotations] - Indicates whether to skip loading link annotations.
     * @private
     * @returns {void}
     */
    public exportAnnotationComments(pageNumber: number, pageSize: Size, skipLinkAnnotations?: boolean): {
        shapeAnnotation: ShapeAnnotationBase[];
        textMarkupAnnotation: TextMarkupAnnotationBase[];
        measureShapeAnnotation: MeasureShapeAnnotationBase[];
        stampAnnotations: StampAnnotationBase[];
        stickyNotesAnnotation: PopupAnnotationBase[];
        freeTextAnnotation: FreeTextAnnotationBase[];
        signatureAnnotation: SignatureAnnotationBase[];
        signatureInkAnnotation: InkSignatureAnnotation[];
        redactionAnnotation: RedactionAnnotationBase[];
        linkAnnotation: LinkAnnotationBase[];
        annotationOrder: (ShapeAnnotationBase | MeasureShapeAnnotationBase | TextMarkupAnnotationBase |
        FreeTextAnnotationBase | PopupAnnotationBase | LinkAnnotationBase | RedactionAnnotationBase |
        SignatureAnnotationBase | InkSignatureAnnotation | StampAnnotationBase)[];
    }{
        const page: PdfPage = this.pdfViewer.pdfRendererModule.loadedDocument.getPage(parseInt(pageNumber.toString(), 10));
        const pageRotation: PdfRotationAngle = page.rotation;
        return this.getAnnotationFromPDF(pageSize.height, pageSize.width, pageNumber, pageRotation , skipLinkAnnotations);
    }

    private IsStampExist(subject: string): boolean {
        switch (subject.trim()) {
        case 'Approved':
        case 'Not Approved':
        case 'Confidential':
        case 'Draft':
        case 'Final':
        case 'Completed':
        case 'For Public Release':
        case 'Not For Public Release':
        case 'For Comment':
        case 'Void':
        case 'Preliminary Results':
        case 'Information Only':
        case 'Witness':
        case 'Initial Here':
        case 'Sign Here':
        case 'Accepted':
        case 'Rejected':
        case 'Revised':
        case 'Reviewed':
        case 'Received':
            return true;
        default:
            return false;
        }
    }

    private getAnnotationFromPDF(height: number, width: number, pageNumber: number, pageRotation: number,
                                 skipLinkAnnotations?: boolean): {
            shapeAnnotation: ShapeAnnotationBase[];
            textMarkupAnnotation: TextMarkupAnnotationBase[];
            measureShapeAnnotation: MeasureShapeAnnotationBase[];
            stampAnnotations: StampAnnotationBase[];
            stickyNotesAnnotation: PopupAnnotationBase[];
            freeTextAnnotation: FreeTextAnnotationBase[];
            signatureAnnotation: SignatureAnnotationBase[];
            signatureInkAnnotation: InkSignatureAnnotation[];
            redactionAnnotation: RedactionAnnotationBase[];
            linkAnnotation: LinkAnnotationBase[];
            annotationOrder: (ShapeAnnotationBase | MeasureShapeAnnotationBase | TextMarkupAnnotationBase |
            FreeTextAnnotationBase | PopupAnnotationBase | LinkAnnotationBase | RedactionAnnotationBase |
            SignatureAnnotationBase | InkSignatureAnnotation | StampAnnotationBase)[];
        }{
        const loadedPage: PdfPage = this.pdfViewer.pdfRendererModule.loadedDocument.getPage(parseInt(pageNumber.toString(), 10));
        const annotRenderer: AnnotationRenderer = new AnnotationRenderer(this.pdfViewer, this.pdfViewerBase);
        const textLabelCollection: string[] = [];
        let loadedFreetextAnnotations: PdfFreeTextAnnotation[] = [];
        this.isAnnotationPresent = false;
        if (loadedPage != null ){
            loadedFreetextAnnotations = this.getAllFreeTextAnnotations(loadedPage.annotations);
            this.annotationCount = 0;
            if (loadedPage.annotations != null && loadedPage.annotations.count > 0){
                this.isAnnotationPresent = true;
                for (let i: number = 0; i < loadedPage.annotations.count; i++) {
                    const annotation: PdfAnnotation = loadedPage.annotations.at(i);
                    if (annotation instanceof PdfTextMarkupAnnotation) {
                        try {
                            const textMarkup: TextMarkupAnnotationBase =
                                annotRenderer.loadTextMarkupAnnotation((annotation as PdfTextMarkupAnnotation), height,
                                                                       width, pageRotation, loadedPage, i);
                            this.pdfViewerBase.pdfAnnotationList.push({
                                annotationIndex: i,
                                annotation: annotation,
                                pageIndex: pageNumber
                            });
                            this.textMarkupAnnotationList[this.textMarkupAnnotationList.length] = textMarkup;
                            this.annotationOrder[this.annotationOrder.length] = textMarkup;
                            const name: string = this.textMarkupAnnotationList[this.textMarkupAnnotationList.length - 1].AnnotName;
                            if (isNullOrUndefined(name) || name === '') {
                                this.textMarkupAnnotationList[this.textMarkupAnnotationList.length - 1].AnnotName =
                                    this.setAnnotationName(pageNumber);
                            }
                        } catch (error) {
                            console.error(error.message);
                        }
                    }
                    else if (annotation instanceof PdfLineAnnotation) {
                        try{
                            const shapeLabel: PdfFreeTextAnnotation = this.getShapeFreeText((annotation as PdfLineAnnotation).name,
                                                                                            loadedFreetextAnnotations);
                            if (!isNullOrUndefined(shapeLabel)) {
                                textLabelCollection.push(shapeLabel.name);
                            }
                            const shapes: ShapeAnnotationBase = annotRenderer.loadLineAnnotation(annotation as PdfLineAnnotation,
                                                                                                 height, width, pageRotation,
                                                                                                 shapeLabel, i);
                            if (!isNullOrUndefined(shapeLabel)) {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber,
                                    shapeLabelName: shapeLabel.name
                                });
                            }
                            else {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                            }
                            const name: string = shapes.AnnotName;
                            if (isNullOrUndefined(name) || name === '') {
                                shapes.AnnotName = this.setAnnotationName(pageNumber);
                            }
                            if (!isNullOrUndefined(shapes)) {
                                if (shapes instanceof MeasureShapeAnnotationBase) {
                                    this.measureAnnotationList[this.measureAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                                else if (shapes instanceof ShapeAnnotationBase) {
                                    this.shapeAnnotationList[this.shapeAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                            }
                        } catch (error) {
                            console.error(error.message);
                        }
                    }
                    else if (annotation instanceof PdfSquareAnnotation || annotation instanceof PdfRectangleAnnotation) {
                        try {
                            const shapeLabel: PdfFreeTextAnnotation = this.getShapeFreeText((annotation as PdfSquareAnnotation).name,
                                                                                            loadedFreetextAnnotations);
                            if (!isNullOrUndefined(shapeLabel)) {
                                textLabelCollection.push(shapeLabel.name);
                            }
                            const shapes: ShapeAnnotationBase = annotRenderer.loadSquareAnnotation(annotation as PdfSquareAnnotation,
                                                                                                   height, width, pageRotation,
                                                                                                   shapeLabel, i);
                            if (!isNullOrUndefined(shapeLabel)) {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber,
                                    shapeLabelName: shapeLabel.name
                                });
                            }
                            else {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                            }
                            const name: string = shapes.AnnotName;
                            if (isNullOrUndefined(name) || name === '') {
                                shapes.AnnotName = this.setAnnotationName(pageNumber);
                            }
                            if (!isNullOrUndefined(shapes)) {
                                if (shapes instanceof MeasureShapeAnnotationBase) {
                                    this.measureAnnotationList[this.measureAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                                else if (shapes instanceof ShapeAnnotationBase) {
                                    this.shapeAnnotationList[this.shapeAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                            }
                        } catch (error) {
                            console.error(error.message);
                        }
                    }
                    else if (!skipLinkAnnotations && (annotation instanceof PdfUriAnnotation ||
                             annotation instanceof PdfTextWebLinkAnnotation ||
                             annotation instanceof PdfDocumentLinkAnnotation)) {
                        try {
                            const links: LinkAnnotationBase = annotRenderer.loadLinkAnnotation(annotation,
                                                                                               height, width, pageRotation, pageNumber, i);
                            this.pdfViewerBase.pdfAnnotationList.push({
                                annotationIndex: i,
                                annotation: annotation,
                                pageIndex: pageNumber
                            });
                            const name: string = links.AnnotName;
                            if (isNullOrUndefined(name) || name === '') {
                                links.AnnotName = this.setAnnotationName(pageNumber);
                            }
                            if (!isNullOrUndefined(links)) {
                                if (links instanceof LinkAnnotationBase) {
                                    this.linkAnnotationList[this.linkAnnotationList.length] = links;
                                    this.annotationOrder[this.annotationOrder.length] = links;
                                }
                            }
                        } catch (error) {
                            console.error(error.message);
                        }
                    }
                    else if (annotation instanceof PdfCircleAnnotation) {
                        try {
                            const shapeLabel: PdfFreeTextAnnotation = this.getShapeFreeText((annotation as PdfCircleAnnotation).name,
                                                                                            loadedFreetextAnnotations);
                            if (!isNullOrUndefined(shapeLabel)) {
                                textLabelCollection.push(shapeLabel.name);
                            }
                            const shapes: ShapeAnnotationBase = annotRenderer.loadEllipseAnnotation(annotation as PdfCircleAnnotation,
                                                                                                    height, width, pageRotation,
                                                                                                    shapeLabel, i);
                            if (!isNullOrUndefined(shapeLabel)) {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber,
                                    shapeLabelName: shapeLabel.name
                                });
                            }
                            else {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                            }
                            if (!isNullOrUndefined(shapes)) {
                                if (shapes instanceof MeasureShapeAnnotationBase) {
                                    this.measureAnnotationList[this.measureAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                                else if (shapes instanceof ShapeAnnotationBase) {
                                    this.shapeAnnotationList[this.shapeAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                            }
                        } catch (error) {
                            console.error(error.message);
                        }
                    }
                    else if (annotation instanceof PdfEllipseAnnotation) {
                        try {
                            const shapeLabel: PdfFreeTextAnnotation = this.getShapeFreeText((annotation as PdfCircleAnnotation).name,
                                                                                            loadedFreetextAnnotations);
                            if (!isNullOrUndefined(shapeLabel)) {
                                textLabelCollection.push(shapeLabel.name);
                            }
                            const shapes: ShapeAnnotationBase = annotRenderer.loadEllipseAnnotation(annotation as PdfCircleAnnotation,
                                                                                                    height, width, pageRotation,
                                                                                                    shapeLabel, i);
                            if (!isNullOrUndefined(shapeLabel)) {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber,
                                    shapeLabelName: shapeLabel.name
                                });
                            }
                            else {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                            }
                            if (!isNullOrUndefined(shapes)) {
                                if (shapes instanceof MeasureShapeAnnotationBase) {
                                    this.measureAnnotationList[this.measureAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                                else if (shapes instanceof ShapeAnnotationBase) {
                                    this.shapeAnnotationList[this.shapeAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                            }
                        } catch (error) {
                            console.error(error.message);
                        }
                    }
                    else if (annotation instanceof PdfPolygonAnnotation) {
                        try {
                            const shapeLabel: PdfFreeTextAnnotation = this.getShapeFreeText((annotation as PdfPolygonAnnotation).name,
                                                                                            loadedFreetextAnnotations);
                            if (!isNullOrUndefined(shapeLabel)) {
                                textLabelCollection.push(shapeLabel.name);
                            }
                            const shapes: ShapeAnnotationBase = annotRenderer.loadPolygonAnnotation(annotation as PdfPolygonAnnotation,
                                                                                                    height, width, pageRotation,
                                                                                                    shapeLabel, i);
                            if (!isNullOrUndefined(shapeLabel)) {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber,
                                    shapeLabelName: shapeLabel.name
                                });
                            }
                            else {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                            }
                            const name: string = shapes.AnnotName;
                            if (isNullOrUndefined(name) || name === '') {
                                shapes.AnnotName = this.setAnnotationName(pageNumber);
                            }
                            if (!isNullOrUndefined(shapes)) {
                                if (shapes instanceof MeasureShapeAnnotationBase) {
                                    this.measureAnnotationList[this.measureAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                                else if (shapes instanceof ShapeAnnotationBase) {
                                    this.shapeAnnotationList[this.shapeAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                            }
                        } catch (error) {
                            console.error(error.message);
                        }
                    }
                    else if (annotation instanceof PdfPolyLineAnnotation || annotation instanceof PdfAngleMeasurementAnnotation) {
                        try {
                            const shapeLabel: PdfFreeTextAnnotation = this.getShapeFreeText((annotation as PdfPolyLineAnnotation).name,
                                                                                            loadedFreetextAnnotations);
                            if (!isNullOrUndefined(shapeLabel)) {
                                textLabelCollection.push(shapeLabel.name);
                            }
                            const shapes: ShapeAnnotationBase = annotRenderer.loadPolylineAnnotation(annotation as PdfPolyLineAnnotation,
                                                                                                     height, width,
                                                                                                     pageRotation, shapeLabel, i);
                            if (!isNullOrUndefined(shapeLabel)) {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber,
                                    shapeLabelName: shapeLabel.name
                                });
                            }
                            else {
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                            }
                            const name: string = shapes.AnnotName;
                            if (isNullOrUndefined(name) || name === '') {
                                shapes.AnnotName = this.setAnnotationName(pageNumber);
                            }
                            if (!isNullOrUndefined(shapes)) {
                                if (shapes instanceof MeasureShapeAnnotationBase) {
                                    this.measureAnnotationList[this.measureAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                                else if (shapes instanceof ShapeAnnotationBase) {
                                    this.shapeAnnotationList[this.shapeAnnotationList.length] = shapes;
                                    this.annotationOrder[this.annotationOrder.length] = shapes;
                                }
                            }
                        } catch (error) {
                            console.error(error.message);
                        }
                    }
                    else if (annotation instanceof PdfRedactionAnnotation) {
                        try {
                            const redaction: RedactionAnnotationBase = annotRenderer.loadRedactionAnnotation(
                                annotation as PdfRedactionAnnotation, height, width, pageRotation, loadedPage, i);
                            this.pdfViewerBase.pdfAnnotationList.push({
                                annotationIndex: i,
                                annotation: annotation,
                                pageIndex: pageNumber
                            });
                            const name: string = redaction.AnnotName;
                            if (isNullOrUndefined(name) || name === '') {
                                redaction.AnnotName = this.setAnnotationName(pageNumber);
                            }
                            if (!isNullOrUndefined(redaction)) {
                                this.redactionAnnotationList[this.redactionAnnotationList.length] = redaction;
                                this.annotationOrder[this.annotationOrder.length] = redaction;
                            }
                        } catch (error) {
                            console.error(error.message);
                        }
                    }
                    if (annotation instanceof PdfRubberStampAnnotation) {
                        try {
                            this.htmldata = [];
                            const stampAnnotation: PdfRubberStampAnnotation = annotation as PdfRubberStampAnnotation;
                            const pdfRenderedFormFields: PdfRenderedFields[] = [];
                            for (const formfield of this.pdfViewer.pdfRendererModule.formFieldsBase.PdfRenderedFormFields) {
                                if (formfield.ActualFieldName === stampAnnotation._dictionary._map.T) {
                                    pdfRenderedFormFields.push(formfield);
                                    break;
                                }
                            }
                            if (stampAnnotation._dictionary.has('T') && this.checkName(stampAnnotation)) {
                                this.signatureAnnotationList.push(annotRenderer.loadSignatureImage(stampAnnotation, pageNumber, i));
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                            }
                            else if (stampAnnotation._dictionary.has('M') || (stampAnnotation._dictionary.has('NM') ||
                                stampAnnotation._dictionary.has('Name') && !stampAnnotation._dictionary.has('F') ||
                                (!stampAnnotation._dictionary.has('NM') && !stampAnnotation._dictionary.has('T'))) ||
                                isNullOrUndefined(pdfRenderedFormFields[0]) || !this.pdfViewerBase.isSignatureWithInRect(
                                this.pdfViewerBase.canvasRectArray(pdfRenderedFormFields[0].LineBounds),
                                this.pdfViewerBase.canvasRectArray(stampAnnotation.bounds))) {
                                const rubberStampAnnotation: StampAnnotationBase = new StampAnnotationBase();
                                rubberStampAnnotation.Author = stampAnnotation.author;
                                rubberStampAnnotation.Subject = stampAnnotation.subject;
                                rubberStampAnnotation.AnnotName = stampAnnotation.name;
                                annotRenderer.ensureUniqueAnnotName(rubberStampAnnotation);
                                if (rubberStampAnnotation.AnnotName === '' || isNullOrUndefined(rubberStampAnnotation.AnnotName)) {
                                    rubberStampAnnotation.AnnotName = this.setAnnotationName(pageNumber);
                                }
                                if (annotation._dictionary.has('rotateAngle')) {
                                    const rotateAngle: string[] = annotation._dictionary.get('rotateAngle');
                                    if (rotateAngle !== undefined) {
                                        // The rotateAngle will get as 1, 2 and 3 To save in RotateAngle multiplying with 90.
                                        rubberStampAnnotation.RotateAngle = parseInt(rotateAngle[0], 10) * 90;
                                    }
                                } else {
                                    // If the rotate angle is not specified in the annotation dictionary, then calculate it based on the page rotation.
                                    rubberStampAnnotation.RotateAngle = 360 - (Math.abs(stampAnnotation.rotate) - (pageRotation * 90));
                                    const rubberStampAnnotationAngle: number = rubberStampAnnotation.RotateAngle;
                                    if (rubberStampAnnotation.RotateAngle >= 360) {
                                        rubberStampAnnotation.RotateAngle = rubberStampAnnotationAngle - 360;
                                    }
                                }
                                rubberStampAnnotation.Rect = this.getBounds(stampAnnotation.bounds, height, width, pageRotation);
                                if (rubberStampAnnotation.Rect.y < 0) {
                                    const cropRect: Rect = new Rect(rubberStampAnnotation.Rect.x,
                                                                    loadedPage.cropBox[1] + rubberStampAnnotation.Rect.y,
                                                                    rubberStampAnnotation.Rect.width,
                                                                    rubberStampAnnotation.Rect.height);
                                    rubberStampAnnotation.Rect = this.getBounds(cropRect, height, width, pageRotation);
                                }
                                rubberStampAnnotation.Icon = stampAnnotation.icon;
                                if (!isNullOrUndefined(stampAnnotation.modifiedDate)){
                                    rubberStampAnnotation.ModifiedDate = this.formatDate(stampAnnotation.modifiedDate);
                                }
                                else{
                                    rubberStampAnnotation.ModifiedDate = this.formatDate(new Date());
                                }
                                rubberStampAnnotation.Opacity = stampAnnotation.opacity;
                                rubberStampAnnotation.pageNumber = pageNumber;
                                const dictionary: _PdfDictionary = annotation._dictionary.get('AP');
                                this.pdfViewerBase.pngData.push(stampAnnotation);
                                rubberStampAnnotation.IsDynamic = false;
                                rubberStampAnnotation.AnnotType = 'stamp';
                                rubberStampAnnotation.AnnotationIndex = i;
                                if (Object.prototype.hasOwnProperty.call(stampAnnotation._dictionary, 'iconName')) {
                                    rubberStampAnnotation.IconName = stampAnnotation.getValues('iconName')[0];
                                } else if (stampAnnotation.subject !== null) {
                                    rubberStampAnnotation.IconName = stampAnnotation.subject;
                                } else {
                                    rubberStampAnnotation.IconName = '';
                                }
                                if (!isNullOrUndefined(stampAnnotation.text)) {
                                    rubberStampAnnotation.Note = stampAnnotation.text;
                                }
                                else {
                                    rubberStampAnnotation.Note = '';
                                }
                                annotRenderer.updateIsLockProperty(rubberStampAnnotation, stampAnnotation);
                                if (stampAnnotation._dictionary.has('AllowedInteractions')) {
                                    const allowedInteractions: string[] = stampAnnotation.getValues('AllowedInteractions');
                                    const text: string = allowedInteractions[0];
                                    rubberStampAnnotation.AllowedInteractions = JSON.parse(text);
                                } else if (stampAnnotation._dictionary.has('allowedinteractions')) {
                                    const allowedInteractions: string[] = stampAnnotation.getValues('allowedinteractions');
                                    const text: string = allowedInteractions[0];
                                    rubberStampAnnotation.AllowedInteractions = JSON.parse(text);
                                }
                                if (rubberStampAnnotation.IsLocked && this.pdfViewer.annotationSettings.allowedInteractions) {
                                    if (this.pdfViewer.stampSettings.isLock === true && this.pdfViewer.stampSettings.allowedInteractions) {
                                        rubberStampAnnotation.AllowedInteractions = this.pdfViewer.stampSettings.allowedInteractions;
                                    }
                                    if (this.pdfViewer.annotationSettings && this.pdfViewer.annotationSettings.isLock === true &&
                                        this.pdfViewer.annotationSettings.allowedInteractions) {
                                        rubberStampAnnotation.AllowedInteractions = this.pdfViewer.annotationSettings.allowedInteractions;
                                    }
                                }
                                if (stampAnnotation._dictionary.has('OC') && !isNullOrUndefined(stampAnnotation.layer)) {
                                    rubberStampAnnotation.Layer = stampAnnotation.layer._layerId;
                                }
                                if (!isNullOrUndefined(stampAnnotation.reviewHistory)) {
                                    for (let i: number = 0; i < stampAnnotation.reviewHistory.count; i++) {
                                        rubberStampAnnotation.State =
                                        this.getStateString(stampAnnotation.reviewHistory.at(parseInt(i.toString(), 10)).state);
                                        rubberStampAnnotation.StateModel =
                                        this.getStateModelString(stampAnnotation.reviewHistory.at(parseInt(i.toString(), 10)).stateModel);
                                    }
                                }
                                if (rubberStampAnnotation.State == null || rubberStampAnnotation.StateModel == null) {
                                    rubberStampAnnotation.State = 'Unmarked';
                                    rubberStampAnnotation.StateModel = 'None';
                                }
                                rubberStampAnnotation.Comments = new Array<PopupAnnotationBase>();
                                for (let i: number = 0; i < stampAnnotation.comments.count; i++) {
                                    const childComment: PopupAnnotationBase =
                                    annotRenderer.loadPopupAnnotation(stampAnnotation.comments.at(i), height, width,
                                                                      pageRotation, null, i);
                                    rubberStampAnnotation.Comments.push(childComment);
                                    annotRenderer.addChildComments(childComment, rubberStampAnnotation.Comments);
                                }
                                if (annotation._dictionary.has('Name')) {
                                    rubberStampAnnotation.Name = annotation._dictionary.get('Name');
                                    if (annotation._dictionary.get('Name').name && (annotation._dictionary.get('Name').name.includes('#23D') || annotation._dictionary.get('Name').name.includes('#D')) && !(annotation._dictionary.get('Name').name.includes('#Draft'))) {
                                        rubberStampAnnotation.IsDynamic = true;
                                    }
                                }
                                rubberStampAnnotation.IsMaskedImage = this.isMaskedImage;
                                rubberStampAnnotation.Apperarance = this.htmldata;
                                if (stampAnnotation._dictionary.has('CustomData')) {
                                    const customData: string = stampAnnotation._dictionary.get('CustomData');
                                    if ((!isNullOrUndefined(customData) && customData.trim())) {
                                        const ExistingCustomData: string = dictionary.get('CustomData') ? dictionary.get('CustomData') : customData;
                                        if (ExistingCustomData) {
                                            rubberStampAnnotation.CustomData = ExistingCustomData;
                                        }
                                    }
                                }
                                if ((stampAnnotation._dictionary.has('AnnotationSelectorSettings') || stampAnnotation._dictionary.has('annotationselectorsettings')) && (!isNullOrUndefined(stampAnnotation._dictionary.get('AnnotationSelectorSettings') || !isNullOrUndefined(stampAnnotation._dictionary.get('annotationselectorsettings'))))) {
                                    const AnnotationSelectorSettings: string | AnnotationSelectorSettingsModel = stampAnnotation._dictionary.get('AnnotationSelectorSettings') ? stampAnnotation._dictionary.get('AnnotationSelectorSettings') : stampAnnotation._dictionary.get('annotationselectorsettings');
                                    rubberStampAnnotation.AnnotationSelectorSettings =
                                        AnnotationSelectorSettings as AnnotationSelectorSettingsModel;
                                }
                                if (stampAnnotation._dictionary.has('IsPrint')) {
                                    rubberStampAnnotation.IsPrint = stampAnnotation._dictionary.get('IsPrint');
                                }
                                this.rubberStampAnnotationList.push(rubberStampAnnotation);
                                this.annotationOrder.push(rubberStampAnnotation);
                                if (isNullOrUndefined(dictionary)) {
                                    const pdfReference: _PdfBaseStream = annotation._dictionary.get('AP');
                                    if (!isNullOrUndefined(pdfReference) && !isNullOrUndefined(pdfReference.dictionary) && (pdfReference.dictionary.has('N')) ) {
                                        const apDictionary: _PdfDictionary = pdfReference.dictionary;
                                        if (!isNullOrUndefined(apDictionary)) {
                                            const template: PdfTemplate = annotation.createTemplate();
                                            if (template.size.width === 0 || template.size.height === 0 ||
                                                isNullOrUndefined(template._appearance))
                                            {this.findStampImage(annotation); }
                                            else
                                            {this.findStampTemplate(annotation, rubberStampAnnotation, pageRotation,
                                                                    this.annotationOrder.length - 1, template); }
                                        }
                                    }
                                }
                                else if (dictionary.has('N')) {
                                    const template: PdfTemplate = annotation.createTemplate();
                                    if (template.size.width === 0 || template.size.height === 0 || isNullOrUndefined(template._appearance))
                                    {this.findStampImage(annotation); }
                                    else
                                    {this.findStampTemplate(annotation, rubberStampAnnotation, pageRotation,
                                                            this.annotationOrder.length - 1, template); }
                                }
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                            }
                        } catch (error) {
                            return error.message;
                        }

                    }
                    if (annotation instanceof PdfPopupAnnotation) {
                        try {
                            if (!annotation._dictionary.has('IRT')) {
                                const stickyNote: PopupAnnotationBase =
                                annotRenderer.loadPopupAnnotation(annotation as PdfPopupAnnotation, height, width,
                                                                  pageRotation, i, null, true);
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                                this.stickyAnnotationList[this.stickyAnnotationList.length] = stickyNote;
                                this.annotationOrder[this.annotationOrder.length] = stickyNote;
                                const name: string = stickyNote.AnnotName;
                                if (isNullOrUndefined(name) || name === '') {
                                    stickyNote.AnnotName = this.setAnnotationName(pageNumber);
                                }
                            }
                        } catch (error) {
                            return error.message;
                        }
                    }
                    if (annotation instanceof PdfFreeTextAnnotation) {
                        try {
                            const freeTextAnnot: PdfFreeTextAnnotation = annotation as PdfFreeTextAnnotation;
                            const isFreeTextAnnotation: boolean = this.isFreeTextAnnotationType(freeTextAnnot);
                            if (isFreeTextAnnotation) {
                                const isShapeLabelAnnot: boolean = textLabelCollection.some((s: string) => s === freeTextAnnot.name);
                                const freeText: FreeTextAnnotationBase =
                                    annotRenderer.loadFreeTextAnnotation(freeTextAnnot, height, width, pageRotation, loadedPage, i);
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                                if (!isShapeLabelAnnot) {
                                    this.freeTextAnnotationList[this.freeTextAnnotationList.length] = freeText;
                                    this.annotationOrder[this.annotationOrder.length] = freeText;
                                }
                            }
                            else {
                                const freeText: SignatureAnnotationBase =
                                    annotRenderer.loadSignatureText(freeTextAnnot, pageNumber, height, width, pageRotation, i);
                                this.pdfViewerBase.pdfAnnotationList.push({
                                    annotationIndex: i,
                                    annotation: annotation,
                                    pageIndex: pageNumber
                                });
                                if (!freeTextAnnot._dictionary.has('T')) {
                                    this.signatureAnnotationList[this.signatureAnnotationList.length] = freeText;
                                    this.annotationOrder[this.annotationOrder.length] = freeText;
                                }
                                else if (freeTextAnnot._dictionary.has('M')) {
                                    this.signatureAnnotationList[this.signatureAnnotationList.length] = freeText;
                                    this.annotationOrder[this.annotationOrder.length] = freeText;
                                }
                            }
                        } catch (error) {
                            return error.message;
                        }
                    }
                    if (annotation instanceof PdfInkAnnotation) {
                        try {
                            const inkAnnotation: PdfInkAnnotation = annotation as PdfInkAnnotation;
                            const signatureData: SignatureAnnotationBase =
                            annotRenderer.loadSignature(inkAnnotation, height, width, pageRotation, pageNumber, loadedPage, i);
                            const inkSignatureData: InkSignatureAnnotation =
                            annotRenderer.loadInkAnnotation(inkAnnotation, height, width, pageRotation, pageNumber, loadedPage, i);
                            this.pdfViewerBase.pdfAnnotationList.push({
                                annotationIndex: i,
                                annotation: annotation,
                                pageIndex: pageNumber
                            });
                            if (!inkAnnotation._dictionary.has('T')) {
                                this.signatureAnnotationList.push(signatureData);
                                this.annotationOrder.push(signatureData);
                            }
                            else if (inkAnnotation._dictionary.has('NM')) {
                                this.signatureInkAnnotationList.push(inkSignatureData);
                                this.annotationOrder.push(inkSignatureData);
                            }
                            else if (inkAnnotation._dictionary.has('T')) {
                                if (inkAnnotation._dictionary.has('annotationSignature')) {
                                    let canAdd: boolean = true;
                                    canAdd = inkAnnotation.getValues('annotationSignature').length > 0 ? false : true;
                                    if (canAdd) {
                                        this.signatureAnnotationList.push(signatureData);
                                        this.annotationOrder.push(signatureData);
                                    }
                                }
                            }
                            if (!inkAnnotation._dictionary.has('NM') && !inkAnnotation._dictionary.has('annotationSignature') && this.signatureAnnotationList.indexOf(signatureData) === -1) {
                                this.signatureAnnotationList.push(signatureData);
                                this.annotationOrder.push(signatureData);
                            }
                        } catch (error) {
                            return error.message;
                        }
                    }
                }
            }
        }
        return {shapeAnnotation: this.shapeAnnotationList, textMarkupAnnotation : this.textMarkupAnnotationList,
            measureShapeAnnotation : this.measureAnnotationList, stampAnnotations : this.rubberStampAnnotationList,
            stickyNotesAnnotation : this.stickyAnnotationList, freeTextAnnotation: this.freeTextAnnotationList,
            signatureAnnotation: this.signatureAnnotationList, signatureInkAnnotation: this.signatureInkAnnotationList,
            redactionAnnotation: this.redactionAnnotationList, linkAnnotation: this.linkAnnotationList,
            annotationOrder: this.annotationOrder };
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
     * @private
     * @param {PdfAnnotation} annotation - annotation
     * @returns {void}
     */
    public findStampImage(annotation: PdfAnnotation): void {
        const stream: _PdfBaseStream = annotation._dictionary.get('AP').get('N');
        if (!isNullOrUndefined(stream)) {
            const appearance: _PdfBaseStream = stream as _PdfBaseStream;
            if (!isNullOrUndefined(appearance) && typeof appearance.getString === 'function') {
                const data: string = appearance.getString();
                const content: number[] = _stringToBytes(data, true) as number[];
                const parser: _ContentParser = new _ContentParser(content);
                const result: _PdfRecord[] = parser._readContent();
                this.stampAnnoattionRender(result, stream);
            }

        }
    }

    /**
     * @private
     * @param {PdfRubberStampAnnotation} annotation - annotation
     * @param {StampAnnotationBase | PdfRenderedFields} rubberStampAnnotation - rubberStampAnnotation
     * @param {number} pageRotation - pageRotation
     * @param {number} collectionOrder - Gets the collection order
     * @param {PdfTemplate} template - Get the template from the appearance
     * @param {boolean} isFormField - Optional flag indicating whether the annotation is for a form field.
     * @param {string} formFieldName - Optional name of the form field, if applicable.
     * @param {PdfRenderedFields[]} formFieldList - Optional list of form fields, if applicable.
     * @param {number} PageIndex - Optional page index, if applicable.
     * @returns {void}
     */
    public findStampTemplate(annotation: PdfRubberStampAnnotation, rubberStampAnnotation: StampAnnotationBase | PdfRenderedFields,
                             pageRotation: number,
                             collectionOrder: number, template: PdfTemplate, isFormField?: boolean, formFieldName?: string,
                             formFieldList?: PdfRenderedFields[], PageIndex?: number): void {
        // Create a template from the appearance of rubber stamp annotation
        if (isNullOrUndefined(template)) {
            template = annotation.createTemplate();
        }
        // Usage:
        const appearance: PdfJsonValue = JSON.parse(template._appearance);
        // Mutates the object to remove CA/ca everywhere
        this.removeOpacityEntriesInPlace(appearance);

        // If you need a string again:
        template._appearance = JSON.stringify(appearance);
        //Store custom stamp model calss
        (rubberStampAnnotation as StampAnnotationBase).template = template._appearance;
        (rubberStampAnnotation as StampAnnotationBase).templateSize = template.size as Size;
        const stampDocument: PdfDocument = new PdfDocument(this.readFromResources());
        // Add a new page with template size and no margins
        const pageSettings: PdfPageSettings = new PdfPageSettings();
        pageSettings.margins = new PdfMargins(0);
        // pageSettings.rotation = this.getPageRotation(annotation);
        pageSettings.rotation = pageRotation;
        pageSettings.size =
        {
            width: (template.size.width + annotation.border.width * 2.3),
            height: (template.size.height + annotation.border.width * 2.3)
        };
        const page: PdfPage = stampDocument.addPage(pageSettings);
        // Draw template into new page graphics
        page.graphics.drawTemplate(template, { x: 1, y: 1, width: template.size.width, height: template.size.height });
        // Remove existing PDF page at index 0
        stampDocument.removePage(0);
        // Save the PDF document which have appearance template
        let data: string = 'data:application/pdf;base64,' + _encode(stampDocument.save());
        data = this.pdfViewerBase.checkDocumentData(data, false);
        const fileByteArray: Uint8Array = this.pdfViewerBase.convertBase64(data);
        const pageSize: { width: number; height: number } = {
            width: Math.round(page.size.width),
            height: Math.round(page.size.height)
        };
        const stamp: StampAnnotationBase = rubberStampAnnotation as StampAnnotationBase;
        if (isFormField) {
            this.pdfViewerBase.pdfViewerRunner.addTask({ uploadedFile: fileByteArray, message: 'LoadPageStampCollection', password: null,
                pageIndex: 0, zoomFactor: this.pdfViewerBase.getZoomFactor(), isTextNeed: false, isZoomMode: false,
                AnnotName: stamp.AnnotName, rubberStampAnnotationPageNumber: stamp.pageNumber,
                annotationOrder: JSON.stringify(this.annotationOrder), collectionOrder: collectionOrder, isFormField: isFormField,
                formFieldName: formFieldName, formFieldList: JSON.stringify(formFieldList), rubberStampAnnotation: rubberStampAnnotation,
                PageIndex: PageIndex,  pageSize: pageSize, rotation: page.rotation }, TaskPriorityLevel.High);
        }
        else {
            this.pdfViewerBase.pdfViewerRunner.addTask({ uploadedFile: fileByteArray, message: 'LoadPageStampCollection', password: null,
                pageIndex: 0, zoomFactor: this.pdfViewerBase.getZoomFactor(), isTextNeed: false, isZoomMode: false,
                AnnotName: stamp.AnnotName, rubberStampAnnotationPageNumber: stamp.pageNumber,
                annotationOrder: JSON.stringify(this.annotationOrder), collectionOrder: collectionOrder,
                pageSize: pageSize, rotation: page.rotation }, TaskPriorityLevel.High);
        }
    }

    private removeOpacityEntriesInPlace(node: PdfJsonValue): void {
        if (Array.isArray(node)) {
            for (const item of node) {
                this.removeOpacityEntriesInPlace(item);
            }
            return;
        }
        if (node && typeof node === 'object') {
            const obj: IPdfJsonObject = node;
            // Remove the keys if present (works whether values are numbers, objects with {fixed: ...}, etc.)
            if ('CA' in obj) {
                delete obj.CA;
            }
            if ('ca' in obj) {
                delete obj.ca;
            }
            // Recurse into children
            for (const key of Object.keys(obj)) {
                this.removeOpacityEntriesInPlace(obj[`${key}`]);
            }
        }
    }

    /**
     * @private
     * @param {object} data - data
     * @returns {void}
     */
    public initialPagesRendered(data: {
        value: Uint8ClampedArray; width: number; height: number; annotName: string;
        annotationOrder: string; rubberStampAnnotationPageNumber: number; collectionOrder: number;
    }): void {
        const canvas: HTMLCanvasElement = document.createElement('canvas');
        const { value, width, height } = data;
        canvas.width = width;
        canvas.height = height;
        const canvasContext: CanvasRenderingContext2D = canvas.getContext('2d');
        const imageData: ImageData = canvasContext.createImageData(width, height);
        imageData.data.set(value);
        canvasContext.putImageData(imageData, 0, 0);
        const imageUrl: string = canvas.toDataURL();
        this.pdfViewerBase.releaseCanvas(canvas);
        const Json: Record<string, string | number | boolean> = { imagedata: imageUrl };
        const id: string = data.annotName;
        let annotOrder: StampAnnotationBase[] = [];
        if (JSON.parse(data.annotationOrder).length > 0) {
            annotOrder = JSON.parse(data.annotationOrder) as StampAnnotationBase[];
        }
        else {
            if (this.pdfViewer.viewerBase.importedAnnotation &&
                this.pdfViewer.viewerBase.importedAnnotation[data.rubberStampAnnotationPageNumber]) {
                annotOrder = this.pdfViewer.viewerBase.importedAnnotation[data.rubberStampAnnotationPageNumber].annotationOrder as
                    StampAnnotationBase[];
            }
        }
        let storeObject: IPageAnnotations[];
        let annotObject: IPageAnnotations[];
        const currentAnnot: StampAnnotationBase = annotOrder.find((currentAnnotation: StampAnnotationBase) =>
            id === currentAnnotation.AnnotName);
        if (currentAnnot) {
            if (!isNullOrUndefined(currentAnnot.Apperarance)) {
                currentAnnot.Apperarance = [];
            }
            currentAnnot.Apperarance.push(Json);
            storeObject = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_stamp');
            let shouldRender: boolean = true;
            if (storeObject) {
                annotObject = storeObject;
                if (annotObject.length > 0) {
                    for (let i: number = 0; i < annotObject.length; i++) {
                        for (let j: number = 0; j < annotObject[parseInt(i.toString(), 10)].annotations.length; j++) {
                            if (annotObject[parseInt(i.toString(), 10)].annotations[parseInt(j.toString(), 10)].
                                annotName === currentAnnot.AnnotName && (annotObject[parseInt(i.toString(), 10)].
                                annotations[parseInt(j.toString(), 10)] as IStampAnnotation).pageNumber === currentAnnot.pageNumber) {
                                shouldRender = false;
                            }
                        }
                    }
                }
            }
            if (shouldRender) {
                this.pdfViewer.annotationModule.stampAnnotationModule.renderStampAnnotImage(
                    currentAnnot, 0, null, null, true, true, data.collectionOrder
                );
            }
        }
        this.Imagedata = imageUrl;
    }

    /**
     * @private
     * @returns {void}
     */
    public readFromResources(): string {
        const base64string: string = 'JVBERi0xLjUNCiWDkvr+DQo0IDAgb2JqDQo8PA0KL1R5cGUgL0NhdGFsb2cNCi9QYWdlcyA1IDAgUg0KL0Fjcm9Gb3JtIDYgMCBSDQo+Pg0KZW5kb2JqDQoxIDAgb2JqDQo8PA0KL0ZpbHRlciAvRmxhdGVEZWNvZGUNCi9MZW5ndGggMTINCj4+DQpzdHJlYW0NCnheUyhU4AIAAiEAvA0KZW5kc3RyZWFtDQplbmRvYmoNCjIgMCBvYmoNCjw8DQovRmlsdGVyIC9GbGF0ZURlY29kZQ0KL0xlbmd0aCAxMg0KPj4NCnN0cmVhbQ0KeF5TCFTgAgABwQCcDQplbmRzdHJlYW0NCmVuZG9iag0KMyAwIG9iag0KPDwNCi9GaWx0ZXIgL0ZsYXRlRGVjb2RlDQovTGVuZ3RoIDEzNQ0KPj4NCnN0cmVhbQ0KeF5tjs0KwjAQhO8L+w578diYSlu9+wSC4DnUbRvIT0324ttrogiih2UYlm9mbggbOi4mzExjbGK62mCEKd+zsCeJ5HiSrcRVIbRKa1Lv+5hDtytCo69Zzq7kTZptyE+k0+XXvKRv++r2QyUSIywIFwoFPCcTsivdvzv+dn9F1/YTwgN6hTPqDQplbmRzdHJlYW0NCmVuZG9iag0KOSAwIG9iag0KPDwNCi9GaXJzdCAyNg0KL04gNA0KL1R5cGUgL09ialN0bQ0KL0ZpbHRlciAvRmxhdGVEZWNvZGUNCi9MZW5ndGggMTk2DQo+Pg0Kc3RyZWFtDQp4Xm1PTQuCQBC9L+x/mF+Qu34H4qHCSwRi3cTDYkMI4YauUP++WcVM6rA784b35r0JQHAWgpQ+ZxFIL+QsBlcIzpKEM+fyeiA4ubphT+jYXHsoIxBQVAT3emgNSOoK7PXQ1dhDkqQpZzQ64bVRO/2EciME2BdsA1ti36Vi9YU2yqANMGlGx6zBu3WpVtPF6l+ieE6Uqw6JF1i80i+qhRVNLNrdGsK0R9oJuOPvzTu/b7PiTtdnNFA6+SH7hPy55Q19a1EBDQplbmRzdHJlYW0NCmVuZG9iag0KMTAgMCBvYmoNCjw8DQovUm9vdCA0IDAgUg0KL0luZGV4IFswIDExXQ0KL1NpemUgMTENCi9UeXBlIC9YUmVmDQovVyBbMSAyIDFdDQovRmlsdGVyIC9GbGF0ZURlY29kZQ0KL0xlbmd0aCA0NA0KPj4NCnN0cmVhbQ0KeF4Vw0ENACAMALG77cVzBvCFUEShAkaTAlcWstFCimD89uipB3PyAFuGA3QNCmVuZHN0cmVhbQ0KZW5kb2JqDQoNCnN0YXJ0eHJlZg0KNzk4DQolJUVPRg0KJVBERi0xLjUNCiWDkvr+DQoxMSAwIG9iag0KPDwNCi9GaXJzdCA1DQovTiAxDQovVHlwZSAvT2JqU3RtDQovRmlsdGVyIC9GbGF0ZURlY29kZQ0KL0xlbmd0aCA3MQ0KPj4NCnN0cmVhbQ0KeF4zVzDg5bKx4eXSd84vzStRMOTl0g+pLEhV0A9ITE8tBvK8M1OKFaItFAwUgmKB3IDEolSgOlMQn5fLzo6Xi5cLAEOtEAkNCmVuZHN0cmVhbQ0KZW5kb2JqDQoxMiAwIG9iag0KPDwNCi9Sb290IDQgMCBSDQovSW5kZXggWzAgMSA3IDEgMTEgMl0NCi9TaXplIDEzDQovVHlwZSAvWFJlZg0KL1cgWzEgMiAxXQ0KL1ByZXYgNzk4DQovTGVuZ3RoIDI0DQovRmlsdGVyIC9GbGF0ZURlY29kZQ0KPj4NCnN0cmVhbQ0KeF5jYGD4z8TAzcDIwsLAyLKbAQAPSwHWDQplbmRzdHJlYW0NCmVuZG9iag0KDQpzdGFydHhyZWYNCjEyMTENCiUlRU9GDQo=';
        return base64string;
    }

    /**
     * @private
     * @param {PdfRubberStampAnnotation} annotation - annotation
     * @returns {void}
     */
    public getPageRotation(annotation: PdfRubberStampAnnotation): number {
        if (annotation.rotate === 0) {
            return 0;
        } else if (annotation.rotate === 90) {
            return 1;
        } else if (annotation.rotate === 180) {
            return 2;
        } else if (annotation.rotate === 270) {
            return 3;
        }
        return 0;
    }


    private stampAnnoattionRender(recordCollection: _PdfRecord[], dictionary: _PdfBaseStream): void {
        if (!isNullOrUndefined(recordCollection)) {
            for (let i: number = 0; i < recordCollection.length; i++) {
                const element: string[] = recordCollection[parseInt(i.toString(), 10)]._operands;
                switch (recordCollection[parseInt(i.toString(), 10)]._operator) {
                case 'q': {
                    const Json: Record<string, string | number | boolean> = { restorecanvas: false };
                    this.htmldata.push(Json);
                    break;
                }
                case 'Q': {
                    const Json: Record<string, string | number | boolean> = { restorecanvas: true };
                    this.htmldata.push(Json);
                    break;
                }
                case 'Tr': {
                    this.renderingMode = parseInt(element[0], 10);
                    break;
                }
                case 'TJ':
                case 'Tj': {
                    this.textString = recordCollection[parseInt(i.toString(), 10)]._operands[0];
                    const Json: Record<string, string | number | boolean> = { type: 'string', text: this.textString, currentFontname: this.currentFont, baseFontName: this.baseFont, fontSize: this.fontSize };
                    this.htmldata.push(Json);
                    break;
                }
                case '\'': {
                    this.textString = recordCollection[parseInt(i.toString(), 10)]._operands[0];
                    const Json: Record<string, string | number | boolean> = { type: 'string', text: this.textString, currentFontname: this.currentFont, baseFontName: this.baseFont, fontSize: this.fontSize };
                    this.htmldata.push(Json);
                    break;
                }
                case 'Tf': {
                    let j: number = 0;
                    for (j = 0; j < element.length; j++) {
                        if (element[parseInt(j.toString(), 10)].includes('/')) {
                            this.currentFont = element[parseInt(j.toString(), 10)].replace('/', '');
                            break;
                        }
                    }
                    this.fontSize = parseInt(element[j + 1], 10);
                    if (dictionary.dictionary.has('Resources')) {
                        const stdic: _PdfDictionary = dictionary.dictionary.get('Resources');
                        if (!isNullOrUndefined(stdic)) {
                            const fontObject: _PdfDictionary = stdic.get('Font');
                            if (!isNullOrUndefined(fontObject) && recordCollection[parseInt(i.toString(), 10)]._operator === 'Tf') {
                                const name: string = element[0].replace('/', '');
                                const refernceholder: _PdfBaseStream = fontObject.get(name);
                                if (!isNullOrUndefined(refernceholder) && !isNullOrUndefined(refernceholder.dictionary)) {
                                    const sub: _PdfDictionary = refernceholder.dictionary;
                                    this.baseFont = sub.get('BaseFont');
                                }

                            }

                        }
                    }
                    break;
                }
                case 'Do': {
                    if (dictionary.dictionary.has('Resources')) {
                        const stdic: _PdfDictionary = dictionary.dictionary.get('Resources');
                        if (!isNullOrUndefined(stdic)) {
                            const xObject: _PdfDictionary = stdic.get('XObject');
                            if (!isNullOrUndefined(xObject) && recordCollection[parseInt(i.toString(), 10)]._operator === 'Do') {
                                const name: string = element[0].replace('/', '');
                                if (xObject.has(name)) {
                                    const refernceholder: _PdfBaseStream = xObject.get(name);
                                    if (!isNullOrUndefined(refernceholder) && !isNullOrUndefined(refernceholder.dictionary)) {
                                        const sub: _PdfBaseStream = refernceholder;
                                        if (sub.dictionary.get('Subtype').name === 'Image') {
                                            const imageStucture: ImageStructureBase = new ImageStructureBase(sub, sub.dictionary);
                                            if (!isNullOrUndefined(imageStucture)) {
                                                const imageStream: Uint8Array = imageStucture.getImageStream();
                                                const imageString: string = 'data:image/png;base64,' + _encode(imageStream);
                                                const Json: Record<string, string | number | boolean> = { imagedata: imageString };
                                                this.htmldata.push(Json);
                                                this.Imagedata = imageString;
                                            }
                                        }
                                        else if (sub.dictionary.get('Subtype').name === 'Form') {
                                            const appearance: _PdfBaseStream = sub as _PdfBaseStream;
                                            const data: string = appearance.getString();
                                            const content: number[] = _stringToBytes(data, true) as number[];
                                            const parser: _ContentParser = new _ContentParser(content);
                                            const result: _PdfRecord[] = parser._readContent();
                                            this.stampAnnoattionRender(result, sub);
                                        }
                                        this.IsMaskedImage = false;
                                        if (sub.dictionary.get('SMask')) {
                                            this.IsMaskedImage = true;
                                        }
                                    }
                                }
                            }
                        }
                    }
                    break;
                }
                }
            }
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

    private getBounds(bounds: Rectangle, pageHeight: number, pageWidth: number, pageRotation: number): Rect {
        let bound: Rect;
        if (pageRotation === 0) {
            bound = new Rect(bounds.x, bounds.y, bounds.width, bounds.height);
        }
        else if (pageRotation === 1) {
            bound = new Rect(this.convertPixelToPoint(pageWidth - this.convertPointToPixel(bounds.y) -
            this.convertPointToPixel(bounds.height)), bounds.x, bounds.height, bounds.width);
        }
        else if (pageRotation === 2) {
            bound = new Rect(this.convertPixelToPoint(pageWidth - this.convertPointToPixel(bounds.x) -
            this.convertPointToPixel(bounds.width)), this.convertPixelToPoint(pageHeight -
                this.convertPointToPixel(bounds.y) - this.convertPointToPixel(bounds.height)), bounds.width, bounds.height);
        }
        else if (pageRotation === 3) {
            bound = new Rect(bounds.y, this.convertPixelToPoint(pageHeight - this.convertPointToPixel(bounds.x) -
            this.convertPointToPixel(bounds.width)), bounds.height, bounds.width);
        }
        return bound;
    }


    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.shapeAnnotationList =  null;
        this.textMarkupAnnotationList =  null;
        this.measureAnnotationList =  null;
        this.stickyAnnotationList =  null;
        this.rubberStampAnnotationList =  null;
        this.freeTextAnnotationList =  null;
        this.signatureAnnotationList =  null;
        this.signatureInkAnnotationList =  null;
        this.annotationOrder =  null;
        this.hyperlinks =  null;
        this.imageData =  null;
        this.isMaskedImage =  null;
        this.hyperlinkBounds =  null;
        this.annotationDestPage =  null;
        this.annotationList =  null;
        this.annotationYPosition =  null;
        this.linkPageZoom =  null;
        this.annotationXPosition =  null;
        this.digitalSignaturePresent =  null;
        this.annotationCount =  null;
        this.isAnnotationPresent =  null;
        this.htmldata =  null;
        this.renderingMode =  null;
        this.textString =  null;
        this.currentFont =  null;
        this.baseFont =  null;
        this.fontSize =  null;
        this.Imagedata =  null;
        this.IsMaskedImage =  null;
    }

    private getRubberStampBounds(innerTemplateBounds: Rectangle, bounds: Rectangle & IRectBounds, pageHeight: number,
                                 pageWidth: number, pageRotation: number): Rect {
        let bound: Rect = new Rect();
        let centerPointX: number = 0;
        let centerPointY: number = 0;
        if (pageRotation === 0) {
            centerPointX = bounds.x + (bounds.width / 2);
            centerPointY = bounds.y + (bounds.height / 2);
            bound = new Rect(centerPointX - (innerTemplateBounds.width / 2), centerPointY -
            (innerTemplateBounds.height / 2), innerTemplateBounds.width, innerTemplateBounds.height);
        } else if (pageRotation === 1) {
            const boundsX: number = this.convertPixelToPoint(pageWidth - this.convertPointToPixel(!isNullOrUndefined(bounds.Y) ?
                bounds.Y : bounds.y) - this.convertPointToPixel(bounds.height));
            const boundsY: number = !isNullOrUndefined(bounds.X) ? bounds.X : bounds.x;
            centerPointX = boundsX + (bounds.height / 2);
            centerPointY = boundsY + (bounds.width / 2);
            bound = new Rect(centerPointX - (innerTemplateBounds.width / 2), centerPointY - (innerTemplateBounds.height / 2),
                             innerTemplateBounds.width, innerTemplateBounds.height);
        } else if (pageRotation === 2) {
            const boundsX: number = this.convertPixelToPoint(pageWidth - this.convertPointToPixel(!isNullOrUndefined(bounds.X) ?
                bounds.X : bounds.x) - this.convertPointToPixel(bounds.width));
            const boundsY: number = this.convertPixelToPoint(pageHeight - this.convertPointToPixel(!isNullOrUndefined(bounds.Y) ?
                bounds.Y : bounds.y) - this.convertPointToPixel(bounds.height));
            centerPointX = boundsX + (bounds.width / 2);
            centerPointY = boundsY + (bounds.height / 2);
            bound = new Rect(centerPointX - (innerTemplateBounds.width / 2), centerPointY - (innerTemplateBounds.height / 2),
                             innerTemplateBounds.width, innerTemplateBounds.height);
        } else if (pageRotation === 3) {
            const boundsX: number = !isNullOrUndefined(bounds.Y) ? bounds.Y : bounds.y;
            const boundsY: number = this.convertPixelToPoint(pageHeight - this.convertPointToPixel(!isNullOrUndefined(bounds.X) ?
                bounds.X : bounds.x) - this.convertPointToPixel(bounds.width));
            centerPointX = boundsX + (bounds.height / 2);
            centerPointY = boundsY + (bounds.width / 2);
            bound = new Rect(centerPointX - (innerTemplateBounds.width / 2), centerPointY - (innerTemplateBounds.height / 2),
                             innerTemplateBounds.width, innerTemplateBounds.height);
        }
        return bound;

    }

    private convertPixelToPoint(value: number): number {
        return (value * 72 / 96);
    }

    private convertPointToPixel(value: number): number {
        return (value * 96 / 72);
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

    private checkName(stampAnnotation: PdfRubberStampAnnotation): boolean {
        // Check if the stamp annotation has a "Name" key in its dictionary.
        if ('Name' in stampAnnotation._dictionary) {
            // Get the custom data for the "Name" key.
            const customData: string[] = stampAnnotation.getValues('Name');
            // Check if the custom data is not null and contains a '#' character.
            if (!(isNullOrUndefined(customData)) && customData.indexOf('#') > -1) {
                // The stamp annotation has a name that contains a '#' character.
                return true;
            }
        }
        // The stamp annotation does not have a name that contains a '#' character.
        return false;
    }

    private getAllFreeTextAnnotations(annotations: PdfAnnotationCollection): PdfFreeTextAnnotation[] {
        const loadedFreetextAnnotations: PdfFreeTextAnnotation[] = [];
        for (let i: number = 0; i < annotations.count; i++) {
            const annotation: PdfAnnotation = annotations.at(i);
            if (annotation instanceof PdfFreeTextAnnotation){
                loadedFreetextAnnotations.push(annotation as PdfFreeTextAnnotation);
            }
        }
        return loadedFreetextAnnotations;
    }

    private getShapeFreeText(shapeName: string, loadedFreetextAnnotations: PdfFreeTextAnnotation[]): PdfFreeTextAnnotation {
        if (!isNullOrUndefined(shapeName) && shapeName !== ''){
            // eslint-disable-next-line
            return loadedFreetextAnnotations.find((annot: PdfFreeTextAnnotation) => annot.name != undefined &&
             annot.name.includes(shapeName));
        }
        return null;
    }

    private setAnnotationName(pageNumber: number): string {
        let annotationName: string;
        do {
            annotationName = pageNumber + this.annotationCount.toString();
            this.annotationCount++;
        } while (this.annotationOrder.some((annotation: StampAnnotationBase | ShapeAnnotationBase |
        MeasureShapeAnnotationBase | TextMarkupAnnotationBase | FreeTextAnnotationBase |
        PopupAnnotationBase | LinkAnnotationBase | RedactionAnnotationBase | SignatureAnnotationBase |
        InkSignatureAnnotation) => annotation && (annotation as StampAnnotationBase).AnnotName === annotationName));
        return annotationName;
    }

    private isFreeTextAnnotationType(freeTextAnnot: PdfFreeTextAnnotation): boolean {
        let isFreeTextAnnotation: boolean = true;
        if (freeTextAnnot._dictionary.has('AnnotationType')) {
            const annotType: string[] = freeTextAnnot.getValues('AnnotationType');
            if (!isNullOrUndefined(annotType) && annotType[0] === 'Signature') {
                isFreeTextAnnotation = false;
            }
        }
        return isFreeTextAnnotation;
    }
}

/**
 *
 * @hidden
 */
export class StampAnnotationBase{
    public StampAnnotationtype: string;
    public Author: string;
    public AnnotationIndex: number;
    public pageNumber: number;
    public AnnotationSelectorSettings: AnnotationSelectorSettingsModel;
    public Matrix: Matrix;
    public ModifiedDate: string;
    public CreationDate: string;
    public ExistingCustomData: string;
    public IsCommentLock: boolean;
    public IsLocked: boolean;
    public Subject: string;
    public Note: string;
    public StrokeColor: string;
    public FillColor: string;
    public Opacity: number;
    public Apperarance: Record<string, string | number | boolean>[];
    public Rect: Rect;
    public RotateAngle: number;
    public Name: string;
    public IsDynamic: boolean;
    public AnnotName: string;
    public AnnotationSettings: AnnotationSettingsModel;
    public AllowedInteractions: string[];
    public CustomData: string | object;
    public IsPrint: boolean;
    public IsMaskedImage: boolean;
    public AnnotType: string;
    public Icon: PdfRubberStampAnnotationIcon;
    public IconName: string;
    public State: string;
    public StateModel: string;
    public Comments: PopupAnnotationBase[];
    public Layer: string = '';
    public template: string;
    public templateSize: Size;
}
