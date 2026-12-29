/**
 * @private
 */

import { registerWordMlPostReader, WordDocument } from '../document/document';
import { stylesFor } from '../styles/index';
import { emptyDocDefaults } from '../styles/doc-defaults';
import { readZip, ZipEntry } from '../../core/zip/index';

// A WordML file without a styles part (a Flat OPC with only the document) gets empty document defaults, as DocIO writes them;
// otherwise the defaults of a new document would apply (spacing after each paragraph, a 12 point theme font).
registerWordMlPostReader(function completeWordMlDocument(doc: WordDocument, zip: Uint8Array): void {
    if (!readZip(zip).some((entry: ZipEntry): boolean => /(^|\/)styles\.xml$/i.test(entry.name))) {
        stylesFor(doc).replaceDocDefaults(emptyDocDefaults());
    }
});
