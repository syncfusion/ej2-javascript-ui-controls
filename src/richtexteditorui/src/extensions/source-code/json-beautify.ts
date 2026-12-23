/**
 * JSON beautifier for the source code view.
 *
 * Pretty-prints the editor document (or any JSON value) without changing any
 * value. Only whitespace and key order differ from `JSON.stringify`: keys are
 * emitted in the canonical order `type`, `schemaVersion`, `attrs`, `text`,
 * `marks`, `children`, then any remaining keys in insertion order. Short leaf
 * objects stay on one line when they fit `maxLineLength`; objects that have a
 * `children` array always expand.
 *
 * Invalid JSON text throws `SyntaxError`; circular values throw `TypeError`.
 */
// why: walking the value by its own Object.keys is the purpose of a serializer
/* eslint-disable security/detect-object-injection */
// why: dynamic member access on the serialized value is the purpose of a
// serializer; every key comes from Object.keys of the value being walked,
// never from untrusted input.

/**
 * Options for {@link jsonBeautify}.
 *
 * @hidden
 */
export interface JsonBeautifyOptions {
    /**
     * Spaces per indent level. Default `2`.
     */
    indentSize?: number;
    /**
     * Maximum length of a single-line object. Default `80`.
     */
    maxLineLength?: number;
    /**
     * Keys emitted first, in this order, in every object. Remaining keys keep
     * their insertion order. Default: the document node key order.
     */
    keyOrder?: string[];
    /**
     * When `true`, every object expands to multiple lines. Default `false`.
     */
    expandKeys?: boolean;
}

const DEFAULT_INDENT: number = 2;
const DEFAULT_MAX_LINE: number = 80;
const DEFAULT_KEY_ORDER: string[] = ['type', 'schemaVersion', 'attrs', 'text', 'marks', 'children'];

/**
 * Pretty-prints a JSON value with canonical key ordering.
 *
 * @param {unknown} value - The value to serialize. Circular references throw.
 * @param {JsonBeautifyOptions} options - Formatting options.
 * @returns {string} The beautified JSON text.
 * @hidden
 */
export function jsonBeautify(value: unknown, options?: JsonBeautifyOptions): string {
    const state: SerializeState = {
        indentSize: options && options.indentSize ? options.indentSize : DEFAULT_INDENT,
        maxLine: options && options.maxLineLength ? options.maxLineLength : DEFAULT_MAX_LINE,
        keyOrder: options && options.keyOrder ? options.keyOrder : DEFAULT_KEY_ORDER,
        expand: options ? options.expandKeys === true : false,
        seen: []
    };
    return serialize(value, '', state);
}

/**
 * Shared state for one `jsonBeautify` call.
 */
interface SerializeState {
    /**
     * Spaces per indent level.
     */
    indentSize: number;
    /**
     * Single-line budget.
     */
    maxLine: number;
    /**
     * Canonical key order.
     */
    keyOrder: string[];
    /**
     * Force multi-line output.
     */
    expand: boolean;
    /**
     * Ancestor chain for cycle detection.
     */
    seen: unknown[];
}

/**
 * Serializes `value` at `pad` indentation.
 *
 * @param {unknown} value - Current value.
 * @param {string} pad - Current indent.
 * @param {SerializeState} state - Call state.
 * @returns {string} The JSON text for `value`.
 */
function serialize(value: unknown, pad: string, state: SerializeState): string {
    if (value === null || typeof value !== 'object') {
        return safeStringify(value);
    }
    if (state.seen.indexOf(value) !== -1) {
        throw new TypeError('Converting circular structure to JSON');
    }
    state.seen[state.seen.length] = value;
    let result: string;
    if (Array.isArray(value)) {
        result = serializeArray(value as unknown[], pad, state);
    } else {
        result = serializeObject(value as Record<string, unknown>, pad, state);
    }
    state.seen.pop();
    return result;
}

/**
 * Serializes an array, one element per line.
 *
 * @param {unknown[]} value - Array value.
 * @param {string} pad - Current indent.
 * @param {SerializeState} state - Call state.
 * @returns {string} The JSON text.
 */
function serializeArray(value: unknown[], pad: string, state: SerializeState): string {
    if (value.length === 0) {
        return '[]';
    }
    const next: string = pad + spaces(state.indentSize);
    const parts: string[] = [];
    for (let i: number = 0; i < value.length; i++) {
        parts[parts.length] = next + serialize(value[i], next, state);
    }
    return '[\n' + parts.join(',\n') + '\n' + pad + ']';
}

/**
 * Serializes an object with canonical key order and single-line collapsing.
 *
 * @param {Record<string, unknown>} value - Object value.
 * @param {string} pad - Current indent.
 * @param {SerializeState} state - Call state.
 * @returns {string} The JSON text.
 */
function serializeObject(value: Record<string, unknown>, pad: string, state: SerializeState): string {
    const keys: string[] = orderedKeys(value, state.keyOrder);
    if (keys.length === 0) {
        return '{}';
    }
    const hasChildren: boolean = Object.prototype.hasOwnProperty.call(value, 'children')
        && Array.isArray(value.children);
    if (!state.expand && !hasChildren && fitsInline(value, keys, pad, state)) {
        return buildInline(value, keys);
    }
    const next: string = pad + spaces(state.indentSize);
    const parts: string[] = [];
    for (let i: number = 0; i < keys.length; i++) {
        parts[parts.length] = next + JSON.stringify(keys[i]) + ': ' + serialize(value[keys[i]], next, state);
    }
    return '{\n' + parts.join(',\n') + '\n' + pad + '}';
}

/**
 * Checks whether the object renders on one line within the budget.
 *
 * @param {Record<string, unknown>} value - Object value.
 * @param {string[]} keys - Ordered keys.
 * @param {string} pad - Current indent.
 * @param {SerializeState} state - Call state.
 * @returns {boolean} `true` when the inline form fits.
 */
function fitsInline(value: Record<string, unknown>, keys: string[], pad: string, state: SerializeState): boolean {
    for (let i: number = 0; i < keys.length; i++) {
        const member: unknown = value[keys[i]];
        if (member !== null && typeof member === 'object') {
            return false;
        }
    }
    return buildInline(value, keys).length + pad.length <= state.maxLine;
}

/**
 * Builds a one-line `{"k": v, ...}` form for short leaf objects.
 *
 * @param {Record<string, unknown>} value - Object value.
 * @param {string[]} keys - Ordered keys.
 * @returns {string} The inline form.
 */
function buildInline(value: Record<string, unknown>, keys: string[]): string {
    const parts: string[] = [];
    for (let i: number = 0; i < keys.length; i++) {
        parts[parts.length] = JSON.stringify(keys[i]) + ': ' + JSON.stringify(value[keys[i]]);
    }
    return '{' + parts.join(', ') + '}';
}

/**
 * Orders object keys: `keyOrder` entries first (only those present), then the
 * remaining keys in insertion order.
 *
 * @param {Record<string, unknown>} value - Object value.
 * @param {string[]} keyOrder - Canonical key order.
 * @returns {string[]} The ordered key list.
 */
function orderedKeys(value: Record<string, unknown>, keyOrder: string[]): string[] {
    const keys: string[] = Object.keys(value);
    const result: string[] = [];
    for (let i: number = 0; i < keyOrder.length; i++) {
        if (keys.indexOf(keyOrder[i]) !== -1) {
            result[result.length] = keyOrder[i];
        }
    }
    for (let i: number = 0; i < keys.length; i++) {
        if (result.indexOf(keys[i]) === -1) {
            result[result.length] = keys[i];
        }
    }
    return result;
}

/**
 * Serializes a primitive the way `JSON.stringify` does, with `undefined`
 * becoming `null` so the output stays valid JSON.
 *
 * @param {unknown} value - Primitive value.
 * @returns {string} The JSON text.
 */
function safeStringify(value: unknown): string {
    const text: string = JSON.stringify(value);
    return typeof text === 'undefined' ? 'null' : text;
}

/**
 * Returns a string of `count` spaces.
 *
 * @param {number} count - Space count.
 * @returns {string} The spaces.
 */
function spaces(count: number): string {
    let result: string = '';
    for (let i: number = 0; i < count; i++) {
        result += ' ';
    }
    return result;
}
