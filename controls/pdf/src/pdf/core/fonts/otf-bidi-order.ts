import { _OtfGlyphInfoList } from './complex-script';
import { _Bidirectional } from '../graphics/rightToLeft/bidirectional';
/**
 * Resolves the drawing order of a shaped glyph line. Right-to-left lines are reversed
 * per bidi run (UAX #9 rule L2), so European digit runs stay left to right.
 *
 * @private
 */
export class _OtfBidiOrder {
    /**
     * Resolves a bidi embedding level per glyph: 0 for a left-to-right line; for a
     * right-to-left line 1, or 2 for European digits and a single separator between digits.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Shaped glyph list in logical order.
     * @param {boolean} rtl - True when the line is drawn right to left.
     * @returns {number[]} Embedding level per glyph.
     */
    _getLevels(list: _OtfGlyphInfoList, rtl: boolean): number[] {
        const levels: number[] = [];
        for (let i: number = 0; i < list._length; i++) {
            levels.push(!rtl ? 0 : (this._isDigit(list, i) ? 2 : 1));
        }
        if (!rtl) {
            return levels;
        }
        for (let i: number = 1; i < list._length - 1; i++) {
            if (this._isSeparator(list, i) && this._isDigit(list, i - 1) && this._isDigit(list, i + 1)) {
                levels[<number>i] = 2;
            }
        }
        return levels;
    }
    /**
     * Returns the glyph indexes in drawing (left to right) order for the given levels.
     *
     * @private
     * @param {number[]} levels - Embedding level per glyph, from `_getLevels`.
     * @returns {number[]} Glyph indexes in drawing order.
     */
    _getOrder(levels: number[]): number[] {
        const bidi: _Bidirectional = new _Bidirectional();
        bidi._indexLevels = levels;
        bidi._setDefaultIndexLevel();
        if (levels.length > 0) {
            bidi._doOrder(0, levels.length - 1);
        }
        return bidi._indexes;
    }
    /**
     * Returns whether the glyph at the index stands only for ASCII digits.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Shaped glyph list.
     * @param {number} index - Glyph index.
     * @returns {boolean} True for a European digit glyph.
     */
    private _isDigit(list: _OtfGlyphInfoList, index: number): boolean {
        return /^[0-9]+$/.test(list._glyphs[<number>index]._characters);
    }
    /**
     * Returns whether the glyph at the index is a number separator (`.`, `,`, `-` or `:`).
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Shaped glyph list.
     * @param {number} index - Glyph index.
     * @returns {boolean} True for a number separator glyph.
     */
    private _isSeparator(list: _OtfGlyphInfoList, index: number): boolean {
        return /^[.,:-]$/.test(list._glyphs[<number>index]._characters);
    }
}
