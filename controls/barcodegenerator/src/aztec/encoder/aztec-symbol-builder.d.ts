import { AztecCandidate } from './aztec-candidates';
/**
 * Aztec Code matrix structure and bit placement (Technical Design 7.11, 7.12 [PUB-TECH]).
 *
 * DOM independent. The matrix is a flat row-major Uint8Array of size * size modules,
 * 1 = dark, 0 = light. Coordinates below are (x = column, y = row).
 *
 * @private
 */
export declare class AztecSymbolBuilder {
    /** Side length in modules. */
    readonly size: number;
    private readonly compact;
    private readonly layers;
    private readonly center;
    private readonly modules;
    constructor(candidate: AztecCandidate);
    /**
     * Reads a module.
     *
     * @param {number} x - Column.
     * @param {number} y - Row.
     * @returns {number} 1 if dark, otherwise 0.
     * @private
     */
    get(x: number, y: number): number;
    /**
     * Draws the Full-symbol reference grid: lines at c +/- 16k (k = 0, 1, 2 ...) in both
     * directions, dark where the distance from the centre is even. No-op for Compact.
     *
     * @returns {void}
     * @private
     */
    drawGrid(): void;
    /**
     * Draws the bull's-eye: dark square rings at Chebyshev distance 0, 2, 4 (Compact) or
     * 0, 2, 4, 6 (Full), light rings between.
     *
     * @returns {void}
     * @private
     */
    drawBullsEye(): void;
    /**
     * Draws the six orientation modules (three top-left, two top-right, one bottom-right).
     *
     * @returns {void}
     * @private
     */
    drawOrientationMarks(): void;
    /**
     * Places the mode message bits on the ring around the bull's-eye.
     *
     * @param {number[]} bits - 28 (Compact) or 40 (Full) bits.
     * @returns {void}
     * @private
     */
    placeModeMessage(bits: number[]): void;
    /**
     * Places the message (start padding + data words + check words) layer by layer from the
     * outermost layer inwards, two modules wide, counter-clockwise starting on the left side.
     *
     * @param {number[]} bits - The full message, exactly the candidate's bit capacity.
     * @returns {void}
     * @private
     */
    placeData(bits: number[]): void;
    /**
     * Returns the finished matrix.
     *
     * @returns {Uint8Array} size * size modules, row-major, 1 = dark.
     * @private
     */
    toMatrix(): Uint8Array;
    private alignmentMap;
    private set;
    private put;
}
