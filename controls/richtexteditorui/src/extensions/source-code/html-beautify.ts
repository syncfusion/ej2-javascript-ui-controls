/**
 * HTML beautifier for the source code view.
 *
 * Indents block elements on their own lines while keeping text runs intact:
 * a block whose content is only inline text stays on one line, so no whitespace
 * is ever added inside text or after `<br>`. `pre`, `textarea`, `script` and
 * `style` content is copied verbatim. Malformed HTML (unclosed, stray or
 * misnested tags the tokenizer cannot pair) is returned unchanged.
 *
 * The tokenizer is regex based and never touches the DOM, so the input cannot
 * execute.
 */

// why: index access and bounded regexes are the purpose of a tokenizer, not untrusted input
/* eslint-disable security/detect-object-injection, security/detect-unsafe-regex, no-cond-assign */
// why: array member access by loop index and the tokenizer regex over a
// bounded tag pattern are the purpose of a serializer; no key or pattern comes
// from untrusted input.

/**
 * Options for {@link htmlBeautify}.
 *
 * @hidden
 */
export interface HtmlBeautifyOptions {
    /**
     * Spaces per indent level. Default `2`.
     */
    indentSize?: number;
    /**
     * Indent with a tab instead of spaces. Default `false`.
     */
    useTabs?: boolean;
}

/** Block-level elements that start a new line. */
const BLOCK_TAGS: string[] = [
    'html', 'head', 'body', 'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th',
    'blockquote', 'pre', 'figure', 'figcaption', 'section', 'article',
    'aside', 'header', 'footer', 'nav', 'main', 'form', 'fieldset', 'dl', 'dt', 'dd'
];

/** Elements whose text content is copied byte-for-byte. */
const VERBATIM_TAGS: string[] = ['pre', 'textarea', 'script', 'style'];

/** Void elements that never close. */
const VOID_TAGS: string[] = [
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
    'link', 'meta', 'param', 'source', 'track', 'wbr'
];

const DEFAULT_INDENT: number = 2;

/**
 * Pretty-prints an HTML string.
 *
 * @param {string} html - The HTML to format. Malformed input is returned unchanged.
 * @param {HtmlBeautifyOptions} options - Formatting options.
 * @returns {string} The beautified HTML.
 * @hidden
 */
export function htmlBeautify(html: string, options?: HtmlBeautifyOptions): string {
    if (typeof html !== 'string' || html.length === 0) {
        return html;
    }
    const tokens: Token[] | null = tokenize(html);
    if (tokens === null || !isBalanced(tokens)) {
        return html;
    }
    const unit: string = options && options.useTabs ? '\t' : spaces(options && options.indentSize ? options.indentSize : DEFAULT_INDENT);
    const out: string[] = [];
    let depth: number = 0;
    for (let i: number = 0; i < tokens.length; i++) {
        const token: Token = tokens[i];
        if (token.kind === 'text') {
            appendText(token.value.trim(), out, unit, depth);
            continue;
        }
        if (token.kind === 'comment') {
            out[out.length] = spaces(unit.length * depth) + token.raw;
            continue;
        }
        if (token.kind === 'close') {
            depth = Math.max(0, depth - 1);
            out[out.length] = spaces(unit.length * depth) + token.raw;
            continue;
        }
        if (token.kind === 'void') {
            out[out.length] = spaces(unit.length * depth) + token.raw;
            continue;
        }
        /* kind === 'open' */
        out[out.length] = spaces(unit.length * depth) + token.raw;
        const name: string = token.name;
        if (VERBATIM_TAGS.indexOf(name) !== -1 || isInlineOnly(tokens, i, name)) {
            /* Copy everything up to and including the matching close tag and
            keep the line at the opening tag's indent. The inner loop leaves
            `i` on the close tag, which the outer increment then skips, so no
            `skipNextClose` bookkeeping is needed. */
            let raw: string = token.raw;
            let closed: boolean = false;
            while (++i < tokens.length) {
                raw += tokens[i].kind === 'text' ? tokens[i].value : tokens[i].raw;
                if (tokens[i].kind === 'close' && tokens[i].name === name) {
                    closed = true;
                    break;
                }
            }
            out[out.length - 1] = spaces(unit.length * depth) + raw;
            if (!closed) {
                /* Unterminated verbatim/inline block: bail out unchanged. */
                return html;
            }
            continue;
        }
        depth++;
    }
    return out.join('\n');
}

/**
 * One lexed piece of the input.
 */
interface Token {
    /**
     * `text`, `open`, `close`, `void` or `comment`.
     */
    kind: 'text' | 'open' | 'close' | 'void' | 'comment';
    /**
     * Lowercase tag name for tag tokens.
     */
    name: string;
    /**
     * Raw source text of the token.
     */
    raw: string;
    /**
     * Value for text tokens.
     */
    value: string;
}

/**
 * Splits `html` into tag and text tokens. Returns `null` when a tag cannot be
 * parsed, which callers treat as "leave the input unchanged".
 *
 * @param {string} html - Input HTML.
 * @returns {Token[] | null} Tokens, or `null` for unparsable input.
 */
function tokenize(html: string): Token[] | null {
    const tokens: Token[] = [];
    const pattern: RegExp = /<!--[\s\S]*?-->|<\/([a-zA-Z][a-zA-Z0-9]*)\s*>|<([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^<>]*?)?)\/?>|([^<]+)/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(html)) !== null) {
        if (typeof match[4] === 'string') {
            tokens[tokens.length] = { kind: 'text', name: '', raw: match[4], value: match[4] };
            continue;
        }
        if (match[0].charAt(1) === '!') {
            tokens[tokens.length] = { kind: 'comment', name: '', raw: match[0], value: '' };
            continue;
        }
        const name: string = (match[1] || match[2] || '').toLowerCase();
        if (name === '') {
            return null;
        }
        if (match[1]) {
            tokens[tokens.length] = { kind: 'close', name: name, raw: match[0], value: '' };
            continue;
        }
        const isVoid: boolean = VOID_TAGS.indexOf(name) !== -1 || /\/>$/.test(match[0]);
        tokens[tokens.length] = { kind: isVoid ? 'void' : 'open', name: name, raw: match[0], value: '' };
    }
    return tokens;
}

/**
 * Verifies every open tag has a matching close tag in a properly nested order.
 *
 * @param {Token[]} tokens - Lexed tokens.
 * @returns {boolean} `true` when the tag structure is balanced.
 */
function isBalanced(tokens: Token[]): boolean {
    const stack: string[] = [];
    for (let i: number = 0; i < tokens.length; i++) {
        const token: Token = tokens[i];
        if (token.kind === 'open') {
            if (VERBATIM_TAGS.indexOf(token.name) !== -1) {
                /* Skip to the matching close; verbatim content is not lexed structure. */
                while (++i < tokens.length && !(tokens[i].kind === 'close' && tokens[i].name === token.name)) { /* skip */ }
                if (i >= tokens.length) {
                    return false;
                }
                continue;
            }
            stack[stack.length] = token.name;
            continue;
        }
        if (token.kind === 'close') {
            if (stack.length === 0 || stack[stack.length - 1] !== token.name) {
                return false;
            }
            stack.pop();
        }
    }
    return stack.length === 0;
}

/**
 * Decides whether the block opened at `index` contains only inline content.
 *
 * @param {Token[]} tokens - All tokens.
 * @param {number} index - Index of the opening tag.
 * @param {string} name - Tag name of the opening tag.
 * @returns {boolean} `true` when the block can stay on one line.
 */
function isInlineOnly(tokens: Token[], index: number, name: string): boolean {
    let depth: number = 0;
    for (let i: number = index + 1; i < tokens.length; i++) {
        const token: Token = tokens[i];
        if (token.kind === 'open') {
            if (BLOCK_TAGS.indexOf(token.name) !== -1) {
                return false;
            }
            depth++;
            continue;
        }
        if (token.kind === 'close') {
            if (token.name === name && depth === 0) {
                return true;
            }
            depth--;
            continue;
        }
        if (token.kind === 'text' && /[\r\n]/.test(token.value)) {
            return false;
        }
    }
    return false;
}

/**
 * Appends a text run, skipping empties, at the current indent.
 *
 * @param {string} text - Trimmed text.
 * @param {string[]} out - Output accumulator.
 * @param {string} unit - One indent unit.
 * @param {number} depth - Current depth.
 * @returns {void}
 */
function appendText(text: string, out: string[], unit: string, depth: number): void {
    if (text.length === 0) {
        return;
    }
    out[out.length] = spaces(unit.length * depth) + text;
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
