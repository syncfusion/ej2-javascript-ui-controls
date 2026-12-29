/**
 * Preset shape geometry evaluated exactly as ECMA-376 (and so PowerPoint) defines it: guide formulas and path commands with every angle in
 * 60 000ths of a degree, arcs as ellipse arcs whose start and swing angles are the true angles from the centre.
 *
 * @module @syncfusion/ej2-pptxeditor/render/geometry
 *
 * The ported .NET evaluator in `preset-geometry.ts` keeps angles in degrees, treats a literal angle in the data as degrees and has a few
 * hand-made overrides; for the presets listed in {@link SPEC_EVALUATED_PRESETS} that gave shapes unlike PowerPoint's (a can with a
 * diagonal body, a moon, braces, curved arrows, flowchart stored data, the oval callout ...). Those presets are evaluated here instead,
 * from the ECMA-376 definitions themselves (`generated/spec-preset-data.ts`; the ported data holds pre-converted angle guides), and checked
 * against an independent evaluation of the XML in the test lane.
 */

import { SPEC_PRESET_DATA } from './generated/spec-preset-data';
import { PresetDefinition, PresetPathCommand, PresetPathDefinition, PresetPointExpression } from './preset-geometry-types';
import { EvaluatedPresetGeometry, EvaluatedPresetPath } from './preset-geometry';
import { GeometryPoint } from './basic-presets';

/**
 * Presets drawn by this evaluator (the ported one drew them unlike PowerPoint): the ones with a definition in the generated data.
 *
 * @private
 */
export const SPEC_EVALUATED_PRESETS: ReadonlyArray<string> = Object.keys(SPEC_PRESET_DATA);

/** One 60 000th of a degree in radians. */
const UNIT: number = Math.PI / 180 / 60000;

/**
 * The guides every definition may use (ECMA-376 20.1.9.11, "Shape Guide Definitions"), angles in 60 000ths of a degree.
 *
 * @param {number} w - Width
 * @param {number} h - Height
 * @returns {Object} Name to value
 * @private
 */
export function builtinGuides(w: number, h: number): Record<string, number> {
    const ss: number = Math.min(w, h);
    const values: Record<string, number> = {
        l: 0, t: 0, r: w, b: h, w, h, hc: w / 2, vc: h / 2, ss, ls: Math.max(w, h),
        cd2: 10800000, cd4: 5400000, cd8: 2700000, '3cd4': 16200000, '3cd8': 8100000, '5cd8': 13500000, '7cd8': 18900000
    };
    [2, 3, 4, 5, 6, 8, 10, 12, 16, 32].forEach((divisor: number): void => {
        values['wd' + divisor] = w / divisor;
        values['hd' + divisor] = h / divisor;
        values['ssd' + divisor] = ss / divisor;
    });
    return values;
}

/**
 * Value of an operand: a number, or the name of a guide.
 *
 * @param {string} token - Number or guide name
 * @param {Object} values - Guides evaluated so far
 * @returns {number} The value
 * @private
 */
export function value(token: string, values: Readonly<Record<string, number>>): number {
    const numeric: number = Number(token);
    if (!isNaN(numeric)) {
        return numeric;
    }
    const named: number | undefined = values[token];
    if (named === undefined) {
        throw new Error('Unknown DrawingML guide operand: ' + token);
    }
    return named;
}

/**
 * Evaluates one guide formula.
 *
 * @param {string} formula - Formula such as `*\/ ss a 100000`
 * @param {Object} values - Guides evaluated so far
 * @returns {number} The value
 * @private
 */
export function guide(formula: string, values: Readonly<Record<string, number>>): number {
    const parts: string[] = formula.trim().split(/\s+/);
    const a: number[] = parts.slice(1).map((token: string): number => value(token, values));
    switch (parts[0]) {
    case 'val': return a[0];
    case '*/': return a[2] === 0 ? 0 : a[0] * a[1] / a[2];
    case '+-': return a[0] + a[1] - a[2];
    case '+/': return a[2] === 0 ? 0 : (a[0] + a[1]) / a[2];
    case '?:': return a[0] > 0 ? a[1] : a[2];
    case 'abs': return Math.abs(a[0]);
    case 'at2': return Math.atan2(a[1], a[0]) / UNIT;
    case 'cat2': return a[0] * Math.cos(Math.atan2(a[2], a[1]));
    case 'cos': return a[0] * Math.cos(a[1] * UNIT);
    case 'max': return Math.max(a[0], a[1]);
    case 'min': return Math.min(a[0], a[1]);
    case 'mod': return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
    case 'pin': return a[1] < a[0] ? a[0] : a[1] > a[2] ? a[2] : a[1];
    case 'sat2': return a[0] * Math.sin(Math.atan2(a[2], a[1]));
    case 'sin': return a[0] * Math.sin(a[1] * UNIT);
    case 'sqrt': return Math.sqrt(a[0]);
    case 'tan': return a[0] * Math.tan(a[1] * UNIT);
    default: throw new Error('Unsupported DrawingML guide formula: ' + formula);
    }
}

/**
 * A number for an SVG path.
 *
 * @param {number} n - Number
 * @returns {string} Text
 */
function num(n: number): string {
    return String(Number(n.toFixed(6)));
}

/**
 * Evaluates one path of a definition.
 *
 * @param {PresetPathDefinition} path - The path
 * @param {Object} values - Guides
 * @param {number} w - Shape width
 * @param {number} h - Shape height
 * @returns {EvaluatedPresetPath} SVG path data with the fill mode and the stroke flag
 */
function evaluatePath(path: PresetPathDefinition, values: Readonly<Record<string, number>>, w: number, h: number): EvaluatedPresetPath {
    const pathWidth: number = path.width ? value(path.width, values) : w;
    const pathHeight: number = path.height ? value(path.height, values) : h;
    const sx: number = pathWidth === 0 ? 1 : w / pathWidth;
    const sy: number = pathHeight === 0 ? 1 : h / pathHeight;
    const point: (p: PresetPointExpression) => GeometryPoint = (p: PresetPointExpression): GeometryPoint =>
        ({ x: value(p.x, values) * sx, y: value(p.y, values) * sy });
    let current: GeometryPoint = { x: 0, y: 0 };
    const points: GeometryPoint[] = [];
    const commands: string[] = [];
    path.commands.forEach((command: PresetPathCommand): void => {
        if (command.type === 'close') {
            commands.push('Z');
            return;
        }
        if (command.type === 'arc') {
            const radiusX: number = Math.abs(value(command.widthRadius, values) * sx);
            const radiusY: number = Math.abs(value(command.heightRadius, values) * sy);
            const start: number = value(command.startAngle, values) * UNIT;
            const swing: number = value(command.sweepAngle, values) * UNIT;
            // The angles are true angles seen from the centre of the ellipse (the definitions take them from `at2` of real points, as the
            // inner arc of the moon does), so the point of an angle is found through the parameter of the ellipse that has that direction.
            const direction: (angle: number) => number = (angle: number): number =>
                Math.atan2(radiusX * Math.sin(angle), radiusY * Math.cos(angle));
            const startParameter: number = direction(start);
            const turn: number = Math.PI * 2;
            const endDirection: number = direction(start + swing);
            const raw: number = endDirection - startParameter;
            const parameterSwing: number = raw + turn * Math.round((swing - raw) / turn);
            const parameter: (fraction: number) => number = (fraction: number): number => startParameter + parameterSwing * fraction;
            const centerX: number = current.x - radiusX * Math.cos(startParameter);
            const centerY: number = current.y - radiusY * Math.sin(startParameter);
            const at: (fraction: number) => GeometryPoint = (fraction: number): GeometryPoint =>
                ({ x: centerX + radiusX * Math.cos(parameter(fraction)), y: centerY + radiusY * Math.sin(parameter(fraction)) });
            const sweepFlag: number = swing >= 0 ? 1 : 0;
            if (Math.abs(swing) >= Math.PI * 2 - 1e-6) {
                // A whole ellipse is two half arcs in SVG.
                const middle: GeometryPoint = {
                    x: centerX - radiusX * Math.cos(startParameter), y: centerY - radiusY * Math.sin(startParameter)
                };
                commands.push('A ' + num(radiusX) + ' ' + num(radiusY) + ' 0 0 ' + sweepFlag + ' ' + num(middle.x) + ' ' + num(middle.y));
                commands.push('A ' + num(radiusX) + ' ' + num(radiusY) + ' 0 0 ' + sweepFlag + ' ' + num(current.x) + ' ' + num(current.y));
                points.push(current);
                return;
            }
            const end: GeometryPoint = at(1);
            commands.push('A ' + num(radiusX) + ' ' + num(radiusY) + ' 0 ' + (Math.abs(swing) > Math.PI ? 1 : 0) + ' ' + sweepFlag + ' ' +
                num(end.x) + ' ' + num(end.y));
            points.push(end);
            current = end;
            return;
        }
        const evaluated: GeometryPoint[] = command.points.map(point);
        const end: GeometryPoint = evaluated[evaluated.length - 1];
        const list: string = evaluated.map((p: GeometryPoint): string => num(p.x) + ' ' + num(p.y)).join(' ');
        if (command.type === 'move') {
            commands.push('M ' + list);
        } else if (command.type === 'line') {
            commands.push('L ' + list);
        } else if (command.type === 'quad') {
            commands.push('Q ' + list);
        } else {
            commands.push('C ' + list);
        }
        points.push(end);
        current = end;
    });
    return { path: commands.join(' '), points, fill: path.fill, stroke: path.stroke };
}

/**
 * Evaluates a preset listed in {@link SPEC_EVALUATED_PRESETS}.
 *
 * @param {string} preset - OOXML preset name
 * @param {number} width - Width
 * @param {number} height - Height
 * @param {Object} authored - Adjust values written in the file (`adj`, `adj1`, ...), in the units of the definition
 * @returns {EvaluatedPresetGeometry | undefined} The geometry, or undefined when the preset is not evaluated here
 * @private
 */
export function evaluateSpecPreset(
    preset: string, width: number, height: number, authored: Readonly<Record<string, number>>
): EvaluatedPresetGeometry | undefined {
    if (SPEC_EVALUATED_PRESETS.indexOf(preset) < 0) {
        return undefined;
    }
    const definition: PresetDefinition | undefined = SPEC_PRESET_DATA[preset];
    if (!definition) {
        return undefined;
    }
    const values: Record<string, number> = builtinGuides(width, height);
    Object.keys(definition.defaults).forEach((name: string): void => {
        values[name] = authored[name] === undefined ? definition.defaults[name] : authored[name];
    });
    definition.guides.forEach((entry: [string, string]): void => {
        values[entry[0]] = guide(entry[1], values);
    });
    const paths: EvaluatedPresetPath[] = definition.paths.map((path: PresetPathDefinition): EvaluatedPresetPath =>
        evaluatePath(path, values, width, height));
    const outline: EvaluatedPresetPath[] = paths.filter((path: EvaluatedPresetPath): boolean => path.fill === 'none' && path.stroke);
    const numeric: EvaluatedPresetPath[] = outline.length > 0 ? outline : paths;
    return {
        preset,
        family: definition.family,
        paths,
        points: numeric.reduce((all: GeometryPoint[], path: EvaluatedPresetPath): GeometryPoint[] =>
            all.concat(path.points as GeometryPoint[]), []),
        path: paths.map((path: EvaluatedPresetPath): string => path.path).join(' ')
    };
}
