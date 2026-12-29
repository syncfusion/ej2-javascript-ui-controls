import {
    PdfViewer, PdfViewerBase, IRectangle, IRect, ISelection, AnnotationType, IPageAnnotations, PdfComment,
    PdfReview,
    ISize,
    AllowedInteraction,
    AnnotationsInternal,
    IAnnotationItem,
    PdfAnnotationBaseModel,
    CommentFilterSettings,
    IAnnotationPoint,
    StampAnnotationBase,
    PopupAnnotationBase,
    IShapeAnnotation,
    IMeasureShapeAnnotation,
    FreeTextAnnotationBase,
    InkSignatureAnnotation,
    AnnotBounds,
    IBounds
} from '../index';
import { IRedactionAnnotation } from './redaction-annotation';
import { createElement, Browser, isNullOrUndefined, isBlazor } from '@syncfusion/ej2-base';
import { BoundsModel, PointModel } from './../ej2-drawings/index';
import { ChangeEventArgs } from '@syncfusion/ej2-inputs';
import { AnnotationSelectorSettingsModel, AnnotationSettingsModel } from '../pdfviewer-model';
import { AnnotationStatus } from '../base/pdfviewer-utlis';
import { IAccordionHostElement, IAnnotationAppearanceContract, IAnnotationBoundsContract, TSerializedAnnotation } from './annotation-contracts';
import { Accordion } from '@syncfusion/ej2-navigations';
/**
 * @hidden
 */
export interface ITextMarkupAnnotation extends IAnnotationItem {
    textMarkupAnnotationType: string
    bounds: ITextMarkupBoundData[];
    color: string;
    rect: ITextMarkupBoundData;
    position?: string
    pageNumber: number
    textMarkupContent?: string
    textMarkupStartIndex?: number
    textMarkupEndIndex?: number
    isMultiSelect?: boolean
    annotNameCollection?: string[];
    annotpageNumbers?: number[];
    annotationAddMode?: string
    isLocked?: boolean
    isAnnotationRotated?: boolean
    annotationRotation?: number
    hasPdfAppearance?: boolean;
    templateAppearanceImage?: HTMLImageElement;
    templateAppearanceId?: string;
    isAppearanceStale?: boolean;
    layer?: string;
}

/**
 * @hidden
 */
export interface IPageAnnotationBounds {
    pageIndex: number
    bounds: IRectangle[]
    rect: ITextMarkupBoundData;
    startIndex?: number
    endIndex?: number
    textContent?: string
}

/**
 * Represents the bounds information of a text markup annotation.
 */
export type PdfTextMarkupBound = {
    left?: number;
    top?: number;
    width?: number;
    height?: number;
    right?: number;
    bottom?: number;
    rotation?: number;
    x?: number;
    y?: number;
};

/**
 * Text markup bounds as stored internally. Server and session payloads use PascalCase
 * member names, so both spellings are kept here for reads.
 *
 * @hidden
 */
export type ITextMarkupBoundData = PdfTextMarkupBound & {
    X?: number;
    Y?: number;
    Width?: number;
    Height?: number;
    Left?: number;
    Top?: number;
    Right?: number;
    Bottom?: number;
    Rotation?: number;
    Location?: object;
    Size?: object;
};

/**
 * The text markup payload as it arrives from the server (import / print) or from
 * the internal session store. The server model uses PascalCase member names
 * while the module works with the lower case ones, so both spellings are
 * declared here and every read keeps its original precedence.
 * @hidden
 */
export type IImportedTextMarkupPayload = {
    AnnotName?: string; annotName?: string; AnnotNameCollection?: string[]; annotNameCollection?: string[];
    AnnotpageNumbers?: number[]; annotpageNumbers?: number[];
    AnnotType?: string; AnnotationIndex?: number; annotationIndex?: number;
    CreatedDate?: string; ExistingCustomData?: string;
    EnableMultiPageAnnotation?: boolean; EnableTextMarkupResizer?: boolean; IsLock?: boolean;
    ShapeAnnotationType?: string; TextAlign?: string;
    Author?: string; author?: string; Subject?: string; subject?: string;
    ModifiedDate?: string; modifiedDate?: string; Note?: string; note?: string;
    Opacity?: number; opacity?: number; Color?: string; color?: string;
    Bounds?: ITextMarkupBoundData[]; bounds?: ITextMarkupBoundData[];
    Rect?: ITextMarkupBoundData; rect?: ITextMarkupBoundData;
    TextMarkupAnnotationType?: string; textMarkupAnnotationType?: string;
    TextMarkupContent?: string; textMarkupContent?: string;
    textMarkupStartIndex?: number; textMarkupEndIndex?: number;
    AnnotationRotation?: number; annotationRotation?: number;
    AnnotationSelectorSettings?: AnnotationSelectorSettingsModel | string;
    annotationSelectorSettings?: AnnotationSelectorSettingsModel | string;
    AnnotationSettings?: AnnotationSettingsModel; annotationSettings?: AnnotationSettingsModel;
    AllowedInteractions?: AllowedInteraction[]; allowedInteractions?: AllowedInteraction[];
    Comments?: PdfComment[]; comments?: PdfComment[];
    State?: string; StateModel?: string;
    IsLocked?: boolean; isLocked?: boolean; IsPrint?: boolean; isPrint?: boolean;
    IsCommentLock?: boolean; isCommentLock?: boolean; IsMultiSelect?: boolean; isMultiSelect?: boolean;
    IsAnnotationRotated?: boolean; isAnnotationRotated?: boolean;
    Layer?: string;
    Status?: AnnotationStatus; status?: AnnotationStatus; OriginalName?: string; originalName?: string;
    CustomData?: object; customData?: object; annotationId?: string;
    AnnotationAddMode?: string; annotationAddMode?: string;
    Rotate?: number; pageNumber?: number; pageIndex?: number;
    review?: PdfReview;
} & IAnnotationAppearanceContract;

/**
 * The export record of a text markup annotation: the bounds and the rect are
 * written as JSON text.
 * @hidden
 */
type TSerializedTextMarkupAnnotation = TSerializedAnnotation<ITextMarkupAnnotation, 'bounds' | 'rect'>;

/**
 * The settings payload that is forwarded with the annotation add / resize /
 * property-change events.
 * @hidden
 */
type ITextMarkupEventSettings = {
    opacity: number; color: string; author: string; subject: string; modifiedDate: string;
    width?: number; height?: number;
};

/**
 * The text index payload returned by 'getIndexNumbers'.
 * @hidden
 */
type ITextMarkupIndexes = {
    startIndex: number; endIndex: number;
};

/**
 * The live text markup annotation as it is held on the module. The module keeps
 * the annotation on 'AnnotationsInternal' (the shared annotation session model)
 * while the text markup specific members are read through 'ITextMarkupAnnotation',
 * so the two shapes are bridged here instead of forcing a cast at every site.
 * @hidden
 */
type ITextMarkupLiveAnnotation = AnnotationsInternal & Partial<ITextMarkupAnnotation>;

/**
 * Narrows the shared annotation session model to the text markup annotation
 * shape without changing the value at runtime.
 * @hidden
 * @param {AnnotationsInternal} annotation - The shared annotation session model to narrow.
 * @returns {ITextMarkupAnnotation} - The annotation as the text markup annotation shape.
 */
function asTextMarkupAnnotation(annotation: AnnotationsInternal): ITextMarkupAnnotation {
    return annotation as ITextMarkupAnnotation;
}

/**
 * Narrows a text markup annotation to the shared annotation session model
 * without changing the value at runtime.
 * @hidden
 * @param {ITextMarkupAnnotation} annotation - The text markup annotation to narrow.
 * @returns {AnnotationsInternal} - The annotation as the shared annotation session model.
 */
function asAnnotationsInternal(annotation: ITextMarkupAnnotation): AnnotationsInternal {
    return annotation;
}

/**
 * The value carried by an annotation property modification. Depending on the
 * property it is a colour, an opacity, the lock flag, the selector settings or
 * the bound list.
 * @hidden
 */
type ITextMarkupPropertyValue = string | number | boolean | AnnotationSelectorSettingsModel | ITextMarkupBoundData[];

/**
 * The settings payload accepted by 'updateAddAnnotationDetails'. The public
 * 'HighlightSettings' / 'UnderlineSettings' / 'StrikethroughSettings' /
 * 'SquigglySettings' models share this shape.
 * @hidden
 */
type ITextMarkupAddSettings = {
    pageNumber?: number; bounds?: IAnnotationPoint[]; opacity?: number; color?: string;
    author?: string; subject?: string; note?: string; modifiedDate?: string;
    annotationSelectorSettings?: AnnotationSelectorSettingsModel; customData?: object;
    isLock?: boolean; allowedInteractions?: AllowedInteraction[];
    enableMultiPageAnnotation?: boolean; enableTextMarkupResizer?: boolean; isPrint?: boolean;
};

/**
 * The canvas context payload returned by 'getHighlightCanvasContext'.
 * @hidden
 */
type IHighlightCanvasContext = {
    context: CanvasRenderingContext2D; canvas: HTMLElement;
};

/**
 * The metrics payload returned by 'PdfViewerBase.getAnnotationCanvasMetrics'.
 * @hidden
 */
type IAnnotationCanvasMetrics = {
    canvasWidth: number; canvasHeight: number;
    styleWidth: number; styleHeight: number;
    renderScale: number; zoomRatio: number; zoomFactor: number;
};

/**
 * The transient view of a text markup annotation while it is serialized. The
 * serialization step replaces the bound list, the colour and the rectangle with
 * their JSON string form; this view describes that transient shape so the
 * live annotation model keeps its real types.
 * @hidden
 */
type ISerializedTextMarkupAnnotation = {
    bounds: ITextMarkupBoundData[] | string;
    rect: ITextMarkupBoundData | string;
    color: string;
    pageNumber: number;
    pageIndex?: number;
};

/**
 * The canvas images produced by 'renderTextMarkupAnnotations' for the print flow.
 * @hidden
 */
type ITextMarkupCanvasImages = {
    annotImg: string; highlightImg: string;
};

/**
 * The normalized bound produced by 'getProperBounds'.
 * @hidden
 */
type INormalizedBound = {
    x: number; y: number; width: number; height: number;
};

/**
 * The `TextMarkupAnnotation` module is used to handle text markup annotation actions of PDF viewer.
 *
 * @hidden
 * @param {Event} event - It describes about the event
 * @returns {void}
 */
export class TextMarkupAnnotation {
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;
    /**
     * @private
     */
    public isTextMarkupAnnotationMode: boolean;
    /**
     * @private
     */
    public currentTextMarkupAddMode: string = '';
    /**
     * @private
     */
    public highlightColor: string;
    /**
     * @private
     */
    public underlineColor: string;
    /**
     * @private
     */
    public strikethroughColor: string;
    /**
     * @private
     */
    public squigglyColor: string;
    /**
     * @private
     */
    public highlightOpacity: number;
    /**
     * @private
     */
    public underlineOpacity: number;
    /**
     * @private
     */
    public annotationAddMode: string;
    /**
     * @private
     */
    public strikethroughOpacity: number;
    /**
     * @private
     */
    public squigglyOpacity: number;
    /**
     * @private
     */
    public selectTextMarkupCurrentPage: number = null;
    /**
     * @private
     */
    public currentTextMarkupAnnotation: AnnotationsInternal = null;
    /**
     * @private
     */
    public isAddAnnotationProgramatically: boolean = false;
    /**
     * @private
     */
    public currentAnnotationIndex: number = null;
    private isAnnotationSelect: boolean = false;
    private dropDivAnnotationLeft: HTMLElement;
    private dropDivAnnotationRight: HTMLElement;
    private dropElementLeft: HTMLElement;
    private dropElementRight: HTMLElement;
    /**
     * @private
     */
    public isDropletClicked: boolean = false;
    /**
     * @private
     */
    public isRightDropletClicked: boolean = false;
    /**
     * @private
     */
    public isLeftDropletClicked: boolean = false;
    /**
     * @private
     */
    public isSelectionMaintained: boolean = false;
    private isExtended: boolean = false;
    private isNewAnnotation: boolean = false;
    private selectedTextMarkup: AnnotationsInternal = null;
    private multiPageCollection: ITextMarkupAnnotation[] = [];
    private triggerAddEvent: boolean = false;
    /**
     * @private
     */
    public isSelectedAnnotation: boolean = false;
    private dropletHeight: number = 20;
    // To update the height value of strikethrough and underline annotations for Chinese language (Task ID: 861029).
    private strikeoutDifference: number = -3;
    private underlineDifference: number = 2;
    /**
     * @private
     */
    public annotationClickPosition: object = {};
    /**
     * @param {PdfViewer} pdfViewer - It describes about the pdfViewer
     * @param {PdfViewerBase} viewerBase - It describes about the viewerBase
     * @private
     * @returns {void}
     */
    constructor(pdfViewer: PdfViewer, viewerBase: PdfViewerBase) {
        this.pdfViewer = pdfViewer;
        this.pdfViewerBase = viewerBase;
    }

    /**
     * @private
     * @returns {void}
     */
    public createAnnotationSelectElement(): void {
        this.dropDivAnnotationLeft = createElement('div', { id: this.pdfViewer.element.id + '_droplet_left', className: 'e-pv-drop' });
        this.dropDivAnnotationLeft.style.borderRight = '2px solid';
        this.dropDivAnnotationRight = createElement('div', { id: this.pdfViewer.element.id + '_droplet_right', className: 'e-pv-drop' });
        this.dropDivAnnotationRight.style.borderLeft = '2px solid';
        this.dropElementLeft = createElement('div', { className: 'e-pv-droplet', id: this.pdfViewer.element.id + '_dropletspan_left' });
        this.dropElementLeft.style.transform = 'rotate(0deg)';
        this.dropDivAnnotationLeft.appendChild(this.dropElementLeft);
        this.dropElementRight = createElement('div', { className: 'e-pv-droplet', id: this.pdfViewer.element.id + '_dropletspan_right' });
        this.dropElementRight.style.transform = 'rotate(-90deg)';
        this.dropDivAnnotationRight.appendChild(this.dropElementRight);
        this.pdfViewerBase.pageContainer.appendChild(this.dropDivAnnotationLeft);
        this.pdfViewerBase.pageContainer.appendChild(this.dropDivAnnotationRight);
        this.dropElementLeft.style.top = '20px';
        this.dropElementRight.style.top = '20px';
        this.dropElementRight.style.left = '-8px';
        this.dropElementLeft.style.left = '-8px';
        this.dropDivAnnotationLeft.style.display = 'none';
        this.dropDivAnnotationRight.style.display = 'none';
        this.dropDivAnnotationLeft.addEventListener('mousedown', this.maintainSelection);
        this.dropDivAnnotationLeft.addEventListener('mousemove', this.annotationLeftMove);
        this.dropDivAnnotationLeft.addEventListener('mouseup', this.selectionEnd);
        this.dropDivAnnotationRight.addEventListener('mousedown', this.maintainSelection);
        this.dropDivAnnotationRight.addEventListener('mousemove', this.annotationRightMove);
        this.dropDivAnnotationRight.addEventListener('mouseup', this.selectionEnd);
    }

    private maintainSelection = (): void => {
        this.isDropletClicked = true;
        this.pdfViewer.textSelectionModule.initiateSelectionByTouch();
        this.isExtended = true;
        this.pdfViewer.textSelectionModule.selectionRangeArray = [];
    };

    private selectionEnd = (): void => {
        if (this.isDropletClicked) {
            this.isDropletClicked = false;
        }
    };

    private annotationLeftMove = (): void => {
        if (this.isDropletClicked) {
            this.isLeftDropletClicked = true;
        }
    };

    private annotationRightMove = (): void => {
        if (this.isDropletClicked) {
            this.isRightDropletClicked = true;
        }
    };

    /**
     * @param {EventTarget} target - It describes about the target
     * @param {number} x - It describes about the X
     * @param {number} y - It describes about the Y
     * @private
     * @returns {void}
     */
    public textSelect(target: EventTarget, x: number, y: number): void {
        if (this.isLeftDropletClicked) {
            const leftElement: DOMRect = this.dropDivAnnotationRight.getBoundingClientRect() as DOMRect;
            const rightElement: DOMRect = this.dropDivAnnotationLeft.getBoundingClientRect() as DOMRect;
            const clientX: number = x;
            const clientY: number = y;
            if ((target as HTMLElement).classList.contains('e-pv-text')) {
                if ((rightElement.top - 25) > leftElement.top) {
                    this.pdfViewer.textSelectionModule.textSelectionOnDrag(target, clientX, clientY, true);
                } else {
                    this.pdfViewer.textSelectionModule.textSelectionOnDrag(target, clientX, clientY, false);
                }
                this.updateLeftposition(clientX, clientY);
            }
        } else if (this.isRightDropletClicked) {
            const leftElement: DOMRect = this.dropDivAnnotationLeft.getBoundingClientRect() as DOMRect;
            const clientX: number = x;
            const clientY: number = y;
            if ((target as HTMLElement).classList.contains('e-pv-text')) {
                if ((clientY) >= leftElement.top) {
                    this.pdfViewer.textSelectionModule.textSelectionOnDrag(target, clientX, clientY, true);
                } else {
                    this.pdfViewer.textSelectionModule.textSelectionOnDrag(target, clientX, clientY, false);
                }
                this.updatePosition(clientX, clientY);
            }
        }
    }

    /**
     * @param {boolean} hide - It describes about the hide
     * @private
     * @returns {void}
     */
    public showHideDropletDiv(hide: boolean): void {
        const type: string =  this.pdfViewer.annotationModule.textMarkupAnnotationModule.currentTextMarkupAddMode;
        const isEnableResizer: boolean = this.isEnableTextMarkupResizer(type);
        if (isEnableResizer && this.dropDivAnnotationLeft && this.dropDivAnnotationRight) {
            if (hide) {
                this.dropDivAnnotationLeft.style.display = 'none';
                this.dropDivAnnotationRight.style.display = 'none';
            } else {
                this.dropDivAnnotationLeft.style.display = '';
                this.dropDivAnnotationRight.style.display = '';
                this.updateDropletStyles(type);
            }
        }
    }

    /**
     * @param {string} type - It describes about the type
     * @private
     * @returns {boolean} - boolean
     */
    public isEnableTextMarkupResizer(type: string) : boolean {
        let isEnableResizer: boolean = false;
        if (type) {
            if (type === 'Highlight' && this.pdfViewer.highlightSettings.enableTextMarkupResizer) {
                isEnableResizer = true;
            } else if (type === 'Underline' && this.pdfViewer.underlineSettings.enableTextMarkupResizer) {
                isEnableResizer = true;
            } else if (type === 'Strikethrough' && this.pdfViewer.strikethroughSettings.enableTextMarkupResizer) {
                isEnableResizer = true;
            } else if (type === 'Squiggly' && this.pdfViewer.squigglySettings.enableTextMarkupResizer) {
                isEnableResizer = true;
            } else if (this.pdfViewer.enableTextMarkupResizer) {
                isEnableResizer = true;
            }
        } else {
            if (this.pdfViewer.enableTextMarkupResizer) {
                isEnableResizer = true;
            } else if (this.pdfViewer.highlightSettings.enableTextMarkupResizer) {
                isEnableResizer = true;
            } else if ( this.pdfViewer.underlineSettings.enableTextMarkupResizer) {
                isEnableResizer = true;
            } else if ( this.pdfViewer.strikethroughSettings.enableTextMarkupResizer) {
                isEnableResizer = true;
            } else if ( this.pdfViewer.squigglySettings.enableTextMarkupResizer) {
                isEnableResizer = true;
            }
        }
        return isEnableResizer;
    }

    private updateDropletStyles(type: string): void {
        if (this.isEnableTextMarkupResizer(type) && this.dropDivAnnotationLeft && this.dropDivAnnotationLeft.offsetWidth > 0) {
            this.dropDivAnnotationLeft.style.width = this.dropletHeight * this.pdfViewerBase.getZoomFactor() + 'px';
            this.dropDivAnnotationRight.style.width = this.dropletHeight * this.pdfViewerBase.getZoomFactor() + 'px';
            this.dropElementLeft.style.width = this.dropletHeight * this.pdfViewerBase.getZoomFactor() + 'px';
            this.dropElementRight.style.width = this.dropletHeight * this.pdfViewerBase.getZoomFactor() + 'px';
            this.dropDivAnnotationLeft.style.height = this.dropletHeight * this.pdfViewerBase.getZoomFactor() + 'px';
            this.dropDivAnnotationRight.style.height = this.dropletHeight * this.pdfViewerBase.getZoomFactor() + 'px';
            this.dropElementLeft.style.height = this.dropletHeight * this.pdfViewerBase.getZoomFactor() + 'px';
            this.dropElementRight.style.height = this.dropletHeight * this.pdfViewerBase.getZoomFactor() + 'px';
            this.dropElementLeft.style.top = this.dropletHeight * this.pdfViewerBase.getZoomFactor() + 'px';
            this.dropElementRight.style.top = this.dropletHeight * this.pdfViewerBase.getZoomFactor() + 'px';
        }
    }

    private updateAnnotationBounds(): void {
        this.isSelectionMaintained = false;
        const annotation: AnnotationsInternal = this.currentTextMarkupAnnotation;
        if (annotation && annotation.isMultiSelect) {
            this.showHideDropletDiv(true);
            this.updateMultiAnnotBounds(asTextMarkupAnnotation(annotation));
        } else if (annotation && annotation.bounds) {
            this.retreieveSelection(asTextMarkupAnnotation(annotation), null);
            this.pdfViewer.textSelectionModule.maintainSelection(this.selectTextMarkupCurrentPage, false);
            this.isSelectionMaintained = true;
            window.getSelection().removeAllRanges();
        }
    }

    private updateMultiAnnotBounds(annotation: ITextMarkupAnnotation): void {
        if (!annotation.annotpageNumbers) {
            const annotationList: ITextMarkupAnnotation[] = this.getAnnotations(annotation.pageNumber, null);
            if (annotationList) {
                for (let z: number = 0; z < annotationList.length; z++) {
                    if (annotationList[parseInt(z.toString(), 10)].annotName === annotation.annotName) {
                        annotation = annotationList[parseInt(z.toString(), 10)];
                        break;
                    }
                }
            }
        }
        let lowestNumber: number = annotation.annotpageNumbers[0];
        let highestNumber: number = annotation.annotpageNumbers[0];
        for (let p: number = 0; p < annotation.annotpageNumbers.length; p++) {
            const currentPage: number = annotation.annotpageNumbers[parseInt(p.toString(), 10)];
            if (currentPage >= highestNumber) {
                highestNumber = currentPage;
            }
            if (currentPage <= lowestNumber) {
                lowestNumber = currentPage;
            }
        }
        for (let k: number = lowestNumber; k <= highestNumber; k++) {
            const annotationList: ITextMarkupAnnotation[] = this.getAnnotations(k, null);
            if (annotationList) {
                for (let j: number = 0; j < annotation.annotNameCollection.length; j++) {
                    const currentAnnot: string = annotation.annotNameCollection[parseInt(j.toString(), 10)];
                    for (let z: number = 0; z < annotationList.length; z++) {
                        if (annotationList[parseInt(z.toString(), 10)].annotName === currentAnnot) {
                            const newAnnotation: ITextMarkupAnnotation = annotationList[parseInt(z.toString(), 10)];
                            this.retreieveSelection(newAnnotation, null);
                            this.pdfViewer.textSelectionModule.maintainSelection(newAnnotation.pageNumber, false);
                        }
                    }
                }
            }
        }
        this.isSelectionMaintained = true;
        window.getSelection().removeAllRanges();
    }

    private retreieveSelection(annotation: ITextMarkupAnnotation, element: HTMLElement): void {
        for (let k: number = 0; k < annotation.bounds.length; k++) {
            const bound: ITextMarkupBoundData = annotation.bounds[parseInt(k.toString(), 10)];
            const x: number = (bound.left ? bound.left : bound.Left) * this.pdfViewerBase.getZoomFactor();
            const y: number = (bound.top ? bound.top : bound.Top) * this.pdfViewerBase.getZoomFactor();
            const width: number = (bound.width ? bound.width : bound.Width) * this.pdfViewerBase.getZoomFactor();
            const textLayer: HTMLElement = this.pdfViewerBase.getElement('_textLayer_' + annotation.pageNumber);
            if (textLayer) {
                const textDivs: NodeListOf<ChildNode> = textLayer.childNodes;
                for (let n: number = 0; n < textDivs.length; n++) {
                    if (textDivs[parseInt(n.toString(), 10)]) {
                        const rangebounds: DOMRect =
                            (textDivs[parseInt(n.toString(), 10)] as HTMLElement).getBoundingClientRect() as DOMRect;
                        const top: number = this.getClientValueTop(rangebounds.top, annotation.pageNumber);
                        const currentLeft: number = rangebounds.left - this.pdfViewerBase.getElement('_pageDiv_' + annotation.pageNumber).getBoundingClientRect().left;
                        const totalLeft: number = currentLeft + rangebounds.width;
                        const textDivElement: HTMLElement = textDivs[parseInt(n.toString(), 10)] as HTMLElement;
                        const textDiVLeft: number = parseInt(textDivElement.style.left, 10);
                        const currentTop: number = parseInt(textDivElement.style.top, 10);
                        const isLeftBounds: boolean = this.pdfViewer.textSelectionModule.
                            checkLeftBounds(currentLeft, textDiVLeft, totalLeft, x);
                        const isTopBounds: boolean = this.pdfViewer.textSelectionModule.checkTopBounds(top, currentTop, y);
                        if (isLeftBounds && isTopBounds) {
                            element = textDivs[parseInt(n.toString(), 10)] as HTMLElement;
                            break;
                        }
                    }
                }
                if (element != null) {
                    const boundingRect: DOMRect = this.pdfViewerBase.getElement('_textLayer_' + annotation.pageNumber).
                        getBoundingClientRect() as DOMRect;
                    this.pdfViewer.textSelectionModule.textSelectionOnMouseMove(element, x + boundingRect.left, y + boundingRect.top,
                                                                                false);
                    if ((annotation.bounds.length - 1) === k) {
                        this.pdfViewer.textSelectionModule.textSelectionOnMouseMove(element, x + boundingRect.left + width,
                                                                                    y + boundingRect.top, false, true);
                    }
                }
            }
        }
    }

    /**
     * @param {number} x - It describes about the X
     * @param {number} y - It describes about the Y
     * @param {boolean} isSelected - It describes about the isSelected
     * @private
     * @returns {void}
     */
    public updatePosition(x: number, y: number, isSelected?: boolean): void {
        this.showHideDropletDiv(false);
        const pageTopValue: number = this.pdfViewerBase.pageSize[this.pdfViewerBase.currentPageNumber - 1].top;
        const topClientValue: number = this.getClientValueTop(y, this.pdfViewerBase.currentPageNumber - 1);
        const rightDivElement: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_droplet_right');
        if (isSelected) {
            rightDivElement.style.top = topClientValue * this.pdfViewerBase.getZoomFactor() + pageTopValue * this.pdfViewerBase.getZoomFactor() + 'px';
        } else {
            rightDivElement.style.top = topClientValue + pageTopValue * this.pdfViewerBase.getZoomFactor() + 'px';
        }
        rightDivElement.style.left = x + this.pdfViewerBase.viewerContainer.scrollLeft - this.pdfViewerBase.viewerContainer.getBoundingClientRect().left + 'px';
        this.setDropletVisualRotation(this.pdfViewerBase.currentPageNumber - 1);
    }

    /**
     * @param {number} x - It describes about the X
     * @param {number} y - It describes about the Y
     * @param {boolean} isSelected - It describes about the isSelected
     * @private
     * @returns {void}
     */
    public updateLeftposition(x: number, y: number, isSelected?: boolean): void {
        this.showHideDropletDiv(false);
        const pageTopValue: number = this.pdfViewerBase.pageSize[this.pdfViewerBase.currentPageNumber - 1].top;
        const topClientValue: number = this.getClientValueTop(y, this.pdfViewerBase.currentPageNumber - 1);
        const leftDivElement: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_droplet_left');
        leftDivElement.style.display = '';
        if (isSelected) {

            leftDivElement.style.top = topClientValue * this.pdfViewerBase.getZoomFactor() + pageTopValue * this.pdfViewerBase.getZoomFactor() + 'px';
        } else {
            leftDivElement.style.top = topClientValue + pageTopValue * this.pdfViewerBase.getZoomFactor() + 'px';
        }
        leftDivElement.style.left = x + this.pdfViewerBase.viewerContainer.scrollLeft - this.pdfViewerBase.viewerContainer.getBoundingClientRect().left - (this.dropletHeight * this.pdfViewerBase.getZoomFactor()) + 'px';
        this.setDropletVisualRotation(this.pdfViewerBase.currentPageNumber - 1);
    }

    private setDropletVisualRotation(pageNumber: number): void {
        const pageDetails: ISize = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)];
        const pageRotation: number = this.pdfViewerBase.getAngle(pageDetails.rotation);
        if (pageRotation === 90 || pageRotation === 270) {
            const divRotation: string = pageRotation === 90 ? 'rotate(90deg)' : 'rotate(-90deg)';
            if (this.dropElementLeft && this.dropDivAnnotationLeft) {
                this.dropDivAnnotationLeft.style.transform = divRotation;
                this.dropElementLeft.style.transform = 'rotate(0deg)';
            }
            if (this.dropElementRight && this.dropDivAnnotationRight) {
                this.dropDivAnnotationRight.style.transform = divRotation;
                this.dropElementRight.style.transform = 'rotate(270deg)';
            }
        }
    }

    private getClientValueTop(clientValue: number, pageNumber: number): number {
        if (this.pdfViewerBase.getElement('_pageDiv_' + pageNumber)) {
            return clientValue - this.pdfViewerBase.getElement('_pageDiv_' + pageNumber).getBoundingClientRect().top;
        } else {
            return clientValue;
        }
    }

    /**
     * @param {ITextMarkupAnnotation[]} textMarkupAnnotations - It describes about the text markup annotations
     * @param {number} pageNumber - It describes about the page number
     * @param {boolean} isImportTextMarkup - It describes about the isImportTextMarkup
     * @param {boolean} isAnnotOrderAction - It describes about the isAnnotOrderAction
     * @private
     * @returns {void}
     */
    public renderTextMarkupAnnotationsInPage(textMarkupAnnotations: ITextMarkupAnnotation[], pageNumber: number,
                                             isImportTextMarkup?: boolean, isAnnotOrderAction?: boolean): void {
        // The original code read '.textMarkupAnnotationType' off an array-typed
        // parameter that was previously 'any' and so the read silently evaluated
        // to undefined, which always selected '_annotationCanvas_'. Preserve that
        // exact runtime behaviour without restoring the unsafe 'any' access.
        const canvasId: string = textMarkupAnnotations && textMarkupAnnotations.length > 0 &&
            (textMarkupAnnotations[0]).textMarkupAnnotationType === 'Highlight' ?
            '_blendAnnotationsIntoCanvas_' : '_annotationCanvas_';
        const canvas: HTMLElement = (canvasId === '_blendAnnotationsIntoCanvas_') ? this.pdfViewerBase.getElement(canvasId + pageNumber) :
            this.pdfViewerBase.getAnnotationCanvas(canvasId, pageNumber);
        if (isImportTextMarkup) {
            // Both passes below repaint every highlight of the page, so clear the blend canvas first;
            // otherwise the translucent highlights stack on each import call and render darker.
            this.clearHighlightBlendCanvas(pageNumber);
            this.renderTextMarkupAnnotations(null, pageNumber, canvas, this.pdfViewerBase.getZoomFactor());
            this.renderTextMarkupAnnotations(textMarkupAnnotations, pageNumber, canvas, this.pdfViewerBase.getZoomFactor(), true);
        } else {
            this.renderTextMarkupAnnotations(textMarkupAnnotations, pageNumber, canvas, this.pdfViewerBase.getZoomFactor(),
                                             null, isAnnotOrderAction);
        }
    }

    /**
     * Clears the highlight blend canvas of a page.
     *
     * @private
     * @param {number} pageNumber - The page whose blend canvas is cleared.
     * @returns {void}
     */
    public clearHighlightBlendCanvas(pageNumber: number): void {
        const blendCanvas: HTMLCanvasElement = this.pdfViewerBase.getElement('_blendAnnotationsIntoCanvas_' + pageNumber) as HTMLCanvasElement;
        if (blendCanvas) {
            const blendContext: CanvasRenderingContext2D = blendCanvas.getContext('2d');
            blendContext.setTransform(1, 0, 0, 1, 0, 0);
            blendContext.clearRect(0, 0, blendCanvas.width, blendCanvas.height);
        }
    }

    /**
     * Restores only the Highlight annotations whose bounds intersect the region
     * cleared during Freehand Highlight drawing. Draws onto the caller's canvas
     * inside its own save/restore scope, so the canvas transform, clip and
     * in-progress stroke state are left untouched.
     *
     * @private
     * @param {number} pageNumber - The page being repainted.
     * @param {HTMLCanvasElement} canvas - The blend canvas to restore onto.
     * @param {IRect} region - The cleared region in canvas pixel coordinates.
     * @returns {void}
     */
    public restoreHighlightsInRegion(pageNumber: number, canvas: HTMLCanvasElement, region: IRect): void {
        const annotations: ITextMarkupAnnotation[] = this.getAnnotations(pageNumber, null);
        if (!canvas || !annotations || annotations.length === 0) {
            return;
        }
        const context: CanvasRenderingContext2D = canvas.getContext('2d');
        const factor: number = this.pdfViewerBase.getZoomFactor();
        context.save();
        context.setTransform(1, 0, 0, 1, 0, 0);
        const renderScale: number = this.pdfViewerBase.getAnnotationRenderScale(canvas, pageNumber, factor);
        if (renderScale !== 1) {
            context.scale(renderScale, renderScale);
        }
        for (let i: number = 0; i < annotations.length; i++) {
            const annotation: IImportedTextMarkupPayload = annotations[parseInt(i.toString(), 10)] as IImportedTextMarkupPayload;
            if (!annotation || annotation.textMarkupAnnotationType !== 'Highlight') {
                continue;
            }
            const annotBounds: ITextMarkupBoundData[] = annotation.Bounds ? annotation.Bounds : annotation.bounds;
            if (!annotBounds) {
                continue;
            }
            const opacity: number = !isNullOrUndefined(annotation.Opacity) ? annotation.Opacity : annotation.opacity;
            const color: string = annotation.Color ? annotation.Color : annotation.color;
            context.save();
            if (annotation.hasPdfAppearance && annotation.templateAppearanceImage instanceof HTMLImageElement &&
                !annotation.isAppearanceStale) {
                const annotationRotation: number = annotation.AnnotationRotation ? annotation.AnnotationRotation :
                    annotation.annotationRotation;
                this.renderMarkupAppearanceImage(annotBounds as AnnotBounds[], context, factor, pageNumber,
                                                 annotationRotation, annotation.templateAppearanceImage);
            } else {
                this.renderHighlightAnnotation(annotBounds, opacity, color, context, factor, true, pageNumber);
                // renderHighlightAnnotation leaves one save() open; close it.
                context.restore();
            }
            context.restore();
        }
        context.restore();
    }

    private renderTextMarkupAnnotations(textMarkupAnnotations: ITextMarkupAnnotation[], pageNumber: number, canvas: HTMLElement,
                                        factor: number, isImportAction?: boolean, isAnnotOrderAction?: boolean): ITextMarkupCanvasImages {
        let highlightCanvasContext: IHighlightCanvasContext = null;
        if (canvas) {
            const context: CanvasRenderingContext2D = (canvas as HTMLCanvasElement).getContext('2d');
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.setLineDash([]);
            // When canvas backing store is capped for large pages / extreme zoom, scale the
            // draw transform so bounds * zoomRatio still map into the actual canvas pixels.
            const renderScale: number = this.pdfViewerBase.getAnnotationRenderScale(
                canvas as HTMLCanvasElement, pageNumber, factor);
            if (renderScale !== 1) {
                context.scale(renderScale, renderScale);
            }
            let annotations: IImportedTextMarkupPayload[];
            if (!isImportAction && !isAnnotOrderAction) {
                annotations = this.getAnnotations(pageNumber, textMarkupAnnotations) as IImportedTextMarkupPayload[];
            } else {
                annotations = textMarkupAnnotations as IImportedTextMarkupPayload[];
            }
            if (textMarkupAnnotations) {
                textMarkupAnnotations.forEach(function (textMarkupAnnotation: ITextMarkupAnnotation): void {
                    const exists: boolean = annotations.some(function (existingAnnotation: IImportedTextMarkupPayload): boolean {
                        return existingAnnotation.annotName === (textMarkupAnnotation as IImportedTextMarkupPayload).AnnotName;
                    });
                    if (!exists) {
                        annotations.push(textMarkupAnnotation as IImportedTextMarkupPayload);
                    }
                });
            }
            if (annotations) {
                const distinctAnnotations: IImportedTextMarkupPayload[] = [];
                for (let i: number = 0; i < annotations.length; i++) {
                    let duplicateFound: boolean = false;
                    for (let j: number = 0; j < distinctAnnotations.length; j++) {
                        if (
                            annotations[parseInt(i.toString(), 10)].AnnotName ===
                             distinctAnnotations[parseInt(j.toString(), 10)].AnnotName &&
                            annotations[parseInt(i.toString(), 10)].annotName === distinctAnnotations[parseInt(j.toString(), 10)].annotName
                        ) {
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
                    const annotation: IImportedTextMarkupPayload = annotations[parseInt(i.toString(), 10)];

                    // Check if comment filter is active and should skip rendering this annotation
                    if (!isNullOrUndefined(this.pdfViewer.annotationModule) &&
                        !isNullOrUndefined(this.pdfViewer.annotationModule.getCurrentFilterState)) {
                        const filterState: CommentFilterSettings = this.pdfViewer.annotationModule.getCurrentFilterState();
                        if (filterState && filterState.applyToDocument) {
                            // Check if annotation was added while filter was active - bypass filter if so
                            const annotId: string = annotation.AnnotName || annotation.annotName;
                            if (!isNullOrUndefined(this.pdfViewer.annotationModule.isNewlyAddedAnnotation) &&
                                this.pdfViewer.annotationModule.isNewlyAddedAnnotation(annotId)) {
                                // New annotation - don't skip rendering
                            } else {
                                // Use pre-computed hidden annotation IDs for efficient filtering
                                const hiddenAnnotationIds: string[] = this.pdfViewer.annotationModule.getHiddenAnnotationIds() || [];
                                const annotationIdentifier: string = annotation.annotationId ||
                                    annotation.AnnotName || annotation.annotName;
                                // Skip rendering if annotation is in the hidden IDs set
                                if (hiddenAnnotationIds.indexOf(annotationIdentifier) > -1) {
                                    continue;
                                }
                            }
                        }
                    }

                    if (!isNullOrUndefined(this.pdfViewer.layerViewModule)) {
                        const hiddenAnnotationLayerIds: string[] = this.pdfViewer.layerViewModule.getHiddenAnnotationLayerIds();
                        const annotationLayerIdentifier: string = annotation.annotationId || annotation.annotName;
                        if (hiddenAnnotationLayerIds.indexOf(annotationLayerIdentifier) > -1) {
                            continue;
                        }
                    }

                    let annotationObject: ITextMarkupAnnotation = null;
                    let isAnnotationRotated: boolean;
                    if (annotation.TextMarkupAnnotationType) {
                        if (isImportAction) {
                            if (this.pdfViewerBase.isJsonImported) {
                                const newArray: ITextMarkupBoundData[] = [];
                                for (let i: number = 0; i < annotation.Bounds.length; i++) {
                                    annotation.Bounds[parseInt(i.toString(), 10)] = this.pdfViewerBase.
                                        importJsonForRotatedDocuments(annotation.Rotate, pageNumber,
                                                                      annotation.Bounds[parseInt(i.toString(), 10)],
                                                                      annotation.AnnotationRotation);
                                    annotation.Bounds[parseInt(i.toString(), 10)].left = annotation.Bounds[parseInt(i.toString(), 10)].X;
                                    annotation.Bounds[parseInt(i.toString(), 10)].top = annotation.Bounds[parseInt(i.toString(), 10)].Y;
                                    newArray.push(annotation.Bounds[parseInt(i.toString(), 10)]);
                                }
                                annotation.Bounds = newArray;
                                isAnnotationRotated = this.pdfViewerBase.isPageRotated;
                            }
                        }
                        annotation.annotationAddMode = this.pdfViewer.annotationModule.
                            findAnnotationMode(annotation, pageNumber, annotation.AnnotType);
                        annotation.allowedInteractions = annotation.AllowedInteractions ? annotation.AllowedInteractions :
                            this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
                        annotation.AnnotationSettings = annotation.AnnotationSettings ? annotation.AnnotationSettings :
                            this.pdfViewer.annotationModule.updateAnnotationSettings(annotation);
                        if (annotation.IsLocked) {
                            annotation.AnnotationSettings.isLock = annotation.IsLocked;
                        }
                        let status: AnnotationStatus;
                        if (this.pdfViewerBase.isAnnotationImport) {
                            status = AnnotationStatus.NewlyAdded;
                        }
                        annotationObject = {
                            textMarkupAnnotationType: annotation.TextMarkupAnnotationType,
                            annotationIndex: annotation.AnnotationIndex, color: annotation.Color,
                            allowedInteractions: annotation.allowedInteractions, opacity: annotation.Opacity,
                            bounds: annotation.Bounds, author: annotation.Author, subject: annotation.Subject,
                            modifiedDate: annotation.ModifiedDate, note: annotation.Note, rect: annotation.Rect,
                            annotName: annotation.AnnotName, comments: this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation, annotation.Author), review: { state: annotation.State, stateModel: annotation.StateModel, modifiedDate: annotation.ModifiedDate, author: annotation.Author }, shapeAnnotationType: 'textMarkup', pageNumber: pageNumber,
                            textMarkupContent: annotation.TextMarkupContent, textMarkupStartIndex: 0, textMarkupEndIndex: 0,
                            annotationSelectorSettings: this.getSettings(annotation),
                            customData: this.pdfViewer.annotation.getCustomData(annotation), annotationAddMode:
                             annotation.annotationAddMode, annotationSettings: annotation.AnnotationSettings,
                            isLocked: annotation.IsLocked, isPrint: annotation.IsPrint, isCommentLock: annotation.IsCommentLock,
                            isAnnotationRotated: isAnnotationRotated, annotationRotation: annotation.AnnotationRotation,
                            originalName: annotation.OriginalName ? annotation.OriginalName : null,
                            status: !isNullOrUndefined(annotation.Status) ? annotation.Status : status,
                            hasPdfAppearance: annotation.hasPdfAppearance,
                            templateAppearanceImage: annotation.templateAppearanceImage,
                            templateAppearanceId: annotation.templateAppearanceId,
                            isAppearanceStale: annotation.isAppearanceStale,
                            layer: annotation.Layer
                        };
                        if (annotation.IsMultiSelect) {
                            annotationObject.annotNameCollection = annotation.AnnotNameCollection;
                            annotationObject.annotpageNumbers = annotation.AnnotpageNumbers;
                            annotationObject.isMultiSelect = annotation.IsMultiSelect;
                        }
                        if (annotation.textMarkupContent && annotation.textMarkupContent !== '') {
                            annotationObject.textMarkupContent = annotation.textMarkupContent;
                            annotationObject.textMarkupStartIndex = annotation.textMarkupStartIndex;
                            annotationObject.textMarkupEndIndex = annotation.textMarkupEndIndex;
                        }
                        if (isNullOrUndefined(annotation.TextMarkupContent) && isNullOrUndefined(annotation.textMarkupContent)) {
                            const markedBounds: ITextMarkupBoundData[] = annotation.Bounds;
                            const storedData: { pageText: string } = this.pdfViewerBase.getStoredData(pageNumber, true);
                            if (isNullOrUndefined(storedData)) {
                                this.pdfViewerBase.requestForTextExtraction(pageNumber, annotationObject);
                            }
                            else {
                                const pageCharText: string[] = storedData.pageText.split('');
                                const characterBounds: IRectangle[] = this.pdfViewerBase.textLayer.
                                    characterBound[parseInt(pageNumber.toString(), 10)];
                                const textMarkupContent: string = this.pdfViewerBase.
                                    textMarkUpContent(markedBounds, pageCharText, characterBounds);
                                annotationObject.textMarkupContent = textMarkupContent;
                            }
                        }
                        this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_textMarkup', isImportAction);
                        if (this.isAddAnnotationProgramatically)
                        {
                            // The bounds member is a list, so the width / height read off it
                            // stays undefined exactly as before; only the type is made explicit.
                            const annotationBounds: { width?: number, height?: number } =
                                annotationObject.bounds as { width?: number, height?: number };
                            const settings: ITextMarkupEventSettings = {
                                opacity: annotationObject.opacity, color: annotationObject.color, author: annotation.author,
                                subject: annotation.subject, modifiedDate: annotation.modifiedDate,
                                width: (annotationBounds as ITextMarkupBoundData).width,
                                height: (annotationBounds as ITextMarkupBoundData).height
                            };
                            this.pdfViewer.fireAnnotationAdd(annotationObject.pageNumber, annotationObject.annotName,
                                                             annotation.TextMarkupAnnotationType as AnnotationType, annotationObject.bounds,
                                                             settings);
                        }
                    }
                    const type: string = annotation.TextMarkupAnnotationType ? annotation.TextMarkupAnnotationType :
                        annotation.textMarkupAnnotationType;
                    const annotBounds: ITextMarkupBoundData[] = annotation.Bounds ? annotation.Bounds : annotation.bounds;
                    const opacity: number = !isNullOrUndefined(annotation.Opacity) ? annotation.Opacity : annotation.opacity;
                    const color: string = annotation.Color ? annotation.Color : annotation.color;
                    const annotationRotation: number = annotation.AnnotationRotation ? annotation.AnnotationRotation :
                        annotation.annotationRotation;
                    let isPrint: boolean = true;
                    if (annotation.TextMarkupAnnotationType) {
                        isPrint = annotation.IsPrint;
                    }
                    if (annotation.textMarkupAnnotationType) {
                        isPrint = annotation.isPrint;
                    }
                    if (type === 'Highlight' && isNullOrUndefined(highlightCanvasContext)) {
                        highlightCanvasContext = this.getHighlightCanvasContext(this.isPrintCanvas(canvas), pageNumber);
                    }
                    switch (type) {
                    case 'Highlight':
                        if (annotation.hasPdfAppearance && annotation.templateAppearanceImage instanceof HTMLImageElement &&
                            !annotation.isAppearanceStale) {
                            this.renderMarkupAppearanceImage(annotBounds as AnnotBounds[], highlightCanvasContext.context, factor,
                                                             pageNumber, annotationRotation, annotation.templateAppearanceImage);
                        } else {
                            this.renderHighlightAnnotation(annotBounds, opacity, color, highlightCanvasContext.context,
                                                           factor, isPrint, pageNumber);
                        }
                        break;
                    case 'Strikethrough':
                        if (annotation.hasPdfAppearance && annotation.templateAppearanceImage instanceof HTMLImageElement &&
                            !annotation.isAppearanceStale) {
                            this.renderMarkupAppearanceImage(annotBounds as AnnotBounds[], context, factor, pageNumber,
                                                             annotationRotation, annotation.templateAppearanceImage);
                        } else {
                            this.renderStrikeoutAnnotation(annotBounds, opacity, color, context, factor, pageNumber, isPrint,
                                                           annotationRotation, annotation.textMarkupContent);
                        }
                        break;
                    case 'Underline':
                        if (annotation.hasPdfAppearance && annotation.templateAppearanceImage instanceof HTMLImageElement &&
                            !annotation.isAppearanceStale) {
                            this.renderMarkupAppearanceImage(annotBounds as AnnotBounds[], context, factor, pageNumber,
                                                             annotationRotation, annotation.templateAppearanceImage);
                        } else {
                            this.renderUnderlineAnnotation(annotBounds, opacity, color, context, factor, pageNumber, isPrint,
                                                           annotationRotation);
                        }
                        break;
                    case 'Squiggly':
                        if (annotation.hasPdfAppearance && annotation.templateAppearanceImage instanceof HTMLImageElement &&
                            !annotation.isAppearanceStale) {
                            this.renderMarkupAppearanceImage(annotBounds as AnnotBounds[], context, factor, pageNumber,
                                                             annotationRotation, annotation.templateAppearanceImage);
                        } else {
                            this.renderSquigglyAnnotation(annotBounds, opacity, color, context, factor, pageNumber, isPrint,
                                                          annotationRotation);
                        }
                        break;
                    }
                }
            }
            if (isNullOrUndefined(this.currentTextMarkupAnnotation) || (this.currentTextMarkupAnnotation && (this.currentTextMarkupAnnotation.ShapeAnnotationType !== 'Redaction' &&
                this.currentTextMarkupAnnotation.shapeAnnotationType !== 'Redaction'))) {
                let isMaintainedSelector: boolean = false;
                if (this.currentTextMarkupAnnotation && this.currentTextMarkupAnnotation.annotpageNumbers) {
                    for (let m: number = 0; m < this.currentTextMarkupAnnotation.annotpageNumbers.length; m++) {
                        if (pageNumber === this.currentTextMarkupAnnotation.annotpageNumbers[parseInt(m.toString(), 10)]) {
                            isMaintainedSelector = true;
                            this.isAnnotationSelect = false;
                            break;
                        }
                    }
                }
                if ((pageNumber === this.selectTextMarkupCurrentPage) || isMaintainedSelector) {
                    if (!this.isAnnotationSelect) {
                        this.maintainAnnotationSelection();
                    } else {
                        this.isAnnotationSelect = false;
                    }
                }
                if (this.pdfViewerBase.isPrint) {
                    const annotImg: string = (canvas as HTMLCanvasElement).toDataURL();
                    let highlightImg: string;
                    if (highlightCanvasContext) {
                        highlightImg = (highlightCanvasContext.canvas as HTMLCanvasElement).toDataURL();
                    }
                    return { annotImg, highlightImg };
                }
            }
        }
        return undefined;
    }

    /**
     * Draw a text-markup appearance image into the supplied canvas context.
     * Skips the per-type geometry renderer and uses the decoded /AP stream directly.
     *
     * @param {AnnotBounds[]} annotBounds - quad-point bounds list
     * @param {CanvasRenderingContext2D} context - target canvas 2D context (highlight or annotation)
     * @param {number} factor - current zoom factor
     * @param {number} pageNumber - page index
     * @param {number} pageRotation - page rotation (0..3)
     * @param {HTMLImageElement} appearanceImage - decoded appearance bitmap from the appearance cache
     * @private
     * @returns {void}
     */
    private renderMarkupAppearanceImage(annotBounds: AnnotBounds[], context: CanvasRenderingContext2D, factor: number,
                                        pageNumber: number, pageRotation: number,
                                        appearanceImage: HTMLImageElement): void {
        if (isNullOrUndefined(annotBounds) || isNullOrUndefined(context) || isNullOrUndefined(appearanceImage)) {
            return;
        }
        const pageHeight: number = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)].height;
        const pageWidth: number = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)].width;
        context.save();
        for (let i: number = 0; i < annotBounds.length; i++) {
            const bound: AnnotBounds = annotBounds[parseInt(i.toString(), 10)];
            // The bounds arrive with the server (X) or the client (x) casing.
            const anyCaseBound: IAnnotationBoundsContract = bound;
            let x: number = bound.X ? bound.X : anyCaseBound.x;
            let y: number = bound.Y ? bound.Y : anyCaseBound.y;
            const width: number = bound.Width ? bound.Width : anyCaseBound.width;
            const height: number = bound.Height ? bound.Height : anyCaseBound.height;
            if (pageRotation === 1) {
                const oldX: number = x;
                x = y;
                y = pageWidth - oldX - height;
            } else if (pageRotation === 2) {
                x = pageWidth - x - width;
                y = pageHeight - y - height;
            } else if (pageRotation === 3) {
                const oldX: number = x;
                x = pageHeight - y - width;
                y = oldX;
            }
            context.drawImage(appearanceImage, x * factor, y * factor, width * factor, height * factor);
        }
        context.restore();
    }

    private getHighlightCanvasContext(isPrintCanvas: boolean, pageNumber: number): IHighlightCanvasContext {
        let canvas: HTMLElement;
        if (!isPrintCanvas) {
            canvas = this.pdfViewerBase.getElement('_blendAnnotationsIntoCanvas_' + pageNumber);
            if (isNullOrUndefined(canvas)) {
                const pageDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_pageDiv_' + pageNumber);
                const pageSize: ISize = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)];
                if (pageDiv && pageSize && pageSize.width && pageSize.height) {
                    canvas = this.pdfViewer.annotationModule.createBlendAnnotationsIntoCanvas(pageDiv, pageSize.width,
                                                                                              pageSize.height, pageNumber);
                }
            }
        } else {
            canvas = this.pdfViewerBase.getElement(this.pdfViewer.element.id + '_print_blendAnnotations_canvas_' + pageNumber) as HTMLCanvasElement;
            if (isNullOrUndefined(canvas)) {
                canvas = createElement('canvas', { id: this.pdfViewer.element.id + '_print_blendAnnotations_canvas_' + pageNumber }) as HTMLCanvasElement;
                canvas.style.width = 816 + 'px';
                canvas.style.height = 1056 + 'px';
                const pageWidth: number = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)].width;
                const pageHeight: number = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)].height;
                let zoom : number;
                if (isPrintCanvas) {
                    zoom = 1;
                } else {
                    zoom = this.pdfViewerBase.getZoomFactor();
                }
                const metrics: IAnnotationCanvasMetrics = this.pdfViewerBase.getAnnotationCanvasMetrics(pageWidth, pageHeight, zoom);
                (canvas as HTMLCanvasElement).height = metrics.canvasHeight;
                (canvas as HTMLCanvasElement).width = metrics.canvasWidth;
            }
        }
        const context: CanvasRenderingContext2D = (canvas as HTMLCanvasElement).getContext('2d');
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.setLineDash([]);
        // Keep highlight blend draws aligned when canvas backing store is capped.
        const renderScale: number = this.pdfViewerBase.getAnnotationRenderScale(
            canvas as HTMLCanvasElement, pageNumber, isPrintCanvas ? 1 : this.pdfViewerBase.getZoomFactor());
        if (renderScale !== 1) {
            context.scale(renderScale, renderScale);
        }
        return {context: context, canvas: canvas };
    }

    private isPrintCanvas(canvas: HTMLElement): boolean {
        return canvas && canvas.id.indexOf('_print_annotation_layer_') !== -1 ? true : false;
    }

    /**
     * @param {IImportedTextMarkupPayload} annotation - It describes about the annotation
     * @private
     * @returns {AnnotationSelectorSettingsModel} - the selector settings
     */
    public getSettings(annotation: IImportedTextMarkupPayload): AnnotationSelectorSettingsModel {
        let selector: AnnotationSelectorSettingsModel;
        if (annotation.AnnotationSelectorSettings) {
            selector = typeof(annotation.AnnotationSelectorSettings) === 'string' ? JSON.parse(annotation.AnnotationSelectorSettings) : annotation.AnnotationSelectorSettings;
        } else {
            selector = this.getSelector(annotation.TextMarkupAnnotationType);
        }
        return selector;
    }

    /**
     * @param {string} type - It describes about the type
     * @private
     * @returns {void}
     */
    public drawTextMarkupAnnotations(type: string): void {
        let isDrawn: boolean = false;
        this.isTextMarkupAnnotationMode = true;
        this.pdfViewer.annotationModule.isFormFieldShape = false;
        this.currentTextMarkupAddMode = type;
        let isCleared: boolean = true;
        this.multiPageCollection = [];
        const selectionObject: ISelection[] = this.pdfViewer.textSelectionModule ?
            this.pdfViewer.textSelectionModule.selectionRangeArray : [];
        if (selectionObject.length > 0 && !this.isSelectionMaintained) {
            isDrawn = true;
            this.convertSelectionToTextMarkup(type, selectionObject, this.pdfViewerBase.getZoomFactor());
        }
        const selection: Selection = window.getSelection();
        let targetElement: HTMLElement;
        if (selection && selection.anchorNode) {
            targetElement = selection.anchorNode.parentElement;
        }
        if (this.isEnableTextMarkupResizer(type) && this.isExtended && window.getSelection().toString()) {
            const pageBounds: IPageAnnotationBounds[] = this.getDrawnBounds();
            if (pageBounds[0] && pageBounds[0].bounds) {
                const currentAnnot: ITextMarkupAnnotation = asTextMarkupAnnotation(this.currentTextMarkupAnnotation);
                for (let k: number = 0; k < pageBounds.length; k++) {
                    if (currentAnnot && currentAnnot.pageNumber === pageBounds[parseInt(k.toString(), 10)].pageIndex) {
                        this.currentTextMarkupAnnotation = asAnnotationsInternal(currentAnnot);
                        this.selectTextMarkupCurrentPage = pageBounds[parseInt(k.toString(), 10)].pageIndex;
                        this.updateTextMarkupAnnotationBounds(pageBounds, k);
                    } else {
                        if (currentAnnot) {
                            if (type === '') {
                                type = currentAnnot.textMarkupAnnotationType;
                            }
                        }
                        if (!currentAnnot.isMultiSelect) {
                            let isMultiSelect: boolean = false;
                            if (this.isMultiAnnotation(type)) {
                                this.multiPageCollection.push(currentAnnot);
                                isMultiSelect = true;
                            }
                            this.drawTextMarkups(type, pageBounds[parseInt(k.toString(), 10)].bounds,
                                                 pageBounds[parseInt(k.toString(), 10)].pageIndex,
                                                 pageBounds[parseInt(k.toString(), 10)].rect,
                                                 this.pdfViewerBase.getZoomFactor(), pageBounds[parseInt(k.toString(), 10)].textContent,
                                                 pageBounds[parseInt(k.toString(), 10)].startIndex,
                                                 pageBounds[parseInt(k.toString(), 10)].endIndex,
                                                 isMultiSelect, targetElement);
                        } else {
                            if (currentAnnot.isMultiSelect && currentAnnot.annotNameCollection) {
                                this.modifyCurrentAnnotation(currentAnnot, pageBounds, k);
                            }
                        }
                    }
                }
            }
        } else if (window.getSelection().toString()  && !isDrawn) {
            const pageBounds: IPageAnnotationBounds[] = this.getDrawnBounds();
            const isMultiSelect: boolean = this.isMultiPageAnnotations(pageBounds, type);
            if (pageBounds.length > 0) {
                for (let i: number = 0; i < pageBounds.length; i++) {
                    if (type === '') {
                        isCleared = false;
                    }
                    this.drawTextMarkups(type, pageBounds[parseInt(i.toString(), 10)].bounds,
                                         pageBounds[parseInt(i.toString(), 10)].pageIndex, pageBounds[parseInt(i.toString(), 10)].rect,
                                         this.pdfViewerBase.getZoomFactor(), pageBounds[parseInt(i.toString(), 10)].textContent,
                                         pageBounds[parseInt(i.toString(), 10)].startIndex, pageBounds[parseInt(i.toString(), 10)].endIndex,
                                         isMultiSelect, targetElement);
                }
            }
        }
        if (this.multiPageCollection) {
            for (let j: number = 0; j < this.multiPageCollection.length; j++) {
                this.updateAnnotationNames(this.multiPageCollection[parseInt(j.toString(), 10)],
                                           this.multiPageCollection[parseInt(j.toString(), 10)].pageNumber);
            }
        }
        this.isExtended = false;
        this.isSelectionMaintained = false;
        // this.pdfViewerBase.annotationHelper.redoCollection = [];
        if (isCleared && this.pdfViewer.textSelectionModule) {
            this.pdfViewer.textSelectionModule.clearTextSelection();
        }
        if (this.isEnableTextMarkupResizer(type)) {
            this.updateAnnotationBounds();
        }
    }

    private isMultiPageAnnotations(pageBounds: IPageAnnotationBounds[], type: string): boolean {
        let isMultiSelect: boolean = false;
        for (let n: number = 0; n < pageBounds.length; n++) {
            if (pageBounds[parseInt(n.toString(), 10)].pageIndex !== pageBounds[0].pageIndex && this.isMultiAnnotation(type)) {
                isMultiSelect = true;
                break;
            }
        }
        return isMultiSelect;
    }

    private isMultiAnnotation(type: string) : boolean {
        let isSelection: boolean = false;
        if (type === 'Highlight' && this.pdfViewer.highlightSettings.enableMultiPageAnnotation) {
            isSelection = true;
        } else if (type === 'Underline' && this.pdfViewer.underlineSettings.enableMultiPageAnnotation) {
            isSelection = true;
        } else if (type === 'Strikethrough' && this.pdfViewer.strikethroughSettings.enableMultiPageAnnotation) {
            isSelection = true;
        } else if (type === 'Squiggly' && this.pdfViewer.squigglySettings.enableMultiPageAnnotation) {
            isSelection = true;
        } else if (this.pdfViewer.enableMultiPageAnnotation) {
            isSelection = true;
        }
        return isSelection;
    }

    private modifyCurrentAnnotation(currentAnnot: ITextMarkupAnnotation, pageBounds: IPageAnnotationBounds[], index: number): void {
        for (let c: number = 0; c < currentAnnot.annotNameCollection.length; c++) {
            const currentAnnots: string = currentAnnot.annotNameCollection[parseInt(c.toString(), 10)];
            const annotationList: ITextMarkupAnnotation[] = this.getAnnotations(pageBounds[parseInt(index.toString(), 10)].pageIndex, null);
            if (annotationList) {
                for (let z: number = 0; z < annotationList.length; z++) {
                    if (annotationList[parseInt(z.toString(), 10)].annotName === currentAnnots) {
                        this.currentTextMarkupAnnotation = annotationList[parseInt(z.toString(), 10)];
                        this.selectTextMarkupCurrentPage = pageBounds[parseInt(index.toString(), 10)].pageIndex;
                        this.updateTextMarkupAnnotationBounds(pageBounds, index);
                        break;
                    }
                }
            }
        }
    }

    private drawAnnotationSelector(newAnnotation: ITextMarkupAnnotation, annotation: ITextMarkupAnnotation, newcanvas?: HTMLElement): void {
        let newBounds: ITextMarkupBoundData[] = [];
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
        for (let i: number = 0; i < newAnnotation.bounds.length; i++) {
            const newAnnotationBounds: ITextMarkupBoundData = newAnnotation.bounds[parseInt(i.toString(), 10)];
            currentTop = newAnnotationBounds.top ?
                newAnnotationBounds.top : newAnnotationBounds.Top;
            nextTop = !isNullOrUndefined(newAnnotation.bounds[i + 1]) ? newAnnotation.bounds[i + 1].top ?
                newAnnotation.bounds[i + 1].top : newAnnotation.bounds[i + 1].Top : 0;
            currentLeft = newAnnotationBounds.left ?
                newAnnotationBounds.left : newAnnotationBounds.Left;
            nextLeft = !isNullOrUndefined(newAnnotation.bounds[i + 1]) ? newAnnotation.bounds[i + 1].left ?
                newAnnotation.bounds[i + 1].left : newAnnotation.bounds[i + 1].Left : 0;
            const pageRotate: number = this.pdfViewerBase.pageSize[newAnnotation.pageNumber].rotation;
            currentRotation = !isNullOrUndefined(newAnnotationBounds.rotation) ? newAnnotationBounds.rotation : pageRotate ? pageRotate : 0;
            const rotation180Exists: boolean = (currentRotation === 0) || (currentRotation === 2) || (currentRotation === 180);
            if (rotation180Exists) {
                const currentRight: number = newAnnotationBounds.right ?
                    newAnnotationBounds.right : newAnnotationBounds.Right;
                const nextRight: number = !isNullOrUndefined(newAnnotation.bounds[i + 1]) ?
                    newAnnotation.bounds[i + 1].right ? newAnnotation.bounds[i + 1].right : newAnnotation.bounds[i + 1].Right : 0;
                isEqual = ((nextRight === 0 || Math.abs(currentLeft - nextRight) < 0.5) ||
                    (nextLeft === 0 || Math.abs(currentRight - nextLeft) < 0.5));
            }
            else {
                const currentBottom: number = newAnnotationBounds.bottom ? newAnnotationBounds.bottom : newAnnotationBounds.Bottom;
                const nextBottom: number = !isNullOrUndefined(newAnnotation.bounds[i + 1]) ? newAnnotation.bounds[i + 1].bottom ?
                    newAnnotation.bounds[i + 1].bottom : newAnnotation.bounds[i + 1].Bottom : 0;
                isEqual = (nextBottom === 0 || (Math.abs(nextBottom - currentTop) < 0.5) || Math.abs(nextTop - currentBottom) < 0.5);
            }
            if (newAnnotation.bounds.length > 1 && i < newAnnotation.bounds.length - 1 && (currentTop === nextTop ||
                currentLeft === nextLeft) && isEqual) {
                newBounds.push(newAnnotationBounds);
            } else {
                if (i === newAnnotation.bounds.length - 1 || newAnnotation.bounds.length >= 1) {
                    newBounds.push(newAnnotationBounds);
                }
                if (newBounds.length >= 1) {
                    x = newBounds.reduce((min: number, rect: ITextMarkupBoundData) => (rect.left ? rect.left : rect.Left || 0) < min ?
                        (rect.left ? rect.left : rect.Left || 0) : min, Infinity);
                    y = newBounds.reduce((min: number, rect: ITextMarkupBoundData) => (rect.top ? rect.top : rect.Top || 0) < min ?
                        (rect.top ? rect.top : rect.Top || 0) : min, Infinity);
                    if (!this.pdfViewerBase.clientSideRendering || rotation180Exists) {
                        if (!rotation180Exists) {
                            width = newBounds[0].width ? newBounds[0].width : newBounds[0].Width;
                        }
                        else {
                            height = newBounds[0].height ? newBounds[0].height : newBounds[0].Height;
                        }
                        for (let j: number = 0; j < newBounds.length; j++) {
                            if (!rotation180Exists) {
                                height += newBounds[parseInt(j.toString(), 10)].height ?
                                    newBounds[parseInt(j.toString(), 10)].height : newBounds[parseInt(j.toString(), 10)].Height;
                            }
                            else if ((!isNaN(newBounds[parseInt(j.toString(), 10)].width) &&
                                newBounds[parseInt(j.toString(), 10)].width > 0) || (!isNaN(newBounds[parseInt(j.toString(), 10)].Width) &&
                                newBounds[parseInt(j.toString(), 10)].Width > 0)) {
                                width += newBounds[parseInt(j.toString(), 10)].width ?
                                    newBounds[parseInt(j.toString(), 10)].width : newBounds[parseInt(j.toString(), 10)].Width;
                            }
                        }
                    }
                    else {
                        width += newBounds[0].width ? newBounds[0].width : newBounds[0].Width;
                        height = newBounds.reduce((sum: number, rect: ITextMarkupBoundData) =>
                            sum + (rect.height ? rect.height : rect.Height || 0), 0);
                    }
                    if (!newcanvas) {
                        const canvasId: string = newAnnotation.textMarkupAnnotationType === 'Highlight' ? '_blendAnnotationsIntoCanvas_' : '_annotationCanvas_';
                        newcanvas = (canvasId === '_blendAnnotationsIntoCanvas_') ? this.pdfViewerBase.getElement(canvasId + newAnnotation.pageNumber) :
                            this.pdfViewerBase.getAnnotationCanvas(canvasId, newAnnotation.pageNumber);
                    }
                    if (width !== 0 && height !== 0) {
                        this.drawAnnotationSelectRect(newcanvas, this.getMagnifiedValue(x - 0.5, this.pdfViewerBase.getZoomFactor()),
                                                      this.getMagnifiedValue(y - 0.5, this.pdfViewerBase.getZoomFactor()),
                                                      this.getMagnifiedValue(width + 0.5, this.pdfViewerBase.getZoomFactor()),
                                                      this.getMagnifiedValue(height + 0.5, this.pdfViewerBase.getZoomFactor()), annotation);
                    }
                    newBounds = [];
                    width = 0;
                    height = 0;
                }
            }
        }
    }

    private selectMultiPageAnnotations(annotation: ITextMarkupAnnotation): void {
        for (let k: number = 0; k < annotation.annotNameCollection.length; k++) {
            const currentAnnot: string = annotation.annotNameCollection[parseInt(k.toString(), 10)];
            if (currentAnnot !== annotation.annotName) {
                for (let p: number = 0; p < annotation.annotpageNumbers.length; p++) {
                    const currentPage: number = annotation.annotpageNumbers[parseInt(p.toString(), 10)];
                    const annotationList: ITextMarkupAnnotation[] = this.getAnnotations(currentPage, null);
                    if (annotationList) {
                        for (let z: number = 0; z < annotationList.length; z++) {
                            if (annotationList[parseInt(z.toString(), 10)].annotName === currentAnnot) {
                                const newAnnotation: ITextMarkupAnnotation = annotationList[parseInt(z.toString(), 10)];
                                this.drawAnnotationSelector(newAnnotation, annotation);
                            }
                        }
                    }
                }
            }
        }
    }

    private deletMultiPageAnnotation(annotation: ITextMarkupAnnotation): void {
        for (let k: number = 0; k < annotation.annotNameCollection.length; k++) {
            const currentAnnot: string = annotation.annotNameCollection[parseInt(k.toString(), 10)];
            if (currentAnnot !== annotation.annotName) {
                for (let p: number = 0; p < annotation.annotpageNumbers.length; p++) {
                    const currentPage: number = annotation.annotpageNumbers[parseInt(p.toString(), 10)];
                    const annotationList: ITextMarkupAnnotation[] = this.getAnnotations(currentPage, null);
                    if (annotationList) {
                        for (let z: number = 0; z < annotationList.length; z++) {
                            if (annotationList[parseInt(z.toString(), 10)].annotName === currentAnnot) {
                                const newAnnotation: ITextMarkupAnnotation = annotationList[parseInt(z.toString(), 10)];
                                let deletedAnnotation: ITextMarkupAnnotation = null;
                                deletedAnnotation = annotationList.splice(z, 1)[0];
                                this.pdfViewer.annotationModule.addAction(currentPage, z, deletedAnnotation, 'Text Markup Deleted', null);
                                this.currentAnnotationIndex = z;
                                this.pdfViewer.annotation.stickyNotesAnnotationModule.findPosition(deletedAnnotation, 'textMarkup');
                                const removeDiv: HTMLElement = document.getElementById(deletedAnnotation.annotName);
                                if (removeDiv) {
                                    if (removeDiv.parentElement.childElementCount === 1) {
                                        this.pdfViewer.annotationModule.stickyNotesAnnotationModule.updateAccordionContainer(removeDiv);
                                    } else {
                                        removeDiv.remove();
                                    }
                                }
                                this.pdfViewer.annotationModule.updateAnnotationCollection(newAnnotation);
                                this.manageAnnotations(annotationList, currentPage);
                                this.pdfViewer.annotationModule.updateImportAnnotationCollection(newAnnotation, newAnnotation.pageNumber, 'textMarkupAnnotation');
                                this.pdfViewer.annotationModule.renderAnnotations(currentPage, null, null, null);
                            }
                        }
                    }
                }
            }
        }
    }

    private modifyMultiPageAnnotations(annotation: ITextMarkupAnnotation, property: string, value: string | number | boolean,
                                       status?: string): void {
        for (let k: number = 0; k < annotation.annotNameCollection.length; k++) {
            const currentAnnot: string = annotation.annotNameCollection[parseInt(k.toString(), 10)];
            if (currentAnnot !== annotation.annotName) {
                for (let p: number = 0; p < annotation.annotpageNumbers.length; p++) {
                    const currentPage: number = annotation.annotpageNumbers[parseInt(p.toString(), 10)];
                    const annotationList: ITextMarkupAnnotation[] = this.getAnnotations(currentPage, null);
                    if (annotationList) {
                        for (let z: number = 0; z < annotationList.length; z++) {
                            if (annotationList[parseInt(z.toString(), 10)].annotName === currentAnnot) {
                                if (property === 'Color') {
                                    annotationList[parseInt(z.toString(), 10)].color = value as string;
                                } else {
                                    annotationList[parseInt(z.toString(), 10)].opacity = value as number;
                                }
                                annotationList[parseInt(z.toString(), 10)].modifiedDate =
                                 this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
                                this.currentAnnotationIndex = z;
                                if (status === null || status === 'changed') {
                                    this.pdfViewer.annotationModule.addAction(annotationList[parseInt(z.toString(), 10)].pageNumber, z, annotationList[parseInt(z.toString(), 10)], 'Text Markup Property modified', property);
                                }
                                if (annotationList[parseInt(z.toString(), 10)].status !== 'NewlyAdded') {
                                    annotationList[parseInt(z.toString(), 10)].status = AnnotationStatus.ExistingModified;
                                }
                                this.pdfViewer.annotationModule.invalidateAppearanceImage(annotationList[parseInt(z.toString(), 10)]);
                                this.pdfViewer.annotationModule.stickyNotesAnnotationModule.
                                    updateAnnotationModifiedDate(annotationList[parseInt(z.toString(), 10)]);
                                this.manageAnnotations(annotationList, currentPage);
                                this.pdfViewer.annotationModule.renderAnnotations(currentPage, null, null, null);
                            }
                        }
                    }
                }
            }
        }
    }

    private convertSelectionToTextMarkup(type: string, selectionObject: ISelection[], factor: number): void {
        let isMultiSelect: boolean = false;
        this.triggerAddEvent = false;
        this.multiPageCollection = [];
        for (let i: number = 0; i < selectionObject.length; i++) {
            const textValue: string = selectionObject[parseInt(i.toString(), 10)].textContent;
            let indexes: ITextMarkupIndexes;
            if (selectionObject[parseInt(i.toString(), 10)].startNode === selectionObject[parseInt(i.toString(), 10)].endNode) {
                const parentText: string = document.getElementById(selectionObject[parseInt(i.toString(), 10)].startNode).textContent;
                indexes = this.getIndexNumbers(selectionObject[parseInt(i.toString(), 10)].pageNumber, textValue, parentText);
            } else {
                indexes = this.getIndexNumbers(selectionObject[parseInt(i.toString(), 10)].pageNumber, textValue);
            }
            if (!isMultiSelect) {
                for (let n: number = 1; n < selectionObject.length; n++) {
                    if (selectionObject[parseInt(n.toString(), 10)].pageNumber !== selectionObject[0].pageNumber &&
                     this.isMultiAnnotation(type)) {
                        isMultiSelect = true;
                        break;
                    }
                }
            }
            if (this.isMultiAnnotation(type) && (selectionObject.length - 1) === i) {
                this.triggerAddEvent = true;
            }
            this.drawTextMarkups(type, selectionObject[parseInt(i.toString(), 10)].rectangleBounds,
                                 selectionObject[parseInt(i.toString(), 10)].pageNumber, selectionObject[parseInt(i.toString(), 10)].bound,
                                 factor, textValue, indexes.startIndex, indexes.endIndex, isMultiSelect,
                                 document.getElementById(selectionObject[parseInt(i.toString(), 10)].startNode));
        }
    }

    private updateTextMarkupAnnotationBounds(pageBounds: IPageAnnotationBounds[], currentIndex: number): void {
        if (this.currentTextMarkupAnnotation) {
            const pageAnnotations: ITextMarkupAnnotation[] =
             this.getAnnotations(pageBounds[parseInt(currentIndex.toString(), 10)].pageIndex, null);
            let annotation: ITextMarkupAnnotation = null;
            if (pageAnnotations) {
                for (let i: number = 0; i < pageAnnotations.length; i++) {
                    if (JSON.stringify(this.currentTextMarkupAnnotation) === JSON.stringify(pageAnnotations[parseInt(i.toString(), 10)])) {
                        pageAnnotations[parseInt(i.toString(), 10)].bounds = pageBounds[parseInt(currentIndex.toString(), 10)].bounds;
                        pageAnnotations[parseInt(i.toString(), 10)].textMarkupContent =
                         pageBounds[parseInt(currentIndex.toString(), 10)].textContent;
                        pageAnnotations[parseInt(i.toString(), 10)].textMarkupStartIndex =
                         pageBounds[parseInt(currentIndex.toString(), 10)].startIndex;
                        pageAnnotations[parseInt(i.toString(), 10)].textMarkupEndIndex =
                         pageBounds[parseInt(currentIndex.toString(), 10)].endIndex;
                        pageAnnotations[parseInt(i.toString(), 10)].modifiedDate =
                         this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
                        annotation = pageAnnotations[parseInt(i.toString(), 10)];
                        if (pageAnnotations[parseInt(i.toString(), 10)].status !== 'NewlyAdded') {
                            pageAnnotations[parseInt(i.toString(), 10)].status = AnnotationStatus.ExistingModified;
                        }
                    }
                }
                this.manageAnnotations(pageAnnotations, pageBounds[parseInt(currentIndex.toString(), 10)].pageIndex);
                this.currentTextMarkupAnnotation = null;
                this.pdfViewer.annotationModule.renderAnnotations(pageBounds[parseInt(currentIndex.toString(), 10)].pageIndex,
                                                                  null, null, null);
                this.pdfViewerBase.updateDocumentEditedProperty(true);
                if (annotation) {
                    const settings: ITextMarkupEventSettings = { opacity: annotation.opacity, color: annotation.color,
                        author: annotation.author, subject: annotation.subject, modifiedDate: annotation.modifiedDate };
                    const multiPageCollection: ITextMarkupAnnotation[] = this.multiPageCollectionList(annotation);
                    if (multiPageCollection.length > 0) {
                        if ((pageBounds.length - 1) === currentIndex) {
                            this.pdfViewer.fireAnnotationResize(pageBounds[parseInt(currentIndex.toString(), 10)].pageIndex,
                                                                annotation.annotName, annotation.textMarkupAnnotationType as AnnotationType,
                                                                annotation.bounds, settings, annotation.textMarkupContent,
                                                                annotation.textMarkupStartIndex, annotation.textMarkupEndIndex,
                                                                null, multiPageCollection);
                        }
                    } else {
                        this.pdfViewer.fireAnnotationResize(pageBounds[parseInt(currentIndex.toString(), 10)].pageIndex,
                                                            annotation.annotName, annotation.textMarkupAnnotationType as AnnotationType,
                                                            annotation.bounds, settings, annotation.textMarkupContent,
                                                            annotation.textMarkupStartIndex, annotation.textMarkupEndIndex, null);
                    }
                }
                this.currentAnnotationIndex = null;
                this.selectTextMarkupCurrentPage = null;
            }
        }
    }

    /**
     * @param {ITextMarkupAnnotation} annotation - It describes about the annotation
     * @private
     * @returns {ITextMarkupAnnotation[]} - the multi page annotation collection
     */
    public multiPageCollectionList(annotation: ITextMarkupAnnotation): ITextMarkupAnnotation[] {
        const multiPageCollectionList: ITextMarkupAnnotation[] = [];
        if (annotation.isMultiSelect && annotation.annotNameCollection) {
            multiPageCollectionList.push(annotation);
            for (let k: number = 0; k < annotation.annotNameCollection.length; k++) {
                const currentAnnot: string = annotation.annotNameCollection[parseInt(k.toString(), 10)];
                if (currentAnnot !== annotation.annotName) {
                    for (let p: number = 0; p < annotation.annotpageNumbers.length; p++) {
                        const currentPage: number = annotation.annotpageNumbers[parseInt(p.toString(), 10)];
                        const annotationList: ITextMarkupAnnotation[] = this.getAnnotations(currentPage, null);
                        if (annotationList) {
                            for (let z: number = 0; z < annotationList.length; z++) {
                                if (annotationList[parseInt(z.toString(), 10)].annotName === currentAnnot) {
                                    multiPageCollectionList.push(annotationList[parseInt(z.toString(), 10)]);
                                }
                            }
                        }
                    }
                }
            }
        }
        return multiPageCollectionList;
    }

    private updateAnnotationNames(annotations: ITextMarkupAnnotation, pageNumber: number): void {
        if (annotations) {
            const pageAnnotations: ITextMarkupAnnotation[] = this.getAnnotations(pageNumber, null);
            let annotation: ITextMarkupAnnotation = null;
            if (pageAnnotations) {
                for (let i: number = 0; i < pageAnnotations.length; i++) {
                    if (annotations.annotName === pageAnnotations[parseInt(i.toString(), 10)].annotName) {
                        const annotNamesCollections: string[] = [];
                        const annotpageNumbers: number[] = [];
                        for (let p: number = 0; p < this.multiPageCollection.length; p++) {
                            annotNamesCollections.push(this.multiPageCollection[parseInt(p.toString(), 10)].annotName);
                            annotpageNumbers.push(this.multiPageCollection[parseInt(p.toString(), 10)].pageNumber);
                        }
                        pageAnnotations[parseInt(i.toString(), 10)].isMultiSelect = true;
                        pageAnnotations[parseInt(i.toString(), 10)].annotNameCollection = annotNamesCollections;
                        pageAnnotations[parseInt(i.toString(), 10)].annotpageNumbers = annotpageNumbers;
                        annotation = pageAnnotations[parseInt(i.toString(), 10)];
                        if (pageAnnotations[parseInt(i.toString(), 10)].status !== 'NewlyAdded') {
                            pageAnnotations[parseInt(i.toString(), 10)].status = AnnotationStatus.ExistingModified;
                        }
                    }
                }
                this.manageAnnotations(pageAnnotations, pageNumber);
            }
        }
    }

    private updateAnnotationContent(annotation: ITextMarkupAnnotation, pageBound: IPageAnnotationBounds): void {
        if (annotation) {
            const pageAnnotations: ITextMarkupAnnotation[] = this.getAnnotations(this.selectTextMarkupCurrentPage, null);
            let annotation: ITextMarkupAnnotation = null;
            if (pageAnnotations) {
                for (let i: number = 0; i < pageAnnotations.length; i++) {
                    if (JSON.stringify(this.currentTextMarkupAnnotation) === JSON.stringify(pageAnnotations[parseInt(i.toString(), 10)])) {
                        pageAnnotations[parseInt(i.toString(), 10)].textMarkupContent = pageBound.textContent;
                        pageAnnotations[parseInt(i.toString(), 10)].textMarkupStartIndex = pageBound.startIndex;
                        pageAnnotations[parseInt(i.toString(), 10)].textMarkupEndIndex = pageBound.endIndex;
                        annotation = pageAnnotations[parseInt(i.toString(), 10)];
                        if (pageAnnotations[parseInt(i.toString(), 10)].status !== 'NewlyAdded') {
                            pageAnnotations[parseInt(i.toString(), 10)].status = AnnotationStatus.ExistingModified;
                        }
                    }
                    this.pdfViewer.annotationModule.storeAnnotationCollections(pageAnnotations[parseInt(i.toString(), 10)],
                                                                               this.selectTextMarkupCurrentPage);
                }
                this.manageAnnotations(pageAnnotations, this.selectTextMarkupCurrentPage);
            }
        }
    }

    private drawTextMarkups(type: string, bounds: ITextMarkupBoundData[], pageNumber: number, rect: ITextMarkupBoundData, factor: number,
                            textContent: string, startIndex: number, endIndex: number, isMultiSelect?: boolean,
                            targetElement?: HTMLElement): void {
        let annotation: ITextMarkupAnnotation = null;
        this.isNewAnnotation = false;
        let author: string = 'Guest';
        let subject: string;
        let context: CanvasRenderingContext2D = (type === 'Highlight') ? this.getPageContext(pageNumber, '_blendAnnotationsIntoCanvas_') : this.getPageContext(pageNumber, '_annotationCanvas_');
        const modifiedDate: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
        this.highlightColor = this.highlightColor ? this.highlightColor : this.pdfViewer.highlightSettings.color ? this.pdfViewer.highlightSettings.color : '#FFDF56';
        this.underlineColor = this.underlineColor ? this.underlineColor : this.pdfViewer.underlineSettings.color ? this.pdfViewer.underlineSettings.color : '#00ff00';
        this.strikethroughColor = this.strikethroughColor ? this.strikethroughColor : this.pdfViewer.strikethroughSettings.color ? this.pdfViewer.strikethroughSettings.color : '#ff0000';
        this.squigglyColor = this.squigglyColor ? this.squigglyColor : (this.pdfViewer.squigglySettings.color ? this.pdfViewer.squigglySettings.color : '#ff0000');
        this.highlightOpacity = !isNullOrUndefined(this.pdfViewer.highlightSettings.opacity) ?
            this.pdfViewer.highlightSettings.opacity : this.highlightOpacity;
        this.underlineOpacity = !isNullOrUndefined(this.pdfViewer.underlineSettings.opacity) ?
            this.pdfViewer.underlineSettings.opacity : this.underlineOpacity;
        this.strikethroughOpacity = !isNullOrUndefined(this.pdfViewer.strikethroughSettings.opacity) ?
            this.pdfViewer.strikethroughSettings.opacity : this.strikethroughOpacity;
        this.squigglyOpacity = !isNullOrUndefined(this.pdfViewer.squigglySettings.opacity) ?
            this.pdfViewer.squigglySettings.opacity : this.squigglyOpacity;
        this.annotationAddMode = 'UI Drawn Annotation';
        let allowedInteractions: AllowedInteraction[];
        const pageDetails: ISize = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)];
        let annotationRotate: number = 0;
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
            if (type === 'Highlight') {
                context.setTransform(1, 0, 0, 1, 0, 0);
                const renderScale: number = this.pdfViewerBase.getAnnotationRenderScale(
                    context.canvas, pageNumber, factor);
                if (renderScale !== 1) {
                    context.scale(renderScale, renderScale);
                }
            }
            context.setLineDash([]);
            switch (type) {
            case 'Highlight':
                this.isNewAnnotation = true;
                subject = (this.pdfViewer.highlightSettings.subject !== '' && this.pdfViewer.highlightSettings.subject) ? this.pdfViewer.highlightSettings.subject : this.pdfViewer.annotationSettings.subject ? this.pdfViewer.annotationSettings.subject : 'Highlight';
                author = (this.pdfViewer.highlightSettings.author !== 'Guest' && this.pdfViewer.highlightSettings.author) ? this.pdfViewer.highlightSettings.author : this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
                allowedInteractions = this.pdfViewer.highlightSettings.allowedInteractions
                    ? this.pdfViewer.highlightSettings.allowedInteractions
                    : [AllowedInteraction.None];
                if (isNullOrUndefined(this.highlightOpacity)) {
                    this.highlightOpacity = 1;
                }
                annotation = this.getAddedAnnotation(type, this.highlightColor, this.highlightOpacity, bounds, author, subject, modifiedDate, '', false, rect, pageNumber, textContent, startIndex, endIndex, isMultiSelect, allowedInteractions, annotationRotate);
                if (annotation) {
                    this.renderHighlightAnnotation(annotation.bounds, annotation.opacity, annotation.color, context,
                                                   factor, annotation.isPrint, pageNumber);
                }
                break;
            case 'Strikethrough':
                this.isNewAnnotation = true;
                subject = (this.pdfViewer.strikethroughSettings.subject !== '' &&  this.pdfViewer.strikethroughSettings.subject) ? this.pdfViewer.strikethroughSettings.subject : this.pdfViewer.annotationSettings.subject ? this.pdfViewer.annotationSettings.subject : 'Strikethrough';
                author = (this.pdfViewer.strikethroughSettings.author !== 'Guest' &&  this.pdfViewer.strikethroughSettings.author) ? this.pdfViewer.strikethroughSettings.author : this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
                allowedInteractions = this.pdfViewer.strikethroughSettings.allowedInteractions
                    ? this.pdfViewer.strikethroughSettings.allowedInteractions
                    : [AllowedInteraction.None];
                if (targetElement && targetElement.style.transform !== '') {
                    if (targetElement.style.transform.startsWith('rotate(90deg)')) {
                        annotationRotate = Math.abs(pageRotation - 90);
                    }
                    else if (targetElement.style.transform.startsWith('rotate(180deg)')) {
                        annotationRotate = Math.abs(pageRotation - 180);
                    }
                    else if (targetElement.style.transform.startsWith('rotate(-90deg)')) {
                        annotationRotate = Math.abs(pageRotation - 270);
                    }
                    else {
                        annotationRotate = pageRotation;
                    }
                }
                if (isNullOrUndefined(this.strikethroughOpacity)) {
                    this.strikethroughOpacity = 1;
                }
                annotation = this.getAddedAnnotation(type, this.strikethroughColor, this.strikethroughOpacity, bounds, author, subject, modifiedDate, '', false, rect, pageNumber, textContent, startIndex, endIndex, isMultiSelect, allowedInteractions, annotationRotate);
                if (annotation) {
                    this.renderStrikeoutAnnotation(annotation.bounds, annotation.opacity, annotation.color, context,
                                                   factor, pageNumber, annotation.isPrint, annotation.annotationRotation,
                                                   annotation.textMarkupContent);
                }
                break;
            case 'Underline':
                this.isNewAnnotation = true;
                subject = (this.pdfViewer.underlineSettings.subject !== '' && this.pdfViewer.underlineSettings.subject) ? this.pdfViewer.underlineSettings.subject : this.pdfViewer.annotationSettings.subject ? this.pdfViewer.annotationSettings.subject : 'Underline';
                author = (this.pdfViewer.underlineSettings.author !== 'Guest' && this.pdfViewer.underlineSettings.author) ? this.pdfViewer.underlineSettings.author : this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
                allowedInteractions = this.pdfViewer.underlineSettings.allowedInteractions
                    ? this.pdfViewer.underlineSettings.allowedInteractions
                    : [AllowedInteraction.None];
                if (targetElement && targetElement.style.transform !== '') {
                    if (targetElement.style.transform.startsWith('rotate(90deg)')) {
                        annotationRotate = Math.abs(pageRotation - 90);
                    }
                    else if (targetElement.style.transform.startsWith('rotate(180deg)')) {
                        annotationRotate = Math.abs(pageRotation - 180);
                    }
                    else if (targetElement.style.transform.startsWith('rotate(-90deg)')) {
                        annotationRotate = Math.abs(pageRotation - 270);
                    }
                    else {
                        annotationRotate = pageRotation;
                    }
                }
                if (isNullOrUndefined(this.underlineOpacity)) {
                    this.underlineOpacity = 1;
                }
                annotation = this.getAddedAnnotation(type, this.underlineColor, this.underlineOpacity, bounds, author, subject, modifiedDate, '', false, rect, pageNumber, textContent, startIndex, endIndex, isMultiSelect, allowedInteractions, annotationRotate);
                if (annotation) {
                    this.renderUnderlineAnnotation(annotation.bounds, annotation.opacity, annotation.color, context,
                                                   factor, pageNumber, annotation.isPrint, annotation.annotationRotation);
                }
                break;
            case 'Squiggly':
                this.isNewAnnotation = true;
                subject = (this.pdfViewer.squigglySettings.subject !== '' && this.pdfViewer.squigglySettings.subject) ? this.pdfViewer.squigglySettings.subject : this.pdfViewer.annotationSettings.subject ? this.pdfViewer.annotationSettings.subject : 'Squiggly';
                author = (this.pdfViewer.squigglySettings.author !== 'Guest' && this.pdfViewer.squigglySettings.subject) ? this.pdfViewer.squigglySettings.author : this.pdfViewer.annotationSettings.author ? this.pdfViewer.annotationSettings.author : 'Guest';
                allowedInteractions = this.pdfViewer.squigglySettings.allowedInteractions
                    ? this.pdfViewer.squigglySettings.allowedInteractions
                    : [AllowedInteraction.None];
                if (targetElement && targetElement.style.transform !== '') {
                    if (targetElement.style.transform.startsWith('rotate(90deg)')) {
                        annotationRotate = Math.abs(pageRotation - 90);
                    }
                    else if (targetElement.style.transform.startsWith('rotate(180deg)')) {
                        annotationRotate = Math.abs(pageRotation - 180);
                    }
                    else if (targetElement.style.transform.startsWith('rotate(-90deg)')) {
                        annotationRotate = Math.abs(pageRotation - 270);
                    }
                    else {
                        annotationRotate = pageRotation;
                    }
                }
                bounds = this.getFormattedSquigglyBounds(bounds, pageRotation, textContent);
                annotation = this.getAddedAnnotation(type, this.squigglyColor, this.squigglyOpacity, bounds, author, subject, modifiedDate, '', false, rect, pageNumber, textContent, startIndex, endIndex, isMultiSelect, allowedInteractions, annotationRotate);
                if (annotation) {
                    this.renderSquigglyAnnotation(annotation.bounds, annotation.opacity, annotation.color, context,
                                                  factor, pageNumber, annotation.isPrint, annotation.annotationRotation);
                }
                break;
            }
            this.isNewAnnotation = false;
            if (annotation) {
                this.pdfViewerBase.updateDocumentEditedProperty(true);
                const settings: ITextMarkupEventSettings = { opacity: annotation.opacity, color: annotation.color,
                    author: annotation.author, subject: annotation.subject, modifiedDate: annotation.modifiedDate };
                if (this.isMultiAnnotation(type)) {
                    if (this.triggerAddEvent) {
                        this.pdfViewer.fireAnnotationAdd(pageNumber, annotation.annotName, (type as AnnotationType),
                                                         annotation.bounds, settings, textContent, startIndex, endIndex,
                                                         null, this.multiPageCollection);
                    }
                } else {
                    this.pdfViewer.fireAnnotationAdd(pageNumber, annotation.annotName, (type as AnnotationType),
                                                     annotation.bounds, settings, textContent, startIndex, endIndex);
                }
            }
            if (Browser.isDevice && !this.pdfViewer.enableDesktopMode && this.pdfViewer.enableToolbar &&
                 this.pdfViewer.enableAnnotationToolbar) {
                this.pdfViewer.toolbarModule.annotationToolbarModule.createPropertyTools(type);
            }
        }
    }

    private retreiveTextIndex(annotation: ITextMarkupAnnotation): ITextMarkupAnnotation {
        if (annotation.textMarkupContent === '') {
            this.retreieveSelection(annotation, null);
            const pageBounds: IPageAnnotationBounds[] = this.getDrawnBounds();
            window.getSelection().removeAllRanges();
            if (pageBounds[0] && pageBounds[0].bounds) {
                this.updateAnnotationContent(annotation, pageBounds[0]);
                annotation.textMarkupContent = pageBounds[0].textContent;
                annotation.textMarkupStartIndex = pageBounds[0].startIndex;
                annotation.textMarkupEndIndex = pageBounds[0].endIndex;
            }
        }
        return annotation;
    }

    private renderHighlightAnnotation(bounds: ITextMarkupBoundData[], opacity: number, color: string, context: CanvasRenderingContext2D,
                                      factor: number, isPrint: boolean, pageIndex: number): void {
        const zoomRatio: number = this.pdfViewerBase.getZoomRatio(factor);
        for (let i: number = 0; i < bounds.length; i++) {
            const bound: ITextMarkupBoundData = bounds[parseInt(i.toString(), 10)];
            context.beginPath();
            let x: number = !isNullOrUndefined(bound.X) ? bound.X : bound.left;
            let y: number = !isNullOrUndefined(bound.Y) ? bound.Y : bound.top;
            let width: number = bound.Width ? bound.Width : bound.width;
            let height: number = bound.Height ? bound.Height : bound.height;
            let rotation: number = bound.Rotation ? bound.Rotation : bound.rotation;
            x = !isNullOrUndefined(x) ? x : bound.x;
            y = !isNullOrUndefined(y) ? y : bound.y;
            // The highlighted position is slightly increased. So Subtract -0.5 from the height.
            const pageDetails: ISize = this.pdfViewerBase.pageSize[parseInt(pageIndex.toString(), 10)];
            if (this.pdfViewerBase.clientSideRendering) {
                if (rotation >= 0) {
                    rotation = Math.abs(rotation) / 90;
                }
                if ((rotation === 0 || rotation === 2) || (pageDetails.rotation === 0 || pageDetails.rotation === 2)) {
                    height = height - 0.5;
                } else if ((rotation === 1 || rotation === 3) || (pageDetails.rotation === 1 || pageDetails.rotation === 3)) {
                    width = width - 0.5;
                }
            } else {
                height = height - 1;
            }
            if (context.canvas.id === this.pdfViewer.element.id + '_print_annotation_layer_' + pageIndex ||
                context.canvas.id === this.pdfViewer.element.id + '_print_blendAnnotations_canvas_' + pageIndex) {
                if (isPrint) {
                    context.rect((x * zoomRatio), (y * zoomRatio), (width * zoomRatio), (height * zoomRatio));
                    context.globalAlpha = opacity;
                    context.closePath();
                    context.fillStyle = color;
                    (context as CanvasRenderingContext2D & { msFillRule?: string }).msFillRule = 'nonzero';
                    context.fill();
                }
            } else {
                context.rect((x * zoomRatio), (y * zoomRatio), (width * zoomRatio), (height * zoomRatio));
                context.globalAlpha = opacity;
                context.closePath();
                context.fillStyle = color;
                (context as CanvasRenderingContext2D & { msFillRule?: string }).msFillRule = 'nonzero';
                context.fill();
            }
        }
        context.save();
    }

    private renderStrikeoutAnnotation(bounds: ITextMarkupBoundData[], opacity: number, color: string, context: CanvasRenderingContext2D,
                                      factor: number, pageNumber: number, isPrint: boolean, annotationRotation: number,
                                      textContent: string): void {
        for (let i: number = 0; i < bounds.length; i++) {
            const bound: INormalizedBound = this.getProperBounds(bounds[parseInt(i.toString(), 10)]);
            const pageDetails: ISize = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)];
            const factorRatio : number = this.pdfViewerBase.getZoomRatio(factor);
            let rotation: number = pageDetails.rotation;
            if (annotationRotation || (this.pdfViewerBase.clientSideRendering && bounds[parseInt(i.toString(), 10)].rotation)) {
                const pageRotation: number = this.pdfViewerBase.getAngle(rotation);
                rotation = this.pdfViewerBase.clientSideRendering ? Math.abs(bounds[parseInt(i.toString(), 10)].rotation) / 90 :
                    Math.abs(annotationRotation - pageRotation) / 90;
            }
            if (context.canvas.id === this.pdfViewer.element.id + '_print_annotation_layer_' + pageNumber) {
                if (isPrint) {
                    if (rotation === 1) {
                        this.drawLine(opacity, (bound.x + (bound.width / 2)), bound.y, bound.width, bound.height, color,
                                      factorRatio, context, pageNumber, this.pdfViewerBase.clientSideRendering ?
                                          bounds[parseInt(i.toString(), 10)].rotation : annotationRotation, textContent);
                    } else if (rotation === 2) {
                        this.drawLine(opacity, bound.x, (bound.y + (bound.height / 2)), bound.width, bound.height, color,
                                      factorRatio, context, pageNumber, this.pdfViewerBase.clientSideRendering ?
                                          bounds[parseInt(i.toString(), 10)].rotation : annotationRotation, textContent);
                    } else if (rotation === 3) {
                        this.drawLine(opacity, bound.x, bound.y, (bound.width / 2), bound.height, color, factorRatio, context,
                                      pageNumber, this.pdfViewerBase.clientSideRendering ? bounds[parseInt(i.toString(), 10)].rotation :
                                          annotationRotation, textContent);
                    } else {
                        this.drawLine(opacity, bound.x, bound.y, bound.width, (bound.height / 2), color, factorRatio, context,
                                      pageNumber, this.pdfViewerBase.clientSideRendering ? bounds[parseInt(i.toString(), 10)].rotation :
                                          annotationRotation, textContent);
                    }
                }
            } else {
                if (rotation === 1) {
                    this.drawLine(opacity, (bound.x + (bound.width / 2)), bound.y, bound.width, bound.height, color, factorRatio,
                                  context, pageNumber, this.pdfViewerBase.clientSideRendering ?
                                      bounds[parseInt(i.toString(), 10)].rotation :
                                      annotationRotation, textContent);
                } else if (rotation === 2) {
                    this.drawLine(opacity, bound.x, (bound.y + (bound.height / 2)), bound.width, bound.height, color, factorRatio,
                                  context, pageNumber, this.pdfViewerBase.clientSideRendering ?
                                      bounds[parseInt(i.toString(), 10)].rotation :
                                      annotationRotation, textContent);
                } else if (rotation === 3) {
                    this.drawLine(opacity, bound.x, bound.y, (bound.width / 2), bound.height, color, factorRatio, context,
                                  pageNumber, this.pdfViewerBase.clientSideRendering ? bounds[parseInt(i.toString(), 10)].rotation :
                                      annotationRotation, textContent);
                } else {
                    this.drawLine(opacity, bound.x, bound.y, bound.width, (bound.height / 2), color, factorRatio, context,
                                  pageNumber, this.pdfViewerBase.clientSideRendering ? bounds[parseInt(i.toString(), 10)].rotation :
                                      annotationRotation, textContent);
                }
            }
        }
    }

    private renderUnderlineAnnotation(bounds: ITextMarkupBoundData[], opacity: number, color: string, context: CanvasRenderingContext2D,
                                      factor: number, pageNumber: number, isPrint: boolean, annotationRotation: number): void {
        for (let i: number = 0; i < bounds.length; i++) {
            const boundValues: INormalizedBound = this.getProperBounds(bounds[parseInt(i.toString(), 10)]);
            const factorRatio : number = this.pdfViewerBase.getZoomRatio(factor);
            if (context.canvas.id === this.pdfViewer.element.id + '_print_annotation_layer_' + pageNumber) {
                if (isPrint) {
                    this.drawLine(opacity, boundValues.x, boundValues.y, boundValues.width, boundValues.height, color, factorRatio,
                                  context, pageNumber, this.pdfViewerBase.clientSideRendering ? bounds[parseInt(i.toString(), 10)].rotation
                                      : annotationRotation);
                }
            } else {
                this.drawLine(opacity, boundValues.x, boundValues.y, boundValues.width, boundValues.height, color, factorRatio,
                              context, pageNumber, this.pdfViewerBase.clientSideRendering ? bounds[parseInt(i.toString(), 10)].rotation :
                                  annotationRotation);
            }
        }
    }

    private getProperBounds(bound: ITextMarkupBoundData): INormalizedBound {
        let x: number = !isNullOrUndefined(bound.X) ? bound.X : bound.left;
        let y: number = !isNullOrUndefined(bound.Y) ? bound.Y : bound.top;
        const width: number = bound.Width ? bound.Width : bound.width;
        const height: number = bound.Height ? bound.Height : bound.height;
        x = !isNullOrUndefined(x) ? x : bound.x;
        y = !isNullOrUndefined(y) ? y : bound.y;
        return { x: x, y: y, width: width, height: height };
    }

    private isChineseLanguage(textContent: string): boolean {
        const chineseRegex: RegExp = /[\u4e00-\u9fff]/;
        // Check if the text contains Chinese characters
        const isChinese: boolean = chineseRegex.test(textContent);
        if (isChinese) {
            return true;
        }
        else {
            return false;
        }
    }

    private drawLine(opacity: number, x: number, y: number, width: number, height: number, color: string, factor: number,
                     context: CanvasRenderingContext2D, pageNumber: number, annotationRotation?: number, textContent?: string): void {
        context.globalAlpha = opacity;
        if (isBlazor()) {
            y = y - 1;
        }
        if (this.isChineseLanguage(textContent)) {
            height = height - 1.5;
        }
        if (!this.pdfViewerBase.clientSideRendering && !this.isChineseLanguage(textContent)) {
            height = height - 1;
        }
        context.beginPath();
        const pageDetails: ISize = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)];
        let rotation: number = pageDetails.rotation;
        if (annotationRotation || (this.pdfViewerBase.clientSideRendering && annotationRotation >= 0)) {
            const pageRotation: number = this.pdfViewerBase.getAngle(rotation);
            rotation = this.pdfViewerBase.clientSideRendering ? Math.abs(annotationRotation) / 90 :
                Math.abs(annotationRotation - pageRotation) / 90;
        }
        if (this.pdfViewerBase.clientSideRendering) {
            if (rotation === 0 || rotation === 2) {
                height = height - 1;
            } else if (rotation === 1 || rotation === 3) {
                width = width - 1;
            }
        }
        if (rotation === 1) {
            const xAligned: number = Math.round(x * factor);
            context.moveTo(xAligned, Math.round(y * factor));
            context.lineTo(xAligned, Math.round((y + height) * factor));
        } else if (rotation === 2) {
            const yAligned: number = Math.round(y * factor);
            context.moveTo(Math.round(x * factor), yAligned);
            context.lineTo(Math.round((width + x) * factor), yAligned);
        } else if (rotation === 3) {
            const xAligned: number = Math.round((width + x) * factor);
            context.moveTo(xAligned, Math.round(y * factor));
            context.lineTo(xAligned, Math.round((y + height) * factor));
        } else {
            const yAligned: number = Math.round((y + height) * factor);
            context.moveTo(Math.round(x * factor), yAligned);
            context.lineTo(Math.round((width + x) * factor), yAligned);
        }
        context.lineWidth = 1;
        context.strokeStyle = color;
        context.closePath();
        (context as CanvasRenderingContext2D & { msFillRule?: string }).msFillRule = 'nonzero';
        context.stroke();
    }

    private renderSquigglyAnnotation(bounds: ITextMarkupBoundData[], opacity: number, color: string, context: CanvasRenderingContext2D,
                                     factor: number, pageNumber: number, isPrint: boolean, annotationRotation: number): void {
        for (let i: number = 0; i < bounds.length; i++) {
            const boundValues: INormalizedBound = this.getProperBounds(bounds[parseInt(i.toString(), 10)]);
            const factorRatio: number = this.pdfViewerBase.getZoomRatio(factor);
            if (context.canvas.id === this.pdfViewer.element.id + '_print_annotation_layer_' + pageNumber) {
                if (isPrint) {
                    this.drawSquiggly(opacity, boundValues.x, boundValues.y, boundValues.width, boundValues.height, color, factorRatio,
                                      context, pageNumber, this.pdfViewerBase.clientSideRendering ? bounds[parseInt(i.toString(), 10)]
                                          .rotation : annotationRotation);
                }
            } else {
                this.drawSquiggly(opacity, boundValues.x, boundValues.y, boundValues.width, boundValues.height, color, factorRatio,
                                  context, pageNumber, this.pdfViewerBase.clientSideRendering ? bounds[parseInt(i.toString(), 10)].rotation
                                      : annotationRotation);
            }
        }
    }

    private drawSquiggly(opacity: number, x: number, y: number, width: number, height: number, color: string, factor: number,
                         context: CanvasRenderingContext2D, pageNumber: number, annotationRotation?: number): void {
        context.globalAlpha = opacity;
        context.strokeStyle = color;
        context.lineWidth = 0.85 * factor; // Line width
        context.setLineDash([]);
        // Define the clipping region
        context.save(); // Save the current context state
        const clippingX: number = x * factor;
        const clippingY: number = y * factor;
        const clippingWidth: number = width * factor;
        const clippingHeight: number = height * factor;

        // Set the clipping region
        context.beginPath();
        context.rect(clippingX, clippingY, clippingWidth, clippingHeight);
        context.clip();

        const pageDetails: ISize = this.pdfViewerBase.pageSize[pageNumber as number]; // Get the page rotation details
        let rotation: number = pageDetails.rotation;
        if (annotationRotation || (this.pdfViewerBase.clientSideRendering && annotationRotation >= 0)) {
            const pageRotation: number = this.pdfViewerBase.getAngle(rotation);
            rotation = this.pdfViewerBase.clientSideRendering ? Math.abs(annotationRotation) / 90 :
                Math.abs(annotationRotation - pageRotation) / 90;
        }

        let waveSpace: number = 0;
        let waveHeight: number = 0;

        if (factor >= 1) {
            if (rotation === 0 || rotation === 2) {
                waveSpace = Math.max(3.05, height * 0.15 * factor); // Space between peaks
                waveHeight = Math.max(3.5, height * 0.17 * factor); // Height of waves
            } else if (rotation === 1 || rotation === 3) {
                waveSpace = Math.max(3.05, width * 0.15 * factor); // Space between peaks
                waveHeight = Math.max(3.5, width * 0.17 * factor); // Height of waves
            }
        } else {
            if (rotation === 0 || rotation === 2) {
                waveSpace = Math.max(0.35, height * 0.13 * factor); // Space between peaks
                waveHeight = Math.max(0.5, height * 0.15 * factor); // Height of waves
            } else if (rotation === 1 || rotation === 3) {
                waveSpace = Math.max(0.35, width * 0.13 * factor); // Space between peaks
                waveHeight = Math.max(0.5, width * 0.15 * factor); // Height of waves
            }
        }
        let startX: number;
        let startY: number;
        let endX: number;
        let endY: number;

        context.beginPath();  // Start the squiggly drawing
        // Adjust start and end points based on rotation
        if (rotation === 0) { // No rotation
            startX = x * factor;
            startY = (y + height) * factor;
            endX = (x + width) * factor;

            // Draw the squiggly from start to end
            context.moveTo(startX, startY);
            while (startX < endX) {
                // Draw peak
                context.lineTo(startX + waveSpace, startY - waveHeight);
                startX += waveSpace;

                // Draw trough
                context.lineTo(startX + waveSpace, startY);
                startX += waveSpace;
            }
        } else if (rotation === 1) { // Rotate 90 degrees
            startX = x * factor;
            startY = y * factor;
            endY = (y + height) * factor;

            // Draw the squiggly from start to end
            context.moveTo(startX, startY);
            while (startY < endY) {
                // Draw peak
                context.lineTo(startX + waveHeight, startY + waveSpace);
                startY += waveSpace;

                // Draw trough
                context.lineTo(startX, startY + waveSpace);
                startY += waveSpace;
            }
        } else if (rotation === 2) { // Rotate 180 degrees
            startX = (x + width) * factor;
            startY = y * factor;
            endX = x * factor;

            // Draw the squiggly from start to end
            context.moveTo(startX, startY);
            while (startX > endX) {
                // Draw peak
                context.lineTo(startX - waveSpace, startY + waveHeight);
                startX -= waveSpace;

                // Draw trough
                context.lineTo(startX - waveSpace, startY);
                startX -= waveSpace;
            }
        } else if (rotation === 3) { // Rotate 270 degrees
            startX = (x + width) * factor;
            startY = (y + height) * factor;
            endY = y * factor;

            // Draw the squiggly from start to end
            context.moveTo(startX, startY);
            while (startY > endY) {
                // Draw peak
                context.lineTo(startX - waveHeight, startY - waveSpace);
                startY -= waveSpace;

                // Draw trough
                context.lineTo(startX, startY - waveSpace);
                startY -= waveSpace;
            }
        }
        context.stroke();
        context.closePath();

        // Restore the original context state to remove the clipping region
        context.restore();
    }

    /**
     * @param {ITextMarkupAnnotation[]} textMarkupAnnotations - It describes about the text markup annotations
     * @param {number} pageIndex - It describes about the page number
     * @param {StampAnnotationBase[]} stampData - It describes about the stamp data
     * @param {object[]} shapeData - It describes about the shape data
     * @param {object[]} measureShapeData - It describes about the measure shape data
     * @param {object[]} stickyData - It describes about the sticky data
     * @param {object[]} freeTextData - It describes about the free text data
     * @param {object[]} inkData - It describes about the ink data
     * @param {object[]} redactionData - It describes about the redaction data
     * @private
     * @returns {ITextMarkupCanvasImages} - the annotation and highlight canvas images
     */
    public printAnnotationsInCanvas(textMarkupAnnotations: ITextMarkupAnnotation[], pageIndex: number,
                                    stampData: StampAnnotationBase[], shapeData: IShapeAnnotation[],
                                    measureShapeData: IMeasureShapeAnnotation[], stickyData: PopupAnnotationBase[],
                                    freeTextData: FreeTextAnnotationBase[], inkData: InkSignatureAnnotation[],
                                    redactionData: IRedactionAnnotation[]): ITextMarkupCanvasImages {
        const canvas: HTMLCanvasElement = createElement('canvas', { id: this.pdfViewer.element.id + '_print_annotation_layer_' + pageIndex }) as HTMLCanvasElement;
        canvas.style.width = 816 + 'px';
        canvas.style.height = 1056 + 'px';
        const pageWidth: number = this.pdfViewerBase.pageSize[parseInt(pageIndex.toString(), 10)].width;
        const pageHeight: number = this.pdfViewerBase.pageSize[parseInt(pageIndex.toString(), 10)].height;
        const zoom : number = 1;
        const metrics: IAnnotationCanvasMetrics = this.pdfViewerBase.getAnnotationCanvasMetrics(pageWidth, pageHeight, zoom);
        canvas.height = metrics.canvasHeight;
        canvas.width = metrics.canvasWidth;
        const shapeAnnotation: IAnnotationItem[] = this.getAnnotations(pageIndex, null, '_annotations_shape');
        const measureShapeAnnotation: IAnnotationItem[] = this.getAnnotations(pageIndex, null, '_annotations_shape_measure');
        const stampAnnotation: IAnnotationItem[] = this.getAnnotations(pageIndex, null, '_annotations_stamp');
        const stickyNoteAnnotation: IAnnotationItem[] = this.getAnnotations(pageIndex, null, '_annotations_sticky');
        const inkAnnotation: IAnnotationItem[] = this.getAnnotations(pageIndex, null, '_annotations_ink');
        const redactionAnnotation: IAnnotationItem[] = this.getAnnotations(pageIndex, null, '_annotations_redaction');
        if (inkAnnotation || stampAnnotation || shapeAnnotation || stickyNoteAnnotation || measureShapeAnnotation || redactionAnnotation) {
            this.pdfViewer.renderDrawing(canvas, pageIndex);
            this.pdfViewer.annotation.renderAnnotations(pageIndex, null, null, null, canvas, null, null, freeTextData, inkData);
        } else {
            this.pdfViewer.annotation.renderAnnotations(pageIndex, shapeData, measureShapeData, null, canvas, null, null, freeTextData,
                                                        inkData, null, redactionData);
            this.pdfViewer.annotation.stampAnnotationModule.renderStampAnnotations(stampData, pageIndex, canvas);
            this.pdfViewer.annotation.stickyNotesAnnotationModule.renderStickyNotesAnnotations(stickyData, pageIndex, canvas);
        }
        if (redactionAnnotation && this.pdfViewer.annotationModule && this.pdfViewer.annotationModule.redactionAnnotationModule) {
            this.pdfViewer.annotation.redactionAnnotationModule.renderTextRedactAnnotations(null, pageIndex, canvas, zoom);
        }
        return this.renderTextMarkupAnnotations(null, pageIndex, canvas, zoom);
    }

    /**
     * @private
     * @returns {string} - string
     */
    public saveTextMarkupAnnotations(): string {
        const storeTextMarkupObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_textMarkup');
        const textMarkupAnnotations: TSerializedTextMarkupAnnotation[][] = [];
        for (let j: number = 0; j < this.pdfViewerBase.pageCount; j++) {
            textMarkupAnnotations[parseInt(j.toString(), 10)] = [];
        }
        if (storeTextMarkupObject && !this.pdfViewer.annotationSettings.skipDownload) {
            let textMarkupAnnotationCollection: IPageAnnotations[] =
            JSON.parse(JSON.stringify(storeTextMarkupObject)) as IPageAnnotations[];
            for (let i: number = 0; i < textMarkupAnnotationCollection.length; i++) {
                let newArray: TSerializedTextMarkupAnnotation[] = [];
                const pageAnnotationObject: IPageAnnotations = textMarkupAnnotationCollection[parseInt(i.toString(), 10)];
                if (pageAnnotationObject) {
                    const serializedAnnotations: TSerializedTextMarkupAnnotation[] = [];
                    for (let z: number = 0; pageAnnotationObject.annotations.length > z; z++) {
                        if (this.pdfViewer.printModule && this.pdfViewer.printModule.canPrint &&
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)].isPrint === false) {
                            pageAnnotationObject.annotations.splice(parseInt(z.toString(), 10), 1);
                            z--;
                            continue;
                        }
                        this.pdfViewer.annotationModule.updateModifiedDate(pageAnnotationObject.annotations[parseInt(z.toString(), 10)]);
                        const textMarkupAnnotation: ITextMarkupAnnotation =
                            pageAnnotationObject.annotations[parseInt(z.toString(), 10)] as ITextMarkupAnnotation;
                        if (this.pdfViewerBase.isJsonExported) {
                            if (textMarkupAnnotation.isAnnotationRotated) {
                                textMarkupAnnotation.bounds =
                                 this.getBoundsForSave(textMarkupAnnotation.bounds, i);
                            } else {
                                const pageDetails: ISize = this.pdfViewerBase.pageSize[pageAnnotationObject.pageIndex];
                                if (pageDetails) {
                                    pageAnnotationObject.annotations[parseInt(z.toString(), 10)].annotationRotation = pageDetails.rotation;
                                }
                            }
                        }
                        if (this.isChineseLanguage(textMarkupAnnotation.textMarkupContent)) {
                            if (textMarkupAnnotation.bounds.length > 0) {
                                const heightDifference: number = textMarkupAnnotation.textMarkupAnnotationType === 'Strikethrough' ? this.strikeoutDifference : textMarkupAnnotation.textMarkupAnnotationType === 'Underline' ? this.underlineDifference : 0;
                                textMarkupAnnotation.bounds.forEach((bound: ITextMarkupBoundData) => {
                                    bound.height = bound.height ? bound.height : bound.Height;
                                    if (bound.height > 0) {
                                        // Update height value
                                        bound.height += heightDifference;
                                    }
                                });
                            }
                        }
                        // The bounds and the rect are written as JSON text into the export record,
                        // the stored annotation keeps its segments.
                        const serializedBounds: string =
                         JSON.stringify(this.getBoundsForSave(textMarkupAnnotation.bounds,
                                                              textMarkupAnnotation.pageNumber));
                        const colorString: string = textMarkupAnnotation.color;
                        textMarkupAnnotation.color = JSON.stringify(this.getRgbCode(colorString));
                        const serializedRect: string =
                         JSON.stringify(textMarkupAnnotation.rect);
                        serializedAnnotations.push({ ...textMarkupAnnotation, bounds: serializedBounds, rect: serializedRect });
                    }
                    newArray = serializedAnnotations;
                }
                textMarkupAnnotations[pageAnnotationObject.pageIndex] = newArray;
            }
            textMarkupAnnotationCollection = null;
        }
        return JSON.stringify(textMarkupAnnotations);
    }

    /**
     * @private
     * @returns {void}
     */
    public deleteTextMarkupAnnotation(): void {
        if (this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.annotations) {
            return;
        }
        if (this.currentTextMarkupAnnotation) {
            let isLock: boolean = false;
            if (this.currentTextMarkupAnnotation.annotationSettings) {
                isLock = this.currentTextMarkupAnnotation.annotationSettings.isLock;
                if (this.pdfViewer.annotationModule.checkAllowedInteractions('Delete', this.currentTextMarkupAnnotation)) {
                    isLock = false;
                }
            }
            if (!isLock) {
                let deletedAnnotation: ITextMarkupAnnotation = null;
                this.showHideDropletDiv(true);
                const annotation: ITextMarkupAnnotation = asTextMarkupAnnotation(this.currentTextMarkupAnnotation);
                if (this.currentTextMarkupAnnotation.isMultiSelect && annotation.annotNameCollection) {
                    this.deletMultiPageAnnotation(annotation);
                }
                const pageAnnotations: ITextMarkupAnnotation[] = this.getAnnotations(this.selectTextMarkupCurrentPage, null);
                if (pageAnnotations) {
                    for (let i: number = 0; i < pageAnnotations.length; i++) {
                        if (this.currentTextMarkupAnnotation.annotName === pageAnnotations[parseInt(i.toString(), 10)].annotName) {
                            deletedAnnotation = pageAnnotations.splice(i, 1)[0];
                            // Preserve the position in annotation module map for re-insertion during collaborative modify
                            if (deletedAnnotation && deletedAnnotation.annotName && this.pdfViewer.annotation.isModifyAction) {
                                this.pdfViewer.annotation.storedAnnotationIndexes.set(deletedAnnotation.annotName, i);
                            }
                            this.pdfViewer.annotationModule.addAction(this.selectTextMarkupCurrentPage, i, deletedAnnotation, 'Text Markup Deleted', null);
                            this.currentAnnotationIndex = i;
                            this.pdfViewer.annotation.stickyNotesAnnotationModule.findPosition(deletedAnnotation, 'textMarkup');
                            const removeDiv: HTMLElement = document.getElementById(deletedAnnotation.annotName);
                            if (!this.pdfViewer.annotation.isApplyingRemoteUpdate || !this.pdfViewer.annotation.isModifyAction) {
                                if (removeDiv) {
                                    if (removeDiv.parentElement.childElementCount === 1) {
                                        this.pdfViewer.annotationModule.stickyNotesAnnotationModule.updateAccordionContainer(removeDiv);
                                    } else {
                                        removeDiv.remove();
                                    }
                                }
                            }
                        }
                    }
                    this.pdfViewer.annotationModule.updateAnnotationCollection(this.currentTextMarkupAnnotation);
                    this.manageAnnotations(pageAnnotations, this.selectTextMarkupCurrentPage);
                    this.pdfViewer.annotationModule.updateImportAnnotationCollection(this.currentTextMarkupAnnotation, this.currentTextMarkupAnnotation.pageNumber, 'textMarkupAnnotation');
                    const annotationId: string = this.currentTextMarkupAnnotation.annotName;
                    const annotationBounds: ITextMarkupBoundData[] = this.currentTextMarkupAnnotation.bounds as ITextMarkupBoundData[];
                    this.currentTextMarkupAnnotation = null;
                    this.pdfViewer.annotationModule.renderAnnotations(this.selectTextMarkupCurrentPage, null, null, null);
                    this.pdfViewerBase.updateDocumentEditedProperty(true);
                    const multiPageCollection: ITextMarkupAnnotation[] = this.multiPageCollectionList(annotation);
                    if (multiPageCollection.length > 0) {
                        multiPageCollection.push(deletedAnnotation);
                        this.pdfViewer.fireAnnotationRemove(this.selectTextMarkupCurrentPage, annotationId,
                                                            deletedAnnotation.textMarkupAnnotationType as AnnotationType, annotationBounds,
                                                            deletedAnnotation.textMarkupContent, deletedAnnotation.textMarkupStartIndex,
                                                            deletedAnnotation.textMarkupEndIndex, multiPageCollection);
                    } else if (!isNullOrUndefined(deletedAnnotation)) {
                        this.pdfViewer.fireAnnotationRemove(this.selectTextMarkupCurrentPage, annotationId,
                                                            deletedAnnotation.textMarkupAnnotationType as AnnotationType, annotationBounds,
                                                            deletedAnnotation.textMarkupContent, deletedAnnotation.textMarkupStartIndex,
                                                            deletedAnnotation.textMarkupEndIndex);
                    }
                    this.currentAnnotationIndex = null;
                    this.selectTextMarkupCurrentPage = null;
                    if (Browser.isDevice && !this.pdfViewer.enableDesktopMode && this.pdfViewer.toolbarModule &&
                        this.pdfViewer.toolbarModule.annotationToolbarModule) {
                        this.pdfViewer.toolbarModule.annotationToolbarModule.hideMobileAnnotationToolbar();
                        this.pdfViewer.toolbarModule.showToolbar(true);
                    }
                }
            }
        }
    }

    /**
     * @param {ITextMarkupBoundData[]} bounds - bounds
     * @returns {void}
     * @private
     */
    public modifyBoundsProperty(bounds: ITextMarkupBoundData[]): void {
        if (this.currentTextMarkupAnnotation) {
            const pageAnnotations: ITextMarkupAnnotation[] = this.modifyAnnotationProperty('Bounds', bounds, null);
            this.manageAnnotations(pageAnnotations, this.selectTextMarkupCurrentPage);
            this.pdfViewer.annotationModule.renderAnnotations(this.selectTextMarkupCurrentPage, null, null, null);
            this.pdfViewerBase.updateDocumentEditedProperty(true);
            const annotation: ITextMarkupAnnotation = asTextMarkupAnnotation(this.currentTextMarkupAnnotation);
            const multiPageCollection: ITextMarkupAnnotation[] = this.multiPageCollectionList(annotation);
            if (multiPageCollection.length > 0) {
                this.pdfViewer.fireAnnotationPropertiesChange(
                    this.selectTextMarkupCurrentPage, annotation.annotName, annotation.textMarkupAnnotationType as AnnotationType,
                    false, false, false, false, annotation.textMarkupContent, annotation.textMarkupStartIndex,
                    annotation.textMarkupEndIndex, multiPageCollection); this.currentAnnotationIndex = null;
            } else {
                this.pdfViewer.fireAnnotationPropertiesChange(
                    this.selectTextMarkupCurrentPage, annotation.annotName, annotation.textMarkupAnnotationType as AnnotationType,
                    false, false, false, false, annotation.textMarkupContent, annotation.textMarkupStartIndex,
                    annotation.textMarkupEndIndex); this.currentAnnotationIndex = null;
            }
        }
    }

    /**
     * @param {string} color - It describes about the color
     * @private
     * @returns {void}
     */
    public modifyColorProperty(color: string): void {
        if (this.currentTextMarkupAnnotation) {
            const pageAnnotations: ITextMarkupAnnotation[] = this.modifyAnnotationProperty('Color', color, null);
            this.manageAnnotations(pageAnnotations, this.selectTextMarkupCurrentPage);
            this.pdfViewer.annotationModule.renderAnnotations(this.selectTextMarkupCurrentPage, null, null, null);
            this.pdfViewerBase.updateDocumentEditedProperty(true);
            const annotation: ITextMarkupAnnotation = asTextMarkupAnnotation(this.currentTextMarkupAnnotation);
            const multiPageCollection: ITextMarkupAnnotation[] = this.multiPageCollectionList(annotation);
            if (multiPageCollection.length > 0) {
                this.pdfViewer.fireAnnotationPropertiesChange(this.selectTextMarkupCurrentPage, annotation.annotName,
                                                              annotation.textMarkupAnnotationType as AnnotationType, true, false,
                                                              false, false, annotation.textMarkupContent,
                                                              annotation.textMarkupStartIndex, annotation.textMarkupEndIndex,
                                                              multiPageCollection); this.currentAnnotationIndex = null;
            } else {
                this.pdfViewer.fireAnnotationPropertiesChange(this.selectTextMarkupCurrentPage, annotation.annotName,
                                                              annotation.textMarkupAnnotationType as AnnotationType, true,
                                                              false, false, false,
                                                              annotation.textMarkupContent, annotation.textMarkupStartIndex,
                                                              annotation.textMarkupEndIndex); this.currentAnnotationIndex = null;
            }
        }
    }

    /**
     * @param {ChangeEventArgs} args - It describes about the args
     * @param {number} isOpacity - It describes about the isOpacity
     * @private
     * @returns {void}
     */
    public modifyOpacityProperty(args: ChangeEventArgs, isOpacity?: number): void {
        if (this.currentTextMarkupAnnotation) {
            let pageAnnotations: ITextMarkupAnnotation[];
            if (!(isNullOrUndefined(isOpacity))) {
                pageAnnotations = this.modifyAnnotationProperty('Opacity', isOpacity, 'changed');
            } else {
                pageAnnotations = this.modifyAnnotationProperty('Opacity', args.value / 100, args.name);
            }
            if (pageAnnotations) {
                this.manageAnnotations(pageAnnotations, this.selectTextMarkupCurrentPage);
                this.pdfViewer.annotationModule.renderAnnotations(this.selectTextMarkupCurrentPage, null, null, null);
                if (!(isNullOrUndefined(isOpacity)) || args.name === 'changed') {
                    this.pdfViewerBase.updateDocumentEditedProperty(true);
                    const annotation: ITextMarkupAnnotation = asTextMarkupAnnotation(this.currentTextMarkupAnnotation);
                    const multiPageCollection: ITextMarkupAnnotation[] = this.multiPageCollectionList(annotation);
                    if (multiPageCollection.length > 0) {
                        this.pdfViewer.fireAnnotationPropertiesChange(this.selectTextMarkupCurrentPage, annotation.annotName,
                                                                      annotation.textMarkupAnnotationType as AnnotationType, false,
                                                                      true, false, false,
                                                                      annotation.textMarkupContent, annotation.textMarkupStartIndex,
                                                                      annotation.textMarkupEndIndex,
                                                                      multiPageCollection); this.currentAnnotationIndex = null;
                    } else {
                        this.pdfViewer.fireAnnotationPropertiesChange(this.selectTextMarkupCurrentPage, annotation.annotName,
                                                                      annotation.textMarkupAnnotationType as AnnotationType,
                                                                      false, true, false, false,
                                                                      annotation.textMarkupContent, annotation.textMarkupStartIndex,
                                                                      annotation.textMarkupEndIndex); this.currentAnnotationIndex = null;
                    }
                }
            }
        }
    }

    /**
     * @param {string} property -It describes about the property
     * @param {ITextMarkupPropertyValue} value - It describes about the value
     * @param {string} status - It describes about the status
     * @param {string} annotName - It describes about the annotation name
     * @private
     * @returns {ITextMarkupAnnotation[]} - ITextMarkupAnnotation[]
     */
    public modifyAnnotationProperty(property: string, value: ITextMarkupPropertyValue, status: string,
                                    annotName?: string): ITextMarkupAnnotation[] {
        const annotation: ITextMarkupAnnotation = asTextMarkupAnnotation(this.currentTextMarkupAnnotation);
        this.pdfViewer.annotationModule.isFormFieldShape = false;
        if (annotation.isMultiSelect && annotation.annotNameCollection) {
            this.modifyMultiPageAnnotations(annotation, property, value as string | number | boolean, status);
        }
        const pageAnnotations: ITextMarkupAnnotation[] = this.getAnnotations(this.selectTextMarkupCurrentPage, null);
        if (pageAnnotations) {
            for (let i: number = 0; i < pageAnnotations.length; i++) {
                if (JSON.stringify(this.currentTextMarkupAnnotation) === JSON.stringify(pageAnnotations[parseInt(i.toString(), 10)])) {
                    if (property === 'Color') {
                        pageAnnotations[parseInt(i.toString(), 10)].color = value as string;
                    } else if (property === 'Opacity') {
                        pageAnnotations[parseInt(i.toString(), 10)].opacity = value as number;
                    } else if (property === 'AnnotationSettings') {
                        pageAnnotations[parseInt(i.toString(), 10)].annotationSettings = { isLock: value as boolean };
                    } else if (property === 'Bounds') {
                        pageAnnotations[parseInt(i.toString(), 10)].bounds = value as ITextMarkupBoundData[];
                    } else if (property === 'AnnotationSelectorSettings') {
                        pageAnnotations[parseInt(i.toString(), 10)].annotationSelectorSettings = value as AnnotationSelectorSettingsModel;
                    } else if (property === 'layer') {
                        pageAnnotations[parseInt(i.toString(), 10)].layer = value as string;
                    }
                    pageAnnotations[parseInt(i.toString(), 10)].modifiedDate =
                        this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
                    if (property === 'Color' || property === 'Opacity' || property === 'Bounds') {
                        this.pdfViewer.annotationModule.invalidateAppearanceImage(pageAnnotations[parseInt(i.toString(), 10)]);
                    }
                    if (pageAnnotations[parseInt(i.toString(), 10)].status !== 'NewlyAdded') {
                        pageAnnotations[parseInt(i.toString(), 10)].status = AnnotationStatus.ExistingModified;
                    }
                    this.currentAnnotationIndex = i;
                    if (status === null || status === 'changed') {
                        this.pdfViewer.annotationModule.addAction(this.selectTextMarkupCurrentPage, i, this.currentTextMarkupAnnotation as IAnnotationItem, 'Text Markup Property modified', property);
                    }
                    this.currentTextMarkupAnnotation = pageAnnotations[parseInt(i.toString(), 10)];
                    this.pdfViewer.annotationModule.stickyNotesAnnotationModule.
                        updateAnnotationModifiedDate(pageAnnotations[parseInt(i.toString(), 10)]);
                    this.pdfViewer.annotationModule.storeAnnotationCollections(pageAnnotations[parseInt(i.toString(), 10)],
                                                                               this.selectTextMarkupCurrentPage);
                }
            }
        }
        return pageAnnotations;
    }

    /**
     * @param {ITextMarkupAnnotation} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @param {number} index - It describes about the index
     * @param {string} action - It describes about the action
     * @private
     * @returns {void}
     */
    public undoTextMarkupAction(annotation: ITextMarkupAnnotation, pageNumber: number, index: number, action: string): void {
        const pageAnnotations: ITextMarkupAnnotation[] = this.getAnnotations(pageNumber, null);
        if (pageAnnotations) {
            if (action === 'Text Markup Added') {
                this.pdfViewer.annotation.stickyNotesAnnotationModule.findPosition(pageAnnotations[parseInt(index.toString(), 10)], 'textMarkup', null, true);
                const removeDiv: HTMLElement = document.getElementById(pageAnnotations[parseInt(index.toString(), 10)].annotName);
                if (removeDiv) {
                    if (removeDiv.parentElement.childElementCount === 1) {
                        this.pdfViewer.annotationModule.stickyNotesAnnotationModule.updateAccordionContainer(removeDiv);
                    } else {
                        removeDiv.parentElement.removeChild(removeDiv);
                    }
                }
                pageAnnotations.splice(index, 1);
                this.pdfViewer.annotation.updateAnnotationCollection(annotation);
                this.pdfViewer.fireAnnotationRemove(
                    index,
                    annotation.annotName,
                    (annotation.textMarkupAnnotationType as AnnotationType),
                    annotation.bounds
                );
            } else if (action === 'Text Markup Deleted') {
                this.pdfViewer.annotationModule.stickyNotesAnnotationModule.addAnnotationComments(pageNumber,
                                                                                                  annotation.shapeAnnotationType, true);
                pageAnnotations.splice(index, 0, annotation);
                const settings: ITextMarkupEventSettings = { opacity: annotation.opacity, color: annotation.color,
                    author: annotation.author, subject: annotation.subject, modifiedDate: annotation.modifiedDate };
                const multiPageCollection: ITextMarkupAnnotation[] = this.multiPageCollectionList(annotation);
                if (multiPageCollection.length > 0) {
                    this.pdfViewer.fireAnnotationAdd(pageNumber, annotation.annotName,
                                                     (annotation.textMarkupAnnotationType as AnnotationType),
                                                     annotation.bounds, settings, annotation.textMarkupContent,
                                                     annotation.textMarkupStartIndex, annotation.textMarkupEndIndex,
                                                     null, multiPageCollection);
                } else {
                    this.pdfViewer.fireAnnotationAdd(pageNumber, annotation.annotName,
                                                     (annotation.textMarkupAnnotationType as AnnotationType),
                                                     annotation.bounds, settings, annotation.textMarkupContent,
                                                     annotation.textMarkupStartIndex, annotation.textMarkupEndIndex);
                }
            }
        }
        this.clearCurrentAnnotation();
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        this.manageAnnotations(pageAnnotations, pageNumber);
        this.pdfViewer.annotationModule.renderAnnotations(pageNumber, null, null, null);
    }

    /**
     * @param {ITextMarkupAnnotation} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @param {number} index - It describes about the index
     * @param {string} property - It describes about the proeperty
     * @param {boolean} isUndoAction - It describes about the isUndoAction
     * @private
     * @returns {ITextMarkupAnnotation} - Itextmarkupannotation
     */
    public undoRedoPropertyChange(annotation: ITextMarkupAnnotation, pageNumber: number, index: number,
                                  property: string, isUndoAction?: boolean): ITextMarkupAnnotation {
        const pageAnnotations: ITextMarkupAnnotation[] = this.getAnnotations(pageNumber, null);
        const textMarkupAnnot: ITextMarkupAnnotation =
            this.pdfViewer.annotation.cloneObject(annotation) as ITextMarkupAnnotation;
        if (pageAnnotations) {
            if (property === 'Color') {
                const tempColor: string = pageAnnotations[parseInt(index.toString(), 10)].color;
                pageAnnotations[parseInt(index.toString(), 10)].color = textMarkupAnnot.color;
                textMarkupAnnot.color = tempColor;
            } else {
                const tempOpacity: number = pageAnnotations[parseInt(index.toString(), 10)].opacity;
                pageAnnotations[parseInt(index.toString(), 10)].opacity = textMarkupAnnot.opacity;
                textMarkupAnnot.opacity = tempOpacity;
            }
            this.pdfViewer.annotationModule.stickyNotesAnnotationModule.updateAnnotationModifiedDate(textMarkupAnnot, null, true);
            if (isUndoAction) {
                textMarkupAnnot.modifiedDate = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
            }
        }
        this.clearCurrentAnnotation();
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        this.manageAnnotations(pageAnnotations, pageNumber);
        if (pageAnnotations && pageAnnotations[parseInt(index.toString(), 10)]) {
            this.pdfViewer.annotationModule.storeAnnotationCollections(pageAnnotations[parseInt(index.toString(), 10)], pageNumber);
        }
        this.pdfViewer.annotationModule.renderAnnotations(pageNumber, null, null, null);
        return textMarkupAnnot;
    }

    /**
     * @param {ITextMarkupAnnotation} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @param {number} index - It describes about the index
     * @param {string} action - It describes about the action
     * @private
     * @returns {void}
     */
    public redoTextMarkupAction(annotation: ITextMarkupAnnotation, pageNumber: number, index: number, action: string): void {
        const pageAnnotations: ITextMarkupAnnotation[] = this.getAnnotations(pageNumber, null);
        if (pageAnnotations) {
            if (action === 'Text Markup Added') {
                this.pdfViewer.annotationModule.stickyNotesAnnotationModule.addAnnotationComments(pageNumber,
                                                                                                  annotation.shapeAnnotationType, false);
                pageAnnotations.push(annotation);
                const settings: ITextMarkupEventSettings = { opacity: annotation.opacity, color: annotation.color,
                    author: annotation.author, subject: annotation.subject, modifiedDate: annotation.modifiedDate };
                const multiPageCollection: ITextMarkupAnnotation[] = this.multiPageCollectionList(annotation);
                if (multiPageCollection.length > 0) {
                    this.pdfViewer.fireAnnotationAdd(pageNumber, annotation.annotName,
                                                     (annotation.textMarkupAnnotationType as AnnotationType),
                                                     annotation.bounds, settings, annotation.textMarkupContent,
                                                     annotation.textMarkupStartIndex, annotation.textMarkupEndIndex,
                                                     null, multiPageCollection);
                } else {
                    this.pdfViewer.fireAnnotationAdd(pageNumber, annotation.annotName,
                                                     (annotation.textMarkupAnnotationType as AnnotationType),
                                                     annotation.bounds, settings, annotation.textMarkupContent,
                                                     annotation.textMarkupStartIndex, annotation.textMarkupEndIndex);
                }
            } else if (action === 'Text Markup Deleted') {
                this.pdfViewer.annotation.stickyNotesAnnotationModule.findPosition(pageAnnotations[parseInt(index.toString(), 10)], 'textMarkup');
                const removeDiv: HTMLElement = document.getElementById(pageAnnotations[parseInt(index.toString(), 10)].annotName);
                if (removeDiv) {
                    if (removeDiv.parentElement.childElementCount === 1) {
                        this.pdfViewer.annotationModule.stickyNotesAnnotationModule.updateAccordionContainer(removeDiv);
                    } else {
                        removeDiv.remove();
                    }
                }
                pageAnnotations.splice(index, 1);
                this.pdfViewer.fireAnnotationRemove(
                    index,
                    annotation.annotName,
                    (annotation.textMarkupAnnotationType as AnnotationType),
                    annotation.bounds
                );
            }
        }
        this.clearCurrentAnnotation();
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        this.manageAnnotations(pageAnnotations, pageNumber);
        this.pdfViewer.annotationModule.renderAnnotations(pageNumber, null, null, null);
    }

    /**
     * @param {number} pageNumber - It describes about the page number
     * @param {string} note -  It describes about the note
     * @private
     * @returns {void}
     */
    public saveNoteContent(pageNumber: number, note: string): void {
        const pageAnnotations: ITextMarkupAnnotation[] = this.getAnnotations(pageNumber, null);
        if (pageAnnotations) {
            for (let i: number = 0; i < pageAnnotations.length; i++) {
                if (JSON.stringify(this.currentTextMarkupAnnotation) === JSON.stringify(pageAnnotations[parseInt(i.toString(), 10)])) {
                    pageAnnotations[parseInt(i.toString(), 10)].note = note;
                }
            }
        }
        this.manageAnnotations(pageAnnotations, pageNumber);
        this.pdfViewerBase.updateDocumentEditedProperty(true);
    }

    /**
     * @private
     * @returns {void}
     */
    public clearCurrentAnnotation(): void {
        if (!this.isExtended) {
            if (!(this.pdfViewer.isMaintainSelection && !this.pdfViewer.textSelectionModule.isTextSelection)) {
                this.selectTextMarkupCurrentPage = null;
                this.currentTextMarkupAnnotation = null;
            }
            let isSkip: boolean = false;
            if (this.pdfViewer.annotation.freeTextAnnotationModule && (this.pdfViewer.toolbarModule &&
                this.pdfViewer.toolbarModule.annotationToolbarModule) &&
                (this.pdfViewer.annotation.freeTextAnnotationModule.isInuptBoxInFocus ||
                    this.pdfViewer.toolbarModule.annotationToolbarModule.isFreetextClicked ||
                    this.pdfViewer.toolbarModule.annotationToolbarModule.isPolygonClicked)) {
                isSkip = true;
            }
            if (!isSkip) {
                this.enableAnnotationPropertiesTool(false);
            }
        }
    }

    /**
     * @param {number} pageNumber - It describes about the pageNumber
     * @param {boolean} isSelect - It describes about the isSelect
     * @private
     * @returns {void}
     */
    public clearCurrentAnnotationSelection(pageNumber: number, isSelect?: boolean): void {
        if (isSelect) {
            this.isAnnotationSelect = true;
        } else {
            this.isAnnotationSelect = false;
        }
        const lowerPageIndex: number = (pageNumber - 2) >= 0 ? (pageNumber - 2) : 0;
        const higherPageIndex: number = (pageNumber + 2) < this.pdfViewerBase.pageCount ? (pageNumber + 2) :
            this.pdfViewerBase.pageCount - 1;
        for (let k: number = lowerPageIndex; k <= higherPageIndex; k++) {
            this.clearAnnotationSelection(k);
        }
    }

    private getBoundsForSave(bounds: ITextMarkupBoundData[], pageIndex: number): ITextMarkupBoundData[] {
        const newArray: ITextMarkupBoundData[] = [];
        for (let i: number = 0; i < bounds.length; i++) {
            const bound: ITextMarkupBoundData = this.getAnnotationBounds(bounds[parseInt(i.toString(), 10)], pageIndex);
            newArray.push(bound);
        }
        return newArray;
    }

    private getAnnotationBounds(bounds: ITextMarkupBoundData, pageIndex: number): ITextMarkupBoundData {
        let left: number = !isNullOrUndefined(bounds.left) ? bounds.left : bounds.Left;
        let top: number = !isNullOrUndefined(bounds.top) ? bounds.top : bounds.Top;
        const height: number = !isNullOrUndefined(bounds.height) ? bounds.height : bounds.Height;
        const width: number = !isNullOrUndefined(bounds.width) ? bounds.width : bounds.Width;
        const pageDetails: ISize = this.pdfViewerBase.pageSize[parseInt(pageIndex.toString(), 10)];
        left = left ? left : bounds.x;
        top = top ? top : bounds.y;
        if (pageDetails) {
            if (pageDetails.rotation === 1) {
                return { left: top, top: pageDetails.width - (left + width), width: height, height: width };
            } else if (pageDetails.rotation === 2) {
                return { left: pageDetails.width - left - width, top: pageDetails.height - top - height, width: width, height: height };
            } else if (pageDetails.rotation === 3) {
                return { left: pageDetails.height - top - height, top: left, width: height, height: width };
            } else {
                return { left: left, top: top, width: width, height: height };
            }
        } else {
            return { left: left, top: top, width: width, height: height };
        }
    }

    private getRgbCode(colorString: string): { a: number, r: number, g: number, b: number } {
        if (isNullOrUndefined(colorString)) {
            return { a: 0, r: 0, g: 0, b: 0 };
        }
        // eslint-disable-next-line
        if (!colorString.match(/#([a-z0-9]+)/gi) && !colorString.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d+(?:\.\d+)?))?\)$/)) {
            colorString = this.pdfViewer.annotationModule.nameToHash(colorString);
        }
        let markupStringArray: string[] = colorString.split(',');
        if (isNullOrUndefined(markupStringArray[1])) {
            colorString = this.pdfViewer.annotationModule.getValue(colorString, 'rgba');
            markupStringArray = colorString.split(',');
        }
        const textMarkupR: number = parseInt(markupStringArray[0].split('(')[1], 10);
        const textMarkupG: number = parseInt(markupStringArray[1], 10);
        const textMarkupB: number = parseInt(markupStringArray[2], 10);
        const textMarkupA: number = parseInt(markupStringArray[3], 10);
        return { a: textMarkupA, r: textMarkupR, g: textMarkupG, b: textMarkupB };
    }

    /**
     * @private
     * @returns {IPageAnnotationBounds[]} - IPageAnnotationBounds
     */
    public getDrawnBounds(): IPageAnnotationBounds[] {
        const pageBounds: IPageAnnotationBounds[] = [];
        const selection: Selection = window.getSelection();
        if (selection.anchorNode !== null) {
            const range: Range = document.createRange();
            const isBackWardSelection: boolean = this.pdfViewerBase.textLayer.isBackWardSelection(selection);
            if (selection.anchorNode === selection.focusNode) {
                const pageId: number = this.pdfViewerBase.textLayer.getPageIndex(selection.anchorNode);
                let startIndex: number = 0;
                let endIndex: number = 0;
                if (!isNaN(pageId)) {
                    let pageRect: DOMRect = this.pdfViewerBase.getElement('_pageDiv_' + pageId).getBoundingClientRect() as DOMRect;
                    if (this.pdfViewerBase.isMixedSizeDocument) {
                        pageRect = this.pdfViewerBase.getElement('_textLayer_' + pageId).getBoundingClientRect() as DOMRect;
                    }
                    if (isBackWardSelection) {
                        range.setStart(selection.focusNode, selection.focusOffset);
                        range.setEnd(selection.anchorNode, selection.anchorOffset);
                    } else {
                        if (selection.anchorOffset < selection.focusOffset) {
                            startIndex = selection.anchorOffset;
                            endIndex = selection.focusOffset;
                            range.setStart(selection.anchorNode, selection.anchorOffset);
                            range.setEnd(selection.focusNode, selection.focusOffset);
                        } else {
                            startIndex = selection.focusOffset;
                            endIndex = selection.anchorOffset;
                            range.setStart(selection.focusNode, selection.focusOffset);
                            range.setEnd(selection.anchorNode, selection.anchorOffset);
                        }
                    }
                    const boundingRect: DOMRect = range.getBoundingClientRect() as DOMRect;
                    let annotationRotate: number = 0;
                    if (this.pdfViewerBase.clientSideRendering) {
                        const pageDetails: ISize = this.pdfViewerBase.pageSize[parseInt(pageId.toString(), 10)];
                        const pageRotation: number = this.pdfViewerBase.getAngle(pageDetails.rotation);
                        let textElement: HTMLElement;
                        if (range.startContainer.parentElement) {
                            textElement = range.startContainer.parentElement;
                        } else {
                            textElement = range.startContainer.parentNode as HTMLElement;
                        }
                        if (textElement && textElement.style.transform !== '') {
                            if (textElement.style.transform.startsWith('rotate(90deg)')) {
                                annotationRotate = 90;
                            } else if (textElement.style.transform.startsWith('rotate(180deg)')) {
                                annotationRotate = 180;
                            } else if (textElement.style.transform.startsWith('rotate(-90deg)') || textElement.style.transform.startsWith('rotate(270deg)')) {
                                annotationRotate = 270;
                            } else {
                                annotationRotate = 0;
                            }
                        }
                    }
                    const indexes: ITextMarkupIndexes = this.getIndexNumbers(pageId, range.toString(),
                                                                             range.commonAncestorContainer.textContent.toString());
                    const rectangle: IRectangle = { left: this.getDefaultValue(boundingRect.left - pageRect.left),
                        top: this.getDefaultValue(boundingRect.top - pageRect.top), width: this.getDefaultValue(boundingRect.width),
                        height: this.getDefaultValue(boundingRect.height), right:
                           this.getDefaultValue(boundingRect.right - pageRect.left),
                        bottom: this.getDefaultValue(boundingRect.bottom - pageRect.top), rotation: annotationRotate };
                    const rectangleArray: IRectangle[] = [];
                    rectangleArray.push(rectangle);
                    const rect: ITextMarkupBoundData = { left: rectangle.left, top: rectangle.top, right: rectangle.right,
                        bottom: rectangle.bottom, rotation: annotationRotate };
                    pageBounds.push({ pageIndex: pageId, bounds: rectangleArray, rect: rect, startIndex: indexes.startIndex,
                        endIndex: indexes.endIndex, textContent: range.toString() });
                }
            } else {
                let startNode: Node; let endNode: Node;
                let selectionStartOffset: number; let selectionEndOffset: number;
                if (isBackWardSelection) {
                    startNode = selection.focusNode;
                    selectionStartOffset = selection.focusOffset;
                    endNode = selection.anchorNode;
                    selectionEndOffset = selection.anchorOffset;
                } else {
                    startNode = selection.anchorNode;
                    selectionStartOffset = selection.anchorOffset;
                    endNode = selection.focusNode;
                    selectionEndOffset = selection.focusOffset;
                }
                const anchorPageId: number = this.pdfViewerBase.textLayer.getPageIndex(startNode);
                const anchorTextId: number = this.pdfViewerBase.textLayer.getTextIndex(startNode, anchorPageId);
                const focusPageId: number = this.pdfViewerBase.textLayer.getPageIndex(endNode);
                const focusTextId: number = this.pdfViewerBase.textLayer.getTextIndex(endNode, focusPageId);
                let startOffset: number = 0; let endOffset: number = 0; let currentId: number = 0;
                for (let i: number = anchorPageId; i <= focusPageId; i++) {
                    const selectionRects: IRectangle[] = [];
                    let pageStartId: number; let pageEndId: number; let pageStartOffset: number; let pageEndOffset: number;
                    const textDivs: NodeList = this.pdfViewerBase.getElement('_textLayer_' + i).childNodes;
                    let pageRect: DOMRect = this.pdfViewerBase.getElement('_pageDiv_' + i).getBoundingClientRect() as DOMRect;
                    if (this.pdfViewerBase.isMixedSizeDocument) {
                        pageRect = this.pdfViewerBase.getElement('_textLayer_' + i).getBoundingClientRect() as DOMRect;
                    }
                    if (i === anchorPageId) {
                        currentId = anchorTextId;
                    } else {
                        currentId = 0;
                    }
                    for (let j: number = currentId; j < textDivs.length; j++) {
                        const textElement: HTMLElement = textDivs[parseInt(j.toString(), 10)] as HTMLElement;
                        if (j === currentId) {
                            pageStartId = currentId;
                            pageStartOffset = (i === anchorPageId) ? selectionStartOffset : 0;
                        } else {
                            pageEndId = j;
                            pageEndOffset = (i === focusPageId) ? selectionEndOffset : textElement.textContent.length;
                        }
                        if (j === anchorTextId && i === anchorPageId) {
                            startOffset = selectionStartOffset;
                        } else {
                            startOffset = 0;
                        }
                        if (j === focusTextId && i === focusPageId) {
                            endOffset = selectionEndOffset;
                        } else {
                            endOffset = textElement.textContent.length;
                        }
                        for (let k: number = 0; k < textElement.childNodes.length; k++) {
                            const node: Node = textElement.childNodes[parseInt(k.toString(), 10)];
                            range.setStart(node, startOffset);
                            range.setEnd(node, endOffset);
                        }
                        const boundingRect: DOMRect = range.getBoundingClientRect() as DOMRect;
                        let annotationRotate: number = 0;
                        if (this.pdfViewerBase.clientSideRendering) {
                            const pageDetails: ISize = this.pdfViewerBase.pageSize[parseInt(i.toString(), 10)];
                            const pageRotation: number = this.pdfViewerBase.getAngle(pageDetails.rotation);
                            if (textElement && textElement.style.transform !== '') {
                                if (textElement.style.transform.startsWith('rotate(90deg)')) {
                                    annotationRotate = 90;
                                } else if (textElement.style.transform.startsWith('rotate(180deg)')) {
                                    annotationRotate = 180;
                                } else if (textElement.style.transform.startsWith('rotate(-90deg)') || textElement.style.transform.startsWith('rotate(270deg)')) {
                                    annotationRotate = 270;
                                } else {
                                    annotationRotate = 0;
                                }
                            }
                        }
                        const rectangle: IRectangle = { left: this.getDefaultValue(boundingRect.left - pageRect.left),
                            top: this.getDefaultValue(boundingRect.top - pageRect.top),
                            width: this.getDefaultValue(boundingRect.width), height: this.getDefaultValue(boundingRect.height),
                            right: this.getDefaultValue(boundingRect.right - pageRect.left),
                            bottom: this.getDefaultValue(boundingRect.bottom - pageRect.top), rotation: annotationRotate };
                        selectionRects.push(rectangle);
                        range.detach();
                        if (i === focusPageId && j === focusTextId) {
                            break;
                        }
                    }
                    if (!pageEndId) {
                        pageEndId = pageStartId;
                    }
                    if (!pageEndOffset) {
                        pageEndOffset = endOffset;
                    }
                    const startElementNode: Node = this.pdfViewerBase.getElement('_text_' + i + '_' + pageStartId).childNodes[0];
                    const endElementNode: Node = this.pdfViewerBase.getElement('_text_' + i + '_' + pageEndId).childNodes[0];
                    const pageRange: Range = document.createRange();
                    pageRange.setStart(startElementNode, pageStartOffset);
                    pageRange.setEnd(endElementNode, pageEndOffset);
                    const pageRectBounds: DOMRect = pageRange.getBoundingClientRect() as DOMRect;
                    const textValue: string = pageRange.toString();
                    const indexes: ITextMarkupIndexes = this.getIndexNumbers(i, textValue);
                    const pageRectangle: IRectangle = { left: this.getDefaultValue(pageRectBounds.left - pageRect.left),
                        top: this.getDefaultValue(pageRectBounds.top - pageRect.top),
                        width: this.getDefaultValue(pageRectBounds.width), height: this.getDefaultValue(pageRectBounds.height),
                        right: this.getDefaultValue(pageRectBounds.right - pageRect.left),
                        bottom: this.getDefaultValue(pageRectBounds.bottom - pageRect.top) };
                    const rect: ITextMarkupBoundData = { left: pageRectangle.left, top: pageRectangle.top, right: pageRectangle.right,
                        bottom: pageRectangle.bottom };
                    pageBounds.push({ pageIndex: i, bounds: selectionRects, rect: rect, startIndex: indexes.startIndex,
                        endIndex: indexes.endIndex, textContent: textValue });
                }
            }
        }
        selection.removeAllRanges();
        return pageBounds;
    }

    /**
     * @param {number} pageNumber - It describes about the page number
     * @param {string} content - It describes about the content
     * @param {string} parentText - It describes about the parent text
     * @private
     * @returns {ITextMarkupIndexes} - the start and end index of the content
     */
    public getIndexNumbers(pageNumber: number, content: string, parentText?: string): ITextMarkupIndexes {
        const storedData: { pageText: string } = this.pdfViewerBase.clientSideRendering ?
            this.pdfViewerBase.getLinkInformation(pageNumber) as { pageText: string } :
            this.pdfViewerBase.getStoredData(pageNumber) as { pageText: string };
        let startIndex: number;
        let endIndex: number;
        if (storedData) {
            let previousIndex: number = 0;
            const pageText: string = storedData.pageText;
            for (let p: number = 0; p < pageNumber; p++) {
                if (this.pdfViewer.isExtractText) {
                    const documentIndex: { pageText?: string, PageText?: string } = this.pdfViewerBase.
                        documentTextCollection[parseInt(p.toString(), 10)][parseInt(p.toString(), 10)];
                    const pageTextData: string = documentIndex.pageText ? documentIndex.pageText : documentIndex.PageText;
                    if (this.pdfViewer.textSearchModule && this.pdfViewerBase.
                        documentTextCollection && this.pdfViewer.textSearchModule.isTextRetrieved) {
                        if (this.pdfViewerBase.documentTextCollection[parseInt(p.toString(), 10)]) {
                            previousIndex = previousIndex + pageTextData.length;
                        }
                    } else {
                        if (this.pdfViewer.textSearchModule && this.pdfViewerBase.documentTextCollection) {
                            if (pageNumber <= this.pdfViewerBase.documentTextCollection.length) {
                                if (this.pdfViewerBase.documentTextCollection[parseInt(p.toString(), 10)]) {
                                    previousIndex = previousIndex + pageTextData.length;
                                }
                            } else {
                                previousIndex = 0;
                                break;
                            }
                        }
                    }
                }
            }
            if (!isNullOrUndefined(parentText)) {
                const parentIndex: number = pageText.indexOf(parentText);
                const initialIndex: number = parentText.indexOf(content);
                startIndex = (parentIndex + initialIndex) + previousIndex;
            } else {
                startIndex = (pageText.indexOf(content)) + previousIndex;
            }
            endIndex = startIndex + (content.length - 1);
        }
        return { startIndex: startIndex, endIndex: endIndex };
    }

    /**
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {void}
     */
    public rerenderAnnotationsPinch(pageNumber: number): void {
        // Need to be check both canvases. The 'blendAnnotationsIntoCanvas' is used for highlight annotations.
        ['_annotationCanvas_', '_blendAnnotationsIntoCanvas_'].forEach((id: string) => {
            let annotCanvas: HTMLElement = this.pdfViewerBase.getElement(id + pageNumber);
            if (annotCanvas) {
                const oldAnnotCanvas: HTMLElement = this.pdfViewerBase.getElement('_old_annotationCanvas_' + pageNumber);
                if (oldAnnotCanvas) {
                    if (annotCanvas) {
                        oldAnnotCanvas.id = annotCanvas.id;
                        annotCanvas.parentElement.removeChild(annotCanvas);
                    } else {
                        oldAnnotCanvas.id = this.pdfViewer.element.id + '_annotationCanvas_' + pageNumber;
                    }
                    annotCanvas = oldAnnotCanvas;
                }
                const pageWidth: number = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)].width;
                const pageHeight: number = this.pdfViewerBase.pageSize[parseInt(pageNumber.toString(), 10)].height;
                const zoomFactor: number = this.pdfViewerBase.getZoomFactor();
                const metrics: IAnnotationCanvasMetrics = this.pdfViewerBase.getAnnotationCanvasMetrics(pageWidth, pageHeight, zoomFactor);
                (annotCanvas as HTMLCanvasElement).width = metrics.canvasWidth;
                (annotCanvas as HTMLCanvasElement).height = metrics.canvasHeight;
                annotCanvas.style.width = metrics.styleWidth + 'px';
                annotCanvas.style.height = metrics.styleHeight + 'px';
                this.renderTextMarkupAnnotations(null, pageNumber, annotCanvas, zoomFactor);
            }
        });
    }

    /**
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {void}
     */
    public rerenderAnnotations(pageNumber: number): void {
        const oldCanvasCollection: NodeListOf<Element> = document.querySelectorAll('#' + this.pdfViewer.element.id + '_old_annotationCanvas_' + pageNumber);
        for (let i: number = 0; i < oldCanvasCollection.length; i++) {
            if (oldCanvasCollection[parseInt(i.toString(), 10)]) {
                oldCanvasCollection[parseInt(i.toString(), 10)].parentElement.removeChild(oldCanvasCollection[parseInt(i.toString(), 10)]);
            }
        }
        // Styles need to be applied to both canvases. The 'blendAnnotationsIntoCanvas' is used for highlight annotations.
        const canvasIds: string[] = [
            '_annotationCanvas_' + pageNumber,
            '_blendAnnotationsIntoCanvas_' + pageNumber
        ];
        canvasIds.forEach((id: string) => {
            const canvas: HTMLElement = this.pdfViewerBase.getElement(id);
            if (canvas) {
                canvas.style.display = 'block';
            }
        });
    }

    /**
     * @param {MouseEvent} event - It describes about the event
     * @private
     * @returns {void}
     */
    public onTextMarkupAnnotationMouseUp(event: MouseEvent): void {
        // 1004743 - Prevent users from selecting a highlight if another annotation is already selected on top of that highlight.
        if (this.pdfViewer.selectedItems.annotations.length > 0) {
            return;
        }
        const pageNumber: number = this.pdfViewer.annotationModule.getEventPageNumber(event);
        if (!isNullOrUndefined(pageNumber) && !isNaN(pageNumber)) {
            const canvas: HTMLElement = this.pdfViewerBase.getElement('_annotationCanvas_' + pageNumber);
            const highlighCanvas: HTMLElement = this.pdfViewerBase.getElement('_blendAnnotationsIntoCanvas_' + pageNumber);
            if (this.currentTextMarkupAnnotation) {
                this.selectedTextMarkup = this.currentTextMarkupAnnotation;
            } else {
                this.selectedTextMarkup = null;
            }
            this.clearCurrentSelectedAnnotation();
            const currentAnnot: ITextMarkupAnnotation = this.getCurrentMarkupAnnotation(event.clientX, event.clientY, pageNumber,
                                                                                        canvas);
            const currentHighlightAnnot: ITextMarkupAnnotation = this.getCurrentMarkupAnnotation(event.clientX, event.clientY,
                                                                                                 pageNumber, highlighCanvas);
            if (currentAnnot && !window.getSelection().toString()) {
                this.onTextMarkupMouseUp(currentAnnot, event, canvas, pageNumber);
            } else if (currentHighlightAnnot && !window.getSelection().toString()) {
                this.onTextMarkupMouseUp(currentHighlightAnnot, event, highlighCanvas, pageNumber);
            } else {
                this.clearCurrentAnnotation();
            }
            if (this.pdfViewer.isMaintainSelection && !this.pdfViewer.textSelectionModule.isTextSelection) {
                if (currentAnnot || currentHighlightAnnot) {
                    this.clearCurrentAnnotationSelection(pageNumber);
                }
            } else {
                this.clearCurrentAnnotationSelection(pageNumber);
            }
        } else {
            if (!this.pdfViewerBase.isClickedOnScrollBar(event, true)) {
                this.clearCurrentAnnotation();
                this.clearCurrentAnnotationSelection(pageNumber);
            }
        }
    }

    private onTextMarkupMouseUp(currentAnnot: ITextMarkupAnnotation, event: MouseEvent, canvas: HTMLElement,
                                pageNumber: number): void {
        let isLock: boolean = false;
        let isSelection: boolean = false;
        let isDelete: boolean = false;
        if (currentAnnot.annotationSettings && currentAnnot.annotationSettings.isLock) {
            isLock = currentAnnot.annotationSettings.isLock;
            if (isLock && this.pdfViewer.annotationModule.checkAllowedInteractions('Select', currentAnnot as PdfAnnotationBaseModel)) {
                isLock = false;
                if (this.pdfViewer.annotationModule.checkAllowedInteractions('PropertyChange', currentAnnot as PdfAnnotationBaseModel)) {
                    isSelection = false;
                } else {
                    isSelection = true;
                }
                if (this.pdfViewer.annotationModule.checkAllowedInteractions('Delete', currentAnnot as PdfAnnotationBaseModel)) {
                    isDelete = false;
                } else {
                    isDelete = true;
                }
            }
        }
        if (!isLock) {
            const isAnnotationReadOnly: boolean = !!(this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.annotations);
            const canvasParentPosition: DOMRect = canvas.parentElement.getBoundingClientRect() as DOMRect;
            const leftClickPosition: number = event.clientX - canvasParentPosition.left;
            const topClickPosition: number = event.clientY - canvasParentPosition.top;
            this.annotationClickPosition = { x: leftClickPosition, y: topClickPosition };
            this.selectAnnotation(currentAnnot, canvas, pageNumber, event);
            if (!isAnnotationReadOnly && Browser.isDevice && !this.pdfViewer.enableDesktopMode && this.pdfViewer.enableToolbar &&
                this.pdfViewer.enableAnnotationToolbar) {
                this.pdfViewer.toolbarModule.annotationToolbarModule.
                    createPropertyTools(this.currentTextMarkupAnnotation.textMarkupAnnotationType);
            }
            this.currentTextMarkupAnnotation = currentAnnot;
            this.selectTextMarkupCurrentPage = pageNumber;
            if (!isAnnotationReadOnly && !isSelection) {
                this.enableAnnotationPropertiesTool(true);
            }
            if (!isAnnotationReadOnly && !isDelete) {
                if (!isNullOrUndefined(this.pdfViewer.toolbar) && !isNullOrUndefined(this.pdfViewer.toolbar.annotationToolbarModule)) {
                    this.pdfViewer.toolbar.annotationToolbarModule.selectAnnotationDeleteItem(true);
                }
            }
            const commentPanelDiv: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_commantPanel');
            if (commentPanelDiv && commentPanelDiv.style.display === 'block') {
                const accordionExpand: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + (pageNumber + 1));
                if (accordionExpand) {
                    const accordionHost: IAccordionHostElement = accordionExpand;
                    const accordionInstances: Accordion[] = accordionHost.ej2_instances;
                    accordionInstances[0].expandItem(true);
                }
                const comments: HTMLElement = document.getElementById(currentAnnot.annotName);
                if (comments) {
                    (comments.firstChild as HTMLElement).click();
                }
            }
            if (!isBlazor()) {
                if (!isAnnotationReadOnly && this.pdfViewer.toolbarModule && this.pdfViewer.enableAnnotationToolbar) {
                    if (this.pdfViewer.isRedactionToolbarVisible) {
                        if ((!Browser.isDevice || this.pdfViewer.enableDesktopMode) &&
                        this.pdfViewer.toolbarModule.redactionToolbarModule) {
                            this.pdfViewer.toolbarModule.redactionToolbarModule.isToolbarHidden = false;
                            this.pdfViewer.toolbarModule.redactionToolbarModule.showRedactionToolbar(
                                this.pdfViewer.toolbarModule.redactionItem);
                        }
                    }
                    this.pdfViewer.toolbarModule.annotationToolbarModule.isToolbarHidden = true;
                    this.pdfViewer.toolbarModule.annotationToolbarModule.
                        showAnnotationToolbar(this.pdfViewer.toolbarModule.annotationItem);
                }
            }
        }
    }

    /**
     * @param {TouchEvent} event - It describes about the event
     * @private
     * @returns {void}
     */
    public onTextMarkupAnnotationTouchEnd(event: TouchEvent): void {
        const pageNumber: number = this.pdfViewer.annotationModule.getEventPageNumber(event);
        if (!isNullOrUndefined(pageNumber) && !isNaN(pageNumber)) {
            if (this.currentTextMarkupAnnotation) {
                this.selectedTextMarkup = this.currentTextMarkupAnnotation;
            } else {
                this.selectedTextMarkup = null;
            }
            this.clearCurrentAnnotationSelection(pageNumber);
            const touchCanvas: HTMLElement = this.pdfViewerBase.getElement('_annotationCanvas_' + pageNumber);
            const highlightTouchCanvas: HTMLElement = this.pdfViewerBase.getElement('_blendAnnotationsIntoCanvas_' + pageNumber);
            this.clearCurrentSelectedAnnotation();
            const currentAnnot: ITextMarkupAnnotation = this.getCurrentMarkupAnnotation(event.touches[0].clientX,
                                                                                        event.touches[0].clientY, pageNumber,
                                                                                        touchCanvas);
            const currentHighlightAnnot: ITextMarkupAnnotation = this.getCurrentMarkupAnnotation(event.touches[0].clientX,
                                                                                                 event.touches[0].clientY, pageNumber,
                                                                                                 highlightTouchCanvas);
            if (currentAnnot) {
                this.onTextMarkupTouchEnd(currentAnnot, touchCanvas, event, pageNumber);
            } else if (currentHighlightAnnot) {
                this.onTextMarkupTouchEnd(currentHighlightAnnot, highlightTouchCanvas, event, pageNumber);
            }
            else {
                this.clearCurrentAnnotation();
            }
            this.clearCurrentAnnotationSelection(pageNumber);
        } else if (this.selectTextMarkupCurrentPage != null && (Browser.isDevice && !this.pdfViewer.enableDesktopMode)) {
            const number: number = this.selectTextMarkupCurrentPage;
            this.selectTextMarkupCurrentPage = null;
            this.clearAnnotationSelection(number);
        } else {
            this.clearCurrentAnnotation();
            this.clearCurrentAnnotationSelection(pageNumber);
        }
    }

    private onTextMarkupTouchEnd(currentAnnot: ITextMarkupAnnotation, touchCanvas: HTMLElement, event: TouchEvent,
                                 pageNumber: number): void {
        let isLock: boolean = false;
        if (currentAnnot.annotationSettings && currentAnnot.annotationSettings.isLock) {
            isLock = currentAnnot.annotationSettings.isLock;
        }
        if (!isLock) {
            const isAnnotationReadOnly: boolean = !!(this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.annotations);
            const canvasParentPosition: DOMRect = touchCanvas.parentElement.getBoundingClientRect() as DOMRect;
            const leftClickPosition: number = event.touches[0].clientX - canvasParentPosition.left;
            const topClickPosition: number = event.touches[0].clientY - canvasParentPosition.top;
            this.annotationClickPosition = { x: leftClickPosition, y: topClickPosition };
            this.selectAnnotation(currentAnnot, touchCanvas, pageNumber, event);
            if (!isAnnotationReadOnly && Browser.isDevice && !this.pdfViewer.enableDesktopMode && this.pdfViewer.enableToolbar &&
                    this.pdfViewer.enableAnnotationToolbar) {
                this.pdfViewer.toolbarModule.annotationToolbarModule.
                    createPropertyTools(this.currentTextMarkupAnnotation.textMarkupAnnotationType);
            }
            this.currentTextMarkupAnnotation = currentAnnot;
            this.selectTextMarkupCurrentPage = pageNumber;
            if (!isAnnotationReadOnly) {
                this.enableAnnotationPropertiesTool(true);
            }
            const accordionExpand: HTMLElement = document.getElementById(this.pdfViewer.element.id + '_accordionContainer' + (pageNumber + 1));
            if (accordionExpand) {
                const accordionHost: IAccordionHostElement = accordionExpand;
                const accordionInstances: Accordion[] = accordionHost.ej2_instances;
                accordionInstances[0].expandItem(true);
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
        if (this.currentTextMarkupAnnotation) {
            this.clearAnnotationSelection(this.selectTextMarkupCurrentPage);
            const currentAnnot: ITextMarkupAnnotation = asTextMarkupAnnotation(this.currentTextMarkupAnnotation);
            this.pdfViewer.fireAnnotationUnSelect(currentAnnot.annotName, currentAnnot.pageNumber, currentAnnot);
            this.clearCurrentAnnotation();
        }
    }

    /**
     * @param {MouseEvent} event - It describes about the event
     * @private
     * @returns {void}
     */
    public onTextMarkupAnnotationMouseMove(event: MouseEvent): void {
        const eventTarget: HTMLElement = event.target as HTMLElement;
        let pageIndex: number = parseInt(eventTarget.id.split('_text_')[1], 10) || parseInt(eventTarget.id.split('_textLayer_')[1], 10) || parseInt(eventTarget.id.split('_annotationCanvas_')[1], 10);
        if (event.target && (eventTarget.id.indexOf('_text') > -1 || eventTarget.id.indexOf('_annotationCanvas') > -1 || eventTarget.classList.contains('e-pv-hyperlink')) && this.pdfViewer.annotation) {
            pageIndex = this.pdfViewer.annotation.getEventPageNumber(event);
            // Need to be check both canvases. The 'blendAnnotationsIntoCanvas' is used for highlight annotations.
            ['_annotationCanvas_', '_blendAnnotationsIntoCanvas_'].forEach((id: string) => {
                const canvas: HTMLElement = this.pdfViewerBase.getElement(id + pageIndex);
                const currentAnnot: ITextMarkupAnnotation = this.getCurrentMarkupAnnotation(event.clientX, event.clientY, pageIndex,
                                                                                            canvas);
                if (currentAnnot) {
                    const eventTarget: HTMLElement = event.target as HTMLElement;
                    eventTarget.style.cursor = 'pointer';
                    const currentPosition: PointModel = this.pdfViewerBase.getMousePosition(event);
                    const relativePosition: PointModel = this.pdfViewerBase.relativePosition(event);
                    const viewerPositions: { left: number, top: number } = { left: relativePosition.x, top: relativePosition.y };
                    const mousePositions: { left: number, top: number } = { left: currentPosition.x, top: currentPosition.y };
                    const annotationSettings: ITextMarkupEventSettings = { opacity: currentAnnot.opacity, color: currentAnnot.color,
                        author: currentAnnot.author, subject: currentAnnot.subject, modifiedDate: currentAnnot.modifiedDate };
                    this.pdfViewerBase.isTextMarkupMousedOver = true;
                    this.pdfViewer.fireAnnotationMouseover(currentAnnot.annotName, currentAnnot.pageNumber,
                                                           currentAnnot.textMarkupAnnotationType as AnnotationType, currentAnnot.bounds,
                                                           annotationSettings, mousePositions, viewerPositions);
                    // this.showPopupNote(event, currentAnnot);
                } else {
                    this.pdfViewer.annotationModule.hidePopupNote();
                    if (this.pdfViewerBase.isPanMode && !this.pdfViewerBase.getAnnotationToolStatus()) {
                        eventTarget.style.cursor = 'grab';
                    }
                    if (this.pdfViewerBase.isTextMarkupMousedOver && !this.pdfViewerBase.isFormFieldMousedOver) {
                        this.pdfViewer.fireAnnotationMouseLeave(pageIndex);
                        this.pdfViewerBase.isTextMarkupMousedOver = false;
                    }
                }
            });
        }
    }

    private showPopupNote(event: Event, annotation: ITextMarkupAnnotation): void {
        // The popup note is positioned at the pointer, so the event is
        // narrowed to the mouse event that carries the pointer position.
        if (annotation.note && event instanceof MouseEvent) {
            this.pdfViewer.annotationModule.showPopupNote(event, annotation.color, annotation.author, annotation.note,
                                                          annotation.textMarkupAnnotationType);
        }
    }

    private getCurrentMarkupAnnotation(clientX: number, clientY: number, pageNumber: number, canvas: HTMLElement): ITextMarkupAnnotation {
        const currentTextMarkupAnnotations: ITextMarkupAnnotation[] = [];
        if (canvas) {
            let canvasParentPosition: DOMRect = canvas.parentElement.getBoundingClientRect() as DOMRect;
            if (canvas.clientWidth !== canvas.parentElement.clientWidth) {
                canvasParentPosition = canvas.getBoundingClientRect() as DOMRect;
            }
            const leftClickPosition: number = clientX - canvasParentPosition.left;
            const topClickPosition: number = clientY - canvasParentPosition.top;
            const annotationList: ITextMarkupAnnotation[] = this.getAnnotations(pageNumber, null);
            let isAnnotationGot: boolean = false;
            let hiddenAnnotationIds: string[] = [];
            if (this.pdfViewer.annotationModule &&
                this.pdfViewer.annotationModule.getHiddenAnnotationIds) {
                hiddenAnnotationIds = this.pdfViewer.annotationModule.getHiddenAnnotationIds() || [];
            }
            let hiddenAnnotationLayerIds: string[] = [];
            if (!isNullOrUndefined(this.pdfViewer.layerViewModule)) {
                hiddenAnnotationLayerIds = this.pdfViewer.layerViewModule.getHiddenAnnotationLayerIds();
            }
            if (annotationList) {
                for (let i: number = 0; i < annotationList.length; i++) {
                    const annotation: ITextMarkupAnnotation = annotationList[parseInt(i.toString(), 10)];
                    const annotationIdentifier: string =
                        annotation.annotationId ||
                        annotation.annotName;
                    if (hiddenAnnotationIds.indexOf(annotationIdentifier) > -1) {
                        continue;
                    }
                    if (hiddenAnnotationLayerIds.indexOf(annotationIdentifier) > -1) {
                        continue;
                    }
                    for (let j: number = 0; j < annotation.bounds.length; j++) {
                        const bound: ITextMarkupBoundData = annotation.bounds[parseInt(j.toString(), 10)];
                        const left: number = bound.left ? bound.left : bound.Left;
                        const top: number = bound.top ? bound.top : bound.Top;
                        const width: number = bound.width ? bound.width : bound.Width;
                        const height: number = bound.height ? bound.height : bound.Height;
                        if (leftClickPosition >= this.getMagnifiedValue(left, this.pdfViewerBase.getZoomFactor()) &&
                         leftClickPosition <= this.getMagnifiedValue(left + width, this.pdfViewerBase.getZoomFactor()) &&
                          topClickPosition >= this.getMagnifiedValue(top, this.pdfViewerBase.getZoomFactor()) &&
                           topClickPosition <= this.getMagnifiedValue(top + height, this.pdfViewerBase.getZoomFactor())) {
                            currentTextMarkupAnnotations.push(annotation);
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
            let currentAnnot: ITextMarkupAnnotation = null;
            if (currentTextMarkupAnnotations.length > 1) {
                currentAnnot = this.compareCurrentAnnotations(currentTextMarkupAnnotations);
            } else if (currentTextMarkupAnnotations.length === 1) {
                currentAnnot = currentTextMarkupAnnotations[0];
            }
            return currentAnnot;
        } else {
            return null;
        }
    }

    private compareCurrentAnnotations(annotations: ITextMarkupAnnotation[]): ITextMarkupAnnotation {
        let previousX: number;
        let currentAnnotation: ITextMarkupAnnotation = null;
        for (let i: number = 0; i < annotations.length; i++) {
            if (i === annotations.length - 1) {
                break;
            }
            const firstAnnotBounds: ITextMarkupBoundData[] = annotations[parseInt(i.toString(), 10)].bounds;
            const firstXposition: number = firstAnnotBounds[0].left ? firstAnnotBounds[0].left : firstAnnotBounds[0].Left;
            const firstYposition: number = firstAnnotBounds[0].top ? firstAnnotBounds[0].top : firstAnnotBounds[0].Top;
            const secondAnnotBounds: ITextMarkupBoundData[] = annotations[i + 1].bounds;
            const secondXposition: number = secondAnnotBounds[0].left ? secondAnnotBounds[0].left : secondAnnotBounds[0].Left;
            const secondYposition: number = secondAnnotBounds[0].top ? secondAnnotBounds[0].top : secondAnnotBounds[0].Top;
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
     * @param {IAnnotationItem} annotation - It describes about the annotation
     * @param {HTMLElement} canvas - It describes about the canvas
     * @param {number} pageNumber - It describes about the page number
     * @param {MouseEvent} event - It describes about the event
     * @param {boolean} isProgrammaticSelection - It describes about the programmactic selection
     * @private
     * @returns {void}
     */
    public selectAnnotation(annotation: IAnnotationItem, canvas: HTMLElement, pageNumber?: number,
                            event?: MouseEvent | TouchEvent, isProgrammaticSelection?: boolean): void {
        let textMarkupAnnotation: ITextMarkupAnnotation = annotation as ITextMarkupAnnotation;
        if (this.pdfViewer.selectedItems.annotations[0]) {
            this.pdfViewer.clearSelection(this.pdfViewer.selectedItems.annotations[0].pageIndex);
            this.pdfViewer.clearSelection(this.selectTextMarkupCurrentPage);
        }
        let isLock: boolean = false;
        if (annotation.annotationSettings && annotation.annotationSettings.isLock) {
            isLock = annotation.annotationSettings.isLock;
            if (isLock && this.pdfViewer.annotationModule.checkAllowedInteractions('Select', annotation)) {
                isLock = false;
            }
        }
        if (!isLock) {
            let isCurrentTextMarkup: boolean = false;
            if (!this.currentTextMarkupAnnotation) {
                isCurrentTextMarkup = true;
            }
            if (this.selectedTextMarkup && annotation && !isProgrammaticSelection) {
                if (this.selectedTextMarkup.annotName === annotation.annotName) {
                    isCurrentTextMarkup = false;
                } else {
                    isCurrentTextMarkup = true;
                }
            }
            if (!isNaN(pageNumber)) {
                this.selectTextMarkupCurrentPage = pageNumber;
                this.currentTextMarkupAnnotation = asAnnotationsInternal(textMarkupAnnotation);
                textMarkupAnnotation = this.retreiveTextIndex(textMarkupAnnotation);
                this.currentTextMarkupAnnotation = asAnnotationsInternal(textMarkupAnnotation);
            }
            if (this.isSelectedAnnotation && this.pdfViewer.textSelectionModule) {
                this.pdfViewerBase.isSelection = true;
                this.updateAnnotationBounds();
            }
            const currentEvent: MouseEvent | TouchEvent = event;
            const isAnnotationReadOnly: boolean = !!(this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.annotations);
            if (!isAnnotationReadOnly && this.isEnableTextMarkupResizer(textMarkupAnnotation.textMarkupAnnotationType)
                && annotation && currentEvent &&
                !(currentEvent as TouchEvent).touches) {
                this.updateCurrentResizerPosition(textMarkupAnnotation);
            }
            this.drawAnnotationSelector(textMarkupAnnotation, asTextMarkupAnnotation(this.currentTextMarkupAnnotation), canvas);
            if (textMarkupAnnotation.isMultiSelect && textMarkupAnnotation.annotNameCollection) {
                this.selectMultiPageAnnotations(textMarkupAnnotation);
            }
            if (annotation.annotName !== '' && !this.isNewAnnotation) {
                if (isCurrentTextMarkup) {
                    let isSelected: boolean = false;
                    if (!currentEvent) {
                        isSelected = true;
                    }
                    this.pdfViewer.annotationModule.annotationSelect(annotation.annotName, this.selectTextMarkupCurrentPage,
                                                                     annotation, null, false, isSelected);
                    this.selectedTextMarkup = null;
                }
            }
            if (annotation && this.isEnableTextMarkupResizer(textMarkupAnnotation.textMarkupAnnotationType)) {
                this.isTextMarkupAnnotationMode = true;
            }
        }
    }

    /**
     * @param {ITextMarkupAnnotation} annotation - annotation
     * @private
     * @returns {void}
     */
    public updateCurrentResizerPosition(annotation?: ITextMarkupAnnotation): void {
        if (!annotation) {
            annotation = asTextMarkupAnnotation(this.currentTextMarkupAnnotation);
        }
        if (annotation) {
            if (this.isEnableTextMarkupResizer(annotation.textMarkupAnnotationType) && annotation) {
                const textElement: HTMLElement = this.pdfViewerBase.getElement('_textLayer_' + this.selectTextMarkupCurrentPage);
                if (textElement) {
                    const boundingRect: DOMRect = textElement.getBoundingClientRect() as DOMRect;
                    const left: number = annotation.bounds[0].left ? annotation.bounds[0].left : annotation.bounds[0].Left;
                    const top: number = annotation.bounds[0].top ? annotation.bounds[0].top : annotation.bounds[0].Top;
                    this.updateLeftposition(left * this.pdfViewerBase.getZoomFactor() + boundingRect.left, (boundingRect.top + top), true);
                    const endPosition: ITextMarkupBoundData = annotation.bounds[annotation.bounds.length - 1];
                    const endLeft: number = endPosition.left ? endPosition.left : endPosition.Left;
                    const endTop: number = endPosition.top ? endPosition.top : endPosition.Top;
                    const endWidth: number = endPosition.width ? endPosition.width : endPosition.Width;
                    this.updatePosition((endLeft + endWidth) * this.pdfViewerBase.getZoomFactor() + boundingRect.left,
                                        (endTop + boundingRect.top), true);
                }
            }
        }
    }

    private drawAnnotationSelectRect(canvas: HTMLElement, x: number, y: number, width: number, height: number,
                                     annotation: ITextMarkupAnnotation): void {
        const ratio : number = this.pdfViewerBase.getZoomRatio();
        if (canvas) {
            const context: CanvasRenderingContext2D = (canvas as HTMLCanvasElement).getContext('2d');
            context.setTransform(1, 0, 0, 1, 0, 0);
            const pageNumber: number = !isNullOrUndefined(this.selectTextMarkupCurrentPage) ?
                this.selectTextMarkupCurrentPage : (annotation && !isNullOrUndefined(annotation.pageNumber) ? annotation.pageNumber : 0);
            const renderScale: number = this.pdfViewerBase.getAnnotationRenderScale(
                canvas as HTMLCanvasElement, pageNumber);
            if (renderScale !== 1) {
                context.scale(renderScale, renderScale);
            }
            context.beginPath();
            // The selector settings are either the model or its JSON form, depending on
            // where the annotation came from; both shapes are read the same way.
            if (typeof (annotation).annotationSelectorSettings === 'string') {
                const parsedSettings: AnnotationSelectorSettingsModel = JSON.parse(annotation.annotationSelectorSettings);
                let lineDash: number[] = parsedSettings.selectorLineDashArray.length === 0 ?
                    [4] : parsedSettings.selectorLineDashArray;
                if (lineDash.length > 2) {
                    lineDash = [lineDash[0], lineDash[1]];
                }
                context.setLineDash(lineDash);
                context.globalAlpha = 1;
                context.rect(x * ratio, y * ratio, width * ratio, height * ratio);
                context.closePath();
                const borderColor: string = parsedSettings.selectionBorderColor === '' ? '#0000ff' : parsedSettings.selectionBorderColor;
                context.strokeStyle = borderColor;
                context.lineWidth = parsedSettings.selectionBorderThickness === 1 ?
                    1 : parsedSettings.selectionBorderThickness;
                context.stroke();
                context.save();
            } else {
                const selectorSettings: AnnotationSelectorSettingsModel = annotation.annotationSelectorSettings;
                let lineDash: number[] = (isNullOrUndefined(selectorSettings.selectorLineDashArray) ||
                (selectorSettings.selectorLineDashArray.length === 0)) ? [4] :
                    selectorSettings.selectorLineDashArray;
                if (lineDash.length > 2) {
                    lineDash = [lineDash[0], lineDash[1]];
                }
                context.setLineDash(lineDash);
                context.globalAlpha = 1;
                context.rect(x * ratio, y * ratio, width * ratio, height * ratio);
                context.closePath();
                const borderColor: string = selectorSettings.selectionBorderColor === '' ? '#0000ff' : selectorSettings.selectionBorderColor;
                context.strokeStyle = borderColor;
                context.lineWidth = selectorSettings.selectionBorderThickness ? 1 :
                    selectorSettings.selectionBorderThickness;
                context.stroke();
                context.save();
            }
        }
    }

    /**
     * @param {boolean} isEnable - It describes about the isEnable
     * @private
     * @returns {void}
     */
    public enableAnnotationPropertiesTool(isEnable: boolean): void {
        if (this.pdfViewer.toolbarModule && this.pdfViewer.toolbarModule.annotationToolbarModule) {
            this.pdfViewer.toolbarModule.annotationToolbarModule.colorDropDownElementInBlazor = this.pdfViewer.element.querySelector('.e-pv-annotation-color-container');
        }
        if (this.pdfViewer.toolbarModule && this.pdfViewer.toolbarModule.annotationToolbarModule) {
            if (!Browser.isDevice) {
                this.pdfViewer.toolbarModule.annotationToolbarModule.createMobileAnnotationToolbar(isEnable);
            }
        }
        if (this.pdfViewer.toolbarModule && this.pdfViewer.toolbarModule.annotationToolbarModule &&
             this.pdfViewer.toolbarModule.annotationToolbarModule.isMobileAnnotEnabled &&
              this.pdfViewer.selectedItems.annotations.length === 0) {
            if (this.pdfViewer.toolbarModule.annotationToolbarModule) {
                this.pdfViewer.toolbarModule.annotationToolbarModule.selectAnnotationDeleteItem(isEnable);
                let enable: boolean = isEnable;
                if (this.isTextMarkupAnnotationMode) {
                    enable = true;
                }
                this.pdfViewer.toolbarModule.annotationToolbarModule.enableTextMarkupAnnotationPropertiesTools(enable);
                if (this.currentTextMarkupAnnotation) {
                    if (!isBlazor()) {
                        this.pdfViewer.toolbarModule.annotationToolbarModule.
                            updateColorInIcon(this.pdfViewer.toolbarModule.annotationToolbarModule.colorDropDownElement,
                                              this.currentTextMarkupAnnotation.color);
                    } else {
                        this.pdfViewer.toolbarModule.annotationToolbarModule.
                            updateColorInIcon(this.pdfViewer.toolbarModule.annotationToolbarModule.colorDropDownElementInBlazor,
                                              this.currentTextMarkupAnnotation.color);
                    }
                } else {
                    if (!isNullOrUndefined(this.isTextMarkupAnnotationMode) && !this.isTextMarkupAnnotationMode) {
                        if (!isBlazor()) {
                            this.pdfViewer.toolbarModule.annotationToolbarModule.updateColorInIcon(this.pdfViewer.toolbarModule.annotationToolbarModule.colorDropDownElement, '#000000');
                        } else {
                            this.pdfViewer.toolbarModule.annotationToolbarModule.updateColorInIcon(this.pdfViewer.toolbarModule.annotationToolbarModule.colorDropDownElementInBlazor, '#000000');
                        }
                    } else {
                        this.pdfViewer.toolbarModule.annotationToolbarModule.setCurrentColorInPicker();
                    }
                }
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public maintainAnnotationSelection(): void {
        if (this.currentTextMarkupAnnotation) {
            const canvasId: string = this.currentTextMarkupAnnotation.textMarkupAnnotationType === 'Highlight' ? '_blendAnnotationsIntoCanvas_' : '_annotationCanvas_';
            const canvas: HTMLElement = (canvasId === '_blendAnnotationsIntoCanvas_') ? this.pdfViewerBase.getElement(canvasId + this.selectTextMarkupCurrentPage) :
                this.pdfViewerBase.getAnnotationCanvas(canvasId, this.selectTextMarkupCurrentPage);
            if (canvas) {
                this.selectAnnotation(asTextMarkupAnnotation(this.currentTextMarkupAnnotation), canvas, this.selectTextMarkupCurrentPage);
            }
        }
    }

    // private storeAnnotations(pageNumber: number, annotation: ITextMarkupAnnotation): number {
    //     let storeObject: any = PdfViewerBase.sessionStorageManager.getItem(this.pdfViewerBase.documentId + '_annotations_textMarkup');
    //     let index: number = 0;
    //     if (!storeObject) {
    //         let markupAnnotation: IPageAnnotations = { pageIndex: pageNumber, annotations: [] };
    //         markupAnnotation.annotations.push(annotation);
    //         index = markupAnnotation.annotations.indexOf(annotation);
    //         let annotationCollection: IPageAnnotations[] = [];
    //         annotationCollection.push(markupAnnotation);
    //         let annotationStringified: string = JSON.stringify(annotationCollection);
    //         PdfViewerBase.sessionStorageManager.setItem(this.pdfViewerBase.documentId + '_annotations_textMarkup', annotationStringified);
    //     } else {
    //         let annotObject: IPageAnnotations[] = JSON.parse(storeObject);
    //         PdfViewerBase.sessionStorageManager.removeItem(this.pdfViewerBase.documentId + '_annotations_textMarkup');
    //         let pageIndex: number = this.pdfViewer.annotationModule.getPageCollection(annotObject, pageNumber);
    //         if (annotObject[pageIndex]) {
    //             (annotObject[pageIndex] as IPageAnnotations).annotations.push(annotation);
    //             index = (annotObject[pageIndex] as IPageAnnotations).annotations.indexOf(annotation);
    //         } else {
    //             let markupAnnotation: IPageAnnotations = { pageIndex: pageNumber, annotations: [] };
    //             markupAnnotation.annotations.push(annotation);
    //             index = markupAnnotation.annotations.indexOf(annotation);
    //             annotObject.push(markupAnnotation);
    //         }
    //         let annotationStringified: string = JSON.stringify(annotObject);
    //         PdfViewerBase.sessionStorageManager.setItem(this.pdfViewerBase.documentId + '_annotations_textMarkup', annotationStringified);
    //     }
    //     return index;
    // }

    /**
     * @param {ITextMarkupAnnotation} pageAnnotations - It describes about the page annotations
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {void}
     */
    public manageAnnotations(pageAnnotations: ITextMarkupAnnotation[], pageNumber: number): void {
        const storeObject: IPageAnnotations[] = this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + '_annotations_textMarkup');
        if (storeObject) {
            this.pdfViewer.annotationsCollection.delete(this.pdfViewerBase.documentId + '_annotations_textMarkup');
            const index: number = this.pdfViewer.annotationModule.getPageCollection(storeObject, pageNumber);
            if (index != null && storeObject[parseInt(index.toString(), 10)]) {
                storeObject[parseInt(index.toString(), 10)].annotations = pageAnnotations;
            }
            this.pdfViewer.annotationsCollection.set(this.pdfViewerBase.documentId + '_annotations_textMarkup', storeObject);
        }
    }

    /**
     * @param {number} pageIndex - It describes about the pageIndex
     * @param {ITextMarkupAnnotation[]} textMarkupAnnotations - It describes about the text markup annotations
     * @param {string} id -It describes about the id
     * @private
     * @returns {ITextMarkupAnnotation[]} - the annotations of the page
     */
    public getAnnotations(pageIndex: number, textMarkupAnnotations: ITextMarkupAnnotation[], id?: string): ITextMarkupAnnotation[] {
        let annotationCollection: ITextMarkupAnnotation[];
        if (id == null || id === undefined) {
            id = '_annotations_textMarkup';
        }
        const storeObject: IPageAnnotations[] =
        this.pdfViewer.annotationsCollection.get(this.pdfViewerBase.documentId + id);
        if (storeObject) {
            const annotObject: IPageAnnotations[] =
            JSON.parse(JSON.stringify(storeObject)) as IPageAnnotations[];
            const index: number = this.pdfViewer.annotationModule.getPageCollection(annotObject, pageIndex);
            if (index != null && annotObject[parseInt(index.toString(), 10)]) {
                annotationCollection = annotObject[parseInt(index.toString(), 10)].annotations as ITextMarkupAnnotation[];
            } else {
                annotationCollection = textMarkupAnnotations;
            }
        } else {
            annotationCollection = textMarkupAnnotations;
        }
        return annotationCollection;
    }

    private getAddedAnnotation(type: string, color: string, opacity: number, bounds: ITextMarkupBoundData[],
                               author: string, subject: string,
                               predefinedDate: string, note: string, isCommentLock: boolean, rect: ITextMarkupBoundData, pageNumber: number,
                               textContent: string,
                               startIndex: number, endIndex: number, isMultiSelect?: boolean, allowedInteractions?: AllowedInteraction[],
                               annotationRotate?: number): ITextMarkupAnnotation {
        const modifiedDate: string = predefinedDate ? predefinedDate : this.pdfViewer.annotation.
            stickyNotesAnnotationModule.getDateAndTime();
        const annotationName: string = this.pdfViewer.annotation.createGUID();
        const commentsDivid: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.addComments('textMarkup', pageNumber + 1, type);
        if (commentsDivid) {
            const commentElement: HTMLElement = document.getElementById(commentsDivid);
            commentElement.id = annotationName;
        }
        const annotationSettings: object =   this.pdfViewer.annotationSettings;
        const isPrint: boolean = this.getIsPrintValue(type);
        const annotation: ITextMarkupAnnotation = {
            textMarkupAnnotationType: type, color: color, opacity: opacity, bounds: bounds, author: author,
            allowedInteractions: allowedInteractions, subject: subject, modifiedDate: modifiedDate, note: note, rect: rect,
            annotName: annotationName, comments: [], review: { state: '', stateModel: '', author: author, modifiedDate: modifiedDate }, shapeAnnotationType: 'textMarkup', pageNumber: pageNumber,
            textMarkupContent: textContent, textMarkupStartIndex: startIndex, textMarkupEndIndex: endIndex,
            isMultiSelect: isMultiSelect, annotationSelectorSettings: this.getSelector(type),
            customData: this.pdfViewer.annotation.getTextMarkupData(subject), annotationAddMode: this.annotationAddMode,
            annotationSettings: annotationSettings, isPrint: isPrint, isCommentLock: isCommentLock, isAnnotationRotated: false,
            annotationRotation: annotationRotate,
            isLocked: false, status: AnnotationStatus.NewlyAdded, layer: ''
        };
        annotation.annotationSettings = this.pdfViewer.annotationModule.updateAnnotationSettings(annotation);
        if (isMultiSelect) {
            this.multiPageCollection.push(annotation);
        }
        let isSkip: boolean = false;
        if (isMultiSelect && this.isExtended) {
            isSkip = true;
        }
        if (document.getElementById(annotationName) && !isSkip) {
            this.annotationDivSelect(annotation, pageNumber);
        }
        const storedIndex: number = this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotation, '_annotations_textMarkup');
        this.pdfViewer.annotationModule.addAction(pageNumber, storedIndex, annotation, 'Text Markup Added', null);
        return annotation;
    }

    private getSelector(type: string): AnnotationSelectorSettingsModel {
        let selector: AnnotationSelectorSettingsModel = this.pdfViewer.annotationSelectorSettings;
        if (type === 'Highlight' && this.pdfViewer.highlightSettings.annotationSelectorSettings) {
            selector = this.pdfViewer.highlightSettings.annotationSelectorSettings;
        } else if (type === 'Underline' && this.pdfViewer.underlineSettings.annotationSelectorSettings) {
            selector = this.pdfViewer.underlineSettings.annotationSelectorSettings;
        } else if (type === 'Strikethrough' && this.pdfViewer.strikethroughSettings.annotationSelectorSettings) {
            selector = this.pdfViewer.strikethroughSettings.annotationSelectorSettings;
        } else if (type === 'Squiggly' && this.pdfViewer.squigglySettings.annotationSelectorSettings) {
            selector = this.pdfViewer.squigglySettings.annotationSelectorSettings;
        }
        return selector;
    }

    private getIsPrintValue(type: string): boolean {
        let isPrint: boolean = true;
        if (type === 'Highlight') {
            isPrint = this.pdfViewer.highlightSettings.isPrint;
        }
        if (type === 'Underline') {
            isPrint = this.pdfViewer.underlineSettings.isPrint;
        }
        if (type === 'Strikethrough') {
            isPrint = this.pdfViewer.strikethroughSettings.isPrint;
        }
        if (type === 'Squiggly') {
            isPrint = this.pdfViewer.squigglySettings.isPrint;
        }
        if (isNullOrUndefined(isPrint)) {
            isPrint = true;
        }
        return isPrint;
    }

    /**
     * @param {ITextMarkupAnnotation} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {void}
     */
    public annotationDivSelect(annotation: ITextMarkupAnnotation, pageNumber: number): void {
        const canvasId: string = annotation.textMarkupAnnotationType === 'Highlight' ? '_blendAnnotationsIntoCanvas_' : '_annotationCanvas_';
        const canvas: HTMLElement = (canvasId === '_blendAnnotationsIntoCanvas_') ? this.pdfViewerBase.getElement(canvasId + pageNumber) :
            this.pdfViewerBase.getAnnotationCanvas(canvasId, pageNumber);
        this.selectAnnotation(annotation, canvas, pageNumber);
        if (this.pdfViewer.toolbarModule && !(this.pdfViewer.readOnlySettings && this.pdfViewer.readOnlySettings.annotations)) {
            if (this.pdfViewer.toolbarModule.annotationToolbarModule && this.pdfViewer.enableAnnotationToolbar) {
                this.pdfViewer.toolbarModule.annotationToolbarModule.clearShapeMode();
                this.pdfViewer.toolbarModule.annotationToolbarModule.clearMeasureMode();
                let isLock: boolean = false;
                if (annotation.annotationSettings && annotation.annotationSettings.isLock) {
                    isLock = annotation.annotationSettings.isLock;
                }
                if (isLock) {
                    if (this.pdfViewer.annotationModule.checkAllowedInteractions('PropertyChange', annotation)) {
                        this.pdfViewer.toolbarModule.annotationToolbarModule.enableTextMarkupAnnotationPropertiesTools(true);
                        this.pdfViewer.toolbarModule.annotationToolbarModule.setCurrentColorInPicker();
                    }
                    if (this.pdfViewer.annotationModule.checkAllowedInteractions('Delete', annotation)) {
                        this.pdfViewer.toolbarModule.annotationToolbarModule.selectAnnotationDeleteItem(true);
                    }
                } else {
                    this.pdfViewer.toolbarModule.annotationToolbarModule.enableTextMarkupAnnotationPropertiesTools(true);
                    this.pdfViewer.toolbarModule.annotationToolbarModule.selectAnnotationDeleteItem(true);
                    this.pdfViewer.toolbarModule.annotationToolbarModule.setCurrentColorInPicker();
                }
                this.pdfViewer.toolbarModule.annotationToolbarModule.isToolbarHidden = true;
                if (!isBlazor()) {
                    this.pdfViewer.toolbarModule.annotationToolbarModule.showAnnotationToolbar(this.pdfViewer.toolbarModule.annotationItem);
                }
            }
        }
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

    private getDefaultValue(value: number): number {
        return value / this.pdfViewerBase.getZoomFactor();
    }

    private getMagnifiedValue(value: number, factor: number): number {
        return value * factor;
    }

    /**
     * @param {IImportedTextMarkupPayload} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {void}
     */
    public saveImportedTextMarkupAnnotations(annotation: IImportedTextMarkupPayload, pageNumber: number): void {
        let annotationObject: ITextMarkupAnnotation = null;
        annotation.Author = this.pdfViewer.annotationModule.updateAnnotationAuthor('textMarkup', annotation.Subject, annotation);
        annotation.allowedInteractions = this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
        annotation.AnnotationSettings = annotation.AnnotationSettings ?
            annotation.AnnotationSettings : this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.customStampSettings);
        annotationObject = {
            textMarkupAnnotationType: annotation.TextMarkupAnnotationType, color: annotation.Color, opacity: annotation.Opacity,
            allowedInteractions: annotation.allowedInteractions, bounds: annotation.Bounds, author: annotation.Author,
            subject: annotation.Subject, modifiedDate: annotation.ModifiedDate, note: annotation.Note, rect: annotation.Rect,
            annotName: annotation.AnnotName, isLocked: annotation.IsLocked,
            comments: this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation,
                                                                            annotation.Author), review: { state: annotation.State,
                stateModel: annotation.StateModel,
                modifiedDate: annotation.ModifiedDate, author: annotation.Author },
            shapeAnnotationType: 'textMarkup',
            pageNumber: pageNumber, textMarkupContent: '', textMarkupStartIndex: 0,
            textMarkupEndIndex: 0, annotationSelectorSettings: this.getSettings(annotation),
            customData: this.pdfViewer.annotation.getCustomData(annotation),
            isMultiSelect: annotation.IsMultiSelect, annotNameCollection: annotation.AnnotNameCollection,
            annotpageNumbers: annotation.AnnotpageNumbers,
            annotationAddMode: this.annotationAddMode, annotationSettings : annotation.AnnotationSettings,
            isPrint: annotation.IsPrint, isCommentLock: annotation.IsCommentLock,
            isAnnotationRotated: false, status: annotation.status,
            annotationIndex: annotation.AnnotationIndex, layer: annotation.Layer
        };
        this.pdfViewer.annotationModule.storeAnnotations(pageNumber, annotationObject, '_annotations_textMarkup');
    }

    /**
     * @param {IImportedTextMarkupPayload} annotation - It describes about the annotation
     * @param {number} pageNumber - It describes about the page number
     * @private
     * @returns {ITextMarkupAnnotation} - the text markup annotation collection
     */
    public updateTextMarkupAnnotationCollections(annotation: IImportedTextMarkupPayload, pageNumber: number): ITextMarkupAnnotation {
        let annotationObject: ITextMarkupAnnotation = null;
        annotation.allowedInteractions = annotation.AllowedInteractions ?
            annotation.AllowedInteractions : this.pdfViewer.annotationModule.updateAnnotationAllowedInteractions(annotation);
        annotation.AnnotationSettings = annotation.AnnotationSettings ?
            annotation.AnnotationSettings : this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.customStampSettings);
        if (annotation.IsLocked) {
            annotation.AnnotationSettings.isLock = annotation.IsLocked;
        }
        annotationObject = {
            textMarkupAnnotationType: annotation.TextMarkupAnnotationType, annotationIndex: annotation.AnnotationIndex,
            allowedInteractions: annotation.allowedInteractions,
            color: annotation.Color, opacity: annotation.Opacity, bounds: annotation.Bounds, author: annotation.Author,
            subject: annotation.Subject, modifiedDate: annotation.ModifiedDate, note: annotation.Note, rect: annotation.Rect,
            annotationId: annotation.AnnotName, comments: this.pdfViewer.annotationModule.getAnnotationComments(annotation.Comments, annotation, annotation.Author), review: { state: annotation.State, stateModel: annotation.StateModel, modifiedDate: annotation.ModifiedDate, author: annotation.Author }, shapeAnnotationType: 'textMarkup', pageNumber: pageNumber, isMultiSelect: annotation.IsMultiSelect, annotNameCollection: annotation.AnnotNameCollection, annotpageNumbers: annotation.AnnotpageNumbers, customData: this.pdfViewer.annotation.getCustomData(annotation), annotName: annotation.AnnotName,
            annotationSettings : annotation.AnnotationSettings, isLocked: annotation.IsLocked, isPrint: annotation.IsPrint,
            isCommentLock: annotation.IsCommentLock, layer: annotation.Layer
        };
        return annotationObject;
    }

    /**
     * @param {string} textMarkUpSettings - It describes about the textmarkup settings
     * @private
     * @returns {void}
     */
    public updateTextMarkupSettings(textMarkUpSettings: string): void {
        if (textMarkUpSettings === 'highlightSettings') {
            this.highlightColor = this.pdfViewer.highlightSettings.color ? this.pdfViewer.highlightSettings.color : this.highlightColor;
            this.highlightOpacity = !isNullOrUndefined(this.pdfViewer.highlightSettings.opacity) ?
                this.pdfViewer.highlightSettings.opacity : this.highlightOpacity;
        }
        if (textMarkUpSettings === 'underlineSettings') {
            this.underlineColor = this.pdfViewer.underlineSettings.color ? this.pdfViewer.underlineSettings.color : this.underlineColor;
            this.underlineOpacity = !isNullOrUndefined(this.pdfViewer.underlineSettings.opacity) ?
                this.pdfViewer.underlineSettings.opacity : this.underlineOpacity;
        }
        if (textMarkUpSettings === 'strikethroughSettings') {
            this.strikethroughColor = this.pdfViewer.strikethroughSettings.color ?
                this.pdfViewer.strikethroughSettings.color : this.strikethroughColor;
            this.strikethroughOpacity = !isNullOrUndefined(this.pdfViewer.strikethroughSettings.opacity) ?
                this.pdfViewer.strikethroughSettings.opacity : this.strikethroughOpacity;
        }
        if (textMarkUpSettings === 'squigglySettings') {
            this.squigglyColor = this.pdfViewer.squigglySettings.color ? this.pdfViewer.squigglySettings.color : this.squigglyColor;
            this.squigglyOpacity = !isNullOrUndefined(this.pdfViewer.squigglySettings.opacity) ?
                this.pdfViewer.squigglySettings.opacity : this.squigglyOpacity;
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public clear(): void {
        if (this.dropDivAnnotationLeft) {
            this.dropDivAnnotationLeft.addEventListener('mousedown', this.maintainSelection);
            this.dropDivAnnotationLeft.addEventListener('mousemove', this.annotationLeftMove);
            this.dropDivAnnotationLeft.addEventListener('mouseup', this.selectionEnd);
        }
        if (this.dropDivAnnotationRight) {
            this.dropDivAnnotationRight.addEventListener('mousedown', this.maintainSelection);
            this.dropDivAnnotationRight.addEventListener('mousemove', this.annotationRightMove);
            this.dropDivAnnotationRight.addEventListener('mouseup', this.selectionEnd);
        }
        this.selectTextMarkupCurrentPage = null;
        this.currentTextMarkupAnnotation = null;
        this.annotationClickPosition = null;
        this.isTextMarkupAnnotationMode = null;
        this.currentTextMarkupAddMode = null;
        this.highlightColor = null;
        this.underlineColor = null;
        this.strikethroughColor = null;
        this.highlightOpacity = null;
        this.underlineOpacity = null;
        this.annotationAddMode = null;
        this.strikethroughOpacity = null;
        this.isAddAnnotationProgramatically = null;
        this.currentAnnotationIndex = null;
        this.isAnnotationSelect = null;
        this.dropDivAnnotationLeft = null;
        this.dropDivAnnotationRight = null;
        this.dropElementLeft = null;
        this.dropElementRight = null;
        this.isDropletClicked = null;
        this.isRightDropletClicked = null;
        this.isLeftDropletClicked = null;
        this.isSelectionMaintained = null;
        this.isExtended = null;
        this.isNewAnnotation = null;
        this.selectedTextMarkup = null;
        this.multiPageCollection = null;
        this.triggerAddEvent = null;
        this.isSelectedAnnotation = null;
        this.strikeoutDifference = null;
        this.underlineDifference = null;
    }

    /**
     * Get vertex points properties
     *
     * @param {IAnnotationPoint[]} points - It describes about the points
     * @private
     * @returns {ITextMarkupBoundData[]} - the offset points
     */
    private getOffsetPoints(points: IAnnotationPoint[]): ITextMarkupBoundData[] {
        const offsetPoints: ITextMarkupBoundData[] = [];
        //Converting points model into vertex property
        for (let j: number = 0; j < points.length; j++) {
            offsetPoints[parseInt(j.toString(), 10)] = {X: points[parseInt(j.toString(), 10)].x,
                Y: points[parseInt(j.toString(), 10)].y, Width: points[parseInt(j.toString(), 10)].width,
                Height: points[parseInt(j.toString(), 10)].height, Left: points[parseInt(j.toString(), 10)].x,
                Top: points[parseInt(j.toString(), 10)].y};
        }
        return offsetPoints;
    }

    /**
     * This method used to add annotations with using program.
     *
     * @param {AnnotationType} annotationType - It describes the annotation type
     * @param {ITextMarkupAddSettings} annotationObject - It describes type of annotation object
     * @returns {object} - object
     * @private
     */
    public updateAddAnnotationDetails(annotationType: AnnotationType, annotationObject: ITextMarkupAddSettings): Object
    {
        //Creating new object if annotationObject is null
        if (!annotationObject)
        {
            annotationObject = {pageNumber: 0};
        }
        //Initialize the annotation settings
        let annotSelectorSettings: AnnotationSelectorSettingsModel = null;
        let annotallowedInteractions: AllowedInteraction[] = null;
        let textMarkupAnnotationType: string = '';
        let annotSettings: AnnotationSettingsModel = null;
        let color: string = '';
        let bounds : ITextMarkupBoundData[] = [];
        //Creating the CurrentDate and Annotation name
        const currentDateString: string = this.pdfViewer.annotation.stickyNotesAnnotationModule.getDateAndTime();
        const annotationName: string = this.pdfViewer.annotation.createGUID();
        if (annotationType === 'Highlight')
        {
            //Creating annotation settings
            annotSelectorSettings = this.pdfViewer.highlightSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotSelectorSettings);
            annotSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.highlightSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('textMarkup', annotationType);
            annotallowedInteractions = this.pdfViewer.highlightSettings.allowedInteractions ?
                this.pdfViewer.highlightSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            textMarkupAnnotationType = 'Highlight';
            color = annotationObject.color ? annotationObject.color : '#FFDF56';
        }
        else if (annotationType === 'Underline')
        {
            //Creating annotation settings
            annotSelectorSettings = this.pdfViewer.underlineSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotSelectorSettings);
            annotSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.underlineSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('textMarkup', annotationType);
            annotallowedInteractions = this.pdfViewer.underlineSettings.allowedInteractions ?
                this.pdfViewer.underlineSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            textMarkupAnnotationType = 'Underline';
            color = annotationObject.color ? annotationObject.color : '#00ff00';
        }
        else if (annotationType === 'Strikethrough')
        {
            //Creating annotation settings
            annotSelectorSettings = this.pdfViewer.strikethroughSettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotSelectorSettings);
            annotSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.strikethroughSettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('textMarkup', annotationType);
            annotallowedInteractions = this.pdfViewer.strikethroughSettings.allowedInteractions ?
                this.pdfViewer.strikethroughSettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            textMarkupAnnotationType = 'Strikethrough';
            color = annotationObject.color ? annotationObject.color : '#ff0000';
        }
        else if (annotationType === 'Squiggly')
        {
            //Creating annotation settings
            annotSelectorSettings = this.pdfViewer.squigglySettings.annotationSelectorSettings;
            this.pdfViewerBase.updateSelectorSettings(annotSelectorSettings);
            annotSettings = this.pdfViewer.annotationModule.updateSettings(this.pdfViewer.squigglySettings);
            annotationObject.author = annotationObject.author ? annotationObject.author : this.pdfViewer.annotationModule.updateAnnotationAuthor('textMarkup', annotationType);
            annotallowedInteractions = this.pdfViewer.squigglySettings.allowedInteractions ?
                this.pdfViewer.squigglySettings.allowedInteractions : this.pdfViewer.annotationSettings.allowedInteractions;
            textMarkupAnnotationType = 'Squiggly';
            color = annotationObject.color ? annotationObject.color : '#ff0000';
        }
        annotSettings.isLock = annotationObject.isLock ? annotationObject.isLock : annotSettings.isLock;
        //Creating the offset points
        if (annotationObject.bounds)
        {
            bounds = this.getOffsetPoints(annotationObject.bounds);
        }
        else
        {bounds = [{X: 1, Y: 1, Width: 100, Height: 14, Left: 1, Top: 1, Location: {X: 1, Y: 1},
            Size: {Height: 14, IsEmpty: false, Width: 100}}]; }
        //Creating Annotation objects with it's proper properties
        const textMarkupAnnotation: IImportedTextMarkupPayload[] = [];
        const textmarkup: IImportedTextMarkupPayload = {
            AllowedInteractions: annotationObject.allowedInteractions ? annotationObject.allowedInteractions : annotallowedInteractions,
            AnnotName: annotationName,
            AnnotNameCollection: null,
            AnnotType: 'textMarkup',
            AnnotationSelectorSettings: annotationObject.annotationSelectorSettings ?
                annotationObject.annotationSelectorSettings : annotSelectorSettings,
            AnnotationSettings: annotSettings,
            Author: annotationObject.author ? annotationObject.author : 'Guest',
            Bounds: bounds,
            Color: annotationObject.color ? annotationObject.color : color,
            Comments: null,
            CreatedDate: currentDateString,
            CustomData: annotationObject.customData ? annotationObject.customData : null,
            ExistingCustomData: null,
            EnableMultiPageAnnotation : annotationObject.enableMultiPageAnnotation ? annotationObject.enableMultiPageAnnotation : false,
            EnableTextMarkupResizer : annotationObject.enableTextMarkupResizer ? annotationObject.enableTextMarkupResizer : false,
            IsCommentLock: false,
            IsMultiSelect: false,
            IsLocked : annotationObject.isLock ? annotationObject.isLock : false,
            IsLock: annotationObject.isLock ? annotationObject.isLock : false,
            IsPrint: !isNullOrUndefined(annotationObject.isPrint) ? annotationObject.isPrint : true,
            ModifiedDate: '',
            Note: '',
            Opacity: !isNullOrUndefined(annotationObject.opacity) ? annotationObject.opacity : 1,
            Rect: {},
            State: '',
            StateModel: '',
            Status: AnnotationStatus.NewlyAdded,
            Subject: annotationObject.subject ? annotationObject.subject : textMarkupAnnotationType,
            TextMarkupAnnotationType: textMarkupAnnotationType
        };
        //Adding the annotation object to an array and return it
        textMarkupAnnotation[0] = textmarkup;
        return {textMarkupAnnotation};
    }

    /**
     * @param {any[]} bounds - It describes about the bounds
     * @param {number} rotation - It describes about the rotation
     * @param {string} textContent - It describes about the textContent
     * @deprecated - This API is obsolete. Use `getFormattedSquigglyBounds` instead.
     * @returns {any[]} - any[]
     */
    public formatSquigglyBounds(bounds: any[], rotation: number, textContent: string): any[] {
        const squigglyBounds: ITextMarkupBoundData[] = [];
        let gapFactor: number = 0;
        const calculateGapFactor: (size: number) => number = (size: number): number => {
            if (size <= 0) {
                return size;
            }
            return (2.1 / Math.abs(size) + 0.035);
        };
        //Skipping calculation for arabic
        const arabicRegex: RegExp = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
        if (this.pdfViewerBase.clientSideRendering && arabicRegex.test(textContent)) {
            return bounds;
        }
        //Formatting squiggly bounds for server mode rotations 90, 180 and 270
        if (!this.pdfViewerBase.clientSideRendering && (rotation === 90 || rotation === 180 || rotation === 270)) {
            for (let i: number = 0; i < bounds.length; i++) {
                gapFactor = rotation === 180 ? calculateGapFactor(bounds[i as number].height)
                    : calculateGapFactor(bounds[i as number].width);
                if (rotation === 90) {
                    bounds[i as number].left -= bounds[i as number].width * gapFactor;
                    bounds[i as number].width += bounds[i as number].width * gapFactor;
                } else if (rotation === 180) {
                    bounds[i as number].top  -= bounds[i as number].height * gapFactor;
                    bounds[i as number].height += bounds[i as number].height * gapFactor;
                } else if (rotation === 270) {
                    bounds[i as number].width += bounds[i as number].width * gapFactor;
                }
            }
            return bounds;
        }
        //Formatting initial bound values for all standalone rotations
        gapFactor = (rotation === 0 || rotation === 180) ? calculateGapFactor(bounds[0].height) : calculateGapFactor(bounds[0].width);
        if (rotation === 0) {
            bounds[0].height  += bounds[0].height * gapFactor;
        } else if (rotation === 90) {
            bounds[0].left -= bounds[0].width * gapFactor;
            bounds[0].width += bounds[0].width * gapFactor;
        } else if (rotation === 180) {
            bounds[0].top  -= bounds[0].height * gapFactor;
            bounds[0].height += bounds[0].height * gapFactor;
        } else if (rotation === 270) {
            bounds[0].width += bounds[0].width * gapFactor;
        }

        squigglyBounds.push(bounds[0]);
        for (let i: number = 1; i < bounds.length; i++) {
            const previousSelectionRect: ITextMarkupBoundData = squigglyBounds[squigglyBounds.length - 1];
            const currentSelectionRect: ITextMarkupBoundData = bounds[i as number];
            const minSpace: number = 30;
            let spacing: number = 0;
            gapFactor = (rotation === 0 || rotation === 180) ? calculateGapFactor(currentSelectionRect.height)
                : calculateGapFactor(currentSelectionRect.width);
            if (!this.pdfViewerBase.clientSideRendering) {
                previousSelectionRect.rotation = rotation;
                currentSelectionRect.rotation = rotation;
            }
            if ((previousSelectionRect.rotation === 0 || previousSelectionRect.rotation === 180) &&
                (previousSelectionRect.rotation === currentSelectionRect.rotation)) {
                if (previousSelectionRect.rotation === 0) {
                    currentSelectionRect.height += currentSelectionRect.height * gapFactor;
                    spacing = Math.abs(currentSelectionRect.left - (previousSelectionRect.left + previousSelectionRect.width));
                    if ((spacing > minSpace) || currentSelectionRect.top !== previousSelectionRect.top) {
                        squigglyBounds.push(currentSelectionRect);
                    }
                    else if ((spacing < minSpace) && previousSelectionRect.top === currentSelectionRect.top) {
                        previousSelectionRect.width += currentSelectionRect.width;
                    }
                }
                else if (previousSelectionRect.rotation === 180) {
                    currentSelectionRect.top -= currentSelectionRect.height * gapFactor;
                    currentSelectionRect.height += currentSelectionRect.height * gapFactor;
                    if (previousSelectionRect.top === currentSelectionRect.top) {
                        previousSelectionRect.width += currentSelectionRect.width;
                        if (previousSelectionRect.left > currentSelectionRect.left) {
                            previousSelectionRect.left = currentSelectionRect.left;
                        }
                    }
                    else {
                        squigglyBounds.push(currentSelectionRect);
                    }
                }
            } else if ((previousSelectionRect.rotation === 90 || previousSelectionRect.rotation === 270) &&
                (previousSelectionRect.rotation === currentSelectionRect.rotation)) {
                if (previousSelectionRect.rotation === 90) {
                    currentSelectionRect.left -= currentSelectionRect.width * gapFactor;
                    currentSelectionRect.width += currentSelectionRect.width * gapFactor;
                    spacing = Math.abs(currentSelectionRect.top - (previousSelectionRect.top + previousSelectionRect.height));
                    if ((spacing > minSpace) || (currentSelectionRect.left !== previousSelectionRect.left)) {
                        squigglyBounds.push(currentSelectionRect);
                    }
                    else if ((spacing < minSpace) && (previousSelectionRect.left === currentSelectionRect.left)) {
                        previousSelectionRect.height += currentSelectionRect.height;
                    }
                }
                else if (previousSelectionRect.rotation === 270) {
                    currentSelectionRect.width += currentSelectionRect.width * gapFactor;
                    if (previousSelectionRect.left === currentSelectionRect.left) {
                        previousSelectionRect.height += currentSelectionRect.height;
                        if (previousSelectionRect.top > currentSelectionRect.top) {
                            previousSelectionRect.top = currentSelectionRect.top;
                        }
                    }
                    else {
                        squigglyBounds.push(currentSelectionRect);
                    }
                }
            }
        }
        return squigglyBounds;
    }


    /**
     * Formats the squiggly annotation bounds based on the page rotation and text content.
     *
     * @param {PdfTextMarkupBound[]} bounds - Collection of text markup bounds to be formatted.
     * @param {number} rotation - Page rotation angle applied to the annotation.
     * @param {string} textContent - Text associated with the squiggly annotation.
     * @returns {PdfTextMarkupBound[]} Returns the formatted squiggly annotation bounds.
     */
    public getFormattedSquigglyBounds(bounds: PdfTextMarkupBound[], rotation: number, textContent: string): PdfTextMarkupBound[] {
        const squigglyBounds: ITextMarkupBoundData[] = [];
        let gapFactor: number = 0;
        const calculateGapFactor: (size: number) => number = (size: number): number => {
            if (size <= 0) {
                return size;
            }
            return (2.1 / Math.abs(size) + 0.035);
        };
        //Skipping calculation for arabic
        const arabicRegex: RegExp = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
        if (this.pdfViewerBase.clientSideRendering && arabicRegex.test(textContent)) {
            return bounds;
        }
        //Formatting squiggly bounds for server mode rotations 90, 180 and 270
        if (!this.pdfViewerBase.clientSideRendering && (rotation === 90 || rotation === 180 || rotation === 270)) {
            for (let i: number = 0; i < bounds.length; i++) {
                gapFactor = rotation === 180 ? calculateGapFactor(bounds[i as number].height)
                    : calculateGapFactor(bounds[i as number].width);
                if (rotation === 90) {
                    bounds[i as number].left -= bounds[i as number].width * gapFactor;
                    bounds[i as number].width += bounds[i as number].width * gapFactor;
                } else if (rotation === 180) {
                    bounds[i as number].top  -= bounds[i as number].height * gapFactor;
                    bounds[i as number].height += bounds[i as number].height * gapFactor;
                } else if (rotation === 270) {
                    bounds[i as number].width += bounds[i as number].width * gapFactor;
                }
            }
            return bounds;
        }
        //Formatting initial bound values for all standalone rotations
        gapFactor = (rotation === 0 || rotation === 180) ? calculateGapFactor(bounds[0].height) : calculateGapFactor(bounds[0].width);
        if (rotation === 0) {
            bounds[0].height  += bounds[0].height * gapFactor;
        } else if (rotation === 90) {
            bounds[0].left -= bounds[0].width * gapFactor;
            bounds[0].width += bounds[0].width * gapFactor;
        } else if (rotation === 180) {
            bounds[0].top  -= bounds[0].height * gapFactor;
            bounds[0].height += bounds[0].height * gapFactor;
        } else if (rotation === 270) {
            bounds[0].width += bounds[0].width * gapFactor;
        }

        squigglyBounds.push(bounds[0]);
        for (let i: number = 1; i < bounds.length; i++) {
            const previousSelectionRect: ITextMarkupBoundData = squigglyBounds[squigglyBounds.length - 1];
            const currentSelectionRect: ITextMarkupBoundData = bounds[i as number];
            const minSpace: number = 30;
            let spacing: number = 0;
            gapFactor = (rotation === 0 || rotation === 180) ? calculateGapFactor(currentSelectionRect.height)
                : calculateGapFactor(currentSelectionRect.width);
            if (!this.pdfViewerBase.clientSideRendering) {
                previousSelectionRect.rotation = rotation;
                currentSelectionRect.rotation = rotation;
            }
            if ((previousSelectionRect.rotation === 0 || previousSelectionRect.rotation === 180) &&
                (previousSelectionRect.rotation === currentSelectionRect.rotation)) {
                if (previousSelectionRect.rotation === 0) {
                    currentSelectionRect.height += currentSelectionRect.height * gapFactor;
                    spacing = Math.abs(currentSelectionRect.left - (previousSelectionRect.left + previousSelectionRect.width));
                    if ((spacing > minSpace) || currentSelectionRect.top !== previousSelectionRect.top) {
                        squigglyBounds.push(currentSelectionRect);
                    }
                    else if ((spacing < minSpace) && previousSelectionRect.top === currentSelectionRect.top) {
                        previousSelectionRect.width += currentSelectionRect.width;
                    }
                }
                else if (previousSelectionRect.rotation === 180) {
                    currentSelectionRect.top -= currentSelectionRect.height * gapFactor;
                    currentSelectionRect.height += currentSelectionRect.height * gapFactor;
                    if (previousSelectionRect.top === currentSelectionRect.top) {
                        previousSelectionRect.width += currentSelectionRect.width;
                        if (previousSelectionRect.left > currentSelectionRect.left) {
                            previousSelectionRect.left = currentSelectionRect.left;
                        }
                    }
                    else {
                        squigglyBounds.push(currentSelectionRect);
                    }
                }
            } else if ((previousSelectionRect.rotation === 90 || previousSelectionRect.rotation === 270) &&
                (previousSelectionRect.rotation === currentSelectionRect.rotation)) {
                if (previousSelectionRect.rotation === 90) {
                    currentSelectionRect.left -= currentSelectionRect.width * gapFactor;
                    currentSelectionRect.width += currentSelectionRect.width * gapFactor;
                    spacing = Math.abs(currentSelectionRect.top - (previousSelectionRect.top + previousSelectionRect.height));
                    if ((spacing > minSpace) || (currentSelectionRect.left !== previousSelectionRect.left)) {
                        squigglyBounds.push(currentSelectionRect);
                    }
                    else if ((spacing < minSpace) && (previousSelectionRect.left === currentSelectionRect.left)) {
                        previousSelectionRect.height += currentSelectionRect.height;
                    }
                }
                else if (previousSelectionRect.rotation === 270) {
                    currentSelectionRect.width += currentSelectionRect.width * gapFactor;
                    if (previousSelectionRect.left === currentSelectionRect.left) {
                        previousSelectionRect.height += currentSelectionRect.height;
                        if (previousSelectionRect.top > currentSelectionRect.top) {
                            previousSelectionRect.top = currentSelectionRect.top;
                        }
                    }
                    else {
                        squigglyBounds.push(currentSelectionRect);
                    }
                }
            }
        }
        return squigglyBounds;
    }
    /**
     * @private
     * @param {IAnnotationItem} annotation - It describes about the textmarkup annotation
     * @returns {void}
     */
    public stringifyTextMarkUpAnnotation(annotation: IAnnotationItem): void {
        const textMarkupAnnotation: ITextMarkupAnnotation = annotation as ITextMarkupAnnotation;
        if (this.isChineseLanguage(textMarkupAnnotation.textMarkupContent)) {
            if (textMarkupAnnotation.bounds.length > 0) {
                const heightDifference: number = textMarkupAnnotation.textMarkupAnnotationType === 'Strikethrough' ? this.strikeoutDifference : textMarkupAnnotation.textMarkupAnnotationType === 'Underline' ? this.underlineDifference : 0;
                textMarkupAnnotation.bounds.forEach((bound: ITextMarkupBoundData) => {
                    bound.height = bound.height ? bound.height : bound.Height;
                    if (bound.height > 0) {
                        // Update height value
                        bound.height += heightDifference;
                    }
                });
            }
        }
        const serializedAnnotation: ISerializedTextMarkupAnnotation =
            textMarkupAnnotation;
        serializedAnnotation.bounds = JSON.stringify(this.getBoundsForSave(textMarkupAnnotation.bounds,
                                                                           textMarkupAnnotation.pageNumber));
        const colorString: string = textMarkupAnnotation.color;
        serializedAnnotation.color = JSON.stringify(this.getRgbCode(colorString));
        serializedAnnotation.rect = JSON.stringify(textMarkupAnnotation.rect);
    }
}
