/**
 * The text rectangle of a preset shape: the part of the shape its text is laid out in (a triangle's text sits in the lower middle, an
 * ellipse's inside the inscribed rectangle ...), as ECMA-376 defines it with each preset (`a:rect`).
 *
 * @module @syncfusion/ej2-pptxeditor/render/geometry
 */

import { SPEC_TEXT_RECT_DATA, SpecTextRectDefinition } from './generated/spec-text-rect-data';
import { builtinGuides, guide, value } from './spec-preset-geometry';

/**
 * A rectangle relative to its shape, in points.
 *
 * @private
 */
export interface SpecTextRect {
    /** Left edge. */
    readonly leftPt: number;
    /** Top edge. */
    readonly topPt: number;
    /** Width. */
    readonly widthPt: number;
    /** Height. */
    readonly heightPt: number;
}

/**
 * Evaluates the text rectangle of a preset.
 *
 * @param {string} preset - OOXML preset name
 * @param {number} width - Shape width in points
 * @param {number} height - Shape height in points
 * @param {Object} authored - Adjust values written in the file (`adj`, `adj1`, ...)
 * @returns {SpecTextRect | undefined} The rectangle, or undefined when the preset has none or it is the whole shape
 * @private
 */
export function evaluateSpecTextRect(
    preset: string, width: number, height: number, authored: Readonly<Record<string, number>>
): SpecTextRect | undefined {
    const definition: SpecTextRectDefinition | undefined = SPEC_TEXT_RECT_DATA[preset];
    if (!definition || width <= 0 || height <= 0) {
        return undefined;
    }
    try {
        const values: Record<string, number> = builtinGuides(width, height);
        Object.keys(definition.defaults).forEach((name: string): void => {
            values[name] = authored[name] === undefined ? definition.defaults[name] : authored[name];
        });
        definition.guides.forEach((entry: [string, string]): void => {
            values[entry[0]] = guide(entry[1], values);
        });
        const left: number = value(definition.rect[0], values);
        const top: number = value(definition.rect[1], values);
        const right: number = value(definition.rect[2], values);
        const bottom: number = value(definition.rect[3], values);
        const whole: boolean = Math.abs(left) < 1e-6 && Math.abs(top) < 1e-6 &&
            Math.abs(right - width) < 1e-6 && Math.abs(bottom - height) < 1e-6;
        return whole ? undefined : { leftPt: left, topPt: top, widthPt: Math.max(0, right - left), heightPt: Math.max(0, bottom - top) };
    } catch (error) {
        return undefined;
    }
}
