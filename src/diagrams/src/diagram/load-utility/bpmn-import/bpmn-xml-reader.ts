import { BpmnImportDiagnosticCode } from './bpmn-import-types';

/**
 * The namespaces the BPMN import looks up. All lookups use `namespaceURI` and `localName`, never prefixes.
 *
 * @private
 */
export const BPMN_NAMESPACES: {
    model: string; bpmndi: string; dc: string; di: string; color: string; bioc: string;
} = {
    model: 'http://www.omg.org/spec/BPMN/20100524/MODEL',
    bpmndi: 'http://www.omg.org/spec/BPMN/20100524/DI',
    dc: 'http://www.omg.org/spec/DD/20100524/DC',
    di: 'http://www.omg.org/spec/DD/20100524/DI',
    color: 'http://www.omg.org/spec/BPMN/non-normative/color/1.0',
    bioc: 'http://bpmn.io/schema/bpmn/biocolor/1.0'
};

/**
 * The outcome of parsing BPMN XML text: the document and its root, or the code of the fatal failure.
 *
 * @private
 */
export interface BpmnParseResult {
    /** The parsed document. Set when parsing succeeded. */
    document?: Document;
    /** The `definitions` root element. Set when parsing succeeded. */
    root?: Element;
    /** The fatal diagnostic code. Set when parsing failed. */
    code?: BpmnImportDiagnosticCode;
}

// Namespaces in which browsers place the error element: none (WebKit), XHTML (Chromium), Mozilla (Firefox).
const PARSE_ERROR_NAMESPACES: string[] = [null, '', 'http://www.w3.org/1999/xhtml', 'http://www.mozilla.org/newlayout/xml/parsererror.xml'];

/**
 * Scans only the prolog (comments, processing instructions and white space before the first element
 * start tag) for a DOCTYPE declaration. Markup after the prolog is never inspected.
 *
 * @param {string} text - The decoded XML text.
 * @returns {boolean} True when the prolog declares a DOCTYPE.
 */
function hasDoctypeInProlog(text: string): boolean {
    let i: number = text.charCodeAt(0) === 0xFEFF ? 1 : 0;
    const length: number = text.length;
    while (i < length) {
        const c: string = text.charAt(i);
        if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
            i++;
        } else if (text.startsWith('<?', i)) {
            const end: number = text.indexOf('?>', i + 2);
            if (end < 0) { return false; }
            i = end + 2;
        } else if (text.startsWith('<!--', i)) {
            const end: number = text.indexOf('-->', i + 4);
            if (end < 0) { return false; }
            i = end + 3;
        } else {
            return text.startsWith('<!DOCTYPE', i);
        }
    }
    return false;
}

/**
 * Detects the error document that browsers return instead of throwing.
 *
 * @param {Document} document - The parsed document.
 * @returns {boolean} True when the document reports a parse error.
 */
function hasParseError(document: Document): boolean {
    const errors: HTMLCollectionOf<Element> = document.getElementsByTagName('parsererror');
    for (let i: number = 0; i < errors.length; i++) {
        if (PARSE_ERROR_NAMESPACES.indexOf(errors.item(i).namespaceURI) >= 0) {
            return true;
        }
    }
    return false;
}

/**
 * Parses BPMN XML text and checks that its root is `definitions` in the BPMN 2.0 MODEL namespace.
 * A DOCTYPE in the prolog fails before the text reaches the parser, so no entity is expanded or fetched.
 * It never throws; every failure is a result code.
 *
 * @private
 * @param {string} text - The decoded XML text.
 * @returns {BpmnParseResult} The document and root, or the fatal failure code.
 */
export function parseBpmnXml(text: string): BpmnParseResult {
    if (text.trim().length === 0) {
        return { code: 'InvalidXml' };
    }
    if (hasDoctypeInProlog(text)) {
        return { code: 'DoctypeNotAllowed' };
    }
    let document: Document;
    try {
        document = new DOMParser().parseFromString(text, 'application/xml');
    } catch (error) {
        return { code: 'InvalidXml' };
    }
    if (!document.documentElement || hasParseError(document)) {
        return { code: 'InvalidXml' };
    }
    const root: Element = document.documentElement;
    if (root.localName !== 'definitions' || root.namespaceURI !== BPMN_NAMESPACES.model) {
        return { code: 'NotBpmnDefinitions' };
    }
    return { document, root };
}
