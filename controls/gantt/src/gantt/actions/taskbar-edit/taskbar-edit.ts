import { Gantt } from '../../base/gantt';
import { EditTooltip } from '../../renderer/edit-tooltip';
import { TaskbarEditDrag } from './taskbar-edit-drag';

/**
 * Taskbar editing: drag, resize, progress-resize and connector-point drag on
 * the chart side, and the events they raise.
 *
 * One class split across ten files, still `extends DateProcessor` at the
 * bottom of the chain. Layer order follows the measured internal call graph so
 * every reference points downward:
 *
 *   TaskbarEditDom          elements, classes, borders, coordinates   (d0)
 *     TaskbarEditGeometry   segment, duration and DST arithmetic      (d0)
 *       TaskbarEditPosition item positioning and the false line       (d1)
 *         TaskbarEditResize   resize and drop-position handling       (d2)
 *           TaskbarEditEvents dependency and taskbarEdited events     (d2)
 *             TaskbarEditRoundOff  round-off and edit-element update  (d3)
 *               TaskbarEditMouse   mouse down/up and split drag       (d4)
 *                 TaskbarEditAction  the editing action itself        (d5-6)
 *                   TaskbarEditDrag  mouse move and click             (d7)
 *                     TaskbarEdit    wiring and teardown              (d8-9)
 *
 * Every member of every layer is inherited here, so all existing call sites,
 * `instanceof` checks and the published surface are unchanged.
 */
export class TaskbarEdit extends TaskbarEditDrag {
    constructor(ganttObj?: Gantt) {
        super(ganttObj);
        this.parent = ganttObj;
        this.initPublicProp();
        this.wireEvents();
        this.editTooltip = new EditTooltip(this.parent, this);
    }

    private unWireEvents(): void {
        if (this.parent.isDestroyed) {
            return;
        }
        this.parent.off('chartMouseDown', this.mouseDownHandler);
        this.parent.off('chartMouseUp', this.mouseUpHandler);
        this.parent.off('chartMouseLeave', this.mouseLeaveHandler);
        this.parent.off('chartMouseMove', this.mouseMoveAction);
        this.parent.off('chartMouseClick', this.mouseClickHandler);
    }

    private wireEvents(): void {
        this.parent.on('chartMouseDown', this.mouseDownHandler, this);
        this.parent.on('chartMouseUp', this.mouseUpHandler, this);
        this.parent.on('chartMouseLeave', this.mouseLeaveHandler, this);
        this.parent.on('chartMouseMove', this.mouseMoveAction, this);
        this.parent.on('chartMouseClick', this.mouseClickHandler, this);
    }

    /**
     * @returns {void} .
     * @private
     */
    public destroy(): void {
        this.unWireEvents();
        this.stopScrollTimer();
        this.parent.editModule.taskbarEditModule = undefined;
    }
}
