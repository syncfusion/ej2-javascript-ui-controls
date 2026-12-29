import { ProjectCalendarModel } from '../../models/models';
import { CalendarContext } from '../calendar-context';
import { IGanttData, ITaskData } from '../interface';
import { extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager, Query } from '@syncfusion/ej2-data';
import { TaskProcessorCollection } from './task-processor-collection';

/**
 * Cloning and preparing the data source before processing. Depths 8-9.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 */
export abstract class TaskProcessorClone extends TaskProcessorCollection {
    /**
     * @returns {void} .
     * @private
     */
    public reUpdateGanttData(): void {
        if (this.parent.flatData.length > 0) {
            let data: ITaskData;
            let ganttData: IGanttData;
            this.parent.secondsPerDay = this.getSecondsPerDay();
            CalendarContext.invalidateSchedulingWindow(this.parent);
            // FIX #8: reUpdateGanttData runs when calendar/working-time settings change, so the
            // per-calendar context cache must be cleared here to guarantee fresh contexts.
            this.calendarContextCache.clear();
            this.endDateFromDurationCache.clear();
            // The source-record index is built once per pass. setStartDate used to re-traverse and
            // re-flatten the whole data source for every record, which made a single calendar
            // change O(N^2); the index turns that lookup into an O(1) read per record.
            let sourceRecordMap: Map<Object, Object> = null;
            let isSourceRecordMapBuilt: boolean = false;
            for (let index: number = 0; index < this.parent.flatData.length; index++) {
                data = this.parent.flatData[index as number].taskData;
                ganttData = this.parent.flatData[index as number];
                if (!isNullOrUndefined(this.parent.taskFields.duration)) {
                    this.setRecordDuration(ganttData, this.parent.taskFields.duration);
                }
                const calendarModel: ProjectCalendarModel = this.parent.calendarModule.getCalendarById(
                    ganttData.ganttProperties.calendarId
                );
                const context: CalendarContext = this.getCachedCalendarContext(calendarModel);
                this.parent.setRecordValue('calendarContext', context, ganttData.ganttProperties, true);
                if (this.parent.isLoad) {
                    if (!isSourceRecordMapBuilt) {
                        sourceRecordMap = this.getSourceRecordMap();
                        isSourceRecordMapBuilt = true;
                    }
                    this.setStartDate(ganttData, sourceRecordMap);
                }
                this.calculateScheduledValues(ganttData, data, false);
            }
            this.updateGanttData();
        }
    }

    /**
     * Function to manipulate data-source
     *
     * @param {object[]} data .
     * @returns {void} .
     * @hidden
     */
    protected prepareDataSource(data: Object[]): void {
        this.prepareRecordCollection(data, 0);
        // FIX #7a: deep-cloning the entire built record set for initialLoadData cost ~1.1s on 100k
        // records although nothing in the library reads it (grep-verified; declaration + api.json only).
        // Assign the live reference to skip the full-graph clone.
        this.parent.initialLoadData = this.parent.flatData;
        this.parent.initialLoadData = extend({}, {}, this.parent.flatData, true);
        if (!this.parent.autoCalculateDateScheduling || (this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
            this.parent.taskFields.hasChildMapping)) {
            this.parent.dataMap = this.parent.flatData.reduce(
                (map: Map<string, IGanttData>, val: IGanttData): Map<string, IGanttData> => {
                    map.set(val.uniqueID, val);
                    return map;
                },
                new Map<string, IGanttData>()
            );
        }
        // Method to maintain the shared task uniqueIds
        if (this.parent.viewType === 'ResourceView') {
            this.calculateSharedTaskUniqueIds();
        }
        if (this.parent.taskFields.dependency && this.parent.predecessorModule) {
            this.parent.predecessorModule.ensurePredecessorCollection();
        }
    }

    public cloneDataSource(): void {
        const taskIdMapping: string = this.parent.taskFields.id;
        const parentIdMapping: string = this.parent.taskFields.parentID;
        let hierarchicalData: Object[] = [];
        if (!isNullOrUndefined(taskIdMapping) && !isNullOrUndefined(parentIdMapping)) {
            const data: object[] = [];
            let tempDataArray: Object[];
            if (this.parent.loadChildOnDemand && this.parent.taskFields.hasChildMapping && !this.parent.enableVirtualization) {
                // FIX #5: JSON deep clone swapped for extend() shallow clone (faster for large arrays)
                tempDataArray = this.dataArray.map((item: Object) => extend({}, {}, item, true));
            }
            for (let i: number = 0; i < this.dataArray.length; i++) {
                const tempData: Object = this.dataArray[i as number];
                if (tempData['parentItem']) {
                    delete tempData['parentItem'];
                }
                data.push(extend({}, {}, tempData, true));
                if (!isNullOrUndefined(tempData[taskIdMapping as string])) {
                    const taskId: string = tempData[taskIdMapping as string].toString();
                    this.taskIds[taskId as string] = i;
                }
            }
            if (!this.parent.taskFields.child) {
                this.parent.setProperties({ taskFields: { child: 'Children' } }, true);
            }
            if (!isNullOrUndefined(tempDataArray)) {
                this.constructDataSource(this.dataArray);
                this.dataArray = tempDataArray;
            } else {
                this.constructDataSource(data);
            }
            hierarchicalData = this.hierarchyData;
        } else {
            hierarchicalData = this.dataArray;
        }
        if (this.parent.taskFields.segmentId) {
            this.segmentCollection = new DataManager(this.parent.segmentData).executeLocal(new Query()
                .group(this.parent.taskFields.segmentId));
            if (!this.parent.taskFields.segments) {
                this.parent.taskFields.segments = 'Segments';
            }
        }
        if (this.parent.viewType !== 'ProjectView') {
            const resources: Object[] = extend([], [], this.parent.resources, true) as Object[];
            const unassignedTasks: Object[] = [];
            this.constructResourceViewDataSource(resources, hierarchicalData, unassignedTasks);
            if (unassignedTasks.length > 0) {
                const record: Object = {};
                const resourceName: string = this.parent.resourceFields.name || 'resourceName';
                record[this.parent.resourceFields.id] = 0;
                record[resourceName as string] = this.parent.localeObj.getConstant('unassignedTask');
                record[this.parent.taskFields.child] = unassignedTasks;
                resources.push(record);
            }
            hierarchicalData = resources;
        }
        this.prepareDataSource(hierarchicalData);
    }
}
