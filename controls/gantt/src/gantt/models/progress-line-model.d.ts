import { Property, ChildProperty } from '@syncfusion/ej2-base';

/**
 * Interface for a class ProgressLineSettings
 */
export interface ProgressLineSettingsModel {

    /**
     * Specifies the status date used for the progress line.
     * Accepts a Date or a value that the Date constructor can parse.
     * The progress line is not displayed when this value is null or invalid.
     *
     * @default null
     */
    statusDate?: Date;

    /**
     * Specifies the stroke color of the progress line (any CSS color).
     * When not set, the theme color is used in the Gantt and #FF0000 in PDF export.
     *
     * @default null
     */
    lineColor?: string;

    /**
     * Specifies the stroke width of the progress line in pixels.
     * A value of 0 or less uses the default width of 2.
     *
     * @default 2
     */
    lineWidth?: number;

}