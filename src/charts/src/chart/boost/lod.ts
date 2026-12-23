import { BoostSeriesData } from './boost-interface';

/** Rows needed before a level-of-detail pyramid pays off. */
export const LOD_MIN_ROWS: number = 20000;
const LOD_FACTOR: number = 8;
const LOD_MIN_BLOCKS: number = 512;

/**
 * Min/max pyramid of one series. Level k holds the (min, max) of every block of `LOD_FACTOR ^ (k + 1)` rows,
 * stored as y - yMin so the values can be uploaded to the GPU unchanged.
 *
 * @private
 */
export interface LodPyramid {
    /** Rows per block of each level. */
    blockSizes: number[];
    /** Interleaved min, max values of each level. */
    levels: Float32Array[];
    /** Lazily built x, y vertices of each level. */
    vertices: Float32Array[];
}

/**
 * Builds the pyramid in a single pass over the rows (the upper levels read the level below and are cheap).
 * It is much cheaper than converting every row to a vertex and uploading it, so it runs inside the first render.
 *
 * @param {BoostSeriesData} data - Sorted series data without gaps.
 * @returns {LodPyramid} - The pyramid.
 * @private
 */
export function buildLod(data: BoostSeriesData): LodPyramid {
    const n: number = data.length; const base: number = data.yMin; const y: Float64Array | Float32Array = data.y;
    let blocks: number = Math.ceil(n / LOD_FACTOR);
    let level: Float32Array = new Float32Array(blocks * 2);
    const pyramid: LodPyramid = { blockSizes: [LOD_FACTOR], levels: [level], vertices: [] };
    const full: number = Math.floor(n / LOD_FACTOR);
    for (let b: number = 0; b < full; b++) {
        const i: number = b * LOD_FACTOR;
        let lo: number = y[i as number]; let hi: number = lo;
        for (let j: number = i + 1; j < i + LOD_FACTOR; j++) {
            const v: number = y[j as number];
            if (v < lo) { lo = v; } else if (v > hi) { hi = v; }
        }
        level[b * 2] = lo - base; level[b * 2 + 1] = hi - base;
    }
    if (full < blocks) {
        let lo: number = Infinity; let hi: number = -Infinity;
        for (let j: number = full * LOD_FACTOR; j < n; j++) {
            const v: number = y[j as number];
            if (v < lo) { lo = v; }
            if (v > hi) { hi = v; }
        }
        level[full * 2] = lo - base; level[full * 2 + 1] = hi - base;
    }
    while (blocks > LOD_MIN_BLOCKS) {
        const parentBlocks: number = Math.ceil(blocks / LOD_FACTOR);
        const parent: Float32Array = new Float32Array(parentBlocks * 2);
        for (let b: number = 0; b < parentBlocks; b++) {
            const to: number = Math.min((b + 1) * LOD_FACTOR, blocks);
            let lo: number = Infinity; let hi: number = -Infinity;
            for (let i: number = b * LOD_FACTOR; i < to; i++) {
                if (level[i * 2] < lo) { lo = level[i * 2]; }
                if (level[i * 2 + 1] > hi) { hi = level[i * 2 + 1]; }
            }
            parent[b * 2] = lo; parent[b * 2 + 1] = hi;
        }
        pyramid.blockSizes.push(pyramid.blockSizes[pyramid.blockSizes.length - 1] * LOD_FACTOR);
        pyramid.levels.push(parent);
        level = parent; blocks = parentBlocks;
    }
    return pyramid;
}

/**
 * Picks the coarsest level that still gives about two min/max pairs per pixel column.
 *
 * @param {LodPyramid} pyramid - The pyramid.
 * @param {number} visibleRows - Rows inside the visible X range.
 * @param {number} plotWidth - Plot width in pixels.
 * @returns {number} - Level index, or -1 to draw the rows themselves.
 * @private
 */
export function selectLod(pyramid: LodPyramid, visibleRows: number, plotWidth: number): number {
    const target: number = visibleRows / (2 * Math.max(plotWidth, 1));
    let chosen: number = -1;
    for (let k: number = 0; k < pyramid.blockSizes.length; k++) {
        if (pyramid.blockSizes[k as number] <= target) { chosen = k; }
    }
    return chosen;
}

/**
 * x, y vertices of a level: a vertical min to max segment at the first row of every block.
 *
 * @param {LodPyramid} pyramid - The pyramid.
 * @param {number} level - Level index.
 * @param {BoostSeriesData} data - The series data.
 * @returns {Float32Array} - Vertices relative to xMin and yMin.
 * @private
 */
export function lodVertices(pyramid: LodPyramid, level: number, data: BoostSeriesData): Float32Array {
    if (pyramid.vertices[level as number]) { return pyramid.vertices[level as number]; }
    const values: Float32Array = pyramid.levels[level as number];
    const size: number = pyramid.blockSizes[level as number];
    const blocks: number = Math.ceil(data.length / size);
    const verts: Float32Array = new Float32Array(blocks * 4);
    for (let b: number = 0; b < blocks; b++) {
        const x: number = data.x[b * size] - data.xMin;
        verts[b * 4] = x; verts[b * 4 + 1] = values[b * 2];
        verts[b * 4 + 2] = x; verts[b * 4 + 3] = values[b * 2 + 1];
    }
    pyramid.vertices[level as number] = verts;
    return verts;
}
