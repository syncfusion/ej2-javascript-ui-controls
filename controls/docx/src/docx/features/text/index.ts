/**
 * @private
 */

import { registerTextConverter, registerTextWriter, WordDocument } from '../document/document';
import { applyTextDocumentDefaults, decodeTextBytes, readText } from './text-reader';
import { _saveText } from './text-writer';

// Register the plain text reader and writer used by WordDocument.open/openSync and save/saveSync with the `txt` format.
// The barrel does the wiring because the reader and writer import the document types and a static import inside the owning
// module would create a load-time cycle (same pattern as the RTF reader and writer).
registerTextConverter(function convertTextToDocument(bytes: Uint8Array, doc: WordDocument, encoding: string | undefined): void {
    applyTextDocumentDefaults(doc);
    readText(decodeTextBytes(bytes, encoding), doc);
});
registerTextWriter(function saveDocumentAsText(doc: WordDocument): Uint8Array {
    return _saveText(doc);
});

export { _documentText, _saveText } from './text-writer';
export { decodeTextBytes, readText } from './text-reader';
