/**
 * Plain text reader: turns the bytes of a text file into paragraphs, as DocIO `TextConverter.Read` does.
 *
 * @private
 */
import '../properties/index';
import { WordDocument } from '../document/document';
import { Paragraph } from '../document/paragraph';
import '../sections/index';
import { SizeF } from '../document/page-setup';
import { stylesFor } from '../styles/index';
import { emptyDocDefaults } from '../styles/doc-defaults';

/** The code page DocIO uses for text that is not UTF-8 (`DLSConstants.WindowsCodePage`). */
const WINDOWS_CODE_PAGE: string = 'windows-1252';

/**
 * Decodes the bytes of a text file. Without an explicit encoding the text is UTF-8 when the bytes are valid UTF-8 (the
 * `Utf8Checker` of DocIO) and Windows-1252 otherwise. A byte order mark selects UTF-8, UTF-16 LE or UTF-16 BE.
 *
 * @param {Uint8Array} bytes - The bytes.
 * @param {string} encoding - A TextDecoder label, or undefined to detect the encoding.
 * @returns {string} The text.
 * @private
 */
export function decodeTextBytes(bytes: Uint8Array, encoding: string | undefined): string {
    if (encoding !== undefined) {
        return stripByteOrderMark(new TextDecoder(encoding).decode(bytes));
    }
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    }
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    }
    try {
        return stripByteOrderMark(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch {
        return new TextDecoder(WINDOWS_CODE_PAGE).decode(bytes);
    }
}

function stripByteOrderMark(text: string): string {
    return text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;
}

/**
 * Adds the lines of the text to the document. A new paragraph starts at each line break (CRLF, CR or LF); the first line
 * goes into the last paragraph of the document, and an empty last line does not add a paragraph. The word and character counts
 * of the document properties are updated; the paragraph count is read-only in this library, so it is not.
 *
 * @param {string} text - The text.
 * @param {WordDocument} doc - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function readText(text: string, doc: WordDocument): void {
    const normalized: string = text.split('\r\n').join('\n').split('\r').join('\n');
    const lines: string[] = normalized.split('\n');
    let last: Paragraph | undefined = lastParagraph(doc);
    if (last === undefined) {
        last = doc.body.appendParagraph();
    }
    let wordCount: number = 0;
    for (let i: number = 0; i < lines.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const line: string = lines[i];
        if (line !== '') {
            for (const word of line.split(' ')) {
                if (word !== '') {
                    wordCount++;
                }
            }
        }
        if (i > 0 && (i + 1 < lines.length || line !== '')) {
            last = doc.body.appendParagraph();
        }
        if (line !== '') {
            last.appendText(line);
        }
    }
    const properties: WordDocument['builtinDocumentProperties'] = doc.builtinDocumentProperties;
    properties.wordCount = wordCount;
    properties.charCount = normalized.split(' ').join('').split('\n').join('').length;
}

/**
 * Gives a new document the page setup and document defaults of a document that DocIO opens from a text file: an A4 page,
 * margins of 20 points (50 points on the left) and no default run or paragraph formatting.
 *
 * @param {WordDocument} doc - A new document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function applyTextDocumentDefaults(doc: WordDocument): void {
    const setup: WordDocument['lastSection']['pageSetup'] = doc.lastSection.pageSetup;
    setup.pageSize = new SizeF(595.3, 841.9);
    setup.margins.top = 20;
    setup.margins.right = 20;
    setup.margins.bottom = 20;
    setup.margins.left = 50;
    stylesFor(doc).replaceDocDefaults(emptyDocDefaults());
}

function lastParagraph(doc: WordDocument): Paragraph | undefined {
    const paragraphs: Paragraph[] = [];
    for (let i: number = 0; i < doc.body.paragraphs.count; i++) {
        // eslint-disable-next-line security/detect-object-injection
        paragraphs.push(doc.body.paragraphs[i]);
    }
    return paragraphs[paragraphs.length - 1];
}
