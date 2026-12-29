/**
 * Turns a DrawingML preset shape into an ODF `draw:enhanced-path`.
 *
 * @remarks
 * Source of the shape data: ECMA-376 Part 1 `presetShapeDefinitions.xml` (see `preset-geometry-data.ts`).
 * Guide formulas: ECMA-376 Part 1 §20.1.9.11 `gd`. Built-in guide names (`w`, `hd2`, `ss`, `cd4`, ...):
 * §20.1.10.56 `ST_ShapeType`. Path commands: §20.1.9.15 `path` and its children.
 * The guides are evaluated for the shape's size, so the path is exact for that size. Path output syntax:
 * ODF 1.4 Part 3 §19.145 `draw:enhanced-path` (`M`, `L`, `C`, `Q`, `Z`, `N`, `F`, `S`). Arcs become cubic curves.
 *
 * Interpretation notes:
 * - `at2` is evaluated as `atan2(y, x)` in 60000ths of a degree. The text of §20.1.9.11 says `arctan(y / x)`,
 *   which loses the quadrant, so only the full-circle reading can draw the shapes that use it.
 * - `mod` is `sqrt(x^2 + y^2 + z^2)`; the text of §20.1.9.11 names its arguments `x`, `b` and `c`.
 * - Paths with a `darken`, `darkenLess`, `lighten` or `lightenLess` fill are shading overlays and are skipped.
 *
 * @packageDocumentation
 */
import { PRESET_GEOMETRY, PresetGeometryData } from './preset-geometry-data';

/** The outline of a preset shape for one shape size. */
export interface PresetOutline {
    /** Width of the coordinate space (`svg:viewBox`), in hundredths of a point. */
    readonly width: number;
    /** Height of the coordinate space, in hundredths of a point. */
    readonly height: number;
    /** Value for `draw:enhanced-path`. */
    readonly path: string;
}

const UNITS_PER_POINT = 100;
const ANGLE_UNITS = 60000;
const FULL_CIRCLE = 21600000;
const SHADING_FILLS: string[] = ['darken', 'darkenLess', 'lighten', 'lightenLess'];

function toRadians(angle: number): number {
    return angle / ANGLE_UNITS * Math.PI / 180;
}

function builtins(w: number, h: number): { [name: string]: number } {
    const ss: number = Math.min(w, h);
    const values: { [name: string]: number } = {
        l: 0, t: 0, r: w, b: h, w, h, hc: w / 2, vc: h / 2, ss, ls: Math.max(w, h),
        cd2: FULL_CIRCLE / 2, cd4: FULL_CIRCLE / 4, cd8: FULL_CIRCLE / 8,
        '3cd4': FULL_CIRCLE * 3 / 4, '3cd8': FULL_CIRCLE * 3 / 8, '5cd8': FULL_CIRCLE * 5 / 8, '7cd8': FULL_CIRCLE * 7 / 8
    };
    [2, 3, 4, 5, 6, 8, 10, 12, 16, 32].forEach((divisor: number): void => {
        values['wd' + divisor] = w / divisor;
        values['hd' + divisor] = h / divisor;
        values['ssd' + divisor] = ss / divisor;
    });
    return values;
}

function evaluate(formula: string, scope: { [name: string]: number }): number {
    const parts: string[] = formula.split(/\s+/);
    const arg: (index: number) => number = (index: number): number => {
        const token: string = parts[index];
        if (token === undefined) {
            return 0;
        }
        const number: number = Number(token);
        if (!isNaN(number)) {
            return number;
        }
        return scope[token] === undefined ? 0 : scope[token];
    };
    switch (parts[0]) {
        case '*/': return arg(3) === 0 ? 0 : arg(1) * arg(2) / arg(3);
        case '+-': return arg(1) + arg(2) - arg(3);
        case '+/': return arg(3) === 0 ? 0 : (arg(1) + arg(2)) / arg(3);
        case '?:': return arg(1) > 0 ? arg(2) : arg(3);
        case 'abs': return Math.abs(arg(1));
        case 'at2': return Math.atan2(arg(2), arg(1)) * 180 / Math.PI * ANGLE_UNITS;
        case 'cat2': return arg(1) * Math.cos(Math.atan2(arg(3), arg(2)));
        case 'cos': return arg(1) * Math.cos(toRadians(arg(2)));
        case 'max': return Math.max(arg(1), arg(2));
        case 'min': return Math.min(arg(1), arg(2));
        case 'mod': return Math.sqrt(arg(1) * arg(1) + arg(2) * arg(2) + arg(3) * arg(3));
        case 'pin': return arg(2) < arg(1) ? arg(1) : (arg(2) > arg(3) ? arg(3) : arg(2));
        case 'sat2': return arg(1) * Math.sin(Math.atan2(arg(3), arg(2)));
        case 'sin': return arg(1) * Math.sin(toRadians(arg(2)));
        case 'sqrt': return Math.sqrt(Math.max(0, arg(1)));
        case 'tan': return arg(1) * Math.tan(toRadians(arg(2)));
        case 'val': return arg(1);
        default: return 0;
    }
}

function round(value: number): string {
    return String(Math.round(value));
}

/**
 * Names whose preset geometry is available.
 *
 * @param {string} prst - `a:prstGeom/@prst` token.
 * @returns {boolean} True when {@link presetOutline} can draw the preset.
 */
export function hasPresetOutline(prst: string): boolean {
    return Object.prototype.hasOwnProperty.call(PRESET_GEOMETRY, prst);
}

/**
 * Draws a preset shape for a given size.
 *
 * @param {string} prst - `a:prstGeom/@prst` token.
 * @param {number} widthPt - Shape width in points.
 * @param {number} heightPt - Shape height in points.
 * @param {{ [name: string]: number }} [adjustments] - Adjust values by guide name (`a:avLst`), overriding the defaults.
 * @returns {PresetOutline | undefined} The outline, or undefined when the preset or the size is unusable.
 */
export function presetOutline(prst: string, widthPt: number, heightPt: number, adjustments?: { [name: string]: number }): PresetOutline | undefined {
    if (!hasPresetOutline(prst)) {
        return undefined;
    }
    const data: PresetGeometryData = PRESET_GEOMETRY[prst];
    const w: number = Math.round(widthPt * UNITS_PER_POINT);
    const h: number = Math.round(heightPt * UNITS_PER_POINT);
    if (!(w > 0) || !(h > 0)) {
        return undefined;
    }
    const scope: { [name: string]: number } = builtins(w, h);
    data.a.forEach((guide: string[]): void => {
        const override: number | undefined = adjustments === undefined ? undefined : adjustments[guide[0]];
        scope[guide[0]] = override === undefined ? evaluate(guide[1], scope) : override;
    });
    data.g.forEach((guide: string[]): void => {
        scope[guide[0]] = evaluate(guide[1], scope);
    });
    const value: (token: string) => number = (token: string): number => {
        const number: number = Number(token);
        return isNaN(number) ? (scope[token] === undefined ? 0 : scope[token]) : number;
    };
    const commands: string[] = [];
    data.p.forEach((path: PresetGeometryData['p'][0]): void => {
        if (path.f !== undefined && SHADING_FILLS.indexOf(path.f) >= 0) {
            return;
        }
        const sx: number = path.w ? w / path.w : 1;
        const sy: number = path.h ? h / path.h : 1;
        if (path.f === 'none') {
            commands.push('F');
        }
        if (path.s === 0) {
            commands.push('S');
        }
        let currentX: number = 0;
        let currentY: number = 0;
        let startX: number = 0;
        let startY: number = 0;
        path.c.forEach((row: string[]): void => {
            if (row[0] === 'Z') {
                commands.push('Z');
                currentX = startX;
                currentY = startY;
            } else if (row[0] === 'A') {
                // arcTo (§20.1.9.4): the current point lies on the ellipse at the start angle. The arc is written as cubic
                // Bézier segments of at most 90 degrees, so every consumer can draw it without an arc command.
                const wR: number = value(row[1]) * sx;
                const hR: number = value(row[2]) * sy;
                const start: number = toRadians(value(row[3]));
                const sweep: number = toRadians(value(row[4]));
                const t0: number = Math.atan2(wR * Math.sin(start), hR * Math.cos(start));
                const centerX: number = currentX - wR * Math.cos(t0);
                const centerY: number = currentY - hR * Math.sin(t0);
                const segments: number = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9));
                const step: number = sweep / segments;
                const alpha: number = 4 / 3 * Math.tan(step / 4);
                for (let i: number = 0; i < segments; i++) {
                    const a: number = t0 + step * i;
                    const b: number = t0 + step * (i + 1);
                    const x1: number = centerX + wR * Math.cos(a) - alpha * wR * Math.sin(a);
                    const y1: number = centerY + hR * Math.sin(a) + alpha * hR * Math.cos(a);
                    const x2: number = centerX + wR * Math.cos(b) + alpha * wR * Math.sin(b);
                    const y2: number = centerY + hR * Math.sin(b) - alpha * hR * Math.cos(b);
                    currentX = centerX + wR * Math.cos(b);
                    currentY = centerY + hR * Math.sin(b);
                    commands.push('C', [x1, y1, x2, y2, currentX, currentY].map(round).join(' '));
                }
            } else {
                const points: string[] = [];
                for (let i: number = 1; i + 1 < row.length; i += 2) {
                    currentX = value(row[i]) * sx;
                    currentY = value(row[i + 1]) * sy;
                    points.push(round(currentX), round(currentY));
                }
                if (row[0] === 'M') {
                    startX = currentX;
                    startY = currentY;
                }
                commands.push(row[0], points.join(' '));
            }
        });
        commands.push('N');
    });
    return { width: w, height: h, path: commands.join(' ') };
}
