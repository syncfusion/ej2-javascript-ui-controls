import { _OtfGlyphInfo } from './complex-script';
import { _OtfIndicShaper } from './otf-indic-shaper';
/**
 * Indic syllabic category of a character, as used by the OpenType Indic shaping model.
 *
 * @private
 */
export enum _OtfIndicCategory {
    /** Other character. */
    x = 0,
    /** Consonant. */
    c = 1,
    /** Independent vowel. */
    v = 2,
    /** Nukta. */
    n = 3,
    /** Halant (virama). */
    h = 4,
    /** Zero width non-joiner. */
    zwnj = 5,
    /** Zero width joiner. */
    zwj = 6,
    /** Dependent vowel sign (matra). */
    m = 7,
    /** Syllable modifier (candrabindu, anusvara, visarga). */
    sm = 8,
    /** Vedic accent. */
    a = 10,
    /** Placeholder (digits and similar bases). */
    placeholder = 11,
    /** Logical repha. */
    repha = 15,
    /** Ra consonant. */
    ra = 16,
    /** Symbol (avagraha and similar). */
    symbol = 18,
    /** Consonant with stacker. */
    cs = 19
}
/**
 * Indic reordering position of a character within its syllable, in sort order.
 *
 * @private
 */
export enum _OtfIndicPosition {
    /** Start of the syllable. */
    start = 0,
    /** Ra that becomes a reph. */
    raToBecomeReph = 1,
    /** Pre-base matra. */
    preM = 2,
    /** Pre-base consonant. */
    preC = 3,
    /** Base consonant. */
    baseC = 4,
    /** After the main consonant. */
    afterMain = 5,
    /** Above-base consonant. */
    aboveC = 6,
    /** Before below-base forms. */
    beforeSub = 7,
    /** Below-base consonant. */
    belowC = 8,
    /** After below-base forms. */
    afterSub = 9,
    /** Before post-base forms. */
    beforePost = 10,
    /** Post-base consonant. */
    postC = 11,
    /** After post-base forms. */
    afterPost = 12,
    /** Syllable modifier or vedic sign. */
    smvd = 13,
    /** End of the syllable. */
    end = 14
}
/**
 * Final reordering of Indic syllables after the basic features (pre-base matras, reph and pre-base Ra).
 *
 * @private
 */
export class _OtfIndicFinalReorder {
    /**
     * Indic shaper that owns the script configuration and feature lookups.
     *
     * @private
     */
    _indic: _OtfIndicShaper;
    /**
     * Initializes the final reordering step.
     *
     * @private
     * @param {_OtfIndicShaper} indic - Indic shaper that owns the script configuration.
     */
    constructor(indic: _OtfIndicShaper) {
        this._indic = indic;
    }
    /**
     * Final reordering of one syllable after the basic features: places pre-base matras after the last
     * half form, moves the reph to its script position and the pre-base Ra form before the base, and marks
     * a word-initial pre-base matra for the `init` feature.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} end - Syllable end (exclusive).
     * @returns {void} nothing.
     */
    _finalReorder(glyphs: _OtfGlyphInfo[], start: number, end: number): void {
        for (let i: number = start; i < end; i++) {
            const glyph: _OtfGlyphInfo = glyphs[<number>i];
            if (glyph._index === this._indic._viramaGlyph && (glyph._props & 6) === 6) {
                glyph._category = _OtfIndicCategory.h;
                glyph._props &= ~6;
            }
        }
        let base: number = this._finalBase(glyphs, start, end);
        base = this._placeMatras(glyphs, start, end, base);
        base = this._placeReph(glyphs, start, end, base);
        this._placePref(glyphs, start, end, base);
        if (glyphs[<number>start]._position === _OtfIndicPosition.preM && (start === 0 || !this._isLetter(glyphs[start - 1]))) {
            glyphs[<number>start]._mask |= this._indic._maskOf('init');
        }
    }
    /**
     * Returns whether a glyph stands for a letter, mark or format character (which stops `init`).
     *
     * @private
     * @param {_OtfGlyphInfo} glyph - Glyph to test.
     * @returns {boolean} True for a letter, mark or format character.
     */
    _isLetter(glyph: _OtfGlyphInfo): boolean {
        const code: number = glyph._charCode;
        const offset: number = code - this._indic._config[0];
        if (offset >= 0 && offset <= 0x7F) {
            return !(offset === 0x64 || offset === 0x65 || (offset >= 0x66 && offset <= 0x6F));
        }
        return code === 0 || code === 0x200C || code === 0x200D || /[A-Za-zÀ-ɏ]/.test(String.fromCharCode(code));
    }
    /**
     * Finds the base glyph again after the basic features (pre-base Ra candidates and Malayalam below forms).
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} end - Syllable end (exclusive).
     * @returns {number} Base position (end when lost).
     */
    _finalBase(glyphs: _OtfGlyphInfo[], start: number, end: number): number {
        const prefMask: number = this._indic._hasFeature('pref') ? this._indic._maskOf('pref') : 0;
        let tryPref: boolean = prefMask !== 0;
        let base: number = start;
        for (; base < end; base++) {
            if (glyphs[<number>base]._position < _OtfIndicPosition.baseC) {
                continue;
            }
            for (let i: number = base + 1; tryPref && i < end; i++) {
                if ((glyphs[<number>i]._mask & prefMask) === 0) {
                    continue;
                }
                if (!((glyphs[<number>i]._props & 1) && this._ligatedOnly(glyphs[<number>i]))) {
                    base = i;
                    while (base < end && this._indic._isHalant(glyphs[<number>base])) {
                        base++;
                    }
                    if (base < end) {
                        glyphs[<number>base]._position = _OtfIndicPosition.baseC;
                    }
                    tryPref = false;
                }
                break;
            }
            if (base === end) {
                break;
            }
            base = this._indic._scriptTag === 'mlm2' ? this._skipBelowForms(glyphs, base, end) : base;
            if (start < base && glyphs[<number>base]._position > _OtfIndicPosition.baseC) {
                base--;
            }
            break;
        }
        if (base === end && start < base && this._indic._isOneOf(glyphs[base - 1], [_OtfIndicCategory.zwj])) {
            base--;
        }
        while (base < end && start < base && this._indic._isOneOf(glyphs[<number>base], [_OtfIndicCategory.n, _OtfIndicCategory.h])) {
            base--;
        }
        return base;
    }
    /**
     * For Malayalam, moves the base over unformed below-base consonants that follow it.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} base - Base position.
     * @param {number} end - Syllable end (exclusive).
     * @returns {number} Base position.
     */
    _skipBelowForms(glyphs: _OtfGlyphInfo[], base: number, end: number): number {
        let result: number = base;
        for (let i: number = base + 1; i < end; i++) {
            while (i < end && this._indic._isJoiner(glyphs[<number>i])) {
                i++;
            }
            if (i === end || !this._indic._isHalant(glyphs[<number>i])) {
                break;
            }
            i++;
            while (i < end && this._indic._isJoiner(glyphs[<number>i])) {
                i++;
            }
            if (i < end && this._indic._isConsonant(glyphs[<number>i]) && glyphs[<number>i]._position === _OtfIndicPosition.belowC) {
                result = i;
                glyphs[<number>result]._position = _OtfIndicPosition.baseC;
            }
        }
        return result;
    }
    /**
     * Returns whether a glyph ligated and was not produced by a multiple substitution.
     *
     * @private
     * @param {_OtfGlyphInfo} glyph - Glyph to test.
     * @returns {boolean} True for a ligature that did not multiply.
     */
    _ligatedOnly(glyph: _OtfGlyphInfo): boolean {
        return (glyph._props & 2) !== 0 && (glyph._props & 4) === 0;
    }
    /**
     * Moves glyphs within the array: the glyph at `from` is placed at `to`, shifting the glyphs between.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} from - Current position.
     * @param {number} to - New position.
     * @returns {void} nothing.
     */
    _move(glyphs: _OtfGlyphInfo[], from: number, to: number): void {
        const glyph: _OtfGlyphInfo = glyphs.splice(from, 1)[0];
        glyphs.splice(to, 0, glyph);
    }
    /**
     * Moves pre-base matras after the last standalone halant before the base (not for Malayalam).
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} end - Syllable end (exclusive).
     * @param {number} base - Base position.
     * @returns {number} Base position after the move.
     */
    _placeMatras(glyphs: _OtfGlyphInfo[], start: number, end: number, base: number): number {
        if (start + 1 >= end || start >= base) {
            return base;
        }
        let target: number = base === end ? base - 2 : base - 1;
        if (this._indic._scriptTag !== 'mlm2') {
            const stops: number[] = [_OtfIndicCategory.m, _OtfIndicCategory.h];
            for (;;) {
                while (target > start && !this._indic._isOneOf(glyphs[<number>target], stops)) {
                    target--;
                }
                if (!this._indic._isHalant(glyphs[<number>target]) || glyphs[<number>target]._position === _OtfIndicPosition.preM) {
                    target = start;
                    break;
                }
                if (target + 1 < end && glyphs[target + 1]._category === _OtfIndicCategory.zwj && target > start) {
                    target--;
                    continue;
                }
                break;
            }
        }
        let result: number = base;
        if (start < target && glyphs[<number>target]._position !== _OtfIndicPosition.preM) {
            for (let i: number = target; i > start; i--) {
                if (glyphs[i - 1]._position === _OtfIndicPosition.preM) {
                    if (i - 1 < result && result <= target) {
                        result--;
                    }
                    this._move(glyphs, i - 1, target);
                    target--;
                }
            }
        }
        return result;
    }
    /**
     * Moves a formed reph to its script-specific position.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} end - Syllable end (exclusive).
     * @param {number} base - Base position.
     * @returns {number} Base position after the move.
     */
    _placeReph(glyphs: _OtfGlyphInfo[], start: number, end: number, base: number): number {
        const reph: _OtfGlyphInfo = glyphs[<number>start];
        if (start + 1 >= end || reph._position !== _OtfIndicPosition.raToBecomeReph ||
            (reph._category === _OtfIndicCategory.repha) === this._ligatedOnly(reph)) {
            return base;
        }
        const position: number = this._indic._config[1];
        let target: number = this._rephAfterHalant(glyphs, start, base);
        if (target < 0 && position === _OtfIndicPosition.afterMain) {
            target = base;
            while (target + 1 < end && glyphs[target + 1]._position <= _OtfIndicPosition.afterMain) {
                target++;
            }
        } else if (target < 0 && position === _OtfIndicPosition.afterSub) {
            const stops: number[] = [_OtfIndicPosition.postC, _OtfIndicPosition.afterPost, _OtfIndicPosition.smvd];
            target = base;
            while (target + 1 < end && stops.indexOf(glyphs[target + 1]._position) < 0) {
                target++;
            }
        }
        if (target < 0) {
            target = end - 1;
            while (target > start && glyphs[<number>target]._position === _OtfIndicPosition.smvd) {
                target--;
            }
            const halant: boolean = this._indic._isHalant(glyphs[<number>target]);
            for (let i: number = base + 1; halant && i < target; i++) {
                target -= glyphs[<number>i]._category === _OtfIndicCategory.m ? 1 : 0;
            }
        }
        this._move(glyphs, start, target);
        return start < base && base <= target ? base - 1 : base;
    }
    /**
     * Returns the position after the first explicit halant between the reph and the base (steps 2 and 5
     * of reph placement), or -1 when there is none.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} base - Base position.
     * @returns {number} Target position, or -1.
     */
    _rephAfterHalant(glyphs: _OtfGlyphInfo[], start: number, base: number): number {
        let target: number = start + 1;
        while (target < base && !this._indic._isHalant(glyphs[<number>target])) {
            target++;
        }
        if (target >= base) {
            return -1;
        }
        return target + 1 < base && this._indic._isJoiner(glyphs[target + 1]) ? target + 1 : target;
    }
    /**
     * Moves a formed pre-base Ra glyph before the base (after the last halant for scripts with half forms).
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} end - Syllable end (exclusive).
     * @param {number} base - Base position.
     * @returns {void} nothing.
     */
    _placePref(glyphs: _OtfGlyphInfo[], start: number, end: number, base: number): void {
        const prefMask: number = this._indic._hasFeature('pref') ? this._indic._maskOf('pref') : 0;
        for (let i: number = base + 1; prefMask !== 0 && i < end; i++) {
            if ((glyphs[<number>i]._mask & prefMask) === 0) {
                continue;
            }
            if (this._ligatedOnly(glyphs[<number>i])) {
                let target: number = base;
                if (this._indic._scriptTag !== 'mlm2') {
                    while (target > start && !this._indic._isOneOf(glyphs[target - 1], [_OtfIndicCategory.m, _OtfIndicCategory.h])) {
                        target--;
                    }
                }
                const joined: boolean = target < end && this._indic._isJoiner(glyphs[<number>target]);
                if (target > start && this._indic._isHalant(glyphs[target - 1]) && joined) {
                    target++;
                }
                this._move(glyphs, i, target);
            }
            break;
        }
    }
}
