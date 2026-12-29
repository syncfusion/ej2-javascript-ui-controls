/* eslint-disable security/detect-object-injection */ // why: every index is an internally computed integer into an owned array; no caller-controlled key is used as a property name
import { reedSolomonCheckWords } from './aztec-reed-solomon';

/**
 * Aztec Code mode message (Technical Design 7.10 [PUB-TECH]).
 *
 * The mode message tells a reader the layer count and the number of data words. It is
 * protected by Reed-Solomon over GF(16): Compact = 2 + 6 data bits + 5 check words (28 bits);
 * Full = 5 + 11 data bits + 6 check words (40 bits).
 *
 * @private
 */

/**
 * Builds the mode message bits, most significant bit first.
 *
 * @param {boolean} compact - True for a Compact symbol, false for Full.
 * @param {number} layers - Layer count (1-4 Compact, 1-32 Full).
 * @param {number} dataWords - Number of data codewords (1-64 Compact, 1-2048 Full).
 * @returns {number[]} 28 (Compact) or 40 (Full) bits, one 0/1 value per entry.
 * @private
 */
export function buildModeMessage(compact: boolean, layers: number, dataWords: number): number[] {
    const wordCount: number = compact ? 2 : 4;
    const checkCount: number = compact ? 5 : 6;
    const value: number = compact
        ? (((layers - 1) << 6) | (dataWords - 1))
        : (((layers - 1) << 11) | (dataWords - 1));
    const words: number[] = [];
    for (let i: number = wordCount - 1; i >= 0; i--) { words.push((value >> (4 * i)) & 0xF); }
    const all: number[] = words.concat(reedSolomonCheckWords(words, checkCount, 4));
    const bits: number[] = [];
    for (let i: number = 0; i < all.length; i++) {
        for (let b: number = 3; b >= 0; b--) { bits.push((all[i] >> b) & 1); }
    }
    return bits;
}
