/* eslint-disable security/detect-object-injection -- lookups by integer index or by token into objects guarded by hasOwnProperty */
/**
 * Color table (`\colortbl`). Behavior follows the reference implementation; see `docs/rtf/docio-analysis.md` section 3.3.
 *
 * @private
 */

/**
 * A color table entry. Components are stored as read; range checks happen where the color is applied.
 *
 * @private
 */
export interface _RtfColor {
    red: number;
    green: number;
    blue: number;
}

/**
 * The parsed colors. Entries are numbered from 1; the empty first entry (auto color) is not stored.
 *
 * @private
 */
export class _RtfColorTable {
    private readonly entries: { [index: number]: _RtfColor } = {};
    private total: number = 0;
    private index: number = 0;
    private pending: _RtfColor = { red: 0, green: 0, blue: 0 };

    /**
     * Gets how many colors were stored.
     *
     * @returns {number} The count.
     */
    get count(): number {
        return this.total;
    }

    /**
     * Starts reading a color table.
     *
     * @returns {void}
     */
    begin(): void {
        this.pending = { red: 0, green: 0, blue: 0 };
    }

    /**
     * Records one component of the color being read.
     *
     * @param {string} component - `red`, `green` or `blue`.
     * @param {number} value - The component value.
     * @returns {void}
     */
    setComponent(component: string, value: number): void {
        if (component === 'red') {
            this.pending.red = value;
        } else if (component === 'green') {
            this.pending.green = value;
        } else if (component === 'blue') {
            this.pending.blue = value;
        }
    }

    /**
     * Restarts numbering. Called for the `;` that directly follows `\colortbl`.
     *
     * @returns {void}
     */
    resetIndex(): void {
        this.index = 0;
    }

    /**
     * Stores the color being read under the next index and starts a new one.
     *
     * @returns {void}
     */
    add(): void {
        this.index++;
        if (this.entries[this.index] === undefined) {
            this.total++;
        }
        this.entries[this.index] = this.pending;
        this.pending = { red: 0, green: 0, blue: 0 };
    }

    /**
     * Tells whether the table has an entry for the index.
     *
     * @param {number} index - The `\cfN` index.
     * @returns {boolean} True when an entry exists.
     */
    has(index: number): boolean {
        return this.entries[index] !== undefined;
    }

    /**
     * Looks up a color. An index with no entry gives black, as in the reference.
     *
     * @param {number} index - The `\cfN` index.
     * @returns {_RtfColor} The color.
     */
    get(index: number): _RtfColor {
        const found: _RtfColor | undefined = this.entries[index];
        return found !== undefined ? found : { red: 0, green: 0, blue: 0 };
    }
}
