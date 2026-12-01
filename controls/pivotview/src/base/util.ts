import { IDataOptions, IFieldOptions, IFilter, ISort, IFormatSettings, IFieldListOptions, IMembers, PivotEngine, IDataSet } from './engine';
import { IDrillOptions, IValueSortSettings, IGroupSettings, IConditionalFormatSettings, ICustomGroups, FieldItemInfo } from './engine';
import { ICalculatedFieldSettings, IAuthenticationInfo, IGridValues, IAxisSet } from './engine';
import { isNullOrUndefined, L10n, select } from '@syncfusion/ej2-base';
import { PivotView, PivotViewModel } from '../pivotview';
import { PivotFieldList, PivotFieldListModel } from '../pivotfieldlist';
import { DataManager, Query } from '@syncfusion/ej2-data';
import { SummaryTypes } from './types';
import { IOlapCustomProperties, IOlapField, IOlapFieldListOptions, OlapEngine } from './olap/engine';
import { HeadersSortEventArgs, PivotActionInfo, CSVParseResult } from '../common/base/interface';
import { PdfPageSize } from '@syncfusion/ej2-grids';
import { SizeF } from '@syncfusion/ej2-pdf-export';
import { PivotChart } from '../pivotchart/base/pivotchart';
import * as cls from '../common/base/css-constant';
import { DrillOptionsModel } from '../model/datasourcesettings-model';
import * as events from '../common/base/constant';
/**
 * This is a file to perform common utility for OLAP and Relational datasource
 *
 * @hidden
 */

export class PivotUtil {
    /**
     * Returns true when the chart plots every value field on its own axis. Accumulation
     * charts (Pie, Doughnut, Funnel, Pyramid) and Pareto plot a single measure even when
     * `enableMultipleAxis` is enabled.
     *
     * @param {any} chartSettings - Specifies the chart settings.
     * @returns {boolean} - Whether the chart is rendered with multiple value axes.
     * @hidden
     */
    public static isMultiAxisChart(chartSettings: { enableMultipleAxis?: boolean, chartSeries?: { type?: string } }): boolean {
        const type: string = chartSettings.chartSeries ? chartSettings.chartSeries.type : undefined;
        return !!chartSettings.enableMultipleAxis &&
            ['Pie', 'Pyramid', 'Doughnut', 'Funnel', 'Pareto'].indexOf(type) < 0;
    }

    public static getType(value: string | number | Date): string {
        let val: string;
        const dateValue: Date = new Date(value as string | number);
        if (typeof value === 'boolean') {
            val = 'boolean';
        } else if (!isNaN(Number(value))) {
            val = 'number';
        } else if (dateValue instanceof Date && !isNaN(dateValue.valueOf())) {
            val = (dateValue && dateValue.getDay() && (dateValue.getHours() > 0 || dateValue.getMinutes() > 0 ||
                dateValue.getSeconds() > 0 || dateValue.getMilliseconds() > 0) ? 'datetime' : 'date');
        } else {
            val = typeof(value);
        }
        return val;
    }

    public static resetTime(date: Date): Date {
        date.setHours(0, 0, 0, 0);
        return date;
    }

    /**
     * Assigns an instance id to a value field without raising a property-change notification.
     *
     * @param {IFieldOptions} field - The value field.
     * @param {string} instanceId - The instance id to assign.
     * @returns {void}
     * @hidden
     */
    public static setInstanceIdSilently(field: IFieldOptions, instanceId: string): void {
        if (!field || field.instanceId === instanceId) {
            return;
        }
        const setter: (props: object, muteOnChange?: boolean) => void =
            (field as IFieldOptions & { setProperties?: (props: object, muteOnChange?: boolean) => void }).setProperties;
        if (typeof setter === 'function') {
            setter.call(field, { instanceId: instanceId }, true);
        } else {
            field.instanceId = instanceId;
        }
    }

    /**
     * @param {Object} dataSourceSettings - The changed data-source settings.
     * @param {Array | Object} dataSourceSettings.values - The changed value-field entries.
     * @returns {boolean} Whether the update contains only generated value instance IDs.
     * @hidden
     */
    public static isValueInstanceIdOnlyUpdate(dataSourceSettings: {
        values?: IFieldOptions[] | { [key: string]: IFieldOptions };
    }): boolean {
        const settingsKeys: string[] = dataSourceSettings ? Object.keys(dataSourceSettings) : [];
        if (settingsKeys.length !== 1 || settingsKeys[0] !== 'values' || !dataSourceSettings.values) {
            return false;
        }
        const valueEntries: IFieldOptions[] | { [key: string]: IFieldOptions } = dataSourceSettings.values;
        const values: IFieldOptions[] = Array.isArray(valueEntries) ? valueEntries :
            Object.keys(valueEntries).map((key: string) => {
                const descriptor: PropertyDescriptor = Object.getOwnPropertyDescriptor(valueEntries, key);
                return descriptor ? descriptor.value as IFieldOptions : null;
            });
        return values.length > 0 && values.every((value: IFieldOptions) => {
            if (!value) {
                return false;
            }
            const changedField: IFieldOptions = (value as IFieldOptions & { properties?: IFieldOptions }).properties || value;
            const changedProperties: string[] = Object.keys(changedField);
            return changedProperties.length === 1 && changedProperties[0] === 'instanceId' &&
                typeof changedField.instanceId === 'string' && changedField.instanceId !== '';
        });
    }

    public static getClonedData(data: { [key: string]: Object }[]): { [key: string]: Object }[] {
        const clonedData: { [key: string]: Object }[] = [];
        if (data) {
            for (const item of data as { [key: string]: Object }[]) {
                const fields: string[] = Object.keys(item);
                let keyPos: number = 0;
                const framedSet: { [key: string]: Object } = {};
                while (keyPos < fields.length) {
                    framedSet[fields[keyPos as number]] = item[fields[keyPos as number]];
                    keyPos++;
                }
                clonedData.push(framedSet);
            }
        }
        return clonedData;
    }

    public static getClonedCSVData(data: string[][]): string[][] {
        const clonedData: string[][] = data.map((row: string[]) => [...row]);
        return clonedData;
    }

    private static getDefinedObj(
        data: { [key: string]: string } | IDataOptions | IFieldOptions | IOlapField | IFilter | ISort | ICustomGroups
        | IGroupSettings | IConditionalFormatSettings
    ): { [key: string]: string } {
        let keyPos: number = 0;
        let framedSet: { [key: string]: string } = {};
        if (!(data === null || data === undefined)) {
            const fields: string[] = Object.keys(data);
            while (keyPos < fields.length) {
                if (!((data as { [key: string]: string })[fields[keyPos as number]] === null
                    || (data as { [key: string]: string })[fields[keyPos as number]] === undefined)) {
                    framedSet[fields[keyPos as number]] = (data as { [key: string]: string })[fields[keyPos as number]];
                }
                keyPos++;
            }
        } else {
            framedSet = data as { [key: string]: string };
        }
        return framedSet;
    }

    public static inArray(value: Object, collection: Object[]): number {
        if (collection) {
            for (let i: number = 0, cnt: number = collection.length; i < cnt; i++) {
                if (collection[i as number] === value) {
                    return i;
                }
            }
        }
        return -1;
    }

    public static setPivotProperties(control: PivotView | PivotFieldList, properties: { [key: string]: Object }): void {
        control.allowServerDataBinding = false;
        if ((control as PivotFieldList).pivotGridModule) {
            (control as PivotFieldList).pivotGridModule.allowServerDataBinding = false;
        }
        control.setProperties(properties, true);
        control.allowServerDataBinding = true;
        if ((control as PivotFieldList).pivotGridModule) {
            (control as PivotFieldList).pivotGridModule.allowServerDataBinding = true;
        }
    }

    /**
     * Generates a deterministic identifier for a value-field instance.
     *
     * @param {string} name - Source field name.
     * @param {string} [type] - Aggregation type.
     * @param {string} [caption] - Field caption.
     * @returns {string} - Generated instance identifier.
     * @hidden
     */
    public static generateInstanceId(name: string, type?: string, caption?: string): string {
        if (!name) {
            return '';
        }
        const instanceSignature: string = name + '\u0000' + (type || '') + '\u0000' + (caption || '');
        let hash: number = 5381;
        for (let i: number = 0; i < instanceSignature.length; i++) {
            hash = ((hash << 5) + hash) + instanceSignature.charCodeAt(i);
            hash = hash & hash;
        }
        const unsigned: number = hash >>> 0;
        const hex: string = unsigned.toString(16);
        return 'val_' + (hex.length < 8 ? ('00000000' + hex).slice(-8) : hex);
    }

    /**
     * Returns an existing instance identifier or generates one when absent.
     * This helper does not mutate the supplied field; callers that need to
     * materialize the identifier must assign the returned value explicitly.
     *
     * @param {IFieldOptions} field - Value-field instance.
     * @param {number} [arrayIndex] - Optional position used as a tie-breaker.
     * @returns {string} - Existing or generated instance identifier.
     * @hidden
     */
    public static getOrGenerateInstanceId(field: IFieldOptions, arrayIndex?: number): string {
        if (!field) {
            return '';
        }
        if (field.instanceId) {
            return field.instanceId;
        }
        let id: string;
        if (typeof arrayIndex === 'number' && arrayIndex >= 0) {
            const instanceSignature: string = (field.name || '') + '\u0000' +
                (field.type || '') + '\u0000' +
                (field.caption || '') + '\u0000' + arrayIndex;
            let hash: number = 5381;
            for (let i: number = 0; i < instanceSignature.length; i++) {
                hash = ((hash << 5) + hash) + instanceSignature.charCodeAt(i);
                hash = hash & hash;
            }
            const unsigned: number = hash >>> 0;
            const hex: string = unsigned.toString(16);
            id = 'val_' + (hex.length < 8 ? ('00000000' + hex).slice(-8) : hex);
        } else {
            id = this.generateInstanceId(field.name, field.type, field.caption);
        }
        return id;
    }

    public static getClonedDataSourceSettings(dataSourceSettings: IDataOptions): IDataOptions {
        const clonesDataSource: IDataOptions = this.getDefinedObj({
            type: dataSourceSettings.type,
            catalog: dataSourceSettings.catalog,
            cube: dataSourceSettings.cube,
            providerType: dataSourceSettings.providerType,
            url: dataSourceSettings.url,
            delimiter: dataSourceSettings.delimiter,
            enableQuotedLineBreaks: dataSourceSettings.enableQuotedLineBreaks,
            localeIdentifier: dataSourceSettings.localeIdentifier,
            excludeFields: isNullOrUndefined(dataSourceSettings.excludeFields) ? [] : [...dataSourceSettings.excludeFields],
            expandAll: dataSourceSettings.expandAll,
            allowLabelFilter: dataSourceSettings.allowLabelFilter,
            allowValueFilter: dataSourceSettings.allowValueFilter,
            allowMemberFilter: dataSourceSettings.allowMemberFilter,
            enableSorting: dataSourceSettings.enableSorting ? true : false,
            rows: this.cloneFieldSettings(dataSourceSettings.rows),
            columns: this.cloneFieldSettings(dataSourceSettings.columns),
            filters: this.cloneFieldSettings(dataSourceSettings.filters),
            values: this.cloneFieldSettings(dataSourceSettings.values),
            filterSettings: this.cloneFilterSettings(dataSourceSettings.filterSettings),
            sortSettings: this.cloneSortSettings(dataSourceSettings.sortSettings),
            drilledMembers: this.cloneDrillMemberSettings(dataSourceSettings.drilledMembers),
            valueSortSettings: this.CloneValueSortObject(dataSourceSettings.valueSortSettings),
            valueAxis: dataSourceSettings.valueAxis,
            valueIndex: dataSourceSettings.valueIndex,
            grandTotalsPosition: dataSourceSettings.grandTotalsPosition,
            formatSettings: this.cloneFormatSettings(dataSourceSettings.formatSettings),
            calculatedFieldSettings: this.cloneCalculatedFieldSettings(dataSourceSettings.calculatedFieldSettings),
            fieldMapping: this.cloneFieldSettings(dataSourceSettings.fieldMapping),
            showSubTotals: dataSourceSettings.showSubTotals,
            showRowSubTotals: dataSourceSettings.showRowSubTotals,
            showColumnSubTotals: dataSourceSettings.showColumnSubTotals,
            subTotalsPosition: dataSourceSettings.subTotalsPosition,
            showGrandTotals: dataSourceSettings.showGrandTotals,
            showRowGrandTotals: dataSourceSettings.showRowGrandTotals,
            showColumnGrandTotals: dataSourceSettings.showColumnGrandTotals,
            showHeaderWhenEmpty: dataSourceSettings.showHeaderWhenEmpty,
            alwaysShowValueHeader: dataSourceSettings.alwaysShowValueHeader,
            conditionalFormatSettings: this.cloneConditionalFormattingSettings(dataSourceSettings.conditionalFormatSettings),
            emptyCellsTextContent: dataSourceSettings.emptyCellsTextContent,
            groupSettings: this.cloneGroupSettings(dataSourceSettings.groupSettings),
            showAggregationOnValueField: dataSourceSettings.showAggregationOnValueField,
            authentication: this.CloneAuthenticationObject(dataSourceSettings.authentication)
        } as IDataOptions);
        return clonesDataSource;
    }

    public static getClonedFieldList(fieldListObj: IFieldListOptions | IOlapFieldListOptions,
                                     isMemberIncluded?: boolean): IFieldListOptions | IOlapFieldListOptions {
        const keys: string[] = Object.keys(fieldListObj);
        const clonedfieldlistObj: IOlapFieldListOptions = {};
        for (let i: number = 0, keysLength: number = keys.length; i < keysLength; i++) {
            const fieldlistObj: IOlapField = fieldListObj[keys[i as number]];
            if (fieldListObj[keys[i as number]]) {
                clonedfieldlistObj[keys[i as number]] = {
                    type: fieldlistObj.type,
                    caption: fieldlistObj.caption,
                    id: fieldlistObj.id,
                    isSelected: fieldlistObj.isSelected,
                    sort: fieldlistObj.sort,
                    filterType: fieldlistObj.filterType,
                    index: fieldlistObj.index,
                    filter: isMemberIncluded ? [] : fieldlistObj.filter,
                    isCustomField: fieldlistObj.isCustomField,
                    showRemoveIcon: fieldlistObj.showRemoveIcon,
                    showFilterIcon: fieldlistObj.showFilterIcon,
                    showSortIcon: fieldlistObj.showSortIcon,
                    showNoDataItems: fieldlistObj.showNoDataItems,
                    isCalculatedField: fieldlistObj.isCalculatedField,
                    showEditIcon: fieldlistObj.showEditIcon,
                    showValueTypeIcon: fieldlistObj.showValueTypeIcon,
                    allowDragAndDrop: fieldlistObj.allowDragAndDrop,
                    showSubTotals: fieldlistObj.showSubTotals,
                    expandAll: fieldlistObj.expandAll,
                    pid: fieldlistObj.pid,
                    aggregateType: fieldlistObj.aggregateType,
                    baseField: fieldlistObj.baseField,
                    baseItem: fieldlistObj.baseItem,
                    allowCrossGroupCalculation: fieldlistObj.allowCrossGroupCalculation,
                    runningTotalDirection: fieldlistObj.runningTotalDirection,
                    dateMember: isMemberIncluded ? [] : this.cloneDateMembers(fieldlistObj.dateMember),
                    members: isMemberIncluded ? {} : this.cloneFormatMembers(fieldlistObj.members),
                    formatString: fieldlistObj.formatString,
                    format: fieldlistObj.format,
                    formula: fieldlistObj.formula,
                    isExcelFilter: fieldlistObj.isExcelFilter,
                    membersOrder: (fieldlistObj.membersOrder ? [...fieldlistObj.membersOrder] :
                        fieldlistObj.membersOrder) as string[] | number[],
                    isAlphanumeric: fieldlistObj.isAlphanumeric,
                    tag: fieldlistObj.tag,
                    expanded: fieldlistObj.expanded,
                    spriteCssClass: fieldlistObj.spriteCssClass,
                    name: fieldlistObj.name,
                    defaultHierarchy: fieldlistObj.defaultHierarchy,
                    hasAllMember: fieldlistObj.hasAllMember,
                    allMember: fieldlistObj.allMember,
                    isChecked: fieldlistObj.isChecked,
                    filterMembers: this.cloneFieldMembers(fieldlistObj.filterMembers),
                    childMembers: isMemberIncluded ? [] : this.cloneFieldMembers(fieldlistObj.childMembers),
                    searchMembers: isMemberIncluded ? [] : this.cloneFieldMembers(fieldlistObj.searchMembers),
                    htmlAttributes: this.getDefinedObj(fieldlistObj.htmlAttributes),
                    currrentMembers: isMemberIncluded ? {} : this.cloneFormatMembers(fieldlistObj.currrentMembers),
                    isHierarchy: fieldlistObj.isHierarchy,
                    isNamedSets: fieldlistObj.isNamedSets,
                    actualFilter: fieldlistObj.actualFilter ? [...fieldlistObj.actualFilter] : fieldlistObj.actualFilter,
                    levels: isMemberIncluded ? [] : this.cloneFieldMembers(fieldlistObj.levels),
                    levelCount: fieldlistObj.levelCount,
                    fieldType: fieldlistObj.fieldType,
                    memberType: fieldlistObj.memberType,
                    parentHierarchy: fieldlistObj.parentHierarchy
                };
            }
        }
        return clonedfieldlistObj;
    }

    public static cloneDateMembers(collection: IAxisSet[]): IAxisSet[] {
        if (collection) {
            const clonedCollection: IAxisSet[] = [];
            for (const set of collection) {
                clonedCollection.push({
                    formattedText: set.formattedText,
                    actualText: set.actualText
                });
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    public static cloneFormatMembers(collection: IMembers): IMembers {
        if (collection) {
            const keys: string[] = Object.keys(collection);
            const clonedFormatMembers: { [key: string]: Object } = {};
            for (let i: number = 0, keysLength: number = keys.length; i < keysLength; i++) {
                const cloneFormatMembersObj: IMembers = collection[keys[i as number]] as IMembers;
                clonedFormatMembers[keys[i as number]] = {
                    index: cloneFormatMembersObj.index ? [...(cloneFormatMembersObj.index as number[])] : cloneFormatMembersObj.index,
                    isDrilled: cloneFormatMembersObj.isDrilled,
                    ordinal: cloneFormatMembersObj.ordinal
                };
            }
            return clonedFormatMembers;
        } else {
            return collection;
        }
    }

    public static cloneFieldMembers(collection: IOlapField[]): IOlapField[] {
        if (collection) {
            const clonedCollection: IOlapField[] = [];
            for (const set of collection) {
                clonedCollection.push({
                    caption: set.caption,
                    hasChildren: set.hasChildren,
                    id: set.id,
                    isSelected: set.isSelected,
                    name: set.name,
                    tag: set.tag,
                    htmlAttributes: this.getDefinedObj(set.htmlAttributes),
                    type: set.type,
                    spriteCssClass: set.spriteCssClass,
                    pid: set.pid,
                    isChecked: set.isChecked
                });
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    public static updateDataSourceSettings(control: PivotView | PivotFieldList, dataSourceSettings: IDataOptions): void {
        if (control) {
            this.setPivotProperties(control, {
                dataSourceSettings: this.getDefinedObj({
                    type: dataSourceSettings.type,
                    catalog: dataSourceSettings.catalog,
                    cube: dataSourceSettings.cube,
                    providerType: dataSourceSettings.providerType,
                    url: dataSourceSettings.url,
                    delimiter: dataSourceSettings.delimiter,
                    enableQuotedLineBreaks: dataSourceSettings.enableQuotedLineBreaks,
                    localeIdentifier: dataSourceSettings.localeIdentifier,
                    excludeFields: isNullOrUndefined(dataSourceSettings.excludeFields) ? [] : dataSourceSettings.excludeFields,
                    expandAll: dataSourceSettings.expandAll,
                    allowLabelFilter: dataSourceSettings.allowLabelFilter,
                    allowValueFilter: dataSourceSettings.allowValueFilter,
                    allowMemberFilter: dataSourceSettings.allowMemberFilter,
                    enableSorting: dataSourceSettings.enableSorting ? true : false,
                    rows: dataSourceSettings.rows,
                    columns: dataSourceSettings.columns,
                    filters: dataSourceSettings.filters,
                    values: dataSourceSettings.values,
                    filterSettings: this.cloneFilterSettings(dataSourceSettings.filterSettings),
                    sortSettings: dataSourceSettings.sortSettings,
                    drilledMembers: dataSourceSettings.drilledMembers,
                    valueSortSettings: dataSourceSettings.valueSortSettings,
                    valueAxis: dataSourceSettings.valueAxis,
                    grandTotalsPosition: dataSourceSettings.grandTotalsPosition,
                    formatSettings: dataSourceSettings.formatSettings,
                    calculatedFieldSettings: dataSourceSettings.calculatedFieldSettings,
                    fieldMapping: dataSourceSettings.fieldMapping,
                    showSubTotals: dataSourceSettings.showSubTotals,
                    showRowSubTotals: dataSourceSettings.showRowSubTotals,
                    showColumnSubTotals: dataSourceSettings.showColumnSubTotals,
                    subTotalsPosition: dataSourceSettings.subTotalsPosition,
                    showGrandTotals: dataSourceSettings.showGrandTotals,
                    showRowGrandTotals: dataSourceSettings.showRowGrandTotals,
                    showColumnGrandTotals: dataSourceSettings.showColumnGrandTotals,
                    showHeaderWhenEmpty: dataSourceSettings.showHeaderWhenEmpty,
                    alwaysShowValueHeader: dataSourceSettings.alwaysShowValueHeader,
                    conditionalFormatSettings: dataSourceSettings.conditionalFormatSettings,
                    emptyCellsTextContent: dataSourceSettings.emptyCellsTextContent,
                    groupSettings: dataSourceSettings.groupSettings,
                    showAggregationOnValueField: dataSourceSettings.showAggregationOnValueField,
                    authentication: this.CloneAuthenticationObject(dataSourceSettings.authentication)
                } as IDataOptions)
            });
        }
    }

    public static cloneFieldSettings(collection: IFieldOptions[]): IFieldOptions[] {
        if (collection) {
            const clonedCollection: IFieldOptions[] = [];
            for (const set of collection) {
                clonedCollection.push(this.getDefinedObj({
                    name: set.name,
                    caption: set.caption,
                    axis: set.axis,
                    instanceId: set.instanceId,
                    baseField: set.baseField,
                    baseItem: set.baseItem,
                    allowCrossGroupCalculation: set.allowCrossGroupCalculation,
                    runningTotalDirection: set.runningTotalDirection,
                    isCalculatedField: set.isCalculatedField,
                    isNamedSet: set.isNamedSet,
                    showNoDataItems: set.showNoDataItems,
                    showSubTotals: set.showSubTotals,
                    type: set.type,
                    dataType: set.dataType,
                    showFilterIcon: set.showFilterIcon,
                    showSortIcon: set.showSortIcon,
                    showRemoveIcon: set.showRemoveIcon,
                    showValueTypeIcon: set.showValueTypeIcon,
                    showEditIcon: set.showEditIcon,
                    allowDragAndDrop: set.allowDragAndDrop,
                    expandAll: set.expandAll,
                    groupName: set.groupName
                } as IFieldOptions));
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    public static cloneOlapFieldSettings(collection: IOlapField[]): IOlapField[] {
        if (collection) {
            const clonedCollection: IOlapField[] = [];
            for (const set of collection) {
                clonedCollection.push(this.getDefinedObj({
                    caption: set.caption,
                    hasChildren: set.hasChildren,
                    id: set.id,
                    isSelected: set.isSelected,
                    name: set.name,
                    spriteCssClass: set.spriteCssClass,
                    tag: set.tag,
                    type: set.type,
                    pid: set.pid,
                    expanded: set.expanded,
                    defaultHierarchy: set.defaultHierarchy,
                    hasAllMember: set.hasAllMember,
                    allMember: set.allMember,
                    isChecked: set.isChecked,
                    filterMembers: set.filterMembers,
                    formula: set.formula,
                    childMembers: set.childMembers,
                    searchMembers: set.searchMembers,
                    htmlAttributes: this.getDefinedObj(set.htmlAttributes),
                    currrentMembers: set.currrentMembers,
                    isHierarchy: set.isHierarchy,
                    isNamedSets: set.isNamedSets,
                    formatString: set.formatString,
                    actualFilter: set.actualFilter,
                    levels: set.levels,
                    levelCount: set.levelCount,
                    memberType: set.memberType,
                    fieldType: set.fieldType,
                    parentHierarchy: set.parentHierarchy
                } as IOlapField));
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    public static cloneFilterSettings(collection: IFilter[]): IFilter[] {
        if (collection) {
            const clonedCollection: IFilter[] = [];
            for (const set of collection) {
                clonedCollection.push(this.getDefinedObj({
                    name: set.name,
                    type: set.type,
                    condition: set.condition,
                    items: set.items ? [...set.items] : set.items,
                    levelCount: set.levelCount,
                    measure: set.measure,
                    selectedField: set.selectedField,
                    showDateFilter: set.showDateFilter,
                    showLabelFilter: set.showLabelFilter,
                    showNumberFilter: set.showNumberFilter,
                    value1: set.value1,
                    value2: set.value2,
                    mode: set.mode
                } as IFilter));
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    private static cloneSortSettings(collection: ISort[]): ISort[] {
        if (collection) {
            const clonedCollection: ISort[] = [];
            for (const set of collection) {
                clonedCollection.push(this.getDefinedObj({
                    name: set.name,
                    order: set.order,
                    membersOrder: set.membersOrder ? [...set.membersOrder] : set.membersOrder
                } as ISort));
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    /**
     * It format the headers of pivot table.
     *
     * @param {IAxisSet} headerCell - It contains the header cell.
     * @param {PivotEngine} engine - It contains the instance of pivot engine.
     * @returns {IAxisSet} - It returns the formatted header data as IAxisSet.
     * @hidden
     */
    public static getFormattedHeader(headerCell: IAxisSet, engine: PivotEngine): IAxisSet {
        const clonedHeader: IAxisSet = PivotUtil.frameHeaderWithKeys(headerCell);
        if (clonedHeader.valueSort && clonedHeader.valueSort['axis']) {
            const fieldName: string = clonedHeader.valueSort['axis'] as string;
            const isDateType: boolean = this.isDateField(fieldName as string, engine);
            clonedHeader.formattedText = isDateType || !engine.formatFields[fieldName as string] || headerCell.isSum === true ?
                clonedHeader.formattedText : engine.getFormattedValue(clonedHeader.actualText, fieldName as string).formattedText;
        }
        return clonedHeader;
    }

    /**
     * It format the members of field.
     *
     * @param {IMembers} members - It contains the members.
     * @param {string} fieldName - It contains the field Name.
     * @param {PivotEngine} engine - It contains the instance of pivot engine.
     * @param {boolean} isLabelFilter - Specifies if this is a label-based filter.
     * @param {boolean} isGroupedField - Specifies if this is a grouped field.
     * @returns {IMembers} - It returns the formatted members as IMembers.
     * @hidden
     */
    public static getFormattedMembers(
        members: IMembers, fieldName: string, engine: PivotEngine, isLabelFilter?: boolean, isGroupedField?: boolean
    ): IMembers {
        const isDateField: boolean = this.isDateField(fieldName as string, engine);
        if (isDateField || engine.groupingFields[fieldName as string]) {
            const fieldMembers: IMembers = {};
            const keys: string[] = Object.keys(members);
            const dateMember: IAxisSet[] = engine.fieldList[fieldName as string].dateMember;
            for (let i: number = 0, j: number = keys.length; i < j; i++) {
                const values: {
                    ordinal?: number;
                    index?: number[];
                    name?: string;
                    isDrilled?: boolean;
                    isNodeExpand?: boolean;
                    parent?: string;
                    caption?: string;
                    isSelected?: boolean;
                } = members[keys[i as number]];
                if (isDateField && (isLabelFilter || isGroupedField)) {
                    fieldMembers[values.caption as string] = values;
                } else {
                    const commonValue: string | number = dateMember[values.ordinal - 1].actualText;
                    fieldMembers[commonValue as string | number] = values;
                }
            }
            return fieldMembers;
        }
        return members;
    }

    /**
     * It determines whether the specified field is of date type.
     *
     * @param {string} fieldName - It contains the field Name.
     * @param {PivotEngine} engineModule - It contains the instance of pivot engine.
     * @returns {boolean} - It  returns whether the field is of date type or not.
     * @hidden
     */
    public static isDateField(fieldName: string, engineModule: PivotEngine): boolean {
        return (engineModule.formatFields[fieldName as string] &&
            (['date', 'dateTime', 'time'].indexOf(engineModule.formatFields[fieldName as string].type) > -1));
    }

    /**
     * It format the headers of pivot chart.
     *
     * @param {string[]} values - It contains the headers.
     * @param {PivotChart} chartModule - It contains the instance of pivot chart.
     * @param {boolean} isColumnHeader - It determines whether the specified header is column or row.
     * @param {IAxisSet} cell - It contains the cell information.
     * @returns {string} - It returns the formatted header.
     * @hidden
     */
    public static formatChartHeaders(values: string[], chartModule: PivotChart, isColumnHeader: boolean, cell?: IAxisSet): string {
        const formattedValues: string[] = [];
        for (let i: number = 0, j: number = values.length; i < j; i++) {
            const fieldName: string = isColumnHeader ? ((chartModule.parent.dataSourceSettings.columns.length > 0 &&
                !isNullOrUndefined(chartModule.parent.dataSourceSettings.columns[i as number])) ?
                chartModule.parent.dataSourceSettings.columns[i as number].name as string : undefined) :
                (chartModule.parent.dataSourceSettings.rows.length > 0 &&
                    !isNullOrUndefined(chartModule.parent.dataSourceSettings.rows[i as number])) ?
                    chartModule.parent.dataSourceSettings.rows[i as number].name as string : undefined;
            if (!isNullOrUndefined(fieldName)) {
                if ((chartModule.engineModule.formatFields[fieldName as string] &&
                    (['date', 'dateTime', 'time'].indexOf(chartModule.engineModule.formatFields[fieldName as string].type) > -1))) {
                    formattedValues.push(values[i as number] as string);
                } else {
                    formattedValues.push((chartModule.engineModule as PivotEngine).getFormattedValue(
                        values[i as number] as string, fieldName as string).formattedText
                    );
                }
            } else if (cell && cell.isGrandSum) {
                formattedValues.push(chartModule.parent.localeObj.getConstant('grandTotal'));
            } else {
                formattedValues.push(values[i as number] as string);
            }
        }
        return formattedValues.join(' - ');
    }

    public static cloneDrillMemberSettings(collection: IDrillOptions[]): IDrillOptions[] {
        if (collection) {
            const clonedCollection: IDrillOptions[] = [];
            for (const set of collection) {
                clonedCollection.push(this.getDefinedObj({
                    name: set.name,
                    delimiter: set.delimiter,
                    items: set.items ? [...set.items] : set.items
                } as IDrillOptions));
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    public static cloneFormatSettings(collection: IFormatSettings[]): IFormatSettings[] {
        if (collection) {
            const clonedCollection: IFormatSettings[] = [];
            for (const set of collection) {
                clonedCollection.push(this.getDefinedObj({
                    name: set.name,
                    calendar: set.calendar,
                    currency: set.currency,
                    format: set.format,
                    maximumFractionDigits: set.maximumFractionDigits,
                    maximumSignificantDigits: set.maximumSignificantDigits,
                    minimumFractionDigits: set.minimumFractionDigits,
                    minimumIntegerDigits: set.minimumIntegerDigits,
                    minimumSignificantDigits: set.minimumSignificantDigits,
                    skeleton: set.skeleton,
                    type: set.type,
                    useGrouping: set.useGrouping
                } as IFormatSettings));
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    private static CloneValueSortObject(collection: IValueSortSettings): IValueSortSettings {
        if (collection) {
            const clonedCollection: IValueSortSettings = {
                columnIndex: collection.columnIndex,
                headerDelimiter: collection.headerDelimiter,
                headerText: collection.headerText,
                measure: collection.measure,
                sortOrder: collection.sortOrder,
                columnHeaderText: collection.columnHeaderText,
                rowHeaderText: collection.rowHeaderText,
                rowSortOrder: collection.rowSortOrder,
                columnSortOrder: collection.columnSortOrder
            };
            return clonedCollection;
        } else {
            return collection;
        }
    }

    private static CloneAuthenticationObject(collection: IAuthenticationInfo): IAuthenticationInfo {
        if (collection) {
            const clonedCollection: IAuthenticationInfo = {
                userName: collection.userName,
                password: collection.password
            };
            return clonedCollection;
        } else {
            return collection;
        }
    }

    public static cloneCalculatedFieldSettings(collection: ICalculatedFieldSettings[]): ICalculatedFieldSettings[] {
        if (collection) {
            const clonedCollection: ICalculatedFieldSettings[] = [];
            for (const set of collection) {
                clonedCollection.push(this.getDefinedObj({
                    name: set.name,
                    formatString: set.formatString,
                    formula: set.formula,
                    hierarchyUniqueName: set.hierarchyUniqueName
                } as ICalculatedFieldSettings));
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    private static cloneConditionalFormattingSettings(collection: IConditionalFormatSettings[]): IConditionalFormatSettings[] {
        if (collection) {
            const clonedCollection: IConditionalFormatSettings[] = [];
            for (const set of collection) {
                clonedCollection.push(this.getDefinedObj({
                    applyGrandTotals: set.applyGrandTotals,
                    conditions: set.conditions,
                    label: set.label,
                    measure: set.measure,
                    style: set.style ? {
                        backgroundColor: set.style.backgroundColor,
                        color: set.style.color,
                        fontFamily: set.style.fontFamily,
                        fontSize: set.style.fontSize
                    } : set.style,
                    value1: set.value1,
                    value2: set.value2
                } as IConditionalFormatSettings));
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    public static cloneGroupSettings(collection: IGroupSettings[]): IGroupSettings[] {
        if (collection) {
            const clonedCollection: IGroupSettings[] = [];
            for (const set of collection) {
                clonedCollection.push(this.getDefinedObj({
                    name: set.name,
                    caption: set.caption,
                    customGroups: this.cloneCustomGroups(set.customGroups),
                    endingAt: set.endingAt,
                    startingAt: set.startingAt,
                    groupInterval: set.groupInterval,
                    rangeInterval: set.rangeInterval,
                    type: set.type
                } as IGroupSettings));

            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    private static cloneCustomGroups(collection: ICustomGroups[]): ICustomGroups[] {
        if (collection) {
            const clonedCollection: ICustomGroups[] = [];
            for (const set of collection) {
                clonedCollection.push(this.getDefinedObj({
                    groupName: set.groupName,
                    items: set.items ? [...set.items] : set.items
                } as ICustomGroups));
            }
            return clonedCollection;
        } else {
            return collection;
        }
    }

    public static getFilterItemByName(fieldName: string, fields: IFilter[]): IFilter {
        const filterItems: IFilter[] = new DataManager({ json: fields }).executeLocal(new Query().where('name', 'equal', fieldName));
        if (filterItems && filterItems.length > 0) {
            return filterItems[filterItems.length - 1];
        }
        return undefined;
    }

    public static getFieldByName(fieldName: string, fields: IFieldOptions[] | ISort[] | IFormatSettings[] | IDrillOptions[] |
    IGroupSettings[] | ICalculatedFieldSettings[]): IFieldOptions | ISort | IFormatSettings | IDrillOptions | IGroupSettings |
        ICalculatedFieldSettings {
        return new DataManager({ json: fields }).executeLocal(new Query().where('name', 'equal', fieldName))[0];
    }

    public static getFieldInfo(fieldName: string, control: PivotView | PivotFieldList, hasAllField?: boolean): FieldItemInfo {
        if (!hasAllField) {
            const rows: IFieldOptions[] = this.cloneFieldSettings(control.dataSourceSettings.rows);
            const columns: IFieldOptions[] = this.cloneFieldSettings(control.dataSourceSettings.columns);
            const values: IFieldOptions[] = this.cloneFieldSettings(control.dataSourceSettings.values);
            const filters: IFieldOptions[] = this.cloneFieldSettings(control.dataSourceSettings.filters);
            const fields: IFieldOptions[][] = [rows, columns, values, filters];
            for (let i: number = 0, len: number = fields.length; i < len; i++) {
                for (let j: number = 0, cnt: number = (fields[i as number] ? fields[i as number].length : 0); j < cnt; j++) {
                    if (fields[i as number][j as number] && fields[i as number][j as number].name === fieldName) {
                        return { fieldName: fieldName, fieldItem: fields[i as number][j as number], axis: i === 0 ? 'rows' : i === 1 ? 'columns' : i === 2 ? 'values' : 'filters', position: j };
                    }
                }
            }
        }
        const fieldList: IOlapField = control.dataType === 'olap' ?
            control.olapEngineModule.fieldList[fieldName as string] : control.engineModule.fieldList[fieldName as string];
        const fieldItem: IFieldOptions = (fieldList ? {
            name: fieldName,
            caption: fieldList.caption,
            baseField: fieldList.baseField,
            baseItem: fieldList.baseItem,
            allowCrossGroupCalculation: fieldList.allowCrossGroupCalculation,
            runningTotalDirection: fieldList.runningTotalDirection,
            isCalculatedField: fieldList.isCalculatedField,
            isNamedSet: fieldList.isNamedSets,
            showNoDataItems: fieldList.showNoDataItems,
            showSubTotals: fieldList.showSubTotals,
            type: fieldList.aggregateType as SummaryTypes,
            showFilterIcon: fieldList.showFilterIcon,
            showSortIcon: fieldList.showSortIcon,
            showRemoveIcon: fieldList.showRemoveIcon,
            showValueTypeIcon: fieldList.showValueTypeIcon,
            showEditIcon: fieldList.showEditIcon,
            allowDragAndDrop: fieldList.allowDragAndDrop,
            expandAll: fieldList.expandAll
        } : undefined);
        return { fieldName: fieldName, fieldItem: fieldItem, axis: 'fieldlist', position: -1 };
    }

    public static isButtonIconRefesh(
        prop: string, oldProp: PivotViewModel | PivotFieldListModel, newProp: PivotViewModel | PivotFieldListModel
    ): boolean {
        let isButtonRefresh: boolean = false;
        try {
            if (prop === 'dataSourceSettings' && oldProp.dataSourceSettings && newProp.dataSourceSettings) {
                const propValidation: string[] = ['notAvail', 'notAvail', 'notAvail', 'notAvail'];
                const oldAxesProp: string[] = Object.keys(oldProp.dataSourceSettings);
                const newAxesProp: string[] = Object.keys(newProp.dataSourceSettings);
                if (oldAxesProp && newAxesProp && newAxesProp.length > 0 && oldAxesProp.length === newAxesProp.length) {
                    const axes: string[] = ['rows', 'columns', 'values', 'filters'];
                    for (let i: number = 0; i < newAxesProp.length; i++) {
                        const oldAxis: string[] = (newAxesProp[i as number] in oldProp.dataSourceSettings &&
                            !isNullOrUndefined((oldProp.dataSourceSettings as { [key: string]: Object })[newAxesProp[i as number]])) ?
                            Object.keys((oldProp.dataSourceSettings as { [key: string]: Object })[newAxesProp[i as number]]) : [];
                        const newAxis: string[] = (newAxesProp[i as number] in newProp.dataSourceSettings &&
                            !isNullOrUndefined((newProp.dataSourceSettings as { [key: string]: Object })[newAxesProp[i as number]])) ?
                            Object.keys((newProp.dataSourceSettings as { [key: string]: Object })[newAxesProp[i as number]]) : [];
                        if (axes.indexOf(newAxesProp[i as number]) !== -1 && axes.indexOf(oldAxesProp[i as number]) !== -1 &&
                            oldAxis && newAxis && newAxis.length > 0 && oldAxis.length === newAxis.length) {
                            const options: string[] = ['showFilterIcon', 'showSortIcon', 'showRemoveIcon', 'showValueTypeIcon', 'showEditIcon', 'allowDragAndDrop', 'expandAll'];
                            for (let j: number = 0; j < newAxis.length; j++) {
                                const oldAxisProp: string[] =
                                    Object.keys(((oldProp.dataSourceSettings as { [key: string]: Object })[newAxesProp[i as number]] as {
                                        [key: string]: Object
                                    })[newAxis[j as number]]);
                                const newAxisProp: string[] =
                                    Object.keys(((newProp.dataSourceSettings as { [key: string]: Object })[newAxesProp[i as number]] as {
                                        [key: string]: Object
                                    })[newAxis[j as number]]);
                                for (let k: number = 0; k < newAxisProp.length; k++) {
                                    if (options.indexOf(newAxisProp[k as number]) !== -1 &&
                                        options.indexOf(oldAxisProp[k as number]) !== -1) {
                                        propValidation[i as number] = 'update';
                                    } else {
                                        propValidation[i as number] = 'break';
                                        break;
                                    }
                                }
                                if (propValidation[i as number] === 'break') {
                                    break;
                                }
                            }
                        } else {
                            propValidation[i as number] = 'break';
                        }
                        if (propValidation[i as number] === 'break') {
                            break;
                        }
                    }
                }
                let a: number = 0; let b: number = 0; let c: number = 0;
                for (const validation of propValidation) {
                    if (validation === 'break') {
                        a++;
                    }
                    if (validation === 'notAvail') {
                        b++;
                    }
                    if (validation === 'update') {
                        c++;
                    }
                }
                isButtonRefresh = (a > 0 || b === 4) ? false : (a === 0 && b < 4 && c > 0);
            }
        } catch (exception) {
            isButtonRefresh = false;
        }
        return isButtonRefresh;
    }

    public static frameContent(
        pivotValues: IAxisSet[][], type: string, rowPosition: number, control: PivotView | PivotFieldList
    ): IGridValues {
        const dataContent: IGridValues = [];
        const pivot: PivotView | PivotFieldList = control;
        if (pivot.dataSourceSettings.values.length > 0 && !pivot.engineModule.isEmptyData) {
            if ((pivot.enableValueSorting) || !pivot.engineModule.isEngineUpdated) {
                let rowCnt: number = 0;
                const start: number = type === 'value' ? rowPosition : 0;
                const end: number = type === 'value' ? pivotValues.length : rowPosition;
                for (let rCnt: number = start; rCnt < end; rCnt++) {
                    if (pivotValues[rCnt as number]) {
                        rowCnt = type === 'header' ? rCnt : rowCnt;
                        dataContent[rowCnt as number] = {} as IAxisSet[];
                        for (let cCnt: number = 0; cCnt < pivotValues[rCnt as number].length; cCnt++) {
                            if (pivotValues[rCnt as number][cCnt as number]) {
                                dataContent[rowCnt as number][cCnt as number] = pivotValues[rCnt as number][cCnt as number] as IAxisSet;
                            }
                        }
                        rowCnt++;
                    }
                }
            }
        }
        return dataContent;
    }

    public static getLocalizedObject(control: PivotView | PivotFieldList): Object {
        const locale: { [key: string]: Object } = {};
        locale['Null'] = control.localeObj.getConstant('null');
        locale['Years'] = control.localeObj.getConstant('Years');
        locale['Quarters'] = control.localeObj.getConstant('Quarters');
        locale['Months'] = control.localeObj.getConstant('Months');
        locale['Days'] = control.localeObj.getConstant('Days');
        locale['Hours'] = control.localeObj.getConstant('Hours');
        locale['Minutes'] = control.localeObj.getConstant('Minutes');
        locale['Seconds'] = control.localeObj.getConstant('Seconds');
        locale['QuarterYear'] = control.localeObj.getConstant('QuarterYear');
        locale['Of'] = control.localeObj.getConstant('of');
        locale['Qtr'] = control.localeObj.getConstant('qtr');
        locale['Undefined'] = control.localeObj.getConstant('undefined');
        locale['GroupOutOfRange'] = control.localeObj.getConstant('groupOutOfRange');
        locale['Group'] = control.localeObj.getConstant('group');
        return locale;
    }

    public static generateUUID(): string {
        let d: number = new Date().getTime();
        let d2: number = (performance && performance.now && (performance.now() * 1000)) || 0;
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c: string) => {
            let r: number = Math.random() * 16;
            if (d > 0) {
                r = (d + r) % 16 | 0;
                d = Math.floor(d / 16);
            } else {
                r = (d2 + r) % 16 | 0;
                d2 = Math.floor(d2 / 16);
            }
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
    }

    /**
     * It performing the Custom Sorting.
     *
     * @param {HeadersSortEventArgs} sortDetails - It contains the sort Details.
     * @param {IAxisSet[]} sortMembersOrder - It contains the sort Members Order.
     * @param {string | boolean} type - It contains the type.
     * @param {boolean} hasMembersOrder - It contains the has Members Order.
     * @param {boolean} isOlap - It contains the isOlap.
     * @returns {IAxisSet[]} - It returns the sorted data as IAxisSet[].
     * @hidden
     */
    public static applyCustomSort(
        sortDetails: HeadersSortEventArgs, sortMembersOrder: IAxisSet[], type: string | boolean,
        hasMembersOrder?: boolean, isOlap?: boolean
    ): IAxisSet[] {
        let grandTotal: IAxisSet;
        let order: (string | number)[] = [];
        if (sortDetails.IsOrderChanged) {
            order = sortDetails.members;
        }
        else {
            order = (sortDetails.sortOrder === 'Ascending' || sortDetails.sortOrder === 'None' || sortDetails.sortOrder === undefined) ? [].concat(sortDetails.members) : [].concat(sortDetails.members).reverse();
        }
        if (order.length > sortMembersOrder.length) {
            order = order.filter((item: string | number) =>
                sortMembersOrder.some((member: { formattedText: string, actualText: string, dateText: string }) => {
                    const sortText: string | number = isOlap
                        ? member.formattedText
                        : type === 'string' || type === 'number'
                            ? member.actualText
                            : member.dateText;
                    return (typeof item === typeof sortText) && (sortText === item);
                })
            );
        }
        const updatedMembers: string[] | number[] = [];
        const isNormalType: boolean = type === undefined || type === 'string' || type === 'number';
        if (sortMembersOrder.length > 0 && sortMembersOrder[0].actualText === 'Grand Total') {
            grandTotal = sortMembersOrder[0];
            sortMembersOrder.shift();
        }
        for (let i: number = 0, j: number = 0; i < sortMembersOrder.length; i++) {
            const member: IAxisSet = sortMembersOrder[i as number];
            const sortText: string | number = isOlap ? member.formattedText : isNormalType ? member.actualText :
                type === true ? member.actualText.toString() : member.dateText;
            if (order[j as number] === sortText) {
                sortMembersOrder.splice(j++, 0, member);
                sortMembersOrder.splice(++i, 1);
                if (j < order.length) {
                    i = -1;
                }
                else {
                    if (!hasMembersOrder) {
                        updatedMembers.splice(--j, 0, sortText as string);
                    }
                    break;
                }
            }
            if (i >= 0 && !hasMembersOrder) {
                updatedMembers[i as number] = sortText;
            }
        }
        if (!hasMembersOrder) {
            for (let i: number = updatedMembers.length; i < sortMembersOrder.length; i++) {
                const member: IAxisSet = sortMembersOrder[i as number];
                const sortText: string | number = isOlap ? member.formattedText : isNormalType ? member.actualText :
                    type === true ? member.actualText.toString() : member.dateText;
                updatedMembers[i as number] = sortText;
            }
            if (updatedMembers[updatedMembers.length - 1] === 'Grand Total') {
                updatedMembers.pop();
            }
            sortDetails.members = updatedMembers;
        }
        if (grandTotal) {
            sortMembersOrder.splice(0, 0, grandTotal);
        }
        return sortMembersOrder;
    }

    /**
     * It performs to returnssorted headers.
     *
     * @param {IAxisSet[]} sortMembersOrder - It contains the sort members order.
     * @param {string} sortOrder - It contains the sort order.
     * @param {string | boolean} type - It contains the type.
     * @param {boolean} isNumberGroupSorting - it defines the sorting is numer grouping or not.
     * @returns {IAxisSet[]} - It returns the sorted data as IAxisSet[].
     * @hidden
     */
    public static applyHeadersSort(
        sortMembersOrder: IAxisSet[], sortOrder: string, type: string | boolean, isNumberGroupSorting?: boolean
    ): IAxisSet[] {
        if (isNumberGroupSorting) {
            sortMembersOrder = sortMembersOrder.sort((a: IAxisSet, b: IAxisSet): number => {
                const aText: string = a.actualText as string;
                const bText: string = b.actualText as string;
                return (aText === 'Grand Total' || bText === 'Grand Total') ? 0 : (aText === 'Out of Range') ? 1 :
                    (bText === 'Out of Range') ? -1 : !isNaN(parseFloat(aText)) && !isNaN(parseFloat(bText)) ?
                        sortOrder === 'Ascending' ? parseFloat(aText) - parseFloat(bText) : parseFloat(bText) - parseFloat(aText) :
                        sortOrder === 'Ascending' ? aText.localeCompare(bText, undefined, { numeric: true, sensitivity: 'base' }) :
                            bText.localeCompare(aText, undefined, { numeric: true, sensitivity: 'base' });
            });
        } else if (type === 'datetime' || type === 'date' || type === 'time') {
            sortMembersOrder = sortOrder === 'Ascending'
                ? sortMembersOrder.sort((a: IAxisSet, b: IAxisSet): number => {
                    if (a.dateText === 'Out of Range') { return 1; }
                    if (b.dateText === 'Out of Range') { return -1; }
                    return a.dateText > b.dateText ? 1 : a.dateText < b.dateText ? -1 : 0;
                })
                : sortOrder === 'Descending'
                    ? sortMembersOrder.sort((a: IAxisSet, b: IAxisSet): number => {
                        if (a.dateText === 'Out of Range') { return 1; }
                        if (b.dateText === 'Out of Range') { return -1; }
                        return a.dateText < b.dateText ? 1 : a.dateText > b.dateText ? -1 : 0;
                    })
                    : sortMembersOrder;
        } else if (type === true) {
            sortMembersOrder = sortOrder === 'Ascending' ?
                (sortMembersOrder.sort((a: IAxisSet, b: IAxisSet): number => (a.actualText === 'Grand Total' || b.actualText === 'Grand Total') ? 0 : (a.actualText === 'Out of Range') ? 1 : (b.actualText === 'Out of Range') ? -1 : (Number(a.actualText.toString().match(/\d+/)) > Number(b.actualText.toString().match(/\d+/))) ? 1 : ((Number(b.actualText.toString().match(/\d+/)) > Number(a.actualText.toString().match(/\d+/))) ? -1 : 0))) :
                sortOrder === 'Descending' ?
                    (sortMembersOrder.sort((a: IAxisSet, b: IAxisSet): number => (a.actualText === 'Grand Total' || b.actualText === 'Grand Total') ? 0 : (a.actualText === 'Out of Range') ? -1 : (b.actualText === 'Out of Range') ? 1 : (Number(a.actualText.toString().match(/\d+/)) < Number(b.actualText.toString().match(/\d+/))) ? 1 : ((Number(b.actualText.toString().match(/\d+/)) < Number(a.actualText.toString().match(/\d+/))) ? -1 : 0))) :
                    sortMembersOrder;
        } else if (type === 'string') {
            if (sortOrder === 'None') {
                return sortMembersOrder;
            }
            const sortElements: (a: IAxisSet, b: IAxisSet) => number = (a: IAxisSet, b: IAxisSet): number =>
                sortOrder === 'Ascending'
                    ? (String(a.actualText) === 'Grand Total' || String(b.actualText) === 'Grand Total') ? 0 : (String(a.actualText)).localeCompare(String(b.actualText), undefined, { sensitivity: 'base' })
                    : (String(a.actualText) === 'Grand Total' || String(b.actualText) === 'Grand Total') ? 0 : (String(b.actualText)).localeCompare(String(a.actualText), undefined, { sensitivity: 'base' });
            sortMembersOrder.sort(sortElements);
        } else {
            sortMembersOrder = sortOrder === 'Ascending' ?
                (sortMembersOrder.sort(function (a: IAxisSet, b: IAxisSet): number { return (a.actualText === 'Grand Total' || b.actualText === 'Grand Total') ? 0 : ((a.actualText > b.actualText) ? 1 : ((b.actualText > a.actualText) ? -1 : 0)); })) :
                sortOrder === 'Descending' ?
                    (sortMembersOrder.sort(function (a: IAxisSet, b: IAxisSet): number { return (a.actualText === 'Grand Total' || b.actualText === 'Grand Total') ? 0 : ((a.actualText < b.actualText) ? 1 : ((b.actualText < a.actualText) ? -1 : 0)); })) :
                    sortMembersOrder;
        }
        return sortMembersOrder;
    }

    /**
     * It performs to render the olap engine.
     *
     * @param {PivotView | PivotFieldList} pivot - It specifies the pivotview and pivot field list component instance.
     * @param {IOlapCustomProperties} customProperties - It contains the internal properties that used for engine population.
     * @returns {void}
     * @hidden
     */
    public static renderOlapEngine(pivot: PivotView | PivotFieldList, customProperties?: IOlapCustomProperties): void {
        try {
            pivot.olapEngineModule.renderEngine(
                pivot.dataSourceSettings as IDataOptions, customProperties ? customProperties :
                    (pivot as PivotFieldList).frameCustomProperties(pivot.olapEngineModule.fieldListData, pivot.olapEngineModule.fieldList),
                pivot.onHeadersSort ? (pivot as PivotView).getHeaderSortInfo.bind(pivot) : undefined, pivot.beforeServiceInvoke ?
                    (pivot as PivotView).getBeforeServiceInvoke.bind(pivot) : undefined,
                pivot.afterServiceInvoke ? (pivot as PivotView).getAfterServiceInvoke.bind(pivot) : undefined
            );
            pivot.setProperties({ dataSourceSettings: { valueIndex: pivot.olapEngineModule.measureIndex } }, true);
        } catch (exception) {
            pivot.actionObj.actionName = 'engineFormation';
            if (pivot.olapEngineModule.errorInfo) {
                pivot.actionFailureMethod(pivot.olapEngineModule.errorInfo as Error);
                pivot.olapEngineModule.errorInfo = undefined;
            } else {
                pivot.actionFailureMethod(exception);
            }
        }
    }

    /**
     *
     * @param {IDataSet | IAxisSet} header - It contains the value of header
     * @returns {IAxisSet} - It frame Header With Keys
     * @hidden */
    public static frameHeaderWithKeys(header: IDataSet | IAxisSet): IAxisSet | IDataSet {
        const keys: string[] = Object.keys(header);
        let keyPos: number = 0;
        const framedHeader: IDataSet = {};
        while (keyPos < keys.length) {
            framedHeader[keys[keyPos as number]] = (header as IDataSet)[keys[keyPos as number]];
            keyPos++;
        }
        return framedHeader;
    }

    /**
     *
     * @param {PdfPageSize} pageSize - It contains the value of page Size
     * @returns {SizeF} - It returns the value as SizeF
     * @hidden */
    public static getPageSize(pageSize: PdfPageSize): SizeF {
        switch (pageSize) {
        case 'Letter':
            return new SizeF(612, 792);
        case 'Note':
            return new SizeF(540, 720);
        case 'Legal':
            return new SizeF(612, 1008);
        case 'A0':
            return new SizeF(2380, 3368);
        case 'A1':
            return new SizeF(1684, 2380);
        case 'A2':
            return new SizeF(1190, 1684);
        case 'A3':
            return new SizeF(842, 1190);
        case 'A5':
            return new SizeF(421, 595);
        case 'A6':
            return new SizeF(297, 421);
        case 'A7':
            return new SizeF(210, 297);
        case 'A8':
            return new SizeF(148, 210);
        case 'A9':
            return new SizeF(105, 148);
        case 'B0':
            return new SizeF(2836, 4008);
        case 'B1':
            return new SizeF(2004, 2836);
        case 'B2':
            return new SizeF(1418, 2004);
        case 'B3':
            return new SizeF(1002, 1418);
        case 'B4':
            return new SizeF(709, 1002);
        case 'B5':
            return new SizeF(501, 709);
        case 'Archa':
            return new SizeF(648, 864);
        case 'Archb':
            return new SizeF(864, 1296);
        case 'Archc':
            return new SizeF(1296, 1728);
        case 'Archd':
            return new SizeF(1728, 2592);
        case 'Arche':
            return new SizeF(2592, 3456);
        case 'Flsa':
            return new SizeF(612, 936);
        case 'HalfLetter':
            return new SizeF(396, 612);
        case 'Letter11x17':
            return new SizeF(792, 1224);
        case 'Ledger':
            return new SizeF(1224, 792);
        default:
            return new SizeF(595, 842);
        }
    }

    /**
     *
     * @param {any} aggreColl - It contains the selected header and its value cell collection, that should be sorted for value sorting.
     * @param {string} sortOrder - It denotes the sorting order.
     * @returns {IAxisSet[]} - It returns the sorted collection in the provided sort order.
     * @hidden */
    public static getSortedValue(aggreColl: { 'header': IAxisSet; 'value'?: number | Date }[], sortOrder: string): IAxisSet[] {
        aggreColl.sort((a: { value?: number | Date, header: { type: string } }, b: { value?: number | Date, header: { type: string } }) => {
            // Date-typed Min/Max cells sort chronologically via their epoch (PIVOT-MINMAX-009).
            const toEpoch: Function = (val: number | Date): number => val instanceof Date ? val.valueOf() : val;
            return sortOrder === 'Descending' ? (
                (b['value'] || b['header']['type'] === 'grand sum' ? toEpoch(b['value']) : 0) -
                (a['value'] || a['header']['type'] === 'grand sum' ? toEpoch(a['value']) : 0)
            ) : (
                (a['value'] || a['header']['type'] === 'grand sum' ? toEpoch(a['value']) : 0) -
                (b['value'] || b['header']['type'] === 'grand sum' ? toEpoch(b['value']) : 0)
            );
        });
        return aggreColl.map((item: { 'header': IAxisSet; 'value'?: number | Date }) => {
            return item['header'];
        });
    }

    public static toggleFieldListIconVisibility(control: PivotView): void {
        if (control.showFieldList && select('#' + control.element.id + '_PivotFieldList', control.element)) {
            if (control.toolbar && control.toolbar.indexOf('FieldList') !== -1) {
                (select('#' + control.element.id + '_PivotFieldList', control.element) as HTMLElement).style.display = 'none';
            } else {
                (select('#' + control.element.id + '_PivotFieldList', control.element) as HTMLElement).style.top =
                    (control.element.querySelector('.' + cls.GRID_TOOLBAR) as HTMLElement).offsetHeight.toString() + 'px';
                (select('#' + control.element.id + '_PivotFieldList', control.element) as HTMLElement).style.position = 'relative';
            }
        }
        if (control.toolbar && control.toolbar.indexOf('FieldList') !== -1 &&
            control.showToolbar && control.element.querySelector('.' + cls.TOGGLE_FIELD_LIST_CLASS)) {
            (control.element.querySelector('.' + cls.TOGGLE_FIELD_LIST_CLASS) as HTMLElement).style.display = 'none';
        }
    }

    public static isMemberDrilled(previousRowCell: IAxisSet, previousRowTextCollection: string[],
                                  drilledMembers: DrillOptionsModel[]): boolean {
        let drillMem: boolean = false;
        for (let n: number = 0; n < drilledMembers.length; n++) {
            const drillItems: string[] = drilledMembers[n as number].items;
            for (let v: number = 0; v < drillItems.length; v++) {
                if (drillMem) {
                    break;
                }
                const drillItemsCollection: string[] = drillItems[v as number].split(
                    drilledMembers[n as number].delimiter);
                const rowText: string[] = previousRowCell.formattedText.split(' ');
                const rowFormatText: string[] = [];
                let formattedRowText: string;
                for (let z: number = 0; z < rowText.length; z++) {
                    rowFormatText.push(rowText[z as number]);
                    formattedRowText = rowFormatText.join(' ');
                    if (formattedRowText === drillItemsCollection[drillItemsCollection.length - 1]) {
                        for (let x: number = 0; x < previousRowTextCollection.length; x++) {
                            if (!drillItemsCollection[x as number]) {
                                break;
                            }
                            if (drillItemsCollection[x as number] === previousRowTextCollection[x as number] &&
                                drillItemsCollection[0] === previousRowTextCollection[0]) {
                                drillMem = true;
                            } else {
                                drillMem = false;
                                break;
                            }
                        }
                    }
                }
            }
        }
        return drillMem;
    }

    /**
     * Determines if the pivot table is empty.
     *
     * @param {PivotView} parent - The PivotView instance.
     * @param {PivotEngine | OlapEngine} engine - The engine instance (pivot or olap).
     * @returns {boolean} - Whether the pivot table is empty.
     * @hidden
     */
    public static getPivotEmptyInfo(parent: PivotView, engine: PivotEngine | OlapEngine): boolean {
        const hasValueFields: boolean = !isNullOrUndefined(parent) &&
            !isNullOrUndefined(parent.dataSourceSettings) && parent.dataSourceSettings.values &&
            parent.dataSourceSettings.values.length > 0;
        return (parent.dataType === 'olap' && parent.dataSourceSettings.url !== '' &&
            engine.isEmptyData) || (parent.dataType === 'pivot' && parent.engineModule.data.length > 0 &&
                (!hasValueFields || engine.isEmptyData));
    }

    /**
     * Generates empty pivot table values with grand total and empty data cell.
     *
     * @param {PivotView} control - The PivotView instance.
     * @returns {Array<Array<IAxisSet>>} A 2D array containing the empty pivot table structure with grand total rows and columns.
     * @hidden
     */
    public static getEmptyPivotValues(control: PivotView): IAxisSet[][] {
        const localeObj: L10n = control && control.localeObj;
        const emptyDataText: string = localeObj ? localeObj.getConstant('emptyData') : 'No records to display';
        const grandTotalText: string = localeObj ? localeObj.getConstant('grandTotal') : 'Grand Total';
        const baseGrandTotal: IAxisSet = PivotUtil.createGrandTotalCell(grandTotalText);
        const columnGrandTotal: IAxisSet = Object.assign({}, baseGrandTotal, {
            axis: 'column',
            colIndex: 1,
            rowIndex: 0
        });
        const rowGrandTotal: IAxisSet = Object.assign({}, baseGrandTotal, {
            axis: 'row',
            colIndex: 0,
            rowIndex: 1
        });
        const emptyDataCell: IAxisSet = {
            axis: 'value',
            isDrilled: false,
            indexObject: {},
            members: [],
            actualText: emptyDataText,
            formattedText: emptyDataText,
            rowIndex: 1,
            colIndex: 1,
            rowSpan: 1,
            colSpan: 1
        };
        return [
            [null, columnGrandTotal],
            [rowGrandTotal, emptyDataCell]
        ];
    }
    private static createGrandTotalCell(grandTotalText: string): IAxisSet {
        return {
            hasChild: false,
            index: [],
            level: 0,
            isDrilled: false,
            indexObject: {},
            members: [],
            actualText: grandTotalText,
            formattedText: grandTotalText,
            ordinal: 0,
            type: 'grand sum',
            valueSort: {
                'Grand Total': 1,
                'levelName': grandTotalText,
                'uniqueName': grandTotalText
            },
            rowSpan: 1,
            colSpan: 1
        };
    }

    /**
     * Determines the appropriate parent element for appending content.
     *
     * @param {HTMLElement} pElement - The reference element to check for parent containers.
     * @param {boolean} isAngular - Optional flag to enable Angular CDK overlay pane detection.
     * @returns {HTMLElement} - The CDK overlay pane if found and conditions are met, otherwise document.body.
     * @hidden
     */
    public static getAppendToElement(pElement: HTMLElement, isAngular?: boolean): HTMLElement {
        if (isAngular) {
            const matDialog: HTMLElement = pElement.closest('mat-dialog-container') as HTMLElement;
            if (matDialog) {
                return matDialog;
            }
        }
        return document.body;
    }

    /**
     * Invokes the actionBeginMethod or actionCompleteMethod on the parent based on the actionEvent.
     * This method centralizes the common pattern of setting actionObj.actionName,
     * actionObj.actionInfo, actionObj.fieldInfo, and then calling actionBeginMethod() or actionCompleteMethod().
     *
     * @param {PivotView | PivotFieldList} parent - The parent control instance.
     * @param {string} actionEvent - The event type to determine which method to invoke (events.actionBegin or events.actionComplete).
     * @param {string} actionName - The action name to set on the parent actionObj (e.g., events.hideSubTotals).
     * @param {PivotActionInfo} actionInfo - The action info to set on the parent actionObj (optional).
     * @param {FieldItemInfo} fieldInfo - The field information to set on the parent actionObj (optional).
     * @returns {boolean | void} - Returns true if actionBeginMethod was invoked and returned true (action should be cancelled), void otherwise.
     * @hidden
     */
    public static invokeActionMethod(
        parent: PivotView | PivotFieldList,
        actionEvent: string,
        actionName: string,
        actionInfo?: PivotActionInfo,
        fieldInfo?: FieldItemInfo
    ): boolean | void {
        parent.actionObj.actionName = actionName;
        if (actionInfo) {
            parent.actionObj.actionInfo = actionInfo;
        }
        if (fieldInfo) {
            parent.actionObj.fieldInfo = fieldInfo;
        }
        if (actionEvent === events.actionBegin) {
            return parent.actionBeginMethod();
        } else if (actionEvent === events.actionComplete) {
            parent.actionCompleteMethod();
        }
    }

    /**
     * Parses CSV text into records using a quote-aware single-pass field parser (RFC 4180).
     *
     * @param {string} text - The raw CSV text.
     * @param {string} [delimiter] - Field delimiter. Non-empty string without double quotes or line breaks; defaults to ",".
     * @param {boolean} [enableQuotedLineBreaks] - When true, a line break inside a quoted field stays in the value.
     * @returns {CSVParseResult} - The parsed records plus flags for an invalid delimiter and an unterminated quote.
     * @hidden
     */
    public static parseCSV(text: string, delimiter?: string, enableQuotedLineBreaks?: boolean): CSVParseResult {
        const result: CSVParseResult = { records: [], hasUnterminatedQuote: false, isDelimiterInvalid: false };
        if (typeof text !== 'string' || text === '') {
            return result;
        }
        let delimiterValue: string = delimiter;
        if (isNullOrUndefined(delimiterValue)) {
            delimiterValue = ',';
        } else if (typeof delimiterValue !== 'string' || delimiterValue === '' ||
            delimiterValue.indexOf('"') > -1 || delimiterValue.indexOf('\r') > -1 || delimiterValue.indexOf('\n') > -1) {
            delimiterValue = ',';
            result.isDelimiterInvalid = true;
        }
        const parseFields: (record: string) => string[] = (record: string): string[] => {
            const fields: string[] = [];
            let field: string = '';
            let index: number = 0;
            let isQuoted: boolean = false;
            let isFieldStart: boolean = true;
            const pushField: () => void = (): void => {
                fields.push(field);
                field = '';
                isFieldStart = true;
            };
            while (index < record.length) {
                const char: string = record.charAt(index);
                if (!isQuoted && record.startsWith(delimiterValue, index)) {
                    pushField();
                    index += delimiterValue.length;
                } else if (!isQuoted && isFieldStart && char === '"') {
                    isQuoted = true;
                    isFieldStart = false;
                    index++;
                } else if (isQuoted && char === '"' && record[index + 1] === '"') {
                    field += '"';
                    index += 2;
                } else if (isQuoted && char === '"') {
                    isQuoted = false;
                    index++;
                } else {
                    field += char;
                    isFieldStart = false;
                    index++;
                }
            }
            if (isQuoted) {
                result.hasUnterminatedQuote = true;
            }
            pushField();
            return fields;
        };
        const pushRecord: (record: string) => void = (record: string): void => {
            if (!isNullOrUndefined(record) && record !== '') {
                result.records.push(parseFields(record));
            }
        };
        if (enableQuotedLineBreaks) {
            let record: string = '';
            let inQuotes: boolean = false;
            let isFieldStart: boolean = true;
            for (let i: number = 0; i < text.length; i++) {
                const char: string = text.charAt(i);
                if (char === '"') {
                    if (inQuotes && text.charAt(i + 1) === '"') {
                        record += '""';
                        i++;
                    } else if (isFieldStart) {
                        inQuotes = true;
                        isFieldStart = false;
                        record += '"';
                    } else if (inQuotes) {
                        inQuotes = false;
                        isFieldStart = false;
                        record += '"';
                    } else {
                        record += '"';
                    }
                } else if (!inQuotes && (char === '\r' || char === '\n')) {
                    if (char === '\r' && text.charAt(i + 1) === '\n') {
                        i++;
                    }
                    pushRecord(record);
                    record = '';
                    isFieldStart = true;
                } else if (!inQuotes && record !== '' && text.startsWith(delimiterValue, i)) {
                    record += delimiterValue;
                    i += delimiterValue.length - 1;
                    isFieldStart = true;
                } else {
                    record += char;
                    isFieldStart = false;
                }
            }
            if (record !== '') {
                pushRecord(record);
            }
            if (inQuotes) {
                result.hasUnterminatedQuote = true;
            }
        } else {
            const lines: string[] = text.split(/\r?\n|\r/);
            for (const line of lines) {
                pushRecord(line);
            }
        }
        if (result.records.length > 0) {
            const firstField: string = result.records[0][0];
            if (firstField && firstField.charCodeAt(0) === 0xFEFF) {
                result.records[0][0] = firstField.substring(1);
            }
        }
        return result;
    }

    /**
     * To convert hex to RGB.
     *
     * @param {string} hex - The hex color value.
     * @returns { { r: number, g: number, b: number } | null } - The RGB triplet, or null if the input is not a valid 6-digit hex.
     * @hidden
     */
    public static hexToRgb(hex: string): { r: number; g: number; b: number } | null {
        const result: RegExpExecArray = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }
}
