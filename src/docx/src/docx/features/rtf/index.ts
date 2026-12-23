/**
 * @private
 */

export { RtfLoadOptions, RtfWarning } from './rtf-options';
// A value export keeps this barrel (and its registration side effect) from being elided by the compiler.
export { _RtfParser } from './rtf-parser';
import { registerRtfConverter, WordDocument } from '../document/document';
import { RtfLoadOptions } from './rtf-options';
import { _RtfParser } from './rtf-parser';

// Register the RTF -> WordDocument conversion used by WordDocument.open/openSync.
// The barrel performs this wiring because the parser imports document types and a static
// import inside the owning module would create a load-time cycle (same pattern as HTML).
registerRtfConverter(function convertRtfToDocument(
    bytes: Uint8Array,
    doc: WordDocument,
    options: RtfLoadOptions | undefined
): void {
    new _RtfParser(bytes, doc, options).parse();
});
