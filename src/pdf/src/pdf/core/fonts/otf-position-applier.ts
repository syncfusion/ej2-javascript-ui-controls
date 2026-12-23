import { _OtfGlyphInfo, _OtfGlyphInfoList, _OtfShaper } from './complex-script';
import { _OtfLookupApplier } from './otf-lookup-applier';
/**
 * Applies OpenType GPOS lookups (types 1 to 8) in lookup index order with lookup flags and mark filtering,
 * and resolves mark and cursive attachment offsets after all lookups ran.
 *
 * @private
 */
export class _OtfPositionApplier {
    /**
     * Shaper that owns the font data and the table readers.
     *
     * @private
     */
    _shaper: _OtfShaper;
    /**
     * Lookup reader and context matcher over the GPOS table.
     *
     * @private
     */
    _lookups: _OtfLookupApplier;
    /**
     * Per glyph: offset to the glyph it is attached to (0 when not attached).
     *
     * @private
     */
    _attach: number[];
    /**
     * Per glyph: attachment type (0 none, 1 mark, 2 cursive).
     *
     * @private
     */
    _attachType: number[];
    /**
     * Initializes the applier over the GPOS table of a shaper.
     *
     * @private
     * @param {_OtfShaper} shaper - Shaper that owns the font data.
     */
    constructor(shaper: _OtfShaper) {
        this._shaper = shaper;
        this._lookups = new _OtfLookupApplier(shaper, shaper._gposOffset);
        this._lookups._perSyllable = false;
        this._lookups._skipJoiners = true;
        this._attach = [];
        this._attachType = [];
    }
    /**
     * Positions a shaped glyph list with the GPOS features of the script.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list to position in place.
     * @param {string} scriptTag - OpenType script tag.
     * @param {string[]} features - GPOS feature tags to apply.
     * @param {boolean} zeroMarks - True to zero the advance of GDEF mark glyphs before positioning.
     * @returns {void} nothing.
     */
    _position(list: _OtfGlyphInfoList, scriptTag: string, features: string[], zeroMarks: boolean): void {
        const lookups: number[][] = this._lookups._stageLookups(scriptTag, features, (): number => 1, (): boolean => true);
        list._glyphs.forEach((glyph: _OtfGlyphInfo) => {
            glyph._xAdvance = zeroMarks && this._shaper._glyphClass(glyph._index) === 3 ? -glyph._width : glyph._xAdvance;
        });
        this._attach = list._glyphs.map((): number => 0);
        this._attachType = list._glyphs.map((): number => 0);
        for (let l: number = 0; l < lookups.length; l++) {
            const info: number[] = this._lookups._lookupInfo(lookups[<number>l][0]);
            for (let i: number = 0; info !== null && i < list._glyphs.length; i++) {
                if (!this._lookups._isIgnored(list._glyphs[<number>i], info[1], info[2])) {
                    this._applyAt(list, info, i, 0);
                }
            }
        }
        for (let i: number = 0; i < list._glyphs.length; i++) {
            this._propagate(list._glyphs, i);
        }
    }
    /**
     * Tries the subtables of a GPOS lookup at one position.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list.
     * @param {number[]} info - Lookup information from `_lookupInfo`.
     * @param {number} position - Glyph position.
     * @param {number} depth - Nesting depth.
     * @returns {boolean} True when a subtable applied.
     */
    _applyAt(list: _OtfGlyphInfoList, info: number[], position: number, depth: number): boolean {
        const lookups: _OtfLookupApplier = this._lookups;
        const saved: number[] = [lookups._flag, lookups._markSet];
        lookups._flag = info[1];
        lookups._markSet = info[2];
        let applied: boolean = false;
        for (let s: number = 3; s < info.length && !applied; s++) {
            applied = this._applySubTable(list, info[0], info[<number>s], position, depth);
        }
        lookups._flag = saved[0];
        lookups._markSet = saved[1];
        return applied;
    }
    /**
     * Applies one GPOS subtable at a position.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list.
     * @param {number} type - Lookup type.
     * @param {number} subTable - Subtable offset.
     * @param {number} position - Glyph position.
     * @param {number} depth - Nesting depth.
     * @returns {boolean} True when the subtable applied.
     */
    _applySubTable(list: _OtfGlyphInfoList, type: number, subTable: number, position: number, depth: number): boolean {
        if (type === 7 || type === 8) {
            const match: number[] = this._lookups._matchContext(list, subTable, type === 8, position);
            if (match === null || depth > 8) {
                return false;
            }
            this._lookups._runRecords(list, match, depth, (lookupIndex: number, at: number): void => {
                const info: number[] = this._lookups._lookupInfo(lookupIndex);
                if (info !== null) {
                    this._applyAt(list, info, at, depth + 1);
                }
            });
            return true;
        }
        const shaper: _OtfShaper = this._shaper;
        const coverage: number = shaper._coverageIndex(subTable + shaper._readU16(subTable + 2), list._glyphs[<number>position]._index);
        if (coverage < 0) {
            return false;
        }
        switch (type) {
        case 1:
            return this._applySingle(list._glyphs[<number>position], subTable, coverage);
        case 2:
            return this._applyPair(list, subTable, coverage, position);
        case 3:
            return this._applyCursive(list, subTable, coverage, position);
        case 4:
        case 5:
        case 6:
            return this._applyMark(list, type, subTable, coverage, position);
        default:
            return false;
        }
    }
    /**
     * Applies a single adjustment (GPOS type 1, formats 1 and 2).
     *
     * @private
     * @param {_OtfGlyphInfo} glyph - Glyph to adjust.
     * @param {number} subTable - Subtable offset.
     * @param {number} coverage - Coverage index of the glyph.
     * @returns {boolean} True when applied.
     */
    _applySingle(glyph: _OtfGlyphInfo, subTable: number, coverage: number): boolean {
        const shaper: _OtfShaper = this._shaper;
        const format: number = shaper._readU16(subTable);
        const valueFormat: number = shaper._readU16(subTable + 4);
        if (format === 1) {
            shaper._applyValueRecord(glyph, valueFormat, subTable + 6);
            return true;
        }
        if (format !== 2 || coverage >= shaper._readU16(subTable + 6)) {
            return false;
        }
        shaper._applyValueRecord(glyph, valueFormat, subTable + 8 + coverage * shaper._valueSize(valueFormat));
        return true;
    }
    /**
     * Applies a pair adjustment (GPOS type 2, formats 1 and 2) to a glyph and the next glyph not ignored.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list.
     * @param {number} subTable - Subtable offset.
     * @param {number} coverage - Coverage index of the first glyph.
     * @param {number} position - Position of the first glyph.
     * @returns {boolean} True when applied.
     */
    _applyPair(list: _OtfGlyphInfoList, subTable: number, coverage: number, position: number): boolean {
        const shaper: _OtfShaper = this._shaper;
        const second: number = this._lookups._seek(list._glyphs, position, 1, null, false, 0);
        if (second < 0) {
            return false;
        }
        const format: number = shaper._readU16(subTable);
        const format1: number = shaper._readU16(subTable + 4);
        const format2: number = shaper._readU16(subTable + 6);
        const size1: number = shaper._valueSize(format1);
        const size2: number = shaper._valueSize(format2);
        let record: number = -1;
        if (format === 1 && coverage < shaper._readU16(subTable + 8)) {
            const set: number = subTable + shaper._readU16(subTable + 10 + coverage * 2);
            for (let p: number = 0; p < shaper._readU16(set) && record < 0; p++) {
                const pair: number = set + 2 + p * (2 + size1 + size2);
                record = shaper._readU16(pair) === list._glyphs[<number>second]._index ? pair + 2 : -1;
            }
        } else if (format === 2) {
            const class1: number = shaper._classOf(subTable + shaper._readU16(subTable + 8), list._glyphs[<number>position]._index);
            const class2: number = shaper._classOf(subTable + shaper._readU16(subTable + 10), list._glyphs[<number>second]._index);
            const count1: number = shaper._readU16(subTable + 12);
            const count2: number = shaper._readU16(subTable + 14);
            record = class1 < count1 && class2 < count2 ? subTable + 16 + (class1 * count2 + class2) * (size1 + size2) : -1;
        }
        if (record < 0) {
            return false;
        }
        shaper._applyValueRecord(list._glyphs[<number>position], format1, record);
        shaper._applyValueRecord(list._glyphs[<number>second], format2, record + size1);
        return true;
    }
    /**
     * Applies a cursive attachment (GPOS type 3) between the previous glyph not ignored (exit anchor) and
     * the glyph at the position (entry anchor), for a left-to-right run.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list.
     * @param {number} subTable - Subtable offset.
     * @param {number} coverage - Coverage index of the glyph.
     * @param {number} position - Glyph position.
     * @returns {boolean} True when applied.
     */
    _applyCursive(list: _OtfGlyphInfoList, subTable: number, coverage: number, position: number): boolean {
        const shaper: _OtfShaper = this._shaper;
        const entryOffset: number = shaper._readU16(subTable + 6 + coverage * 4);
        const previous: number = this._lookups._seek(list._glyphs, position, -1, null, false, 0);
        if (entryOffset === 0 || previous < 0) {
            return false;
        }
        const previousCoverage: number = shaper._coverageIndex(subTable + shaper._readU16(subTable + 2),
                                                               list._glyphs[<number>previous]._index);
        const exitOffset: number = previousCoverage < 0 ? 0 : shaper._readU16(subTable + 6 + previousCoverage * 4 + 2);
        if (exitOffset === 0) {
            return false;
        }
        const before: _OtfGlyphInfo = list._glyphs[<number>previous];
        const current: _OtfGlyphInfo = list._glyphs[<number>position];
        const exitY: number = shaper._readS16(subTable + exitOffset + 4);
        const entryX: number = shaper._readS16(subTable + entryOffset + 2);
        const entryY: number = shaper._readS16(subTable + entryOffset + 4);
        before._xAdvance = shaper._readS16(subTable + exitOffset + 2) + before._leadingX - before._width;
        const shift: number = entryX + current._leadingX;
        current._xAdvance -= shift;
        current._leadingX -= shift;
        const rightToLeft: boolean = (this._lookups._flag & 0x1) !== 0;
        const child: number = rightToLeft ? previous : position;
        this._attach[<number>child] = (rightToLeft ? position : previous) - child;
        this._attachType[<number>child] = 2;
        list._glyphs[<number>child]._leadingY = rightToLeft ? entryY - exitY : exitY - entryY;
        return true;
    }
    /**
     * Applies a mark-to-base (type 4), mark-to-ligature (type 5, last component) or mark-to-mark (type 6)
     * attachment. The offset is relative to the attached glyph and is resolved after all lookups ran.
     *
     * @private
     * @param {_OtfGlyphInfoList} list - Glyph list.
     * @param {number} type - Lookup type.
     * @param {number} subTable - Subtable offset.
     * @param {number} markIndex - Coverage index of the mark.
     * @param {number} position - Position of the mark.
     * @returns {boolean} True when applied.
     */
    _applyMark(list: _OtfGlyphInfoList, type: number, subTable: number, markIndex: number, position: number): boolean {
        const shaper: _OtfShaper = this._shaper;
        const lookups: _OtfLookupApplier = this._lookups;
        const saved: number = lookups._flag;
        lookups._flag = type === 6 ? saved & ~0xE : 0x8;
        const base: number = lookups._seek(list._glyphs, position, -1, null, false, 0);
        lookups._flag = saved;
        if (base < 0 || (type === 6 && shaper._glyphClass(list._glyphs[<number>base]._index) !== 3)) {
            return false;
        }
        const baseIndex: number = shaper._coverageIndex(subTable + shaper._readU16(subTable + 4), list._glyphs[<number>base]._index);
        const classCount: number = shaper._readU16(subTable + 6);
        const markArray: number = subTable + shaper._readU16(subTable + 8);
        const baseArray: number = subTable + shaper._readU16(subTable + 10);
        if (baseIndex < 0 || markIndex >= shaper._readU16(markArray)) {
            return false;
        }
        const markClass: number = shaper._readU16(markArray + 2 + markIndex * 4);
        const markAnchor: number = shaper._readU16(markArray + 2 + markIndex * 4 + 2);
        let anchorBase: number = baseArray;
        let record: number = baseArray + 2 + baseIndex * classCount * 2;
        if (type === 5) {
            anchorBase = baseArray + shaper._readU16(baseArray + 2 + baseIndex * 2);
            record = anchorBase + 2 + (shaper._readU16(anchorBase) - 1) * classCount * 2;
        }
        const baseAnchor: number = record < anchorBase + 2 || markClass >= classCount ? 0 : shaper._readU16(record + markClass * 2);
        if (markAnchor === 0 || baseAnchor === 0) {
            return false;
        }
        const glyph: _OtfGlyphInfo = list._glyphs[<number>position];
        glyph._leadingX = shaper._readS16(anchorBase + baseAnchor + 2) - shaper._readS16(markArray + markAnchor + 2);
        glyph._leadingY = shaper._readS16(anchorBase + baseAnchor + 4) - shaper._readS16(markArray + markAnchor + 4);
        this._attach[<number>position] = base - position;
        this._attachType[<number>position] = 1;
        return true;
    }
    /**
     * Adds the offset of the glyph a glyph is attached to (resolved first) and, for marks, removes
     * the advances between them.
     *
     * @private
     * @param {_OtfGlyphInfo[]} glyphs - Glyph array.
     * @param {number} i - Glyph position.
     * @returns {void} nothing.
     */
    _propagate(glyphs: _OtfGlyphInfo[], i: number): void {
        const chain: number = this._attach[<number>i];
        if (chain === 0) {
            return;
        }
        const j: number = i + chain;
        this._attach[<number>i] = 0;
        if (j < 0 || j >= glyphs.length) {
            return;
        }
        this._propagate(glyphs, j);
        glyphs[<number>i]._leadingY += glyphs[<number>j]._leadingY;
        if (this._attachType[<number>i] !== 1) {
            return;
        }
        glyphs[<number>i]._leadingX += glyphs[<number>j]._leadingX;
        for (let k: number = Math.min(i, j); k < Math.max(i, j); k++) {
            glyphs[<number>i]._leadingX += (j < i ? -1 : 1) * (glyphs[<number>k]._width + glyphs[<number>k]._xAdvance);
        }
    }
}
