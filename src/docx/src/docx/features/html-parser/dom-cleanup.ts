import { _HTMLElement } from './dom-node';

/**
 * Normalizes the HTML source and the parsed tree the way a browser does before the tree is mapped to the document.
 *
 * @private
 */

const TABLE_TAGS: ReadonlySet<string> = new Set<string>(['table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th']);
const SECTION_TAGS: ReadonlyArray<string> = ['tbody', 'thead', 'tfoot'];
const RAW_TEXT_TAGS: ReadonlySet<string> = new Set<string>(['style', 'script']);

/**
 * Inserts the end tags that HTML lets an author leave out in a table (`</td>`, `</th>`, `</tr>`, `</tbody>` ...), so each
 * `<tr>` and `<td>` that follows an unclosed one becomes a sibling instead of a child.
 *
 * @param {string} html - The HTML source.
 * @returns {string} The HTML with the implied table end tags written out.
 * @private
 */
export function closeImpliedTableTags(html: string): string {
    if (!/<(?:td|th|tr|tbody|thead|tfoot)[\s>/]/i.test(html)) {
        return html;
    }
    const tagPattern: RegExp = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)([^>]*)>/g;
    const stack: string[] = [];
    const inserts: Array<{ at: number; text: string }> = [];
    const closeTop: (at: number) => void = (at: number): void => {
        inserts.push({ at: at, text: '</' + stack.pop() + '>' });
    };
    let match: RegExpExecArray | null = tagPattern.exec(html);
    while (match !== null) {
        const name: string = match[2] === undefined ? '' : match[2].toLowerCase();
        const closing: boolean = match[1] === '/';
        if (name === '') {
            match = tagPattern.exec(html);
            continue;
        }
        if (!closing && RAW_TEXT_TAGS.has(name)) {
            const end: number = html.toLowerCase().indexOf('</' + name, tagPattern.lastIndex);
            tagPattern.lastIndex = end < 0 ? html.length : end;
            match = tagPattern.exec(html);
            continue;
        }
        if (TABLE_TAGS.has(name)) {
            if (closing) {
                const open: number = stack.lastIndexOf(name);
                if (open >= 0) {
                    while (stack.length - 1 > open) {
                        closeTop(match.index);
                    }
                    stack.pop();
                }
            } else {
                if (name === 'td' || name === 'th') {
                    while (stack.length > 0 && (stack[stack.length - 1] === 'td' || stack[stack.length - 1] === 'th')) {
                        closeTop(match.index);
                    }
                } else if (name === 'tr' || SECTION_TAGS.indexOf(name) >= 0) {
                    const closes: string[] = name === 'tr' ? ['td', 'th', 'tr'] : ['td', 'th', 'tr', 'tbody', 'thead', 'tfoot'];
                    while (stack.length > 0 && closes.indexOf(stack[stack.length - 1]) >= 0) {
                        closeTop(match.index);
                    }
                }
                if (!match[3].trim().endsWith('/')) {
                    stack.push(name);
                }
            }
        }
        match = tagPattern.exec(html);
    }
    if (inserts.length === 0) {
        return html;
    }
    let out: string = '';
    let last: number = 0;
    for (const insert of inserts) {
        out += html.substring(last, insert.at) + insert.text;
        last = insert.at;
    }
    return out + html.substring(last);
}

const BLOCK_TAGS: ReadonlySet<string> = new Set<string>([
    'body', 'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'td', 'th', 'li', 'blockquote', 'section', 'article',
    'header', 'footer', 'main', 'aside', 'nav', 'dd', 'dt', 'caption', 'figure', 'figcaption', 'address'
]);

const INLINE_WRAPPER_TAGS: ReadonlySet<string> = new Set<string>([
    'span', 'b', 'i', 'u', 'strong', 'em', 'a', 'font', 'small', 'big', 'sub', 'sup', 's', 'strike', 'del', 'ins', 'mark',
    'abbr', 'cite', 'code', 'dfn', 'kbd', 'q', 'samp', 'var', 'time', 'bdo', 'bdi'
]);

const BREAK_KEYS: ReadonlyArray<string> = ['pageBreakBefore', 'pageBreakAfter', 'breakBefore', 'breakAfter', 'pageBreakInside', 'breakInside'];

/**
 * Whether the element asks for a page break through `page-break-before/after` or `break-before/after`:
 * `always` or `page`, as Word does. `auto`, `left`, `right`, `avoid` and `inherit` give an ordinary line break.
 *
 * @param {_HTMLElement} element - The element.
 * @returns {boolean} `true` for a forced page break.
 * @private
 */
export function forcesPageBreak(element: _HTMLElement): boolean {
    const styles: Record<string, string> | undefined = element._styles as Record<string, string> | undefined;
    if (styles === undefined) {
        return false;
    }
    for (const key of ['pageBreakBefore', 'pageBreakAfter', 'breakBefore', 'breakAfter']) {
        // eslint-disable-next-line security/detect-object-injection -- fixed list of CSS property names
        const value: string | undefined = styles[key];
        if (value !== undefined && /^(always|page)$/i.test(value.trim())) {
            return true;
        }
    }
    return false;
}

function isBlank(node: _HTMLElement): boolean {
    return node.tagName === '#text' && (node._text === undefined || node._text.replace(/[^\S\u00A0]+/g, '').length === 0);
}

function removeTrailingBreak(container: _HTMLElement): boolean {
    const children: _HTMLElement[] = container._childNodes;
    for (const child of children.slice().reverse()) {
        if (isBlank(child)) {
            continue;
        }
        const tag: string = child.tagName === undefined ? '' : child.tagName.toLowerCase();
        if (tag === 'br') {
            if (forcesPageBreak(child)) {
                return false;
            }
            container.removeChild(child);
            return true;
        }
        if (INLINE_WRAPPER_TAGS.has(tag)) {
            return removeTrailingBreak(child);
        }
        return false;
    }
    return false;
}

/**
 * Removes the `<br>` that ends a block: it only closes the line and shows nothing after it. A `<br>` that forces a page
 * break is kept.
 *
 * @param {_HTMLElement} root - The root of the tree.
 * @returns {void}
 * @private
 */
export function removeTrailingLineBreaks(root: _HTMLElement): void {
    const tag: string = root.tagName === undefined ? '' : root.tagName.toLowerCase();
    if (BLOCK_TAGS.has(tag)) {
        removeTrailingBreak(root);
    }
    for (const child of root._childNodes.slice()) {
        if (child.tagName !== '#text') {
            removeTrailingLineBreaks(child);
        }
    }
}

/**
 * Replaces an explicit `inherit` of a page break property by the value of the parent element.
 *
 * @param {_HTMLElement} element - The element to resolve.
 * @param {_HTMLElement} parent - The parent element.
 * @returns {void}
 * @private
 */
export function resolveInheritedPageBreaks(element: _HTMLElement, parent?: _HTMLElement): void {
    const styles: Record<string, string> | undefined = element._styles as Record<string, string> | undefined;
    if (styles !== undefined) {
        for (const key of BREAK_KEYS) {
            // eslint-disable-next-line security/detect-object-injection -- fixed list of CSS property names
            const value: string | undefined = styles[key];
            if (value !== undefined && value.trim().toLowerCase() === 'inherit') {
                const inherited: string | undefined = parent !== undefined && parent._styles !== undefined
                    // eslint-disable-next-line security/detect-object-injection
                    ? (parent._styles as Record<string, string>)[key] : undefined;
                if (inherited === undefined || inherited.trim().toLowerCase() === 'inherit') {
                    // eslint-disable-next-line security/detect-object-injection
                    delete styles[key];
                } else {
                    // eslint-disable-next-line security/detect-object-injection
                    styles[key] = inherited;
                }
            }
        }
    }
    for (const child of element._childNodes) {
        if (child.tagName !== '#text') {
            resolveInheritedPageBreaks(child, element);
        }
    }
}

/**
 * Drops the white space a browser collapses at a line edge: at the start of a block or after a `<br>`, and at the end of a
 * block or before a `<br>`. A non-breaking space stays.
 *
 * @param {_HTMLElement} root - The root of the tree.
 * @returns {void}
 * @private
 */
export function trimLineEdgeWhitespace(root: _HTMLElement): void {
    const tag: string = root.tagName === undefined ? '' : root.tagName.toLowerCase();
    if (BLOCK_TAGS.has(tag)) {
        const children: _HTMLElement[] = root._childNodes.slice();
        for (const [i, child] of children.entries()) {
            if (child.tagName !== '#text' || child._text === undefined) {
                continue;
            }
            const previous: _HTMLElement | undefined = i > 0 ? children.slice(i - 1, i)[0] : undefined;
            const next: _HTMLElement | undefined = children.slice(i + 1, i + 2)[0];
            const atStart: boolean = previous === undefined || (previous.tagName !== undefined && previous.tagName.toLowerCase() === 'br');
            const atEnd: boolean = next === undefined || (next.tagName !== undefined && next.tagName.toLowerCase() === 'br');
            let text: string = child._text;
            if (atStart) {
                text = text.replace(/^[ \t\r\n\f]+/, '');
            }
            if (atEnd) {
                text = text.replace(/[ \t\r\n\f]+$/, '');
            }
            if (text !== child._text) {
                if (text.length === 0) {
                    root.removeChild(child);
                } else {
                    child._text = text;
                }
            }
        }
    }
    for (const child of root._childNodes.slice()) {
        if (child.tagName !== '#text') {
            trimLineEdgeWhitespace(child);
        }
    }
}

/**
 * Turns an HTML `id` into a valid Word bookmark name: letters, digits and underscores, starting with a letter or an
 * underscore, at most 40 characters.
 *
 * @param {string} id - The id.
 * @returns {string} The bookmark name.
 * @private
 */
export function toBookmarkName(id: string): string {
    let name: string = id.trim().replace(/[^A-Za-z0-9_]/g, '_');
    if (!/^[A-Za-z_]/.test(name)) {
        name = '_' + name;
    }
    return name.substring(0, 40);
}
