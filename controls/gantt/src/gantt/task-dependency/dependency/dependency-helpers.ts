import { IGanttData, ITaskData, IPredecessor, IConnectorLineObject, IParent } from '../../base/interface';
import { TaskFieldsModel } from '../../models/models';
import { DateProcessor } from '../../base/date-processor';
import { Gantt } from '../../base/gantt';
import { isAggregateRow, isScheduledTask } from '../../base/utils';
import { getValue, isNullOrUndefined, extend } from '@syncfusion/ej2-base';
import { ConstraintType } from '../../base/enum';
import * as cls from '../../base/css-constants';

export class DependencyHelpers {

    protected parent: Gantt;
    protected dateValidateModule: DateProcessor;
    protected allowedDependencyTypesCache: Set<string> = new Set();
    public predecessorsCollection: Map<string, IGanttData> = new Map();
    public successorsCollection: Map<string, IGanttData> = new Map();
    constructor(gantt: Gantt) {
        this.parent = gantt;
        this.dateValidateModule = this.parent.dateValidationModule;
        this.updateAllowedDependencyTypesCache();
    }
    /**
     * Updates the allowed dependency types cache based on the current `allowedDependencyTypes` configuration
     * Uses a Set for efficient dependency type lookups during load, validation, and editing operations
     *
     * @returns {void}
     * @private
     */
    private updateAllowedDependencyTypesCache(): void {
        this.allowedDependencyTypesCache.clear();
        if (this.parent.allowedDependencyTypes &&
            this.parent.allowedDependencyTypes.length > 0) {
            this.parent.allowedDependencyTypes.forEach((type: string) => {
                this.allowedDependencyTypesCache.add(type);
            });
        }
        else if (this.parent.allowedDependencyTypes &&
            this.parent.allowedDependencyTypes.length === 0) {
            const error: string = 'The allowedDependencyTypes property cannot be empty. Please specify one or more of the following dependency types: FS, SS, FF, SF.';
            this.parent.trigger('actionFailure', { error: error });
        }
    }
    /**
     * Checks whether dependency type allowed in configured based on the configured `allowedDependencyTypes`
     * Uses the allowed dependency types cache to determine whether validation should be performed for the given dependency type
     * @returns {boolean} Returns - `true` if the dependency type (FS, SS, FF, SF) type is allowed; otherwise, returns `false`
     * @private
     */
    protected isAllowedDependencyActive(): boolean {
        return this.allowedDependencyTypesCache.size > 0;
    }
    /**
     * Gets the Gantt record that corresponds to the given predecessor ID.
     *
     * @param {string} predecessorId - The predecessor task ID.
     * @param {Map<string, IGanttData>} flatDataMap - The flat-data lookup map used during load.
     * @returns {IGanttData} The predecessor record when found; otherwise `null`.
     * @private
     */
    protected getPredecessorRecord(predecessorId: string, flatDataMap?: Map<string, IGanttData>): IGanttData {
        if (isNullOrUndefined(predecessorId)) {
            return null;
        }
        if (this.parent.viewType === 'ProjectView' && flatDataMap) {
            return flatDataMap.get(predecessorId);
        }
        if (this.parent.connectorLineModule) {
            return this.parent.connectorLineModule.getRecordByID(predecessorId);
        }
        return null;
    }
    /**
     * Checks whether the given predecessor record is fully unscheduled and should be skipped.
     *
     * @param {IGanttData} predecessorRecord - The predecessor record to validate.
     * @returns {boolean} Returns `true` when the predecessor is fully unscheduled and must be ignored.
     * @private
     */
    protected shouldSkipUnscheduledPredecessor(predecessorRecord: IGanttData): boolean {
        if (!this.parent.allowUnscheduledTasks || isNullOrUndefined(predecessorRecord) ||
            isNullOrUndefined(predecessorRecord.ganttProperties)) {
            return false;
        }
        return isScheduledTask(predecessorRecord.ganttProperties) === null;
    }
    /**
     * To render unscheduled empty task with 1 day duration during predecessor map
     *
     * @param {IGanttData} data .
     * @returns {void} .
     * @private
     */
    public updateUnscheduledDependency(data: IGanttData): void {
        const task: TaskFieldsModel = this.parent.taskFields;
        const prdList: string[] = !isNullOrUndefined(data[task.dependency]) ?
            data[task.dependency].toString().split(',') : [];
        for (let i: number = 0; i < prdList.length; i++) {
            const predId: number = parseInt(prdList[i as number], 10);
            if (!isNaN(predId)) {
                const predData: IGanttData = this.parent.connectorLineModule.getRecordByID(predId.toString());
                const record: ITaskData = !isNullOrUndefined(predData) ?
                    extend({}, {}, predData.taskData, true) : null;
                if (!isNullOrUndefined(record) && isNullOrUndefined(record[task.startDate])
                    && isNullOrUndefined(record[task.duration]) && isNullOrUndefined(record[task.endDate])) {
                    record[task.duration] = 1;
                    let startDate: Date;
                    const parentItem: IParent = predData.parentItem;
                    if (parentItem) {
                        let parentTask: IGanttData = this.parent.getParentTask(predData.parentItem);
                        while (parentTask && !parentTask.ganttProperties.startDate) {
                            parentTask = this.parent.getParentTask(parentTask.parentItem);
                        }
                        startDate = parentTask ? parentTask.ganttProperties.startDate : this.parent.cloneProjectStartDate;
                    } else {
                        startDate = this.parent.cloneProjectStartDate;
                    }
                    record[task.startDate] = startDate;
                    this.parent.updateRecordByID(record);
                }
            }
        }
    }
    /**
     *
     * @param {string} fromId .
     * @returns {boolean} .
     */
    protected checkIsParent(fromId: string): boolean {
        let boolValue: boolean = false;
        const task: IGanttData = this.parent.connectorLineModule.getRecordByID(fromId);
        if (task.hasChildRecords) {
            boolValue = true;
        }
        return boolValue;
    }
    // Get the root parent of the record
    public getRootParent(rec: IGanttData): IGanttData {
        let parentRec: IGanttData = rec;
        if (rec.parentItem) {
            parentRec = this.parent.flatData.filter((item: IGanttData) => {
                return item.uniqueID === rec.parentUniqueID;
            })[0];
            if (parentRec.parentItem) {
                parentRec = this.getRootParent(parentRec);
            }
            return parentRec;
        }
        return parentRec;
    }
    protected processElementFormat(
        el: string,
        guidRegex: RegExp,
        idsSet: Set<string>,
        isResourceView: boolean,
        validTypes: Set<string>
    ): {
            isGuid: boolean;
            processedValues: string[];
            processedOffset: string;
        } {
        const elSplit: string[] = el.split('-');
        let values: string[] = [];
        let offsetValue: '+' | '-' | null = '+';
        let isGuid: boolean = false;
        if (elSplit.length >= 5) {
            const id: string = el.substring(0, 36);
            if (guidRegex.test(id)) {
                isGuid = true;
                const lastPart: string = elSplit[4] + (elSplit[5] ? '-' + elSplit[5] : '');
                if (lastPart.includes('+')) {
                    const split: string[] = lastPart.split('+');
                    values = [el.slice(0, -(split[1].length + 1)).trim(), split[1].trim()];
                    offsetValue = '+';
                } else if (lastPart.includes('-')) {
                    const split: string[] = lastPart.split('-');
                    if (split.length > 1) {
                        values = [el.slice(0, -(split[1].length + 1)).trim(), split[1].trim()];
                        offsetValue = '-';
                    } else {
                        values = [el];
                    }
                } else {
                    values = [el];
                }
                return { isGuid, processedValues: values, processedOffset: offsetValue };
            }
        }
        const operator: '+' | '-' | null = el.includes('+') ? '+' : (el.includes('-') ? '-' : null);
        if (operator !== null) {
            const lastOperatorIndex: number = el.lastIndexOf(operator);
            const base: string = el.substring(0, lastOperatorIndex);
            const suffix: string = el.substring(lastOperatorIndex + 1);
            const lastTwo: string = base.slice(-2).toUpperCase();
            let finalBase: string = base;
            if (!validTypes.has(lastTwo)) {
                finalBase = base + 'FS';
            }
            const prefix: string = finalBase.slice(0, -2).trim();
            const finalTestId: string = isResourceView ? 'T' + prefix : prefix;
            if (!(idsSet && idsSet.has(finalTestId)) || suffix === '') {
                values = [el];
                offsetValue = '+';
            } else {
                values = [finalBase, suffix];
                offsetValue = operator;
            }
        } else {
            const lastTwo: string = el.slice(-2).toUpperCase();
            if (validTypes.has(lastTwo)) {
                const prefix: string = el.slice(0, -2);
                const finalTestId: string = isResourceView ? 'T' + prefix : prefix;
                if (!(idsSet && idsSet.has(finalTestId))) {
                    values = [el];
                } else {
                    values = [el];
                }
            } else {
                values = [el];
            }
        }
        return { isGuid, processedValues: values, processedOffset: offsetValue };
    }
    protected extractAndValidateMatch(value: string, idsSet: Set<string>, isResourceView: boolean): string[] | null {
        const testId: string = isResourceView ? 'T' + value : value;
        if (idsSet.has(testId)) {
            return [value];
        }
        if (idsSet.has(value)) {
            return [value];
        }
        let match: string[] = value.split(' ');
        if (match.length === 1) {
            if (value.indexOf(' ') !== -1) {
                match = value.match(/(\d+|[A-z]+)/g) || [];
            } else if (value.length > 2) {
                match = [value.slice(0, -2), value.slice(-2)];
            }
        }
        const finalTestId: string = isResourceView ? 'T' + match[0] : match[0];
        return idsSet.has(finalTestId) ? match : null;
    }
    protected handleUndoRedoParentRecords(parentRecords: IGanttData[]): void {
        if (parentRecords.length > 0 &&
            this.parent.undoRedoModule &&
            this.parent.editModule && this.parent.editModule.cellEditModule &&
            this.parent.editModule.cellEditModule.isCellEdit) {
            const undoCollection: Object[] = this.parent.undoRedoModule['getUndoCollection'];
            const lastUndo: Object = undoCollection[undoCollection.length - 1];
            if (lastUndo) {
                lastUndo['connectedRecords'] = parentRecords;
            }
        }
    }
    protected removeDuplicatePredecessors(collection: IPredecessor[]): IPredecessor[] {
        const seen: Map<string, IPredecessor> = new Map<string, IPredecessor>();
        for (const data of collection) {
            const key: string = `${data.from}-${data.to}`;
            seen.set(key, data);
        }
        return Array.from(seen.values());
    }
    private generatePredecessorValue(currentValue: IPredecessor, temp: string): string {
        if (currentValue.offset !== 0) {
            temp += currentValue.offset > 0 ? ('+' + currentValue.offset + ' ') : (currentValue.offset + ' ');
            const multiple: boolean = currentValue.offset !== 1;
            if (currentValue.offsetUnit === 'day') {
                temp += multiple ? this.parent.localeObj.getConstant('days') : this.parent.localeObj.getConstant('day');
            } else if (currentValue.offsetUnit === 'hour') {
                temp += multiple ? this.parent.localeObj.getConstant('hours') : this.parent.localeObj.getConstant('hour');
            } else if (currentValue.offsetUnit === 'week') {
                temp += multiple ? this.parent.localeObj.getConstant('weeks') : this.parent.localeObj.getConstant('week');
            } else if (currentValue.offsetUnit === 'month') {
                temp += multiple ? this.parent.localeObj.getConstant('months') : this.parent.localeObj.getConstant('month');
            } else {
                temp += multiple ? this.parent.localeObj.getConstant('minutes') : this.parent.localeObj.getConstant('minute');
            }
        }
        return temp;
    }
    /**
     * Get predecessor value as string with offset values
     *
     * @param {IGanttData} data .
     * @returns {string | null} .
     * @private
     */
    public getPredecessorStringValue(data: IGanttData): string | null {
        const predecessors: IPredecessor[] = data.ganttProperties.predecessor;
        let resultString: string = '';
        let temp1: string;
        const match: string[] = [];
        if (predecessors) {
            const length: number = predecessors.length;
            for (let i: number = 0; i < length; i++) {
                const currentValue: IPredecessor = predecessors[i as number];
                let temp: string = '';
                const id: string = this.parent.viewType === 'ResourceView' ? data.ganttProperties.taskId
                    : data.ganttProperties.rowUniqueID;
                if (currentValue.from !== id.toString()) {
                    temp = currentValue.from + currentValue.type;
                    if (typeof(data.ganttProperties.taskId) === 'string') {
                        match[0] = temp.slice(0, -2);
                        match[1] = temp.slice(-2);
                        temp1 = match[0] + ' ' + match[1];
                    } else {
                        temp1 = temp;
                    }
                    temp = temp1;
                    if (currentValue.offset !== 0) {
                        temp += currentValue.offset > 0 ? ('+' + currentValue.offset + ' ') : (currentValue.offset + ' ');
                        const multiple: boolean = currentValue.offset !== 1;
                        if (currentValue.offsetUnit === 'day') {
                            temp += multiple ? this.parent.localeObj.getConstant('days') : this.parent.localeObj.getConstant('day');
                        } else if (currentValue.offsetUnit === 'hour') {
                            temp += multiple ? this.parent.localeObj.getConstant('hours') : this.parent.localeObj.getConstant('hour');
                        } else if (currentValue.offsetUnit === 'week') {
                            temp += multiple ? this.parent.localeObj.getConstant('weeks') : this.parent.localeObj.getConstant('week');
                        } else if (currentValue.offsetUnit === 'month') {
                            temp += multiple ? this.parent.localeObj.getConstant('months') : this.parent.localeObj.getConstant('month');
                        } else {
                            temp += multiple ? this.parent.localeObj.getConstant('minutes') : this.parent.localeObj.getConstant('minute');
                        }
                    }
                    if (resultString.length > 0) {
                        resultString = resultString + ',' + temp;
                    } else {
                        resultString = temp;
                    }
                }
            }
        }
        if (resultString === '') {
            resultString = null;
        }
        return resultString;
    }
    /*Get duration and duration unit value from tasks*/
    protected getOffsetDurationUnit(val: string | number): { duration: number, durationUnit: string } {
        let duration: number = 0;
        let durationUnit: string;
        if (!isNullOrUndefined(this.parent.durationUnit)) {
            durationUnit = this.parent.durationUnit.toLocaleLowerCase();
        }
        const durationUnitLabels: Object = this.parent.durationUnitEditText;
        if (typeof val === 'string') {
            const values: string[] = val.match(/[^0-9]+|[0-9]+/g);
            for (let x: number = 0; x < values.length; x++) {
                values[x as number] = (values[x as number]).trim();
            }
            if (values[0] === '-' && values[1]) {
                values[1] = values[0] + values[1];
                values.shift();
            } else if (values[0] === '+') {
                values.shift();
            }
            if (values[1] === '.' && !isNaN(parseInt(values[2], 10))) {
                values[0] += values[1] + values[2];
                values.splice(1, 2);
            }
            if (values && values.length <= 2) {
                duration = parseFloat(values[0]);
                durationUnit = values[1] ? (values[1].toLowerCase()).trim() : '';
                if (getValue('minute', durationUnitLabels).indexOf(durationUnit) !== -1) {
                    durationUnit = 'minute';
                } else if (getValue('hour', durationUnitLabels).indexOf(durationUnit) !== -1) {
                    durationUnit = 'hour';
                } else if (getValue('day', durationUnitLabels).indexOf(durationUnit) !== -1) {
                    durationUnit = 'day';
                } else if (getValue('week', durationUnitLabels).indexOf(durationUnit) !== -1) {
                    durationUnit = 'week';
                } else if (getValue('month', durationUnitLabels).indexOf(durationUnit) !== -1) {
                    durationUnit = 'month';
                } else {
                    if (!isNullOrUndefined(this.parent.durationUnit)) {
                        durationUnit = this.parent.durationUnit.toLocaleLowerCase();
                    }
                }
            }
        } else {
            duration = val;
            if (!isNullOrUndefined(this.parent.durationUnit)) {
                durationUnit = this.parent.durationUnit.toLocaleLowerCase();
            }
        }
        if (isNaN(duration)) {
            const err: string = 'The provided value for the offset field is invalid.Please ensure the offset field contains only valid numeric values';
            this.parent.trigger('actionFailure', { error: err });
            duration = 0;
            if (!isNullOrUndefined(this.parent.durationUnit)) {
                durationUnit = this.parent.durationUnit.toLocaleLowerCase();
            }
        }
        return {
            duration: duration,
            durationUnit: durationUnit
        };
    }
    /**
     * To update predecessor collection to successor tasks
     *
     * @param {IGanttData} ganttRecord .
     * @param {IGanttData[]} predecessorsCollection .
     * @param {Map<string, IGanttData>} flatDataCollection .
     * @returns {void} .
     * @private
     */
    public updatePredecessorHelper(ganttRecord: IGanttData, predecessorsCollection?: IGanttData[],
                                   flatDataCollection: Map<string, IGanttData> = null): void {
        const connectorsCollection: IPredecessor[] = ganttRecord.ganttProperties.predecessor;
        let successorGanttRecord: IGanttData;
        const connectorCount: number = connectorsCollection.length;
        predecessorsCollection = isNullOrUndefined(predecessorsCollection) ? [] : predecessorsCollection;
        for (let i: number = 0; i < connectorCount; i++) {
            const connector: IPredecessor = connectorsCollection[i as number];
            if (this.parent.viewType === 'ProjectView' && !isNullOrUndefined(flatDataCollection))
            {
                successorGanttRecord = flatDataCollection.get(connector.from);
            }
            else
            {
                successorGanttRecord = this.parent.connectorLineModule.getRecordByID(connector.from);
            }
            const id: string = this.parent.viewType === 'ResourceView' ? ganttRecord.ganttProperties.taskId
                : ganttRecord.ganttProperties.rowUniqueID;
            if (connector.from !== id.toString()) {
                if (successorGanttRecord) {
                    let predecessorCollection: IPredecessor[];
                    if (successorGanttRecord.ganttProperties.predecessor) {
                        predecessorCollection = (extend([], successorGanttRecord.ganttProperties.predecessor, [], true)) as IPredecessor[];
                        predecessorCollection.push(connector);
                        this.parent.setRecordValue('predecessor', predecessorCollection, successorGanttRecord.ganttProperties, true);
                        //  successorGanttRecord.ganttProperties.predecessor.push(connector);
                    } else {
                        predecessorCollection = [];
                        predecessorCollection.push(connector);
                        this.parent.setRecordValue('predecessor', predecessorCollection, successorGanttRecord.ganttProperties, true);
                        // this.parent.setRecordValue('predecessor', [], successorGanttRecord.ganttProperties, true);
                        // successorGanttRecord.ganttProperties.predecessor.push(connector);
                        predecessorsCollection.push(successorGanttRecord);
                    }
                }
            }
        }
    }
    protected traverseParents(record: IGanttData, isParent: boolean): void {
        this.parent.dataOperation.updateParentItems(record, isParent);
    }
    protected getConstraintDate(
        constraintType: number,
        startDate: Date,
        endDate: Date,
        constraintDate: Date
    ): Date | null {
        let sourceDate: Date | null = null;
        switch (constraintType) {
        case ConstraintType.AsSoonAsPossible:
        case ConstraintType.AsLateAsPossible:
            return null;
        case ConstraintType.MustStartOn:
        case ConstraintType.StartNoEarlierThan:
            if (!constraintDate) {
                return startDate;
            }
            sourceDate = startDate;
            break;
        case ConstraintType.MustFinishOn:
        case ConstraintType.FinishNoEarlierThan:
        case ConstraintType.StartNoLaterThan:
        case ConstraintType.FinishNoLaterThan:
            if (!constraintDate) {
                return endDate;
            }
            sourceDate = endDate;
            break;
        default:
            return null;
        }
        if (sourceDate) {
            if (typeof constraintDate === 'string') {
                constraintDate = new Date(constraintDate);
            }
            if (constraintDate instanceof Date) {
                constraintDate.setHours(
                    sourceDate.getHours(),
                    sourceDate.getMinutes(),
                    sourceDate.getSeconds(),
                    sourceDate.getMilliseconds()
                );
            }
        }
        return constraintDate;
    }
    protected filterPredecessorsByTarget(
        predecessorsCollection: IPredecessor[],
        ganttRecord: IGanttData,
        viewType: string
    ): IPredecessor[] {
        if (
            !predecessorsCollection ||
            !Array.isArray(predecessorsCollection) ||
            !ganttRecord ||
            !ganttRecord.ganttProperties ||
            !viewType
        ) {
            return [];
        }
        const targetId: string = viewType === 'ResourceView'
            ? ganttRecord.ganttProperties.taskId
            : ganttRecord.ganttProperties.rowUniqueID;

        return predecessorsCollection.filter((data: IPredecessor): boolean => {
            return data.to === targetId.toString();
        });
    }
    /**
     *
     * @param {Date} date .
     * @param {IPredecessor} predecessor .
     * @param {ITaskData} record .
     * @returns {void} .
     */
    protected updateDateByOffset(date: Date, predecessor: IPredecessor, record: ITaskData): Date {
        let resultDate: Date;
        const offsetValue: number = predecessor.offset;
        const durationUnit: string = predecessor.offsetUnit;
        if (offsetValue < 0  && !isNullOrUndefined(date)) {
            resultDate = this.dateValidateModule.getStartDate(
                this.dateValidateModule.checkEndDate(date, record), (offsetValue * -1), durationUnit, record, true);
        } else {
            if (!isNullOrUndefined(date)) {
                resultDate = this.dateValidateModule.getEndDate(date, offsetValue, durationUnit, record, false);
            }
            if (!record.isMilestone) {
                resultDate = this.dateValidateModule.checkStartDate(resultDate, record);
            }
        }
        return resultDate;
    }
    /**
     * Measures the rendered chart row height, guarding against a layout race: `offsetHeight` forces a synchronous
     * reflow immediately after the chart rows are (re)rendered, and if the host page's own stylesheet rule for
     * `.e-taskbar-main-container` (`position: absolute`, which takes the taskbar out of normal document flow) has
     * not attached to the document at that exact moment, the taskbar instead renders in-flow and inflates the row's
     * measured height well past its configured value - throwing off every connector-line position computed from it.
     * Detecting that unsettled state - the taskbar container not yet computed as `position: absolute` - and falling
     * back to the component's own configured row height avoids building connector lines from a bad measurement,
     * without touching legitimately taller rows (for example multiple stacked taskbars), where the taskbar container
     * genuinely is positioned and the measurement is trusted as-is.
     *
     * @param {NodeListOf<Element>} chartRows - The currently rendered chart row elements.
     * @returns {number} - The settled row height to use for connector-line positioning.
     * @private
     */
    protected getSettledRowHeight(chartRows: NodeListOf<Element>): number {
        const measuredRowHeight: number = !isNullOrUndefined(chartRows) && chartRows[0] && (chartRows[0] as HTMLElement).offsetHeight;
        if (chartRows && chartRows[0]) {
            const taskbarContainer: Element = chartRows[0].querySelector('.' + cls.taskBarMainContainer);
            if (taskbarContainer && window.getComputedStyle(taskbarContainer as HTMLElement).position !== 'absolute') {
                return this.parent.rowHeight;
            }
        }
        return measuredRowHeight;
    }
    /**
     * To refresh connector line object collections
     *
     * @param {IGanttData} parentGanttRecord .
     * @param {IGanttData} childGanttRecord .
     * @param {IPredecessor} predecessor .
     * @param {number} rowHeight .
     * @returns {void} .
     * @private
     */
    public updateConnectorLineObject(
        parentGanttRecord: IGanttData,
        childGanttRecord: IGanttData,
        predecessor: IPredecessor, rowHeight: number = 0): IConnectorLineObject {
        const connectorObj: IConnectorLineObject = this.parent.connectorLineModule.createConnectorLineObject(
            parentGanttRecord, childGanttRecord, predecessor, rowHeight);
        if (connectorObj) {
            if (childGanttRecord.isCritical && parentGanttRecord.isCritical) {
                connectorObj.isCritical = true;
            }
            if ((this.parent.connectorLineIds.length > 0 && this.parent.connectorLineIds.indexOf(connectorObj.connectorLineId) === -1) ||
            this.parent.connectorLineIds.length === 0) {
                this.parent.updatedConnectorLineCollection.push(connectorObj);
                this.parent.connectorLineIds.push(connectorObj.connectorLineId);
            } else if (this.parent.connectorLineIds.indexOf(connectorObj.connectorLineId) !== -1) {
                const index: number = this.parent.connectorLineIds.indexOf(connectorObj.connectorLineId);
                this.parent.updatedConnectorLineCollection[index as number] = connectorObj;
            }
            predecessor.isDrawn = true;
        }
        return connectorObj;
    }
    /**
     * Determines whether the dependent task should be updated based on its predecessor relationship,
     * considering the dependency type (FS, SS, SF, FF), predecessor offsets, and previous dates.
     *
     * @param {IGanttData} parentGanttRecord - The predecessor task.
     * @param {IGanttData} record - The dependent task to evaluate.
     * @param {Date} parentPreviousStart - The previous start date of the predecessor task.
     * @param {Date} parentPreviousEnd - The previous end date of the predecessor task.
     * @param {boolean} predecessorConnected - Optional flag indicating if the predecessor link is already established.
     * @returns {boolean} - Returns true if the dependent task requires an update; otherwise, false.
     */
    protected shouldUpdatePredecessor(
        parentGanttRecord: IGanttData,
        record: IGanttData,
        parentPreviousStart: Date,
        parentPreviousEnd: Date,
        predecessorConnected?: boolean
    ): boolean {
        if (
            isNullOrUndefined(record) ||
            isNullOrUndefined(record.ganttProperties) ||
            isNullOrUndefined(record.ganttProperties.taskId) ||
            isNullOrUndefined(parentGanttRecord) ||
            isNullOrUndefined(parentGanttRecord.ganttProperties)
        ) {
            return false;
        }
        if (!predecessorConnected && isNullOrUndefined(parentPreviousStart) && isNullOrUndefined(parentPreviousEnd)) {
            return true;
        }
        const predecessors: IPredecessor[] = parentGanttRecord.ganttProperties.predecessor;
        if (isNullOrUndefined(predecessors) || !Array.isArray(predecessors)) {
            return false;
        }
        const matchingPredecessor: IPredecessor = predecessors
            .find((item: IPredecessor) => item.to === record.ganttProperties.taskId.toString());
        if (isNullOrUndefined(matchingPredecessor)) {
            return false;
        }
        const type: string = matchingPredecessor.type;
        const parentProps: ITaskData = parentGanttRecord.ganttProperties;
        const recordProps: ITaskData = record.ganttProperties;
        if (isNullOrUndefined(parentProps) || isNullOrUndefined(recordProps)) {
            return false;
        }
        let parentStart: Date = parentProps.startDate;
        let parentEnd: Date = parentProps.endDate;
        let recordStart: Date = recordProps.startDate;
        let recordEnd: Date = recordProps.endDate;
        const offset: number = matchingPredecessor.offset;
        const offsetUnit: string = matchingPredecessor.offsetUnit;
        if (offset !== 0) {
            if (offset > 0) {
                if (parentStart) {
                    parentStart = this.parent.dataOperation.getEndDate(parentStart, Math.abs(offset), offsetUnit, parentProps, false);
                }
                if (parentEnd) {
                    parentEnd = this.parent.dataOperation.getEndDate(parentEnd, Math.abs(offset), offsetUnit, parentProps, false);
                }
            } else {
                if (recordStart) {
                    recordStart = this.parent.dataOperation.getEndDate(recordStart, Math.abs(offset), offsetUnit, parentProps, false);
                }
                if (recordEnd) {
                    recordEnd = this.parent.dataOperation.getEndDate(recordEnd, Math.abs(offset), offsetUnit, parentProps, false);
                }
            }
        }
        switch (type) {
        case 'FS':
            return (recordStart != null ? recordStart : recordEnd) < (parentEnd != null ? parentEnd : parentStart);
        case 'SS':
            return (recordStart != null ? recordStart : recordEnd) < (parentStart != null ? parentStart : parentEnd);
        case 'SF':
            return (recordEnd != null ? recordEnd : recordStart) < (parentStart != null ? parentStart : parentEnd);
        case 'FF':
            return (recordEnd != null ? recordEnd : recordStart) < (parentEnd != null ? parentEnd : parentStart);
        default:
            return false;
        }
    }
    protected updateParentCollection(record: IGanttData, parentRecord: IGanttData, updateParentSet: Set<string>): void {
        let parentRec: IGanttData | undefined;
        if (record.parentItem) {
            parentRec = this.parent.getTaskByUniqueID(record.parentItem.uniqueID);
            if (parentRec && !updateParentSet.has(parentRec.uniqueID)) {
                updateParentSet.add(parentRec.uniqueID);
                this.parent.editModule['updateParentRecords'].push(parentRec);
            }
        }
        if (parentRecord.parentItem) {
            parentRec = this.parent.getTaskByUniqueID(parentRecord.parentItem.uniqueID);
            if (parentRec && !updateParentSet.has(parentRec.uniqueID)) {
                updateParentSet.add(parentRec.uniqueID);
                this.parent.editModule['updateParentRecords'].push(parentRec);
            }
        }
    }
    /**
     * To get updated child records.
     *
     * @param {IGanttData} parentRecord .
     * @param {IGanttData} childLists .
     * @returns {void} .
     */
    protected getUpdatableChildRecords(parentRecord: IGanttData, childLists: IGanttData[]): void {
        const childRecords: IGanttData[] = parentRecord.childRecords;
        // // // Check after Outdent action tree-grid end returns proper validated collection fix changes- Whether this changes required or not for cntxt menu add-abve/blw actns.
        if (childRecords && childRecords.length === 1 && isAggregateRow(childRecords[0])) {
            // Aggregate rows do not participate in scheduling calculations
            // Avoid adding them to the list of child records to be updated, and clear the child records of the parent after outdent action
            parentRecord.childRecords = [];
            parentRecord.hasChildRecords = false;
            return;
        }
        for (const childRecord of childRecords) {
            if (childRecord.ganttProperties && childRecord.ganttProperties.isAutoSchedule) {
                childLists.push(childRecord);
                if (childRecord.hasChildRecords) {
                    this.getUpdatableChildRecords(childRecord, childLists);
                }
            }
        }
    }
    /**
     *
     * @param {IGanttData} data .
     * @param {Date} newStartDate .
     * @returns {void} .
     */
    protected calculateDateByRoundOffDuration(data: IGanttData, newStartDate: Date): void {
        const ganttRecord: IGanttData = data;
        const taskData: ITaskData = ganttRecord.ganttProperties;
        const projectStartDate: Date = new Date(newStartDate.getTime());
        if (!isNullOrUndefined(taskData.endDate) && isNullOrUndefined(taskData.startDate)) {
            const endDate: Date = this.parent.dateValidationModule.checkStartDate(projectStartDate, taskData, null);
            this.parent.setRecordValue(
                'endDate',
                this.parent.dateValidationModule.checkEndDate(endDate, ganttRecord.ganttProperties),
                taskData,
                true);
        } else {
            this.parent.setRecordValue(
                'startDate',
                this.parent.dateValidationModule.checkStartDate(projectStartDate, taskData, false),
                taskData,
                true);
            if (!isNullOrUndefined(taskData.duration)) {
                this.parent.dateValidationModule.calculateEndDate(ganttRecord);
            }
        }
        this.parent.dataOperation.updateWidthLeft(data);
        this.parent.dataOperation.updateTaskData(ganttRecord);
    }
    protected getRecord(parentGanttRecord: IGanttData, record: IGanttData, predecessor: IPredecessor): IGanttData{
        let index: number;
        let data: IGanttData;
        if (isNullOrUndefined(record)) {
            index = this.parent.editModule.taskbarEditModule.previousIds.indexOf(predecessor.to);
            data = this.parent.editModule.taskbarEditModule.previousFlatData[index as number];
        } else if (isNullOrUndefined(parentGanttRecord)) {
            index = this.parent.editModule.taskbarEditModule.previousIds.indexOf(predecessor.from);
            data = this.parent.editModule.taskbarEditModule.previousFlatData[index as number];
        }
        return data;
    }
    /**
     * Method to get validate able predecessor alone from record
     *
     * @param {IGanttData} record .
     * @returns {IPredecessor[]} .
     * @private
     */
    public getValidPredecessor(record: IGanttData): IPredecessor[] {
        let validPredecessor: IPredecessor[] = [];
        if (!isNullOrUndefined(record)) {
            const recPredecessor: IPredecessor[] = record.ganttProperties.predecessor;
            if (recPredecessor && recPredecessor.length > 0) {
                validPredecessor = recPredecessor.filter((value: IPredecessor) => {
                    const id: string = this.parent.viewType === 'ResourceView' ? record.ganttProperties.taskId
                        : record.ganttProperties.rowUniqueID;
                    return value.from !== id.toString();
                });
            }
        }
        return validPredecessor;
    }
    protected compareObjects(obj1: Object, obj2: Object): boolean {
        const keys1: string[] = Object.keys(obj1).filter((key: string) => key !== 'offset');
        const keys2: string[] = Object.keys(obj2).filter((key: string) => key !== 'offset');
        if (keys1.length !== keys2.length) {
            return false;
        }
        return keys1.every((key: string) => obj1[key as string] === obj2[key as string]);
    }
    protected getOffsetForPredecessor(
        predecessor: IPredecessor,
        parentTask: IGanttData,
        record: IGanttData
    ): number {
        let offset: number = 0;
        if ((parentTask.ganttProperties.startDate || parentTask.ganttProperties.endDate) &&
            (record.ganttProperties.startDate || record.ganttProperties.endDate)) {
            let tempStartDate: Date;
            let tempEndDate: Date;
            let tempDuration: number;
            let isNegativeOffset: boolean;
            switch (predecessor.type) {
            case 'FS':
                tempStartDate = new Date((parentTask.ganttProperties.endDate || parentTask.ganttProperties.startDate).getTime());
                tempEndDate = new Date((record.ganttProperties.startDate || record.ganttProperties.endDate).getTime());
                break;
            case 'SS':
                tempStartDate = new Date((parentTask.ganttProperties.startDate || parentTask.ganttProperties.endDate).getTime());
                tempEndDate = new Date((record.ganttProperties.startDate || record.ganttProperties.endDate).getTime());
                break;
            case 'SF':
                tempStartDate = new Date((parentTask.ganttProperties.startDate || parentTask.ganttProperties.endDate).getTime());
                tempEndDate = new Date((record.ganttProperties.endDate || record.ganttProperties.startDate).getTime());
                break;
            case 'FF':
                tempStartDate = new Date((parentTask.ganttProperties.endDate || parentTask.ganttProperties.startDate).getTime());
                tempEndDate = new Date((record.ganttProperties.endDate || record.ganttProperties.startDate).getTime());
                break;
            }

            if (tempStartDate.getTime() < tempEndDate.getTime()) {
                tempStartDate = this.dateValidateModule.checkStartDate(tempStartDate, record.ganttProperties);
                tempEndDate = this.dateValidateModule.checkEndDate(tempEndDate, record.ganttProperties);
                isNegativeOffset = false;
            } else {
                const tempDate: Date = new Date(tempStartDate.getTime());
                tempStartDate = this.dateValidateModule.checkStartDate(tempEndDate, record.ganttProperties);
                tempEndDate = this.dateValidateModule.checkEndDate(tempDate, record.ganttProperties);
                isNegativeOffset = true;
            }

            if (tempStartDate.getTime() < tempEndDate.getTime()) {
                tempDuration = this.dateValidateModule.getDuration(
                    tempStartDate, tempEndDate, predecessor.offsetUnit, true, false, undefined, record.ganttProperties.calendarContext);

                if (this.parent.durationUnit === predecessor.offsetUnit &&
                    ((parentTask.ganttProperties.startDate && isNullOrUndefined(parentTask.ganttProperties.endDate)) ||
                        (isNullOrUndefined(parentTask.ganttProperties.startDate) && parentTask.ganttProperties.endDate))) {
                    tempDuration -= 1;
                }
                offset = isNegativeOffset ? -tempDuration : tempDuration;
            }
        }
        return offset;
    }
}
