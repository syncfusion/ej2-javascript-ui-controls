import { OlapEngine, ConnectionInfo, FieldData, IOlapField, IOlapFieldListOptions } from './engine';
import { IFieldOptions, IDataOptions, IDrillOptions, IDrilledItem, IPageSettings, IFilter, ISort } from '../engine';
import { ICalculatedFieldSettings } from '../engine';
import { extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { Operators, FilterType } from '../types';

/**
 * This is a file to create MDX query for the provided OLAP datasource
 *
 * @hidden
 */

/** @hidden */
export class MDXQuery {
    /** @hidden */
    private static engine: OlapEngine;
    /** @hidden */
    private static rows: IFieldOptions[];
    /** @hidden */
    private static columns: IFieldOptions[];
    /** @hidden */
    private static values: IFieldOptions[];
    /** @hidden */
    private static filters: IFieldOptions[];
    /** @hidden */
    private static calculatedFieldSettings: ICalculatedFieldSettings[];
    /** @hidden */
    public static drilledMembers: IDrillOptions[];
    /** @hidden */
    private static filterMembers: { [key: string]: string[] | IFilter[] };
    /** @hidden */
    private static fieldDataObj: FieldData;
    /** @hidden */
    private static fieldList: IOlapFieldListOptions;
    /** @hidden */
    private static valueAxis: string;
    /** @hidden */
    private static cellSetInfo: string;
    /** @hidden */
    private static isMeasureAvail: boolean;
    /** @hidden */
    private static isMondrian: boolean;
    /** @hidden */
    private static isPaging: boolean;
    /** @hidden */
    private static get isWindowed(): boolean {
        return this.isPaging || (this.isVirtualScroll && !this.isVirtualScrollTotalsAware && this.pageSettings !== undefined);
    }
    /** @hidden */
    private static isVirtualScroll: boolean;
    /** @hidden */
    private static isVirtualScrollTotalsAware: boolean;
    /** @hidden */
    private static pageSettings: IPageSettings;
    /** @hidden */
    private static sortSettings: ISort[];
    /** @hidden */
    private static grandTotalSettings: { row: boolean; column: boolean };
    /** @hidden */
    private static allowLabelFilter: boolean;
    /** @hidden */
    private static allowValueFilter: boolean;
    public static getCellSets(
        dataSourceSettings: IDataOptions, olapEngine: OlapEngine, refPaging?: boolean, drillInfo?: IDrilledItem, isQueryUpdate?: boolean
    ): void {
        this.engine = olapEngine;
        this.isMondrian = olapEngine.isMondrian;
        this.isMeasureAvail = olapEngine.isMeasureAvail;
        this.isPaging = olapEngine.isPaging;
        this.isVirtualScroll = olapEngine.isVirtualScroll;
        this.isVirtualScrollTotalsAware = olapEngine.isVirtualScrollTotalsAware;
        this.pageSettings = olapEngine.pageSettings;
        this.sortSettings = olapEngine.sortSettings ? olapEngine.sortSettings : [];
        this.grandTotalSettings = {
            row: dataSourceSettings.showGrandTotals !== false && dataSourceSettings.showRowGrandTotals !== false,
            column: dataSourceSettings.showGrandTotals !== false && dataSourceSettings.showColumnGrandTotals !== false
        };
        this.rows = olapEngine.rows;
        this.columns = olapEngine.columns;
        this.values = olapEngine.values;
        this.filters = olapEngine.filters;
        this.allowLabelFilter = olapEngine.allowLabelFilter;
        this.allowValueFilter = olapEngine.allowValueFilter;
        this.drilledMembers = olapEngine.updateDrilledItems(dataSourceSettings.drilledMembers);
        this.calculatedFieldSettings = olapEngine.calculatedFieldSettings;
        this.valueAxis = dataSourceSettings.valueAxis === 'row' ? 'rows' : 'columns';
        if (drillInfo) {
            drillInfo.axis = drillInfo.axis === 'row' ? 'rows' : 'columns';
        }
        this.filterMembers = extend({}, olapEngine.filterMembers, null, true) as { [key: string]: string[] | IFilter[] };
        this.fieldDataObj = olapEngine.fieldListObj;
        this.fieldList = olapEngine.fieldList;
        this.cellSetInfo = '\nDIMENSION PROPERTIES PARENT_UNIQUE_NAME, HIERARCHY_UNIQUE_NAME, CHILDREN_CARDINALITY, MEMBER_TYPE, MEMBER_VALUE';
        const measureQuery: string = this.getMeasuresQuery(this.values);
        let rowQuery: string = this.getDimensionsQuery(this.rows, measureQuery, 'rows', drillInfo).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&apos;').replace(/"/g, '&quot;');
        let columnQuery: string = this.getDimensionsQuery(this.columns, measureQuery, 'columns', drillInfo).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&apos;').replace(/"/g, '&quot;');
        // FR-022 (v1.3): the windowed page query applies to paging (one-page window)
        // and to virtualization without the totals-aware mode (three-page window);
        // the totals-aware virtualization mode loads the full axes for local slicing.
        const isWindowedQuery: boolean = (this.isPaging ||
            (this.isVirtualScroll && !this.isVirtualScrollTotalsAware)) && this.pageSettings !== undefined;
        if (isWindowedQuery && refPaging) {
            const escape: Function = (q: string): string => q.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/'/g, '&apos;').replace(/"/g, '&quot;');
            const pagingQuery: PagingQuery = this.getPagingQuery(
                rowQuery, columnQuery,
                this.grandTotalSettings.row ? escape(this.getGrandTotalQuery(this.rows, measureQuery)) : '',
                this.grandTotalSettings.column ? escape(this.getGrandTotalQuery(this.columns, measureQuery)) : '');
            rowQuery = pagingQuery.rowQuery;
            columnQuery = pagingQuery.columnQuery;
        } else if ((this.isPaging || (this.isVirtualScroll && !this.isVirtualScrollTotalsAware)) &&
            !refPaging && this.pageSettings !== undefined) {
            const pagingQuery: PagingQuery = this.getPagingCountQuery(rowQuery, columnQuery);
            rowQuery = pagingQuery.rowQuery;
            columnQuery = pagingQuery.columnQuery;
        }
        rowQuery = (rowQuery.length > 0 ? rowQuery + ((this.isPaging || (this.isVirtualScroll && !this.isVirtualScrollTotalsAware)) && !refPaging ? '' : this.cellSetInfo + ' ON ROWS') : '');
        columnQuery = (columnQuery.length > 0 ? columnQuery + ((this.isPaging || (this.isVirtualScroll && !this.isVirtualScrollTotalsAware)) && !refPaging ? '' : this.cellSetInfo + ' ON COLUMNS') : '');
        const slicerQuery: string = this.getSlicersQuery(this.filters, 'filters').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&apos;').replace(/"/g, '&quot;');
        const filterQuery: string = this.getfilterQuery(this.filterMembers, dataSourceSettings.cube).replace(/&/g, '&amp;').replace(/>/g, '&gt;').replace(/</g, '&lt;').replace(/'/g, '&apos;').replace(/"/g, '&quot;');
        const caclQuery: string = this.getCalculatedFieldQuery(this.calculatedFieldSettings).replace(/&/g, '&amp;').replace(/>/g, '&gt;').replace(/</g, '&lt;').replace(/'/g, '&apos;').replace(/"/g, '&quot;');
        const query: string = this.frameMDXQuery(rowQuery, columnQuery, slicerQuery, filterQuery, caclQuery, refPaging);
        const args: ConnectionInfo = {
            catalog: dataSourceSettings.catalog,
            cube: dataSourceSettings.cube,
            url: dataSourceSettings.url,
            request: query,
            LCID: dataSourceSettings.localeIdentifier.toString(),
            roles: dataSourceSettings.roles
        };
        olapEngine.mdxQuery = query.replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/%280/g, '"').replace(/&apos;/g, '\'');
        // console.log(olapEngine.mdxQuery);
        if (drillInfo) {
            drillInfo.axis = drillInfo.axis === 'rows' ? 'row' : 'column';
        }
        if (!isQueryUpdate) {
            let successArgs: FieldData;
            if (drillInfo) {
                successArgs = { action: drillInfo.action, drillInfo: drillInfo };
            } else {
                successArgs = {
                    dataSourceSettings: dataSourceSettings,
                    action: 'loadTableElements'
                };
            }
            if (this.isPaging || (this.isVirtualScroll && !this.isVirtualScrollTotalsAware)) {
                // FR-018/FR-022: the latest-response guard covers both the paging and
                // the virtualization windowed requests.
                successArgs.requestId = this.engine.requestId;
            }
            this.getTableCellData(
                args, (
                    (this.isPaging || (this.isVirtualScroll && !this.isVirtualScrollTotalsAware)) &&
                    !refPaging ? this.engine.generatePagingData.bind(this.engine) : this.engine.generateEngine.bind(this.engine)
                ), successArgs
            );
        }
    }
    private static getTableCellData(args: ConnectionInfo, successMethod: Function, customArgs: object): void {
        const connectionString: ConnectionInfo = this.engine.getConnectionInfo(args.url, args.LCID);
        const soapMessage: string = '<Envelope xmlns="http://schemas.xmlsoap.org/soap/envelope/"> <Header></Header> <Body> <Execute xmlns="urn:schemas-microsoft-com:xml-analysis"> <Command> <Statement>' +
            args.request + '</Statement> </Command> <Properties> <PropertyList> <Catalog>' +
            args.catalog + '</Catalog> <LocaleIdentifier>' + connectionString.LCID +
            '</LocaleIdentifier>' + (args.roles ? '<Roles>' + args.roles + '</Roles>' : '') + '</PropertyList> </Properties></Execute> </Body> </Envelope>';
        this.engine.doAjaxPost('POST', connectionString.url, soapMessage, successMethod, customArgs);
        if (this.engine.errorInfo) {
            throw this.engine.errorInfo;
        }
    }
    public static frameMDXQuery(
        rowQuery: string, columnQuery: string, slicerQuery: string, filterQuery: string, caclQuery: string, refPaging?: boolean
    ): string {
        let query: string = (((this.isPaging || (this.isVirtualScroll && !this.isVirtualScrollTotalsAware)) && !refPaging) ? caclQuery !== '' ? '' : '\nWITH' : '\nSelect ');
        if (columnQuery.length > 0) {
            query = query + columnQuery;
        }
        if (rowQuery.length > 0) {
            query = query + (columnQuery.length > 0 ? (this.isPaging || (this.isVirtualScroll && !this.isVirtualScrollTotalsAware)) && !refPaging ? '' : ', ' : '') + rowQuery;
        }
        query = caclQuery + query + ((this.isPaging || (this.isVirtualScroll && !this.isVirtualScrollTotalsAware)) && !refPaging ? '\nMEMBER [Measures].[3d268ce0-664d-4092-b9cb-fece97175006] AS Count([e16a30d0-2174-4874-8dae-a5085a75a3e2]) ' +
            'MEMBER [Measures].[8d7fe8c1-f09f-410e-b9ba-eaab75a1fc3e] AS Count ([d1876d2b-e50e-4547-85fe-5b8ed9d629de])' +
            '\nSELECT { [Measures].[3d268ce0-664d-4092-b9cb-fece97175006] , [Measures].[8d7fe8c1-f09f-410e-b9ba-eaab75a1fc3e] } ON AXIS(0)' : '') + ' ' +
            filterQuery + slicerQuery + '\nCELL PROPERTIES VALUE, FORMAT_STRING, FORMATTED_VALUE\n';
        return query;
    }
    /**
     * Frames the grand-total tuple of an axis: the All member of every non-measure
     * hierarchy crossed with the measures. Paging builds each axis from `.CHILDREN`, which
     * excludes the All member, so this tuple is added back to every page. Returns an empty
     * string when the axis cannot have a grand total (a hierarchy without an All member,
     * a named set or a calculated field).
     *
     * @param {IFieldOptions[]} dimensions - The axis fields.
     * @param {string} measureQuery - The measures query.
     * @returns {string} - The grand-total tuple query.
     * @hidden
     */
    public static getGrandTotalQuery(dimensions: IFieldOptions[], measureQuery: string): string {
        const parts: string[] = [];
        if (dimensions.every((dimension: IFieldOptions) => dimension.name.toLowerCase() === '[measures]')) {
            // A measures-only axis has no All member; its totals tuple would duplicate the measures.
            return '';
        }
        for (const dimension of dimensions) {
            if (dimension.name.toLowerCase() === '[measures]') {
                if (measureQuery !== '') {
                    parts.push(measureQuery);
                }
            } else if (dimension.isNamedSet || dimension.isCalculatedField || !this.fieldList[dimension.name] ||
                !this.fieldList[dimension.name].hasAllMember) {
                return '';
            } else {
                parts.push('({' + dimension.name + '.[All]})');
            }
        }
        return parts.length > 0 ? parts.join(' * ') : '';
    }
    private static getPagingQuery(rowQuery: string, columnQuery: string, rowTotal?: string, columnTotal?: string): PagingQuery {
        // let colCurrentPage: number = (Math.ceil(this.engine.columnCount / this.pageSettings.columnPageSize) < this.pageSettings.currentColumnPage || this.pageSettings.currentColumnPage === 0) ? ((Math.ceil(this.engine.columnCount / this.pageSettings.columnPageSize) < this.pageSettings.currentColumnPage && this.engine.columnCount > 0) ? Math.ceil(this.engine.columnCount / this.pageSettings.columnPageSize) : this.pageSettings.currentColumnPage) : this.pageSettings.currentColumnPage;
        // let rowCurrentPage: number = (Math.ceil(this.engine.rowCount / this.pageSettings.rowPageSize) < this.pageSettings.currentRowPage || this.pageSettings.currentRowPage === 0) ? ((Math.ceil(this.engine.rowCount / this.pageSettings.rowPageSize) < this.pageSettings.currentRowPage && this.engine.rowCount > 0) ? Math.ceil(this.engine.rowCount / this.pageSettings.rowPageSize) : this.pageSettings.rowPageSize) : this.pageSettings.currentRowPage;
        rowQuery = rowQuery.replace('NON EMPTY ( ', '').slice(0, -1);
        columnQuery = columnQuery.replace('NON EMPTY ( ', '').slice(0, -1);
        const rowQueryCpy: string = rowQuery;
        // let axisQuery: pagingQuery = {
        //     rowQuery: rowQuery !== '' ? ('\nSUBSET ({ ' + (this.isMondrian ? '' : 'NONEMPTY') + ' (' + rowQuery + (!this.isMondrian && columnQuery !== '' ? ',' + columnQuery : '') + ')},' + (((rowCurrentPage === 0 ? 1 : rowCurrentPage) - 1) * (this.pageSettings.rowPageSize)) + ',' + this.pageSettings.rowPageSize + ')') : '',
        //     columnQuery: columnQuery !== '' ? ('\nSUBSET ({ ' + (this.isMondrian ? '' : 'NONEMPTY') + ' (' + columnQuery + (!this.isMondrian && rowQueryCpy !== '' ? ',' + rowQueryCpy : '') + ')},' + (((colCurrentPage === 0 ? 1 : colCurrentPage) - 1) * (this.pageSettings.columnPageSize)) + ',' + this.pageSettings.columnPageSize + ')') : ''
        // }
        // One page per request for pager navigation; the virtualization-only path keeps
        // its existing three-page window and start-shift behavior (design R1, FR-010).
        this.engine.normalizePageSizes();
        // Configured paging takes precedence over the virtual window.
        const isVirtualization: boolean = this.engine.isVirtualScroll && !this.engine.isPaging;
        let calRowPage: number = (this.pageSettings.currentRowPage - 1) * this.pageSettings.rowPageSize;
        let calColPage: number = (this.pageSettings.currentColumnPage - 1) * this.pageSettings.columnPageSize;
        const calRowSize: number = (this.engine.isExporting && this.engine.exportSpeciedPages && this.engine.exportSpeciedPages.rowSize) ?
            this.engine.exportSpeciedPages.rowSize : (isVirtualization ? this.pageSettings.rowPageSize * 3 : this.pageSettings.rowPageSize);
        const calColumnSize: number = (this.engine.isExporting && this.engine.exportSpeciedPages &&
            this.engine.exportSpeciedPages.columnSize) ? this.engine.exportSpeciedPages.columnSize :
            (isVirtualization ? this.pageSettings.columnPageSize * 3 : this.pageSettings.columnPageSize);
        if (isVirtualization) {
            calRowPage = (this.engine.rowCount < (calRowPage + calRowSize)) ?
                (this.engine.rowCount > calRowSize ? (this.engine.rowCount - calRowSize) : 0) : calRowPage;
            calColPage = (this.engine.columnCount < (calColPage + calColumnSize)) ?
                (this.engine.columnCount > calColumnSize ? (this.engine.columnCount - calColumnSize) : 0) : calColPage;
        }
        this.engine.pageRowStartPos = calRowPage;
        this.engine.pageColStartPos = calColPage;
        if (this.isPaging) {
            rowQuery = this.getOrderedAxisQuery(rowQuery, this.rows);
            columnQuery = this.getOrderedAxisQuery(columnQuery, this.columns);
        }
        const axisQuery: PagingQuery = {
            rowQuery: rowQuery !== '' ? this.withGrandTotal(
                '\nSUBSET ({ ' + (this.isMondrian ? '' : 'NONEMPTY') + ' (' + rowQuery +
                (!this.isMondrian && columnQuery !== '' ? ',' + columnQuery : '') + ')},' + (calRowPage) + ',' + calRowSize + ')',
                rowTotal, this.pageSettings.currentRowPage === this.engine.rowPageCount
            ) : '',
            columnQuery: columnQuery !== '' ? this.withGrandTotal(
                '\nSUBSET ({ ' + (this.isMondrian ? '' : 'NONEMPTY') + ' (' + columnQuery +
                (!this.isMondrian && rowQueryCpy !== '' ? ',' + rowQueryCpy : '') + ')},' + (calColPage) + ',' + calColumnSize + ')',
                columnTotal, this.pageSettings.currentColumnPage === this.engine.columnPageCount
            ) : ''
        };
        return axisQuery;
    }
    private static getOrderedAxisQuery(query: string, dimensions: IFieldOptions[]): string {
        if (!this.sortSettings || this.sortSettings.length === 0 || query === '') {
            return query;
        }
        for (const dimension of dimensions) {
            if (dimension.isNamedSet || dimension.isCalculatedField) {
                continue;
            }
            const sortInfo: ISort = this.sortSettings.filter((item: ISort) =>
                item.name === dimension.name || item.name === dimension.caption)[0];
            if (sortInfo && sortInfo.order !== 'None' && (!sortInfo.membersOrder || sortInfo.membersOrder.length === 0)) {
                const sortOrder: string = sortInfo.order === 'Descending' ? 'DESC' : 'ASC';
                return 'ORDER (' + query + ', ' + dimension.name + '.CurrentMember.Name, ' + sortOrder + ')';
            }
        }
        return query;
    }
    private static withGrandTotal(pagedQuery: string, grandTotal: string, isLastPage: boolean): string {
        // Virtualization keeps its own window handling; only pager pages get the totals tuple.
        return (grandTotal && isLastPage && this.isPaging && !this.isVirtualScroll) ?
            '\n{ ' + grandTotal + ', ' + pagedQuery + ' }' : pagedQuery;
    }
    private static getPagingCountQuery(rowQuery: string, columnQuery: string): PagingQuery {
        rowQuery = rowQuery.replace('NON EMPTY ( ', '').slice(0, -1);
        columnQuery = columnQuery.replace('NON EMPTY ( ', '').slice(0, -1);
        const rowQueryCpy: string = rowQuery;
        const axisQuery: PagingQuery = {
            rowQuery: rowQuery !== '' ? ('SET [d1876d2b-e50e-4547-85fe-5b8ed9d629de] as ' + (this.isMondrian ? '' : 'NONEMPTY') + ' (' + rowQuery + (!this.isMondrian && columnQuery !== '' ? ',' + columnQuery : '') + ')\n') : '',
            columnQuery: columnQuery !== '' ? ('\nSET [e16a30d0-2174-4874-8dae-a5085a75a3e2] as ' + (this.isMondrian ? '' : 'NONEMPTY') + ' (' + columnQuery + (!this.isMondrian && rowQueryCpy !== '' ? ',' + rowQueryCpy : '') + ')\n') : ''
        };
        return axisQuery;
    }
    public static getDimensionsQuery(dimensions: IFieldOptions[], measureQuery: string, axis: string, drillInfo?: IDrilledItem): string {
        let query: string = '';
        if (dimensions.length > 0) {
            query = '\nNON EMPTY ( ' + (this.drilledMembers.length > 0 ? 'HIERARCHIZE ({' : '');
            let i: number = 0;
            while (i < dimensions.length) {
                let hierarchy: string = '';
                if (i === 0) {
                    if (dimensions[i as number].name.toLowerCase() === '[measures]') {
                        if (measureQuery !== '') {
                            query = query + measureQuery;
                        }
                    } else {
                        hierarchy = '({' + this.getDimensionQuery(dimensions[i as number], axis) + '})';
                        query = query + hierarchy;
                    }
                } else {
                    if (dimensions[i as number].name.toLowerCase() === '[measures]') {
                        if (measureQuery !== '') {
                            query = query + ' * ' + measureQuery;
                        }
                    } else {
                        hierarchy = '({' + this.getDimensionQuery(dimensions[i as number], axis) + '})';
                        query = query + ' * ' + hierarchy;
                    }
                }
                i++;
            }
            const drillQueryObj: { query: string; collection: string[] } = this.getDrillQuery(dimensions, measureQuery, axis, drillInfo);
            query = (drillInfo && drillInfo.axis === axis ? '\nNON EMPTY ( ' + (this.drilledMembers.length > 0 ? 'HIERARCHIZE ({' : '') + drillQueryObj.query : query + (drillQueryObj.query !== '' ? ',' : '') + drillQueryObj.query);
            const drillQuery: string = this.getAttributeDrillQuery(dimensions, measureQuery, axis, drillInfo);
            query = query + (this.isWindowed ? ((drillQuery !== '' ? '-' : '') + drillQuery) : '') +
                (this.drilledMembers.length > 0 ? '})' : '') + (!this.isWindowed ? ((drillQuery !== '' ? '-' : '') + drillQuery) : '') + ')';
        }
        return query;
    }
    private static getAttributeDrillQuery(
        dimensions: IFieldOptions[], measureQuery: string, axis: string, drillInfo?: IDrilledItem
    ): string {
        let query: string = '';
        let drilledMembers: IDrillOptions[] = [];
        if (drillInfo && drillInfo.axis === axis && drillInfo.action.toLowerCase() === 'down') {
            drilledMembers = [{ name: drillInfo.fieldName, items: [drillInfo.memberName], delimiter: '~~' }];
        } else {
            drilledMembers = this.drilledMembers;
        }
        const measurePos: number = axis === this.valueAxis ? this.getMeasurePos(axis) : 0;
        for (const field of drilledMembers) {
            const isHierarchy: boolean = this.engine.fieldList[field.name] ? this.engine.fieldList[field.name].isHierarchy : false;
            if (isHierarchy) {
                for (const item of field.items) {
                    const drillQuery: string[] = [];
                    const drillInfo: string[] = item.split(field.delimiter ? field.delimiter : '~~');
                    const result: { level: number; isDrill: boolean } = this.getDrillLevel(dimensions, drillInfo);
                    const fieldPosition: number = this.getDimensionPos(axis, field.name);
                    let index: number = dimensions.length - (measurePos > fieldPosition ? 1 : 0);
                    const isExist: boolean = this.isWindowed ? this.isAttributeMemberExist(field.name, item.split(field.delimiter ? field.delimiter : '~~'), field.delimiter, drillInfo, axis) : false;
                    while (result.level > 0 && result.isDrill && (fieldPosition + 1) !== measurePos && !isExist) {
                        let levelQuery: string[] = [];
                        let i: number = 0;
                        while (i < dimensions.length) {
                            if (dimensions[i as number].name.toLowerCase() === '[measures]') {
                                if (measureQuery !== '') {
                                    levelQuery.push(drillInfo[i as number] ? '({{' + drillInfo[i as number] + '}})' : '(' + measureQuery + ')');
                                }
                            } else if (drillInfo[i as number] && (drillInfo[i as number].indexOf(dimensions[i as number].name) !== -1 ||
                                (dimensions[i as number].isNamedSet && this.fieldList[dimensions[i as number].name] && drillInfo[i as number].indexOf(this.fieldList[dimensions[i as number].name].pid.split('Sets_')[1]) !== -1))) {
                                levelQuery.push(this.getHierarchyQuery(drillInfo[i as number], false, false, false, result.level, true));
                            } else if (!drillInfo[i as number] && dimensions[i as number]) {
                                levelQuery.push(this.getHierarchyQuery(
                                    dimensions[i as number].name, (
                                        (this.isWindowed && result.level === 2) || (!this.isWindowed && index > i) ? true : false
                                    ), dimensions[i as number].isNamedSet, dimensions[i as number].isCalculatedField, result.level, false
                                ));
                            } else {
                                levelQuery = [];
                                break;
                            }
                            i++;
                        }
                        if (levelQuery.length > 0) {
                            drillQuery.push('(' + levelQuery.join('*') + ')');
                        }
                        result.level--;
                        index--;
                    }
                    if (drillQuery.length > 0) {
                        query = query + (query !== '' ? '-' : '') + drillQuery.join(this.isWindowed ? '+' : '-');
                    }
                }
            }
        }
        return query;
    }
    public static getDimensionPos(axis: string, field: string): number {
        let position: number = 0;
        const dimensions: IFieldOptions[] = axis === 'rows' ? this.rows : this.columns;
        for (let i: number = 0; i < dimensions.length; i++) {
            if (dimensions[i as number].name === field) {
                position = i;
                break;
            }
        }
        return position;
    }
    public static getMeasurePos(axis: string): number {
        let position: number = 0;
        const dimensions: IFieldOptions[] = axis === 'rows' ? this.rows : this.columns;
        for (let i: number = 0; i < dimensions.length; i++) {
            if (dimensions[i as number].name.indexOf('[Measures]') === 0) {
                position = i;
                break;
            }
        }
        return position;
    }
    private static getDrillLevel(dimensions: IFieldOptions[], drillInfo: string[]): { level: number; isDrill: boolean } {
        let level: number = dimensions.length;
        let isDrill: boolean = false;
        let i: number = 0;
        while (i < dimensions.length) {
            if (drillInfo[i as number] && drillInfo[i as number].indexOf(dimensions[i as number].name) !== -1) {
                level -= 1;
                if (dimensions[i + 1] && !(dimensions[i + 1].isNamedSet || dimensions[i + 1].name.indexOf('[Measures]') === 0 || (this.fieldList[dimensions[i + 1].name] && !this.fieldList[dimensions[i + 1].name].hasAllMember))) {
                    isDrill = true;
                }
            } else if (dimensions[i as number].isNamedSet || dimensions[i as number].name.indexOf('[Measures]') === 0 || (this.fieldList[dimensions[i as number].name] && !this.fieldList[dimensions[i as number].name].hasAllMember)) {
                level -= 1;
            }
            i++;
        }
        return { level: this.isWindowed ? 2 : level, isDrill: isDrill };
    }
    private static getHierarchyQuery(
        name: string, isChildren: boolean, isNamedSet: boolean, isCalculatedField: boolean, level: number, isDrill: boolean
    ): string {
        name = isCalculatedField ? this.fieldList[name as string].tag : name;
        return ((this.fieldList[name as string] && !this.fieldList[name as string].hasAllMember && !isNamedSet && !isCalculatedField) ? '((' + name + ').levels(0).AllMembers)' : (isNamedSet || isCalculatedField) ? ('({' + name + '})') : this.isWindowed ? ('({' + name) + (isChildren ? '.CHILDREN})' : (!isDrill && level === 1) ? '.[All]})' : '})') : ('({DrilldownLevel({' + name + (isChildren ? '.CHILDREN' : '') + '},,,INCLUDE_CALC_MEMBERS' + ')})'));
    }
    private static isAttributeMemberExist(
        hierarchy: string, item: string[], delimiter: string, drillInfo: string[], axis: string
    ): boolean {
        item.splice(drillInfo.length - 1, 1);
        let isAvailable: boolean = false;
        if (item.join(delimiter) !== '' && !(this.isWindowed && item.length === 1 && item.join(delimiter) === '[Measures]') && this.engine.fieldList[hierarchy as string] && this.engine.fieldList[hierarchy as string].hasAllMember) {
            const hierarchyPosition: number = this.getDimensionPos(axis, hierarchy);
            for (let i: number = 0; i < this.drilledMembers.length; i++) {
                if (hierarchy !== this.drilledMembers[i as number].name) {
                    const isHierarchy: boolean =
                        this.engine.fieldList[this.drilledMembers[i as number].name] ?
                            this.engine.fieldList[this.drilledMembers[i as number].name].isHierarchy : false;
                    if (isHierarchy) {
                        const fieldPosition: number = this.getDimensionPos(axis, this.drilledMembers[i as number].name);
                        for (let j: number = 0; j < this.drilledMembers[i as number].items.length; j++) {
                            const result: { level: number; isDrill: boolean } = this.getDrillLevel(axis === 'rows' ? this.rows : this.columns, this.drilledMembers[i as number].items[j as number].split(this.drilledMembers[i as number].delimiter ? this.drilledMembers[i as number].delimiter : '~~'));
                            if ((this.isWindowed ? (fieldPosition < hierarchyPosition && result.isDrill) : true) &&
                                (this.drilledMembers[i as number].items[j as number].indexOf(item.join(delimiter)) === 0 ||
                                    item.join(delimiter).indexOf(this.drilledMembers[i as number].items[j as number]) === 0)) {
                                isAvailable = true;
                                break;
                            }
                        }
                    }
                }
            }
        }
        return isAvailable;
    }
    private static getDrillQuery(
        dimensions: IFieldOptions[], measureQuery: string, axis: string, drillInfo?: IDrilledItem
    ): { query: string; collection: string[] } {
        let query: string = '';
        const rawDrillQuery: string[] = [];
        let drilledMembers: IDrillOptions[] = [];
        let isOnDemandDrill: boolean = false;
        let onDemandDrillQuery: string = '';
        if (drillInfo && drillInfo.axis === axis && drillInfo.action.toLowerCase() === 'down') {
            isOnDemandDrill = true;
            drilledMembers = [{ name: drillInfo.fieldName, items: [drillInfo.memberName], delimiter: '~~' }];
        } else {
            drilledMembers = this.drilledMembers;
        }
        for (const field of drilledMembers) {
            const isHierarchy: boolean = this.engine.fieldList[field.name] ? this.engine.fieldList[field.name].isHierarchy : false;
            if (!isHierarchy) {
                for (const item of field.items) {
                    let drillQuery: string[] = [];
                    let rawQuery: string[] = [];
                    let i: number = 0;
                    const drillInfo: string[] = item.split(field.delimiter ? field.delimiter : '~~');
                    const isExist: boolean = this.isAttributeMemberExist(field.name, item.split(field.delimiter ? field.delimiter : '~~'), (field.delimiter ? field.delimiter : '~~'), drillInfo, axis);
                    while (i < dimensions.length && !isExist) {
                        if (drillInfo[i as number] && drillInfo[i as number].indexOf(dimensions[i as number].name) !== -1) {
                            if (drillInfo[drillInfo.length - 1].indexOf(dimensions[i as number].name) !== -1) {
                                if (isOnDemandDrill) {
                                    onDemandDrillQuery = onDemandDrillQuery + (onDemandDrillQuery !== '' ? ' * ' : '') + '({' + drillInfo[i as number] + '.CHILDREN})';
                                } else {
                                    drillQuery.push('(' + drillInfo[i as number] + '.CHILDREN)');
                                    rawQuery.push('(' + drillInfo[i as number] + ')');
                                }
                            } else {
                                if (drillInfo[i as number].toLowerCase() === '[measures]' && measureQuery !== '') {
                                    if (isOnDemandDrill) {
                                        onDemandDrillQuery = onDemandDrillQuery + (onDemandDrillQuery !== '' ? ' * ' : '') + '(' + measureQuery + ')';
                                    } else {
                                        drillQuery.push('(' + measureQuery + ')');
                                        rawQuery.push('(' + measureQuery + ')');
                                    }
                                } else if (drillInfo[i as number].toLowerCase().indexOf('[measures]') !== -1) {
                                    if (isOnDemandDrill) {
                                        onDemandDrillQuery = onDemandDrillQuery + (onDemandDrillQuery !== '' ? ' * ' : '') + '({' + drillInfo[i as number] + '})';
                                    } else {
                                        drillQuery.push('({' + drillInfo[i as number] + '})');
                                        rawQuery.push('({' + drillInfo[i as number] + '})');
                                    }
                                } else {
                                    if (isOnDemandDrill) {
                                        onDemandDrillQuery = onDemandDrillQuery + (onDemandDrillQuery !== '' ? ' * ' : '') + '({' + drillInfo[i as number] + '})';
                                    } else {
                                        drillQuery.push('(' + drillInfo[i as number] + ')');
                                        rawQuery.push('(' + drillInfo[i as number] + ')');
                                    }
                                }
                            }
                        } else if (!drillInfo[i as number] && dimensions[i as number]) {
                            if (dimensions[i as number].name.toLowerCase() === '[measures]' && measureQuery !== '') {
                                if (isOnDemandDrill) {
                                    onDemandDrillQuery = onDemandDrillQuery + (onDemandDrillQuery !== '' ? ' * ' : '') + '(' + measureQuery + ')';
                                } else {
                                    drillQuery.push('(' + measureQuery + ')');
                                    rawQuery.push('(' + measureQuery + ')');
                                }
                            } else {
                                const dimensionQuery: string = this.getDimensionQuery(dimensions[i as number], axis);
                                if (isOnDemandDrill) {
                                    onDemandDrillQuery = onDemandDrillQuery + (onDemandDrillQuery !== '' ? ' * ' : '') + '({' + dimensionQuery + '})';
                                } else {
                                    drillQuery.push('(' + dimensionQuery + ')');
                                    rawQuery.push('(' + dimensionQuery + ')');
                                }
                            }
                        } else {
                            drillQuery = [];
                            break;
                        }
                        i++;
                    }
                    if (drillQuery.length > 0 && drillQuery.length < drillInfo.length) {
                        drillQuery = [];
                        rawQuery = [];
                    }
                    // query = query + (query !== '' && drillQuery.length > 0 ? ',' : '') + (drillQuery.length > 0 ? '(' + drillQuery.toString().replace(/\&/g, "&amp;") + ')' : '');
                    query = query + (query !== '' && drillQuery.length > 0 ? ',' : '') + (drillQuery.length > 0 ? '(' + drillQuery.toString() + ')' : '');
                    if (rawQuery.length > 0) {
                        rawDrillQuery.push(('(' + rawQuery.toString() + ')'));
                    }
                }
            }
        }
        // return (isOnDemandDrill ? onDemandDrillQuery.replace(/\&/g, "&amp;") : query);
        const queryCollection: { query: string; collection: string[] } = {
            query: (isOnDemandDrill ? onDemandDrillQuery : query),
            collection: (isOnDemandDrill ? [onDemandDrillQuery] : rawDrillQuery)
        };
        return queryCollection;
    }
    public static getSlicersQuery(slicers: IFieldOptions[], axis: string): string {
        let query: string = '';
        let dataFields: IFieldOptions[] = extend([], this.rows, null, true) as IFieldOptions[];
        dataFields = dataFields.concat(this.columns);
        if (slicers.length > 0) {
            let i: number = 0;
            while (i < slicers.length) {
                const isCol: boolean = dataFields.filter((field: IOlapField) => {
                    const colUqName: string = this.getDimensionUniqueName(field.name);
                    const slicerUqName: string = this.getDimensionUniqueName(slicers[i as number].name);
                    let isMatch: boolean = false;
                    isMatch = colUqName === slicerUqName &&
                        !(this.isMondrian && slicerUqName === '' && colUqName === '');
                    return (isMatch);
                }).length > 0;
                if (!isCol) {
                    if (slicers[i as number].name !== undefined && !this.filterMembers[slicers[i as number].name]) {
                        query = query + (query !== '' ? ' * ' : '') + '{' + this.getDimensionQuery(slicers[i as number], axis) + '}';
                    } else if (this.filterMembers[slicers[i as number].name]) {
                        query = query + (query !== '' ? ' * ' : '') + '{' + (this.filterMembers[slicers[i as number].name].toString()) + '}';
                    }
                }
                i++;
            }
            query = query === '' ? '' : '\nWHERE (' + query.replace(/DrilldownLevel/g, '') + ')';
        }
        return query;
    }
    private static getDimensionQuery(dimension: IFieldOptions, axis: string): string {
        let query: string = '';
        const name: string = dimension.isCalculatedField ? this.fieldList[dimension.name].tag : dimension.name;
        const hasAllMember: boolean = this.fieldList[dimension.name] && this.fieldList[dimension.name].hasAllMember;
        if (!hasAllMember && !dimension.isNamedSet && !dimension.isCalculatedField) {
            query = '((' + name + ').levels(0).AllMembers)';
        } else {
            query = (dimension.isNamedSet || dimension.isCalculatedField ? '{' + name + '}' : this.isWindowed ? name + '.CHILDREN' :
                'DrilldownLevel({' + name + '}' + ((axis === 'rows' || axis === 'columns') ? ',,,INCLUDE_CALC_MEMBERS' : '') + ')');
        }
        return query;
    }
    private static getDimensionUniqueName(headerText: string): string {
        const hierarchyNode: IOlapField[] = this.fieldDataObj.hierarchy;
        const curElement: IOlapField[] = [];
        if (hierarchyNode) {
            // let curElement: IOlapField[] = hierarchyNode.filter((item: IOlapField) => {
            //     return (item.id.toLowerCase() === headerText.toLowerCase());
            // });
            for (const item of hierarchyNode) {
                if (item.id.toLowerCase() === headerText.toLowerCase()) {
                    curElement.push(item);
                }
            }
            return (curElement.length > 0 ? curElement[0].pid : '');
        } else {
            return headerText.split('.')[0];
        }
    }
    public static getMeasuresQuery(measures: IFieldOptions[]): string {
        let query: string = '';
        if (measures.length > 0) {
            query = '{{';
            let values: string = '';
            for (const measure of measures) {
                const name: string = (measure.isCalculatedField ? this.fieldList[measure.name].tag : measure.name);
                if (values.length > 0) {
                    values = values + ', ' + name;
                } else {
                    values = name;
                }
            }
            query = query + values + '}}';
        }
        return query;
    }
    private static getfilterQuery(filters: { [key: string]: string[] | IFilter[] }, cube: string): string {
        let query: string = '\nFROM [' + cube + ']';
        let filterQuery: string = '\nFROM( SELECT (';
        const advancedFilters: IFilter[][] = [];
        const advancedFilterQuery: string[] = [];
        const rowFilter: string[][] = [];
        const columnFilter: string[][] = [];
        for (const field of this.rows) {
            if (filters[field.name] && filters[field.name].length > 0) {
                if (typeof filters[field.name][0] === 'string') {
                    rowFilter.push(filters[field.name] as string[]);
                } else {
                    filters[field.name][1] = (filters[field.name][0] as IFilter).type;
                    advancedFilters.push(filters[field.name] as IFilter[]);
                    delete filters[field.name];
                }
            }
        }
        for (const field of this.columns) {
            if (filters[field.name] && filters[field.name].length > 0) {
                if (typeof filters[field.name][0] === 'string') {
                    columnFilter.push(filters[field.name] as string[]);
                } else {
                    const filter: string[] | IFilter[] = filters[field.name];
                    filter[1] = (filter[0] as IFilter).type;
                    advancedFilters.push(filters[field.name] as IFilter[]);
                    delete filters[field.name];
                }
            }
        }
        for (const field of this.filters) {
            let isFound: boolean = false;
            for (const column of this.columns) {
                if (!isFound && this.getDimensionUniqueName(column.name) === this.getDimensionUniqueName(field.name)) {
                    if (filters[field.name]) {
                        columnFilter.push(filters[field.name] as string[]);
                        isFound = true;
                    }
                }
            }
            if (!isFound) {
                for (const row of this.rows) {
                    if (!isFound && this.getDimensionUniqueName(row.name) === this.getDimensionUniqueName(field.name)) {
                        if (filters[field.name]) {
                            rowFilter.push(filters[field.name] as string[]);
                            isFound = true;
                        }
                    }
                }
            }
        }
        if ((this.allowLabelFilter || this.allowValueFilter) && advancedFilters.length > 0) {
            const axes: string[] = ['Value', 'Label'];
            for (const axis of axes) {
                for (const filterItems of advancedFilters) {
                    if (filterItems && filterItems.length === 2 &&
                        typeof filterItems[1] === 'string' && filterItems[1] === axis) {
                        advancedFilterQuery.push(this.getAdvancedFilterQuery(filterItems[0], filterQuery, 'COLUMNS'));
                    }
                }
            }
        }
        for (let i: number = 0, cnt: number = columnFilter.length; i < cnt; i++) {
            filterQuery = i === 0 ? filterQuery + '{' + columnFilter[i as number].toString() + '}' : filterQuery + ',{' + columnFilter[i as number].toString() + '}';
        }
        if (columnFilter.length > 0) {
            filterQuery = (rowFilter.length > 0) ? filterQuery + ' ) ON COLUMNS ' + ',(' : filterQuery + ' ) ON COLUMNS';
        }
        for (let i: number = 0, cnt: number = rowFilter.length; i < cnt; i++) {
            filterQuery = (i > 0) ? filterQuery + ',{' + rowFilter[i as number].toString() + '}' : filterQuery + '{' + rowFilter[i as number].toString() + '}';
        }
        filterQuery = (columnFilter.length > 0 && rowFilter.length > 0) ?
            filterQuery = filterQuery + ') ON ROWS ' : (columnFilter.length === 0 && rowFilter.length > 0) ?
                filterQuery + ') ON COLUMNS ' : filterQuery;
        let updatedFilterQuery: string = '';
        if (advancedFilterQuery.length > 0) {
            updatedFilterQuery = advancedFilterQuery.join(' ') + ' ' +
                ((columnFilter.length > 0 || rowFilter.length > 0) ? filterQuery : '') + ' '
                + query + Array(advancedFilterQuery.length + 1 +
                    ((columnFilter.length > 0 || rowFilter.length > 0) ? 1 : 0)).join(')');
        }
        query = (columnFilter.length === 0 && rowFilter.length === 0) ? query : filterQuery + query + ')';
        return (updatedFilterQuery.length > 0) ? updatedFilterQuery : query;
    }

    private static getAdvancedFilterQuery(filterItem: IFilter, query: string, currentAxis: string): string {
        const filterQuery: string = '\nFROM (SELECT Filter(' + filterItem.selectedField + '.AllMembers, ' +
            this.getAdvancedFilterCondtions(
                filterItem.name, filterItem.condition, filterItem.value1 as string, filterItem.value2 as string,
                filterItem.type, filterItem.measure
            ) + ')) on ' + currentAxis;
        return filterQuery;
    }
    private static getAdvancedFilterCondtions(
        fieldName: string, filterOperator: Operators, value1: string, value2: string, filterType: FilterType, measures: string
    ): string {
        let advancedFilterQuery: string = '';
        switch (filterOperator) {
        case 'Equals':
            advancedFilterQuery = '(' + (filterType !== 'Value' ? (fieldName + '.CurrentMember.member_caption ="' + value1 + '"') : (measures + ' = ' + value1));
            break;
        case 'DoesNotEquals':
            advancedFilterQuery = '(' + (filterType !== 'Value' ? (fieldName + '.CurrentMember.member_caption <>"' + value1 + '"') : (measures + ' <>' + value1));
            break;
        case 'Contains':
            advancedFilterQuery = '( InStr (1,' + fieldName + '.CurrentMember.member_caption,"' + value1 + '") >0';
            break;
        case 'DoesNotContains':
            advancedFilterQuery = '( InStr (1,' + fieldName + '.CurrentMember.member_caption,"' + value1 + '")=0';
            break;
        case 'BeginWith':
            advancedFilterQuery = '( Left (' + fieldName + '.CurrentMember.member_caption,' + value1.length + ')="' + value1 + '"';
            break;
        case 'DoesNotBeginWith':
            advancedFilterQuery = '( Left (' + fieldName + '.CurrentMember.member_caption,' + value1.length + ') <>"' + value1 + '"';
            break;
        case 'EndsWith':
            advancedFilterQuery = '( Right (' + fieldName + '.CurrentMember.member_caption,' + value1.length + ')="' + value1 + '"';
            break;
        case 'DoesNotEndsWith':
            advancedFilterQuery = '( Right (' + fieldName + '.CurrentMember.member_caption,' + value1.length + ') <>"' + value1 + '"';
            break;
        case 'GreaterThan':
            advancedFilterQuery = '(' + (filterType !== 'Value' ? (fieldName + '.CurrentMember.member_caption >"' + value1 + '"') : (measures + ' >' + value1 + ''));
            break;
        case 'GreaterThanOrEqualTo':
            advancedFilterQuery = '(' + (filterType !== 'Value' ? (fieldName + '.CurrentMember.member_caption >="' + value1 + '"') : (measures + ' >=' + value1 + ''));
            break;
        case 'LessThan':
            advancedFilterQuery = '(' + (filterType !== 'Value' ? (fieldName + '.CurrentMember.member_caption <"' + value1 + '"') : (measures + ' <' + value1 + ''));
            break;
        case 'LessThanOrEqualTo':
            advancedFilterQuery = '(' + (filterType !== 'Value' ? (fieldName + '.CurrentMember.member_caption <="' + value1 + '"') : (measures + ' <=' + value1 + ''));
            break;
        case 'Between':
            advancedFilterQuery = '(' + (filterType !== 'Value' ? (fieldName + '.CurrentMember.member_caption >="' + value1 + '"AND ' + fieldName + '.CurrentMember.member_caption <="' + value2 + '"') : (measures + ' >=' + value1 + ' AND ' + measures + ' <=' + value2));
            break;
        case 'NotBetween':
            advancedFilterQuery = '(' + (filterType !== 'Value' ? (fieldName + '.CurrentMember.member_caption >="' + value1 + '"OR ' + fieldName + '.CurrentMember.member_caption <="' + value2 + '"') : (measures + ' >=' + value1 + ' OR ' + measures + ' <=' + value2));
            break;
        default:
            advancedFilterQuery = '( InStr (1,' + fieldName + '.CurrentMember.member_caption,"' + value1 + '") >0';
            break;
        }
        return advancedFilterQuery;
    }

    private static getCalculatedFieldQuery(calcMembers: ICalculatedFieldSettings[]): string {
        let calcQuery: string = '';
        if (calcMembers.length > 0) {
            calcQuery = '\nWITH';
            for (const member of calcMembers) {
                const olapField: IOlapField = this.fieldList[member.name];
                const engineCalcInfo: { [Key: string]: Object } = this.engine ? this.engine.currentCalcFieldInfo : null;
                const explicitMemberIsMeasure: boolean = (engineCalcInfo && engineCalcInfo.fieldName === member.name &&
                    engineCalcInfo.fieldType === 'Measure');
                const olapFieldIsMeasure: boolean = (olapField && olapField.fieldType === 'Measure');
                const hierarchyIsMeasures: boolean = (member && member.hierarchyUniqueName &&
                    member.hierarchyUniqueName.toLowerCase().indexOf('[measures]') === 0);
                const formulaReferencesMeasures: boolean = (member && member.formula &&
                    member.formula.toLowerCase().indexOf('[measures]') !== -1);
                const isMeasure: boolean = explicitMemberIsMeasure || olapFieldIsMeasure || hierarchyIsMeasures
                    || formulaReferencesMeasures;
                const prefixName: string = isMeasure ? '[Measures].' : (member.hierarchyUniqueName ? member.hierarchyUniqueName + '.' : '');
                const aliasName: string = prefixName + '[' + member.name + ']';
                const formatString: string = (!isNullOrUndefined(member.formatString) ? member.formatString : null);
                calcQuery += ('\nMEMBER ' + aliasName + 'as (' + member.formula + ') ' + (!isNullOrUndefined(formatString) ? ', FORMAT_STRING ="' + formatString.trim() + '"' : ''));
            }
        }
        return calcQuery;
    }
}

/**
 * @hidden
 */
export interface PagingQuery {
    rowQuery: string;
    columnQuery: string;
}
