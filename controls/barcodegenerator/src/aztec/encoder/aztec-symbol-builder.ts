/* eslint-disable security/detect-object-injection */ // why: every index is an internally computed integer into an owned module array; no caller-controlled key is used as a property name
import { AztecCandidate } from './aztec-candidates';

/**
 * Aztec Code matrix structure and bit placement (Technical Design 7.11, 7.12 [PUB-TECH]).
 *
 * DOM independent. The matrix is a flat row-major Uint8Array of size * size modules,
 * 1 = dark, 0 = light. Coordinates below are (x = column, y = row).
 *
 * @private
 */
export class AztecSymbolBuilder {
    /** Side length in modules. */
    public readonly size: number;
    private readonly compact: boolean;
    private readonly layers: number;
    private readonly center: number;
    private readonly modules: Uint8Array;

    constructor(candidate: AztecCandidate) {
        this.compact = candidate.form === 'Compact';
        this.layers = candidate.layer;
        this.size = candidate.size;
        this.center = Math.floor(candidate.size / 2);
        this.modules = new Uint8Array(candidate.size * candidate.size);
    }

    /**
     * Reads a module.
     *
     * @param {number} x - Column.
     * @param {number} y - Row.
     * @returns {number} 1 if dark, otherwise 0.
     * @private
     */
    public get(x: number, y: number): number {
        return this.modules[(y * this.size) + x];
    }

    /**
     * Draws the Full-symbol reference grid: lines at c +/- 16k (k = 0, 1, 2 ...) in both
     * directions, dark where the distance from the centre is even. No-op for Compact.
     *
     * @returns {void}
     * @private
     */
    public drawGrid(): void {
        if (this.compact) { return; }
        const c: number = this.center;
        for (let offset: number = 0; offset <= c; offset += 16) {
            for (let j: number = c & 1; j < this.size; j += 2) {
                this.set(c - offset, j);
                this.set(c + offset, j);
                this.set(j, c - offset);
                this.set(j, c + offset);
            }
        }
    }

    /**
     * Draws the bull's-eye: dark square rings at Chebyshev distance 0, 2, 4 (Compact) or
     * 0, 2, 4, 6 (Full), light rings between.
     *
     * @returns {void}
     * @private
     */
    public drawBullsEye(): void {
        const c: number = this.center;
        const outer: number = this.compact ? 4 : 6;
        for (let d: number = 0; d <= outer; d++) {
            for (let k: number = -d; k <= d; k++) {
                const value: number = d % 2 === 0 ? 1 : 0;
                this.put(c + k, c - d, value);
                this.put(c + k, c + d, value);
                this.put(c - d, c + k, value);
                this.put(c + d, c + k, value);
            }
        }
    }

    /**
     * Draws the six orientation modules (three top-left, two top-right, one bottom-right).
     *
     * @returns {void}
     * @private
     */
    public drawOrientationMarks(): void {
        const c: number = this.center;
        const r: number = this.compact ? 5 : 7;
        this.set(c - r, c - r);
        this.set(c - r + 1, c - r);
        this.set(c - r, c - r + 1);
        this.set(c + r, c - r);
        this.set(c + r, c - r + 1);
        this.set(c + r, c + r - 1);
    }

    /**
     * Places the mode message bits on the ring around the bull's-eye.
     *
     * @param {number[]} bits - 28 (Compact) or 40 (Full) bits.
     * @returns {void}
     * @private
     */
    public placeModeMessage(bits: number[]): void {
        const c: number = this.center;
        if (this.compact) {
            for (let i: number = 0; i < 7; i++) {
                const o: number = c - 3 + i;
                this.put(o, c - 5, bits[i]);
                this.put(c + 5, o, bits[i + 7]);
                this.put(o, c + 5, bits[20 - i]);
                this.put(c - 5, o, bits[27 - i]);
            }
        } else {
            for (let i: number = 0; i < 10; i++) {
                const o: number = c - 5 + i + Math.floor(i / 5);
                this.put(o, c - 7, bits[i]);
                this.put(c + 7, o, bits[i + 10]);
                this.put(o, c + 7, bits[29 - i]);
                this.put(c - 7, o, bits[39 - i]);
            }
        }
    }

    /**
     * Places the message (start padding + data words + check words) layer by layer from the
     * outermost layer inwards, two modules wide, counter-clockwise starting on the left side.
     *
     * @param {number[]} bits - The full message, exactly the candidate's bit capacity.
     * @returns {void}
     * @private
     */
    public placeData(bits: number[]): void {
        const base: number = (this.compact ? 11 : 14) + (4 * this.layers);
        const map: number[] = this.alignmentMap(base);
        const last: number = base - 1;
        let offset: number = 0;
        for (let i: number = 0; i < this.layers; i++) {
            const rowSize: number = ((this.layers - i) * 4) + (this.compact ? 9 : 12);
            for (let j: number = 0; j < rowSize; j++) {
                const column: number = 2 * j;
                for (let k: number = 0; k < 2; k++) {
                    this.put(map[(2 * i) + k], map[(2 * i) + j], bits[offset + column + k]);
                    this.put(map[(2 * i) + j], map[last - (2 * i) - k], bits[offset + (2 * rowSize) + column + k]);
                    this.put(map[last - (2 * i) - k], map[last - (2 * i) - j], bits[offset + (4 * rowSize) + column + k]);
                    this.put(map[last - (2 * i) - j], map[(2 * i) + k], bits[offset + (6 * rowSize) + column + k]);
                }
            }
            offset += rowSize * 8;
        }
    }

    /**
     * Returns the finished matrix.
     *
     * @returns {Uint8Array} size * size modules, row-major, 1 = dark.
     * @private
     */
    public toMatrix(): Uint8Array {
        return this.modules;
    }

    // Maps a grid-free coordinate to its real coordinate: identity for Compact, and for Full
    // it skips the reference-grid lines at every 16th row/column from the centre.
    private alignmentMap(base: number): number[] {
        const map: number[] = [];
        for (let i: number = 0; i < base; i++) { map.push(i); }
        if (!this.compact) {
            const half: number = base / 2;
            const c: number = this.center;
            for (let i: number = 0; i < half; i++) {
                const shift: number = i + Math.floor(i / 15);
                map[half - i - 1] = c - shift - 1;
                map[half + i] = c + shift + 1;
            }
        }
        return map;
    }

    private set(x: number, y: number): void {
        this.put(x, y, 1);
    }

    private put(x: number, y: number, value: number): void {
        this.modules[(y * this.size) + x] = value ? 1 : 0;
    }
}
