import { CharacterFormat } from '../document/character-format';

/**
 * Kind of a note. One public {@link Footnote} class represents both kinds; this value selects the
 * reference element, the notes part, the entry element and the automatic body marker.
 *
 * - `Footnote`: `w:footnoteReference` in document.xml, `w:footnote` in footnotes.xml, `w:footnoteRef` marker.
 * - `Endnote`: `w:endnoteReference` in document.xml, `w:endnote` in endnotes.xml, `w:endnoteRef` marker.
 *
 * @public
 */
export enum FootnoteType {
    /** A footnote (`w:footnote`). */
    Footnote = 'footnote',
    /** An endnote (`w:endnote`). */
    Endnote = 'endnote'
}

/**
 * Number format of footnotes or endnotes (`w:numFmt/@w:val`, ECMA-376-1 `ST_NumberFormat`).
 *
 * The first nine members are the DocIO `FootEndNoteNumberFormat` values; the remaining members are the
 * other `ST_NumberFormat` tokens the settings model accepts. A loaded value outside this set is preserved
 * as read and never replaced by `Arabic`.
 *
 * @public
 */
export enum FootEndnoteNumberFormat {
    Arabic = 'decimal',
    UpperCaseRoman = 'upperRoman',
    LowerCaseRoman = 'lowerRoman',
    UpperCaseLetter = 'upperLetter',
    LowerCaseLetter = 'lowerLetter',
    Ordinal = 'ordinal',
    CardinalText = 'cardinalText',
    OrdinalText = 'ordinalText',
    Chicago = 'chicago',
    Hex = 'hex',
    IdeographDigital = 'ideographDigital',
    JapaneseCounting = 'japaneseCounting',
    Aiueo = 'aiueo',
    Iroha = 'iroha',
    DecimalFullWidth = 'decimalFullWidth',
    DecimalHalfWidth = 'decimalHalfWidth',
    JapaneseLegal = 'japaneseLegal',
    JapaneseDigitalTenThousand = 'japaneseDigitalTenThousand',
    DecimalEnclosedCircle = 'decimalEnclosedCircle',
    DecimalFullWidth2 = 'decimalFullWidth2',
    AiueoFullWidth = 'aiueoFullWidth',
    IrohaFullWidth = 'irohaFullWidth',
    DecimalZero = 'decimalZero',
    Bullet = 'bullet',
    Ganada = 'ganada',
    Chosung = 'chosung',
    DecimalEnclosedFullstop = 'decimalEnclosedFullstop',
    DecimalEnclosedParen = 'decimalEnclosedParen',
    DecimalEnclosedCircleChinese = 'decimalEnclosedCircleChinese',
    IdeographEnclosedCircle = 'ideographEnclosedCircle',
    IdeographTraditional = 'ideographTraditional',
    IdeographZodiac = 'ideographZodiac',
    IdeographZodiacTraditional = 'ideographZodiacTraditional',
    TaiwaneseCounting = 'taiwaneseCounting',
    IdeographLegalTraditional = 'ideographLegalTraditional',
    TaiwaneseCountingThousand = 'taiwaneseCountingThousand',
    TaiwaneseDigital = 'taiwaneseDigital',
    ChineseCounting = 'chineseCounting',
    ChineseLegalSimplified = 'chineseLegalSimplified',
    ChineseCountingThousand = 'chineseCountingThousand',
    KoreanDigital = 'koreanDigital',
    KoreanCounting = 'koreanCounting',
    KoreanLegal = 'koreanLegal',
    KoreanDigital2 = 'koreanDigital2',
    VietnameseCounting = 'vietnameseCounting',
    RussianLower = 'russianLower',
    RussianUpper = 'russianUpper',
    None = 'none',
    NumberInDash = 'numberInDash',
    Hebrew1 = 'hebrew1',
    Hebrew2 = 'hebrew2',
    ArabicAlpha = 'arabicAlpha',
    ArabicAbjad = 'arabicAbjad',
    HindiVowels = 'hindiVowels',
    HindiConsonants = 'hindiConsonants',
    HindiNumbers = 'hindiNumbers',
    HindiCounting = 'hindiCounting',
    ThaiLetters = 'thaiLetters',
    ThaiNumbers = 'thaiNumbers',
    ThaiCounting = 'thaiCounting',
    BahtText = 'bahtText',
    DollarText = 'dollarText',
    Custom = 'custom'
}

/**
 * When footnote numbering restarts (`w:footnotePr/w:numRestart/@w:val`, `ST_RestartNumber`).
 *
 * @public
 */
export enum FootnoteRestartIndex {
    /** Numbering continues through the document. */
    DoNotRestart = 'continuous',
    /** Numbering restarts in each section. */
    RestartForEachSection = 'eachSect',
    /** Numbering restarts on each page. */
    RestartForEachPage = 'eachPage'
}

/**
 * When endnote numbering restarts (`w:endnotePr/w:numRestart/@w:val`). Page restart is not offered for endnotes.
 *
 * @public
 */
export enum EndnoteRestartIndex {
    /** Numbering continues through the document. */
    DoNotRestart = 'continuous',
    /** Numbering restarts in each section. */
    RestartForEachSection = 'eachSect'
}

/**
 * Where footnotes are placed (`w:footnotePr/w:pos/@w:val`, `ST_FtnPos`).
 *
 * @public
 */
export enum FootnotePosition {
    /** At the bottom of the page. */
    PrintAtBottomOfPage = 'pageBottom',
    /** Immediately beneath the text. */
    PrintImmediatelyBeneathText = 'beneathText'
}

/**
 * Where endnotes are placed (`w:endnotePr/w:pos/@w:val`, `ST_EdnPos`).
 *
 * @public
 */
export enum EndnotePosition {
    /** At the end of the document. */
    DisplayEndOfDocument = 'docEnd',
    /** At the end of the section. */
    DisplayEndOfSection = 'sectEnd'
}

/**
 * Marker options for {@link Paragraph.appendFootnote}.
 *
 * - Omitted: automatically numbered note.
 * - Non-empty `customMarker`: custom text marker (at most ten characters, like DocIO).
 * - Non-empty `symbolCode`: symbol marker; takes precedence over `customMarker` and requires `symbolFontName`.
 *
 * `symbolCode` is the `w:sym/@w:char` value as uppercase hexadecimal text of one to four digits
 * (for example `F021`); an optional `0x` prefix is accepted and removed.
 *
 * @private
 */
export interface NoteMarkOptions {
    /** Custom text marker. Limited to ten characters. */
    readonly customMarker?: string;
    /** Symbol character code as hexadecimal text (`w:sym/@w:char`). */
    readonly symbolCode?: string;
    /** Symbol font name (`w:sym/@w:font`). Required with `symbolCode`. */
    readonly symbolFontName?: string;
    /** Formatting of the marker; copied into the note-owned `markerCharacterFormat`. */
    readonly characterFormat?: CharacterFormat;
}

/**
 * Maximum length of a custom text marker (DocIO `WFootnote.CustomMarker`).
 *
 * @private
 */
export const MAX_CUSTOM_MARKER_LENGTH: number = 10;

/**
 * Normalizes a symbol code to the canonical public form: uppercase hexadecimal, four digits.
 *
 * @param {string} raw - The raw code.
 * @returns {string} The canonical code.
 * @throws RangeError when `raw` is not one to four hexadecimal digits.
 * @private
 */
export function normalizeSymbolCode(raw: string): string {
    if (typeof raw !== 'string') {
        throw new RangeError('symbolCode must be a string');
    }
    const text: string = raw.replace(/^0[xX]/, '');
    if (!/^[0-9A-Fa-f]{1,4}$/.test(text)) {
        throw new RangeError('symbolCode must be one to four hexadecimal digits: ' + raw);
    }
    let padded: string = text.toUpperCase();
    while (padded.length < 4) {
        padded = '0' + padded;
    }
    return padded;
}
