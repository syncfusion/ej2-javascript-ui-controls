/* eslint-disable security/detect-object-injection -- integer indexes into byte buffers and fixed tables bounded by their length; never user-controlled property names */
/**
 * Bounds-checked byte cursor over the RTF input.
 *
 * The input is viewed as Latin-1: one byte is one character code. Code-page decoding happens later.
 *
 * @private
 */
export class _RtfReader {
    /**
     * The input bytes.
     */
    readonly data: Uint8Array;
    /**
     * The next byte to read.
     */
    position: number = 0;
    /**
     * The input length in bytes.
     */
    readonly length: number;

    constructor(data: Uint8Array) {
        this.data = data;
        this.length = data.length;
    }

    /**
     * Gets whether every byte has been read.
     *
     * @returns {boolean} True at the end of the input.
     */
    get atEnd(): boolean {
        return this.position >= this.length;
    }

    /**
     * Reads one byte, or -1 at the end of the input.
     *
     * @returns {number} The byte value or -1.
     */
    read(): number {
        return this.position < this.length ? this.data[this.position++] : -1;
    }

    /**
     * Returns the next byte without consuming it, or -1 at the end.
     *
     * @returns {number} The byte value or -1.
     */
    peek(): number {
        return this.position < this.length ? this.data[this.position] : -1;
    }

    /**
     * Returns the position of the next `}` at or after the current position, or the input length when none exists.
     *
     * @returns {number} The index.
     */
    indexOfGroupEnd(): number {
        const data: Uint8Array = this.data;
        for (let i: number = this.position; i < this.length; i++) {
            if (data[i] === 0x7D) {
                return i;
            }
        }
        return this.length;
    }

    /**
     * Advances over up to `count` bytes and returns how many were actually available.
     *
     * @param {number} count - The requested byte count.
     * @returns {number} The number of bytes skipped.
     */
    skip(count: number): number {
        const available: number = Math.max(0, Math.min(count, this.length - this.position));
        this.position += available;
        return available;
    }

    /**
     * Returns a view of up to `count` bytes at the cursor and advances over them. No copy is made.
     *
     * @param {number} count - The requested byte count.
     * @returns {Uint8Array} The view, shorter than `count` when the input is truncated.
     */
    take(count: number): Uint8Array {
        const start: number = this.position;
        const taken: number = this.skip(count);
        return this.data.subarray(start, start + taken);
    }
}
