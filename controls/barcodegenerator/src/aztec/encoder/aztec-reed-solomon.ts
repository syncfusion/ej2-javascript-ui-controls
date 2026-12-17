/* eslint-disable security/detect-object-injection */ // why: every index is an internally computed integer into owned field tables; no caller-controlled key is used as a property name
/**
 * Aztec Code Reed-Solomon encoding over GF(2^n) (Technical Design 7.9 [PUB-TECH]).
 *
 * DOM independent. Independent of the QR Reed-Solomon module, which is neither reused nor
 * changed: Aztec uses roots alpha^1 .. alpha^checkWords and its own primitive polynomials.
 *
 * @private
 */

/** Primitive polynomial per field size in bits: GF(16), GF(64), GF(256), GF(1024), GF(4096). */
const PRIMITIVE_POLYNOMIALS: { [bits: number]: number } = {
    4: 0x13,
    6: 0x43,
    8: 0x12D,
    10: 0x409,
    12: 0x1069
};

/**
 * A Galois field GF(2^bits) with log / antilog tables.
 *
 * @private
 */
export class AztecGaloisField {
    /** Number of elements in the field. */
    public readonly size: number;
    /** Field width in bits. */
    public readonly bits: number;
    private expTable: number[] = [];
    private logTable: number[] = [];

    constructor(bits: number) {
        const polynomial: number = PRIMITIVE_POLYNOMIALS[bits];
        this.bits = bits;
        this.size = 1 << bits;
        let x: number = 1;
        for (let i: number = 0; i < this.size; i++) { this.logTable.push(0); }
        for (let i: number = 0; i < this.size - 1; i++) {
            this.expTable.push(x);
            this.logTable[x] = i;
            x <<= 1;
            if (x >= this.size) { x ^= polynomial; }
        }
        // Duplicate the cycle so that exp[a + b] needs no modulo for a, b < size - 1.
        for (let i: number = 0; i < this.size - 1; i++) { this.expTable.push(this.expTable[i]); }
    }

    /**
     * Returns alpha^power.
     *
     * @param {number} power - The exponent (0 or more).
     * @returns {number} The field element.
     * @private
     */
    public exp(power: number): number {
        return this.expTable[power % (this.size - 1)];
    }

    /**
     * Field addition (and subtraction): XOR.
     *
     * @param {number} a - First element.
     * @param {number} b - Second element.
     * @returns {number} a + b.
     * @private
     */
    public add(a: number, b: number): number {
        return a ^ b;
    }

    /**
     * Field multiplication.
     *
     * @param {number} a - First element.
     * @param {number} b - Second element.
     * @returns {number} a * b.
     * @private
     */
    public multiply(a: number, b: number): number {
        if (a === 0 || b === 0) { return 0; }
        return this.expTable[this.logTable[a] + this.logTable[b]];
    }

    /**
     * Multiplicative inverse of a non-zero element.
     *
     * @param {number} a - A non-zero element.
     * @returns {number} 1 / a.
     * @private
     */
    public inverse(a: number): number {
        return this.expTable[(this.size - 1) - this.logTable[a]];
    }
}

const fields: { [bits: number]: AztecGaloisField } = {};

/**
 * Returns the (cached) field of the given width.
 *
 * @param {number} bits - 4, 6, 8, 10 or 12.
 * @returns {AztecGaloisField} The field.
 * @private
 */
export function getAztecField(bits: number): AztecGaloisField {
    if (!fields[bits]) { fields[bits] = new AztecGaloisField(bits); }
    return fields[bits];
}

/**
 * Computes `checkWordCount` Reed-Solomon check words for `data` over GF(2^wordSize), using the
 * generator polynomial with roots alpha^1 .. alpha^checkWordCount. The result is the remainder
 * of data(x) * x^checkWordCount divided by the generator, highest-order word first.
 *
 * @param {number[]} data - Data words, each below 2^wordSize.
 * @param {number} checkWordCount - Number of check words to produce.
 * @param {number} wordSize - Word width in bits (4, 6, 8, 10 or 12).
 * @returns {number[]} The check words.
 * @private
 */
export function reedSolomonCheckWords(data: number[], checkWordCount: number, wordSize: number): number[] {
    const field: AztecGaloisField = getAztecField(wordSize);
    // Generator coefficients, highest order first, leading coefficient 1.
    let generator: number[] = [1];
    for (let root: number = 1; root <= checkWordCount; root++) {
        const next: number[] = [];
        const alpha: number = field.exp(root);
        for (let j: number = 0; j <= generator.length; j++) {
            const high: number = j < generator.length ? generator[j] : 0;
            const low: number = j > 0 ? field.multiply(generator[j - 1], alpha) : 0;
            next.push(high ^ low);
        }
        generator = next;
    }
    const check: number[] = [];
    for (let i: number = 0; i < checkWordCount; i++) { check.push(0); }
    for (let i: number = 0; i < data.length; i++) {
        const feedback: number = data[i] ^ check[0];
        for (let j: number = 0; j < checkWordCount - 1; j++) {
            check[j] = check[j + 1] ^ field.multiply(feedback, generator[j + 1]);
        }
        check[checkWordCount - 1] = field.multiply(feedback, generator[checkWordCount]);
    }
    return check;
}
