import { _OtfGlyphInfo, _OtfGlyphInfoList, _OtfShaper } from './complex-script';
import { _OtfLookupApplier } from './otf-lookup-applier';
/**
 * Applies the Sinhala GSUB features in their shaping stages with lookup flags and mark filtering sets.
 * Glyphs arrive with the pre-base kombuva already moved before its consonant cluster (see `_reorderIndic`),
 * and the two-part vowels already decomposed; `rphf` applies only to a Ra that starts a syllable, and ZWJ sequences
 * are matched as the font encodes them.
 *
 * @private
 */
export class _OtfSinhalaShaper {
    /**
     * GSUB lookup applier.
     *
     * @private
     */
    _gsub: _OtfLookupApplier;
    /**
     * Initializes the Sinhala shaper.
     *
     * @private
     * @param {_OtfShaper} shaper - Shaper that owns the font data.
     */
    constructor(shaper: _OtfShaper) {
        this._gsub = new _OtfLookupApplier(shaper, shaper._gsubOffset);
        this._gsub._perSyllable = false;
    }
    /**
     * Substitutes a Sinhala glyph list stage by stage, each stage in lookup index order.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list with pre-base vowel signs already reordered.
     * @returns {void} nothing.
     */
    _substitute(list: _OtfGlyphInfoList): void {
        const glyphs: _OtfGlyphInfo[] = list._glyphs;
        glyphs.forEach((glyph: _OtfGlyphInfo) => {
            glyph._mask = 1;
            glyph._props = 0;
            glyph._syllable = 0;
        });
        for (let i: number = 0; i < glyphs.length; i++) {
            const previous: number = i > 0 ? glyphs[i - 1]._charCode : 0;
            if (glyphs[<number>i]._charCode !== 0x0DBB || previous === 0x0DCA || previous === 0x200D) {
                continue;
            }
            for (let k: number = i; k < Math.min(i + 3, glyphs.length); k++) {
                glyphs[<number>k]._mask |= 2;
            }
        }
        const automatic: string[] = ['locl', 'ccmp', 'calt', 'clig', 'liga', 'rclt', 'rlig'];
        const stages: string[][] = [['locl', 'ccmp', 'nukt', 'akhn'], ['rphf'], ['pref'],
            ['rkrf', 'abvf', 'blwf', 'half', 'pstf', 'vatu', 'cjct'],
            ['abvs', 'blws', 'haln', 'pres', 'psts', 'calt', 'clig', 'liga', 'rclt', 'rlig']];
        stages.forEach((stage: string[]) => {
            const lookups: number[][] = this._gsub._stageLookups('sinh', stage, (tag: string): number => tag === 'rphf' ? 2 : 1,
                                                                 (tag: string): boolean => automatic.indexOf(tag) >= 0);
            lookups.forEach((lookup: number[]) => {
                this._gsub._skipJoiners = lookup[2] === 1;
                this._gsub._applyLookup(list, lookup[0], lookup[1]);
            });
        });
        this._gsub._skipJoiners = false;
    }
}
