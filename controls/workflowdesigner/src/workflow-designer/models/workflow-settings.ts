import { ChildProperty, Property } from '@syncfusion/ej2-base';
import { WorkflowTool } from './workflow-enums';

/**
 * Defines the canvas behavior of the Workflow Designer, including the selection tool, zoom limits,
 * grid lines and read-only mode.
 */
export class WorkflowCanvasSettings extends ChildProperty<WorkflowCanvasSettings> {
    /**
     * Defines the active canvas tool: `'SingleSelect'` selects one item at a time,
     * `'MultipleSelect'` allows several items to be selected, and `'ZoomPan'` pans the canvas.
     *
     * @default 'SingleSelect'
     */
    @Property('SingleSelect')
    public tool: WorkflowTool;

    /**
     * Defines the minimum zoom level of the canvas, where `1` is 100%.
     *
     * @default 0.2
     */
    @Property(0.2)
    public minZoom: number;

    /**
     * Defines the maximum zoom level of the canvas, where `1` is 100%.
     *
     * @default 30
     */
    @Property(30)
    public maxZoom: number;

    /**
     * Defines whether grid lines are displayed on the canvas.
     *
     * @default true
     */
    @Property(true)
    public showGridLines: boolean;

    /**
     * Defines whether the workflow is read-only. When `true`, users cannot change the workflow on the
     * canvas, and `clearWorkflow` has no effect.
     *
     * Read-only is a viewing mode, not a lock: `loadWorkflow` still replaces the workflow (so a
     * host can load what the user views), and runs can still be started. To prevent runs, hide the
     * Run toolbar item and don't call `runWorkflow`.
     *
     * While a run is in progress the canvas is locked the same way, without changing this value.
     *
     * @default false
     */
    @Property(false)
    public readOnly: boolean;
}
