/**
 * Defines the Aztec symbol forms.
 * Auto - Chooses the smallest Compact or Full-range symbol
 * Compact - Compact symbols (1 to 4 layers)
 * Full - Full-range symbols (1 to 32 layers)
 */
export type AztecSymbolForm =
    /** Chooses the smallest Compact or Full-range symbol that holds the value. */
    'Auto' |
    /** Compact symbols: 1 to 4 layers, 15 x 15 to 27 x 27 modules. */
    'Compact' |
    /** Full-range symbols: 1 to 32 layers, 19 x 19 to 151 x 151 modules. */
    'Full';

/**
 * Aztec Code candidate table, fit test and candidate selection.
 *
 * This module is DOM independent. It answers one question: given a value, a
 * symbol form, a fixed layer count and an error-correction percentage, which
 * Aztec symbol (Compact C1-C4 or Full F1-F32) should carry it?
 *
 * The 36-row parameter table follows the repository-defined capacity and size formulas in
 * Technical Design sections 7.7 and 7.11 [PUB-TECH]. Check-word counts depend on the encoded
 * data and requested error correction; the actual count is totalWords - dataWords.
 *
 * @private
 */

/**
 * One row of the Aztec parameter table.
 * @private
 */
export interface AztecCandidate {
    /** 'Compact' (C1-C4) or 'Full' (F1-F32). */
    form: 'Compact' | 'Full';
    /** Layer count: 1-4 for Compact, 1-32 for Full. */
    layer: number;
    /** Overall symbol side length in modules (15-151). */
    size: number;
    /** Total data + check bit capacity of the symbol. */
    bits: number;
    /** Codeword size in bits: 6, 8, 10 or 12. */
    wordSize: number;
    /** Total codewords the symbol holds (data words + check words). */
    totalWords: number;
    /** Leading zero-pad bits before the first codeword (bits not divisible by wordSize). */
    startPad: number;
}

/**
 * All 36 Aztec candidates (4 Compact + 32 Full), in ascending side-length order
 * with Compact before Full at an equal side length. [Design 7.7, PUB-TECH]
 * @private
 */
export const AZTEC_CANDIDATES: AztecCandidate[] = [
    { form: 'Compact', layer: 1, size: 15, bits: 104, wordSize: 6, totalWords: 17, startPad: 2 },
    { form: 'Compact', layer: 2, size: 19, bits: 240, wordSize: 6, totalWords: 40, startPad: 0 },
    { form: 'Full', layer: 1, size: 19, bits: 128, wordSize: 6, totalWords: 21, startPad: 2 },
    { form: 'Compact', layer: 3, size: 23, bits: 408, wordSize: 8, totalWords: 51, startPad: 0 },
    { form: 'Full', layer: 2, size: 23, bits: 288, wordSize: 6, totalWords: 48, startPad: 0 },
    { form: 'Compact', layer: 4, size: 27, bits: 608, wordSize: 8, totalWords: 76, startPad: 0 },
    { form: 'Full', layer: 3, size: 27, bits: 480, wordSize: 8, totalWords: 60, startPad: 0 },
    { form: 'Full', layer: 4, size: 31, bits: 704, wordSize: 8, totalWords: 88, startPad: 0 },
    { form: 'Full', layer: 5, size: 37, bits: 960, wordSize: 8, totalWords: 120, startPad: 0 },
    { form: 'Full', layer: 6, size: 41, bits: 1248, wordSize: 8, totalWords: 156, startPad: 0 },
    { form: 'Full', layer: 7, size: 45, bits: 1568, wordSize: 8, totalWords: 196, startPad: 0 },
    { form: 'Full', layer: 8, size: 49, bits: 1920, wordSize: 8, totalWords: 240, startPad: 0 },
    { form: 'Full', layer: 9, size: 53, bits: 2304, wordSize: 10, totalWords: 230, startPad: 4 },
    { form: 'Full', layer: 10, size: 57, bits: 2720, wordSize: 10, totalWords: 272, startPad: 0 },
    { form: 'Full', layer: 11, size: 61, bits: 3168, wordSize: 10, totalWords: 316, startPad: 8 },
    { form: 'Full', layer: 12, size: 67, bits: 3648, wordSize: 10, totalWords: 364, startPad: 8 },
    { form: 'Full', layer: 13, size: 71, bits: 4160, wordSize: 10, totalWords: 416, startPad: 0 },
    { form: 'Full', layer: 14, size: 75, bits: 4704, wordSize: 10, totalWords: 470, startPad: 4 },
    { form: 'Full', layer: 15, size: 79, bits: 5280, wordSize: 10, totalWords: 528, startPad: 0 },
    { form: 'Full', layer: 16, size: 83, bits: 5888, wordSize: 10, totalWords: 588, startPad: 8 },
    { form: 'Full', layer: 17, size: 87, bits: 6528, wordSize: 10, totalWords: 652, startPad: 8 },
    { form: 'Full', layer: 18, size: 91, bits: 7200, wordSize: 10, totalWords: 720, startPad: 0 },
    { form: 'Full', layer: 19, size: 95, bits: 7904, wordSize: 10, totalWords: 790, startPad: 4 },
    { form: 'Full', layer: 20, size: 101, bits: 8640, wordSize: 10, totalWords: 864, startPad: 0 },
    { form: 'Full', layer: 21, size: 105, bits: 9408, wordSize: 10, totalWords: 940, startPad: 8 },
    { form: 'Full', layer: 22, size: 109, bits: 10208, wordSize: 10, totalWords: 1020, startPad: 8 },
    { form: 'Full', layer: 23, size: 113, bits: 11040, wordSize: 12, totalWords: 920, startPad: 0 },
    { form: 'Full', layer: 24, size: 117, bits: 11904, wordSize: 12, totalWords: 992, startPad: 0 },
    { form: 'Full', layer: 25, size: 121, bits: 12800, wordSize: 12, totalWords: 1066, startPad: 8 },
    { form: 'Full', layer: 26, size: 125, bits: 13728, wordSize: 12, totalWords: 1144, startPad: 0 },
    { form: 'Full', layer: 27, size: 131, bits: 14688, wordSize: 12, totalWords: 1224, startPad: 0 },
    { form: 'Full', layer: 28, size: 135, bits: 15680, wordSize: 12, totalWords: 1306, startPad: 8 },
    { form: 'Full', layer: 29, size: 139, bits: 16704, wordSize: 12, totalWords: 1392, startPad: 0 },
    { form: 'Full', layer: 30, size: 143, bits: 17760, wordSize: 12, totalWords: 1480, startPad: 0 },
    { form: 'Full', layer: 31, size: 147, bits: 18848, wordSize: 12, totalWords: 1570, startPad: 8 },
    { form: 'Full', layer: 32, size: 151, bits: 19968, wordSize: 12, totalWords: 1664, startPad: 0 }

];

/** Maximum data words per form, used by the fit test. [Design 7.8] */
const COMPACT_MAX_DATA_WORDS: number = 64;
const FULL_MAX_DATA_WORDS: number = 2048;

/**
 * Minimum check words demanded by an error-correction percentage. [Design 7.8, SPEC DEC-6]
 *
 * required = floor((totalWords * p + 99) / 100) + 3
 *
 * The floor-with-+99 shape guarantees at least ceil(p%) extra check words plus the
 * fixed safety margin of 3.
 *
 * @param {number} totalWords - total codeword capacity of the candidate.
 * @param {number} errorCorrectionPercentage - requested error-correction percentage (p).
 * @returns {number} the minimum number of check words to reserve.
 * @private
 */
export function requiredCheckWords(totalWords: number, errorCorrectionPercentage: number): number {
    return Math.floor((totalWords * errorCorrectionPercentage + 99) / 100) + 3;
}

/**
 * Does a message of `dataWords` codewords fit a candidate with `totalWords` capacity,
 * once `required` check words are reserved? [Design 7.8]
 *
 * fits = dataWords >= 1
 *        AND dataWords + required <= totalWords
 *        AND dataWords <= (compact ? 64 : 2048)
 *
 * @param {number} dataWords - codewords the encoded message occupies.
 * @param {number} totalWords - total codeword capacity of the candidate.
 * @param {number} required - check words reserved for error correction.
 * @param {boolean} compact - true for a Compact candidate, false for Full.
 * @returns {boolean} true when the message fits once check words are reserved.
 * @private
 */
export function fits(dataWords: number, totalWords: number, required: number, compact: boolean): boolean {
    const maxData: number = compact ? COMPACT_MAX_DATA_WORDS : FULL_MAX_DATA_WORDS;
    return dataWords >= 1 && (dataWords + required) <= totalWords && dataWords <= maxData;
}

/**
 * The ordered candidate list to search for a given form and fixed layer count. [Design 6.1]
 *
 * - Auto + 0: all 36, ascending side length (Compact before Full at equal length).
 * - Auto + 1-4: Compact C1-C4, ascending side length.
 * - Auto + 5-32: Full F5-F32, ascending side length.
 * - Compact + 0: C1-C4, ascending side length.
 * - Compact + 1-4: the single exact candidate C_layers (no fallback).
 * - Full + 0: F1-F32, ascending side length.
 * - Full + 1-32: the single exact candidate F_layers (no fallback).
 *
 * Any other combination (out-of-range layers) yields an empty list, so the caller
 * selects nothing and reports a capacity error. AZTEC_CANDIDATES is already in the
 * required order, so filtering preserves it.
 *
 * @param {AztecSymbolForm} symbolForm - requested form ('Auto', 'Compact' or 'Full').
 * @param {number} layers - fixed layer count, or 0 for automatic sizing.
 * @returns {AztecCandidate[]} the ordered candidates to search, possibly empty.
 * @private
 */
export function candidatesForForm(symbolForm: AztecSymbolForm, layers: number): AztecCandidate[] {
    if (symbolForm === 'Compact') {
        if (layers === 0) {
            return AZTEC_CANDIDATES.filter(function (c: AztecCandidate): boolean { return c.form === 'Compact'; });
        }
        return AZTEC_CANDIDATES.filter(function (c: AztecCandidate): boolean {
            return c.form === 'Compact' && c.layer === layers;
        });
    }
    if (symbolForm === 'Full') {
        if (layers === 0) {
            return AZTEC_CANDIDATES.filter(function (c: AztecCandidate): boolean { return c.form === 'Full'; });
        }
        return AZTEC_CANDIDATES.filter(function (c: AztecCandidate): boolean {
            return c.form === 'Full' && c.layer === layers;
        });
    }
    // Auto.
    if (layers === 0) {
        return AZTEC_CANDIDATES.slice();
    }
    if (layers >= 1 && layers <= 4) {
        return AZTEC_CANDIDATES.filter(function (c: AztecCandidate): boolean { return c.form === 'Compact'; });
    }
    if (layers >= 5 && layers <= 32) {
        return AZTEC_CANDIDATES.filter(function (c: AztecCandidate): boolean { return c.form === 'Full'; });
    }
    return [];
}

/**
 * Data-word count for a candidate. Returns the number of `wordSize`-bit codewords the
 * encoded message occupies, or null when the message cannot be encoded.
 *
 * Supplied by the orchestrator (T1.6), because the bit length depends on the candidate's
 * word size through bit stuffing (design 7.6). Kept injectable so candidate selection is
 * testable on its own.
 * @private
 */
export type AztecDataWordsFn = (candidate: AztecCandidate) => number | null;

/**
 * Select the smallest Aztec candidate that carries `value`. [Design 6.1, 6.2]
 *
 * Searches `candidatesForForm(symbolForm, layers)` in order; the first candidate whose
 * data-word count fits (after reserving the error-correction share) wins. Returns null
 * when nothing fits - the caller raises CapacityExceeded (C07) for a fixed form or
 * CapacityExceededAll (C08) for Auto.
 *
 * `dataWordsFor` reports a candidate's data-word count (see AztecDataWordsFn); it returns
 * null for an encoding failure, which excludes that candidate.
 *
 * @param {string} value - the data to encode (used only by `dataWordsFor`).
 * @param {AztecSymbolForm} symbolForm - requested form ('Auto', 'Compact' or 'Full').
 * @param {number} layers - fixed layer count, or 0 for automatic sizing.
 * @param {number} errorCorrectionPercentage - requested error-correction percentage.
 * @param {AztecDataWordsFn} dataWordsFor - reports a candidate's data-word count, or null on failure.
 * @returns {AztecCandidate | null} the smallest fitting candidate, or null when none fits.
 * @private
 */
export function selectCandidate(
    value: string,
    symbolForm: AztecSymbolForm,
    layers: number,
    errorCorrectionPercentage: number,
    dataWordsFor: AztecDataWordsFn
): AztecCandidate | null {
    const candidates: AztecCandidate[] = candidatesForForm(symbolForm, layers);
    for (let i: number = 0; i < candidates.length; i++) {
        const candidate: AztecCandidate = candidates[parseInt(i.toString(), 10)];
        const dataWords: number | null = dataWordsFor(candidate);
        if (dataWords === null) {
            continue;
        }
        const required: number = requiredCheckWords(candidate.totalWords, errorCorrectionPercentage);
        if (fits(dataWords, candidate.totalWords, required, candidate.form === 'Compact')) {
            return candidate;
        }
    }
    return null;
}
