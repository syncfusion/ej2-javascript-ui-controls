import { TreeGrid } from '../base/treegrid';
import { QueryOptions, Query, DataManager } from '@syncfusion/ej2-data';
import { getObject, AggregateType, calculateAggregate, Aggregate as GridAggregate, Grid, appendChildren } from '@syncfusion/ej2-grids';
import { ITreeData } from '../base';
import { findParentRecords } from '../utils';
import { isNullOrUndefined, setValue, NumberFormatOptions, DateFormatOptions, createElement, extend } from '@syncfusion/ej2-base';
import { AggregateColumn } from '../models/summary';
import { AggregateRowModel } from '../models/summary-model';
import { Column } from '../models';


/**
 * TreeGrid Aggregate module
 *
 * @hidden
 */
export class Aggregate {
    private parent: TreeGrid;
    private flatChildRecords: Object[];
    private summaryQuery: QueryOptions[];
    /**
     * Constructor for Aggregate module
     *
     * @param {TreeGrid} parent - Tree Grid instance
     */
    constructor(parent?: TreeGrid) {
        Grid.Inject(GridAggregate);
        this.parent = parent;
        this.flatChildRecords = [];
        this.summaryQuery = [];
    }

    /**
     * For internal use only - Get the module name.
     *
     * @private
     * @returns {string} Returns Summary module name
     */
    private getModuleName(): string {
        return 'summary';
    }

    public removeEventListener(): void {
        if (this.parent.isDestroyed) { return; }
    }

    /**
     * Function to calculate summary values
     *
     * @param {QueryOptions[]} summaryQuery - DataManager query for aggregate operations
     * @param {Object[]} filteredData - Filtered data collection
     * @param {boolean} isSort - Specified whether sorting operation performed
     * @hidden
     * @returns {Object[]} -  return flat records with summary values
     */
    public calculateSummaryValue(summaryQuery: QueryOptions[], filteredData: Object[], isSort: boolean): Object[] {
        this.summaryQuery = summaryQuery;
        let parentRecord: ITreeData;
        const isGantt: string = 'isGantt';
        const isGanttHost: boolean = this.parent[`${isGantt}`];
        const isFlatDataSource: boolean = filteredData === this.parent.flatData;
        const parentData: Object[] = filteredData.filter((data: Object) => !getObject('isSummaryRow', data));
        const parentRecords: Object = findParentRecords(parentData);
        const flatRecords: Object[] = (<Object[]>parentData).slice();
        const summaryLength: number = Object.keys(this.parent.aggregates).length;
        const dataLength: number = Object.keys(parentRecords).length; let childRecordsLength: number;
        const columns: Column[] = this.parent.getColumns();
        if (this.parent.aggregates.filter((x: AggregateRowModel) => x.showChildSummary).length) {
            // Group descendants once. Virtual scrolling re-runs this path for the full flat result,
            // and scanning the result per parent made each refresh quadratic in the row count.
            const descendantsByParent: { [key: string]: Object[] } = this.groupDescendantsByParent(flatRecords);
            for (let i: number = 0, len: number = dataLength; i < len; i++) {
                parentRecord = parentRecords[parseInt(i.toString(), 10)];
                this.flatChildRecords = descendantsByParent[parentRecord.uniqueID] || [];
                childRecordsLength = this.flatChildRecords.length;
                if (childRecordsLength) {
                    const childRecords: Object[] = getObject('childRecords', parentRecord) || [];
                    const existingSummaryRows: Object[] = childRecords.filter((e: ITreeData) =>
                        getObject('isSummaryRow', e) && getObject('parentUniqueID', e) === parentRecord.uniqueID);
                    existingSummaryRows.forEach((summaryRow: Object) => {
                        const summaryIndex: number = flatRecords.indexOf(summaryRow);
                        if (summaryIndex !== -1) {
                            flatRecords.splice(summaryIndex, 1);
                        }
                        const childSummaryIndex: number = childRecords.indexOf(summaryRow);
                        if (childSummaryIndex !== -1) {
                            childRecords.splice(childSummaryIndex, 1);
                        }
                    });
                    for (let summaryRowIndex: number = 1, len: number = summaryLength; summaryRowIndex <= len; summaryRowIndex++) {
                        let item: Object; item = {};
                        for (let i: number = 0; i < columns.length; i++) {
                            const  field: string = (isNullOrUndefined(getObject('field', columns[parseInt(i.toString(), 10)]))) ?
                                columns[parseInt(i.toString(), 10)] : getObject('field', (columns[parseInt(i.toString(), 10)]));
                            item[`${field}`] = null;
                        }
                        item = this.createSummaryItem(item,  this.parent.aggregates[summaryRowIndex - 1]);
                        if (this.parent.aggregates[summaryRowIndex - 1].showChildSummary) {
                            let idx: number;
                            flatRecords.map((e: ITreeData, i: number) => {
                                if (e.uniqueID === parentRecord.uniqueID) { idx = i; return; } });
                            const currentIndex: number = idx + childRecordsLength + summaryRowIndex;
                            const summaryParent: ITreeData = extend({}, parentRecord);
                            delete summaryParent.childRecords;
                            delete summaryParent[this.parent.childMapping];
                            setValue('parentItem', summaryParent, item);
                            const level: number = getObject('level', summaryParent);
                            setValue('level', level + 1, item);
                            setValue('isSummaryRow', true, item);
                            setValue('parentUniqueID', summaryParent.uniqueID, item);
                            if (isSort) {
                                if (childRecords.length) {
                                    childRecords.push(item);
                                }
                            }
                            flatRecords.splice(currentIndex, 0, item);
                        } else {
                            continue;
                        }
                    }
                    this.flatChildRecords = [];
                }
            }
        } else {
            const items: Object = {};
            for (let columnIndex: number = 0, length: number = columns.length; columnIndex < length; columnIndex++) {
                const fields: string = isNullOrUndefined(getObject('field', columns[parseInt(columnIndex.toString(), 10)])) ?
                    columns[parseInt(columnIndex.toString(), 10)] : getObject('field', columns[parseInt(columnIndex.toString(), 10)]);
                items[`${fields}`] = null;
            }
            for (let summaryRowIndex: number = 1, length: number = summaryLength; summaryRowIndex <= length; summaryRowIndex++) {
                this.createSummaryItem(items,  this.parent.aggregates[summaryRowIndex - 1]);
            }
        }
        if (isGanttHost && isFlatDataSource) {
            this.parent.flatData = flatRecords;
        }
        return flatRecords;
    }

    /**
     * Groups every descendant under each ancestor present in the current result.
     * Parent identity is resolved through one uniqueID index instead of filtering
     * the full result for every child, which previously dominated virtual-scroll refreshes.
     *
     * @param {Object[]} flatData - Current flat result without previously inserted summary rows
     * @returns {Object} Descendants keyed by ancestor uniqueID
     */
    private groupDescendantsByParent(flatData: Object[]): { [key: string]: Object[] } {
        const recordById: { [key: string]: ITreeData } = {};
        const descendantsByParent: { [key: string]: Object[] } = {};
        for (let i: number = 0, len: number = flatData.length; i < len; i++) {
            const record: ITreeData = flatData[parseInt(i.toString(), 10)] as ITreeData;
            if (!isNullOrUndefined(record) && !isNullOrUndefined(record.uniqueID)) {
                recordById[record.uniqueID] = record;
            }
        }
        for (let i: number = 0, len: number = flatData.length; i < len; i++) {
            const record: ITreeData = flatData[parseInt(i.toString(), 10)] as ITreeData;
            let parent: ITreeData = this.resolveParentRecord(record, recordById);
            while (!isNullOrUndefined(parent)) {
                const parentId: string = parent.uniqueID;
                if (isNullOrUndefined(descendantsByParent[`${parentId}`])) {
                    descendantsByParent[`${parentId}`] = [];
                }
                descendantsByParent[`${parentId}`].push(record);
                parent = this.resolveParentRecord(parent, recordById);
            }
        }
        return descendantsByParent;
    }

    private resolveParentRecord(record: ITreeData, recordById: { [key: string]: ITreeData }): ITreeData {
        if (isNullOrUndefined(record) || isNullOrUndefined(record.parentItem)) {
            return null;
        }
        const parentId: string = record.parentItem.uniqueID;
        if (!isNullOrUndefined(parentId) && !isNullOrUndefined(recordById[`${parentId}`])) {
            return recordById[`${parentId}`];
        }
        return null;
    }

    private createSummaryItem(itemData: Object, summary: AggregateRowModel): Object {
        const summaryColumnLength: number = Object.keys(summary.columns).length;
        for (let i: number = 0, len: number = summaryColumnLength; i < len; i++) {
            const displayColumn: string = isNullOrUndefined(summary.columns[parseInt(i.toString(), 10)].columnName) ?
                summary.columns[parseInt(i.toString(), 10)].field : summary.columns[parseInt(i.toString(), 10)].columnName;
            const keys: string[] = Object.keys(itemData);
            for (const key of keys) {
                if (key === displayColumn) {
                    if (this.flatChildRecords.length) {
                        itemData[`${key}`] = this.getSummaryValues(summary.columns[parseInt(i.toString(), 10)] as AggregateColumn, this.flatChildRecords);
                    } else if (this.parent.isLocalData) {
                        const data: Object[] = this.parent.dataSource instanceof DataManager ? this.parent.dataSource.dataSource.json
                            : this.parent.flatData;
                        itemData[`${key}`] = this.getSummaryValues(summary.columns[parseInt(i.toString(), 10)] as AggregateColumn, data);
                    }
                } else {
                    continue;
                }
            }
        }
        return itemData;
    }

    private getSummaryValues(summaryColumn: AggregateColumn, summaryData: Object[]): string {
        const qry: Query =  new Query(); const single: Object = {};
        const helper: Object & { format?: Function } = {};
        const type: string = !isNullOrUndefined(summaryColumn.field) ?
            this.parent.getColumnByField(summaryColumn.field).type : undefined;
        summaryColumn.setPropertiesSilent({format: this.getFormatFromType(summaryColumn.format, type)});
        summaryColumn.setFormatter(this.parent.grid.locale);
        const formatFn: Function = summaryColumn.getFormatter() || ((): Function => (a: Object) => a)();
        summaryColumn.setTemplate(helper);
        const tempObj: { fn: Function, property: string } = summaryColumn.getTemplate(2);
        qry.queries = this.summaryQuery;
        qry.requiresCount();
        const sumData: Object[] = new DataManager(summaryData).executeLocal(qry);
        let types: AggregateType[] = <AggregateType[]>summaryColumn.type; let summaryKey: string;
        types = <AggregateType[]>[summaryColumn.type];
        for (let i: number = 0; i < types.length; i++) {
            summaryKey = types[parseInt(i.toString(), 10)];
            const key: string = summaryColumn.field + ' - ' + types[parseInt(i.toString(), 10)].toLowerCase();
            const val: Object = types[parseInt(i.toString(), 10)] !== 'Custom' ? getObject('aggregates', sumData) :
            /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                calculateAggregate(types[parseInt(i.toString(), 10)], sumData, summaryColumn as any, this.parent);
            const disp: string = summaryColumn.columnName;
            const value: Object = types[parseInt(i.toString(), 10)] !== 'Custom' ? val[`${key}`] : val;
            single[`${disp}`] = single[`${disp}`] || {}; single[`${disp}`][`${key}`] = value;
            single[`${disp}`][types[parseInt(i.toString(), 10)]] = (!isNullOrUndefined(val) && !isNullOrUndefined(value)) ? formatFn(value) : ' ';
        }
        helper.format = summaryColumn.getFormatter();
        const cellElement: Element = createElement('td', {
            className: 'e-summary'
        });
        if ((<{ isReact?: boolean }>this.parent).isReact && typeof (summaryColumn.footerTemplate) !== 'string') {
            const renderReactTemplates: string = 'renderReactTemplates';
            tempObj.fn(single[summaryColumn.columnName], this.parent, tempObj.property, '', null, null, cellElement);
            this.parent[`${renderReactTemplates}`]();
        } else {
            appendChildren(cellElement, tempObj.fn(single[summaryColumn.columnName], this.parent, tempObj.property));
        }
        const value: string = single[`${summaryColumn.columnName}`][`${summaryKey}`];
        return cellElement.innerHTML.indexOf(value) === -1 ? cellElement.innerHTML + value : cellElement.innerHTML;
    }

    private getFormatFromType(summaryformat: string| NumberFormatOptions, type: string):
    string | NumberFormatOptions | DateFormatOptions {
        if (isNullOrUndefined(type) || typeof summaryformat !== 'string') {
            return summaryformat;
        }
        let obj: string | NumberFormatOptions | DateFormatOptions;
        switch (type) {
        case 'number':
            obj = { format: summaryformat };
            break;
        case 'datetime':
            obj = { type: 'dateTime', skeleton: summaryformat };
            break;
        case 'date':
            obj = { type: type, skeleton: summaryformat };
            break;
        }
        return obj;
    }

    /**
     * To destroy the Aggregate module
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.removeEventListener();
    }
}
