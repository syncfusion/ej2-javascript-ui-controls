import { BpmnDiagnosticCollector } from './bpmn-diagnostics';
import { BpmnIndex } from './bpmn-index';
import { BPMN_NAMESPACES } from './bpmn-xml-reader';

/**
 * The colour of an element in EJ2 terms. A property that is undefined keeps the theme default (`-023`).
 *
 * @private
 */
export interface BpmnStyle {
    /** The fill colour, as written. */
    fill?: string;
    /** The stroke colour, as written. */
    stroke?: string;
}

const HEX: RegExp = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const FUNCTION_COLOR: RegExp = /^(?:rgb|rgba|hsl|hsla)\([-+0-9.%,/\s]*\)$/i;
const IDENTIFIER: RegExp = /^[a-zA-Z]+$/;
const NOT_A_DOCUMENT_COLOR: string[] = ['inherit', 'initial', 'unset', 'revert', 'currentcolor'];
const SIGNAVIO_NAMESPACE: string = 'http://www.signavio.com';

/**
 * Tells whether a value is a colour the import accepts: a hex colour (`#RGB`, `#RRGGBB`, `#RRGGBBAA`), `rgb()`/`rgba()`,
 * `hsl()`/`hsla()` or a CSS named colour. The shape is checked first, so the value can only contain colour characters; the browser
 * then confirms it with `CSS.supports`, which avoids shipping a list of colour names. CSS-wide keywords and `currentColor` are not
 * colours of the document and are rejected.
 *
 * @private
 * @param {string} value - The attribute value.
 * @returns {boolean} True when the value is a usable colour.
 */
export function isValidBpmnColor(value: string): boolean {
    if (typeof value !== 'string') {
        return false;
    }
    const text: string = value.trim();
    if (text === '') {
        return false;
    }
    if (HEX.test(text)) {
        return true;
    }
    const isFunction: boolean = FUNCTION_COLOR.test(text);
    const isName: boolean = IDENTIFIER.test(text) && NOT_A_DOCUMENT_COLOR.indexOf(text.toLowerCase()) < 0;
    if (!isFunction && !isName) {
        return false;
    }
    return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('color', text);
}

/**
 * One source of a colour: the attribute that names it in messages, and its value as written.
 */
interface ColourSource {
    attribute: string;
    value: string;
}

/**
 * Reads an attribute by namespace and local name, never by prefix.
 *
 * @param {Element} holder - The element or DI shape.
 * @param {string} namespace - The attribute namespace.
 * @param {string} localName - The attribute local name.
 * @returns {string} The value, or null when absent.
 */
function attributeOf(holder: Element, namespace: string, localName: string): string {
    return holder ? holder.getAttributeNS(namespace, localName) : null;
}

/**
 * Reads the Signavio background colour of a semantic element: the `metaValue` of the `signavioMetaData` child of its
 * `extensionElements` whose `metaKey` is `bgcolor` (unverified, `OQ-BPMNIMP-3`).
 *
 * @param {Element} element - The semantic element.
 * @returns {string} The value, or null when there is none.
 */
function signavioFillOf(element: Element): string {
    for (let holder: Element = element.firstElementChild; holder; holder = holder.nextElementSibling) {
        if (holder.namespaceURI !== BPMN_NAMESPACES.model || holder.localName !== 'extensionElements') {
            continue;
        }
        for (let item: Element = holder.firstElementChild; item; item = item.nextElementSibling) {
            if (item.namespaceURI === SIGNAVIO_NAMESPACE && item.localName === 'signavioMetaData' &&
                item.getAttribute('metaKey') === 'bgcolor') {
                return item.getAttribute('metaValue');
            }
        }
    }
    return null;
}

/**
 * Picks the first valid value of the sources, in precedence order. A source that is present but invalid is skipped, and the first
 * such source is returned through `firstInvalid` so one Warning can name it.
 *
 * @param {ColourSource[]} sources - The sources, highest precedence first.
 * @param {string[]} firstInvalid - Receives the attribute of the first invalid source, once.
 * @returns {string} The colour, or undefined when no source is valid.
 */
function pickColour(sources: ColourSource[], firstInvalid: string[]): string {
    for (let i: number = 0; i < sources.length; i++) {
        const source: ColourSource = sources[i as number];
        if (isValidBpmnColor(source.value)) {
            return source.value.trim();
        }
        if (firstInvalid.length === 0) {
            firstInvalid.push(source.attribute);
        }
    }
    return undefined;
}

/**
 * Reads the colour of an element (design 5.9, `-023`).
 * Fill: `color:background-color`, then `bioc:fill`, then Signavio `bgcolor`. Stroke: `color:border-color`, then `bioc:stroke`.
 * Each is decided separately, and a lower source is used only when every higher one is absent or invalid. An absent colour leaves the
 * property undefined, so the theme default applies, and raises no diagnostic. An invalid value is skipped; one `InvalidColor` Warning
 * is recorded per element, naming the first invalid attribute in precedence order (fill sources before stroke sources).
 * Only fill and stroke are read; text colour is not imported.
 *
 * @private
 * @param {Element} element - The semantic element.
 * @param {BpmnIndex} index - The document index.
 * @param {BpmnDiagnosticCollector} collector - Receives the Warning.
 * @returns {BpmnStyle} The style; a property is undefined when the theme default applies.
 */
export function styleOf(element: Element, index: BpmnIndex, collector: BpmnDiagnosticCollector): BpmnStyle {
    const id: string = element.getAttribute('id');
    const record: Element = id ? index.diRecordFor(id) : undefined;
    const fillSources: ColourSource[] = [];
    const strokeSources: ColourSource[] = [];
    const push: (list: ColourSource[], attribute: string, value: string) => void =
        (list: ColourSource[], attribute: string, value: string): void => {
            if (value !== null && value !== undefined) {
                list.push({ attribute: attribute, value: value });
            }
        };
    push(fillSources, 'color:background-color', attributeOf(record, BPMN_NAMESPACES.color, 'background-color'));
    push(fillSources, 'bioc:fill', attributeOf(record, BPMN_NAMESPACES.bioc, 'fill'));
    push(fillSources, 'signavio:bgcolor', signavioFillOf(element));
    push(strokeSources, 'color:border-color', attributeOf(record, BPMN_NAMESPACES.color, 'border-color'));
    push(strokeSources, 'bioc:stroke', attributeOf(record, BPMN_NAMESPACES.bioc, 'stroke'));
    const firstInvalid: string[] = [];
    const style: BpmnStyle = {};
    const fill: string = pickColour(fillSources, firstInvalid);
    const stroke: string = pickColour(strokeSources, firstInvalid);
    if (fill !== undefined) {
        style.fill = fill;
    }
    if (stroke !== undefined) {
        style.stroke = stroke;
    }
    if (firstInvalid.length > 0) {
        collector.add('InvalidColor', {
            elementId: id || undefined, elementType: element.localName, detail: firstInvalid[0],
            position: index.positionOf(element)
        });
    }
    return style;
}
