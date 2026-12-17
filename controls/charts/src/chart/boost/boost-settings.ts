import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Configures the WebGL Boost module of the chart.
 */
export class BoostSettings extends ChildProperty<BoostSettings> {
    /**
     * Enables or disables the Boost module for the chart. The module must be injected into the chart.
     *
     * @default false
     */
    @Property(false)
    public enable: boolean;

    /**
     * Number of boostable series at which all of them are rendered with WebGL irrespective of their point count.
     *
     * @default 50
     */
    @Property(50)
    public seriesThreshold: number;

    /**
     * Performs the value to pixel conversion in the vertex shader. Applies to Line and Scatter series on linear axes without empty points.
     *
     * @default true
     */
    @Property(true)
    public useGPUTranslation: boolean;

    /**
     * Number of points indexed per frame while building the hover index. Values of 0 or less fall back to 3000.
     *
     * @default 3000
     */
    @Property(3000)
    public chunkSize: number;

    /**
     * Scale of the canvas backing store. The default value is `window.devicePixelRatio`.
     *
     * @default null
     */
    @Property(null)
    public pixelRatio: number;
}
