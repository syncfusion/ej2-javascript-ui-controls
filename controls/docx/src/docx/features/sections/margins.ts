import { validateSignedSectionLength } from './section-validation';

/**
 * Live page margins for a section.
 *
 * Header distance, footer distance, and gutter remain internal on PageSetup
 * and are not part of this public surface.
 *
 * @public
 */
export class Margins {
    private leftValue: number;
    private topValue: number;
    private rightValue: number;
    private bottomValue: number;

    /**
     * @param {number} left - The left.
     * @param {number} top - The top.
     * @param {number} right - The right.
     * @param {number} bottom - The bottom.
     * @private
     */
    constructor(left: number, top: number, right: number, bottom: number) {
        this.leftValue = left;
        this.topValue = top;
        this.rightValue = right;
        this.bottomValue = bottom;
    }

    /**
     * Gets or sets the all.
     */
    get all(): number {
        if (
            this.leftValue === this.topValue &&
            this.topValue === this.rightValue &&
            this.rightValue === this.bottomValue
        ) {
            return this.leftValue;
        }
        return this.leftValue;
    }

    set all(value: number) {
        const next: number = validateSignedSectionLength(value, 'margins.all');
        this.leftValue = next;
        this.topValue = next;
        this.rightValue = next;
        this.bottomValue = next;
    }

    /**
     * Gets or sets the left margin, in points.
     */
    get left(): number {
        return this.leftValue;
    }

    set left(value: number) {
        this.leftValue = validateSignedSectionLength(value, 'margins.left');
    }

    /**
     * Gets or sets the top margin, in points. A negative value (an exact margin in Word) is allowed down to -1584.
     */
    get top(): number {
        return this.topValue;
    }

    set top(value: number) {
        this.topValue = validateSignedSectionLength(value, 'margins.top');
    }

    /**
     * Gets or sets the right margin, in points.
     */
    get right(): number {
        return this.rightValue;
    }

    set right(value: number) {
        this.rightValue = validateSignedSectionLength(value, 'margins.right');
    }

    /**
     * Gets or sets the bottom margin, in points. A negative value (an exact margin in Word) is allowed down to -1584.
     */
    get bottom(): number {
        return this.bottomValue;
    }

    set bottom(value: number) {
        this.bottomValue = validateSignedSectionLength(value, 'margins.bottom');
    }

    /**
     * @returns {Object} The result.
     * @private
     */
    snapshot(): { left: number; top: number; right: number; bottom: number } {
        return {
            left: this.leftValue,
            top: this.topValue,
            right: this.rightValue,
            bottom: this.bottomValue
        };
    }

    /**
     * @param {number} left - The left.
     * @param {number} top - The top.
     * @param {number} right - The right.
     * @param {number} bottom - The bottom.
     * @returns {void} Nothing is returned.
     * @private
     */
    replace(left: number, top: number, right: number, bottom: number): void {
        this.leftValue = validateSignedSectionLength(left, 'margins.left');
        this.topValue = validateSignedSectionLength(top, 'margins.top');
        this.rightValue = validateSignedSectionLength(right, 'margins.right');
        this.bottomValue = validateSignedSectionLength(bottom, 'margins.bottom');
    }
}
