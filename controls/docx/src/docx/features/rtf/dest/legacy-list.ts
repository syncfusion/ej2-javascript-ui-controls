/* eslint-disable security/detect-object-injection -- lookups by control-word key and definition key into small fixed objects */
import { UnderlineStyle } from '../../document/underline-style';
import { FollowCharacterType, ListNumberAlignment, ListPatternType, ListType } from '../../numbering/list-style';
import { _RtfTextFormat, _ThreeState } from '../state/text-format';
import { _bulletOf, _newListLevel, _RtfListLevel } from './list-table';

/**
 * An old-style (Word 6) paragraph numbering definition, from `{\*\pn ...}` in a paragraph.
 *
 * @private
 */
export interface _RtfPnDef {
    /** `bullet` (`\pnlvlblt`), `number` (`\pnlvlbody`) or `cont` (`\pnlvlcont`: part of the list, without a number). */
    kind: 'bullet' | 'number' | 'cont' | undefined;
    /** 0-8. `\pnlvlN` is 1-based (owner decision, DV-032). */
    level: number;
    pattern: ListPatternType;
    startAt: number;
    prefix: string;
    suffix: string;
    bullet: string | undefined;
    /** Points. */
    indent: number | undefined;
    hang: boolean;
    /** Points; the tab stop after the number. */
    space: number | undefined;
    alignment: ListNumberAlignment;
    fontName: string | undefined;
    fontSize: number | undefined;
    bold: boolean | undefined;
    italic: boolean | undefined;
    caps: boolean | undefined;
    underline: UnderlineStyle | undefined;
    /** `RRGGBB`. */
    color: { red: number; green: number; blue: number } | undefined;
}

/**
 * What the words need to look up.
 *
 * @private
 */
export interface _RtfPnHost {
    fontName(index: number): string | undefined;
    color(index: number): { red: number; green: number; blue: number } | undefined;
}

/**
 * Implementation helper.
 *
 * @returns {_RtfPnDef} The result.
 */
function newDef(): _RtfPnDef {
    return {
        kind: undefined, level: 0, pattern: ListPatternType.Arabic, startAt: 1, prefix: '', suffix: '', bullet: undefined,
        indent: undefined, hang: false, space: undefined, alignment: ListNumberAlignment.Left, fontName: undefined,
        fontSize: undefined, bold: undefined, italic: undefined, caps: undefined, underline: undefined, color: undefined
    };
}

const UNDERLINES: { [word: string]: UnderlineStyle } = {
    pnul: UnderlineStyle.Single, pnuld: UnderlineStyle.Dotted, pnuldash: UnderlineStyle.Dash, pnulwave: UnderlineStyle.Wavy,
    pnuldb: UnderlineStyle.Double, pnulth: UnderlineStyle.Thick, pnulnone: UnderlineStyle.None
};

const PATTERNS: { [word: string]: ListPatternType } = {
    pndec: ListPatternType.Arabic, pnlcrm: ListPatternType.RomanLow, pnucrm: ListPatternType.Roman,
    pnucltr: ListPatternType.Letter, pnlcltr: ListPatternType.LetterLow, pnord: ListPatternType.Ordinal,
    pnordt: ListPatternType.OrdinalText, pncard: ListPatternType.CardinalText
};

/**
 * Implementation helper.
 *
 * @param {string | null} value - The value.
 * @returns {boolean} The result.
 */
function isOn(value: string | null): boolean {
    return value === null || Number(value) !== 0;
}

/**
 * Old-style paragraph numbering. The definition of a paragraph is collected from its `\pn` words; consecutive numbered
 * paragraphs with the same definition share one list style so the numbering continues, and anything else starts a new one.
 * Behavior follows Word where the owner chose that (D-034); see `docs/rtf/decisions.md`.
 *
 * @private
 */
export class _RtfLegacyLists {
    /** The definition of the paragraph being read. */
    def: _RtfPnDef = newDef();
    /** The key of the numbered list the previous paragraph belonged to, so that the next one can continue it. */
    chainKey: string | undefined = undefined;
    /** The list style created for each bullet definition. */
    readonly bulletStyles: { [key: string]: string } = Object.create(null);
    /** The list style of the numbered list that `chainKey` names. */
    chainStyle: string | undefined = undefined;

    /**
     * Forgets the definition of the paragraph (at `\par` and `\pard`).
     *
     * @returns {void}
     */
    reset(): void {
        this.def = newDef();
    }

    /**
     * Applies an old-style numbering word.
     *
     * @param {string} key - The control word without its parameter.
     * @param {string | null} value - The parameter, or null.
     * @param {_RtfPnHost} host - Font and color lookups.
     * @returns {boolean} True when the word is a numbering word.
     */
    word(key: string, value: string | null, host: _RtfPnHost): boolean {
        const def: _RtfPnDef = this.def;
        const n: number = value === null ? 0 : Number(value);
        if (Object.prototype.hasOwnProperty.call(PATTERNS, key)) {
            def.pattern = PATTERNS[key];
            return true;
        }
        if (Object.prototype.hasOwnProperty.call(UNDERLINES, key)) {
            def.underline = isOn(value) ? UNDERLINES[key] : UnderlineStyle.None;
            return true;
        }
        if (key.indexOf('pntxta') === 0 && key.length > 6) {
            // The text can be glued to the word, for example \pntxta.
            def.suffix = key.substring(6);
            return true;
        }
        if (key.indexOf('pntxtb') === 0 && key.length > 6) {
            def.prefix = key.substring(6);
            return true;
        }
        switch (key) {
        case 'pn': return true;
        case 'pnlvlblt': def.kind = 'bullet'; def.pattern = ListPatternType.Bullet; return true;
        case 'pnlvlbody': def.kind = 'number'; return true;
        case 'pnlvlcont': def.kind = 'cont'; return true;
        case 'pnlvl': def.level = Math.max(0, Math.min(8, n - 1)); return true;
        case 'pnstart': def.startAt = n; return true;
        case 'pnindent': def.indent = n / 20; return true;
        case 'pnhang': def.hang = true; return true;
        case 'pnsp': def.space = n / 20; return true;
        case 'pnqc': def.alignment = ListNumberAlignment.Center; return true;
        case 'pnql': def.alignment = ListNumberAlignment.Left; return true;
        case 'pnqr': def.alignment = ListNumberAlignment.Right; return true;
        case 'pnf': def.fontName = host.fontName(n); return true;
        case 'pnfs': def.fontSize = n / 2; return true;
        case 'pncf': def.color = host.color(n); return true;
        case 'pnb': def.bold = isOn(value); return true;
        case 'pni': def.italic = isOn(value); return true;
        case 'pncaps': def.caps = isOn(value); return true;
        default: return false;
        }
    }

    /**
     * Text of `\pntxta` (after the number) or `\pntxtb` (before it).
     *
     * @param {string} key - The control word that opened the destination.
     * @param {string} text - The text.
     * @returns {void}
     */
    text(key: string, text: string): void {
        if (key === 'pntxta') {
            this.def.suffix += text;
        } else if (key === 'pntxtb') {
            this.def.prefix += text;
        }
    }

    /**
     * An escaped character right after `\pntxtb` is the bullet.
     *
     * @param {string} raw - The raw control token, such as `'b7`.
     * @returns {void}
     */
    bulletEscape(raw: string): void {
        const bullet: string = _bulletOf(raw.length >= 3 ? raw.substring(0, 3) : raw);
        if (bullet.length > 0) {
            this.def.bullet = bullet;
        }
    }

    /**
     * A key that tells whether two definitions describe the same list.
     *
     * @returns {string} The key.
     */
    key(): string {
        const d: _RtfPnDef = this.def;
        return [d.kind, d.level, d.pattern, d.startAt, d.prefix, d.suffix, d.bullet, d.indent, d.hang, d.space, d.alignment,
            d.fontName, d.fontSize, d.bold, d.italic, d.caps, d.underline, d.color === undefined ? '' : d.color.red + ',' + d.color.green + ',' + d.color.blue].join('|');
    }

    /**
     * Builds the list levels of a definition: levels before the defined one keep the specification defaults.
     *
     * @returns {_RtfListLevel[]} The levels up to and including the defined one.
     */
    levels(): _RtfListLevel[] {
        const d: _RtfPnDef = this.def;
        const levels: _RtfListLevel[] = [];
        for (let i: number = 0; i < d.level; i++) {
            levels.push(_newListLevel());
        }
        const level: _RtfListLevel = _newListLevel();
        level.pattern = d.pattern;
        level.startAt = d.startAt;
        level.alignment = d.alignment;
        level.follow = FollowCharacterType.Tab;
        level.prefix = d.prefix;
        level.suffix = d.suffix;
        level.legacy = true;
        if (d.kind === 'bullet') {
            level.bullet = d.bullet === undefined ? '•' : d.bullet;
        }
        if (d.indent !== undefined) {
            level.leftIndent = d.indent;
            // With \pnhang the number hangs to the left of the text.
            level.firstLineIndent = d.hang ? -d.indent : 0;
        }
        if (d.space !== undefined) {
            level.tabs.push(d.space);
        }
        const format: _RtfTextFormat = new _RtfTextFormat();
        if (d.fontName !== undefined) { format.fontFamily = d.fontName; }
        if (d.fontSize !== undefined) { format.fontSize = d.fontSize; }
        if (d.bold !== undefined) { format.bold = d.bold ? _ThreeState.True : _ThreeState.False; }
        if (d.italic !== undefined) { format.italic = d.italic ? _ThreeState.True : _ThreeState.False; }
        if (d.caps !== undefined) { format.allCaps = d.caps ? _ThreeState.True : _ThreeState.False; }
        if (d.underline !== undefined) { format.underlineStyle = d.underline; }
        if (d.color !== undefined) { format.fontColor = d.color; }
        level.format = format;
        levels.push(level);
        return levels;
    }

    /**
     * The list type of the definition.
     *
     * @returns {ListType} Bulleted or numbered.
     */
    listType(): ListType {
        return this.def.kind === 'bullet' ? ListType.Bulleted : ListType.Numbered;
    }
}
