import { CalendarContext } from '../../base/calendar-context';
import { CObject, ConstraintType } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IDependencyEditData, IGanttData, IPredecessor, ITaskData } from '../../base/interface';
import { getUid } from '../../base/utils';
import { ResourceFieldsModel, TaskFieldsModel } from '../../models/models';
import { extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataUtil } from '@syncfusion/ej2-data';
import { RowSelectEventArgs } from '@syncfusion/ej2-grids';
import { TreeGrid } from '@syncfusion/ej2-treegrid';
import { EJ2Instance, IPreData } from './dialog-edit-interface';
import { DialogEditValidation } from './dialog-edit-validation';

/**
 * Schedule, constraint, dependency and resource field primitives. Depth 0.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditTaskFields extends DialogEditValidation {
    protected updateScheduleProperties(fromRecord: IGanttData, toRecord: IGanttData): void {
        this.parent.setRecordValue('startDate', fromRecord.ganttProperties.startDate, toRecord.ganttProperties, true);
        this.parent.setRecordValue('endDate', fromRecord.ganttProperties.endDate, toRecord.ganttProperties, true);
        this.parent.setRecordValue('duration', fromRecord.ganttProperties.duration, toRecord.ganttProperties, true);
        this.parent.setRecordValue('baselineDuration', fromRecord.ganttProperties.baselineDuration, toRecord.ganttProperties, true);
        this.parent.setRecordValue('baselineStartDate', fromRecord.ganttProperties.baselineStartDate, toRecord.ganttProperties, true);
        this.parent.setRecordValue('baselineEndDate', fromRecord.ganttProperties.baselineEndDate, toRecord.ganttProperties, true);
        this.parent.setRecordValue('durationUnit', fromRecord.ganttProperties.durationUnit, toRecord.ganttProperties, true);
        this.parent.setRecordValue('work', fromRecord.ganttProperties.work, toRecord.ganttProperties, true);
        this.parent.setRecordValue('type', fromRecord.ganttProperties.taskType, toRecord.ganttProperties, true);
        this.parent.setRecordValue('taskType', fromRecord.ganttProperties.taskType, toRecord.ganttProperties, true);
        this.parent.setRecordValue('resourceNames', fromRecord.ganttProperties.resourceNames, toRecord.ganttProperties, true);
        this.parent.setRecordValue('resourceInfo', fromRecord.ganttProperties.resourceInfo, toRecord.ganttProperties, true);
        if (!isNullOrUndefined(this.parent.taskFields.startDate)) {
            this.parent.dataOperation.updateMappingData(toRecord, 'startDate');
        }
        if (!isNullOrUndefined(this.parent.taskFields.endDate)) {
            this.parent.dataOperation.updateMappingData(toRecord, 'endDate');
        }
        if (!isNullOrUndefined(this.parent.taskFields.duration)) {
            this.parent.dataOperation.updateMappingData(toRecord, 'duration');
            this.parent.setRecordValue('durationUnit', fromRecord.ganttProperties.durationUnit, this.rowData, true);
            const isMilestone: boolean = this.rowData.ganttProperties.duration === 0 ? true : false;
            this.parent.setRecordValue('isMilestone', isMilestone, toRecord.ganttProperties, true);
            // To update the isMilestone mapping property based on ganttProperties, while dialog-edit
            if (!isNullOrUndefined(this.parent.taskFields.milestone)) {
                toRecord[this.parent.taskFields.milestone] = isMilestone;
            }
        }
        if (!isNullOrUndefined(this.parent.taskFields.baselineDuration)) {
            this.parent.dataOperation.updateMappingData(toRecord, 'baselineDuration');
        }
        if (!isNullOrUndefined(this.parent.taskFields.work)) {
            this.parent.dataOperation.updateMappingData(this.rowData, 'work');
        }
        if (!isNullOrUndefined(this.parent.taskFields.manual)) {
            this.parent.dataOperation.updateMappingData(this.rowData, 'manual');
        }
        if (!isNullOrUndefined(this.parent.taskFields.type)) {
            this.parent.dataOperation.updateMappingData(this.rowData, 'type');
        }
        if (!isNullOrUndefined(this.parent.taskFields.resourceInfo)) {
            this.parent.dataOperation.updateMappingData(this.rowData, 'resourceInfo');
        }
    }

    protected setConstraintDateBasedOnType(
        currentDate: Date | undefined,
        constraintType: number,
        constraintDateElement: HTMLElement | null,
        startDate: Date,
        endDate: Date
    ): void {
        if (!currentDate && constraintDateElement) {
            switch (constraintType) {
            case ConstraintType.StartNoEarlierThan:
            case ConstraintType.StartNoLaterThan:
            case ConstraintType.MustStartOn:
                constraintDateElement['value'] = new Date(startDate);
                break;
            case ConstraintType.FinishNoEarlierThan:
            case ConstraintType.FinishNoLaterThan:
            case ConstraintType.MustFinishOn:
                constraintDateElement['value'] = new Date(endDate);
                break;
            }
        }
    }

    protected updateConstraintDate(ganttProp: ITaskData, currentData: IGanttData): void {
        const constraintType: ConstraintType = ganttProp.constraintType;
        if (
            constraintType === ConstraintType.StartNoEarlierThan ||
            constraintType === ConstraintType.StartNoLaterThan
        ) {
            this.parent.setRecordValue('constraintDate', ganttProp.startDate, ganttProp, true);
        } else if (
            constraintType === ConstraintType.FinishNoEarlierThan ||
            constraintType === ConstraintType.FinishNoLaterThan
        ) {
            this.parent.setRecordValue('constraintDate', ganttProp.endDate, ganttProp, true);
        }
        this.parent.dataOperation.updateMappingData(currentData, 'constraintDate');
    }

    protected getConstraintDateElement(ganttId: string, columnName: string, taskField: TaskFieldsModel): Element | null {
        if (columnName === taskField.constraintDate) {
            for (const item of this.beforeOpenArgs.tabModel['items']) {
                if (item.header.text === 'Advanced') {
                    return item.content.querySelector('#' + ganttId + columnName);
                }
            }
        }
        return null;
    }

    /**
     *
     * @returns {Date} .
     * @private
     */
    public getMinimumStartDate(): Date {
        let minDate: Date = DataUtil.aggregates.min(this.parent.flatData, 'ganttProperties.startDate');
        if (!isNullOrUndefined(minDate)) {
            minDate = new Date(minDate.getTime());
        } else {
            minDate = new Date(this.parent.timelineModule.timelineStartDate.getTime());
        }
        minDate = this.parent.dateValidationModule.checkStartDate(minDate);
        return new Date(minDate.getTime());
    }

    protected calculateSegmentDuration(
        sDate: Date,
        eDate: Date,
        rowData: ITaskData,
        beforeOpenArgs: CObject
    ): number {
        if (sDate.getTime() === eDate.getTime()) {
            return 1;
        } else {
            const calendarContext: CalendarContext = (beforeOpenArgs.rowData as IGanttData).ganttProperties
                ? (beforeOpenArgs.rowData as IGanttData).ganttProperties.calendarContext
                : this.parent.defaultCalendarContext;
            return this.parent.dataOperation.getDuration(
                sDate,
                eDate,
                rowData.durationUnit,
                true,
                false,
                true,
                calendarContext
            );
        }
    }

    protected validSuccessorTasks(data: IGanttData, ids: string[], idCollection: IDependencyEditData[]): void {
        const ganttProp: ITaskData = data.ganttProperties;
        if (ganttProp.predecessor && ganttProp.predecessor.length > 0) {
            const predecessor: IPredecessor[] = ganttProp.predecessor;
            const fromId: string = this.parent.viewType === 'ResourceView' ? ganttProp.taskId.toString() : ganttProp.rowUniqueID.toString();
            predecessor.forEach((item: IPredecessor) => {
                if (item.from.toString() === fromId) {
                    const toId: string = item.to; let idIndex: number = -1;
                    idIndex = ids.indexOf(toId);
                    if (idIndex > -1) {
                        ids.splice(idIndex, 1);
                        idCollection.splice(idIndex, 1);
                    }
                    const ganttData: IGanttData = this.parent.connectorLineModule.getRecordByID(toId);
                    let isIdInclude: boolean = true;
                    for (const item of this.processedId) {
                        if (item.id === ganttData.ganttProperties.taskId) {
                            if (Array.isArray(item.value) && Array.isArray(ganttData.ganttProperties.predecessor)) {
                                if (item.value.length === ganttData.ganttProperties.predecessor.length) {
                                    let arraysMatch: boolean = true;
                                    for (let i: number = 0; i < item.value.length; i++) {
                                        if (item.value[i as number] !== ganttData.ganttProperties.predecessor[i as number]) {
                                            arraysMatch = false;
                                            break;
                                        }
                                    }
                                    if (arraysMatch) {
                                        isIdInclude = false;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                    if (isIdInclude) {
                        this.processedId.push({ id: ganttData.ganttProperties.taskId, value: ganttData.ganttProperties.predecessor });
                        this.validSuccessorTasks(ganttData, ids, idCollection);
                    }
                }
            });
        }
    }

    protected predecessorEditCollection(ganttData: IGanttData): IPreData[] {
        const preDataCollection: IPreData[] = [];
        const ganttProp: ITaskData = ganttData.ganttProperties;
        if (this.isEdit && !isNullOrUndefined(this.parent.taskFields.dependency) && !isNullOrUndefined(ganttData) &&
            !isNullOrUndefined(ganttProp.predecessor)) {
            const predecessor: IPredecessor[] = ganttProp.predecessor;
            const idCollection: IDependencyEditData[] = this.preTableCollection;
            for (let i: number = 0; i < predecessor.length; i++) {
                const from: string = predecessor[i as number].from.toString();
                const preData: IPreData = {};
                const taskID: string = this.parent.viewType === 'ResourceView' ? ganttProp.taskId : ganttProp.rowUniqueID;
                if (taskID.toString() !== from) {
                    preData.id = from;
                    for (let index: number = 0; index < idCollection.length; index++) {
                        if (idCollection[index as number].value === from) {
                            preData.name = idCollection[index as number].text;
                            break;
                        }
                    }
                    preData.type = predecessor[i as number].type;
                    const offset: number = predecessor[i as number].offset;
                    const offsetUnit: string = predecessor[i as number].offsetUnit;
                    preData.offset = this.parent.dataOperation.getDurationString(offset, offsetUnit);
                    preData.uniqueId = getUid();
                    preDataCollection.push(preData);
                }
            }
        }
        return preDataCollection;
    }

    protected getPredecessorType(): IDependencyEditData[] {
        const typeText: string[] = [this.parent.getPredecessorTextValue('SS'), this.parent.getPredecessorTextValue('SF'),
            this.parent.getPredecessorTextValue('FS'), this.parent.getPredecessorTextValue('FF')];
        const types: IDependencyEditData[] = [
            { id: 'FS', text: typeText[2], value: typeText[2] },
            { id: 'FF', text: typeText[3], value: typeText[3] },
            { id: 'SS', text: typeText[0], value: typeText[0] },
            { id: 'SF', text: typeText[1], value: typeText[1] }
        ];
        return types;
    }

    protected collectCycleIds(cycles: string[][], cycleSet: Set<string>): void {
        for (const innerArr of cycles) {
            for (const id of innerArr) {
                cycleSet.add(id);
            }
        }
    }

    protected filterDataSourceByCycles(
        gridDataSource: Object[],
        cycles: { wouldCreate: boolean; cycles: string[][] }
    ): Object[] {
        const modifiedDataSource: Object[] = [];
        for (let i: number = 0; i < gridDataSource.length; i++) {
            const id: string = gridDataSource[i as number]['id'];
            const existsInCycles: boolean = cycles.cycles.some(
                (innerArr: string[]) => innerArr.indexOf(id) !== -1
            );
            if (!existsInCycles) {
                modifiedDataSource.push(gridDataSource[i as number]);
            }
        }
        return modifiedDataSource;
    }

    protected hasCyclesAndData(
        cycles: { wouldCreate: boolean; cycles: string[][] },
        gridDataSource: Object[]
    ): boolean {
        return cycles.cycles.length > 0 && gridDataSource.length > 0;
    }

    protected getMatchingPrefix(preData: IPreData, idArray: string[]): string[] {
        const parts: string[] = preData.name.split('-');
        let current: string = '';
        for (let i: number = 0; i < parts.length; i++) {
            current = current === '' ? parts[i as number] : current + '-' + parts[i as number];
            if (idArray.indexOf(current) !== -1) {
                return [current];
            }
        }
        return [];
    }

    protected updateResourceCollection(args: RowSelectEventArgs, resourceTreeGridId: string): void {
        if (!isNullOrUndefined(args.data) && Object.keys(args.data).length) {
            const treeGridId: HTMLElement = document.querySelector('#' + resourceTreeGridId);
            const resourceTreeGrid: TreeGrid = <TreeGrid>(<EJ2Instance>treeGridId).ej2_instances[0];
            if (!isNullOrUndefined(resourceTreeGrid) && resourceTreeGrid.getSelectedRecords().length > 0) {
                const tempRecords: CObject[] = <CObject[]>resourceTreeGrid.getSelectedRecords();
                let index: number;
                const selectedItems: CObject[] = [];
                for (index = 0; index < tempRecords.length; index++) {
                    const record: CObject = tempRecords[index as number];
                    if (!isNullOrUndefined(record.taskData) &&
                        !isNullOrUndefined(record.taskData[this.parent.resourceFields.unit]) &&
                        !isNullOrUndefined(args.data[this.parent.resourceFields.unit]) &&
                        (record.taskData[this.parent.resourceFields.id] === args.data[this.parent.resourceFields.id])) {
                        record.taskData[this.parent.resourceFields.unit] = args.data[this.parent.resourceFields.unit];
                    }
                    const resourceID: string = this.parent.resourceFields.id as string;
                    const selectedResourceID: number = tempRecords[index as number].taskData[resourceID as string];
                    if (this.editedRecord && this.editedRecord.ganttProperties &&
                        Array.isArray(this.editedRecord.ganttProperties.resourceInfo) &&
                        !isNullOrUndefined(this.editedRecord.ganttProperties.resourceInfo[index as number]) &&
                        this.editedRecord.ganttProperties.resourceInfo[index as number][resourceID as string] === selectedResourceID) {
                        selectedItems.push(<CObject>this.editedRecord.ganttProperties.resourceInfo[index as number]);
                    } else {
                        selectedItems.push(<CObject>tempRecords[index as number].taskData);
                    }
                }
                this.ganttResources = <Record<string, unknown>[]>extend([], selectedItems);
            } else {
                this.ganttResources = [];
            }
        } else {
            this.ganttResources = [];
        }
    }

    /**
     * Moves the resources assigned to the current Gantt task to the top.
     *
     * Assigned resources follow the order defined in the task,
     * remaining resources keep their original order.
     *
     * @param {Object[]} rowResource All available resources.
     * @param {Object[]} resourceData Resources assigned to the current task.
     * @param {ResourceFieldsModel} resourceSettings Resource ID mapping.
     * @returns {Object[]} Reordered resource list.
     */
    protected reorderResources(rowResource: Object[], resourceData: Object[], resourceSettings: ResourceFieldsModel): Object[] {
        if (isNullOrUndefined(rowResource) || rowResource.length === 0) {
            return resourceData;
        }
        const assignedIds: Map<string | number, number> = new Map();
        // Build lookup map: resource ID → index in resourceData
        for (let i: number = 0; i < resourceData.length; i++) {
            const resId: string | number = resourceData[i as number][resourceSettings.id];
            assignedIds.set(resId, i);
        }
        // Collect assigned resources in their assignment order
        const assigned: Object[] = [];
        const assignedIndices: Set<number> = new Set();
        for (let i: number = 0; i < rowResource.length; i++) {
            const assignedId: string | number = rowResource[i as number][resourceSettings.id];
            const idx: number = assignedIds.get(assignedId);
            if (!isNullOrUndefined(idx)) {
                assigned.push(resourceData[idx as number]);
                assignedIndices.add(idx);
            }
        }
        // Collect unassigned resources in original order
        const unassigned: Object[] = [];
        for (let i: number = 0; i < resourceData.length; i++) {
            if (!assignedIndices.has(i)) {
                unassigned.push(resourceData[i as number]);
            }
        }

        // Combine: assigned first, unassigned second
        return assigned.concat(unassigned);
    }

    protected resourceSelection(id: string): void {
        const resourceTreeGrid: TreeGrid = <TreeGrid>(<EJ2Instance>document.querySelector('#' + id)).ej2_instances[0];
        this.parent['triggeredColumnName'] = '';
        const currentViewData: Object[] = resourceTreeGrid.getCurrentViewRecords();
        const resources: Object[] = this.ganttResources;
        if (resources && resources.length > 0) {
            currentViewData.forEach((data: CObject, index: number): void => {
                for (let i: number = 0; i < resources.length; i++) {
                    if (data.taskData[this.parent.resourceFields.id] === resources[i as number][this.parent.resourceFields.id] &&
                        !isNullOrUndefined(resourceTreeGrid.selectionModule) &&
                        resourceTreeGrid.getSelectedRowIndexes().indexOf(index) === -1) {
                        resourceTreeGrid.selectRow(index);
                    }
                }
            });
        }
    }

    protected processResourceInfo(
        isEdit: boolean,
        resourceInfo: Object[],
        ganttResources: Object[]
    ): void {
        if (isEdit && !isNullOrUndefined(resourceInfo)) {
            for (let i: number = 0; i < resourceInfo.length; i++) {
                ganttResources.push(resourceInfo[i as number]);
            }
        } else if (!isEdit && !isNullOrUndefined(resourceInfo)) {
            for (let i: number = 0; i < resourceInfo.length; i++) {
                ganttResources.push(resourceInfo[i as number]);
            }
        }
    }
}
