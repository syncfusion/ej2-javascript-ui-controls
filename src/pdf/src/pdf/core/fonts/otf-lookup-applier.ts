import { _OtfGlyphInfo, _OtfGlyphInfoList, _OtfShaper } from './complex-script';
/**
 * Applies single OpenType GSUB lookups with per-glyph feature masks, lookup flags and syllable bounds,
 * and matches the context rules shared by GSUB (types 5, 6) and GPOS (types 7, 8).
 *
 * @private
 */
export class _OtfLookupApplier {
    /**
     * Shaper that owns the font data and the table readers.
     *
     * @private
     */
    _shaper: _OtfShaper;
    /**
     * Byte offset of the GSUB or GPOS table the lookups belong to.
     *
     * @private
     */
    _table: number;
    /**
     * True when context and ligature matching may not leave the syllable of the first glyph.
     *
     * @private
     */
    _perSyllable: boolean;
    /**
     * True when ZWJ and ZWNJ may be skipped while matching (automatic joiner handling).
     *
     * @private
     */
    _skipJoiners: boolean;
    /**
     * Lookup flag of the lookup being applied.
     *
     * @private
     */
    _flag: number;
    /**
     * Mark filtering set index of the lookup being applied, or -1.
     *
     * @private
     */
    _markSet: number;
    /**
     * Feature mask of the lookup being applied; ligature components must carry it.
     *
     * @private
     */
    _mask: number;
    /**
     * Initializes the applier over a layout table of a shaper.
     *
     * @private
     * @param {_OtfShaper} shaper - Shaper that owns the font data.
     * @param {number} table - GSUB or GPOS table offset.
     */
    constructor(shaper: _OtfShaper, table: number) {
        this._shaper = shaper;
        this._table = table;
        this._perSyllable = true;
        this._skipJoiners = false;
        this._flag = 0;
        this._markSet = -1;
        this._mask = 0;
    }
    /**
     * Collects the lookups of the given features as (lookup, mask, automatic joiners) entries sorted by lookup
     * index, merging the masks of a lookup shared by several features.
     *
     * @private
     * @param {string} scriptTag - OpenType script tag.
     * @param {string[]} features - Feature tags of one stage.
     * @param {Function} maskOf - Returns the glyph mask a feature applies to.
     * @param {Function} automatic - Returns true when a feature skips ZWJ and ZWNJ while matching.
     * @returns {Array<number[]>} Lookup index, mask and 1 when joiners are skipped (else 0), in lookup index order.
     */
    _stageLookups(scriptTag: string, features: string[], maskOf: (tag: string) => number,
                  automatic: (tag: string) => boolean): number[][] {
        const entries: Array<{ tag: string, lookup: number }> = this._shaper._resolveLookups(this._table, scriptTag, features);
        const result: number[][] = [];
        for (let i: number = 0; entries !== null && i < entries.length; i++) {
            const entry: { tag: string, lookup: number } = entries[<number>i];
            if (features.indexOf(entry.tag) < 0) {
                continue;
            }
            const existing: number[] = result.filter((item: number[]) => item[0] === entry.lookup)[0];
            if (existing) {
                existing[1] |= maskOf(entry.tag);
                existing[2] = existing[2] === 1 && automatic(entry.tag) ? 1 : 0;
            } else {
                result.push([entry.lookup, maskOf(entry.tag), automatic(entry.tag) ? 1 : 0]);
            }
        }
        result.sort((a: number[], b: number[]) => a[0] - b[0]);
        return result;
    }
    /**
     * Reads the type, flag, mark filtering set and subtable offsets of a lookup.
     *
     * @private
     * @param {number} lookupIndex - Lookup index.
     * @returns {number[]} Lookup type, flag, mark filtering set (-1 when none), then subtable offsets; or null.
     */
    _lookupInfo(lookupIndex: number): number[] {
        const shaper: _OtfShaper = this._shaper;
        const lookupList: number = this._table + shaper._readU16(this._table + 8);
        if (lookupList + 2 > shaper._data.length || lookupIndex >= shaper._readU16(lookupList)) {
            return null;
        }
        const lookup: number = lookupList + shaper._readU16(lookupList + 2 + lookupIndex * 2);
        if (lookup + 6 > shaper._data.length) {
            return null;
        }
        const flag: number = shaper._readU16(lookup + 2);
        const count: number = shaper._readU16(lookup + 4);
        const result: number[] = [shaper._readU16(lookup), flag, (flag & 0x10) ? shaper._readU16(lookup + 6 + count * 2) : -1];
        for (let i: number = 0; i < count; i++) {
            result.push(lookup + shaper._readU16(lookup + 6 + i * 2));
        }
        return result;
    }
    /**
     * Returns whether a glyph is skipped by the current lookup flag (ignored classes, mark filtering, mark attachment type).
     *
     * @private
     * @param {_OtfGlyphInfo} glyph - Glyph to test.
     * @param {number} flag - Lookup flag.
     * @param {number} markSet - Mark filtering set index, or -1.
     * @returns {boolean} True when the lookup ignores the glyph.
     */
    _isIgnored(glyph: _OtfGlyphInfo, flag: number, markSet: number): boolean {
        const glyphClass: number = this._shaper._glyphClass(glyph._index);
        if (((flag & 0x2) && glyphClass === 1) || ((flag & 0x4) && glyphClass === 2) || ((flag & 0x8) && glyphClass === 3)) {
            return true;
        }
        if (glyphClass !== 3) {
            return false;
        }
        if (flag & 0x10) {
            return !this._inMarkSet(markSet, glyph._index);
        }
        return (flag & 0xFF00) !== 0 && this._markAttachClass(glyph._index) !== (flag >> 8);
    }
    /**
     * Returns whether a glyph is a zero width joiner or non-joiner.
     *
     * @private
     * @param {_OtfGlyphInfo} glyph - Glyph to test.
     * @returns {boolean} True for ZWJ or ZWNJ.
     */
    _isJoiner(glyph: _OtfGlyphInfo): boolean {
        return glyph._charCode === 0x200C || glyph._charCode === 0x200D;
    }
    /**
     * Returns whether a glyph belongs to a GDEF mark glyph set.
     *
     * @private
     * @param {number} markSet - Mark glyph set index.
     * @param {number} glyphIndex - Glyph identifier.
     * @returns {boolean} True when the glyph is in the set.
     */
    _inMarkSet(markSet: number, glyphIndex: number): boolean {
        const shaper: _OtfShaper = this._shaper;
        const gdef: number = shaper._gdefOffset;
        if (gdef < 0 || markSet < 0 || shaper._readU16(gdef + 2) < 2 || shaper._readU16(gdef + 12) === 0) {
            return false;
        }
        const sets: number = gdef + shaper._readU16(gdef + 12);
        if (markSet >= shaper._readU16(sets + 2)) {
            return false;
        }
        return shaper._coverageIndex(sets + shaper._readU32(sets + 4 + markSet * 4), glyphIndex) >= 0;
    }
    /**
     * Returns the GDEF mark attachment class of a glyph.
     *
     * @private
     * @param {number} glyphIndex - Glyph identifier.
     * @returns {number} Mark attachment class, or 0.
     */
    _markAttachClass(glyphIndex: number): number {
        const shaper: _OtfShaper = this._shaper;
        const gdef: number = shaper._gdefOffset;
        if (gdef < 0 || shaper._readU16(gdef + 10) === 0) {
            return 0;
        }
        return shaper._classOf(gdef + shaper._readU16(gdef + 10), glyphIndex);
    }
    /**
     * Finds the next (or previous) glyph that matches a test, skipping glyphs the lookup ignores.
     * A joiner that does not match (or any joiner when there is no test) is skipped when automatic
     * joiner handling is on.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} from - Start position (excluded).
     * @param {number} step - 1 to search forward, -1 to search backward.
     * @param {Function} test - Returns true when a glyph matches; null accepts any glyph.
     * @param {boolean} useMask - True when the glyph must carry the current feature mask.
     * @param {number} syllable - Syllable the glyph must belong to, or 0 for any.
     * @returns {number} Position of the matching glyph, or -1.
     */
    _seek(glyphs: _OtfGlyphInfo[], from: number, step: number, test: (glyph: _OtfGlyphInfo) => boolean,
          useMask: boolean, syllable: number): number {
        for (let i: number = from + step; i >= 0 && i < glyphs.length; i += step) {
            const glyph: _OtfGlyphInfo = glyphs[<number>i];
            const maybe: boolean = this._skipJoiners && this._isJoiner(glyph);
            if (this._isIgnored(glyph, this._flag, this._markSet) || (maybe && test === null)) {
                continue;
            }
            const fits: boolean = (!useMask || (glyph._mask & this._mask) !== 0) &&
                (syllable === 0 || glyph._syllable === syllable) && (test === null || test(glyph));
            if (fits) {
                return i;
            }
            if (!maybe) {
                return -1;
            }
        }
        return -1;
    }
    /**
     * Applies one GSUB lookup over the whole glyph list to the glyphs that carry the mask.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list to substitute in place.
     * @param {number} lookupIndex - Lookup index.
     * @param {number} mask - Feature mask the glyphs must carry.
     * @returns {void} nothing.
     */
    _applyLookup(list: _OtfGlyphInfoList, lookupIndex: number, mask: number): void {
        const info: number[] = this._lookupInfo(lookupIndex);
        if (info === null) {
            return;
        }
        let i: number = 0;
        while (i < list._glyphs.length) {
            const glyph: _OtfGlyphInfo = list._glyphs[<number>i];
            if ((glyph._mask & mask) === 0 || this._isIgnored(glyph, info[1], info[2])) {
                i++;
                continue;
            }
            const next: number = this._applyAt(list, info, i, mask, 0);
            i = next < 0 ? i + 1 : next;
        }
    }
    /**
     * Tries the subtables of a GSUB lookup at one position.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list to substitute in place.
     * @param {number[]} info - Lookup information from `_lookupInfo`.
     * @param {number} position - Glyph position.
     * @param {number} mask - Feature mask of the outer lookup.
     * @param {number} depth - Nesting depth.
     * @returns {number} Position to continue from after a substitution, or -1 when nothing applied.
     */
    _applyAt(list: _OtfGlyphInfoList, info: number[], position: number, mask: number, depth: number): number {
        const saved: number[] = [this._flag, this._markSet, this._mask];
        this._flag = info[1];
        this._markSet = info[2];
        this._mask = mask;
        let next: number = -1;
        for (let s: number = 3; s < info.length && next < 0; s++) {
            next = this._applySubTable(list, info[0], info[<number>s], position, depth);
        }
        this._flag = saved[0];
        this._markSet = saved[1];
        this._mask = saved[2];
        return next;
    }
    /**
     * Applies one GSUB subtable at a position.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list to substitute in place.
     * @param {number} type - Lookup type.
     * @param {number} subTable - Subtable offset.
     * @param {number} position - Glyph position.
     * @param {number} depth - Nesting depth.
     * @returns {number} Position to continue from, or -1 when the subtable did not apply.
     */
    _applySubTable(list: _OtfGlyphInfoList, type: number, subTable: number, position: number, depth: number): number {
        const shaper: _OtfShaper = this._shaper;
        const glyph: _OtfGlyphInfo = list._glyphs[<number>position];
        if (type === 5 || type === 6) {
            return this._applyContext(list, subTable, type === 6, position, depth);
        }
        const format: number = shaper._readU16(subTable);
        const coverage: number = shaper._coverageIndex(subTable + shaper._readU16(subTable + 2), glyph._index);
        if (coverage < 0) {
            return -1;
        }
        if (type === 1) {
            if (format === 2 && coverage >= shaper._readU16(subTable + 4)) {
                return -1;
            }
            glyph._index = format === 1 ? (glyph._index + shaper._readS16(subTable + 4)) & 0xFFFF :
                shaper._readU16(subTable + 6 + coverage * 2);
            glyph._props |= 1;
            return position + 1;
        }
        if ((type === 2 || type === 4) && (format !== 1 || coverage >= shaper._readU16(subTable + 4))) {
            return -1;
        }
        if (type === 2) {
            return this._applyMultiple(list, shaper._readU16(subTable + 6 + coverage * 2) + subTable, position);
        }
        if (type === 4) {
            return this._applyLigatureSet(list, subTable + shaper._readU16(subTable + 6 + coverage * 2), position);
        }
        return -1;
    }
    /**
     * Replaces a glyph with a sequence of glyphs (GSUB type 2); the copies are flagged as multiplied.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list to substitute in place.
     * @param {number} sequence - Sequence table offset.
     * @param {number} position - Glyph position.
     * @returns {number} Position after the sequence, or -1.
     */
    _applyMultiple(list: _OtfGlyphInfoList, sequence: number, position: number): number {
        const shaper: _OtfShaper = this._shaper;
        const count: number = shaper._readU16(sequence);
        if (count === 0) {
            return -1;
        }
        const glyph: _OtfGlyphInfo = list._glyphs[<number>position];
        glyph._index = shaper._readU16(sequence + 2);
        glyph._props |= count > 1 ? 5 : 1;
        for (let j: number = 1; j < count; j++) {
            const copy: _OtfGlyphInfo = glyph._clone();
            copy._index = shaper._readU16(sequence + 2 + j * 2);
            copy._characters = '';
            copy._charCode = 0;
            list._glyphs.splice(position + j, 0, copy);
        }
        return position + count;
    }
    /**
     * Forms the first matching ligature of a ligature set at a position (GSUB type 4). Ignored glyphs between
     * the components stay after the ligature; the source characters of the components join the ligature.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list to substitute in place.
     * @param {number} ligatureSet - Ligature set table offset.
     * @param {number} position - Glyph position.
     * @returns {number} Position after the ligature, or -1.
     */
    _applyLigatureSet(list: _OtfGlyphInfoList, ligatureSet: number, position: number): number {
        const shaper: _OtfShaper = this._shaper;
        const glyphs: _OtfGlyphInfo[] = list._glyphs;
        const first: _OtfGlyphInfo = glyphs[<number>position];
        const syllable: number = this._perSyllable ? first._syllable : 0;
        const count: number = shaper._readU16(ligatureSet);
        for (let l: number = 0; l < count; l++) {
            const ligature: number = ligatureSet + shaper._readU16(ligatureSet + 2 + l * 2);
            const components: number = shaper._readU16(ligature + 2);
            const positions: number[] = [position];
            for (let c: number = 1; c < components && positions.length === c; c++) {
                const component: number = shaper._readU16(ligature + 2 + c * 2);
                const at: number = this._seek(glyphs, positions[c - 1], 1, (g: _OtfGlyphInfo) => g._index === component, true, syllable);
                if (at >= 0) {
                    positions.push(at);
                }
            }
            if (positions.length !== components) {
                continue;
            }
            first._index = shaper._readU16(ligature);
            first._props |= components > 1 ? 3 : 1;
            for (let c: number = 1; c < positions.length; c++) {
                first._characters += glyphs[positions[<number>c]]._characters;
            }
            for (let c: number = positions.length - 1; c > 0; c--) {
                glyphs.splice(positions[<number>c], 1);
            }
            return position + 1;
        }
        return -1;
    }
    /**
     * Matches a GSUB context or chaining context subtable at a position and runs its nested lookups.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list to substitute in place.
     * @param {number} subTable - Subtable offset.
     * @param {boolean} chain - True for the chaining form.
     * @param {number} position - Glyph position.
     * @param {number} depth - Nesting depth.
     * @returns {number} Position after the matched input, or -1.
     */
    _applyContext(list: _OtfGlyphInfoList, subTable: number, chain: boolean, position: number, depth: number): number {
        const match: number[] = this._matchContext(list, subTable, chain, position);
        if (match === null || depth > 8) {
            return -1;
        }
        return this._runRecords(list, match, depth, (lookupIndex: number, at: number): void => {
            const info: number[] = this._lookupInfo(lookupIndex);
            if (info !== null) {
                this._applyAt(list, info, at, this._mask, depth + 1);
            }
        });
    }
    /**
     * Runs the lookup records of a context match, keeping the matched positions in step when a nested
     * lookup changes the glyph count.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list.
     * @param {number[]} match - Record offset, record count, then matched input positions.
     * @param {number} depth - Nesting depth.
     * @param {Function} run - Applies a nested lookup at a position.
     * @returns {number} Position after the matched input.
     */
    _runRecords(list: _OtfGlyphInfoList, match: number[], depth: number, run: (lookupIndex: number, at: number) => void): number {
        const shaper: _OtfShaper = this._shaper;
        const positions: number[] = match.slice(2);
        let end: number = positions[positions.length - 1] + 1;
        for (let r: number = 0; r < match[1]; r++) {
            const index: number = shaper._readU16(match[0] + r * 4);
            if (index >= positions.length || positions[<number>index] >= list._glyphs.length) {
                continue;
            }
            const before: number = list._glyphs.length;
            run(shaper._readU16(match[0] + r * 4 + 2), positions[<number>index]);
            let delta: number = list._glyphs.length - before;
            if (delta === 0) {
                continue;
            }
            end += delta;
            if (end < positions[<number>index]) {
                delta += positions[<number>index] - end;
                end = positions[<number>index];
            }
            let next: number = index + 1;
            if (delta < 0) {
                delta = Math.max(delta, next - positions.length);
                next -= delta;
            }
            const tail: number[] = positions.slice(next);
            positions.length = Math.max(next + delta, 0);
            for (let j: number = index + 1; j < next + delta; j++) {
                positions[<number>j] = positions[j - 1] + 1;
            }
            for (let j: number = 0; j < tail.length; j++) {
                positions.push(tail[<number>j] + delta);
            }
        }
        return end;
    }
    /**
     * Matches a context (type 5 or 7) or chaining context (type 6 or 8) subtable, formats 1 to 3, at a position.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list.
     * @param {number} subTable - Subtable offset.
     * @param {boolean} chain - True for the chaining form.
     * @param {number} position - Position of the first input glyph.
     * @returns {number[]} Lookup record offset, record count, then the matched input positions; or null.
     */
    _matchContext(list: _OtfGlyphInfoList, subTable: number, chain: boolean, position: number): number[] {
        const shaper: _OtfShaper = this._shaper;
        const format: number = shaper._readU16(subTable);
        const first: number = list._glyphs[<number>position]._index;
        if (format === 3) {
            return this._matchRule(list, position, this._contextRule(subTable + 2, chain, 0, true),
                                   (spec: number, glyph: number): boolean => shaper._coverageIndex(subTable + spec, glyph) >= 0);
        }
        if ((format !== 1 && format !== 2) || shaper._coverageIndex(subTable + shaper._readU16(subTable + 2), first) < 0) {
            return null;
        }
        const defs: number[] = [0, 0, 0];
        let at: number = subTable + 4;
        if (format === 2) {
            const count: number = chain ? 3 : 1;
            for (let d: number = 0; d < count; d++) {
                const offset: number = shaper._readU16(subTable + 4 + d * 2);
                defs[chain ? d : 1] = offset === 0 ? 0 : subTable + offset;
            }
            at = subTable + 4 + count * 2;
        }
        const setIndex: number = format === 1 ? shaper._coverageIndex(subTable + shaper._readU16(subTable + 2), first) :
            shaper._classOf(defs[1], first);
        if (setIndex >= shaper._readU16(at) || shaper._readU16(at + 2 + setIndex * 2) === 0) {
            return null;
        }
        const set: number = subTable + shaper._readU16(at + 2 + setIndex * 2);
        const fits: (spec: number, glyph: number, role: number) => boolean = (spec: number, glyph: number, role: number): boolean =>
            format === 1 ? spec === glyph : shaper._classOf(defs[<number>role], glyph) === spec;
        for (let r: number = 0; r < shaper._readU16(set); r++) {
            const rule: number[] = this._contextRule(set + shaper._readU16(set + 2 + r * 2), chain,
                                                     format === 1 ? first : setIndex, false);
            const match: number[] = this._matchRule(list, position, rule, fits);
            if (match !== null) {
                return match;
            }
        }
        return null;
    }
    /**
     * Reads a context rule into one array: backtrack count, input count, lookahead count, record offset,
     * record count, then the backtrack, input and lookahead specs (glyphs, classes or coverage offsets).
     *
     * @private
     * @param {number} offset - Rule offset (after the format field for format 3).
     * @param {boolean} chain - True for the chaining form.
     * @param {number} firstSpec - Spec of the first input glyph for formats 1 and 2.
     * @param {boolean} coverages - True for format 3, where every input spec is stored.
     * @returns {number[]} Rule data.
     */
    _contextRule(offset: number, chain: boolean, firstSpec: number, coverages: boolean): number[] {
        const shaper: _OtfShaper = this._shaper;
        let p: number = offset;
        const read: (count: number) => number[] = (count: number): number[] => {
            const values: number[] = [];
            for (let k: number = 0; k < count; k++) {
                values.push(shaper._readU16(p + k * 2));
            }
            p += count * 2;
            return values;
        };
        let back: number[] = [];
        let look: number[] = [];
        let input: number[];
        let records: number;
        if (chain) {
            p += 2;
            back = read(shaper._readU16(p - 2));
            const inputCount: number = shaper._readU16(p);
            p += 2;
            input = coverages ? read(inputCount) : [firstSpec].concat(read(inputCount - 1));
            p += 2;
            look = read(shaper._readU16(p - 2));
            records = shaper._readU16(p);
            p += 2;
        } else {
            const inputCount: number = shaper._readU16(p);
            records = shaper._readU16(p + 2);
            p += 4;
            input = coverages ? read(inputCount) : [firstSpec].concat(read(inputCount - 1));
        }
        return [back.length, input.length, look.length, p, records].concat(back, input, look);
    }
    /**
     * Matches a rule read by `_contextRule` at a position.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list.
     * @param {number} position - Position of the first input glyph.
     * @param {number[]} rule - Rule data.
     * @param {Function} fits - Tests a spec against a glyph; the third argument is 0 backtrack, 1 input, 2 lookahead.
     * @returns {number[]} Lookup record offset, record count, then the matched input positions; or null.
     */
    _matchRule(list: _OtfGlyphInfoList, position: number, rule: number[],
               fits: (spec: number, glyph: number, role: number) => boolean): number[] {
        const glyphs: _OtfGlyphInfo[] = list._glyphs;
        const syllable: number = this._perSyllable ? glyphs[<number>position]._syllable : 0;
        const back: number[] = rule.slice(5, 5 + rule[0]);
        const input: number[] = rule.slice(5 + rule[0], 5 + rule[0] + rule[1]);
        const look: number[] = rule.slice(5 + rule[0] + rule[1]);
        if (input.length === 0 || !fits(input[0], glyphs[<number>position]._index, 1)) {
            return null;
        }
        const result: number[] = [rule[3], rule[4], position];
        let at: number = position;
        for (let k: number = 1; k < input.length && at >= 0; k++) {
            at = this._seek(glyphs, at, 1, (g: _OtfGlyphInfo) => fits(input[<number>k], g._index, 1), this._mask !== 0, syllable);
            result.push(at);
        }
        let b: number = position;
        for (let k: number = 0; k < back.length && b >= 0; k++) {
            b = this._seek(glyphs, b, -1, (g: _OtfGlyphInfo) => fits(back[<number>k], g._index, 0), false, syllable);
        }
        let a: number = at;
        for (let k: number = 0; k < look.length && a >= 0 && at >= 0; k++) {
            a = this._seek(glyphs, a, 1, (g: _OtfGlyphInfo) => fits(look[<number>k], g._index, 2), false, syllable);
        }
        return (at < 0 || b < 0 || a < 0) ? null : result;
    }
    /**
     * Returns whether any of the lookups would substitute exactly the given glyph sequence, ignoring context
     * glyphs; with `zeroContext` set, chaining rules that need backtrack or lookahead glyphs do not count.
     *
     * @private
     * @param {Array<number[]>} lookups - Pairs of lookup index and mask.
     * @param {number[]} glyphs - Glyph identifiers.
     * @param {boolean} zeroContext - True to reject rules with backtrack or lookahead.
     * @returns {boolean} True when a lookup would apply.
     */
    _wouldSubstitute(lookups: number[][], glyphs: number[], zeroContext: boolean): boolean {
        for (let l: number = 0; l < lookups.length; l++) {
            const info: number[] = this._lookupInfo(lookups[<number>l][0]);
            for (let s: number = 3; info !== null && s < info.length; s++) {
                if (this._wouldApply(info[0], info[<number>s], glyphs, zeroContext)) {
                    return true;
                }
            }
        }
        return false;
    }
    /**
     * Returns whether one GSUB subtable would substitute exactly the given glyph sequence.
     *
     * @private
     * @param {number} type - Lookup type.
     * @param {number} subTable - Subtable offset.
     * @param {number[]} glyphs - Glyph identifiers.
     * @param {boolean} zeroContext - True to reject rules with backtrack or lookahead.
     * @returns {boolean} True when the subtable would apply.
     */
    _wouldApply(type: number, subTable: number, glyphs: number[], zeroContext: boolean): boolean {
        const shaper: _OtfShaper = this._shaper;
        const format: number = shaper._readU16(subTable);
        if ((type === 5 || type === 6) && format === 3) {
            return this._wouldMatchRule(this._contextRule(subTable + 2, type === 6, 0, true), glyphs, zeroContext,
                                        (spec: number, glyph: number): boolean => shaper._coverageIndex(subTable + spec, glyph) >= 0);
        }
        const coverage: number = shaper._coverageIndex(subTable + shaper._readU16(subTable + 2), glyphs[0]);
        if (coverage < 0) {
            return false;
        }
        if (type <= 3) {
            return glyphs.length === 1;
        }
        if (type === 5 || type === 6) {
            return this._wouldMatchSet(subTable, type === 6, format, coverage, glyphs, zeroContext);
        }
        const set: number = type === 4 ? subTable + shaper._readU16(subTable + 6 + coverage * 2) : subTable;
        for (let l: number = 0; type === 4 && l < shaper._readU16(set); l++) {
            const ligature: number = set + shaper._readU16(set + 2 + l * 2);
            let same: boolean = shaper._readU16(ligature + 2) === glyphs.length;
            for (let c: number = 1; c < glyphs.length && same; c++) {
                same = shaper._readU16(ligature + 2 + c * 2) === glyphs[<number>c];
            }
            if (same) {
                return true;
            }
        }
        return false;
    }
    /**
     * Returns whether a rule of a format 1 or 2 context subtable would match exactly the given input glyphs.
     *
     * @private
     * @param {number} subTable - Subtable offset.
     * @param {boolean} chain - True for the chaining form.
     * @param {number} format - Subtable format (1 or 2).
     * @param {number} coverage - Coverage index of the first glyph.
     * @param {number[]} glyphs - Glyph identifiers.
     * @param {boolean} zeroContext - True to reject rules with backtrack or lookahead.
     * @returns {boolean} True when a rule would match.
     */
    _wouldMatchSet(subTable: number, chain: boolean, format: number, coverage: number, glyphs: number[],
                   zeroContext: boolean): boolean {
        const shaper: _OtfShaper = this._shaper;
        const classOffset: number = format === 2 ? shaper._readU16(subTable + (chain ? 6 : 4)) : 0;
        const inputDef: number = classOffset === 0 ? 0 : subTable + classOffset;
        const at: number = subTable + (format === 1 ? 4 : (chain ? 10 : 6));
        const setIndex: number = format === 1 ? coverage : shaper._classOf(inputDef, glyphs[0]);
        if (format > 2 || setIndex >= shaper._readU16(at) || shaper._readU16(at + 2 + setIndex * 2) === 0) {
            return false;
        }
        const set: number = subTable + shaper._readU16(at + 2 + setIndex * 2);
        const fits: (spec: number, glyph: number) => boolean = (spec: number, glyph: number): boolean =>
            format === 1 ? spec === glyph : shaper._classOf(inputDef, glyph) === spec;
        for (let r: number = 0; r < shaper._readU16(set); r++) {
            const rule: number[] = this._contextRule(set + shaper._readU16(set + 2 + r * 2), chain,
                                                     format === 1 ? glyphs[0] : setIndex, false);
            if (this._wouldMatchRule(rule, glyphs, zeroContext, fits)) {
                return true;
            }
        }
        return false;
    }
    /**
     * Returns whether the input of a context rule equals the given glyphs, ignoring backtrack and lookahead
     * unless `zeroContext` requires them to be empty.
     *
     * @private
     * @param {number[]} rule - Rule data from `_contextRule`.
     * @param {number[]} glyphs - Glyph identifiers.
     * @param {boolean} zeroContext - True to reject rules with backtrack or lookahead.
     * @param {Function} fits - Tests a spec against a glyph.
     * @returns {boolean} True when the rule would match.
     */
    _wouldMatchRule(rule: number[], glyphs: number[], zeroContext: boolean, fits: (spec: number, glyph: number) => boolean): boolean {
        if ((zeroContext && (rule[0] > 0 || rule[2] > 0)) || rule[1] !== glyphs.length) {
            return false;
        }
        for (let k: number = 0; k < glyphs.length; k++) {
            if (!fits(rule[5 + rule[0] + k], glyphs[<number>k])) {
                return false;
            }
        }
        return true;
    }
}
