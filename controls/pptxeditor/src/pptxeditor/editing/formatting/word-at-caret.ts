/**
 * The word a collapsed caret sits inside, shared by the ribbon state and the font commands so they cannot differ.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 */

/** A word as a half-open range of UTF-16 offsets in a paragraph. @private */
export interface WordRange {
    /** First offset of the word. */
    readonly start: number;
    /** One past the last offset of the word. */
    readonly end: number;
}

const WORD_CHAR: RegExp = /^[\p{L}\p{N}\p{M}]$/u;

/**
 * @param {string} text - Paragraph text
 * @param {number} index - UTF-16 index
 * @returns {string} The character (one or two code units) that covers the index
 */
function charAt(text: string, index: number): string {
    const code: number = text.charCodeAt(index);
    if (code >= 0xDC00 && code <= 0xDFFF && index > 0) {
        const high: number = text.charCodeAt(index - 1);
        if (high >= 0xD800 && high <= 0xDBFF) {
            return text.slice(index - 1, index + 1);
        }
    }
    if (code >= 0xD800 && code <= 0xDBFF && index + 1 < text.length) {
        return text.slice(index, index + 2);
    }
    return text.charAt(index);
}

/**
 * @param {string} text - Paragraph text
 * @param {number} index - UTF-16 index of a character
 * @returns {boolean} True when the character is a letter, digit or combining mark
 */
function isWordChar(text: string, index: number): boolean {
    return index >= 0 && index < text.length && WORD_CHAR.test(charAt(text, index));
}

/**
 * @param {string} text - Paragraph text
 * @param {number} index - UTF-16 index
 * @returns {boolean} True when the character belongs to a word (an apostrophe counts between two word characters)
 */
function inWord(text: string, index: number): boolean {
    if (index < 0 || index >= text.length) {
        return false;
    }
    const ch: string = text.charAt(index);
    if (ch === '\'' || ch === '\u2019') {
        return isWordChar(text, index - 1) && isWordChar(text, index + 1);
    }
    return isWordChar(text, index);
}

/**
 * Finds the word that contains a caret placed strictly between two of its characters.
 *
 * @param {string} text - Paragraph text
 * @param {number} offset - Caret offset (UTF-16 code units)
 * @returns {WordRange | undefined} The word, or undefined at its start or end, between words or in an empty paragraph
 * @private
 */
export function resolveWordAtCaret(text: string, offset: number): WordRange | undefined {
    if (offset <= 0 || offset >= text.length || !inWord(text, offset - 1) || !inWord(text, offset)) {
        return undefined;
    }
    const low: number = text.charCodeAt(offset);
    const high: number = text.charCodeAt(offset - 1);
    if (low >= 0xDC00 && low <= 0xDFFF && high >= 0xD800 && high <= 0xDBFF) {
        return undefined;                                   // between the halves of a surrogate pair
    }
    let start: number = offset - 1;
    while (start > 0 && inWord(text, start - 1)) {
        start--;
    }
    let end: number = offset;
    while (end < text.length && inWord(text, end)) {
        end++;
    }
    return { start, end };
}
