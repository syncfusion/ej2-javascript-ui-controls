/**
 * Autofit pass (plan task 1.12): after an edit, grow or shrink a text box to its text (`spAutoFit`), or step the
 * font scale of a shrink-on-overflow box (`normAutofit`). Only edited shapes are fitted; a document is never
 * re-fitted on open.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 */

/**
 * One shrink step: font scale and line spacing reduction, in percent.
 *
 * @private
 */
export interface FitStep {
    /** Font scale in percent. */
    readonly fontScale: number;
    /** Line spacing reduction in percent. */
    readonly lineSpacingReduction: number;
}

/**
 * The scales PowerPoint writes for shrink-on-overflow text: 100 %, then 92.5 % (10 % tighter lines) and every 7.5 %
 * down to 25 % (20 % tighter lines).
 *
 * @private
 */
export const FIT_STEPS: ReadonlyArray<FitStep> = [
    { fontScale: 100, lineSpacingReduction: 0 },
    { fontScale: 92.5, lineSpacingReduction: 10 },
    { fontScale: 85, lineSpacingReduction: 20 },
    { fontScale: 77.5, lineSpacingReduction: 20 },
    { fontScale: 70, lineSpacingReduction: 20 },
    { fontScale: 62.5, lineSpacingReduction: 20 },
    { fontScale: 55, lineSpacingReduction: 20 },
    { fontScale: 47.5, lineSpacingReduction: 20 },
    { fontScale: 40, lineSpacingReduction: 20 },
    { fontScale: 32.5, lineSpacingReduction: 20 },
    { fontScale: 25, lineSpacingReduction: 20 }
];

/**
 * Tolerance when comparing text height with the frame, in points.
 *
 * @private
 */
export const FIT_TOLERANCE_PT: number = 0.5;

/**
 * Index of the step nearest to a stored font scale.
 *
 * @param {number | undefined} fontScale - Stored scale in percent (undefined means 100)
 * @returns {number} Step index
 * @private
 */
export function nearestStep(fontScale: number | undefined): number {
    const wanted: number = fontScale === undefined ? 100 : fontScale;
    let best: number = 0;
    for (let i: number = 1; i < FIT_STEPS.length; i++) {
        if (Math.abs(FIT_STEPS[i].fontScale - wanted) < Math.abs(FIT_STEPS[best].fontScale - wanted)) {
            best = i;
        }
    }
    return best;
}

/**
 * Whether text of a given height fits a frame.
 *
 * @param {number} textHeightPt - Height the text needs, with insets
 * @param {number} frameHeightPt - Height of the shape
 * @returns {boolean} True when it fits
 * @private
 */
export function fits(textHeightPt: number, frameHeightPt: number): boolean {
    return textHeightPt <= frameHeightPt + FIT_TOLERANCE_PT;
}

/**
 * Whether a height needs to change to fit the text.
 *
 * @param {number} textHeightPt - Height the text needs
 * @param {number} storedHeightPt - Stored shape height
 * @returns {boolean} True when the shape should be resized
 * @private
 */
export function needsHeightChange(textHeightPt: number, storedHeightPt: number): boolean {
    return Math.abs(textHeightPt - storedHeightPt) > FIT_TOLERANCE_PT;
}
