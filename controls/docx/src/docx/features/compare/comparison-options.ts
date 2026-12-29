/**
 * Represents the options for comparison of two Word documents.
 *
 * ```typescript
 * let original: WordDocument = WordDocument.open(originalData);
 * let revised: WordDocument = WordDocument.open(revisedData);
 * // Ignore formatting changes while comparing the documents.
 * let options: ComparisonOptions = new ComparisonOptions();
 * options.detectFormatChanges = false;
 * original.compare(revised, 'Nancy Davolio', new Date(), options);
 * original.save('Result.docx');
 * ```
 *
 * @public
 */
export class ComparisonOptions {
    /**
     * Gets or sets a value indicating whether to detect format changes while comparing two Word documents.
     * The default value is `true`.
     *
     * ```typescript
     * let options: ComparisonOptions = new ComparisonOptions();
     * options.detectFormatChanges = false;
     * ```
     *
     * @default true
     * @public
     */
    detectFormatChanges: boolean;

    /**
     * Initializes a new instance of the {@link ComparisonOptions} class with the default values.
     *
     * @public
     */
    constructor() {
        this.detectFormatChanges = true;
    }
}
