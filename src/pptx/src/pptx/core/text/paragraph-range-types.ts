/**
 * Public value types for paragraph operations (task 9.1).
 *
 * @remarks Citations: `dml-main.xsd` `CT_TextParagraphProperties` (`@algn`, `@lvl`, `@marL`, `@indent`),
 * `EG_TextBullet` (`buNone`, `buChar`, `buAutoNum`), `ST_TextAutonumberScheme`, `@startAt` (`ST_TextBulletStartAtNum`).
 */
import { HorizontalAlignmentTypeValue } from './paragraph-format-types';
import { NumberedListStyleValue } from './list-format';

/** Marker meaning the selected paragraphs do not share one value. @public */
export type ParagraphFormatMixed = 'mixed';

/**
 * A bullet choice for one or more paragraphs.
 *
 * @remarks `character` writes `a:buChar` (with an optional `a:buFont` typeface); `numbered` writes `a:buAutoNum` with the
 * scheme and optional start number; `none` writes `a:buNone`, which switches an inherited bullet off. `picture`
 * (`a:buBlip`) is read-only here: assigning it throws.
 *
 * @public
 */
export type ParagraphBullet =
    { readonly kind: 'none' } |
    { readonly kind: 'character'; readonly character: string; readonly fontName?: string } |
    { readonly kind: 'numbered'; readonly style: NumberedListStyleValue; readonly startAt?: number } |
    { readonly kind: 'picture' };

/**
 * Direct paragraph state over a paragraph range, per property: the common value, `undefined` when no selected
 * paragraph authors one, or `'mixed'` when they differ.
 *
 * @public
 */
export interface ParagraphRangeState {
    readonly horizontalAlignment: HorizontalAlignmentTypeValue | undefined | ParagraphFormatMixed;
    /** Direct `lvl`. */
    readonly indentLevel: number | undefined | ParagraphFormatMixed;
    /** Direct `marL` in points. */
    readonly leftIndent: number | undefined | ParagraphFormatMixed;
    /** Direct `indent` in points (negative is hanging). */
    readonly firstLineIndent: number | undefined | ParagraphFormatMixed;
    /** Direct bullet. */
    readonly bullet: ParagraphBullet | undefined | ParagraphFormatMixed;
}

/** Effective bullet after inheritance. @public */
export interface ResolvedBullet {
    /** `none` when no bullet applies. */
    readonly kind: 'none' | 'character' | 'numbered' | 'picture';
    /** Bullet character for `character`. */
    readonly character?: string;
    /** Number scheme for `numbered`. */
    readonly style?: string;
    /** Start number for `numbered` (1 when not authored). */
    readonly startAt?: number;
    /** Explicit bullet typeface, when one is authored; otherwise the bullet follows the text. */
    readonly fontName?: string;
}

/**
 * Effective paragraph formatting after inheritance from the shape list style, layout, master and presentation defaults.
 * View only; never written back.
 *
 * @public
 */
export interface ResolvedParagraphFormat {
    /** `l` when nothing sets it. */
    readonly horizontalAlignment: string;
    /** Effective `lvl` (0 to 8). */
    readonly indentLevel: number;
    /** Effective left margin in points. */
    readonly leftIndent: number;
    /** Effective first-line indent in points (negative is hanging). */
    readonly firstLineIndent: number;
    /** Whether a character, numbered or picture bullet shows. */
    readonly isBulleted: boolean;
    readonly bullet: ResolvedBullet;
}
