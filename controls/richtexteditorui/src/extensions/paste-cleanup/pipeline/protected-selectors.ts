/**
 * Protected selectors - elements the editor schema recognizes by class or attribute.
 *
 * The headless editor reports the parse-rule selectors that depend on a class or an
 * attribute (`div[data-type="callout"]`, an application's `div.e-note`). Elements
 * matching one of them are never unwrapped or renamed by the cleanup stages, and
 * the attributes and classes those selectors use survive attribute filtering, so the
 * schema still recognizes the node after a paste.
 *
 * Safety rules (never relaxed by a selector):
 * - `on*` handlers, `style` and URL-bearing attributes are never protected (styles keep
 *   using the style allowlist; URLs keep their per-tag rules).
 * - Only class tokens named by a selector are kept, and each must match `^[A-Za-z_][\w-]*$`.
 */

import { IProtectedSelectors } from './types';

/** Attributes that carry URLs or script and are never protected. */
const UNSAFE_PROTECTED_ATTR: RegExp = /^(on.*|style|href|src|srcset|srcdoc|action|formaction|xlink:href|poster|background|lowsrc|dynsrc|cite|longdesc|data|codebase|manifest|ping)$/i;

/** A class token that may be kept. */
const CLASS_TOKEN: RegExp = /^[A-Za-z_][\w-]*$/;

/**
 * Compiled view of the protected selectors.
 * @hidden
 */
export interface IProtectedIndex {
    /** True when the element matches one of the selectors. */
    matches(element: Element): boolean;
    /** True when `name` is a protected attribute of the (matching) element. */
    keepsAttribute(element: Element, name: string): boolean;
    /** The class attribute value reduced to protected tokens (empty when none). */
    filterClass(element: Element, value: string): string;
}

/** Compiled indexes per selector object (the editor returns the same object per schema). */
const CACHE: WeakMap<IProtectedSelectors, IProtectedIndex> = new WeakMap<IProtectedSelectors, IProtectedIndex>();

/**
 * Returns the tag a selector applies to (`*` when it has none).
 *
 * @param {string} selector - Selector.
 * @returns {string} Lower-cased tag or `*`.
 */
function selectorTag(selector: string): string {
    const match: RegExpMatchArray | null = /^([a-zA-Z][a-zA-Z0-9-]*)/.exec(selector.trim());
    return match ? match[1].toLowerCase() : '*';
}

/**
 * Tests whether a selector is valid for `Element.matches`.
 *
 * @param {string} selector - Selector.
 * @returns {boolean} True when valid.
 */
function isValidSelector(selector: string): boolean {
    try {
        (document.createElement('div') as Element).matches(selector);
        return true;
    } catch (_e) {
        return false;
    }
}

/**
 * Compiles the protected selectors reported by the editor.
 *
 * @param {IProtectedSelectors | null | undefined} source - `editor.getSchemaProtectedSelectors()` result.
 * @returns {IProtectedIndex | null} The index, or `null` when nothing is protected.
 * @hidden
 */
export function createProtectedIndex(source: IProtectedSelectors | null | undefined): IProtectedIndex | null {
    if (!source || !source.selectors || !source.selectors.length) {
        return null;
    }
    const cached: IProtectedIndex | undefined = CACHE.get(source);
    if (cached) {
        return cached;
    }
    const selectors: string[] = [];
    const classes: { [tag: string]: { [token: string]: boolean } } = {};
    for (let i: number = 0; i < source.selectors.length; i++) {
        const selector: string = source.selectors[i as number];
        if (!isValidSelector(selector)) {
            continue;
        }
        selectors.push(selector);
        const tag: string = selectorTag(selector);
        const pattern: RegExp = /\.([A-Za-z_][\w-]*)/g;
        let match: RegExpExecArray | null = pattern.exec(selector);
        while (match) {
            (classes[tag as string] || (classes[tag as string] = {}))[match[1]] = true;
            match = pattern.exec(selector);
        }
    }
    if (!selectors.length) {
        return null;
    }
    const combined: string = selectors.join(',');
    const attributes: { [tag: string]: ReadonlyArray<string> } = source.attributes || {};
    const listed: (tag: string, name: string) => boolean = (tag: string, name: string): boolean => {
        const own: ReadonlyArray<string> = attributes[tag as string] || [];
        const any: ReadonlyArray<string> = attributes['*'] || [];
        return own.indexOf(name) !== -1 || any.indexOf(name) !== -1;
    };
    const index: IProtectedIndex = {
        matches: (element: Element): boolean => {
            try {
                return element.matches(combined);
            } catch (_e) {
                return false;
            }
        },
        keepsAttribute: (element: Element, name: string): boolean => {
            const lower: string = name.toLowerCase();
            if (UNSAFE_PROTECTED_ATTR.test(lower)) {
                return false;
            }
            return listed(element.tagName.toLowerCase(), lower);
        },
        filterClass: (element: Element, value: string): string => {
            const tag: string = element.tagName.toLowerCase();
            const own: { [token: string]: boolean } = classes[tag as string] || {};
            const any: { [token: string]: boolean } = classes['*'] || {};
            const tokens: string[] = value.split(/\s+/);
            const kept: string[] = [];
            for (let i: number = 0; i < tokens.length; i++) {
                const token: string = tokens[i as number];
                if (token && CLASS_TOKEN.test(token) && (own[token as string] || any[token as string]) && kept.indexOf(token) === -1) {
                    kept.push(token);
                }
            }
            return kept.join(' ');
        }
    };
    CACHE.set(source, index);
    return index;
}

/**
 * Keeps the protected attributes and classes of a matching element and removes the
 * other attributes selected by `drop`.
 *
 * @param {Element} element - Element that matches a protected selector.
 * @param {IProtectedIndex} index - Protected index.
 * @param {Function} drop - Returns true for an attribute the caller would remove.
 * @returns {void}
 * @hidden
 */
export function removeUnprotectedAttributes(element: Element, index: IProtectedIndex, drop: (name: string) => boolean): void {
    const names: string[] = element.getAttributeNames();
    for (let i: number = names.length - 1; i >= 0; i--) {
        const name: string = names[i as number];
        const lower: string = name.toLowerCase();
        if (lower === 'class' && index.keepsAttribute(element, 'class')) {
            const value: string = index.filterClass(element, element.getAttribute('class') || '');
            if (value) {
                element.setAttribute('class', value);
            } else {
                element.removeAttribute(name);
            }
            continue;
        }
        if (index.keepsAttribute(element, lower)) {
            continue;
        }
        if (drop(lower)) {
            element.removeAttribute(name);
        }
    }
}
