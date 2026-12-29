/**
 * CSS length normalization.
 *
 * The toolbar presets and the headless `textStyle` mark store font sizes
 * verbatim, so absolute print units (`pt`, `pc`, `in`, `cm`, `mm`) coming from
 * Office documents are converted to `px`. Relative units are preserved because
 * converting them would change the rendered size.
 */

/** Conversion factors from absolute CSS units to pixels (CSS 96 dpi reference). */
const PX_PER_UNIT: { [unit: string]: number } = {
    pt: 96 / 72,
    pc: 16,
    in: 96,
    cm: 96 / 2.54,
    mm: 96 / 25.4,
    q: 96 / 101.6,
    px: 1
};

/**
 * Rounds to two decimals and trims trailing zeros.
 *
 * @param {number} value - Number to format.
 * @returns {string} Formatted number.
 * @hidden
 */
export function formatNumber(value: number): string {
    const rounded: number = Math.round(value * 100) / 100;
    return String(rounded);
}

/**
 * Converts one CSS length token to pixels when it uses an absolute unit.
 *
 * @param {string} token - Length such as `11.0pt`.
 * @returns {string} Converted token (`14.67px`) or the original token when it is not an absolute length.
 * @hidden
 */
export function toPixels(token: string): string {
    const match: RegExpMatchArray | null = /^(-?\d*\.?\d+)(pt|pc|in|cm|mm|q|px)$/i.exec(token.trim());
    if (!match) {
        return token;
    }
    const factor: number = PX_PER_UNIT[match[2].toLowerCase()];
    return formatNumber(parseFloat(match[1]) * factor) + 'px';
}

/**
 * Normalizes every absolute length inside a CSS value (`1pt solid red` -> `1.33px solid red`).
 *
 * @param {string} value - CSS value.
 * @returns {string} Value with absolute lengths converted to pixels.
 * @hidden
 */
export function normalizeLengths(value: string): string {
    if (!value || !/\d(pt|pc|in|cm|mm|q)\b|\.\d+px\b/i.test(value)) {
        return value;
    }
    return value.replace(/(-?\d*\.?\d+)(pt|pc|in|cm|mm|q|px)\b/gi, (whole: string): string => toPixels(whole));
}

/**
 * Parses a CSS length to pixels. Returns `null` for relative or invalid lengths.
 *
 * @param {string | number | null | undefined} value - Length or number.
 * @returns {number | null} Pixels.
 * @hidden
 */
export function lengthToPixels(value: string | number | null | undefined): number | null {
    if (typeof value === 'number') {
        return isFinite(value) ? value : null;
    }
    if (typeof value !== 'string' || !value.trim()) {
        return null;
    }
    const trimmed: string = value.trim();
    if (/^-?\d*\.?\d+$/.test(trimmed)) {
        return parseFloat(trimmed);
    }
    const converted: string = toPixels(trimmed);
    const match: RegExpMatchArray | null = /^(-?\d*\.?\d+)px$/i.exec(converted);
    return match ? parseFloat(match[1]) : null;
}

/**
 * Classic HTML `<font size>` ramp (1-7) in pixels.
 *
 * @hidden
 */
export const FONT_SIZE_RAMP: number[] = [10, 13, 16, 18, 24, 32, 48];

/**
 * Maps a legacy `<font size>` attribute to a pixel size.
 *
 * @param {string} size - Attribute value, `1`-`7` or a relative `+1`/`-1`.
 * @returns {string} Pixel size such as `16px`, or an empty string when out of range.
 * @hidden
 */
export function fontSizeAttrToPx(size: string): string {
    const trimmed: string = (size || '').trim();
    let level: number = parseInt(trimmed, 10);
    if (isNaN(level)) {
        return '';
    }
    if (trimmed.charAt(0) === '+' || trimmed.charAt(0) === '-') {
        level = 3 + level;
    }
    if (level < 1 || level > 7) {
        return '';
    }
    return FONT_SIZE_RAMP[level - 1] + 'px';
}
