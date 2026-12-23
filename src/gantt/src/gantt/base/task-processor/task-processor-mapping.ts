import { ProjectCalendarModel, ColumnModel, ResourceFieldsModel, TaskFieldsModel } from '../../models/models';
import { Gantt } from '../gantt';
import { CalendarContext } from '../calendar-context';
import { IGanttData, IIndicator, IParent } from '../interface';
import { extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager, Group, Query } from '@syncfusion/ej2-data';
import { TaskProcessorSegments } from './task-processor-segments';

/**
 * Mapping the user data source onto Gantt records, including resources. Depth 0.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 */
export abstract class TaskProcessorMapping extends TaskProcessorSegments {
    /**
     * Method to update the task data resource values
     *
     * @param {IGanttData} ganttData .
     * @returns {void} .
     */
    protected updateTaskDataResource(ganttData: IGanttData): void {
        const resourceData: Object[] = ganttData.ganttProperties.resourceInfo;
        let preTaskResources: Object[] = ganttData.taskData[this.parent.taskFields.resourceInfo];
        if (typeof (preTaskResources) === 'string') {
            preTaskResources = [parseInt(ganttData.taskData[this.parent.taskFields.resourceInfo], 10)];
        }
        const resourceSettings: ResourceFieldsModel = this.parent.resourceFields;
        if (isNullOrUndefined(preTaskResources)) {
            ganttData.taskData[this.parent.taskFields.resourceInfo] = resourceData;
        } else if (resourceData && resourceData.length) {
            for (let i: number = 0; i < resourceData.length; i++) {
                let isAdded: boolean = false;
                if (typeof(preTaskResources) === 'string') {
                    if (typeof preTaskResources === 'string') {
                        if ((preTaskResources) === (resourceData[i as number][resourceSettings.name])) {
                            preTaskResources = resourceData[i as number][resourceSettings.name];
                            isAdded = true;
                            break;
                        }
                    }
                } else {
                    for (let j: number = 0; j < preTaskResources.length; j++) {
                        if (typeof preTaskResources[j as number] === 'number' || typeof preTaskResources[j as number] === 'string') {
                            if (parseInt(preTaskResources[j as number] as string, 10) ===
                                parseInt(resourceData[i as number][resourceSettings.id], 10)) {
                                preTaskResources[j as number] = resourceData[i as number];
                                isAdded = true;
                                break;
                            }
                        } else if (preTaskResources[j as number][resourceSettings.id] === resourceData[i as number][resourceSettings.id] && typeof preTaskResources[j as number] !== 'number') {
                            preTaskResources[j as number] = extend({}, preTaskResources[j as number], resourceData[i as number], true);
                            isAdded = true;
                            break;
                        }
                    }
                }
                if (!isAdded) {
                    if (typeof (preTaskResources) === 'string') {
                        preTaskResources = resourceData[i as number][resourceSettings.name];
                    } else {
                        preTaskResources.push(resourceData[i as number]);
                    }

                }
            }
            const data: IGanttData[] = [];
            if (!isNullOrUndefined(preTaskResources)) {
                if (typeof(preTaskResources) !== 'string') {
                    for (let k: number = 0; k < preTaskResources.length; k++) {
                        resourceData.filter((resourceInfo: Object) => {
                            if (resourceInfo[resourceSettings.id] === preTaskResources[k as number][resourceSettings.id]
                                && data.indexOf(preTaskResources[k as number]) === -1) {
                                data.push(preTaskResources[k as number]);
                            }
                        });
                    }
                    this.parent.setRecordValue('taskData.' + this.parent.taskFields.resourceInfo, data, ganttData);
                } else {
                    this.parent.setRecordValue('taskData.' + this.parent.taskFields.resourceInfo, preTaskResources, ganttData);
                }
            }
        } else {
            this.parent.setRecordValue('taskData.' + this.parent.taskFields.resourceInfo, [], ganttData);
        }
    }

    /**
     * @param {object[]} resources .
     * @param {object[]} data .
     * @param {object[]} unassignedTasks .
     * @returns {void} .
     *
     */
    protected constructResourceViewDataSource(resources: Object[], data: Object[], unassignedTasks: Object[]): void {
        for (let i: number = 0; i < data.length; i++) {
            const tempData: Object = data[i as number];
            const child: string = this.parent.taskFields.child !== null ? this.parent.taskFields.child : this.parent.taskFields.child = 'Children';
            const resourceData: [] = tempData && tempData[this.parent.taskFields.resourceInfo];
            const resourceIdMapping: string = this.parent.resourceFields.id;
            if ((!tempData[child as string]  || tempData[child as string].length === 0) && resourceData && resourceData.length) {
                if (typeof(resourceData) === 'string') {
                    this.isResourceString = true;
                    const id: string = resourceData;
                    for (let j: number = 0; j < resources.length; j++) {
                        if (resources[j as number][resourceIdMapping as string].toString() === id.toString()) {
                            if (resources[j as number][child as string]) {
                                resources[j as number][child as string].push(tempData);
                            } else {
                                resources[j as number][child as string] = [tempData];
                            }
                            break;
                        }
                    }
                } else {
                    resourceData.forEach((resource: number | object) => {
                        const id: string = (typeof resource === 'object') ? resource[resourceIdMapping as string] :
                            resource;
                        for (let j: number = 0; j < resources.length; j++) {
                            if (resources[j as number][resourceIdMapping as string].toString() === id.toString()) {
                                if (resources[j as number][child as string]) {
                                    resources[j as number][child as string].push(tempData);
                                } else {
                                    resources[j as number][child as string] = [tempData];
                                }
                                break;
                            }
                        }
                    });
                }
            } else if (!tempData[child as string] || (tempData[child as string] && tempData[child as string].length === 0)) {
                unassignedTasks.push(tempData);
            }
            if (tempData[this.parent.taskFields.child] && tempData[this.parent.taskFields.child].length) {
                this.constructResourceViewDataSource(resources, tempData[this.parent.taskFields.child], unassignedTasks);
            }
        }
    }

    /**
     * Method to update custom field values in gantt record
     *
     * @param {object} data .
     * @param {IGanttData} ganttRecord .
     * @param {boolean} [isLoad] .
     * @returns {void} .
     */
    protected addCustomFieldValue(data: Object, ganttRecord: IGanttData, isLoad?: boolean): void {
        const columns: ColumnModel[] = this.parent.ganttColumns;
        const length: number = columns.length;
        if (length) {
            for (let i: number = 0; i < length; i++) {
                const column: ColumnModel = columns[i as number];
                const fieldName: string = ganttRecord[column.field];
                if (fieldName === undefined) {
                    if (isLoad) {
                        // Direct assignment during load for better performance
                        ganttRecord[column.field] = data[column.field] !== undefined ? data[column.field] : null;
                    } else {
                        // Use setRecordValue for normal operations (triggers events, validation, etc.)
                        this.parent.setRecordValue(column.field, data[column.field], ganttRecord);
                    }
                }
            }
        }
        const calendarField: string = this.parent.taskFields.calendarId;
        if (calendarField) {
            const calendarValue: string = data[calendarField as string];
            if (calendarValue !== undefined) {
                if (isLoad) {
                    ganttRecord[calendarField as string] = calendarValue;
                } else {
                    this.parent.setRecordValue(calendarField, calendarValue, ganttRecord);
                }
            }
        }
    }

    protected addTaskData(ganttData: IGanttData, data: Object, isLoad: boolean): void {
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        const dataManager: Object[] | DataManager | Object = this.parent.dataSource;
        if (isLoad) {
            if (taskSettings.parentID || (dataManager instanceof DataManager &&
                dataManager.dataSource.json && dataManager.dataSource.offline)) {
                if (taskSettings.parentID) {
                    const id: string = data[taskSettings.id];
                    const index: number = this.taskIds[id.toString()];
                    const tempData: object = (index > -1) ? this.dataArray[index as number] : {};
                    if (!isNullOrUndefined(this.parent.taskFields.segmentId)) {
                        const segmentDataCollection: Object[] = this.segmentCollection.
                            filter((x: Group) => x.key === tempData[this.parent.taskFields.id]);
                        if (segmentDataCollection.length > 0) {
                            tempData[this.parent.taskFields.segments] = (segmentDataCollection as Group)[0].items;
                        }
                    }
                    this.parent.setRecordValue('taskData', tempData, ganttData);
                } else {
                    this.parent.setRecordValue('taskData', data, ganttData);
                }
            } else {
                this.parent.setRecordValue('taskData', data, ganttData);
            }
        } else {
            this.parent.setRecordValue('taskData', data, ganttData);
        }
    }

    protected calculateSharedTaskUniqueIds(): void {
        for (let i: number = 0; i < this.parent.getTaskIds().length; i++) {
            const value: string[] = [];
            value[0] = this.parent.getTaskIds()[i as number][0];
            value[1] = this.parent.getTaskIds()[i as number].slice(1);
            if (value[0] !== 'R') {
                const sharedRecords: IGanttData[] = [];
                const ids: string[] = [];
                this.parent.flatData.filter((data: IGanttData) => {
                    if (data.ganttProperties.taskId.toString() === value[1] && data.level !== 0) {
                        ids.push(data.ganttProperties.rowUniqueID);
                        sharedRecords.push(data);
                    }
                });
                for (let j: number = 0; j < sharedRecords.length; j++) {
                    sharedRecords[j as number].ganttProperties.sharedTaskUniqueIds = ids;
                }
            }
        }
    }

    protected dataReorder(flatCollection: Object[], rootCollection: Object[]): Object[] {
        if (flatCollection.length === 0 || rootCollection.length === 0) {
            return [];
        }
        const result: Object[] = [];
        const rootSet: Set<Object> = new Set(rootCollection);
        let i: number = 0;
        while (i < flatCollection.length && rootSet.size > 0) {
            const currentItem: Object = flatCollection[i as number];
            if (rootSet.has(currentItem)) {
                result.push(currentItem);
                rootSet.delete(currentItem);
                flatCollection.splice(i, 1);
            } else {
                i++;
            }
        }
        return result;
    }

    public setDataSource(data: Object | Object[] | DataManager): Object[] {
        let dataArray: Object[];
        const createData: Object[] = [];
        if (Array.isArray(data)) {
            dataArray = data;
        }
        const length: number = dataArray.length;
        for (let i: number = 0; i < length; i++) {
            const record: Object = data[i as number];
            createData.push(record);
            if (!(isNullOrUndefined(data[i as number][this.parent.taskFields.child as string]))) {
                this.setDataSource(data[i as number][this.parent.taskFields.child as string]);

            }
        }
        return createData;
    }

    /**
     * To set resource unit in Gantt record
     *
     * @param {object[]} resourceData .
     * @returns {void} .
     * @private
     */
    public updateResourceUnit(resourceData: Object[]): void {
        const resourceUnit: string = this.parent.resourceFields.unit;
        if (!isNullOrUndefined(resourceUnit)) {
            const length: number = resourceData.length;
            let index: number;
            for (index = 0; index < length; index++) {
                if (isNullOrUndefined(resourceData[index as number][resourceUnit as string])) {
                    resourceData[index as number][resourceUnit as string] = 100;
                }
            }
        }
    }

    protected fetchResources(ganttData: IGanttData): Object[] {
        if ((this.parent.editModule && this.parent.editModule.dialogModule &&
             (this.parent.editModule.dialogModule['isFromAddDialog'] || this.parent.editModule.dialogModule['isFromEditDialog']))) {
            return this.parent.editModule.dialogModule.ganttResources;
        }
        else {
            return ganttData.ganttProperties.resourceInfo;
        }
    }

    /**
     *
     * @param {IGanttData} parent .
     * @returns {IParent} .
     * @private
     */
    public getCloneParent(parent: IGanttData): IParent {
        if (!isNullOrUndefined(parent)) {
            const cloneParent: IParent = {};
            cloneParent.uniqueID = parent.uniqueID;
            cloneParent.expanded = parent.expanded;
            cloneParent.level = parent.level;
            cloneParent.index = parent.index;
            cloneParent.taskId = parent.ganttProperties.rowUniqueID;
            return cloneParent;
        } else {
            return null;
        }
    }

    protected updateExpandStateMappingValue(ganttData: IGanttData, data: Object): void {
        const expandStateMapping: string = this.parent.taskFields.expandState;
        const mappingValue: string = data[expandStateMapping as string];
        let updatableValue: boolean;
        if (expandStateMapping && ganttData.hasChildRecords) {
            if (!isNullOrUndefined(mappingValue)) {
                updatableValue = mappingValue.toString() === 'true' ? true : false;
                if (this.parent.loadChildOnDemand && this.parent.taskFields.hasChildMapping && !this.parent.enableVirtualization && (data as Record<string, any>)['expanded']) {
                    updatableValue = true;
                }
            } else if (isNullOrUndefined(mappingValue) && !this.parent.collapseAllParentTasks) {
                updatableValue = true;
            } else if (isNullOrUndefined(mappingValue) && this.parent.collapseAllParentTasks) {
                updatableValue = false;
            }
            this.parent.setRecordValue('taskData.' + expandStateMapping, updatableValue, ganttData);
            this.parent.setRecordValue(expandStateMapping, updatableValue, ganttData);
            this.parent.setRecordValue('expanded', updatableValue, ganttData);
        }
    }

    protected getGanttUid (prefix: string): string {
        return `${prefix}${this.uid++}`;
    }

    /**
     * Returns a cached CalendarContext for the given calendar model.
     * FIX #8: CalendarContext construction rebuilds holiday/exception collections on every call;
     * createRecord invoked it once per record, rebuilding identical contexts O(n) times during load.
     * Contexts are read-only after construction, so one instance per calendar model is safe.
     * The cache is cleared in reUpdateGanttData so calendar/holiday changes always take effect.
     *
     * @param {Object} calendarModel - The calendar model for which to get (or build) the context.
     * @returns {Calendar} The shared CalendarContext instance.
     * @private
     */
    public getCachedCalendarContext(calendarModel: Object): CalendarContext {
        if (!this.calendarContextCache.has(calendarModel)) {
            this.calendarContextCache.set(
                calendarModel, new CalendarContext(this.parent, calendarModel as ProjectCalendarModel));
        }
        return this.calendarContextCache.get(calendarModel);
    }

    /**
     * Sort resource child records based on start date
     *
     * @param {IGanttData} resourceTask .
     * @returns {IGanttData} .
     * @private
     */
    public setSortedChildTasks(resourceTask: IGanttData): IGanttData[] {
        let sortedRecords: IGanttData[] = [];
        sortedRecords = new DataManager(resourceTask.childRecords).executeLocal(new Query()
            .sortBy(this.parent.taskFields.startDate, 'Ascending'));
        return sortedRecords;
    }

    /**
     * Normalizes the `date` field of each indicator entry from a string to a `Date` object.
     *
     * @param {IIndicator[]} indicators - Raw indicator array from the data source.
     * @returns {IIndicator[]} The same array with each `date` replaced by a parsed `Date`.
     * @private
     */
    public normalizeIndicators(indicators: IIndicator[]): IIndicator[] {
        if (!isNullOrUndefined(indicators) && indicators.length > 0) {
            for (let i: number = 0; i < indicators.length; i++) {
                if (!isNullOrUndefined(indicators[i as number].date)) {
                    indicators[i as number].date = this.getDateFromFormat(indicators[i as number].date as string | Date, true);
                }
            }
        }
        return indicators;
    }
}
