import { BpmnDiagnosticCollector } from './bpmn-diagnostics';
import { BpmnIndex } from './bpmn-index';
import { BPMN_NAMESPACES } from './bpmn-xml-reader';

/**
 * The positional tolerance of `-051`, in pixels.
 *
 * @private
 */
export const BPMN_TOLERANCE: number = 3;

/**
 * The margin added on every side of a derived sub-process shell (design 5.7.7). Equal to the swimlane padding default.
 *
 * @private
 */
export const DERIVED_SHELL_MARGIN: number = 20;

/**
 * A point in diagram coordinates.
 *
 * @private
 */
export interface BpmnPoint {
    /** X. */
    x: number;
    /** Y. */
    y: number;
}

/**
 * A DI box: top-left corner and size, already rounded.
 *
 * @private
 */
export interface BpmnBounds {
    /** Left. */
    x: number;
    /** Top. */
    y: number;
    /** Width. */
    width: number;
    /** Height. */
    height: number;
}

/**
 * The geometry of a node in EJ2 terms. A property left undefined keeps the shipped default.
 *
 * @private
 */
export interface BpmnNodeGeometry {
    /** Centre x. */
    offsetX?: number;
    /** Centre y. */
    offsetY?: number;
    /** Width. */
    width?: number;
    /** Height. */
    height?: number;
    /** True when the element had usable DI bounds. */
    usable: boolean;
    /** The DI bounds, when usable. */
    bounds?: BpmnBounds;
}

/**
 * The geometry of a connector in EJ2 terms.
 *
 * @private
 */
export interface BpmnConnectorGeometry {
    /** 'Straight' for two waypoints, 'Orthogonal' for more, and the default 'Orthogonal' when there are no usable waypoints. */
    type: 'Straight' | 'Orthogonal';
    /** The usable waypoints, rounded, in order. Empty when there are fewer than two. */
    points: BpmnPoint[];
    /**
     * One orthogonal segment per intermediate waypoint (the first and last waypoints are the source and target attachment
     * positions, not segments), so `max(0, N - 2)` for N waypoints. Empty for two waypoints.
     */
    segments: { type: 'Orthogonal'; direction: 'Left' | 'Right' | 'Top' | 'Bottom'; length: number }[];
}

/**
 * A label: the text, and the placement when DI label bounds give one. An undefined placement keeps the shipped default.
 *
 * @private
 */
export interface BpmnLabel {
    /** The label text, kept as plain text. */
    content: string;
    /** Annotation offset. For a node it is relative to the node's top-left and size and is not clamped (spike S3). */
    offset?: BpmnPoint;
    /** Connector labels only: the DI label box, and its top-left corner relative to the path point the offset names (absolute X/Y). */
    displacement?: BpmnPoint;
    size?: { width: number; height: number };
}

/**
 * The placement of a boundary event on its sub-process host.
 *
 * @private
 */
export interface BpmnBoundaryPlacement {
    /** The 0-1 offset on the host boundary. */
    offset: BpmnPoint;
    /** The distance from the DI centre to the boundary point. */
    distance: number;
}

const EXPONENT: RegExp = /^[eE]([+-]?\d+)$/;

/**
 * Rounds decimal text to two places, half away from zero, working on the digits so binary floating point cannot change the result.
 *
 * @private
 * @param {string} text - The attribute text.
 * @returns {number} The rounded number, or undefined when the text is not a decimal number.
 */
export function roundBpmnDecimal(text: string): number {
    if (typeof text !== 'string') {
        return undefined;
    }
    const trimmed: string = text.trim();
    const cut: number = trimmed.search(/[eE]/);
    const exponentMatch: RegExpExecArray = cut < 0 ? undefined : EXPONENT.exec(trimmed.substring(cut));
    if (cut >= 0 && !exponentMatch) {
        return undefined;
    }
    const mantissa: string = cut < 0 ? trimmed : trimmed.substring(0, cut);
    const parts: string[] = mantissa.replace(/^[+-]/, '').split('.');
    const digitsOnly: RegExp = /^\d*$/;
    if (parts.length > 2 || !digitsOnly.test(parts[0]) || (parts.length === 2 && !digitsOnly.test(parts[1])) ||
        (parts[0] === '' && (parts.length === 1 || parts[1] === ''))) {
        return undefined;
    }
    const sign: string = mantissa.charAt(0) === '-' ? '-' : '';
    let integer: string = parts[0];
    let fraction: string = parts.length === 2 ? parts[1] : '';
    const exponent: number = exponentMatch ? parseInt(exponentMatch[1], 10) : 0;
    if (exponent > 0) {
        while (fraction.length < exponent) { fraction += '0'; }
        integer += fraction.substring(0, exponent);
        fraction = fraction.substring(exponent);
    } else if (exponent < 0) {
        while (integer.length < -exponent) { integer = '0' + integer; }
        fraction = integer.substring(integer.length + exponent) + fraction;
        integer = integer.substring(0, integer.length + exponent);
    }
    while (fraction.length < 3) { fraction += '0'; }
    const up: boolean = fraction.charCodeAt(2) >= 53;
    let digits: string = (integer === '' ? '0' : integer) + fraction.substring(0, 2);
    if (up) {
        const chars: string[] = digits.split('');
        let i: number = chars.length - 1;
        while (i >= 0) {
            if (chars[i as number] === '9') { chars[i as number] = '0'; i--; } else { chars[i as number] = String(+chars[i as number] + 1); break; }
        }
        digits = (i < 0 ? '1' : '') + chars.join('');
    }
    digits = digits.replace(/^0+(?=\d{3})/, '');
    while (digits.length < 3) { digits = '0' + digits; }
    const value: number = Number(sign + digits.substring(0, digits.length - 2) + '.' + digits.substring(digits.length - 2));
    return value === 0 ? 0 : value;
}

/**
 * Returns the child elements of a DI element in the DC namespace, matched by namespace and local name.
 *
 * @param {Element} parent - The DI element.
 * @param {string} namespace - The namespace.
 * @param {string} localName - The local name.
 * @returns {Element[]} The matching children.
 */
function childrenOf(parent: Element, namespace: string, localName: string): Element[] {
    const found: Element[] = [];
    for (let child: Element = parent.firstElementChild; child; child = child.nextElementSibling) {
        if (child.namespaceURI === namespace && child.localName === localName) {
            found.push(child);
        }
    }
    return found;
}

/**
 * Reads a `dc:Bounds` child as rounded bounds.
 *
 * @private
 * @param {Element} holder - The element that owns the `Bounds` child: a shape or a label.
 * @returns {BpmnBounds} The bounds, or undefined when absent or not numeric.
 */
export function readBpmnBounds(holder: Element): BpmnBounds {
    if (!holder) {
        return undefined;
    }
    const boxes: Element[] = childrenOf(holder, BPMN_NAMESPACES.dc, 'Bounds');
    if (boxes.length === 0) {
        return undefined;
    }
    const x: number = roundBpmnDecimal(boxes[0].getAttribute('x'));
    const y: number = roundBpmnDecimal(boxes[0].getAttribute('y'));
    const width: number = roundBpmnDecimal(boxes[0].getAttribute('width'));
    const height: number = roundBpmnDecimal(boxes[0].getAttribute('height'));
    if (x === undefined || y === undefined || width === undefined || height === undefined) {
        return undefined;
    }
    return { x: x, y: y, width: width, height: height };
}

/**
 * Records one `MissingDiagramInfo` Warning for an element, however many of its properties are missing.
 *
 * @param {BpmnDiagnosticCollector} collector - The collector.
 * @param {Element} element - The semantic element.
 * @param {BpmnIndex} index - The document index.
 * @returns {void}
 */
function warnMissing(collector: BpmnDiagnosticCollector, element: Element, index: BpmnIndex): void {
    const warned: Map<Element, boolean> = warnedFor(collector);
    if (warned.has(element)) {
        return;
    }
    warned.set(element, true);
    collector.add('MissingDiagramInfo', {
        elementId: element.getAttribute('id') || undefined, elementType: element.localName, position: index.positionOf(element)
    });
}

const WARNED: Map<BpmnDiagnosticCollector, Map<Element, boolean>> = new Map<BpmnDiagnosticCollector, Map<Element, boolean>>();

/**
 * Returns the set of elements that already have a missing-DI Warning in this collector.
 *
 * @param {BpmnDiagnosticCollector} collector - The collector.
 * @returns {Map<Element, boolean>} The set.
 */
function warnedFor(collector: BpmnDiagnosticCollector): Map<Element, boolean> {
    if (!WARNED.has(collector)) {
        WARNED.set(collector, new Map<Element, boolean>());
    }
    return WARNED.get(collector);
}

/**
 * Converts the DI box of a node to EJ2 centre geometry (design 5.7.2).
 * Zero or negative size, or missing or unparsable bounds, is missing DI: every property stays undefined so the shipped default
 * applies, and one `MissingDiagramInfo` Warning is recorded for the element.
 *
 * @private
 * @param {Element} element - The semantic element.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warning.
 * @returns {BpmnNodeGeometry} The geometry.
 */
export function nodeGeometryOf(element: Element, index: BpmnIndex, collector: BpmnDiagnosticCollector): BpmnNodeGeometry {
    const id: string = element.getAttribute('id');
    const record: Element = id ? index.diRecordFor(id) : undefined;
    const box: BpmnBounds = readBpmnBounds(record);
    if (!box || box.width <= 0 || box.height <= 0) {
        warnMissing(collector, element, index);
        return { usable: false };
    }
    return {
        usable: true, bounds: box, width: box.width, height: box.height,
        offsetX: round2(box.x + box.width / 2), offsetY: round2(box.y + box.height / 2)
    };
}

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
 * Reads the usable waypoints of a flow's DI edge, rounded.
 *
 * @param {Element} record - The `BPMNEdge`.
 * @returns {BpmnPoint[]} The waypoints that have numeric coordinates.
 */
function waypointsOf(record: Element): BpmnPoint[] {
    const points: BpmnPoint[] = [];
    if (record) {
        childrenOf(record, BPMN_NAMESPACES.di, 'waypoint').forEach((w: Element) => {
            const x: number = roundBpmnDecimal(w.getAttribute('x'));
            const y: number = roundBpmnDecimal(w.getAttribute('y'));
            if (x !== undefined && y !== undefined) {
                points.push({ x: x, y: y });
            }
        });
    }
    return points;
}

/**
 * Builds the connector geometry of a flow (a straight line for two waypoints, an orthogonal route for more): the first and last waypoints are the source and target attachment positions
 * and the intermediate waypoints become segments, in order. Fewer than two usable waypoints gives no segments and one
 * `MissingDiagramInfo` Warning.
 *
 * @private
 * @param {Element} element - The flow.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warning.
 * @returns {BpmnConnectorGeometry} The geometry.
 */
export function connectorGeometryOf(element: Element, index: BpmnIndex, collector: BpmnDiagnosticCollector): BpmnConnectorGeometry {
    const id: string = element.getAttribute('id');
    const points: BpmnPoint[] = waypointsOf(id ? index.diRecordFor(id) : undefined);
    if (points.length < 2) {
        warnMissing(collector, element, index);
        return { type: 'Orthogonal', points: [], segments: [] };
    }
    if (points.length === 2) {
        return { type: 'Straight', points: points, segments: [] };
    }
    const segments: BpmnConnectorGeometry['segments'] = [];
    for (let i: number = 1; i < points.length - 1; i++) {
        const dx: number = points[i as number].x - points[i - 1].x;
        const dy: number = points[i as number].y - points[i - 1].y;
        const horizontal: boolean = Math.abs(dx) >= Math.abs(dy);
        segments.push({
            type: 'Orthogonal',
            direction: horizontal ? (dx < 0 ? 'Left' : 'Right') : (dy < 0 ? 'Top' : 'Bottom'),
            length: Math.round(Math.abs(horizontal ? dx : dy) * 100) / 100
        });
    }
    return { type: 'Orthogonal', points: points, segments: segments };
}

const LABEL_NEEDS_BOUNDS: string[] = [
    'startEvent', 'endEvent', 'intermediateCatchEvent', 'intermediateThrowEvent', 'boundaryEvent',
    'exclusiveGateway', 'inclusiveGateway', 'parallelGateway', 'complexGateway', 'eventBasedGateway',
    'dataObjectReference', 'dataObject', 'dataInput', 'dataOutput', 'dataStoreReference', 'group',
    'sequenceFlow', 'messageFlow', 'association'
];

/**
 * Finds the DI label bounds of a record.
 *
 * @param {Element} record - The shape or edge.
 * @returns {BpmnBounds} The label bounds, or undefined.
 */
function labelBoundsOf(record: Element): BpmnBounds {
    if (!record) {
        return undefined;
    }
    const labels: Element[] = childrenOf(record, BPMN_NAMESPACES.bpmndi, 'BPMNLabel');
    return labels.length > 0 ? readBpmnBounds(labels[0]) : undefined;
}

/**
 * Builds the label of a node (design 5.7.4). The text is the plain `name`. With DI label bounds the offset is the label centre relative
 * to the node's top-left and size; it is not clamped (spike S3). Without label bounds the shipped placement is used, and the element
 * kinds that need bounds get one `MissingDiagramInfo` Warning, merged with any other missing-DI Warning of the element.
 *
 * @private
 * @param {Element} element - The semantic element.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warning.
 * @returns {BpmnLabel} The label, or undefined when the name is empty or absent.
 */
export function nodeLabelOf(element: Element, index: BpmnIndex, collector: BpmnDiagnosticCollector): BpmnLabel {
    return placedLabelOf(element, element.getAttribute('name'), index, collector);
}

/**
 * Builds the label of a Group. A Group has no `name`: its text is the `value` of the `categoryValue` that `categoryValueRef` names.
 * Without a reference there is no label. A reference that does not resolve to a `categoryValue` gives no label and one
 * `DanglingReference` Warning. Placement follows `nodeLabelOf`.
 *
 * @private
 * @param {Element} element - The group.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warning.
 * @returns {BpmnLabel} The label, or undefined.
 */
export function groupLabelOf(element: Element, index: BpmnIndex, collector: BpmnDiagnosticCollector): BpmnLabel {
    const ref: string = element.getAttribute('categoryValueRef');
    if (!ref) {
        return undefined;
    }
    const value: Element = index.elementById(ref);
    if (!value || value.namespaceURI !== BPMN_NAMESPACES.model || value.localName !== 'categoryValue') {
        collector.add('DanglingReference', {
            elementId: element.getAttribute('id') || undefined, elementType: element.localName, unresolvedReference: ref,
            position: index.positionOf(element)
        });
        return undefined;
    }
    return placedLabelOf(element, value.getAttribute('value'), index, collector);
}

/**
 * Places a label text on an element from the DI label bounds (shared by nodes and groups).
 *
 * @param {Element} element - The semantic element.
 * @param {string} text - The label text.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warning.
 * @returns {BpmnLabel} The label, or undefined when the text is empty.
 */
function placedLabelOf(element: Element, text: string, index: BpmnIndex, collector: BpmnDiagnosticCollector): BpmnLabel {
    if (!text) {
        return undefined;
    }
    const id: string = element.getAttribute('id');
    const record: Element = id ? index.diRecordFor(id) : undefined;
    const label: BpmnLabel = { content: text };
    const box: BpmnBounds = labelBoundsOf(record);
    const node: BpmnBounds = readBpmnBounds(record);
    if (box && node && node.width > 0 && node.height > 0) {
        label.offset = {
            x: ((box.x + box.width / 2) - node.x) / node.width,
            y: ((box.y + box.height / 2) - node.y) / node.height
        };
    } else if (LABEL_NEEDS_BOUNDS.indexOf(element.localName) >= 0) {
        warnMissing(collector, element, index);
    }
    return label;
}

/**
 * Returns the distance between two points.
 *
 * @param {BpmnPoint} a - The first point.
 * @param {BpmnPoint} b - The second point.
 * @returns {number} The distance.
 */
function distanceBetween(a: BpmnPoint, b: BpmnPoint): number {
    return Math.sqrt(Math.pow(b.x - a.x, 2) + Math.pow(b.y - a.y, 2));
}

/**
 * Finds the point on a polyline nearest to a target.
 *
 * @param {BpmnPoint[]} points - The polyline points.
 * @param {number} x - Target x.
 * @param {number} y - Target y.
 * @returns {object} The arc-length fraction (0 to 1) and the nearest point.
 */
function nearestOnPath(points: BpmnPoint[], x: number, y: number): { fraction: number; point: BpmnPoint } {
    let total: number = 0;
    const lengths: number[] = [];
    for (let i: number = 1; i < points.length; i++) {
        const length: number = distanceBetween(points[i - 1], points[i as number]);
        lengths.push(length);
        total += length;
    }
    let best: number = Infinity;
    let bestArc: number = 0;
    let bestPoint: BpmnPoint = points[0];
    let walked: number = 0;
    for (let i: number = 1; i < points.length; i++) {
        const a: BpmnPoint = points[i - 1];
        const b: BpmnPoint = points[i as number];
        const length: number = lengths[i - 1];
        const dot: number = (x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y);
        const t: number = length === 0 ? 0 : Math.max(0, Math.min(1, dot / (length * length)));
        const distance: number = Math.sqrt(Math.pow(x - (a.x + t * (b.x - a.x)), 2) + Math.pow(y - (a.y + t * (b.y - a.y)), 2));
        if (distance < best) {
            best = distance;
            bestArc = walked + t * length;
            bestPoint = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
        }
        walked += length;
    }
    return { fraction: total === 0 ? 0 : bestArc / total, point: bestPoint };
}

/**
 * Builds the label of a flow: a path annotation whose offset is the arc-length fraction of the polyline point nearest the DI label
 * centre. A named flow without label bounds uses the shipped placement and gets one `MissingDiagramInfo` Warning.
 *
 * @private
 * @param {Element} element - The flow.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnConnectorGeometry} geometry - The geometry of the flow.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warning.
 * @returns {BpmnLabel} The label, or undefined when the name is empty or absent.
 */
export function connectorLabelOf(
    element: Element, index: BpmnIndex, geometry: BpmnConnectorGeometry, collector: BpmnDiagnosticCollector
): BpmnLabel {
    const name: string = element.getAttribute('name');
    if (!name) {
        return undefined;
    }
    const id: string = element.getAttribute('id');
    const box: BpmnBounds = labelBoundsOf(id ? index.diRecordFor(id) : undefined);
    const label: BpmnLabel = { content: name };
    if (box && geometry.points.length >= 2) {
        const near: { fraction: number; point: BpmnPoint } =
            nearestOnPath(geometry.points, box.x + box.width / 2, box.y + box.height / 2);
        label.offset = { x: near.fraction, y: 0 };
        // The label box hangs from its top-left corner, so the vector to it is absolute X/Y and does not depend on the segment angle.
        label.displacement = { x: round2(box.x - near.point.x), y: round2(box.y - near.point.y) };
        label.size = { width: box.width, height: box.height };
    } else {
        warnMissing(collector, element, index);
    }
    return label;
}

/**
 * Places a boundary event on its sub-process host (design 5.7.5): the nearest point on the host box perimeter to the event centre,
 * as a 0-1 offset. More than the tolerance away gives one `ApproximatedBoundaryPosition` Warning, which does not make the result partial.
 *
 * @private
 * @param {BpmnBounds} host - The host's DI box.
 * @param {BpmnPoint} centre - The event's DI centre.
 * @param {string} id - The event id.
 * @param {string} type - The event type.
 * @param {number} position - The event's document position.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warning.
 * @returns {BpmnBoundaryPlacement} The placement.
 */
export function boundaryOffsetOf(
    host: BpmnBounds, centre: BpmnPoint, id: string, type: string, position: number, collector: BpmnDiagnosticCollector
): BpmnBoundaryPlacement {
    const left: number = host.x;
    const right: number = host.x + host.width;
    const top: number = host.y;
    const bottom: number = host.y + host.height;
    const cx: number = Math.max(left, Math.min(right, centre.x));
    const cy: number = Math.max(top, Math.min(bottom, centre.y));
    let px: number = cx;
    let py: number = cy;
    const inside: boolean = centre.x >= left && centre.x <= right && centre.y >= top && centre.y <= bottom;
    if (inside) {
        const gaps: number[] = [cx - left, right - cx, cy - top, bottom - cy];
        const nearest: number = gaps.indexOf(Math.min(...gaps));
        if (nearest === 0) {
            px = left;
        } else if (nearest === 1) {
            px = right;
        } else if (nearest === 2) {
            py = top;
        } else {
            py = bottom;
        }
    }
    const distance: number = Math.sqrt(Math.pow(centre.x - px, 2) + Math.pow(centre.y - py, 2));
    if (distance > BPMN_TOLERANCE) {
        collector.add('ApproximatedBoundaryPosition', { elementId: id, elementType: type, position: position });
    }
    return { offset: { x: (px - host.x) / host.width, y: (py - host.y) / host.height }, distance: distance };
}

/**
 * Derives the shell of a sub-process that has no DI shape in the selected plane (design 5.7.7): the smallest rectangle containing
 * every child plus one uniform margin.
 *
 * @private
 * @param {BpmnBounds[]} children - The DI boxes of the children.
 * @returns {BpmnBounds} The shell, or undefined when there are no children.
 */
export function derivedShellOf(children: BpmnBounds[]): BpmnBounds {
    if (children.length === 0) {
        return undefined;
    }
    let left: number = Infinity;
    let top: number = Infinity;
    let right: number = -Infinity;
    let bottom: number = -Infinity;
    children.forEach((b: BpmnBounds) => {
        left = Math.min(left, b.x);
        top = Math.min(top, b.y);
        right = Math.max(right, b.x + b.width);
        bottom = Math.max(bottom, b.y + b.height);
    });
    return {
        x: left - DERIVED_SHELL_MARGIN, y: top - DERIVED_SHELL_MARGIN,
        width: right - left + 2 * DERIVED_SHELL_MARGIN, height: bottom - top + 2 * DERIVED_SHELL_MARGIN
    };
}
