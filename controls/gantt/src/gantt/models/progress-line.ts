import { Property, ChildProperty } from '@syncfusion/ej2-base';
/**
 * Configures the progress line settings of the Gantt chart.
 */
export class ProgressLineSettings extends ChildProperty<ProgressLineSettings> {
    /**
     * Specifies the status date used for the progress line.
     * Accepts a Date or a value that the Date constructor can parse.
     * The progress line is not displayed when this value is null or invalid.
     *
     * @default null
     */
    @Property(null)
    public statusDate: Date;
    /**
     * Specifies the stroke color of the progress line (any CSS color).
     * When not set, the theme color is used in the Gantt and #FF0000 in PDF export.
     *
     * @default null
     */
    @Property(null)
    public lineColor: string;
    /**
     * Specifies the stroke width of the progress line in pixels.
     * A value of 0 or less uses the default width of 2.
     *
     * @default 2
     */
    @Property(2)
    public lineWidth: number;
}
