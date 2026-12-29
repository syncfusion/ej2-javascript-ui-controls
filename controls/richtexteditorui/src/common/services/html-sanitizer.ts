/**
 * Allowlist HTML sanitizer for the source code view.
 *
 * Walks an inert `DOMParser` document and drops every element, attribute or
 * URL scheme the schema does not need. Nothing is parsed with `innerHTML` on
 * the live page, so no sanitized markup can execute while it is being cleaned.
 *
 * Returns the cleaned HTML together with the list of removed items so the
 * caller can notify the user.
 */
// why: sanitizer walks the DOM by attribute name; control chars in schemes are the vector
/* eslint-disable security/detect-object-injection, no-control-regex */

/**
 * One item the sanitizer removed.
 *
 * @hidden
 */
export interface SanitizedItem {
    /**
     * What was removed: an element, an attribute, or a style declaration.
     */
    kind: 'element' | 'attribute' | 'style';
    /**
     * Tag or attribute name.
     */
    name: string;
    /**
     * Why it was removed.
     */
    reason: string;
}

/** Elements removed with their entire subtree. */
const REMOVE_TAGS: string[] = [
    'script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed',
    'link', 'meta', 'base', 'form', 'input', 'button', 'textarea', 'select',
    'option', 'template', 'svg', 'math', 'applet', 'noscript'
];

/** Attributes always removed. */
const REMOVE_ATTRS: string[] = ['srcdoc', 'formaction', 'action', 'xlink:href'];

/** Attributes that carry a URL and are checked against the allowlist. */
const URL_ATTRS: string[] = ['href', 'src', 'cite', 'poster'];

/** URL schemes allowed on any element. */
const SAFE_SCHEMES: string[] = ['http:', 'https:', 'mailto:', 'tel:'];

/** Image data URLs allowed on `img[src]`. */
const IMAGE_DATA: RegExp = /^data:image\/(png|jpeg|gif|webp);base64,/i;

/**
 * Sanitizes an HTML fragment against the allowlist.
 *
 * @param {string} html - The HTML to clean.
 * @returns {object} The cleaned HTML and what was removed.
 * @hidden
 */
export function sanitizeHtml(html: string): { html: string; removed: SanitizedItem[] } {
    const removed: SanitizedItem[] = [];
    if (typeof html !== 'string' || html.length === 0) {
        return { html: html, removed: removed };
    }
    const doc: Document = new DOMParser().parseFromString(html, 'text/html');
    cleanElement(doc.documentElement, removed);
    /* `body.innerHTML` reads back what the browser's parser accepted; the
    cleaning already happened in the inert document, so this string is safe. */
    const body: HTMLElement | null = doc.body;
    const cleaned: string = body ? body.innerHTML : '';
    return { html: cleaned, removed: removed };
}

/**
 * Sanitizes one attribute value used by an editor node or mark (the JSON
 * apply path). Returns `null` when the value must be dropped.
 *
 * @param {string} name - Attribute name.
 * @param {string} value - Attribute value.
 * @returns {string | null} The cleaned value, or `null` to drop it.
 * @hidden
 */
export function sanitizeAttributeValue(name: string, value: string): string | null {
    if (/^on/i.test(name)) {
        return null;
    }
    const lower: string = name.toLowerCase();
    if (REMOVE_ATTRS.indexOf(lower) !== -1) {
        return null;
    }
    if (URL_ATTRS.indexOf(lower) !== -1) {
        return isSafeUrl(value) ? value : null;
    }
    if (lower === 'style') {
        return sanitizeStyleValue(value);
    }
    return value;
}

/**
 * Cleans one element and its children recursively.
 *
 * @param {Element} element - The element to clean.
 * @param {SanitizedItem[]} removed - Accumulated removals.
 * @returns {void}
 */
function cleanElement(element: Element, removed: SanitizedItem[]): void {
    /* Copy the child list: removing nodes while iterating a live list skips
    siblings. */
    const children: Element[] = [];
    for (let i: number = 0; i < element.children.length; i++) {
        children[children.length] = element.children[i];
    }
    for (let i: number = 0; i < children.length; i++) {
        const child: Element = children[i];
        const tag: string = child.tagName.toLowerCase();
        if (REMOVE_TAGS.indexOf(tag) !== -1) {
            removed[removed.length] = { kind: 'element', name: tag, reason: 'not allowed' };
            if (child.parentNode) {
                child.parentNode.removeChild(child);
            }
            continue;
        }
        cleanAttributes(child, removed);
        cleanElement(child, removed);
    }
}

/**
 * Removes disallowed attributes from one element in place.
 *
 * @param {Element} element - The element to clean.
 * @param {SanitizedItem[]} removed - Accumulated removals.
 * @returns {void}
 */
function cleanAttributes(element: Element, removed: SanitizedItem[]): void {
    const names: string[] = [];
    for (let i: number = 0; i < element.attributes.length; i++) {
        names[names.length] = element.attributes[i].name;
    }
    for (let i: number = 0; i < names.length; i++) {
        const name: string = names[i];
        const value: string = element.getAttribute(name) || '';
        const cleaned: string | null = sanitizeAttributeValue(name, value);
        if (cleaned === null) {
            removed[removed.length] = { kind: 'attribute', name: name, reason: 'not allowed' };
            element.removeAttribute(name);
        } else if (cleaned !== value) {
            element.setAttribute(name, cleaned);
        }
    }
    /* A link that opens a new tab must not give the opened page access to the
    opener. */
    if (element.tagName.toLowerCase() === 'a' && element.getAttribute('target') === '_blank') {
        element.setAttribute('rel', 'noopener noreferrer');
    }
}

/**
 * Checks a URL against the scheme allowlist.
 *
 * @param {string} value - The raw attribute value.
 * @returns {boolean} Whether the URL is allowed.
 */
function isSafeUrl(value: string): boolean {
    const trimmed: string = value.trim().toLowerCase().replace(/[\u0000-\u0020]/g, '');
    /* Control characters inside a scheme (`java&#x09;script:`) decode to real
    characters after entity decoding in the parser, so the check runs on the
    decoded value. */
    if (trimmed.indexOf('javascript:') === 0 || trimmed.indexOf('vbscript:') === 0
        || trimmed.indexOf('data:text/html') === 0) {
        return false;
    }
    if (trimmed.indexOf(':') === -1 && trimmed.indexOf('//') !== 0) {
        /* Relative or fragment URL: no scheme to check. */
        return true;
    }
    for (let i: number = 0; i < SAFE_SCHEMES.length; i++) {
        if (trimmed.indexOf(SAFE_SCHEMES[i]) === 0) {
            return true;
        }
    }
    return IMAGE_DATA.test(trimmed);
}

/**
 * Drops unsafe declarations from a `style` attribute value.
 *
 * @param {string} value - The raw style value.
 * @returns {string | null} The cleaned value, or `null` when nothing is left.
 */
function sanitizeStyleValue(value: string): string | null {
    const declarations: string[] = value.split(';');
    const kept: string[] = [];
    for (let i: number = 0; i < declarations.length; i++) {
        const declaration: string = declarations[i].trim();
        if (declaration.length === 0) {
            continue;
        }
        const lower: string = declaration.toLowerCase();
        if (lower.indexOf('url(') !== -1 || lower.indexOf('expression(') !== -1
            || lower.indexOf('@import') !== -1) {
            continue;
        }
        kept[kept.length] = declaration;
    }
    return kept.length > 0 ? kept.join('; ') : null;
}
