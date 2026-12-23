import { AztecSymbolForm } from './encoder/aztec-candidates';

/**
 * Aztec validation cascade (Technical Design 5) and public types.
 *
 * The cascade is first-failure-wins and never throws. Input checks (C01-C05) live here; encoding
 * failures (C06-C09) come from the encoder; the rendering-area check (C10 InsufficientSize) comes
 * from layout.
 */

/**
 * Defines the reasons the invalid event is triggered for the Aztec barcode.
 */
export type AztecInvalidReason =
    /**
     * The value is undefined, null or an empty string.
     */
    'EmptyValue' |
    /**
     * The value is not a string.
     */
    'InvalidValueType' |
    /**
     * The symbol form is not Auto, Compact or Full.
     */
    'InvalidSymbolForm' |
    /**
     * The layer count is not an integer or is out of range for the symbol form.
     */
    'InvalidLayers' |
    /**
     * The error correction percentage is not a whole number from 5 to 95.
     */
    'InvalidErrorCorrection' |
    /**
     * The value cannot be converted to UTF-8, for example a lone surrogate.
     */
    'UnsupportedCharacters' |
    /**
     * The value does not fit the requested symbol, or any symbol.
     */
    'CapacityExceeded' |
    /**
     * An internal encoding step failed.
     */
    'InternalError' |
    /**
     * The rendering area is too small to draw every module at a whole pixel size.
     */
    'InsufficientSize';

/**
 * Defines the arguments of the invalid event of the Aztec barcode.
 * Extends ValidateEvent.
 */
export interface AztecInvalidEventArgs {
    /** The localized description of the problem. */
    message: string;
    /** The reason the symbol was not rendered. */
    reason: AztecInvalidReason;
}

/** @private */
export type AztecRenderState = 'Valid' | 'Invalid' | 'Unrendered';

/** Smallest and largest error correction percentage. @private */
export const AZTEC_MIN_ERROR_CORRECTION: number = 5;
/** @private */
export const AZTEC_MAX_ERROR_CORRECTION: number = 95;

/**
 * Runs cascade steps C01-C05.
 *
 * @param {string | number} value - The value to encode.
 * @param {AztecSymbolForm} symbolForm - Auto, Compact or Full.
 * @param {number} layers - 0 for automatic, otherwise a fixed layer count.
 * @param {number} errorCorrectionPercentage - Whole number 5-95.
 * @returns {AztecInvalidReason | null} The first failed step, or null when the input is acceptable.
 * @private
 */
export function validateAztecInput(
    value: string | number, symbolForm: AztecSymbolForm, layers: number, errorCorrectionPercentage: number
): AztecInvalidReason | null {
    if (value === undefined || value === null || value === '') { return 'EmptyValue'; }
    if (typeof value !== 'string' && !(typeof value === 'number' && isFinite(value))) { return 'InvalidValueType'; }
    if (symbolForm !== 'Auto' && symbolForm !== 'Compact' && symbolForm !== 'Full') { return 'InvalidSymbolForm'; }
    const maxLayers: number = symbolForm === 'Compact' ? 4 : 32;
    if (typeof layers !== 'number' || Math.floor(layers) !== layers || layers < 0 || layers > maxLayers) {
        return 'InvalidLayers';
    }
    if (typeof errorCorrectionPercentage !== 'number' || Math.floor(errorCorrectionPercentage) !== errorCorrectionPercentage ||
        errorCorrectionPercentage < AZTEC_MIN_ERROR_CORRECTION || errorCorrectionPercentage > AZTEC_MAX_ERROR_CORRECTION) {
        return 'InvalidErrorCorrection';
    }
    return null;
}

/**
 * Returns the localization key for a reason. A value that does not fit a fixed layer count uses
 * CapacityExceeded (C07); one that fits no symbol of the requested form uses CapacityExceededAll (C08).
 *
 * @param {AztecInvalidReason} reason - The reason code.
 * @param {number} layers - The requested layer count (0 for automatic).
 * @returns {string} The key to look up with L10n.
 * @private
 */
export function aztecLocaleKey(reason: AztecInvalidReason, layers: number): string {
    if (reason === 'CapacityExceeded') { return layers > 0 ? 'CapacityExceeded' : 'CapacityExceededAll'; }
    return reason;
}
