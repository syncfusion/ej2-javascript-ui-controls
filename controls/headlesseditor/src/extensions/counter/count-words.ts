/**
 * Word counter used by {@link counterExtension}.
 */

const APOSTROPHE: number = 0x27;
const RIGHT_SINGLE_QUOTE: number = 0x2019;
const HYPHEN: number = 0x2d;

/**
 * Counts words in plain text produced by {@link documentPlainText}.
 *
 * A word is a run of letters or numbers. An apostrophe or hyphen joins
 * two word characters into one word. Punctuation and whitespace separate
 * words and are not counted.
 *
 * @param {string} text - Plain text with newlines between blocks.
 * @returns {number} Word count.
 * @hidden
 */
export function countWords(text: string): number {
    let count: number = 0;
    let index: number = 0;
    while (index < text.length) {
        const current: number = text.codePointAt(index);
        if (!isWordChar(current)) {
            index += charWidth(current);
            continue;
        }
        count++;
        index += charWidth(current);
        while (index < text.length) {
            const inside: number = text.codePointAt(index);
            if (isWordChar(inside)) {
                index += charWidth(inside);
                continue;
            }
            const nextIndex: number = index + charWidth(inside);
            const next: number = nextIndex < text.length ? text.codePointAt(nextIndex) : 0;
            if (isWordJoin(inside) && isWordChar(next)) {
                index = nextIndex + charWidth(next);
                continue;
            }
            break;
        }
    }
    return count;
}

/**
 * @param {number} code - Unicode code point.
 * @returns {boolean} True for a letter or number.
 */
function isWordChar(code: number): boolean {
    return /\p{L}|\p{N}/u.test(String.fromCodePoint(code));
}

/**
 * @param {number} code - Unicode code point.
 * @returns {boolean} True for an in-word apostrophe or hyphen.
 */
function isWordJoin(code: number): boolean {
    return code === APOSTROPHE || code === RIGHT_SINGLE_QUOTE || code === HYPHEN;
}

/**
 * @param {number} code - Unicode code point.
 * @returns {number} UTF-16 code units occupied by the code point.
 */
function charWidth(code: number): number {
    return code > 0xffff ? 2 : 1;
}
