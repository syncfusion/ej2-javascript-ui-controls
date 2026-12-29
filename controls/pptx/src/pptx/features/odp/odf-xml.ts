/**
 * Small read helpers over the core XML tree, and an escaping writer for ODF output.
 *
 * @packageDocumentation
 */
import { OoxmlElement, OoxmlText, parseXml } from '../../core/xml/index';

/** An element or text child. */
export type OdfNode = OoxmlElement | OoxmlText;

/**
 * Parses an ODF XML part. DOCTYPE and external entities are refused by the core parser.
 *
 * @param {Uint8Array} data - UTF-8 bytes.
 * @param {string} partName - Entry name for error messages.
 * @returns {OoxmlElement} The root element.
 */
export function parseOdfPart(data: Uint8Array, partName: string): OoxmlElement {
    return parseXml(new TextDecoder('utf-8').decode(data), { partName });
}

/**
 * Returns the child elements, optionally only those with a given name.
 *
 * @param {OoxmlElement} parent - Parent element.
 * @param {string} namespaceUri - Namespace to match, or undefined for any.
 * @param {string} localName - Local name to match, or undefined for any.
 * @returns {OoxmlElement[]} Matching child elements in document order.
 */
export function childElements(parent: OoxmlElement, namespaceUri?: string, localName?: string): OoxmlElement[] {
    const result: OoxmlElement[] = [];
    for (let i: number = 0; i < parent.children.length; i++) {
        const node: OdfNode = parent.children[i];
        if (node.kind === 'element'
            && (namespaceUri === undefined || node.namespaceUri === namespaceUri)
            && (localName === undefined || node.localName === localName)) {
            result.push(node);
        }
    }
    return result;
}

/**
 * Returns the first matching child element.
 *
 * @param {OoxmlElement} parent - Parent element.
 * @param {string} namespaceUri - Namespace to match.
 * @param {string} localName - Local name to match.
 * @returns {OoxmlElement | undefined} The child, or undefined.
 */
export function firstChild(parent: OoxmlElement, namespaceUri: string, localName: string): OoxmlElement | undefined {
    const found: OoxmlElement[] = childElements(parent, namespaceUri, localName);
    return found.length > 0 ? found[0] : undefined;
}

/**
 * Reads an attribute value.
 *
 * @param {OoxmlElement} element - Element to read.
 * @param {string} namespaceUri - Attribute namespace, or empty string for none.
 * @param {string} localName - Attribute local name.
 * @returns {string | undefined} The value, or undefined when absent.
 */
export function attr(element: OoxmlElement, namespaceUri: string, localName: string): string | undefined {
    for (let i: number = 0; i < element.attributes.length; i++) {
        const a: { namespaceUri: string; localName: string; value: string } = element.attributes[i];
        if (a.localName === localName && a.namespaceUri === namespaceUri) {
            return a.value;
        }
    }
    return undefined;
}

/**
 * Collects all text below an element.
 *
 * @param {OoxmlElement} element - Element to read.
 * @returns {string} Concatenated character data.
 */
export function textContent(element: OoxmlElement): string {
    let text: string = '';
    for (let i: number = 0; i < element.children.length; i++) {
        const node: OdfNode = element.children[i];
        text += node.kind === 'text' ? node.text : textContent(node);
    }
    return text;
}

/**
 * Escapes text for an XML text node.
 *
 * @param {string} text - Raw text.
 * @returns {string} Escaped text.
 */
export function escapeText(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Escapes text for a double-quoted XML attribute value.
 *
 * @param {string} text - Raw text.
 * @returns {string} Escaped text.
 */
export function escapeAttribute(text: string): string {
    return escapeText(text).replace(/"/g, '&quot;').replace(/\t/g, '&#9;').replace(/\n/g, '&#10;').replace(/\r/g, '&#13;');
}

/** Removes characters that XML 1.0 cannot carry. */
export function stripInvalidXmlCharacters(text: string): string {
    // eslint-disable-next-line no-control-regex
    return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
}
