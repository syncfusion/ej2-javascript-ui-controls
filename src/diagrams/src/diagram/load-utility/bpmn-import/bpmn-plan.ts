import { NodeConstraints } from '../../enum/enum';
import { BpmnDiagnosticCollector } from './bpmn-diagnostics';
import { BpmnIndex, bpmnElementRef } from './bpmn-index';
import { assignBpmnTargetIds, BpmnTargetIds } from './bpmn-id-generator';
import { BpmnMappedElement, mapBpmnElement } from './bpmn-element-mapper';
import { BPMN_NAMESPACES } from './bpmn-xml-reader';
import {
    BpmnBounds, BpmnConnectorGeometry, BpmnLabel, BpmnNodeGeometry, connectorGeometryOf, connectorLabelOf, roundBpmnDecimal,
    derivedShellOf, groupLabelOf, nodeGeometryOf, nodeLabelOf, readBpmnBounds
} from './bpmn-geometry';
import { BpmnLanePlan, BpmnPoolChild, BpmnPoolPlan, buildBpmnPool } from './bpmn-containment';
import { BpmnStyle, styleOf } from './bpmn-style';
import {
    BpmnPAttribute, BpmnPNode, BpmnPreserved, BpmnRefTest, consumedBpmnAttributes, isBpmnReferenceName, namespacesOf, pack,
    reportBpmnExtensions, snapshotBpmnElement, unsupportedBpmnContent, unsupportedBpmnDi
} from './bpmn-preservation';

/**
 * The in-memory plan of one import: every model the commit adds, in commit order (design 4, stages 1 to 7).
 *
 * @private
 */
export interface BpmnPlan {
    /** Swimlane models, added first. */
    swimlanes: Object[];
    /** Node models in document order; sub-process children come before their parent. */
    nodes: Object[];
    /**
     * Sub-process descendants inside a swimlane, parent before child. They are not top-level nodes: the commit attaches each one to
     * its sub-process through the EJ2 `addProcess` flow once the swimlanes exist.
     */
    contained: { parentId: string; model: Object }[];
    /** Connector models. */
    connectors: Object[];
    /** `{ semanticId -> targetId }`, first occurrence only. */
    idMap: Map<string, string>;
    /** The `addInfo.bpmn` of the Diagram (design 5.10). */
    info: { [key: string]: Object };
}

/** An element that owns the metadata written to the `addInfo` of its model. */
interface BpmnOwned {
    element: Element;
    holder: { [key: string]: Object };
    targetId: string;
    extra: { [key: string]: Object };
}

interface BpmnEntry {
    element: Element;
    mapped: BpmnMappedElement;
    /** The enclosing sub-process, when the element is inside one that is drawn. */
    parent?: Element;
    /** The process the element belongs to, for pool placement. */
    process?: Element;
    /** For a data association: the activity that owns it. */
    owner?: Element;
}

// The height of the swimlane header band of a horizontal pool when the document gives no pool header size.
const POOL_HEADER_BAND: number = 30;
const FLOW_KINDS: string[] = ['SequenceFlow', 'MessageFlow', 'Association', 'DataAssociation'];
const NODE_KINDS: string[] = ['Task', 'SubProcess', 'Event', 'BoundaryEvent', 'Gateway', 'DataObject', 'DataStore', 'TextAnnotation', 'Group'];
// Standard children of a process that are structure, not content.
const STRUCTURE: string[] = ['laneSet', 'property', 'dataState', 'ioBinding'];

/**
 * Returns the MODEL-namespace children of an element.
 *
 * @param {Element} parent - The parent.
 * @returns {Element[]} The children, in document order.
 */
function modelChildren(parent: Element): Element[] {
    const found: Element[] = [];
    for (let child: Element = parent.firstElementChild; child; child = child.nextElementSibling) {
        if (child.namespaceURI === BPMN_NAMESPACES.model) {
            found.push(child);
        }
    }
    return found;
}

/**
 * Tells whether the selected diagram draws an element of a process.
 *
 * @param {Element} process - The process.
 * @param {BpmnIndex} index - The document index.
 * @returns {boolean} True when an element with an id inside the process has a DI record.
 */
function hasDrawnContent(process: Element, index: BpmnIndex): boolean {
    const all: HTMLCollectionOf<Element> = process.getElementsByTagName('*');
    for (let i: number = 0; i < all.length; i++) {
        const id: string = all[i as number].getAttribute('id');
        if (id && index.diRecordFor(id)) { return true; }
    }
    return false;
}

/**
 * Tells whether a pool draws a lane of a lane set.
 *
 * @param {Element} laneSet - The `laneSet` or `childLaneSet`.
 * @param {Function} isDrawn - Tells which elements the plan draws.
 * @returns {boolean} True when a lane of the set, at any depth, is drawn.
 */
function hasDrawnLane(laneSet: Element, isDrawn: (child: Element) => boolean): boolean {
    const lanes: HTMLCollectionOf<Element> = laneSet.getElementsByTagNameNS(BPMN_NAMESPACES.model, 'lane');
    for (let i: number = 0; i < lanes.length; i++) {
        if (isDrawn(lanes[i as number])) { return true; }
    }
    return false;
}

/**
 * The identity and the content the model cannot hold of a lane set a pool draws: its id (empty when it has none), its name, and its
 * other attributes and children (documentation, extensions), but not its lanes.
 *
 * @param {Element} set - The `laneSet` or `childLaneSet`.
 * @param {BpmnRefTest} isRef - Tells which values are references to drawn elements.
 * @param {boolean} preserve - Keep the content the model cannot hold.
 * @returns {Object} The record.
 */
function laneSetRecord(set: Element, isRef: BpmnRefTest, preserve: boolean): Object {
    const out: { [key: string]: Object } = { id: set.getAttribute('id') || '' };
    if (set.getAttribute('name') !== null) { out.name = set.getAttribute('name'); }
    if (preserve) {
        const held: BpmnPreserved = unsupportedBpmnContent(set, isRef, (c: Element) =>
            c.namespaceURI === BPMN_NAMESPACES.model && c.localName === 'lane');
        if (held) { out.preserved = held as Object; }
    }
    return out;
}

/**
 * Reads the text of the first MODEL child with a local name.
 *
 * @param {Element} parent - The parent.
 * @param {string} localName - The child name.
 * @returns {string} The trimmed text, or undefined.
 */
function childText(parent: Element, localName: string): string {
    const found: Element[] = modelChildren(parent).filter((c: Element) => c.localName === localName);
    return found.length ? (found[0].textContent || '').trim() : undefined;
}

/**
 * Tells whether an element is a sub-process whose children are drawn: expanded in the selected plane, or without a shape
 * of its own while some child has one (the derived-shell case, `-060`).
 *
 * @param {Element} subProcess - The sub-process.
 * @param {BpmnIndex} index - The document index.
 * @returns {boolean} True when the children are imported.
 */
function drawsChildren(subProcess: Element, index: BpmnIndex): boolean {
    const record: Element = index.diRecordFor(subProcess.getAttribute('id'));
    if (record) {
        return record.getAttribute('isExpanded') === 'true';
    }
    return modelChildren(subProcess).some((c: Element) => !!c.getAttribute('id') && !!index.diRecordFor(c.getAttribute('id')));
}

/**
 * Collects the drawn elements of a container (process, collaboration or sub-process) in document order.
 *
 * @param {Element} container - The container.
 * @param {Element} parent - The enclosing drawn sub-process.
 * @param {Element} process - The process that owns the elements.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives UnsupportedElement.
 * @param {BpmnEntry[]} out - Receives the entries.
 * @returns {void}
 */
function collect(
    container: Element, parent: Element, process: Element, index: BpmnIndex, collector: BpmnDiagnosticCollector, out: BpmnEntry[]
): void {
    // The data inputs and outputs of a process or sub-process are drawn when the document draws them. They stay in the
    // ioSpecification the import holds; the export writes their shape and name.
    modelChildren(container).filter((c: Element) => c.localName === 'ioSpecification').forEach((spec: Element) => {
        modelChildren(spec).filter((d: Element) => (d.localName === 'dataInput' || d.localName === 'dataOutput') &&
            !!d.getAttribute('id') && !!index.diRecordFor(d.getAttribute('id')) && index.elementById(d.getAttribute('id')) === d)
            .forEach((d: Element) => { out.push({ element: d, mapped: mapBpmnElement(d, index), parent: parent, process: process }); });
    });
    modelChildren(container).forEach((child: Element) => {
        const mapped: BpmnMappedElement = mapBpmnElement(child, index);
        const kind: string = mapped.row.kind;
        const id: string = child.getAttribute('id');
        if (id && index.elementById(id) !== child) {
            return; // a duplicate id is excluded from mapping
        }
        if (NODE_KINDS.indexOf(kind) >= 0 || FLOW_KINDS.indexOf(kind) >= 0) {
            out.push({ element: child, mapped: mapped, parent: parent, process: process });
            if (kind === 'SubProcess' && drawsChildren(child, index)) {
                collect(child, child, process, index, collector, out);
            } else if (kind === 'Task' || kind === 'SubProcess') {
                modelChildren(child).filter((c: Element) => c.localName === 'dataInputAssociation' || c.localName === 'dataOutputAssociation')
                    .forEach((assoc: Element) => {
                        out.push({ element: assoc, mapped: mapBpmnElement(assoc, index), parent: parent, process: process, owner: child });
                    });
            }
            if (kind === 'Task') {
                return;
            }
        } else if (mapped.row.classification === 'Unsupported' && STRUCTURE.indexOf(child.localName) < 0
            && kind !== 'Participant' && kind !== 'Lane' && child.localName !== 'process' && child.localName !== 'collaboration') {
            collector.add('UnsupportedElement', {
                elementId: id || undefined, elementType: child.localName, position: index.positionOf(child), inScope: mapped.row.inScope
            });
        }
    });
}

/**
 * Returns the lanes that enclose a nested lane, outermost first. A lane of the process lane set has none.
 *
 * @param {Element} lane - The lane.
 * @returns {Element[]} The enclosing lanes.
 */
function laneParentsOf(lane: Element): Element[] {
    const parents: Element[] = [];
    for (let set: Element = lane.parentElement; set && set.localName === 'childLaneSet'; ) {
        const parent: Element = set.parentElement;
        if (!parent || parent.localName !== 'lane') { break; }
        parents.unshift(parent);
        set = parent.parentElement;
    }
    return parents;
}

/** Where an expanded sub-process shows its name when the document gives no label bounds: top centre, inside. */
const SUBPROCESS_LABEL_PLACEMENT: { [key: string]: Object } = {
    offset: { x: 0.5, y: 0 }, horizontalAlignment: 'Center', verticalAlignment: 'Top', margin: { top: 8 }
};

/**
 * Reads the geometry a DI record gives: the shape box, the waypoints of an edge and the label box, with the label text it was laid out for.
 *
 * @param {Element} record - The `BPMNShape` or `BPMNEdge`.
 * @param {Element} element - The semantic element.
 * @returns {Object} The geometry, or undefined when the record gives none.
 */
function documentGeometryOf(record: Element, element: Element): Object {
    const out: { [key: string]: Object } = {};
    const box: BpmnBounds = readBpmnBounds(record);
    if (box) { out.bounds = [box.x, box.y, box.width, box.height]; }
    const points: number[][] = [];
    for (let c: Element = record.firstElementChild; c; c = c.nextElementSibling) {
        if (c.namespaceURI === BPMN_NAMESPACES.di && c.localName === 'waypoint') {
            const x: number = roundBpmnDecimal(c.getAttribute('x'));
            const y: number = roundBpmnDecimal(c.getAttribute('y'));
            if (x !== undefined && y !== undefined) { points.push([x, y]); }
        } else if (c.namespaceURI === BPMN_NAMESPACES.bpmndi && c.localName === 'BPMNLabel') {
            const label: BpmnBounds = readBpmnBounds(c);
            if (label) { out.label = [label.x, label.y, label.width, label.height]; }
        }
    }
    // The label text the record was drawn for. While the text is unchanged, the export keeps the label box of the document, or no box
    // when the document gave none.
    const text: string = element.localName === 'textAnnotation' ? undefined : element.getAttribute('name');
    if (text && (out.bounds || points.length >= 2)) { out.text = text; }
    if (points.length >= 2) { out.waypoints = points; }
    return Object.keys(out).length ? out : undefined;
}

/**
 * Removes the `processes` list of a sub-process model, when it has one.
 *
 * @param {Object} model - The node model.
 * @returns {void}
 */
function stripProcesses(model: { [key: string]: Object }): void {
    const activity: { [key: string]: Object } = model && (model.shape as { [key: string]: Object }) ?
        (model.shape as { [key: string]: Object }).activity as { [key: string]: Object } : undefined;
    const subProcess: { [key: string]: Object } = activity ? activity.subProcess as { [key: string]: Object } : undefined;
    if (subProcess && subProcess.processes) {
        delete subProcess.processes;
    }
}

/**
 * Builds the style of a model from the colours of an element.
 *
 * @param {Object} model - The model that receives the style.
 * @param {BpmnStyle} style - The colours.
 * @returns {void}
 */
function applyStyle(model: { [key: string]: Object }, style: BpmnStyle): void {
    if (style.fill !== undefined || style.stroke !== undefined) {
        const target: { [key: string]: string } = {};
        if (style.fill !== undefined) { target.fill = style.fill; }
        if (style.stroke !== undefined) { target.strokeColor = style.stroke; }
        model.style = target;
    }
}

/**
 * Takes the content of the document that no drawn element owns: the root attributes, the definitions-level elements
 * (messages, signals, errors, escalations, item definitions, interfaces, resources, data stores), what each process and the
 * collaboration hold beyond their drawn members, the diagrams that are not selected and the DI of undrawn elements.
 *
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnRefTest} isRef - Tells which values are references to drawn elements.
 * @param {Function} isDrawn - Tells whether an element is drawn.
 * @param {Object} ownedIds - The semantic ids of the drawn elements.
 * @param {Element[]} drawnProcesses - The processes that are drawn.
 * @param {Element} scope - The element whose private content is collected.
 * @returns {Object} The private content, or undefined when there is none.
 */
function diagramContentOf(
    index: BpmnIndex, isRef: BpmnRefTest, isDrawn: (child: Element) => boolean, ownedIds: { [id: string]: boolean },
    drawnProcesses: Element[], scope: Element
): Object {
    const root: Element = index.root;
    const out: { [key: string]: Object } = { v: 1 };
    const definitions: BpmnPreserved = pack(
        snapshotAttributes(root, ['id', 'targetNamespace', 'exporter', 'exporterVersion']), [], []);
    if (definitions) { out.definitions = definitions as Object; }
    const globals: BpmnPNode[] = [];
    const processes: { [id: string]: Object } = {};
    modelChildren(root).forEach((child: Element) => {
        if (child.localName === 'process' && drawnProcesses.indexOf(child) < 0) {
            // A process that the selected diagram does not draw (it belongs to another diagram) is kept whole.
            globals.push(snapshotBpmnElement(child, isRef));
        } else if (child.localName === 'collaboration' && child !== scope) {
            // A collaboration of another diagram is kept whole, so that diagram can be written back with it.
            globals.push(snapshotBpmnElement(child, isRef));
        } else if (child.localName === 'process') {
            const own: BpmnPreserved = unsupportedBpmnContent(child, isRef, isDrawn, ['isExecutable']);
            const entry: { [key: string]: Object } = Object.assign({}, own || {}) as { [key: string]: Object };
            if (child.getAttribute('isExecutable')) { entry.isExecutable = child.getAttribute('isExecutable') === 'true'; }
            // A lane set that no pool draws (a process without a participant, or a lane set without lanes) is kept whole; its lane
            // members are references to the drawn nodes.
            const sets: BpmnPNode[] = modelChildren(child).filter((c: Element) => c.localName === 'laneSet' && !hasDrawnLane(c, isDrawn))
                .map((c: Element) => snapshotBpmnElement(c, isRef));
            if (sets.length) { entry.c = ((entry.c || []) as BpmnPNode[]).concat(sets); }
            if (own || child.getAttribute('isExecutable') || sets.length) { processes[child.getAttribute('id') || ''] = entry; }
        } else if (child.localName === 'collaboration') {
            // Participants and message flows that are not drawn (another diagram shows them) stay with the collaboration.
            const own: BpmnPreserved = unsupportedBpmnContent(child, isRef, isDrawn);
            if (own) { out.collaboration = own as Object; }
        } else {
            globals.push(snapshotBpmnElement(child, isRef));
        }
    });
    if (globals.length) { out.globals = globals as Object; }
    if (Object.keys(processes).length) { out.processes = processes as Object; }
    const diagrams: BpmnPNode[] = [];
    const labelStyles: BpmnPNode[] = [];
    const undrawn: BpmnPNode[] = [];
    for (let d: Element = root.firstElementChild; d; d = d.nextElementSibling) {
        if (d.namespaceURI !== BPMN_NAMESPACES.bpmndi || d.localName !== 'BPMNDiagram') { continue; }
        if (index.plane && d === index.plane.parentElement) {
            for (let c: Element = d.firstElementChild; c; c = c.nextElementSibling) {
                if (c.namespaceURI === BPMN_NAMESPACES.bpmndi && c.localName === 'BPMNLabelStyle') {
                    labelStyles.push(snapshotBpmnElement(c, isRef));
                }
            }
        } else {
            diagrams.push(snapshotBpmnElement(d, isRef));
        }
    }
    const dangling: BpmnPNode[] = [];
    if (index.plane) {
        for (let c: Element = index.plane.firstElementChild; c; c = c.nextElementSibling) {
            const ref: string = c.namespaceURI === BPMN_NAMESPACES.bpmndi ? bpmnElementRef(c) : null;
            if (ref && !index.elementById(ref)) {
                // A record for an element the document does not have: written back as it was (some tools write these).
                dangling.push(snapshotBpmnElement(c, isRef));
            } else if (!ref || !ownedIds[ref as string]) { undrawn.push(snapshotBpmnElement(c, isRef)); }
        }
    }
    if (dangling.length) { out.danglingDi = dangling as Object; }
    if (diagrams.length) { out.diagrams = diagrams as Object; }
    if (labelStyles.length) { out.labelStyles = labelStyles as Object; }
    if (undrawn.length) { out.undrawnDi = undrawn as Object; }
    return Object.keys(out).length > 1 ? out : undefined;
}

/**
 * Takes the attributes of an element, except the ones named in `skip`.
 *
 * @param {Element} element - The element.
 * @param {string[]} skip - The local names of the attributes not to take.
 * @returns {BpmnPAttribute[]} The attributes, in document order.
 */
function snapshotAttributes(element: Element, skip: string[]): BpmnPAttribute[] {
    const result: BpmnPAttribute[] = [];
    for (let i: number = 0; i < element.attributes.length; i++) {
        const attribute: Attr = element.attributes[i as number];
        const ns: string = attribute.namespaceURI || '';
        if (ns === 'http://www.w3.org/2000/xmlns/' || (!ns && skip.indexOf(attribute.localName) >= 0)) { continue; }
        const entry: BpmnPAttribute = [ns, attribute.localName, attribute.value];
        if (attribute.prefix) { entry.push(attribute.prefix); }
        result.push(entry);
    }
    return result;
}

/**
 * Builds the plan of an import: maps, positions, contains, styles and labels every element in scope (design 4, stages 4 to 6).
 *
 * @private
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the diagnostics.
 * @param {boolean} preserve - Keep content the Diagram does not draw.
 * @returns {BpmnPlan} The plan.
 */
export function buildBpmnPlan(index: BpmnIndex, collector: BpmnDiagnosticCollector, preserve: boolean = true): BpmnPlan {
    const root: Element = index.root;
    const owned: BpmnOwned[] = [];
    const ownedBy: Map<Element, BpmnOwned> = new Map<Element, BpmnOwned>();
    const claim: (element: Element, holder: { [key: string]: Object }, targetId: string, extra?: { [key: string]: Object }) => BpmnOwned =
        (element: Element, holder: { [key: string]: Object }, targetId: string, extra?: { [key: string]: Object }): BpmnOwned => {
            const record: BpmnOwned = { element: element, holder: holder, targetId: targetId, extra: extra || {} };
            owned.push(record);
            ownedBy.set(element, record);
            return record;
        };
    reportBpmnExtensions(index, collector);
    index.duplicateIds.forEach((d: { element: Element; id: string }) => {
        collector.add('DuplicateId', { elementId: d.id, elementType: d.element.localName, position: index.positionOf(d.element) });
    });
    index.duplicateDiRecords.forEach((d: { record: Element; bpmnElement: string }) => {
        collector.add('DuplicateDiRecord', {
            elementId: d.bpmnElement, elementType: d.record.localName, position: index.positionOf(d.record)
        });
    });
    // Scope (design 5.4): the plane's element selects a collaboration, a process or a sub-process.
    const scopeId: string = index.plane ? bpmnElementRef(index.plane) : null;
    let scope: Element = scopeId ? index.elementById(scopeId) : undefined;
    // Some tools point the plane at the definitions (Modelio) or at a process the plane does not draw while its shapes belong to the
    // collaboration (Visual Paradigm). The scope is then the collaboration the plane draws, or every process; the export writes the
    // plane reference of the document back.
    const draws: (element: Element) => boolean = (element: Element): boolean => hasDrawnContent(element, index) ||
        (element.localName === 'collaboration' && modelChildren(element).some((p: Element) => p.localName === 'participant' &&
            !!p.getAttribute('processRef') && !!index.elementById(p.getAttribute('processRef')) &&
            hasDrawnContent(index.elementById(p.getAttribute('processRef')), index)));
    let scopeReplaced: boolean = false;
    if (scope && index.plane && index.plane.firstElementChild && (scope === root || !draws(scope))) {
        scope = modelChildren(root).filter((c: Element) => c.localName === 'collaboration' && draws(c))[0];
        scopeReplaced = true;
    }
    const entries: BpmnEntry[] = [];
    const participants: { participant: Element; process: Element }[] = [];
    const lone: Element[] = [];
    if (scope && scope.localName === 'collaboration') {
        collect(scope, undefined, undefined, index, collector, entries);
        modelChildren(scope).filter((c: Element) => c.localName === 'participant').forEach((participant: Element) => {
            const participantId: string = participant.getAttribute('id');
            // A participant without an id is reported as MissingId below; only one with an id can be absent from the diagram.
            if (index.plane && participantId && !index.diRecordFor(participantId)) {
                // The selected diagram does not show this pool. It is kept, not drawn with made-up geometry.
                if (index.diagramCount === 1) {
                    collector.add('MissingDiagramInfo', {
                        elementId: participantId || undefined, elementType: 'participant', position: index.positionOf(participant)
                    });
                }
                // Some tools (Bonita, for example) draw the content of a process without a shape for its pool: the content is drawn
                // without a pool, and the participant is kept with the collaboration.
                const undrawnRef: string = participant.getAttribute('processRef');
                const undrawnProcess: Element = undrawnRef ? index.elementById(undrawnRef) : undefined;
                if (undrawnProcess && undrawnProcess.localName === 'process' && lone.indexOf(undrawnProcess) < 0 &&
                    hasDrawnContent(undrawnProcess, index)) {
                    lone.push(undrawnProcess);
                }
                return;
            }
            const ref: string = participant.getAttribute('processRef');
            const process: Element = ref ? index.elementById(ref) : undefined;
            participants.push({ participant: participant, process: process });
            if (process) { lone.push(process); }
        });
    } else if (scope && (scope.localName === 'process' || scope.localName === 'collaboration')) {
        lone.push(scope);
    } else if (scope) {
        // A sub-process plane: its children are the content.
        collect(scope, undefined, undefined, index, collector, entries);
    } else {
        modelChildren(root).filter((c: Element) => c.localName === 'process').forEach((p: Element) => { lone.push(p); });
    }
    lone.forEach((process: Element) => { collect(process, undefined, process, index, collector, entries); });

    const lanes: Element[] = [];
    const laneList: HTMLCollectionOf<Element> = root.getElementsByTagNameNS(BPMN_NAMESPACES.model, 'lane');
    for (let i: number = 0; i < laneList.length; i++) {
        lanes.push(laneList[i as number]);
    }
    const idElements: Element[] = entries.map((e: BpmnEntry) => e.element)
        .concat(participants.map((p: { participant: Element }) => p.participant))
        .concat(lanes.filter((l: Element) => participants.some((p: { process: Element }) => !!p.process && p.process.contains(l))));
    idElements.forEach((element: Element) => {
        if (!element.getAttribute('id')) {
            collector.add('MissingId', { elementType: element.localName, position: index.positionOf(element) });
        }
    });
    const ids: BpmnTargetIds = assignBpmnTargetIds(index, idElements);
    const targetIdOf: (element: Element) => string = (element: Element): string => ids.targetIdOf(element);

    // DI records that refer to nothing.
    if (index.plane) {
        for (let record: Element = index.plane.firstElementChild; record; record = record.nextElementSibling) {
            const ref: string = record.namespaceURI === BPMN_NAMESPACES.bpmndi ? bpmnElementRef(record) : null;
            if (ref && !index.elementById(ref)) {
                collector.add('DanglingReference', {
                    elementId: record.getAttribute('id') || undefined, elementType: record.localName, unresolvedReference: ref,
                    position: index.positionOf(record)
                });
            }
        }
    }

    // Node models.
    const models: Map<Element, { [key: string]: Object }> = new Map<Element, { [key: string]: Object }>();
    const drawn: Map<string, string> = new Map<string, string>(); // semantic id -> target id of a drawn node
    // The elements any flow starts or ends on. An event of a transaction or of an event sub-process is held by its host only when no
    // flow ends on it (EJ2 lets a flow start from a transaction event, never end on one) and, for a start event, none starts on it.
    const flowStarts: Set<Element> = new Set<Element>();
    const flowEnds: Set<Element> = new Set<Element>();
    entries.filter((e: BpmnEntry) => FLOW_KINDS.indexOf(e.mapped.row.kind) >= 0).forEach((e: BpmnEntry) => {
        const isData: boolean = e.mapped.row.kind === 'DataAssociation';
        const from: string = isData ? (e.element.localName === 'dataInputAssociation' ? childText(e.element, 'sourceRef') : undefined) :
            e.element.getAttribute('sourceRef');
        const to: string = isData ? (e.element.localName === 'dataOutputAssociation' ? childText(e.element, 'targetRef') : undefined) :
            e.element.getAttribute('targetRef');
        [from, e.owner ? e.owner.getAttribute('id') : undefined].forEach((ref: string) => {
            const el: Element = ref ? index.elementById(ref) : undefined;
            if (el) { flowStarts.add(el); }
        });
        [to, e.owner ? e.owner.getAttribute('id') : undefined].forEach((ref: string) => {
            const el: Element = ref ? index.elementById(ref) : undefined;
            if (el) { flowEnds.add(el); }
        });
    });
    // Events a host draws itself: `slot` is the transaction event (`cancel` or `failure`); a start event of an event sub-process has none.
    const held: { entry: BpmnEntry; host: Element; slot?: string }[] = [];
    const usedSlots: { [hostId: string]: string[] } = {};
    const heldSlotOf: (entry: BpmnEntry) => string = (entry: BpmnEntry): string => {
        const element: Element = entry.element;
        const host: Element = index.elementById(element.getAttribute('attachedToRef'));
        const id: string = element.getAttribute('id');
        const hostId: string = host ? host.getAttribute('id') : undefined;
        if (!host || host.localName !== 'transaction' || !id || !hostId || element.getAttribute('cancelActivity') === 'false' ||
            flowEnds.has(element) || !entries.some((e: BpmnEntry) => e.element === host)) { return undefined; }
        const definitions: Element[] = modelChildren(element).filter((c: Element) => /EventDefinition(Ref)?$/.test(c.localName));
        const slot: string = definitions.length !== 1 ? undefined :
            definitions[0].localName === 'cancelEventDefinition' ? 'cancel' :
                definitions[0].localName === 'errorEventDefinition' ? 'failure' : undefined;
        if (!slot || (usedSlots[hostId as string] || []).indexOf(slot) >= 0) { return undefined; }
        usedSlots[hostId as string] = (usedSlots[hostId as string] || []).concat([slot]);
        return slot;
    };
    entries.filter((e: BpmnEntry) => NODE_KINDS.indexOf(e.mapped.row.kind) >= 0).forEach((entry: BpmnEntry) => {
        const element: Element = entry.element;
        const kind: string = entry.mapped.row.kind;
        const semanticId: string = element.getAttribute('id');
        if (kind === 'BoundaryEvent') {
            const slot: string = heldSlotOf(entry);
            if (slot) {
                held.push({ entry: entry, host: index.elementById(element.getAttribute('attachedToRef')), slot: slot });
                return;
            }
        } else if (kind === 'Event' && element.localName === 'startEvent' && entry.parent && semanticId &&
            entry.parent.getAttribute('triggeredByEvent') === 'true' && !flowStarts.has(element) && !flowEnds.has(element) &&
            readBpmnBounds(index.diRecordFor(semanticId))) {
            held.push({ entry: entry, host: entry.parent });
            return;
        }
        if (kind === 'BoundaryEvent') {
            const hostRef: string = element.getAttribute('attachedToRef');
            const host: Element = hostRef ? index.elementById(hostRef) : undefined;
            if (!host) {
                collector.add('DanglingReference', {
                    elementId: semanticId || undefined, elementType: element.localName, unresolvedReference: hostRef || '',
                    position: index.positionOf(element)
                });
                return;
            }
            // EJ2 draws the events of a sub-process only for an event sub-process, and a task has no events, so every boundary
            // event is a node of its own at its document position; the host it is attached to is kept for the export.
            collector.add('BoundaryEventNotAttached', {
                elementId: semanticId || undefined, elementType: element.localName, position: index.positionOf(element)
            });
        }
        const model: { [key: string]: Object } = Object.assign({ id: targetIdOf(element) }, entry.mapped.node) as { [key: string]: Object };
        const shape: BpmnBounds = readBpmnBounds(semanticId ? index.diRecordFor(semanticId) : undefined);
        if (kind === 'SubProcess' && !(semanticId && index.diRecordFor(semanticId))) {
            // No shape of its own: derive the shell from the children that have one (`-060`).
            const childBounds: BpmnBounds[] = entries.filter((c: BpmnEntry) => c.parent === element)
                .map((c: BpmnEntry) => readBpmnBounds(index.diRecordFor(c.element.getAttribute('id')))).filter((b: BpmnBounds) => !!b);
            const shell: BpmnBounds = derivedShellOf(childBounds);
            if (shell) {
                model.offsetX = shell.x + shell.width / 2;
                model.offsetY = shell.y + shell.height / 2;
                model.width = shell.width;
                model.height = shell.height;
                ((((model.shape as { [key: string]: Object }).activity as { [key: string]: Object })
                    .subProcess) as { [key: string]: Object }).collapsed = false;
                collector.add('DerivedSubProcessShell', {
                    elementId: semanticId || undefined, elementType: element.localName, position: index.positionOf(element)
                });
            }
        } else if (!shape || shape.width <= 0 || shape.height <= 0) {
            nodeGeometryOf(element, index, collector); // reports MissingDiagramInfo; the shipped defaults apply
        } else {
            const geometry: BpmnNodeGeometry = nodeGeometryOf(element, index, collector);
            model.offsetX = geometry.offsetX;
            model.offsetY = geometry.offsetY;
            model.width = geometry.width;
            model.height = geometry.height;
        }
        const label: BpmnLabel = kind === 'TextAnnotation' ?
            (childText(element, 'text') ? { content: childText(element, 'text') } : undefined) :
            kind === 'Group' ? groupLabelOf(element, index, collector) : nodeLabelOf(element, index, collector);
        const expandedSubProcess: boolean = kind === 'SubProcess' && !(((model.shape as { [key: string]: Object }).activity as
            { [key: string]: Object }).subProcess as { collapsed: boolean }).collapsed;
        if (expandedSubProcess) {
            // An expanded sub-process, empty or not, accepts drops: a child can be dropped in and dragged out through any edge.
            model.constraints = ((model.constraints as number) === undefined ? NodeConstraints.Default : model.constraints as number) |
                NodeConstraints.AllowDrop;
        }
        let labelPlacement: string;
        if (label) {
            const annotation: { [key: string]: Object } = { content: label.content };
            if (label.offset) {
                annotation.offset = label.offset;
                labelPlacement = 'di';
            } else if (expandedSubProcess) {
                // No label bounds in the document: the name sits at the top centre inside the sub-process, as bpmn.io draws it.
                Object.assign(annotation, SUBPROCESS_LABEL_PLACEMENT);
                labelPlacement = 'synthesized';
            }
            model.annotations = [annotation];
        }
        applyStyle(model, styleOf(element, index, collector));
        models.set(element, model);
        const nodeExtra: { [key: string]: Object } = {};
        if (labelPlacement && kind === 'SubProcess') { nodeExtra.labelPlacement = labelPlacement; }
        if (entry.process && entry.process.getAttribute('id')) { nodeExtra.processId = entry.process.getAttribute('id'); }
        if (kind === 'BoundaryEvent') {
            // The host id without a namespace prefix, so the export finds the host by its id.
            const host: Element = index.elementById(element.getAttribute('attachedToRef'));
            nodeExtra.attachedToRef = host && host.getAttribute('id') ? host.getAttribute('id') : element.getAttribute('attachedToRef');
        }
        claim(element, model, model.id as string, nodeExtra);
        if (semanticId) { drawn.set(semanticId, model.id as string); }
    });

    // Events held by a host: the host draws them, so they have no node. Each keeps its import data on the host (`subEvents`), where the
    // export finds it again, and its place on the host as a fraction of the host box.
    const heldSlots: Map<string, { host: string; port: string }> = new Map<string, { host: string; port: string }>();
    const subEventLinks: { host: { [key: string]: Object }; id: string; holder: { [key: string]: Object } }[] = [];
    const slotKeys: { host: { [key: string]: Object }; slot: string; id: string }[] = [];
    held.forEach((h: { entry: BpmnEntry; host: Element; slot?: string }) => {
        const hostModel: { [key: string]: Object } = models.get(h.host);
        const element: Element = h.entry.element;
        const semanticId: string = element.getAttribute('id');
        const box: BpmnBounds = readBpmnBounds(index.diRecordFor(semanticId));
        const hostBox: BpmnBounds = readBpmnBounds(index.diRecordFor(h.host.getAttribute('id')));
        if (!hostModel) { return; }
        const subProcess: { [key: string]: Object } = (((hostModel.shape as { [key: string]: Object }).activity as
            { [key: string]: Object }).subProcess as { [key: string]: Object });
        const event: { [key: string]: Object } = Object.assign(
            {}, (h.entry.mapped.node as { shape: { event: { [key: string]: Object } } }).shape.event);
        if (box && hostBox && hostBox.width > 0 && hostBox.height > 0) {
            event.offset = {
                x: Math.round(((box.x + box.width / 2 - hostBox.x) / hostBox.width) * 10000) / 10000,
                y: Math.round(((box.y + box.height / 2 - hostBox.y) / hostBox.height) * 10000) / 10000
            };
            event.width = box.width;
            event.height = box.height;
        }
        const name: BpmnLabel = nodeLabelOf(element, index, collector);
        if (name) { event.annotations = [{ content: name.content }]; }
        const holder: { [key: string]: Object } = {};
        const targetId: string = targetIdOf(element);
        claim(element, holder, targetId, { attachedToRef: h.host.getAttribute('id') });
        subEventLinks.push({ host: hostModel, id: targetId, holder: holder });
        if (h.slot) {
            event.visible = true;
            const transaction: { [key: string]: Object } = (subProcess.transaction || {}) as { [key: string]: Object };
            // The id stays the slot name: a connector reaches the event through it (`sourcePortID`).
            transaction[h.slot] = Object.assign({ visible: true }, event);
            subProcess.transaction = transaction;
            slotKeys.push({ host: hostModel, slot: h.slot, id: targetId });
            if (semanticId) {
                drawn.set(semanticId, hostModel.id as string);
                heldSlots.set(semanticId, { host: hostModel.id as string, port: h.slot });
            }
        } else {
            subProcess.events = ((subProcess.events || []) as Object[]).concat([Object.assign({ id: targetId }, event)]);
        }
    });
    // A transaction draws three events of its own; the ones the document does not have are hidden.
    entries.filter((e: BpmnEntry) => e.element.localName === 'transaction' && !!models.get(e.element)).forEach((e: BpmnEntry) => {
        const subProcess: { [key: string]: Object } = ((((models.get(e.element).shape as { [key: string]: Object }).activity as
            { [key: string]: Object }).subProcess) as { [key: string]: Object });
        const transaction: { [key: string]: Object } = (subProcess.transaction || {}) as { [key: string]: Object };
        ['success', 'failure', 'cancel'].forEach((slot: string) => { if (!transaction[slot as string]) { transaction[slot as string] = { visible: false }; } });
        subProcess.transaction = transaction;
    });

    // Sub-process links. EJ2 places a sub-process child by its margin from the immediate parent's top-left, so each child's DI box is
    // made relative to its parent. Absolute boxes are read first, so a nested parent (itself a child) is measured before it moves.
    const absolute: Map<Element, { left: number; top: number } > = new Map<Element, { left: number; top: number }>();
    models.forEach((m: { [key: string]: Object }, el: Element) => {
        if (typeof m.offsetX === 'number' && typeof m.offsetY === 'number' && typeof m.width === 'number' && typeof m.height === 'number') {
            absolute.set(el, {
                left: (m.offsetX as number) - (m.width as number) / 2, top: (m.offsetY as number) - (m.height as number) / 2
            });
        }
    });
    entries.filter((e: BpmnEntry) => !!e.parent).forEach((entry: BpmnEntry) => {
        const model: { [key: string]: Object } = models.get(entry.element);
        const host: { [key: string]: Object } = models.get(entry.parent);
        if (model && host) {
            const subProcess: { [key: string]: Object[] } = (((host.shape as { [key: string]: Object }).activity as
                { [key: string]: Object }).subProcess as { [key: string]: Object[] });
            subProcess.processes = (subProcess.processes || []).concat([model.id]);
            const own: { left: number; top: number } = absolute.get(entry.element);
            const parent: { left: number; top: number } = absolute.get(entry.parent);
            if (own && parent) {
                model.margin = {
                    left: Math.round((own.left - parent.left) * 100) / 100, top: Math.round((own.top - parent.top) * 100) / 100
                };
                delete model.offsetX;
                delete model.offsetY;
            }
        }
    });
    // Pools.
    const swimlanes: Object[] = [];
    const parentLaneLinks: { id: string; holder: { [key: string]: Object } }[] = [];
    const placed: Map<Element, boolean> = new Map<Element, boolean>();
    const boxes: BpmnBounds[] = participants.map((p: { participant: Element }) =>
        readBpmnBounds(index.diRecordFor(p.participant.getAttribute('id')))).filter((b: BpmnBounds) => !!b);
    participants.forEach((p: { participant: Element; process: Element }) => {
        const own: BpmnBounds = readBpmnBounds(index.diRecordFor(p.participant.getAttribute('id')));
        const plan: BpmnPoolPlan = buildBpmnPool(p.participant, index, collector, targetIdOf, boxes.filter((b: BpmnBounds) => b !== own));
        const horizontal: boolean = plan.orientation === 'Horizontal';
        const header: { [key: string]: Object } = { annotation: { content: plan.header.content } };
        if (plan.header.width !== undefined) { header.width = plan.header.width; }
        if (plan.header.height !== undefined) { header.height = plan.header.height; }
        if (horizontal) {
            // BPMN draws the pool name in a band on the left; the EJ2 swimlane draws it in a band on top. The band is placed above the
            // pool, so the lanes and their content keep the positions of the document (the export removes the band again).
            header.height = plan.header.width ? plan.header.width : POOL_HEADER_BAND;
        }
        const poolFill: string = styleOf(p.participant, index, collector).fill;
        const model: { [key: string]: Object } = {
            id: plan.id, offsetX: plan.offsetX, offsetY: plan.offsetY, width: plan.width, height: plan.height,
            shape: {
                type: 'SwimLane', orientation: plan.orientation, phaseSize: 0, header: header,
                phases: plan.phases.map((ph: { id: string; offset: number }) => ({ id: ph.id, offset: ph.offset })),
                lanes: plan.lanes.map((lane: BpmnLanePlan) => {
                    const out: { [key: string]: Object } = { id: lane.id, children: [] };
                    if (lane.element) {
                        // A nested lane is flattened; the lanes around it are kept so the export can nest it again.
                        const parents: Element[] = laneParentsOf(lane.element);
                        const laneExtra: { [key: string]: Object } = {};
                        if (parents.length) { laneExtra.parentLanes = parents.map((parent: Element) => parent.getAttribute('id')); }
                        claim(lane.element, out, lane.id, laneExtra);
                        parents.forEach((parent: Element) => {
                            if (!ownedBy.has(parent)) {
                                const holder: { [key: string]: Object } = {};
                                claim(parent, holder, parent.getAttribute('id'), parent.getAttribute('name') ? { name: parent.getAttribute('name') } : {});
                                parentLaneLinks.push({ id: parent.getAttribute('id'), holder: holder });
                            }
                        });
                    }
                    // The fill of a lane colours its body; the header keeps its own style. A lane without a fill takes the fill of its
                    // pool, as in bpmn.io.
                    const laneFill: string = (lane.element ? styleOf(lane.element, index, collector).fill : undefined) || poolFill;
                    if (laneFill !== undefined) { out.style = { fill: laneFill }; }
                    if (horizontal && lane.height !== undefined) { out.height = lane.height; }
                    if (!horizontal && lane.width !== undefined) { out.width = lane.width; }
                    // A lane without a name shows no text (EJ2 would show its default header text).
                    out.header = { annotation: { content: lane.name || '' } };
                    const band: number = horizontal ? plan.header.width : plan.header.height;
                    if (band !== undefined) { (out.header as { [key: string]: Object })[horizontal ? 'width' : 'height'] = band; }
                    if (lane.derived) { out.addInfo = { bpmn: { derivedLane: true } }; }
                    lane.children.forEach((child: BpmnPoolChild) => {
                        const node: { [key: string]: Object } = models.get(child.element);
                        if (!node) { return; }
                        placed.set(child.element, true);
                        if (child.containment && ownedBy.has(child.element)) {
                            ownedBy.get(child.element).extra.containment = child.containment as Object;
                        }
                        if (child.margin) {
                            delete node.offsetX;
                            delete node.offsetY;
                            node.margin = { left: child.margin.left, top: child.margin.top };
                        }
                        (out.children as Object[]).push(node);
                    });
                    return out;
                })
            }
        };
        (plan.outside || []).forEach((child: BpmnPoolChild) => {
            // A node drawn outside its pool stays a top-level node at its document position; its lanes are kept for the export.
            if (ownedBy.has(child.element) && child.containment) {
                ownedBy.get(child.element).extra.containment = child.containment as Object;
            }
        });
        if (plan.padding !== undefined) {
            // A child nearer a lane edge than the default padding keeps its document position (see BpmnPoolPlan.padding).
            (model.shape as { [key: string]: Object }).padding = plan.padding;
        }
        // EJ2 stacks the lanes edge to edge and grows the pool around its centre when they need more room than it has. When the lanes
        // of the document add up to more than their pool, the pool grows from its top instead, so the content keeps its position.
        const laneSizes: number[] = plan.lanes.map((l: BpmnLanePlan) => horizontal ? l.height : l.width);
        if (laneSizes.length && laneSizes.every((v: number) => typeof v === 'number')) {
            const needed: number = Math.round(laneSizes.reduce((a: number, v: number) => a + v, 0) * 100) / 100;
            const axis: string = horizontal ? 'height' : 'width';
            const centre: string = horizontal ? 'offsetY' : 'offsetX';
            // (A vertical pool keeps its name band above the lanes, so only the widths of its lanes add up along its width.)
            if (typeof model[axis as string] === 'number' && typeof model[centre as string] === 'number' &&
                needed > (model[axis as string] as number) + 0.5) {
                const start: number = (model[centre as string] as number) - (model[axis as string] as number) / 2;
                model[axis as string] = needed;
                model[centre as string] = Math.round((start + needed / 2) * 100) / 100;
            }
        }
        if (horizontal && typeof model.offsetY === 'number' && typeof model.height === 'number') {
            const band: number = header.height as number;
            model.offsetY = Math.round(((model.offsetY as number) - band / 2) * 100) / 100;
            model.height = (model.height as number) + band;
        }
        if (model.offsetX === undefined) { delete model.offsetX; delete model.offsetY; }
        if (model.width === undefined) { delete model.width; delete model.height; }
        swimlanes.push(model);
        claim(p.participant, model, plan.id, p.process && p.process.getAttribute('id') ?
            { processId: p.process.getAttribute('id'), participantRef: p.participant.getAttribute('id') } : {});
        drawn.set(p.participant.getAttribute('id'), plan.id);
        plan.lanes.forEach((l: BpmnLanePlan) => { if (l.element && l.element.getAttribute('id')) { drawn.set(l.element.getAttribute('id'), l.id); } });
        const lanesElements: Element[] = lanes.filter((l: Element) => !!p.process && p.process.contains(l));
        lanesElements.forEach((lane: Element) => {
            modelChildren(lane).filter((c: Element) => c.localName === 'flowNodeRef').forEach((ref: Element) => {
                const text: string = (ref.textContent || '').trim();
                if (text && !index.elementById(text)) {
                    collector.add('DanglingReference', {
                        elementId: lane.getAttribute('id') || undefined, elementType: 'lane', unresolvedReference: text,
                        position: index.positionOf(lane)
                    });
                }
            });
        });
    });
    const participantIds: Map<string, string> = new Map<string, string>();
    participants.forEach((p: { participant: Element }) => { participantIds.set(p.participant.getAttribute('id'), targetIdOf(p.participant)); });

    // Nodes in commit order: sub-process children before their parent, others in document order.
    // A sub-process inside a swimlane is created by the swimlane before its children exist, so its descendants are not top-level nodes:
    // they are kept out of the node plan and attached after the swimlanes are added (design 6.1, step 4).
    const parentOf: Map<Element, Element> = new Map<Element, Element>();
    entries.forEach((e: BpmnEntry) => { if (e.parent) { parentOf.set(e.element, e.parent); } });
    const insideLane: (e: BpmnEntry) => boolean = (e: BpmnEntry): boolean => {
        for (let p: Element = e.parent; p; p = parentOf.get(p)) {
            if (placed.has(p)) { return true; }
        }
        return false;
    };
    const depthOf: (e: BpmnEntry) => number = (e: BpmnEntry): number => {
        let depth: number = 0;
        for (let p: Element = e.parent; p; p = parentOf.get(p)) { depth++; }
        return depth;
    };
    const containedEntries: BpmnEntry[] = entries.filter((e: BpmnEntry) => models.has(e.element) && !placed.has(e.element) &&
        !!e.parent && insideLane(e))
        .map((e: BpmnEntry, i: number) => ({ e: e, i: i, d: depthOf(e) }))
        .sort((a: { i: number; d: number }, b: { i: number; d: number }) => a.d - b.d || a.i - b.i).map((x: { e: BpmnEntry }) => x.e);
    const containedSet: Map<Element, boolean> = new Map<Element, boolean>();
    containedEntries.forEach((e: BpmnEntry) => { containedSet.set(e.element, true); });
    const contained: { parentId: string; model: Object }[] = containedEntries.map((e: BpmnEntry) => ({
        parentId: models.get(e.parent).id as string, model: models.get(e.element)
    }));
    // The sub-processes of the subtree keep no `processes` list until their children are attached.
    placed.forEach((_flag: boolean, el: Element) => { stripProcesses(models.get(el)); });
    containedEntries.forEach((e: BpmnEntry) => { stripProcesses(models.get(e.element)); });
    const nodeEntries: BpmnEntry[] = entries.filter((e: BpmnEntry) => models.has(e.element) && !placed.has(e.element) &&
        !containedSet.has(e.element));
    // Deepest children first, so a nested sub-process finds its own children when it is added (stable within a depth).
    const children: BpmnEntry[] = nodeEntries.filter((e: BpmnEntry) => !!e.parent)
        .map((e: BpmnEntry, i: number) => ({ e: e, i: i, d: depthOf(e) }))
        .sort((a: { i: number; d: number }, b: { i: number; d: number }) => b.d - a.d || a.i - b.i)
        .map((x: { e: BpmnEntry }) => x.e);
    const rest: BpmnEntry[] = nodeEntries.filter((e: BpmnEntry) => !e.parent);
    const nodes: Object[] = children.concat(rest).map((e: BpmnEntry) => models.get(e.element));

    // Connectors.
    const connectors: Object[] = [];
    const annotationLinks: { annotation: { [key: string]: Object }; holder: { [key: string]: Object } }[] = [];
    entries.filter((e: BpmnEntry) => FLOW_KINDS.indexOf(e.mapped.row.kind) >= 0).forEach((entry: BpmnEntry) => {
        const element: Element = entry.element;
        const kind: string = entry.mapped.row.kind;
        const semanticId: string = element.getAttribute('id');
        let sourceRef: string = element.getAttribute('sourceRef');
        let targetRef: string = element.getAttribute('targetRef');
        if (kind === 'DataAssociation') {
            const owner: string = entry.owner.getAttribute('id');
            if (element.localName === 'dataInputAssociation') {
                sourceRef = childText(element, 'sourceRef');
                targetRef = owner;
            } else {
                sourceRef = owner;
                targetRef = childText(element, 'targetRef');
            }
        }
        // A message flow may end on a pool; the connector is then attached to the swimlane node of the pool.
        const local: (ref: string) => string = (ref: string): string => {
            const target: Element = ref ? index.elementById(ref) : undefined;
            return target && target.getAttribute('id') ? target.getAttribute('id') : ref;
        };
        const resolve: (ref: string) => string = (ref: string): string =>
            drawn.has(local(ref)) && (kind === 'MessageFlow' || !participantIds.has(local(ref))) ? drawn.get(local(ref)) : undefined;
        const sourceTarget: string = resolve(sourceRef);
        const targetTarget: string = resolve(targetRef);
        const sourceHeld: { host: string; port: string } = heldSlots.get(local(sourceRef));
        const missing: string = !sourceTarget ? (sourceRef || '') : !targetTarget ? (targetRef || '') : undefined;
        if (missing !== undefined) {
            // An end that exists but is not drawn in the selected diagram is not an error: the flow is kept with its container.
            collector.add(index.elementById(missing) ? 'MissingDiagramInfo' : 'DanglingReference', {
                elementId: semanticId || undefined, elementType: element.localName, unresolvedReference: missing,
                position: index.positionOf(element)
            });
            return;
        }
        if (kind === 'Association') {
            const annotated: Element = [sourceRef, targetRef].map((r: string) => index.elementById(r))
                .filter((e: Element) => !!e && e.localName === 'textAnnotation')[0];
            const other: Element = annotated
                ? index.elementById(index.elementById(sourceRef) === annotated ? targetRef : sourceRef) : undefined;
            const annotation: { [key: string]: Object } = annotated ? models.get(annotated) : undefined;
            const textAnnotation: { [key: string]: Object } = annotation ?
                (annotation.shape as { [key: string]: Object }).textAnnotation as { [key: string]: Object } : undefined;
            // The first association of an annotation becomes the connector EJ2 draws for it; any other one stays a connector.
            if (textAnnotation && !textAnnotation.textAnnotationTarget && other && other.localName !== 'textAnnotation') {
                textAnnotation.textAnnotationTarget = index.elementById(sourceRef) === annotated ? targetTarget : sourceTarget;
                const holder: { [key: string]: Object } = {};
                const extra: { [key: string]: Object } = { reversed: index.elementById(sourceRef) === annotated };
                if (element.getAttribute('associationDirection')) { extra.associationDirection = element.getAttribute('associationDirection'); }
                claim(element, holder, (annotation.id as string) + '_connector', extra);
                annotationLinks.push({ annotation: annotation, holder: holder });
                return; // EJ2 draws the connector of a text annotation itself
            }
        }
        const geometry: BpmnConnectorGeometry = connectorGeometryOf(element, index, collector);
        // The route of the document decides the type: two waypoints are a straight line, more are an orthogonal route kept by its
        // segments, and without usable waypoints the default stays.
        const model: { [key: string]: Object } = Object.assign(
            { id: targetIdOf(element), type: geometry.type }, entry.mapped.connector) as { [key: string]: Object };
        model.sourceID = sourceTarget;
        model.targetID = targetTarget;
        if (sourceHeld) { model.sourcePortID = sourceHeld.port; }
        // The first and last waypoints are the attachment positions (or sourcePoint / targetPoint above); only intermediate
        // waypoints become segments, and the property is omitted when there are none.
        if (geometry.segments.length) {
            model.segments = geometry.segments;
        }
        const label: BpmnLabel = connectorLabelOf(element, index, geometry, collector);
        if (label) {
            const annotation: { [key: string]: Object } = { content: label.content };
            if (label.offset) { annotation.offset = label.offset.x; }
            if (label.displacement && label.size) {
                // Left / Top anchoring makes `displacement` an absolute X/Y shift of the label's top-left corner from the path point.
                annotation.horizontalAlignment = 'Left';
                annotation.verticalAlignment = 'Top';
                annotation.displacement = label.displacement;
                annotation.width = label.size.width;
                annotation.height = label.size.height;
            }
            model.annotations = [annotation];
        }
        const style: BpmnStyle = styleOf(element, index, collector);
        if (style.stroke !== undefined) { model.style = { strokeColor: style.stroke }; }
        const connectorExtra: { [key: string]: Object } = {};
        // `None` and an absent direction look the same in EJ2; the written value is kept so the export repeats it.
        if (element.localName === 'association' && element.getAttribute('associationDirection')) {
            connectorExtra.associationDirection = element.getAttribute('associationDirection');
        }
        if (entry.process && entry.process.getAttribute('id')) { connectorExtra.processId = entry.process.getAttribute('id'); }
        // The event the flow starts on is held by the host; the export puts the flow back on it.
        if (sourceHeld) { connectorExtra.sourceRef = local(sourceRef); }
        claim(element, model, model.id as string, connectorExtra);
        connectors.push(model);
    });

    const ownedIds: { [semanticId: string]: boolean } = {};
    const ownedElements: Element[] = [];
    owned.forEach((o: BpmnOwned) => {
        const id: string = o.element.getAttribute('id');
        if (id) { ownedIds[id as string] = true; }
        ownedElements.push(o.element);
    });
    const diOrder: Map<Element, number> = new Map<Element, number>();
    if (index.plane) {
        let n: number = 0;
        for (let c: Element = index.plane.firstElementChild; c; c = c.nextElementSibling) { diOrder.set(c, n++); }
    }
    const isRef: BpmnRefTest = (localName: string, value: string): boolean =>
        isBpmnReferenceName(localName) && ownedIds[value as string] === true;
    const isDrawn: (child: Element) => boolean = (child: Element): boolean => ownedBy.has(child);
    owned.forEach((o: BpmnOwned) => {
        const semanticId: string = o.element.getAttribute('id');
        const record: Element = semanticId ? index.diRecordFor(semanticId) : undefined;
        // Always held: the identifiers and relationships the exporter needs to put the element back (design 5.10).
        const info: { [key: string]: Object } = { targetId: o.targetId, elementType: o.element.localName };
        if (semanticId) { info.semanticId = semanticId; }
        // An empty DI id records that the document wrote the record without one.
        if (record) { info.diId = record.getAttribute('id') || ''; }
        // The place of the record in its plane: the export writes the records of the document in the same order.
        if (record && diOrder.has(record)) { info.diIndex = diOrder.get(record); }
        // The document geometry. While the element and its ends are where the document put them, the export writes these values
        // back exactly (EJ2 measures labels and routes connectors its own way).
        const geometry: Object = record ? documentGeometryOf(record, o.element) : undefined;
        if (geometry) { info.geometry = geometry; }
        Object.keys(o.extra).forEach((key: string) => { info[key as string] = o.extra[key as string]; });
        // An empty name is still a name the document wrote; the model cannot tell it from no name, so it is recorded.
        if (o.element.getAttribute('name') === '' && consumedBpmnAttributes(o.element.localName).indexOf('name') >= 0) {
            info.emptyName = true;
        }
        if (o.element.localName === 'participant' && typeof o.extra.processId === 'string') {
            // The lane set the pool draws keeps its id, name and extra content.
            const process: Element = index.elementById(o.extra.processId as string);
            const set: Element = process ? modelChildren(process).filter((c: Element) =>
                c.localName === 'laneSet' && hasDrawnLane(c, isDrawn))[0] : undefined;
            if (set) { info.laneSet = laneSetRecord(set, isRef, preserve); }
        }
        if (o.element.localName === 'lane') {
            // A lane that holds nested lanes keeps the id and content of its child lane set.
            const set: Element = modelChildren(o.element).filter((c: Element) => c.localName === 'childLaneSet')[0];
            if (set) { info.childLaneSet = laneSetRecord(set, isRef, preserve); }
        }
        if (preserve) {
            // Held only when preservation is on, and only what the Diagram cannot represent.
            const content: BpmnPreserved = unsupportedBpmnContent(o.element, isRef, isDrawn);
            if (content) { info.preserved = content as Object; }
            const di: BpmnPreserved = record ?
                unsupportedBpmnDi(record, isRef, o.element.localName, o.extra.reversed !== undefined) : undefined;
            if (di) { info.di = di as Object; }
        }
        // The application's own addInfo is kept; only the bpmn key is set.
        const existing: Object = o.holder.addInfo;
        o.holder.addInfo = Object.assign({}, existing && typeof existing === 'object' ? existing : {}, { bpmn: info });
    });
    // Content of elements that EJ2 holds as parts of other models: the association EJ2 draws for a text annotation and the lanes around a
    // flattened lane.
    const infoOf: (holder: { [key: string]: Object }) => Object = (holder: { [key: string]: Object }): Object =>
        (holder.addInfo as { [key: string]: Object }).bpmn;
    annotationLinks.forEach((link: { annotation: { [key: string]: Object }; holder: { [key: string]: Object } }) => {
        ((link.annotation.addInfo as { [key: string]: { [key: string]: Object } }).bpmn).association = infoOf(link.holder);
    });
    subEventLinks.forEach((link: { host: { [key: string]: Object }; id: string; holder: { [key: string]: Object } }) => {
        const hostInfo: { [key: string]: { [key: string]: Object } } =
            (link.host.addInfo as { bpmn: { [key: string]: { [key: string]: Object } } }).bpmn as never;
        hostInfo.subEvents = Object.assign(hostInfo.subEvents || {}, { [link.id]: infoOf(link.holder) });
    });
    slotKeys.forEach((key: { host: { [key: string]: Object }; slot: string; id: string }) => {
        const hostInfo: { [key: string]: { [key: string]: Object } } =
            (key.host.addInfo as { bpmn: { [key: string]: { [key: string]: Object } } }).bpmn as never;
        hostInfo.transactionEvents = Object.assign(hostInfo.transactionEvents || {}, { [key.slot]: key.id });
    });
    const parentLanes: { [id: string]: Object } = {};
    parentLaneLinks.forEach((link: { id: string; holder: { [key: string]: Object } }) => { parentLanes[link.id] = infoOf(link.holder); });
    const idMap: { [semanticId: string]: string } = {};
    ids.idMap.forEach((target: string, source: string) => { idMap[source as string] = target; });
    const diagramInfo: { [key: string]: Object } = {
        version: 1, idMap: idMap, selectedDiagramIndex: index.selectedDiagramIndex, namespaces: namespacesOf(root)
    };
    if (root.getAttribute('targetNamespace')) { diagramInfo.targetNamespace = root.getAttribute('targetNamespace'); }
    // The ids of the containers the Diagram has no model for are written again by the export.
    if (root.getAttribute('id')) { diagramInfo.definitionsId = root.getAttribute('id'); }
    if (scopeReplaced && scopeId) { diagramInfo.planeElement = scopeId; }
    if (scope && scope.localName === 'collaboration' && scope.getAttribute('id')) {
        diagramInfo.collaborationId = scope.getAttribute('id');
        // The document drew none of its pools, only their content: the export writes the collaboration without pools.
        if (!participants.length) { diagramInfo.collaborationWithoutPools = true; }
    }
    if (index.plane) {
        // An empty id records that the document wrote none, so the export writes none either.
        diagramInfo.planeId = index.plane.getAttribute('id') || '';
        const diagramElement: Element = index.plane.parentElement;
        if (diagramElement) { diagramInfo.diagramId = diagramElement.getAttribute('id') || ''; }
        if (diagramElement && diagramElement.getAttribute('name')) { diagramInfo.diagramName = diagramElement.getAttribute('name'); }
        if (preserve) {
            // Other attributes of the diagram and the plane (a resolution, vendor attributes).
            const diagramAttributes: BpmnPreserved = diagramElement ?
                pack(snapshotAttributes(diagramElement, ['id', 'name']), [], []) : undefined;
            if (diagramAttributes) { diagramInfo.diagramAttributes = diagramAttributes as Object; }
            const planeAttributes: BpmnPreserved = pack(snapshotAttributes(index.plane, ['id', 'bpmnElement']), [], []);
            if (planeAttributes) { diagramInfo.planeAttributes = planeAttributes as Object; }
        }
    }
    if (Object.keys(parentLanes).length) { diagramInfo.parentLanes = parentLanes; }
    if (preserve) {
        const held: Object = diagramContentOf(index, isRef, isDrawn, ownedIds, lone, scope);
        if (held) { diagramInfo.preserved = held; }
    }

    return { swimlanes: swimlanes, nodes: nodes, contained: contained, connectors: connectors, idMap: ids.idMap, info: diagramInfo };
}
