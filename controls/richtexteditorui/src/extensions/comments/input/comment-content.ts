/**
 * Comment content helpers.
 *
 * Renders a stored comment body into the DOM through an allow-list, so markup
 * that came from a provider or another client can never inject scripts,
 * styles or event handlers. Also tells whether a body has visible text.
 */

import { CommentBody } from '../../../controller/interface';

/** Inline tags kept in a rendered comment. Every other element is unwrapped to its children. */
const ALLOWED_TAGS: string[] = ['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE', 'DEL', 'CODE', 'A', 'SPAN'];

/** Elements removed together with their content. */
const DROPPED_TAGS: string[] = ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH'];

/** Link protocols kept on `href`. */
const SAFE_URL: RegExp = /^(https?:|mailto:|tel:|#|\/)/i;

/**
 * Returns `true` when an `href` value is safe to keep.
 *
 * @param {string} href - Raw `href`.
 * @returns {boolean} `true` for http, https, mailto, tel, fragment and relative links.
 * @hidden
 */
export function isSafeUrl(href: string): boolean {
    const value: string = (href || '').trim();
    return value.length > 0 && SAFE_URL.test(value);
}

/**
 * Copies the allowed nodes of `source` into `target`.
 *
 * @param {Node} source - Parsed node.
 * @param {Node} target - Node that receives the clean copy.
 * @param {Document} doc - Document that creates the nodes.
 * @returns {void}
 */
function copyAllowed(source: Node, target: Node, doc: Document): void {
    const children: NodeList = source.childNodes;
    for (let i: number = 0; i < children.length; i++) {
        const node: Node = children[i as number];
        if (node.nodeType === 3) {
            target.appendChild(doc.createTextNode(node.nodeValue));
            continue;
        }
        if (node.nodeType !== 1) {
            continue;
        }
        const element: HTMLElement = node as HTMLElement;
        const tag: string = element.tagName.toUpperCase();
        if (DROPPED_TAGS.indexOf(tag) !== -1) {
            continue;
        }
        if (ALLOWED_TAGS.indexOf(tag) === -1) {
            copyAllowed(element, target, doc);
            continue;
        }
        const clean: HTMLElement = doc.createElement(tag.toLowerCase());
        if (tag === 'A') {
            const href: string = element.getAttribute('href') || '';
            if (isSafeUrl(href)) {
                clean.setAttribute('href', href);
                clean.setAttribute('target', '_blank');
                clean.setAttribute('rel', 'noopener noreferrer');
            }
        }
        copyAllowed(element, clean, doc);
        target.appendChild(clean);
    }
}

/**
 * Renders a comment body into `container`, replacing its children.
 * HTML bodies pass through the allow-list; text bodies are inserted as text.
 *
 * @param {HTMLElement} container - Element that shows the body.
 * @param {CommentBody} content - Stored body.
 * @returns {void}
 * @hidden
 */
export function renderCommentContent(container: HTMLElement, content: CommentBody): void {
    const doc: Document = container.ownerDocument;
    while (container.firstChild) {
        container.removeChild(container.firstChild);
    }
    if (!content) {
        return;
    }
    if (content.format !== 'html') {
        const lines: string[] = (content.value || '').split('\n');
        for (let i: number = 0; i < lines.length; i++) {
            if (i > 0) {
                container.appendChild(doc.createElement('br'));
            }
            container.appendChild(doc.createTextNode(lines[i as number]));
        }
        return;
    }
    const parsed: Document = new DOMParser().parseFromString('<body>' + (content.value || '') + '</body>', 'text/html');
    copyAllowed(parsed.body, container, doc);
}

/**
 * Returns the plain text of a comment body.
 *
 * @param {CommentBody} content - Stored body.
 * @returns {string} Text without markup.
 * @hidden
 */
export function getCommentText(content: CommentBody): string {
    if (!content) {
        return '';
    }
    if (content.format !== 'html') {
        return content.value || '';
    }
    const parsed: Document = new DOMParser().parseFromString('<body>' + (content.value || '') + '</body>', 'text/html');
    return parsed.body.textContent;
}

/**
 * Returns `true` when a body has no visible text, for example `<p></p>` or `<p> </p>`.
 *
 * @param {CommentBody} content - Body to check.
 * @returns {boolean} `true` when the body is empty.
 * @hidden
 */
export function isCommentEmpty(content: CommentBody): boolean {
    return getCommentText(content).replace(/ /g, ' ').trim().length === 0;
}
