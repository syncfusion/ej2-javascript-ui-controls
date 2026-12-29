import { Diagram } from '../diagram';
import { Rect } from '../primitives/rect';
import { PointModel } from '../primitives/point-model';
import { Size } from '../primitives/size';
import { Node, SwimLane } from '../objects/node';
import { NodeModel, BpmnShapeModel, ContainerModel, LaneModel, SwimLaneModel } from '../objects/node-model';
import { Connector } from '../objects/connector';
import { ConnectorModel } from '../objects/connector-model';
import { MarginModel } from '../core/appearance-model';
import { GroupableView } from '../core/containers/container';
import { DiagramConstraints, NodeOverlapMode, RealAction } from '../enum/enum';
import { canAllowDrop, canMove } from '../utility/constraints-util';
import { findLane } from '../utility/swim-lane-util';
import { dropContainerChild } from '../utility/container-util';
import { cloneObject } from '../utility/base-util';
import { IElement } from '../objects/interface/IElement';

/** Overlaps smaller than this value are treated as touching edges. */
const TOLERANCE: number = 0.01;
/** Number of times the blocking nodes are collected before the last valid position is retained. */
const MAX_ITERATION: number = 40;

/** Rounding errors must not place the nodes outside the page or their parent, because the drag is ignored there. */
const ROUNDING_MARGIN: number = 1e-6;

/** Range of drag distances, for which a dragged node overlaps a stationary node. */
interface BlockedRange { left: number; right: number; top: number; bottom: number; }

/** Lowest and highest drag distance that is allowed by the page or by the parent of the dragged nodes. */
interface DragLimit { minX: number; maxX: number; minY: number; maxY: number; }

interface MovingNode { node: Node; bounds: Rect; }

interface ParentState { id: string; offsetX: number; offsetY: number; width: number; height: number; children: string[]; }

interface ChildState { node: Node; processId: string; parentId: string; margin: MarginModel; }

/**
 * Handles the `nodeOverlapMode` for one drag or nudge action.
 * All distances are measured from the position of the nodes at the start of the action.
 *
 * @private
 */
export class NodeOverlapHandler {
    /** Defines the mode at the start of the action. */
    public mode: NodeOverlapMode;

    /** Defines the difference between the requested position and the position that is free of overlap. */
    public adjustedOffset: PointModel = { x: 0, y: 0 };

    private diagram: Diagram;
    private movingNodes: MovingNode[] = [];
    private movingIds: { [key: string]: boolean } = {};
    /** Pairs of nodes that overlapped already, when the action started. */
    private existingOverlaps: { [key: string]: boolean } = {};
    /** Bounds of the parents at the start of the action. The parents can grow, when their children are dragged. */
    private parentBounds: { [key: string]: Rect } = {};
    private startOffset: PointModel;
    private selectionBounds: Rect;
    private parents: ParentState[] = [];
    private children: ChildState[] = [];
    private connectors: ConnectorModel[] = [];

    constructor(diagram: Diagram) {
        this.diagram = diagram;
        this.mode = diagram.nodeOverlapMode;
        this.collectMovingNodes();
        if (this.movingNodes.length) {
            this.selectionBounds = this.copyBounds(diagram.selectedItems.wrapper.bounds);
            this.startOffset = this.getCurrentOffset();
            for (const moving of this.movingNodes) {
                for (const node of this.findOverlappingNodes(moving, { x: 0, y: 0 })) {
                    this.existingOverlaps[moving.node.id + '|' + node.id] = true;
                }
            }
            if (this.mode === 'Revert') {
                this.saveState();
            }
        }
    }

    /**
     * Returns the handler for the selected nodes, or null when the overlap is not handled for them.
     *
     * @returns { NodeOverlapHandler } The handler for the selected nodes.
     * @param { Diagram } diagram - provide the diagram value.
     * @private
     */
    public static create(diagram: Diagram): NodeOverlapHandler {
        if ((diagram.nodeOverlapMode !== 'Restrict' && diagram.nodeOverlapMode !== 'Revert') || diagram.currentSymbol) {
            return null;
        }
        const handler: NodeOverlapHandler = new NodeOverlapHandler(diagram);
        return handler.movingNodes.length ? handler : null;
    }

    /**
     * Returns the distance moved since the start of the action.
     *
     * @returns { PointModel } The distance moved since the start of the action.
     * @private
     */
    public getMovedDistance(): PointModel {
        const current: PointModel = this.getCurrentOffset();
        return { x: current.x - this.startOffset.x, y: current.y - this.startOffset.y };
    }

    /**
     * Checks whether the nodes overlap any other node after they are moved by the given distance.
     *
     * @returns { boolean } True, when a new overlap is created.
     * @param { PointModel } distance - provide the distance from the start position.
     * @private
     */
    public hasOverlap(distance: PointModel): boolean {
        return this.getBlockedRanges(distance).length > 0;
    }

    /**
     * Checks whether the nodes overlap any other node after they are dropped in the given target.
     *
     * @returns { boolean } True, when a new overlap is created.
     * @param { IElement } target - provide the drop target.
     * @private
     */
    public isDroppedOverNode(target: IElement): boolean {
        if (this.diagram.selectedObject.helperObject) {
            return this.hasOverlap(this.getMovedDistance()) || this.hasOverlap(this.getDroppedDistance(target));
        }
        // The children of a sub process or container stop at its edges. So, each node can be moved by a different distance.
        const isOverlap: boolean = this.movingNodes.some((moving: MovingNode) => {
            return this.findOverlappingNodes(moving, this.getNodeDistance(moving)).length > 0;
        });
        const isChild: boolean = this.movingNodes.some((moving: MovingNode) => {
            return target && this.getParents(moving.node).indexOf(target as Node) !== -1;
        });
        return isOverlap || (!isChild && this.hasOverlap(this.getDroppedDistance(target)));
    }

    /**
     * Adjusts the next drag step, so that the nodes stay at the nearest position that is free of overlap.
     *
     * @returns { PointModel } The adjusted drag step.
     * @param { PointModel } step - provide the requested drag step.
     * @private
     */
    public restrictStep(step: PointModel): PointModel {
        const moved: PointModel = this.getMovedDistance();
        const requested: PointModel = { x: moved.x + step.x, y: moved.y + step.y };
        const free: PointModel = this.findNearestFreeDistance(requested, this.getDragLimit()) || moved;
        this.adjustedOffset = { x: requested.x - free.x, y: requested.y - free.y };
        return { x: free.x - moved.x, y: free.y - moved.y };
    }

    /**
     * Returns the distance after the drop target moves the nodes inside its padding and header.
     *
     * @returns { PointModel } The distance from the start position.
     * @param { IElement } target - provide the drop target.
     * @param { boolean } findFree - provide true to get the nearest position that is free of overlap inside the target.
     * @private
     */
    public getDroppedDistance(target: IElement, findFree?: boolean): PointModel {
        const moved: PointModel = this.getMovedDistance();
        const limit: DragLimit = this.getDragLimit();
        this.applyParentLimit(limit, target as Node, this.movingNodes);
        const dropped: PointModel = this.clamp(moved, limit);
        if (findFree && this.hasOverlap(dropped)) {
            return this.findNearestFreeDistance(dropped, limit) || moved;
        }
        return dropped;
    }

    /**
     * Restores the nodes, their parents and their connectors to the state at the start of the action.
     *
     * @returns { void }
     * @private
     */
    public revert(): void {
        const diagram: Diagram = this.diagram;
        const moved: PointModel = this.getMovedDistance();
        diagram.restrictedDeltaValue = { x: 0, y: 0 };
        diagram.commandHandler.dragSelectedObjects(-moved.x, -moved.y);
        const preventHistory: number = diagram.realActions & RealAction.PreventHistoryEntryForCollaboration;
        const isModified: string = '_isModified';
        const wasModified: boolean = diagram.isModified;
        diagram.realActions |= RealAction.PreventHistoryEntryForCollaboration;
        this.restoreChildren();
        for (const parent of this.parents) {
            this.restoreParent(parent);
        }
        this.restorePositions();
        this.restoreConnectors();
        if (!preventHistory) {
            diagram.realActions &= ~RealAction.PreventHistoryEntryForCollaboration;
        }
        // Adding the child again must not mark the diagram as modified.
        diagram[`${isModified}`] = wasModified;
        diagram.updateSelector();
        diagram.refreshCanvasLayers();
    }

    private getCurrentOffset(): PointModel {
        const helper: NodeModel = this.diagram.selectedObject.helperObject;
        const wrapper: GroupableView = helper ? helper.wrapper : this.movingNodes[0].node.wrapper;
        // The helper is created at the center of the selection. So, its distance is measured from there.
        return helper ? {
            x: wrapper.offsetX - this.selectionBounds.center.x + this.movingNodes[0].bounds.center.x,
            y: wrapper.offsetY - this.selectionBounds.center.y + this.movingNodes[0].bounds.center.y
        } : { x: wrapper.bounds.center.x, y: wrapper.bounds.center.y };
    }

    private getNodeDistance(moving: MovingNode): PointModel {
        const current: PointModel = moving.node.wrapper.bounds.center;
        return { x: current.x - moving.bounds.center.x, y: current.y - moving.bounds.center.y };
    }

    private copyBounds(bounds: Rect): Rect {
        return new Rect(bounds.x, bounds.y, bounds.width, bounds.height);
    }

    private collectMovingNodes(): void {
        const nodes: Node[] = (this.diagram.selectedItems.nodes as Node[]).filter((node: Node) => canMove(node));
        for (const node of nodes) {
            this.movingIds[node.id] = true;
        }
        for (const node of nodes) {
            const parent: Node = this.diagram.nameTable[node.parentId];
            // Lanes, phases and headers are interchanged, and the children of a stack are reordered by dragging.
            const isReordered: boolean = node.isLane || node.isPhase || node.isHeader || node.isErField ||
                (parent && parent.container && parent.container.type === 'Stack');
            if (isReordered || this.hasMovingAncestor(node)) {
                continue;
            }
            const moving: MovingNode = { node: node, bounds: this.copyBounds(node.wrapper.bounds) };
            for (const ancestor of this.getParents(node)) {
                this.parentBounds[ancestor.id] = this.copyBounds(ancestor.wrapper.bounds);
            }
            // The distance is measured from the first node. The children of a sub process or container can stop at its edges.
            // So, the nodes without a parent are added first.
            if (parent || node.processId) {
                this.movingNodes.push(moving);
            } else {
                this.movingNodes.unshift(moving);
            }
        }
    }

    private getParents(node: Node): Node[] {
        const parents: Node[] = [];
        let parent: Node = this.diagram.nameTable[node.processId || node.parentId];
        while (parent && parents.indexOf(parent) === -1) {
            parents.push(parent);
            parent = this.diagram.nameTable[parent.processId || parent.parentId];
        }
        return parents;
    }

    private hasMovingAncestor(node: Node): boolean {
        return this.getParents(node).some((parent: Node) => this.movingIds[parent.id]);
    }

    private isAttachedAnnotation(node: Node): boolean {
        if ((node.shape as BpmnShapeModel).shape !== 'TextAnnotation') {
            return false;
        }
        return node.inEdges.some((id: string) => {
            const connector: Connector = this.diagram.nameTable[`${id}`];
            const source: Node = connector ? this.diagram.nameTable[connector.sourceID] : undefined;
            return source ? (this.movingIds[source.id] || this.hasMovingAncestor(source)) : false;
        });
    }

    private isObstacle(node: Node, movingNode: Node): boolean {
        if (!(node instanceof Node) || node.id === 'helper' || !node.visible || this.movingIds[node.id] ||
            this.existingOverlaps[movingNode.id + '|' + node.id]) {
            return false;
        }
        const parents: Node[] = this.getParents(node);
        const isSwimLanePart: boolean = node.isLane || node.isPhase || node.isHeader ||
            (parents.length > 0 && parents[0].shape.type === 'SwimLane');
        const isContainerHeader: boolean = parents.length > 0 && parents[0].shape.type === 'Container' &&
            ((parents[0].shape as ContainerModel).children || []).indexOf(node.id) === -1;
        if (isSwimLanePart || isContainerHeader || (node.shape.type === 'SwimLane' && movingNode.shape.type !== 'SwimLane') ||
            canAllowDrop(node)) {
            return false;
        }
        for (const parent of parents) {
            const activity: BpmnShapeModel = parent.shape as BpmnShapeModel;
            const isCollapsed: boolean = node.processId && activity.activity && activity.activity.subProcess &&
                activity.activity.subProcess.collapsed;
            if (this.movingIds[parent.id] || isCollapsed) {
                return false;
            }
        }
        return this.getParents(movingNode).indexOf(node) === -1 && !this.isAttachedAnnotation(node);
    }

    private findOverlappingNodes(moving: MovingNode, distance: PointModel): Node[] {
        const bounds: Rect = moving.bounds;
        const region: Rect = new Rect(bounds.x + distance.x, bounds.y + distance.y, bounds.width, bounds.height);
        return (this.diagram.spatialSearch.findObjects(region) as object[] as Node[]).filter((node: Node) => {
            return node && this.isObstacle(node, moving.node) &&
                this.isBlocked(this.getBlockedRange(moving, node), distance.x, distance.y);
        });
    }

    private getBlockedRange(moving: MovingNode, node: Node): BlockedRange {
        const bounds: Rect = this.parentBounds[node.id] || node.wrapper.bounds;
        return {
            left: bounds.left - moving.bounds.right, right: bounds.right - moving.bounds.left,
            top: bounds.top - moving.bounds.bottom, bottom: bounds.bottom - moving.bounds.top
        };
    }

    private getBlockedRanges(distance: PointModel): BlockedRange[] {
        const ranges: BlockedRange[] = [];
        for (const moving of this.movingNodes) {
            for (const node of this.findOverlappingNodes(moving, distance)) {
                ranges.push(this.getBlockedRange(moving, node));
            }
        }
        return ranges;
    }

    private isBlocked(range: BlockedRange, x: number, y: number): boolean {
        return x > range.left + TOLERANCE && x < range.right - TOLERANCE &&
            y > range.top + TOLERANCE && y < range.bottom - TOLERANCE;
    }

    private clamp(distance: PointModel, limit: DragLimit): PointModel {
        return {
            x: Math.max(limit.minX, Math.min(limit.maxX, distance.x)),
            y: Math.max(limit.minY, Math.min(limit.maxY, distance.y))
        };
    }

    /**
     * Finds the free position nearest to the requested position. The nearest free position is always at the requested position or
     * at the edges of the blocking nodes. So, only those positions are compared, and the blocking nodes are collected until the
     * nearest position does not overlap any node.
     *
     * @returns { PointModel } The nearest distance without overlap, or null when it is not found.
     * @param { PointModel } requested - provide the requested distance.
     * @param { DragLimit } limit - provide the allowed distance.
     * @private
     */
    private findNearestFreeDistance(requested: PointModel, limit: DragLimit): PointModel {
        if (limit.minX > limit.maxX || limit.minY > limit.maxY) {
            return null;
        }
        const start: PointModel = this.clamp(requested, limit);
        const ranges: BlockedRange[] = [];
        const xValues: number[] = [start.x];
        const yValues: number[] = [start.y];
        let nearest: PointModel = start;
        for (let i: number = 0; i < MAX_ITERATION; i++) {
            const blocked: BlockedRange[] = this.getBlockedRanges(nearest);
            if (!blocked.length) {
                return nearest;
            }
            for (const range of blocked) {
                ranges.push(range);
                this.addValue(xValues, range.left, limit.minX, limit.maxX);
                this.addValue(xValues, range.right, limit.minX, limit.maxX);
                this.addValue(yValues, range.top, limit.minY, limit.maxY);
                this.addValue(yValues, range.bottom, limit.minY, limit.maxY);
            }
            let length: number = Number.MAX_VALUE;
            for (const x of xValues) {
                for (const y of yValues) {
                    const current: number = (x - requested.x) * (x - requested.x) + (y - requested.y) * (y - requested.y);
                    if (current < length && !ranges.some((range: BlockedRange) => this.isBlocked(range, x, y))) {
                        length = current;
                        nearest = { x: x, y: y };
                    }
                }
            }
            if (length === Number.MAX_VALUE) {
                return null;
            }
        }
        return null;
    }

    private addValue(values: number[], value: number, min: number, max: number): void {
        if (value >= min && value <= max && values.indexOf(value) === -1) {
            values.push(value);
        }
    }

    private getDragLimit(): DragLimit {
        const limit: DragLimit = {
            minX: -Number.MAX_VALUE, maxX: Number.MAX_VALUE, minY: -Number.MAX_VALUE, maxY: Number.MAX_VALUE
        };
        const diagram: Diagram = this.diagram;
        const boundary: string = diagram.pageSettings.boundaryConstraints;
        const margin: number = ROUNDING_MARGIN;
        if (boundary === 'Page' || boundary === 'Diagram') {
            const width: number = boundary === 'Page' ? diagram.pageSettings.width : diagram.scroller.viewPortWidth;
            const height: number = boundary === 'Page' ? diagram.pageSettings.height : diagram.scroller.viewPortHeight;
            limit.maxX = width - this.selectionBounds.right - margin;
            limit.maxY = height - this.selectionBounds.bottom - margin;
        }
        if (boundary === 'Page' || boundary === 'Diagram' || diagram.constraints & DiagramConstraints.RestrictNegativeAxisDragDrop) {
            limit.minX = -this.selectionBounds.left + margin;
            limit.minY = -this.selectionBounds.top + margin;
        }
        for (const moving of this.movingNodes) {
            const parent: Node = this.diagram.nameTable[moving.node.processId || moving.node.parentId];
            if (parent && !parent.isLane) {
                this.applyParentLimit(limit, parent, [moving]);
            }
        }
        return limit;
    }

    // Lanes, sub processes and containers do not allow the children to be placed before their left and top edges.
    private applyParentLimit(limit: DragLimit, parent: Node, children: MovingNode[]): void {
        if (!(parent instanceof Node)) {
            return;
        }
        const bounds: Rect = parent.wrapper.bounds;
        let left: number = bounds.left; let top: number = bounds.top;
        const activity: BpmnShapeModel = parent.shape as BpmnShapeModel;
        if (parent.isLane && this.diagram.nameTable[parent.parentId]) {
            const swimLane: SwimLaneModel = this.diagram.nameTable[parent.parentId].shape;
            const lane: LaneModel = findLane(parent, this.diagram);
            const padding: number = (swimLane as SwimLane).padding || 0;
            left += padding; top += padding;
            if (lane && lane.header && (swimLane as SwimLane).hasHeader !== undefined) {
                if (swimLane.orientation === 'Horizontal' && parent.columnIndex === 0) {
                    left += lane.header.width || 0;
                } else if (swimLane.orientation === 'Vertical' && this.isFirstLaneRow(parent)) {
                    top += lane.header.height || 0;
                }
            }
        } else if (parent.shape.type === 'Container') {
            const header: { height?: number } = (parent.shape as ContainerModel).header as { height?: number };
            top += header && header.height ? header.height : 0;
        } else if (!(activity.activity && activity.activity.activity === 'SubProcess')) {
            return;
        }
        for (const moving of children) {
            limit.minX = Math.max(limit.minX, left - moving.bounds.left + ROUNDING_MARGIN);
            limit.minY = Math.max(limit.minY, top - moving.bounds.top + ROUNDING_MARGIN);
        }
    }

    private isFirstLaneRow(lane: Node): boolean {
        const swimLane: Node = this.diagram.nameTable[lane.parentId];
        const shape: SwimLaneModel = swimLane.shape as SwimLaneModel;
        return lane.rowIndex === ((shape as SwimLane).hasHeader ? 1 : 0);
    }

    private getChildIds(parent: Node): string[] {
        const activity: BpmnShapeModel = parent.shape as BpmnShapeModel;
        if (parent.shape.type === 'Container') {
            return (parent.shape as ContainerModel).children;
        }
        return activity.activity && activity.activity.subProcess ? activity.activity.subProcess.processes : undefined;
    }

    private saveState(): void {
        const connectorIds: string[] = [];
        const addEdges: Function = (node: Node): void => {
            for (const id of node.inEdges.concat(node.outEdges)) {
                if (connectorIds.indexOf(id) === -1) {
                    connectorIds.push(id);
                }
            }
        };
        for (const connector of this.diagram.selectedItems.connectors) {
            connectorIds.push(connector.id);
        }
        for (const node of this.diagram.nodes as Node[]) {
            if (this.movingIds[node.id] || this.hasMovingAncestor(node)) {
                addEdges(node);
            }
        }
        this.connectors = connectorIds.filter((id: string) => this.diagram.nameTable[`${id}`])
            .map((id: string) => cloneObject(this.diagram.nameTable[`${id}`]));
        for (const moving of this.movingNodes) {
            const node: Node = moving.node;
            this.children.push({
                node: node, processId: node.processId, parentId: node.parentId,
                margin: { left: node.margin.left, top: node.margin.top, right: node.margin.right, bottom: node.margin.bottom }
            });
            for (const parent of this.getParents(node)) {
                const isSaved: boolean = this.parents.some((state: ParentState) => state.id === parent.id);
                const children: string[] = this.getChildIds(parent);
                if (children && !isSaved) {
                    this.parents.push({
                        id: parent.id, offsetX: parent.offsetX, offsetY: parent.offsetY,
                        width: parent.width, height: parent.height, children: children.slice()
                    });
                }
            }
        }
    }

    // The node is removed from its sub process or container, when it is dragged outside. So, it is added again.
    private restoreChildren(): void {
        for (const child of this.children) {
            const node: Node = child.node;
            if (child.processId && !node.processId && this.diagram.bpmnModule) {
                this.diagram.bpmnModule.dropBPMNchild(this.diagram.nameTable[child.processId], node, this.diagram);
            } else if (child.parentId && !node.parentId && this.diagram.nameTable[child.parentId].shape.type === 'Container') {
                dropContainerChild(this.diagram.nameTable[child.parentId], node, this.diagram);
            }
        }
    }

    // The nodes that stopped at the edges of their parent are moved by a different distance. So, each position is restored.
    private restorePositions(): void {
        for (const child of this.children) {
            if (this.isPositionedByMargin(child)) {
                child.node.margin.left = child.margin.left; child.node.margin.top = child.margin.top;
                child.node.margin.right = child.margin.right; child.node.margin.bottom = child.margin.bottom;
                this.diagram.nodePropertyChange(child.node, {} as Node, { margin: child.margin } as Node);
            }
        }
        for (const state of this.parents) {
            const parent: Node = this.diagram.nameTable[state.id];
            if (!parent.isLane && parent.shape.type !== 'SwimLane') {
                parent.wrapper.measure(new Size(parent.wrapper.width, parent.wrapper.height));
                parent.wrapper.arrange(parent.wrapper.desiredSize);
            }
        }
        for (let i: number = 0; i < this.movingNodes.length; i++) {
            const moving: MovingNode = this.movingNodes[parseInt(i.toString(), 10)];
            const distance: PointModel = this.getNodeDistance(moving);
            if (this.isPositionedByMargin(this.children[parseInt(i.toString(), 10)])) {
                moving.node.offsetX = moving.node.wrapper.offsetX; moving.node.offsetY = moving.node.wrapper.offsetY;
                this.diagram.updateDiagramObject(moving.node);
                this.diagram.updateQuad(moving.node);
            } else if (Math.abs(distance.x) > TOLERANCE || Math.abs(distance.y) > TOLERANCE) {
                this.diagram.drag(moving.node, -distance.x, -distance.y);
            }
        }
    }

    // The children of a sub process and a container are positioned by their margin.
    private isPositionedByMargin(child: ChildState): boolean {
        const parent: Node = this.diagram.nameTable[child.processId || child.parentId];
        return parent ? this.getChildIds(parent) !== undefined : false;
    }

    private restoreParent(state: ParentState): void {
        const parent: Node = this.diagram.nameTable[state.id];
        const children: string[] = this.getChildIds(parent);
        children.splice(0, children.length);
        for (const id of state.children) {
            children.push(id);
        }
        if (parent.width !== state.width || parent.height !== state.height ||
            parent.offsetX !== state.offsetX || parent.offsetY !== state.offsetY) {
            const oldValues: NodeModel = {
                width: parent.width, height: parent.height, offsetX: parent.offsetX, offsetY: parent.offsetY
            };
            const newValues: NodeModel = {
                width: state.width, height: state.height, offsetX: state.offsetX, offsetY: state.offsetY
            };
            parent.width = state.width; parent.height = state.height;
            parent.offsetX = state.offsetX; parent.offsetY = state.offsetY;
            this.diagram.nodePropertyChange(parent, oldValues as Node, newValues as Node);
        }
    }

    private restoreConnectors(): void {
        for (const state of this.connectors) {
            const connector: Connector = this.diagram.nameTable[state.id];
            if (!connector) {
                continue;
            }
            const isDisconnected: boolean = connector.sourceID !== state.sourceID || connector.targetID !== state.targetID ||
                connector.sourcePortID !== state.sourcePortID || connector.targetPortID !== state.targetPortID;
            const oldValues: ConnectorModel = {
                sourceID: connector.sourceID, targetID: connector.targetID,
                sourcePortID: connector.sourcePortID, targetPortID: connector.targetPortID
            };
            const newValues: ConnectorModel = {
                sourcePoint: { x: state.sourcePoint.x, y: state.sourcePoint.y },
                targetPoint: { x: state.targetPoint.x, y: state.targetPoint.y }
            };
            connector.sourcePoint = { x: state.sourcePoint.x, y: state.sourcePoint.y };
            connector.targetPoint = { x: state.targetPoint.x, y: state.targetPoint.y };
            if (state.segments && state.segments.length) {
                newValues.segments = connector.segments = (cloneObject(state) as ConnectorModel).segments;
            }
            if (isDisconnected) {
                newValues.sourceID = connector.sourceID = state.sourceID;
                newValues.targetID = connector.targetID = state.targetID;
                newValues.sourcePortID = connector.sourcePortID = state.sourcePortID;
                newValues.targetPortID = connector.targetPortID = state.targetPortID;
            }
            this.diagram.connectorPropertyChange(connector, oldValues as Connector, newValues as Connector);
            this.diagram.updateDiagramObject(connector);
        }
    }
}
