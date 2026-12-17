import { _OtfGlyphInfo, _OtfGlyphInfoList, _OtfShaper } from './complex-script';
import { _OtfLookupApplier } from './otf-lookup-applier';
import { _OtfIndicCategory, _OtfIndicFinalReorder, _OtfIndicPosition } from './otf-indic-reorder';
import { _TrueTypeGlyph } from '@syncfusion/ej2-file-utils';
/**
 * Shapes Indic text (Devanagari, Bengali, Gujarati, Oriya, Telugu, Kannada, Malayalam) with the OpenType
 * Indic model: syllables, base consonant, reph, initial reordering, per-syllable features with glyph masks,
 * final reordering, then the presentation features.
 *
 * @private
 */
export class _OtfIndicShaper {
    /**
     * Shaper that owns the font data.
     *
     * @private
     */
    _shaper: _OtfShaper;
    /**
     * OpenType script tag.
     *
     * @private
     */
    _scriptTag: string;
    /**
     * GSUB lookup applier.
     *
     * @private
     */
    _gsub: _OtfLookupApplier;
    /**
     * Script configuration: block start, reph position, reph mode (0 implicit, 1 explicit, 2 logical repha),
     * below-base form mode (0 pre and post base, 1 post base only).
     *
     * @private
     */
    _config: number[];
    /**
     * Syllable type per syllable serial (0 consonant, 1 vowel, 2 standalone, 3 symbol, 5 other).
     *
     * @private
     */
    _types: number[];
    /**
     * Glyph identifier of the script virama.
     *
     * @private
     */
    _viramaGlyph: number;
    /**
     * Lookups per feature tag, read once per shaper.
     *
     * @private
     */
    _cache: { [key: string]: number[][] };
    /**
     * Initializes the Indic shaper for a script.
     *
     * @private
     * @param {_OtfShaper} shaper - Shaper that owns the font data.
     * @param {string} scriptTag - OpenType script tag (version 2 Indic tag).
     */
    constructor(shaper: _OtfShaper, scriptTag: string) {
        this._shaper = shaper;
        this._scriptTag = scriptTag;
        this._gsub = new _OtfLookupApplier(shaper, shaper._gsubOffset);
        const configs: { [key: string]: number[] } = {
            dev2: [0x0900, _OtfIndicPosition.beforePost, 0, 0], bng2: [0x0980, _OtfIndicPosition.afterSub, 0, 0],
            gjr2: [0x0A80, _OtfIndicPosition.beforePost, 0, 0], ory2: [0x0B00, _OtfIndicPosition.afterMain, 0, 0],
            tel2: [0x0C00, _OtfIndicPosition.afterPost, 1, 1], knd2: [0x0C80, _OtfIndicPosition.afterPost, 0, 1],
            mlm2: [0x0D00, _OtfIndicPosition.afterMain, 2, 0]
        };
        this._config = configs[<string>scriptTag];
        this._types = [];
        this._cache = {};
        const virama: number = this._config[0] + 0x4D;
        const glyph: _TrueTypeGlyph = shaper._glyphOf(virama, String.fromCharCode(virama));
        this._viramaGlyph = glyph ? glyph._index : 0;
    }
    /**
     * Substitutes a glyph list in logical order: classifies characters, finds syllables, applies the
     * localized, basic and presentation GSUB features around the initial and final reordering.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list in logical order.
     * @returns {void} nothing.
     */
    _substitute(list: _OtfGlyphInfoList): void {
        list._glyphs.forEach((glyph: _OtfGlyphInfo) => {
            const properties: number[] = this._classify(glyph._charCode);
            glyph._category = properties[0];
            glyph._position = properties[1];
            glyph._mask = 1;
            glyph._props = 0;
        });
        this._findSyllables(list._glyphs);
        this._applyStage(list, ['locl', 'ccmp']);
        this._updateConsonantPositions(list._glyphs);
        this._forEachSyllable(list._glyphs, (start: number, end: number) => this._initialReorder(list._glyphs, start, end));
        const basic: string[] = ['nukt', 'akhn', 'rphf', 'rkrf', 'pref', 'blwf', 'abvf', 'half', 'pstf', 'vatu', 'cjct'];
        basic.forEach((tag: string) => this._applyStage(list, [tag]));
        const final: _OtfIndicFinalReorder = new _OtfIndicFinalReorder(this);
        this._forEachSyllable(list._glyphs, (start: number, end: number) => final._finalReorder(list._glyphs, start, end));
        this._applyStage(list, ['init', 'pres', 'abvs', 'blws', 'psts', 'haln', 'calt', 'clig', 'liga', 'rclt', 'rlig']);
    }
    /**
     * Returns the glyph mask bit a feature applies to.
     *
     * @private
     * @param {string} tag - Feature tag.
     * @returns {number} Mask bit (1 for global features).
     */
    _maskOf(tag: string): number {
        const masks: string[] = ['rphf', 'pref', 'blwf', 'abvf', 'half', 'pstf', 'init'];
        const index: number = masks.indexOf(tag);
        return index < 0 ? 1 : 2 << index;
    }
    /**
     * Applies the lookups of one stage in lookup index order, each to the glyphs carrying its feature mask.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list.
     * @param {string[]} features - Feature tags of the stage.
     * @returns {void} nothing.
     */
    _applyStage(list: _OtfGlyphInfoList, features: string[]): void {
        const automatic: string[] = ['locl', 'ccmp', 'calt', 'clig', 'liga', 'rclt', 'rlig'];
        const lookups: number[][] = this._gsub._stageLookups(this._scriptTag, features, (tag: string) => this._maskOf(tag),
                                                             (tag: string) => automatic.indexOf(tag) >= 0);
        for (let l: number = 0; l < lookups.length; l++) {
            this._gsub._skipJoiners = lookups[<number>l][2] === 1;
            this._gsub._applyLookup(list, lookups[<number>l][0], lookups[<number>l][1]);
        }
        this._gsub._skipJoiners = false;
    }
    /**
     * Returns whether a feature would substitute the given glyph sequence.
     *
     * @private
     * @param {string} tag - Feature tag.
     * @param {number[]} glyphs - Glyph identifiers.
     * @returns {boolean} True when a lookup of the feature would apply.
     */
    _would(tag: string, glyphs: number[]): boolean {
        return this._gsub._wouldSubstitute(this._featureLookups(tag), glyphs, this._scriptTag !== 'mlm2');
    }
    /**
     * Returns the lookups of one feature, read once per shaper.
     *
     * @private
     * @param {string} tag - Feature tag.
     * @returns {Array<number[]>} Lookup entries of the feature.
     */
    _featureLookups(tag: string): number[][] {
        if (!this._cache[<string>tag]) {
            this._cache[<string>tag] = this._gsub._stageLookups(this._scriptTag, [tag], (): number => 1, (): boolean => false);
        }
        return this._cache[<string>tag];
    }
    /**
     * Returns whether the font has a GSUB feature for the script.
     *
     * @private
     * @param {string} tag - Feature tag.
     * @returns {boolean} True when the feature has lookups.
     */
    _hasFeature(tag: string): boolean {
        return this._featureLookups(tag).length > 0;
    }
    /**
     * Classifies a character into its Indic category and initial position.
     *
     * @private
     * @param {number} code - Unicode scalar value.
     * @returns {number[]} Category and position.
     */
    _classify(code: number): number[] {
        if (code === 0x200C || code === 0x200D) {
            return [code === 0x200C ? _OtfIndicCategory.zwnj : _OtfIndicCategory.zwj, _OtfIndicPosition.end];
        }
        const offset: number = code - this._config[0];
        if (offset < 0 || offset > 0x7F) {
            return [_OtfIndicCategory.x, _OtfIndicPosition.end];
        }
        const category: number = this._categoryOf(offset);
        if (category === _OtfIndicCategory.c || category === _OtfIndicCategory.v || category === _OtfIndicCategory.placeholder ||
            category === _OtfIndicCategory.cs) {
            const ra: boolean = category === _OtfIndicCategory.c && (offset === 0x30 || (this._config[0] === 0x0980 && offset === 0x70));
            return [ra ? _OtfIndicCategory.ra : category, _OtfIndicPosition.baseC];
        }
        if (category === _OtfIndicCategory.m) {
            return [category, this._matraPosition(code, offset)];
        }
        if (category === _OtfIndicCategory.sm || category === _OtfIndicCategory.a || category === _OtfIndicCategory.symbol) {
            return [category, _OtfIndicPosition.smvd];
        }
        return [category, _OtfIndicPosition.end];
    }
    /**
     * Returns the Indic category of a character from its offset in the script block.
     *
     * @private
     * @param {number} offset - Offset of the character from the block start.
     * @returns {number} Indic category.
     */
    _categoryOf(offset: number): number {
        const c: number = _OtfIndicCategory.c;
        const m: number = _OtfIndicCategory.m;
        const sm: number = _OtfIndicCategory.sm;
        const placeholder: number = _OtfIndicCategory.placeholder;
        const common: number[][] = [[0x01, 0x03, sm], [0x04, 0x14, _OtfIndicCategory.v], [0x15, 0x39, c], [0x3C, 0x3C, _OtfIndicCategory.n],
            [0x3D, 0x3D, _OtfIndicCategory.symbol], [0x3E, 0x4C, m], [0x4D, 0x4D, _OtfIndicCategory.h], [0x55, 0x57, m], [0x58, 0x5F, c],
            [0x60, 0x61, _OtfIndicCategory.v], [0x62, 0x63, m], [0x66, 0x6F, placeholder]];
        const extra: { [key: number]: number[][] } = {
            0x0900: [[0x00, 0x00, sm], [0x3A, 0x3B, m], [0x4E, 0x4F, m], [0x51, 0x52, _OtfIndicCategory.a], [0x53, 0x54, sm],
                [0x72, 0x77, _OtfIndicCategory.v], [0x78, 0x7F, c]],
            0x0980: [[0x00, 0x00, placeholder], [0x70, 0x71, c], [0x7C, 0x7C, placeholder]],
            0x0A80: [[0x79, 0x79, c], [0x7B, 0x7B, _OtfIndicCategory.n]],
            0x0B00: [[0x55, 0x55, _OtfIndicCategory.n], [0x71, 0x71, c]],
            0x0C00: [[0x00, 0x00, sm], [0x04, 0x04, sm]],
            0x0C80: [[0x00, 0x00, placeholder], [0x71, 0x72, _OtfIndicCategory.cs]],
            0x0D00: [[0x00, 0x00, sm], [0x4E, 0x4E, _OtfIndicCategory.repha], [0x54, 0x56, c], [0x7A, 0x7F, c]]
        };
        const ranges: number[][] = extra[this._config[0]].concat(common);
        for (let r: number = 0; r < ranges.length; r++) {
            if (offset >= ranges[<number>r][0] && offset <= ranges[<number>r][1]) {
                return ranges[<number>r][2];
            }
        }
        return _OtfIndicCategory.x;
    }
    /**
     * Returns the reordering position of a dependent vowel sign from its visual side (0 left, 1 right,
     * 2 top, 3 bottom) and the script.
     *
     * @private
     * @param {number} code - Unicode scalar value.
     * @param {number} offset - Offset of the character from the block start.
     * @returns {number} Indic position.
     */
    _matraPosition(code: number, offset: number): number {
        const sides: { [key: number]: number[][] } = {
            0x0900: [[0x3A, 0x3A, 2], [0x3F, 0x3F, 0], [0x41, 0x44, 3], [0x45, 0x48, 2], [0x4E, 0x4E, 0], [0x55, 0x55, 2],
                [0x56, 0x57, 3], [0x62, 0x63, 3]],
            0x0980: [[0x3F, 0x3F, 0], [0x41, 0x44, 3], [0x47, 0x48, 0], [0x62, 0x63, 3]],
            0x0A80: [[0x3F, 0x3F, 0], [0x41, 0x44, 3], [0x45, 0x45, 2], [0x47, 0x48, 2], [0x62, 0x63, 3]],
            0x0B00: [[0x3F, 0x3F, 2], [0x41, 0x44, 3], [0x47, 0x47, 0], [0x48, 0x48, 2], [0x56, 0x56, 2], [0x62, 0x63, 3]],
            0x0C00: [[0x3E, 0x40, 2], [0x46, 0x47, 2], [0x48, 0x48, 3], [0x4A, 0x4C, 2], [0x55, 0x55, 2], [0x56, 0x56, 3],
                [0x62, 0x63, 3]],
            0x0C80: [[0x3F, 0x3F, 2], [0x46, 0x46, 2], [0x4C, 0x4C, 2], [0x62, 0x63, 3]],
            0x0D00: [[0x41, 0x44, 3], [0x46, 0x48, 0], [0x62, 0x63, 3]]
        };
        const block: number = this._config[0];
        const ranges: number[][] = sides[<number>block];
        let side: number = 1;
        for (let r: number = 0; r < ranges.length; r++) {
            if (offset >= ranges[<number>r][0] && offset <= ranges[<number>r][1]) {
                side = ranges[<number>r][2];
            }
        }
        if (side === 0) {
            return _OtfIndicPosition.preM;
        }
        const afterSub: number = _OtfIndicPosition.afterSub;
        const afterPost: number = _OtfIndicPosition.afterPost;
        const beforeSub: number = _OtfIndicPosition.beforeSub;
        const index: number = [0x0900, 0x0980, 0x0A80, 0x0B00, 0x0C00, 0x0C80, 0x0D00].indexOf(block);
        if (side === 2) {
            return [afterSub, afterSub, afterSub, _OtfIndicPosition.afterMain, beforeSub, beforeSub, afterSub][<number>index];
        }
        if (side === 3) {
            return [afterSub, afterSub, afterPost, afterSub, beforeSub, beforeSub, afterPost][<number>index];
        }
        const telugu: number = code <= 0x0C42 ? beforeSub : afterSub;
        const kannada: number = code < 0x0CC3 || code > 0x0CD6 ? beforeSub : afterSub;
        return [afterSub, afterPost, afterPost, afterPost, telugu, kannada, afterPost][<number>index];
    }
    /**
     * Returns whether a glyph is of one of the categories and did not ligate.
     *
     * @private
     * @param {_OtfGlyphInfo} glyph - Glyph to test.
     * @param {number[]} categories - Indic categories.
     * @returns {boolean} True when the glyph is unligated and of one of the categories.
     */
    _isOneOf(glyph: _OtfGlyphInfo, categories: number[]): boolean {
        return (glyph._props & 2) === 0 && categories.indexOf(glyph._category) >= 0;
    }
    /**
     * Returns whether a glyph is an unligated consonant-like base candidate.
     *
     * @private
     * @param {_OtfGlyphInfo} glyph - Glyph to test.
     * @returns {boolean} True for a consonant, Ra, independent vowel or placeholder.
     */
    _isConsonant(glyph: _OtfGlyphInfo): boolean {
        return this._isOneOf(glyph, [_OtfIndicCategory.c, _OtfIndicCategory.cs, _OtfIndicCategory.ra, _OtfIndicCategory.v,
            _OtfIndicCategory.placeholder]);
    }
    /**
     * Returns whether a glyph is an unligated ZWJ or ZWNJ.
     *
     * @private
     * @param {_OtfGlyphInfo} glyph - Glyph to test.
     * @returns {boolean} True for a joiner.
     */
    _isJoiner(glyph: _OtfGlyphInfo): boolean {
        return this._isOneOf(glyph, [_OtfIndicCategory.zwj, _OtfIndicCategory.zwnj]);
    }
    /**
     * Returns whether a glyph is an unligated halant.
     *
     * @private
     * @param {_OtfGlyphInfo} glyph - Glyph to test.
     * @returns {boolean} True for a halant.
     */
    _isHalant(glyph: _OtfGlyphInfo): boolean {
        return this._isOneOf(glyph, [_OtfIndicCategory.h]);
    }
    /**
     * Splits the glyphs into syllables and numbers them (serial from 1) in `_syllable`.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyphs in logical order.
     * @returns {void} nothing.
     */
    _findSyllables(glyphs: _OtfGlyphInfo[]): void {
        let serial: number = 0;
        let i: number = 0;
        while (i < glyphs.length) {
            serial++;
            const found: number[] = this._syllableEnd(glyphs, i);
            for (let k: number = i; k < found[0]; k++) {
                glyphs[<number>k]._syllable = serial;
            }
            this._types[<number>serial] = found[1];
            i = found[0];
        }
    }
    /**
     * Finds the end of the syllable that starts at a position and its type.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyphs in logical order.
     * @param {number} start - Syllable start.
     * @returns {number[]} End (exclusive) and syllable type.
     */
    _syllableEnd(glyphs: _OtfGlyphInfo[], start: number): number[] {
        const category: (k: number) => number = (k: number): number => k < glyphs.length ? glyphs[<number>k]._category : -1;
        const isBase: (k: number) => boolean = (k: number): boolean =>
            [_OtfIndicCategory.c, _OtfIndicCategory.ra].indexOf(category(k)) >= 0;
        let j: number = start;
        if ((category(j) === _OtfIndicCategory.repha || category(j) === _OtfIndicCategory.cs) && isBase(j + 1)) {
            j++;
        }
        const kinds: number[] = [_OtfIndicCategory.c, _OtfIndicCategory.ra, _OtfIndicCategory.v, _OtfIndicCategory.placeholder,
            _OtfIndicCategory.symbol];
        const kind: number = kinds.indexOf(category(j));
        if (kind < 0) {
            return [start + 1, 5];
        }
        j++;
        while (kind < 4) {
            j += category(j) === _OtfIndicCategory.zwj ? 1 : 0;
            j += category(j) === _OtfIndicCategory.n ? 1 : 0;
            let k: number = j + (category(j) === _OtfIndicCategory.zwj || category(j) === _OtfIndicCategory.zwnj ? 1 : 0);
            if (category(k) !== _OtfIndicCategory.h) {
                break;
            }
            k++;
            k += category(k) === _OtfIndicCategory.zwj ? 1 : 0;
            k += category(k) === _OtfIndicCategory.n ? 1 : 0;
            if (!isBase(k)) {
                break;
            }
            j = k + 1;
        }
        const marks: number[] = [_OtfIndicCategory.m, _OtfIndicCategory.n, _OtfIndicCategory.h, _OtfIndicCategory.sm, _OtfIndicCategory.a];
        for (;;) {
            const current: number = category(j);
            const joiner: boolean = current === _OtfIndicCategory.zwj || current === _OtfIndicCategory.zwnj;
            const joined: boolean = joiner && (marks.indexOf(category(j + 1)) >= 0 || category(j - 1) === _OtfIndicCategory.h);
            if (marks.indexOf(current) >= 0 || joined) {
                j++;
                continue;
            }
            break;
        }
        return [j, [0, 0, 1, 2, 3][<number>kind]];
    }
    /**
     * Calls a function for each consonant, vowel or standalone syllable (start inclusive, end exclusive).
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {Function} action - Receives the syllable start and end.
     * @returns {void} nothing.
     */
    _forEachSyllable(glyphs: _OtfGlyphInfo[], action: (start: number, end: number) => void): void {
        let start: number = 0;
        while (start < glyphs.length) {
            let end: number = start + 1;
            while (end < glyphs.length && glyphs[<number>end]._syllable === glyphs[<number>start]._syllable) {
                end++;
            }
            if (this._types[glyphs[<number>start]._syllable] <= 2) {
                action(start, end);
            }
            start = end;
        }
    }
    /**
     * Gives each consonant the position of its below-base or post-base form when the font has one.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @returns {void} nothing.
     */
    _updateConsonantPositions(glyphs: _OtfGlyphInfo[]): void {
        const virama: number = this._viramaGlyph;
        glyphs.forEach((glyph: _OtfGlyphInfo) => {
            if (glyph._position !== _OtfIndicPosition.baseC || virama === 0) {
                return;
            }
            const before: number[] = [virama, glyph._index];
            const after: number[] = [glyph._index, virama];
            const has: (tag: string) => boolean = (tag: string): boolean => this._would(tag, before) || this._would(tag, after);
            if (has('blwf') || has('vatu')) {
                glyph._position = _OtfIndicPosition.belowC;
            } else if (has('pstf') || has('pref')) {
                glyph._position = _OtfIndicPosition.postC;
            }
        });
    }
    /**
     * Initial reordering of one syllable: finds the reph and the base consonant, sorts the glyphs by
     * position and sets the feature masks (reph, half, below, above and post-base forms, pre-base Ra).
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} end - Syllable end (exclusive).
     * @returns {void} nothing.
     */
    _initialReorder(glyphs: _OtfGlyphInfo[], start: number, end: number): void {
        const found: number[] = this._findBase(glyphs, start, end);
        let base: number = found[0];
        for (let i: number = start; i < base; i++) {
            glyphs[<number>i]._position = Math.min(_OtfIndicPosition.preC, glyphs[<number>i]._position);
        }
        if (base < end) {
            glyphs[<number>base]._position = _OtfIndicPosition.baseC;
        }
        if (found[1] === 1) {
            glyphs[<number>start]._position = _OtfIndicPosition.raToBecomeReph;
        }
        this._attachMarks(glyphs, start, end, base);
        this._sortSyllable(glyphs, start, end);
        base = end;
        for (let i: number = start; i < end; i++) {
            if (glyphs[<number>i]._position === _OtfIndicPosition.baseC) {
                base = i;
                break;
            }
        }
        this._setMasks(glyphs, start, end, base);
    }
    /**
     * Finds the base consonant of a syllable and whether it starts with a reph.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} end - Syllable end (exclusive).
     * @returns {number[]} Base position and 1 when the syllable has a reph (else 0).
     */
    _findBase(glyphs: _OtfGlyphInfo[], start: number, end: number): number[] {
        const mode: number = this._config[2];
        let base: number = end;
        let limit: number = start;
        let reph: boolean = false;
        if (this._hasFeature('rphf') && start + 3 <= end && ((mode === 0 && !this._isJoiner(glyphs[start + 2])) ||
            (mode === 1 && glyphs[start + 2]._category === _OtfIndicCategory.zwj))) {
            const sequence: number[] = [glyphs[<number>start]._index, glyphs[start + 1]._index];
            reph = this._would('rphf', sequence) || (mode === 1 && this._would('rphf', sequence.concat([glyphs[start + 2]._index])));
            limit += reph ? 2 : 0;
        } else if (mode === 2 && glyphs[<number>start]._category === _OtfIndicCategory.repha) {
            reph = true;
            limit += 1;
        }
        while (reph && limit < end && this._isJoiner(glyphs[<number>limit])) {
            limit++;
        }
        base = reph ? start : base;
        let i: number = end;
        let seenBelow: boolean = false;
        do {
            i--;
            const glyph: _OtfGlyphInfo = glyphs[<number>i];
            if (this._isConsonant(glyph)) {
                if (glyph._position !== _OtfIndicPosition.belowC && (glyph._position !== _OtfIndicPosition.postC || seenBelow)) {
                    base = i;
                    break;
                }
                seenBelow = seenBelow || glyph._position === _OtfIndicPosition.belowC;
                base = i;
            } else if (start < i && glyph._category === _OtfIndicCategory.zwj && glyphs[i - 1]._category === _OtfIndicCategory.h) {
                break;
            }
        } while (i > limit);
        if (reph && base === start && limit - base <= 2) {
            reph = false;
        }
        return [base, reph ? 1 : 0];
    }
    /**
     * Gives joiners, nuktas and halants the position of the character before them, and lets post-base
     * consonants own the glyphs between them and the previous consonant or matra.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} end - Syllable end (exclusive).
     * @param {number} base - Base consonant position.
     * @returns {void} nothing.
     */
    _attachMarks(glyphs: _OtfGlyphInfo[], start: number, end: number, base: number): void {
        const attached: number[] = [_OtfIndicCategory.zwj, _OtfIndicCategory.zwnj, _OtfIndicCategory.n, _OtfIndicCategory.h];
        let lastPosition: number = _OtfIndicPosition.start;
        for (let i: number = start; i < end; i++) {
            const glyph: _OtfGlyphInfo = glyphs[<number>i];
            if (attached.indexOf(glyph._category) < 0) {
                lastPosition = glyph._position !== _OtfIndicPosition.smvd ? glyph._position : lastPosition;
                continue;
            }
            glyph._position = lastPosition;
            for (let j: number = i; glyph._category === _OtfIndicCategory.h && lastPosition === _OtfIndicPosition.preM && j > start; j--) {
                if (glyphs[j - 1]._position !== _OtfIndicPosition.preM) {
                    glyph._position = glyphs[j - 1]._position;
                    break;
                }
            }
        }
        let last: number = base;
        for (let i: number = base + 1; i < end; i++) {
            if (this._isConsonant(glyphs[<number>i])) {
                for (let j: number = last + 1; j < i; j++) {
                    if (glyphs[<number>j]._position < _OtfIndicPosition.smvd) {
                        glyphs[<number>j]._position = glyphs[<number>i]._position;
                    }
                }
                last = i;
            } else if (glyphs[<number>i]._category === _OtfIndicCategory.m) {
                last = i;
            }
        }
    }
    /**
     * Sorts a syllable by position (stable), then puts a run of several pre-base matras back in logical order.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} end - Syllable end (exclusive).
     * @returns {void} nothing.
     */
    _sortSyllable(glyphs: _OtfGlyphInfo[], start: number, end: number): void {
        for (let i: number = start + 1; i < end; i++) {
            const glyph: _OtfGlyphInfo = glyphs[<number>i];
            let j: number = i;
            while (j > start && glyphs[j - 1]._position > glyph._position) {
                glyphs[<number>j] = glyphs[j - 1];
                j--;
            }
            glyphs[<number>j] = glyph;
        }
        let first: number = -1;
        let last: number = -1;
        for (let i: number = start; i < end && glyphs[<number>i]._position !== _OtfIndicPosition.baseC; i++) {
            if (glyphs[<number>i]._position === _OtfIndicPosition.preM) {
                first = first < 0 ? i : first;
                last = i;
            }
        }
        if (first < 0 || first === last) {
            return;
        }
        this._reverse(glyphs, first, last + 1);
        let from: number = first;
        for (let j: number = first; j <= last; j++) {
            if (glyphs[<number>j]._category === _OtfIndicCategory.m) {
                this._reverse(glyphs, from, j + 1);
                from = j + 1;
            }
        }
    }
    /**
     * Reverses a range of glyphs in place.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Range start.
     * @param {number} end - Range end (exclusive).
     * @returns {void} nothing.
     */
    _reverse(glyphs: _OtfGlyphInfo[], start: number, end: number): void {
        const part: _OtfGlyphInfo[] = glyphs.slice(start, end).reverse();
        for (let i: number = 0; i < part.length; i++) {
            glyphs[start + i] = part[<number>i];
        }
    }
    /**
     * Sets the reph, pre-base, post-base and pre-base Ra masks of a sorted syllable and applies the
     * effect of ZWNJ on half forms.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} start - Syllable start.
     * @param {number} end - Syllable end (exclusive).
     * @param {number} base - Base consonant position.
     * @returns {void} nothing.
     */
    _setMasks(glyphs: _OtfGlyphInfo[], start: number, end: number, base: number): void {
        for (let i: number = start; i < end && glyphs[<number>i]._position === _OtfIndicPosition.raToBecomeReph; i++) {
            glyphs[<number>i]._mask |= this._maskOf('rphf');
        }
        const before: number = this._maskOf('half') | (this._config[3] === 0 ? this._maskOf('blwf') : 0);
        const after: number = this._maskOf('blwf') | this._maskOf('abvf') | this._maskOf('pstf');
        for (let i: number = start; i < end; i++) {
            glyphs[<number>i]._mask |= i < base ? before : (i > base ? after : 0);
        }
        for (let i: number = base + 1; this._hasFeature('pref') && base + 2 < end && i + 1 < end; i++) {
            if (this._would('pref', [glyphs[<number>i]._index, glyphs[i + 1]._index])) {
                glyphs[<number>i]._mask |= this._maskOf('pref');
                glyphs[i + 1]._mask |= this._maskOf('pref');
                break;
            }
        }
        for (let i: number = start + 1; i < end; i++) {
            if (!this._isJoiner(glyphs[<number>i])) {
                continue;
            }
            let j: number = i;
            do {
                j--;
                glyphs[<number>j]._mask &= glyphs[<number>i]._category === _OtfIndicCategory.zwnj ? ~this._maskOf('half') : ~0;
            } while (j > start && !this._isConsonant(glyphs[<number>j]));
        }
    }
}
