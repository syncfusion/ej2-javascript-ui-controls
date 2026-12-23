import { Gantt } from '../gantt';
import { IGanttData } from '../interface';
import { isCountRequired } from '../utils';
import { getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager, Query, ReturnOption } from '@syncfusion/ej2-data';
import { ReturnType } from '@syncfusion/ej2-grids';
import { TaskProcessorClone } from './task-processor-clone';

/**
 * The data pipeline: maps the user's data source onto Gantt records, infers the
 * start/end/duration triplet, and computes taskbar geometry.
 *
 * One class split across thirteen files, still `extends DateProcessor` at the
 * bottom of the chain. Layer order follows the measured internal call graph so
 * every reference points downward:
 *
 *   TaskProcessorSegments        split-task segment ranges           (d0)
 *     TaskProcessorMapping       data source to record mapping       (d0)
 *       TaskProcessorValidation  duration, unit and date validation  (d0)
 *         TaskProcessorWidth     taskbar width and left              (d1)
 *           TaskProcessorTaskData  task data and custom columns      (d1)
 *             TaskProcessorWork    work, resources, baseline dates   (d1)
 *               TaskProcessorSchedule  scheduled values              (d2)
 *                 TaskProcessorLeftWidth  left/width composition     (d3)
 *                   TaskProcessorRecord   record creation            (d4)
 *                     TaskProcessorParent parent roll-up             (d5)
 *                       TaskProcessorCollection  record collection   (d6-7)
 *                         TaskProcessorClone     clone/prepare       (d8-9)
 *                           TaskProcessor        init and binding    (d10-12)
 *
 * Every member of every layer is inherited here, so all existing call sites,
 * `instanceof` checks and the published surface are unchanged.
 */
export class TaskProcessor extends TaskProcessorClone {
    constructor(parent: Gantt) {
        super(parent);
        this.recordIndex = 0;
        this.taskIds = {};
        this.hierarchyData = [];
        this.addEventListener();
    }

    private initDataSource(isChange?: boolean): void {
        const queryManager: Query = this.parent.query instanceof Query ? this.parent.query : new Query();
        queryManager.requiresCount();
        const dataManager: DataManager = this.parent.dataSource as DataManager;
        if (this.parent.loadChildOnDemand && this.parent.taskFields.hasChildMapping) {
            this.processTimeline();
            this.parent.renderGantt(isChange);
        } else {
            dataManager.executeQuery(queryManager).then((e: ReturnOption) => {
                this.dataArray = <Object[]>e.result;
                this.processTimeline();
                if (!this.parent.loadChildOnDemand || (this.parent.loadChildOnDemand && !(this.parent.taskFields.hasChildMapping))) {
                    this.cloneDataSource();
                }
                this.parent.renderGantt(isChange);
            }).catch((e: ReturnType) => {
                // Trigger action failure event
                this.parent.processTimeline();
                this.parent.renderGantt(isChange);
                this.parent.trigger('actionFailure', { error: e });
            });
        }
    }

    /**
     * @param {boolean} isChange .
     * @returns {void} .
     * @private
     */
    public checkDataBinding(isChange?: boolean): void {
        if (isChange) {
            // FIX #7b hardening: dataSource/timezone/durationUnit changes rebuild every record through
            // this method; clear the memoized end-date and calendar-context caches so the rebuild never
            // reads stale entries.
            this.endDateFromDurationCache.clear();
            this.calendarContextCache.clear();
            this.parent.flatData = [];
            this.parent.currentViewData = [];
            this.parent.updatedRecords = [];
            this.dataArray = [];
            this.taskIds = {};
            this.parent.ids = [];
            this.recordIndex = 0;
            this.hierarchyData = [];
            this.parent.predecessorsCollection = [];
            this.parent.treeGrid.parentData = [];
            this.parent.taskIds = [];
            if (this.parent.uniqueIDMap) {
                this.parent.uniqueIDMap.clear();
            }
            if (this.parent.flatRecordMap) {
                this.parent.flatRecordMap.clear();
            }
        }
        if (isNullOrUndefined(this.parent.dataSource)) {
            this.parent.dataSource = [];
            this.parent.processTimeline();
            this.parent.renderGantt(isChange);
        } else if (this.parent.dataSource instanceof DataManager) {
            this.initDataSource(isChange);
        } else {
            if (this.parent.dataSource instanceof Object && isCountRequired(this.parent)) {
                const ganttdata: Object[] = getValue('result', this.parent.dataSource);
                this.dataArray = ganttdata;
            } else {
                this.dataArray = this.parent.dataSource as object[];
            }
            this.processTimeline();
            this.cloneDataSource();
            this.parent.renderGantt(isChange);
        }
        this.parent.flatData.map((data: IGanttData) => {
            this.parent.chartRowsModule.updateSegment(data.ganttProperties.segments, data.ganttProperties.taskId);
        });
        return;
    }

    private addEventListener(): void {
        this.parent.on('beforeDataManipulate', this.checkDataBinding.bind(this));
    }
}
