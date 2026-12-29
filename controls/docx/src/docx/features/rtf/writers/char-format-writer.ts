/* eslint-disable security/detect-object-injection -- lookups by fixed property keys into small maps this module creates */
import { CharacterFormat, CharacterFormatSnapshot } from '../../document/character-format';
import { Color, colorFromWire, colorToHighlightWire } from '../../document/color';
import { LocaleIDs } from '../../document/locale-ids';
import { _RtfRgb, _RtfTextFormat, _ThreeState } from '../state/text-format';

/**
 * Extra inputs for {@link _copyTextFormat}.
 *
 * @private
 */
export interface _RtfCopyContext {
    /**
     * Values the run's paragraph style stores explicitly (`TextColor`, `Bold`, `Italic`), used to skip values the
     * style already has. Undefined for formats that are not runs.
     */
    styleExplicit: { [key: string]: string } | undefined;
    /** When the target is a style: receives the values that were written, for later comparison with runs. */
    record: { [key: string]: string } | undefined;
    /** Font name from the default-font lookup, used only when the state names no font. */
    defaultFontName: string | undefined;
}

/**
 * Text for a color used to compare a run's color with a style's.
 *
 * @param {_RtfRgb | undefined} color - The color.
 * @returns {string} A comparable text.
 * @private
 */
export function _colorKey(color: _RtfRgb | undefined): string {
    return color === undefined ? 'Empty' : color.red + ',' + color.green + ',' + color.blue;
}

/**
 * @param {string | null} value - The numeric parameter text, or null.
 *
 * @returns {string} The result.
 */
function channel(value: number): string {
    const n: number = Math.max(0, Math.min(255, Math.round(value)));
    return (n < 16 ? '0' : '') + n.toString(16).toUpperCase();
}

/**
 * Formats a color as six hexadecimal digits.
 *
 * @param {_RtfRgb} color - The color.
 * @returns {string} The text, for example `FF0000`.
 */
function hex(color: _RtfRgb): string {
    return channel(color.red) + channel(color.green) + channel(color.blue);
}

/**
 * Limits a number to a range.
 *
 * @param {number} value - The number.
 * @param {number} min - The smallest allowed value.
 * @param {number} max - The largest allowed value.
 * @returns {number} The limited number.
 */
function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

/**
 * The value Bold or Italic takes, or undefined when it is not written. A property that was never set is written as
 * false (the reference does this for every run); a set one is skipped only when the paragraph style stores the same value.
 *
 * @param {_ThreeState} value - The state of the property.
 * @param {string} key - The property key used to compare with the style (`Bold` or `Italic`).
 * @param {boolean} hasCharacterStyle - True when a character style is set; the style comparison is then skipped.
 * @param {_RtfCopyContext} ctx - The style comparison and recording inputs.
 * @returns {boolean | undefined} The value to write, or undefined to write nothing.
 */
function toggleValue(value: _ThreeState, key: string, hasCharacterStyle: boolean, ctx: _RtfCopyContext): boolean | undefined {
    if (value === _ThreeState.Unknown) {
        if (ctx.record !== undefined) { ctx.record[key] = 'False'; }
        return false;
    }
    const text: string = value === _ThreeState.True ? 'True' : 'False';
    const same: boolean = !hasCharacterStyle && ctx.styleExplicit !== undefined && ctx.styleExplicit[key] === text;
    if (same) {
        return undefined;
    }
    if (ctx.record !== undefined) { ctx.record[key] = text; }
    return value === _ThreeState.True;
}

/**
 * Copies a text format into a DOM character format, property by property, as the reference does.
 * Defaults are written explicitly on purpose (owner decision D-017): bold, italic, caps, strike, position, scaling,
 * the three language ids and the underline style appear on every run.
 *
 * @param {CharacterFormat} target - The character format to fill.
 * @param {_RtfTextFormat} tf - The state to copy.
 * @param {_RtfCopyContext} ctx - Style comparison, recording and default-font inputs.
 * @returns {void}
 * @private
 */
export function _copyTextFormat(target: CharacterFormat, tf: _RtfTextFormat, ctx: _RtfCopyContext): void {
    const hasCharacterStyle: boolean = tf.characterStyleId !== undefined;
    if (tf.fontSize > 0) {
        const size: number = clamp(tf.fontSize, 0.5, 1638);
        target.fontSize = size;
        target.fontSizeBidi = size;
    }
    // The color is applied at the end through the snapshot, which keeps exact RGB values.
    let textColor: string | undefined;
    const colorText: string = _colorKey(tf.fontColor);
    if (hasCharacterStyle || ctx.styleExplicit === undefined || ctx.styleExplicit.TextColor !== colorText) {
        if (ctx.record !== undefined) { ctx.record.TextColor = colorText; }
        if (tf.fontColor !== undefined) { textColor = hex(tf.fontColor); }
    }
    if (tf.fontFamily.length > 0) {
        target.fontName = tf.fontFamily;
        target.fontNameAscii = tf.fontFamily;
        target.fontNameFarEast = tf.fontFamily;
        target.fontNameNonFarEast = tf.fontFamily;
        target.fontNameBidi = tf.fontFamily;
    } else if (ctx.defaultFontName !== undefined) {
        target.fontName = ctx.defaultFontName;
    }
    if (tf.characterStyleId !== undefined) {
        target.characterStyle = tf.characterStyleId;
    }
    target.localeId = tf.localIdAscii as LocaleIDs;
    target.localeIdFarEast = tf.localIdFarEast as LocaleIDs;
    target.localeIdBidi = tf.lidBi as LocaleIDs;
    target.position = clamp(tf.position, -1584, 1584);
    target.scaling = clamp(Math.round(tf.scaling), 1, 600);
    const bold: boolean | undefined = toggleValue(tf.bold, 'Bold', hasCharacterStyle, ctx);
    if (bold !== undefined) {
        target.bold = bold;
    }
    if (tf.bidi !== _ThreeState.Unknown) {
        target.bidi = tf.bidi === _ThreeState.True;
    }
    if (tf.characterSpacing !== 0) {
        target.characterSpacing = clamp(tf.characterSpacing, -1584, 1584);
    }
    const italic: boolean | undefined = toggleValue(tf.italic, 'Italic', hasCharacterStyle, ctx);
    if (italic !== undefined) {
        target.italic = italic;
    }
    target.underlineStyle = tf.underlineStyle;
    let fill: string | undefined;
    let foreground: string | undefined;
    if (tf.backColor !== undefined) {
        fill = hex(tf.backColor);
    }
    if (tf.foreColor !== undefined) {
        foreground = hex(tf.foreColor);
    }
    if (tf.highlightColor !== undefined) {
        const named: Color | undefined = colorFromWire(hex(tf.highlightColor));
        if (named !== undefined && colorToHighlightWire(named) !== undefined) {
            target.highlightColor = named;
        } else if (fill === undefined) {
            // A color Word cannot highlight with is kept as background shading (DV-016).
            fill = hex(tf.highlightColor);
        }
    }
    if (tf.shadow) {
        target.shadow = true;
    }
    if (tf.hidden) {
        target.hidden = true;
    }
    if (tf.specVanish) {
        target.specVanish = true;
    }
    if (tf.subSuperScript !== 0) {
        target.subSuperScript = tf.subSuperScript;
    }
    target.strikethrough = tf.strike === _ThreeState.True;
    target.doubleStrikethrough = tf.doubleStrike === _ThreeState.True;
    target.emboss = tf.emboss === _ThreeState.True;
    target.engrave = tf.engrave === _ThreeState.True;
    target.allCaps = tf.allCaps === _ThreeState.True;
    target.smallCaps = tf.smallCaps === _ThreeState.True;
    if (tf.complexScript !== _ThreeState.Unknown) {
        target.complexScript = tf.complexScript === _ThreeState.True;
    }
    target.boldBidi = tf.boldBidi === _ThreeState.True;
    target.italicBidi = tf.italicBidi === _ThreeState.True;
    if (textColor !== undefined || fill !== undefined || foreground !== undefined) {
        const snapshot: CharacterFormatSnapshot = target.snapshot();
        if (textColor !== undefined) {
            snapshot.textColorValue = textColor;
            snapshot.textColorTheme = undefined;
        }
        if (fill !== undefined || foreground !== undefined) {
            snapshot.shadingValue = { fill: fill, color: foreground };
        }
        target.hydrate(snapshot);
    }
}
