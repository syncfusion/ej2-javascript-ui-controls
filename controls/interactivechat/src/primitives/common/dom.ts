/**
 * DOM helpers shared by the primitives. None of them parses HTML; text is always written with `textContent`.
 */

/**
 * Options of `el`.
 */
export interface ElementOptions {
    /**
     * Space-separated class names.
     */
    className?: string;
    /**
     * Attributes to set.
     */
    attrs?: { [name: string]: string };
    /**
     * Text content, written with `textContent`.
     */
    text?: string;
}

/**
 * Value of a state attribute; `null` or `undefined` removes the attribute.
 */
export type StateValue = string | boolean | number | null;

/**
 * Creates an element with classes, attributes and text. No HTML is parsed.
 *
 * @param {string} tag - The tag name.
 * @param {ElementOptions} options - Optional classes, attributes and text.
 * @returns {HTMLElement} The element.
 */
export function el(tag: string, options?: ElementOptions): HTMLElement {
    const element: HTMLElement = document.createElement(tag);
    if (options) {
        if (options.className) {
            element.className = options.className;
        }
        if (options.attrs) {
            for (const name of Object.keys(options.attrs)) {
                element.setAttribute(name, options.attrs[name as string]);
            }
        }
        if (options.text != null) {
            element.textContent = options.text;
        }
    }
    return element;
}

/**
 * Converts a state name to its attribute name: `status` → `data-status`, `isOpen` → `data-is-open`.
 *
 * @param {string} name - The state name.
 * @returns {string} The `data-*` attribute name.
 */
export function stateAttribute(name: string): string {
    return 'data-' + name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

/**
 * Writes state as `data-*` attributes with lower-cased values. A `null` or `undefined` value removes the attribute.
 *
 * @param {HTMLElement} element - The element, usually the primitive root.
 * @param {Object} state - State values by name.
 * @returns {string[]} The attribute names that were written or removed.
 */
export function setState(element: HTMLElement, state: { [name: string]: StateValue }): string[] {
    const names: string[] = [];
    for (const name of Object.keys(state)) {
        const attribute: string = stateAttribute(name);
        const value: StateValue = state[name as string];
        if (value === null || value === undefined) {
            element.removeAttribute(attribute);
        } else {
            element.setAttribute(attribute, String(value).toLowerCase());
        }
        names.push(attribute);
    }
    return names;
}

/**
 * Sets CSS custom properties on an element (for dynamic values such as `--e-toolcall-progress: 40%`).
 * A `null` or `undefined` value removes the property. Names must start with `--`.
 *
 * @param {HTMLElement} element - The element.
 * @param {Object} tokens - Values by custom property name.
 * @returns {void}
 */
export function setTokens(element: HTMLElement, tokens: { [name: string]: string | null }): void {
    for (const name of Object.keys(tokens)) {
        if (name.indexOf('--') !== 0) {
            continue;
        }
        const value: string | null = tokens[name as string];
        if (value === null || value === undefined) {
            element.style.removeProperty(name);
        } else {
            element.style.setProperty(name, String(value));
        }
    }
}
