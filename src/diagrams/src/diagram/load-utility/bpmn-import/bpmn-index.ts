import { BpmnImportDiagnosticCode } from './bpmn-import-types';
import { BPMN_NAMESPACES } from './bpmn-xml-reader';

/**
 * Reads the `bpmnElement` of a DI record as the id it names. The attribute is a qualified name, and some tools (GenMyModel, for
 * example) write it with the prefix of the BPMN namespace, `bpmn2:Task_1`; the prefix is not part of the id.
 *
 * @private
 * @param {Element} record - The DI record (`BPMNShape`, `BPMNEdge` or `BPMNPlane`).
 * @returns {string} The id, or null when the record names none.
 */
export function bpmnElementRef(record: Element): string {
    const value: string = record.getAttribute('bpmnElement');
    if (!value) { return value; }
    const colon: number = value.indexOf(':');
    return colon > 0 && record.lookupNamespaceURI(value.substring(0, colon)) ? value.substring(colon + 1) : value;
}

/**
 * A semantic element whose id repeats an earlier one. It is excluded from mapping.
 *
 * @private
 */
export interface BpmnDuplicateId {
    /** The later element. */
    element: Element;
    /** The repeated id. */
    id: string;
}

/**
 * A DI record that repeats the `bpmnElement` of an earlier record in the selected plane.
 *
 * @private
 */
export interface BpmnDuplicateDiRecord {
    /** The later record. */
    record: Element;
    /** The semantic id it refers to. */
    bpmnElement: string;
}

/**
 * The index of a BPMN document: semantic ids, document positions and the DI records of the selected diagram.
 *
 * @private
 */
export interface BpmnIndex {
    /** The `definitions` root. */
    root: Element;
    /** The number of `BPMNDiagram` elements in the document. */
    diagramCount: number;
    /** The zero-based index of the selected `BPMNDiagram`. */
    selectedDiagramIndex: number;
    /** The `BPMNPlane` of the selected diagram, if it has one. */
    plane: Element;
    /** Later elements that repeat an id, in document order. */
    duplicateIds: BpmnDuplicateId[];
    /** Later DI records that repeat a `bpmnElement`, in document order. */
    duplicateDiRecords: BpmnDuplicateDiRecord[];
    /** Returns the first semantic element with the id, or undefined. */
    elementById(id: string): Element;
    /** Returns the first DI record of the selected plane that refers to the id, or undefined. */
    diRecordFor(id: string): Element;
    /** Returns the pre-order document position of an element, or -1 for an element that is not in the document. */
    positionOf(element: Element): number;
}

/**
 * The outcome of indexing: the index, or the code of the fatal failure.
 *
 * @private
 */
export interface BpmnIndexResult {
    /** The index. Set when indexing succeeded. */
    index?: BpmnIndex;
    /** The fatal diagnostic code. Set when indexing failed. */
    code?: BpmnImportDiagnosticCode;
}

/**
 * Returns the children of an element, in document order.
 *
 * @param {Element} element - The parent element.
 * @returns {Element[]} The child elements.
 */
function childElements(element: Element): Element[] {
    const children: Element[] = [];
    let child: Element = element.firstElementChild;
    while (child) {
        children.push(child);
        child = child.nextElementSibling;
    }
    return children;
}

/**
 * Tells whether an element is in the given namespace and has the given local name.
 *
 * @param {Element} element - The element to test.
 * @param {string} namespace - The namespace URI.
 * @param {string} localName - The local name.
 * @returns {boolean} True when both match. Prefixes are never compared.
 */
function isElement(element: Element, namespace: string, localName: string): boolean {
    return element.namespaceURI === namespace && element.localName === localName;
}

/**
 * Walks the document once in pre-order and records positions, semantic ids and duplicates.
 *
 * @param {Element} root - The `definitions` root.
 * @param {Map<Element, number>} positions - Receives the document position of every element.
 * @param {Map<string, Element>} ids - Receives the first element of each id.
 * @param {BpmnDuplicateId[]} duplicates - Receives the later elements that repeat an id.
 * @returns {Element[]} The `BPMNDiagram` elements, in document order.
 */
function walk(root: Element, positions: Map<Element, number>, ids: Map<string, Element>, duplicates: BpmnDuplicateId[]): Element[] {
    const diagrams: Element[] = [];
    const stack: Element[] = [root];
    let position: number = 0;
    while (stack.length > 0) {
        const element: Element = stack.pop();
        positions.set(element, position++);
        if (element.namespaceURI === BPMN_NAMESPACES.model) {
            const id: string = element.getAttribute('id');
            if (id) {
                if (ids.has(id)) {
                    duplicates.push({ element: element, id: id });
                } else {
                    ids.set(id, element);
                }
            }
        } else if (isElement(element, BPMN_NAMESPACES.bpmndi, 'BPMNDiagram')) {
            diagrams.push(element);
        }
        const children: Element[] = childElements(element);
        for (let i: number = children.length - 1; i >= 0; i--) {
            stack.push(children[i as number]);
        }
    }
    return diagrams;
}

/**
 * Indexes a BPMN document and selects the diagram to import (design 5.4).
 * The whole tree is indexed before anything is resolved, so references resolve in any order.
 *
 * @private
 * @param {Element} root - The `definitions` root returned by `parseBpmnXml`.
 * @param {number} diagramIndex - The zero-based diagram index. Default 0.
 * @returns {BpmnIndexResult} The index, or `MissingDiagramInterchange` / `InvalidDiagramIndex`.
 */
export function buildBpmnIndex(root: Element, diagramIndex?: number): BpmnIndexResult {
    const positions: Map<Element, number> = new Map<Element, number>();
    const ids: Map<string, Element> = new Map<string, Element>();
    const duplicateIds: BpmnDuplicateId[] = [];
    const diagrams: Element[] = walk(root, positions, ids, duplicateIds);
    if (diagrams.length === 0) {
        return { code: 'MissingDiagramInterchange' };
    }
    const selected: number = diagramIndex === undefined ? 0 : diagramIndex;
    if (typeof selected !== 'number' || !Number.isInteger(selected) || selected < 0 || selected >= diagrams.length) {
        return { code: 'InvalidDiagramIndex' };
    }
    const plane: Element = childElements(diagrams[selected as number]).filter((child: Element) =>
        isElement(child, BPMN_NAMESPACES.bpmndi, 'BPMNPlane'))[0];
    const records: Map<string, Element> = new Map<string, Element>();
    const duplicateDiRecords: BpmnDuplicateDiRecord[] = [];
    if (plane) {
        childElements(plane).forEach((record: Element) => {
            const target: string = record.namespaceURI === BPMN_NAMESPACES.bpmndi ? bpmnElementRef(record) : null;
            if (!target) {
                return;
            }
            if (records.has(target)) {
                duplicateDiRecords.push({ record: record, bpmnElement: target });
            } else {
                records.set(target, record);
            }
        });
    }
    return {
        index: {
            root: root,
            diagramCount: diagrams.length,
            selectedDiagramIndex: selected,
            plane: plane,
            duplicateIds: duplicateIds,
            duplicateDiRecords: duplicateDiRecords,
            // A reference may be written as a qualified name (`bpmn2:Process_1`, as GenMyModel does). An id cannot contain a colon, so
            // when the whole value names nothing, the part after the prefix is tried.
            elementById: (id: string): Element => ids.get(id) ||
                (id && id.indexOf(':') > 0 ? ids.get(id.substring(id.indexOf(':') + 1)) : undefined),
            diRecordFor: (id: string): Element => records.get(id) ||
                (id && id.indexOf(':') > 0 ? records.get(id.substring(id.indexOf(':') + 1)) : undefined),
            positionOf: (element: Element): number => positions.has(element) ? positions.get(element) : -1
        }
    };
}

/**
 * Resolves a reference attribute value to the first semantic element with that id.
 * A missing, empty or unknown reference is unresolved.
 *
 * @private
 * @param {BpmnIndex} index - The document index.
 * @param {string} reference - The attribute value, for example a `sourceRef`.
 * @returns {Element} The element, or undefined when the reference is unresolved.
 */
export function resolveBpmnReference(index: BpmnIndex, reference: string): Element {
    return reference ? index.elementById(reference) : undefined;
}
