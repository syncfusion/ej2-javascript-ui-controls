import { ChildProperty, Property, Complex, EventHandler, isNullOrUndefined, createElement, L10n, remove } from '@syncfusion/ej2-base';import { HeatMap } from '../heatmap';import { Rect, Size, removeElement } from './helper';import { ScrollbarPositionX, ScrollbarPositionY, ScrollSource } from './enum';import { IScrollEventArgs } from '../model/interface';import { Axis } from '../axis/axis';

/**
 * Interface for a class ScrollAxisSettings
 */
export interface ScrollAxisSettingsModel {

    /**
     * Enables or disables scrolling along the axis. It applies only when `scrollSettings.enable` is true.
     *
     * @default true
     */
    enable?: boolean;

}

/**
 * Interface for a class ScrollSettings
 */
export interface ScrollSettingsModel {

    /**
     * Enables or disables scrolling of the HeatMap cells. When enabled, scrollbars appear for axes whose cells overflow the
     * plot area.
     *
     * @default false
     */
    enable?: boolean;

    /**
     * Configures the scrolling options for the horizontal (X) axis.
     */
    horizontal?: ScrollAxisSettingsModel;

    /**
     * Configures the scrolling options for the vertical (Y) axis.
     */
    vertical?: ScrollAxisSettingsModel;

    /**
     * Specifies the width of each cell in pixels. Cells stretch to fill the available plot area when they require less space.
     *
     * @default 40
     */
    cellWidth?: number;

    /**
     * Specifies the height of each cell in pixels. Cells stretch to fill the available plot area when they require less space.
     *
     * @default 30
     */
    cellHeight?: number;

    /**
     * Specifies the thickness of the scrollbar track in pixels.
     *
     * @default 12
     */
    thickness?: number;

    /**
     * Specifies the horizontal scrollbar position.
     * * Top: Places the scrollbar above the plot area and axis labels.
     * * Bottom: Places the scrollbar below the plot area and axis labels.
     *
     * @default 'Bottom'
     */
    positionX?: ScrollbarPositionX;

    /**
     * Specifies the vertical scrollbar position.
     * * Left: Places the scrollbar to the left of the plot area and axis labels.
     * * Right: Places the scrollbar to the right of the plot area and axis labels.
     *
     * @default 'Right'
     */
    positionY?: ScrollbarPositionY;

    /**
     * Specifies the minimum length of the scrollbar thumb in pixels. Thumb resizing cannot reduce its length below this value.
     *
     * @default 24
     */
    minThumbSize?: number;

    /**
     * Specifies the scrollbar track color. Uses the theme color when not specified.
     *
     * @default ''
     */
    trackColor?: string;

    /**
     * Specifies the scrollbar thumb color. Uses the theme color when not specified.
     *
     * @default ''
     */
    thumbColor?: string;

}

/**
 * Interface for a class HeatMapScrollbar
 * @private
 */
export interface HeatMapScrollbarModel {

}