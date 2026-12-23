/**
 * Font size steps shared by the ribbon, the Font dialog and the format command, so they cannot differ.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 */

/**
 * PowerPoint's sizes for Increase and Decrease Font Size: the list of the size box, extended above 96.
 *
 * @private
 */
export const FONT_SIZE_STEPS: ReadonlyArray<number> = [
    8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72, 80, 88, 96
];

/**
 * The size one step up or down.
 *
 * @param {number | undefined} size - Current size in points (undefined when mixed or unknown)
 * @param {number} direction - `1` to grow, `-1` to shrink
 * @returns {number} The next size
 * @private
 */
export function nextFontSize(size: number | undefined, direction: number): number {
    const current: number = size === undefined ? 18 : size;
    if (direction > 0) {
        for (const step of FONT_SIZE_STEPS) {
            if (step > current + 0.001) {
                return step;
            }
        }
        return Math.min(4000, Math.floor(current / 10) * 10 + 10);
    }
    for (let i: number = FONT_SIZE_STEPS.length - 1; i >= 0; i--) {
        if (FONT_SIZE_STEPS[i] < current - 0.001) {
            return FONT_SIZE_STEPS[i];
        }
    }
    return Math.max(1, Math.round(current) - 1);
}


/**
 * The size an Increase or Decrease Font Size step gives.
 *
 * @param {number | undefined} size - Size shown (undefined when mixed or unknown)
 * @param {number} direction - `1` to grow, `-1` to shrink
 * @returns {number} The next size
 * @private
 */
export function steppedSize(size: number | undefined, direction: number): number {
    return nextFontSize(size, direction);
}
