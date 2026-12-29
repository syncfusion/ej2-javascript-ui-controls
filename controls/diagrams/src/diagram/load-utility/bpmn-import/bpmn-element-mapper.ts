import { BpmnIndex } from './bpmn-index';
import { BPMN_NAMESPACES } from './bpmn-xml-reader';
import { BpmnMappingRow, findBpmnMappingRow } from './bpmn-mapping-table';

/**
 * The EJ2 model fragment built for one semantic element. Geometry, ids, labels and style are added by later stages.
 *
 * @private
 */
export interface BpmnMappedElement {
    /** The manifest row of the element. */
    row: BpmnMappingRow;
    /** The node fragment (`{ shape }`), for elements drawn as nodes. */
    node?: Object;
    /** The connector fragment (`{ shape }`), for flows. */
    connector?: Object;
    /** For a boundary event: the host's semantic id and whether the host is a sub-process. */
    boundary?: { attachedToRef: string; hostIsSubProcess: boolean; event: Object };
}

const EVENT_TRIGGERS: { [definition: string]: string } = {
    messageEventDefinition: 'Message', timerEventDefinition: 'Timer', conditionalEventDefinition: 'Conditional',
    signalEventDefinition: 'Signal', escalationEventDefinition: 'Escalation', errorEventDefinition: 'Error',
    compensateEventDefinition: 'Compensation', linkEventDefinition: 'Link', cancelEventDefinition: 'Cancel',
    terminateEventDefinition: 'Terminate'
};

const SUB_PROCESS_NAMES: string[] = ['subProcess', 'transaction', 'adHocSubProcess'];
const GATEWAY_NAMES: string[] = ['exclusiveGateway', 'inclusiveGateway', 'parallelGateway', 'complexGateway', 'eventBasedGateway'];

/**
 * Returns the MODEL-namespace children of an element with one of the local names, in document order.
 *
 * @param {Element} element - The parent.
 * @param {string[]} names - The local names.
 * @returns {Element[]} The matching children.
 */
function modelChildren(element: Element, names: string[]): Element[] {
    const found: Element[] = [];
    for (let child: Element = element.firstElementChild; child; child = child.nextElementSibling) {
        if (child.namespaceURI === BPMN_NAMESPACES.model && names.indexOf(child.localName) >= 0) {
            found.push(child);
        }
    }
    return found;
}

/**
 * Reads a boolean attribute (`"true"` only, case-insensitive).
 *
 * @param {Element} element - The element.
 * @param {string} name - The attribute name.
 * @returns {boolean} True when the attribute is `true`.
 */
function isTrue(element: Element, name: string): boolean {
    const value: string = element.getAttribute(name);
    return !!value && value.toLowerCase() === 'true';
}

/**
 * Maps the loop characteristics of an activity.
 *
 * @param {Element} element - The activity.
 * @returns {string} The EJ2 loop type, or undefined when there is none.
 */
function loopOf(element: Element): string {
    if (modelChildren(element, ['standardLoopCharacteristics']).length) {
        return 'Standard';
    }
    const multi: Element[] = modelChildren(element, ['multiInstanceLoopCharacteristics']);
    if (multi.length) {
        return isTrue(multi[0], 'isSequential') ? 'SequenceMultiInstance' : 'ParallelMultiInstance';
    }
    return undefined;
}

/**
 * Maps the event definitions of an event to a trigger.
 *
 * @param {Element} element - The event.
 * @returns {string} The EJ2 trigger.
 */
function triggerOf(element: Element): string {
    let definitions: number = 0;
    let trigger: string = 'None';
    for (let child: Element = element.firstElementChild; child; child = child.nextElementSibling) {
        if (child.namespaceURI === BPMN_NAMESPACES.model && Object.prototype.hasOwnProperty.call(EVENT_TRIGGERS, child.localName)) {
            definitions++;
            trigger = EVENT_TRIGGERS[child.localName];
        } else if (child.namespaceURI === BPMN_NAMESPACES.model && child.localName === 'eventDefinitionRef') {
            definitions++;
        }
    }
    if (definitions > 1) {
        return isTrue(element, 'parallelMultiple') ? 'Parallel' : 'Multiple';
    }
    return trigger;
}

/**
 * Maps a task or call activity.
 *
 * @param {Element} element - The activity.
 * @param {BpmnMappingRow} row - Its manifest row.
 * @returns {Object} The node fragment.
 */
function mapTask(element: Element, row: BpmnMappingRow): Object {
    const task: { [key: string]: Object } = {
        type: element.localName === 'receiveTask' && isTrue(element, 'instantiate') ? 'InstantiatingReceive' : row.value
    };
    if (element.localName === 'callActivity') {
        task.call = true;
    }
    if (isTrue(element, 'isForCompensation')) {
        task.compensation = true;
    }
    const loop: string = loopOf(element);
    if (loop) {
        task.loop = loop;
    }
    return { shape: { type: 'Bpmn', shape: 'Activity', activity: { activity: 'Task', task: task } } };
}

/**
 * Maps a sub-process, transaction or ad hoc sub-process. Child target ids (`processes`) are set by a later stage.
 * Expanded or collapsed comes from `isExpanded` on the DI shape of the selected plane, not from the semantic element (`-011`).
 *
 * @param {Element} element - The sub-process.
 * @param {BpmnIndex} index - The document index.
 * @returns {Object} The node fragment.
 */
function mapSubProcess(element: Element, index: BpmnIndex): Object {
    const id: string = element.getAttribute('id');
    const shape: Element = id ? index.diRecordFor(id) : undefined;
    const subProcess: { [key: string]: Object } = { collapsed: !(shape && shape.getAttribute('isExpanded') === 'true') };
    if (element.localName === 'transaction') {
        subProcess.type = 'Transaction';
    } else if (isTrue(element, 'triggeredByEvent')) {
        subProcess.type = 'Event';
        // An expanded event sub-process is drawn with the event boundary (dotted border); a collapsed one keeps the default.
        if (!subProcess.collapsed) { subProcess.boundary = 'Event'; }
    }
    if (element.localName === 'adHocSubProcess') {
        subProcess.adhoc = true;
    }
    if (isTrue(element, 'isForCompensation')) {
        subProcess.compensation = true;
    }
    const loop: string = loopOf(element);
    if (loop) {
        subProcess.loop = loop;
    }
    return { shape: { type: 'Bpmn', shape: 'Activity', activity: { activity: 'SubProcess', subProcess: subProcess } } };
}

/**
 * Maps a start, intermediate or end event.
 *
 * @param {Element} element - The event.
 * @param {BpmnMappingRow} row - Its manifest row.
 * @returns {Object} The node fragment.
 */
function mapEvent(element: Element, row: BpmnMappingRow): Object {
    let event: string = row.value;
    if (element.localName === 'startEvent' && element.getAttribute('isInterrupting') === 'false') {
        event = 'NonInterruptingStart';
    }
    return { shape: { type: 'Bpmn', shape: 'Event', event: { event: event, trigger: triggerOf(element) } } };
}

/**
 * Maps a gateway. Event-based gateways use `instantiate` and `eventGatewayType`.
 *
 * @param {Element} element - The gateway.
 * @param {BpmnMappingRow} row - Its manifest row.
 * @returns {Object} The node fragment.
 */
function mapGateway(element: Element, row: BpmnMappingRow): Object {
    let type: string = row.value;
    if (element.localName === 'eventBasedGateway' && isTrue(element, 'instantiate')) {
        type = element.getAttribute('eventGatewayType') === 'Parallel' ? 'ParallelEventBased' : 'ExclusiveEventBased';
    }
    return { shape: { type: 'Bpmn', shape: 'Gateway', gateway: { type: type } } };
}

/**
 * Maps a sequence flow (TDQ-2): Default when the source names it as its default flow; else Conditional when it has a
 * condition expression and its source is not a gateway; else Normal.
 *
 * @param {Element} element - The flow.
 * @param {BpmnIndex} index - The document index.
 * @returns {Object} The connector fragment.
 */
function mapSequenceFlow(element: Element, index: BpmnIndex): Object {
    const sourceRef: string = element.getAttribute('sourceRef');
    const source: Element = sourceRef ? index.elementById(sourceRef) : undefined;
    const id: string = element.getAttribute('id');
    let sequence: string = 'Normal';
    if (source && id && source.getAttribute('default') === id) {
        sequence = 'Default';
    } else if (modelChildren(element, ['conditionExpression']).length && !(source && GATEWAY_NAMES.indexOf(source.localName) >= 0)) {
        sequence = 'Conditional';
    }
    return { shape: { type: 'Bpmn', flow: 'Sequence', sequence: sequence } };
}

/**
 * Maps a message flow. The DI `messageVisibleKind` of its edge selects the message marker.
 *
 * @param {Element} element - The flow.
 * @param {BpmnIndex} index - The document index.
 * @returns {Object} The connector fragment.
 */
function mapMessageFlow(element: Element, index: BpmnIndex): Object {
    const id: string = element.getAttribute('id');
    const edge: Element = id ? index.diRecordFor(id) : undefined;
    const kind: string = edge ? edge.getAttribute('messageVisibleKind') : null;
    const message: string = kind === 'initiating' ? 'InitiatingMessage' : kind === 'non_initiating' ? 'NonInitiatingMessage' : 'Default';
    return { shape: { type: 'Bpmn', flow: 'Message', message: message } };
}

/**
 * Maps an association by its `associationDirection`.
 *
 * @param {Element} element - The association.
 * @returns {Object} The connector fragment.
 */
function mapAssociation(element: Element): Object {
    const direction: string = element.getAttribute('associationDirection');
    const association: string = direction === 'One' ? 'Directional' : direction === 'Both' ? 'BiDirectional' : 'Default';
    return { shape: { type: 'Bpmn', flow: 'Association', association: association } };
}

/**
 * Maps a boundary event. The host is resolved later; a host that is a sub-process takes the event on its
 * `subProcess.events`, a task host gets a standalone event node (`-013`).
 *
 * @param {Element} element - The boundary event.
 * @param {BpmnIndex} index - The document index.
 * @returns {BpmnMappedElement} The partial mapping.
 */
function mapBoundaryEvent(element: Element, index: BpmnIndex): { node: Object; boundary: BpmnMappedElement['boundary'] } {
    const attachedToRef: string = element.getAttribute('attachedToRef');
    const host: Element = attachedToRef ? index.elementById(attachedToRef) : undefined;
    const interrupting: boolean = element.getAttribute('cancelActivity') !== 'false';
    const event: Object = { event: interrupting ? 'Intermediate' : 'NonInterruptingIntermediate', trigger: triggerOf(element) };
    return {
        node: { shape: { type: 'Bpmn', shape: 'Event', event: event } },
        boundary: { attachedToRef: attachedToRef, hostIsSubProcess: !!host && SUB_PROCESS_NAMES.indexOf(host.localName) >= 0, event: event }
    };
}

/**
 * Maps one MODEL element to its EJ2 model fragment and manifest row (design 5.5). Elements that are not drawn
 * (Preserved only, Unsupported, pools and lanes, which the swimlane stage builds) return only the row.
 *
 * @private
 * @param {Element} element - The semantic element.
 * @param {BpmnIndex} index - The document index.
 * @returns {BpmnMappedElement} The mapping.
 */
export function mapBpmnElement(element: Element, index: BpmnIndex): BpmnMappedElement {
    const row: BpmnMappingRow = findBpmnMappingRow(element.localName);
    switch (row.kind) {
    case 'Task':
        return { row: row, node: mapTask(element, row) };
    case 'SubProcess':
        return { row: row, node: mapSubProcess(element, index) };
    case 'Event':
        return { row: row, node: mapEvent(element, row) };
    case 'BoundaryEvent': {
        const mapped: { node: Object; boundary: BpmnMappedElement['boundary'] } = mapBoundaryEvent(element, index);
        return { row: row, node: mapped.node, boundary: mapped.boundary };
    }
    case 'Gateway':
        return { row: row, node: mapGateway(element, row) };
    case 'DataObject': {
        // isCollection lives on the referenced dataObject definition, not on the reference that is drawn.
        const definition: Element = element.localName === 'dataObjectReference' ?
            index.elementById(element.getAttribute('dataObjectRef')) : undefined;
        const collection: boolean = isTrue(element, 'isCollection') || (!!definition && isTrue(definition, 'isCollection'));
        return {
            row: row,
            node: { shape: { type: 'Bpmn', shape: 'DataObject', dataObject: { type: row.value, collection: collection } } }
        };
    }
    case 'DataStore':
        return { row: row, node: { shape: { type: 'Bpmn', shape: 'DataSource' } } };
    case 'TextAnnotation':
        return { row: row, node: { shape: { type: 'Bpmn', shape: 'TextAnnotation', textAnnotation: { textAnnotationTarget: '' } } } };
    case 'Group':
        return { row: row, node: { shape: { type: 'Bpmn', shape: 'Group' } } };
    case 'SequenceFlow':
        return { row: row, connector: mapSequenceFlow(element, index) };
    case 'MessageFlow':
        return { row: row, connector: mapMessageFlow(element, index) };
    case 'Association':
        return { row: row, connector: mapAssociation(element) };
    case 'DataAssociation':
        return { row: row, connector: { shape: { type: 'Bpmn', flow: 'Association', association: 'Directional' } } };
    default:
        return { row: row };
    }
}
