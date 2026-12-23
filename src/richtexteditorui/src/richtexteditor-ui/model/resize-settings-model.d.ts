import { ChildProperty, Property } from '@syncfusion/ej2-base';
import {ResizeDirection} from "./resize-settings";

/**
 * Interface for a class ResizeSettings
 */
export interface ResizeSettingsModel {

    /**
     * Specifies the axes along which the editor can be resized.
     *
     * @type {ResizeDirection}
     * @default 'vertical'
     */
    direction?: ResizeDirection;

    /**
     * Specifies the minimum width of the editor while resizing.
     *
     * @aspType string
     * @type {number | string}
     * @default null
     */
    minWidth?: number | string;

    /**
     * Specifies the maximum width of the editor while resizing.
     *
     * @aspType string
     * @type {number | string}
     * @default null
     */
    maxWidth?: number | string;

    /**
     * Specifies the minimum height of the editor while resizing.
     *
     * @aspType string
     * @type {number | string}
     * @default null
     */
    minHeight?: number | string;

    /**
     * Specifies the maximum height of the editor while resizing.
     *
     * @aspType string
     * @type {number | string}
     * @default null
     */
    maxHeight?: number | string;

}