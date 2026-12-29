/**
 * ODF length conversion to and from points.
 *
 * @remarks
 * Part 3 §18.3.19 defines a length as a magnitude and a unit and defers the units to XSL
 * §5.9.13, which is not in the local corpus. Requirement 045, decision 7 sets the rules:
 * `pt` is the identity, `in` uses 72 points per inch (ECMA-376 Part 1 defines a point as
 * 1/72 inch), and `cm`, `mm` and `pc` use their exact definitions (1 in = 2.54 cm = 25.4 mm,
 * 1 pc = 12 pt; exact definitions, not in corpus). `px`, `em`, `ex` and `%` depend on context
 * and are not converted.
 *
 * @packageDocumentation
 */

/** Result of parsing one ODF length. */
export interface ParsedLength {
    /** Length in points when the unit could be converted. */
    points?: number;
    /** Unit text (for example `px`) when it is valid but not converted. */
    unsupportedUnit?: string;
    /** `true` when the text is not a length at all. */
    invalid?: boolean;
}

const LENGTH_PATTERN: RegExp = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(cm|mm|in|pt|pc|px|em|ex|%)$/;

/** Points per unit for the converted units. */
const POINTS_PER_UNIT: { [unit: string]: number } = {
    pt: 1,
    in: 72,
    cm: 72 / 2.54,
    mm: 72 / 25.4,
    pc: 12
};

/**
 * Parses an ODF length into points.
 *
 * @param {string} text - Attribute value such as `1.5cm`.
 * @returns {ParsedLength} Points, or the unit that was not converted, or `invalid`.
 */
export function parseLengthToPoints(text: string): ParsedLength {
    const match: RegExpExecArray | null = LENGTH_PATTERN.exec(text.trim());
    if (match === null) {
        return { invalid: true };
    }
    const magnitude: number = parseFloat(match[1]);
    if (!isFinite(magnitude)) {
        return { invalid: true };
    }
    const unit: string = match[2];
    if (!Object.prototype.hasOwnProperty.call(POINTS_PER_UNIT, unit)) {
        return { unsupportedUnit: unit };
    }
    return { points: magnitude * POINTS_PER_UNIT[unit] };
}

/**
 * Formats points as an ODF length.
 *
 * @param {number} points - Length in points.
 * @returns {string} Text such as `12.5pt`, with at most four decimals.
 */
export function formatPoints(points: number): string {
    const rounded: number = Math.round(points * 10000) / 10000;
    return String(rounded === 0 ? 0 : rounded) + 'pt';
}
