import { createElement, isNullOrUndefined, addClass } from '@syncfusion/ej2-base';
import { IGanttData } from '../../base/interface';
import { CriticalPath } from '../../actions/critical-path';
import { TreeGrid } from '@syncfusion/ej2-treegrid';
import { Row, Column } from '@syncfusion/ej2-grids';
import { DataManager, Query } from '@syncfusion/ej2-data';
import { isAggregateRow, isRemoteData } from '../../base/utils';
import * as cls from '../../base/css-constants';
import { ChartRowsRowBuilder } from './chart-rows-row-builder';

/**
 * The full row build/refresh pipeline: building the whole chart table body,
 * refreshing one row or a batch of edited records, and the drag-drop/overlap
 * bookkeeping that runs alongside a refresh. Depth 8 (top of the abstract
 * chain - only the constructor and segment split/merge entry points sit above
 * this, in `ChartRows` itself).
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export abstract class ChartRowsRowRefresh extends ChartRowsRowBuilder {
    private isTaskNonWorkingBatchRefresh: boolean = false;
    /**
     * To render chart rows.
     *
     * @returns {void}
     * @private
     */
    public renderChartRows(): void {
        this.createTaskbarTemplate();
        this.parent.isGanttChartRendered = true;
    }

    /**
     * Function used to refresh Gantt rows.
     *
     * @returns {void}
     * @private
     */
    public refreshGanttRows(): void {
        if ((this.parent as any).enableDomVirtualization) {
            (this.parent as any).updateCurrentViewData();
        } else {
            this.parent.currentViewData = this.parent.treeGrid.getCurrentViewRecords().slice();
        }
        this.createTaskbarTemplate();
        if (this.parent.showOverAllocation) {
            for (let i: number = 0; i < this.parent.currentViewData.length; i++) {
                const data: IGanttData = this.parent.currentViewData[i as number];
                if (isAggregateRow(data as IGanttData)) {
                    // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                    continue;
                }
                if (data.childRecords && data.childRecords.length > 0) {
                    this.parent.setRecordValue('workTimelineRanges', this.parent.dataOperation.mergeRangeCollections(data.ganttProperties.workTimelineRanges, true), data.ganttProperties, true);
                    this.parent.dataOperation.calculateRangeLeftWidth(
                        data.ganttProperties.workTimelineRanges, data.ganttProperties.calendarContext
                    );
                }
            }
            this.parent.ganttChartModule.renderRangeContainer(this.parent.currentViewData);
        }
        this.parent.ganttChartModule.updateLastRowBottomWidth();
        this.parent.notify('refreshProgressLine', {});
        if (this.parent.sCurveModule) {
            this.parent.sCurveModule.refreshSCurve();
        }
        this.refreshTaskNonWorkingTime();
    }

    /**
     * To render taskbars.
     *
     * @returns {void}
     * @private
     */
    private createTaskbarTemplate(): void {
        // In DOM virt mode, skip rebuild during active cell editing. The row pool is still
        // valid; clearing and rebuilding it causes perceptible lag on edit open.
        if ((this.parent as any).enableDomVirtualization && this.parent.domVirtualizationModule) {
            const cellEditModule: any = this.parent.editModule && (this.parent.editModule as any).cellEditModule;
            if (cellEditModule && cellEditModule.isCellEdit) {
                return;
            }
        }
        const trs: Element[] = [].slice.call(this.ganttChartTableBody.querySelectorAll('tr'));
        this.ganttChartTableBody.innerHTML = '';
        const collapsedResourceRecord: IGanttData[] = [];
        const prevCurrentView: Object[] = this.parent.treeGridModule.prevCurrentView as object[];
        this.refreshedTr = []; this.refreshedData = [];
        if (this.parent.enableImmutableMode && prevCurrentView && prevCurrentView.length > 0 && this.isUpdated) {
            const oldKeys: object = {};
            const oldRowElements: Element[] = [];
            const key: string = this.parent.treeGrid.getPrimaryKeyFieldNames()[0];
            for (let i: number = 0; i < prevCurrentView.length; i++) {
                oldRowElements[i as number] = trs[i as number];
                oldKeys[prevCurrentView[i as number][key as string]] = i;
            }
            for (let index: number = 0; index < this.parent.currentViewData.length; index++) {
                const oldIndex: number = oldKeys[this.parent.currentViewData[index as number][key as string]];
                const modifiedRecIndex: number = this.parent.modifiedRecords.indexOf(this.parent.currentViewData[index as number]);
                if (isNullOrUndefined(oldIndex) || modifiedRecIndex !== -1 || this.parent.isFromRenderBaseline) {
                    const tRow: Node = this.getGanttChartRow(index, this.parent.currentViewData[index as number]);
                    this.ganttChartTableBody.appendChild(tRow);
                    this.refreshedTr.push(this.ganttChartTableBody.querySelectorAll('tr')[index as number]);
                    this.refreshedData.push(this.parent.currentViewData[index as number]);
                } else {
                    this.ganttChartTableBody.appendChild(oldRowElements[oldIndex as number]);
                }
                this.ganttChartTableBody.querySelectorAll('tr')[index as number].setAttribute('aria-rowindex', (index + 1).toString());
            }
        } else if ((this.parent as any).enableDomVirtualization && this.parent.domVirtualizationModule) {
            // DOM virtualization: only render the rows visible in the current scroll window.
            this.ganttChartTableBody.innerHTML = '';
            this.clearDomVirtPool();
            const result: { records: IGanttData[], startIndex: number } =
                this.parent.domVirtualizationModule.getVisibleRecordsFromScroll();
            if (result.records.length > 0) {
                this.refreshDomVirtualRows(result.records, result.startIndex);
            }
        }  else {
            const gridRowData: Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement> = this.parent.treeGrid.grid.contentModule.getRows();
            const dupChartBody: Element = createElement('tbody', {
                id: this.parent.element.id + 'GanttTaskTableBody'
            });
            for (let i: number = 0; i < this.parent.currentViewData.length; i++) {
                const tempTemplateData: IGanttData = this.parent.currentViewData[i as number];
                if (!tempTemplateData.expanded && this.parent.enableMultiTaskbar) {
                    collapsedResourceRecord.push(tempTemplateData);
                }
                const tRow: Node = this.getGanttChartRow(i, tempTemplateData, gridRowData);
                if (tempTemplateData.hasChildRecords && (!tempTemplateData.expanded) && this.parent.enableMultiTaskbar
                    && !this.parent.allowTaskbarOverlap) {
                    this.updateDragDropRecords(tempTemplateData, tRow);
                }
                dupChartBody.appendChild(tRow);
                if (this.parent.enableImmutableMode) {
                    this.refreshedTr.push(dupChartBody.querySelectorAll('tr')[i as number]);
                    this.refreshedData.push(this.parent.currentViewData[i as number]);
                }
                // To maintain selection when virtualization is enabled
                if (this.parent.selectionModule && this.parent.allowSelection) {
                    this.parent.selectionModule.maintainSelectedRecords(parseInt((tRow as Element).getAttribute('aria-rowindex'), 10) - 1);
                }
            }
            /* eslint-disable-next-line */
            (this.ganttChartTableBody as any).replaceChildren(...dupChartBody.childNodes as any);
            // To trigger the touchend event while perform touch Pinch In/Out action
            (this.ganttChartTableBody.childNodes).forEach((tr: Node) => {
                if (tr instanceof Element) {
                    tr.addEventListener('touchmove', this.handleTouchMove);
                    tr.addEventListener('touchend', this.handleTouchEnd);
                }
            });
            this.parent.initialChartRowElements = this.parent.ganttChartModule.getChartRows();
        }
        if (this.parent.domVirtualizationModule) {
            this.parent.treeGridModule['restoreDomVirtualSelection']();
        }
        if (this.parent.enableCriticalPath && this.parent.criticalPathModule) {
            const criticalModule: CriticalPath = this.parent.criticalPathModule;
            if (criticalModule.criticalPathCollection) {
                this.parent.criticalPathModule.criticalConnectorLine(
                    criticalModule.criticalPathCollection, criticalModule.detailPredecessorCollection, true,
                    criticalModule.predecessorCollectionTaskIds);
            }
        }
        this.parent.renderTemplates();
        this.triggerQueryTaskbarInfo();
        this.parent.modifiedRecords = [];
        if (this.parent.showOverAllocation) {
            this.updateOverlapped();
        }
        if (collapsedResourceRecord.length) {
            for (let j: number = 0; j < collapsedResourceRecord.length; j++) {
                if (collapsedResourceRecord[j as number].hasChildRecords) {
                    this.parent.isGanttChartRendered = true;
                    if (this.parent.enableMultiTaskbar) {
                        this.isMultiTaskbarEnabled = true;
                    }
                    this.parent.chartRowsModule.refreshRecords([collapsedResourceRecord[j as number]]);
                }
            }
        }
        this.parent.isGanttChartRendered = true;
        this.parent.renderTemplates();
    }

    // to update the eOverlapped property
    public updateOverlapped(): void {
        for (let k: number = 0; k < this.parent.treeGrid.parentData.length; k++) {
            const childRecords: IGanttData[] = (this.parent.treeGrid.parentData[k as number] as IGanttData).childRecords;
            for (let i: number = 0; i < childRecords.length; i++) {
                if (childRecords[i + 1]) {
                    childRecords[i as number].ganttProperties.eOverlapped = undefined;
                }
                for (let j: number = i + 1; j < childRecords.length; j++) {
                    if (isAggregateRow(childRecords[j as number] as IGanttData)) {
                        // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                        continue;
                    }
                    childRecords[j as number].ganttProperties.eOverlapped = undefined;
                    if (childRecords[i as number].ganttProperties.startDate && childRecords[i as number].ganttProperties.endDate &&
                    childRecords[j as number].ganttProperties.startDate && childRecords[j as number].ganttProperties.endDate &&
                    childRecords[i as number].ganttProperties.startDate.getTime() <
                    childRecords[j as number].ganttProperties.endDate.getTime() &&
                        childRecords[i as number].ganttProperties.endDate.getTime() >
                        childRecords[j as number].ganttProperties.startDate.getTime()) {
                        childRecords[j as number].ganttProperties.eOverlapped = true;
                        childRecords[i as number].ganttProperties.eOverlapped = true;
                    }
                    else {
                        if (isNullOrUndefined(childRecords[j as number].ganttProperties.eOverlapped)) {
                            childRecords[j as number].ganttProperties.eOverlapped = false;
                        }
                        if (isNullOrUndefined(childRecords[i as number].ganttProperties.eOverlapped)) {
                            childRecords[i as number].ganttProperties.eOverlapped = false;
                        }
                    }
                }
            }
        }
    }

    // To update the row height when allow overallocation set to false
    public updateDragDropRecords(data: IGanttData, tr?: Node): void {
        const childRecords: IGanttData[] = data.childRecords;
        const rowIndex: number = this.parent.currentViewData.indexOf(data);
        const treeGridContentHeight: number = this.parent.enableRtl ?
            this.parent['element'].getElementsByClassName('e-content')[2].children[0]['offsetHeight'] :
            this.parent['element'].getElementsByClassName('e-content')[0].children[0]['offsetHeight'];
        if (!tr) {
            tr = (this.parent as any).enableDomVirtualization
                ? (this.domVirtRowPool as Map<number, HTMLElement>).get(rowIndex as number)
                : this.ganttChartTableBody.childNodes[rowIndex as number];
        }
        if (this.parent.ganttChartModule.isExpandAll || this.parent.ganttChartModule.isCollapseAll) {
            tr['style'].height = this.parent.treeGrid.getRowByIndex(rowIndex as number)['style'].height = this.parent.rowHeight + 'px';
        }
        else {
            const treeRow: any = (this.parent as any).enableDomVirtualization
                ? this.parent.treeGrid.getRowByIndex(rowIndex as number)
                : this.parent.treeGrid.getRows()[rowIndex as number];
            if (treeRow) { treeRow['style'].height = this.parent.rowHeight + 'px'; }
            tr['style'].height = this.parent.rowHeight + 'px';
        }
        this.parent.contentHeight = treeGridContentHeight;
        const rowIDs: string[] = [];
        let rowCounts: number = 0;
        if (data) {
            for (let i: number = 0; i < childRecords.length; i++) {
                for (let j: number = i + 1; j < childRecords.length; j++) {
                    const taskbarContainer: HTMLCollectionOf<HTMLElement> = (tr as HTMLElement).getElementsByClassName('e-taskbar-main-container') as HTMLCollectionOf<HTMLElement>;
                    for (let k: number = 0; k < taskbarContainer.length; k++) {
                        const rowuniqueid: string = this.parent.viewType === 'ResourceView' ? childRecords[j as number]['rowUniqueID'] : childRecords[j as number].ganttProperties.rowUniqueID;
                        if (childRecords[i as number].ganttProperties.startDate && childRecords[i as number].ganttProperties.endDate &&
                        childRecords[j as number].ganttProperties.startDate && childRecords[j as number].ganttProperties.endDate &&
                        childRecords[i as number].ganttProperties.startDate.getTime() <
                        childRecords[j as number].ganttProperties.endDate.getTime() &&
                            childRecords[i as number].ganttProperties.endDate.getTime() >
                            childRecords[j as number].ganttProperties.startDate.getTime()) {
                            if (taskbarContainer[k as number].getAttribute('rowuniqueid') === rowuniqueid &&
                                rowIDs.indexOf(rowuniqueid) === -1) {
                                rowIDs.push(rowuniqueid);
                                rowCounts++;
                                (tr as HTMLElement).children[0]['style'].verticalAlign = 'baseline';
                                (tr as HTMLElement).getElementsByClassName('e-taskbar-main-container')[k as number]['style'].marginTop =
                                ((rowCounts as number) * this.parent.rowHeight) + this.taskBarMarginTop + 'px';
                                const rowHeight: number = typeof this.parent.rowHeight === 'string' ? parseInt(this.parent.rowHeight, 10) : this.parent.rowHeight;
                                const currentHeight: number = parseInt(tr['style'].height, 10);
                                const newHeight: number = currentHeight + rowHeight;
                                if (this.parent.ganttChartModule.isExpandAll || this.parent.ganttChartModule.isCollapseAll) {
                                    tr['style'].height = this.parent.treeGrid.getRowByIndex(rowIndex as number)['style'].height = newHeight + 'px';
                                }
                                else {
                                    tr['style'].height = this.parent.treeGrid.getRows()[rowIndex as number]['style'].height = newHeight + 'px';
                                }
                            }
                        }
                        else {
                            if (taskbarContainer[k as number].getAttribute('rowuniqueid') === rowuniqueid &&
                                rowIDs.indexOf(rowuniqueid) === -1 && this.parent.rowDragAndDropModule &&
                                this.parent.rowDragAndDropModule['draggedRecord'] && taskbarContainer[k as number].getAttribute('rowuniqueid') ===
                                this.parent.rowDragAndDropModule['draggedRecord']['rowUniqueID'] && this.parent.rowDragAndDropModule['draggedRecord']['rowUniqueID'] ===
                                childRecords[j as number]['rowUniqueID']) {
                                (tr as HTMLElement).getElementsByClassName('e-taskbar-main-container')[k as number]['style'].marginTop =
                                    this.parent.editModule.taskbarEditModule.draggedRecordMarginTop;
                            }
                        }
                    }
                }
            }
            this.parent.contentHeight =  this.parent.enableRtl ?
                this.parent['element'].getElementsByClassName('e-content')[2].children[0]['offsetHeight'] :
                this.parent['element'].getElementsByClassName('e-content')[0].children[0]['offsetHeight'];
            document.getElementsByClassName('e-chart-rows-container')[0]['style'].height = this.parent.contentHeight + 'px';
        }
    }

    private setRowHeight(index: number, rowHeight: number, treeGrid: TreeGrid, isExpandOrCollapse: boolean, tr?: Node): void {
        const row: Element = isExpandOrCollapse
            ? treeGrid.getRowByIndex(index)
            : treeGrid.getRows()[index as number];
        if (row) {
            row['style'].height = rowHeight + 'px';
        }
        if (tr) {
            tr['style'].height = rowHeight + 'px';
        }
    }

    /**
     * To refresh edited TR
     *
     * @param {number} index .
     * @param {boolean} isValidateRange .
     * @param {boolean} isUndoRedo .
     * @param {number} domIndex .
     * @returns {void} .
     * @private
     */
    public refreshRow(index: number, isValidateRange?: boolean, isUndoRedo?: boolean, domIndex?: number): void {
        let tr: Node;
        if ((this.parent as any).enableDomVirtualization) {
            tr = this.domVirtRowPool.get(index);
            if (!tr) { return; } // row is outside the virtual viewport — skip, will re-render on scroll
        } else {
            tr = this.ganttChartTableBody.childNodes[index as number];
        }
        let selectedItem: IGanttData;
        if (isUndoRedo) {
            selectedItem = this.parent.previousFlatData[index as number];
        }
        else {
            selectedItem = this.parent.currentViewData[index as number];
        }
        if (index !== -1 && selectedItem) {
            const data: IGanttData = selectedItem;
            // Row-level inactive class is set on the <tr> only at initial render; a refresh
            // reuses the existing <tr>, so the class must be re-synced here to reflect the
            // current inactive state (grid and chart must stay visually consistent).
            if (this.parent.inactiveTaskModule && tr instanceof Element) {
                if (data.ganttProperties.isInactive === true) {
                    (tr as Element).classList.add(cls.inactiveRow);
                } else {
                    (tr as Element).classList.remove(cls.inactiveRow);
                }
            }
            if (!this.parent.allowTaskbarOverlap && data.expanded) {
                const isExpandOrCollapse: boolean = this.parent.ganttChartModule.isExpandAll || this.parent.ganttChartModule.isCollapseAll;
                this.setRowHeight(index, this.parent.rowHeight, this.parent.treeGrid, isExpandOrCollapse, tr);
                if (this.parent['freezeModule'] && data.hasChildRecords) {
                    let childIndex: number;
                    const key: string = this.parent.viewType === 'ResourceView' ? 'rowUniqueID' : 'taskId';
                    for (const child of data.childRecords) {
                        const childIndex: number = isUndoRedo
                            ? this.parent.ids.indexOf(child.ganttProperties[key as string].toString())
                            : this.parent.currentViewData.indexOf(child);
                        this.setRowHeight(childIndex, this.parent.rowHeight, this.parent.treeGrid, isExpandOrCollapse);
                    }
                }
            }
            if (data.hasChildRecords && !data.expanded && this.parent.enableMultiTaskbar) {
                tr.replaceChild(this.getGanttChartRow(index, data).childNodes[0], tr.childNodes[0]);
                if (this.parent.renderBaseline) {
                    data.childRecords.forEach((childRecord: IGanttData) => {
                        if (!isNullOrUndefined(childRecord.ganttProperties.baselineStartDate &&
                            childRecord.ganttProperties.baselineEndDate)) {
                            tr.childNodes[0].appendChild((this.updateTaskBaselineNode(childRecord))[0]);
                        }
                    });
                }
            } else {
                if (this.parent.allowTaskbarDragAndDrop && !data.expanded) {
                    (tr as Element).replaceWith(this.getGanttChartRow(index, data));
                }
                else {
                    tr.replaceChild(this.getGanttChartRow(index, data).childNodes[0], tr.childNodes[0]);
                    if (this.parent.enableMultiTaskbar && data.parentItem) {
                        const parentID: string = data.parentItem.taskId;
                        const parentData: IGanttData = this.parent.getRecordByID(parentID);
                        if (!parentData.expanded) {
                            const parentTr: Element = this.parent.getRowByID(parentID);
                            parentTr.replaceChild(this.getGanttChartRow(Number(parentID), parentData).childNodes[0],
                                                  parentTr.childNodes[0]);
                        }
                    }
                }
                if (this.parent.showRollups && data.parentItem) {
                    const parentID: string = data.parentItem.taskId;
                    const parentData: IGanttData = this.parent.getRecordByID(parentID);

                    if (parentData && parentData.expanded && this.parent.editedRecords.indexOf(parentData) === -1) {
                        const parentIndex: number = this.parent.currentViewData.indexOf(parentData);
                        const parentTr: HTMLElement = this.parent.getRowByID(parentID);

                        if (parentIndex !== -1 && parentTr && parentTr.firstChild) {
                            const parentChartRow: Node = this.getGanttChartRow(parentIndex, parentData).childNodes[0];

                            if (parentChartRow) {
                                parentTr.replaceChild(parentChartRow, parentTr.firstChild);
                            }
                        }
                    }
                }
            }
            this.parent.renderTemplates();
            this.parent.notify('refreshProgressLine', {});
            if (
                this.parent.showOverAllocation &&
                this.parent.allowTaskbarOverlap &&
                (data.hasChildRecords || (data.parentItem && this.parent.editedRecords.every((record: IGanttData) =>
                    record.ganttProperties.taskId.toString() !== data.parentItem.taskId.toString())))
            ) {
                if (isValidateRange) {
                    this.parent.ganttChartModule.renderRangeContainer(this.parent.currentViewData);
                } else {
                    const targetData: IGanttData = data.hasChildRecords ? data : this.parent.getRecordByID(data.parentItem.taskId);
                    this.parent.dataOperation.updateOverlappingValues(targetData);
                    this.parent.ganttChartModule.renderRangeContainer([targetData]);
                }
            }
            const segmentLength: number = !isNullOrUndefined(data.ganttProperties.segments) && data.ganttProperties.segments.length;
            if (segmentLength > 0) {
                for (let i: number = 0; i < segmentLength; i++) {
                    const segmentedTasks: HTMLCollectionOf<HTMLElement> =
                        (tr as Element).getElementsByClassName('e-segmented-taskbar') as HTMLCollectionOf<HTMLElement>;
                    const segmentElement: HTMLElement = segmentedTasks[i as number] as HTMLElement;
                    this.triggerQueryTaskbarInfoByIndex(segmentElement, data);
                }
            } else {
                this.triggerQueryTaskbarInfoByIndex(tr as Element, data);
                if (this.parent.enableMultiTaskbar && data.parentItem && this.parent.queryTaskbarInfo &&
                    !(this.parent.getParentTask(data.parentItem).expanded)) {
                    // Retrieve the parent item index:
                    const parentIndex: number = data.parentItem.index;
                    let parentTask: IGanttData;
                    if (isUndoRedo) {
                        parentTask = this.parent.previousFlatData[parentIndex as number];
                    }
                    else {
                        parentTask = this.parent.currentViewData[parentIndex as number];
                    }
                    // Trigger taskbar info query for the parent element:
                    this.triggerQueryTaskbarInfoByIndex(this.ganttChartTableBody.querySelectorAll('tr')[parentIndex as number] as Element, parentTask);
                }
            }
            const dataId: number | string = this.parent.viewType === 'ProjectView' ? data.ganttProperties.taskId : data.ganttProperties.rowUniqueID;
            if (!this.parent.ganttChartModule.isExpandAll && !this.parent.ganttChartModule.isCollapseAll && !this.isGridRowRefreshed) {
                this.parent.treeGrid.setRowData(dataId, data);
            }
            // Sync the grid-side row class with the current inactive state (rowDataBound
            // applies it only at initial render; setRowData does not touch row classes).
            if (this.parent.inactiveTaskModule) {
                const gridRow: Element = this.parent.treeGrid.grid.getDataRows()[index as number];
                if (gridRow) {
                    if (data.ganttProperties.isInactive === true) {
                        gridRow.classList.add(cls.inactiveRow);
                    } else {
                        gridRow.classList.remove(cls.inactiveRow);
                    }
                }
            }
            if (data.hasChildRecords && !data.expanded && this.parent.enableMultiTaskbar && !this.parent.allowTaskbarOverlap) {
                this.updateDragDropRecords(selectedItem, tr);
            }
            if (data.hasChildRecords && this.parent.showOverAllocation && !this.parent.allowTaskbarOverlap) {
                this.parent.dataOperation.updateOverlappingValues(data);
                this.parent.ganttChartModule.renderRangeContainer(this.parent.currentViewData);
            }
            const nextEditableElement: HTMLElement = this.parent.ganttChartModule.tempNextElement;
            if (this.parent.ganttChartModule.isEditableElement && nextEditableElement) {
                this.parent.treeGrid.grid.focusModule.focus();
                addClass([this.parent.treeGrid.getRows()[parseInt((tr as HTMLElement).getAttribute('aria-rowindex'), 10) - 1].children[this.parent.ganttChartModule.childrenIndex]], 'e-focused');
                this.parent.ganttChartModule.tempNextElement = null;
            }
            const treeGridIndex: number = this.parent.domVirtualizationModule ? domIndex : index;
            const row: Row<Column> = this.parent.treeGrid.grid.getRowObjectFromUID(
                this.parent.treeGrid.grid.getDataRows()[treeGridIndex as number].getAttribute('data-uid'));
            if (!isNullOrUndefined(row)) {
                row.data = data;
            }
            this.refreshTaskNonWorkingTime();
        }
    }

    private refreshTaskNonWorkingTime(): void {
        if (!this.isTaskNonWorkingBatchRefresh && this.parent.highlightTaskNonWorkingTime && this.parent.dayMarkersModule) {
            this.parent.notify('refreshDayMarkers', {});
        }
    }

    /**
     * To refresh all edited records
     *
     * @param {IGanttData} items .
     * @param {boolean} isValidateRange .
     * @param {boolean} isUndoRedo .
     * @returns {void} .
     * @private
     */
    public refreshRecords(items: IGanttData[], isValidateRange?: boolean, isUndoRedo?: boolean): void {
        if (isRemoteData(this.parent.dataSource) && this.parent.focusModule['tabElement']['isTab']) {
            this.parent.editModule['remoteCrud'] = true;
        }
        if (this.parent.isGanttChartRendered) {
            this.parent.renderTemplates();
            if (this.parent.enableMultiTaskbar) {
                let sortedRecords: IGanttData[] = [];
                sortedRecords = new DataManager(items).executeLocal(new Query()
                    .sortBy('expanded', 'Descending'));
                items = sortedRecords;
            }
            if (!this.parent.ganttChartModule.isExpandAll && !this.parent.ganttChartModule.isCollapseAll &&
                !this.isMultiTaskbarEnabled &&
                this.parent.treeGrid.grid.element.querySelectorAll('.e-templatecell').length > 0 && this.parent.isReact) {
                this.isGridRowRefreshed = true;
                this.parent.treeGrid.grid['portals'] = [];
                this.parent.treeGrid.grid.refresh();
            }
            this.isTaskNonWorkingBatchRefresh = true;
            let result: { records: IGanttData[], startIndex: number };
            if (this.parent.enableDomVirtualization && this.parent.domVirtualizationModule) {
                result = this.parent.domVirtualizationModule.getVisibleRecordsFromScroll();
            }
            for (let i: number = 0; i < items.length; i++) {
                let index: number;
                let domIndex: number;
                if (isAggregateRow(items[i as number] as IGanttData)) {
                    // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                    continue;
                }
                if (isUndoRedo) {
                    index = this.parent.ids.indexOf(items[i as number].ganttProperties.taskId.toString());
                }
                else {
                    index = this.parent.currentViewData.indexOf(items[i as number]);
                }
                if (this.parent.enableDomVirtualization && this.parent.domVirtualizationModule) {
                    domIndex = result.records.indexOf(items[i as number]);
                }
                if (!this.parent.enableMultiTaskbar ||
                    (this.parent.enableMultiTaskbar && (items[i as number].expanded || !this.parent.isLoad))) {
                    this.refreshRow(index, isValidateRange, isUndoRedo, domIndex);
                }
            }
            this.isTaskNonWorkingBatchRefresh = false;
            this.refreshTaskNonWorkingTime();
            this.parent.ganttChartModule.updateLastRowBottomWidth();
            if (this.parent.sCurveModule) {
                this.parent.sCurveModule.refreshSCurve();
            }
            this.isMultiTaskbarEnabled = false;
        }
    }
    /**
     * Recycle chart rows for DOM virtualization — fixed DOM pool, incremental update.
     * Only rows NEWLY entering the viewport call getGanttChartRow (1–3 per frame during normal
     * scrolling vs. all visible rows with the old replaceChildren approach).
     * Pool is keyed by absolute row index so existing in-viewport rows are never rebuilt.
     *
     * @param {IGanttData[]} records - Visible slice of currentViewData
     * @param {number} startIndex - Absolute index of the first visible record
     * @returns {void}
     * @private
     */
    private lastDomVirtKey: string = '';
    private domVirtRowPool: Map<number, HTMLElement> = new Map();
    private domVirtPrevStartIndex: number = -1;
    private domVirtPrevEndIndex: number = -1;
    // Clear the row pool (call when data source is replaced).
    public clearDomVirtPool(): void {
        this.domVirtRowPool.clear();
        this.domVirtPrevStartIndex = -1;
        this.domVirtPrevEndIndex = -1;
        this.lastDomVirtKey = '';
    }
    public refreshDomVirtualRows(records: IGanttData[], startIndex: number): void {
        if (!(this.parent as any).enableDomVirtualization || !this.ganttChartTableBody) { return; }
        const endIndex: number = startIndex + records.length;
        const key: string = startIndex + ':' + endIndex + ':' + (records[0] ? records[0].ganttProperties.taskId : '');
        if (key === this.lastDomVirtKey) { return; }
        this.lastDomVirtKey = key;
        const rowHeight: number = (this.parent.rowHeight as number) || 36;
        this.taskTable.style.transform = 'translateY(' + (startIndex * rowHeight) + 'px)';
        const tbody: Element = this.ganttChartTableBody;
        const prevStart: number = this.domVirtPrevStartIndex;
        const prevEnd: number = this.domVirtPrevEndIndex;
        this.domVirtPrevStartIndex = startIndex;
        this.domVirtPrevEndIndex = endIndex;
        // Full re-render when ranges are disjoint (large jump) or on first call
        const isJump: boolean = prevStart === -1 || startIndex >= prevEnd || endIndex <= prevStart;
        if (isJump) {
            while (tbody.firstChild) { tbody.removeChild(tbody.firstChild); }
            this.domVirtRowPool.clear();
            // In DOM-virt mode getRows() returns all N rows; skip it and let
            // getGanttChartRow fall back to treeGrid.getRowByIndex (O(1) pool lookup).
            const gridRowData: Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement> =
                (this.parent as any).enableDomVirtualization ? null :
                    this.parent.treeGrid.grid.contentModule.getRows();
            for (let i: number = 0; i < records.length; i++) {
                const absIndex: number = startIndex + i;
                const tr: HTMLElement = this.getGanttChartRow(absIndex, records[i as number], gridRowData) as HTMLElement;
                (tr as Element).setAttribute('aria-rowindex', (absIndex + 1).toString());
                tr.addEventListener('touchmove', this.handleTouchMove);
                tr.addEventListener('touchend', this.handleTouchEnd);
                this.domVirtRowPool.set(absIndex, tr);
                tbody.appendChild(tr);
            }
            return;
        }
        // --- Incremental update: only touch rows entering / leaving the viewport ---
        // 1. Remove rows that scrolled out of the window
        for (let absIdx: number = prevStart; absIdx < prevEnd; absIdx++) {
            if (absIdx < startIndex || absIdx >= endIndex) {
                const tr: HTMLElement = this.domVirtRowPool.get(absIdx);
                if (tr && tr.parentNode) { tr.parentNode.removeChild(tr); }
                this.domVirtRowPool.delete(absIdx);
            }
        }
        const gridRowData: Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement> =
            (this.parent as any).enableDomVirtualization ? null :
                this.parent.treeGrid.grid.contentModule.getRows();
        // 2. Add rows entering from the TOP (scroll up)
        if (startIndex < prevStart) {
            // insertBefore reference must advance after each insertion so rows land in
            // ascending index order. Capturing tbody.firstChild once and reusing it
            // would place every new row before the ORIGINAL first child instead of
            // before the row just inserted, producing an inverted/shuffled sequence.
            let insertBefore: ChildNode = tbody.firstChild;
            for (let i: number = Math.min(prevStart, endIndex) - 1; i >= startIndex; i--) {
                if (!this.domVirtRowPool.has(i)) {
                    const relIdx: number = i - startIndex;
                    if (relIdx >= 0 && relIdx < records.length) {
                        const tr: HTMLElement =
                            this.getGanttChartRow(i, records[relIdx as number], gridRowData) as HTMLElement;
                        (tr as Element).setAttribute('aria-rowindex', (i + 1).toString());
                        tr.addEventListener('touchmove', this.handleTouchMove);
                        tr.addEventListener('touchend', this.handleTouchEnd);
                        this.domVirtRowPool.set(i, tr);
                        tbody.insertBefore(tr, insertBefore);
                        insertBefore = tr; // next lower-index row inserts before this one
                    }
                }
            }
        }
        // 3. Add rows entering from the BOTTOM (scroll down)
        if (endIndex > prevEnd) {
            for (let i: number = Math.max(prevEnd, startIndex); i < endIndex; i++) {
                if (!this.domVirtRowPool.has(i)) {
                    const relIdx: number = i - startIndex;
                    if (relIdx >= 0 && relIdx < records.length) {
                        const tr: HTMLElement =
                            this.getGanttChartRow(i, records[relIdx as number], gridRowData) as HTMLElement;
                        (tr as Element).setAttribute('aria-rowindex', (i + 1).toString());
                        tr.addEventListener('touchmove', this.handleTouchMove);
                        tr.addEventListener('touchend', this.handleTouchEnd);
                        this.domVirtRowPool.set(i, tr);
                        tbody.appendChild(tr);
                    }
                }
            }
        }
    }
}
