/**
 * Deterministic text measurement for default text watermark sizing.
 *
 * Syncfusion DocIO (Windows build) sizes a text watermark from
 * `Graphics.MeasureString(text, font)` and scales the result by 0.6934 (width)
 * and 0.67 (height) (`TextWatermark.SetDefaultSize` / `SerializeTextStyleAttribute`).
 * ej2-docx has no font engine, so this module estimates the same measurement from
 * standard PostScript advance widths (Times New Roman = Times-Roman metrics, every
 * other family = Arial/Helvetica metrics) and the font's typographic line height.
 * The result is identical in Node and browsers. It is an approximation: it will not
 * equal GDI+ output to the point, and unmeasured characters use an average advance.
 *
 * Work pack: `docs/work/WM-PARITY-001.md`.
 *
 * @packageDocumentation
 */

/** Advance widths in 1/1000 em for ASCII 32..126 (Helvetica / Arial). */
const SANS_WIDTHS: ReadonlyArray<number> = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584
];

/** Advance widths in 1/1000 em for ASCII 32..126 (Times-Roman / Times New Roman). */
const SERIF_WIDTHS: ReadonlyArray<number> = [
    250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278,
    500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444,
    921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722,
    556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500,
    333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500,
    500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541
];

/** Line height as a multiple of the font size (ascent + descent + line gap). */
const SERIF_LINE_HEIGHT: number = 1.1074;
const SANS_LINE_HEIGHT: number = 1.1499;
/** Advance used for characters outside ASCII (1/1000 em). */
const SERIF_AVERAGE: number = 500;
const SANS_AVERAGE: number = 556;

/** DocIO scale factors applied to the measured size. */
export const TEXT_WIDTH_FACTOR: number = 0.6934;
/** DocIO scale factor for the measured height. */
export const TEXT_HEIGHT_FACTOR: number = 0.67;

/**
 * Measured size of a single-line string in points.
 *
 * @private
 */
export interface MeasuredText {
    /** Width in points. */
    width: number;
    /** Height in points. */
    height: number;
}

function isSerif(fontName: string): boolean {
    return /^\s*times( new roman)?\s*$/i.test(fontName);
}

/**
 * Estimate `MeasureString(text, font)` in points.
 *
 * @param {string} text - The text.
 * @param {string} fontName - The font family.
 * @param {number} size - Font size in points.
 * @returns {MeasuredText} The result; zero size for empty text.
 * @private
 */
export function measureWatermarkText(text: string, fontName: string, size: number): MeasuredText {
    if (text.length === 0 || !(size > 0)) {
        return { width: 0, height: 0 };
    }
    const serif: boolean = isSerif(fontName);
    const widths: ReadonlyArray<number> = serif ? SERIF_WIDTHS : SANS_WIDTHS;
    const average: number = serif ? SERIF_AVERAGE : SANS_AVERAGE;
    let total: number = 0;
    for (let index: number = 0; index < text.length; index += 1) {
        const code: number = text.charCodeAt(index);
        total += code >= 32 && code <= 126 ? widths[code - 32] : average;
    }
    return {
        width: (total / 1000) * size,
        height: (serif ? SERIF_LINE_HEIGHT : SANS_LINE_HEIGHT) * size
    };
}

/**
 * DocIO `SetDefaultSize` box: `round(width * 0.6934)` by `round(height * 0.67)`.
 *
 * @param {MeasuredText} measured - The measured text.
 * @returns {MeasuredText} The rounded default box.
 * @private
 */
export function defaultWatermarkBox(measured: MeasuredText): MeasuredText {
    return {
        width: Math.round(measured.width * TEXT_WIDTH_FACTOR),
        height: Math.round(measured.height * TEXT_HEIGHT_FACTOR)
    };
}
