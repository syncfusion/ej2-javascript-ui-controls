import { Property, ChildProperty } from '@syncfusion/ej2-base';

/**
 * Interface for a class TooltipSettings
 */
export interface TooltipSettingsModel {

    /**
     * Enables or disables tooltip of Gantt element.
     *
     * @default true
     */
    showTooltip?: boolean;

    /**
     * Specifies whether the taskbar tooltip shows the values of the hovered segment of a split task
     * instead of the values of the whole task.
     *
     * When enabled, hovering or tapping a segment shows that segment's start date, end date,
     * duration and progress. Hovering the gap between two segments shows the task tooltip.
     * The hovered segment is available as `segment` in the `taskbar` template and as
     * `args.data.segment` in the `beforeTooltipRender` event.
     *
     * Takes effect only when `showTooltip` is true and the task has segments mapped through
     * `taskFields.segments`. For other tasks, the task tooltip is shown.
     *
     * @default false
     */
    showSegmentTooltip?: boolean;

    /**
     * Defines tooltip template for taskbar elements.
     *
     * @default null
     * @aspType string
     */
    taskbar?: string | Function;

    /**
     * Defines template for baseline tooltip element.
     *
     * @default null
     * @aspType string
     */
    baseline?: string | Function;

    /**
     * Defines template for dependency line tooltip.
     *
     * @default null
     * @aspType string
     */
    connectorLine?: string | Function;

    /**
     * Defines tooltip template for taskbar editing action.
     *
     * @default null
     * @aspType string
     */
    editing?: string | Function;

    /**
     * Defines template for timeLine tooltip element.
     *
     * @default null
     * @aspType string
     */
    timeline?: string | Function;

    /**
     * Defines the template for the S-Curve tooltip.
     * The template receives the hovered point: field, name, date, percentage and value.
     *
     * @default null
     * @aspType string
     */
    sCurve?: string | Function;

}