import { WordDocument } from '../document/document';
import { DocumentComparer } from './comparer';
import { ComparisonOptions } from './comparison-options';

export { ComparisonOptions } from './comparison-options';

/**
 * Compares the document with a revised document (DocIO `WordDocument.Compare`).
 *
 * @param {WordDocument} this - The original document, which receives the tracked changes.
 * @param {WordDocument} document - The revised document.
 * @param {string} author - The author of the tracked changes. Defaults to `Author`.
 * @param {Date} dateTime - The date and time of the tracked changes. Defaults to now.
 * @param {ComparisonOptions} comparisonOptions - The comparison options. Defaults to `new ComparisonOptions()`.
 * @returns {void} Nothing is returned.
 * @private
 */
function compareDocuments(this: WordDocument, document: WordDocument, author?: string, dateTime?: Date,
                          comparisonOptions?: ComparisonOptions): void {
    if (!(document instanceof WordDocument)) {
        throw new TypeError('document must be a WordDocument');
    }
    if (document === this) {
        throw new TypeError('A document cannot be compared with itself');
    }
    new DocumentComparer(
        this,
        document,
        author === undefined ? 'Author' : author,
        dateTime === undefined ? new Date() : dateTime,
        comparisonOptions === undefined ? new ComparisonOptions() : comparisonOptions
    ).run();
}

Object.defineProperty(WordDocument.prototype, 'compare', {
    value: compareDocuments,
    writable: true,
    configurable: true
});
