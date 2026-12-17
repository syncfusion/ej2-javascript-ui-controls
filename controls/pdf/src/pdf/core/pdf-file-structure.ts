import { PdfCrossReferenceType } from './enumerator';
/**
 * `PdfFileStructure` class represents the internal structure of the PDF file.
 * ```typescript
 * // Load an existing PDF document
 * let document: PdfDocument = new PdfDocument(data, password);
 * // Access the internal file structure of the PDF document
 * let fileStructure: PdfFileStructure = document.fileStructure;
 * // Set the cross reference type
 * fileStructure.crossReferenceType = PdfCrossReferenceType.stream;
 * // Save the document
 * document.save('output.pdf');
 * // Destroy the document
 * document.destroy();
 * ```
 */
export class PdfFileStructure {
    /**
     * Specifies the type of cross-reference table used in the PDF file structure.
     *
     * @private
     */
    _crossReferenceType: PdfCrossReferenceType;
    /**
     * Indicates whether the PDF is written using incremental update mode.
     *
     * @private
     */
    _incrementalUpdate: boolean = true;
    /**
     * Indicates whether the document is saved using a linearized PDF structure.
     *
     * @private
     */
    _linearization: boolean | undefined;
    /**
     * Lazily evaluates whether a loaded document carries a strictly valid linearization.
     *
     * @private
     */
    _linearizationProbe?: () => boolean;
    /**
     * Indicates whether the linearization value was explicitly assigned by the user.
     *
     * @private
     */
    _linearizationAssigned: boolean = false;
    /**
     * Gets the cross reference type of the PDF document.
     *
     * @returns {PdfCrossReferenceType} - Returns the cross reference type of the PDF document.
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access the internal file structure of the PDF document
     * let fileStructure: PdfFileStructure = document.fileStructure;
     * // Get the cross reference type
     * let type: PdfCrossReferenceType = fileStructure.crossReferenceType;
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get crossReferenceType(): PdfCrossReferenceType {
        return this._crossReferenceType;
    }
    /**
     * Sets the cross reference type of the PDF document.
     *
     * @param {PdfCrossReferenceType} value - Specifies the cross reference type of the PDF document.
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access the internal file structure of the PDF document
     * let fileStructure: PdfFileStructure = document.fileStructure;
     * // Set the cross reference type
     * fileStructure.crossReferenceType = PdfCrossReferenceType.stream;
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    set crossReferenceType(value: PdfCrossReferenceType) {
        this._crossReferenceType = value;
    }
    /**
     * Gets the boolean flag indicating whether the update is incremental.
     *
     * @returns { boolean } - Returns true if the PDF document supports incremental updates, otherwise false
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access the internal file structure of the PDF document
     * let fileStructure: PdfFileStructure = document.fileStructure;
     * // Get the incremental update
     * let incrementalUpdate: boolean = fileStructure.isIncrementalUpdate;
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get isIncrementalUpdate(): boolean {
        return this._incrementalUpdate;
    }
    /**
     * Sets the boolean flag indicating whether the update is incremental.
     *
     * @param {boolean} value - If `true`, enables incremental updates for the PDF document; otherwise, disables it.
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access the internal file structure of the PDF document
     * let fileStructure: PdfFileStructure = document.fileStructure;
     * // Set the incremental updates
     * fileStructure.isIncrementalUpdate = false;
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    set isIncrementalUpdate(value: boolean) {
        this._incrementalUpdate = value;
    }
    /**
     * Gets or sets a value indicating whether the document is saved
     * using a linearized PDF structure for Fast Web View.
     *
     * For a loaded document the getter returns `true` only when the file carries a strictly valid
     * linearization (consistent file length, hint stream, first page, page count and offsets).
     * Assigning a value always takes precedence over the detected state.
     *
     * ```typescript
     * // Create a new PDF document
     * const document: PdfDocument = new PdfDocument();
     * // Check the document linearization
     * const linearized = document.fileStructure.linearization;
     * console.log(linearized);
     * document.save('linearized.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {boolean} Returns `true` if the document is linearized or will be saved as a linearized PDF; otherwise, `false`.
     */
    get linearization(): boolean {
        if (typeof this._linearization === 'undefined') {
            this._linearization = this._linearizationProbe ? this._linearizationProbe() : false;
        }
        return this._linearization;
    }
    /**
     * Sets a value indicating whether the document is saved using a linearized PDF structure for Fast Web View.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Save the document as a linearized PDF
     * document.fileStructure.linearization = true;
     * // Save the document
     * document.save('linearized.pdf');
     * // Disable linearization to save a standard PDF
     * document.fileStructure.linearization = false;
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {boolean} value - `true` to save the document as a linearized PDF; otherwise, `false`.
     */
    set linearization(value: boolean) {
        this._linearization = value;
        this._linearizationAssigned = true;
    }
}
