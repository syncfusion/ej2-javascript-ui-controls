/**
 * Common cleanup - source-independent normalization applied to every HTML paste.
 *
 * Rules are declarative (`TAG_RULES`, `ATTRIBUTE_TO_STYLE`, `DROP_ATTR_PATTERNS`)
 * and applied in one linear pass over a snapshot of the elements, followed by an
 * empty-node pass. The stage never relaxes security: anything it produces is
 * still filtered by the final sanitizer.
 *
 * Structural wrappers (`div`, `section`, `article`, ...) are not flattened here: the
 * headless editor maps them to block containers (or unwraps them where the schema
 * has no room for one) and pushes container alignment down to the textblocks.
 * Elements matching a schema-protected selector are never unwrapped or renamed.
 */

import { IPasteContext, IPasteDiagnostics } from './types';
import {
    collectElements, unwrap, renameElement, removeNode, readStyle, writeStyle, StyleDeclarations,
    getDeclaration, setDeclaration, isVisuallyEmpty, removeAttributes, rewriteStyle, StyleMemo
} from './dom-utils';
import { normalizeLengths, fontSizeAttrToPx } from './unit-normalizer';
import { resolveUrl, isHostedUrl } from './url-policy';
import { createProtectedIndex, IProtectedIndex, removeUnprotectedAttributes } from './protected-selectors';

/** Declarative tag rule. */
interface ITagRule {
    /** Rename to this tag (attributes `style`, `dir`, `title` are kept). */
    readonly rename?: string;
    /** Unwrap the element and keep its children. */
    readonly unwrap?: boolean;
    /** Declarations merged into the style of the renamed element (existing declarations win). */
    readonly style?: [string, string][];
}

/** Tag normalization table (rename / unwrap). Special cases are handled in `normalizeTag`. */
const TAG_RULES: { [tag: string]: ITagRule } = {
    strike: { rename: 's' },
    big: { rename: 'span', style: [['font-size', '1.2em']] },
    small: { rename: 'span', style: [['font-size', '0.8em']] },
    tt: { rename: 'code' },
    kbd: { rename: 'code' },
    samp: { rename: 'code' },
    var: { rename: 'em' },
    cite: { rename: 'em' },
    dfn: { rename: 'em' },
    ins: { unwrap: true },
    abbr: { unwrap: true },
    acronym: { unwrap: true },
    time: { unwrap: true },
    data: { unwrap: true },
    label: { unwrap: true },
    nobr: { unwrap: true },
    wbr: { unwrap: true },
    picture: { unwrap: true },
    'o:p': { unwrap: true },
    details: { unwrap: true },
    dl: { unwrap: true },
    // Web pages are often wrapped in a form: keep the content, the controls are dropped by the sanitizer.
    form: { unwrap: true },
    fieldset: { unwrap: true },
    legend: { rename: 'p', style: [['font-weight', 'bold']] },
    address: { rename: 'p' },
    dt: { rename: 'p', style: [['font-weight', 'bold']] },
    dd: { rename: 'p', style: [['margin-left', '40px']] },
    summary: { rename: 'p', style: [['font-weight', 'bold']] }
};

/** Legacy attributes converted to styles before the attributes are dropped. */
const ATTRIBUTE_TO_STYLE: { [attr: string]: string } = {
    align: 'text-align',
    valign: 'vertical-align',
    bgcolor: 'background-color'
};

/** Attributes that never carry meaning once pasted. Checked before the sanitizer. */
const DROP_ATTR_PATTERN: RegExp = /^(id|name|xml:lang|class|data-(mso|docs|sheets|ccp|contrast|ogsc|ogsb|olk|outlook)[a-z0-9-]*|aria-.*|role|tabindex|contenteditable|draggable|spellcheck|x:.*|v:.*|o:.*|w:.*|xmlns.*|paraid|paraeid|eventtype)$/;

/** Inline style values that only describe Office defaults and carry no formatting. */
const DEFAULT_VALUE_PATTERN: RegExp = /^(windowtext|auto|inherit|initial|unset|normal\s*;?)$/i;

/** Block tags that may receive alignment pushed down from a `<center>` wrapper. */
const ALIGNABLE: { [tag: string]: boolean } = {
    p: true, h1: true, h2: true, h3: true, h4: true, h5: true, h6: true, li: true, blockquote: true
};

/** Elements whose `style` is preserved even when other attributes are dropped. */
const KEEP_CLASS_PATTERN: RegExp = /^(language-[a-z0-9+#_-]+)$/i;

/**
 * Normalizes inline style declarations: removes Office-only and vendor
 * properties, converts absolute units to pixels and drops default values.
 * Pure function of `(declarations, tag)`.
 *
 * @param {StyleDeclarations} declarations - Parsed declarations.
 * @param {string} tag - Lower-cased tag name of the element.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {StyleDeclarations} Normalized declarations.
 * @hidden
 */
export function normalizeStyleDeclarations(
    declarations: StyleDeclarations, tag: string, diagnostics: IPasteDiagnostics
): StyleDeclarations {
    const result: StyleDeclarations = [];
    for (let i: number = 0; i < declarations.length; i++) {
        const prop: string = declarations[i as number][0];
        let value: string = declarations[i as number][1];
        if (prop.indexOf('mso-') === 0 || prop.indexOf('-webkit-') === 0 || prop.indexOf('-moz-') === 0 || prop === 'tab-stops' || prop === 'layout-grid-mode') {
            diagnostics.rule('style:drop-vendor');
            continue;
        }
        if (DEFAULT_VALUE_PATTERN.test(value) && (prop === 'color' || prop === 'background-color' || prop === 'background')) {
            continue;
        }
        value = normalizeLengths(value);
        if (prop === 'background' && /^(#[0-9a-f]{3,8}|rgba?\([^)]*\)|[a-z]+)$/i.test(value) && !DEFAULT_VALUE_PATTERN.test(value)) {
            // Single-colour background shorthand (Office/Excel fills) -> background-color.
            result.push(['background-color', value]);
            diagnostics.rule('style:background-shorthand');
            continue;
        }
        if (prop === 'font-weight' && /^(normal|400)$/i.test(value) && (tag === 'b' || tag === 'strong')) {
            continue;
        }
        if (prop === 'text-decoration' && /^none$/i.test(value) && tag === 'u') {
            continue;
        }
        if (prop === 'font-family') {
            value = value.replace(/"/g, '\'');
        }
        result.push([prop, value]);
    }
    return result;
}

/**
 * Normalizes the inline style of one element (see `normalizeStyleDeclarations`).
 *
 * @param {Element} element - Element.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @param {StyleMemo} [memo] - Optional per-run cache.
 * @returns {void}
 * @hidden
 */
export function normalizeElementStyle(element: Element, diagnostics: IPasteDiagnostics, memo?: StyleMemo): void {
    rewriteStyle(element, memo || {}, (declarations: StyleDeclarations, tag: string): StyleDeclarations =>
        normalizeStyleDeclarations(declarations, tag, diagnostics));
}

/**
 * Applies the tag rules and legacy-attribute conversions to one element.
 *
 * @param {Element} element - Element.
 * @param {IPasteContext} context - Paste context.
 * @param {boolean} isProtected - The element matches a schema-protected selector (never unwrapped or renamed).
 * @returns {Element | null} The (possibly replaced) element, or `null` when it was removed/unwrapped.
 */
function normalizeTag(element: Element, context: IPasteContext, isProtected: boolean): Element | null {
    const diagnostics: IPasteDiagnostics = context.diagnostics;
    const tag: string = element.tagName.toLowerCase();
    // Legacy presentational attributes -> styles.
    const attrNames: string[] = Object.keys(ATTRIBUTE_TO_STYLE);
    for (let i: number = 0; i < attrNames.length; i++) {
        const attr: string = attrNames[i as number];
        const value: string | null = element.getAttribute(attr);
        if (value !== null) {
            element.removeAttribute(attr);
            if (value.trim() && !(attr === 'align' && (tag === 'img' || tag === 'table'))) {
                const declarations: StyleDeclarations = readStyle(element);
                if (!getDeclaration(declarations, ATTRIBUTE_TO_STYLE[attr as string])) {
                    setDeclaration(declarations, ATTRIBUTE_TO_STYLE[attr as string], value.trim().toLowerCase() === 'middle' ? 'middle' : value.trim());
                    writeStyle(element, declarations);
                    diagnostics.rule('attr-to-style:' + attr);
                }
            }
        }
    }
    if (isProtected) {
        return element;
    }
    if (tag === 'font') {
        const declarations: StyleDeclarations = readStyle(element);
        const face: string | null = element.getAttribute('face');
        const color: string | null = element.getAttribute('color');
        const size: string | null = element.getAttribute('size');
        if (face && !getDeclaration(declarations, 'font-family')) {
            declarations.push(['font-family', face]);
        }
        if (color && !getDeclaration(declarations, 'color')) {
            declarations.push(['color', color]);
        }
        const px: string = size ? fontSizeAttrToPx(size) : '';
        if (px && !getDeclaration(declarations, 'font-size')) {
            declarations.push(['font-size', px]);
        }
        writeStyle(element, declarations);
        diagnostics.rule('tag:font');
        return renameElement(element, 'span');
    }
    if (tag === 'center') {
        diagnostics.rule('tag:center');
        let pushed: boolean = false;
        for (let child: Element | null = element.firstElementChild; child; child = child.nextElementSibling) {
            if (ALIGNABLE[child.tagName.toLowerCase()]) {
                const declarations: StyleDeclarations = readStyle(child);
                if (!getDeclaration(declarations, 'text-align')) {
                    setDeclaration(declarations, 'text-align', 'center');
                    writeStyle(child, declarations);
                }
                pushed = true;
            }
        }
        if (pushed) {
            unwrap(element);
            return null;
        }
        const replacement: Element = renameElement(element, 'p');
        const declarations: StyleDeclarations = readStyle(replacement);
        setDeclaration(declarations, 'text-align', 'center');
        writeStyle(replacement, declarations);
        return replacement;
    }
    if (tag === 'mark') {
        diagnostics.rule('tag:mark');
        const declarations: StyleDeclarations = readStyle(element);
        if (!getDeclaration(declarations, 'background-color')) {
            declarations.push(['background-color', 'yellow']);
        }
        writeStyle(element, declarations);
        return renameElement(element, 'span');
    }
    if (tag === 'q') {
        diagnostics.rule('tag:q');
        const doc: Document = element.ownerDocument as Document;
        element.insertBefore(doc.createTextNode('\u201c'), element.firstChild);
        element.appendChild(doc.createTextNode('\u201d'));
        unwrap(element);
        return null;
    }
    if (tag === 'bdi' || tag === 'bdo') {
        diagnostics.rule('tag:bidi');
        return renameElement(element, 'span');
    }
    const rule: ITagRule | undefined = TAG_RULES[tag as string];
    if (!rule) {
        return element;
    }
    diagnostics.rule('tag:' + tag);
    if (rule.unwrap) {
        unwrap(element);
        return null;
    }
    const renamed: Element = renameElement(element, rule.rename as string);
    if (rule.style) {
        const declarations: StyleDeclarations = readStyle(renamed);
        for (let i: number = 0; i < rule.style.length; i++) {
            if (!getDeclaration(declarations, rule.style[i as number][0])) {
                declarations.push([rule.style[i as number][0], rule.style[i as number][1]]);
            }
        }
        writeStyle(renamed, declarations);
    }
    return renamed;
}

/**
 * Resolves relative link and image URLs against the source base URL.
 *
 * @param {Element} element - `a` or `img` element.
 * @param {string} baseUrl - Base URL.
 * @returns {void}
 */
function resolveRelativeUrls(element: Element, baseUrl: string): void {
    const tag: string = element.tagName.toLowerCase();
    const attr: string = tag === 'a' ? 'href' : 'src';
    const value: string | null = element.getAttribute(attr);
    if (value === null || !baseUrl) {
        return;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(value.trim()) || (tag === 'a' && value.trim().charAt(0) === '/')) {
        return;
    }
    const resolved: string = resolveUrl(value, baseUrl);
    if (resolved && isHostedUrl(resolved)) {
        element.setAttribute(attr, resolved);
    }
}

/** Structural wrappers whose empty paragraphs follow the same rules as the root. */
const WRAPPER_TAGS: { [tag: string]: boolean } = {
    div: true, section: true, article: true, main: true, header: true, footer: true, aside: true, nav: true
};

/**
 * Removes empty inline wrappers and collapses runs of empty paragraphs.
 *
 * @param {HTMLElement} root - Root element.
 * @param {boolean} removeAllEmptyParagraphs - When true every empty paragraph is removed (Word).
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @param {IProtectedIndex | null} [guard] - Schema-protected selectors; matching wrappers are left to the schema.
 * @returns {void}
 * @hidden
 */
export function removeEmptyNodes(
    root: HTMLElement, removeAllEmptyParagraphs: boolean, diagnostics: IPasteDiagnostics, guard?: IProtectedIndex | null
): void {
    const elements: Element[] = collectElements(root);
    // Reverse order so children are handled before their parents.
    for (let i: number = elements.length - 1; i >= 0; i--) {
        const element: Element = elements[i as number];
        if (!element.parentNode) {
            continue;
        }
        const tag: string = element.tagName.toLowerCase();
        if ((tag === 'span' || tag === 'b' || tag === 'strong' || tag === 'i' || tag === 'em' || tag === 'u' ||
            tag === 's' || tag === 'del' || tag === 'sub' || tag === 'sup' || tag === 'a' || tag === 'font') &&
            !element.firstChild) {
            removeNode(element);
            continue;
        }
        if (tag === 'span' && !element.attributes.length) {
            unwrap(element);
        }
    }
    // Paragraph runs: in the root and inside every structural wrapper, innermost first,
    // so a wrapper emptied by the rules is removed before its parent is checked.
    const wrappers: Element[] = [];
    for (let i: number = 0; i < elements.length; i++) {
        const element: Element = elements[i as number];
        if (element.parentNode && WRAPPER_TAGS[element.tagName.toLowerCase()] && !(guard && guard.matches(element))) {
            wrappers.push(element);
        }
    }
    for (let i: number = wrappers.length - 1; i >= 0; i--) {
        const wrapper: Element = wrappers[i as number];
        if (!wrapper.parentNode) {
            continue;
        }
        collapseEmptyParagraphs(wrapper, removeAllEmptyParagraphs, diagnostics);
        if (isEmptyWrapper(wrapper)) {
            // R9: an empty wrapper is removed. A wrapper holding only a line break
            // (`<div><br></div>`, an email blank line) is kept (R10).
            removeNode(wrapper);
            diagnostics.rule('empty-wrapper');
        }
    }
    collapseEmptyParagraphs(root, removeAllEmptyParagraphs, diagnostics);
}

/**
 * True when a wrapper has no content at all (no text, no element other than empty wrappers).
 * A wrapper whose only content is a `br` is not empty.
 *
 * @param {Element} wrapper - Wrapper.
 * @returns {boolean} True when empty.
 */
function isEmptyWrapper(wrapper: Element): boolean {
    for (let node: Node | null = wrapper.firstChild; node; node = node.nextSibling) {
        if (node.nodeType === 3 && (node.nodeValue || '').replace(/[\s\u00a0\u200b]/g, '')) {
            return false;
        }
        if (node.nodeType === 1) {
            return false;
        }
    }
    return true;
}

/**
 * Removes leading, trailing and repeated empty paragraphs among the children of `parent`
 * (every empty paragraph when `removeAll`), and normalizes the kept ones to `<p><br></p>`.
 *
 * @param {Element} parent - Root or wrapper.
 * @param {boolean} removeAll - Remove every empty paragraph (Word, Outlook).
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {void}
 */
function collapseEmptyParagraphs(parent: Element, removeAll: boolean, diagnostics: IPasteDiagnostics): void {
    let previousEmpty: boolean = true; // leading empty paragraphs are removed
    const paragraphs: Element[] = [];
    for (let child: Element | null = parent.firstElementChild; child; child = child.nextElementSibling) {
        paragraphs.push(child);
    }
    for (let i: number = 0; i < paragraphs.length; i++) {
        const block: Element = paragraphs[i as number];
        const tag: string = block.tagName.toLowerCase();
        if (tag !== 'p') {
            previousEmpty = false;
            continue;
        }
        const empty: boolean = isVisuallyEmpty(block);
        if (empty && (previousEmpty || removeAll)) {
            removeNode(block);
            diagnostics.rule('empty-paragraph');
            continue;
        }
        if (empty) {
            // Normalize to a single editable empty paragraph.
            while (block.firstChild) {
                block.removeChild(block.firstChild);
            }
            block.appendChild((block.ownerDocument as Document).createElement('br'));
        }
        previousEmpty = empty;
    }
    // Trailing empty paragraphs are removed.
    for (let last: Element | null = parent.lastElementChild; last && last.tagName.toLowerCase() === 'p' && isVisuallyEmpty(last);
        last = parent.lastElementChild) {
        removeNode(last);
    }
}

/** Black text color values a source writes for its default text color (tested without whitespace). */
const BASE_TEXT_BLACK: { [value: string]: boolean } = {
    '#000': true, '#000000': true, 'black': true, 'rgb(0,0,0)': true, 'rgba(0,0,0,1)': true
};

/** White values a source writes for its default page color, also white text (tested without whitespace). */
const BASE_WHITE: { [value: string]: boolean } = {
    '#fff': true, '#ffffff': true, 'white': true, 'window': true, 'rgb(255,255,255)': true, 'rgba(255,255,255,1)': true
};

/**
 * Returns true when a colour value is listed in `table` (case and whitespace insensitive).
 *
 * @param {Object} table - Colour lookup table.
 * @param {string} value - CSS colour value.
 * @returns {boolean} True when listed.
 */
function isColourIn(table: { [value: string]: boolean }, value: string): boolean {
    return table[value.replace(/\s+/g, '').toLowerCase() as string] === true;
}

/**
 * Removes the source's base colors so pasted text follows the editor theme.
 *
 * Word, Outlook, Google Docs and web pages write their default black text and white
 * page color explicitly (`color: #000000`, `background-color: #ffffff`). Kept as
 * inline styles, they make text unreadable in a dark theme. Rules:
 * - A white `background-color` is removed on every element.
 * - A black or white text `color` is removed unless the element or one of its
 *   ancestors in the fragment keeps a background color (black text on a yellow
 *   highlight, white text on a dark cell), where the pair is intentional.
 * Other colors are never touched.
 *
 * @param {HTMLElement} root - Root of the inert tree.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {void}
 * @hidden
 */
export function removeBaseColors(root: HTMLElement, diagnostics: IPasteDiagnostics): void {
    let removed: number = 0;
    // Iterative walk (deeply nested clipboard markup must not overflow the call stack).
    const stack: { element: Element; hasBackground: boolean }[] = [];
    for (let child: Element | null = root.lastElementChild; child; child = child.previousElementSibling) {
        stack.push({ element: child, hasBackground: false });
    }
    while (stack.length) {
        const item: { element: Element; hasBackground: boolean } = stack.pop();
        const element: Element = item.element;
        let background: boolean = item.hasBackground;
        const declarations: StyleDeclarations = readStyle(element);
        if (declarations.length) {
            const kept: StyleDeclarations = [];
            let colour: string = '';
            for (let i: number = 0; i < declarations.length; i++) {
                const prop: string = declarations[i as number][0];
                const value: string = declarations[i as number][1].trim();
                const isBackground: boolean = prop === 'background-color' || prop === 'background';
                if (isBackground && isColourIn(BASE_WHITE, value)) {
                    continue;
                }
                if (isBackground) {
                    background = true;
                }
                if (prop === 'color') {
                    colour = value;
                }
                kept.push(declarations[i as number]);
            }
            const dropColour: boolean = !!colour && !background && (isColourIn(BASE_TEXT_BLACK, colour) || isColourIn(BASE_WHITE, colour));
            const finalDeclarations: StyleDeclarations = dropColour ?
                kept.filter((declaration: [string, string]): boolean => declaration[0] !== 'color') : kept;
            if (finalDeclarations.length !== declarations.length) {
                removed += declarations.length - finalDeclarations.length;
                writeStyle(element, finalDeclarations);
            }
        }
        for (let child: Element | null = element.lastElementChild; child; child = child.previousElementSibling) {
            stack.push({ element: child, hasBackground: background });
        }
    }
    if (removed) {
        diagnostics.rule('base-colors');
    }
}

/**
 * Runs the common cleanup stage.
 *
 * @param {HTMLElement} root - Root of the inert tree.
 * @param {IPasteContext} context - Paste context.
 * @param {boolean} [removeAllEmptyParagraphs] - Remove every empty paragraph instead of collapsing runs.
 * @returns {void}
 * @hidden
 */
export function runCommonCleanup(root: HTMLElement, context: IPasteContext, removeAllEmptyParagraphs?: boolean): void {
    const diagnostics: IPasteDiagnostics = context.diagnostics;
    const baseUrl: string = context.clipboard.baseUrl;
    const interchange: NodeListOf<Element> = root.querySelectorAll('br.Apple-interchange-newline');
    for (let i: number = 0; i < interchange.length; i++) {
        removeNode(interchange[i as number]);
    }
    const elements: Element[] = collectElements(root);
    const styleMemo: StyleMemo = {};
    const guard: IProtectedIndex | null = createProtectedIndex(context.protectedSelectors);
    for (let i: number = 0; i < elements.length; i++) {
        let element: Element | null = elements[i as number];
        if (!element.parentNode) {
            continue;
        }
        const isProtected: boolean = !!guard && guard.matches(element);
        element = normalizeTag(element, context, isProtected);
        if (!element) {
            continue;
        }
        const tag: string = element.tagName.toLowerCase();
        const cls: string = element.getAttribute('class') || '';
        // The editor's own video markup keeps its `e-video-*` classes: they carry the alignment and wrap
        // of a copied video. The sanitizer later drops any other class.
        const keepVideoClass: boolean = (tag === 'figure' || tag === 'video' || tag === 'figcaption') && /(^|\s)e-video-/.test(cls);
        const drop: (name: string) => boolean = (name: string): boolean => DROP_ATTR_PATTERN.test(name) &&
            !(name === 'class' && ((tag === 'code' || tag === 'pre') && KEEP_CLASS_PATTERN.test(cls.trim()) || keepVideoClass));
        if (isProtected) {
            removeUnprotectedAttributes(element, guard as IProtectedIndex, drop);
        } else {
            removeAttributes(element, drop);
        }
        normalizeElementStyle(element, diagnostics, styleMemo);
        if (tag === 'a' || tag === 'img') {
            resolveRelativeUrls(element, baseUrl);
        }
    }
    removeBaseColors(root, diagnostics);
    removeEmptyNodes(root, !!removeAllEmptyParagraphs, diagnostics, guard);
}
