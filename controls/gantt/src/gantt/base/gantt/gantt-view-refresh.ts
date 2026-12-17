import { isNullOrUndefined, getValue, extend, removeClass, KeyboardEvents, EventHandler } from '@syncfusion/ej2-base';
import { DataManager } from '@syncfusion/ej2-data';
import { TaskFieldsModel, EventMarkerModel, HolidayModel, SCurveSettingsModel } from '../../models/models';
import { ColumnModel } from '../../models/column';
import { IGanttData, ITaskData, PdfExportProperties, IConnectorLineObject, IcsExportProperties } from '../interface';
import { ExcelExportProperties } from '@syncfusion/ej2-grids';
import { RenderDayCellEventArgs } from '@syncfusion/ej2-calendars';
import { Edit } from '../../actions/edit';
import { CalendarContext } from '../calendar-context';
import { CriticalPath } from '../../actions/critical-path';
import { GanttModel } from './gantt-model';
import * as cls from '../css-constants';
import { GanttColumns } from './gantt-columns';

/**
 * Current-view-data/content-height refresh pipeline, timeline date/scroll updates,
 * pre-render validation (`actionFailures`) and the filter/export public-API surface that
 * depends on that pipeline.
 *
 * Depth 3 - calls down into `GanttColumns`, `GanttMaskRender` and `GanttCore`.
 *
 * One layer of the `Gantt` class, not a collaborator. `Gantt` extends the top of this
 * chain, so every member below is part of `Gantt` at runtime. See ./gantt.ts for the full
 * chain.
 */
export abstract class GanttViewRefresh extends GanttColumns {
    protected wireEvents(): void {
        if (this.allowKeyboard) {
            this.keyboardModule = new KeyboardEvents(
                this.element,
                {
                    keyAction: this.keyActionHandler.bind(this),
                    keyConfigs: this.keyConfig,
                    eventName: 'keydown'
                });
        }
        /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
        EventHandler.add(window as any, 'resize', this.windowResize, this);
        EventHandler.add(document.body, 'keydown', this.keyDownHandler, this);
    }
    protected unwireEvents(): void {
        if (this.keyboardModule) {
            this.keyboardModule.destroy();
            this.keyboardModule = null;
        }
        /* eslint-disable-next-line */
        EventHandler.remove(window as any, 'resize', this.windowResize);
        EventHandler.remove(document.body, 'keydown', this.keyDownHandler);
    }
    /**
     * Method trigger while user perform window resize.
     *
     * @returns {void} .
     * @private
     */
    public windowResize(): void {
        if (!isNullOrUndefined(this.element)) {
            this.updateContentHeight();
            this.ganttChartModule.updateWidthAndHeight(); // Updating chart scroll conatiner height for row mismatch
            this.treeGridModule.ensureScrollBar();
            if (this.predecessorModule && this.taskFields.dependency) {
                this.updateRowHeightInConnectorLine(this.updatedConnectorLineCollection);
                this.connectorLineModule.renderConnectorLines(this.updatedConnectorLineCollection);
            }
            const criticalModule: CriticalPath = this.criticalPathModule;
            if (this.enableCriticalPath && criticalModule && criticalModule.criticalPathCollection) {
                this.criticalPathModule.criticalConnectorLine(criticalModule.criticalPathCollection,
                                                              criticalModule.detailPredecessorCollection,
                                                              true, criticalModule.predecessorCollectionTaskIds);
            }
            this.calculateDimensions();
            const pane1: HTMLElement = this.splitterModule.splitterObject.element.querySelectorAll('.e-pane')[0] as HTMLElement;
            const pane2: HTMLElement = this.splitterModule.splitterObject.element.querySelectorAll('.e-pane')[1] as HTMLElement;
            this.splitterModule.splitterPreviousPositionGrid = pane1.scrollWidth + 1 + 'px';
            this.splitterModule.splitterPreviousPositionChart = pane2.scrollWidth + 1 + 'px';
            if (this.timelineModule.isZoomedToFit) {
                setTimeout(() => {
                    this.timelineModule.processZoomToFit();
                }, 0);
            }
        }
        if (this.dayMarkersModule && this.dayMarkersModule['eventMarkerRender']) {
            this.dayMarkersModule['eventMarkerRender'].updateContainerHeight();
        }
        if (this.sCurveModule) {
            this.sCurveModule.updateCoordinates();
        }
        if (this.enableTimelineVirtualization) {
            this.timelineModule.refreshTimeline();
        }
    }
    protected actionFailures(): void {
        const failureCases: string[] = [];
        const lettersRegex: RegExp = /^[a-zA-Z\s/]+$/;
        let allPropertiesNull: boolean = true;
        const fields: TaskFieldsModel = this.taskFields['properties'];
        let shouldBreak: boolean = false;
        Object.keys(fields).forEach((key: string) => {
            if (fields[key as string] !== null) {
                allPropertiesNull = false;
                shouldBreak = true;
            }
        });
        let isPrimary: boolean = true;
        for (let i: number = 0; i < this.columns.length; i++) {
            if (this.columns[i as number]['isPrimaryKey']) {
                isPrimary = false;
                break;
            }
        }
        if (allPropertiesNull) {
            failureCases.push('Gantt Task Fields are not configured properly. The task fields are crucial for both the project and resource views to function properly. Please ensure that the gantt task fields are properly configured!');
        }
        if (this.viewType === 'ResourceView') {
            if (!this.resourceFields.id) {
                failureCases.push('Gantt Resource Fields are not properly configured, which is crucial for the Resource View. Please ensure that the resource fields are configured correctly!');
            }
        }
        if (this.dataSource instanceof DataManager && isNullOrUndefined(this.taskFields.hasChildMapping)) {
            failureCases.push('hasChildMapping property is not configured for load-on-demand. Please ensure its properly configured in the Gantt Task Fields!');
        }
        if (!isNullOrUndefined(this.timelineSettings.topTier.format) && this.timelineSettings.topTier.format !== '' && !lettersRegex.test(this.timelineSettings.topTier.format)) {
            failureCases.push('The provided top tier format is invalid. Please ensure that you provide a valid format for these tier. Make sure to use only letters and avoid numbers or special characters!');
        }
        if (!isNullOrUndefined(this.timelineSettings.bottomTier.format) && this.timelineSettings.bottomTier.format !== '' && !lettersRegex.test(this.timelineSettings.bottomTier.format)) {
            failureCases.push('The provided bottom  tier format is invalid. Please ensure that you provide a valid format for these tier. Make sure to use only letters and avoid numbers or special characters!');
        }
        if (isPrimary && this.viewType !== 'ResourceView') {
            failureCases.push('Primarykey is not configured properly. The primarykey is crucial for doing CRUD operations or map taskId in column field of gantt!');
        }
        if (this.eventMarkers.length > 0) {
            this.eventMarkers.forEach((markers: EventMarkerModel) => {
                if (!markers.day) {
                    failureCases.push('Day is not configured properly in event markers.Please ensure that the day in event markers is properly configured!');
                }
            });
        }
        /* eslint-disable-next-line */
        function checkModule(moduleName: string, settings: boolean, injectedModules: any, failureCases: string[]): void {
            /* eslint-disable-next-line */
            let modules: any
            if (!isNullOrUndefined(injectedModules)) {
                modules = injectedModules.filter((e: Function) => e.prototype.getModuleName() === moduleName);
            }
            if (settings && !isNullOrUndefined(modules) && modules.length === 0) {
                failureCases.push(`Module ${moduleName} is not available in Gantt component! You either misspelled the module name or forgot to load it!`);
            }
        }
        checkModule('sort', this.allowSorting, this.injectedModules, failureCases);
        let editSettings: boolean;
        if (this.editSettings.allowAdding || this.editSettings.allowDeleting || this.editSettings.allowEditing ||
            this.editSettings.allowNextRowEdit || this.editSettings.allowTaskbarEditing || this.editSettings.mode ||
            this.editSettings.newRowPosition || this.editSettings.showDeleteConfirmDialog) {
            editSettings = true;
        }
        checkModule('edit', editSettings, this.injectedModules, failureCases);
        checkModule('reorder', this.allowReordering, this.injectedModules, failureCases);
        checkModule('excelExport', this.allowExcelExport, this.injectedModules, failureCases);
        checkModule('icsExport', this.allowIcsExport, this.injectedModules, failureCases);
        let dragAndDrop: boolean;
        if (this.allowRowDragAndDrop || this.allowTaskbarDragAndDrop) {
            dragAndDrop = true;
        }
        checkModule('rowDragAndDrop', dragAndDrop, this.injectedModules, failureCases);
        checkModule('criticalPath', this.enableCriticalPath, this.injectedModules, failureCases);
        checkModule('undoRedo', this.enableUndoRedo, this.injectedModules, failureCases);
        checkModule('resize', this.allowResizing, this.injectedModules, failureCases);
        let aggregates: boolean;
        if (this.aggregates && this.aggregates.length > 0) {
            aggregates = true;
        }
        checkModule('aggregate', aggregates, this.injectedModules, failureCases);
        checkModule('notesEditor', !isNullOrUndefined(this.taskFields.notes), this.injectedModules, failureCases);
        checkModule('inactiveTask', !isNullOrUndefined(this.taskFields.inactiveState), this.injectedModules, failureCases);
        let toolbar: boolean;
        if (this.toolbar && this.toolbar.length > 0) {
            toolbar = true;
        }
        checkModule('toolbar', toolbar, this.injectedModules, failureCases);
        let filter: boolean;
        if (this.allowFiltering || (this.toolbar && this.toolbar.indexOf('Search') !== -1)) {
            filter = true;
        }
        checkModule('filter', filter, this.injectedModules, failureCases);
        checkModule('selection', this.allowSelection, this.injectedModules, failureCases);
        let dayMarkers: boolean;
        const holidays: HolidayModel[] = this.calendarModule.holidays;
        if (
            this.highlightWeekends ||
            (holidays &&
                holidays.length > 0) ||
            (this.eventMarkers && this.eventMarkers.length > 0)
        ) {
            dayMarkers = true;
        }
        checkModule('dayMarkers', dayMarkers, this.injectedModules, failureCases);
        checkModule('contextMenu', this.enableContextMenu, this.injectedModules, failureCases);
        checkModule('columnMenu', this.showColumnMenu, this.injectedModules, failureCases);
        checkModule('pdfExport', this.allowPdfExport, this.injectedModules, failureCases);
        checkModule('virtualScroll', this.enableVirtualization, this.injectedModules, failureCases);
        checkModule('domVirtualization', this.enableDomVirtualization, this.injectedModules, failureCases);
        let freeze: boolean;
        const hasFreezeProp: boolean = Array.isArray(this.columns) &&
        (this.columns as ColumnModel[]).some((col: ColumnModel) => !!col.freeze);
        if (this.frozenColumns || hasFreezeProp || this.getFrozenColumnsCount()) {
            freeze = true;
        }
        checkModule('freeze', freeze, this.injectedModules, failureCases);
        const settings: SCurveSettingsModel = this.sCurveSettings;
        const sCurve: boolean = !!settings && settings.visible && !!settings.dataSet && settings.dataSet.length > 0;
        checkModule('sCurve', sCurve, this.injectedModules, failureCases);
        if (failureCases.length > 0) {
            /* eslint-disable-next-line */
            const failureEventArgs: any = {
                error: {}
            };
            /* eslint-disable-next-line */
            failureCases.forEach((err: string, index: any) => {
                failureEventArgs.error[parseInt(index, 10)] = err;
            });
            this.trigger('actionFailure', failureEventArgs);
        }
    }
    /**
     * @returns {void} .
     * @private
     */
    public processTimeline(): void {
        this.timelineModule.processTimelineUnit();
        this.timelineModule.calculateZoomingLevelsPerDayWidth(); // To calculate the perDaywidth
    }
    public removeCriticalPathStyles(): void {
        const ganttChartElement: HTMLElement = this.ganttChartModule.chartElement;
        removeClass(ganttChartElement.querySelectorAll('.e-gantt-child-taskbar-inner-div'), cls.criticalChildTaskBarInnerDiv);
        removeClass(ganttChartElement.querySelectorAll('.e-gantt-child-progressbar-inner-div'), cls.criticalChildProgressBarInnerDiv);
        removeClass(ganttChartElement.querySelectorAll('.e-critical-milestone'), cls.criticalMilestone);
        removeClass(this.element.querySelectorAll('.e-connector-line'), cls.criticalConnectorLineSVG);
        removeClass(this.element.querySelectorAll('.e-connector-line-arrow'), cls.criticalConnectorArrowSVG);
    }
    protected updateCurrentViewData(): void {
        this.currentViewData = this.treeGrid.getCurrentViewRecords().slice();
        if (this.aggregateModule && this.aggregates && this.aggregates.length > 0) {
            for (const record of this.currentViewData) {
                if (record.isSummaryRow && record.parentItem && isNullOrUndefined(record.parentItem.taskId)) {
                    record.parentItem = this.dataOperation.getCloneParent(record.parentItem);
                }
            }
        }
        if (this.currentViewData.length > 0 && this.loadChildOnDemand && this.taskFields.hasChildMapping) {
            this.isLoad = true;
            this.flatData = [];
            this.uniqueIDMap = new Map<string, IGanttData>();
            this.flatRecordMap = new Map<string, IGanttData>();
            this.dataOperation.taskIds = {};
            this.ids = [];
            this.dataOperation.recordIndex = 0;
            this.dataOperation.dataArray = this.currentViewData;
            this.dataOperation.cloneDataSource();
            if (this.predecessorModule && this.taskFields.dependency) {
                this.predecessorModule['parentIds'] = [];
                this.predecessorModule['parentRecord'] = [];
                this.predecessorModule.updatePredecessors();
            }
            /* eslint-disable-next-line */
            const gridData: any = this.treeGrid.grid.contentModule['rows'];
            /* eslint-disable-next-line */
            const data: object = gridData.filter((x: any) => {
                if (x['data'][this.taskFields.id] === this.flatData[0].ganttProperties.taskId) {
                    return x;
                }
            })[0];
            let index: number = data['index'];
            for (let i: number = 0; i < this.flatData.length; i++) {
                this.flatData[i as number].index = index;
                index++;
            }
            this.currentViewData = this.flatData;
            this.treeGrid.grid.currentViewData = this.flatData;
            if (!isNullOrUndefined(this.treeGrid['virtualScrollModule'])) {
                this.treeGrid['virtualScrollModule'].visualData = this.flatData;
                this.updatedRecords = this.flatData;
            }
        }
        const prevExpandedRecords: IGanttData[] = this.expandedRecords;
        this.expandedRecords = this.getExpandedRecords(this.currentViewData);
        this.isOnAddOrDelete = prevExpandedRecords.length !== this.expandedRecords.length && !this.isLoad;
    }
    /**
     * @param {IGanttData} records -Defines the delete record collections.
     * @returns {IGanttData} .
     * @private
     */
    public getRecordFromFlatdata(records: IGanttData[]): IGanttData[] {
        const updatedRecord: IGanttData[] = [];
        for (let i: number = 0; i < records.length; i++) {
            updatedRecord.push(this.getTaskByUniqueID(records[i as number].uniqueID));
        }
        return updatedRecord;
    }
    /**
     * @param {object} args -Update the gantt element content height.
     * @returns {void} .
     * @private
     */
    public updateContentHeight(args?: object): void {
        if ((!this.allowTaskbarOverlap && !this.ganttChartModule.isCollapseAll && !this.ganttChartModule.isExpandAll
            && !this.isOnAddOrDelete) && !this.isLoad && !(this as any).enableDomVirtualization) {
            return;
        }
        else {
            if (this.virtualScrollModule && this.enableVirtualization && !isNullOrUndefined(args)) {
                const length: number = getValue('result.length', args);
                this.contentHeight = length * this.rowHeight;
                if ((this as any).enableDomVirtualization && this.ganttChartModule && this.ganttChartModule.scrollObject) {
                    this.ganttChartModule.scrollObject.updateVirtualScrollbarHeight();
                }
            } else {
                const expandedRecords: IGanttData[] = this.virtualScrollModule && this.enableVirtualization ?
                    this.currentViewData : this.expandedRecords;
                this.expandedRecords = expandedRecords;
                let height: number;
                const chartRow: Element = (!isNullOrUndefined(this.ganttChartModule) &&
                      !isNullOrUndefined(this.ganttChartModule.getChartRows())) ? this.ganttChartModule.getChartRows()[0] : null;
                if (!isNullOrUndefined(chartRow) && (chartRow as HTMLElement).offsetHeight > 0) {
                    height = (chartRow as HTMLElement).offsetHeight;
                } else {
                    height = this.rowHeight;
                }
                this.contentHeight = expandedRecords.length * height;
                if ((this as any).enableDomVirtualization && this.ganttChartModule && this.ganttChartModule.scrollObject) {
                    this.ganttChartModule.scrollObject.updateVirtualScrollbarHeight();
                }
                this.isOnAddOrDelete = false;
            }
        }
    }
    /**
     * @param {object} args .
     * @returns {void} .
     * @private
     */
    // eslint-disable-next-line
    protected getCurrentRecords(args: object): void {
        if (this.predecessorModule && this.taskFields.dependency) {
            this.connectorLineModule.removePreviousConnectorLines(this.currentViewData);
        }
        this.updateCurrentViewData();
        if (!this.enableVirtualization) {
            this.updateContentHeight();
        }
        // this.chartRowsModule.refreshGanttRows();
        if (this.virtualScrollModule && this.enableVirtualization) {
            this.ganttChartModule.virtualRender.adjustTable();
            this.ganttChartModule.scrollObject.updateTopPosition();
        }
    }
    protected handleTaskSchedulingChanges(prop: string, newProp: GanttModel, refreshState: { isRefresh: boolean }): void {
        let workingTimeChange: boolean = false;
        let taskCalendarChange: boolean = false;
        if (prop === 'calendarSettings' && (newProp[prop as string].projectCalendar && (newProp[prop as string].projectCalendar.workingTime || newProp[prop as string].projectCalendar.exceptions))) {
            workingTimeChange = true;
        }
        if (prop === 'calendarSettings' && (Array.isArray(newProp[prop as string].taskCalendars))) {
            workingTimeChange = true;
            taskCalendarChange = true;
        }
        // Nested TaskCalendar property changes (holidays, exceptions, workingTime, weekWorkingTime,
        // parentId) on an existing taskCalendars array must reach the same full re-update path as
        // collection replacement.
        if (prop === 'calendarSettings' && newProp[prop as string].taskCalendars) {
            taskCalendarChange = true;
        }
        if (prop === 'dayWorkingTime' || prop === 'weekWorkingTime' || prop === 'enableHover' || workingTimeChange) {
            refreshState.isRefresh = true;
        }
        let projectHolidaysChange: boolean = false;
        if (prop === 'calendarSettings' && newProp[prop as string].projectCalendar && newProp[prop as string].projectCalendar.holidays) {
            projectHolidaysChange = true;
        }
        if (prop === 'includeWeekend' || prop === 'allowUnscheduledTasks' || prop === 'holidays' || projectHolidaysChange || taskCalendarChange) {
            this.isLoad = true;
            if (prop === 'holidays' || projectHolidaysChange) {
                this.totalHolidayDates = this.dataOperation.getHolidayDates(prop);
                if (projectHolidaysChange) {
                    newProp['holidays'] = newProp[prop as string].projectCalendar.holidays;
                }
                this.notify('ui-update', { module: 'day-markers', properties: newProp });
            }
            if (taskCalendarChange && this.highlightTaskNonWorkingTime) {
                this.notify('ui-update', { module: 'day-markers', properties: newProp });
            }
            this.dataOperation.reUpdateGanttData();
            this.chartRowsModule.initiateTemplates();
            this.isLoad = false;
            if (this.taskFields.dependency) {
                this.predecessorModule.updatedRecordsDateByPredecessor();
            }
            this.treeGrid.refreshColumns();
            if ((this as any).enableDomVirtualization && this.chartRowsModule) {
                (this.chartRowsModule as any).clearDomVirtPool();
            }
            this.chartRowsModule.refreshGanttRows();
        }
    }
    protected handleHoursPerDayChange(): void {
        if (this.isLoad) {
            return;  // Skip during initial load
        }
        // FIX #7b hardening: hoursPerDay feeds getNonworkingTime via getSecondsPerDay, so memoized
        // end dates computed under the old value must be discarded before any recalculation.
        this.dataOperation.endDateFromDurationCache.clear();
        // Update the cache with new hoursPerDay value
        this.secondsPerDay = this.dataOperation.getSecondsPerDay();

        // Recalculate all task durations, preserving start/end dates
        for (const ganttData of this.flatData) {
            if (ganttData.ganttProperties.startDate && ganttData.ganttProperties.endDate) {
                this.dataOperation.calculateDuration(ganttData);
            }
        }

        // Update parent task dates/durations based on children
        this.dataOperation.updateGanttData();

        // Revalidate dependencies
        if (this.taskFields.dependency && this.predecessorModule) {
            this.predecessorModule.updatedRecordsDateByPredecessor();
        }

        // Refresh UI
        this.treeGrid.refreshColumns();
        this.chartRowsModule.initiateTemplates();
        if ((this as any).enableDomVirtualization && this.chartRowsModule) {
            (this.chartRowsModule as any).clearDomVirtPool();
        }
        this.chartRowsModule.refreshGanttRows();
    }
    protected updateOverAllocationCotainer(): void {
        if (this.showOverAllocation) {
            this.ganttChartModule.renderOverAllocationContainer();
        } else {
            const rangeContainer: HTMLElement = this.element.querySelector('.' + cls.rangeContainer);
            if (rangeContainer) {
                rangeContainer.innerHTML = '';
            }
        }
    }
    /**
     * To update height of the Grid lines in the Gantt chart side.
     *
     * @param {boolean} currentProp - Update current property change in the Gantt chart.
     * @returns {void} .
     * @private
     */
    public reUpdateDimention(currentProp?: string): void {
        let toolbarHeight: number = 0;
        this.calculateDimensions();
        if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.toolbarModule.element)) {
            this.toolbarModule.refreshToolbarItems();
            toolbarHeight = this.toolbarModule.element.offsetHeight;
        }
        this.treeGrid.height = this.ganttHeight - toolbarHeight -
            (this.treeGrid.grid.getHeaderContent() as HTMLElement).offsetHeight;
        this.splitterModule.splitterObject.height = (this.ganttHeight - toolbarHeight).toString();
        if (!isNullOrUndefined( this.chartVerticalLineContainer)) {
            this.chartVerticalLineContainer.style.height = this.ganttHeight + 'px';
        }
        if (!isNullOrUndefined(this.dayMarkersModule)) {
            const holidayContainer: HTMLElement = getValue('nonworkingDayRender.holidayContainer', this.dayMarkersModule);
            const weekendContainer: HTMLElement = getValue('nonworkingDayRender.weekendContainer', this.dayMarkersModule);
            const taskNonworkingContainer: HTMLElement = getValue('nonworkingDayRender.taskNonworkingContainer', this.dayMarkersModule);
            const eventMarkersContainer: HTMLElement = getValue('eventMarkerRender.eventMarkersContainer', this.dayMarkersModule);
            if (holidayContainer) {
                holidayContainer.style.height = this.ganttHeight + 'px';
            }
            if (weekendContainer) {
                weekendContainer.style.height =  this.ganttHeight + 'px';
            }
            if (taskNonworkingContainer) {
                taskNonworkingContainer.style.height = this.ganttHeight + 'px';
            }
            if (eventMarkersContainer) {
                eventMarkersContainer.style.height =  this.ganttHeight + 'px';
            }
        }
        if (currentProp === 'width') {
            this.splitterModule.splitterObject.width = this.ganttWidth.toString();
        }
        this.ganttChartModule.scrollObject.
            setHeight(this.ganttHeight - this.ganttChartModule.chartTimelineContainer.offsetHeight - toolbarHeight);
    }
    /**
     * Method to get taskbarHeight.
     *
     * @returns {number} .
     * @public
     */
    public getTaskbarHeight(): number {
        return this.chartRowsModule.taskBarHeight;
    }
    /**
     *
     * @param {object} args -Defines the edited event args.
     * @returns {void} .
     * @private
     */
    public actionBeginTask(args: object): boolean | void {
        this.trigger('actionBegin', args);
        if (!getValue('cancel', args)) {
            this.showLoadingIndicator();
        }
    }

    /**
     * Scrolls the Gantt chart's timeline horizontally to bring the specified date into view.
     *
     * This method is useful for navigating directly to a task, milestone, or any specific time range.
     *
     * @param {string | Date} date - The target date to scroll to. Accepts a date string or a JavaScript Date object.
     * @returns {void}
     */
    public scrollToDate(date: string | Date): void {
        const tempDate: Date = this.dateValidationModule.getDateFromFormat(date);
        const left: number = this.dataOperation.getTaskLeft(tempDate, false, this.defaultCalendarContext);
        this.ganttChartModule.updateScrollLeft(left);

    }
    /**
     * To move horizontal scroll bar of Gantt to specific task id.
     *
     * @param  {string} taskId - Defines the task id of data.
     * @returns {void} .
     */
    public scrollToTask(taskId: string): void {
        if (this.ids.indexOf(taskId) !== -1) {
            const left: number = this.flatData[this.ids.indexOf(taskId)].ganttProperties.left;
            this.ganttChartModule.updateScrollLeft(left);
        }
    }
    /**
     * To update the horizontal (left) and vertical (top) scroll positions of the Gantt chart.
     *
     * @param  {number} left - Defines the scroll left value of chart side.
     * @param  {number} top - Defines the scroll top value of chart side.
     * @returns {void} .
     */
    public updateChartScrollOffset(left: number, top: number): void {
        if (!isNullOrUndefined(left)) {
            left = this.ganttChartModule.scrollElement.scrollWidth <= left ?
                this.ganttChartModule.scrollElement.scrollWidth : left;
            this.ganttChartModule.scrollObject.setScrollLeft(left, this.enableRtl ? -1 : 0);
        }
        if (!isNullOrUndefined(top)) {
            top = this.ganttChartModule.scrollElement.scrollHeight <= top ? this.ganttChartModule.scrollElement.scrollHeight : top;
            this.ganttChartModule.scrollObject.setScrollTop(top);
        }
    }
    /**
     * Filters TreeGrid row by column name with the given options.
     *
     * @param  {string} fieldName - Defines the field name of the column.
     * @param  {string} filterOperator - Defines the operator to filter records.
     * @param  {string | number | Date | boolean | number[] | string[] | Date[] | boolean[]} filterValue - Defines the value
     *  used to filter records.
     * @param  {string} predicate - Defines the relationship between one filter query and another by using AND or OR predicate.
     * @param  {boolean} matchCase - If match case is set to true, TreeGrid filters the records with exact match.if false, it filters case
     * insensitive records (uppercase and lowercase letters treated the same).
     * @param  {boolean} ignoreAccent - If ignoreAccent set to true,
     * then filter ignores the diacritic characters or accents while filtering.
     * @returns {void} .
     */
    public filterByColumn(
        fieldName: string, filterOperator: string, filterValue: string | number | Date | boolean | number[] | string[] | Date[] | boolean[],
        predicate?: string, matchCase?: boolean, ignoreAccent?: boolean): void {
        // Close any open cell editing before applying the filter
        this.closeGanttActions();
        this.treeGrid.filterByColumn(
            fieldName, filterOperator, filterValue, predicate, matchCase, ignoreAccent
        );
    }

    /**
     * Refreshes the column definitions and layout of the TreeGrid pane.
     *
     * Applies any changes made to column configurations such as visibility, order, or width.
     * If `refreshUI` is set to `true`, the DOM is updated to reflect the latest column settings.
     *
     * @param {boolean} [refreshUI=false] - When set to `true`, the UI is updated immediately to reflect the latest column settings.
     * If `false` or omitted, only the internal column configuration is updated; the DOM remains unchanged until the next render cycle.
     * @returns {void}
     */
    public refreshColumns(refreshUI?: boolean): void {
        this.treeGrid.refreshColumns(refreshUI);
    }

    /**
     * Export Gantt data to Excel file(.xlsx).
     *
     * @param  {ExcelExportProperties} excelExportProperties - Defines the export properties of the Gantt.
     * @param  {boolean} isMultipleExport - Define to enable multiple export.
     * @param  {workbook} workbook - Defines the Workbook if multiple export is enabled.
     * @param  {boolean} isBlob - If 'isBlob' set to true, then it will be returned as blob data.
     * @returns {Promise<any>} .
     */
    public excelExport(
        excelExportProperties?: ExcelExportProperties, isMultipleExport?: boolean,
        /* eslint-disable-next-line */
        workbook?: any, isBlob?: boolean): Promise<any> {
        return this.excelExportModule ? this.treeGrid.excelExport(excelExportProperties, isMultipleExport, workbook, isBlob) : null;
    }

    /**
     * Export Gantt data to CSV file.
     *
     * @param  {ExcelExportProperties} excelExportProperties - Defines the export properties of the Gantt.
     * @param  {boolean} isMultipleExport - Define to enable multiple export.
     * @param  {workbook} workbook - Defines the Workbook if multiple export is enabled.
     * @param  {boolean} isBlob - If 'isBlob' set to true, then it will be returned as blob data.
     * @returns {Promise<any>} .
     */
    public csvExport(
        excelExportProperties?: ExcelExportProperties,
        /* eslint-disable-next-line */
        isMultipleExport?: boolean, workbook?: any, isBlob?: boolean): Promise<any> {
        return this.excelExportModule ? this.treeGrid.csvExport(excelExportProperties, isMultipleExport, workbook, isBlob) : null;
    }
    /**
     * Export Gantt data to PDF document.
     *
     * @param  {PdfExportProperties} pdfExportProperties - Defines the export properties of the Gantt.
     * @param  {isMultipleExport} isMultipleExport - Define to enable multiple export.
     * @param  {pdfDoc} pdfDoc - Defined the Pdf Document if multiple export is enabled.
     * @param  {boolean} isBlob - If the 'isBlob' parameter is set to true, the method returns PDF data as a blob instead of exporting it as a down-loadable PDF file. The default value is false.
     * @returns {Promise<any>} .
     */
    public pdfExport(pdfExportProperties?: PdfExportProperties, isMultipleExport?: boolean,
                     pdfDoc?: Object, isBlob?: boolean): Promise<Object> {
        return this.pdfExportModule ? this.pdfExportModule.export(pdfExportProperties, isMultipleExport, pdfDoc, isBlob)
            : null;
    }

    /**
     * Exports the Gantt schedule to an RFC 5545 iCalendar (.ics) file and downloads it.
     * Exports the records of the current filter and sort result, including collapsed child
     * records and records outside the virtual-scrolling window.
     *
     * @param {IcsExportProperties} icsExportProperties - Defines the export options.
     * @returns {void}
     */
    public icsExport(icsExportProperties?: IcsExportProperties): void {
        if (this.icsExportModule) {
            this.icsExportModule.icsExport(icsExportProperties);
        }
    }
    /**
     * Clears the filtered columns in Gantt.
     *
     * Can also be used to clear filtering of a specific column in Gantt.
     *
     * @param {string[]} fields - Defines the specific column to remove filter.
     * @returns {void} .
     */
    public clearFiltering(fields?: string[]): void {
        // Close any open cell editing before applying the clear filter
        this.closeGanttActions();
        this.treeGrid.grid.clearFiltering(fields);
    }
    /**
     * Removes filtered column by field name.
     *
     * @param  {string} field - Defines column field name to remove filter.
     * @returns {void} .
     * @hidden
     */
    public removeFilteredColsByField(field: string): void {
        this.treeGrid.removeFilteredColsByField(field, false);
    }
    /**
     * Method to set holidays and non working days in date time and date picker controls
     *
     * @param {RenderDayCellEventArgs} args .
     * @returns {void} .
     * @private
     */
    public renderWorkingDayCell(args: RenderDayCellEventArgs): void {
        let includeWeekend: boolean = false;
        let isCustomManual: boolean = false;
        includeWeekend = (this.taskMode !== 'Auto' && this.taskMode !== 'Custom') ? true : (this.includeWeekend || !this.autoCalculateDateScheduling) ? true : false;
        if (this.taskMode === 'Custom' && this.taskFields.manual) {
            const editModule: Edit = this.editModule;
            if (editModule && editModule.cellEditModule && editModule.cellEditModule.isCellEdit) {
                isCustomManual = editModule.cellEditModule.currentEditedRowData[this.taskFields.manual];
            }
            else if (editModule && editModule.dialogModule && editModule.dialogModule['isEdit']) {
                isCustomManual = editModule.dialogModule['editedRecord'][this.taskFields.manual];
            }
            includeWeekend = isCustomManual || this.includeWeekend || !this.autoCalculateDateScheduling;
        }
        const nonWorkingDays: number[] = !includeWeekend ? this.nonWorkingDayIndex : [];
        let calendarContext: CalendarContext = null;
        const editModule: Edit = this.editModule;
        let ganttProp: ITaskData;
        if (editModule) {
            if (
                editModule.cellEditModule &&
                editModule.cellEditModule.isCellEdit &&
                editModule.cellEditModule.currentEditedRowData &&
                editModule.cellEditModule.currentEditedRowData.ganttProperties &&
                editModule.cellEditModule.currentEditedRowData.ganttProperties.calendarContext
            ) {
                ganttProp = editModule.cellEditModule.currentEditedRowData.ganttProperties;
                calendarContext = editModule.cellEditModule.currentEditedRowData.ganttProperties.calendarContext;
            } else if (
                editModule.dialogModule &&
                editModule.dialogModule['editedRecord'] &&
                editModule.dialogModule['editedRecord'].ganttProperties &&
                editModule.dialogModule['editedRecord'].ganttProperties.calendarContext
            ) {
                ganttProp = editModule.dialogModule['editedRecord'].ganttProperties;
                calendarContext = editModule.dialogModule['editedRecord'].ganttProperties.calendarContext;
            }
        }
        const dateContext: CalendarContext = calendarContext || this.defaultCalendarContext;
        dateContext.ensureRecurrenceCoverage(args.date);
        const holidays: number[] = dateContext.defaultHolidays;
        const isNonWorkingDay: boolean = !includeWeekend && (calendarContext
            ? !calendarContext.isEffectiveWorkWeekDay(args.date)
            : nonWorkingDays.indexOf(args.date.getDay()) !== -1);
        if (isNonWorkingDay) {
            args.isDisabled = true;
        } else if (holidays.length > 0) {
            const tempDate: Date = new Date(args.date.getTime());
            tempDate.setHours(0, 0, 0);
            if (holidays.indexOf(tempDate.getTime()) !== -1) {
                if (!this.autoCalculateDateScheduling || (this.isLoad && !this.treeGrid.loadChildOnDemand &&
                    this.taskFields.hasChildMapping)) {
                    args.isDisabled = false;
                } else {
                    args.isDisabled = true;
                }
            }
        }
        if (calendarContext) {
            const override: boolean = calendarContext.getExceptionForDate(args.date).hasException;
            if (override || (ganttProp.isMilestone && args.isDisabled &&
                ganttProp.startDate && ganttProp.startDate.getTime() === args.date.getTime())) {
                args.isDisabled = false;
            }
        }
    }
    /**
     * Updates the Gantt timeline to the previous time span by one unit.
     *
     * @param {string} mode - Render previous span of Timeline.
     * @returns {void} .
     * @public
     */
    public previousTimeSpan(mode?: string): void {
        if (this.isReact) {
            this['clearTemplate'](['TaskbarTemplate', 'ParentTaskbarTemplate', 'MilestoneTemplate', 'BaselineTemplate', 'TaskLabelTemplate', 'RightLabelTemplate', 'LeftLabelTemplate']);
        }
        if (this.undoRedoModule && this['isUndoRedoItemPresent']('PreviousTimeSpan')) {
            if (this.undoRedoModule['redoEnabled']) {
                this.undoRedoModule['disableRedo']();
            }
            this.undoRedoModule['createUndoCollection']();
            const timeSpan: Object = {};
            timeSpan['action'] = 'PreviousTimeSpan';
            timeSpan['previousTimelineStartDate'] = extend([], [], [this.timelineModule.timelineStartDate], true)[0];
            timeSpan['previousTimelineEndDate'] = extend([], [], [this.timelineModule.timelineEndDate], true)[0];
            (this.undoRedoModule['getUndoCollection'][this.undoRedoModule['getUndoCollection'].length - 1] as Object) = timeSpan;
        }
        this.timelineModule.performTimeSpanAction(
            'prevTimeSpan', 'publicMethod',
            new Date(this.timelineModule.timelineStartDate.getTime()), new Date(this.timelineModule.timelineEndDate.getTime()), mode);
    }
    /**
     * To update timeline at end point with one unit.
     *
     * @param {string} mode - Render next span of Timeline.
     * @returns {void} .
     * @public
     */
    public nextTimeSpan(mode?: string): void {
        if (this.isReact) {
            this['clearTemplate'](['TaskbarTemplate', 'ParentTaskbarTemplate', 'MilestoneTemplate', 'BaselineTemplate', 'TaskLabelTemplate', 'RightLabelTemplate', 'LeftLabelTemplate']);
        }
        if (this.undoRedoModule && this['isUndoRedoItemPresent']('NextTimeSpan')) {
            if (this.undoRedoModule['redoEnabled']) {
                this.undoRedoModule['disableRedo']();
            }
            this.undoRedoModule['createUndoCollection']();
            const timeSpan: Object = {};
            timeSpan['action'] = 'NextTimeSpan';
            timeSpan['previousTimelineStartDate'] = extend([], [], [this.timelineModule.timelineStartDate], true)[0];
            timeSpan['previousTimelineEndDate'] = extend([], [], [this.timelineModule.timelineEndDate], true)[0];
            (this.undoRedoModule['getUndoCollection'][this.undoRedoModule['getUndoCollection'].length - 1] as Object) = timeSpan;
        }
        this.timelineModule.performTimeSpanAction(
            'nextTimeSpan', 'publicMethod',
            new Date(this.timelineModule.timelineStartDate.getTime()), new Date(this.timelineModule.timelineEndDate.getTime()), mode);
    }
    /**
     * To validate project start date and end date.
     *
     * @param  {Date} startDate - Defines start date of project.
     * @param  {Date} endDate - Defines end date of project.
     * @param  {boolean} isTimelineRoundOff - Defines project start date and end date need to be round off or not.
     * @param {string} isFrom - Defines whether the call originates from a public method action or a taskbar editing action.
     * @returns {void} .
     * @public
     */
    public updateProjectDates(startDate: Date, endDate: Date, isTimelineRoundOff: boolean, isFrom?: string): void {
        this.timelineModule.totalTimelineWidth = 0;
        this.cloneProjectStartDate = startDate;
        this.cloneProjectEndDate = endDate;
        this.isTimelineRoundOff = isTimelineRoundOff;
        this.updateTimelineDates(this.cloneProjectStartDate, this.cloneProjectEndDate, isTimelineRoundOff, isFrom);
    }
}
