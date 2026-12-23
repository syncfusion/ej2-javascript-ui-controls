/**
 * Common methods used in Gantt
 */
import { isNullOrUndefined, extend, getValue } from '@syncfusion/ej2-base';
import { AdaptorOptions, DataManager, UrlAdaptor, WebApiAdaptor, ODataAdaptor } from '@syncfusion/ej2-data';
import { WebMethodAdaptor, CacheAdaptor, RemoteSaveAdaptor, ODataV4Adaptor } from '@syncfusion/ej2-data';
import { ITaskData, IGanttData, ITaskAddedEventArgs } from './interface';
import { TaskFieldsModel } from '../models/models';
import { Gantt } from './gantt';

/**
 * @param {Element} elem .
 * @param {string} selector .
 * @param {boolean} isID .
 * @returns {Element} .
 * @hidden
 */
export function parentsUntil(elem: Element, selector: string, isID?: boolean): Element {
    let parent: Element = elem;
    while (parent) {
        if (isID ? parent.id === selector : parent.classList.contains(selector)) {
            break;
        }
        parent = parent.parentElement;
    }
    return parent;
}

/**
 * @param {ITaskData} ganttProp .
 * @returns {boolean} .
 * @hidden
 */
/**
 * Determines whether the record is an aggregate/summary row produced by the
 * aggregates configuration. Aggregate records are not task records: they carry
 * no `ganttProperties` and must be excluded from scheduling, editing,
 * selection and export processing.
 *
 * @param {IGanttData} record .
 * @returns {boolean} .
 * @hidden
 */
export function isAggregateRow(record: IGanttData): boolean {
    return !isNullOrUndefined(record) && record.isSummaryRow === true;
}
/**
 * @param {ITaskData} ganttProp .
 * @returns {boolean} .
 * @hidden
 */
export function isScheduledTask(ganttProp: ITaskData): boolean {
    if (isNullOrUndefined(ganttProp.startDate) && isNullOrUndefined(ganttProp.endDate) &&
        isNullOrUndefined(ganttProp.duration)) {
        return null;
    } else if (isNullOrUndefined(ganttProp.startDate) || isNullOrUndefined(ganttProp.endDate) ||
        isNullOrUndefined(ganttProp.duration)) {
        return false;
    } else {
        return true;
    }
}
/**
 * @param {Gantt} parent .
 * @returns {boolean} .
 * @hidden
 */
export function isCountRequired(parent: Gantt): boolean {
    if (parent.dataSource && !(parent.dataSource instanceof DataManager) &&
         'result' in parent.dataSource) {
        return true;
    }
    return false;
}
/**
 * @param {object} obj .
 * @returns {object} .
 * @hidden
 */
export function getSwapKey(obj: Object): object {
    const temp: Object = {};
    for (const key of Object.keys(obj)) {
        temp[obj[key as string]] = key;
    }
    return temp;
}
/**
 * @param {object} obj .
 * @returns {boolean} .
 * @hidden
 */
export function isEmptyObject(obj: object): boolean {
    if (isNullOrUndefined(obj) || typeof obj !== 'object') {
        return false;
    }
    return Object.keys(obj).length === 0;
}
/**
 * @param {Date} date .
 * @returns {number} .
 * @hidden
 */
export function getUniversalTime(date: Date): number {
    const year: number = date.getFullYear();
    const month: number = date.getMonth();
    const day: number = date.getDate();
    const hours: number = date.getHours();
    const minutes: number = date.getMinutes();
    const seconds: number = date.getSeconds();
    const milliseconds: number = date.getMilliseconds();
    return Date.UTC(year, month, day, hours, minutes, seconds, milliseconds);
}
/**
 * @param {object} dataSource .
 * @returns {boolean} .
 * @hidden
 */
export function isRemoteData(dataSource: object): boolean {
    if (dataSource instanceof DataManager) {
        const adaptor: AdaptorOptions = dataSource.adaptor;
        return (adaptor instanceof ODataAdaptor || (adaptor instanceof ODataV4Adaptor) ||
            (adaptor instanceof WebApiAdaptor) || (adaptor instanceof WebMethodAdaptor) ||
            (adaptor instanceof CacheAdaptor) || (adaptor instanceof RemoteSaveAdaptor) ||
			adaptor instanceof UrlAdaptor);
    }
    return false;
}

/**
 * @param {IGanttData[]} records .
 * @param {boolean} isNotExtend .
 * @param {ITaskAddedEventArgs} eventArgs .
 * @param {Gantt} parent .
 * @param {boolean} isRecordAdded .
 * @returns {object[]} .
 * @hidden
 */
export function getTaskData(
    records: IGanttData[], isNotExtend?: boolean, eventArgs?: ITaskAddedEventArgs, parent?: Gantt,
    isRecordAdded?: boolean): object[] | object {
    if (eventArgs)
    {
        let result: object;
        for (let i: number = 0; i < records.length; i++) {
            const data: object = isNotExtend ?
                (records[parseInt(i.toString(), 10)].taskData) : extend({}, records[parseInt(i.toString(), 10)].taskData, {}, true);
            result = (data);
        }
        return result;
    }
    else {
        const result: object[] = [];
        for (let i: number = 0; i < records.length; i++) {
            if (!isNullOrUndefined(parent) && parent.timezone && !isRecordAdded) {
                updateDates(records[i as number], parent);
            }
            const data: object = isNotExtend ? (records[parseInt(i.toString(), 10)].taskData) :
                extend({}, records[parseInt(i.toString(), 10)].taskData, {}, true);
            result.push(data);
        }
        return result;
    }
}

/**
 * @param {IGanttData} record .
 * @param {Gantt} parent .
 * @returns {null} .
 * @hidden
 */
export function updateDates(record: IGanttData, parent: Gantt): void {
    // let startDate: Date = (record as IGanttData).taskData[parent.taskFields.startDate];
    if (record && !isNullOrUndefined((record as IGanttData).ganttProperties)) {
        const taskData: Object = (record as IGanttData).taskData;
        const ganttProps: ITaskData = (record as IGanttData).ganttProperties;
        // Update start date
        taskData[parent.taskFields.startDate] = parent.dateValidationModule.remove(
            ganttProps.startDate,
            parent.timezone
        );
        // Update end date if defined
        if (parent.taskFields.endDate !== null) {
            taskData[parent.taskFields.endDate] = parent.dateValidationModule.remove(
                ganttProps.endDate,
                parent.timezone
            );
        }
        // Update baseline dates if defined
        if (parent.taskFields.baselineStartDate || parent.taskFields.baselineEndDate) {
            taskData[parent.taskFields.baselineStartDate] = parent.dateValidationModule.remove(
                ganttProps.baselineStartDate,
                parent.timezone
            );
            taskData[parent.taskFields.baselineEndDate] = parent.dateValidationModule.remove(
                ganttProps.baselineEndDate,
                parent.timezone
            );
        }
        // Update custom date columns
        parent.editModule['processCustomDateColumns'](record, taskData, parent, 'remove');
    }
    return null;
}

/**
 * Describes the field names for one baseline slot.
 *
 * @hidden
 */
export interface IBaselineFieldNames {
    startDateField: string;
    endDateField: string;
    durationField: string;
    leftField: string;
    widthField: string;
}

/**
 * Describes one baseline slot in task data.
 *
 * @hidden
 */
export interface IBaselineDescriptor {
    index: number;
    startDate?: Date;
    endDate?: Date;
    left?: number;
    width?: number;
    duration?: number;
}

/**
 * Returns the field names for the requested baseline slot.
 * Baseline index 0 maps to the primary baseline fields.
 *
 * @param {number} index - The baseline index.
 * @returns {IBaselineFieldNames} - The field names for the baseline slot.
 * @hidden
 */
export function getBaselineFieldNames(index: number): IBaselineFieldNames {
    const suffix: string = index === 0 ? '' : index.toString();
    return {
        startDateField: 'baselineStartDate' + suffix,
        endDateField: 'baselineEndDate' + suffix,
        durationField: 'baselineDuration' + suffix,
        leftField: 'baseline' + suffix + 'Left',
        widthField: 'baseline' + suffix + 'Width'
    };
}

/**
 * Returns whether a numbered baseline should render.
 *
 * @param {Object.<string, boolean>} baselineVisibility - The baseline visibility map.
 * @param {number} index - The baseline index.
 * @returns {boolean} - True when the baseline is visible.
 * @hidden
 */
export function isBaselineVisible(baselineVisibility: { [key: string]: boolean }, index: number): boolean {
    return isNullOrUndefined(baselineVisibility) ? true : baselineVisibility['baseline' + index] !== false;
}

/**
 * Returns the baseline data for the requested slot.
 *
 * @param {ITaskData} data - The task data.
 * @param {number} index - The baseline index.
 * @returns {IBaselineDescriptor} - The resolved descriptor.
 * @hidden
 */
export function getBaselineDescriptor(data: ITaskData, index: number): IBaselineDescriptor {
    const fieldNames: IBaselineFieldNames = getBaselineFieldNames(index);
    const suffix: string = index === 0 ? '' : index.toString();
    return {
        index: index,
        startDate: data[fieldNames.startDateField],
        endDate: data[fieldNames.endDateField],
        left: index === 0 ? data.baselineLeft : data['baseline' + suffix + 'Left'],
        width: index === 0 ? data.baselineWidth : data['baseline' + suffix + 'Width'],
        duration: index === 0 ? data.baselineDuration : data['baselineDuration' + suffix]
    };
}

/**
 * @param {string} str .
 * @param {string[]} args .
 * @returns {string} .
 * @hidden
 */
export function formatString(str: string, args: string[]): string {
    let regx: RegExp;
    for (let i: number = 0; i < args.length; i++) {
        // eslint-disable-next-line security/detect-non-literal-regexp
        regx = new RegExp('\\{' + (i) + '\\}', 'gm');
        str = str.replace(regx, args[i as number].toString());
    }
    return str;
}

/**
 * @param {any} value .
 * @param {string} key1 .
 * @param {any} collection .
 * @param {string} key2
 * @returns {number} .
 * @hidden
 */
/* eslint-disable-next-line */
export function getIndex(value: any, key1: string, collection: any, key2?: string ): number {
    let index: number = - 1;
    for (let i: number = 0; i < collection.length; i++) {
        if (getValue(key1, collection[i as number]) === getValue(key1, value) && isNullOrUndefined(key2)
            || (!isNullOrUndefined(key2) && getValue(key1, collection[i as number]) === getValue(key1, value)
                && getValue(key2, collection[i as number]) === getValue(key2, value))) {
            index = i;
            break;
        }
    }
    return index;
}

/**
 * @param {number} value .
 * @returns {number} .
 * @hidden
 */
export function pixelToPoint(value: number): number {
    return (value * 76) / 92;
}

/**
 * @param {number} value .
 * @returns {number} .
 * @hidden
 */
export function pointToPixel(value: number): number {
    return (value * 92) / 76;
}

let uid: number = 0;

/**
 * @returns {number} .
 * @hidden
 */
export function getUid(): number {
    return uid++;
}

/**
 * @returns {number} A cryptographically secure random number .
 * @hidden
 */
export function getRandom(): number {
    const array: Uint32Array = new Uint32Array(1);
    window.crypto.getRandomValues(array);
    return array[0] / (0xFFFFFFFF + 1);
}

/**
 * Clone task data for copy/paste and context-menu operations.
 * Extracts task data, copies edited dates from ganttProperties, clears dependencies/children/parent.
 *
 * @param {IGanttData} record - The record to clone.
 * @param {Gantt} parent - The Gantt instance.
 * @param {boolean} includeChildren - If true, recursively clone child records to preserve the hierarchy on paste.
 * @returns {Object} The cloned task data.
 * @hidden
 */
export function cloneTaskData(record: IGanttData, parent: Gantt, includeChildren: boolean = true): Object {
    const taskfields: TaskFieldsModel = parent.taskFields;
    const data: Object = extend({}, {}, record.taskData, true);

    // Copy dates from ganttProperties (edited/computed values, not stale source values)
    if (data[taskfields.startDate]) {
        parent.setRecordValue(taskfields.startDate, record.ganttProperties.startDate, data, true);
    }
    if (record[taskfields.duration]) {
        parent.setRecordValue(taskfields.duration, record.ganttProperties.duration, data, true);
    }
    if (data[taskfields.endDate]) {
        parent.setRecordValue(taskfields.endDate, record.ganttProperties.endDate, data, true);
    }

    // Clear dependencies (predecessors are never copied)
    if (!isNullOrUndefined(taskfields.dependency)) {
        data[taskfields.dependency] = null;
    }

    // Preserve and recursively clone children to maintain hierarchy (§FD: hierarchy-aware-copy-paste)
    // If record has child records and includeChildren is true, recursively clone them to preserve the hierarchy on paste
    // Context menu operations (Add Above/Below/Child) pass includeChildren=false to copy only the task without children
    if (includeChildren && record.childRecords && record.childRecords.length > 0) {
        data[taskfields.child as string] = record.childRecords.map((childRecord: IGanttData) => {
            return cloneTaskData(childRecord, parent, includeChildren);
        });
    } else if (!isNullOrUndefined(taskfields.child) && data[taskfields.child]) {
        // If data has child field but no actual child records, delete it (flat task)
        delete data[taskfields.child];
    }

    // Clear parent ID
    if (!isNullOrUndefined(taskfields.parentID) && data[taskfields.parentID]) {
        data[taskfields.parentID] = null;
    }

    // ResourceView: keep only the resource entry matching the parent resource
    if (record && parent.viewType === 'ResourceView' && record.parentItem
        && data[parent.taskFields.resourceInfo as string]) {
        const parentItem: IGanttData = parent.getParentTask(record.parentItem);
        const resourceFieldId: string = parent.resourceFields.id;
        const taskResources: object[] = record.taskData[parent.taskFields.resourceInfo as string];
        const matchingResource: object = taskResources.find((resource: object) =>
            resource[resourceFieldId as string] === parentItem.ganttProperties.taskId
        );
        data[parent.taskFields.resourceInfo as string] = matchingResource ? [matchingResource] : [];
    }

    return data;
}
