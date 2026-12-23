/* eslint-disable security/detect-object-injection -- integer indexes into byte buffers and fixed tables bounded by their length; never user-controlled property names */
import { _RtfReader } from './rtf-reader';

/**
 * Kind of the token the lexer produced last.
 *
 * @private
 */
export enum _RtfTokenKind {
    /** The input is exhausted. */
    End = 0,
    /** `{` */
    GroupStart = 1,
    /** `}` */
    GroupEnd = 2,
    /** A control word or control symbol. See {@link _RtfLexer.raw}, `key`, `value`, `value2`. */
    Control = 3,
    /** A run of text bytes (Latin-1 view). Escapes `\\`, `\{` and `\}` are one-character text tokens. */
    Text = 4,
    /** `;` on its own. */
    Semicolon = 5,
    /** CR or LF, which never produce text. */
    LineBreak = 6,
    /** Raw picture or object data up to the next `}`, as offsets into the input. */
    Binary = 7
}

/**
 * A saved lexer position.
 *
 * @private
 */
export interface _RtfLexerMark {
    readonly position: number;
    readonly lastControlKey: string;
}

const CR: number = 13;
const LF: number = 10;
const SPACE: number = 32;
const BACKSLASH: number = 92;
const OPEN_BRACE: number = 123;
const CLOSE_BRACE: number = 125;
const SEMICOLON: number = 59;
const OPEN_PAREN: number = 40;
const CLOSE_PAREN: number = 41;
const LEFT_QUOTE_LOW: number = 0x84;

/**
 * Characters that end a control word. This set intentionally matches the reference implementation:
 * `.`, `-`, `=`, `*`, `'`, `_`, `~`, letters and digits are not delimiters, so `\li-720` has the key `li-`.
 */
const DELIMITERS: Uint8Array = buildDelimiters();

/**
 * Builds the delimiter lookup table.
 *
 * @returns {Uint8Array} A 256-entry table, 1 for a delimiter.
 */
function buildDelimiters(): Uint8Array {
    const table: Uint8Array = new Uint8Array(256);
    const chars: string = '{}\\ \r\n;"`()[]&%$#@!+^/?><,|:';
    for (let i: number = 0; i < chars.length; i++) {
        table[chars.charCodeAt(i)] = 1;
    }
    return table;
}

/**
 * Tests for an ASCII digit.
 *
 * @param {number} code - The character code.
 * @returns {boolean} True for 0-9.
 */
function isDigit(code: number): boolean {
    return code >= 48 && code <= 57;
}

/**
 * Reads the input in a single forward pass and exposes the current token through fields,
 * so that no token objects or token arrays are allocated.
 *
 * Tokenization follows the reference implementation; see `docs/rtf/docio-analysis.md` section 1.3.
 * Comment-range token merging (`\atrfstart` and friends) belongs to the comments slice.
 *
 * @private
 */
export class _RtfLexer {
    /** Kind of the current token. */
    kind: _RtfTokenKind = _RtfTokenKind.End;
    /** Control word text without the leading backslash, for example `li-720`. */
    raw: string = '';
    /** Leading non-digit part of {@link raw}. */
    key: string = '';
    /** Digit run that follows the key, or null. */
    value: string | null = null;
    /** Remainder after the digit run, or null. */
    value2: string | null = null;
    /** Start offset of the current token's text or binary bytes. */
    textStart: number = 0;
    /** End offset (exclusive) of the current token's text or binary bytes. */
    textEnd: number = 0;
    /** Offset where the current token began. */
    tokenOffset: number = 0;
    /**
     * When true, the next text-like token is read as raw data up to the next `}`.
     * The parser turns it on after `\pngblip`, `\jpegblip`, `\emfblip`, `\wmetafile`, `\macpict` and `\objdata`.
     */
    binaryMode: boolean = false;
    /**
     * When true, `(` and `)` do not end a control word. Used inside `\leveltext`.
     */
    levelText: boolean = false;

    private readonly reader: _RtfReader;
    private lastControlKey: string = '';

    constructor(reader: _RtfReader) {
        this.reader = reader;
    }

    /**
     * Gets the text of the current Text token as a string, decoding each byte as one character.
     *
     * @returns {string} The text.
     */
    get text(): string {
        return latin1(this.reader.data, this.textStart, this.textEnd);
    }

    /**
     * Captures the read position so a look-ahead can be undone with {@link reset}.
     *
     * @returns {_RtfLexerMark} The mark.
     */
    mark(): _RtfLexerMark {
        return { position: this.reader.position, lastControlKey: this.lastControlKey };
    }

    /**
     * Returns to a position captured by {@link mark}.
     *
     * @param {_RtfLexerMark} mark - The mark.
     * @returns {void}
     */
    reset(mark: _RtfLexerMark): void {
        this.reader.position = mark.position;
        this.lastControlKey = mark.lastControlKey;
    }

    /**
     * Reads the next token.
     *
     * @returns {boolean} False when the input is exhausted.
     */
    next(): boolean {
        const reader: _RtfReader = this.reader;
        this.tokenOffset = reader.position;
        const c: number = reader.read();
        if (c < 0) {
            this.kind = _RtfTokenKind.End;
            return false;
        }
        switch (c) {
        case OPEN_BRACE:
            this.kind = _RtfTokenKind.GroupStart;
            return true;
        case CLOSE_BRACE:
            this.kind = _RtfTokenKind.GroupEnd;
            return true;
        case BACKSLASH:
            this.readControl();
            return true;
        case CR:
        case LF:
            this.kind = _RtfTokenKind.LineBreak;
            return true;
        case SPACE:
            this.readSpaceElement();
            return true;
        default:
            if (this.binaryMode) {
                this.readBinary(reader.position - 1);
            } else if (c === SEMICOLON) {
                this.kind = _RtfTokenKind.Semicolon;
            } else {
                this.readPlainRun(reader.position - 1);
            }
            return true;
        }
    }

    private readControl(): void {
        const reader: _RtfReader = this.reader;
        let c: number = reader.read();
        if (c === BACKSLASH || c === OPEN_BRACE || c === CLOSE_BRACE) {
            this.kind = _RtfTokenKind.Text;
            this.textStart = reader.position - 1;
            this.textEnd = reader.position;
            return;
        }
        let raw: string = '';
        const previousKey: string = this.lastControlKey;
        while (c >= 0) {
            const isDelimiter: boolean = DELIMITERS[c] === 1 && !(this.levelText && (c === OPEN_PAREN || c === CLOSE_PAREN));
            if (isDelimiter) {
                reader.position--;
                break;
            }
            // \uN ends at the first non-digit, so the following text is not swallowed.
            if (raw.length > 1 && raw.charCodeAt(0) === 117 && isDigit(raw.charCodeAt(1)) && !isDigit(c)) {
                reader.position--;
                break;
            }
            raw += String.fromCharCode(c);
            if (reader.atEnd) {
                break;
            }
            c = reader.read();
            // The 0x01 byte that can follow \bin is consumed and dropped.
            if ((raw.indexOf('bin') === 0 || previousKey === 'bin') && c === 1) {
                break;
            }
        }
        this.setControl(raw);
    }

    private setControl(raw: string): void {
        this.kind = _RtfTokenKind.Control;
        this.raw = raw;
        let i: number = 0;
        while (i < raw.length && !isDigit(raw.charCodeAt(i))) {
            i++;
        }
        let j: number = i;
        while (j < raw.length && isDigit(raw.charCodeAt(j))) {
            j++;
        }
        this.key = raw.substring(0, i);
        this.value = j > i ? raw.substring(i, j) : null;
        this.value2 = j < raw.length ? raw.substring(j) : null;
        this.lastControlKey = this.key;
    }

    /**
     * A space starts a text run that ends at `\`, `;`, `{`, `}`, CR or LF. The leading space is kept in the token;
     * the parser decides whether it is a delimiter after a control word.
     *
     * @returns {void}
     */
    private readSpaceElement(): void {
        const reader: _RtfReader = this.reader;
        const start: number = reader.position - 1;
        if (this.binaryMode) {
            const n: number = reader.peek();
            if (n >= 0 && n !== BACKSLASH && n !== SEMICOLON && n !== OPEN_BRACE && n !== CLOSE_BRACE && n !== CR && n !== LF) {
                reader.read();
                this.readBinary(reader.position - 1);
                return;
            }
            this.kind = _RtfTokenKind.Text;
            this.textStart = start;
            this.textEnd = reader.position;
            return;
        }
        this.readRun(start, true);
    }

    private readPlainRun(start: number): void {
        this.readRun(start, false);
    }

    private readRun(start: number, inSpaceRun: boolean): void {
        const reader: _RtfReader = this.reader;
        const data: Uint8Array = reader.data;
        let spaceRun: boolean = inSpaceRun;
        for (;;) {
            const n: number = reader.peek();
            if (n < 0 || n === BACKSLASH || n === SEMICOLON || n === CR || n === LF) {
                break;
            }
            if (n === OPEN_BRACE || n === CLOSE_BRACE) {
                // Braces right after the byte 0x84 are ordinary text inside a space-started run.
                const previous: number = reader.position - 1;
                if (spaceRun && previous > start && data[previous] === LEFT_QUOTE_LOW) {
                    reader.read();
                    continue;
                }
                break;
            }
            if (n === SPACE) {
                spaceRun = true;
            }
            reader.read();
        }
        this.kind = _RtfTokenKind.Text;
        this.textStart = start;
        this.textEnd = reader.position;
    }

    private readBinary(start: number): void {
        const reader: _RtfReader = this.reader;
        reader.position = Math.max(reader.position, start);
        const end: number = reader.indexOfGroupEnd();
        reader.position = end;
        this.kind = _RtfTokenKind.Binary;
        this.textStart = start;
        this.textEnd = end;
    }
}

/**
 * Decodes bytes as Latin-1 (one byte, one character).
 *
 * @param {Uint8Array} data - The bytes.
 * @param {number} start - The first offset.
 * @param {number} end - The end offset (exclusive).
 * @returns {string} The string.
 * @private
 */
export function latin1(data: Uint8Array, start: number, end: number): string {
    let result: string = '';
    const chunk: number = 8192;
    for (let i: number = start; i < end; i += chunk) {
        const stop: number = Math.min(end, i + chunk);
        const codes: number[] = [];
        for (let j: number = i; j < stop; j++) {
            codes.push(data[j]);
        }
        result += String.fromCharCode.apply(null, codes);
    }
    return result;
}
