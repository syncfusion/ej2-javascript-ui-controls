import { Series } from '../series/chart-series';
import { LinearGradientModel, RadialGradientModel } from '../../common/model/base-model';
import { BoostGradient } from './boost-interface';
import { normalizeGradientStops, lightenColor, brightenColor, sanitizeGradientColor } from '../../common/utils/helper';

const MAX_STOPS: number = 8;

/**
 * Parses a dash array such as `5,5` or `4 2 1`. An odd count is repeated like SVG does.
 *
 * @param {string} value - The dash array.
 * @returns {number[]} - The dash lengths or null when the line is solid.
 * @private
 */
export function parseDash(value: string): number[] {
    if (!value || value === '0') { return null; }
    const parts: string[] = String(value).split(/[\s,]+/);
    const dash: number[] = [];
    let sum: number = 0;
    for (const part of parts) {
        if (part === '') { continue; }
        const v: number = parseFloat(part);
        if (isNaN(v) || v < 0) { return null; }
        dash.push(v); sum += v;
    }
    if (!dash.length || sum <= 0) { return null; }
    return dash.length % 2 ? dash.concat(dash) : dash;
}

/**
 * Cuts the polylines into dashes. Every run is a sub path, so the dash pattern restarts for each of them.
 *
 * @param {Float32Array} poly - Vertices in canvas pixels.
 * @param {Array} runs - Vertex ranges as first and count pairs.
 * @param {Array} dash - Dash lengths.
 * @returns {object} - The dashed vertices and runs.
 *
 * @private
 */
export function applyDash(poly: Float32Array, runs: number[][], dash: number[]): { poly: Float32Array, count: number, runs: number[][] } {
    const out: number[] = [];
    const outRuns: number[][] = [];
    for (const run of runs) {
        let index: number = 0;
        let remaining: number = dash[0];
        let on: boolean = true;
        let current: number = -1;
        const first: number = run[0];
        for (let v: number = first; v < first + run[1] - 1; v++) {
            let x0: number = poly[v * 2]; let y0: number = poly[v * 2 + 1];
            const x1: number = poly[v * 2 + 2]; const y1: number = poly[v * 2 + 3];
            let length: number = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));
            if (length === 0) { continue; }
            const dx: number = (x1 - x0) / length; const dy: number = (y1 - y0) / length;
            if (on && current < 0) { current = out.length / 2; out.push(x0, y0); }
            while (length > remaining) {
                x0 += dx * remaining; y0 += dy * remaining; length -= remaining;
                if (on) {
                    out.push(x0, y0);
                    outRuns.push([current, out.length / 2 - current]);
                    current = -1;
                } else {
                    current = out.length / 2; out.push(x0, y0);
                }
                on = !on; index = (index + 1) % dash.length; remaining = dash[index as number];
                if (remaining === 0 && length <= 0) { break; }
            }
            remaining -= length;
            if (on) { out.push(x1, y1); }
        }
        if (on && current >= 0) { outRuns.push([current, out.length / 2 - current]); }
    }
    return { poly: new Float32Array(out), count: out.length, runs: outRuns };
}

/**
 * Reads the gradient of the series, linear gradients take precedence like in the SVG rendering.
 *
 * @param {Series} series - The series.
 * @param {Function} parse - Converts a CSS color into premultiplied-free rgba floats.
 * @returns {BoostGradient} - The gradient or null.
 * @private
 */
export function readGradient(series: Series, parse: Function): BoostGradient {
    const linear: boolean = !!(series.linearGradient && series.linearGradient.gradientColorStop &&
        series.linearGradient.gradientColorStop.length > 0);
    const radial: boolean = !linear && !!(series.radialGradient && series.radialGradient.gradientColorStop &&
        series.radialGradient.gradientColorStop.length > 0);
    if (!linear && !radial) { return null; }
    let stops: { offset?: number, color?: string, opacity?: number, lighten?: number, brighten?: number }[] =
        normalizeGradientStops(linear ? series.linearGradient.gradientColorStop : series.radialGradient.gradientColorStop);
    if (!stops.length) { return null; }
    if (stops.length > MAX_STOPS) {
        const picked: typeof stops = [];
        for (let i: number = 0; i < MAX_STOPS; i++) { picked.push(stops[Math.round(i * (stops.length - 1) / (MAX_STOPS - 1))]); }
        stops = picked;
    }
    const offsets: number[] = []; const colors: number[][] = [];
    for (const stop of stops) {
        let color: string = sanitizeGradientColor(stop.color);
        if (stop.lighten && stop.lighten > 0 && stop.lighten <= 1) { color = lightenColor(color, stop.lighten); }
        if (stop.brighten && stop.brighten >= -1 && stop.brighten !== 0 && stop.brighten <= 1) {
            color = brightenColor(color, stop.brighten);
        }
        offsets.push(stop.offset / 100);
        colors.push(parse(color, stop.opacity));
    }
    if (linear) {
        const g: LinearGradientModel = series.linearGradient;
        return { type: 1, coords: [g.x1, g.y1, g.x2, g.y2], offsets: offsets, colors: colors };
    }
    const r: RadialGradientModel = series.radialGradient;
    return { type: 2, coords: [r.cx, r.cy, r.r, 0], offsets: offsets, colors: colors };
}

/**
 * Position of every vertex inside the bounding box of all vertices.
 *
 * @param {Float32Array} verts - Vertices.
 * @param {number} count - Number of floats.
 * @returns {Float32Array} - uv pairs.
 * @private
 */
export function boxUvs(verts: Float32Array, count: number): Float32Array {
    let minX: number = Infinity; let minY: number = Infinity; let maxX: number = -Infinity; let maxY: number = -Infinity;
    for (let i: number = 0; i < count; i += 2) {
        const x: number = verts[i as number]; const y: number = verts[i + 1];
        if (x < minX) { minX = x; } if (x > maxX) { maxX = x; }
        if (y < minY) { minY = y; } if (y > maxY) { maxY = y; }
    }
    const w: number = maxX - minX; const h: number = maxY - minY;
    const uvs: Float32Array = new Float32Array(count);
    for (let i: number = 0; i < count; i += 2) {
        uvs[i as number] = w > 0 ? (verts[i as number] - minX) / w : 0;
        uvs[i + 1] = h > 0 ? (verts[i + 1] - minY) / h : 0;
    }
    return uvs;
}

/**
 * Position of every vertex inside the bounding box of its own rectangle (six vertices per rectangle).
 *
 * @param {Float32Array} verts - Vertices of two triangles per rectangle.
 * @param {number} count - Number of floats.
 * @returns {Float32Array} - uv pairs.
 * @private
 */
export function rectUvs(verts: Float32Array, count: number): Float32Array {
    const uvs: Float32Array = new Float32Array(count);
    for (let i: number = 0; i + 11 < count; i += 12) {
        let minX: number = Infinity; let minY: number = Infinity; let maxX: number = -Infinity; let maxY: number = -Infinity;
        for (let j: number = 0; j < 12; j += 2) {
            const x: number = verts[i + j]; const y: number = verts[i + j + 1];
            if (x < minX) { minX = x; } if (x > maxX) { maxX = x; }
            if (y < minY) { minY = y; } if (y > maxY) { maxY = y; }
        }
        const w: number = maxX - minX; const h: number = maxY - minY;
        for (let j: number = 0; j < 12; j += 2) {
            uvs[i + j] = w > 0 ? (verts[i + j] - minX) / w : 0;
            uvs[i + j + 1] = h > 0 ? (verts[i + j + 1] - minY) / h : 0;
        }
    }
    return uvs;
}

/**
 * Appends a rectangle with quadratic rounded corners as a triangle fan, with the same corner shape as the SVG path.
 *
 * @param {number[]} out - Receives the triangle vertices.
 * @param {number[]} uvOut - Receives the position of each vertex inside the rectangle.
 * @param {number[]} r - Rectangle as [x0, y0, x1, y1] in canvas pixels, y0 above y1.
 * @param {number[]} radii - Radii as [topLeft, topRight, bottomLeft, bottomRight].
 * @returns {void}
 * @private
 */
export function pushRoundedRect(out: number[], uvOut: number[], r: number[], radii: number[]): void {
    const w: number = r[2] - r[0]; const h: number = r[3] - r[1];
    if (w <= 0 || h <= 0) { return; }
    const limit: number = Math.min(w, h) / 2;
    const tl: number = Math.min(radii[0], limit); const tr: number = Math.min(radii[1], limit);
    const bl: number = Math.min(radii[2], limit); const br: number = Math.min(radii[3], limit);
    const steps: number = 4;
    const poly: number[] = [];
    const curve: (sx: number, sy: number, cx: number, cy: number, ex: number, ey: number) => void =
        (sx: number, sy: number, cx: number, cy: number, ex: number, ey: number): void => {
            for (let i: number = 0; i <= steps; i++) {
                const t: number = i / steps; const m: number = 1 - t;
                poly.push(m * m * sx + 2 * m * t * cx + t * t * ex, m * m * sy + 2 * m * t * cy + t * t * ey);
            }
        };
    curve(r[0], r[1] + tl, r[0], r[1], r[0] + tl, r[1]);
    curve(r[2] - tr, r[1], r[2], r[1], r[2], r[1] + tr);
    curve(r[2], r[3] - br, r[2], r[3], r[2] - br, r[3]);
    curve(r[0] + bl, r[3], r[0], r[3], r[0], r[3] - bl);
    const cx: number = (r[0] + r[2]) / 2; const cy: number = (r[1] + r[3]) / 2;
    const n: number = poly.length / 2;
    const emit: (x: number, y: number) => void = (x: number, y: number): void => {
        out.push(x, y); uvOut.push((x - r[0]) / w, (y - r[1]) / h);
    };
    for (let i: number = 0; i < n; i++) {
        const j: number = (i + 1) % n;
        emit(cx, cy); emit(poly[i * 2], poly[i * 2 + 1]); emit(poly[j * 2], poly[j * 2 + 1]);
    }
}
