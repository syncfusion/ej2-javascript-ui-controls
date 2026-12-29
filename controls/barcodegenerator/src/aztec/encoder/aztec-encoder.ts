/* eslint-disable security/detect-object-injection */ // why: every index is an internally computed integer into an owned array; no caller-controlled key is used as a property name
import { AztecBitWriter } from './aztec-bit-writer';
import { AztecCandidate, AztecSymbolForm, AZTEC_CANDIDATES, selectCandidate, requiredCheckWords, fits } from './aztec-candidates';
import { AztecHighLevelResult, encodeHighLevel, toUtf8Bytes } from './aztec-data-encoder';
import { buildModeMessage } from './aztec-mode-message';
import { reedSolomonCheckWords } from './aztec-reed-solomon';
import { AztecSymbolBuilder } from './aztec-symbol-builder';

/**
 * Aztec Code encoder orchestration (Technical Design 6, 7.1 - 7.12, 5).
 *
 * value -> high-level bits -> stuffing / padding -> Reed-Solomon -> mode message -> matrix.
 * DOM independent and never throws: every failure is returned as a validation reason.
 *
 * @private
 */

/** Reasons the encoder can report, using the design 5 validation cascade names. @private */
export type AztecEncodeError = 'EmptyValue' | 'InvalidValueType' | 'InvalidSymbolForm' | 'InvalidLayers' |
'InvalidErrorCorrection' | 'UnsupportedCharacters' | 'CapacityExceeded' | 'InternalError';

/** @private */
export interface AztecEncodeResult {
    success: boolean;
    /** The failed validation step (C01 - C09). */
    error?: AztecEncodeError;
    /** The chosen candidate. */
    candidate?: AztecCandidate;
    /** Side length of the matrix. */
    size?: number;
    /** size * size modules, row-major, 1 = dark. */
    matrix?: Uint8Array;
}

function toBits(writer: AztecBitWriter): number[] {
    return Array.prototype.slice.call(writer.toArray());
}

function toWords(bits: number[], wordSize: number): number[] {
    const words: number[] = [];
    for (let i: number = 0; i + wordSize <= bits.length; i += wordSize) {
        let word: number = 0;
        for (let b: number = 0; b < wordSize; b++) { word = (word << 1) | bits[i + b]; }
        words.push(word);
    }
    return words;
}

// Equal-cost tie-break variants of the high-level encoder (see encodeHighLevel). They have the same
// bit length but different stuff-bit positions, so they can need a different word count - which can
// change the symbol size by one step. Variant 0 is the default; the others are computed lazily,
// only when variant 0 does not fit a candidate, so the common case costs a single pass.
const HIGH_LEVEL_VARIANTS: number = 16;

// No Aztec character costs less than 4 bits (a Digit-mode digit).
const MIN_BITS_PER_BYTE: number = 4;

type SuccessfulHighLevelSource = { success: true; variant: (index: number) => number[] };
type HighLevelSource =
    SuccessfulHighLevelSource |
    { success: false; variant: null };

function highLevelSource(value: string): HighLevelSource {
    const cache: (number[] | undefined)[] = [];
    const first: AztecHighLevelResult = encodeHighLevel(value, 0);
    if (!first.success) { return { success: false, variant: null }; }
    cache[0] = first.bits;
    return {
        success: true,
        variant: (index: number): number[] => {
            if (cache[index] === undefined) {
                const result: AztecHighLevelResult = encodeHighLevel(value, index);
                if (!result.success) { throw new Error('Unable to encode a previously validated value.'); }
                cache[index] = result.bits;
            }
            const cached: number[] | undefined = cache[index];
            if (cached === undefined) { throw new Error('High-level encoding cache was not populated.'); }
            return cached;
        }
    };
}

function wordsFor(bits: number[], candidate: AztecCandidate): number[] {
    const writer: AztecBitWriter = new AztecBitWriter().appendBits(bits).stuff(candidate.wordSize);
    return toWords(toBits(writer), candidate.wordSize);
}

// Data words for the candidate: variant 0 if it fits at the requested error correction, otherwise the
// first equal-length variant that does; falls back to the shortest found so the caller reports capacity.
function stuffedWords(
    source: SuccessfulHighLevelSource, candidate: AztecCandidate, errorCorrectionPercentage: number
): number[] {
    const compact: boolean = candidate.form === 'Compact';
    const required: number = requiredCheckWords(candidate.totalWords, errorCorrectionPercentage);
    let best: number[] = wordsFor(source.variant(0), candidate);
    // Stuffing never shortens the stream, so no variant can need fewer words than ceil(bits / wordSize).
    const floorWords: number = Math.ceil(source.variant(0).length / candidate.wordSize);
    if (floorWords + required > candidate.totalWords) { return best; }
    for (let v: number = 1; v < HIGH_LEVEL_VARIANTS && !fits(best.length, candidate.totalWords, required, compact); v++) {
        const words: number[] = wordsFor(source.variant(v), candidate);
        if (words.length < best.length) { best = words; }
    }
    return best;
}

/**
 * Builds the module matrix for `value` in a given candidate.
 *
 * @param {string} value - The text to encode.
 * @param {AztecCandidate} candidate - The symbol to use.
 * @param {number} errorCorrectionPercentage - Requested error-correction percentage.
 * @returns {Uint8Array | null} size * size modules (row-major, 1 = dark), or null when the
 * value cannot be encoded into this candidate.
 * @private
 */
export function encodeValue(value: string, candidate: AztecCandidate, errorCorrectionPercentage: number): Uint8Array | null {
    const result: AztecEncodeResult = encodeInto(value, candidate, errorCorrectionPercentage);
    if (!result.success || result.matrix === undefined) { return null; }
    return result.matrix;
}

function encodeInto(value: string, candidate: AztecCandidate, errorCorrectionPercentage: number): AztecEncodeResult {
    try {
        const high: HighLevelSource = highLevelSource(value);
        if (!high.success) { return { success: false, error: 'UnsupportedCharacters' }; }
        const dataWords: number[] = stuffedWords(high, candidate, errorCorrectionPercentage);
        const compact: boolean = candidate.form === 'Compact';
        const required: number = requiredCheckWords(candidate.totalWords, errorCorrectionPercentage);
        if (!fits(dataWords.length, candidate.totalWords, required, compact)) {
            return { success: false, error: 'CapacityExceeded' };
        }
        const checkWords: number[] = reedSolomonCheckWords(dataWords, candidate.totalWords - dataWords.length, candidate.wordSize);
        const message: AztecBitWriter = new AztecBitWriter();
        message.append(0, candidate.startPad);
        dataWords.concat(checkWords).forEach((word: number) => { message.append(word, candidate.wordSize); });
        const builder: AztecSymbolBuilder = new AztecSymbolBuilder(candidate);
        builder.drawGrid();
        builder.drawBullsEye();
        builder.drawOrientationMarks();
        builder.placeModeMessage(buildModeMessage(compact, candidate.layer, dataWords.length));
        builder.placeData(toBits(message));
        return { success: true, candidate, size: candidate.size, matrix: builder.toMatrix() };
    } catch (e) {
        return { success: false, error: 'InternalError' };
    }
}

/**
 * Validates the inputs, picks the smallest fitting candidate and builds the matrix.
 *
 * @param {string | number} value - The data (a number is converted with String()).
 * @param {AztecSymbolForm} symbolForm - 'Auto', 'Compact' or 'Full'.
 * @param {number} layers - 0 for automatic, otherwise a fixed layer count.
 * @param {number} errorCorrectionPercentage - Integer 5 - 95.
 * @returns {AztecEncodeResult} The matrix, or the first failed validation step.
 * @private
 */
export function encodeAztec(
    value: string | number, symbolForm: AztecSymbolForm, layers: number, errorCorrectionPercentage: number
): AztecEncodeResult {
    if (value === undefined || value === null || value === '') { return { success: false, error: 'EmptyValue' }; }
    if (typeof value !== 'string' && !(typeof value === 'number' && isFinite(value))) {
        return { success: false, error: 'InvalidValueType' };
    }
    if (symbolForm !== 'Auto' && symbolForm !== 'Compact' && symbolForm !== 'Full') {
        return { success: false, error: 'InvalidSymbolForm' };
    }
    const maxLayers: number = symbolForm === 'Compact' ? 4 : 32;
    if (typeof layers !== 'number' || Math.floor(layers) !== layers || layers < 0 || layers > maxLayers) {
        return { success: false, error: 'InvalidLayers' };
    }
    if (typeof errorCorrectionPercentage !== 'number' || Math.floor(errorCorrectionPercentage) !== errorCorrectionPercentage ||
        errorCorrectionPercentage < 5 || errorCorrectionPercentage > 95) {
        return { success: false, error: 'InvalidErrorCorrection' };
    }
    try {
        const text: string = String(value);
        // Reject input that cannot fit the largest symbol before the (super-linear) mode search runs, so an
        // oversized value cannot stall the caller. The cheapest possible encoding is 4 bits per byte (Digit mode).
        const bytes: number[] | null = toUtf8Bytes(text);
        if (bytes === null) { return { success: false, error: 'UnsupportedCharacters' }; }
        if (bytes.length * MIN_BITS_PER_BYTE > AZTEC_CANDIDATES[AZTEC_CANDIDATES.length - 1].bits) {
            return { success: false, error: 'CapacityExceeded' };
        }
        const high: HighLevelSource = highLevelSource(text);
        if (!high.success) { return { success: false, error: 'UnsupportedCharacters' }; }
        const candidate: AztecCandidate | null = selectCandidate(text, symbolForm, layers, errorCorrectionPercentage,
                                                                 (c: AztecCandidate): number =>
                                                                     stuffedWords(high, c, errorCorrectionPercentage).length);
        if (candidate === null) { return { success: false, error: 'CapacityExceeded' }; }
        return encodeInto(text, candidate, errorCorrectionPercentage);
    } catch (e) {
        return { success: false, error: 'InternalError' };
    }
}
