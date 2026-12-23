import { Rect } from '@syncfusion/ej2-svg-base';
import { Series } from '../series/chart-series';
import { LodPyramid } from './lod';
/** Numeric column of a column data source (`series.dataSource = { x: Float64Array, y: Float64Array }`). */
export { NumericColumn } from '../utils/column-data';
/** Primitive used to draw a boosted series. @private */
export declare type BoostPrimitive = 'Line' | 'Point' | 'Column' | 'Area' | 'Bubble' | 'Candle' | 'HiloOpenClose';
/** Reason of a boost state. */
export declare type BoostReason = 'Threshold' | 'SeriesThreshold' | 'BelowThreshold' | 'UnsupportedFeature' | 'NoWebGL' | 'ContextLost' | 'Disabled' | 'GPUMemory';
/** Columnar data of one boosted series. @private */
export interface BoostSeriesData {
    length: number;
    /** Float32Array or Float64Array columns supplied by the caller are borrowed, not copied. */
    x: Float64Array | Float32Array;
    y: Float64Array | Float32Array;
    /** Low values of range, Hilo and OHLC series; `y` holds the high values. */
    low?: Float64Array;
    /** Open values of OHLC series. */
    open?: Float64Array;
    /** Close values of OHLC series. */
    close?: Float64Array;
    /** Bubble sizes. */
    size?: Float64Array;
    /** Waterfall and stacking bar start values. */
    stackStart?: Float64Array;
    /** Waterfall and stacking bar end values. */
    stackEnd?: Float64Array;
    stackVersion?: number;
    /** Waterfall point kind: 0 increase, 1 decrease, 2 sum. */
    waterfallKind?: Uint8Array;
    sizeMax?: number;
    /** 1 for rows whose value was missing and was replaced by the Zero or Average empty point mode. */
    isEmpty?: Uint8Array;
    isXSorted: boolean;
    /** Min/max pyramid, built on first use for large sorted series. */
    lod?: LodPyramid;
    /** Interleaved (x - xMin, y - yMin) vertices of the rows, built once per data version. */
    gpuVertices?: Float32Array;
    hasGaps: boolean;
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
    /** Smallest positive distance between neighbouring x values. */
    minDelta: number;
    version: number;
}
/** Event arguments of `boostStateChanged`. */
export interface IBoostStateChangedEventArgs {
    /** Defines the name of the event. */
    name: string;
    /** The series that changed state. */
    series: Series;
    /** Whether the series is drawn with WebGL. */
    isBoosted: boolean;
    /** Reason of the state. */
    reason: BoostReason;
}
/** Event arguments of `boostFallback`. */
export interface IBoostFallbackEventArgs {
    /** Defines the name of the event. */
    name: string;
    /** Reason of the fallback. */
    reason: 'NoWebGL' | 'ContextLost';
    /** Description of the fallback. */
    message: string;
}
/** Index used by tooltip, crosshair and selection on boosted series. @private */
export interface IHoverIndex {
    readonly ready: boolean;
    /** Builds the index in chunks of `chunkSize` points per animation frame. */
    build(data: BoostSeriesData, chunkSize: number, done: () => void): void;
    cancel(): void;
    /** Returns the index of the point nearest to the value-space location within the pixel radius, or -1. */
    nearest(x: number, y: number, maxDistPx: number, pxPerX: number, pxPerY: number): number;
    /** Returns the index of the point nearest in x, or -1. */
    nearestX(x: number): number;
    /** Returns the indices of points inside the value-space rectangle. */
    range(xMin: number, xMax: number, yMin: number, yMax: number): number[];
}
/** Gradient fill of a draw command; coordinates are in the bounding box units of `uvs`. @private */
export interface BoostGradient {
    /** 1 linear, 2 radial. */
    type: number;
    /** Linear: x1, y1, x2, y2. Radial: cx, cy, r, unused. */
    coords: number[];
    /** Stop offsets in the range 0 to 1. */
    offsets: number[];
    /** Stop colors, premultiplication is applied by the shader. */
    colors: number[][];
}
/** One draw call queued for the GPU. @private */
export interface BoostDrawCommand {
    series: Series;
    /** Slot name of the command within the series. */
    slot: string;
    primitive: BoostPrimitive;
    vertices: Float32Array;
    /** Number of floats to use from `vertices`. */
    floatCount: number;
    /** Vertex ranges [first, count] drawn separately, e.g. strips split at gaps. */
    runs: number[][];
    gl: 'LINE_STRIP' | 'TRIANGLES' | 'TRIANGLE_STRIP' | 'POINTS';
    clip: Rect;
    color: number[];
    markerSize: number;
    /** Linear transform applied in the vertex shader. */
    matrix: number[];
    offset: number[];
    /** Identifies the vertex content; the GPU buffer is re-uploaded only when it changes. */
    key: string;
    /** Rows per vertex pair of a level-of-detail command; omitted for the rows themselves. */
    lodBlock?: number;
    /** Whether the fragment shader rounds the primitive (circle markers). */
    round: boolean;
    /** Position of each vertex inside the bounding box of its shape, used by gradients. */
    uvs?: Float32Array;
    gradient?: BoostGradient;
}
