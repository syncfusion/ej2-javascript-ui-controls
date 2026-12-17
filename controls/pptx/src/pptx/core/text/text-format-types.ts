/**
 * Public value types for character formatting on text ranges (task 8.1).
 *
 * @remarks
 * Direct values are what is authored on `a:rPr` / `a:endParaRPr`; effective values are resolved through the
 * placeholder, master and theme chain. A theme colour is always a reference (`schemeClr`), never an RGB value.
 * Citations: `dml-main.xsd` `CT_TextCharacterProperties` (`@b`, `@i`, `@u`, `@strike`, `@sz`, `EG_FillProperties`,
 * `latin`), `CT_SchemeColor` with `lumMod` / `lumOff` (`EG_ColorTransform`).
 */
import { TextStrikeTypeValue } from './font-types';
import { TextUnderlineTypeValue } from './font-types';

/** Marker meaning the selected runs do not share one value. @public */
export type TextFormatMixed = 'mixed';

/** The marker value itself, for comparisons in editor code. @public */
export const TEXT_FORMAT_MIXED: TextFormatMixed = 'mixed';

/**
 * A formatting property read across a range: the one common value, `undefined` when no selected run has a direct
 * value (everything is inherited), or {@link TEXT_FORMAT_MIXED} when the runs differ (including "some direct, some inherited").
 *
 * @public
 */
export type TextFormatValue<T> = T | undefined | TextFormatMixed;

/**
 * An authored text colour. Theme colours stay references to the theme.
 *
 * @remarks `rgb` is `#RRGGBB` (the leading `#` is optional on input, always present on output). For `theme`, `theme`
 * is an `ST_SchemeColorVal` token (`accent1`, `tx1`, `bg1`, `dk2`, ...). `lumMod` and `lumOff` are percentages
 * (`lumMod: 60, lumOff: 40` is "Lighter 40%"), written as thousandths of a percent.
 *
 * @public
 */
export type TextColorSetting =
    { readonly kind: 'rgb'; readonly rgb: string } |
    { readonly kind: 'theme'; readonly theme: string; readonly lumMod?: number; readonly lumOff?: number };

/**
 * Direct glyph paint that is not a plain solid colour or a theme reference with only luminance transforms
 * (no fill, gradient, picture, pattern, group fill, or colour kinds the ribbon does not model).
 *
 * @public
 */
export interface TextColorOther {
    readonly kind: 'other';
    /** Short description such as `noFill`, `gradFill` or `solidFill:sysClr`. */
    readonly description: string;
}

/** A direct colour as read back. @public */
export type TextColorState = TextColorSetting | TextColorOther;

/**
 * Explicit character formatting to write. A property that is **absent** from the object is left alone; a property that
 * is present with `undefined` (or `null`) is cleared back to inherited.
 *
 * @public
 */
export interface TextFormattingOptions {
    /** Bold (`@b`). */
    readonly bold?: boolean | undefined;
    /** Italic (`@i`). */
    readonly italic?: boolean | undefined;
    /** Underline style (`@u`); use a `TextUnderlineType` token. */
    readonly underline?: TextUnderlineTypeValue | undefined;
    /** Strikethrough (`@strike`); use a `TextStrikeType` token. */
    readonly strikeType?: TextStrikeTypeValue | undefined;
    /** Font size in points (1 to 4000). */
    readonly fontSize?: number | undefined;
    /** Latin typeface (`a:latin/@typeface`), including theme font tokens such as `+mn-lt`. */
    readonly fontName?: string | undefined;
    /** Solid text colour, as an RGB value or a theme reference. */
    readonly color?: TextColorSetting | undefined;
}

/**
 * Direct (authored) formatting across a range, per property; see {@link TextFormatValue}.
 *
 * @public
 */
export interface TextFormattingState {
    readonly bold: TextFormatValue<boolean>;
    readonly italic: TextFormatValue<boolean>;
    readonly underline: TextFormatValue<TextUnderlineTypeValue>;
    readonly strikeType: TextFormatValue<TextStrikeTypeValue>;
    readonly fontSize: TextFormatValue<number>;
    readonly fontName: TextFormatValue<string>;
    readonly color: TextFormatValue<TextColorState>;
}

/**
 * A resolved text colour: the authored reference after inheritance, and its RGB view.
 *
 * @remarks `rgb` is a view for display only and must never be written back.
 * @public
 */
export interface TextEffectiveColor {
    /** Colour as authored on the tier that supplied it (theme references stay references). */
    readonly reference: TextColorState;
    /** Resolved `#RRGGBB` through colour map, theme and transforms. */
    readonly rgb: string;
}

/**
 * Effective (inherited) formatting across a range: the value the runs actually render with. Each property is the
 * common value or {@link TEXT_FORMAT_MIXED}. Never `undefined`: defaults are applied last.
 *
 * @public
 */
export interface TextEffectiveFormattingState {
    readonly bold: boolean | TextFormatMixed;
    readonly italic: boolean | TextFormatMixed;
    /** `none` when the text is not underlined. */
    readonly underline: TextUnderlineTypeValue | TextFormatMixed;
    /** `noStrike` when the text is not struck through. */
    readonly strikeType: TextStrikeTypeValue | TextFormatMixed;
    /** Size in points. */
    readonly fontSize: number | TextFormatMixed;
    /** Latin family with theme font tokens resolved to the family name. */
    readonly fontName: string | TextFormatMixed;
    readonly color: TextEffectiveColor | TextFormatMixed;
}
