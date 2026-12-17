/**
 * Redaction of sensitive values (for example tool-call arguments) before they are shown.
 */

/**
 * Controls how `redactValue` hides sensitive values.
 */
export interface RedactionSettings {
    /**
     * Key patterns whose values are masked. A string matches a key exactly, a RegExp is tested against the key;
     * both ignore case. When not set, `isSensitiveKey` decides: the key is split into words (camelCase, `-`,
     * `_`, `.`) and a word or a pair of adjacent words must name a secret (password, pass, passwd, secret,
     * token, api key, auth, authorization, cookie, session id, private key, credential(s), bearer).
     */
    keys?: (string | RegExp)[];
    /**
     * Replacement text for a masked value. Default `••••••`.
     */
    mask?: string;
    /**
     * Decides each leaf value. `true` masks it, a string replaces it, `false` keeps it, and `undefined` falls back
     * to the key match. Its decision overrides the key match.
     */
    redact?: (path: string[], value: unknown) => boolean | string | void;
    /**
     * When `false`, `redactValue` returns an unmodified deep copy. Default `true`.
     */
    enabled?: boolean;
}

// Words (or adjacent word pairs, joined) that name a secret. 'session' alone is handled in isSensitiveKey.
const SENSITIVE_WORDS: string[] = ['password', 'pass', 'passwd', 'secret', 'token', 'apikey', 'auth', 'authorization', 'cookie',
    'sessionid', 'privatekey', 'credential', 'credentials', 'bearer'];

/**
 * Splits an object key into lower-case words at camelCase boundaries, `-`, `_`, `.` and spaces
 * (`x-api-key` → `x api key`, `APIKey` → `api key`, `max_tokens` → `max tokens`).
 *
 * @param {string} key - The key.
 * @returns {string[]} The words.
 */
export function splitKeyWords(key: string): string[] {
    return String(key)
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .toLowerCase()
        .split(/[\s\-_.]+/)
        .filter((word: string): boolean => !!word);
}

/**
 * The default key matcher of `redactValue`. A key is sensitive when one of its words, or two adjacent words joined,
 * is password, pass, passwd, secret, token, apikey, auth, authorization, cookie, sessionid, privatekey, credential,
 * credentials or bearer, or when its last word is `session`. Whole words only, so `max_tokens`, `tokenizer`,
 * `author`, `passengers`, `bypass_cache` and `sessionCount` are not sensitive, while `accessToken`,
 * `refresh_token`, `x-api-key`, `Authorization`, `sessionId`, `client_secret` and `privateKey` are.
 *
 * @param {string} key - The object key.
 * @returns {boolean} `true` when the key names a secret.
 */
export function isSensitiveKey(key: string): boolean {
    const words: string[] = splitKeyWords(key);
    for (let index: number = 0; index < words.length; index++) {
        const word: string = words[index as number];
        const pair: string = index + 1 < words.length ? word + words[index + 1] : '';
        if (SENSITIVE_WORDS.indexOf(word) !== -1 || (pair && SENSITIVE_WORDS.indexOf(pair) !== -1)) {
            return true;
        }
    }
    return words.length > 0 && words[words.length - 1] === 'session';
}

/**
 * The default `RedactionSettings.mask`.
 */
export const DEFAULT_REDACTION_MASK: string = '••••••';

const MAX_DEPTH: number = 20;
const CIRCULAR: string = '[Circular]';
const TRUNCATED: string = '[Truncated]';

// Secrets that can appear inside free text: bearer tokens and provider-style API keys.
const BEARER: RegExp = /\b(Bearer\s+)[A-Za-z0-9\-._~+/]+/g;
const PROVIDER_KEY: RegExp = /\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,}|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{20,}|\bxox[abprs]-[A-Za-z0-9-]{10,}/g;

interface RedactContext {
    keys: (string | RegExp)[] | null;
    mask: string;
    redact: (path: string[], value: unknown) => boolean | string | void;
    enabled: boolean;
    ancestors: object[];
}

/**
 * Returns a deep copy of a value in which sensitive values are masked. The input is never modified.
 * Cycles become `'[Circular]'` and nesting deeper than 20 levels becomes `'[Truncated]'`.
 *
 * @param {Object} value - The value to redact, usually an arguments object.
 * @param {RedactionSettings} settings - Optional redaction settings.
 * @returns {Object} The redacted copy.
 */
export function redactValue(value: unknown, settings?: RedactionSettings): unknown {
    const options: RedactionSettings = settings || {};
    const context: RedactContext = {
        keys: options.keys || null,
        mask: typeof options.mask === 'string' ? options.mask : DEFAULT_REDACTION_MASK,
        redact: options.redact,
        enabled: options.enabled !== false,
        ancestors: []
    };
    return copy(value, [], false, context);
}

/**
 * Masks bearer tokens and provider-style secret keys inside a string.
 *
 * @param {string} text - The text to scan.
 * @param {string} mask - Replacement text.
 * @returns {string} The text with secrets masked.
 */
export function redactSecretsInText(text: string, mask?: string): string {
    const replacement: string = typeof mask === 'string' ? mask : DEFAULT_REDACTION_MASK;
    return text.replace(BEARER, (all: string, prefix: string): string => prefix + replacement)
        .replace(PROVIDER_KEY, replacement);
}

/**
 * Tells whether an object key matches one of the key patterns.
 *
 * @param {string} key - The key.
 * @param {(string | RegExp)[]} keys - The patterns, or null for the default matcher (isSensitiveKey).
 * @returns {boolean} The match.
 */
function keyMatches(key: string, keys: (string | RegExp)[] | null): boolean {
    if (!keys) {
        return isSensitiveKey(key);
    }
    const lower: string = key.toLowerCase();
    for (const pattern of keys) {
        if (typeof pattern === 'string') {
            if (pattern.toLowerCase() === lower) {
                return true;
            }
        } else if (pattern instanceof RegExp && (testPattern(pattern, key) || testPattern(pattern, lower))) {
            return true;
        }
    }
    return false;
}

/**
 * Writes an own enumerable property, also for a key such as `__proto__` that plain assignment would treat as the
 * prototype.
 *
 * @param {Object} target - The object.
 * @param {string} key - The key.
 * @param {Object} value - The value.
 * @returns {void}
 * @hidden
 */
export function defineOwn(target: { [key: string]: unknown }, key: string, value: unknown): void {
    Object.defineProperty(target, key, { value: value, enumerable: true, writable: true, configurable: true });
}

/**
 * Tests a pattern from its start, so a global or sticky RegExp gives the same answer on every call.
 *
 * @param {RegExp} pattern - The pattern.
 * @param {string} text - The text.
 * @returns {boolean} The match.
 */
function testPattern(pattern: RegExp, text: string): boolean {
    pattern.lastIndex = 0;
    const hit: boolean = pattern.test(text);
    pattern.lastIndex = 0;
    return hit;
}

/**
 * Copies one value, applying the redaction rules.
 *
 * @param {Object} value - The value.
 * @param {string[]} path - Its key path.
 * @param {boolean} keyMatched - Whether its key (or an ancestor key) matched a key pattern.
 * @param {RedactContext} context - The resolved settings and the ancestor stack.
 * @returns {Object} The copy.
 */
function copy(value: unknown, path: string[], keyMatched: boolean, context: RedactContext): unknown {
    if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
        return copyContainer(value as object, path, keyMatched, context);
    }
    if (value instanceof Date) {
        return new Date(value.getTime());
    }
    if (!context.enabled) {
        return value;
    }
    if (context.redact) {
        const decision: boolean | string | void = context.redact(path, value);
        if (decision === true) {
            return context.mask;
        }
        if (typeof decision === 'string') {
            return decision;
        }
        if (decision === false) {
            return value;
        }
    }
    if (keyMatched && value !== null && value !== undefined) {
        return context.mask;
    }
    return typeof value === 'string' ? redactSecretsInText(value, context.mask) : value;
}

/**
 * Copies an array or object, guarding against cycles and deep nesting.
 *
 * @param {object} value - The container.
 * @param {string[]} path - Its key path.
 * @param {boolean} keyMatched - Whether its key (or an ancestor key) matched a key pattern.
 * @param {RedactContext} context - The resolved settings and the ancestor stack.
 * @returns {Object} The copy.
 */
function copyContainer(value: object, path: string[], keyMatched: boolean, context: RedactContext): unknown {
    if (context.ancestors.indexOf(value) !== -1) {
        return CIRCULAR;
    }
    if (path.length >= MAX_DEPTH) {
        return TRUNCATED;
    }
    context.ancestors.push(value);
    let result: unknown;
    if (Array.isArray(value)) {
        result = value.map((item: unknown, index: number): unknown =>
            copy(item, path.concat(String(index)), keyMatched, context));
    } else {
        const out: { [key: string]: unknown } = {};
        const source: { [key: string]: unknown } = value as { [key: string]: unknown };
        for (const key of Object.keys(source)) {
            const matched: boolean = keyMatched || (context.enabled && keyMatches(key, context.keys));
            defineOwn(out, key, copy(source[key as string], path.concat(key), matched, context));
        }
        result = out;
    }
    context.ancestors.pop();
    return result;
}
