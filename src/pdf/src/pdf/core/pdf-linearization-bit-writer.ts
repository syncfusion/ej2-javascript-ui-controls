/**
 * Big-endian bit writer used to encode PDF linearization hint streams.
 *
 * Writes individual bit fields into a byte array, packing the most significant
 * bit first within each byte. `flush()` pads the current byte with zero bits
 * so a vector ends on a byte boundary, matching the layout required by
 * ISO 32000-2:2020 Annex F.
 *
 * @private
 */
export class _PdfLinearizationBitWriter {
    /**
     * Buffer of fully-written bytes.
     *
     * @private
     */
    _bytes: number[] = [];
    /**
     * Bits accumulated into the current byte (most significant first).
     *
     * @private
     */
    _currentByte: number = 0;
    /**
     * Number of bits currently held in `_currentByte`.
     *
     * @private
     */
    _bitCount: number = 0;
    /**
     * Writes a single bit.
     *
     * @private
     * @param {number} bit - 0 or 1.
     * @returns {void} nothing.
     */
    _writeBit(bit: number): void {
        this._currentByte = (this._currentByte << 1) | (bit & 1);
        this._bitCount++;
        if (this._bitCount === 8) {
            this._bytes.push(this._currentByte & 0xff);
            this._currentByte = 0;
            this._bitCount = 0;
        }
    }
    /**
     * Writes a multi-bit value using the requested number of bits.
     *
     * The value is written most-significant-bit-first. `count` must be in the
     * range `0..32`. When `count` is `0` the call is a no-op (Annex F uses
     * `NBits(0) = 0` as the zero-width signal).
     *
     * @private
     * @param {number} value - Value to write.
     * @param {number} count - Number of bits.
     * @returns {void} nothing.
     */
    _writeBits(value: number, count: number): void {
        let remaining: number = count;
        if (remaining <= 0) {
            return;
        }
        // Clamp the value into `count` bits so it cannot overflow the field.
        if (remaining < 32) {
            value = value & ((1 << remaining) - 1);
        } else if (remaining === 32) {
            value = value | 0;
        }
        while (remaining > 0) {
            const bitsAvailable: number = 8 - this._bitCount;
            const bitsToWrite: number = remaining < bitsAvailable ? remaining : bitsAvailable;
            const shift: number = remaining - bitsToWrite;
            const chunk: number = (value >> shift) & ((1 << bitsToWrite) - 1);
            this._currentByte = (this._currentByte << bitsToWrite) | chunk;
            this._bitCount += bitsToWrite;
            remaining -= bitsToWrite;
            if (this._bitCount === 8) {
                this._bytes.push(this._currentByte & 0xff);
                this._currentByte = 0;
                this._bitCount = 0;
            }
        }
    }
    /**
     * Pads the current byte with zero bits so the next write starts on a byte
     * boundary.
     *
     * @private
     * @returns {void} nothing.
     */
    _flush(): void {
        if (this._bitCount === 0) {
            return;
        }
        this._currentByte = this._currentByte << (8 - this._bitCount);
        this._bytes.push(this._currentByte & 0xff);
        this._currentByte = 0;
        this._bitCount = 0;
    }
    /**
     * Returns the bytes written so far.
     *
     * @private
     * @returns {Uint8Array} Encoded bytes.
     */
    _getBytes(): Uint8Array {
        this._flush();
        return new Uint8Array(this._bytes);
    }
    /**
     * Resets the writer back to its initial state.
     *
     * @private
     * @returns {void} nothing.
     */
    _reset(): void {
        this._bytes = [];
        this._currentByte = 0;
        this._bitCount = 0;
    }
}
