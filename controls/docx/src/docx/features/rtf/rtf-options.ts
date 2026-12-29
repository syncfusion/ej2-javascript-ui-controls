/**
 * Options, limits and warnings for the RTF reader.
 *
 * @private
 */

/**
 * One problem the RTF reader repaired or could not represent.
 *
 * @private
 */
export interface RtfWarning {
    /**
     * Stable identifier, for example `unsupported-feature`, `limit-exceeded` or `repaired-structure`.
     */
    readonly code: string;
    /**
     * Human-readable description.
     */
    readonly message: string;
    /**
     * Byte offset in the RTF input near the problem.
     */
    readonly offset: number;
    /**
     * Feature identifier for `unsupported-feature` warnings, for example `ink`.
     */
    readonly feature?: string;
}

/**
 * Options that control how RTF content is read.
 *
 * @private
 */
export interface RtfLoadOptions {
    /**
     * Windows code page used when the file declares none. Defaults to 1252.
     */
    readonly defaultCodePage?: number;
    /**
     * Maximum group nesting depth. Deeper content is skipped with a warning. Defaults to 4096.
     */
    readonly maxGroupDepth?: number;
    /**
     * Maximum input size in bytes. Defaults to 1 GiB, which does not restrict valid files up to about 100 MB.
     */
    readonly maxInputBytes?: number;
    /**
     * Maximum decoded size in bytes of one picture. Defaults to 256 MiB.
     */
    readonly maxPictureBytes?: number;
    /**
     * Maximum length in bytes honoured for one `\binN` control word. Defaults to 256 MiB.
     */
    readonly maxBinLength?: number;
    /**
     * Maximum number of cells in one table. Defaults to 1,000,000.
     */
    readonly maxTableCells?: number;
    /**
     * When true, an invalid header or truncated data throws instead of producing a best-effort document.
     */
    readonly strict?: boolean;
    /**
     * Receives every warning as it is produced. Warnings are never written to the console.
     */
    readonly onWarning?: (warning: RtfWarning) => void;
}

/**
 * Fully resolved options.
 *
 * @private
 */
export interface _RtfResolvedOptions {
    readonly defaultCodePage: number;
    readonly maxGroupDepth: number;
    readonly maxInputBytes: number;
    readonly maxPictureBytes: number;
    readonly maxBinLength: number;
    readonly maxTableCells: number;
    readonly strict: boolean;
    readonly onWarning: ((warning: RtfWarning) => void) | undefined;
}

const MIB: number = 1024 * 1024;

/**
 * Applies defaults to user options. Non-positive or non-finite numbers fall back to the default.
 *
 * @param {RtfLoadOptions} options - The user options.
 * @returns {_RtfResolvedOptions} The resolved options.
 * @private
 */
export function _resolveRtfOptions(options?: RtfLoadOptions): _RtfResolvedOptions {
    const source: RtfLoadOptions = options === undefined ? {} : options;
    return {
        defaultCodePage: positive(source.defaultCodePage, 1252),
        maxGroupDepth: positive(source.maxGroupDepth, 4096),
        maxInputBytes: positive(source.maxInputBytes, 1024 * MIB),
        maxPictureBytes: positive(source.maxPictureBytes, 256 * MIB),
        maxBinLength: positive(source.maxBinLength, 256 * MIB),
        maxTableCells: positive(source.maxTableCells, 1000000),
        strict: source.strict === true,
        onWarning: source.onWarning
    };
}

/**
 * Returns the value when it is a positive finite number, otherwise the fallback.
 *
 * @param {number} value - The user value.
 * @param {number} fallback - The default.
 * @returns {number} The resolved number.
 */
function positive(value: number | undefined, fallback: number): number {
    return value !== undefined && isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

/**
 * Collects warnings, forwards them to the callback and caps memory use.
 *
 * @private
 */
export class _RtfWarnings {
    /**
     * Maximum number of warnings kept in the list. Later ones are counted but not stored.
     */
    static readonly maxStored: number = 1000;
    private readonly list: RtfWarning[] = [];
    private droppedCount: number = 0;
    private readonly callback: ((warning: RtfWarning) => void) | undefined;

    constructor(callback: ((warning: RtfWarning) => void) | undefined) {
        this.callback = callback;
    }

    /**
     * Gets the stored warnings.
     *
     * @returns {ReadonlyArray<RtfWarning>} The warnings.
     */
    get items(): ReadonlyArray<RtfWarning> {
        return this.list;
    }

    /**
     * Gets how many warnings were produced but not stored.
     *
     * @returns {number} The dropped count.
     */
    get dropped(): number {
        return this.droppedCount;
    }

    /**
     * Reports a warning. A throwing callback never aborts parsing.
     *
     * @param {string} code - The warning code.
     * @param {string} message - The description.
     * @param {number} offset - The byte offset.
     * @param {string} feature - The optional feature identifier.
     * @returns {void}
     */
    report(code: string, message: string, offset: number, feature?: string): void {
        const warning: RtfWarning = feature === undefined
            ? { code: code, message: message, offset: offset }
            : { code: code, message: message, offset: offset, feature: feature };
        if (this.list.length < _RtfWarnings.maxStored) {
            this.list.push(warning);
        } else {
            this.droppedCount++;
        }
        if (this.callback !== undefined) {
            try {
                this.callback(warning);
            } catch {
                // A faulty callback must not break loading.
            }
        }
    }
}
