/**
 * @private
 */

import { registerRtfWriter, WordDocument } from '../document/document';
import { _saveRtf } from './rtf-writer';

// Register the WordDocument -> RTF writer used by WordDocument.save and saveSync with the `rtf` format.
// The barrel does the wiring because the writer imports the document types and a static import inside the owning module
// would create a load-time cycle (same pattern as the RTF reader and the HTML converter).
registerRtfWriter(function saveDocumentAsRtf(doc: WordDocument): Uint8Array {
    return _saveRtf(doc);
});

export { _saveRtf } from './rtf-writer';
