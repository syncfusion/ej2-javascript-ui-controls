/**
 * DOM helpers shared by the pipeline stages.
 *
 * All helpers operate on inert documents created by `parser.ts`; none of them
 * reads layout, so they never force a reflow.
 */

/**
 * Ordered list of `[property, value]` pairs parsed from a `style` attribute.
 *
 * @hidden
 */
export type StyleDeclarations = [string, string][];

/**
 * Block-level tags understood by the paste pipeline.
 *
 * @hidden
 */
export const BLOCK_TAGS: { [tag: string]: boolean } = {
    p: true, h1: true, h2: true, h3: true, h4: true, h5: true, h6: true, ul: true, ol: true, li: true,
    table: true, thead: true, tbody: true, tfoot: true, tr: true, td: true, th: true, blockquote: true,
    pre: true, hr: true, figure: true, figcaption: true, div: true, section: true, article: true,
    header: true, footer: true, main: true, aside: true, nav: true, dl: true, dt: true, dd: true,
    address: true, center: true, details: true, summary: true, caption: true, colgroup: true, col: true
};

/**
 * Parses a `style` attribute into ordered declarations. Handles quoted strings and
 * parenthesised values (for example `url(data:...;base64,...)`) so semicolons inside
 * them do not split declarations. Runs in linear time.
 *
 * @param {string} style - Style attribute value.
 * @returns {StyleDeclarations} Declarations with lower-cased property names.
 * @hidden
 */
export function parseStyle(style: string): StyleDeclarations {
    const result: StyleDeclarations = [];
    if (!style) {
        return result;
    }
    let depth: number = 0;
    let quote: string = '';
    let start: number = 0;
    const length: number = style.length;
    for (let i: number = 0; i <= length; i++) {
        const ch: string = i < length ? style.charAt(i) : ';';
        if (quote) {
            if (ch === quote) {
                quote = '';
            }
            continue;
        }
        if (ch === '"' || ch === '\'') {
            quote = ch;
        } else if (ch === '(') {
            depth++;
        } else if (ch === ')') {
            depth = depth > 0 ? depth - 1 : 0;
        } else if (ch === ';' && depth === 0) {
            const chunk: string = style.slice(start, i);
            start = i + 1;
            const colon: number = chunk.indexOf(':');
            if (colon > 0) {
                const prop: string = chunk.slice(0, colon).trim().toLowerCase();
                const value: string = chunk.slice(colon + 1).trim();
                if (prop && value) {
                    result.push([prop, value]);
                }
            }
        }
    }
    return result;
}

/**
 * Serializes declarations back into a `style` attribute value.
 *
 * @param {StyleDeclarations} declarations - Declarations.
 * @returns {string} Style string (empty when there are no declarations).
 * @hidden
 */
export function serializeStyle(declarations: StyleDeclarations): string {
    const parts: string[] = [];
    for (let i: number = 0; i < declarations.length; i++) {
        parts.push(declarations[i as number][0] + ': ' + declarations[i as number][1]);
    }
    return parts.join('; ');
}

/**
 * Returns the value of a declaration, or an empty string.
 *
 * @param {StyleDeclarations} declarations - Declarations.
 * @param {string} prop - Lower-cased property name.
 * @returns {string} Value.
 * @hidden
 */
export function getDeclaration(declarations: StyleDeclarations, prop: string): string {
    for (let i: number = declarations.length - 1; i >= 0; i--) {
        if (declarations[i as number][0] === prop) {
            return declarations[i as number][1];
        }
    }
    return '';
}

/**
 * Sets or replaces a declaration.
 *
 * @param {StyleDeclarations} declarations - Declarations (mutated).
 * @param {string} prop - Lower-cased property name.
 * @param {string} value - New value.
 * @returns {void}
 * @hidden
 */
export function setDeclaration(declarations: StyleDeclarations, prop: string, value: string): void {
    for (let i: number = 0; i < declarations.length; i++) {
        if (declarations[i as number][0] === prop) {
            declarations[i as number][1] = value;
            return;
        }
    }
    declarations.push([prop, value]);
}

/**
 * Attribute that holds inline styles while the pipeline works on a parsed tree.
 *
 * Every write of the real `style` attribute makes the browser parse the CSS
 * text, and the pipeline rewrites styles in several stages. Large pastes
 * (thousands of table cells) spent most of their time there, so styles are
 * moved to this plain attribute after parsing (`detachStyles`) and moved back
 * once at serialization (`serializeDetached`). Any copy of the attribute that
 * arrives in clipboard content is removed by `detachStyles`.
 * @hidden
 */
export const STYLE_ALIAS: string = 'data-rte-paste-style';

/** Documents whose styles currently live in `STYLE_ALIAS`. */
const DETACHED_DOCUMENTS: WeakSet<Document> = new WeakSet<Document>();

/**
 * Name of the attribute that currently holds the inline style of an element.
 *
 * @param {Element} element - Element.
 * @returns {string} `style`, or `STYLE_ALIAS` while styles are detached.
 * @hidden
 */
export function styleAttrName(element: Element): string {
    const doc: Document | null = element.ownerDocument;
    return doc && DETACHED_DOCUMENTS.has(doc) ? STYLE_ALIAS : 'style';
}

/**
 * Reads the raw inline style text.
 *
 * @param {Element} element - Element.
 * @returns {string | null} Style text, or null when absent.
 * @hidden
 */
export function getStyleAttr(element: Element): string | null {
    return element.getAttribute(styleAttrName(element));
}

/**
 * Writes the raw inline style text.
 *
 * @param {Element} element - Element.
 * @param {string} value - Style text.
 * @returns {void}
 * @hidden
 */
export function setStyleAttr(element: Element, value: string): void {
    element.setAttribute(styleAttrName(element), value);
}

/**
 * Removes the inline style.
 *
 * @param {Element} element - Element.
 * @returns {void}
 * @hidden
 */
export function removeStyleAttr(element: Element): void {
    element.removeAttribute(styleAttrName(element));
}

/**
 * Tests for an inline style.
 *
 * @param {Element} element - Element.
 * @returns {boolean} True when the element has a style.
 * @hidden
 */
export function hasStyleAttr(element: Element): boolean {
    return element.hasAttribute(styleAttrName(element));
}

/**
 * Moves every inline style of a parsed tree into `STYLE_ALIAS`.
 *
 * @param {HTMLElement} root - Root of an inert parsed tree.
 * @returns {void}
 * @hidden
 */
export function detachStyles(root: HTMLElement): void {
    const doc: Document | null = root.ownerDocument;
    if (!doc || DETACHED_DOCUMENTS.has(doc)) {
        return;
    }
    const elements: Element[] = collectElements(root);
    for (let i: number = 0; i < elements.length; i++) {
        const element: Element = elements[i as number];
        if (element.hasAttribute(STYLE_ALIAS)) {
            element.removeAttribute(STYLE_ALIAS);
        }
        const style: string | null = element.getAttribute('style');
        if (style !== null) {
            element.removeAttribute('style');
            element.setAttribute(STYLE_ALIAS, style);
        }
    }
    DETACHED_DOCUMENTS.add(doc);
}

/**
 * Serializes a detached tree, renaming `STYLE_ALIAS` back to `style` in the
 * markup instead of in the DOM (one CSS parse per element saved). The scan is
 * linear and only touches attribute names inside start tags: in serialized
 * HTML a `<` outside a tag is always escaped, and quoted attribute values are
 * skipped.
 *
 * @param {HTMLElement} root - Root passed to `detachStyles`.
 * @returns {string} Inner HTML with `style` attributes.
 * @hidden
 */
export function serializeDetached(root: HTMLElement): string {
    const doc: Document | null = root.ownerDocument;
    const html: string = root.innerHTML;
    if (!doc || !DETACHED_DOCUMENTS.has(doc)) {
        return html;
    }
    DETACHED_DOCUMENTS.delete(doc);
    const needle: string = ' ' + STYLE_ALIAS + '=';
    if (html.indexOf(needle) === -1) {
        return html;
    }
    const out: string[] = [];
    const length: number = html.length;
    let last: number = 0;
    // Next positions of the tokens of interest, recomputed only once passed: linear overall.
    let nextNeedle: number = html.indexOf(needle);
    let nextQuote: number = -1;
    let nextGt: number = -1;
    // `length` marks "no further occurrence", so a cached miss is never searched again.
    const find: (token: string, cached: number, from: number) => number = (token: string, cached: number, from: number): number => {
        if (cached >= from) {
            return cached;
        }
        const found: number = html.indexOf(token, from);
        return found === -1 ? length : found;
    };
    let i: number = 0;
    while (i < length && nextNeedle !== -1) {
        const open: number = html.indexOf('<', i);
        if (open === -1) {
            break;
        }
        let j: number = open + 1;
        while (j < length) {
            nextQuote = find('"', nextQuote, j);
            nextGt = find('>', nextGt, j);
            const quote: number = nextQuote;
            const gt: number = nextGt;
            const segmentEnd: number = Math.min(quote, gt);
            while (nextNeedle !== -1 && nextNeedle < segmentEnd) {
                if (nextNeedle >= j) {
                    out.push(html.slice(last, nextNeedle), ' style=');
                    last = nextNeedle + needle.length;
                }
                nextNeedle = html.indexOf(needle, nextNeedle + 1);
            }
            if (gt <= quote) {
                j = gt;
                break;
            }
            // Skip the quoted attribute value.
            const close: number = html.indexOf('"', quote + 1);
            j = close === -1 ? length : close + 1;
        }
        i = j + 1;
    }
    out.push(html.slice(last));
    return out.join('');
}

/**
 * Reads the style declarations of an element.
 *
 * @param {Element} element - Element.
 * @returns {StyleDeclarations} Declarations.
 * @hidden
 */
export function readStyle(element: Element): StyleDeclarations {
    return parseStyle(getStyleAttr(element) || '');
}

/**
 * Writes declarations to an element, removing the attribute when empty.
 *
 * @param {Element} element - Element.
 * @param {StyleDeclarations} declarations - Declarations.
 * @returns {void}
 * @hidden
 */
export function writeStyle(element: Element, declarations: StyleDeclarations): void {
    if (declarations.length === 0) {
        removeStyleAttr(element);
    } else {
        setStyleAttr(element, serializeStyle(declarations));
    }
}

/**
 * Returns a static array of every element below `root` in document order.
 * Taking a snapshot keeps traversal linear even when stages remove or rename elements.
 *
 * @param {Element} root - Root element.
 * @returns {Element[]} Elements.
 * @hidden
 */
export function collectElements(root: Element): Element[] {
    const list: HTMLCollectionOf<Element> = root.getElementsByTagName('*');
    const result: Element[] = new Array(list.length);
    for (let i: number = 0; i < list.length; i++) {
        result[i as number] = list[i as number];
    }
    return result;
}

/**
 * Replaces an element with its children.
 *
 * @param {Element} element - Element to unwrap.
 * @returns {void}
 * @hidden
 */
export function unwrap(element: Element): void {
    const parent: Node | null = element.parentNode;
    if (!parent) {
        return;
    }
    while (element.firstChild) {
        parent.insertBefore(element.firstChild, element);
    }
    parent.removeChild(element);
}

/**
 * Removes an element and its subtree.
 *
 * @param {Element} element - Element to remove.
 * @returns {void}
 * @hidden
 */
export function removeNode(element: Node): void {
    if (element.parentNode) {
        element.parentNode.removeChild(element);
    }
}

/**
 * Replaces an element with a new element of another tag, moving children and the
 * listed attributes.
 *
 * @param {Element} element - Element to rename.
 * @param {string} tag - New tag name.
 * @param {string[]} [keepAttrs] - Attributes copied to the new element. Defaults to `style`, `class`, `dir`, `title`.
 * @returns {Element} New element.
 * @hidden
 */
export function renameElement(element: Element, tag: string, keepAttrs?: string[]): Element {
    const doc: Document = element.ownerDocument as Document;
    const replacement: Element = doc.createElement(tag);
    const attrs: string[] = keepAttrs || ['style', 'class', 'dir', 'title'];
    for (let i: number = 0; i < attrs.length; i++) {
        const name: string = attrs[i as number] === 'style' ? styleAttrName(element) : attrs[i as number];
        const value: string | null = element.getAttribute(name);
        if (value !== null) {
            replacement.setAttribute(name, value);
        }
    }
    while (element.firstChild) {
        replacement.appendChild(element.firstChild);
    }
    if (element.parentNode) {
        element.parentNode.replaceChild(replacement, element);
    }
    return replacement;
}

/**
 * Wraps the children of `element` into a new child element.
 *
 * @param {Element} element - Parent element.
 * @param {string} tag - Wrapper tag.
 * @returns {Element} Wrapper.
 * @hidden
 */
export function wrapChildren(element: Element, tag: string): Element {
    const wrapper: Element = (element.ownerDocument as Document).createElement(tag);
    while (element.firstChild) {
        wrapper.appendChild(element.firstChild);
    }
    element.appendChild(wrapper);
    return wrapper;
}

/**
 * True when the node contains no visible text and no media/table/rule.
 *
 * @param {Element} element - Element.
 * @returns {boolean} True when empty.
 * @hidden
 */
export function isVisuallyEmpty(element: Element): boolean {
    const text: string = element.textContent || '';
    if (/[^\s\u00a0\u200b\ufeff]/.test(text)) {
        return false;
    }
    return !element.querySelector('img,table,hr,iframe,video,audio,input');
}

/**
 * True when the tag is a block-level tag.
 *
 * @param {Element} element - Element.
 * @returns {boolean} True for block tags.
 * @hidden
 */
export function isBlock(element: Element): boolean {
    return BLOCK_TAGS[element.tagName.toLowerCase()] === true;
}

/**
 * Removes every attribute whose name matches the predicate.
 *
 * @param {Element} element - Element.
 * @param {Function} predicate - Returns true for attributes to remove.
 * @returns {number} Number of removed attributes.
 * @hidden
 */
export function removeAttributes(element: Element, predicate: (name: string) => boolean): number {
    let removed: number = 0;
    if (!element.hasAttributes()) {
        return 0;
    }
    const names: string[] = element.getAttributeNames();
    for (let i: number = names.length - 1; i >= 0; i--) {
        const name: string = names[i as number];
        const lower: string = name.toLowerCase();
        // A detached inline style is still the `style` attribute to callers.
        if (predicate(lower === STYLE_ALIAS ? 'style' : lower)) {
            element.removeAttribute(name);
            removed++;
        }
    }
    return removed;
}

/**
 * Escapes text for safe inclusion in HTML.
 *
 * @param {string} text - Raw text.
 * @returns {string} Escaped text.
 * @hidden
 */
export function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, (ch: string): string => {
        switch (ch) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        default: return '&#39;';
        }
    });
}

/**
 * Per-run cache of style rewrites keyed by tag and input style.
 *
 * @hidden
 */
export type StyleMemo = { [key: string]: string };

/**
 * Applies a pure style transform with memoization. Pasted documents repeat the
 * same inline styles on thousands of elements (table cells, runs), so each
 * distinct `(tag, style)` pair is parsed and rewritten once per stage.
 *
 * @param {Element} element - Element.
 * @param {StyleMemo} memo - Cache owned by the calling stage.
 * @param {Function} transform - Pure transform.
 * @returns {void}
 * @hidden
 */
export function rewriteStyle(element: Element, memo: StyleMemo,
                             transform: (declarations: StyleDeclarations, tag: string) => StyleDeclarations): void {
    const style: string | null = getStyleAttr(element);
    if (style === null) {
        return;
    }
    const tag: string = element.tagName.toLowerCase();
    const key: string = tag + '|' + style;
    let result: string | undefined = memo[key as string];
    if (result === undefined) {
        result = serializeStyle(transform(parseStyle(style), tag));
        memo[key as string] = result;
    }
    if (!result) {
        removeStyleAttr(element);
    } else if (result !== style) {
        setStyleAttr(element, result);
    }
}
