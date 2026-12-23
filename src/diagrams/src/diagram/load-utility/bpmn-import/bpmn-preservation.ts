import { BpmnDiagnosticCollector } from './bpmn-diagnostics';
import { BpmnIndex } from './bpmn-index';
import { BPMN_NAMESPACES } from './bpmn-xml-reader';

/**
 * An attribute of a preserved element: `[namespace URI, local name, value, prefix?]`.
 *
 * @private
 */
export type BpmnPAttribute = [string, string, string, string?];

/**
 * A preserved XML node. Plain data, so it survives save, load, copy, paste and undo.
 * `e` is an element, `t` is text and `x` is text that holds the id of an element the Diagram draws (a reference the
 * exporter resolves again). In an element, `ra` lists the attributes whose value is such a reference.
 *
 * @private
 */
export type BpmnPNode =
    { k: 'e'; ns: string; ln: string; p?: string; a?: BpmnPAttribute[]; ra?: BpmnPAttribute[]; c?: BpmnPNode[] } |
    { k: 't'; v: string } |
    { k: 'x'; id: string };

/**
 * The private, versioned content an element holds that the Diagram cannot represent: attributes and children only.
 * The name, the type, the geometry and every other supported value are never held; they always come from the model.
 *
 * @private
 */
export interface BpmnPreserved {
    v: 1;
    a?: BpmnPAttribute[];
    ra?: BpmnPAttribute[];
    c?: BpmnPNode[];
}

/**
 * Tells whether the value of an attribute or of a text child is the id of an element the Diagram draws.
 *
 * @private
 */
export type BpmnRefTest = (localName: string, value: string) => boolean;

const XMLNS: string = 'http://www.w3.org/2000/xmlns/';
const XSI: string = 'http://www.w3.org/2001/XMLSchema-instance';
const XHTML: string = 'http://www.w3.org/1999/xhtml';
const XML: string = 'http://www.w3.org/XML/1998/namespace';

const TASK_TYPES: string[] = ['task', 'userTask', 'manualTask', 'serviceTask', 'businessRuleTask', 'scriptTask', 'sendTask', 'receiveTask',
    'callActivity'];
const SUBPROCESS_TYPES: string[] = ['subProcess', 'transaction', 'adHocSubProcess'];
const EVENT_TYPES: string[] = ['startEvent', 'endEvent', 'intermediateCatchEvent', 'intermediateThrowEvent', 'boundaryEvent'];
// Elements whose `default` attribute the exporter writes again from the flow type of the connector.
const DEFAULT_HOLDERS: string[] = TASK_TYPES.concat(SUBPROCESS_TYPES, ['exclusiveGateway', 'inclusiveGateway', 'complexGateway']);

/**
 * Gets the attributes of an element that Import maps into the Diagram model and Export writes again from it.
 * Only these are not held; every other attribute of the element is preserved.
 *
 * @private
 * @param {string} localName - The local name of the BPMN element.
 * @returns {string[]} The consumed attribute names.
 */
export function consumedBpmnAttributes(localName: string): string[] {
    const names: string[] = ['id'];
    if (localName === 'process' || localName === 'collaboration' || localName === 'textAnnotation' || localName === 'group') { return names; }
    names.push('name');
    if (DEFAULT_HOLDERS.indexOf(localName) >= 0) { names.push('default'); }
    if (TASK_TYPES.indexOf(localName) >= 0) { names.push('isForCompensation'); }
    if (localName === 'receiveTask') { names.push('instantiate'); }
    if (SUBPROCESS_TYPES.indexOf(localName) >= 0) { names.push('triggeredByEvent', 'isForCompensation'); }
    if (EVENT_TYPES.indexOf(localName) >= 0) { names.push('parallelMultiple'); }
    if (localName === 'startEvent') { names.push('isInterrupting'); }
    if (localName === 'boundaryEvent') { names.push('attachedToRef', 'cancelActivity'); }
    if (localName === 'eventBasedGateway') { names.push('instantiate', 'eventGatewayType'); }
    if (localName === 'sequenceFlow' || localName === 'messageFlow' || localName === 'association') { names.push('sourceRef', 'targetRef'); }
    if (localName === 'association') { names.push('associationDirection'); }
    if (localName === 'participant') { names.push('processRef'); }
    return names;
}
// Attributes of a DI record the Diagram models.
const SUPPORTED_DI_ATTRIBUTES: string[] = ['id', 'bpmnElement', 'isHorizontal', 'isExpanded'];
// Children the exporter always regenerates from the model.
// `text` is the text of a text annotation, which the export writes from the label.
const REGENERATED: string[] = ['incoming', 'outgoing', 'laneSet', 'flowNodeRef', 'childLaneSet', 'text'];

// Namespaces that are part of BPMN 2.0 or of the documented colour extensions: not vendor extensions (`-068`).
const KNOWN_NAMESPACES: string[] = [
    BPMN_NAMESPACES.model, BPMN_NAMESPACES.bpmndi, BPMN_NAMESPACES.dc, BPMN_NAMESPACES.di, BPMN_NAMESPACES.color,
    BPMN_NAMESPACES.bioc, XSI, XHTML, XML, XMLNS, ''
];

/**
 * Tells whether a text consists only of white space.
 *
 * @private
 * @param {string} text - The text.
 * @returns {boolean} True when the text has no non-white-space character.
 */
function isWhitespace(text: string): boolean {
    return !/\S/.test(text);
}

/**
 * Tells whether an attribute or text name can hold a reference to another element.
 *
 * @private
 * @param {string} localName - The attribute or element name.
 * @returns {boolean} True for a name that ends in `Ref` or that DI uses for a reference.
 */
export function isBpmnReferenceName(localName: string): boolean {
    return /Refs?$/.test(localName) || localName === 'bpmnElement' || localName === 'sourceElement' || localName === 'targetElement';
}

/**
 * Takes the semantic snapshot of an element: names, namespace URIs, attributes, text and child order.
 * Comments and processing instructions are dropped, CDATA becomes text and formatting white space is not kept (`-077`).
 *
 * @private
 * @param {Element} element - The element.
 * @param {BpmnRefTest} isRef - Tells which values are references to drawn elements.
 * @returns {BpmnPNode} The snapshot.
 */
export function snapshotBpmnElement(element: Element, isRef: BpmnRefTest): BpmnPNode {
    const node: BpmnPNode = { k: 'e', ns: element.namespaceURI || '', ln: element.localName };
    if (element.prefix) { node.p = element.prefix; }
    const split: { a: BpmnPAttribute[]; ra: BpmnPAttribute[] } = splitAttributes(element, isRef, [], false);
    if (split.a.length) { node.a = split.a; }
    if (split.ra.length) { node.ra = split.ra; }
    const children: BpmnPNode[] = snapshotChildren(element, isRef, () => false);
    if (children.length) { node.c = children; }
    return node;
}

/**
 * Splits the attributes of an element into plain attributes and attributes whose value is a reference to a drawn element.
 *
 * @param {Element} element - The element.
 * @param {BpmnRefTest} isRef - Tells which values are references.
 * @param {string[]} supported - The local names of the attributes the model holds.
 * @param {boolean | string[]} skipColour - True to leave out the colour attributes, or the local names of the ones to leave out.
 * @returns {Object} The plain attributes `a` and the reference attributes `ra`.
 */
function splitAttributes(element: Element, isRef: BpmnRefTest, supported: string[], skipColour: boolean | string[]):
{ a: BpmnPAttribute[]; ra: BpmnPAttribute[] } {
    const a: BpmnPAttribute[] = [];
    const ra: BpmnPAttribute[] = [];
    for (let i: number = 0; i < element.attributes.length; i++) {
        const attribute: Attr = element.attributes[i as number];
        const namespace: string = attribute.namespaceURI || '';
        if (namespace === XMLNS) { continue; }
        if (!namespace && supported.indexOf(attribute.localName) >= 0) { continue; }
        if (skipColour && (namespace === BPMN_NAMESPACES.color || namespace === BPMN_NAMESPACES.bioc) &&
            (skipColour === true || (skipColour as string[]).indexOf(attribute.localName) >= 0)) { continue; }
        const entry: BpmnPAttribute = [namespace, attribute.localName, attribute.value];
        if (attribute.prefix) { entry.push(attribute.prefix); }
        (!namespace && isRef(attribute.localName, attribute.value) ? ra : a).push(entry);
    }
    return { a: a, ra: ra };
}

/**
 * Takes the children of an element in order, with text and mixed content kept.
 *
 * @param {Element} element - The element.
 * @param {BpmnRefTest} isRef - Tells which text values are references.
 * @param {Function} skip - Tells which children the model already holds.
 * @returns {BpmnPNode[]} The children.
 */
function snapshotChildren(element: Element, isRef: BpmnRefTest, skip: (child: Element) => boolean): BpmnPNode[] {
    let hasText: boolean = false;
    for (let child: Node = element.firstChild; child; child = child.nextSibling) {
        if ((child.nodeType === 3 || child.nodeType === 4) && !isWhitespace(child.nodeValue)) { hasText = true; }
    }
    const children: BpmnPNode[] = [];
    for (let child: Node = element.firstChild; child; child = child.nextSibling) {
        if (child.nodeType === 1) {
            if (!skip(child as Element)) { children.push(snapshotBpmnElement(child as Element, isRef)); }
        } else if (child.nodeType === 3 || child.nodeType === 4) {
            const text: string = child.nodeValue;
            if (!hasText && isWhitespace(text)) { continue; }
            const last: BpmnPNode = children[children.length - 1];
            if (last && last.k === 't') {
                children[children.length - 1] = { k: 't', v: last.v + text };
            } else {
                children.push({ k: 't', v: text });
            }
        }
    }
    // A text that is the id of a drawn element is a reference.
    if (children.length === 1 && children[0].k === 't' && isRef(element.localName, (children[0] as { v: string }).v.trim())) {
        return [{ k: 'x', id: (children[0] as { v: string }).v.trim() }];
    }
    return children;
}

/**
 * Tells whether an event definition holds nothing at all, so that the trigger of the event describes it fully.
 *
 * @param {Element} child - The event definition.
 * @returns {boolean} True when nothing but the id is held.
 */
function isBareEventDefinition(child: Element): boolean {
    if (child.namespaceURI !== BPMN_NAMESPACES.model || !/EventDefinition$/.test(child.localName)) { return false; }
    if (child.firstElementChild || child.textContent.trim()) { return false; }
    // An id is kept: other tools refer to event definitions by id (and the next export must write the same one).
    return Array.prototype.every.call(child.attributes, (a: Attr) => a.namespaceURI === XMLNS);
}

/**
 * Takes what the Diagram cannot represent of a semantic element: its unsupported attributes and children.
 * Supported attributes, regenerated children and the elements the Diagram draws are not held.
 *
 * @private
 * @param {Element} element - The element.
 * @param {BpmnRefTest} isRef - Tells which values are references to drawn elements.
 * @param {Function} skip - Tells which children are drawn elements or are held elsewhere.
 * @param {string[]} extraSupported - More attribute names the owner writes from its model.
 * @returns {BpmnPreserved} The content, or undefined when there is none.
 */
export function unsupportedBpmnContent(
    element: Element, isRef: BpmnRefTest, skip: (child: Element) => boolean, extraSupported: string[] = []
): BpmnPreserved {
    const split: { a: BpmnPAttribute[]; ra: BpmnPAttribute[] } =
        splitAttributes(element, isRef, consumedBpmnAttributes(element.localName).concat(extraSupported), false);
    // With more than one event definition the trigger is Multiple or Parallel, which names none of them, so every definition is kept.
    let definitions: number = 0;
    for (let child: Element = element.firstElementChild; child; child = child.nextElementSibling) {
        if (child.namespaceURI === BPMN_NAMESPACES.model && /EventDefinition$/.test(child.localName)) { definitions++; }
    }
    const children: BpmnPNode[] = snapshotChildren(element, isRef, (child: Element) => {
        return skip(child) || (child.namespaceURI === BPMN_NAMESPACES.model && REGENERATED.indexOf(child.localName) >= 0) ||
            (definitions < 2 && isBareEventDefinition(child));
    });
    // `isSequential` is regenerated from the loop type of the model.
    children.forEach((c: BpmnPNode) => {
        if (c.k === 'e' && c.ns === BPMN_NAMESPACES.model && c.ln === 'multiInstanceLoopCharacteristics' && c.a) {
            c.a = c.a.filter((a: BpmnPAttribute) => !(a[0] === '' && a[1] === 'isSequential'));
            if (!c.a.length) { delete c.a; }
        }
    });
    return pack(split.a, split.ra, children);
}

/**
 * Takes what the Diagram cannot represent of a DI record: unknown attributes, label records, label styles, vendor children, and the
 * colours the model does not hold. The bounds, the waypoints and the modelled colours come from the model and are not held.
 *
 * @private
 * @param {Element} record - The shape or edge.
 * @param {BpmnRefTest} isRef - Tells which values are references to drawn elements.
 * @param {string} localName - The local name of the semantic element the record shows.
 * @param {boolean} keepColours - True to hold every colour (the record of an element the Diagram draws as part of another model).
 * @returns {BpmnPreserved} The content, or undefined when there is none.
 */
export function unsupportedBpmnDi(record: Element, isRef: BpmnRefTest, localName?: string, keepColours?: boolean): BpmnPreserved {
    // `isExpanded` is modelled only for sub-processes and `isHorizontal` only for pools and lanes; on other elements (an expanded call
    // activity, for example) they are kept. A pool does not take colours from the document, so its are kept; a lane takes its fill into the lane body.
    const container: boolean = localName === 'participant' || localName === 'lane';
    const supported: string[] = SUPPORTED_DI_ATTRIBUTES.filter((name: string) =>
        !localName || (name !== 'isExpanded' || SUBPROCESS_TYPES.indexOf(localName) >= 0) && (name !== 'isHorizontal' || container));
    // The model holds the fill and the stroke of a node, and only the stroke of a connector; other colours are kept.
    // A record whose element the Diagram draws as part of another model (the connector of a text annotation) keeps all its colours.
    const modelled: boolean | string[] = localName === 'lane' ? ['fill', 'background-color'] : container || keepColours ? false :
        record.localName === 'BPMNEdge' ? ['stroke', 'border-color'] : ['fill', 'stroke', 'background-color', 'border-color'];
    const split: { a: BpmnPAttribute[]; ra: BpmnPAttribute[] } = splitAttributes(record, isRef, supported, modelled);
    const children: BpmnPNode[] = [];
    for (let child: Element = record.firstElementChild; child; child = child.nextElementSibling) {
        const ns: string = child.namespaceURI;
        if (ns === BPMN_NAMESPACES.dc || (ns === BPMN_NAMESPACES.di && child.localName === 'waypoint')) { continue; }
        if (ns === BPMN_NAMESPACES.bpmndi && child.localName === 'BPMNLabel') {
            // The label bounds follow the model; its style reference and vendor content do not.
            const label: BpmnPNode = { k: 'e', ns: ns, ln: 'BPMNLabel' };
            // The model holds no label colour (`color:color` of bpmn.io, for example), so all of it is kept.
            const kept: { a: BpmnPAttribute[]; ra: BpmnPAttribute[] } = splitAttributes(child, isRef, [], false);
            if (kept.a.length) { label.a = kept.a; }
            const inner: BpmnPNode[] = [];
            for (let c: Element = child.firstElementChild; c; c = c.nextElementSibling) {
                if (c.namespaceURI !== BPMN_NAMESPACES.dc) { inner.push(snapshotBpmnElement(c, isRef)); }
            }
            if (inner.length) { label.c = inner; }
            // A label record is kept even when it is empty: the document had one, so the export writes one.
            children.push(label);
            continue;
        }
        children.push(snapshotBpmnElement(child, isRef));
    }
    return pack(split.a, split.ra, children);
}

/**
 * Packs attributes and children into the versioned form.
 *
 * @private
 * @param {BpmnPAttribute[]} a - Plain attributes.
 * @param {BpmnPAttribute[]} ra - Reference attributes.
 * @param {BpmnPNode[]} c - Children.
 * @returns {BpmnPreserved} The content, or undefined when all three are empty.
 */
export function pack(a: BpmnPAttribute[], ra: BpmnPAttribute[], c: BpmnPNode[]): BpmnPreserved {
    if (!a.length && !ra.length && !c.length) { return undefined; }
    const out: BpmnPreserved = { v: 1 };
    if (a.length) { out.a = a; }
    if (ra.length) { out.ra = ra; }
    if (c.length) { out.c = c; }
    return out;
}

/**
 * Reports the vendor extensions of the document: one entry per namespace and owning element (`-032`, `-068`).
 * The owner of foreign content is the nearest MODEL ancestor that is not `extensionElements`.
 * It is reported whether or not preservation is on.
 *
 * @private
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the aggregated Warnings.
 * @returns {void}
 */
export function reportBpmnExtensions(index: BpmnIndex, collector: BpmnDiagnosticCollector): void {
    const seen: { [key: string]: boolean } = {};
    const credit: (owner: Element, namespace: string) => void = (owner: Element, namespace: string): void => {
        if (!owner || !namespace || KNOWN_NAMESPACES.indexOf(namespace) >= 0) { return; }
        const position: number = index.positionOf(owner);
        const key: string = position + '|' + namespace;
        if (!seen[key as string]) {
            seen[key as string] = true;
            collector.addExtension(namespace, position);
        }
    };
    const ownerOf: (element: Element) => Element = (element: Element): Element => {
        let current: Element = element;
        while (current && !(current.namespaceURI === BPMN_NAMESPACES.model && current.localName !== 'extensionElements')) {
            current = current.parentElement;
        }
        return current;
    };
    const visit: (element: Element) => void = (element: Element): void => {
        if (element.namespaceURI === BPMN_NAMESPACES.bpmndi) { return; }
        const owner: Element = ownerOf(element);
        for (let i: number = 0; i < element.attributes.length; i++) {
            credit(owner, element.attributes[i as number].namespaceURI);
        }
        if (element !== index.root) { credit(owner, element.namespaceURI); }
        for (let child: Element = element.firstElementChild; child; child = child.nextElementSibling) {
            visit(child);
        }
    };
    visit(index.root);
}

/**
 * Reads the namespace declarations of the `definitions` root.
 *
 * @private
 * @param {Element} root - The root.
 * @returns {Object} The prefix to URI table; the default namespace has the prefix ''.
 */
export function namespacesOf(root: Element): Object {
    const table: { [prefix: string]: string } = {};
    const read: (element: Element) => void = (element: Element): void => {
        for (let i: number = 0; i < element.attributes.length; i++) {
            const attribute: Attr = element.attributes[i as number];
            const prefix: string = attribute.localName === 'xmlns' ? '' : attribute.localName;
            if (attribute.namespaceURI === XMLNS && table[prefix as string] === undefined) { table[prefix as string] = attribute.value; }
        }
    };
    read(root);
    // Some tools declare a prefix on an inner element and use it in a qualified-name value (a label style reference, for example).
    // The export writes such values on other elements, so a prefix used that way is declared on the root too. The first declaration
    // of a prefix wins; other inner declarations stay where they are.
    const all: HTMLCollectionOf<Element> = root.getElementsByTagName('*');
    const used: { [prefix: string]: boolean } = {};
    for (let i: number = 0; i < all.length; i++) {
        const attributes: NamedNodeMap = all[i as number].attributes;
        for (let j: number = 0; j < attributes.length; j++) {
            const match: RegExpExecArray = /^([A-Za-z_][\w.-]*):[^/]/.exec(attributes[j as number].value);
            if (match && attributes[j as number].namespaceURI !== XMLNS) { used[match[1]] = true; }
        }
    }
    for (let i: number = 0; i < all.length; i++) {
        const attributes: NamedNodeMap = all[i as number].attributes;
        for (let j: number = 0; j < attributes.length; j++) {
            const attribute: Attr = attributes[j as number];
            if (attribute.namespaceURI === XMLNS && attribute.localName !== 'xmlns' && used[attribute.localName] &&
                table[attribute.localName] === undefined) {
                table[attribute.localName] = attribute.value;
            }
        }
    }
    return table;
}
