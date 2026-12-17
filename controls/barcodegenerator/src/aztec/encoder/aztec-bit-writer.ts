/* eslint-disable security/detect-object-injection */ // why: every index is an internally computed integer into an owned bit array; no caller-controlled key is used as a property name
/**
 * Aztec Code exact-bit buffer with stuffing and padding (Technical Design 7.6 [PUB-TECH]).
 *
 * DOM independent. Bits are held one 0/1 value per entry, most significant bit first.
 * The writer holds the unstuffed high-level bits; `stuff` returns a NEW writer holding the
 * stuffed bits for one codeword size, so the same source can be re-stuffed for every candidate
 * layer word size (6, 8, 10 or 12).
 *
 * @private
 */
export class AztecBitWriter {
    private bitValues: number[] = [];
    private stuffedWordSize: number = 0;

    /**
     * Number of bits currently held.
     *
     * @returns {number} The bit count.
     * @private
     */
    public get length(): number {
        return this.bitValues.length;
    }

    /**
     * Appends the low `length` bits of `bits`, most significant bit first.
     *
     * @param {number} bits - The value whose low bits are appended.
     * @param {number} length - How many bits to append (0 to 32).
     * @returns {AztecBitWriter} This writer, for chaining.
     * @private
     */
    public append(bits: number, length: number): AztecBitWriter {
        for (let i: number = length - 1; i >= 0; i--) {
            // Arithmetic rather than shifts so that 32-bit values do not overflow to negative.
            this.bitValues.push(Math.floor(bits / Math.pow(2, i)) % 2);
        }
        return this;
    }

    /**
     * Appends bits that are already 0/1 values.
     *
     * @param {number[]} source - The 0/1 values to append.
     * @returns {AztecBitWriter} This writer, for chaining.
     * @private
     */
    public appendBits(source: number[]): AztecBitWriter {
        for (let i: number = 0; i < source.length; i++) {
            this.bitValues.push(source[i] ? 1 : 0);
        }
        return this;
    }

    /**
     * Applies the Aztec bit-stuffing rule for codeword size `wordSize` and returns the result
     * as a new writer. The source writer is not changed. The output length is always a
     * multiple of `wordSize`.
     *
     * Each step takes `wordSize` bits (bits past the end read as 1). If the first
     * wordSize-1 bits are all 1 the step emits them followed by a 0; if they are all 0 it emits
     * them followed by a 1; either way only wordSize-1 bits are consumed. Otherwise all
     * `wordSize` bits are emitted and consumed.
     *
     * @param {number} wordSize - Codeword size in bits (6, 8, 10 or 12).
     * @returns {AztecBitWriter} A new writer holding the stuffed bits.
     * @private
     */
    public stuff(wordSize: number): AztecBitWriter {
        const out: AztecBitWriter = new AztecBitWriter();
        const src: number[] = this.bitValues;
        const prefix: number = wordSize - 1;
        let i: number = 0;
        while (i < src.length) {
            const word: number[] = [];
            for (let j: number = 0; j < wordSize; j++) {
                word.push(i + j < src.length ? src[i + j] : 1);
            }
            let ones: boolean = true;
            let zeros: boolean = true;
            for (let j: number = 0; j < prefix; j++) {
                if (word[j] === 0) { ones = false; }
                if (word[j] === 1) { zeros = false; }
            }
            if (ones || zeros) {
                for (let j: number = 0; j < prefix; j++) { out.bitValues.push(word[j]); }
                out.bitValues.push(ones ? 0 : 1);
                i += prefix;
            } else {
                for (let j: number = 0; j < wordSize; j++) { out.bitValues.push(word[j]); }
                i += wordSize;
            }
        }
        out.stuffedWordSize = wordSize;
        return out;
    }

    /**
     * Pads with 1 bits, using the stuffing rule so that no padding codeword is all ones.
     * With `capacityBits` the writer is padded up to exactly that many bits; without it the
     * writer is padded to the next codeword boundary. Needs a writer returned by `stuff`.
     *
     * @param {number} capacityBits - Target length in bits (optional).
     * @returns {AztecBitWriter} This writer, for chaining.
     * @private
     */
    public pad(capacityBits?: number): AztecBitWriter {
        const b: number = this.stuffedWordSize;
        const target: number = capacityBits === undefined ? Math.ceil(this.bitValues.length / b) * b : capacityBits;
        while (this.bitValues.length < target) {
            const atBoundary: boolean = this.bitValues.length % b === 0;
            if (atBoundary && target - this.bitValues.length >= b) {
                for (let j: number = 0; j < b - 1; j++) { this.bitValues.push(1); }
                this.bitValues.push(0);
            } else {
                this.bitValues.push(1);
            }
        }
        return this;
    }

    /**
     * Returns the bits, one 0/1 value per byte, most significant bit first.
     *
     * @returns {Uint8Array} The bits.
     * @private
     */
    public toArray(): Uint8Array {
        return new Uint8Array(this.bitValues);
    }
}
