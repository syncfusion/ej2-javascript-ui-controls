import { Button } from '@syncfusion/ej2-buttons';
import { defineOwn } from './redact';

/**
 * Text-only, syntax-highlighted JSON block shared by the primitives.
 */

/**
 * Options of `renderJson`.
 */
export interface JsonViewOptions {
    /**
     * Spaces per indentation level. Default `2`.
     */
    indent?: number;
    /**
     * Maximum number of characters rendered before the "Show more" button. Default `20000`.
     */
    maxLength?: number;
    /**
     * Localizes a UI string by key (`showMore`). The English text is used when it returns an empty value.
     */
    t?: (key: string) => string;
}

/**
 * Kind of a JSON token; `text` is used for primitive values and whitespace, which have no token span.
 */
type JsonTokenType = 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punctuation' | 'text';

interface JsonToken {
    type: JsonTokenType;
    text: string;
}

const CIRCULAR: string = '[Circular]';
const UNSUPPORTED: string = '[Unsupported]';
const DEFAULT_MAX_LENGTH: number = 20000;
const PUNCTUATION: string = '{}[],:';
// Numbers come from JSON.stringify, so they are well formed; the pattern only finds where one ends.
const NUMBER_PATTERN: RegExp = /^[-+.\deE]+/;

/**
 * Renders a value as a pretty-printed, syntax-highlighted JSON block (`pre.e-primitive-code > code`).
 * Every token is written with `textContent` into a `span.e-primitive-json-<kind>`, so markup in the data is
 * always shown as text. A string, number or boolean is rendered as plain text. Output longer than `maxLength`
 * is cut and followed by "…" and a "Show more" button that reveals the rest.
 *
 * @param {Object} value - The value to render.
 * @param {JsonViewOptions} options - Optional rendering options.
 * @returns {HTMLElement} The `pre` element.
 */
export function renderJson(value: unknown, options?: JsonViewOptions): HTMLElement {
    const settings: JsonViewOptions = options || {};
    const indent: number = typeof settings.indent === 'number' && settings.indent >= 0 ? settings.indent : 2;
    const maxLength: number = typeof settings.maxLength === 'number' && settings.maxLength > 0 ? settings.maxLength : DEFAULT_MAX_LENGTH;
    const pre: HTMLElement = document.createElement('pre');
    pre.className = 'e-primitive-code';
    const code: HTMLElement = document.createElement('code');
    pre.appendChild(code);
    const isPlain: boolean = typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
    const tokens: JsonToken[] = isPlain ? [{ type: 'text', text: String(value) }] : safeTokens(value, indent);
    const rest: JsonToken[] = appendTokens(code, tokens, maxLength);
    if (rest.length) {
        const ellipsis: HTMLElement = document.createElement('span');
        ellipsis.className = 'e-primitive-json-ellipsis';
        ellipsis.textContent = '…';
        code.appendChild(ellipsis);
        const more: HTMLButtonElement = document.createElement('button');
        more.type = 'button';
        more.className = 'e-primitive-json-more';
        more.textContent = (settings.t && settings.t('showMore')) || 'Show more';
        pre.appendChild(more);
        // An EJ2 Button in its link style, so it matches the theme's buttons. The label is set as text before the
        // Button is created and no `content` is passed, so nothing is parsed as HTML.
        const button: Button = new Button({ cssClass: 'e-link' }, more);
        const reveal: () => void = (): void => {
            more.removeEventListener('click', reveal);
            button.destroy();
            // Keep keyboard focus in the block when the focused button goes away.
            code.setAttribute('tabindex', '-1');
            code.focus();
            code.removeChild(ellipsis);
            pre.removeChild(more);
            appendTokens(code, rest, Infinity);
        };
        more.addEventListener('click', reveal);
    }
    return pre;
}

/**
 * Tokenizes a value, falling back to plain text if it cannot be serialized (for example a throwing getter).
 *
 * @param {Object} value - The value.
 * @param {number} indent - Spaces per level.
 * @returns {JsonToken[]} The tokens.
 */
function safeTokens(value: unknown, indent: number): JsonToken[] {
    try {
        return tokenize(stringify(value, indent));
    } catch (e) {
        let text: string;
        try {
            text = String(value);
        } catch (inner) {
            text = UNSUPPORTED;
        }
        return [{ type: 'text', text: text }];
    }
}

/**
 * Serializes a value as JSON, replacing cycles and functions or symbols.
 *
 * @param {Object} value - The value.
 * @param {number} indent - Spaces per level.
 * @returns {string} The JSON text.
 */
function stringify(value: unknown, indent: number): string {
    const text: string = JSON.stringify(toJsonSafe(value, []), null, indent);
    return text === undefined ? '' : text;
}

/**
 * Copies a value into a JSON-safe structure: functions and symbols become `[Unsupported]`, a bigint becomes the
 * string `<n>n`, cycles become `[Circular]`, and a `toJSON()` result is copied the same way.
 *
 * @param {Object} value - The value.
 * @param {object[]} ancestors - Containers on the current path (cycle guard).
 * @returns {Object} The safe copy.
 */
function toJsonSafe(value: unknown, ancestors: object[]): unknown {
    if (typeof value === 'function' || typeof value === 'symbol') {
        return UNSUPPORTED;
    }
    if (typeof value === 'bigint') {
        return String(value) + 'n';
    }
    if (value === null || typeof value !== 'object') {
        return value;
    }
    if (ancestors.indexOf(value as object) !== -1) {
        return CIRCULAR;
    }
    ancestors.push(value as object);
    let result: unknown;
    if (typeof (value as { toJSON?: Function }).toJSON === 'function') {
        result = toJsonSafe((value as { toJSON: Function }).toJSON(), ancestors);
    } else if (Array.isArray(value)) {
        result = value.map((item: unknown): unknown => toJsonSafe(item, ancestors));
    } else {
        const out: { [key: string]: unknown } = {};
        const source: { [key: string]: unknown } = value as { [key: string]: unknown };
        for (const key of Object.keys(source)) {
            defineOwn(out, key, toJsonSafe(source[key as string], ancestors));
        }
        result = out;
    }
    ancestors.pop();
    return result;
}

/**
 * Splits JSON text produced by `JSON.stringify` into tokens. Joining the token texts gives the input back.
 *
 * @param {string} text - The JSON text.
 * @returns {JsonToken[]} The tokens.
 */
function tokenize(text: string): JsonToken[] {
    const tokens: JsonToken[] = [];
    let i: number = 0;
    while (i < text.length) {
        const ch: string = text.charAt(i);
        let end: number = i + 1;
        let type: JsonTokenType;
        if (ch === '"') {
            while (end < text.length && text.charAt(end) !== '"') {
                end += text.charAt(end) === '\\' ? 2 : 1;
            }
            end++;
            type = /^\s*:/.test(text.slice(end, end + 8)) ? 'key' : 'string';
        } else if (PUNCTUATION.indexOf(ch) !== -1) {
            type = 'punctuation';
        } else if (/\s/.test(ch)) {
            while (end < text.length && /\s/.test(text.charAt(end))) {
                end++;
            }
            type = 'text';
        } else if (text.substr(i, 4) === 'true' || text.substr(i, 5) === 'false') {
            end = i + (ch === 't' ? 4 : 5);
            type = 'boolean';
        } else if (text.substr(i, 4) === 'null') {
            end = i + 4;
            type = 'null';
        } else {
            const match: RegExpExecArray = NUMBER_PATTERN.exec(text.slice(i));
            end = i + (match ? match[0].length : 1);
            type = match ? 'number' : 'text';
        }
        tokens.push({ type: type, text: text.slice(i, end) });
        i = end;
    }
    return tokens;
}

/**
 * Appends tokens to the code element until `limit` characters are written.
 *
 * @param {HTMLElement} code - The `code` element.
 * @param {JsonToken[]} tokens - The tokens.
 * @param {number} limit - Maximum characters to write.
 * @returns {JsonToken[]} The tokens that were not written (the first may be the rest of a split token).
 */
function appendTokens(code: HTMLElement, tokens: JsonToken[], limit: number): JsonToken[] {
    let written: number = 0;
    for (let index: number = 0; index < tokens.length; index++) {
        const token: JsonToken = tokens[index as number];
        const room: number = limit - written;
        if (room <= 0) {
            return tokens.slice(index);
        }
        const fits: boolean = token.text.length <= room;
        appendToken(code, { type: token.type, text: fits ? token.text : token.text.slice(0, room) });
        written += Math.min(token.text.length, room);
        if (!fits) {
            return [{ type: token.type, text: token.text.slice(room) }].concat(tokens.slice(index + 1));
        }
    }
    return [];
}

/**
 * Appends one token as a span (or a text node for whitespace and plain values).
 *
 * @param {HTMLElement} code - The `code` element.
 * @param {JsonToken} token - The token.
 * @returns {void}
 */
function appendToken(code: HTMLElement, token: JsonToken): void {
    if (token.type === 'text') {
        code.appendChild(document.createTextNode(token.text));
        return;
    }
    const span: HTMLElement = document.createElement('span');
    span.className = 'e-primitive-json-' + token.type;
    span.textContent = token.text;
    code.appendChild(span);
}
