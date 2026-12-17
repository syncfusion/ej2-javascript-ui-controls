import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Interface for a class BoostSettings
 */
export interface BoostSettingsModel {

    /**
     * Enables or disables the Boost module for the chart. The module must be injected into the chart.
     *
     * @default false
     */
    enable?: boolean;

    /**
     * Number of boostable series at which all of them are rendered with WebGL irrespective of their point count.
     *
     * @default 50
     */
    seriesThreshold?: number;

    /**
     * Performs the value to pixel conversion in the vertex shader. Applies to Line and Scatter series on linear axes without empty points.
     *
     * @default true
     */
    useGPUTranslation?: boolean;

    /**
     * Number of points indexed per frame while building the hover index. Values of 0 or less fall back to 3000.
     *
     * @default 3000
     */
    chunkSize?: number;

    /**
     * Scale of the canvas backing store. The default value is `window.devicePixelRatio`.
     *
     * @default null
     */
    pixelRatio?: number;

}