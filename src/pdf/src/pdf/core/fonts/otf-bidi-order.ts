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
        if (!rtl) {
            for (let i: number = 0; i < list._length; i++) {
                levels.push(0);
            }
            return levels;
        }
        // 'R' right-to-left letter, 'L' left-to-right letter, 'D' digit, 'N' neutral, 'M' combining mark.
        const types: string[] = [];
        for (let i: number = 0; i < list._length; i++) {
            types.push(this._classify(list._glyphs[<number>i]._characters));
        }
        for (let i: number = 1; i < list._length - 1; i++) {
            if (types[<number>i] === 'N' && this._isSeparator(list, i) && types[i - 1] === 'D' && types[i + 1] === 'D') {
                types[<number>i] = 'D';
            }
        }
        // Digits and marks take the direction of the nearest preceding strong letter.
        const strong: string[] = [];
        let last: string = 'R';
        for (let i: number = 0; i < list._length; i++) {
            const type: string = types[<number>i];
            if (type === 'L' || type === 'R') {
                last = type;
                strong.push(type);
            } else if (type === 'D' || type === 'M') {
                strong.push(last);
            } else {
                strong.push('N');
            }
        }
        for (let i: number = 0; i < list._length; i++) {
            if (strong[<number>i] !== 'N') {
                levels.push(types[<number>i] === 'D' || strong[<number>i] === 'L' ? 2 : 1);
                continue;
            }
            // Neutrals take the direction of the surrounding text only when both sides agree.
            let p: number = i - 1;
            while (p >= 0 && strong[<number>p] === 'N') {
                p--;
            }
            let n: number = i + 1;
            while (n < list._length && strong[<number>n] === 'N') {
                n++;
            }
            const before: string = p >= 0 ? strong[<number>p] : 'R';
            const after: string = n < list._length ? strong[<number>n] : 'R';
            levels.push(before === 'L' && after === 'L' ? 2 : 1);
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
     * Classifies the characters of a glyph for bidi level resolution.
     *
     * @private
     * @param {string} characters - Characters the glyph stands for.
     * @returns {string} 'D' digit (ASCII, Arabic-Indic or Extended Arabic-Indic), 'M' mark, 'R' RTL letter, 'L' LTR letter, 'N' neutral.
     */
    private _classify(characters: string): string {
        if (/^[0-9\u0660-\u0669\u06F0-\u06F9]+$/.test(characters)) {
            return 'D';
        }
        if (/^[\u060C\u061B\u066B\u066C]+$/.test(characters)) {
            return 'N';
        }
        if (/^[\u0300-\u036F\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]+$/.test(characters)) {
            return 'M';
        }
        if (/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(characters)) {
            return 'R';
        }
        if (/[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02AF\u0370-\u058F\u1E00-\u1FFF]/.test(characters)) {
            return 'L';
        }
        return 'N';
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
        return /^[.,:/\u060C\u066B\u066C-]$/.test(list._glyphs[<number>index]._characters);
    }
}
