/* eslint-disable jsdoc/require-returns */
/* eslint-disable jsdoc/require-param */
/* eslint-disable valid-jsdoc */
/* eslint-disable no-case-declarations */
import { Browser } from '@syncfusion/ej2-base';
import { PointModel } from '../primitives/point-model';
import { Point } from '../primitives/point';
import { IElement, IClickEventArgs, IDoubleClickEventArgs, IMouseEventArgs, StackEntryObject, IMouseWheelEventArgs } from '../objects/interface/IElement';
import { UserHandleEventsArgs } from '../objects/interface/IElement';
import { FixedUserHandleEventsArgs } from '../objects/interface/IElement';
import { ICommandExecuteEventArgs, IKeyEventArgs } from '../objects/interface/IElement';
import { IBlazorDoubleClickEventArgs, IBlazorClickEventArgs, IBlazorMouseEventArgs } from '../objects/interface/IElement';
import { DiagramElement } from '../core/elements/diagram-element';
import { GroupableView } from '../core/containers/container';
import { MarginModel, TextStyleModel } from '../core/appearance-model';
import { Diagram } from '../diagram';
import { Connector } from '../objects/connector';
import { NodeDrawingTool, ConnectorDrawingTool, TextDrawingTool, FreeHandTool } from './tool';
import { PolygonDrawingTool, PolyLineDrawingTool, FixedUserHandleTool } from './tool';
import { Native, Node, SwimLane, Lane, Phase, UmlClassAttribute, MethodArguments, UmlClassMethod, UmlEnumerationMember, BpmnShape } from '../objects/node';
import { ConnectorModel } from '../objects/connector-model';
import { PointPortModel, PathPortModel, PortModel } from '../objects/port-model';
import { NodeModel, BpmnShapeModel, BasicShapeModel, SwimLaneModel, LaneModel, PhaseModel, UmlClassAttributeModel, UmlClassMethodModel, UmlClassifierShapeModel, UmlEnumerationMemberModel } from '../objects/node-model';
import { ToolBase, SelectTool, MoveTool, ResizeTool, RotateTool, ConnectTool, ExpandTool, LabelTool, ZoomPanTool } from './tool';
import { LabelDragTool, LabelResizeTool, LabelRotateTool } from './tool';
import { ConnectorEditing } from './connector-editing';
import { Selector } from '../objects/node';
import { CommandHandler } from './command-manager';
import { Actions, findToolToActivate, isSelected, getCursor, contains, findPortToolToActivate } from './actions';
import { DiagramAction, KeyModifiers, Keys, DiagramEvent, DiagramTools, RendererAction, DiagramConstraints, PortConstraints, NudgeDirection, FlipDirection } from '../enum/enum';
import { BlazorAction, ScrollActions } from '../enum/enum';
import { isPointOverConnector, findObjectType, insertObject, getObjectFromCollection, getTooltipOffset, findParentInSwimlane, findPort, sortNodeCollection } from '../utility/diagram-util';
import { getObjectType, getInOutConnectPorts, removeChildNodes, cloneBlazorObject, checkPort } from '../utility/diagram-util';
import { canZoomPan, canDraw, canDrag, canZoomTextEdit, canVitualize, canPreventClearSelection, canSingleSelect, canMultiSelect} from './../utility/constraints-util';
import { selectionHasConnector } from '../utility/diagram-util';
import { UmlMemberKind, UmlReorderUnit, getUmlMemberKind, getUmlModelCollection, getUmlCompartment } from '../utility/uml-reorder-util';
import { isUmlMember, validateUmlCompartment, calculateUmlDropIndex, reorderUmlChild } from '../utility/uml-reorder-util';
import { canMove, canEnablePointerEvents, canSelect, canEnableToolTip } from './../utility/constraints-util';
import {
    canOutConnect, canInConnect, canPortInConnect, canPortOutConnect, canAllowDrop, canUserInteract, defaultTool
} from './../utility/constraints-util';
import { CommandModel } from '../diagram/keyboard-commands-model';
import { updateTooltip } from '../objects/tooltip';
import { DiagramTooltipModel } from '../objects/tooltip-model';
import { PortVisibility, NodeConstraints, ConnectorConstraints, AnnotationConstraints, RealAction } from '../enum/enum';
import { addTouchPointer, measureHtmlText, getAdornerLayerSvg } from '../utility/dom-util';
import { TextElement } from '../core/elements/text-element';
import { Size } from '../primitives/size';
import { cloneObject as clone, cloneObject } from './../utility/base-util';
import { TransformFactor } from '../interaction/scroller';
import { InputArgs } from '@syncfusion/ej2-inputs';
import { Rect } from '../primitives/rect';
import { identityMatrix, rotateMatrix, transformPointByMatrix, Matrix } from './../primitives/matrix';
import { LayerModel } from '../diagram/layer-model';
import { ITouches, ActiveLabel, View, TouchArgs, ParentContainer } from '../objects/interface/interfaces';
import { removeRulerMarkers, drawRulerMarkers, getRulerSize, updateRuler } from '../ruler/ruler';
import { canContinuousDraw, canDrawOnce } from '../utility/constraints-util';
import { SelectorModel } from '../objects/node-model';
import { getFunction, cornersPointsBeforeRotation } from '../utility/base-util';
import { ShapeAnnotationModel, PathAnnotationModel } from '../objects/annotation-model';
import { ShapeAnnotation, PathAnnotation } from '../objects/annotation';
import { updateCanvasBounds, checkChildNodeInContainer, checkParentAsContainer, removeChildInContainer } from './container-interaction';
import { moveChildInStack, renderStackHighlighter } from './container-interaction';
import { updateSwimLaneObject } from '../utility/swim-lane-util';
import { getConnectors, updateHeaderMaxWidth, laneInterChanged, updateConnectorsProperties } from '../utility/swim-lane-util';
import { HistoryEntry } from '../diagram/history';
import { GridPanel } from '../core/containers/grid';
import { Canvas } from '../core/containers/canvas';
import { DiagramHtmlElement } from '../core/elements/html-element';
import { containsBounds, ErShape, getFlippedPoint, getPoint, isLabelFlipped, PathElement, randomId } from '../index';
import { calculateFieldDropIndex, getErFieldIndexByNodeId, reorderErField } from '../entity-relationship/er-field-reorder-util';
import { Tooltip } from '@syncfusion/ej2-popups';
import { isBlazor } from '@syncfusion/ej2-base';
import { PathPort, PointPort } from '../objects/port';
import { Overview } from '../../overview/overview';
import { FixedUserHandleModel } from '../objects/fixed-user-handle-model';
import { ConnectorFixedUserHandle, NodeFixedUserHandle } from '../objects/fixed-user-handle';
import { UserHandleModel } from '../interaction/selector-model';
import { UserHandle } from '../interaction/selector';

/**
 * This module handles the mouse and touch events
 */
export class DiagramEventHandler {
    private currentAction: Actions = 'None';
    private previousAction: Actions = 'None';
    private previousTarget : DiagramElement = null;
    private targetItem : NodeModel | ConnectorModel;
    /** @private */
    public touchArgs: TouchArgs = undefined;
    /**   @private  */
    public focus: boolean = false;

    /** Flag indicating whether Shift/ctrl is currently pressed */
    /** @private */
    public isShiftOrCtrlKeyPressed: boolean = false;

    private get action(): Actions {
        return this.currentAction;
    }

    private set action(action: Actions) {
        if (action !== this.currentAction) {
            // 1000270: random exception while drawing connector from port draw
            // restrict resetting the tool while a connector draw operation is still in progress
            if (this.currentAction === 'PortDraw' && !this.inAction) {
                this.diagram.tool &= ~DiagramTools.DrawOnce;
                //EJ2-70550 - Connector disconnected from source and target while dragging mutliple selected element
                if (this.diagram.currentDrawingObject) {
                    this.diagram.currentDrawingObject = null;
                }
                if (this.tool) {
                    //973919: Runtime Error When Deleting Connector in elementDraw Event
                    if ((this.tool as any).drawingObject) {
                        (this.tool as any).drawingObject = null;
                    }
                    this.tool.mouseUp({ position: this.currentPosition });
                }
                this.tool = null;
            }
            if (action === 'Rotate' || action === 'LabelRotate') {
                this.diagram.diagramCanvas.classList.add('e-diagram-rotate');
            } else if (this.currentAction === 'Rotate' || this.currentAction === 'LabelRotate') {
                this.diagram.diagramCanvas.classList.remove('e-diagram-rotate');
            }
            this.currentAction = action;
            //Ej2-26204 - Exception occurs when remove method called without mouse Interaction
            if (this.currentAction !== 'None' && this.currentAction !== 'Select' &&
                !(this.diagram.diagramActions & DiagramAction.TextEdit) &&
                !(this.currentPosition && this.commandHandler.isUserHandle(this.currentPosition)) && !(this.currentAction === 'FixedUserHandle')) {
                this.diagram.diagramActions = this.diagram.diagramActions | DiagramAction.ToolAction;
            } else {
                this.diagram.diagramActions = this.diagram.diagramActions & ~DiagramAction.ToolAction;
            }
            this.diagram.setCursor(this.diagram.getCursor(action, this.inAction));
        }
    }

    private isBlocked: boolean = false;

    private get blocked(): boolean {
        return this.isBlocked;
    }

    private set blocked(blocked: boolean) {
        this.isBlocked = blocked;
        if (this.blocked) {
            this.diagram.setCursor('not-allowed');
        } else {
            this.diagram.setCursor(this.diagram.getCursor(this.action, this.inAction));
        }
    }

    private commandHandler: CommandHandler;

    private isMouseDown: boolean = false;

    private inAction: boolean = false;

    private resizeTo: Object;

    private currentPosition: PointModel;

    private timeOutValue: Object;

    private doingAutoScroll: boolean = false;

    private prevPosition: PointModel;

    private diagram: Diagram = null;

    private objectFinder: ObjectFinder = null;

    private tool: ToolBase = null;

    private eventArgs: MouseEventArgs = null;

    private userHandleObject: string;

    private lastObjectUnderMouse: NodeModel | ConnectorModel;

    private hoverElement: NodeModel | ConnectorModel | PointPortModel;

    private isUserHandleHover: UserHandleModel | FixedUserHandleModel;

    private hoverNode: NodeModel;

    private previousElement : NodeModel | ConnectorModel | PointPortModel = null;

    private isScrolling: boolean;

    private isSwimlaneSelected: boolean;

    private hasScrollPadding: boolean = false;

    private initialEventArgs: MouseEventArgs;
    /** @private */
    public touchStartList: ITouches[] | TouchList;
    /** @private */
    public touchMoveList: ITouches[] | TouchList;
    /** @private */
    constructor(diagram: Diagram, commandHandler: CommandHandler) {
        this.diagram = diagram;
        this.objectFinder = new ObjectFinder();
        this.commandHandler = commandHandler;
    }
    /** @private */
    public getMousePosition(e: MouseEvent | PointerEvent | TouchEvent): PointModel {
        let touchArg: TouchEvent;
        let offsetX: number;
        let offsetY: number;
        if (e.type.indexOf('touch') !== -1) {
            touchArg = <TouchEvent & PointerEvent>e;
            offsetX = touchArg.changedTouches[0].clientX;
            offsetY = touchArg.changedTouches[0].clientY;
        } else {
            offsetX = (e as PointerEvent).clientX;
            offsetY = (e as PointerEvent).clientY;
        }
        offsetX = this.diagram.modifyClientOffset(offsetX);
        offsetY = this.diagram.modifyClientOffset(offsetY);
        let position: Size = new Size();
        position = getRulerSize(this.diagram);
        const boundingRect: ClientRect = this.diagram.element.getBoundingClientRect();
        this.diagram.modifyBounds(boundingRect);
        offsetX = offsetX + this.diagram.diagramCanvas.scrollLeft - boundingRect.left - position.width;
        offsetY = offsetY + this.diagram.diagramCanvas.scrollTop - boundingRect.top - position.height;
        offsetX /= this.diagram.scroller.transform.scale;
        offsetY /= this.diagram.scroller.transform.scale;
        offsetX -= this.diagram.scroller.transform.tx;
        offsetY -= this.diagram.scroller.transform.ty;
        return { x: offsetX, y: offsetY };
    }

    /**
     * @private
     */
    public windowResize(evt: Event): boolean {
        // Bug 1046719: Diagram scroll drifts in Chromium browsers at browser zoom after node drag or pan
        const { left, right, top, bottom }: MarginModel = this.diagram.scrollSettings.padding;
        this.hasScrollPadding = left !== 0 || right !== 0 || top !== 0 || bottom !== 0;
        if (this.resizeTo) {
            clearTimeout(this.resizeTo as number);
        }
        this.resizeTo = setTimeout(
            (): void => {
                this.updateViewPortSize(this.diagram.element);
            },
            300);
        return false;
    }


    /**
     * @private
     */
    public updateViewPortSize(element: HTMLElement): void {
        const container: HTMLElement = document.getElementById(element.id);
        if (container) {
            const bounds: ClientRect = container.getBoundingClientRect();
            this.diagram.modifyBounds(bounds);
            this.diagram.scroller.setViewPortSize(bounds.width, bounds.height);
            let position: Size = new Size();
            position = getRulerSize(this.diagram);
            const width: string = this.diagram.getSizeValue(this.diagram.width, position.width);
            const height: string = this.diagram.getSizeValue(this.diagram.height, position.height);
            this.diagram.diagramCanvas.style.width = width;
            this.diagram.diagramCanvas.style.height = height;
            this.diagram.scroller.setSize();
            this.diagram.transformLayers();
            if (this.diagram.rulerSettings.showRulers) {
                updateRuler(this.diagram);
            }
            if (this.diagram.views.length > 1) {
                //884316 - updating overview after window resize
                for (const temp of this.diagram.views) {
                    const view: View = this.diagram.views[`${temp}`];
                    if ((view instanceof Overview)) {
                        //Calling onproperty change method to update overview.
                        (view as Overview).onPropertyChanged({ sourceID: (view as Overview).sourceID }, {});
                    }
                }
            }
        }
    }

    /** @private */
    public canHideResizers(): boolean {
        return ((this.tool instanceof MoveTool || this.tool instanceof RotateTool) && this.isMouseDown);
    }


    /** @private */
    private updateCursor(): void {
        if ((this.diagram.selectedItems.nodes.length === 1 || this.diagram.selectedItems.connectors.length === 1)) {
            let list: (NodeModel | ConnectorModel)[] = [];
            list = list.concat(this.diagram.selectedItems.nodes, this.diagram.selectedItems.connectors);
            // Bug fix - EJ2-44495 -Node does not gets selected on slight movement of mouse when drag constraints disabled for node
            this.blocked = (this.eventArgs && this.eventArgs.source && !canMove(this.eventArgs.source)) ? false :
                (this.isMouseDown && list.length === 1 && this.tool instanceof SelectTool && !canMove(list[0]) &&
                    !isUmlMember(list[0] as NodeModel, this.diagram));
        }
    }
    private isForeignObject(target: HTMLElement, isTextBox?: boolean): HTMLElement {
        let foreignobject: HTMLElement = target;
        // 976504 - Annotation Template Drag is improper in diagram while template is image source
        if (foreignobject && foreignobject.tagName.toLowerCase() !== 'img') {
            while (foreignobject.parentNode !== null) {
                if (typeof foreignobject.className === 'string' &&
                    ((!isTextBox && foreignobject.className.indexOf('foreign-object') !== -1) ||
                        (isTextBox && foreignobject.className.indexOf('e-diagram-text-edit') !== -1))) {
                    return foreignobject;
                } else {
                    foreignobject = foreignobject.parentNode as HTMLElement;
                }
            }
        }
        return null;
    }

    private isMetaKey(evt: PointerEvent | WheelEvent | KeyboardEvent): boolean {
        //EJ2-55887 - added the beow code to perform pinch zoom in mac os and windows while pinch zoom all browser return ctrl key as true.
        if (evt.type === 'mousewheel') {
            return evt.ctrlKey;
        }
        else {
            return navigator.platform.match('Mac') ? evt.metaKey : evt.ctrlKey;
        }
    }
    private renderUmlHighLighter(args: MouseEventArgs): void {
        this.diagram.commandHandler.removeStackHighlighter();
        const node: NodeModel = this.diagram.selectedItems.nodes[0];
        if (node && node.container && node.container.type === 'Stack' && node.shape.type === 'UmlClassifier') {
            const bound: Rect = node.wrapper.bounds;
            if (!bound.containsPoint(this.currentPosition)) {
                // eslint-disable-next-line max-len
                const objects: IElement[] = this.diagram.findObjectsUnderMouse({ x: this.currentPosition.x - 20, y: this.currentPosition.y });
                const target: IElement = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
                if (target && (target as Node).parentId && ((target as Node).parentId === node.id)) {
                    // eslint-disable-next-line max-len
                    const isVertical: boolean = this.diagram.nameTable[(target as Node).parentId].container.orientation === 'Vertical';
                    renderStackHighlighter(
                        target.wrapper, isVertical, args.position, this.diagram, true);
                }
            }
        }
    }
    private isDeleteKey(key: string, value: string): boolean {
        return (navigator.platform.match('Mac') && key === 'Backspace' && value === 'delete');
    }
    //1034868: Selection is lost when navigating the diagram using scrollbar
    private isMouseOnScrollBar(evt: PointerEvent): boolean {
        const diagramCanvas: HTMLElement = this.diagram.diagramCanvas;

        // Use clientX/clientY for viewport-relative coordinates (unaffected by zoom/transforms)
        const rect: ClientRect = diagramCanvas.getBoundingClientRect();
        const x: number = evt.clientX - rect.left;
        const y: number = evt.clientY - rect.top;

        // Use clientWidth/clientHeight for viewport dimensions (excludes scrollbars)
        const clientHeight: number = diagramCanvas.clientHeight;
        const clientWidth: number = diagramCanvas.clientWidth;

        // Calculate actual scrollbar dimensions dynamically
        const scrollbarWidth: number = diagramCanvas.offsetWidth - clientWidth;
        const scrollbarHeight: number = diagramCanvas.offsetHeight - clientHeight;

        // Check vertical scrollbar (right side) - always at viewport edge regardless of zoom/scroll
        if (diagramCanvas.scrollHeight > clientHeight && scrollbarWidth > 0) {
            // Vertical scrollbar occupies the area from clientWidth to offsetWidth
            if (x >= clientWidth && x <= diagramCanvas.offsetWidth) {
                return true;
            }
        }

        // Check horizontal scrollbar (bottom) - always at viewport edge regardless of zoom/scroll
        if (diagramCanvas.scrollWidth > clientWidth && scrollbarHeight > 0) {
            // Horizontal scrollbar occupies the area from clientHeight to offsetHeight
            if (y >= clientHeight && y <= diagramCanvas.offsetHeight) {
                return true;
            }
        }
        return false;
    }

    /**   @private  */
    public updateVirtualization(): void {
        const delay: number = 50;
        //let removeObjectInterval: Object;
        const removeObjectInterval: Object = setInterval(
            (args: PointerEvent | TouchEvent) => {
                this.diagram.removeVirtualObjects(removeObjectInterval);
            },
            delay);
        setTimeout(
            () => {
                this.diagram.deleteVirtualObject = true;
            },
            delay);
    }
    private checkPreviousAction(): void {
        if (this.action !== this.previousAction && this.diagram.selectedItems.userHandles.length) {
            for (let i: number = 0; i < this.diagram.selectedItems.userHandles.length; i++) {
                if (this.previousAction && this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)]) {
                    this.checkUserHandleEvent(DiagramEvent.onUserHandleMouseLeave);
                    this.previousAction = 'None';
                }
            }
        }
        if (this.action !== this.previousAction) {
            // If the mouse leaves the fixed user handle, the tooltip is closed
            this.checkFixedUserHandleEvent(DiagramEvent.onFixedUserHandleMouseLeave, this.targetItem, this.previousTarget);
            this.previousTarget = null;
            this.targetItem = null;
        }
    }
    private checkUserHandleEvent(eventName: DiagramEvent): void {
        if (this.diagram.selectedItems && this.diagram.selectedItems.userHandles.length > 0) {
            const currentAction: Actions = (eventName === DiagramEvent.onUserHandleMouseLeave) ? this.previousAction : this.action;
            const arg: UserHandleEventsArgs = { element: undefined };
            for (let i: number = 0; i < this.diagram.selectedItems.userHandles.length; i++) {
                if ((currentAction === this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name) ||
                    (eventName === DiagramEvent.onUserHandleMouseUp && currentAction === 'Select')) {
                    arg.element = this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)];
                    this.userHandle(eventName, i, arg, null);
                }
            }
        }
    }
    private userHandle(eventName: DiagramEvent, i: number, arg: UserHandleEventsArgs, targetItem: NodeModel | ConnectorModel): void{
        if (eventName === DiagramEvent.onUserHandleMouseEnter || eventName === DiagramEvent.onFixedUserHandleMouseEnter) {
            this.previousAction = this.action;
            // EJ2-32213- Added the below code to check whether the userhandle has tooltip content.
            // If userhandle has tooltip content then we open the tooltip based on the userhandle shape
            if (arg.element.tooltip && arg.element.tooltip.openOn === 'Auto' && arg.element.tooltip.content !== '') {
                updateTooltip(this.diagram, arg.element );
                let targetEle: HTMLElement;
                if (arg.element.pathData) {
                    if (eventName === DiagramEvent.onUserHandleMouseEnter) {
                        targetEle = document.getElementById(this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name + '_userhandle');
                    }
                    else if (eventName === DiagramEvent.onFixedUserHandleMouseEnter) {
                        targetEle = document.getElementById(targetItem.id + '_' + targetItem.fixedUserHandles[parseInt(i.toString(), 10)].id + '_groupElement');
                    }
                }
                else if (arg.element.source){
                    targetEle = document.getElementById(this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name + '_image');
                }
                else if (arg.element.content){
                    targetEle = document.getElementById(this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name + '_shape_native_element');
                }
                else {
                    targetEle = document.getElementById(this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name + '_shape_html_element');
                }
                //892828: Flickering of tooltip while hovering userhandle
                if (arg.element.tooltip.openOn === 'Auto' && (arg.element !== this.isUserHandleHover)) {
                    this.isUserHandleHover = arg.element;
                    this.diagram.commandHandler.openTooltip(targetEle);
                }
            }
            this.diagram.triggerEvent(eventName, arg);
        }
        if (eventName === DiagramEvent.onUserHandleMouseDown) {
            this.userHandleObject = this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name;
            this.diagram.triggerEvent(eventName, arg);
        }
        else if (eventName === DiagramEvent.onFixedUserHandleMouseDown) {
            this.diagram.triggerEvent(eventName, arg);
        }
        if (eventName === DiagramEvent.onUserHandleMouseUp) {
            // //EJ2-982152 -onUserHandleMouseUp event not triggers on user handles with content, image or a template
            let element: HTMLElement;
            if (arg.element.pathData) {
                element = document.getElementById(this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name + '_userhandle');
            }
            else if (arg.element.source) {
                element = document.getElementById(this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name + '_image');
            }
            else if (arg.element.content) {
                element = document.getElementById(this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name + '_shape_native_element');
            }
            else {
                element = document.getElementById(this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name + '_shape_html_element');
            }
            // Fix for responsive mode: ensure userHandleObject is set even if mouseDown occurred before action was determined
            if (!this.userHandleObject) {
                this.userHandleObject = this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)].name;
            }
            if (this.commandHandler.isUserHandle(this.currentPosition)
                && element && element.id && (element.id.split(this.userHandleObject).length > 1)) {
                //EJ2-838423 -onUserHandleMouseUp event triggers multiple times
                this.diagram.triggerEvent(eventName, arg);
            }
        }
        else if (eventName === DiagramEvent.onFixedUserHandleMouseUp) {
            this.diagram.triggerEvent(eventName, arg);
        }
        if (eventName === DiagramEvent.onUserHandleMouseLeave || eventName === DiagramEvent.onFixedUserHandleMouseLeave){
            if (this.diagram.tooltipObject && (this.diagram.tooltipObject as DiagramTooltipModel).openOn !== 'Custom') {
                this.isUserHandleHover = null;
                this.commandHandler.closeTooltip();
            }
            this.diagram.triggerEvent(eventName, arg);
        }
    }
    // In the method, verify the fixed user handle and manage the opening and closing of the tooltip according to mouse events
    private checkFixedUserHandleEvent(eventName: DiagramEvent, targetItem: NodeModel | ConnectorModel, wrapper: DiagramElement ): void {
        if (targetItem && targetItem.fixedUserHandles.length > 0) {
            const arg: FixedUserHandleEventsArgs = {element: undefined};
            let userid: string;
            let currentAction: string;
            for (let i: number = 0; i < targetItem.fixedUserHandles.length; i++) {
                userid = targetItem.fixedUserHandles[parseInt(i.toString(), 10)].id;
                if (wrapper && wrapper.id && (wrapper.id.indexOf(userid) > -1)) {
                    currentAction = userid;
                    this.previousTarget = wrapper;
                    this.targetItem = targetItem;
                }
                if (currentAction === targetItem.fixedUserHandles[parseInt(i.toString(), 10)].id) {
                    arg.element = targetItem.fixedUserHandles[parseInt(i.toString(), 10)];
                    this.userHandle(eventName, i, arg, targetItem);
                }
            }
        }
    }
    private timeOutTapHold: any;
    public mouseDown(evt: PointerEvent): void {
        //Bug 913785: Tooltip for node is not showing when touch and hold on node in mobile device.
        if (evt.type === 'touchstart') {
            this.timeOutTapHold = setTimeout((): void => {
                if (this.action === 'Select' || this.action === 'Drag') {
                    this.mouseMove(evt, undefined);
                }
            }, 500);
        }
        const isCtrlKey: boolean = this.isMetaKey(evt);
        if (isCtrlKey || evt.shiftKey) {
            this.isShiftOrCtrlKeyPressed = true;
        }
        // EJ2-57541 - Added the below code to check whether diagram tool is instance of node drawing tool or connector drawing tool.
        // If node or connector drawing tool means then we have returned without perform any operation.
        // 923532: Event 'Completed' state not triggered with multiple button click Action
        if ((this.inAction === true && ( (this.tool) instanceof NodeDrawingTool || this.tool instanceof ConnectorDrawingTool )) ||
        (this.inAction === true && (evt.buttons && (evt.buttons & (evt.buttons - 1)) !== 0))) {
            return;
        }
        this.focus = true;
        //let touches: TouchList;
        const touches: TouchList = (<TouchEvent & PointerEvent>evt).touches;
        const isSymblDragging: boolean = document.getElementsByClassName('e-dragclone')[0] ? true : false;
        if (this.isMouseOnScrollBar(evt) && !isSymblDragging) {
            this.isScrolling = true;
            evt.preventDefault();
            return;
        }
        // commanded by gowtham- unwanted cloning of selectedItems
        // if (isBlazor()) {
        //     this.commandHandler.oldSelectedObjects = cloneObject(this.diagram.selectedItems);
        // }
        this.checkFixedUserHandleEvent(DiagramEvent.onFixedUserHandleMouseDown, this.targetItem, this.previousTarget);
        if (!this.checkEditBoxAsTarget(evt) && (canUserInteract(this.diagram)) ||
            (canZoomPan(this.diagram) && !defaultTool(this.diagram))) {
            this.diagram.restrictedDeltaValue = { x: 0, y: 0 };
            if (this.action === 'Select' || this.action === 'Drag') {
                this.diagram.updatePortVisibility(this.hoverElement as Node, PortVisibility.Hover, true);
            }
            if (this.tool && ((this.tool instanceof PolygonDrawingTool || this.tool instanceof PolyLineDrawingTool)
                && (evt.button === 2 || evt.buttons === 2))) {
                // eslint-disable-next-line
                const arg: IClickEventArgs = {
                    element: cloneBlazorObject(this.diagram), position: cloneBlazorObject(this.currentPosition),
                    count: evt.buttons, actualObject: cloneBlazorObject(this.eventArgs.actualObject),
                    button: (evt.button === 0) ? 'Left' : (evt.button === 1) ? 'Middle' : 'Right'
                };
                this.inAction = false;
                this.tool.mouseUp(this.eventArgs);
            } else if (this.tool && ((this.inAction === true) && this.isMouseDown === true &&
                (this.tool instanceof PolygonDrawingTool || this.tool instanceof PolyLineDrawingTool))) {
                this.isMouseDown = true;
                this.eventArgs = {};
                this.getMouseEventArgs(this.currentPosition, this.eventArgs);
                this.eventArgs.position = this.currentPosition;
                this.tool.mouseDown(this.eventArgs);
            } else {
                this.isMouseDown = true;
                this.currentPosition = this.prevPosition = this.getMousePosition(evt);
                this.eventArgs = {};
                if (this.diagram.textEditing && !this.isMouseOnScrollBar(evt)) {
                    this.diagram.endEdit();
                    this.diagram.textEditing = false;
                    // EJ2-57743 - Added below code to refresh the diagram layer after the annotation gets edited in canvas mode.
                    if (this.diagram.mode === 'Canvas' && this.diagram.scroller.currentZoom !== 1) {
                        this.diagram.refreshDiagramLayer();
                    }
                }
                const targetObject: any = this.getTargetElement();
                this.action = this.diagram.findActionToBeDone(targetObject.obj, targetObject.sourceElement,
                                                              this.currentPosition, targetObject.target);

                // 1030490: Call checkUserHandleEvent after action is determined to ensure currentAction matches userHandle name
                this.checkUserHandleEvent(DiagramEvent.onUserHandleMouseDown);

                //work around - correct it
                const ctrlKey: boolean = this.isMetaKey(evt);
                if (ctrlKey && evt.shiftKey && this.diagram.connectorEditingToolModule) {
                    this.action = 'SegmentEnd';
                    //Bug 892496: Unable to unselect selected node using CTRL+Click when zoompan is enabled.
                    //Added this condition whether single select or multi select is enabled in diagram tool.
                } else if ((ctrlKey || evt.shiftKey) && (canSingleSelect(this.diagram) || canMultiSelect(this.diagram))) {
                    this.action = 'Select';
                }
                if (this.diagram.constraints & DiagramConstraints.AutomaticPortCreation && evt.ctrlKey && this.eventArgs.actualObject) {
                    this.createPortAutomaticallyAndActivateTool(true);
                }
                this.tool = this.diagram.getTool(this.action);
                if (!this.tool) {
                    this.action = 'Select';
                    this.tool = this.diagram.getTool(this.action);
                }
                this.getMouseEventArgs(this.currentPosition, this.eventArgs);

                if (ctrlKey || evt.shiftKey) {
                    const info: Info = (ctrlKey && evt.shiftKey) ? { ctrlKey: ctrlKey, shiftKey: evt.shiftKey } : { ctrlKey: true };
                    this.eventArgs.info = info;
                }
                this.eventArgs.position = this.currentPosition;
                //834641 -  Support to unselect the diagram element that is already selected
                const prevSelectedNode: NodeModel[] = this.diagram.selectedItems.nodes;
                if (this.tool) {
                    this.tool.mouseDown(this.eventArgs);
                }
                if (this.diagram.selectedItems.canToggleSelection && prevSelectedNode
                    && this.diagram.selectedItems.nodes && this.tool instanceof MoveTool) {
                    for (let i: number = 0; i < prevSelectedNode.length; i++) {
                        if (prevSelectedNode[parseInt(i.toString(), 10)].id
                            !== this.diagram.selectedItems.nodes[parseInt(i.toString(), 10)].id) {
                            this.isSwimlaneSelected = true;
                        }
                    }
                }
                this.initialEventArgs = { source: this.eventArgs.source, sourceWrapper: this.eventArgs.sourceWrapper };
                this.initialEventArgs.position = this.currentPosition;
                this.initialEventArgs.info = this.eventArgs.info;
                this.inAction = false;
                if (evt.type === 'touchstart') {
                    if (touches && touches.length >= 2) {
                        this.touchStartList = addTouchPointer(<ITouches[]>this.touchStartList, evt, touches);
                    }
                    if (!touches) {
                        evt.preventDefault();
                    }
                }
            }
        }
        if (!this.isForeignObject(evt.target as HTMLElement) && !this.isForeignObject(evt.target as HTMLElement, true) && (!touches)) {
            evt.preventDefault();
        }
    }

    private deletePortAutomatically(): void {
        if (this.hoverElement instanceof PointPort || this.hoverElement instanceof PathPort) {
            const port: PortModel = this.hoverElement as PortModel;
            const parentNode: (Node | Connector) = this.diagram.nameTable[(port as any).parentObj.id];
            for (let i: number = 0; i < parentNode.ports.length; i++) {
                if (parentNode.ports[parseInt(i.toString(), 10)].id === port.id
                    && port.inEdges.length === 0 && port.outEdges.length === 0) {
                    this.diagram.removePorts(parentNode, [port]);
                }
            }
        }
    }

    private createPortAutomaticallyAndActivateTool(isSourceEnd: boolean): void {
        const actualTarget: (NodeModel | ConnectorModel)[] = this.findObjectsUnderMouse(this.currentPosition);
        if (this.hoverElement) {
            if (this.hoverElement instanceof Node) {
                const node: NodeModel = this.hoverElement;
                const nodeBounds: Rect = node.wrapper.bounds;
                const offsetX: number = (this.currentPosition.x - nodeBounds.x) / nodeBounds.width;
                const offsetY: number = (this.currentPosition.y - nodeBounds.y) / nodeBounds.height;
                let port: PointPortModel;

                if (node.ports && node.ports.length > 0) {
                    port = cloneObject(node.ports[0]);
                    port.id = 'port' + randomId();
                    port.offset = { x: offsetX, y: offsetY };
                    port.constraints |= PortConstraints.Draw;
                } else {
                    port = {
                        id: 'port' + randomId(),
                        offset: { x: offsetX, y: offsetY },
                        visibility: PortVisibility.Visible,
                        constraints: PortConstraints.Default | PortConstraints.Draw
                    } as PointPortModel;
                }

                if (isSourceEnd) {
                    this.diagram.addPorts(node, [port]);
                    const newAction: Actions = findPortToolToActivate(this.diagram, node.ports[node.ports.length - 1]);
                    this.action = newAction === 'PortDraw' ? newAction : this.action;
                }
                else {
                    if (this.eventArgs.source instanceof Connector && this.eventArgs.target instanceof Node) {
                        const targetNode: Node = this.eventArgs.target;
                        if (targetNode.id === node.id) {
                            this.diagram.addPorts(node, [port]);
                            const drawingConnector: Connector = this.eventArgs.source;
                            drawingConnector.targetID = node.id;
                            drawingConnector.targetPortID = port.id;
                        }
                    } else if (this.eventArgs.source instanceof Connector && actualTarget[0] instanceof Connector) {
                        this.addAutomaticPortCreationForConnector(actualTarget, this.eventArgs);
                    }
                }
            } else if (this.hoverElement instanceof Connector) {
                const connector: Connector = this.hoverElement;
                const offset: number = this.findConnectorOffset(connector.intermediatePoints);
                let port: PathPortModel;

                if (connector.ports && connector.ports.length > 0) {
                    port = cloneObject(connector.ports[0]);
                    port.id = 'port' + randomId();
                    port.offset = offset;
                    port.constraints |= PortConstraints.Draw;
                } else {
                    port = {
                        id: 'port' + randomId(),
                        offset: offset,
                        visibility: PortVisibility.Visible,
                        constraints: PortConstraints.Default | PortConstraints.Draw
                    } as PathPortModel;
                }

                if (isSourceEnd) {
                    this.diagram.addPorts(connector, [port]);
                    this.diagram.drawingObject = { sourcePortID: port.id, sourceID: connector.id, type: 'Orthogonal' };
                    this.action = 'PortDraw';
                }
                else {
                    if (this.eventArgs.source instanceof Connector && this.eventArgs.target instanceof Connector) {
                        const targetConnector: Connector = this.eventArgs.target;
                        const drawingConnector: Connector = this.eventArgs.source;
                        if (drawingConnector.id !== connector.id && targetConnector.id === connector.id) {
                            this.diagram.addPorts(connector, [port]);
                            drawingConnector.targetID = connector.id;
                            drawingConnector.targetPortID = port.id;
                        }
                    } else if (this.eventArgs.source instanceof Connector && actualTarget[0] instanceof Connector) {
                        this.addAutomaticPortCreationForConnector(actualTarget, this.eventArgs);
                    }
                }
            }
            else if (this.hoverElement instanceof PointPort || this.hoverElement instanceof PathPort) {
                const port: PortModel = this.hoverElement as PortModel;
                if (port.inEdges.length === 0 && port.outEdges.length === 0) {
                    this.action = 'PortDraw';
                }
            }
        }
    }

    private addAutomaticPortCreationForConnector(actualTarget: (NodeModel | ConnectorModel)[], eventArgs: object): void {
        const connector: Connector = actualTarget[0] as Connector;
        const offset: number = this.findConnectorOffset(connector.intermediatePoints);
        const port: PathPortModel = {
            id: 'port' + randomId(),
            offset: offset,
            visibility: PortVisibility.Visible,
            constraints: PortConstraints.Default | PortConstraints.Draw
        };
        this.diagram.addPorts(connector, [port]);
        const drawingConnector: Connector = (eventArgs as { source: Connector }).source;
        drawingConnector.targetID = connector.id;
        drawingConnector.targetPortID = port.id;
    }

    private findConnectorOffset(points: PointModel[]): number {
        let totalLength: number = 0;
        const segmentLengths: number[] = [];
        for (let i: number = 0; i < points.length - 1; i++) {
            const dx: number = points[i + 1].x - points[parseInt(i.toString(), 10)].x;
            const dy: number = points[i + 1].y - points[parseInt(i.toString(), 10)].y;
            const segLen: number = Math.hypot(dx, dy);
            segmentLengths.push(segLen);
            totalLength += segLen;
        }

        let offsetDistance: number = 0;
        let closestDistance: number = Infinity;

        for (let j: number = 0, accLength: number = 0; j < points.length - 1; j++) {
            const segmentStart: PointModel = points[parseInt(j.toString(), 10)];
            const segmentEnd: PointModel = points[j + 1];
            const projection: PointModel = this.getProjectionOnSegment(this.currentPosition, segmentStart, segmentEnd);
            const distance: number = Math.hypot(this.currentPosition.x - projection.x, this.currentPosition.y - projection.y);

            if (distance < closestDistance) {
                closestDistance = distance;
                offsetDistance = accLength + Math.hypot(projection.x - segmentStart.x, projection.y - segmentStart.y);
            }
            accLength += segmentLengths[parseInt(j.toString(), 10)];
        }

        return offsetDistance / totalLength;
    }

    private getProjectionOnSegment(point: PointModel, segmentStart: PointModel, segmentEnd: PointModel): PointModel {
        const dx: number = segmentEnd.x - segmentStart.x;
        const dy: number = segmentEnd.y - segmentStart.y;
        const lengthSquared: number = dx * dx + dy * dy;
        if (lengthSquared === 0) {
            return segmentStart;
        }
        let projectionFactor: number = ((point.x - segmentStart.x) * dx + (point.y - segmentStart.y) * dy) / lengthSquared;
        projectionFactor = Math.max(0, Math.min(1, projectionFactor));
        return {
            x: segmentStart.x + projectionFactor * dx,
            y: segmentStart.y + projectionFactor * dy
        };
    }

    /**   @private  */
    public mouseMoveExtend(e: PointerEvent | TouchEvent, obj: IElement): void {
        if (this.tool instanceof PolygonDrawingTool || this.tool instanceof PolyLineDrawingTool) {
            this.tool.mouseMove(this.eventArgs);
        }
        if (this.diagram.scrollSettings.canAutoScroll) {
            this.checkAutoScroll(e);
        } else {
            if (!this.blocked) {
                if (!(this.tool instanceof PolygonDrawingTool || this.tool instanceof PolyLineDrawingTool)) {
                    (this.tool.mouseMove(this.eventArgs));
                }
            }
        }
        if (this.eventArgs.target) {
            this.hoverElement = this.eventArgs.target;
        }
        const isNode: boolean = (this.eventArgs.target instanceof Node || this.eventArgs.target instanceof Connector)
            && (obj instanceof Node || obj instanceof Connector) ? false : true;
        if (this.tool instanceof ConnectTool) {
            this.diagram.updatePortVisibility(
                (this.hoverElement instanceof Node || this.hoverElement instanceof Connector)
                    ? this.hoverElement : this.hoverNode as Node | Connector,
                PortVisibility.Connect | PortVisibility.Hover, isNode);
        }
        if (this.hoverElement instanceof Node
            && this.hoverNode instanceof Node && this.hoverNode && this.hoverNode.id !== this.hoverElement.id) {
            this.diagram.updatePortVisibility(this.hoverNode, PortVisibility.Connect | PortVisibility.Hover, true);
        }
        if (this.hoverElement instanceof Connector && (this.hoverElement.ports.length > 0)) {
            this.diagram.updatePortVisibility(this.hoverElement, PortVisibility.Connect | PortVisibility.Hover, true);
        }
        // 890089: Unintended Port Visibility Issue Fix
        // Updating port visibility based on the previous hoverElement
        if (this.previousElement instanceof Node && this.hoverElement && (this.previousElement.id !== this.hoverElement.id)) {
            this.diagram.updatePortVisibility(this.previousElement, PortVisibility.Connect | PortVisibility.Hover, true);
        }
        this.previousElement = this.hoverElement;
        // Updating tooltip content on mouse relative mode
        if (this.diagram.tooltip.content !== '') {
            this.hoverElement = null;
        }
        this.hoverNode = isNode ? null : obj;
    }

    /** @private */
    public checkAction(obj: IElement): void {
        if (this.action === 'LabelSelect' && this.eventArgs.sourceWrapper &&
            (this.eventArgs.sourceWrapper instanceof TextElement || this.eventArgs.sourceWrapper instanceof DiagramHtmlElement)) {
            const annotation: ShapeAnnotation | PathAnnotation = this.commandHandler.findTarget(
                this.eventArgs.sourceWrapper, this.eventArgs.source) as ShapeAnnotation | PathAnnotation;
            if (!isSelected(this.diagram, annotation, false, this.eventArgs.sourceWrapper) && canMove(annotation)) {
                this.action = 'LabelDrag';
                this.tool = this.getTool(this.action);
                this.tool.mouseDown(this.initialEventArgs);
            }
        } else if ((canMove(obj) || (isUmlMember(obj as NodeModel, this.diagram) && isSelected(this.diagram, obj))) &&
            canSelect(obj) && this.initialEventArgs &&
            this.initialEventArgs.source && this.action === 'Select') {
            if (!isSelected(this.diagram, this.eventArgs.source, false) &&
                this.eventArgs.source instanceof Selector) {
                this.getMouseEventArgs(this.currentPosition, this.eventArgs);
            }
            if (!(obj instanceof Connector) || (obj instanceof Connector &&
                !(contains(this.currentPosition, obj.sourcePoint, obj.hitPadding) ||
                    contains(this.currentPosition, obj.targetPoint, obj.hitPadding)))) {
                this.action = 'Drag';
            }
            this.tool = this.getTool(this.action);
            this.tool.mouseDown(this.initialEventArgs);
        }
    }

    private isSwimlaneElements(obj: Node): boolean {
        if (obj && (obj.isLane || obj.isPhase || obj.isHeader)) {
            return false;
        } else {
            return true;
        }
    }
    //To decide whether to show tooltip on touch long press
    private canShowTouchTooltip(evt: PointerEvent | TouchEvent): boolean {
        if (evt.type === 'touchstart'){
            if ((this.diagram.tool & DiagramTools.SingleSelect) && (this.diagram.tool & DiagramTools.ZoomPan)) {
                this.isMouseDown = false;
                return true;
            }
        }
        return false;
    }
    /* tslint:disable */
    /** @private */
    public mouseMove(e: PointerEvent | TouchEvent, touches: TouchList): void {
        this.focus = true;
        //Bug 914365: Node is not resizable using touch interaction
        if(e.type === 'touchmove') {
            this.touchArgs = {target:e.target as HTMLElement,type:'touchmove'};
        }
        if (this.isScrolling) { e.preventDefault(); return; }
        if (canUserInteract(this.diagram) || (canZoomPan(this.diagram) && !defaultTool(this.diagram))) {
            this.currentPosition = this.getMousePosition(e);
            const objects: IElement[] = this.diagram.findObjectsUnderMouse(this.currentPosition);
            const obj: IElement = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
            drawRulerMarkers(this.diagram, this.currentPosition);
            let force: boolean = false;
            let target: NodeModel | ConnectorModel | PointPortModel | ShapeAnnotationModel | PathAnnotationModel;
            if (e.type === 'touchmove') {
                touches = (<TouchEvent & PointerEvent>e).touches;
                if (touches && touches.length > 1) {
                    this.touchMoveList = addTouchPointer(<ITouches[]>this.touchMoveList, (<PointerEvent>e), touches);
                    if (this.action !== 'PinchZoom') {
                        force = true;
                    }
                }
            }
            if (Point.equals(this.currentPosition, this.prevPosition) === false || this.inAction || this.canShowTouchTooltip(e)) {
                if (this.isMouseDown === false || force) {
                    this.eventArgs = {};
                    let sourceElement: DiagramElement = null;
                    let tooltipTarget: object;
                    if (obj !== null) {
                        sourceElement = this.diagram.findElementUnderMouse(obj, this.currentPosition, this.diagram);
                        //834842-Exception/error occurs when hovering on the connector
                        //tooltiptarget to be found only if the source element is not null
                        if (sourceElement) {
                            tooltipTarget = this.commandHandler.findTarget(sourceElement, obj);
                        }
                        //908569: Node Tooltip Flickers when hovering on Annotation
                        //If the annotation does not have tooltip content, set the tooltip target as an object
                        if (tooltipTarget instanceof ShapeAnnotation || tooltipTarget instanceof PathAnnotation) {
                            if(!(tooltipTarget.tooltip && tooltipTarget.tooltip.content !== '')){
                                tooltipTarget = obj;
                            }
                        }
                        if (tooltipTarget !== this.hoverElement) {
                            const content: string | HTMLElement = this.getContent();
                            if (this.hoverElement && this.hoverElement.tooltip.openOn === 'Auto' && content !== '') {
                                this.elementLeave();
                            }
                            this.diagram.updatePortVisibility(this.hoverElement as Node, PortVisibility.Hover, true);
                            if (obj instanceof Node) {
                                this.hoverNode = obj;
                            }
                            let canResetElement: boolean = true;
                            if (!this.isSwimlaneElements(obj as Node)
                                && (this.hoverElement && this.isSwimlaneElements(this.hoverElement as Node))) {
                                canResetElement = false;
                            }
                            this.hoverElement = canResetElement ? obj : this.hoverElement;
                            //EJ2-62120 - Provide tooltip support for ports - to set hoverelement as PathElement if hovered on ports in Node
                            let portElement: DiagramElement = null; let portTarget;
                            portElement = this.diagram.findElementUnderMouse(obj, this.currentPosition, this.diagram);
                            if (portElement instanceof PathElement) {
                                portTarget = this.commandHandler.findTarget(portElement, obj);
                                if ((portTarget instanceof PointPort || portTarget instanceof PathPort)
                                    && (this.hoverElement as PointPort).constraints & PortConstraints.ToolTip) {
                                    this.hoverElement = portTarget as object;
                                }
                            }
                            //839511: Tooltip support for annotation - to set hoverelement as TextElement if hovered on annotation in Node/Connector
                            let annotationTarget;
                            if (portElement instanceof TextElement) {
                                annotationTarget = this.commandHandler.findTarget(portElement, obj);
                                if ((annotationTarget instanceof ShapeAnnotation || annotationTarget instanceof PathAnnotation)
                                    && (annotationTarget as ShapeAnnotation | PathAnnotation).constraints & AnnotationConstraints.Tooltip) {
                                    this.hoverElement = annotationTarget as object;
                                }
                            }
                            if (canResetElement) {
                                this.elementEnter(this.currentPosition, false);
                            } else {
                                this.hoverElement = obj;
                            }
                        }
                        // EJ2-66418 - set tooltip relativeMode as mouse
                        // Updating the tooltip position based on Mouse move
                        else if (this.hoverElement) {
                            if (this.hoverElement === tooltipTarget && this.hoverElement.tooltip.content && this.diagram.tooltipObject !== undefined && this.hoverElement.tooltip.relativeMode === 'Mouse') {
                                this.setTooltipOffset(this.currentPosition);
                            }
                        }
                        if (sourceElement) { target = this.commandHandler.findTarget(sourceElement, obj); }
                    }
                    this.action = this.diagram.findActionToBeDone(obj, sourceElement, this.currentPosition, target);
                    this.checkFixedUserHandleEvent(DiagramEvent.onFixedUserHandleMouseEnter, obj, sourceElement);
                    this.checkUserHandleEvent(DiagramEvent.onUserHandleMouseEnter);
                    this.checkPreviousAction();
                    this.getMouseEventArgs(this.currentPosition, this.eventArgs);
                    this.tool = this.getTool(this.action);
                    this.mouseEvents();
                    if (this.tool && this.tool instanceof ConnectorDrawingTool ||
                        this.tool instanceof PolyLineDrawingTool ||
                        this.tool instanceof PolygonDrawingTool) {
                        this.tool.mouseMove(this.eventArgs);
                    } else if (touches && this.tool && this.tool instanceof ZoomPanTool) {
                        this.tool.mouseDown(this.eventArgs);
                    }
                    this.updateCursor();
                    this.renderUmlHighLighter(this.eventArgs);
                    let isNode: boolean = false;
                    if (!(this.hoverElement && (!(this.tool instanceof ZoomPanTool))
                        && (obj instanceof Node && this.isSwimlaneElements(obj)) &&
                        (this.diagram.selectedItems.nodes.length === 0 || !isSelected(this.diagram, this.hoverElement)))
                        && (!(this.hoverElement instanceof Connector))) {
                        isNode = true;
                    }
                    if (!(this.hoverElement && (!(this.tool instanceof ZoomPanTool))
                        && (obj instanceof Connector) &&
                        (this.diagram.selectedItems.connectors.length === 0 || !isSelected(this.diagram, this.hoverElement)))
                        && (!(this.hoverElement instanceof Node))) {
                        isNode = true;
                    }
                    this.diagram.updatePortVisibility(this.hoverElement as Node, PortVisibility.Hover, isNode);
                    const content: string | HTMLElement = this.getContent();
                    if (obj === null && this.hoverElement && this.hoverElement.tooltip.openOn === 'Auto' && content) {
                        this.hoverElement = null;
                        this.elementLeave();
                    }
                    force = false;
                } else {
                    this.eventArgs.position = this.currentPosition;
                    if (this.action === 'Drag' && !isSelected(this.diagram, this.eventArgs.source, false) &&
                        this.eventArgs.source instanceof Selector) {
                        this.getMouseEventArgs(this.currentPosition, this.eventArgs);
                    }
                    this.mouseEvents();
                    if (e.ctrlKey || e.shiftKey) {
                        const info: Info = (e.ctrlKey && e.shiftKey) ? { ctrlKey: e.ctrlKey, shiftKey: e.shiftKey } : { ctrlKey: true };
                        this.eventArgs.info = info;
                    }
                    this.checkAction(obj);
                    const padding: number = this.getConnectorPadding(this.eventArgs);
                    this.getMouseEventArgs(this.currentPosition, this.eventArgs, this.eventArgs.source, padding);
                    //Bug 963160: Node Dimensions updates wrongly When Dragging Multiple Selected Nodes with Control Key Pressed
                    if (e.ctrlKey && this.diagram.lineRoutingModule && (this.diagram.constraints & DiagramConstraints.LineRouting) &&
                        (this.diagram.selectedItems.nodes.length + this.diagram.selectedItems.connectors.length) > 1) {
                        this.eventArgs.source = this.diagram.selectedItems as IElement;
                    }
                    this.updateCursor();
                    this.inAction = true;
                    this.initialEventArgs = null;
                    if (this.action === 'Drag' || this.action === 'Rotate') {
                        this.diagram.diagramActions = this.diagram.diagramActions | DiagramAction.Interactions;
                    }
                    //Bug 863516: Overview is not synced with diagram content while zoom-out the diagram.
                    //Checking page bounds before and after dragging node, and updating the overview rect if the page bounds modified after the drag.
                    const preDragBounds = this.diagram.scroller.getPageBounds();
                    //Bug 981347: Exception Occurs Randomly When Creating a Connector from a Port.
                    if (this.tool) {
                        this.mouseMoveExtend(e, obj);
                    }
                    const postDragBounds = this.diagram.scroller.getPageBounds();
                    if(obj && (preDragBounds.width !== postDragBounds.width ||
                        preDragBounds.height !== postDragBounds.height ||
                        preDragBounds.x !== postDragBounds.x ||
                        preDragBounds.y !== postDragBounds.y)){
                        if(this.diagram.views && (this.diagram.views as any).overview){
                            const overview = (this.diagram.views as any).overview;
                            overview.updateView(overview);
                        }
                    }
                }
                this.prevPosition = this.currentPosition;
                if (!this.isForeignObject(e.target as HTMLElement, true)) {
                    e.preventDefault();
                }
            }
        }
    }
    /* tslint:enable */

    private getContent(): string | HTMLElement {
        const isPrivateTooltip: number = ((this.hoverElement instanceof Node)
            && (this.hoverElement as Node).constraints & NodeConstraints.Tooltip) ||
            ((this.hoverElement instanceof Connector) && (this.hoverElement as Connector).constraints & ConnectorConstraints.Tooltip)
            || ((this.hoverElement instanceof PointPort || this.hoverElement instanceof PathPort)
                && (this.hoverElement as PointPort).constraints & PortConstraints.ToolTip) ||
                ((this.hoverElement instanceof ShapeAnnotation || this.hoverElement instanceof PathAnnotation)
                && (this.hoverElement as ShapeAnnotation | PathAnnotation).constraints & AnnotationConstraints.Tooltip);
        const node: NodeModel = this.hoverElement as Node;
        let childNode: NodeModel | ConnectorModel;
        if (node instanceof Node && node.children && node.children.length > 0) {
            childNode = this.findIntersectChild(node);
        }
        let content: string | HTMLElement = isPrivateTooltip ? this.hoverElement.tooltip.content :
            this.diagram.tooltip.content;
        content = childNode ? childNode.tooltip.content : content;
        return content;
    }

    private findIntersectChild(node: NodeModel): NodeModel | ConnectorModel {
        let childNode: NodeModel | ConnectorModel;
        const rect: Rect = new Rect(this.currentPosition.x, this.currentPosition.y, 8, 8);
        for (let i: number = 0; i < node.children.length; i++) {
            childNode = this.diagram.getObject(node.children[parseInt(i.toString(), 10)]);
            if (childNode.wrapper.outerBounds.intersects(rect)) {
                return childNode;
            }
        }
        return null;
    }

    private checkAutoScroll(e: PointerEvent | TouchEvent): void {
        const autoScrollPosition: string = this.startAutoScroll(e);
        if (!autoScrollPosition && this.doingAutoScroll) {
            this.doingAutoScroll = false;
            clearInterval(this.timeOutValue as number);
        } else if (autoScrollPosition) {
            if ((this.tool instanceof NodeDrawingTool || this.tool instanceof ConnectorDrawingTool
                || this.tool instanceof PolyLineDrawingTool || this.tool instanceof FreeHandTool || this.tool instanceof PolygonDrawingTool
                || this.tool instanceof MoveTool || this.tool instanceof ResizeTool
                || this.tool instanceof SelectTool || this.tool instanceof ConnectTool) && this.inAction) {
                // eslint-disable-next-line @typescript-eslint/no-this-alias
                const diagram: DiagramEventHandler = this;
                let delay: number = this.diagram.scrollSettings.autoScrollFrequency;
                if (delay < 10 || isNaN(delay)) {
                    delay = 100;
                }
                if (this.diagram.scrollSettings.canAutoScroll && autoScrollPosition && !this.doingAutoScroll) {
                    this.doingAutoScroll = true;
                    this.timeOutValue = setInterval(
                        (args: PointerEvent | TouchEvent) => {
                            diagram.doAutoScroll(autoScrollPosition, e, delay);
                        },
                        delay);
                }
            }
        } else {
            this.blocked = !(this.tool.mouseMove(this.eventArgs));
        }
    }
    /* tslint:disable */
    /** @private */
    public mouseUp(evt: PointerEvent): void {
        try {
            this.handleMouseUp(evt);
        } finally {
            this.diagram.endUnitGesture();
        }
    }

    private handleMouseUp(evt: PointerEvent): void {
        clearTimeout(this.timeOutTapHold);
        //Bug 914365: Node is not resizable using touch interaction
        this.touchArgs = undefined;
        this.diagram.diagramRenderer.touchMove = undefined;
        this.commandHandler.annotationRestrictDeltaValue = { x: 0, y: 0 };
        //EJ2-849817-Dropping nodes in swimlane does not consider as child in angular
        if (this.eventArgs && this.eventArgs.target && this.eventArgs.target !== this.hoverNode
            && this.eventArgs.target !== this.lastObjectUnderMouse) {
            this.hoverNode = this.eventArgs.target;
            this.lastObjectUnderMouse = this.eventArgs.target;
        }
        //Bug 881512: Wrapping of the connector annotation at run time not working properly.
        //To wrap the connector annotation text after the node rotated or dragged.
        let updateAnnotation = false;
        if(this.tool instanceof MoveTool || this.tool instanceof RotateTool){
            updateAnnotation = true;
        }
        this.checkFixedUserHandleEvent(DiagramEvent.onFixedUserHandleMouseUp, this.targetItem, this.previousTarget);
        this.checkUserHandleEvent(DiagramEvent.onUserHandleMouseUp);
        if (this.diagram.mode === 'SVG' && canVitualize(this.diagram)) {
            this.updateVirtualization();
        }
        const prevSelectedNodes: NodeModel[] = this.diagram.selectedItems.nodes;
        const prevSelectedConnectors: ConnectorModel[] = this.diagram.selectedItems.connectors;
        let unSelectLaneObj: boolean;
        this.diagram.previousSelectedObject = null;
        this.diagram.diagramRenderer.rendererActions =
            this.diagram.removeConstraints(this.diagram.diagramRenderer.rendererActions, RendererAction.DrawSelectorBorder);
        const touches: TouchList = (<TouchEvent & PointerEvent>evt).touches;
        if (this.isScrolling) {
            this.isScrolling = false; evt.preventDefault(); return;
        }
        if (!this.checkEditBoxAsTarget(evt) && (canUserInteract(this.diagram))
            || (canZoomPan(this.diagram) && !defaultTool(this.diagram))) {
            if (this.tool && (!(this.tool instanceof PolygonDrawingTool || this.tool instanceof PolyLineDrawingTool) ||
                ((this.tool instanceof PolygonDrawingTool || this.tool instanceof PolyLineDrawingTool)
                    && evt.detail === 2))) {
                if (!this.isForeignObject(evt.target as HTMLElement) && this.isMouseDown) {
                    document.getElementById(this.diagram.element.id + 'content').focus();
                }
                if (!this.inAction && evt.which !== 3) {
                    if (this.action === 'Drag') {
                        this.action = 'Select';
                        const oldSelectedValue
                            = (this.diagram.selectedItems.nodes.concat(this.diagram.selectedItems.connectors as NodeModel));
                        const objects: IElement[] = this.diagram.findObjectsUnderMouse(this.currentPosition);
                        const obj: IElement = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
                        let isMultipleSelect: boolean = true;
                        if ((!evt.ctrlKey && this.isMouseDown
                            && (this.diagram.selectedItems.nodes.length + this.diagram.selectedItems.connectors.length) > 1)
                            && evt.which === 1 && !canPreventClearSelection(this.diagram.diagramActions)) {
                            isMultipleSelect = false; this.commandHandler.clearSelection();
                        }
                        if (!isSelected(this.diagram, obj) || (!isMultipleSelect)) {
                            this.commandHandler.selectObjects([obj], undefined, oldSelectedValue);
                            //834641 - Support to unselect the diagram element that is already selected
                            if (this.diagram.selectedItems.canToggleSelection) {
                                const selectedObj: NodeModel[] = this.diagram.selectedItems.nodes;
                                if (selectedObj) {
                                    if ((selectedObj[0] as any).parentObj instanceof Lane) {
                                        unSelectLaneObj = true;
                                    }
                                } else if (this.diagram.selectedItems.connectors.length > 0) {
                                    unSelectLaneObj = true;
                                }
                            }
                        }
                    }
                }
                let avoidDropChildren: boolean = false;
                const pointerPosition: PointModel = this.currentPosition;
                const isOverlapReverted: boolean = this.resolveNodeOverlap();
                const history: HistoryLog = isOverlapReverted ? { hasStack: false, isPreventHistory: true } :
                    this.updateContainerProperties();
                if (this.eventArgs.actualObject && this.eventArgs.actualObject instanceof Node
                    && ((this.eventArgs.actualObject as Node).shape.type === 'Container' ||
                        ((this.eventArgs.actualObject.shape as BpmnShape).activity &&
                         (this.eventArgs.actualObject.shape as BpmnShape).activity.subProcess
                         && (this.eventArgs.actualObject.shape as BpmnShape).activity.subProcess.processes))) {
                    this.diagram.updateDiagramElementQuad();
                }
                let isGroupAction: boolean; this.addUmlNode();
                this.inAction = false; this.isMouseDown = false;
                //912163- Restricting node selection
                if (this.diagram.selectedObject.helperObject) {
                    this.diagram.ignoreMouseUpSelection = true;
                    isGroupAction = isOverlapReverted ? false : this.updateContainerBounds();
                }
                if (this.tool && (this.tool.prevPosition || this.tool instanceof LabelTool)) {
                    this.eventArgs.position = this.currentPosition;
                    const padding: number = this.getConnectorPadding(this.eventArgs);
                    this.getMouseEventArgs(this.currentPosition, this.eventArgs, this.eventArgs.source, padding);
                    const ctrlKey: boolean = this.isMetaKey(evt);
                    if (ctrlKey || evt.shiftKey) {
                        const info: Info = (ctrlKey && evt.shiftKey) ? { ctrlKey: ctrlKey, shiftKey: evt.shiftKey } :
                            { ctrlKey: true };
                        this.eventArgs.info = info;
                    }
                    if (this.diagram.diagramActions & DiagramAction.Interactions) {
                        this.diagram.diagramActions = this.diagram.diagramActions & ~DiagramAction.Interactions;
                    }
                    this.eventArgs.clickCount = evt.detail;

                    if (isOverlapReverted) {
                        this.tool.mouseUp(this.eventArgs);
                    } else if (this.diagram.selectedObject.helperObject &&
                        (this.tool instanceof MoveTool || this.tool instanceof ResizeTool)) {
                        if (this.diagram.selectedObject.actualObject &&
                            (this.diagram.selectedObject.actualObject as Node).parentId !== '') {
                            const parentNode: Node = this.diagram.getObject(
                                (this.diagram.selectedObject.actualObject as Node).parentId) as Node;
                            if (parentNode && parentNode.isLane) {
                                this.commandHandler.isContainer = true;
                            }
                        }
                        avoidDropChildren = this.diagram.lineRoutingModule
                            && this.diagram.nameTable['helper'] && this.eventArgs.target && (this.eventArgs.target as Node).isLane
                            && ((this.eventArgs.source instanceof Selector && (this.eventArgs.source as Selector).nodes.length > 0
                                && ((this.eventArgs.source as Selector).nodes[0] as Node).parentId === '') || ((this.eventArgs.source as Node).parentId === ''));
                        if (avoidDropChildren) {
                            this.diagram.diagramActions = this.diagram.diagramActions | DiagramAction.PreventLaneContainerUpdate;
                        }
                        this.tool.mouseUp(this.eventArgs, history.isPreventHistory);
                    } else {
                        //834641 - Support to unselect the diagram element that is already selected
                        if (this.diagram.selectedItems.canToggleSelection) {
                            let isGroupObj: boolean;
                            let isMultiSelect: boolean;
                            if (this.diagram.selectedItems.nodes.length > 0) {
                                for (let i: number = 0; i < this.diagram.selectedItems.nodes.length; i++) {
                                    const swimlane: boolean = ((this.diagram.selectedItems.nodes[parseInt(i.toString(), 10)] as Node).isLane
                                        || (this.diagram.selectedItems.nodes[parseInt(i.toString(), 10)] as Node).isPhase);
                                    if (!swimlane) {
                                        if ((!((this.diagram.selectedItems.nodes[parseInt(
                                            i.toString(), 10)] as any).parentObj instanceof Lane
                                            || (this.diagram.selectedItems.nodes[parseInt(
                                                i.toString(), 10)] as any).parentObj instanceof Phase))) {
                                            isGroupObj = (this.diagram.selectedItems.nodes[parseInt(i.toString(), 10)] as Node).parentId !== '' ? true : false;
                                        }
                                    }
                                }
                            }
                            const currSelectedNodes: NodeModel[] = this.diagram.selectedItems.nodes;
                            for (let i: number = 0; i < prevSelectedNodes.length; i++) {
                                if ((prevSelectedNodes.length > 1 && currSelectedNodes[0].id
                                    === prevSelectedNodes[parseInt(i.toString(), 10)].id) || prevSelectedConnectors.length > 0) {
                                    isMultiSelect = true;
                                }
                            }
                            if (!this.isSwimlaneSelected && !unSelectLaneObj && !isMultiSelect && this.tool instanceof MoveTool &&
                                this.currentAction === 'Select' && (!isGroupObj || this.diagram.selectedItems.connectors.length > 0)) {
                                this.commandHandler.clearSelection(true);
                            }
                        }
                        if (this.diagram.constraints & DiagramConstraints.AutomaticPortCreation && evt.ctrlKey) {
                            this.createPortAutomaticallyAndActivateTool(false);
                        }
                        this.isSwimlaneSelected = false;
                        // 948882: Improper Selection Behavior When Node Drag Constraint is Disabled
                        if (this.tool && this.tool instanceof SelectTool) {
                            this.tool.mouseUp(this.eventArgs, evt.button);
                        } else if (this.tool) {
                            this.tool.mouseUp(this.eventArgs);
                        }
                        if (this.diagram.constraints & DiagramConstraints.AutomaticPortCreation && evt.ctrlKey) {
                            this.deletePortAutomatically();
                        }
                        if (this.diagram.checkMenu && (window.navigator.userAgent.indexOf('Linux') !== -1 || window.navigator.userAgent.indexOf('X11') !== -1)) {
                            if (!evt.pageY && (evt instanceof TouchEvent) && evt.changedTouches) {
                                window.getSelection().removeAllRanges();
                                this.diagram.contextMenuModule.contextMenu.open(evt.changedTouches[0].pageY,
                                                                                evt.changedTouches[0].pageX, this.diagram.element);
                                evt.preventDefault();
                            } else {
                                this.diagram.contextMenuModule.contextMenu.open(evt.pageY, evt.pageX, this.diagram.element);
                            }
                            this.diagram.checkMenu = false;
                        }
                    }
                    if (history.hasStack) { this.diagram.endGroupAction(); }
                }
                if (isGroupAction) { this.diagram.endGroupAction(); }
                if (!isOverlapReverted) {
                    this.updateContainerBounds(true);
                }
                if (this.eventArgs.clickCount !== 2 && !isOverlapReverted) {
                    if (this.action !== 'Select') {
                        this.commandHandler.updateSelectedNodeProperties(this.eventArgs.source);
                    }
                    if (avoidDropChildren) {
                        this.diagram.diagramActions = this.diagram.diagramActions & ~DiagramAction.PreventLaneContainerUpdate;
                        const nodes: NodeModel[] = this.eventArgs.source instanceof Selector
                            ? (this.eventArgs.source as Selector).nodes : [this.eventArgs.source as Node];
                        if (nodes) {
                            for (let i = 0; i < nodes.length; i++) {
                                if (!nodes[parseInt(i.toString(), 10)].container) {
                                    this.commandHandler.dropChildToContainer(this.eventArgs.target, nodes[parseInt(i.toString(), 10)]);
                                    this.commandHandler.renderContainerHelper(nodes[parseInt(i.toString(), 10)]);
                                }
                            }
                        }
                    }
                }
                if (this.diagram.selectedObject && this.diagram.selectedObject.helperObject) {
                    //Bug 884946: Undo redo not working for swimlane child node's label edit.
                    //committed to remove the diagram actions public method when actual object is inside swimlane.
                    const isInsideLane = this.isSwimlaneChild(this.diagram.selectedObject.actualObject);
                    //isSwimlaneChildHelper is used to check whether the helper object is child's helper of lane's helper. if it is lane's helper then we should not remove the DiagramAction.PublicMethod from diagram actions.
                    //If we remove the DiagramAction.PublicMethod from diagram actions then undo redo will not work properly after dropping child from diagram to swimlane.
                    const isSwimlaneChildHelper = this.diagram.selectedObject.actualObject &&
                    this.diagram.selectedObject.actualObject.width === this.diagram.selectedObject.helperObject.width &&
                    this.diagram.selectedObject.actualObject.height === this.diagram.selectedObject.helperObject.height;
                    const umlObject: NodeModel = this.diagram.selectedObject.actualObject as NodeModel;
                    const isUmlHelper: boolean = !!umlObject && ((umlObject instanceof Node && umlObject.shape.type === 'UmlClassifier') ||
                        isUmlMember(umlObject, this.diagram));
                    this.diagram.remove(this.diagram.selectedObject.helperObject);
                    if (isUmlHelper) {
                        // Removing the drag helper sets PublicMethod; no property change clears it for a UML classifier or its
                        // members, and the next text edit would not be recorded in the history.
                        this.diagram.diagramActions = this.diagram.diagramActions & ~DiagramAction.PublicMethod;
                    }
                    if(this.commandHandler.isTargetSubProcess(this.diagram.selectedObject.actualObject) && (this.diagram.selectedObject.actualObject as Node).parentId === ''){
                        this.swapProcessChildInDom(this.diagram.element.id+'_diagramLayer', this.diagram.selectedObject.actualObject);
                    }
                    this.diagram.selectedObject = { helperObject: undefined, actualObject: undefined };
                    // EJ2-42605 - Annotation undo redo not working properly if the line routing is enabled committed by sivakumar sekar
                    // committed to remove the diagram actions public method when line routing is enabled
                    // eslint-disable-next-line
                    if ((this.diagram.diagramActions & DiagramAction.PublicMethod) && (this.diagram.constraints & DiagramConstraints.LineRouting) || (isInsideLane && isSwimlaneChildHelper)) {
                        this.diagram.diagramActions = this.diagram.diagramActions & ~DiagramAction.PublicMethod;
                    }
                }
                this.currentPosition = pointerPosition;
                this.blocked = false;
                if (this.hoverElement) {
                    let portVisibility: PortVisibility = PortVisibility.Connect;
                    if (isSelected(this.diagram, this.hoverElement)) { portVisibility |= PortVisibility.Hover; }
                    this.diagram.updatePortVisibility(this.hoverElement as Node, portVisibility, true);
                    this.hoverElement = null;
                }
                this.touchStartList = null; this.touchMoveList = null;
                if (!(this.tool instanceof TextDrawingTool)) { this.tool = null; }
            }
            if (!touches) { evt.preventDefault(); }
            this.diagram.currentDrawingObject = undefined; const selector: SelectorModel = this.diagram.selectedItems;
            let disbleRenderSelector: boolean = false;
            if (this.commandHandler.isUserHandle(this.currentPosition)) {
                if (this.isForeignObject(evt.target as HTMLElement)) {
                    disbleRenderSelector = true;
                }
            }
            if (!this.inAction && selector.wrapper && selector.userHandles.length > 0 && !disbleRenderSelector) {
                this.diagram.renderSelector(true);
            }
            if (!this.inAction && !this.diagram.currentSymbol && this.eventArgs) {
                /**
                 *
                 * EJ2-45543 Provide Event support to notify the port click
                 */
                const targetObject = this.getTargetElement();
                //909624: click event for fixed user handle notifies node as its element.
                const arg: IClickEventArgs | IBlazorClickEventArgs = {
                    element: (targetObject.target instanceof PointPort || targetObject.target instanceof PathPort ||
                        targetObject.target instanceof UserHandle || targetObject.target instanceof NodeFixedUserHandle ||
                        targetObject.target instanceof ConnectorFixedUserHandle )
                        ? targetObject.target : cloneBlazorObject(this.eventArgs.source) || cloneBlazorObject(this.diagram),
                    position: cloneBlazorObject(this.eventArgs.position), count: evt.detail,
                    actualObject: cloneBlazorObject(this.eventArgs.actualObject),
                    button: (evt.button === 0) ? 'Left' : (evt.button === 1) ? 'Middle' : 'Right'
                };
                //Removed isBlazor code
                if (this.diagram.tool !== DiagramTools.ZoomPan) {
                    this.diagram.triggerEvent(DiagramEvent.click, arg);
                }
            }
            this.eventArgs = {};
        }
        this.diagram.diagramActions = this.diagram.diagramActions & ~DiagramAction.PreventLaneContainerUpdate;
        if (updateAnnotation) {//1033268: Duplicate historyChange Events Undo/Redo with Line Routing
            if (this.diagram.lineRoutingModule && (this.diagram.constraints & DiagramConstraints.LineRouting)) {
                this.diagram.protectPropertyChange(true);
            }
            this.updateAnnotation(this.diagram.selectedItems);
            if (this.diagram.lineRoutingModule && (this.diagram.constraints & DiagramConstraints.LineRouting)) {
                this.diagram.protectPropertyChange(false);
            }
        }
        // 920132: Node Interactions Cause Previously Deleted Nodes to Reappear
        this.previousElement = null;
        this.eventArgs = {}; this.diagram.commandHandler.removeStackHighlighter();// end the corresponding tool
    }
    //To check whether the node is child of swimlane or not.
    private isSwimlaneChild(node: NodeModel): boolean {
        if (node.shape && node.shape.type !== 'SwimLane') {
            const parent = this.diagram.nameTable[(node as Node).parentId];
            if (!parent) {
                return false;
            }
            const swimlane = parent.parentId ? this.diagram.nameTable[parent.parentId] : parent;
            return swimlane && swimlane.shape && swimlane.shape.type === 'SwimLane';
        } else {
            return false;
        }
    }
    // To wrap connector annotation text based on the connector length.
    private updateAnnotation (selectedItems: SelectorModel){
        const nodes = selectedItems.nodes;
        if(nodes.length > 0){
            for(let i:number = 0; i < nodes.length; i++){
                const node:NodeModel = nodes[parseInt(i.toString(), 10)];
                this.diagram.updateConnectorEdges(node as Node);
            }
        }
    }

    // Adding child node of sub process in the diagram layer after the subprocess dropped out from swimlane to diagram.
    private swapProcessChildInDom(diagramLayerId: string, node: NodeModel): void {
        const diagramLayer = document.getElementById(diagramLayerId);
        if ((node.shape as BpmnShape).activity.subProcess.processes) {
            for (let i: number = 0; i < (node.shape as BpmnShape).activity.subProcess.processes.length; i++) {
                const child = document.getElementById((node.shape as BpmnShape).activity.subProcess.processes[parseInt(i.toString(), 10)] + '_groupElement');
                if (child) {
                    diagramLayer.appendChild(child);
                }
            }
        }
    }
    /**
     * return the clicked element such as node/connector/port/diagram
     */
    private getTargetElement (){
        let target: NodeModel | ConnectorModel | PointPortModel | ShapeAnnotationModel | PathAnnotationModel;
        const objects: IElement[] = this.objectFinder.findObjectsUnderMouse(this.currentPosition, this.diagram,
                                                                            this.eventArgs, null, this.action);
        const obj: IElement = this.objectFinder.findObjectUnderMouse(this.diagram, objects, this.action,
                                                                     this.inAction, this.eventArgs, this.currentPosition);
        //909623: click the user handle of a node, click event triggered. the element is diagram instead of fixed user handle.
        if (this.previousAction !== 'None' && this.diagram.selectedItems.userHandles){
            for (let i = 0; i < this.diagram.selectedItems.userHandles.length; i++) {
                const userHandle : UserHandleModel = this.diagram.selectedItems.userHandles[parseInt(i.toString(), 10)];
                if (this.previousAction === userHandle.name) {
                    target = userHandle;
                }
            }
        }
        let sourceElement: DiagramElement = null;
        if (obj !== null) {
            sourceElement = this.diagram.findElementUnderMouse(obj, this.currentPosition, this.diagram);
            if (sourceElement) {
                target = this.commandHandler.findTarget(sourceElement, obj);
            }
        } const targetObject = {
            'obj': obj,
            'sourceElement' : sourceElement,
            'target' : target
        };
        return targetObject;
    }
    /* tslint:enable */

    private getConnectorPadding(eventArgs: MouseEventArgs): number {
        let padding: number;
        const targetObject: SelectorModel = eventArgs.source;
        if (targetObject && (targetObject instanceof Selector) && targetObject.connectors.length) {
            const selectedConnector: ConnectorModel = targetObject.connectors[0];
            padding = (selectedConnector.constraints & ConnectorConstraints.ConnectToNearByPort) ? selectedConnector.connectionPadding : 0;
        }
        else if (targetObject && (targetObject instanceof Connector) && this.action === 'PortDraw' && (this.tool instanceof ConnectorDrawingTool)) {
            if (targetObject.constraints & ConnectorConstraints.ConnectToNearByPort) {
                padding = targetObject.connectionPadding;
            }
        }
        return padding || 0;
    }

    private isConnectorEndTargetAction(): boolean {
        return this.action === 'ConnectorSourceEnd' || this.action === 'ConnectorTargetEnd' ||
            this.action === 'Draw' || this.action === 'PortDraw';
    }

    /**
     * Returns the hit padding of a port: the connection padding of the connector when ConnectToNearByPort is enabled,
     * or, when zoomed out, the padding that keeps the port's on-screen hit area at its 100% zoom size, whichever is larger.
     *
     * @param {DiagramElement} portElement - The port wrapper.
     * @param {number} zoom - The current zoom factor.
     * @param {number} connectionPadding - The connection padding of the connector being dragged.
     * @returns {number} The hit padding in diagram units.
     */
    private getPortHitPadding(portElement: DiagramElement, zoom: number, connectionPadding: number): number {
        let zoomPadding: number = 0;
        if (zoom > 0 && zoom < 1) {
            const size: number = Math.max(portElement.actualSize.width || 0, portElement.actualSize.height || 0);
            zoomPadding = size * (1 / zoom - 1) / 2;
        }
        return Math.max(connectionPadding, zoomPadding);
    }

    /**
     * Finds the connectable port nearest to the mouse while a connector end is dragged or a connector is drawn.
     *
     * @param {IElement} source - The selector or the connector being drawn.
     * @param {IElement} currentObj - The target object resolved by the default hit test.
     * @param {DiagramElement} currentWrapper - The target element resolved by the default hit test.
     * @returns {{ obj: IElement, wrapper: DiagramElement }} The nearest port and its owner, or null when no port is in reach.
     */
    private findNearestPortUnderMouse(
        source: IElement, currentObj: IElement, currentWrapper: DiagramElement): { obj: IElement, wrapper: DiagramElement } {
        const connector: Connector = (source instanceof Selector) ? (source.connectors.length === 1 && source.nodes.length === 0 ?
            this.diagram.nameTable[source.connectors[0].id] as Connector : null) : (source instanceof Connector ? source : null);
        if (!connector || !(connector instanceof Connector)) {
            return null;
        }
        const position: PointModel = this.currentPosition;
        const zoom: number = (this.diagram.scroller && this.diagram.scroller.currentZoom) || 1;
        const connectionPadding: number = (connector.constraints & ConnectorConstraints.ConnectToNearByPort) ?
            (connector.connectionPadding || 0) : 0;
        const reach: number = 50 / Math.min(zoom, 1) + connectionPadding;
        const objects: Object[] = this.diagram.spatialSearch.findObjects(
            new Rect(position.x - reach, position.y - reach, reach * 2, reach * 2));
        const connectFlags: number = PortConstraints.InConnect | PortConstraints.OutConnect;
        let best: { obj: IElement, wrapper: DiagramElement } = null;
        let bestDistance: number = Number.MAX_VALUE;
        let bestCenterDistance: number = Number.MAX_VALUE;
        for (const item of objects) {
            const element: Node | Connector = item as Node | Connector;
            if (element === connector || !element.wrapper || !element.wrapper.visible || !element.ports || !element.ports.length
                || !canEnablePointerEvents(element, this.diagram)) {
                continue;
            }
            const layer: LayerModel = this.diagram.commandHandler.getObjectLayer(element.id);
            if (!layer || layer.lock || !layer.visible) {
                continue;
            }
            for (const port of element.ports as PortModel[]) {
                if (!(port.constraints & connectFlags)) {
                    continue;
                }
                let portElement: DiagramElement = null;
                for (const child of element.wrapper.children) {
                    if (child.id === element.id + '_' + port.id) {
                        portElement = child;
                        break;
                    }
                }
                if (!portElement || !portElement.outerBounds) {
                    continue;
                }
                const bounds: Rect = portElement.outerBounds;
                const dx: number = Math.max(bounds.left - position.x, 0, position.x - bounds.right);
                const dy: number = Math.max(bounds.top - position.y, 0, position.y - bounds.bottom);
                const distance: number = Math.sqrt(dx * dx + dy * dy);
                if (distance > this.getPortHitPadding(portElement, zoom, connectionPadding)) {
                    continue;
                }
                const centerDistance: number = Point.findLength(position, { x: bounds.center.x, y: bounds.center.y });
                if (distance < bestDistance || (distance === bestDistance && centerDistance < bestCenterDistance)) {
                    best = { obj: element as IElement, wrapper: portElement };
                    bestDistance = distance;
                    bestCenterDistance = centerDistance;
                }
            }
        }
        // A port of another object does not override the current target unless the mouse is inside that port.
        if (best && currentObj && currentWrapper && best.obj !== currentObj && bestDistance > 0) {
            return null;
        }
        return best;
    }

    public addSwimLaneObject(selectedNode: NodeModel): void {
        let swimlaneNode: NodeModel; let targetNode: NodeModel; let shape: SwimLaneModel; let value: number; let canInsert: boolean;
        let index: number = 0; let offset: number;
        const actualShape: SwimLaneModel = (selectedNode.shape as SwimLaneModel);
        const objects: IElement[] = this.objectFinder.findObjectsUnderMouse(
            this.currentPosition, this.diagram, this.eventArgs, null, this.action);
        if (!targetNode) {
            targetNode = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
        }
        this.diagram.clearSelectorLayer();
        if (targetNode && !((targetNode as Node).isLane || (targetNode as Node).isPhase || (targetNode as Node).isHeader)) {
            for (let i: number = 0; i < objects.length; i++) {
                const laneNode: Node = this.diagram.nameTable[(objects[parseInt(i.toString(), 10)] as NodeModel).id];
                if (laneNode.isLane || laneNode.isPhase || laneNode.isHeader) { targetNode = laneNode; }
            }
        }
        if (targetNode && (actualShape.isPhase || (actualShape.isLane && (targetNode as SwimLaneModel).isLane))) {
            const id: string = (targetNode as Node).parentId;
            swimlaneNode = this.diagram.nameTable[`${id}`];
        }
        let orientationSwap: string = null;
        if (swimlaneNode) {
            shape = (swimlaneNode.shape as SwimLaneModel);
            canInsert = (actualShape.isLane) ? actualShape.orientation === shape.orientation :
                actualShape.orientation !== shape.orientation;
            if (actualShape.isLane && actualShape.orientation !== shape.orientation) {
                canInsert = true;
                orientationSwap = actualShape.orientation === 'Horizontal' ? 'height' : 'width';
            }
        }
        if (canInsert && (targetNode as Node)) {
            if (shape && shape.header && (shape as SwimLane).hasHeader && shape.orientation === 'Horizontal') { index = 1; }
            if (shape.phases && shape.phases.length > 0) { index += 1; }
            if (actualShape.isPhase) {
                if (shape.orientation === 'Horizontal') {
                    offset = this.currentPosition.x - swimlaneNode.wrapper.bounds.x;
                } else {
                    offset = this.currentPosition.y - (swimlaneNode.wrapper.bounds.y +
                             ((shape as SwimLane).hasHeader ? shape.header.height : 0));
                }
                const phases: PhaseModel = { id: randomId(), initialOffset: offset, offset: offset, header: { annotation: {
                    content: actualShape.phases[0].header  === undefined ? 'Phase' : actualShape.phases[0].header.annotation.content,
                    style: actualShape.phases[0].header === undefined ? {} : actualShape.phases[0].header.annotation.style
                } },
                //882239 - Fill color not applied properly while adding phase at runtime
                style: actualShape.phases[0] === undefined ? {} : actualShape.phases[0].style } as PhaseModel;
                this.diagram.addPhases(swimlaneNode, [phases]);
            } else {
                //const laneHeight: number = actualShape.lanes[0].header.height;
                const lane: LaneModel = {
                    id: randomId(), style: actualShape.lanes[0].style,
                    //Bug 912452: Disable canMove for lane symbol won't work when its tried to swap after its addition to swimlane
                    //Added canMove property to lane symbol which is dropped from symbol palette.
                    canMove: actualShape.lanes[0].canMove,
                    header: {
                        annotation: {
                            content: actualShape.lanes[0].header.annotation.content,
                            style: actualShape.lanes[0].header.annotation.style
                        },
                        style: actualShape.lanes[0].header.style
                    }
                } as LaneModel;
                const orientation: boolean = (actualShape.orientation === 'Horizontal') ? true : false;
                // eslint-disable-next-line @typescript-eslint/no-unused-expressions
                orientation ? lane.height = actualShape.lanes[0].height : lane.width = actualShape.lanes[0].width;
                if (shape.orientation === 'Horizontal') {
                    // Horizontal: lanes are addressed by rowIndex. Subtract the header/phase row
                    // offset later via `value - index` to get the lane-array index expected by
                    // `addLanes`. Use `|| 0` so a phase-less no-header swimlane whose target lane
                    // sits at rowIndex 0 does not fall through to a wrong-axis parent lookup.
                    value = (targetNode as Node).rowIndex || 0;
                    if (targetNode.wrapper.offsetY < this.currentPosition.y) { value += 1; }
                } else {
                    // Vertical: lanes are addressed by columnIndex in the grid. Mirror
                    // `findLaneIndex` (swim-lane-util.ts) and subtract the phase column offset
                    // to get the lane-array index directly. The previous code fell back to
                    // `nameTable[parentId].columnIndex` which is undefined for the swimlane
                    // node itself, causing `Cannot read properties of undefined (reading
                    // 'header')` when the target lane was at columnIndex 0 (the first lane of a
                    // phase-less vertical swimlane). The `|| 0` also avoids the falsy-zero
                    // trap where `columnIndex === 0` is a valid index.
                    const phaseColOffset: number = (shape.phaseSize && shape.phases && shape.phases.length > 0) ? 1 : 0;
                    const targetLaneIndex: number = ((targetNode as Node).columnIndex || 0) - phaseColOffset;
                    // Map drop side to the splice insertion index for `shape.lanes[]`:
                    //   left-of-center  -> insert BEFORE the target lane (targetLaneIndex)
                    //   right-of-center -> insert AFTER the target lane  (targetLaneIndex + 1)
                    // Clamp to the valid `shape.lanes` range so first-lane left drops and
                    // last-lane right drops (or out-of-grid drops) cannot produce -1 or an
                    // out-of-bounds index that crashes `laneCollection` downstream.
                    value = (this.currentPosition.x < targetNode.wrapper.bounds.center.x)
                        ? targetLaneIndex
                        : targetLaneIndex + 1;
                    value = Math.max(0, Math.min(value, shape.lanes.length));
                }
                if (value >= 0 && value < shape.lanes.length) {
                    lane.header.width = shape.lanes[parseInt(value.toString(), 10)].header.width;
                    lane.header.height = shape.lanes[parseInt(value.toString(), 10)].header.height;
                } else {
                    //EJ2-64457 - Not able to add lane in the existing vertical swimlane.
                    // When `value` is out of bounds (e.g. drop before the first lane, or the
                    // existing `value - index` math is negative), copy header dimensions from
                    // the nearest valid lane so the new lane does not throw on a negative index.
                    let ind: number;
                    if (shape.orientation === 'Horizontal') {
                        ind = targetNode.rowIndex < 3 ? 0 : Math.max(0, value - index - 1);
                    } else {
                        ind = Math.max(0, value - 1);
                    }
                    const safeInd: number = Math.min(ind, shape.lanes.length - 1);
                    lane.header.width = shape.lanes[parseInt(safeInd.toString(), 10)].header.width;
                    lane.header.height = shape.lanes[parseInt(safeInd.toString(), 10)].header.height;
                }
                //Bug 879093: Incorrect helperguide for vertical and horizontal swim lanes.
                //With below code, we swap the height and width property of lane based on orientationSwap value.
                if (orientationSwap) {
                    if (orientationSwap === 'height') {
                        lane.width = lane.height;
                        delete lane.height;
                    } else {
                        lane.height = lane.width;
                        delete lane.width;
                    }
                }
                this.diagram.addLanes(swimlaneNode, [lane], shape.orientation === 'Horizontal' ? value - index : value);
            }
            this.commandHandler.select(swimlaneNode);
        } else if (actualShape.isLane) {
            const swimLaneobj: NodeModel = {
                id: randomId(), width: selectedNode.width, height: selectedNode.height, addInfo: selectedNode.addInfo,
                shape: {
                    type: 'SwimLane',
                    header: {
                        //864525-Issue in updating swimlane header properties dynamically
                        annotation: {
                            content: actualShape.header === undefined ? 'Header' : actualShape.header.annotation.content,
                            style: actualShape.header === undefined ? {} : actualShape.header.annotation.style
                        },
                        height: 50,
                        style: actualShape.header ? actualShape.header.style : actualShape.lanes[0].header.style
                    },
                    phases: [{
                        id: randomId(),
                        //864555-Issue in updating swimlane phase properties dynamically
                        header: {
                            annotation: {
                                content: actualShape.phases === undefined ? 'Phase' : actualShape.phases[0].header === undefined
                                    ? 'Phase' : actualShape.phases[0].header.annotation.content,
                                style: actualShape.phases === undefined ? {} : actualShape.phases[0].header === undefined
                                    ? {} : actualShape.phases[0].header.annotation.style
                            },
                            style: actualShape.phases === undefined ? {} : actualShape.phases[0].header === undefined
                                ? {} : actualShape.phases[0].header.style
                        },
                        style: actualShape.phases === undefined ? {} : actualShape.phases[0].style
                    }],
                    lanes: [{
                        id: randomId(), height: selectedNode.height, width: selectedNode.width, style: actualShape.lanes[0].style,
                        //Bug 912452: Disable canMove for lane symbol won't work when its tried to swap after its addition to swimlane
                        //Added canMove property to lane symbol which is dropped from symbol palette.
                        canMove: actualShape.lanes[0].canMove,
                        header: {
                            annotation: {
                                content: actualShape.lanes[0].header.annotation.content,
                                style: actualShape.lanes[0].header.annotation.style
                            },
                            style: actualShape.lanes[0].header.style
                        }
                    }], orientation: actualShape.orientation
                }
            } as NodeModel;
            if (actualShape.orientation === 'Vertical') { swimLaneobj.width += 20; }
            swimLaneobj.offsetX = this.currentPosition.x + (swimLaneobj.width / 2);
            swimLaneobj.offsetY = this.currentPosition.y + (swimLaneobj.height / 2);
            //Bug 853721: Grid lines remain hidden when lane fill is set to transparent.
            // Added below code to set swimlane style for dropped swimlane.
            swimLaneobj.style = selectedNode.style;
            this.diagram.add(swimLaneobj);
        }
    }

    /** @private */
    public mouseLeave(evt: PointerEvent): void {
        //Define what has to happen on mouse leave
        let isOverlapReverted: boolean = false;
        if (this.tool && this.inAction) {
            isOverlapReverted = this.resolveNodeOverlap();
            this.tool.mouseLeave(this.eventArgs);
            this.diagram.endUnitGesture();
        }
        if (this.diagram.selectedObject.helperObject && !isOverlapReverted) {
            this.updateContainerProperties();
            const isGroupAction: boolean = this.updateContainerBounds();
            if (isGroupAction) {
                this.diagram.endGroupAction();
            }
        }
        if (this.eventArgs && this.eventArgs.source) {
            this.diagram.updatePortVisibility(this.eventArgs.source as Node, PortVisibility.Hover, true);
            this.hoverElement = null;
        }
        if (this.eventArgs && !this.eventArgs.source && this.hoverElement) {
            this.hoverElement = null;
        }
        if (this.tool instanceof ConnectTool && this.eventArgs && this.eventArgs.target && this.eventArgs.target instanceof Node) {
            this.diagram.updatePortVisibility(this.eventArgs.target as Node, PortVisibility.Hover | PortVisibility.Connect, true);
            this.hoverElement = null;
        }
        const selector: SelectorModel = this.diagram.selectedItems;
        if (selector && selector.wrapper) {
            if (!(selectionHasConnector(this.diagram, selector as Selector))) {
                this.diagram.renderSelector(true);
            }
        }
        if (this.diagram.diagramActions & DiagramAction.Interactions || this.diagram.diagramActions & DiagramAction.ToolAction) {
            this.diagram.diagramActions = this.diagram.diagramActions & ~DiagramAction.ToolAction;
        }
        this.isMouseDown = false;
        this.focus = false;
        this.touchStartList = null;
        this.touchMoveList = null;
        this.elementLeave();
        this.commandHandler.removeSnap();
        this.inAction = false;
        this.eventArgs = {};
        if (this.diagram.selectedObject && this.diagram.selectedObject.helperObject) {
            this.diagram.remove(this.diagram.selectedObject.helperObject);
            this.diagram.selectedObject = { helperObject: undefined, actualObject: undefined };
        }
        this.tool = null;
        removeRulerMarkers();
        if (this.action === 'Rotate') {
            this.diagram.diagramCanvas.classList.remove('e-diagram-rotate');
        }
        evt.preventDefault();
    }
    /** @private */
    public mouseWheel(evt: WheelEvent): void {
        this.diagram.blazorActions |= BlazorAction.interaction;
        // EJ2-64831 - Need to provide support to override the mousewheel event
        const arg: IMouseWheelEventArgs = {
            event: evt,
            cancel: false
        };
        this.diagram.triggerEvent(DiagramEvent.mouseWheel, arg);
        if (!arg.cancel) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            let up: boolean = ((evt as any).wheelDelta > 0 || -40 * evt.detail > 0) ? true : false;
            // ---- SAFARI TRACKPAD PINCH FIX (non-breaking) ----
            const isSafari: boolean = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
            // For macOS pinch zoom, Safari sends inverted wheelDelta but correct deltaY
            // Safari trackpad zoom on Mac
            if (isSafari && evt.ctrlKey && typeof evt.deltaY === 'number') {
                // Standard rule:
                // deltaY < 0 → zoom IN
                // deltaY > 0 → zoom OUT
                up = evt.deltaY < 0;
            }
            const mousePosition: PointModel = this.getMousePosition(evt);
            this.commandHandler.closeTooltip();
            const ctrlKey: boolean = this.isMetaKey(evt);
            if (ctrlKey) {
                // SF-362356 - Command below line to implement smooth scroll in diagram.
                // this.diagram.zoom(up ? (1.2) : 1 / (1.2), mousePosition);
                // EJ2-59803 - Added the below code to get the zoom factor value from scroll settings and
                // set it to zoomFactor args in zoomTo method.
                // 1026985 - Trackpad zoom interaction is non linear and uncontrollable in Diagram component
                // Detect trackpad vs mouse wheel for Ctrl+scroll zoom
                const normalizedDeltaY: number = evt.deltaY !== undefined ? evt.deltaY : 0;
                const isTrackpadZoom: boolean = evt.isTrusted && Math.abs(normalizedDeltaY) < 95;
                //1031154-Mozilla Firefox CTRL + Mouse Wheel Zoom Performance
                const isFireFox: boolean = navigator.userAgent.toLowerCase().includes('firefox');
                // Use zoomfactor/6 for trackpad for more linear zooming action.
                const zoomFactor: number = (isTrackpadZoom && !isFireFox) ? (this.diagram.scrollSettings.zoomFactor / 6)
                    : this.diagram.scrollSettings.zoomFactor;
                if (up) {
                    this.diagram.zoomTo({ type: 'ZoomIn', zoomFactor: zoomFactor, focusPoint: mousePosition });
                }
                else {
                    this.diagram.zoomTo({ type: 'ZoomOut', zoomFactor: zoomFactor, focusPoint: mousePosition });
                }
                evt.preventDefault();
            } else {
                const horizontalOffset: number = this.diagram.scroller.horizontalOffset;
                const verticalOffset: number = this.diagram.scroller.verticalOffset;
                // DIAGRAM-NAV-011 (SCROLL-010): configurable mouse-wheel scroll step, resolved
                // once per qualifying wheel event. A finite value greater than zero is effective;
                // any other value falls back to the default of 10 for this event. The stored
                // property value is never rewritten and no warning or exception is raised.
                const configuredStep: number = this.diagram.scrollSettings.mouseWheelScrollStep;
                const scrollStep: number = Number.isFinite(configuredStep) && configuredStep > 0 ? configuredStep : 10;
                let change: number = up ? scrollStep : -scrollStep;
                //1010829: Different scroll speed between Chrome and Firefox in Diagram
                //Normalize Firefox wheel delta (DOMMouseWheel / detail) so scroll speed matches other browsers. Map Firefox "detail" to a uniform step
                if (Browser && Browser.info && Browser.info.name === 'mozilla') {
                    // prefer legacy detail
                    const detail: number = (evt as any).detail || 0;
                    if (detail) {
                        // Treat any non-zero detail as one wheel "click" and map to ±scrollStep
                        change = detail > 0 ? -scrollStep : scrollStep;
                    }
                }
                if (this.tool && (this.tool instanceof PolygonDrawingTool || this.tool instanceof PolyLineDrawingTool)) {
                    this.eventArgs = {};
                    this.getMouseEventArgs(mousePosition, this.eventArgs);
                    this.eventArgs.position = mousePosition;
                    this.tool.mouseWheel(this.eventArgs);
                }
                this.diagram.scrollActions |= ScrollActions.Interaction;
                const canMouseWheel: boolean = true;
                // Normalize delta values so browsers that don't provide deltaX/deltaY (eg. Firefox's DOMMouseWheel).
                let normalizedDeltaX: number = (evt as any).deltaX !== undefined ? (evt as any).deltaX : 0;
                let normalizedDeltaY: number = (evt as any).deltaY !== undefined ? (evt as any).deltaY : 0;
                if (Browser && Browser.info && Browser.info.name === 'mozilla') {
                    const detail: number = (evt as any).detail || 0;
                    // Handle legacy horizontal wheel events in Firefox by checking `axis` when available.
                    if (detail) {
                        if ((evt as any).axis !== undefined) {
                            // In old DOMMouseScroll, axis === 1 indicates horizontal scroll.
                            if ((evt as any).axis === 1) {
                                normalizedDeltaX = -detail;
                                normalizedDeltaY = 0;
                            } else {
                                normalizedDeltaY = -detail;
                                normalizedDeltaX = 0;
                            }
                        } else {
                            // Fallback: treat detail as vertical delta
                            normalizedDeltaY = -detail;
                            normalizedDeltaX = 0;
                        }
                    }
                }
                if (evt.isTrusted) {
                    // Bug 829925: Scroll bar flickers on scrolling the diagram using touchpad.
                    // Added the below condition to check whether the mouse wheel is from trackpad or not.
                    let isTrackpadScroll: boolean = false;
                    // 878719: Resolve ESLint errors
                    // eslint-disable-next-line no-compare-neg-zero
                    if ((Math.abs(normalizedDeltaY) < 100 && Math.abs(normalizedDeltaX) === -0) ||
                        // 878719: Resolve ESLint errors
                        // eslint-disable-next-line no-compare-neg-zero
                        (Math.abs(normalizedDeltaX) < 100 && Math.abs(normalizedDeltaY) === -0)) {
                        isTrackpadScroll = true;
                    }
                    //Bug 892441: Infinite scroll not working in vertical axis of diagram.
                    //Due to the prevention of zoom method trigger in vertical scroll, the infinite scroll is not working in vertical axis.
                    //So added the below condition to check macOS and allowed the zoom method trigger in vertical scroll for non-MacOs.
                    let isMacOS: boolean = false;
                    if (normalizedDeltaX !== 0 || normalizedDeltaY !== 0) {
                        // Perform macOS detection
                        isMacOS = navigator.userAgent.includes('Macintosh');
                    }
                    //898867: Diagram scrolling is not smooth while scrolling with Track Pad in Mac.
                    if (isMacOS) {
                        const isHorizontalScroll: boolean = Math.abs(normalizedDeltaX) > Math.abs(normalizedDeltaY);
                        if (isHorizontalScroll) {
                            // eslint-disable-next-line no-compare-neg-zero
                            if (evt.shiftKey || (normalizedDeltaX && normalizedDeltaX !== -0 && (isTrackpadScroll || !isMacOS))) {
                                this.diagram.scroller.zoom(1, change, 0, mousePosition, canMouseWheel, undefined, isTrackpadScroll);
                            }
                        }
                        else {
                            // eslint-disable-next-line no-compare-neg-zero
                            if ((normalizedDeltaY && normalizedDeltaY !== -0 && (isTrackpadScroll || !isMacOS))) {
                                this.diagram.scroller.zoom(1, 0, change, mousePosition, canMouseWheel, undefined, isTrackpadScroll);
                            }
                        }
                    }
                    //Bug 837940: In mac, scrollbar flickers on horizontal and vertical scroll using trackpad.
                    else {
                        // 878719: Resolve ESLint errors
                        // eslint-disable-next-line no-compare-neg-zero
                        if (evt.shiftKey || (normalizedDeltaX && normalizedDeltaX !== -0 && (isTrackpadScroll || !isMacOS))) {
                            this.diagram.scroller.zoom(1, change, 0, mousePosition, canMouseWheel, undefined, isTrackpadScroll);
                        }
                        // eslint-disable-next-line no-compare-neg-zero
                        else if ((normalizedDeltaY && normalizedDeltaY !== -0 && (isTrackpadScroll || !isMacOS))) {
                            this.diagram.scroller.zoom(1, 0, change, mousePosition, canMouseWheel, undefined, isTrackpadScroll);
                        }
                    }
                }
                else {
                    // 878719: Resolve ESLint errors
                    // eslint-disable-next-line no-compare-neg-zero
                    if (evt.shiftKey || (normalizedDeltaX && normalizedDeltaX !== -0)) {
                        this.diagram.scroller.zoom(1, change, 0, mousePosition, canMouseWheel);
                    }
                    else {
                        this.diagram.scroller.zoom(1, 0, change, mousePosition, canMouseWheel);
                    }
                }
                this.diagram.scrollActions &= ~ScrollActions.Interaction;
                if (horizontalOffset !== this.diagram.scroller.horizontalOffset
                    || verticalOffset !== this.diagram.scroller.verticalOffset) {
                    evt.preventDefault();
                }
            }
            if (this.diagram.textEditing) {
                this.diagram.isTriggerEvent = true;
                if (this.diagram.activeLabel.parentId) {
                    const node: NodeModel | ConnectorModel = this.diagram.getObject(this.diagram.activeLabel.parentId);
                    this.diagram.startTextEdit(node, this.diagram.activeLabel.id);
                }
                this.diagram.isTriggerEvent = false;
            }
            this.diagram.blazorActions = this.diagram.blazorActions & ~BlazorAction.interaction;
        }
    }
    private isKeyUp: boolean = true;
    private keyCount: number = 0;
    private isNudgeKey: boolean = false;
    private commandObj: any = {};
    private keyArgs: IKeyEventArgs = {};
    /** @private */
    public keyDown(evt: KeyboardEvent): void {
        if ((evt as any).fromMouseEvents) {
            if (evt.ctrlKey) {
                this.keyArgs.keyModifiers = 1;
            }
            if (evt.shiftKey) {
                this.keyArgs.keyModifiers = 4;
            }
            if (evt.shiftKey && evt.ctrlKey) {
                (this.keyArgs as any).keyModifiers = 5;
            }
        }
        if (!(this.diagram.diagramActions & DiagramAction.TextEdit) &&
            !(this.checkEditBoxAsTarget(evt)) || (evt.key === 'Escape' || evt.keyCode === 27)) {
            let i: string; const inAction: string = 'inAction';
            let command: CommandModel;
            const keycode: number = evt.keyCode ? evt.keyCode : evt.which;
            const key: string = evt.key;
            if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'ArrowLeft' || key === 'ArrowRight') {
                this.isNudgeKey = true;
            }
            const ctrlKey: boolean = this.isMetaKey(evt);
            if (this.diagram.commandManager && this.diagram.commands) {
                const commands: {} = this.diagram.commands;
                for (const i of Object.keys(commands)) {
                    command = this.diagram.commands[`${i}`];
                    if (command && (command.gesture.keyModifiers || command.gesture.key)) {
                        //Added the split method to split the Number string from the enum while clicking the number keys
                        if ((keycode === command.gesture.key || ( Keys[command.gesture.key] && key === Keys[command.gesture.key] || key === Keys[command.gesture.key].split('Number')[1])
                            || this.isDeleteKey(key, i))
                            && (((!command.gesture.keyModifiers) && (!evt.altKey) && (!evt.shiftKey) && (!ctrlKey)) ||
                                (command.gesture.keyModifiers && (ctrlKey || evt.altKey || evt.shiftKey) &&
                                    (this.altKeyPressed(command.gesture.keyModifiers) && evt.altKey) ||
                                    (this.shiftKeyPressed(command.gesture.keyModifiers) && evt.shiftKey) ||
                                    //added the comparision condition of keyargs to execute the condition onclicking the Ctrl + Shift key
                                    (this.ctrlKeyPressed(command.gesture.keyModifiers) && ctrlKey)
                                    && (this.keyArgs.keyModifiers === command.gesture.keyModifiers)))) {
                            const canExecute: Function = getFunction(command.canExecute);
                            if (isBlazor() || (canExecute &&
                                canExecute({
                                    'keyDownEventArgs': KeyboardEvent,
                                    parameter: command.parameter
                                }))) {
                                evt.preventDefault();
                                if (evt.key === 'Escape') {
                                    this.diagram.endUnitGesture();
                                    if (this.checkEditBoxAsTarget(evt)) {
                                        document.getElementById(this.diagram.diagramCanvas.id).focus();
                                    } else if (this.diagram.currentSymbol) {
                                        const selectedSymbols: string = 'selectedSymbols';
                                        const source: string = 'sourceElement'; const intDestroy: string = 'intDestroy';
                                        this.diagram.removeFromAQuad(this.diagram.currentSymbol);
                                        this.diagram.removeObjectsFromLayer(this.diagram.nameTable[this.diagram.currentSymbol.id]);
                                        this.diagram.removeElements(this.diagram.currentSymbol);
                                        const currentObj: (Node | Connector) = this.diagram.currentSymbol;
                                        if (((currentObj) instanceof Node
                                            && (currentObj.shape.type === 'Bpmn')
                                            && (currentObj.shape as BpmnShapeModel).shape === 'TextAnnotation')) {
                                            this.diagram.removeDependentConnector(currentObj);
                                        }
                                        removeChildNodes(this.diagram.currentSymbol as Node, this.diagram);
                                        delete this.diagram.nameTable[this.diagram.currentSymbol.id];
                                        const sourceElement: HTMLElement = this.diagram.droppable[`${source}`];
                                        sourceElement.draggable[`${intDestroy}`]();
                                        const element: HTMLElement = this.diagram.droppable[`${selectedSymbols}`];
                                        element.parentNode.removeChild(element);
                                        const diagramActions: DiagramAction = this.diagram.diagramActions;
                                        this.diagram.diagramActions =
                                            this.diagram.addConstraints(diagramActions, DiagramAction.PreventClearSelection);
                                        this.tool.mouseUp(this.eventArgs);
                                        this.diagram.diagramRenderer.rendererActions = this.diagram.removeConstraints(
                                            this.diagram.diagramRenderer.rendererActions, RendererAction.DrawSelectorBorder
                                        );
                                        if (this.diagram.previousSelectedObject) {
                                            this.diagram.select(this.diagram.previousSelectedObject);
                                        }
                                        this.action = 'Select';
                                        this.diagram.previousSelectedObject = null;
                                        this.diagram.currentSymbol = null;
                                        this.diagram.diagramActions =
                                            this.diagram.removeConstraints(diagramActions, DiagramAction.PreventClearSelection);
                                        this.isMouseDown = false;
                                    } else if (this.inAction && this.diagram.drawingObject && this.tool && this.tool[`${inAction}`]) {
                                        this.tool.mouseUp(this.eventArgs);
                                        this.tool = null;
                                        this.isMouseDown = false;
                                    }
                                }
                                if (command.execute) {
                                    this.commandObj = command;
                                    if (this.diagram.tool !== DiagramTools.ZoomPan) {
                                        // if (i === 'nudgeUp' || i === 'nudgeRight' || i === 'nudgeDown' || i === 'nudgeLeft') {
                                        //     command.execute()
                                        // } else {
                                        const execute: Function = getFunction(command.execute);
                                        // Bug 832880: Need to improve performance while nudging multiple nodes.
                                        if (this.isNudgeKey){
                                            if (!this.isKeyUp)
                                            {
                                                this.keyArgs.oldValue = {offsetX: this.diagram.selectedItems.offsetX,
                                                    offsetY: this.diagram.selectedItems.offsetY};
                                                this.keyCount++;
                                                if (this.keyCount > 4)
                                                {
                                                    // 914747: Position change event not triggered for Keyboard nudge commands
                                                    execute({ 'keyDownEventArgs': KeyboardEvent, parameter: command.parameter, type: 'KEYDOWN' });
                                                    this.keyCount = 0;
                                                    this.keyArgs.newValue = {offsetX: this.diagram.selectedItems.offsetX,
                                                        offsetY: this.diagram.selectedItems.offsetY};
                                                    this.diagram.triggerEvent(DiagramEvent.positionChange, this.keyArgs);
                                                }
                                            }
                                            this.isKeyUp = false;
                                        }
                                        else{
                                            execute({ 'keyDownEventArgs': KeyboardEvent, parameter: command.parameter });
                                        }
                                    }
                                    // }
                                }
                                //Removed isBlazor code
                                break;
                            }
                        }
                    }
                }
            }
        }
        // eslint-disable-next-line
        let selectedObject: (NodeModel | ConnectorModel)[] = (this.diagram.selectedItems.nodes.length) ?
            this.diagram.selectedItems.nodes : this.diagram.selectedItems.connectors;
        const element: any = cloneBlazorObject(this.diagram.selectedItems);
        this.keyArgs = {
            element: element,
            key: evt.key, keyCode: evt.keyCode ? evt.keyCode : evt.which
        };
        this.getKeyModifier(this.keyArgs, evt);
        if ((this.diagram.diagramActions & DiagramAction.TextEdit)) {
            this.getlabel(this.keyArgs, evt);
        }
        this.diagram.triggerEvent(DiagramEvent.keyDown, this.keyArgs);

    }

    private getlabel(args: IKeyEventArgs, evt: KeyboardEvent): void {
        const label: ActiveLabel = this.diagram.activeLabel;
        args.target = this.diagram.element.id + '_editBox';
        const node: NodeModel = this.diagram.nameTable[label.parentId];
        if (document.getElementById(this.diagram.element.id + '_editBox')) {
            args.text = (document.getElementById(this.diagram.element.id + '_editBox') as HTMLTextAreaElement).value;
            for (let i: number = 0; i < node.annotations.length; i++) {
                if (node.annotations[parseInt(i.toString(), 10)].id === label.id) {
                    args.label = node.annotations[parseInt(i.toString(), 10)];
                    break;
                }
            }
        }
    }

    private getKeyModifier(args: IKeyEventArgs, evt: KeyboardEvent): void {
        args.keyModifiers = KeyModifiers.None;
        if (evt.ctrlKey) {
            args.keyModifiers |= KeyModifiers.Control;
        }
        if (evt.shiftKey) {
            args.keyModifiers |= KeyModifiers.Shift;
        }
        if (evt.altKey) {
            args.keyModifiers |= KeyModifiers.Alt;
        }
        if (this.isMetaKey(evt)) {
            args.keyModifiers |= KeyModifiers.Meta;
        }
    }

    public keyUp(evt: KeyboardEvent): void {
        if (this.isShiftOrCtrlKeyPressed && (!evt.shiftKey || !evt.ctrlKey)) {
            this.isShiftOrCtrlKeyPressed = false;
        }
        const element: any = cloneBlazorObject(this.diagram.selectedItems);
        this.keyArgs = {
            element: element, key: evt.key, keyCode: evt.keyCode ? evt.keyCode : evt.which,
            oldValue: {offsetX: element.offsetX, offsetY: element.offsetY},
            newValue: {offsetX: element.offsetX, offsetY: element.offsetY}
        };
        const selectedObject: (NodeModel | ConnectorModel)[] = (this.diagram.selectedItems.nodes.length) ?
            this.diagram.selectedItems.nodes : this.diagram.selectedItems.connectors;
        this.getKeyModifier(this.keyArgs, evt);
        if ((this.diagram.diagramActions & DiagramAction.TextEdit)) {
            this.getlabel(this.keyArgs, evt);
        }
        this.diagram.triggerEvent(DiagramEvent.keyUp, this.keyArgs);
        // this.isKeyUp = true;
        // Bug 832880: Need to improve performance while nudging multiple nodes.
        if (!this.isKeyUp && this.isNudgeKey){
            //Bug 860080: Navigation not working in keyboard interaction SB sample.
            //To execute the command manager execute method below as we restricted keydown for arrow keys.
            const execute: Function = getFunction((this.commandObj as any).execute);
            execute({ 'keyDownEventArgs': KeyboardEvent, parameter: (this.commandObj as any).parameter, type: 'KEYUP' });
            // 914747: Position change event not triggered for Keyboard nudge commands
            this.keyArgs.newValue = {offsetX: this.diagram.selectedItems.offsetX, offsetY: this.diagram.selectedItems.offsetY};
            this.diagram.triggerEvent(DiagramEvent.positionChange, this.keyArgs);
            this.isNudgeKey = false;
            this.keyCount = 0;
        }
    }

    private startAutoScroll(e: PointerEvent | TouchEvent): string {
        const position: PointModel = this.getMousePosition(e);
        position.x *= this.diagram.scroller.currentZoom;
        position.y *= this.diagram.scroller.currentZoom;
        const rulerSize: Size = getRulerSize(this.diagram);
        let movingPosition: string;
        const autoScrollBorder: MarginModel = this.diagram.scrollSettings.autoScrollBorder;
        if (Browser && Browser.info && Browser.info.name === 'mozilla') {
            if (this.diagram.scroller.viewPortWidth === 0) {
                const bounds: ClientRect | DOMRect = document.getElementById(this.diagram.element.id).getBoundingClientRect();
                if (bounds.width !== this.diagram.scroller.viewPortWidth) {
                    this.diagram.scroller.setViewPortSize(bounds.width, bounds.height);
                }
            }
        }
        if (this.diagram.scrollSettings.canAutoScroll) {
            if (position.x + this.diagram.scroller.horizontalOffset + autoScrollBorder.right + rulerSize.width >=
                this.diagram.scroller.viewPortWidth - 18) {
                movingPosition = 'right';
            } else if (position.x + this.diagram.scroller.horizontalOffset < autoScrollBorder.left) {
                movingPosition = 'left';
            } else if (position.y + this.diagram.scroller.verticalOffset + autoScrollBorder.bottom + rulerSize.height >
                this.diagram.scroller.viewPortHeight - 18) {
                movingPosition = 'bottom';
            } else if (position.y + this.diagram.scroller.verticalOffset < autoScrollBorder.top) {
                movingPosition = 'top';
            }
        }
        return movingPosition;
    }

    private doAutoScroll(option: string, e: PointerEvent | TouchEvent, delay?: number, autoScroll?: boolean): void {
        const position: string = option;
        const canAutoScroll: boolean = true;
        if ((this.tool instanceof NodeDrawingTool || this.tool instanceof ConnectorDrawingTool
            || this.tool instanceof PolyLineDrawingTool || this.tool instanceof FreeHandTool || this.tool instanceof PolygonDrawingTool
            || this.tool instanceof MoveTool || this.tool instanceof ResizeTool
            || this.tool instanceof SelectTool || this.tool instanceof ConnectTool) && this.inAction) {
            // eslint-disable-next-line @typescript-eslint/no-this-alias
            const diagram: DiagramEventHandler = this;
            const pos: PointModel = this.getMousePosition(e);
            const autoScrollBorder: MarginModel = this.diagram.scrollSettings.autoScrollBorder;
            const newDelay: number = delay ? delay : 100;
            let left: number = 0; let top: number = 0;
            let canUpdate: boolean = false;
            let corner: string = '';
            const point: PointModel = { x: pos.x, y: pos.y };
            // EJ2-61979 - Added below code to check whether we resize the node around four corners
            if (this.tool instanceof ResizeTool && (this.tool.corner === 'ResizeSouthEast' || this.tool.corner === 'ResizeSouthWest' ||
                this.tool.corner === 'ResizeNorthWest' || this.tool.corner === 'ResizeNorthEast')) {
                canUpdate = true;
                corner = this.tool.corner;
            }
            switch (position) {
            case 'right':
                point.x = pos.x + 10;
                left = 10;
                // EJ2-61979 - If node gets resized on southeast or northeast corner means then update the y position along with x position
                if (canUpdate) {
                    if (corner === 'ResizeSouthEast') {
                        point.y = pos.y + 10;
                        top = 10;
                    } else {
                        point.y = pos.y - 10;
                        top = -10;
                    }
                }
                break;
            case 'left':
                point.x = pos.x - 10;
                left = -10;
                // EJ2-61979 - If node gets resized on northwest or southwest corner means then update the y position along with x position
                if (canUpdate) {
                    if (corner === 'ResizeNorthWest') {
                        point.y = pos.y - 10;
                        top = -10;
                    } else {
                        point.y = pos.y + 10;
                        top = 10;
                    }
                }
                break;
            case 'bottom':
                point.y = pos.y + 10;
                top = 10;
                // EJ2-61979 - If node gets resized on southeast or southwest corner means then update the x position along with y position
                if (canUpdate) {
                    if (corner === 'ResizeSouthEast') {
                        point.x = pos.x + 10;
                        left = 10;
                    } else {
                        point.x = pos.x - 10;
                        left = -10;
                    }
                }
                break;
            case 'top':
                point.y = pos.y - 10;
                top = -10;
                // EJ2-61979 - If node gets resized on northeast or northwest corner means then update the x position along with y position
                if (canUpdate) {
                    if (corner === 'ResizeNorthEast') {
                        point.x = pos.x + 10;
                        left = 10;
                    } else {
                        point.x = pos.x - 10;
                        left = -10;
                    }
                }
                break;
            }
            this.eventArgs.position = { x: point.x, y: point.y };
            this.currentPosition = this.eventArgs.position;
            const objects: IElement[] = this.objectFinder.findObjectsUnderMouse(
                this.currentPosition, this.diagram, this.eventArgs, null, this.action);
            this.eventArgs.target = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
            this.tool.mouseMove(this.eventArgs);
            this.diagram.scrollActions |= ScrollActions.Interaction;
            this.diagram.scroller.zoom(1, -left, -top, pos, canAutoScroll);
            this.diagram.scrollActions &= ~ScrollActions.Interaction;
        }
    }

    private mouseEvents(): void {
        const target: (NodeModel | ConnectorModel)[] = this.diagram.findObjectsUnderMouse(this.currentPosition);
        for (let i: number = 0; i < target.length; i++) {
            if (this.eventArgs.actualObject === target[parseInt(i.toString(), 10)]) {
                target.splice(i, 1);
            }
        }
        let arg: IMouseEventArgs | IBlazorMouseEventArgs = {
            targets: {} as NodeModel[]
        } as IMouseEventArgs;
        if (!isBlazor()) {
            arg = {
                targets: cloneBlazorObject(target) as NodeModel[],
                element: cloneBlazorObject((this.eventArgs.source === this.eventArgs.actualObject) ? undefined : this.eventArgs.source),
                actualObject: cloneBlazorObject(this.eventArgs.actualObject)
            };
        }
        //Removed isBlazor code
        if (this.lastObjectUnderMouse && this.diagram.mouseLeave
            && (!this.eventArgs.actualObject || (this.lastObjectUnderMouse !== this.eventArgs.actualObject))) {
            const arg: IMouseEventArgs | IBlazorMouseEventArgs = {
                targets: undefined, element: cloneBlazorObject(this.lastObjectUnderMouse), actualObject: undefined
            };
            //Removed isBlazor code
            this.diagram.triggerEvent(DiagramEvent.mouseLeave, arg);
            this.lastObjectUnderMouse = null;
        }
        if (!this.lastObjectUnderMouse && this.eventArgs.source || (this.lastObjectUnderMouse !== this.eventArgs.actualObject)) {
            this.lastObjectUnderMouse = this.eventArgs.actualObject;
            if (this.eventArgs.actualObject !== undefined) {
                this.diagram.triggerEvent(DiagramEvent.mouseEnter, arg);
            }
        }
        if (this.eventArgs.actualObject) {
            this.diagram.triggerEvent(DiagramEvent.mouseOver, arg);
        }
    }

    private elementEnter(mousePosition: PointModel, elementOver: boolean): void {
        if (!elementOver) {
            const isPrivateTooltip: number = ((this.hoverElement instanceof Node)
                && (this.hoverElement as Node).constraints & NodeConstraints.Tooltip)
                || ((this.hoverElement instanceof Connector)
                    && (this.hoverElement as Connector).constraints & ConnectorConstraints.Tooltip)
                || ((this.hoverElement instanceof PointPort || this.hoverElement instanceof PathPort)
                    && (this.hoverElement as PointPort).constraints & PortConstraints.ToolTip)
                || ((this.hoverElement instanceof ShapeAnnotation || this.hoverElement instanceof PathAnnotation)
                    && (this.hoverElement as ShapeAnnotation | PathAnnotation).constraints & AnnotationConstraints.Tooltip);
            // 971487 - fix for Displaying same tooltip content for different group nodes.
            let content: string | HTMLElement = this.getContent();
            let children: NodeModel | ConnectorModel;
            // 986407 - Tooltip content is hidden when displaying large amounts of text
            if (this.diagram.tooltipObject) {
                this.diagram.tooltipObject.windowCollision = true;
            }
            if (this.hoverElement && (this.hoverElement as NodeModel).children && (this.hoverElement as NodeModel).children.length > 0) {
                // EJ2-56981 - Below method is used to check if the mouse pointer position and group children node gets intersect or not
                children = this.findIntersectChild(this.hoverElement as NodeModel);
                // 971487 - fix for Displaying same tooltip content for different group nodes.
                if (content === '') {
                    content = this.hoverElement.tooltip.content;
                }
            }
            if (this.hoverElement.tooltip.openOn === 'Auto' && content !== '') {
                // 971487 - fix for Displaying same tooltip content for different group nodes.
                updateTooltip(this.diagram, isPrivateTooltip ? this.hoverElement : undefined);
            }
            // EJ2-66418 - set tooltip relativeMode as mouse
            // Calculating offset position for relativeMode Mouse
            if (this.hoverElement.tooltip.content){
                if (this.hoverElement.tooltip.relativeMode === 'Mouse'){
                    this.setTooltipOffset(mousePosition);
                }
                else{
                    this.diagram.tooltipObject.offsetX = 0;
                    this.diagram.tooltipObject.offsetY = 0;
                }
            }
            const objects: IElement[] = this.diagram.findObjectsUnderMouse(this.currentPosition);
            let obj: IElement = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
            //848980 - Null exception occurs while hovering the ports
            if (obj !== null) {
                let targetEle: HTMLElement;
                //840454 - support to provide isSticky property for tooltip in diagram control
                if (this.hoverElement.tooltip.isSticky) {
                    (this.diagram.tooltipObject as Tooltip).isSticky = true;
                }
                if (obj instanceof Node && obj.children && obj.children.length > 0) {
                    // EJ2-56981 - If children returned means then update tooltip for child node else update tooltip for group node.
                    obj = children ? children as Node : obj;
                }
                //EJ2-62120 - check if the Node has Ports and hoverElement is Port as mousepointer hovered over Port
                if ((obj as Node | Connector).ports && (this.hoverElement instanceof PointPort || this.hoverElement instanceof PathPort)) {
                    //executed to set target as port
                    targetEle = document.getElementById((obj as Node).id + '_' + (this.hoverElement as any).id);
                } else if ((obj as Node | Connector).annotations
                          && (this.hoverElement instanceof ShapeAnnotation || this.hoverElement instanceof PathAnnotation)) {
                    //executed to set target as annotation
                    targetEle = document.getElementById((obj as Node).id + '_' + (this.hoverElement as any).id);
                } else {
                    //executed to set target as Node or Connector
                    const idName: string = ((obj as Node).shape && (((obj as Node).shape) instanceof Native)) ? '_content_native_element' : '_groupElement';
                    targetEle = document.getElementById((obj as Node).id + idName);
                }
                if (this.hoverElement.tooltip.openOn === 'Auto' && content !== '') {
                    this.commandHandler.closeTooltip();
                    (this.diagram.tooltipObject as DiagramTooltipModel).openOn = (this.hoverElement.tooltip as DiagramTooltipModel).openOn;
                    //Removed isBlazor code
                    (this.diagram.tooltipObject as Tooltip).dataBind();
                }
                if (canEnableToolTip(this.hoverElement, this.diagram) && this.hoverElement.tooltip.openOn === 'Auto') {
                    (this.diagram.tooltipObject as Tooltip).target = this.hoverElement.id;
                    if (this.hoverElement.tooltip.relativeMode === 'Mouse') {
                        this.diagram.commandHandler.openTooltip(this.diagram.element);
                    }
                    else {
                        this.diagram.commandHandler.openTooltip(targetEle);
                    }
                }
            }
        }
    }

    private elementLeave(): void {
        if (this.diagram.tooltipObject && !(this.diagram.tooltipObject as Tooltip).isSticky &&  (this.diagram.tooltipObject as DiagramTooltipModel).openOn !== 'Custom') {
            this.diagram.tooltipObject.close();
        }
    }

    // EJ2-66418 - set tooltip relativeMode as mouse
    // Calculating offset position for relativeMode Mouse
    private setTooltipOffset(mousePosition: PointModel): void {
        const point: PointModel = this.updatePointBasedOnScale(mousePosition);
        const offset: PointModel = getTooltipOffset(this.diagram, point, this.hoverElement);
        this.diagram.tooltipObject.offsetX = offset.x;
        this.diagram.tooltipObject.offsetY = offset.y;
    }
    private updatePointBasedOnScale(mousePosition: PointModel): PointModel {
        const scale: number = this.diagram.scaleValue;
        const point: PointModel = {x: mousePosition.x * scale, y: mousePosition.y * scale};
        return point;
    }
    private altKeyPressed(keyModifier: KeyModifiers): boolean {
        if (keyModifier & KeyModifiers.Alt) {
            return true;
        }
        return false;
    }

    private ctrlKeyPressed(keyModifier: KeyModifiers): boolean {
        if (keyModifier & KeyModifiers.Control) {
            return true;
        }
        return false;
    }
    private shiftKeyPressed(keyModifier: KeyModifiers): boolean {
        if (keyModifier & KeyModifiers.Shift) {
            return true;

        }
        return false;
    }

    /** @private */
    public scrolled(evt: PointerEvent): void {
        // Bug 1046719: Diagram scroll drifts in Chromium browsers at browser zoom after node drag or pan
        // To skip automatic scrolling when scroll padding enabled.
        if (!this.hasScrollPadding) {
            this.diagram.updateScrollOffset();
        }
        //Removed isBlazor code
    }
    private isMobileOrIPadDevice(): string {
        const userAgent: string = navigator.userAgent || navigator.vendor || (window as any).opera;
        //Bug 931502: Unable to complete polyline drawing on ipad safari browser.
        // Check for iPads on iOS 13+ (Safari reports as Mac desktop)
        if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) {
            return 'iOS (iPad)';
        }
        // Check for iOS devices (iPhone, iPad, iPod)
        if (/iPhone|iPad|iPod/.test(userAgent) && !(window as any).MSStream) {
            return 'iOS';
        }
        // Check for Android devices
        if (/android/i.test(userAgent)) {
            return 'Android';
        }
        // Check for other mobile devices (general fallback)
        if (/Mobile|Tablet/.test(userAgent)) {
            return 'Mobile';
        }
        return 'Desktop';
    }
    /** @private */
    public doubleClick(evt: PointerEvent): void {
        if (canUserInteract(this.diagram)) {
            //Bug 916653: Issue with drawing Polyline in iPad.
            //Added below code to check for mobile and ipad device.
            const isMobileOrIPad: string = this.isMobileOrIPadDevice();
            const curTool: number = this.diagram.tool;
            if ((isMobileOrIPad !== 'Desktop') && (this.tool && (this.tool instanceof PolygonDrawingTool || this.tool instanceof PolyLineDrawingTool))) {
                this.diagram.tool = 0;
            }
            let annotation: DiagramElement;
            const objects: IElement[] = this.diagram.findObjectsUnderMouse(this.currentPosition);
            const obj: IElement = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
            if (obj !== null && canUserInteract(this.diagram)) {
                const node: (NodeModel | ConnectorModel) = obj;
                annotation = this.diagram.findElementUnderMouse(obj, this.currentPosition, this.diagram);
                if (this.tool && (this.tool instanceof PolygonDrawingTool || this.tool instanceof PolyLineDrawingTool)) {
                    const arg: IDoubleClickEventArgs = {
                        source: cloneBlazorObject(obj) ,
                        position: this.currentPosition, count: evt.detail
                    };
                    this.diagram.tool = curTool;
                    this.tool.mouseUp(this.eventArgs);
                    this.isMouseDown = false;
                    this.eventArgs = {};
                    this.tool = null;
                    evt.preventDefault();
                } else {
                    const layer: LayerModel = this.diagram.commandHandler.getObjectLayer((obj as NodeModel).id);
                    if (layer && !layer.lock && layer.visible) {
                        if (!(this.diagram.diagramActions & DiagramAction.TextEdit)) {
                            const id: string = '';
                            this.diagram.startTextEdit
                            // eslint-disable-next-line no-unexpected-multiline
                            (obj, id || (annotation instanceof TextElement ?
                                (annotation.id).split((obj as Node).id + '_')[1] : undefined));
                        }
                    }
                }
            }
            const arg: IDoubleClickEventArgs | IBlazorDoubleClickEventArgs = {
                source: cloneBlazorObject(obj) || cloneBlazorObject(this.diagram),
                position: this.currentPosition, count: evt.detail
            };
            //Removed isBlazor code
            this.diagram.triggerEvent(DiagramEvent.doubleClick, arg);
        }
    }

    /**
     * @private
     */
    public itemClick(actualTarget: NodeModel, diagram: Diagram): NodeModel {
        const obj: Node = actualTarget as Node;
        if (checkParentAsContainer(this.diagram, obj, true)) {
            return obj;
        }
        return null;
    }

    /**
     * @private
     */
    public inputChange(evt: InputArgs): void {
        const minWidth: number = 90; let maxWidth: number;
        const minHeight: number = 12; let fontsize: number;
        let textWrapper: DiagramElement;
        let node: NodeModel | ConnectorModel;
        let height: number; let width: number;
        let textBounds: Size; let textBoxWidth: number;
        let transforms: TransformFactor; let scale: number;
        const editTextBox: HTMLElement = document.getElementById(this.diagram.element.id + '_editBox');
        const editTextBoxDiv: HTMLElement = document.getElementById(this.diagram.element.id + '_editTextBoxDiv');
        const text: string = ((editTextBox as HTMLTextAreaElement).value);
        const line: string[] = text.split('\n');
        node = (this.diagram.selectedItems.nodes[0]) ? this.diagram.selectedItems.nodes[0] : this.diagram.selectedItems.connectors[0];
        if ((!node && this.tool instanceof TextDrawingTool) || (node && node.shape.type === 'SwimLane')) {
            node = this.diagram.nameTable[this.diagram.activeLabel.parentId];
        }
        if (node && ((node.shape.type !== 'Text' && node.annotations.length > 0) || (node.shape.type === 'Text'))) {
            textWrapper = this.diagram.getWrapper(node.wrapper, this.diagram.activeLabel.id);

            maxWidth = node.wrapper.bounds.width < textWrapper.bounds.width ? node.wrapper.bounds.width : textWrapper.bounds.width;
            maxWidth = maxWidth > minWidth ? maxWidth : minWidth;
            textBounds = measureHtmlText(textWrapper.style, text, undefined, undefined, maxWidth);
            fontsize = Number((editTextBox.style.fontSize).split('px')[0]);
            if (line.length > 1 && line[line.length - 1] === '') {
                textBounds.height = textBounds.height + fontsize;
            }
            transforms = this.diagram.scroller.transform;
            scale = canZoomTextEdit(this.diagram) ? transforms.scale : 1;
            width = textBounds.width;
            width = ((minWidth > width) ? minWidth : width) * scale;
            height = ((minHeight > textBounds.height) ? minHeight : textBounds.height) * scale;
            editTextBoxDiv.style.left = ((((textWrapper.bounds.center.x + transforms.tx) * transforms.scale) - width / 2) - 2.5) + 'px';
            editTextBoxDiv.style.top = ((((textWrapper.bounds.center.y + transforms.ty) * transforms.scale) - height / 2) - 3) + 'px';
            if ((textWrapper as TextElement).flipTransformOffset) {
                editTextBoxDiv.style.left = `${parseFloat(editTextBoxDiv.style.left) + (textWrapper as TextElement).flipTransformOffset.x}px`;
                editTextBoxDiv.style.top = `${parseFloat(editTextBoxDiv.style.top) + (textWrapper as TextElement).flipTransformOffset.y}px`;
            }
            editTextBoxDiv.style.width = width + 'px';
            editTextBoxDiv.style.height = height + 'px';
            editTextBox.style.minHeight = minHeight + 'px';
            editTextBox.style.minWidth = minWidth + 'px';
            editTextBox.style.width = width + 'px';
            editTextBox.style.height = height + 'px';
        }
    }

    /**
     * @private
     */
    public isAddTextNode(node: Node | Connector, focusOut?: boolean): boolean {
        if (this.tool instanceof TextDrawingTool || focusOut) {
            this.tool = null;
            if (node && (!(canContinuousDraw(this.diagram)))) {
                this.diagram.drawingObject = undefined;
                this.diagram.currentDrawingObject = undefined;
            }
            if (getObjectFromCollection(this.diagram.nodes, node.id) ||
                getObjectFromCollection(this.diagram.connectors, node.id)) {
                return false;
            }
            return true;
        }
        return false;
    }


    private checkEditBoxAsTarget(evt: PointerEvent | KeyboardEvent | TouchEvent): boolean {
        if ((evt.target && (evt.target as HTMLElement).id === this.diagram.element.id + '_editBox')) {
            return true;
        }
        return false;
    }

    private getMouseEventArgs(position: PointModel, args: MouseEventArgs, source?: IElement, padding?: number): MouseEventArgs {
        args.position = position;
        let obj: IElement;
        let objects: IElement[];
        if (!source) {
            if (this.action === 'Drag' || this.action === 'ConnectorSourceEnd' || this.action === 'SegmentEnd' ||
                this.action === 'OrthoThumb' || this.action === 'BezierSourceThumb' || this.action === 'BezierTargetThumb' ||
                this.action === 'ConnectorTargetEnd' || this.action.indexOf('Rotate') !== -1 || this.action.indexOf('Resize') !== -1) {
                obj = this.diagram.selectedItems as IElement;
                if (!this.diagram.currentSymbol && this.action === 'Drag' && obj && this.diagram.selectedItems.nodes.length > 0 &&
                    this.diagram.selectedItems.nodes[0].shape.type === 'SwimLane') {
                    objects = this.diagram.findObjectsUnderMouse(this.currentPosition);
                    obj = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
                }
            } else {
                objects = this.diagram.findObjectsUnderMouse(this.currentPosition);
                obj = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
            }
        } else {
            objects = this.diagram.findObjectsUnderMouse(this.currentPosition, source);
            obj = this.diagram.findTargetObjectUnderMouse(objects, this.action, this.inAction, args.position, source);
        }
        //Bug 943625: Enable interaction of header annotation of swimlane throws exception
        if (obj && (obj as Node).isHeader && ['LabelSelect', 'LabelDrag'].indexOf(this.currentAction) === -1) {
            obj = this.diagram.nameTable[(obj as Node).parentId];
            this.eventArgs.actualObject = obj;
        }
        let wrapper: DiagramElement;
        if (obj) {
            wrapper = this.diagram.findElementUnderMouse(obj, this.currentPosition, this.diagram, padding);
            let currentConnector: ConnectorModel;
            let nearNode: IElement;
            let i: number;
            if ((wrapper && (obj as Node | Connector).ports && (obj as Node | Connector).ports.length
                && !checkPort(obj, wrapper) || !wrapper || !(obj as Node)) && objects && objects.length
                && (source instanceof Selector)) {
                currentConnector = source.connectors[0];
                for (i = objects.length - 1; i >= 0; i--) {
                    nearNode = objects[parseInt(i.toString(), 10)];
                    if ((nearNode instanceof Node || nearNode instanceof Connector) && currentConnector
                        && currentConnector.connectionPadding) {
                        obj = nearNode;
                        wrapper = this.diagram.findElementUnderMouse(obj, this.currentPosition, this.diagram, padding);
                        if (((currentConnector.constraints & ConnectorConstraints.ConnectToNearByPort) && (obj as Node | Connector) &&
                            (obj as Node | Connector).ports && (obj as Node | Connector).ports.length && checkPort(obj, wrapper))) {
                            break;
                        }
                        if ((nearNode instanceof Node || nearNode instanceof Connector) && currentConnector
                            && currentConnector.connectionPadding && nearNode.wrapper.outerBounds.containsPoint(this.currentPosition)
                            && (currentConnector.constraints & ConnectorConstraints.ConnectToNearByNode)
                            && !(currentConnector.constraints & ConnectorConstraints.ConnectToNearByPort)) {
                            obj = nearNode;
                            wrapper = this.diagram.findElementUnderMouse(obj, this.currentPosition, this.diagram, 0);
                            break;
                        }
                    }
                }
            }
        }
        // Connector end connects to the node or to the wrong port when ports are dense or the diagram is zoomed out:
        // resolve the target port as the nearest connectable port, with a hit area that does not shrink below its 100% zoom size.
        if (source && this.isConnectorEndTargetAction()) {
            const portTarget: { obj: IElement, wrapper: DiagramElement } = this.findNearestPortUnderMouse(source, obj, wrapper);
            if (portTarget) {
                obj = portTarget.obj;
                wrapper = portTarget.wrapper;
            }
        }
        if (!source) {
            args.source = obj;
            args.sourceWrapper = wrapper;
        } else {
            args.target = obj;
            args.targetWrapper = wrapper;
        }
        args.actualObject = this.eventArgs.actualObject;
        if (args.source instanceof Selector && args.actualObject === undefined &&
            (args.source.nodes.length > 0 || args.source.connectors.length > 0)) {
            args.actualObject = args.source.nodes.length > 0 ? this.diagram.nameTable[args.source.nodes[0].id]
                : this.diagram.nameTable[args.source.connectors[0].id];
        }
        args.startTouches = this.touchStartList;
        args.moveTouches = this.touchMoveList;
        //1015628 - Touch Zoom Does Not Preserve Focused Element Position in Diagram.
        //For pinch zoom, compute midpoint in diagram coords and set args.position so zoom centers on the gesture point.
        if (args.moveTouches && (args.moveTouches as any).length > 1) {
            const touches: any[] = [...(args.moveTouches as any)];
            // Use the first two touches
            const t0: any = touches[0];
            const t1: any = touches[1];
            const toDiagram: (pageX: number, pageY: number) => PointModel = (pageX: number, pageY: number) => {
                let offsetX: number = this.diagram.modifyClientOffset(pageX);
                let offsetY: number = this.diagram.modifyClientOffset(pageY);
                const ruler: Size = getRulerSize(this.diagram);
                const rect: ClientRect = this.diagram.element.getBoundingClientRect();
                offsetX = offsetX + this.diagram.diagramCanvas.scrollLeft - rect.left - ruler.width;
                offsetY = offsetY + this.diagram.diagramCanvas.scrollTop - rect.top - ruler.height;
                offsetX = (offsetX / this.diagram.scroller.transform.scale) - this.diagram.scroller.transform.tx;
                offsetY = (offsetY / this.diagram.scroller.transform.scale) - this.diagram.scroller.transform.ty;
                return { x: offsetX, y: offsetY } as PointModel;
            };
            const p0: PointModel = toDiagram(t0.pageX || t0.clientX || t0.x, t0.pageY || t0.clientY || t0.y);
            const p1: PointModel = toDiagram(t1.pageX || t1.clientX || t1.x, t1.pageY || t1.clientY || t1.y);
            args.position = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
        }
        return args;
    }

    /** @private */
    public resetTool(): void {
        this.diagram.endUnitGesture();
        this.action = 'Select';
        this.hoverElement = null;
        this.hoverNode = null;
        this.tool = this.diagram.getTool(this.action);
        this.updateCursor();
    }

    /** @private */
    public updateTool(): void {
        // 912436: Update Tool at runtime
        if (!this.currentPosition) {
            this.action = 'Select';
        } else {
            const objects: IElement[] = this.diagram.findObjectsUnderMouse(this.currentPosition);
            const obj: IElement = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
            let sourceElement: DiagramElement = null;
            let target: NodeModel | ConnectorModel | PointPortModel | ShapeAnnotationModel | PathAnnotationModel;
            if (obj !== null) {
                sourceElement = this.diagram.findElementUnderMouse(obj, this.currentPosition, this.diagram);
            }
            if (sourceElement) {
                target = this.commandHandler.findTarget(sourceElement, obj);
            }
            this.action = this.diagram.findActionToBeDone(obj, sourceElement, this.currentPosition, target);
        }
    }

    /** @private */
    public getTool(action: Actions): ToolBase {
        switch (action) {
        case 'Select':
            return new SelectTool(this.commandHandler, true);
        case 'Drag':
            return new MoveTool(this.commandHandler);
        case 'Rotate':
            return new RotateTool(this.commandHandler);
        case 'LayoutAnimation':
            return new ExpandTool(this.commandHandler);
        case 'FixedUserHandle':
            return new FixedUserHandleTool(this.commandHandler, true);

        case 'Hyperlink':
            return new LabelTool(this.commandHandler);
        case 'ResizeSouthEast':
        case 'ResizeSouthWest':
        case 'ResizeNorthEast':
        case 'ResizeNorthWest':
        case 'ResizeSouth':
        case 'ResizeNorth':
        case 'ResizeWest':
        case 'ResizeEast':
            return new ResizeTool(this.commandHandler, action);
        case 'ConnectorSourceEnd':
        case 'ConnectorTargetEnd':
        case 'BezierSourceThumb':
        case 'BezierTargetThumb':
            return new ConnectTool(this.commandHandler, action);
        case 'SegmentEnd':
        case 'OrthoThumb':
            return new ConnectorEditing(this.commandHandler, action);
        case 'Draw':
            const shape: string = 'shape'; const basicShape: string = 'basicShape';
            const type: string = findObjectType(this.diagram.drawingObject);
            if (type === 'Node' && this.diagram.drawingObject.shape.type === 'Text') {
                return new TextDrawingTool(this.commandHandler);
            }else if (type === 'Connector' && (this.diagram.drawingObject as Connector).type === 'Freehand'){
                return new FreeHandTool(this.commandHandler);
            }
            else if (type === 'Node' && (this.diagram.drawingObject.shape[`${shape}`] === 'Polygon') &&
                !((this.diagram.drawingObject.shape as BasicShapeModel).points)) {
                return new PolygonDrawingTool(this.commandHandler);
            }else if (type === 'Node' ||
                (type === 'Node' && this.diagram.drawingObject.shape[`${shape}`] === 'Polygon' &&
                ((this.diagram.drawingObject.shape as BasicShapeModel).points))) {
                return new NodeDrawingTool(this.commandHandler, this.diagram.drawingObject as Node);
            }else if (type === 'Connector' && (this.diagram.drawingObject as Connector).type === 'Polyline') {
                return new PolyLineDrawingTool(
                    this.commandHandler);
            }
            else if (type === 'Connector') {
                return new ConnectorDrawingTool(
                    this.commandHandler, 'ConnectorSourceEnd', this.diagram.drawingObject as Connector);
            }
            break;
        case 'Pan':
            return new ZoomPanTool(this.commandHandler, false);
        case 'PinchZoom':
            return new ZoomPanTool(this.commandHandler, true);
        case 'PortDrag':
            return new MoveTool(this.commandHandler, 'Port');
        case 'PortDraw':
            return new ConnectorDrawingTool(
                this.commandHandler, 'ConnectorSourceEnd', this.diagram.drawingObject as Connector);
        case 'LabelSelect':
            return new SelectTool(this.commandHandler, true, 'LabelSelect');
        case 'LabelDrag':
            return new LabelDragTool(this.commandHandler);
        case 'LabelResizeSouthEast':
        case 'LabelResizeSouthWest':
        case 'LabelResizeNorthEast':
        case 'LabelResizeNorthWest':
        case 'LabelResizeSouth':
        case 'LabelResizeNorth':
        case 'LabelResizeWest':
        case 'LabelResizeEast':
            return new LabelResizeTool(this.commandHandler, action);
        case 'LabelRotate':
            return new LabelRotateTool(this.commandHandler);

            //for coverage
            // case 'Custom':
            //     return this.diagram.getTool(action);
        }
        return null;
    }
    /** @private */
    public getCursor(action: Actions): string {
        const object: DiagramElement | SelectorModel = ((this.diagram.selectedItems as Selector).annotation) ?
            this.diagram.selectedItems.wrapper.children[0] : this.diagram.selectedItems;
        const rotateAngle: number = ((this.diagram.selectedItems as Selector).annotation) ?
            (object.rotateAngle + (object as DiagramElement).parentTransform) : object.rotateAngle;
        return getCursor(action, rotateAngle);
    }

    //start region - interface betweend diagram and interaction
    /** @private */
    public findElementUnderMouse(obj: IElement, position: PointModel, diagram: Diagram, padding?: number): DiagramElement {
        return this.objectFinder.findElementUnderSelectedItem(obj, position, diagram, padding);
    }
    /** @private */
    public findObjectsUnderMouse(position: PointModel, source?: IElement): IElement[] {
        return this.objectFinder.findObjectsUnderMouse(position, this.diagram, this.eventArgs, source);
    }
    /** @private */
    public findObjectUnderMouse(objects: (NodeModel | ConnectorModel)[], action: Actions, inAction: boolean): IElement {
        return this.objectFinder.findObjectUnderMouse(this.diagram, objects, action, inAction, this.eventArgs, this.currentPosition);
    }
    /** @private */
    public findTargetUnderMouse(
        objects: (NodeModel | ConnectorModel)[], action: Actions, inAction: boolean, position: PointModel, source?: IElement): IElement {
        return this.objectFinder.findObjectUnderMouse(this.diagram, objects, action, inAction, this.eventArgs, position, source);
    }
    /** @private */
    public findActionToBeDone(
        obj: NodeModel | ConnectorModel, wrapper: DiagramElement,
        position: PointModel, target?: NodeModel | ConnectorModel | PointPortModel | ShapeAnnotationModel | PathAnnotationModel): Actions {
        return findToolToActivate(
            obj, wrapper, this.currentPosition, this.diagram, this.touchStartList, this.touchMoveList, target);
    }

    // Resolves the overlap of the dragged nodes before they are dropped. Returns true, when the drag is reverted.
    private resolveNodeOverlap(): boolean {
        if (!(this.tool instanceof MoveTool) || !this.inAction) {
            return false;
        }
        const isReverted: boolean = this.tool.resolveOverlap(this.eventArgs);
        if (!isReverted) {
            this.currentPosition = this.tool.getAdjustedPosition(this.currentPosition);
        }
        return isReverted;
    }

    private updateContainerBounds(isAfterMouseUp?: boolean): boolean {
        let isGroupAction: boolean = false;
        if (this.diagram.selectedObject.helperObject && this.diagram.selectedObject.actualObject) {
            const obj: any = this.diagram.selectedObject.actualObject;
            const nodes: NodeModel[] = this.diagram.selectedObject.actualObject instanceof Selector ? obj.nodes : [obj];
            for (let i: number = 0; i < nodes.length; i++) {
                const node: Node = nodes[parseInt(i.toString(), 10)] as Node;
                const boundsUpdate: boolean = (this.tool instanceof ResizeTool) ? true : false;
                const parentNode: Node = this.diagram.nameTable[node.parentId];

                if (isAfterMouseUp) {
                    removeChildInContainer(this.diagram, node, this.currentPosition, boundsUpdate);
                } else {
                    if (!parentNode || (parentNode && parentNode.shape.type !== 'SwimLane')) {
                        this.diagram.updateDiagramObject(node);
                    }
                    isGroupAction = updateCanvasBounds(this.diagram, node, this.currentPosition, boundsUpdate, isGroupAction);
                    this.diagram.updateSelector();
                    if (node.isLane || node.isPhase) {
                        this.diagram.clearSelection();
                        this.commandHandler.selectObjects([node]);
                    }
                }
            }
        }
        return isGroupAction;
    }


    // tslint:disable-next-line:max-func-body-length
    private updateContainerProperties(): HistoryLog {
        let helperObject: NodeModel; let isChangeProperties: boolean = false;
        let hasStack: boolean; let connectors: string[]; let hasGroup: boolean = false; let obj: NodeModel | SelectorModel;
        let history: HistoryLog = { hasStack: false, isPreventHistory: false };
        if (this.diagram.selectedObject.helperObject) {
            const objects: IElement[] = this.diagram.findObjectsUnderMouse(this.currentPosition);
            let target: IElement = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
            helperObject = this.diagram.selectedObject.helperObject as Node;
            //1011408: AllowMovingOutsideLane causes node enlargement on Shift+Click multi-select then Shift+Drag in SwimLane.
            if (this.diagram.selectedItems.nodes.length > 1 && this.currentAction === 'Drag' && this.isShiftOrCtrlKeyPressed) {
                obj = this.diagram.selectedItems;
            } else {
                obj = this.diagram.selectedObject.actualObject;
            }
            if (obj instanceof Node) {
                if (obj.shape.type === 'SwimLane') {
                    connectors = getConnectors(this.diagram, (obj.wrapper.children[0] as GridPanel), 0, true);
                }
                if (obj.shape.type !== 'SwimLane' && (obj as Node).parentId &&
                    (this.diagram.getObject((obj as Node).parentId) as NodeModel).shape.type === 'SwimLane') {
                    if (target instanceof Node && this.diagram.getObject((target as Node).parentId) &&
                        (this.diagram.getObject((target as Node).parentId) as NodeModel).shape.type !== 'SwimLane') {
                        target = this.diagram.getObject(target.parentId) as Node;
                    }
                }
                if (this.currentAction === 'Drag' && obj.container && obj.container.type === 'Canvas' && (obj as Node).parentId &&
                    (this.diagram.getObject((obj as Node).parentId) as NodeModel).shape.type === 'SwimLane' && target &&
                    (target as Node).container && (target as Node).container.type === 'Canvas' && (target as Node).isLane &&
                    (obj as Node).isLane && (target as Node).parentId === (obj as Node).parentId) {
                    if (target !== obj) {
                        laneInterChanged(this.diagram, obj, (target as Node), this.currentPosition);
                    }
                    history.isPreventHistory = true;
                } else if (obj && target && isUmlMember(obj, this.diagram)) {
                    const info: { parent: Node, kind: any, from: number, targetIndex: number } =
                        validateUmlCompartment(obj, target as Node, this.diagram);
                    if (info && info.parent.wrapper.bounds.containsPoint(this.currentPosition)) {
                        const to: number = calculateUmlDropIndex(info.from, info.targetIndex, target as Node, this.currentPosition.y);
                        const historyEntry: HistoryEntry = reorderUmlChild(info.parent, info.kind, info.from, to, this.diagram);
                        if (historyEntry) {
                            this.diagram.commandHandler.addHistoryEntry(historyEntry);
                            this.diagram.select([this.diagram.nameTable[obj.id]]);
                        }
                    }
                    history.isPreventHistory = true;
                } else if (obj && target && obj.isErField && (target as Node).isErField) {
                    // Handle ER field reordering on drop
                    const sourceEntity: Node = this.diagram.getObject((obj as Node).parentId) as Node;
                    const targetEntity: Node = this.diagram.getObject(((target as Node).parentId)) as Node;

                    if (sourceEntity && targetEntity && sourceEntity.id === targetEntity.id) {
                        // Validate drop is within entity bounds (don't allow drop outside)
                        const entityBounds: Rect = sourceEntity.wrapper.bounds;
                        const isWithinBounds: boolean = entityBounds.containsPoint(this.currentPosition);

                        if (!isWithinBounds) {
                            history.isPreventHistory = true;
                        } else {
                            // Both fields belong to same entity - perform reorder
                            const sourceIndex: number = getErFieldIndexByNodeId(obj.id, sourceEntity, this.diagram);
                            const targetIndex: number = getErFieldIndexByNodeId((target as Node).id, sourceEntity, this.diagram);

                            if (sourceIndex !== targetIndex && sourceIndex >= 0 && targetIndex >= 0) {
                                // Calculate actual drop index based on cursor position
                                const insertionIndex: number = calculateFieldDropIndex(
                                    sourceEntity,
                                    obj as Node,
                                    target as Node,
                                    this.currentPosition.y,
                                    this.diagram
                                );

                                // Perform reorder and get history entry
                                const historyEntry: HistoryEntry = reorderErField(sourceEntity, sourceIndex, insertionIndex, this.diagram);
                                if (historyEntry) {
                                    this.diagram.commandHandler.addHistoryEntry(historyEntry);
                                }
                            }
                        }
                    }
                    history.isPreventHistory = true;
                } else {
                    let parentNode: Node = this.diagram.nameTable[(obj as Node).parentId];
                    if (!parentNode || (parentNode && parentNode.shape.type !== 'SwimLane')) {
                        if (parentNode && parentNode.isLane && (obj.constraints & NodeConstraints.AllowMovingOutsideLane)) {
                            // 915151: Node Becomes Unmovable After Deleting the First Phase
                            const swimlane: Node = this.diagram.getObject(parentNode.parentId) as Node;
                            let x: number; let y: number;
                            if ((swimlane.shape as SwimLaneModel).orientation === 'Vertical') {
                                x = swimlane.wrapper.bounds.x + (swimlane.shape as SwimLaneModel).phaseSize;
                                y = swimlane.wrapper.bounds.y + (swimlane.shape as SwimLaneModel).header.height;
                            } else {
                                const header: number = (swimlane.shape as SwimLaneModel).header.height +
                                    (swimlane.shape as SwimLaneModel).phaseSize;
                                x = swimlane.wrapper.bounds.x;
                                y = swimlane.wrapper.bounds.y + header;
                            }
                            const width: number = swimlane.wrapper.bounds.bottomRight.x - x;
                            const height: number = swimlane.wrapper.bounds.bottomRight.y - y;
                            const swimlaneBounds: Rect = new Rect(x, y, width, height);
                            if (swimlaneBounds.containsPoint(this.currentPosition)) {
                                (obj as Node).offsetX = helperObject.offsetX; (obj as Node).offsetY = helperObject.offsetY;
                                (obj as Node).width = helperObject.width; (obj as Node).height = helperObject.height;
                                (obj as Node).rotateAngle = helperObject.rotateAngle;
                            }
                        } else {
                            // 902192: Diagram node resized wrongly while dragging with multiple selection Inside a swimlane Issue Fix
                            if (this.diagram.selectedItems.nodes.length === 1 ) {
                                // Single node move with helper
                                (obj as Node).offsetX = helperObject.offsetX;
                                (obj as Node).offsetY = helperObject.offsetY;
                                if (obj && obj.shape && obj.shape.type !== 'UmlClassifier') {
                                    (obj as Node).width = helperObject.width;
                                    (obj as Node).height = helperObject.height;
                                }
                                (obj as Node).rotateAngle = helperObject.rotateAngle;
                            } else if (this.diagram.selectedItems.nodes.length > 1) {
                                // Multi selected node move with helper
                                const offsetX: number = (helperObject.offsetX - this.diagram.selectedItems.offsetX);
                                const offsetY: number = (helperObject.offsetY - this.diagram.selectedItems.offsetY);
                                const rotateAngle: number = (helperObject.rotateAngle - this.diagram.selectedItems.rotateAngle);
                                for (let i: number = 0; i < this.diagram.selectedItems.nodes.length; i++) {
                                    (this.diagram.selectedItems.nodes[parseInt(i.toString(), 10)] as Node).offsetX += offsetX;
                                    (this.diagram.selectedItems.nodes[parseInt(i.toString(), 10)] as Node).offsetY += offsetY;
                                    (this.diagram.selectedItems.nodes[parseInt(i.toString(), 10)] as Node).rotateAngle += rotateAngle;
                                }
                            }
                        }
                    }
                    let undoElement: StackEntryObject;
                    if (parentNode && parentNode.container && parentNode.container.type === 'Stack') {
                        this.diagram.startGroupAction(); hasGroup = true;
                    }//1001268-UML Classifier Nodes break when moved rapidly
                    if (!target && parentNode && parentNode.container && parentNode.container.type === 'Stack' && this.action === 'Drag' &&
                        parentNode.shape.type !== 'UmlClassifier' && parentNode.shape.type !== 'Er') {
                        const index: number = parentNode.wrapper.children.indexOf(obj.wrapper);
                        undoElement = { targetIndex: undefined, target: undefined, sourceIndex: index, source: clone(obj) };
                        if (index > -1) {
                            const children: string[] = parentNode.children; children.splice(children.indexOf(obj.id), 1);
                            this.diagram.nameTable[obj.id].parentId = ''; hasStack = true; parentNode.wrapper.children.splice(index, 1);
                        }
                    }
                    moveChildInStack(obj as Node, target as Node, this.diagram, this.action);
                    parentNode = checkParentAsContainer(this.diagram, obj) ? this.diagram.nameTable[(obj as Node).parentId] :
                        (this.diagram.nameTable[(obj as Node).parentId] || obj);
                    if (parentNode && parentNode.container && parentNode.container.type === 'Canvas') {
                        parentNode.wrapper.maxWidth = parentNode.maxWidth = parentNode.wrapper.actualSize.width;
                        parentNode.wrapper.maxHeight = parentNode.maxHeight = parentNode.wrapper.actualSize.height;
                        isChangeProperties = true;
                    }
                    if (checkParentAsContainer(this.diagram, obj, true) && parentNode && parentNode.container.type === 'Canvas') {
                        if (this.diagram.selectedItems.nodes.length > 1) {
                            // 902192: Diagram node resized wrongly while dragging with multiple selection Inside a swimlane Issue Fix
                            for (let i: number = 0; i < this.diagram.selectedItems.nodes.length; i++) {
                                checkChildNodeInContainer(
                                    this.diagram, this.diagram.selectedItems.nodes[parseInt(i.toString(), 10)] as NodeModel);
                            }
                        }
                        else {
                            checkChildNodeInContainer(this.diagram, obj as NodeModel);
                        }
                    } else {
                        history = this.updateContainerPropertiesExtend(parentNode, obj, connectors, helperObject, history);
                    }//1031624: UML Classifier Node visually breaks when LineRouting is enabled in the Diagram
                    if ((this.diagram.lineRoutingModule && (this.diagram.constraints & DiagramConstraints.LineRouting))
                        && (!checkParentAsContainer(this.diagram, obj, true) && !(obj && obj.shape && obj.shape.type === 'UmlClassifier'))
                    ) {
                        if (obj.children) {
                            this.diagram.realActions |= RealAction.EnableGroupAction;
                        }
                        this.diagram.nodePropertyChange(obj, {} as Node, {
                            width: obj.width, height: obj.height,
                            offsetX: obj.offsetX, offsetY: obj.offsetY
                        } as Node);
                        if (obj.children) {
                            this.diagram.realActions &= ~RealAction.EnableGroupAction;
                        }
                    }
                    if ((obj.shape as SwimLaneModel).lanes) {
                        this.updateLaneChildNode(obj);
                    }
                    if (isChangeProperties) {
                        parentNode.maxWidth = parentNode.wrapper.maxWidth = undefined;
                        parentNode.maxHeight = parentNode.wrapper.maxHeight = undefined;
                    }
                    if (hasStack) {
                        this.diagram.nodePropertyChange(parentNode, {} as Node, {
                            offsetX: parentNode.offsetX, offsetY: parentNode.offsetY, width: parentNode.width, height: parentNode.height,
                            rotateAngle: parentNode.rotateAngle
                        } as Node);
                        const entry: HistoryEntry = {
                            redoObject: { sourceIndex: undefined, source: undoElement.source } as NodeModel,
                            type: 'StackChildPositionChanged', undoObject: undoElement as NodeModel, category: 'Internal'
                        };
                        if (!(this.diagram.diagramActions & DiagramAction.UndoRedo)) { this.diagram.addHistoryEntry(entry); }
                    }
                    if (obj && obj.container && (obj.container.type === 'Stack' ||
                        (obj.container.type === 'Canvas' && (obj as Node).parentId === ''))) {
                        if (obj && obj.shape && (obj.shape.type === 'UmlClassifier' || obj.shape.type === 'Er')) {
                            obj.wrapper.measureChildren = true;
                        }
                        this.diagram.nodePropertyChange(obj as Node, {} as Node, {
                            offsetX: obj.offsetX, offsetY: obj.offsetY, width: obj.width, height: obj.height, rotateAngle: obj.rotateAngle
                        } as Node);
                        if (obj && obj.shape && (obj.shape.type === 'UmlClassifier' || obj.shape.type === 'Er')) {
                            obj.wrapper.measureChildren = false;
                        }
                    }
                }
                updateConnectorsProperties(connectors, this.diagram);
                history.hasStack = hasGroup;
            }
            // Bug:914714 Drag Drop Multi selected nodes between lanes.
            else if (obj instanceof Selector) {
                const offsetX: number = (helperObject.offsetX - (obj as Selector).offsetX);
                const offsetY: number = (helperObject.offsetY - (obj as Selector).offsetY);
                const rotateAngle: number = (helperObject.rotateAngle - (obj as Selector).rotateAngle);
                const width: number = (helperObject.width - (obj as Selector).width);
                const height: number = (helperObject.height - (obj as Selector).height);
                const scaleWidth: number = helperObject.width / (obj as SelectorModel).width;
                const scaleHeight: number = helperObject.height /  (obj as SelectorModel).height;
                //929543: To resize the multiselected child nodes.
                if ((this.tool as any).corner) {
                    const pivot: PointModel = (this.tool as any).getPivot((this.tool as any).corner);
                    for (let i: number = 0; i < (obj as SelectorModel).nodes.length; i++) {
                        const node: NodeModel =  (obj as SelectorModel).nodes[parseInt(i.toString(), 10)];
                        const element: GroupableView = node.wrapper;
                        const refWrapper: GroupableView =  (obj as SelectorModel).wrapper;
                        const x: number = refWrapper.offsetX - refWrapper.actualSize.width * refWrapper.pivot.x;
                        const y: number = refWrapper.offsetY - refWrapper.actualSize.height * refWrapper.pivot.y;
                        const refPoint: PointModel = getPoint(x, y, refWrapper.actualSize.width, refWrapper.actualSize.height,
                                                              refWrapper.rotateAngle, refWrapper.offsetX, refWrapper.offsetY, pivot);
                        this.diagram.commandHandler.scaleObject(scaleWidth, scaleHeight, refPoint, node as IElement, element, obj);
                    }
                } else {
                    for (let i: number = 0; i < (obj as Selector).nodes.length; i++) {
                        const node: Node = (obj as Selector).nodes[parseInt(i.toString(), 10)] as Node;
                        const parentNode: NodeModel = this.diagram.nameTable[node.parentId];
                        if (parentNode && parentNode.shape.type !== 'SwimLane' && checkParentAsContainer(this.diagram, node, true)
                            && parentNode.container.type === 'Canvas') {
                            node.offsetX += offsetX;
                            node.offsetY += offsetY;
                            if (node && node.shape && node.shape.type !== 'UmlClassifier') {
                                node.width += width;
                                node.height += height;
                            }
                            node.rotateAngle += rotateAngle;
                            checkChildNodeInContainer(this.diagram, node);
                        }
                    }
                }
            }
        }
        if (obj && ((obj as SwimLane).isPhase || (obj as SwimLane).isLane ||
            ((obj as Node).shape && (obj as Node).shape.type === 'SwimLane'))) {
            this.diagram.updateDiagramElementQuad();
        }
        return history;
    }

    private updateLaneChildNode(obj: NodeModel): void {
        for (let i: number = 0; i < ((obj.shape as SwimLaneModel).lanes.length); i++) {
            if ((obj.shape as SwimLaneModel).lanes[parseInt(i.toString(), 10)].children
                && (obj.shape as SwimLaneModel).lanes[parseInt(i.toString(), 10)].children.length > 0) {
                for (let j: number = 0; j < (obj.shape as SwimLaneModel).lanes[parseInt(i.toString(), 10)].children.length; j++) {
                    const id: string
                        = (obj.shape as SwimLaneModel).lanes[parseInt(i.toString(), 10)].children[parseInt(j.toString(), 10)].id;
                    const childNode: NodeModel = this.diagram.nameTable[`${id}`];
                    //828489 - Exception occurs while dragging swimlane after adding shape & undo action is performed
                    if (childNode) {
                        childNode.offsetX = childNode.wrapper.offsetX;
                        childNode.offsetY = childNode.wrapper.offsetY;
                    }
                }
            }
        }
    }

    private updateContainerPropertiesExtend(
        parentNode: Node, obj: NodeModel, connectors: string[], helperObject: NodeModel, history: HistoryLog): HistoryLog {
        if (this.currentAction === 'ResizeEast' || this.currentAction === 'ResizeSouth' || obj.shape.type === 'SwimLane') {
            const undoObj: NodeModel = cloneObject(obj); let isUpdateRow: boolean = false;
            if (parentNode && parentNode.container && parentNode.container.type === 'Grid') {
                const shape: boolean = parentNode.shape.type === 'SwimLane' ? true : false;
                const container: GridPanel = (shape ? parentNode.wrapper.children[0] : parentNode.wrapper) as GridPanel;
                const padding: number = shape ? (parentNode.shape as SwimLane).padding : undefined;
                const x: number = parentNode.wrapper.bounds.x; const y: number = parentNode.wrapper.bounds.y;
                // Bug 1020588: When phases are not rendered, a horizontal and vertical swimlane width resize (ResizeEast/south) resolved
                const isWidthResize: boolean = this.currentAction === 'ResizeEast';
                const isHeightResize: boolean = this.currentAction === 'ResizeSouth';
                if (obj.columnIndex !== undefined && (parentNode.container.orientation === 'Horizontal' &&
                    ((shape && ((obj as Node).isPhase || ((obj as Node).isLane && isWidthResize))) || (!shape && obj.rowIndex === 1))) ||
                    (parentNode.container.orientation === 'Vertical' &&
                        ((!shape && obj.rowIndex > 0 && obj.columnIndex > 0) || (shape && (obj as Node).isLane && !isHeightResize)))) {
                    if (parentNode.container.orientation === 'Horizontal' && (obj as Node).isPhase && obj.wrapper.width > obj.maxWidth) {
                        obj.maxWidth = obj.wrapper.width;
                        obj.wrapper.maxWidth = obj.wrapper.width;
                    }
                    const colWidthDiff: number = helperObject.wrapper.actualSize.width - obj.wrapper.actualSize.width;
                    // 910832 - Lane height updating to negative values wrongly during resizing
                    container.updateColumnWidth(obj.columnIndex, helperObject.width, true, padding);
                    updateSwimLaneObject(this.diagram, obj as Node, parentNode, helperObject, colWidthDiff);
                    if ((obj as Node).isPhase) {
                        const id: string = (parentNode.shape as SwimLaneModel).phases[obj.columnIndex].header.id;
                        const node: Node = this.diagram.nameTable[`${id}`];
                        if (node.maxWidth < helperObject.width) {
                            node.maxWidth = helperObject.width;
                            node.wrapper.maxWidth = helperObject.width;
                        }
                    }
                    if (parentNode.shape.type === 'SwimLane') {
                        parentNode.width = (parentNode.width) ? container.width : parentNode.width;
                        updateHeaderMaxWidth(this.diagram, parentNode);
                        parentNode.wrapper.width = parentNode.width;
                        connectors = getConnectors(this.diagram, container, obj.rowIndex, false);
                    }
                } else if (obj.rowIndex !== undefined) {
                    isUpdateRow = true;
                    const rowHeightDiff: number = helperObject.wrapper.actualSize.height - obj.wrapper.actualSize.height;
                    // 910832 - Lane height updating to negative values wrongly during resizing
                    container.updateRowHeight(obj.rowIndex, helperObject.height, true, padding);
                    updateSwimLaneObject(this.diagram, obj as Node, parentNode, helperObject, undefined, rowHeightDiff);
                    if (parentNode.shape.type === 'SwimLane') {
                        parentNode.height = (parentNode.height) ? container.height : parentNode.height;
                        parentNode.wrapper.height = parentNode.height;
                        connectors = getConnectors(this.diagram, container, obj.rowIndex, true);
                    }
                }
                if (parentNode.shape.type === 'SwimLane') {
                    history.isPreventHistory = true;
                }
                this.diagram.nodePropertyChange(parentNode, {} as Node, {
                    offsetX: parentNode.offsetX, offsetY: parentNode.offsetY,
                    rotateAngle: parentNode.rotateAngle
                } as Node);
                this.diagram.drag(parentNode, x - parentNode.wrapper.bounds.x, y - parentNode.wrapper.bounds.y);
            } else {
                if (obj && obj.shape && (obj.shape.type === 'UmlClassifier' || obj.shape.type === 'Er')) {
                    obj.wrapper.measureChildren = true;
                }
                this.diagram.nodePropertyChange(obj as Node, {} as Node, {
                    offsetX: obj.offsetX, offsetY: obj.offsetY, width: obj.width, height: obj.height, rotateAngle: obj.rotateAngle
                } as Node);
                obj.wrapper.measureChildren = false;
            }
            obj.wrapper.measure(new Size(obj.wrapper.width, obj.wrapper.height));
            obj.wrapper.arrange(obj.wrapper.desiredSize);
            if (this.currentAction === 'ResizeEast' || this.currentAction === 'ResizeSouth') {
                const redoObject: NodeModel = cloneObject(obj);
                const entry: HistoryEntry = {
                    category: 'Internal',
                    type: (isUpdateRow) ? 'RowHeightChanged' : 'ColumnWidthChanged',
                    undoObject: undoObj, redoObject: redoObject
                };
                this.diagram.addHistoryEntry(entry);
            }
        }
        updateConnectorsProperties(connectors, this.diagram);
        return history;
    }

    private addUmlNode(): void {
        const node: NodeModel = this.diagram.selectedItems.nodes[0];
        let objects: IElement[] = this.diagram.findObjectsUnderMouse({ x: this.currentPosition.x + 20, y: this.currentPosition.y });
        let target: IElement = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
        let attribute: UmlClassAttributeModel;
        let method: UmlClassMethodModel;
        if (!target) {
            objects = this.diagram.findObjectsUnderMouse({ x: this.currentPosition.x - 20, y: this.currentPosition.y });
            target = this.diagram.findObjectUnderMouse(objects, this.action, this.inAction);
        }
        if (node && node.container && node.container.type === 'Stack' && (target as Node) && (target as Node).parentId
            && (target as Node).parentId === node.id && node.shape.type === 'UmlClassifier' &&
            (target as Node).annotations && (target as Node).annotations.length > 0) {
            const innerNode: NodeModel = target as NodeModel;
            const adornerSvg: SVGElement = getAdornerLayerSvg(this.diagram.element.id);
            const highlighter: SVGElement =
                (adornerSvg as SVGSVGElement).getElementById(adornerSvg.id + '_stack_highlighter') as SVGElement;
            if (highlighter) {
                const targetKind: UmlMemberKind = getUmlMemberKind(innerNode.id);
                const units: UmlReorderUnit[] = targetKind ? getUmlCompartment(node as Node, targetKind, this.diagram) : undefined;
                const targetIndex: number = units ? units.map((u: UmlReorderUnit) => u.rowId).indexOf(innerNode.id) : -1;
                const index: number = node.wrapper.children.indexOf(target.wrapper) + 1 +
                    (targetIndex > -1 && units[parseInt(targetIndex.toString(), 10)].separatorId ? 1 : 0);
                this.diagram.enableServerDataBinding(false);
                const temp: NodeModel = new Node(
                    this.diagram, 'nodes', {
                        style: {
                            fill: node.style.fill,
                            strokeColor: (node.style.strokeColor === 'black') ? '#ffffff00' : node.style.strokeColor
                        },
                        annotations: (target as Node).annotations.map((a: object) => cloneObject(a)), verticalAlignment: 'Stretch', horizontalAlignment: 'Stretch',
                        constraints: (NodeConstraints.Default | NodeConstraints.HideThumbs) & ~
                        (NodeConstraints.Rotate | NodeConstraints.Drag | NodeConstraints.Resize),
                        minHeight: 25
                    } as NodeModel,
                    true);
                temp.annotations[0].content = ' + Name : Type';
                const id: string[] = innerNode.id.split('_');
                temp.id = randomId() + temp.id + (targetKind ? innerNode.id.substring(innerNode.id.lastIndexOf('_')) : '');
                (temp as Node).parentId = node.id;
                temp.zIndex = -1;
                (temp as Node).umlIndex = index;
                this.diagram.startGroupAction();
                const child: object = { name: 'Name', type: 'Type' };
                const insertAfter: (items: object[], item: object) => void = (items: object[], item: object): void => {
                    items.splice(targetIndex < 0 ? items.length : targetIndex + 1, 0, item);
                };
                //While dynamically adding nodes at runtime using the isSeparator highlighter, make sure to include the newly added nodes in the existing arrays of the UML node for the respective child types.
                if ((node.shape as UmlClassifierShapeModel).classifier === 'Class') {
                    if ((target as Node).id.includes('_umlProperty') && (node.shape as UmlClassifierShapeModel).classShape.attributes.length > 0) {
                        attribute = new UmlClassAttribute(node as MethodArguments, '', child);
                        insertAfter((node.shape as UmlClassifierShapeModel).classShape.attributes, attribute);
                    }
                    else if ((target as Node).id.includes('_umlMethods') && (node.shape as UmlClassifierShapeModel).classShape.methods.length > 0) {
                        method = new UmlClassMethod(node as MethodArguments, '', child);
                        insertAfter((node.shape as UmlClassifierShapeModel).classShape.methods, method);
                    }
                }
                if ((node.shape as UmlClassifierShapeModel).classifier === 'Interface') {
                    if ((target as Node).id.includes('_umlProperty') && (node.shape as UmlClassifierShapeModel).interfaceShape.attributes.length > 0) {
                        attribute = new UmlClassAttribute(node as MethodArguments, '', child);
                        insertAfter((node.shape as UmlClassifierShapeModel).interfaceShape.attributes, attribute);
                    }
                    else if ((target as Node).id.includes('_umlMethods') && (node.shape as UmlClassifierShapeModel).interfaceShape.methods.length > 0) {
                        method = new UmlClassMethod(node as MethodArguments, '', child);
                        insertAfter((node.shape as UmlClassifierShapeModel).interfaceShape.methods, method);
                    }
                }
                if ((node.shape as UmlClassifierShapeModel).classifier === 'Enumeration') {
                    if ((target as Node).id.includes('_umlMember') && (node.shape as UmlClassifierShapeModel).enumerationShape.members.length > 0) {
                        const member: UmlEnumerationMemberModel = new UmlEnumerationMember(node as UmlEnumerationMember, '', child);
                        insertAfter((node.shape as UmlClassifierShapeModel).enumerationShape.members, member);
                    }
                }
                const redoElement: StackEntryObject = {
                    sourceIndex: node.wrapper.children.indexOf(temp.wrapper), source: temp,
                    target: undefined, targetIndex: undefined
                };
                this.diagram.enableServerDataBinding(true);
                this.diagram.add(temp);
                this.diagram.updateConnectorEdges(node as Node);
                this.diagram.clearSelection();
                this.diagram.select([this.diagram.nameTable[temp.id]]);
                this.diagram.endGroupAction();
                this.diagram.startTextEdit();
            }
        }
    }
    //end region - interface
}

/** @private */
class ObjectFinder {
    /** @private */
    public findObjectsUnderMouse(
        pt: PointModel, diagram: Diagram, eventArgs: MouseEventArgs, source?: IElement, actions?: Actions): IElement[] {
        // finds the collection of the object that is under the mouse;
        let actualTarget: (NodeModel | ConnectorModel)[] = [];
        if (source && source instanceof Selector) {
            if (source.nodes.length + source.connectors.length === 1) {
                source = (source.nodes[0] || source.connectors[0]) as IElement;
                if ((source as Node).children && (source as Node).children.length === 0) {
                    eventArgs.actualObject = source;
                }
            }
        }
        let container: GroupableView; let bounds: Rect; let child: DiagramElement; let matrix: Matrix;
        const endPadding: number = (source && (source instanceof Connector) &&
            ((source.constraints & ConnectorConstraints.ConnectToNearByNode) ||
                (source.constraints & ConnectorConstraints.ConnectToNearByPort)) && source.connectionPadding) || 0;
        const objArray: Object[] = diagram.spatialSearch.findObjects(
            new Rect(pt.x - 50 - endPadding, pt.y - 50 - endPadding, 100 + endPadding, 100 + endPadding));
        const layerObjTable: {} = {}; let layerTarger: (NodeModel | ConnectorModel)[];
        for (const obj of objArray) {
            let point: PointModel = pt; bounds = (obj as NodeModel).wrapper.outerBounds;
            let pointInBounds: boolean = ((obj as NodeModel).rotateAngle) ? false : bounds.containsPoint(point, endPadding);
            if ((obj !== source || diagram.currentDrawingObject instanceof Connector) &&
                (obj instanceof Connector) ? obj !== diagram.currentDrawingObject : true && (obj as NodeModel).wrapper.visible) {
                const layer: LayerModel = diagram.commandHandler.getObjectLayer((obj as NodeModel).id);
                if (layer && !layer.lock && layer.visible) {
                    layerTarger = layerObjTable[layer.zIndex] = layerObjTable[layer.zIndex] || [];
                    if ((obj as NodeModel).rotateAngle) {
                        container = (obj as NodeModel).wrapper;
                        bounds = cornersPointsBeforeRotation(container);
                        for (child of container.children) {
                            matrix = identityMatrix();
                            rotateMatrix(
                                matrix, -(child.rotateAngle + child.parentTransform), child.offsetX, child.offsetY);
                            point = transformPointByMatrix(matrix, pt);
                            if (cornersPointsBeforeRotation(child).containsPoint(point, endPadding)) { pointInBounds = true; }
                        }
                    }
                    if (!source || (isSelected(diagram, obj) === false)) {
                        if (canEnablePointerEvents(obj, diagram)) {
                            if ((obj instanceof Connector) ? isPointOverConnector(obj, pt) : (pointInBounds || (obj as NodeModel).flip)) {
                                const padding: number = (obj instanceof Connector) ? obj.hitPadding || 0 : 0; //let element: DiagramElement;
                                const element: DiagramElement
                                    = this.findElementUnderMouse(obj as IElement, pt, diagram, endPadding || padding);
                                if (element && (obj as Node).id !== 'helper') {
                                    insertObject(obj, 'zIndex', layerTarger);
                                }
                            }
                        }
                    }
                }
            }
        }
        for (const layer of diagram.layers) {
            let nodes: (Node|Connector)[] = layerObjTable[layer.zIndex];
            if (nodes && nodes.length > 1) {
                nodes = sortNodeCollection(nodes);
            }
            actualTarget = actualTarget.concat(nodes || []);
            for (const obj of actualTarget) {
                const eventHandler: string = 'eventHandler';
                if (obj.shape.type === 'Bpmn' && (obj as Node).processId && (!(diagram[`${eventHandler}`].tool instanceof MoveTool) ||
                    (diagram[`${eventHandler}`].tool instanceof MoveTool) && canAllowDrop(obj))) {
                    const index: number = actualTarget.indexOf(diagram.nameTable[(obj as Node).processId]);
                    if (index > -1) { actualTarget.splice(index, 1); }
                }
                if ((obj.shape.type === 'UmlClassifier' || obj.shape.type === 'Er') && (obj as Node).container && (obj as Node).container.type === 'Stack') {
                    const index: number = actualTarget.indexOf(diagram.nameTable[diagram.nameTable[obj.id].wrapper.children[0].id]);
                    if (index > -1) { actualTarget.splice(index, 1); }
                }
            }
        }
        for (let i: number = 0; i < actualTarget.length; i++) {
            let parentObj: NodeModel = diagram.nameTable[(actualTarget[parseInt(i.toString(), 10)] as Node).parentId];
            if (parentObj) {
                const portElement: DiagramElement = this.findElementUnderMouse(parentObj as IElement, pt, diagram);
                for (let j: number = 0; j < parentObj.ports.length; j++) {
                    if (portElement && portElement.id.match('_' + parentObj.ports[parseInt(j.toString(), 10)].id + '$')) {
                        const port: PointPortModel = parentObj.ports[parseInt(j.toString(), 10)];
                        if (canDrag(port, diagram) || canDraw(port, diagram)) {
                            return actualTarget as IElement[];
                        }
                    }
                }
            }
            while (parentObj) {
                const index: number = actualTarget.indexOf(parentObj);
                if (index !== -1) {
                    actualTarget.splice(index, 1);
                } else { break; }
                parentObj = diagram.nameTable[(parentObj as Node).parentId];
            }
        }
        this.checkSwimlane(actualTarget, diagram);
        if (eventArgs && !eventArgs.source) {
            for (let i: number = 0; i < actualTarget.length; i++) {
                const parentNode: NodeModel = diagram.nameTable[(actualTarget[parseInt(i.toString(), 10)] as Node).parentId];
                if (parentNode && parentNode.shape.type === 'SwimLane') {
                    for (let j: number = 0; j < actualTarget.length; j++) {
                        const connector: ConnectorModel | NodeModel = actualTarget[parseInt(j.toString(), 10)];
                        if (connector instanceof Connector) { actualTarget.splice(i, 1); }
                    }
                }
            }
        }
        return actualTarget as IElement[];
    }
    /** @private */
    public checkSwimlane(actualTarget: (NodeModel | ConnectorModel)[], diagram: Diagram): void {
        let isNode: Boolean;
        for (let m: number = 0; m < actualTarget.length; m++) {
            const obj: NodeModel | ConnectorModel = actualTarget[parseInt(m.toString(), 10)];
            let parentNode: string;
            let node: Node;
            if (obj instanceof Node) {
                parentNode = (actualTarget[parseInt(m.toString(), 10)] as Node).parentId;
                node = obj as Node;
            }
            if (parentNode === '') {
                if (node.shape.type !== 'SwimLane') {
                    isNode = true;
                } else {
                    isNode = false;
                }
            }
            const parent: NodeModel = diagram.nameTable[`${parentNode}`];
            if (parent && (parent as Node).isLane && diagram.nameTable[(parent as Node).parentId].zIndex > (obj as Node).zIndex) {
                actualTarget[parseInt(m.toString(), 10)] = parent;
            }
            if (m > 0 && isNode && node && (node.isLane || node.isPhase || node.isHeader)) {
                if ((actualTarget[parseInt(m.toString(), 10)] as Node).zIndex < (actualTarget[m - 1] as Node).zIndex) {
                    const swap: NodeModel | ConnectorModel = actualTarget[parseInt(m.toString(), 10)];
                    actualTarget[parseInt(m.toString(), 10)] = actualTarget[m - 1];
                    actualTarget[m - 1] = swap;
                }
            }
        }
        if (actualTarget.length >= 2) {
            const parent: string = '';
            for (let i: number = actualTarget.length - 1; i >= 0; i--) {
                if ((actualTarget[parseInt(i.toString(), 10)] as Node).parentId) {
                    const parent1: string = findParentInSwimlane(actualTarget[parseInt(i.toString(), 10)] as Node, diagram, parent);
                    const parent2: string = findParentInSwimlane(actualTarget[i - 1] as Node, diagram, parent);
                    const parentNode1: Node = diagram.nameTable[`${parent1}`];
                    const parentNode2: Node = diagram.nameTable[`${parent2}`];
                    if (parentNode2 && parent1 !== parent2 && parentNode1.zIndex < parentNode2.zIndex) {
                        actualTarget.splice(i, 1);
                    }
                }
            }
        }
    }

    /**
     * Connectors are attached to the UML classifier, never to its header, attributes, methods, members or separators.
     *
     * @param {NodeModel | ConnectorModel} target - object under the pointer.
     * @param {Diagram} diagram - diagram.
     * @returns {NodeModel | ConnectorModel} the classifier when the target is one of its children, otherwise the target.
     */
    private getUmlConnectionTarget(target: NodeModel | ConnectorModel, diagram: Diagram): NodeModel | ConnectorModel {
        const parent: NodeModel = target && (target as Node).parentId ? diagram.nameTable[(target as Node).parentId] : undefined;
        return parent && parent.shape && parent.shape.type === 'UmlClassifier' ? parent : target;
    }

    /** @private */
    public isTarget(actualTarget: Node | Connector, diagram: Diagram, action: string): IElement {
        const connector: ConnectorModel = diagram.selectedItems.connectors[0];
        let node: Node | Connector;
        node = action === 'ConnectorSourceEnd' ? diagram.nameTable[connector.targetID] :
            node = diagram.nameTable[connector.sourceID];

        // EJ2-1033898: For ER diagrams, redirect field selections to parent ER entity
        if ((action === 'ConnectorSourceEnd' || action === 'ConnectorTargetEnd') && actualTarget && actualTarget.parentId) {
            const parentNode: NodeModel = diagram.nameTable[actualTarget.parentId];
            if (parentNode && parentNode.shape && (parentNode.shape as ErShape).type === 'Er') {
                // Redirect to parent ER entity node for field-level targets
                actualTarget = parentNode as Node;
            }
        }
        if (node && !((node as Node).processId && !(actualTarget as Node).processId
            || (node as Node).processId !== (actualTarget as Node).processId)) {
            if ((node as Node).processId !== (actualTarget as Node).processId) {
                actualTarget = null;
            }
            if (actualTarget && actualTarget.parentId &&
                (diagram.nameTable[actualTarget.parentId].shape.type === 'UmlClassifier' || diagram.nameTable[actualTarget.parentId].shape.type === 'Er')) {
                actualTarget = diagram.nameTable[actualTarget.parentId];
            }
        }
        if (action === 'ConnectorSourceEnd' && connector.targetID) {
            const targetNode: NodeModel = diagram.nameTable[connector.targetID];
            if (targetNode && targetNode.shape && ((targetNode.shape as BpmnShapeModel).shape === 'TextAnnotation')) {
                const id: string[] = connector.id.split('_');
                if (((targetNode.shape.type === 'Bpmn') && actualTarget.shape.type !== 'Bpmn') || (id[0] === actualTarget.id) ||
                    (actualTarget.shape as BpmnShapeModel).shape === 'TextAnnotation') {
                    actualTarget = null;
                }
                if (actualTarget && actualTarget.parentId &&
                    (diagram.nameTable[actualTarget.parentId].shape.type === 'UmlClassifier' || diagram.nameTable[actualTarget.parentId].shape.type === 'Er')) {
                    actualTarget = diagram.nameTable[actualTarget.parentId];
                }
            }
        }
        //908151: The connector automatically connects to the subprocess
        //909560: prevent child connector connecting to its own parent group
        //937174: Drag and drop subprocess and add children try to connect with connector throw exception
        if (actualTarget && (((node && actualTarget.id === (node as Node).processId)
            || (node && actualTarget.shape.type === 'Container' && actualTarget.id === node.parentId)) ||
            ((action === 'ConnectorSourceEnd' || action === 'ConnectorTargetEnd') && actualTarget.id === (connector as Connector).parentId)
        )) {
            actualTarget = null;
        }
        return actualTarget;
    }
    /* tslint:disable */
    /** @private */
    public findObjectUnderMouse(
        diagram: Diagram, objects: (NodeModel | ConnectorModel)[], action: Actions,
        inAction: boolean, eventArg: MouseEventArgs, position?: PointModel, source?: IElement
    ): IElement {
        //we will get the wrapper object here
        //we have to choose the object to be interacted with from the given wrapper
        //Find the object that is under mouse

        const eventHandler: string = 'eventHandler';
        const endPoint: string = 'endPoint';
        let inPort: PointPortModel;
        let outPort: PointPortModel;
        let actualTarget: NodeModel | ConnectorModel = null;
        if(eventArg === null) {
            eventArg = {};
        }
        if (objects.length !== 0) {
            if (source && source instanceof Selector) {
                if (source.nodes.length + source.connectors.length === 1) {
                    source = (source.nodes[0] || source.connectors[0]) as IElement;
                }
            }
            if ((action === 'ConnectorSourceEnd' && source || action === 'PortDraw') ||
                ((canDrawOnce(diagram) || canContinuousDraw(diagram)) && getObjectType(diagram.drawingObject) === Connector)) {
                const connector: ConnectorModel = diagram.selectedItems.connectors[0];
                for (let i: number = objects.length - 1; i >= 0; i--) {
                    outPort = getInOutConnectPorts(objects[parseInt(i.toString(), 10)] as Node | Connector, false);
                    inPort = getInOutConnectPorts(objects[parseInt(i.toString(), 10)] as Node | Connector, true);
                    const tool: ConnectTool = (diagram[`${eventHandler}`].tool as ConnectTool);
                    const portElement: DiagramElement
                        = this.findTargetElement(objects[parseInt(i.toString(), 10)].wrapper, position, diagram, undefined);

                    if (action === 'Draw' && portElement && (objects[parseInt(i.toString(), 10)] instanceof Node || objects[parseInt(i.toString(), 10)] instanceof Connector ) && !checkPort(objects[parseInt(i.toString(), 10)], portElement)) {
                        if (((tool && tool[`${endPoint}`] === 'ConnectorSourceEnd') && !canOutConnect(objects[parseInt(i.toString(), 10)] as NodeModel)) ||
                            ((tool && tool[`${endPoint}`] === 'ConnectorTargetEnd') && !canInConnect(objects[parseInt(i.toString(), 10)] as NodeModel))) {
                            return actualTarget as IElement;
                        }
                    }
                    // eslint-disable-next-line max-len
                    if ((objects[parseInt(i.toString(), 10)] instanceof Node) || (objects[parseInt(i.toString(), 10)] instanceof Connector )  && ((canOutConnect(objects[parseInt(i.toString(), 10)] as NodeModel) || (canPortOutConnect(outPort)) || canInConnect(objects[parseInt(i.toString(), 10)] as NodeModel) || (canPortInConnect(inPort))) ||
                        (action === 'PortDraw' && (tool instanceof ConnectTool) && tool[`${endPoint}`] === 'ConnectorTargetEnd' &&
                            (canInConnect(objects[parseInt(i.toString(), 10)] as NodeModel) || (canPortInConnect(inPort)))))) {
                        actualTarget = this.getUmlConnectionTarget(objects[parseInt(i.toString(), 10)], diagram);
                        if (connector) {
                            actualTarget = this.isTarget(actualTarget as Node | Connector, diagram, action);
                        }
                        eventArg.actualObject = actualTarget as Node | Connector;
                        return actualTarget as IElement;
                    }
                }
            } else if (action === 'ConnectorTargetEnd' && source) {
                for (let i: number = objects.length - 1; i >= 0; i--) {
                    inPort = getInOutConnectPorts(objects[parseInt(i.toString(), 10)] as Node | Connector, true);
                    if ((objects[parseInt(i.toString(), 10)] instanceof Node || objects[parseInt(i.toString(), 10)] instanceof Connector)
                        && (canInConnect(objects[parseInt(i.toString(), 10)] as NodeModel) || (canPortInConnect(inPort)))) {
                        actualTarget = this.getUmlConnectionTarget(objects[parseInt(i.toString(), 10)], diagram);
                        actualTarget = this.isTarget(actualTarget as Node | Connector, diagram, action);
                        eventArg.actualObject = actualTarget as Node | Connector;
                        return actualTarget as IElement;
                    }
                }
            } else if (source && (action === 'Drag' || (diagram[`${eventHandler}`].tool instanceof MoveTool))) {
                let index: number = 0;
                for (let i: number = 0; i < objects.length; i++) {
                    const temp: NodeModel | ConnectorModel = objects[parseInt(i.toString(), 10)];
                    if (source !== temp && (temp instanceof Connector ||
                        !position || temp.wrapper.bounds.containsPoint(position))) {
                        if (canAllowDrop(temp as NodeModel | ConnectorModel)) {
                            if (!actualTarget) {
                                actualTarget = temp;
                                index = (actualTarget as Node | Connector).zIndex;
                            } else {
                                actualTarget = index >= (temp as Node | Connector).zIndex ? actualTarget : temp;
                                index = Math.max(index, (temp as Node | Connector).zIndex);
                            }
                        }
                    }
                }
                if (actualTarget && actualTarget.shape.type === 'Bpmn') {
                    if (diagram.selectedItems.nodes.length > 0 && diagram.selectedItems.nodes[0].shape.type === 'Bpmn'
                        && (diagram.selectedItems.nodes[0].shape as BpmnShape).shape !== 'TextAnnotation') {
                        // eslint-disable-next-line no-self-assign
                        actualTarget = actualTarget;
                    } else {
                        actualTarget = null;
                    }
                }
                if (actualTarget) {
                    eventArg.actualObject = actualTarget as Node;
                }
                return actualTarget as IElement;
            } else if ((action === 'Select' || action === 'Pan') && diagram[`${eventHandler}`].tool) {
                for (let i: number = objects.length - 1; i >= 0; i--) {
                    if (objects[parseInt(i.toString(), 10)] instanceof Connector) {
                        const objj1 = objects[i - 1] as NodeModel;
                        if (objects[i - 1] instanceof Node && objj1.ports) {
                            const portElement: DiagramElement = this.findTargetElement(objj1.wrapper, position, diagram, undefined);
                            if ((portElement && (portElement.id.match('_icon_content_shape$') || portElement.id.match('_icon_content_rect$')))) {
                                return objj1 as IElement;
                            }
                            for (let j: number = 0; j < objj1.ports.length; j++) {
                                if (portElement && portElement.id.match('_' + objj1.ports[parseInt(j.toString(), 10)].id + '$')) {
                                    if (canDraw(objj1.ports[parseInt(j.toString(), 10)], diagram)) {
                                        return objj1 as IElement;
                                    }
                                }
                            }
                        }
                    }
                }
                actualTarget = objects[objects.length - 1];
                eventArg.actualObject = actualTarget as Node;
                if (!diagram[`${eventHandler}`].itemClick(actualTarget, true)) {
                    if ((actualTarget as Node).parentId && diagram.nameTable[(actualTarget as Node).parentId]
                        && diagram.nameTable[(actualTarget as Node).parentId].shape.type !== 'Container') {
                        let obj: Node = actualTarget as Node;
                        const selected: boolean = isSelected(diagram, obj);
                        while (obj) {
                            if (isSelected(diagram, obj) && !selected) {
                                break;
                            }
                            actualTarget = obj;
                            // 912178-Tooltip for node is not shown when grouped at runtime
                            if (obj.tooltip.content !== '')
                            {
                                break;
                            }
                            obj = diagram.nameTable[obj.parentId];
                        }
                    }
                }
            } else if (action === 'Pan' || action === 'LayoutAnimation') {
                for (let i: number = objects.length - 1; i >= 0; i--) {
                    if (objects[parseInt(i.toString(), 10)] instanceof Node || objects[parseInt(i.toString(), 10)] instanceof Connector) {
                        const portElement
                            = this.findTargetElement(objects[parseInt(i.toString(), 10)].wrapper, position, diagram, undefined);
                        if ((action === 'Pan') || ((portElement && (portElement.id.match('_icon_content_shape$') || portElement.id.match('_icon_content_rect$'))))) {
                            return objects[parseInt(i.toString(), 10)] as IElement;
                        }
                    }
                }
            } else {
                actualTarget = objects[objects.length - 1];
                if (eventArg && actualTarget) {
                    eventArg.actualObject = actualTarget as Node;
                }
            }
        }
        return actualTarget as IElement;
    }
    /* tslint:enable */
    /** @private */
    public findElementUnderSelectedItem(obj: IElement, position: PointModel, diagram : Diagram, padding?: number): DiagramElement {
        //rewrite this for multiple selection
        if (obj instanceof Selector) {
            if (obj.nodes.length === 1 && (!obj.connectors || !obj.connectors.length)) {
                return this.findElementUnderMouse(obj.nodes[0] as IElement, position, diagram);
            } else if ((!obj.nodes || obj.nodes.length) && obj.connectors.length === 1) {
                return this.findElementUnderMouse(obj.connectors[0] as IElement, position, diagram);
            }
        } else {
            return this.findElementUnderMouse(obj, position, diagram, padding);
        }
        return null;
    }

    private findElementUnderMouse(obj: IElement, position: PointModel, diagram: Diagram, padding?: number): DiagramElement {
        return this.findTargetElement(obj.wrapper, position, diagram, padding);
    }
    /** @private */
    public findTargetElement(container: GroupableView, position: PointModel, diagram: Diagram, padding?: number): DiagramElement {
        for (let i: number = container.children.length - 1; i >= 0; i--) {
            const element: DiagramElement = container.children[parseInt(i.toString(), 10)];
            //Bug 957467: Annotation text box not rendered properly after flip the node
            //We calculate the flippedPoint on mousemove in findTargetElement method and assign
            //it to element and if the label is flipped we use this point to calculate the element flipped offset.
            let flippedBounds: MarginModel;
            if (element instanceof TextElement && isLabelFlipped(element) && (element as any).position) {
                const parentSize: ParentContainer = { width: container.desiredSize.width, height: container.desiredSize.height,
                    padding: container.padding, offsetX: container.offsetX, offsetY: container.offsetY,
                    parentTransform: container.parentTransform, rotateAngle: container.rotateAngle };
                const point: PointModel = getFlippedPoint(parentSize, element);
                element.flippedPoint = point;
                const px: number = point.x - element.corners.topLeft.x;
                const py: number = point.y - element.corners.topLeft.y;
                if (point) {
                    flippedBounds = { left: element.bounds.x + px, top: element.bounds.y + py,
                        right: element.bounds.x + px + element.bounds.width, bottom: element.bounds.y + py + element.bounds.height };
                    element.flippedPoint = point;
                } else {
                    element.flippedPoint = undefined;
                }
            } else {
                (element as TextElement).flippedPoint = undefined;
            }
            //Checking whether the annotation is visible or not
            if (element && (flippedBounds ? containsBounds(flippedBounds, position, padding || 0)
                : element.outerBounds.containsPoint(position, padding || 0))) {
                if (element.visible) {
                    if (element instanceof GroupableView) {
                        const target: DiagramElement = this.findTargetElement(element, position, diagram);
                        if (target) {
                            return target;
                        }
                    }
                    //EJ2-69047 - Node selection is improper while adding annotation for multiple nodes
                    //Checked textOverflow property to avoid the selection of text element with clip and ellipsis;
                    const textOverflow: boolean = ((element.style as TextStyleModel).textOverflow === 'Clip' || (element.style as TextStyleModel).textOverflow === 'Ellipsis');
                    // Primary check: If position is within element bounds, always select it
                    // This works for all cases including out-of-bounds annotations
                    //959366 - Annotation (Interaction): Label becomes non-selectable after dragging it outside the node and mouse-up
                    if ((flippedBounds ? containsBounds(flippedBounds, position, padding || 0)
                        : element.bounds.containsPoint(position, padding || 0))) {
                        return element;
                    }
                    // Fallback for clipped/ellipsis text: If in container bounds but not element bounds
                    // This preserves EJ2-69047 fix and tooltip functionality (913240)
                    if (textOverflow && container.bounds.containsPoint(position, padding || 0)) {
                        // 913240 - Tooltip for annotation not visible while text overflow sets to Clip or Ellipsis
                        return element;
                    }
                }
                //(EJ2-840331)Double click on node annotation will open the edit of invisible annotation
                else if (element instanceof PathElement && container && container.id) {
                    let getNode: (NodeModel | ConnectorModel);
                    if (container.id.includes('group_container')) {
                        const getId: string = container.id.slice(0, -15);
                        getNode = diagram.getObject(getId);
                    }
                    else {
                        getNode = diagram.getObject(container.id);
                    }
                    const port: PointPortModel = findPort(getNode, element.id);
                    // 913000: Connector not connected to port when visibility hidden
                    if (port) {
                        return element;
                    }
                }
            }
        }

        if (container.bounds.containsPoint(position, padding) && container.style.fill !== 'none') {
            return container;
        }
        return null;
    }
}
/** @private */
export interface Info {
    ctrlKey?: boolean;
    shiftKey?: boolean;
}
/** @private */
export interface MouseEventArgs {
    position?: PointModel;
    source?: IElement;
    sourceWrapper?: DiagramElement;
    target?: IElement;
    targetWrapper?: DiagramElement;
    info?: Info;
    startTouches?: TouchList | ITouches[];
    moveTouches?: TouchList | ITouches[];
    clickCount?: number;
    actualObject?: IElement;
    portId?: string;
}

/** @private */
export interface HistoryLog {
    hasStack?: boolean;
    isPreventHistory?: boolean;
}
