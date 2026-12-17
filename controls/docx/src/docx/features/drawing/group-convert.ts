/**
 * Element-level conversions between a top-level drawing host and the bare nested element of a group,
 * used by the .NET-parity `GroupShape.add` / `GroupShape.unGroup` (`ConvertShapeToChildShape`,
 * `ConvertGroupShapeToChildGroupShape`, `ConvertChildShapeToShape`, `ConvertChildGroupShapeToGroupShape`).
 *
 * @private
 */
import { MARKUP_COMPATIBILITY_NAMESPACE } from '../../core/mc/index';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { findFirstElement, WPG_NS, WPS_NS } from './host-codec';
import { cloneResidualElement, findNestedDrawingContainer } from './residual-utils';

/**
 * Identity written to the nested `cNvPr`.
 *
 * @private
 */
export interface NestedIdentity {
    readonly id: number;
    readonly name: string | undefined;
    readonly title: string | undefined;
    readonly description: string | undefined;
}

// Local names of a group's children that are neither the group properties nor a modeled shape.
const FOREIGN_GROUP_CHILDREN: ReadonlyArray<string> = ['pic', 'graphicFrame', 'contentPart', 'sp', 'cxnSp', 'extLst'];

/**
 * Whether a child of a group container is content the DOM does not model as a drawing shape (picture,
 * graphic frame, content part, extension list); such children are preserved verbatim on save.
 *
 * @param {OpenXmlElement} node - The child element.
 * @returns {boolean} True when the child is preserved verbatim.
 * @private
 */
export function isForeignGroupChild(node: OpenXmlElement): boolean {
    return FOREIGN_GROUP_CHILDREN.indexOf(node.localName) >= 0;
}

function cNvPrElement(namespaceUri: string, prefix: string, identity: NestedIdentity): OpenXmlElement {
    const attributes: OpenXmlAttribute[] = [
        { namespaceUri: '', localName: 'id', prefix: '', value: String(identity.id) },
        { namespaceUri: '', localName: 'name', prefix: '', value: identity.name !== undefined ? identity.name : '' }
    ];
    if (identity.title !== undefined && identity.title.length > 0) {
        attributes.push({ namespaceUri: '', localName: 'title', prefix: '', value: identity.title });
    }
    if (identity.description !== undefined && identity.description.length > 0) {
        attributes.push({ namespaceUri: '', localName: 'descr', prefix: '', value: identity.description });
    }
    return { kind: 'element', namespaceUri, localName: 'cNvPr', prefix, attributes, namespaceDeclarations: [], children: [] };
}

/**
 * Extracts the `wps:wsp` of a top-level drawing host as a bare nested shape carrying the identity.
 *
 * @param {OpenXmlElement} host - The top-level shape host (`w:drawing` or `mc:AlternateContent`).
 * @param {NestedIdentity} identity - The identity to write to `wps:cNvPr`.
 * @returns {OpenXmlElement | undefined} The nested shape, or undefined when the host has no `wps:wsp`.
 * @private
 */
export function nestedShapeFromTopLevel(host: OpenXmlElement, identity: NestedIdentity): OpenXmlElement | undefined {
    const wsp: OpenXmlElement | undefined = findFirstElement(host, WPS_NS, 'wsp');
    if (wsp === undefined) {
        return undefined;
    }
    const copy: OpenXmlElement = cloneResidualElement(wsp);
    const rest: OpenXmlChild[] = copy.children.filter(
        (c: OpenXmlChild) => !(c.kind === 'element' && c.localName === 'cNvPr' && c.namespaceUri === WPS_NS));
    // CT_WordprocessingShape: cNvPr is the first child, before cNvSpPr.
    rest.splice(0, 0, cNvPrElement(WPS_NS, 'wps', identity));
    (copy as { children: ReadonlyArray<OpenXmlChild> }).children = rest;
    return copy;
}

/**
 * Converts the `wpg:wgp` of a top-level group host into a nested `wpg:grpSp` carrying the identity.
 *
 * @param {OpenXmlElement} host - The top-level group host.
 * @param {NestedIdentity} identity - The identity to write to `wpg:cNvPr`.
 * @returns {OpenXmlElement | undefined} The nested group, or undefined when the host has no `wpg:wgp`.
 * @private
 */
export function nestedGroupFromTopLevel(host: OpenXmlElement, identity: NestedIdentity): OpenXmlElement | undefined {
    const container: OpenXmlElement | undefined = findNestedDrawingContainer(host);
    if (container === undefined || container.namespaceUri !== WPG_NS) {
        return undefined;
    }
    const copy: OpenXmlElement = cloneResidualElement(container);
    const rest: OpenXmlChild[] = copy.children.filter(
        (c: OpenXmlChild) => !(c.kind === 'element' && c.localName === 'cNvPr' && c.namespaceUri === WPG_NS));
    return {
        kind: 'element',
        namespaceUri: WPG_NS,
        localName: 'grpSp',
        prefix: copy.prefix,
        attributes: copy.attributes,
        namespaceDeclarations: copy.namespaceDeclarations,
        children: [cNvPrElement(WPG_NS, 'wpg', identity), ...rest]
    };
}

/**
 * Empties the `mc:Fallback` of a cloned host: the VML fallback lists the previous children, so it is
 * dropped once the children change (.NET removes the cached `pict` on `ChildShapeCollection.Add`).
 *
 * @param {OpenXmlElement} host - The cloned host (mutated).
 * @returns {OpenXmlElement} The same host.
 * @private
 */
export function dropStaleFallback(host: OpenXmlElement): OpenXmlElement {
    if (host.namespaceUri !== MARKUP_COMPATIBILITY_NAMESPACE) {
        return host;
    }
    for (const child of host.children) {
        if (child.kind === 'element' && child.namespaceUri === MARKUP_COMPATIBILITY_NAMESPACE && child.localName === 'Fallback') {
            (child as { children: ReadonlyArray<OpenXmlChild> }).children = [];
        }
    }
    return host;
}
