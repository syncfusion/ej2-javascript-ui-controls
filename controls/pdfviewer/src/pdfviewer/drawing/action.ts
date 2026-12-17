import { Container, transformPointByMatrix, PointModel, Rect, contains, IElement, DrawingElement , Point, Matrix, identityMatrix, rotateMatrix} from './../ej2-drawings/index';
import { PdfViewerBase, PdfViewer } from '../index';
import { PdfAnnotationBaseModel, PdfBoundsModel } from './pdf-annotation-model';
import { ZOrderPageTable } from './pdf-annotation';
import { isPointOverConnector } from './connector-util';
import { LineTool, NodeDrawingTool, StampTool } from './tools';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { IAnnotationHitIdentityContract } from '../annotation/annotation-contracts';
/**
 * @private
 * @param {MouseEvent | TouchEvent} event - Specified the annotaion event.
 * @param {PdfViewerBase} pdfBase - Specified the pdfviewer base element.
 * @param {PdfViewer} pdfViewer - Specified the pdfviewer element.
 * @param {boolean} isOverlapped - Specified the overlapped element or not.
 * @returns {IElement | IElement[]} - Returns the active element. Resolves to `IElement` when `isOverlapped`
 *          is falsy and to `IElement[]` when it is truthy. The `any` return type is retained
 *          deliberately: the runtime values are `PdfAnnotationBaseModel[]`, and the only
 *          consumer that requests the array form (src/pdfviewer/drawing/tools.ts:537) assigns
 *          it to `IAnnotationItem[]`, which `PdfAnnotationBaseModel[]` does not satisfy because
 *          `IAnnotationItem.shapeAnnotationType` is required while the model declares it optional.
 *          Narrowing this return type surfaces that pre-existing consumer mismatch as a
 *          compile error in a file outside the scope of this change.
 */
export function findActiveElement(event: MouseEvent | TouchEvent, pdfBase: PdfViewerBase, pdfViewer: PdfViewer,
                                  isOverlapped?: boolean): IElement | IElement[] {
    if (pdfViewer && pdfBase.activeElements.activePageID > -1) {
        const objects: IElement[] = findObjectsUnderMouse(pdfBase, pdfViewer, event as MouseEvent);
        const object: IElement = findObjectUnderMouse(objects, event, pdfBase, pdfViewer);
        if (isOverlapped) {
            return objects;
        }
        return object;
    }
    return undefined;
}

/**
 * @private
 * @param {PdfViewerBase} pdfBase - Specified the pdfviewer base element.
 * @param {PdfViewer} pdfViewer - Specified the pdfviewer element.
 * @param {MouseEvent} event - Specified the annotaion event.
 * @returns {IElement[]} - Returns the annotaion elements.
 */
export function findObjectsUnderMouse(
    pdfBase: PdfViewerBase, pdfViewer: PdfViewer, event: MouseEvent): IElement[] {
    let pt: PointModel = pdfBase.currentPosition || { x: event.offsetX, y: event.offsetY };
    pt = { x: pt.x / pdfBase.getZoomFactor(), y: pt.y / pdfBase.getZoomFactor() };
    const pageTable: ZOrderPageTable = pdfViewer.getPageTable(pdfBase.activeElements.activePageID);
    const objArray: Object[] = findObjects(pt, pageTable.objects, pdfViewer.touchPadding, pdfViewer);
    return objArray as IElement[];
}

/**
 * @private
 * @param {PdfAnnotationBaseModel[]} objects - Specified the annotaion object model.
 * @param {MouseEvent | TouchEvent} event - Specified the annotaion event.
 * @param {PdfViewerBase} pdfBase - Specified the pdfviewer base element.
 * @param {PdfViewer} pdfViewer - Specified the pdfviewer element.
 * @returns {IElement} - Returns the annotaion element.
 */
export function findObjectUnderMouse(
    objects: (PdfAnnotationBaseModel)[], event: MouseEvent | TouchEvent, pdfBase: PdfViewerBase, pdfViewer: PdfViewer
): IElement {
    let actualTarget: PdfAnnotationBaseModel = null;
    let touchArg: TouchEvent;
    let offsetX: number;
    let offsetY: number;
    if (event && event.type && event.type.indexOf('touch') !== -1) {
        touchArg = <TouchEvent & PointerEvent>event;
        if (pdfViewer.annotation) {
            const pageDiv: HTMLElement = pdfBase.getElement('_pageDiv_' + pdfViewer.annotation.getEventPageNumber(event));
            if (pageDiv) {
                const pageCurrentRect: DOMRect =
                    pageDiv.getBoundingClientRect() as DOMRect;

                offsetX = touchArg.changedTouches[0].clientX - pageCurrentRect.left;
                offsetY = touchArg.changedTouches[0].clientY - pageCurrentRect.top;
            }
        }

    } else if (event && event.target &&  (event as MouseEvent & { path?: HTMLElement[] }).path && (event.target as HTMLElement).parentElement && (event.target as HTMLElement).parentElement.classList.contains('foreign-object')) {
        const eventPath: HTMLElement[] = (event as MouseEvent & { path?: HTMLElement[] }).path as HTMLElement[];
        const targetParentRect: DOMRect = eventPath[4].getBoundingClientRect() as DOMRect;
        offsetX = (event as PointerEvent).clientX - targetParentRect.left;
        offsetY = (event as PointerEvent).clientY - targetParentRect.top;
    } else if (event.target && (event.target as HTMLElement).parentElement && (event.target as HTMLElement).parentElement.classList.contains('foreign-object')) {
        const offsetParentElement: HTMLElement =
            ((event.target as HTMLElement).offsetParent as HTMLElement).offsetParent as HTMLElement;
        const targetParentRect: DOMRect = offsetParentElement.offsetParent.getBoundingClientRect() as DOMRect;
        offsetX = (event as PointerEvent).clientX - targetParentRect.left;
        offsetY = (event as PointerEvent).clientY - targetParentRect.top;
    }
    else if (event.target && (event.target as HTMLElement).parentElement && (event.target as HTMLElement).parentElement.parentElement && (event.target as HTMLElement).parentElement.parentElement.classList.contains('foreign-object')) {
        let targetParentRect: DOMRect;
        const targetElement: HTMLElement = event.target as HTMLElement;
        const offsetParentLevel1: HTMLElement = targetElement.offsetParent as HTMLElement;
        const offsetParentLevel2: HTMLElement = offsetParentLevel1 ?
            offsetParentLevel1.offsetParent as HTMLElement : undefined;
        const offsetParentLevel3: HTMLElement = offsetParentLevel2 ?
            offsetParentLevel2.offsetParent as HTMLElement : undefined;
        const offsetParentLevel4: HTMLElement = offsetParentLevel3 ?
            offsetParentLevel3.offsetParent as HTMLElement : undefined;
        if (offsetParentLevel1 && offsetParentLevel2 && offsetParentLevel3 && offsetParentLevel4) {
            targetParentRect = offsetParentLevel4.getBoundingClientRect() as DOMRect;
            offsetX = (event as MouseEvent).clientX - targetParentRect.left;
            offsetY = (event as MouseEvent).clientY - targetParentRect.top;
        }
        else if (targetElement.parentElement.offsetParent &&
            ((targetElement.parentElement.offsetParent as HTMLElement).offsetParent)) {
            targetParentRect = ((targetElement.parentElement.offsetParent as HTMLElement)
                .offsetParent as HTMLElement).getBoundingClientRect() as DOMRect;
            offsetX = (event as MouseEvent).clientX - targetParentRect.left;
            offsetY = (event as MouseEvent).clientY - targetParentRect.top;
        }
    }
    else {
        const touchPosition: PointModel = (event as TouchEvent & { position?: PointModel }).position;
        offsetX = !isNaN((event as MouseEvent).offsetX) ? (event as MouseEvent).offsetX :
            (touchPosition ? touchPosition.x : 0);
        offsetY = !isNaN((event as MouseEvent).offsetY) ? (event as MouseEvent).offsetY :
            (touchPosition ? touchPosition.y : 0);
        if ((offsetX < 0 || offsetY < 0) && event.target && (event.target as HTMLElement).parentElement) {
            const currentTarget: HTMLElement = (event.target as HTMLElement).parentElement;
            if (currentTarget) {
                const targetParentRect: DOMRect = currentTarget.getBoundingClientRect() as DOMRect;
                offsetX = (event as PointerEvent).clientX - targetParentRect.left;
                offsetY = (event as PointerEvent).clientY - targetParentRect.top;
            }
        }
    }
    //EJ2-63562 - Reduced the offset selector by half to improve selection of fields in mobile devices
    const offsetForSelector: number = pdfViewer.touchPadding / 2;
    const boundsDiff: number = 0;
    for (let i: number = 0; i < objects.length; i++) {
        if (!(objects[parseInt(i.toString(), 10)].shapeAnnotationType === 'Distance' || objects[parseInt(i.toString(), 10)].shapeAnnotationType === 'Line' || objects[parseInt(i.toString(), 10)].shapeAnnotationType === 'LineWidthArrowHead' || pdfBase.tool instanceof LineTool)) {
            if (objects[parseInt(i.toString(), 10)].shapeAnnotationType === 'FreeText' && objects[parseInt(i.toString(), 10)].calloutLinesWrapper) {
                actualTarget = findAnnotationUnderMouse(objects, pdfBase, pdfViewer, i, boundsDiff, offsetForSelector,
                                                        objects[parseInt(i.toString(), 10)].calloutLinesWrapper, offsetX, offsetY,
                                                        actualTarget);
            }
            else {
                actualTarget = findAnnotationUnderMouse(objects, pdfBase, pdfViewer, i, boundsDiff, offsetForSelector,
                                                        objects[parseInt(i.toString(), 10)].wrapper, offsetX, offsetY, actualTarget);
            }
            if (!actualTarget && objects[parseInt(i.toString(), 10)].shapeAnnotationType === 'FreeText' && objects[parseInt(i.toString(), 10)].calloutLinesWrapper) {
                actualTarget = findAnnotationUnderMouse(objects, pdfBase, pdfViewer, i, boundsDiff, offsetForSelector,
                                                        objects[parseInt(i.toString(), 10)].wrapper, offsetX, offsetY, actualTarget);
            }
        } else {
            const pt: PointModel = { x: offsetX / pdfBase.getZoomFactor(), y: offsetY / pdfBase.getZoomFactor() };
            const obj: DrawingElement = findElementUnderMouse(objects[parseInt(i.toString(), 10)] as IElement, pt, offsetForSelector);
            let isOver: boolean = isPointOverConnector(objects[parseInt(i.toString(), 10)], pt);
            if (obj && !isOver) {
                const newpoint: PointModel = CalculateLeaderPoints(objects[parseInt(i.toString(), 10)], obj);
                if (newpoint) {
                    const rect: Rect = Rect.toBounds([newpoint, newpoint]);
                    rect.Inflate(10);
                    if (rect.containsPoint(pt)) {
                        isOver = true;
                    }
                }
            }
            if (obj && isOver) {
                actualTarget = objects[parseInt(i.toString(), 10)];
            }
        }
    }
    return actualTarget as IElement;
}
/**
 * @private
 * @param {PdfAnnotationBaseModel[]} objects - Specified the annotaion object model.
 * @param {PdfViewerBase} pdfBase - Specified the pdfviewer base element.
 * @param {PdfViewer} pdfViewer - Specified the pdfviewer element.
 * @param {number} i - Specified the annotaion index.
 * @param {number} boundsDiff - Specified the bounds difference value.
 * @param {number} offsetForSelector - Specified the offset for selector value.
 * @param {Container} wrapper - Specified the annotaion wrapper container.
 * @param {number} offsetX - Specified the annotaion X offset.
 * @param {number} offsetY - Specified the annotaion Y offset.
 * @param {PdfAnnotationBaseModel} targetValue - Specified the target annotation value.
 * @returns {IElement} - Returns the annotaion element.
 */
export function findAnnotationUnderMouse(
    objects: (PdfAnnotationBaseModel)[], pdfBase: PdfViewerBase, pdfViewer: PdfViewer, i: number,
    boundsDiff: number, offsetForSelector: number, wrapper: Container, offsetX: number, offsetY: number, targetValue: PdfAnnotationBaseModel
): IElement {
    let actualTarget: PdfAnnotationBaseModel = targetValue;
    let bounds: PdfBoundsModel = wrapper.bounds;
    let target: boolean;
    const object: Container = wrapper;
    if (objects[parseInt(i.toString(), 10)].shapeAnnotationType === 'Polygon' &&
        objects[parseInt(i.toString(), 10)].enableShapeLabel) {
        for (let x: number = 0; x < object.children.length; x++) {
            target = object.children[parseInt(x.toString(), 10)].
                bounds.containsPoint(pdfBase.currentPosition, pdfViewer.touchPadding);
            if (target) {
                bounds = object.children[parseInt(x.toString(), 10)].bounds;
                break;
            }
        }
    }
    let rotationValue: number = 0;
    if (objects[parseInt(i.toString(), 10)].shapeAnnotationType === 'Stamp' || objects[parseInt(i.toString(), 10)].shapeAnnotationType === 'Image') {
        rotationValue = 25;
    }
    if ((((bounds.x - offsetForSelector) * pdfBase.getZoomFactor()) < offsetX) &&
        (((bounds.x + bounds.width + offsetForSelector) * pdfBase.getZoomFactor()) > offsetX) &&
        (((bounds.y - offsetForSelector - rotationValue) * pdfBase.getZoomFactor()) < offsetY) &&
        (((bounds.y + bounds.height + offsetForSelector) * pdfBase.getZoomFactor()) > offsetY) ||
        ((((bounds.x - offsetForSelector) * pdfBase.getZoomFactor()) < pdfBase.currentPosition.x) &&
            (((bounds.x + bounds.width + offsetForSelector) * pdfBase.getZoomFactor()) > pdfBase.currentPosition.x) &&
            (((bounds.y - offsetForSelector - rotationValue) * pdfBase.getZoomFactor()) < pdfBase.currentPosition.y) &&
            (((bounds.y + bounds.height + offsetForSelector) * pdfBase.getZoomFactor()) > pdfBase.currentPosition.y))) {
        if (pdfBase.tool instanceof NodeDrawingTool || pdfBase.tool instanceof StampTool) {
            actualTarget = objects[parseInt(i.toString(), 10)];
        } else {
            if (!boundsDiff) {
                actualTarget = objects[parseInt(i.toString(), 10)];
                boundsDiff = (offsetX - ((bounds.x - offsetForSelector) * pdfBase.getZoomFactor())) +
                    (((bounds.x + bounds.width + offsetForSelector) * pdfBase.getZoomFactor()) - offsetX) +
                    (offsetY - ((bounds.y - offsetForSelector - rotationValue) * pdfBase.getZoomFactor())) +
                    (((bounds.y + bounds.height + offsetForSelector) * pdfBase.getZoomFactor()) - offsetY);
            } else {
                const objectBounds: number = (offsetX - ((bounds.x - offsetForSelector) * pdfBase.getZoomFactor())) +
                    (((bounds.x + bounds.width + offsetForSelector) * pdfBase.getZoomFactor()) - offsetX) +
                    (offsetY - ((bounds.y - offsetForSelector - rotationValue) * pdfBase.getZoomFactor())) +
                    (((bounds.y + bounds.height + offsetForSelector) * pdfBase.getZoomFactor()) - offsetY);
                if (boundsDiff > objectBounds) {
                    actualTarget = objects[parseInt(i.toString(), 10)];
                    boundsDiff = objectBounds;
                } else if (boundsDiff === objectBounds) {
                    actualTarget = objects[parseInt(i.toString(), 10)];
                    boundsDiff = objectBounds;
                } else if ((objects[parseInt(i.toString(), 10)].shapeAnnotationType === 'Image') || (objects[parseInt(i.toString(), 10)].shapeAnnotationType === 'Stamp')) {
                    actualTarget = objects[parseInt(i.toString(), 10)];
                }
            }
        }
    }
    return actualTarget as IElement;
}
/**
 * @private
 * @param {PdfAnnotationBaseModel} selector - Specified the annotaion selctor.
 * @param {DrawingElement} currentobject - Specified the current annotaion object.
 * @returns {PointModel} - Returns the leader points.
 */
export function CalculateLeaderPoints(selector: PdfAnnotationBaseModel, currentobject: DrawingElement): PointModel {
    const leaderCount: number = 0;
    const sourcePoint: PointModel = selector.sourcePoint;
    const targetPoint: PointModel = selector.targetPoint;
    if (selector.shapeAnnotationType === 'Distance') {
        const segment: DrawingElement = currentobject;
        let newPoint1: PointModel;
        const angle: number = Point.findAngle(selector.sourcePoint, selector.targetPoint);
        if (segment.id.indexOf('leader') > -1) {
            let center: PointModel = selector.wrapper.children[0].bounds.center;
            if (leaderCount === 0 && segment.id.indexOf('leader1') > -1) {
                newPoint1 = { x: selector.sourcePoint.x, y: selector.sourcePoint.y - selector.leaderHeight };
                center = sourcePoint;
            } else {
                newPoint1 = { x: selector.targetPoint.x, y: selector.targetPoint.y - selector.leaderHeight };
                center = targetPoint;

            }
            const matrix: Matrix = identityMatrix();
            rotateMatrix(matrix, angle, center.x, center.y);
            const rotatedPoint: PointModel = transformPointByMatrix(matrix, { x: newPoint1.x, y: newPoint1.y });
            return rotatedPoint;
        }
    }
    return undefined;
}
/**
 * @private
 * @param {IElement} obj - Specified the annotation element.
 * @param {PointModel} position - Specified the annotation position value.
 * @param {number} padding - Specified the annotation padding.
 * @returns {DrawingElement} - Returns the annotation drawing element.
 */
export function findElementUnderMouse(obj: IElement, position: PointModel, padding?: number): DrawingElement {
    return findTargetShapeElement(obj.wrapper, position, padding);
}

/**
 * The members of `PdfAnnotationBaseModel` that hold a number (`zIndex`,
 * `pageIndex`, `thickness`, ...). `insertObject` orders a collection by one of
 * these members, so the key is restricted to them at compile time.
 *
 * @hidden
 */
export type PdfAnnotationNumericKey = {
    [K in keyof PdfAnnotationBaseModel]-?: PdfAnnotationBaseModel[K] extends number ? K : never
}[keyof PdfAnnotationBaseModel];

/**
 * Reads a numeric member of an annotation model.
 *
 * @param {PdfAnnotationBaseModel} model - The annotation model.
 * @param {PdfAnnotationNumericKey} key - The numeric member to read.
 * @private
 * @returns {number} - Returns the value of the member.
 */
function getNumericMember(model: PdfAnnotationBaseModel, key: PdfAnnotationNumericKey): number {
    return model[key as keyof PdfAnnotationBaseModel] as number;
}

/**
 * @private
 * @param {PdfAnnotationBaseModel} obj - Specified the annotation object model.
 * @param {PdfAnnotationNumericKey} key - Specified the numeric annotation member used to order the collection.
 * @param {PdfAnnotationBaseModel[]} collection - Specified the annotation collection.
 * @returns {void}
 */
export function insertObject(obj: PdfAnnotationBaseModel, key: PdfAnnotationNumericKey, collection: PdfAnnotationBaseModel[]): void {
    if (collection.length === 0) {
        collection.push(obj);
    } else if (collection.length === 1) {
        if (getNumericMember(collection[0], key) > getNumericMember(obj, key)) {
            collection.splice(0, 0, obj);
        } else {
            collection.push(obj);
        }
    } else if (collection.length > 1) {
        let low: number = 0;
        let high: number = collection.length - 1;
        let mid: number = Math.floor((low + high) / 2);
        while (mid !== low) {
            if (getNumericMember(collection[parseInt(mid.toString(), 10)], key) < getNumericMember(obj, key)) {
                low = mid;
                mid = Math.floor((low + high) / 2);
            } else if (getNumericMember(collection[parseInt(mid.toString(), 10)], key) > getNumericMember(obj, key)) {
                high = mid;
                mid = Math.floor((low + high) / 2);
            }
        }
        if (getNumericMember(collection[parseInt(high.toString(), 10)], key) < getNumericMember(obj, key)) {
            collection.push(obj);
        } else if (getNumericMember(collection[parseInt(low.toString(), 10)], key) > getNumericMember(obj, key)) {
            collection.splice(low, 0, obj);
        } else if ((getNumericMember(collection[parseInt(low.toString(), 10)], key) < getNumericMember(obj, key)) &&
            (getNumericMember(collection[parseInt(high.toString(), 10)], key) > getNumericMember(obj, key))) {
            collection.splice(high, 0, obj);
        }
    }
}

/**
 * @private
 * @param {Container} container - Specified the annotaion container.
 * @param {PointModel} position - Specified the annotation position.
 * @param {number} padding - Specified the annotaion padding value.
 * @returns {DrawingElement} - Returns the annotation drawing element.
 */
export function findTargetShapeElement(container: Container, position: PointModel, padding?: number): DrawingElement {
    if (container && container.children) {
        for (let i: number = container.children.length - 1; i >= 0; i--) {
            const shapeElement: DrawingElement = container.children[parseInt(i.toString(), 10)];
            const touchPadding: number = padding;
            const shapeChildren: DrawingElement[] = (shapeElement as Container).children;
            if (!isNullOrUndefined(shapeChildren) && shapeChildren.length > 0) {
                for (let j: number = shapeChildren.length - 1; j >= 0; j--) {
                    const currentTarget: DrawingElement = shapeChildren[parseInt(j.toString(), 10)];
                    if (currentTarget && currentTarget.bounds.containsPoint(position, touchPadding)) {
                        if (currentTarget instanceof Container) {
                            const targetElement: DrawingElement = this.findTargetElement(currentTarget, position);
                            if (targetElement) {
                                return targetElement;
                            }
                        }
                        if (currentTarget.bounds.containsPoint(position, touchPadding)) {
                            return currentTarget;
                        }
                    }
                }
            } else {
                if (shapeElement && shapeElement.bounds.containsPoint(position, touchPadding)) {
                    if (shapeElement instanceof Container) {
                        const targetElement: DrawingElement = this.findTargetElement(shapeElement, position);
                        if (targetElement) {
                            return targetElement;
                        }
                    }
                    if (shapeElement.bounds.containsPoint(position, touchPadding)) {
                        return shapeElement;
                    }
                }
            }
        }
    }
    if (container && container.bounds.containsPoint(position, padding) && container.style.fill !== 'none') {
        const element: Container = container;
        const paddingValue: number = 10;
        const rotateThumbDistance: number = 30;
        const matrix: Matrix = identityMatrix();
        rotateMatrix(matrix, element.parentTransform, element.offsetX, element.offsetY);
        const x: number = element.offsetX - element.pivot.x * element.actualSize.width;
        const y: number = element.offsetY - element.pivot.y * element.actualSize.height;
        let rotateThumb: PointModel = {
            x: x + ((element.pivot.x === 0.5 ? element.pivot.x * 2 : element.pivot.x) * element.actualSize.width / 2),
            y: y - rotateThumbDistance
        };
        rotateThumb = transformPointByMatrix(matrix, rotateThumb);
        if (contains(position, rotateThumb, paddingValue)) {
            return container;
        }
    }
    return null;
}

/**
 * @private
 * @param {PointModel} region - Specified the annotation region point model.
 * @param {PdfAnnotationBaseModel[]} objCollection - Specified the annotation object collections.
 * @param {number} touchPadding - touchPadding
 * @param {PdfViewer} pdfViewer - Specified the pdfviewer element.
 * @returns {PdfAnnotationBaseModel[]} - Returns the annotation object collections.
 */
export function findObjects(region: PointModel, objCollection: (PdfAnnotationBaseModel)[],
                            touchPadding: number, pdfViewer?: PdfViewer): (PdfAnnotationBaseModel)[] {
    const objects: (PdfAnnotationBaseModel)[] = [];

    // Get hidden annotation IDs if filter is active
    let hiddenAnnotationIds: string[] = [];
    if (pdfViewer && !isNullOrUndefined(pdfViewer.annotationModule) &&
        !isNullOrUndefined(pdfViewer.annotationModule.getHiddenAnnotationIds)) {
        const hiddenIds: string[] = pdfViewer.annotationModule.getHiddenAnnotationIds();
        hiddenAnnotationIds = Array.isArray(hiddenIds) ? hiddenIds : [];
    }

    let hiddenAnnotationLayerIds: string[] = [];
    if (!isNullOrUndefined(pdfViewer.layerViewModule)) {
        hiddenAnnotationLayerIds = pdfViewer.layerViewModule.getHiddenAnnotationLayerIds();
    }

    for (const obj of objCollection) {

        // Skip hidden annotations - they should not be selectable
        const identity: IAnnotationHitIdentityContract = obj;
        const annotationIdentifier: string = identity.annotationId || identity.annotName || obj.id;
        if (hiddenAnnotationIds.indexOf(annotationIdentifier) > -1) {
            continue;
        }

        const annotationLayerIdentifier: string = identity.annotationId || identity.annotName || obj.id;
        if (hiddenAnnotationLayerIds.indexOf(annotationLayerIdentifier) > -1) {
            continue;
        }

        if (findElementUnderMouse(obj as IElement, region, touchPadding) || ((obj.shapeAnnotationType === 'Stamp') && findElementUnderMouse(obj as IElement, region, 40)) || ((obj.shapeAnnotationType === 'FreeText') && obj.calloutLinesWrapper && findTargetShapeElement(obj.calloutLinesWrapper!, region, touchPadding))) {
            insertObject(obj, 'zIndex', objects);
        }
    }
    return objects;
}

/**
 * @private
 * @param {MouseEvent} event - Specified the annotaion mouse event.
 * @returns {number} - Returns the active page Id.
 */
export function findActivePage(event: MouseEvent): number {
    let activePageID: number = undefined;
    if (event.target && (event.target as PdfAnnotationBaseModel).wrapper) {
        return (event.target as PdfAnnotationBaseModel).pageIndex;
    }
    if (event.target) {
        const elementIdColl: string[] = (event.target as HTMLElement).id.split('_');
        if (elementIdColl.length > 0) {
            activePageID = parseInt(elementIdColl[elementIdColl.length - 1], 10);
        }
    }
    return activePageID;
}
/**
 * @hidden
 */
export class ActiveElements {
    private activePage: number = undefined;
    /**
     * @private
     * @returns {number} - Returns the active page Id.
     */
    public get activePageID(): number {
        return this.activePage;
    }

    /**
     * @private
     * @param {number} offset - The page offset value.
     */
    public set activePageID(offset: number) {
        this.activePage = offset;
    }
    constructor() {
        this.activePageID = undefined;
    }
}
