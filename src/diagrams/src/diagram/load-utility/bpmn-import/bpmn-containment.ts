import { BpmnDiagnosticCollector } from './bpmn-diagnostics';
import { BpmnBounds, readBpmnBounds } from './bpmn-geometry';
import { BpmnIndex } from './bpmn-index';
import { findBpmnMappingRow } from './bpmn-mapping-table';
import { BPMN_NAMESPACES } from './bpmn-xml-reader';

/**
 * The swimlane padding default. A lane child is kept at least this far from the lane edge (spike S4).
 *
 * @private
 */
export const SWIMLANE_PADDING: number = 20;

/**
 * The shipped lane header size. Lane children are placed in the grid frame, which includes the header region, so the minimum margin on
 * the header axis is this value plus the padding (spike S4).
 *
 * @private
 */
export const LANE_HEADER_SIZE: number = 50;

/**
 * The width of the band BPMN tools draw the name of a pool in, used when no lane of the pool gives it.
 *
 * @private
 */
export const POOL_NAME_BAND: number = 30;

/**
 * The record kept when the lane relationships of a node disagree (`-075` (3)).
 *
 * @private
 */
export interface BpmnContainmentRecord {
    /** The semantic ids of the lanes whose `flowNodeRef` lists the node. */
    listedIn: string[];
    /** The semantic id of the lane the DI places the node in, or null when it is in none. */
    positionedIn: string;
    /** The semantic id of the lane that owns the node. */
    chosen: string;
}

/**
 * A margin in the grid frame of the swimlane.
 *
 * @private
 */
export interface BpmnMargin {
    /** Left. */
    left: number;
    /** Top. */
    top: number;
}

/**
 * The size and position properties of a pool; undefined values keep the shipped defaults.
 *
 * @private
 */
export interface BpmnPoolBox {
    /** Centre x. */
    offsetX?: number;
    /** Centre y. */
    offsetY?: number;
    /** Width. */
    width?: number;
    /** Height. */
    height?: number;
}

/**
 * The header of a pool: the name, and the size when the lanes give one.
 *
 * @private
 */
export interface BpmnPoolHeader {
    /** The name. */
    content: string;
    /** Header width of a horizontal pool. */
    width?: number;
    /** Header height of a vertical pool. */
    height?: number;
}

/**
 * A flow node placed in a lane.
 *
 * @private
 */
export interface BpmnPoolChild {
    /** The semantic element. */
    element: Element;
    /** The margin in the grid frame of the swimlane (pool left and top for a horizontal pool). Undefined without DI bounds. */
    margin?: BpmnMargin;
    /** True when the node was moved to the nearest position the swimlane allows. */
    repositioned: boolean;
    /** Set when the lane relationships disagree. */
    containment?: BpmnContainmentRecord;
}

/**
 * A lane of a pool, flattened to one level.
 *
 * @private
 */
export interface BpmnLanePlan {
    /** The EJ2 lane id. */
    id: string;
    /** The semantic lane element, or undefined for a derived lane. */
    element?: Element;
    /** True for the lane derived for a black-box pool or a process without a lane set (`-082`). */
    derived: boolean;
    /** The lane height (horizontal pool), from DI. */
    height?: number;
    /** The lane width (vertical pool), from DI. */
    width?: number;
    /** The lane name, for the lane header. */
    name?: string;
    /** The flow nodes placed in the lane, in document order. */
    children: BpmnPoolChild[];
}

/**
 * The plan of a pool: a `SwimLane` node with one phase and flattened lanes.
 *
 * @private
 */
export interface BpmnPoolPlan {
    /** The target id of the pool. */
    id: string;
    /** The orientation. */
    orientation: 'Horizontal' | 'Vertical';
    /** Centre x. */
    offsetX?: number;
    /** Centre y. */
    offsetY?: number;
    /** Width. */
    width?: number;
    /** Height. */
    height?: number;
    /** The header: the name, and the size when the lanes give one. */
    header: BpmnPoolHeader;
    /** Exactly one phase spanning the pool (`-081`). */
    phases: { id: string; offset: number }[];
    /** The flattened lanes, depth first. */
    lanes: BpmnLanePlan[];
    /**
     * The swimlane padding, when a child of the document is nearer a lane edge than the default padding. EJ2 keeps children at
     * least this far from the lane edges when lanes change, so the document positions need a padding no larger than the smallest gap.
     */
    padding?: number;
    /**
     * Children of the process that the document draws outside the pool. A lane child cannot leave its lane in EJ2, so these stay
     * top-level nodes at their document position; their lane membership is kept for the export.
     */
    outside?: BpmnPoolChild[];
}

interface BpmnPlacement {
    margin: BpmnMargin;
    repositioned: boolean;
    /** The distance from the child to the nearest edge of the lane content area. */
    gap: number;
}

interface LaneInfo {
    element: Element;
    id: string;
    bounds: BpmnBounds;
    listed: string[];
    plan: BpmnLanePlan;
    /**
     * Where EJ2 puts the lane on the stacking axis (top for a horizontal pool, left for a vertical one): EJ2 stacks lanes edge to edge
     * from the pool edge, whatever gaps or overlaps the document has between them.
     */
    stack?: number;
}

/**
 * Returns the MODEL-namespace children of an element with a local name.
 *
 * @param {Element} parent - The parent.
 * @param {string} localName - The local name.
 * @returns {Element[]} The children, in document order.
 */
function modelChildren(parent: Element, localName: string): Element[] {
    const found: Element[] = [];
    for (let child: Element = parent.firstElementChild; child; child = child.nextElementSibling) {
        if (child.namespaceURI === BPMN_NAMESPACES.model && child.localName === localName) {
            found.push(child);
        }
    }
    return found;
}

/**
 * Collects the lanes of a lane set depth first, and records one `FlattenedLane` Warning for each lane nested in another.
 *
 * @param {Element} laneSet - The `laneSet`.
 * @param {boolean} nested - True when the lane set belongs to a lane.
 * @param {Element[]} out - Receives the lanes that hold flow nodes, depth first.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warnings.
 * @returns {void}
 */
function collectLanes(laneSet: Element, nested: boolean, out: Element[], index: BpmnIndex, collector: BpmnDiagnosticCollector): void {
    modelChildren(laneSet, 'lane').forEach((lane: Element) => {
        const inner: Element[] = modelChildren(lane, 'childLaneSet');
        if (nested) {
            collector.add('FlattenedLane', {
                elementId: lane.getAttribute('id') || undefined, elementType: 'lane', position: index.positionOf(lane)
            });
        }
        // A lane whose child lane sets hold no lanes (bpmn.io writes an empty one) is a leaf; its empty set is kept for the export.
        if (inner.every((set: Element) => modelChildren(set, 'lane').length === 0)) {
            out.push(lane);
        } else {
            inner.forEach((set: Element) => { collectLanes(set, true, out, index, collector); });
        }
    });
}

const NODE_KINDS: string[] = ['Task', 'SubProcess', 'Event', 'Gateway', 'DataObject', 'DataStore', 'TextAnnotation', 'Group'];
// Elements a lane lists only when the document did.
const LISTED_EXTRAS: string[] = ['dataObjectReference', 'dataStoreReference', 'dataObject', 'dataInput', 'dataOutput', 'textAnnotation',
    'group'];

/**
 * Removes binary floating point noise from a sum of two-decimal values.
 *
 * @param {number} value - The value.
 * @returns {number} The value rounded to two decimals.
 */
function round2(value: number): number {
    return Math.round(value * 100) / 100;
}

/**
 * Returns the flow nodes of a process that are placed in lanes: the direct children that are drawn as nodes. Sub-process children stay
 * with their sub-process and a boundary event on a sub-process stays attached to its host (`-075`, precedence (a)).
 *
 * @param {Element} process - The process.
 * @returns {Element[]} The flow nodes, in document order.
 */
function laneNodesOf(process: Element): Element[] {
    const nodes: Element[] = [];
    for (let child: Element = process.firstElementChild; child; child = child.nextElementSibling) {
        if (child.namespaceURI !== BPMN_NAMESPACES.model) {
            continue;
        }
        const kind: string = findBpmnMappingRow(child.localName).kind;
        if (NODE_KINDS.indexOf(kind) >= 0 || kind === 'BoundaryEvent') {
            // A boundary event is a node of its own in the lane that contains it, whatever its host.
            nodes.push(child);
        }
        if (child.localName === 'ioSpecification') {
            // The data inputs and outputs of the process are drawn in the lanes too.
            modelChildren(child, 'dataInput').concat(modelChildren(child, 'dataOutput')).forEach((d: Element) => { nodes.push(d); });
        }
    }
    return nodes;
}

/**
 * Tests whether a point lies in a box, edges included.
 *
 * @param {BpmnBounds} box - The box.
 * @param {number} x - The point x.
 * @param {number} y - The point y.
 * @returns {boolean} True when the point is inside.
 */
function contains(box: BpmnBounds, x: number, y: number): boolean {
    return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
}

/**
 * Lists the lanes whose `flowNodeRef` names a node.
 *
 * @param {LaneInfo[]} lanes - The lanes.
 * @param {string} id - The node id.
 * @returns {LaneInfo[]} The lanes that list it, in document order.
 */
function listingLanes(lanes: LaneInfo[], id: string): LaneInfo[] {
    return id ? lanes.filter((lane: LaneInfo) => lane.listed.indexOf(id) >= 0) : [];
}

/**
 * Picks the lane that owns a node (design 5.8 (c) to (e)).
 *
 * @param {LaneInfo[]} candidates - The lanes whose DI box contains the node centre.
 * @param {LaneInfo[]} listing - The lanes that list the node.
 * @param {LaneInfo[]} lanes - Every lane, in document order.
 * @returns {LaneInfo} The owner.
 */
function chooseLane(candidates: LaneInfo[], listing: LaneInfo[], lanes: LaneInfo[]): LaneInfo {
    if (candidates.length === 1) {
        return candidates[0];
    }
    if (candidates.length > 1) {
        const listedCandidates: LaneInfo[] = candidates.filter((lane: LaneInfo) => listing.indexOf(lane) >= 0);
        if (listedCandidates.length === 1) {
            return listedCandidates[0];
        }
        let best: LaneInfo = candidates[0];
        candidates.forEach((lane: LaneInfo) => {
            if (lane.bounds.width * lane.bounds.height < best.bounds.width * best.bounds.height) {
                best = lane;
            }
        });
        return best;
    }
    return listing.length > 0 ? listing[0] : lanes[0];
}

/**
 * Converts a node's DI position into the margin of the swimlane grid frame and applies the minimum the swimlane keeps (spike S4).
 * For a horizontal pool the margin is relative to the pool left and the lane top; for a vertical pool, to the lane left and the
 * pool top. The minimum on the header axis is the lane header size plus the padding, and the padding on the other axis.
 *
 * @param {BpmnBounds} node - The node DI box.
 * @param {BpmnBounds} pool - The pool DI box.
 * @param {BpmnBounds} lane - The lane DI box.
 * @param {boolean} horizontal - True for a horizontal pool.
 * @param {number} headerSize - The lane header size on the header axis.
 * @returns {BpmnPlacement} The margin and whether it was moved.
 */
function marginOf(node: BpmnBounds, pool: BpmnBounds, lane: BpmnBounds, horizontal: boolean, headerSize: number): BpmnPlacement {
    // EJ2 places a lane child from the top-left of the lane canvas. A horizontal lane canvas starts at the pool left (the name band is
    // above the pool); a vertical one starts below the pool name band, where the BPMN lane starts too.
    let left: number = round2(node.x - (horizontal ? pool.x : lane.x));
    let top: number = round2(node.y - lane.y);
    // Only the lane header is out of bounds for a child. A child nearer the edge than the swimlane padding keeps its document
    // position; the pool takes a smaller padding instead (see `BpmnPoolPlan.padding`).
    const minLeft: number = horizontal ? headerSize : 0;
    const minTop: number = horizontal ? 0 : headerSize;
    let repositioned: boolean = false;
    if (left < minLeft) {
        left = minLeft;
        repositioned = true;
    }
    if (top < minTop) {
        top = minTop;
        repositioned = true;
    }
    // EJ2 also keeps the padding below and to the right of a child, and grows the lane when a child is nearer than that.
    const right: number = lane.x + lane.width - (node.x + node.width);
    const bottom: number = lane.y + lane.height - (node.y + node.height);
    return { margin: { left: left, top: top }, repositioned: repositioned, gap: Math.min(left - minLeft, top - minTop, right, bottom) };
}

/**
 * The pool box in EJ2 terms: centre and size. Undefined without usable DI, so the shipped defaults apply.
 *
 * @param {BpmnBounds} box - The pool DI box.
 * @returns {BpmnPoolBox} The properties to set.
 */
function poolBox(box: BpmnBounds): BpmnPoolBox {
    if (!box || box.width <= 0 || box.height <= 0) {
        return {};
    }
    return { offsetX: round2(box.x + box.width / 2), offsetY: round2(box.y + box.height / 2), width: box.width, height: box.height };
}

/**
 * The distance from the pool edge to the first lane that has usable DI (`-081`), or undefined when no lane gives one, in which case the
 * shipped default header size applies and nothing is reported.
 *
 * @param {LaneInfo[]} infos - The lanes.
 * @param {BpmnBounds} box - The pool DI box.
 * @param {boolean} horizontal - True for a horizontal pool.
 * @param {BpmnBounds[]} children - The boxes of the children of the pool, if known.
 * @returns {number} The header size, or undefined.
 */
function headerSizeOf(infos: LaneInfo[], box: BpmnBounds, horizontal: boolean, children?: BpmnBounds[]): number {
    const usable: BpmnBounds[] = infos.filter((info: LaneInfo) => !info.plan.derived && info.bounds).map((info: LaneInfo) => info.bounds);
    if (box && usable.length === 0 && children) {
        // No lane gives the band of the pool name. BPMN tools draw it 30 wide; a child nearer the pool edge than that narrows it, so
        // the child keeps its document position next to the band.
        const gaps: number[] = children.map((c: BpmnBounds) => round2(horizontal ? c.x - box.x : c.y - box.y))
            .filter((g: number) => g >= 1);
        return Math.min.apply(null, [POOL_NAME_BAND].concat(gaps));
    }
    if (!box || usable.length === 0) {
        return undefined;
    }
    const edge: number = Math.min.apply(null, usable.map((b: BpmnBounds) => horizontal ? b.x : b.y));
    const size: number = round2(edge - (horizontal ? box.x : box.y));
    // Lanes that start at the pool edge give a band of 0: the lane headers take no room, so the content keeps its position.
    return size >= 0 ? size : undefined;
}

/**
 * Builds the pool header: the name, and the size when the lanes give one.
 *
 * @param {Element} participant - The participant.
 * @param {number} size - The header size, or undefined for the shipped default.
 * @param {boolean} horizontal - True for a horizontal pool.
 * @returns {BpmnPoolHeader} The header.
 */
function headerOf(participant: Element, size: number, horizontal: boolean): BpmnPoolHeader {
    const header: BpmnPoolHeader = { content: participant.getAttribute('name') || '' };
    if (size !== undefined) {
        if (horizontal) { header.width = size; } else { header.height = size; }
    }
    return header;
}

/**
 * Places flow nodes into lanes in document order (design 5.8). A node whose lane relationships disagree gets one
 * `LaneMembershipConflict` Warning and a containment record; none of these makes the result partial.
 *
 * @param {Element[]} nodes - The flow nodes of the process.
 * @param {LaneInfo[]} lanes - The lanes of the pool.
 * @param {BpmnBounds} pool - The pool DI box, if any.
 * @param {boolean} horizontal - True for a horizontal pool.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warnings.
 * @param {BpmnBounds[]} others - The boxes of the other pools.
 * @param {number} headerSize - The lane header size on the header axis.
 * @param {BpmnPoolChild[]} outside - Receives the children that lie outside every lane.
 * @returns {void}
 */
function placeNodes(
    nodes: Element[], lanes: LaneInfo[], pool: BpmnBounds, horizontal: boolean, index: BpmnIndex,
    collector: BpmnDiagnosticCollector, others: BpmnBounds[], headerSize: number, outside: BpmnPoolChild[]
): number {
    const derivedOnly: boolean = lanes.length === 1 && lanes[0].plan.derived;
    let smallest: number = SWIMLANE_PADDING;
    nodes.forEach((node: Element) => {
        const id: string = node.getAttribute('id');
        const box: BpmnBounds = readBpmnBounds(id ? index.diRecordFor(id) : undefined);
        const usable: boolean = !!box && box.width > 0 && box.height > 0;
        const listing: LaneInfo[] = derivedOnly ? [] : listingLanes(lanes, id);
        const centreX: number = usable ? box.x + box.width / 2 : 0;
        const centreY: number = usable ? box.y + box.height / 2 : 0;
        if (usable && pool && !contains(pool, centreX, centreY)) {
            // Drawn outside the pool (an annotation between two pools, for example): not a lane child. It keeps its document position
            // as a top-level node, and its lanes are kept for the export. A node a lane lists, or one drawn in another pool, is
            // reported: it does not move with its pool in the Diagram.
            outside.push({
                element: node, repositioned: false,
                containment: { listedIn: listing.map((lane: LaneInfo) => lane.id), positionedIn: null, chosen: null }
            });
            if (listing.length || others.some((o: BpmnBounds) => contains(o, centreX, centreY))) {
                collector.add('LaneMembershipConflict', {
                    elementId: id || undefined, elementType: node.localName, position: index.positionOf(node)
                });
            }
            return;
        }
        const candidates: LaneInfo[] = !usable || derivedOnly ? [] : lanes.filter((lane: LaneInfo) =>
            !!lane.bounds && contains(lane.bounds, centreX, centreY));
        const owner: LaneInfo = derivedOnly ? lanes[0] : chooseLane(candidates, listing, lanes);
        const child: BpmnPoolChild = { element: node, repositioned: false };
        if (usable && pool) {
            // A derived lane has no box of its own; in a vertical pool its canvas starts below the pool name band.
            // A lane is measured where EJ2 stacks it, so the child keeps its document position even when the lanes of the document
            // leave gaps or overlap.
            const own: BpmnBounds = owner.bounds && !owner.plan.derived ? owner.bounds : undefined;
            const stacked: BpmnBounds = !own || owner.stack === undefined ? own : horizontal ?
                { x: own.x, y: owner.stack, width: own.width, height: own.height } :
                { x: owner.stack, y: own.y, width: own.width, height: own.height };
            const laneBox: BpmnBounds = own ? stacked :
                horizontal ? pool : { x: pool.x, y: pool.y + headerSize, width: pool.width, height: pool.height - headerSize };
            let moved: BpmnPlacement = marginOf(box, pool, laneBox, horizontal, headerSize);
            if (moved.repositioned && own && owner.stack !== undefined) {
                // Lanes that overlap a lot can push the stacked lane past the child; the lane of the document is used then.
                moved = marginOf(box, pool, own, horizontal, headerSize);
            }
            child.margin = moved.margin;
            child.repositioned = moved.repositioned;
            smallest = Math.min(smallest, moved.gap);
            if (moved.repositioned) {
                collector.add('NodeRepositioned', {
                    elementId: id || undefined, elementType: node.localName, position: index.positionOf(node)
                });
            }
        }
        if (!derivedOnly) {
            const others2: boolean = usable && candidates.length === 0 && others.some((o: BpmnBounds) => contains(o, centreX, centreY));
            const positioned: LaneInfo = candidates.length > 0 ? chooseLane(candidates, [], lanes) : undefined;
            // Consistent: the node is listed in exactly one lane, and that lane is one of those that contain it (or it has no DI).
            const listedOnce: boolean = listing.length === 1;
            const agrees: boolean = usable ? candidates.indexOf(listing[0]) >= 0 : true;
            const clean: boolean = listedOnce && agrees && !others2;
            if (clean && listing.length && LISTED_EXTRAS.indexOf(node.localName) >= 0) {
                // Data and artifacts are not flow nodes, yet some tools list them in a lane; the lane is kept so the export lists them
                // again.
                child.containment = { listedIn: listing.map((lane: LaneInfo) => lane.id), positionedIn: owner.id, chosen: owner.id };
            }
            if (!clean) {
                child.containment = {
                    listedIn: listing.map((lane: LaneInfo) => lane.id), positionedIn: positioned ? positioned.id : null, chosen: owner.id
                };
                collector.add('LaneMembershipConflict', {
                    elementId: id || undefined, elementType: node.localName, position: index.positionOf(node)
                });
            }
        }
        owner.plan.children.push(child);
    });
    return Math.max(0, Math.floor(smallest));
}

/**
 * Builds the pool of a participant (design 5.7.6 and 5.8): orientation, box, header, one phase, flattened lanes, and the flow nodes
 * of its process placed in lanes. A participant without a process is a black box with one empty derived lane. A process without a
 * lane set gets one derived lane spanning the pool (`-082`). The plan holds plain data; nothing is added to a Diagram.
 *
 * @private
 * @param {Element} participant - The `participant`.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warnings.
 * @param {Function} targetIdOf - Returns the target id of an element.
 * @param {BpmnBounds[]} others - The DI boxes of the other pools, used to tell a node drawn in another pool from one in no lane.
 * @returns {BpmnPoolPlan} The plan.
 */
export function buildBpmnPool(
    participant: Element, index: BpmnIndex, collector: BpmnDiagnosticCollector,
    targetIdOf: (element: Element) => string, others?: BpmnBounds[]
): BpmnPoolPlan {
    const id: string = targetIdOf(participant);
    const record: Element = index.diRecordFor(participant.getAttribute('id'));
    const box: BpmnBounds = readBpmnBounds(record);
    const horizontal: boolean = !record || record.getAttribute('isHorizontal') !== 'false';
    const processRef: string = participant.getAttribute('processRef');
    const process: Element = processRef ? index.elementById(processRef) : undefined;
    if (processRef && !process) {
        collector.add('DanglingReference', {
            elementId: participant.getAttribute('id') || undefined, elementType: 'participant',
            unresolvedReference: processRef, position: index.positionOf(participant)
        });
    }
    const laneElements: Element[] = [];
    if (process) {
        modelChildren(process, 'laneSet').forEach((set: Element) => { collectLanes(set, false, laneElements, index, collector); });
    }
    const infos: LaneInfo[] = laneElements.map((lane: Element) => {
        const refs: string[] = modelChildren(lane, 'flowNodeRef').map((r: Element) => (r.textContent || '').trim());
        const bounds: BpmnBounds = readBpmnBounds(index.diRecordFor(lane.getAttribute('id')));
        return {
            element: lane, id: lane.getAttribute('id'), bounds: bounds && bounds.width > 0 && bounds.height > 0 ? bounds : undefined,
            listed: refs, plan: {
                id: targetIdOf(lane), element: lane, derived: false, name: lane.getAttribute('name') || undefined,
                height: bounds && horizontal ? bounds.height : undefined, width: bounds && !horizontal ? bounds.width : undefined,
                children: [] as BpmnPoolChild[]
            }
        };
    });
    // EJ2 stacks lanes in model order, so they take the order the diagram draws them in (top to bottom, or left to right), which can
    // differ from the order of the lane set. Lanes without a box keep their relative order after the others.
    const ordered: LaneInfo[] = infos.map((info: LaneInfo, i: number) => ({ info: info, i: i }))
        .sort((a: { info: LaneInfo; i: number }, b: { info: LaneInfo; i: number }) => {
            const pa: number = a.info.bounds ? (horizontal ? a.info.bounds.y : a.info.bounds.x) : Infinity;
            const pb: number = b.info.bounds ? (horizontal ? b.info.bounds.y : b.info.bounds.x) : Infinity;
            return pa === pb ? a.i - b.i : (pa < pb ? -1 : 1);
        }).map((x: { info: LaneInfo }) => x.info);
    infos.splice(0, infos.length, ...ordered);
    if (box && infos.length && infos.every((info: LaneInfo) => !!info.bounds)) {
        let edge: number = horizontal ? box.y : box.x;
        infos.forEach((info: LaneInfo) => {
            info.stack = edge;
            edge = round2(edge + (horizontal ? info.bounds.height : info.bounds.width));
        });
    }
    if (infos.length === 0) {
        const derived: LaneInfo = {
            element: undefined, id: undefined, bounds: box, listed: [], plan: {
                id: id + '_lane0', derived: true, height: box && horizontal ? box.height : undefined,
                width: box && !horizontal ? box.width : undefined, children: []
            }
        };
        infos.push(derived);
    }
    // The lane headers take the size of the band the document gives the pool name, so the content keeps its place next to them.
    const childBoxes: BpmnBounds[] = process ? laneNodesOf(process).map((n: Element) =>
        readBpmnBounds(n.getAttribute('id') ? index.diRecordFor(n.getAttribute('id')) : undefined))
        .filter((b: BpmnBounds) => !!b && b.width > 0 && b.height > 0) : [];
    const size: number = headerSizeOf(infos, box, horizontal, childBoxes);
    const laneHeader: number = size !== undefined ? size : LANE_HEADER_SIZE;
    const outside: BpmnPoolChild[] = [];
    const padding: number = !process ? SWIMLANE_PADDING :
        placeNodes(laneNodesOf(process), infos, box, horizontal, index, collector, others || [], laneHeader, outside);
    const shape: BpmnPoolBox = poolBox(box);
    const plan: BpmnPoolPlan = {
        id: id, orientation: horizontal ? 'Horizontal' : 'Vertical', offsetX: shape.offsetX, offsetY: shape.offsetY,
        width: shape.width, height: shape.height, header: headerOf(participant, size, horizontal),
        phases: [], lanes: infos.map((info: LaneInfo) => info.plan)
    };
    if (padding < SWIMLANE_PADDING) { plan.padding = padding; }
    if (outside.length) { plan.outside = outside; }
    return plan;
}
