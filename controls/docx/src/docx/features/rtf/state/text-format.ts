import { SubSuperScript } from '../../document/sub-super-script';
import { UnderlineStyle } from '../../document/underline-style';

/**
 * The reference's tri-state: a property that was never set differs from one set to false.
 *
 * @private
 */
export enum _ThreeState {
    False = 0,
    True = 1,
    Unknown = 2
}

/**
 * An RGB color. An unset color (the reference's "empty") is `undefined`.
 *
 * @private
 */
export interface _RtfRgb {
    readonly red: number;
    readonly green: number;
    readonly blue: number;
}

/**
 * Character state that is saved on `{` and restored on `}`. Defaults are the reference's, including the quirks:
 * `boldBidi` and `italicBidi` start as False (not Unknown), and the locale ids start at en-US, zh-TW and ar-SA.
 * See `docs/rtf/docio-analysis.md` and `docs/rtf/decisions.md` (slice 4).
 *
 * @private
 */
export class _RtfTextFormat {
    /** Font size in points. 0 means not set. */
    fontSize: number = 0;
    bold: _ThreeState = _ThreeState.Unknown;
    italic: _ThreeState = _ThreeState.Unknown;
    /** Dead in the reference's output; the real underline is {@link underlineStyle}. */
    underline: _ThreeState = _ThreeState.False;
    strike: _ThreeState = _ThreeState.False;
    doubleStrike: _ThreeState = _ThreeState.False;
    emboss: _ThreeState = _ThreeState.False;
    engrave: _ThreeState = _ThreeState.False;
    allCaps: _ThreeState = _ThreeState.False;
    smallCaps: _ThreeState = _ThreeState.False;
    /** Unknown is neutral, True after `\rtlch`, False after `\ltrch`. */
    bidi: _ThreeState = _ThreeState.Unknown;
    complexScript: _ThreeState = _ThreeState.Unknown;
    boldBidi: _ThreeState = _ThreeState.False;
    italicBidi: _ThreeState = _ThreeState.False;
    underlineStyle: UnderlineStyle = UnderlineStyle.None;
    subSuperScript: SubSuperScript = SubSuperScript.None;
    shadow: boolean = false;
    hidden: boolean = false;
    specVanish: boolean = false;
    fontColor: _RtfRgb | undefined = undefined;
    backColor: _RtfRgb | undefined = undefined;
    foreColor: _RtfRgb | undefined = undefined;
    highlightColor: _RtfRgb | undefined = undefined;
    /** Name of the selected font, trimmed. Empty when none was selected in this scope. */
    fontFamily: string = '';
    /** Id of the character style selected with `\csN`, or undefined. */
    characterStyleId: string | undefined = undefined;
    /** Raised or lowered position in points. */
    position: number = 0;
    /** Character scale in percent. */
    scaling: number = 100;
    /** Character spacing in points. */
    characterSpacing: number = 0;
    localIdAscii: number = 1033;
    localIdFarEast: number = 1028;
    lidBi: number = 1025;
    /** `\lbr`: 0 none, 1 left, 2 right, 3 all. */
    breakClear: number = 0;
    bidirectional: boolean = false;
    hasRtl: boolean = false;
    /**
     * Track changes (revisions). They are scoped by groups like the rest of the state, and `\plain` keeps them
     * (decision D-054). The author is an index into the revision table; the date is the packed DTTM value.
     */
    revInserted: boolean = false;
    revInsAuthor: number = 0;
    revInsDttm: number = 0;
    revDeleted: boolean = false;
    revDelAuthor: number = 0;
    revDelDttm: number = 0;
    /** Set by `\mvf` and `\mvt` (which also set the delete or the insert state). */
    moveFrom: boolean = false;
    moveTo: boolean = false;
    mvAuthor: number = 0;
    mvDttm: number = 0;
    /** `\crauthN` and `\crdateN`: the character formatting was changed; the old formatting is {@link oldFormat}. */
    hasFormatChange: boolean = false;
    crAuthor: number = 0;
    crDttm: number = 0;
    oldFormat: _RtfTextFormat | undefined = undefined;

    /**
     * Tells whether the state marks content as inserted or deleted.
     *
     * @returns {boolean} True when it does.
     */
    hasContentRevision(): boolean {
        return this.revInserted || this.revDeleted;
    }

    /**
     * Copies the track change state of another state (used by `\plain`, which does not remove tracked changes).
     *
     * @param {_RtfTextFormat} other - The state to take it from.
     * @returns {void}
     */
    copyRevisionsFrom(other: _RtfTextFormat): void {
        this.revInserted = other.revInserted;
        this.revInsAuthor = other.revInsAuthor;
        this.revInsDttm = other.revInsDttm;
        this.revDeleted = other.revDeleted;
        this.revDelAuthor = other.revDelAuthor;
        this.revDelDttm = other.revDelDttm;
        this.moveFrom = other.moveFrom;
        this.moveTo = other.moveTo;
        this.mvAuthor = other.mvAuthor;
        this.mvDttm = other.mvDttm;
        this.hasFormatChange = other.hasFormatChange;
        this.crAuthor = other.crAuthor;
        this.crDttm = other.crDttm;
        this.oldFormat = other.oldFormat;
    }

    /**
     * Removes every track change from the state.
     *
     * @returns {void}
     */
    clearRevisions(): void {
        this.copyRevisionsFrom(new _RtfTextFormat());
    }

    /**
     * Tells whether the state still has every default. A few properties are not compared (hidden, complex script,
     * the bidi bold and italic flags, direction flags and line break), as in the reference.
     *
     * @returns {boolean} True when the state is the default.
     */
    isDefault(): boolean {
        const d: _RtfTextFormat = new _RtfTextFormat();
        return this.allCaps === d.allCaps && this.backColor === undefined && this.bidi === d.bidi && this.bold === d.bold
            && this.characterSpacing === d.characterSpacing && this.characterStyleId === undefined
            && this.doubleStrike === d.doubleStrike && this.emboss === d.emboss && this.engrave === d.engrave
            && this.fontColor === undefined && this.fontFamily === d.fontFamily && this.fontSize === d.fontSize
            && this.foreColor === undefined && this.highlightColor === undefined && this.italic === d.italic
            && this.lidBi === d.lidBi && this.localIdAscii === d.localIdAscii && this.localIdFarEast === d.localIdFarEast
            && this.subSuperScript === d.subSuperScript && this.underlineStyle === d.underlineStyle
            && this.position === d.position && this.scaling === d.scaling && this.shadow === d.shadow
            && this.smallCaps === d.smallCaps && this.specVanish === d.specVanish && this.strike === d.strike
            && this.underline === d.underline;
    }

    /**
     * Copies the state for a nested group.
     *
     * @returns {_RtfTextFormat} The copy.
     */
    clone(): _RtfTextFormat {
        const copy: _RtfTextFormat = new _RtfTextFormat();
        copy.fontSize = this.fontSize;
        copy.bold = this.bold;
        copy.italic = this.italic;
        copy.underline = this.underline;
        copy.strike = this.strike;
        copy.doubleStrike = this.doubleStrike;
        copy.emboss = this.emboss;
        copy.engrave = this.engrave;
        copy.allCaps = this.allCaps;
        copy.smallCaps = this.smallCaps;
        copy.bidi = this.bidi;
        copy.complexScript = this.complexScript;
        copy.boldBidi = this.boldBidi;
        copy.italicBidi = this.italicBidi;
        copy.underlineStyle = this.underlineStyle;
        copy.subSuperScript = this.subSuperScript;
        copy.shadow = this.shadow;
        copy.hidden = this.hidden;
        copy.specVanish = this.specVanish;
        copy.fontColor = this.fontColor;
        copy.backColor = this.backColor;
        copy.foreColor = this.foreColor;
        copy.highlightColor = this.highlightColor;
        copy.fontFamily = this.fontFamily;
        copy.characterStyleId = this.characterStyleId;
        copy.position = this.position;
        copy.scaling = this.scaling;
        copy.characterSpacing = this.characterSpacing;
        copy.localIdAscii = this.localIdAscii;
        copy.localIdFarEast = this.localIdFarEast;
        copy.lidBi = this.lidBi;
        copy.breakClear = this.breakClear;
        copy.bidirectional = this.bidirectional;
        copy.hasRtl = this.hasRtl;
        copy.copyRevisionsFrom(this);
        return copy;
    }
}
