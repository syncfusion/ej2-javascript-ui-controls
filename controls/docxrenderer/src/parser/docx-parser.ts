import { WordDocument, registerContentControlsFeature, registerDrawingFeature, registerChartsFeature, registerThemeFeature, registerSettingsFeature, registerFontTableFeature, registerEditableRangesFeature, registerCustomXmlFeature, registerSectionsFeature, registerNumberingFeature, registerHeadersFootersFeature, registerFieldsFeature, registerCommentsFeature, registerRevisionsFeature, registerOleObjectFeature, registerBibliographyFeature, registerBookmarksFeature, registerGlossaryFeature, registerImagesFeature, registerMailMergeFeature, registerPropertiesFeature, registerWebSettingsFeature, registerStylesFeature, registerStylesWithEffectsFeature, registerTablesFeature, registerWatermarkFeature } from '@syncfusion/ej2-docx';
import { DocxParseResult } from './docx-types';

/**
 * Loads DOCX binary data into an EJ2-Docx `WordDocument`.
 *
 * Validates the DOCX package structure and provides error information for debugging.
 *
 * @remarks
 * DOCX files are ZIP archives with XML content. This parser validates the ZIP signature
 * and delegates to EJ2-Docx for structure parsing. It provides no-op error handling
 * suitable for client-side use where conversion can gracefully fall back to server-side.
 *
 * @public
 */
export class DocxParser {
    /**
     * Registers every EJ2-Docx feature that the package root exports a register function for, because
     * `sideEffects: false` lets bundlers drop modules that are not imported by name. The notes feature has no
     * exported register function; it is loaded through the `Footnote` import in the converter. Safe to call more than once.
     *
     * @returns {void}
     */
    public registerFeatures(): void {
        registerContentControlsFeature();
        registerDrawingFeature();
        registerChartsFeature();
        registerThemeFeature();
        registerSettingsFeature();
        registerFontTableFeature();
        registerEditableRangesFeature();
        registerCustomXmlFeature();
        registerSectionsFeature();
        registerNumberingFeature();
        registerHeadersFootersFeature();
        registerFieldsFeature();
        registerCommentsFeature();
        registerRevisionsFeature();
        registerOleObjectFeature();
        registerBibliographyFeature();
        registerBookmarksFeature();
        registerGlossaryFeature();
        registerImagesFeature();
        registerMailMergeFeature();
        registerPropertiesFeature();
        registerWebSettingsFeature();
        registerStylesFeature();
        registerStylesWithEffectsFeature();
        registerTablesFeature();
        registerWatermarkFeature();
    }

    /**
     * Parses DOCX bytes using EJ2-Docx.
     *
     * Validates ZIP structure and opens the document with EJ2-Docx. Returns a result
     * object with `success` flag and either the parsed document or an error message.
     * This method does not throw; use the result to determine if parsing succeeded.
     *
     * @param {Uint8Array} docxBytes - Binary data of the DOCX file.
     * @returns {DocxParseResult} The parse result with success flag and document or error.
     *
     * @remarks
     * Error cases:
     * - Invalid ZIP signature: File is not a DOCX package
     * - WordDocument.open() fails: File is corrupted or malformed OOXML
     * - Any exception: Wrapped in error message for debugging
     *
     * Suitable for client-side error handling where the caller can fall back to server-side conversion.
     */
    public parseDocx(docxBytes: Uint8Array): DocxParseResult {
        // EJ2-Docx detects HTML content itself and converts it to a document, so HTML bytes are accepted as well.
        if (!this.isValidDocxData(docxBytes) && !this.isHtmlData(docxBytes)) {
            return { success: false, error: 'The data is not a valid DOCX package (invalid ZIP signature).' };
        }
        try {
            this.registerFeatures();
            return { success: true, document: WordDocument.open(docxBytes) };
        } catch (error) {
            const errMsg: string = error instanceof Error ? error.message : 'Unknown error';
            return { success: false, error: 'Failed to parse DOCX: ' + errMsg };
        }
    }

    /**
     * Checks the ZIP signature ("PK") that every DOCX package starts with.
     *
     * All DOCX files are ZIP archives and start with bytes 0x50 0x4B ("PK").
     * This is a quick format validation before attempting full parsing.
     *
     * @param {Uint8Array} data - Binary data to validate.
     * @returns {boolean} True when the data looks like a ZIP package.
     *
     * @remarks
     * A valid ZIP signature is necessary but not sufficient for a valid DOCX.
     * It only confirms the file is a ZIP archive, not that it contains valid OOXML.
     */
    public isValidDocxData(data: Uint8Array): boolean {
        return data.length >= 4 && data[0] === 0x50 && data[1] === 0x4B;
    }

    /**
     * Checks whether the bytes look like HTML text: after an optional UTF-8 BOM and white space, the first character is `<`.
     *
     * @param {Uint8Array} data - The bytes to check.
     * @returns {boolean} True when the data starts like an HTML document or fragment.
     */
    public isHtmlData(data: Uint8Array): boolean {
        let i: number = data.length >= 3 && data[0] === 0xEF && data[1] === 0xBB && data[2] === 0xBF ? 3 : 0;
        while (i < data.length && (data[i as number] === 0x20 || data[i as number] === 0x09 ||
            data[i as number] === 0x0A || data[i as number] === 0x0D)) {
            i++;
        }
        return i < data.length && data[i as number] === 0x3C;
    }
}
