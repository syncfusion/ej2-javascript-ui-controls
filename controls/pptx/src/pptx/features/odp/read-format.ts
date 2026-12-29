/**
 * Reads ODF character and paragraph properties into the intermediate representation.
 *
 * @remarks
 * Attribute meanings: ODF 1.4 Part 3 §20 (text and paragraph properties): `fo:font-weight`,
 * `fo:font-style`, `style:text-underline-style`, `style:text-underline-type`,
 * `style:text-line-through-style`, `fo:font-size`, `style:font-name`, `fo:font-family`,
 * `fo:color`, `fo:background-color`, `style:text-position`, `fo:text-align`, `fo:margin-*`,
 * `fo:text-indent`, `fo:line-height`.
 *
 * @packageDocumentation
 */
import { DiagnosticsCollector } from './diagnostics';
import { IrCharFormat, IrParagraph } from './ir';
import { parseLengthToPoints } from './units';

/**
 * Reads a colour attribute.
 *
 * @param {string | undefined} value - ODF colour such as `#ff0000`.
 * @returns {string | undefined} `rrggbb` in lower case, or undefined.
 */
export function readColor(value: string | undefined): string | undefined {
    if (value === undefined) {
        return undefined;
    }
    const match: RegExpExecArray | null = /^#([0-9a-fA-F]{6})$/.exec(value.trim());
    return match === null ? undefined : match[1].toLowerCase();
}

/**
 * Reads a length attribute in points, reporting units that cannot be converted.
 *
 * @param {string | undefined} value - ODF length.
 * @param {DiagnosticsCollector} diagnostics - Collector for unsupported units.
 * @param {string} attribute - Attribute name for the diagnostic.
 * @param {string} location - Location for the diagnostic.
 * @returns {number | undefined} Points, or undefined.
 */
export function readLength(value: string | undefined, diagnostics: DiagnosticsCollector, attribute: string,
                           location: string): number | undefined {
    if (value === undefined) {
        return undefined;
    }
    const parsed: { points?: number; unsupportedUnit?: string; invalid?: boolean } = parseLengthToPoints(value);
    if (parsed.points !== undefined) {
        return parsed.points;
    }
    if (parsed.unsupportedUnit !== undefined) {
        diagnostics.add({
            code: 'odp.unit.unsupported', element: attribute, location, severity: 'dropped',
            message: 'The unit "' + parsed.unsupportedUnit + '" is not converted; the value "' + value + '" was ignored.'
        });
    }
    return undefined;
}

/**
 * Reads character properties.
 *
 * @param {{ [key: string]: string }} props - Merged `text-properties`, keys `prefix:local`.
 * @param {DiagnosticsCollector} diagnostics - Collector.
 * @param {string} location - Location for diagnostics.
 * @returns {IrCharFormat} Character format with only the properties that are set.
 */
export function readCharFormat(props: { [key: string]: string }, diagnostics: DiagnosticsCollector, location: string): IrCharFormat {
    const format: IrCharFormat = {};
    const weight: string | undefined = props['fo:font-weight'];
    if (weight !== undefined) {
        const numeric: number = parseInt(weight, 10);
        format.bold = weight === 'bold' || (!isNaN(numeric) && numeric >= 600);
    }
    const style: string | undefined = props['fo:font-style'];
    if (style !== undefined) {
        format.italic = style === 'italic' || style === 'oblique';
    }
    const underline: string | undefined = props['style:text-underline-style'];
    if (underline !== undefined) {
        format.underline = underline === 'none' ? 'none' : (props['style:text-underline-type'] === 'double' ? 'double' : 'single');
    }
    const strike: string | undefined = props['style:text-line-through-style'];
    if (strike !== undefined) {
        format.strike = strike !== 'none';
    }
    const size: string | undefined = props['fo:font-size'];
    if (size !== undefined && size.indexOf('%') < 0) {
        const points: number | undefined = readLength(size, diagnostics, 'fo:font-size', location);
        if (points !== undefined && points > 0) {
            format.sizePt = points;
        }
    }
    const font: string | undefined = props['style:font-name'] || props['fo:font-family'];
    if (font !== undefined && font.length > 0) {
        format.fontName = font.replace(/^['"]|['"]$/g, '');
    }
    const color: string | undefined = readColor(props['fo:color']);
    if (color !== undefined) {
        format.colorHex = color;
    }
    const highlight: string | undefined = readColor(props['fo:background-color']);
    if (highlight !== undefined) {
        format.highlightHex = highlight;
    }
    const position: string | undefined = props['style:text-position'];
    if (position !== undefined) {
        const word: string = position.trim().split(/\s+/)[0];
        const percent: number = parseFloat(word);
        if (word === 'super' || (!isNaN(percent) && percent > 0)) {
            format.baseline = 'super';
        } else if (word === 'sub' || (!isNaN(percent) && percent < 0)) {
            format.baseline = 'sub';
        }
    }
    return format;
}

/**
 * Reads paragraph properties onto a paragraph.
 *
 * @param {IrParagraph} paragraph - Paragraph to fill.
 * @param {{ [key: string]: string }} props - Merged `paragraph-properties`.
 * @param {DiagnosticsCollector} diagnostics - Collector.
 * @param {string} location - Location for diagnostics.
 * @returns {void}
 */
export function readParagraphProperties(paragraph: IrParagraph, props: { [key: string]: string }, diagnostics: DiagnosticsCollector,
                                        location: string): void {
    const align: string | undefined = props['fo:text-align'];
    if (align === 'start' || align === 'left') {
        paragraph.align = 'left';
    } else if (align === 'end' || align === 'right') {
        paragraph.align = 'right';
    } else if (align === 'center') {
        paragraph.align = 'center';
    } else if (align === 'justify') {
        paragraph.align = 'justify';
    }
    const marginLeft: number | undefined = readLength(props['fo:margin-left'], diagnostics, 'fo:margin-left', location);
    if (marginLeft !== undefined) {
        paragraph.marginLeftPt = marginLeft;
    }
    const marginRight: number | undefined = readLength(props['fo:margin-right'], diagnostics, 'fo:margin-right', location);
    if (marginRight !== undefined) {
        paragraph.marginRightPt = marginRight;
    }
    const indent: number | undefined = readLength(props['fo:text-indent'], diagnostics, 'fo:text-indent', location);
    if (indent !== undefined) {
        paragraph.indentPt = indent;
    }
    const before: number | undefined = readLength(props['fo:margin-top'], diagnostics, 'fo:margin-top', location);
    if (before !== undefined) {
        paragraph.spaceBeforePt = before;
    }
    const after: number | undefined = readLength(props['fo:margin-bottom'], diagnostics, 'fo:margin-bottom', location);
    if (after !== undefined) {
        paragraph.spaceAfterPt = after;
    }
    const lineHeight: string | undefined = props['fo:line-height'];
    if (lineHeight !== undefined) {
        if (/^[0-9.]+%$/.test(lineHeight)) {
            paragraph.lineSpacingPercent = parseFloat(lineHeight);
        } else if (lineHeight !== 'normal') {
            const exact: number | undefined = readLength(lineHeight, diagnostics, 'fo:line-height', location);
            if (exact !== undefined) {
                paragraph.lineSpacingPt = exact;
            }
        }
    }
}
