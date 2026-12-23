/**
 * Helpers shared by several source normalizers. Each helper is a pure DOM
 * transform on the inert tree and records the rule it applied.
 */

import { IPasteDiagnostics } from '../pipeline/types';
import {
    collectElements, unwrap, removeNode, readStyle, writeStyle, StyleDeclarations, getDeclaration,
    setDeclaration, renameElement, isBlock, getStyleAttr
} from '../pipeline/dom-utils';
import { normalizeLengths } from '../pipeline/unit-normalizer';

/**
 * Removes 1x1 (or smaller) images, which are tracking pixels in emails and web pages.
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {void}
 * @hidden
 */
export function removeTrackingPixels(root: HTMLElement, diagnostics: IPasteDiagnostics): void {
    const images: HTMLCollectionOf<HTMLImageElement> = root.getElementsByTagName('img');
    for (let i: number = images.length - 1; i >= 0; i--) {
        const img: HTMLImageElement = images[i as number];
        const declarations: StyleDeclarations = readStyle(img);
        const width: number = parseFloat(img.getAttribute('width') || getDeclaration(declarations, 'width') || '');
        const height: number = parseFloat(img.getAttribute('height') || getDeclaration(declarations, 'height') || '');
        const hidden: boolean = getDeclaration(declarations, 'display') === 'none' || getDeclaration(declarations, 'visibility') === 'hidden';
        if (hidden || (width >= 0 && width <= 2 && height >= 0 && height <= 2)) {
            removeNode(img);
            diagnostics.rule('tracking-pixel');
        }
    }
}

/**
 * Removes elements hidden with inline styles (`display:none`, `visibility:hidden`) or `hidden`.
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {void}
 * @hidden
 */
export function removeHiddenElements(root: HTMLElement, diagnostics: IPasteDiagnostics): void {
    const elements: Element[] = collectElements(root);
    for (let i: number = 0; i < elements.length; i++) {
        const element: Element = elements[i as number];
        if (!element.parentNode) {
            continue;
        }
        if (element.hasAttribute('hidden')) {
            removeNode(element);
            diagnostics.rule('hidden-element');
            continue;
        }
        const style: string = getStyleAttr(element);
        if (style && /display\s*:\s*none|visibility\s*:\s*hidden/i.test(style)) {
            removeNode(element);
            diagnostics.rule('hidden-element');
        }
    }
}

/**
 * Splits a `font` shorthand into `[prefix, size, family]` with a linear token
 * scan (style, weight and variant keywords before the size; an optional
 * `/line-height` after it; the family list last).
 *
 * @param {string} font - Shorthand value.
 * @returns {string[] | null} `[unused, prefix, size, family]`, or null when no size is present.
 */
function splitFontShorthand(font: string): string[] | null {
    const tokens: string[] = font.trim().replace(/\s*\/\s*/g, '/').split(/\s+/);
    for (let i: number = 0; i < tokens.length - 1; i++) {
        const sizePart: string = tokens[i as number].split('/')[0];
        if (/^\d*\.?\d+(px|pt|em|rem|%)$/i.test(sizePart)) {
            return [font, tokens.slice(0, i).join(' '), sizePart, tokens.slice(i + 1).join(' ')];
        }
    }
    return null;
}

/**
 * Expands the `font` shorthand (`font: bold 12px Helvetica`) into longhands so
 * the style allowlist and the schema can read the size and family.
 *
 * @param {Element} element - Element.
 * @returns {void}
 * @hidden
 */
export function expandFontShorthand(element: Element): void {
    const declarations: StyleDeclarations = readStyle(element);
    const font: string = getDeclaration(declarations, 'font');
    if (!font) {
        return;
    }
    const match: string[] | null = splitFontShorthand(font);
    const result: StyleDeclarations = [];
    for (let i: number = 0; i < declarations.length; i++) {
        if (declarations[i as number][0] !== 'font') {
            result.push(declarations[i as number]);
        }
    }
    if (match) {
        const prefix: string = match[1].toLowerCase();
        if (/\bbold\b|\b[6-9]00\b/.test(prefix) && !getDeclaration(result, 'font-weight')) {
            result.push(['font-weight', 'bold']);
        }
        if (/\bitalic\b/.test(prefix) && !getDeclaration(result, 'font-style')) {
            result.push(['font-style', 'italic']);
        }
        if (!getDeclaration(result, 'font-size')) {
            result.push(['font-size', normalizeLengths(match[2])]);
        }
        if (!getDeclaration(result, 'font-family')) {
            result.push(['font-family', match[3].trim()]);
        }
    }
    writeStyle(element, result);
}

/**
 * Converts the whitespace of elements styled `white-space: pre*` into
 * non-breaking spaces so it survives HTML whitespace collapsing, then drops the declaration.
 *
 * @param {HTMLElement} root - Root element.
 * @returns {void}
 * @hidden
 */
export function preservePreWhitespace(root: HTMLElement): void {
    const elements: Element[] = collectElements(root);
    for (let i: number = 0; i < elements.length; i++) {
        const element: Element = elements[i as number];
        const tag: string = element.tagName.toLowerCase();
        if (tag === 'pre' || tag === 'code') {
            continue;
        }
        const declarations: StyleDeclarations = readStyle(element);
        const whiteSpace: string = getDeclaration(declarations, 'white-space');
        if (!/^pre/.test(whiteSpace)) {
            continue;
        }
        const doc: Document = element.ownerDocument as Document;
        const walker: TreeWalker = doc.createTreeWalker(element, 4);
        const texts: Text[] = [];
        while (walker.nextNode()) {
            texts.push(walker.currentNode as Text);
        }
        for (let t: number = 0; t < texts.length; t++) {
            const value: string = texts[t as number].nodeValue || '';
            if (/\t| {2}|^ | $/.test(value)) {
                texts[t as number].nodeValue = value.replace(/\t/g, '\u00a0\u00a0\u00a0\u00a0')
                    .replace(/ {2,}/g, (run: string): string => run.replace(/ /g, '\u00a0'))
                    .replace(/^ /, '\u00a0').replace(/ $/, '\u00a0');
            }
        }
        const kept: StyleDeclarations = [];
        for (let d: number = 0; d < declarations.length; d++) {
            if (declarations[d as number][0] !== 'white-space') {
                kept.push(declarations[d as number]);
            }
        }
        writeStyle(element, kept);
    }
}

/**
 * Converts inline formatting expressed as CSS on spans into semantic elements
 * (`<strong>`, `<em>`, `<u>`, `<s>`, `<sup>`, `<sub>`), removing the declarations.
 *
 * @param {Element} element - Span.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {void}
 * @hidden
 */
export function semanticizeSpan(element: Element, diagnostics: IPasteDiagnostics): void {
    const declarations: StyleDeclarations = readStyle(element);
    if (declarations.length === 0) {
        return;
    }
    const wrappers: string[] = [];
    const kept: StyleDeclarations = [];
    for (let i: number = 0; i < declarations.length; i++) {
        const prop: string = declarations[i as number][0];
        const value: string = declarations[i as number][1].toLowerCase();
        if (prop === 'font-weight') {
            if (value === 'bold' || value === 'bolder' || parseInt(value, 10) >= 600) {
                wrappers.push('strong');
            }
            continue;
        }
        if (prop === 'font-style') {
            if (value === 'italic' || value === 'oblique') {
                wrappers.push('em');
            }
            continue;
        }
        if (prop === 'text-decoration' || prop === 'text-decoration-line') {
            if (value.indexOf('underline') !== -1) {
                wrappers.push('u');
            }
            if (value.indexOf('line-through') !== -1) {
                wrappers.push('s');
            }
            continue;
        }
        if (prop === 'vertical-align' && (value === 'super' || value === 'sub')) {
            wrappers.push(value === 'super' ? 'sup' : 'sub');
            continue;
        }
        kept.push(declarations[i as number]);
    }
    if (!wrappers.length) {
        return;
    }
    writeStyle(element, kept);
    const doc: Document = element.ownerDocument as Document;
    let inner: Element = element;
    for (let w: number = 0; w < wrappers.length; w++) {
        const wrapper: Element = doc.createElement(wrappers[w as number]);
        while (inner.firstChild) {
            wrapper.appendChild(inner.firstChild);
        }
        inner.appendChild(wrapper);
        inner = wrapper;
    }
    diagnostics.rule('semantic-inline');
}

/**
 * Merges adjacent sibling lists of the same type into one list.
 *
 * @param {HTMLElement} root - Root element.
 * @returns {void}
 * @hidden
 */
export function mergeAdjacentLists(root: HTMLElement): void {
    const lists: Element[] = [];
    const found: NodeListOf<Element> = root.querySelectorAll('ul,ol');
    for (let i: number = 0; i < found.length; i++) {
        lists.push(found[i as number]);
    }
    for (let i: number = lists.length - 1; i >= 0; i--) {
        const list: Element = lists[i as number];
        if (!list.parentNode) {
            continue;
        }
        let previous: Node | null = list.previousSibling;
        while (previous && previous.nodeType === 3 && !(previous.nodeValue || '').trim()) {
            previous = previous.previousSibling;
        }
        if (previous && previous.nodeType === 1 && (previous as Element).tagName === list.tagName &&
            (previous as Element).getAttribute('data-type') === list.getAttribute('data-type')) {
            while (list.firstChild) {
                previous.appendChild(list.firstChild);
            }
            removeNode(list);
        }
    }
}

/**
 * Flattens layout tables (borderless tables whose rows each hold a single cell,
 * used by email signatures and OneNote outlines) into their block content.
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @param {boolean} requireBorderless - When false, any single-column table is flattened.
 * @returns {void}
 * @hidden
 */
export function flattenLayoutTables(root: HTMLElement, diagnostics: IPasteDiagnostics, requireBorderless: boolean): void {
    const tables: HTMLCollectionOf<HTMLTableElement> = root.getElementsByTagName('table');
    const snapshot: HTMLTableElement[] = [];
    for (let i: number = 0; i < tables.length; i++) {
        snapshot.push(tables[i as number]);
    }
    // Innermost first so nested layout tables collapse completely.
    for (let i: number = snapshot.length - 1; i >= 0; i--) {
        const table: HTMLTableElement = snapshot[i as number];
        if (!table.parentNode) {
            continue;
        }
        const rows: HTMLCollectionOf<HTMLTableRowElement> = table.rows;
        let singleColumn: boolean = rows.length > 0;
        for (let r: number = 0; r < rows.length && singleColumn; r++) {
            singleColumn = rows[r as number].cells.length === 1;
        }
        if (!singleColumn) {
            continue;
        }
        if (requireBorderless) {
            const border: string = (table.getAttribute('border') || '0').trim();
            const style: string = (getStyleAttr(table) || '').toLowerCase();
            if (border !== '0' && border !== '') {
                continue;
            }
            if (/border(-width)?\s*:\s*[^;]*[1-9]/.test(style) && !/border\s*:\s*none/.test(style)) {
                continue;
            }
        }
        const doc: Document = table.ownerDocument as Document;
        const fragment: DocumentFragment = doc.createDocumentFragment();
        for (let r: number = 0; r < rows.length; r++) {
            const cell: HTMLTableCellElement = rows[r as number].cells[0];
            let hasBlock: boolean = false;
            for (let child: Element | null = cell.firstElementChild; child; child = child.nextElementSibling) {
                if (isBlock(child)) {
                    hasBlock = true;
                    break;
                }
            }
            if (hasBlock) {
                while (cell.firstChild) {
                    fragment.appendChild(cell.firstChild);
                }
            } else if ((cell.textContent || '').trim() || cell.querySelector('img')) {
                const paragraph: Element = doc.createElement('p');
                while (cell.firstChild) {
                    paragraph.appendChild(cell.firstChild);
                }
                fragment.appendChild(paragraph);
            }
        }
        (table.parentNode as Node).replaceChild(fragment, table);
        diagnostics.rule('layout-table');
    }
}

/**
 * Converts list items that contain a checkbox (`<input type=checkbox>`), or carry
 * checklist classes/roles, into the editor task-list structure.
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {void}
 * @hidden
 */
export function convertChecklists(root: HTMLElement, diagnostics: IPasteDiagnostics): void {
    const lists: NodeListOf<Element> = root.querySelectorAll('ul,ol');
    for (let i: number = 0; i < lists.length; i++) {
        const list: Element = lists[i as number];
        const items: Element[] = [];
        for (let child: Element | null = list.firstElementChild; child; child = child.nextElementSibling) {
            if (child.tagName.toLowerCase() === 'li') {
                items.push(child);
            }
        }
        if (!items.length) {
            continue;
        }
        const states: (boolean | null)[] = [];
        let isChecklist: boolean = true;
        for (let k: number = 0; k < items.length && isChecklist; k++) {
            const state: boolean | null = readCheckState(items[k as number], list);
            states.push(state);
            isChecklist = state !== null;
        }
        if (!isChecklist) {
            continue;
        }
        let taskList: Element = list;
        if (list.tagName.toLowerCase() !== 'ul') {
            taskList = renameElement(list, 'ul', []);
        }
        taskList.setAttribute('data-type', 'taskList');
        let index: number = 0;
        for (let child: Element | null = taskList.firstElementChild; child; child = child.nextElementSibling) {
            if (child.tagName.toLowerCase() !== 'li') {
                continue;
            }
            const box: Element | null = child.querySelector('input[type="checkbox"]');
            if (box) {
                removeNode(box);
            }
            child.setAttribute('data-type', 'taskItem');
            child.setAttribute('data-checked', states[index++] ? 'true' : 'false');
        }
        diagnostics.rule('checklist');
    }
}

/**
 * Reads the checked state of a checklist item, or `null` when the item is not a checklist item.
 *
 * @param {Element} item - List item.
 * @param {Element} list - Parent list.
 * @returns {boolean | null} State.
 */
function readCheckState(item: Element, list: Element): boolean | null {
    const box: Element | null = item.querySelector('input[type="checkbox"]');
    if (box) {
        return box.hasAttribute('checked');
    }
    const role: string = (item.getAttribute('role') || '').toLowerCase();
    if (role === 'checkbox') {
        return (item.getAttribute('aria-checked') || '').toLowerCase() === 'true';
    }
    const itemClass: string = (item.getAttribute('class') || '').toLowerCase();
    const listClass: string = (list.getAttribute('class') || '').toLowerCase();
    if (/checklist|task/.test(listClass) || /(^|\s)(un)?checked(\s|$)/.test(itemClass)) {
        if (/(^|\s)checked(\s|$)|done|completed/.test(itemClass)) {
            return true;
        }
        if (/(^|\s)unchecked(\s|$)|todo/.test(itemClass) || /checklist|task/.test(listClass)) {
            return false;
        }
    }
    return null;
}

/**
 * Removes the left margin a source uses to draw list depth (`margin-left: 36pt` on a
 * level-2 item). Once the list is nested, the editor's own list indent shows the depth,
 * so keeping the margin would indent the item twice.
 *
 * @param {Element} li - List item.
 * @returns {void}
 */
function removeListItemIndent(li: Element): void {
    const declarations: StyleDeclarations = readStyle(li);
    if (!declarations.length) {
        return;
    }
    const kept: StyleDeclarations = declarations.filter((declaration: [string, string]): boolean =>
        declaration[0] !== 'margin-left' && declaration[0] !== 'margin-inline-start');
    if (kept.length !== declarations.length) {
        writeStyle(li, kept);
    }
}

/**
 * Rebuilds nesting for flat lists that express depth with `aria-level` (Google Docs).
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {void}
 * @hidden
 */
export function nestByAriaLevel(root: HTMLElement, diagnostics: IPasteDiagnostics): void {
    const items: NodeListOf<Element> = root.querySelectorAll('li[aria-level]');
    if (!items.length) {
        return;
    }
    const doc: Document = root.ownerDocument as Document;
    // Collect top-level runs of sibling lists containing aria-level items.
    const lists: Element[] = [];
    const seen: Element[] = [];
    for (let i: number = 0; i < items.length; i++) {
        const list: Element | null = items[i as number].parentElement;
        if (list && seen.indexOf(list) === -1) {
            seen.push(list);
            lists.push(list);
        }
    }
    const stack: { level: number; list: Element; lastItem: Element | null }[] = [];
    let previousList: Element | null = null;
    for (let i: number = 0; i < lists.length; i++) {
        const list: Element = lists[i as number];
        const contiguous: boolean = !!previousList && nextElement(previousList) === list;
        if (!contiguous) {
            stack.length = 0;
        }
        const children: Element[] = [];
        for (let child: Element | null = list.firstElementChild; child; child = child.nextElementSibling) {
            children.push(child);
        }
        for (let c: number = 0; c < children.length; c++) {
            const li: Element = children[c as number];
            const level: number = Math.max(1, parseInt(li.getAttribute('aria-level') || '1', 10) || 1);
            while (stack.length && stack[stack.length - 1].level > level) {
                stack.pop();
            }
            if (!stack.length) {
                stack.push({ level: level, list: list, lastItem: null });
            } else if (stack[stack.length - 1].level < level) {
                const lastItem: Element | null = stack[stack.length - 1].lastItem;
                if (lastItem && lastItem !== li) {
                    const nested: Element = doc.createElement(list.tagName.toLowerCase());
                    const listStyle: string = getDeclaration(readStyle(li), 'list-style-type');
                    if (listStyle) {
                        const decls: StyleDeclarations = [];
                        setDeclaration(decls, 'list-style-type', listStyle);
                        writeStyle(nested, decls);
                    }
                    lastItem.appendChild(nested);
                    stack.push({ level: level, list: nested, lastItem: null });
                } else {
                    stack.push({ level: level, list: list, lastItem: null });
                }
            }
            let frame: { level: number; list: Element; lastItem: Element | null } = stack[stack.length - 1];
            if (frame.level === level && frame.list.tagName !== list.tagName) {
                // Same level, other list type (bullets followed by numbers): start a new list.
                stack.pop();
                const parent: { level: number; list: Element; lastItem: Element | null } | undefined = stack[stack.length - 1];
                let target: Element = list;
                if (parent && parent.lastItem) {
                    target = doc.createElement(list.tagName.toLowerCase());
                    parent.lastItem.appendChild(target);
                }
                frame = { level: level, list: target, lastItem: null };
                stack.push(frame);
            }
            if (li.parentNode !== frame.list || frame.list.lastElementChild !== li) {
                frame.list.appendChild(li);
            }
            frame.lastItem = li;
            li.removeAttribute('aria-level');
            removeListItemIndent(li);
        }
        if (!list.firstElementChild) {
            removeNode(list);
        } else {
            previousList = list;
        }
        diagnostics.rule('list:aria-level');
    }
}

/**
 * Returns the next element sibling, skipping whitespace text.
 *
 * @param {Element} element - Element.
 * @returns {Element | null} Next element.
 */
function nextElement(element: Element): Element | null {
    return element.nextElementSibling;
}

/**
 * Unwraps elements matching a predicate.
 *
 * @param {HTMLElement} root - Root element.
 * @param {Function} predicate - Predicate.
 * @returns {number} Number of unwrapped elements.
 * @hidden
 */
export function unwrapWhere(root: HTMLElement, predicate: (element: Element) => boolean): number {
    const elements: Element[] = collectElements(root);
    let count: number = 0;
    for (let i: number = elements.length - 1; i >= 0; i--) {
        if (elements[i as number].parentNode && predicate(elements[i as number])) {
            unwrap(elements[i as number]);
            count++;
        }
    }
    return count;
}
