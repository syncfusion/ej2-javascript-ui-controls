import { Diagram } from '../../diagram';
import { Connector } from '../../objects/connector';
import { Node, BpmnShape, SwimLane } from '../../objects/node';
import { HeaderModel } from '../../objects/node-model';
import { DiagramEvent } from '../../enum/enum';
import { NodeModel } from '../../objects/node-model';
import { BpmnExportOptions, BpmnExportResult, BpmnExportDiagnostic, BpmnExportStatus } from './bpmn-export-types';
import { XmlElement } from './bpmn-xml-builder';
import { BpmnExportIds } from './bpmn-export-ids';
import { findBpmnExportRow, BpmnExportRow, bpmnPermittedTriggers } from './bpmn-export-manifest';
import { createBpmnExportDiagnostic, getBpmnExportLookup } from './bpmn-export-diagnostics';

type PAttribute = [string, string, string, string?];
type PNode =
{ k: 'e'; ns: string; ln: string; p?: string; a?: PAttribute[]; ra?: PAttribute[]; c?: PNode[] } |
{ k: 't'; v: string } | { k: 'x'; id: string };
interface Preserved { v: number; a?: PAttribute[]; ra?: PAttribute[]; c?: PNode[] }

// Attributes whose value is a qualified name, so a remapped prefix must also be changed in the value.
const QNAME_ATTRIBUTES: string[] = ['calledElement', 'structureRef', 'typeRef', 'itemSubjectRef', 'implementationRef', 'evaluatesToTypeRef',
    'labelStyle', 'messageRef', 'errorRef', 'escalationRef', 'signalRef', 'operationRef', 'dataStoreRef', 'definitionRef'];
const MODEL: string = 'http://www.omg.org/spec/BPMN/20100524/MODEL';
const XSI: string = 'http://www.w3.org/2001/XMLSchema-instance';
// Namespaces whose prefix the document root always declares, and the xml prefix that is never declared.
const FIXED: { [ns: string]: string } = {
    'http://www.omg.org/spec/BPMN/20100524/MODEL': 'bpmn', 'http://www.omg.org/spec/BPMN/20100524/DI': 'bpmndi',
    'http://www.omg.org/spec/DD/20100524/DC': 'dc', 'http://www.omg.org/spec/DD/20100524/DI': 'di',
    'http://www.w3.org/2001/XMLSchema-instance': 'xsi', 'http://www.w3.org/XML/1998/namespace': 'xml',
    // The colour extensions: declared on the root when a colour is written, whether from the model or from held content.
    'http://bpmn.io/schema/bpmn/biocolor/1.0': 'bioc', 'http://www.omg.org/spec/BPMN/non-normative/color/1.0': 'color'
};
// The schema order of the children a preserved element can bring back. Unlisted children keep their place after these.
const RANK: { [name: string]: number } = {
    'bpmn:documentation': 0, 'bpmn:extensionElements': 1, 'bpmn:auditing': 2, 'bpmn:monitoring': 3, 'bpmn:categoryValueRef': 4,
    'bpmn:incoming': 5, 'bpmn:outgoing': 6, 'bpmn:ioSpecification': 7, 'bpmn:property': 8, 'bpmn:dataInput': 8.1, 'bpmn:dataOutput': 8.2,
    'bpmn:laneSet': 8.5, 'bpmn:dataInputAssociation': 9, 'bpmn:dataOutputAssociation': 10, 'bpmn:inputSet': 10.1,
    'bpmn:outputSet': 10.2, 'bpmn:resourceRole': 11, 'bpmn:performer': 11, 'bpmn:humanPerformer': 11, 'bpmn:potentialOwner': 11,
    'bpmn:standardLoopCharacteristics': 12, 'bpmn:multiInstanceLoopCharacteristics': 12,
    'bpmn:textAnnotation': 55, 'bpmn:group': 55, 'bpmn:association': 55, 'bpmn:correlationSubscription': 61, 'bpmn:supports': 62,
    'di:extension': 0, 'dc:Bounds': 1, 'di:waypoint': 1, 'bpmndi:BPMNLabel': 2,
    'bpmn:sourceRef': 3, 'bpmn:targetRef': 4, 'bpmn:transformation': 5, 'bpmn:assignment': 6
};
const HEAD: string[] = ['import', 'extension', 'documentation', 'extensionElements'];

const NS: { [key: string]: string } = {
    'xmlns:bpmn': 'http://www.omg.org/spec/BPMN/20100524/MODEL',
    'xmlns:bpmndi': 'http://www.omg.org/spec/BPMN/20100524/DI',
    'xmlns:dc': 'http://www.omg.org/spec/DD/20100524/DC',
    'xmlns:di': 'http://www.omg.org/spec/DD/20100524/DI',
    'xmlns:xsi': 'http://www.w3.org/2001/XMLSchema-instance'
};


interface GeometryHeld {
    bounds?: number[]; drawn?: number[]; waypoints?: number[][]; label?: number[]; text?: string;
    edge?: { s: string; t: string; sp: string; tp: string; r: number[][] };
}
interface Bounds { x: number; y: number; width: number; height: number }

/**
 * Exports the diagram to a BPMN 2.0 XML document. Import is a separate module and shares nothing with this one.
 *
 * @private
 */
export class BpmnExport {
    private diagram: Diagram;
    private diagnostics: BpmnExportDiagnostic[] = [];
    private shapes: XmlElement[] = [];
    private edges: XmlElement[] = [];
    private written: { [id: string]: boolean } = {};
    private pending: XmlElement[] = [];
    private messages: XmlElement[] = [];
    private ownerOf: { [id: string]: XmlElement } = {};
    private poolOf: { [id: string]: string } = {};
    private currentPool: string;
    private ids: BpmnExportIds;
    private cleaned: { [id: string]: boolean } = {};
    private semantic: { [semanticId: string]: string[] } = {};
    private restored: { [key: string]: boolean } = {};
    private touched: XmlElement[] = [];
    private unresolved: boolean = false;
    private remapped: { [key: string]: boolean } = {};
    private malformed: boolean = false;
    private declared: { [prefix: string]: string } = {};
    // The collapsed sub-process whose page receives the DI being written; empty for the main page.
    private plane: string = '';
    private planeOf: { [id: string]: string } = {};
    private elements: { [id: string]: XmlElement } = {};
    private incoming: { [id: string]: string[] } = {};
    private colours: boolean = false;
    private outgoing: { [id: string]: string[] } = {};
    private partInfo: { [id: string]: Object } = {};
    // The sub-process each boundary event of a sub-process is attached to.
    private boundaryHost: { [id: string]: string } = {};
    private slotEvent: { [hostAndSlot: string]: string } = {};
    // The event elements whose trigger names no definition (Multiple, Parallel), so preserved definitions are written back on them.
    private openDefinitions: XmlElement[] = [];
    // True while the held content of a sequence flow that leaves a gateway is merged: its condition is written back.
    private conditionOpen: boolean = false;
    private unnamedLinks: { element: XmlElement; id: string }[] = [];
    // Root elements the schema places after the diagrams (relationship).
    private tail: XmlElement[] = [];
    // The BPMN box written for each element, and the end each edge was written to.
    private writtenBounds: { [id: string]: Bounds } = {};
    private writtenEdges: { [id: string]: Object } = {};
    private edgeTarget: { [id: string]: string } = {};
    // The label text of lanes, which have no node of their own.
    private labelText: { [id: string]: string } = {};
    private movedLabels: { [id: string]: boolean } = {};
    // The elements written with the box of their document, and whether this run only measures what the import drew.
    private unchanged: { [id: string]: boolean } = {};
    private recording: boolean = false;
    private categories: XmlElement[] = [];
    // Conditions the model writes because the schema needs one; a condition Import held for the same element replaces them.
    private placeholders: { element: XmlElement; holder: string }[] = [];
    // Top-level nodes that belong to the process of a pool (Import keeps a node drawn outside its pool at its own position).
    private outsideOf: { [processId: string]: NodeModel[] } = {};
    // The place each DI record had in the plane of the imported document.
    private recordOrder: Map<XmlElement, number> = new Map<XmlElement, number>();
    // The data inputs and outputs Import drew, by written id: their element is held in the ioSpecification, only their name is written.
    private ioData: { [id: string]: { node: string; name: string; empty: boolean } } = {};

    constructor(diagram: Diagram) {
        this.diagram = diagram;
    }

    /**
     * Writes the BPMN document and, in `Download` mode, saves it. The caller has already checked the request-level guards.
     *
     * @private
     * @param {BpmnExportOptions} options - The export options.
     * @returns {Promise<BpmnExportResult>} The result. It never rejects.
     */
    public async exportToBpmn(options?: BpmnExportOptions): Promise<BpmnExportResult> {
        const mode: string = (options && options.mode) || 'Download';
        // A name without an extension would get one from the MIME type of the download (.xml), so .bpmn is added here.
        const named: string = options && options.fileName ? options.fileName.trim() : '';
        const fileName: string = !named ? 'Diagram.bpmn' : /\.[^./\\]+$/.test(named) ? named : named + '.bpmn';
        this.diagnostics = [];
        this.malformed = false;
        const diagram: Diagram = this.diagram;
        const start: { [key: string]: Object } = { status: 'started', cancel: false, format: 'Bpmn' };
        await diagram.triggerEvent(DiagramEvent.diagramExporting, start);
        if (start.cancel) {
            this.add('ExportCancelled');
            return { status: 'Cancelled', diagnostics: this.diagnostics };
        }
        let xml: string;
        try {
            xml = this.write();
        } catch (e) {
            this.diagnostics = [];
            this.add('InternalError');
            this.raise(diagram, { status: 'failed', format: 'Bpmn', diagnostics: this.diagnostics });
            return { status: 'Failed', diagnostics: this.diagnostics };
        }
        if (this.malformed) {
            this.raise(diagram, { status: 'failed', format: 'Bpmn', diagnostics: this.diagnostics });
            return { status: 'Failed', diagnostics: this.diagnostics };
        }
        let downloadFailed: boolean = false;
        if (mode === 'Download') {
            try {
                this.download(xml, fileName);
            } catch (e) {
                downloadFailed = true;
                this.add('DownloadFailed');
            }
        }
        const status: BpmnExportStatus = this.diagnostics.length ? 'SuccessWithWarnings' : 'Success';
        this.raise(diagram, { status: 'completed', format: 'Bpmn', diagnostics: this.diagnostics });
        const result: BpmnExportResult = { status: status, xml: xml, diagnostics: this.diagnostics };
        if (downloadFailed) { result.downloadFailed = true; }
        return result;
    }

    private raise(diagram: Diagram, args: { [key: string]: Object }): void {
        if (!diagram.isDestroyed) {
            diagram.triggerEvent(DiagramEvent.diagramExporting, args);
        }
    }

    private add(code: string, elementId?: string): void {
        this.diagnostics.push(createBpmnExportDiagnostic(code, getBpmnExportLookup(this.diagram), elementId));
    }

    private download(xml: string, fileName: string): void {
        const a: HTMLAnchorElement = document.createElement('a');
        a.href = 'data:application/xml;charset=utf-8,' + encodeURIComponent(xml);
        a.download = fileName;
        document.body.appendChild(a);
        try {
            a.click();
        } finally {
            document.body.removeChild(a);
        }
    }

    private write(): string {
        this.shapes = [];
        this.edges = [];
        this.plane = '';
        this.planeOf = {};
        this.cleaned = {};
        this.written = {};
        this.pending = [];
        this.messages = [];
        this.ownerOf = {};
        this.poolOf = {};
        this.currentPool = undefined;
        this.ids = new BpmnExportIds();
        this.semantic = {};
        this.restored = {};
        this.touched = [];
        this.remapped = {};
        this.collectPartInfo();
        this.categories = [];
        this.boundaryHost = {};
        this.slotEvent = {};
        this.openDefinitions = [];
        this.unnamedLinks = [];
        this.tail = [];
        this.writtenBounds = {};
        this.writtenEdges = {};
        this.unchanged = {};
        this.edgeTarget = {};
        this.labelText = {};
        this.movedLabels = {};
        this.placeholders = [];
        this.ioData = {};
        this.recordOrder = new Map<XmlElement, number>();
        // Ids carried from an imported document are written again (BPMNEXP-030).
        // The canvases EJ2 builds for lanes, headers and phases copy the addInfo of their lane, so they are not carriers.
        const carriers: { id: string; addInfo?: Object }[] = (this.diagram.nodes as Node[])
            .filter((n: Node) => !n.isLane && !n.isHeader && !n.isPhase)
            .map((n: Node) => n as { id: string; addInfo?: Object }).concat(this.diagram.connectors as never);
        // A part EJ2 also holds as an object of its own (the connector of a text annotation) is carried once, through that object.
        Object.keys(this.partInfo).forEach((id: string) => {
            if (!this.diagram.getObject(id)) { carriers.push({ id: id, addInfo: { bpmn: this.partInfo[id as string] } }); }
        });
        carriers.forEach((m: { id: string; addInfo?: Object }) => {
            const bpmn: { semanticId?: string } = this.bpmnOf(m);
            if (bpmn) {
                this.ids.carry(m.id, bpmn.semanticId);
                if (typeof bpmn.semanticId === 'string') { (this.semantic[bpmn.semanticId] = this.semantic[bpmn.semanticId] || []).push(m.id); }
            }
        });
        this.elements = {};
        this.incoming = {};
        this.colours = false;
        this.outgoing = {};
        const nodes: NodeModel[] = this.diagram.nodes;
        const pools: Node[] = nodes.filter((n: NodeModel) => n.shape && n.shape.type === 'SwimLane') as Node[];
        const root: XmlElement = new XmlElement('bpmn:definitions');
        Object.keys(NS).forEach((key: string) => root.attr(key, NS[key as string]));
        const info: { [key: string]: Object } = this.documentInfo();
        root.attr('id', this.containerId('\u0001definitions', info.definitionsId, () => this.ids.fresh('Definitions_1')))
            .attr('targetNamespace', this.targetNamespace())
            .attr('exporter', 'Syncfusion EJ2 Diagram').attr('exporterVersion', String(this.diagram.version));
        this.declared = {};
        const held: { [key: string]: { [prefix: string]: string } } = (this.diagram.addInfo || {}) as never;
        const namespaces: { [prefix: string]: string } = held.bpmn && typeof held.bpmn === 'object' ?
            (held.bpmn as never as { namespaces: never }).namespaces : undefined;
        Object.keys(namespaces || {}).forEach((prefix: string) => {
            if (prefix && !root.hasAttr('xmlns:' + prefix) && /^[A-Za-z_][\w.-]*$/.test(prefix)) {
                root.attr('xmlns:' + prefix, namespaces[prefix as string]);
                this.declared[prefix as string] = namespaces[prefix as string];
            }
        });
        const processes: XmlElement[] = [];
        let collaboration: XmlElement;
        if (pools.length) {
            collaboration = new XmlElement('bpmn:collaboration')
                .attr('id', this.containerId('\u0001collaboration', info.collaborationId, () => this.ids.fresh('Collaboration_1')));
            this.outsideOf = {};
            const poolProcesses: string[] = pools.map((pool: Node) => ((this.bpmnOf(pool) || {}) as { processId?: string }).processId)
                .filter((id: string) => typeof id === 'string');
            nodes.filter((n: NodeModel) => !(n as Node).parentId && !(n as Node).processId && pools.indexOf(n as Node) < 0)
                .forEach((n: NodeModel) => {
                    const processId: string = ((this.bpmnOf(n) || {}) as { processId?: string }).processId;
                    if (typeof processId === 'string' && poolProcesses.indexOf(processId) >= 0) {
                        (this.outsideOf[processId as string] = this.outsideOf[processId as string] || []).push(n);
                    }
                });
            const outside: NodeModel[] = Object.keys(this.outsideOf)
                .reduce((a: NodeModel[], k: string) => a.concat(this.outsideOf[k as string]), []);
            pools.forEach((pool: Node) => {
                const header: string = (pool.shape as SwimLane).header && (pool.shape as SwimLane).header.annotation ?
                    (pool.shape as SwimLane).header.annotation.content : '';
                const participant: XmlElement = collaboration.add('bpmn:participant').attr('id', this.ids.get(pool.id))
                    .attr('name', header || undefined);
                this.restore(participant, pool);
                this.currentPool = pool.id;
                const process: XmlElement = this.writePool(pool, participant);
                this.currentPool = undefined;
                if (process) { processes.push(process); }
            });
            // Ownership is explicit membership only: outside the pools, annotations and groups belong to the collaboration.
            // Imported nodes of a process the document drew without a pool go back into that process.
            const extra: { id: string; members: NodeModel[] }[] = [];
            nodes.filter((n: NodeModel) => !(n as Node).parentId && !(n as Node).processId && !pools.some((p: Node) => p === n) &&
                outside.indexOf(n) < 0)
                .forEach((n: NodeModel) => {
                    const type: string = n.shape && (n.shape as BpmnShape).shape;
                    const processId: string = ((this.bpmnOf(n) || {}) as { processId?: string }).processId;
                    if (typeof processId === 'string' && n.shape && n.shape.type === 'Bpmn') {
                        let group: { id: string; members: NodeModel[] } = extra.filter((g: { id: string }) => g.id === processId)[0];
                        if (!group) { group = { id: processId, members: [] }; extra.push(group); }
                        group.members.push(n);
                    } else if (n.shape && n.shape.type === 'Bpmn' && (type === 'TextAnnotation' || type === 'Group')) {
                        collaboration.children.push(this.writeNode(n as Node));
                        this.ownerOf[n.id] = collaboration;
                    } else {
                        this.add('UnsupportedNode', n.id);
                    }
                });
            extra.forEach((group: { id: string; members: NodeModel[] }) => {
                const process: XmlElement = new XmlElement('bpmn:process')
                    .attr('id', this.containerId('\u0001process:' + group.id, group.id, () => this.ids.derive(group.id, '_process')))
                    .attr('isExecutable', this.executable(group.members));
                this.writeFlowNodes(process, group.members);
                this.restoreProcess(process, group.members);
                processes.push(process);
            });
        } else {
            const members: NodeModel[] = nodes.filter((n: NodeModel) => !(n as Node).parentId && !(n as Node).processId);
            // Each process the import read is written again on its own; nodes drawn in EJ2 join the first one.
            const groups: { id: string; members: NodeModel[] }[] = [];
            const groupOf: (id: string) => { id: string; members: NodeModel[] } = (id: string): { id: string; members: NodeModel[] } => {
                let group: { id: string; members: NodeModel[] } = groups.filter((g: { id: string }) => g.id === id)[0];
                if (!group) { group = { id: id, members: [] }; groups.push(group); }
                return group;
            };
            members.forEach((m: NodeModel) => {
                const held: { processId?: string } = (this.bpmnOf(m) || {}) as never;
                if (typeof held.processId === 'string') { groupOf(held.processId).members.push(m); }
            });
            const fresh: NodeModel[] = members.filter((m: NodeModel) =>
                typeof ((this.bpmnOf(m) || {}) as { processId?: string }).processId !== 'string');
            if (!groups.length) { groups.push({ id: undefined, members: [] }); }
            fresh.forEach((m: NodeModel) => { groups[0].members.push(m); });
            groups.forEach((group: { id: string; members: NodeModel[] }, i: number) => {
                const process: XmlElement = new XmlElement('bpmn:process')
                    .attr('id', this.containerId('\u0001process' + (i ? ':' + i : ''), group.id,
                                                 () => this.ids.fresh('Process_' + (i + 1))))
                    .attr('isExecutable', this.executable(group.members));
                this.writeFlowNodes(process, group.members);
                this.restoreProcess(process, group.members);
                processes.push(process);
            });
            if (info.collaborationWithoutPools === true && typeof info.collaborationId === 'string' && info.collaborationId) {
                // The document had a collaboration whose pools it did not draw; it is written again with its participants.
                collaboration = new XmlElement('bpmn:collaboration')
                    .attr('id', this.containerId('\u0001collaboration', info.collaborationId, () => this.ids.fresh('Collaboration_1')));
            }
        }
        this.messages.forEach((m: XmlElement) => root.children.push(m));
        this.categories.forEach((c: XmlElement) => root.children.push(c));
        if (collaboration) { root.children.push(collaboration); }
        this.writeConnectors(collaboration, processes);
        this.writeFlowLists(processes);
        this.ids.invalid.forEach((id: string) => this.add('InvalidId', id));
        this.ids.clashed.forEach((id: string) => this.add('CarriedIdNotKept', id));
        processes.forEach((p: XmlElement) => root.children.push(p));
        this.restoreDocument(root, collaboration);
        // A recorded empty id means the document wrote the diagram (or plane) without one.
        const diagram: XmlElement = root.add('bpmndi:BPMNDiagram')
            .attr('id', info.diagramId === '' ? undefined :
                this.containerId('\u0001diagram', info.diagramId, () => this.ids.fresh('BPMNDiagram_1')))
            .attr('name', typeof info.diagramName === 'string' ? info.diagramName : undefined);
        const scopeElement: XmlElement = collaboration || processes[0];
        // The plane of the document named another element than the one it draws (the definitions, for example); it is written again
        // while that element is still written.
        const written: { [id: string]: boolean } = {};
        this.collectIds(root, written);
        const planeElement: string = typeof info.planeElement === 'string' && written[info.planeElement as string] ?
            info.planeElement as string : scopeElement.attributes.filter((a: [string, string]) => a[0] === 'id')[0][1];
        const plane: XmlElement = diagram.add('bpmndi:BPMNPlane')
            .attr('id', info.planeId === '' ? undefined :
                this.containerId('\u0001plane', info.planeId, () => this.ids.fresh('BPMNPlane_1')))
            .attr('bpmnElement', planeElement);
        const diagramAttributes: Preserved = info.diagramAttributes !== undefined ?
            this.heldOf(info.diagramAttributes, 'diagram') : undefined;
        if (diagramAttributes) { this.merge(diagram, { v: 1, a: diagramAttributes.a }, 'diagram', true, false); }
        const planeAttributes: Preserved = info.planeAttributes !== undefined ? this.heldOf(info.planeAttributes, 'plane') : undefined;
        if (planeAttributes) { this.merge(plane, { v: 1, a: planeAttributes.a }, 'plane', true, false); }
        // Edges follow the order of the flows they show in the document, so the order does not depend on how EJ2 listed the connectors.
        const position: { [id: string]: number } = {};
        let counter: number = 0;
        const visit: (e: XmlElement) => void = (e: XmlElement): void => {
            e.attributes.forEach((a: [string, string]) => {
                if (a[0] === 'id' && position[a[1]] === undefined) { position[a[1]] = counter++; }
            });
            e.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string') { visit(c); } });
        };
        root.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string' && c.name !== 'bpmndi:BPMNDiagram') { visit(c); } });
        const target: (e: XmlElement) => number = (e: XmlElement): number => {
            const ref: [string, string] = e.attributes.filter((a: [string, string]) => a[0] === 'bpmnElement')[0];
            return ref && position[ref[1]] !== undefined ? position[ref[1]] : counter;
        };
        const edges: XmlElement[] = this.edges.map((e: XmlElement, i: number) => ({ e: e, i: i }))
            .sort((x: { e: XmlElement; i: number }, y: { e: XmlElement; i: number }) => target(x.e) - target(y.e) || x.i - y.i)
            .map((x: { e: XmlElement }) => x.e);
        // Records of an imported document keep the order the document gave them; records of new elements follow.
        const placed: XmlElement[] = this.shapes.concat(edges);
        const all: XmlElement[] = placed.map((e: XmlElement, i: number) => ({ e: e, i: i, d: this.recordOrder.get(e) }))
            .sort((x: { i: number; d: number }, y: { i: number; d: number }) =>
                (x.d === undefined ? Infinity : x.d) - (y.d === undefined ? Infinity : y.d) || x.i - y.i)
            .map((x: { e: XmlElement }) => x.e);
        all.filter((e: XmlElement) => !e.owner).forEach((e: XmlElement) => plane.children.push(e));
        // A collapsed sub-process with children has its own page (BPMNEXP-017).
        const pages: string[] = [];
        all.forEach((e: XmlElement) => { if (e.owner && pages.indexOf(e.owner) < 0) { pages.push(e.owner); } });
        pages.forEach((owner: string, i: number) => {
            const page: XmlElement = root.add('bpmndi:BPMNDiagram').attr('id', this.ids.fresh('BPMNDiagram_' + (i + 2)));
            const subPlane: XmlElement = page.add('bpmndi:BPMNPlane').attr('id', this.ids.fresh('BPMNPlane_' + (i + 2)))
                .attr('bpmnElement', this.ids.get(owner));
            all.filter((e: XmlElement) => e.owner === owner).forEach((e: XmlElement) => subPlane.children.push(e));
        });
        this.restoreDiagrams(root, diagram, plane);
        this.unnamedLinks.forEach((l: { element: XmlElement; id: string }) => { if (!l.element.hasAttr('name')) { l.element.attr('name', l.id); } });
        this.tail.forEach((e: XmlElement) => root.children.push(e));
        this.touched.forEach((e: XmlElement) => this.reorder(e));
        this.orderArtifacts(root);
        if (collaboration) { this.orderCollaboration(collaboration); }
        this.orderDi(root);
        const usesPrefix: (e: XmlElement, prefix: string) => boolean = (e: XmlElement, prefix: string): boolean =>
            e.name.indexOf(prefix + ':') === 0 || e.attributes.some((a: [string, string]) => a[0].indexOf(prefix + ':') === 0) ||
            e.children.some((c: XmlElement | string) => typeof c !== 'string' && usesPrefix(c, prefix));
        if (!root.hasAttr('xmlns:bioc') && (this.colours || usesPrefix(root, 'bioc'))) {
            root.attr('xmlns:bioc', 'http://bpmn.io/schema/bpmn/biocolor/1.0');
        }
        if (!root.hasAttr('xmlns:color') && (this.colours || usesPrefix(root, 'color'))) {
            root.attr('xmlns:color', 'http://www.omg.org/spec/BPMN/non-normative/color/1.0');
        }
        this.nameIoData(root);
        this.canonicalRoot(root);
        return '<?xml version="1.0" encoding="UTF-8"?>\n' + root.toString();
    }

    // The data inputs and outputs the Diagram draws take the name of their label. One whose element is no longer written (its held
    // content was not kept) loses its shape too.
    private nameIoData(root: XmlElement): void {
        const found: { [id: string]: boolean } = {};
        const visit: (e: XmlElement) => void = (e: XmlElement): void => {
            const id: [string, string] = e.attributes.filter((a: [string, string]) => a[0] === 'id')[0];
            const io: { node: string; name: string; empty: boolean } = id ? this.ioData[id[1]] : undefined;
            if (io && /:data(Input|Output)$/.test(e.name)) {
                found[id[1]] = true;
                e.attributes = e.attributes.filter((a: [string, string]) => a[0] !== 'name');
                if (io.name || io.empty) { e.attributes.push(['name', io.name]); }
            }
            e.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string') { visit(c); } });
        };
        root.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string' && c.name !== 'bpmndi:BPMNDiagram') { visit(c); } });
        Object.keys(this.ioData).filter((id: string) => !found[id as string]).forEach((id: string) => {
            this.add('UnsupportedNode', this.ioData[id as string].node);
            const drop: (e: XmlElement) => void = (e: XmlElement): void => {
                e.children = e.children.filter((c: XmlElement | string) => typeof c === 'string' ||
                    !(c.name === 'bpmndi:BPMNShape' && c.attributes.some((a: [string, string]) => a[0] === 'bpmnElement' && a[1] === id)));
                e.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string') { drop(c); } });
            };
            drop(root);
        });
    }

    // The root attributes in a fixed order, so a document exported, imported and exported again is the same text: the fixed namespace
    // declarations, the other declarations by prefix, the identity attributes, then the rest in the order they were added.
    private canonicalRoot(root: XmlElement): void {
        const fixed: string[] = Object.keys(NS);
        const lead: string[] = ['id', 'targetNamespace', 'exporter', 'exporterVersion'];
        const rank: (a: [string, string]) => number = (a: [string, string]): number =>
            fixed.indexOf(a[0]) >= 0 ? fixed.indexOf(a[0]) : a[0].indexOf('xmlns:') === 0 ? 10 :
                lead.indexOf(a[0]) >= 0 ? 20 + lead.indexOf(a[0]) : 30;
        root.attributes = root.attributes.map((a: [string, string], i: number) => ({ a: a, i: i }))
            .sort((x: { a: [string, string]; i: number }, y: { a: [string, string]; i: number }) =>
                rank(x.a) - rank(y.a) || (rank(x.a) === 10 ? (x.a[0] < y.a[0] ? -1 : x.a[0] > y.a[0] ? 1 : 0) : x.i - y.i))
            .map((e: { a: [string, string] }) => e.a);
    }

    // Colour attributes go last on a DI record, so their place does not depend on whether they were written or held.
    private coloursLast(record: XmlElement): void {
        const isColour: (a: [string, string]) => boolean = (a: [string, string]): boolean => /^(bioc|color):/.test(a[0]);
        record.attributes = record.attributes.filter((a: [string, string]) => !isColour(a))
            .concat(record.attributes.filter((a: [string, string]) => isColour(a)));
    }

    private writePool(pool: Node, participant: XmlElement): XmlElement {
        const shape: SwimLane = pool.shape as SwimLane;
        const horizontal: boolean = shape.orientation !== 'Vertical';
        const phases: number = (shape.phases && shape.phases.length) || 1;
        const lanes: { id: string; node: Node; members: NodeModel[]; model: { id: string; addInfo?: Object; header?: HeaderModel } }[] = [];
        let count: number = 0;
        (shape.lanes || []).forEach((lane: { id: string; addInfo?: Object; header?: HeaderModel }) => {
            // A lane is drawn as one canvas per phase, with the id pool + lane + phase index. Members are held by those canvases.
            const canvases: string[] = [];
            for (let i: number = 0; i < phases; i++) { canvases.push(pool.id + lane.id + i); }
            const node: Node = this.diagram.getObject(canvases[0]) as Node;
            if (!node) { return; }
            const members: NodeModel[] = this.diagram.nodes.filter((n: NodeModel) => canvases.indexOf((n as Node).parentId) > -1);
            count += members.length;
            lanes.push({ id: lane.id, node: node, members: members, model: lane });
        });
        // A pool can be the end of a message flow.
        this.written[pool.id] = true;
        this.poolOf[pool.id] = pool.id;
        this.addShape(pool.id, this.poolBounds(pool, lanes.map((l: { node: Node }) => l.node)), { isHorizontal: horizontal });
        const poolInfo: { processId?: string } = (this.bpmnOf(pool) || {}) as never;
        const carried: string = typeof poolInfo.processId === 'string' ? poolInfo.processId : undefined;
        const outside: NodeModel[] = carried ? this.outsideOf[carried as string] || [] : [];
        count += outside.length;
        // A lane says something when the document had it, or when it was drawn in EJ2 with a name or next to other lanes. A pool
        // whose only lane says nothing and that has no members is a black box: a participant without a process.
        const meaningful: (l: { model: { addInfo?: Object; header?: HeaderModel } }) => boolean =
            (l: { model: { addInfo?: Object; header?: HeaderModel } }): boolean => {
                const held: { derivedLane?: boolean } = this.bpmnOf(l.model as never) as never;
                if (held) { return !held.derivedLane; }
                const text: string = l.model.header && l.model.header.annotation ? l.model.header.annotation.content : '';
                // EJ2 shows `Function` in the header of a lane that was given no text.
                return lanes.length > 1 || (!!text && text !== 'Function');
            };
        if (!count && !carried && !lanes.some(meaningful)) {
            return undefined;
        }
        const all0: NodeModel[] = lanes.reduce((a: NodeModel[], l: { members: NodeModel[] }) => a.concat(l.members), []);
        const processId: string = this.containerId('\u0001process:' + pool.id, carried, () => this.ids.derive(pool.id, '_process'));
        const process: XmlElement = new XmlElement('bpmn:process').attr('id', processId).attr('isExecutable', this.executable([pool as NodeModel].concat(all0)));
        participant.attr('processRef', processId);
        // Lanes that the import derived for a process without a lane set are not written.
        const real: boolean = lanes.some((l: { model: { addInfo?: Object } }) =>
            !(this.bpmnOf(l.model as never) && (this.bpmnOf(l.model as never) as { derivedLane?: boolean }).derivedLane));
        const all: NodeModel[] = [];
        if (real) {
            this.writeLanes(pool, process, lanes, horizontal, outside);
        }
        lanes.forEach((lane: { members: NodeModel[] }) => { lane.members.forEach((c: NodeModel) => { all.push(c); }); });
        outside.forEach((c: NodeModel) => { all.push(c); });
        this.writeFlowNodes(process, all);
        this.restoreProcess(process, [pool as NodeModel].concat(all));
        return process;
    }

    // The lane set of a pool. Lanes that the import flattened are nested again under the lanes recorded around them.
    private writeLanes(
        pool: Node, process: XmlElement, lanes: { id: string; node: Node; members: NodeModel[]; model: { id: string; addInfo?: Object;
            header?: HeaderModel } }[], horizontal: boolean, outside: NodeModel[] = []
    ): void {
        interface LaneTree { element: XmlElement; key: string; refs: string[]; bounds: Bounds; children: LaneTree[] }
        const laneSet: XmlElement = this.laneSetElement(process, 'bpmn:laneSet', '\u0001laneSet:' + pool.id,
                                                        ((this.bpmnOf(pool) || {}) as { laneSet?: Object }).laneSet, () => this.ids.derive(pool.id, '_laneSet'));
        const parents: { [id: string]: Object } = (this.documentInfo().parentLanes || {}) as never;
        const roots: LaneTree[] = [];
        const made: { [sid: string]: LaneTree } = {};
        const band: number = this.poolHeaderBand(pool);
        lanes.forEach((lane: {
            id: string; node: Node; members: NodeModel[]; model: { id: string; addInfo?: Object; header?: HeaderModel }
        }) => {
            const key: string = pool.id + lane.id;
            const laneXml: XmlElement = new XmlElement('bpmn:lane').attr('id', this.ids.get(key));
            const name: string = lane.model.header && lane.model.header.annotation ? lane.model.header.annotation.content : '';
            if (name) { laneXml.attr('name', this.clean(name, key)); }
            this.labelText[key as string] = name || '';
            this.restore(laneXml, { id: key, addInfo: lane.model.addInfo });
            const b: Bounds = lane.node.wrapper.bounds;
            const bounds: Bounds = horizontal ? { x: b.x + band, y: b.y, width: b.width - band, height: b.height } :
                { x: b.x, y: b.y, width: b.width, height: b.height };
            this.addShape(key, bounds, {
                isHorizontal: horizontal, laneFill: ((lane.model as { style?: { fill?: string } }).style || {}).fill
            });
            // A lane lists flow nodes only (not artifacts or data), and not a node the document listed in no lane.
            // Nodes drawn outside the pool are listed in the lanes the document listed them in.
            const laneSid: string = ((this.bpmnOf(lane.model as never) || {}) as { semanticId?: string }).semanticId;
            const listedHere: NodeModel[] = outside.filter((c: NodeModel) => {
                const held: { containment?: { listedIn?: string[] } } = (this.bpmnOf(c) || {}) as never;
                return !!laneSid && !!held.containment && Array.isArray(held.containment.listedIn) &&
                    held.containment.listedIn.indexOf(laneSid) >= 0;
            });
            // A node the document listed in another lane than the one it draws it in is listed where the document listed it, while
            // it stays where the import put it; once moved, the lane it is drawn in lists it.
            const listedElsewhere: NodeModel[] = lanes.filter((l: { members: NodeModel[] }) => l !== lane)
                .reduce((a: NodeModel[], l: { members: NodeModel[] }) => a.concat(l.members), [])
                .filter((c: NodeModel) => this.listedInDocument(c, laneSid) === true);
            const refs: string[] = lane.members.concat(listedHere, listedElsewhere).filter((c: NodeModel) => {
                const kind: string = c.shape && c.shape.type === 'Bpmn' ? (c.shape as BpmnShape).shape : '';
                const held: { containment?: { listedIn?: string[] } } = (this.bpmnOf(c) || {}) as never;
                const listed: string[] = held.containment && Array.isArray(held.containment.listedIn) ?
                    held.containment.listedIn : undefined;
                const unlisted: boolean = !!listed && !listed.length;
                // Data and artifacts are listed only where the document listed them.
                const extra: boolean = ['TextAnnotation', 'Group', 'DataObject', 'DataSource', 'Message'].indexOf(kind) >= 0;
                if (extra) { return !!listed && !!laneSid && listed.indexOf(laneSid) >= 0; }
                const document: boolean = this.listedInDocument(c, laneSid);
                return document === undefined ? !unlisted : document;
            }).map((c: NodeModel) => this.ids.get(c.id));
            const leaf: LaneTree = { element: laneXml, key: key, refs: refs, bounds: bounds, children: [] };
            const info: { parentLanes?: string[] } = (this.bpmnOf(lane.model as never) || {}) as never;
            let level: LaneTree[] = roots;
            (Array.isArray(info.parentLanes) ? info.parentLanes : []).forEach((sid: string) => {
                if (typeof sid !== 'string') { return; }
                if (!made[sid as string]) {
                    const partKey: string = '\u0001lane:' + sid;
                    const held: { name?: string; semanticId?: string } = (parents[sid as string] || {}) as never;
                    this.partInfo[partKey as string] = parents[sid as string];
                    this.ids.carry(partKey, sid);
                    if (typeof held.semanticId === 'string') { (this.semantic[sid as string] = this.semantic[sid as string] || []).push(partKey); }
                    const element: XmlElement = new XmlElement('bpmn:lane').attr('id', this.ids.get(partKey))
                        .attr('name', typeof held.name === 'string' && held.name ? held.name : undefined);
                    this.restore(element, { id: partKey, addInfo: { bpmn: parents[sid as string] } });
                    made[sid as string] = { element: element, key: partKey, refs: [], bounds: undefined, children: [] };
                    level.push(made[sid as string]);
                }
                level = made[sid as string].children;
            });
            level.push(leaf);
        });
        // A lane lists the flow nodes of all the lanes nested in it, and its box encloses theirs.
        const emit: (tree: LaneTree, into: XmlElement) => void = (tree: LaneTree, into: XmlElement): void => {
            tree.children.forEach((child: LaneTree) => {
                const set: XmlElement = tree.element.children.filter((c: XmlElement | string) =>
                    typeof c !== 'string' && c.name === 'bpmn:childLaneSet')[0] as XmlElement ||
                    this.laneSetElement(tree.element, 'bpmn:childLaneSet', '\u0001childLaneSet:' + tree.key,
                                        ((this.bpmnOf({ id: tree.key }) || {}) as { childLaneSet?: Object }).childLaneSet,
                                        () => this.ids.derive(tree.key, '_childLaneSet'));
                emit(child, set);
                child.refs.forEach((r: string) => { if (tree.refs.indexOf(r) < 0) { tree.refs.push(r); } });
                tree.bounds = !tree.bounds ? child.bounds : {
                    x: Math.min(tree.bounds.x, child.bounds.x), y: Math.min(tree.bounds.y, child.bounds.y),
                    width: Math.max(tree.bounds.x + tree.bounds.width, child.bounds.x + child.bounds.width)
                        - Math.min(tree.bounds.x, child.bounds.x),
                    height: Math.max(tree.bounds.y + tree.bounds.height, child.bounds.y + child.bounds.height)
                        - Math.min(tree.bounds.y, child.bounds.y)
                };
            });
            if (tree.children.length) { this.addShape(tree.key, tree.bounds, { isHorizontal: horizontal }); }
            // A lane whose child lane set has no lanes keeps it.
            const own: Object = ((this.bpmnOf({ id: tree.key }) || {}) as { childLaneSet?: Object }).childLaneSet;
            if (!tree.children.length && own) {
                this.laneSetElement(tree.element, 'bpmn:childLaneSet', '\u0001childLaneSet:' + tree.key, own,
                                    () => this.ids.derive(tree.key, '_childLaneSet'));
            }
            // Schema order: flowNodeRef before childLaneSet.
            const set: XmlElement[] = tree.element.children.filter((c: XmlElement | string) =>
                typeof c !== 'string' && c.name === 'bpmn:childLaneSet') as XmlElement[];
            tree.element.children = tree.element.children.filter((c: XmlElement | string) => set.indexOf(c as XmlElement) < 0);
            tree.refs.forEach((r: string) => tree.element.add('bpmn:flowNodeRef', r));
            set.forEach((c: XmlElement) => tree.element.children.push(c));
            into.children.push(tree.element);
        };
        roots.forEach((tree: LaneTree) => emit(tree, laneSet));
    }

    // A lane set (or child lane set) with the id, name and content Import recorded for it. A recorded empty id means the document wrote
    // the set without an id, so none is written; a new set gets a generated id.
    private laneSetElement(parent: XmlElement, name: string, key: string, record: Object, fallback: () => string): XmlElement {
        const held: { id?: string; name?: string; preserved?: Object } = (record && typeof record === 'object' ? record : {}) as never;
        const set: XmlElement = parent.add(name);
        if (held.id !== '') { set.attr('id', this.containerId(key, held.id, fallback)); }
        if (typeof held.name === 'string') { set.attr('name', held.name); }
        const content: Preserved = held.preserved !== undefined ? this.heldOf(held.preserved, key) : undefined;
        if (content) { this.merge(set, content, key, true, false); }
        return set;
    }

    // Whether the document listed a node in a lane, while the node is where the import drew it; undefined when the document's listing
    // does not apply (no listing recorded, or the node was moved).
    private listedInDocument(node: NodeModel, laneSid: string): boolean {
        const held: { containment?: { listedIn?: string[] }; geometry?: { bounds?: number[]; drawn?: number[] } } =
            (this.bpmnOf(node) || {}) as never;
        if (!laneSid || !held.containment || !Array.isArray(held.containment.listedIn) || !held.containment.listedIn.length) {
            return undefined;
        }
        const g: { bounds?: number[]; drawn?: number[] } = held.geometry;
        const reference: number[] = g && (g.drawn || g.bounds);
        if (!reference || !(node as Node).wrapper || !this.sameBox(this.unrotated(node as Node), reference)) { return undefined; }
        return held.containment.listedIn.indexOf(laneSid) >= 0;
    }

    // The width of the band of a horizontal pool that holds its name in BPMN (the lanes start after it).
    private poolHeaderBand(pool: Node): number {
        const header: HeaderModel = (pool.shape as SwimLane).header;
        return header && typeof header.width === 'number' && header.width >= 0 && header.width < pool.wrapper.bounds.width ?
            header.width : 30;
    }

    // The BPMN box of a pool. EJ2 draws the name of a horizontal pool in a band on top; BPMN draws it on the left, so the box is the
    // part of the swimlane its lanes cover.
    private poolBounds(pool: Node, laneNodes: Node[]): Bounds {
        const b: Bounds = pool.wrapper.bounds;
        if ((pool.shape as SwimLane).orientation === 'Vertical' || !laneNodes.length) {
            return { x: b.x, y: b.y, width: b.width, height: b.height };
        }
        const top: number = Math.min.apply(null, laneNodes.map((l: Node) => l.wrapper.bounds.y));
        const bottom: number = Math.max.apply(null, laneNodes.map((l: Node) => l.wrapper.bounds.y + l.wrapper.bounds.height));
        return { x: b.x, y: top, width: b.width, height: bottom - top };
    }

    private writeFlowNodes(parent: XmlElement, nodes: NodeModel[]): void {
        nodes.forEach((n: NodeModel) => {
            if (!n.shape || n.shape.type !== 'Bpmn') {
                this.add('UnsupportedNode', n.id);
                return;
            }
            const held: { elementType?: string; emptyName?: boolean } = (this.bpmnOf(n) || {}) as never;
            if ((held.elementType === 'dataInput' || held.elementType === 'dataOutput') && (n.shape as BpmnShape).shape === 'DataObject') {
                // A data input or output the import drew: the element comes back with the held ioSpecification of its container.
                this.ioData[this.ids.get(n.id)] = { node: n.id, name: this.labelOf(n), empty: held.emptyName === true };
                this.written[n.id] = true;
                this.ownerOf[n.id] = parent;
                this.poolOf[n.id] = this.currentPool;
                this.addShape(n.id, this.unrotated(n as Node), {}, n as Node);
                return;
            }
            const element: XmlElement = this.writeNode(n as Node);
            if (element) { parent.children.push(element); this.ownerOf[n.id] = parent; this.poolOf[n.id] = this.currentPool; }
            // Boundary events of a sub-process belong to the container of the sub-process, not to the sub-process.
            while (this.pending.length) { parent.children.push(this.pending.shift()); }
        });
    }

    private writeNode(node: Node): XmlElement {
        const shape: BpmnShape = node.shape as BpmnShape;
        const id: string = this.ids.get(node.id);
        let element: XmlElement;
        let expanded: boolean;
        switch (shape.shape) {
        case 'Activity':
            if (shape.activity.activity === 'SubProcess') {
                const sub: BpmnShape['activity']['subProcess'] = shape.activity.subProcess;
                const name: string = sub.type === 'Transaction' ? 'bpmn:transaction' : sub.adhoc ? 'bpmn:adHocSubProcess' : 'bpmn:subProcess';
                element = new XmlElement(name).attr('id', id).attr('triggeredByEvent', sub.type === 'Event' ? true : undefined)
                    .attr('isForCompensation', (sub as { compensation?: boolean }).compensation ? true : undefined);
                expanded = !sub.collapsed;
                this.loop(element, sub.loop);
                this.writeLabel(element, node);
                this.writeSubProcessChildren(element, node, sub);
            } else {
                const task: BpmnShape['activity']['task'] = shape.activity.task;
                element = new XmlElement('bpmn:' + (task.call ? 'callActivity' : this.xmlName('task:' + task.type, 'task'))).attr('id', id)
                    .attr('instantiate', task.type === 'InstantiatingReceive' ? true : undefined)
                    .attr('isForCompensation', task.compensation ? true : undefined);
                this.writeLabel(element, node);
                this.loop(element, task.loop);
            }
            break;
        case 'Event': {
            const e: BpmnShape['event'] = shape.event;
            element = this.eventElement(id, e.event, e.trigger);
            this.attach(element, node, e.event);
            const permitted: string[] = bpmnPermittedTriggers[e.event as string];
            if (permitted && permitted.indexOf(e.trigger) < 0) { this.add('EventTriggerNotPermitted', node.id); }
            this.writeLabel(element, node);
            this.trigger(element, e.trigger, node.id);
            break;
        }
        case 'Gateway': {
            const type: string = shape.gateway.type;
            const row: BpmnExportRow = findBpmnExportRow('gateway:' + type);
            const name: string = row && row.xml;
            if (!row || row.cls === 'Approximated') { this.add('ApproximatedGateway', node.id); }
            element = new XmlElement('bpmn:' + (name || 'exclusiveGateway')).attr('id', id);
            if (type === 'ExclusiveEventBased' || type === 'ParallelEventBased') {
                element.attr('instantiate', true).attr('eventGatewayType', type === 'ParallelEventBased' ? 'Parallel' : 'Exclusive');
            }
            this.writeLabel(element, node);
            break;
        }
        case 'DataObject':
            element = new XmlElement('bpmn:dataObjectReference').attr('id', id);
            this.writeLabel(element, node);
            break;
        case 'DataSource':
            element = new XmlElement('bpmn:dataStoreReference').attr('id', id);
            this.writeLabel(element, node);
            break;
        case 'TextAnnotation':
            element = new XmlElement('bpmn:textAnnotation').attr('id', id);
            element.add('bpmn:text', this.labelOf(node));
            break;
        case 'Group':
            element = new XmlElement('bpmn:group').attr('id', id);
            break;
        case 'Message':
            // A message has no diagram shape in BPMN, so it is written as a definition and its position is lost.
            this.messages.push(new XmlElement('bpmn:message').attr('id', id).attr('name', this.labelOf(node) || undefined));
            this.add('MessageShapeNoDiagram', node.id);
            this.written[node.id] = true;
            return undefined;
        default:
            this.add('UnsupportedNode', node.id);
            return undefined;
        }
        if (node.annotations && node.annotations.length > 1) { this.add('ExtraAnnotation', node.id); }
        this.restore(element, node);
        if (this.openDefinitions.indexOf(element) >= 0 && !element.children.some((c: XmlElement | string) =>
            typeof c !== 'string' && /EventDefinition$/.test(c.name))) {
            // BPMN shows a Multiple or Parallel event through two or more event definitions. EJ2 does not say which triggers the event
            // has, so a message and a signal definition stand for them: other tools then draw the Multiple or Parallel marker, and the
            // Diagram reads the event back with the same trigger. The Warning says the definitions are not the user's.
            element.add('bpmn:messageEventDefinition').attr('id', this.ids.derive(node.id, '_messageEventDefinition'));
            element.add('bpmn:signalEventDefinition').attr('id', this.ids.derive(node.id, '_signalEventDefinition'));
            this.touched.push(element);
            this.add('EventDefinitionsMissing', node.id);
        }
        if (shape.shape === 'DataObject') { this.writeDataObject(element, node, shape); }
        if (shape.shape === 'Group') { this.writeGroupCategory(element, node); }
        if (node.rotateAngle) {
            this.add('RotationIgnored', node.id);
        }
        this.written[node.id] = true;
        this.elements[node.id] = element;
        const extra: { isExpanded?: boolean; isMarkerVisible?: boolean } = expanded === undefined ? {} : { isExpanded: expanded };
        if (shape.shape === 'Gateway' && element.name === 'bpmn:exclusiveGateway') { extra.isMarkerVisible = true; }
        const moved: boolean = this.subProcessLabelMoved(node, shape);
        if (moved) { this.movedLabels[node.id] = true; }
        this.addShape(node.id, this.unrotated(node), extra, this.hasExternalLabel(shape.shape) || moved ? node : undefined);
        return element;
    }

    // A sub-process name the import placed itself (no label bounds in the document) has no label box of its own; one the user moved from
    // that placement does.
    private subProcessLabelMoved(node: Node, shape: BpmnShape): boolean {
        const info: { labelPlacement?: string } = (this.bpmnOf(node) || {}) as never;
        if (shape.shape !== 'Activity' || info.labelPlacement !== 'synthesized') { return false; }
        const annotation: { offset?: { x?: number; y?: number } } = node.annotations && node.annotations.length ?
            node.annotations[0] as never : undefined;
        const offset: { x?: number; y?: number } = annotation && annotation.offset;
        return !offset || Math.abs(offset.x - 0.5) > 0.005 || Math.abs(offset.y) > 0.005;
    }

    // Events, gateways, data and groups have their label outside the shape, so its box is written (BPMNLabel).
    private hasExternalLabel(shape: string): boolean {
        return ['Event', 'Gateway', 'DataObject', 'DataSource', 'Group'].indexOf(shape) >= 0;
    }

    // A data object reference names the data object it shows; a new one gets its own data object, which holds the collection flag.
    private writeDataObject(element: XmlElement, node: Node, shape: BpmnShape): void {
        const data: { type?: string; collection?: boolean } = (shape.dataObject || {}) as never;
        if (data.type === 'Input' || data.type === 'Output') { this.add('ApproximatedDataObject', node.id); }
        if (element.hasAttr('dataObjectRef')) { return; }
        const definition: XmlElement = new XmlElement('bpmn:dataObject').attr('id', this.ids.derive(node.id, '_dataObject'))
            .attr('isCollection', data.collection ? true : undefined);
        element.attr('dataObjectRef', definition.attributes[0][1]);
        this.pending.push(definition);
    }

    // A group shows the value of a category value. A new group, or one whose label changed, gets a category of its own.
    private writeGroupCategory(element: XmlElement, node: Node): void {
        const label: string = this.labelOf(node);
        if (element.hasAttr('categoryValueRef') || !label) { return; }
        const category: XmlElement = new XmlElement('bpmn:category').attr('id', this.ids.derive(node.id, '_category'));
        const value: XmlElement = category.add('bpmn:categoryValue').attr('id', this.ids.derive(node.id, '_categoryValue')).attr('value', label);
        element.attr('categoryValueRef', value.attributes[0][1]);
        this.categories.push(category);
    }

    private writeSubProcessChildren(element: XmlElement, node: Node,
                                    sub: { processes?: string[]; events?: object[]; collapsed?: boolean;
                                        type?: string; transaction?: object }): void {
        const children: NodeModel[] = [];
        (sub.processes || []).forEach((childId: string) => {
            const child: NodeModel = this.diagram.getObject(childId) as NodeModel;
            if (child) { children.push(child); }
        });
        const outer: string = this.plane;
        if (sub.collapsed && children.length) { this.plane = node.id; }
        this.writeFlowNodes(element, children);
        this.plane = outer;
        type SubEvent = {
            id: string; event: string; trigger: string; annotations?: { content?: string }[]; visible?: boolean;
            offset?: { x: number; y: number }; width?: number; height?: number;
        };
        // The events the host draws: the visible cancel and failure events of a transaction, or the events of any other sub-process.
        const held: { key: string; slot?: string; ev: SubEvent }[] = [];
        if (sub.type === 'Transaction') {
            const info: { transactionEvents?: { [slot: string]: string } } = (this.bpmnOf(node) || {}) as never;
            const slots: { [slot: string]: SubEvent } = (sub.transaction || {}) as never;
            ['cancel', 'failure'].forEach((slot: string) => {
                const ev: SubEvent = slots[slot as string];
                // Only a slot the import recorded stands for a BPMN event; a visible slot of a transaction built in code is not one.
                const recorded: string = info.transactionEvents && info.transactionEvents[slot as string];
                if (!ev || ev.visible === false || typeof recorded !== 'string' || !recorded) { return; }
                held.push({ key: recorded, slot: slot, ev: ev });
            });
        } else {
            (sub.events || []).forEach((ev: SubEvent, i: number) => { held.push({ key: ev.id || node.id + '_event' + i, ev: ev }); });
        }
        const hostBounds: Bounds = node.wrapper ? node.wrapper.bounds : undefined;
        held.forEach((h: { key: string; slot?: string; ev: SubEvent }) => {
            const ev: SubEvent = h.ev;
            const startOfEventSubProcess: boolean = sub.type === 'Event' && (ev.event === 'Start' || ev.event === 'NonInterruptingStart');
            const boundary: XmlElement = startOfEventSubProcess ?
                new XmlElement('bpmn:startEvent').attr('id', this.ids.get(h.key))
                    .attr('isInterrupting', ev.event === 'NonInterruptingStart' ? false : undefined) :
                new XmlElement('bpmn:boundaryEvent').attr('id', this.ids.get(h.key))
                    .attr('attachedToRef', this.ids.get(node.id)).attr('cancelActivity', ev.event === 'NonInterruptingIntermediate' ? false : undefined);
            const name: string = ev.annotations && ev.annotations.length && ev.annotations[0].content ? this.clean(ev.annotations[0].content, h.key) : '';
            if (name) { boundary.attr('name', name); }
            this.trigger(boundary, ev.trigger, h.key);
            this.restore(boundary, { id: h.key });
            if (startOfEventSubProcess) {
                element.children.push(boundary);
                this.ownerOf[h.key] = element;
                this.poolOf[h.key] = this.currentPool;
            } else {
                this.pending.push(boundary);
                this.boundaryHost[h.key] = node.id;
                if (h.slot) { this.slotEvent[node.id + '|' + h.slot] = h.key; }
            }
            this.elements[h.key] = boundary;
            const evNode: Node = this.diagram.getObject(h.key) as Node;
            if (evNode && evNode.wrapper) {
                this.addShape(h.key, evNode.wrapper.bounds, {}); this.written[h.key] = true;
            } else if (hostBounds && ev.offset) {
                // The host draws the event: its box is the event size around its place on the host.
                const width: number = ev.width || 20;
                const height: number = ev.height || 20;
                this.addShape(h.key, {
                    x: hostBounds.x + hostBounds.width * ev.offset.x - width / 2,
                    y: hostBounds.y + hostBounds.height * ev.offset.y - height / 2, width: width, height: height
                } as Bounds, {});
                this.written[h.key] = true;
            }
        });
    }

    private bpmnOf(holder: { id?: string; addInfo?: Object }): { [key: string]: Object } & { semanticId?: string } {
        const info: { bpmn?: Object } = ((holder && holder.addInfo) || {}) as never;
        if (info.bpmn && typeof info.bpmn === 'object') { return info.bpmn as never; }
        // Parts EJ2 holds inside another model (a boundary event of a sub-process, the connector of a text annotation) keep their
        // import data on that model.
        return holder && typeof holder.id === 'string' && this.partInfo[holder.id] ? this.partInfo[holder.id] as never : undefined;
    }

    // The import data of the parts EJ2 holds inside another model, by the id of the part.
    private collectPartInfo(): void {
        this.partInfo = {};
        (this.diagram.nodes as Node[]).forEach((n: Node) => {
            if (n.shape && n.shape.type === 'SwimLane') {
                // A lane is written with the id pool + lane.
                ((n.shape as SwimLane).lanes || []).forEach((l: { id: string; addInfo?: Object }) => {
                    const held: { bpmn?: Object } = (l.addInfo || {}) as never;
                    if (held.bpmn && typeof held.bpmn === 'object') { this.partInfo[n.id + l.id] = held.bpmn; }
                });
            }
            const info: { subEvents?: { [id: string]: Object }; association?: Object } = this.bpmnOf(n) as never;
            if (!info) { return; }
            if (info.subEvents && typeof info.subEvents === 'object') {
                Object.keys(info.subEvents).forEach((id: string) => { this.partInfo[id as string] = info.subEvents[id as string]; });
            }
            if (info.association && typeof info.association === 'object') { this.partInfo[n.id + '_connector'] = info.association; }
        });
    }

    // The diagram-level import data (`addInfo.bpmn` of the Diagram).
    private documentInfo(): { [key: string]: Object } {
        const held: { bpmn?: { [key: string]: Object } } = (this.diagram.addInfo || {}) as never;
        return held.bpmn && typeof held.bpmn === 'object' ? held.bpmn : {};
    }

    // An id carried from the imported document for an element the Diagram has no model for (a process, a collaboration). It is written
    // when it is valid and free; otherwise the fallback is written.
    private containerId(key: string, carried: Object, fallback: () => string): string {
        if (typeof carried === 'string' && carried) {
            this.ids.carry(key, carried);
            if (this.ids.isCarried(key)) { return this.ids.get(key); }
        }
        return fallback();
    }

    // The private content is versioned. Content of another version, or in a form this module does not know, is ignored.
    private heldOf(value: Object, holder: string): Preserved {
        if (value === undefined || value === null) { return undefined; }
        const held: Preserved = value as Preserved;
        const list: (v: Object) => boolean = (v: Object): boolean => v === undefined || Array.isArray(v);
        if (typeof value !== 'object' || held.v !== 1 || !list(held.a) || !list(held.ra) || !list(held.c)) {
            this.add('PreservedContentIgnored', holder);
            return undefined;
        }
        return held;
    }

    // The id written for an element the preserved content refers to, or undefined when the element no longer exists.
    private resolve(semanticId: string): string {
        const models: string[] = this.semantic[semanticId as string];
        if (!models || !models.length) { return undefined; }
        const kept: string[] = models.filter((m: string) => this.ids.get(m) === semanticId);
        return this.ids.get(kept.length ? kept[0] : models[0]);
    }

    private rootScope(): { [prefix: string]: string } {
        const scope: { [prefix: string]: string } = {};
        Object.keys(FIXED).forEach((ns: string) => { scope[FIXED[ns as string]] = ns; });
        Object.keys(this.declared).forEach((p: string) => { scope[p as string] = this.declared[p as string]; });
        return scope;
    }

    // Picks the prefix for a namespace. A prefix another namespace already uses in scope is replaced by a new one.
    private prefixFor(
        ns: string, preferred: string, scope: { [prefix: string]: string }, decl: [string, string][], holder: string
    ): string {
        if (!ns) { return ''; }
        if (FIXED[ns as string]) { return FIXED[ns as string]; }
        const base: string = preferred || 'ext';
        if (scope[base as string] === ns) { return base; }
        if (scope[base as string] === undefined) { scope[base as string] = ns; decl.push([base, ns]); return base; }
        let i: number = 1;
        while (scope[base + '_' + i] !== undefined && scope[base + '_' + i] !== ns) { i++; }
        const prefix: string = base + '_' + i;
        if (scope[prefix as string] === undefined) { scope[prefix as string] = ns; decl.push([prefix, ns]); }
        if (!this.remapped[holder + '|' + base]) { this.remapped[holder + '|' + base] = true; this.add('PreservedNamespaceRemapped', holder); }
        return prefix;
    }

    private attributeName(a: PAttribute, scope: { [prefix: string]: string }, decl: [string, string][], holder: string): string {
        const name: RegExp = /^[A-Za-z_][\w.-]*$/;
        if (!name.test(a[1]) || (a[3] && !name.test(a[3]))) { this.fail(holder); return undefined; }
        const prefix: string = this.prefixFor(a[0], a[3], scope, decl, holder);
        return prefix ? prefix + ':' + a[1] : a[1];
    }

    // The value of a type attribute is a qualified name; a type of the BPMN schema without a prefix gets the bpmn one.
    // A prefix that was remapped is changed in the value too, so the value still names the same namespace.
    private valueOf(a: PAttribute, origin: { [prefix: string]: string }, scope: { [prefix: string]: string },
                    decl: [string, string][], holder: string): string {
        const isType: boolean = a[0] === XSI && a[1] === 'type';
        if (!isType && (a[0] || QNAME_ATTRIBUTES.indexOf(a[1]) < 0)) { return a[2]; }
        return a[2].split(/(\s+)/).map((token: string) => {
            if (!token || /^\s+$/.test(token)) { return token; }
            const at: number = token.indexOf(':');
            if (at < 0) { return isType && /^t[A-Z]\w*$/.test(token) ? 'bpmn:' + token : token; }
            const ns: string = origin[token.substring(0, at)];
            if (!ns) { return token; }
            const prefix: string = this.prefixFor(ns, token.substring(0, at), scope, decl, holder);
            return (prefix ? prefix + ':' : '') + token.substring(at + 1);
        }).join('');
    }

    // The namespace each prefix had in the imported document.
    private originScope(): { [prefix: string]: string } {
        const held: { bpmn?: { namespaces?: { [prefix: string]: string } } } = (this.diagram.addInfo || {}) as never;
        const origin: { [prefix: string]: string } = {};
        Object.keys(FIXED).forEach((ns: string) => { origin[FIXED[ns as string]] = ns; });
        const namespaces: { [prefix: string]: string } = held.bpmn && held.bpmn.namespaces && typeof held.bpmn.namespaces === 'object' ?
            held.bpmn.namespaces : {};
        Object.keys(namespaces).forEach((p: string) => { if (typeof namespaces[p as string] === 'string') { origin[p as string] = namespaces[p as string]; } });
        return origin;
    }

    // Builds an element from its preserved form. A reference to an element that no longer exists sets `unresolved`.
    private build(n: PNode, holder: string, scope: { [prefix: string]: string }, origin: { [prefix: string]: string }, strip: boolean,
                  lenient: boolean = false): XmlElement {
        if (n.k !== 'e') { return undefined; }
        const name: RegExp = /^[A-Za-z_][\w.-]*$/;
        if (!name.test(n.ln) || (n.p && !name.test(n.p))) { return this.fail(holder); }
        const local: { [prefix: string]: string } = Object.assign({}, scope);
        const here: { [prefix: string]: string } = Object.assign({}, origin);
        if (n.p && n.ns) { here[n.p as string] = n.ns; }
        (n.a || []).concat(n.ra || []).forEach((a: PAttribute) => { if (a[3] && a[0]) { here[a[3] as string] = a[0]; } });
        const decl: [string, string][] = [];
        // An element written with a default namespace takes the prefix the document declared for that namespace, if any.
        const declared: string = !n.p && n.ns ? Object.keys(here).filter((p: string) => p && here[p as string] === n.ns)[0] : undefined;
        const prefix: string = this.prefixFor(n.ns, n.p || declared, local, decl, holder);
        const out: XmlElement = new XmlElement(prefix ? prefix + ':' + n.ln : n.ln);
        let unresolved: boolean = false;
        const attributes: [PAttribute, boolean][] = (n.a || []).map((a: PAttribute): [PAttribute, boolean] => [a, false])
            .concat((n.ra || []).map((a: PAttribute): [PAttribute, boolean] => [a, true]));
        for (let i: number = 0; i < attributes.length; i++) {
            const a: PAttribute = attributes[i as number][0];
            if (strip && !a[0] && a[1] === 'id') { continue; }
            const qualified: string = this.attributeName(a, local, decl, holder);
            if (!qualified || out.hasAttr(qualified)) { continue; }
            if (attributes[i as number][1]) {
                const resolved: string = this.resolve(a[2]);
                if (resolved === undefined) { unresolved = true; } else { out.attr(qualified, resolved); }
            } else {
                out.attr(qualified, this.valueOf(a, here, local, decl, holder));
            }
        }
        decl.forEach((d: [string, string]) => out.attr('xmlns:' + d[0], d[1]));
        (n.c || []).forEach((c: PNode) => {
            if (c.k === 't') { out.children.push(c.v); }
            if (c.k === 'x') {
                const resolved: string = this.resolve(c.id);
                if (resolved === undefined) { unresolved = true; } else { out.children.push(resolved); }
            }
            if (c.k === 'e') {
                const saved: boolean = this.unresolved;
                this.unresolved = false;
                const built: XmlElement = this.build(c, holder, local, here, strip, lenient);
                const bad: boolean = this.unresolved;
                this.unresolved = saved;
                if (bad && lenient) { this.add('PreservedReferenceUnresolved', holder); } else if (bad) { unresolved = true; } else if (built) {
                    out.children.push(built);
                }
            }
        });
        this.unresolved = unresolved;
        return out;
    }

    // The structure Import held for an element is merged into the element written from the model. The model always wins.
    private restore(element: XmlElement, node: { id: string; addInfo?: Object }): void {
        const info: { [key: string]: Object } & { semanticId?: string; elementType?: string } = this.bpmnOf(node) as never;
        // The document wrote an empty name, which the model holds as no label; it is written again while the label stays empty.
        if (info && info.emptyName === true && !element.hasAttr('name')) { element.attr('name', ''); }
        const held: Preserved = info ? this.heldOf(info.preserved, node.id) : undefined;
        if (!held) { return; }
        const sid: string = typeof info.semanticId === 'string' ? info.semanticId : undefined;
        const changed: boolean = typeof info.elementType === 'string' && info.elementType !== element.name.replace('bpmn:', '');
        // A copy of an element holds the same ids as the original, so it keeps only content without ids.
        const copy: boolean = !!sid && this.restored['e|' + sid] === true;
        if (sid) { this.restored['e|' + sid] = true; }
        if (changed) { this.add('PreservedContentTypeChanged', node.id); } else if (copy) { this.add('PreservedContentDiscarded', node.id); }
        const discarded: number = this.merge(element, held, node.id, !changed && !copy, copy);
        if (discarded && !changed && !copy) { this.add('PreservedContentDiscarded', node.id); }
    }

    // Adds the preserved attributes and children the written element does not have yet. Returns how many parts were discarded.
    private merge(element: XmlElement, held: Preserved, holder: string, full: boolean, strip: boolean): number {
        let discarded: number = 0;
        const local: { [prefix: string]: string } = this.rootScope();
        const origin: { [prefix: string]: string } = this.originScope();
        const decl: [string, string][] = [];
        const attributes: [PAttribute, boolean][] = (held.a || []).map((a: PAttribute): [PAttribute, boolean] => [a, false])
            .concat((held.ra || []).map((a: PAttribute): [PAttribute, boolean] => [a, true]));
        attributes.forEach((entry: [PAttribute, boolean]) => {
            const a: PAttribute = entry[0];
            if (!full && !a[0]) { discarded++; return; }
            if (strip && !a[0] && a[1] === 'id') { return; }
            const qualified: string = this.attributeName(a, local, decl, holder);
            if (!qualified || element.hasAttr(qualified)) { return; }
            if (entry[1]) {
                const resolved: string = this.resolve(a[2]);
                if (resolved === undefined) { this.add('PreservedReferenceUnresolved', holder); } else { element.attr(qualified, resolved); }
            } else {
                element.attr(qualified, this.valueOf(a, origin, local, decl, holder));
            }
        });
        decl.forEach((d: [string, string]) => { if (!element.hasAttr('xmlns:' + d[0])) { element.attr('xmlns:' + d[0], d[1]); } });
        (held.c || []).forEach((c: PNode) => {
            if (c.k !== 'e') { return; }
            const model: boolean = c.ns === MODEL;
            const independent: boolean = !model || c.ln === 'documentation' || c.ln === 'extensionElements';
            if (!full && !independent) { discarded++; return; }
            const label: boolean = c.ns === 'http://www.omg.org/spec/BPMN/20100524/DI' && c.ln === 'BPMNLabel';
            const qualified: string = label ? 'bpmndi:BPMNLabel' : (model ? 'bpmn:' : '') + c.ln;
            // The ends of a data association are written from the connector; the held ones only fill what the model does not write.
            if (model && (c.ln === 'sourceRef' || c.ln === 'targetRef') && /^bpmn:data(Input|Output)Association$/.test(element.name) &&
                element.children.some((e: XmlElement | string) => typeof e !== 'string' && e.name === qualified)) {
                return;
            }
            // The details of an event definition, a condition or a loop belong to a part the model must still have. A trigger that
            // names no definition (Multiple, Parallel) takes its held definitions back, and so does a flow that leaves a gateway its condition.
            const open: boolean = (/EventDefinition$/.test(c.ln) && this.openDefinitions.indexOf(element) >= 0) ||
                (c.ln === 'conditionExpression' && this.conditionOpen);
            const counterpart: boolean = label || (model && (/EventDefinition$/.test(c.ln) || c.ln === 'conditionExpression' ||
                c.ln === 'standardLoopCharacteristics' || c.ln === 'multiInstanceLoopCharacteristics'));
            const existing: XmlElement = counterpart ? element.children.filter((e: XmlElement | string) =>
                typeof e !== 'string' && e.name === qualified)[0] as XmlElement : undefined;
            if (counterpart && !existing && !open && !label) { discarded++; return; }
            this.unresolved = false;
            const built: XmlElement = this.build(c, holder, local, origin, strip);
            if (this.unresolved) {
                this.unresolved = false;
                this.add('PreservedReferenceUnresolved', holder);
            } else if (built) {
                // A held condition replaces the one the model wrote only because the schema needs one.
                const replaced: boolean = !!existing && this.replacePlaceholder(element, existing, built);
                if (existing && !replaced) { this.mergeElements(existing, built); } else if (!existing) { element.children.push(built); }
            }
        });
        this.touched.push(element);
        return discarded;
    }

    private mergeElements(target: XmlElement, source: XmlElement): void {
        source.attributes.forEach((a: [string, string]) => { if (!target.hasAttr(a[0])) { target.attributes.push(a); } });
        if (!target.children.length) { target.children = source.children; return; }
        const isText: (c: XmlElement | string) => boolean = (c: XmlElement | string): boolean => typeof c === 'string' && /\S/.test(c);
        if (source.children.some(isText) && !target.children.some(isText)) {
            // Text and mixed content keep their order; the elements the model wrote take the place of the preserved ones with the same name.
            const used: XmlElement[] = [];
            const merged: (XmlElement | string)[] = source.children.map((c: XmlElement | string) => {
                if (typeof c === 'string') { return c; }
                const match: XmlElement = target.children.filter((t: XmlElement | string) =>
                    typeof t !== 'string' && t.name === c.name && used.indexOf(t) < 0)[0] as XmlElement;
                if (!match) { return c; }
                used.push(match);
                this.mergeElements(match, c);
                return match;
            });
            target.children.forEach((t: XmlElement | string) => { if (typeof t !== 'string' && used.indexOf(t) < 0) { merged.push(t); } });
            target.children = merged;
            return;
        }
        source.children.forEach((c: XmlElement | string) => {
            if (typeof c === 'string') { return; }
            const match: XmlElement = target.children.filter((t: XmlElement | string) => typeof t !== 'string' && t.name === c.name)[0] as XmlElement;
            if (match && this.replacePlaceholder(target, match, c)) { return; }
            if (match) { this.mergeElements(match, c); } else { target.children.push(c); }
        });
    }

    // A condition the model wrote only because the schema needs one gives way to the condition the document held.
    private replacePlaceholder(parent: XmlElement, written: XmlElement, held: XmlElement): boolean {
        const entry: { element: XmlElement; holder: string } =
            this.placeholders.filter((p: { element: XmlElement }) => p.element === written)[0];
        if (!entry) { return false; }
        parent.children[parent.children.indexOf(written)] = held;
        this.placeholders.splice(this.placeholders.indexOf(entry), 1);
        if (entry.holder !== undefined) {
            this.diagnostics = this.diagnostics.filter((d: BpmnExportDiagnostic) =>
                !(d.code === 'ConditionBodyMissing' && d.elementId === entry.holder));
        }
        return true;
    }

    // Children return to the order the schema requires. Children without a rank keep their order after the ranked ones before them.
    private reorder(element: XmlElement): void {
        const ranked: { c: XmlElement | string; i: number; r: number }[] = element.children.map((c: XmlElement | string, i: number) => ({
            c: c, i: i, r: typeof c !== 'string' && RANK[c.name as string] !== undefined ? RANK[c.name as string] : 50
        }));
        ranked.sort((x: { i: number; r: number }, y: { i: number; r: number }) => x.r - y.r || x.i - y.i);
        element.children = ranked.map((e: { c: XmlElement | string }) => e.c);
    }

    private collectIds(element: XmlElement, used: { [id: string]: boolean }): void {
        element.attributes.forEach((a: [string, string]) => { if (a[0] === 'id') { used[a[1] as string] = true; } });
        element.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string') { this.collectIds(c, used); } });
    }

    // The attributes and children of a process the model cannot hold, found through the process its members came from.
    private processEntry(members: NodeModel[]): { [key: string]: Object } {
        const diagram: { bpmn?: { preserved?: { processes?: { [id: string]: Object } } } } = (this.diagram.addInfo || {}) as never;
        const processes: { [id: string]: Object } = diagram.bpmn && diagram.bpmn.preserved && typeof diagram.bpmn.preserved === 'object' ?
            diagram.bpmn.preserved.processes : undefined;
        const carried: string[] = members.map((m: NodeModel) => this.bpmnOf(m) as { processId?: string })
            .filter((b: { processId?: string }) => !!b && !!b.processId).map((b: { processId?: string }) => b.processId);
        return processes && carried.length ? processes[carried[0]] as never : undefined;
    }

    // A process the document wrote without isExecutable is written without it again; a new process is executable.
    private executable(members: NodeModel[]): boolean {
        const entry: { [key: string]: Object } = this.processEntry(members);
        if (entry && typeof entry.isExecutable === 'boolean') { return entry.isExecutable as boolean; }
        const imported: boolean = members.some((m: NodeModel) => {
            const info: { processId?: string } = this.bpmnOf(m) as never;
            return !!info && typeof info.processId === 'string';
        });
        return imported ? undefined : true;
    }

    private restoreProcess(process: XmlElement, members: NodeModel[]): void {
        const entry: { [key: string]: Object } = this.processEntry(members);
        const id: string = process.attributes.filter((a: [string, string]) => a[0] === 'id')[0][1];
        const held: Preserved = entry ? this.heldOf(Object.assign({ v: 1 }, entry), id) : undefined;
        if (held) { this.merge(process, held, id, true, false); }
    }

    private preservedDocument(): { [key: string]: Object } {
        const diagram: { bpmn?: { preserved?: Object } } = (this.diagram.addInfo || {}) as never;
        const value: { [key: string]: Object } = diagram.bpmn && diagram.bpmn.preserved as never;
        if (!value) { return undefined; }
        if (typeof value !== 'object' || value.v !== 1) { this.add('PreservedContentIgnored'); return undefined; }
        return value;
    }

    // The root attributes, the collaboration content and the definitions-level elements that Import held.
    private restoreDocument(root: XmlElement, collaboration: XmlElement): void {
        const document: { [key: string]: Object } = this.preservedDocument();
        if (!document) { return; }
        const definitions: Preserved = this.heldOf(document.definitions, 'definitions');
        if (definitions) { this.merge(root, { v: 1, a: definitions.a }, 'definitions', true, false); }
        const extra: Preserved = this.heldOf(document.collaboration, 'collaboration');
        if (extra && collaboration) {
            this.merge(collaboration, extra, 'collaboration', true, false);
        } else if (extra) {
            this.add('PreservedContentDiscarded', 'collaboration');
        }
        const globals: PNode[] = Array.isArray(document.globals) ? document.globals as never : [];
        const used: { [id: string]: boolean } = {};
        this.collectIds(root, used);
        const heads: XmlElement[] = [];
        const bodies: XmlElement[] = [];
        // Ids written from held root elements; only a clash between two of these comes from the document itself.
        const fromGlobals: { [id: string]: boolean } = {};
        const scope: { [prefix: string]: string } = this.rootScope();
        globals.forEach((g: PNode) => {
            if (g.k !== 'e') { return; }
            const idAttr: PAttribute = (g.a || []).filter((a: PAttribute) => !a[0] && a[1] === 'id')[0];
            this.unresolved = false;
            const built: XmlElement = this.build(g, idAttr ? idAttr[2] : 'definitions', scope, this.originScope(), false);
            if (this.unresolved) { this.unresolved = false; this.add('PreservedReferenceUnresolved', idAttr ? idAttr[2] : 'definitions'); return; }
            if (!built) { return; }
            if (idAttr && used[idAttr[2]] && !fromGlobals[idAttr[2]]) { this.add('PreservedContentDiscarded', idAttr[2]); return; }
            if (idAttr && used[idAttr[2]]) {
                // The document gave two of its root elements the same id. The later one keeps its content under a new id, unless an
                // element inside it also clashes, which would make the document invalid.
                const inner: { [id: string]: boolean } = {};
                built.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string') { this.collectIds(c, inner); } });
                if (Object.keys(inner).some((id: string) => used[id as string])) {
                    this.add('PreservedContentDiscarded', idAttr[2]);
                    return;
                }
                let i: number = 1;
                while (used[idAttr[2] + '_' + i]) { i++; }
                built.attributes.forEach((a: [string, string]) => { if (a[0] === 'id') { a[1] = idAttr[2] + '_' + i; } });
                this.add('CarriedIdNotKept', idAttr[2]);
            }
            this.collectIds(built, used);
            this.collectIds(built, fromGlobals);
            if (g.ns === MODEL && g.ln === 'relationship') { this.tail.push(built); return; }
            (g.ns === MODEL && HEAD.indexOf(g.ln) >= 0 ? heads : bodies).push(built);
        });
        const at: number = this.messages.length + this.categories.length;
        root.children = (heads as (XmlElement | string)[]).concat(root.children.slice(0, at), bodies, root.children.slice(at));
    }

    // The diagrams that were not selected, the label styles and the interchange of elements the Diagram does not draw.
    private restoreDiagrams(root: XmlElement, diagram: XmlElement, plane: XmlElement): void {
        const document: { [key: string]: Object } = this.preservedDocument();
        if (!document) { return; }
        const used: { [id: string]: boolean } = {};
        this.collectIds(root, used);
        const scope: { [prefix: string]: string } = this.rootScope();
        const list: (v: Object) => PNode[] = (v: Object): PNode[] => Array.isArray(v) ? v as never : [];
        const make: (n: PNode, holder: string) => XmlElement = (n: PNode, holder: string): XmlElement => {
            this.unresolved = false;
            const built: XmlElement = this.build(n, holder, scope, this.originScope(), false, true);
            const bad: boolean = this.unresolved;
            this.unresolved = false;
            if (bad) { this.add('PreservedReferenceUnresolved', holder); return undefined; }
            return built;
        };
        const unique: (e: XmlElement) => void = (e: XmlElement): void => {
            e.attributes.forEach((a: [string, string]) => {
                if (a[0] === 'id') {
                    let id: string = a[1];
                    let i: number = 0;
                    while (used[id as string]) { i++; id = a[1] + '_' + i; }
                    a[1] = id;
                    used[id as string] = true;
                }
            });
            e.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string') { unique(c); } });
        };
        list(document.labelStyles).forEach((n: PNode) => {
            const built: XmlElement = make(n, 'labelStyle');
            if (built) { unique(built); diagram.children.push(built); }
        });
        list(document.undrawnDi).forEach((n: PNode) => {
            const built: XmlElement = make(n, 'undrawnDi');
            const target: [string, string] = built ? built.attributes.filter((a: [string, string]) => a[0] === 'bpmnElement')[0] : undefined;
            // The reference may carry a namespace prefix (`bpmn2:Lane_1`); the id is the part after it.
            const targetId: string = target ? target[1].substring(target[1].indexOf(':') + 1) : undefined;
            if (built && target && !used[target[1]] && !used[targetId as string]) {
                this.add('PreservedContentDiscarded', target[1]);
                return;
            }
            if (built) { unique(built); plane.children.push(built); }
        });
        // Records the document had for elements it did not have are written back as they were.
        list(document.danglingDi).forEach((n: PNode) => {
            const built: XmlElement = make(n, 'danglingDi');
            if (built) { unique(built); plane.children.push(built); }
        });
        // The pages the export writes for collapsed sub-processes. A held diagram of the same element would show it twice; another view
        // of the main element (a document can have several diagrams of one collaboration) is kept.
        const pages: string[] = [];
        root.children.forEach((c: XmlElement | string) => {
            if (typeof c !== 'string' && c.name === 'bpmndi:BPMNDiagram' && c !== diagram) {
                (c.children[0] as XmlElement).attributes.forEach((a: [string, string]) => { if (a[0] === 'bpmnElement') { pages.push(a[1]); } });
            }
        });
        list(document.diagrams).forEach((n: PNode) => {
            const built: XmlElement = make(n, 'diagram');
            const page: XmlElement = built ? built.children.filter((c: XmlElement | string) =>
                typeof c !== 'string' && c.name === 'bpmndi:BPMNPlane')[0] as XmlElement : undefined;
            if (!page) { if (built) { this.add('PreservedContentDiscarded', 'diagram'); } return; }
            const target: [string, string] = page.attributes.filter((a: [string, string]) => a[0] === 'bpmnElement')[0];
            if (!target || pages.indexOf(target[1]) >= 0) { this.add('PreservedContentDiscarded', 'diagram'); return; }
            pages.push(target[1]);
            unique(built);
            root.children.push(built);
        });
    }

    // The interchange attributes and children Import held for a shape or an edge; bounds, waypoints and colours come from the model.
    private restoreDi(record: XmlElement, node: { id: string; addInfo?: Object }): void {
        const info: { [key: string]: Object } & { semanticId?: string } = this.bpmnOf(node) as never;
        const held: Preserved = info ? this.heldOf(info.di, node.id) : undefined;
        if (!held) { return; }
        const sid: string = typeof info.semanticId === 'string' ? info.semanticId : undefined;
        if (sid) {
            if (this.restored['d|' + sid]) { return; }
            this.restored['d|' + sid] = true;
        }
        this.merge(record, held, node.id, true, false);
    }

    private keepOrder(record: XmlElement, id: string): void {
        const holder: { id: string; addInfo?: Object } = (this.diagram.getObject(id) || { id: id }) as { id: string; addInfo?: Object };
        const info: { diIndex?: number } = this.bpmnOf(holder) as never;
        if (info && typeof info.diIndex === 'number') { this.recordOrder.set(record, info.diIndex); }
    }

    // The id of the DI record of an element: the one its document gave, none when the document gave none, or a new one.
    private recordId(id: string): string {
        const carried: string = this.diId(id);
        return carried === '' ? undefined : this.ids.derive(id, '_di', carried);
    }

    private diId(id: string): string {
        const info: { diId?: string } =
            this.bpmnOf((this.diagram.getObject(id) || { id: id }) as { id: string; addInfo?: Object }) as never;
        return info ? info.diId : undefined;
    }

    // The target namespace of the imported document is written again; a new diagram gets the default one.
    private targetNamespace(): string {
        const carried: { bpmn?: { targetNamespace?: string } } = (this.diagram.addInfo || {}) as never;
        const value: string = carried.bpmn ? carried.bpmn.targetNamespace : undefined;
        return typeof value === 'string' && value ? value : 'http://bpmn.io/schema/bpmn';
    }

    private fail(holder: string): XmlElement {
        if (!this.malformed) { this.malformed = true; this.add('PreservedContentMalformed', holder); }
        return undefined;
    }

    private xmlName(key: string, fallback: string): string {
        const row: BpmnExportRow = findBpmnExportRow(key);
        return row && row.xml ? row.xml : fallback;
    }

    private eventElement(id: string, type: string, trigger: string): XmlElement {
        const element: XmlElement = new XmlElement('bpmn:' + (this.xmlName('event:' + type, 'intermediateCatchEvent'))).attr('id', id);
        if (type === 'NonInterruptingStart') { element.attr('isInterrupting', false); }
        if (trigger === 'Parallel') { element.attr('parallelMultiple', true); }
        return element;
    }

    // A boundary event is attached by the logical attachment Import recorded, never by where it is drawn (BPMNEXP-029).
    private attach(element: XmlElement, node: Node, event: string): void {
        const info: { bpmn?: { attachedToRef?: string } } = (node.addInfo || {}) as never;
        const ref: string = info.bpmn ? info.bpmn.attachedToRef : undefined;
        if (!ref) { return; }
        const host: Node = (this.diagram.nodes as Node[]).filter((n: Node) => {
            const held: { bpmn?: { semanticId?: string } } = (n.addInfo || {}) as never;
            return held.bpmn && held.bpmn.semanticId === ref;
        })[0];
        if (!host || (host.shape as BpmnShape).shape !== 'Activity') {
            this.add('BoundaryEventUnattached', node.id);
            return;
        }
        element.name = 'bpmn:boundaryEvent';
        element.attr('attachedToRef', this.ids.get(host.id));
        if (event === 'NonInterruptingIntermediate' || event === 'NonInterruptingStart') { element.attr('cancelActivity', false); }
    }

    private trigger(element: XmlElement, trigger: string, id: string): void {
        if (trigger === 'Multiple' || trigger === 'Parallel') { this.openDefinitions.push(element); }
        const definition: string = this.xmlName('trigger:' + trigger, undefined);
        if (definition) {
            const added: XmlElement = element.add('bpmn:' + definition);
            if (trigger === 'Link') {
                // The schema requires a name on a link definition. A name the document held is written back (it pairs a throw with a
                // catch); otherwise the element id is used once the held content is merged.
                this.unnamedLinks.push({ element: added, id: id });
            }
            if (trigger === 'Conditional') {
                // The schema requires a condition. EJ2 holds no condition text, so an empty one is written.
                this.placeholders.push({ element: added.add('bpmn:condition').attr('xsi:type', 'bpmn:tFormalExpression'), holder: id });
                this.add('ConditionBodyMissing', id);
            }
        }
    }

    private loop(element: XmlElement, loop: string): void {
        if (loop === 'Standard') {
            element.add('bpmn:standardLoopCharacteristics');
        } else if (loop === 'ParallelMultiInstance' || loop === 'SequenceMultiInstance') {
            element.add('bpmn:multiInstanceLoopCharacteristics').attr('isSequential', loop === 'SequenceMultiInstance' ? true : undefined);
        }
    }

    private labelOf(node: NodeModel): string {
        return node.annotations && node.annotations.length && node.annotations[0].content ?
            this.clean(node.annotations[0].content, node.id) : '';
    }

    // Removes characters XML 1.0 does not allow, with one Warning per element (BPMNEXP-037).
    private clean(text: string, id: string): string {
        let cleaned: string = '';
        for (let i: number = 0; i < text.length; i++) {
            const code: number = text.charCodeAt(i);
            const allowed: boolean = code === 9 || code === 10 || code === 13 || (code >= 32 && code < 0xFFFE);
            if (allowed) { cleaned += text.charAt(i); }
        }
        if (cleaned !== text && !this.cleaned[id as string]) { this.cleaned[id as string] = true; this.add('InvalidXmlCharacter', id); }
        return cleaned;
    }

    private writeLabel(element: XmlElement, node: NodeModel): void {
        const label: string = this.labelOf(node);
        if (label) { element.attr('name', label); }
    }

    // Sequence flows are listed first among the children: no documentation or extension content is written yet (XSD order, BPMNEXP-011).
    private writeFlowLists(processes: XmlElement[] = []): void {
        // Sequence flows written from held content (a flow the document did not draw) are listed on the elements they join too.
        const nodeOf: { [written: string]: string } = {};
        Object.keys(this.elements).forEach((id: string) => { nodeOf[this.ids.get(id)] = id; });
        const attr: (e: XmlElement, name: string) => string = (e: XmlElement, name: string): string => {
            const found: [string, string] = e.attributes.filter((a: [string, string]) => a[0] === name)[0];
            return found ? found[1] : undefined;
        };
        const visit: (e: XmlElement) => void = (e: XmlElement): void => {
            if (e.name === 'bpmn:sequenceFlow') {
                const id: string = attr(e, 'id');
                const from: string = nodeOf[attr(e, 'sourceRef')];
                const to: string = nodeOf[attr(e, 'targetRef')];
                if (id && from && (this.outgoing[from as string] || []).indexOf(id) < 0) {
                    (this.outgoing[from as string] = this.outgoing[from as string] || []).push(id);
                }
                if (id && to && (this.incoming[to as string] || []).indexOf(id) < 0) {
                    (this.incoming[to as string] = this.incoming[to as string] || []).push(id);
                }
            }
            e.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string') { visit(c); } });
        };
        processes.forEach(visit);
        Object.keys(this.elements).forEach((id: string) => {
            const element: XmlElement = this.elements[id as string];
            const lists: XmlElement[] = [];
            (this.incoming[id as string] || []).forEach((f: string) => lists.push(new XmlElement('bpmn:incoming').text(f)));
            (this.outgoing[id as string] || []).forEach((f: string) => lists.push(new XmlElement('bpmn:outgoing').text(f)));
            element.children.unshift(...lists);
        });
    }

    private writeConnectors(collaboration: XmlElement, processes: XmlElement[]): void {
        const connectors: Connector[] = this.diagram.connectors as Connector[];
        connectors.forEach((c: Connector) => {
            const annotationConnector: boolean = !!(c as { isBpmnAnnotationConnector?: boolean }).isBpmnAnnotationConnector;
            if (!c.sourceID && annotationConnector) {
                // The connector EJ2 draws for an annotation with no target node has nothing to associate.
                return;
            }
            const info: {
                sourceRef?: string; targetRef?: string; reversed?: boolean; associationDirection?: string; elementType?: string
            } =
                (this.bpmnOf(c) || {}) as never;
            // A flow drawn on a sub-process for one of its boundary events joins that event (the import recorded which one).
            let sourceId: string = this.endOf(c.sourceID, info.sourceRef, c.sourcePortID);
            let targetId: string = this.endOf(c.targetID, info.targetRef);
            if (annotationConnector && info.reversed) { const t: string = sourceId; sourceId = targetId; targetId = t; }
            if (!sourceId || !targetId || !this.written[sourceId as string] || !this.written[targetId as string]) {
                this.add('ConnectorNotExported', c.id);
                return;
            }
            const shape: { type?: string; flow?: string; sequence?: string; message?: string; association?: string } =
                c.shape as object;
            const flow: string = shape.type === 'Bpmn' ? shape.flow : 'Sequence';
            const id: string = this.ids.get(c.id);
            const ownerOf: (n: string) => XmlElement = (n: string): XmlElement =>
                this.ownerOf[n as string] || (this.boundaryHost[n as string] ? this.ownerOf[this.boundaryHost[n as string]] : undefined);
            let element: XmlElement;
            let target: XmlElement;
            if (flow === 'Message') {
                element = new XmlElement('bpmn:messageFlow');
                target = collaboration;
                if (!target) {
                    this.add('MessageFlowWithoutPools', c.id);
                    return;
                }
                if (this.poolOf[sourceId as string] !== undefined && this.poolOf[sourceId as string] === this.poolOf[targetId as string]) {
                    this.add('MessageFlowInsidePool', c.id);
                    return;
                }
            } else if (flow === 'Association' && !annotationConnector && info.elementType !== 'association' &&
                this.isDataAssociation(sourceId, targetId)) {
                // A plain association the document drew between an activity and data stays one; a new one is a data association.
                this.writeDataAssociation(c, sourceId, targetId, id);
                return;
            } else if (flow === 'Association') {
                element = new XmlElement('bpmn:association');
                const direction: string = shape.association === 'Directional' ? 'One' : shape.association === 'BiDirectional' ? 'Both' :
                    annotationConnector && (info.associationDirection === 'One' || info.associationDirection === 'Both') ? info.associationDirection :
                        info.associationDirection === 'None' ? 'None' : undefined;
                if (direction) { element.attr('associationDirection', direction); }
                const a: XmlElement = ownerOf(sourceId);
                const b: XmlElement = ownerOf(targetId);
                // An end in the collaboration (an annotation outside the pools), or ends in two pools, put the association in the collaboration.
                target = a === collaboration || b === collaboration || (collaboration && a && b && a !== b)
                    ? collaboration : a || b || processes[0];
                if (a && b && a !== b && target !== collaboration) {
                    this.add('ConnectorCrossesContainers', c.id);
                    return;
                }
            } else {
                element = new XmlElement('bpmn:sequenceFlow');
                const from: XmlElement = ownerOf(sourceId);
                const to: XmlElement = ownerOf(targetId);
                target = from || to || processes[0];
                if (from && to && from !== to) {
                    // A flow of an imported document that already joined two containers goes back to the process it was in.
                    const held: XmlElement = typeof (info as { processId?: string }).processId === 'string' ?
                        processes.filter((p: XmlElement) => p.attributes.some((a: [string, string]) =>
                            a[0] === 'id' && a[1] === (info as { processId?: string }).processId))[0] : undefined;
                    if (!held) {
                        this.add('ConnectorCrossesContainers', c.id);
                        return;
                    }
                    target = held;
                }
            }
            element.attr('id', id).attr('sourceRef', this.ids.get(sourceId)).attr('targetRef', this.ids.get(targetId));
            if ((flow === 'Sequence' || flow === 'Message') && c.annotations && c.annotations.length && c.annotations[0].content) {
                element.attr('name', this.clean(c.annotations[0].content, c.id));
            }
            if (flow === 'Sequence' && shape.sequence === 'Default') {
                const source: XmlElement = this.elements[sourceId as string];
                const holders: string[] = ['bpmn:exclusiveGateway', 'bpmn:inclusiveGateway', 'bpmn:complexGateway', 'bpmn:task', 'bpmn:userTask',
                    'bpmn:manualTask', 'bpmn:serviceTask', 'bpmn:businessRuleTask', 'bpmn:scriptTask', 'bpmn:sendTask', 'bpmn:receiveTask',
                    'bpmn:callActivity', 'bpmn:subProcess', 'bpmn:transaction', 'bpmn:adHocSubProcess'];
                if (source && holders.indexOf(source.name) > -1 && !source.hasAttr('default')) { source.attr('default', id); } else {
                    this.add('DefaultFlowNotWritten', c.id);
                }
            }
            if (flow === 'Sequence' && shape.sequence === 'Conditional') {
                const placeholder: XmlElement = element.add('bpmn:conditionExpression').attr('xsi:type', 'bpmn:tFormalExpression');
                this.placeholders.push({ element: placeholder, holder: undefined });
            }
            // A condition on a flow that leaves a gateway is not drawn by EJ2 (the flow is Normal), so the held condition is written back.
            const source: XmlElement = this.elements[sourceId as string];
            // That includes the default flow, which some tools also give a condition.
            this.conditionOpen = flow === 'Sequence' && !!source && /Gateway$/.test(source.name);
            this.restore(element, c);
            this.conditionOpen = false;
            target.children.push(element);
            if (element.name === 'bpmn:sequenceFlow') {
                (this.outgoing[sourceId as string] = this.outgoing[sourceId as string] || []).push(id);
                (this.incoming[targetId as string] = this.incoming[targetId as string] || []).push(id);
            }
            this.edgeTarget[c.id] = targetId;
            this.addEdge(c, sourceId);
        });
    }

    // The diagram element a connector end stands for: the recorded boundary event when the end is drawn on its sub-process host.
    private endOf(drawnId: string, recorded: string, port?: string): string {
        if (typeof recorded === 'string' && this.semantic[recorded as string]) {
            const part: string = this.semantic[recorded as string].filter((m: string) => this.boundaryHost[m as string] === drawnId)[0];
            if (part) { return part; }
        }
        // A flow that starts on the cancel or failure event of a transaction starts on the event written for it.
        return port && this.slotEvent[drawnId + '|' + port] ? this.slotEvent[drawnId + '|' + port] : drawnId;
    }

    // An association between an activity and a data object or data store is a data association (input or output).
    private isDataAssociation(sourceId: string, targetId: string): boolean {
        const kind: (id: string) => string = (id: string): string => {
            const node: Node = this.diagram.getObject(id) as Node;
            const bpmn: BpmnShape = node && node.shape && node.shape.type === 'Bpmn' ? node.shape as BpmnShape : undefined;
            return bpmn ? (bpmn.shape === 'DataObject' || bpmn.shape === 'DataSource' ? 'data' : bpmn.shape === 'Activity' ? 'activity' : '') : '';
        };
        const a: string = kind(sourceId);
        const b: string = kind(targetId);
        return (a === 'data' && b === 'activity') || (a === 'activity' && b === 'data');
    }

    // A data input association belongs to the activity it feeds and a data output association to the activity that produces the data.
    // The input side needs a target inside the activity; the one the document held is kept, otherwise a placeholder property is written,
    // as bpmn.io does.
    private writeDataAssociation(c: Connector, sourceId: string, targetId: string, id: string): void {
        const node: Node = this.diagram.getObject(sourceId) as Node;
        const input: boolean = (node.shape as BpmnShape).shape !== 'Activity';
        const activity: XmlElement = this.elements[(input ? targetId : sourceId) as string];
        if (!activity) { this.add('ConnectorNotExported', c.id); return; }
        const element: XmlElement = new XmlElement(input ? 'bpmn:dataInputAssociation' : 'bpmn:dataOutputAssociation').attr('id', id);
        if (input) {
            element.add('bpmn:sourceRef', this.ids.get(sourceId));
        } else {
            element.add('bpmn:targetRef', this.ids.get(targetId));
        }
        this.restore(element, c);
        if (input && !element.children.some((e: XmlElement | string) => typeof e !== 'string' && e.name === 'bpmn:targetRef')) {
            const property: XmlElement = new XmlElement('bpmn:property').attr('id', this.ids.derive(c.id, '_target'))
                .attr('name', '__targetRef_placeholder');
            activity.children.push(property);
            element.add('bpmn:targetRef', property.attributes[0][1]);
        }
        activity.children.push(element);
        if (this.touched.indexOf(activity) < 0) { this.touched.push(activity); }
        this.edgeTarget[c.id] = targetId;
        this.addEdge(c, sourceId);
    }

    // Explicit colours and the interchange attributes Import held for the shape (BPMNEXP-041, 040).
    private decorate(shape: XmlElement, id: string, laneFill?: string): void {
        const node: Node = this.diagram.getObject(id) as Node;
        if (!node) {
            // A lane or a boundary event of a sub-process has no node of its own; its held interchange content is still written.
            this.restoreDi(shape, { id: id });
            // The fill of a lane body; the shipped lane colour is not written.
            if (laneFill) { this.putColour(shape, laneFill, '#f9f9f9', 'bioc:fill', 'color:background-color', id); }
            return;
        }
        this.restoreDi(shape, node);
        if (!node.style) { return; }
        const put: (value: string, def: string, a: string, b: string) => void =
            (value: string, def: string, a: string, b: string): void => { this.putColour(shape, value, def, a, b, id); };
        put(node.style.fill, 'white', 'bioc:fill', 'color:background-color');
        put(node.style.strokeColor, 'black', 'bioc:stroke', 'color:border-color');
    }

    // Writes a colour the model holds. It replaces a preserved colour of the same name, so no attribute is written twice.
    private putColour(shape: XmlElement, value: string, def: string, a: string, b: string, id: string): void {
        if (!value || value.toLowerCase() === def || value === 'transparent') { return; }
        if (!/^(#([0-9a-f]{3}|[0-9a-f]{6})|[a-z]+)$/i.test(value)) { this.add('ColourNotWritten', id); return; }
        shape.removeAttr(a).removeAttr(b).attr(a, value).attr(b, value);
        this.colours = true;
    }

    // The schema order of the children of a collaboration. Held participants come back after the message flows the model wrote.
    private orderCollaboration(collaboration: XmlElement): void {
        const order: string[] = ['documentation', 'extensionElements', 'participant', 'messageFlow', 'textAnnotation', 'group',
            'association', 'conversation', 'subConversation', 'callConversation', 'conversationAssociation', 'participantAssociation',
            'messageFlowAssociation', 'correlationKey', 'choreographyRef', 'conversationLink'];
        const rank: (c: XmlElement | string) => number = (c: XmlElement | string): number => {
            if (typeof c === 'string' || c.name.indexOf('bpmn:') !== 0) { return order.length; }
            const at: number = order.indexOf(c.name.substring(5));
            return at < 0 ? order.length : at;
        };
        collaboration.children = collaboration.children.map((c: XmlElement | string, i: number) => ({ c: c, i: i }))
            .sort((x: { c: XmlElement | string; i: number }, y: { c: XmlElement | string; i: number }) =>
                rank(x.c) - rank(y.c) || x.i - y.i)
            .map((x: { c: XmlElement | string }) => x.c);
    }

    // Interchange elements keep the schema order of their children (an extension first, then the bounds or waypoints, then the label),
    // whatever order the model and the held content added them in.
    private orderDi(element: XmlElement): void {
        element.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string') { this.orderDi(c); } });
        if (element.name.indexOf('bpmndi:') === 0) { this.reorder(element); }
    }

    // The schema lists the flow elements of a container before its artifacts, so the artifacts move to the end (BPMNEXP-010).
    private orderArtifacts(element: XmlElement): void {
        const artifacts: string[] = ['bpmn:textAnnotation', 'bpmn:group', 'bpmn:association'];
        const containers: string[] = ['bpmn:process', 'bpmn:subProcess', 'bpmn:transaction', 'bpmn:adHocSubProcess'];
        element.children.forEach((c: XmlElement | string) => { if (typeof c !== 'string') { this.orderArtifacts(c); } });
        if (containers.indexOf(element.name) < 0) { return; }
        const isArtifact: (c: XmlElement | string) => boolean = (c: XmlElement | string): boolean =>
            typeof c !== 'string' && artifacts.indexOf(c.name) >= 0;
        element.children = element.children.filter((c: XmlElement | string) => !isArtifact(c))
            .concat(element.children.filter((c: XmlElement | string) => isArtifact(c)));
    }

    // The wrapper bounds include the rotation; the DI bounds are the unrotated ones (BPMNEXP-024).
    private unrotated(node: Node): Bounds {
        const w: number = node.wrapper.actualSize.width;
        const h: number = node.wrapper.actualSize.height;
        // The wrapper holds the drawn position; the offset properties of a sub-process child are not kept up to date by EJ2.
        const cx: number = typeof node.wrapper.offsetX === 'number' ? node.wrapper.offsetX : node.offsetX;
        const cy: number = typeof node.wrapper.offsetY === 'number' ? node.wrapper.offsetY : node.offsetY;
        return { x: cx - w * node.pivot.x, y: cy - h * node.pivot.y, width: w, height: h };
    }

    private addShape(id: string, b: Bounds,
                     extra: { isHorizontal?: boolean; isExpanded?: boolean; isMarkerVisible?: boolean; laneFill?: string },
                     labelled?: Node): void {
        const shape: XmlElement = new XmlElement('bpmndi:BPMNShape').attr('id', this.recordId(id)).attr('bpmnElement', this.ids.get(id))
            .attr('isHorizontal', extra.isHorizontal).attr('isExpanded', extra.isExpanded);
        this.decorate(shape, id, extra.laneFill);
        // The marker of an exclusive gateway is drawn by EJ2; a value the document held is kept.
        if (extra.isMarkerVisible && !shape.hasAttr('isMarkerVisible')) { shape.attr('isMarkerVisible', true); }
        this.coloursLast(shape);
        this.writtenBounds[id as string] = b;
        const geometry: { bounds?: number[]; drawn?: number[]; label?: number[]; text?: string } = this.geometryOf(id);
        // An element still where the import drew it is written with the box of its document. EJ2 may have moved it a little to keep it
        // inside its lane, or measured it differently; neither is a change made by the user.
        const unchanged: boolean = !this.recording && !!geometry && !!geometry.bounds &&
            this.sameBox(b, geometry.drawn || geometry.bounds);
        this.unchanged[id as string] = unchanged;
        const box: Bounds = unchanged
            ? { x: geometry.bounds[0], y: geometry.bounds[1], width: geometry.bounds[2], height: geometry.bounds[3] } : b;
        shape.add('dc:Bounds').attr('x', this.num(box.x)).attr('y', this.num(box.y)).attr('width', this.num(box.width))
            .attr('height', this.num(box.height));
        if (unchanged && geometry.label && this.sameText(id, geometry.text)) {
            // The element is where the document put it, so its label box is written as the document had it.
            this.putLabel(shape, geometry.label);
        } else if (unchanged && !geometry.label && this.sameLabel(id, geometry.text) && !this.movedLabels[id as string]) {
            // The document gave no label box and nothing changed: none is written, so the reading tool lays the label out as before.
        } else if (labelled) {
            this.writeLabelBounds(shape, labelled);
        }
        this.planeOf[id as string] = this.plane;
        shape.owner = this.plane;
        this.keepOrder(shape, id);
        this.shapes.push(shape);
    }

    private addEdge(c: Connector, source?: string): void {
        const edge: XmlElement = new XmlElement('bpmndi:BPMNEdge').attr('id', this.recordId(c.id)).attr('bpmnElement', this.ids.get(c.id));
        this.restoreDi(edge, c);
        // The message marker of a message flow lives on its DI edge; the current shape.message decides, not a held value.
        const flowShape: { type?: string; flow?: string; message?: string } = c.shape as object;
        edge.removeAttr('messageVisibleKind');
        if (flowShape.type === 'Bpmn' && flowShape.flow === 'Message') {
            if (flowShape.message === 'InitiatingMessage') {
                edge.attr('messageVisibleKind', 'initiating');
            } else if (flowShape.message === 'NonInitiatingMessage') {
                edge.attr('messageVisibleKind', 'non_initiating');
            }
        }
        const stroke: string = c.style ? c.style.strokeColor : undefined;
        if (stroke && stroke.toLowerCase() !== 'black' && stroke !== 'transparent') {
            if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(stroke)) {
                if (!edge.hasAttr('bioc:stroke')) { edge.attr('bioc:stroke', stroke).attr('color:border-color', stroke); }
                this.colours = true;
            } else {
                this.add('ColourNotWritten', c.id);
            }
        }
        this.coloursLast(edge);
        // DI needs at least two waypoints. A connector EJ2 has not routed (the one of a text annotation in a lane) is written as the
        // straight line between the borders of its ends.
        const geometry: GeometryHeld = this.geometryOf(c.id);
        // While both ends are where the document put them, the document route is kept; otherwise the route EJ2 drew is written.
        if (this.recording) { this.writtenEdges[c.id] = this.edgeState(c, source); }
        const unchanged: boolean = !!geometry && this.endUnchanged(source || c.sourceID)
            && this.endUnchanged(this.edgeTarget[c.id] || c.targetID) && this.sameEdge(c, source, geometry.edge);
        const points: { x: number; y: number }[] = unchanged && geometry.waypoints ?
            geometry.waypoints.map((p: number[]) => ({ x: p[0], y: p[1] })) : (c.intermediatePoints || []).length >= 2 ?
                c.intermediatePoints as { x: number; y: number }[] : this.straightLine(c);
        points.forEach((p: { x: number; y: number }) => {
            edge.add('di:waypoint').attr('x', this.num(p.x)).attr('y', this.num(p.y));
        });
        if (unchanged && geometry.label && this.sameText(c.id, geometry.text)) {
            this.putLabel(edge, geometry.label);
        } else if (unchanged && !geometry.label && this.sameLabel(c.id, geometry.text)) {
            // The document gave no label box and nothing changed: none is written.
        } else {
            this.writeLabelBounds(edge, c);
        }
        edge.owner = this.planeOf[source || c.sourceID] || '';
        this.keepOrder(edge, c.id);
        this.edges.push(edge);
    }

    // What decides the route of an edge besides the boxes of its ends: the nodes and ports it joins and the route EJ2 drew.
    private edgeState(c: Connector, source?: string): { s: string; t: string; sp: string; tp: string; r: number[][] } {
        return {
            s: source || c.sourceID || '', t: this.edgeTarget[c.id] || c.targetID || '', sp: c.sourcePortID || '', tp: c.targetPortID || '',
            r: (c.intermediatePoints || []).map((p: { x: number; y: number }) => [this.num(p.x), this.num(p.y)])
        };
    }

    // True when the connector still joins the nodes and ports of the import and still has the route EJ2 drew then. An edge with no
    // recorded state (saved by an earlier version) is judged by the boxes of its ends alone.
    private sameEdge(c: Connector, source: string, held: { s: string; t: string; sp: string; tp: string; r: number[][] }): boolean {
        if (!held) { return true; }
        const now: { s: string; t: string; sp: string; tp: string; r: number[][] } = this.edgeState(c, source);
        return now.s === held.s && now.t === held.t && now.sp === held.sp && now.tp === held.tp && now.r.length === held.r.length &&
            now.r.every((p: number[], i: number) => Math.abs(p[0] - held.r[i as number][0]) <= 0.5 &&
                Math.abs(p[1] - held.r[i as number][1]) <= 0.5);
    }

    private straightLine(c: Connector): { x: number; y: number }[] {
        const boxOf: (id: string, point: { x: number; y: number }) => Bounds = (id: string, point: { x: number; y: number }): Bounds => {
            const node: Node = id ? this.diagram.getObject(id) as Node : undefined;
            return node && node.wrapper ? node.wrapper.bounds : point ? { x: point.x, y: point.y, width: 0, height: 0 } : undefined;
        };
        const a: Bounds = boxOf(c.sourceID, c.sourcePoint as { x: number; y: number });
        const b: Bounds = boxOf(c.targetID, c.targetPoint as { x: number; y: number });
        if (!a || !b) { return []; }
        const ca: { x: number; y: number } = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
        const cb: { x: number; y: number } = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
        // The point where the line between the centres leaves a box.
        const clip: (box: Bounds, from: { x: number; y: number }, to: { x: number; y: number }) => { x: number; y: number } =
            (box: Bounds, from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number } => {
                const dx: number = to.x - from.x;
                const dy: number = to.y - from.y;
                const tx: number = dx ? (box.width / 2) / Math.abs(dx) : Infinity;
                const ty: number = dy ? (box.height / 2) / Math.abs(dy) : Infinity;
                const t: number = Math.min(1, tx, ty);
                return t === Infinity ? from : { x: from.x + dx * t, y: from.y + dy * t };
            };
        return [clip(a, ca, cb), clip(b, cb, ca)];
    }

    private geometryOf(id: string): GeometryHeld {
        const info: { geometry?: Object } = (this.bpmnOf((this.diagram.getObject(id) || { id: id }) as { id: string }) || {}) as never;
        const g: GeometryHeld = info.geometry as never;
        if (!g || typeof g !== 'object') { return undefined; }
        const box: (v: Object) => boolean = (v: Object): boolean =>
            Array.isArray(v) && v.length === 4 && v.every((n: Object) => typeof n === 'number');
        return {
            bounds: box(g.bounds) ? g.bounds : undefined, label: box(g.label) ? g.label : undefined,
            drawn: box(g.drawn) ? g.drawn : undefined, edge: g.edge,
            text: typeof g.text === 'string' ? g.text : undefined,
            waypoints: Array.isArray(g.waypoints) && g.waypoints.length >= 2 && g.waypoints.every(
                (p: number[]) => Array.isArray(p) && p.length === 2 && typeof p[0] === 'number' && typeof p[1] === 'number'
            ) ? g.waypoints : undefined
        };
    }

    private sameBox(b: Bounds, held: number[]): boolean {
        return !!held && Math.abs(b.x - held[0]) <= 0.5 && Math.abs(b.y - held[1]) <= 0.5 && Math.abs(b.width - held[2]) <= 0.5 &&
            Math.abs(b.height - held[3]) <= 0.5;
    }

    // True when the label text of an element is the one its document label box was laid out for.
    private sameText(id: string, text: string): boolean {
        if (text === undefined) { return true; }
        const obj: Node = this.diagram.getObject(id) as Node;
        let current: string = this.labelText[id as string];
        if (current === undefined && obj) {
            current = obj.shape && obj.shape.type === 'SwimLane' ? ((obj.shape as SwimLane).header && (obj.shape as SwimLane).header.annotation ?
                (obj.shape as SwimLane).header.annotation.content : '') : this.labelOf(obj);
        }
        return current === text;
    }

    // True when the label text of an element is the text it had in its document; an element without a name had an empty label.
    private sameLabel(id: string, text: string): boolean {
        return this.sameText(id, text || '');
    }

    // An end of an edge is unchanged when the box written for it is the box its document gave.
    private endUnchanged(id: string): boolean {
        return this.unchanged[id as string] === true;
    }

    /**
     * Records, after an import, the box the Diagram drew for each imported element. While an element keeps that box, the export
     * writes the box of its document instead.
     *
     * @private
     * @returns {void}
     */
    public recordDrawnGeometry(): void {
        this.recording = true;
        try {
            this.write();
        } finally {
            this.recording = false;
        }
        Object.keys(this.writtenEdges).forEach((id: string) => {
            const info: { geometry?: { [key: string]: Object } } =
                this.bpmnOf((this.diagram.getObject(id) || { id: id }) as { id: string }) as never;
            if (info && info.geometry && typeof info.geometry === 'object') { info.geometry.edge = this.writtenEdges[id as string]; }
        });
        Object.keys(this.writtenBounds).forEach((id: string) => {
            const info: { geometry?: { [key: string]: Object } } =
                this.bpmnOf((this.diagram.getObject(id) || { id: id }) as { id: string }) as never;
            const b: Bounds = this.writtenBounds[id as string];
            if (info && info.geometry && typeof info.geometry === 'object') {
                info.geometry.drawn = [this.num(b.x), this.num(b.y), this.num(b.width), this.num(b.height)];
            }
        });
    }

    private putLabel(record: XmlElement, box: number[]): void {
        let label: XmlElement = record.children.filter((c: XmlElement | string) =>
            typeof c !== 'string' && c.name === 'bpmndi:BPMNLabel')[0] as XmlElement;
        if (!label) { label = record.add('bpmndi:BPMNLabel'); }
        label.children = label.children.filter((c: XmlElement | string) => typeof c === 'string' || c.name !== 'dc:Bounds');
        label.add('dc:Bounds').attr('x', box[0]).attr('y', box[1]).attr('width', box[2]).attr('height', box[3]);
    }

    // Coordinates are written with at most two decimals, so floating point noise does not reach the document.
    private num(value: number): number {
        return Math.round(value * 100) / 100;
    }

    // The box of the first label of an element, as the BPMNLabel bounds of its shape or edge. A label the document held keeps its style.
    private writeLabelBounds(record: XmlElement, owner: Node | Connector): void {
        const annotation: { id?: string; content?: string } =
            owner.annotations && owner.annotations.length ? owner.annotations[0] : undefined;
        if (!annotation || !annotation.content || !owner.wrapper || !owner.wrapper.children) { return; }
        const text: { id?: string; bounds?: Bounds; visible?: boolean } = (owner.wrapper.children as { id?: string; bounds?: Bounds }[])
            .filter((c: { id?: string }) => c.id === owner.id + '_' + annotation.id)[0];
        if (!text || !text.bounds || !(text.bounds.width > 0)) { return; }
        let label: XmlElement = record.children.filter((c: XmlElement | string) =>
            typeof c !== 'string' && c.name === 'bpmndi:BPMNLabel')[0] as XmlElement;
        if (!label) { label = record.add('bpmndi:BPMNLabel'); }
        label.children = label.children.filter((c: XmlElement | string) => typeof c === 'string' || c.name !== 'dc:Bounds');
        label.add('dc:Bounds').attr('x', this.num(text.bounds.x)).attr('y', this.num(text.bounds.y))
            .attr('width', this.num(text.bounds.width)).attr('height', this.num(text.bounds.height));
    }

    /**
     * Gets the module name.
     *
     * @private
     * @returns {string} The module name.
     */
    protected getModuleName(): string {
        return 'BpmnExport';
    }

    /**
     * Releases the references of the module.
     *
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.diagram = undefined;
    }
}
