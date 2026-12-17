import { createElement, isNullOrUndefined, append, addClass } from '@syncfusion/ej2-base';
import * as cls from '../../base/css-constants';
import { IGanttData, IParent, ITaskData } from '../../base/interface';
import { Row } from '@syncfusion/ej2-grids';
import { ChartRowsEvents } from './chart-rows-events';
import { isAggregateRow } from '../../base/utils';

/**
 * Assembles one Gantt chart row: the `<tr>`/`<td>` shell and the full node
 * (taskbar, labels, connector points, indicators, baseline) appended into it.
 * Depth 7 - the last layer built purely from node builders below it, before
 * the refresh/render orchestration on top.
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export abstract class ChartRowsRowBuilder extends ChartRowsEvents {
    private getRowClassName(data: IGanttData): string {
        data = this.templateData;
        let rowClass: string = 'gridrowtaskId';
        const parentItem: IParent = data.parentItem;
        if (parentItem) {
            rowClass += parentItem.taskId.toString();
        }
        rowClass += 'level';
        rowClass += data.level.toString();
        return rowClass;
    }

    private getExpandDisplayProp(data: IGanttData): string {
        data = this.templateData;
        if (!isNullOrUndefined(data['filterLevel'])) {
            return 'table-row';
        }
        if (this.parent.getExpandStatus(data)) {
            return 'table-row';
        }
        return 'none';
    }

    /**
     * To get taskbar row('TR') node
     *
     * @param {number} i .
     * @param {IGanttData} tempTemplateData .
     * @param {Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement>} gridRowData .
     * @returns {NodeList} .
     * @private
     */
    protected getTableTrNode(
        i?: number,
        tempTemplateData?: IGanttData,
        gridRowData?: Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement>
    ): NodeList {
        const table: Element = createElement('table');
        const className: string = (this.parent.gridLines === 'Horizontal' || this.parent.gridLines === 'Both') ?
            'e-chart-row-border' : '';
        /* eslint-disable-next-line */
        let activecls: string;
        let rows: any;
        if (this.parent.treeGridModule.isPersist) {
            setTimeout(() => {
                if (!isNullOrUndefined(this.parent.treeGrid.grid) && !isNullOrUndefined(this.parent.treeGrid.grid.contentModule) &&
                    !isNullOrUndefined(this.parent.treeGrid.grid.contentModule.getRows())) {
                    // Use pool-safe lookup instead of absolute DOM index.
                    rows = this.parent.treeGrid.getRowByIndex(i as number);
                    if (rows && rows.isSelected) {
                        activecls = 'e-active';
                    }
                    else {
                        activecls = '';
                    }
                }
            }, 0);
        }
        else if (!tempTemplateData['isSummaryRow']) {
            let targetTaskId: string | number = tempTemplateData.ganttProperties.taskId;
            let isSelected: boolean = false;
            if (gridRowData && targetTaskId) {
                targetTaskId = targetTaskId.toString();
                rows = gridRowData;
                const matchedRow: any = rows.find((row: any): boolean => {
                    return (row.data[this.parent.taskFields.id] && row.data[this.parent.taskFields.id].toString() === targetTaskId);
                });
                isSelected = matchedRow && matchedRow.isSelected ? true : false;
            } else {
                rows = (this.parent as any).enableDomVirtualization
                    ? this.parent.treeGrid.getRowByIndex(i as number)
                    : this.parent.treeGrid.grid.contentModule.getRows()[i as number];
                isSelected = rows && rows.isSelected ? true : false;
            }
            activecls = isSelected ? 'e-active' : '';
        }
        let tbody: HTMLTableSectionElement = table.querySelector('tbody');
        if (!tbody) {
            tbody = document.createElement('tbody');
            table.appendChild(tbody);
        }
        const tableRow: HTMLTableRowElement = document.createElement('tr');
        tableRow.classList.add(this.getRowClassName(this.templateData), cls.chartRow);
        if (this.parent.taskFields.inactiveState && this.templateData.ganttProperties &&
            this.templateData.ganttProperties.isInactive) {
            tableRow.classList.add(cls.inactiveRow);
        }
        if (activecls) {
            tableRow.classList.add(activecls);
        }
        tableRow.style.display = this.getExpandDisplayProp(this.templateData);
        tableRow.style.height = `${this.parent.rowHeight}px`;
        const tableCell: HTMLTableCellElement = document.createElement('td');
        if (className) {
            tableCell.classList.add(cls.chartRowCell, className);
        } else {
            tableCell.classList.add(cls.chartRowCell);
        }
        tableCell.style.width = `${this.parent.timelineModule.totalTimelineWidth}px`;
        tableRow.appendChild(tableCell);
        tbody.appendChild(tableRow);
        return table.childNodes;
    }

    /**
     * To render taskbars.
     *
     * @param {number} i .
     * @param {IGanttData} tempTemplateData .
     * @param {Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement>} gridRowData .
     * @returns {Node} .
     * @private
     */
    public getGanttChartRow(
        i: number,
        tempTemplateData: IGanttData,
        gridRowData?: Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement>
    ): Node {
        this.templateData = tempTemplateData;
        let parentTrNode: NodeList ;
        if (this.parent.aggregateModule && tempTemplateData['isSummaryRow']) {
            parentTrNode = this.getTableTrNode(i, tempTemplateData, gridRowData);
        }
        else {
            parentTrNode = this.getTableTrNode(i, tempTemplateData, gridRowData);
            const leftLabelNode: NodeList = this.getLeftLabelNode(i);
            let taskbarContainerNode: NodeList | NodeList[] = this.taskbarContainer();
            (<HTMLElement>taskbarContainerNode[0]).setAttribute('aria-label', this.generateAriaLabel(this.templateData));
            (<HTMLElement>taskbarContainerNode[0]).setAttribute('rowUniqueId', this.templateData.ganttProperties.rowUniqueID);
            let connectorLineLeftNode: NodeList;
            let connectorLineRightNode: NodeList;
            connectorLineLeftNode = this.getLeftPointNode();
            if ((this.templateData.ganttProperties.isAutoSchedule && this.parent.viewType === 'ProjectView') || !this.templateData.hasChildRecords) {
                taskbarContainerNode[0].appendChild([].slice.call(connectorLineLeftNode)[0]);
            }
            if (this.templateData.hasChildRecords) {
                let parentTaskbarTemplateNode: NodeList;
                if ((!this.parent.enableMultiTaskbar || (this.parent.enableMultiTaskbar && this.templateData.expanded))) {
                    parentTaskbarTemplateNode = this.getParentTaskbarNode(i, taskbarContainerNode);
                }
                else {
                    taskbarContainerNode = [];
                    for (let j: number = 0; j < this.templateData.childRecords.length; j++) {
                        if (isAggregateRow(this.templateData.childRecords[j as number] as IGanttData)) {
                            // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                            continue;
                        }
                        this.templateData = this.templateData.childRecords[j as number];
                        const taskbarContainerNode1: NodeList | NodeList[] = this.taskbarContainer();
                        (<HTMLElement>taskbarContainerNode1[0]).setAttribute('aria-label', this.generateAriaLabel(this.templateData));
                        (<HTMLElement>taskbarContainerNode1[0]).setAttribute('rowUniqueId', this.templateData.ganttProperties.rowUniqueID);
                        if (!this.parent.allowParentDependency) {
                            connectorLineLeftNode = this.getLeftPointNode();
                            taskbarContainerNode1[0].appendChild([].slice.call(connectorLineLeftNode)[0]);
                        }
                        else {
                            connectorLineLeftNode = this.getLeftPointNode();
                            if (!this.templateData.hasChildRecords || (this.templateData.ganttProperties.isAutoSchedule)) {
                                taskbarContainerNode1[0].appendChild([].slice.call(connectorLineLeftNode)[0]);
                            }
                        }
                        this.appendChildTaskbars(tempTemplateData, i, taskbarContainerNode1, connectorLineRightNode, taskbarContainerNode);
                    }
                }
                if (!this.templateData.ganttProperties.isAutoSchedule) {
                    const manualTaskbar: NodeList = this.getManualTaskbar();
                    if (!isNullOrUndefined(manualTaskbar[0])) {
                        if (this.parent.allowParentDependency) {
                            connectorLineLeftNode = this.getLeftPointNode();
                            manualTaskbar[0].appendChild([].slice.call(connectorLineLeftNode)[0]);
                            const connectorLineRightNode: NodeList = this.getRightPointNode();
                            manualTaskbar[0].appendChild([].slice.call(connectorLineRightNode)[0]);
                        }
                        /* eslint-disable-next-line */
                        (taskbarContainerNode[0] as any).appendChild([].slice.call(manualTaskbar)[0]);
                    }
                }
                if ((this.templateData.ganttProperties.autoDuration !== 0) && !this.templateData.ganttProperties.isMilestone &&
                parentTaskbarTemplateNode && parentTaskbarTemplateNode.length > 0) {
                    append(parentTaskbarTemplateNode, taskbarContainerNode[0] as Element);
                }
                else if ((this.templateData.ganttProperties.duration === 0 && this.templateData.ganttProperties.isMilestone &&
                    this.templateData.ganttProperties.isAutoSchedule)) {
                    const milestoneTemplateNode: NodeList = this.getMilestoneNode(i, taskbarContainerNode as NodeList);
                    if (milestoneTemplateNode && milestoneTemplateNode.length > 0) {
                        append(milestoneTemplateNode, taskbarContainerNode[0] as Element);
                    }
                }
                if (this.parent.renderedMultiBaseline) {
                    this.taskBaselineTemplateNode = this['getMultipleBaselineContainer']();
                } else if (this.parent.renderBaseline && this.isBaselineVisible(0) &&
                    this.templateData.ganttProperties.baselineStartDate &&
                    this.templateData.ganttProperties.baselineEndDate) {
                    this.taskBaselineTemplateNode = ((this.templateData.ganttProperties.baselineStartDate.getTime() ===
                    this.templateData.ganttProperties.baselineEndDate.getTime()) || (
                        (!isNullOrUndefined(this.templateData.ganttProperties.baselineStartDate) &&
                        !isNullOrUndefined(this.templateData.ganttProperties.startDate) &&
                        (this.templateData.ganttProperties.baselineStartDate.getTime() ===
                        this.templateData.ganttProperties.startDate.getTime()))
                        && (!isNullOrUndefined(this.templateData.ganttProperties.baselineEndDate) &&
                        !isNullOrUndefined(this.templateData.ganttProperties.endDate) &&
                        (this.templateData.ganttProperties.baselineEndDate.getTime() ===
                        this.templateData.ganttProperties.endDate.getTime())) && this.templateData.ganttProperties.isMilestone)) ?
                        this.getMilestoneBaselineNode(i, taskbarContainerNode as any) :
                        this.getTaskBaselineNode(i, taskbarContainerNode as any);
                }
                if (!this.parent.enableMultiTaskbar || (this.parent.enableMultiTaskbar && this.templateData.expanded)) {
                    if (this.parent.allowParentDependency && ((this.templateData.ganttProperties.isAutoSchedule &&
                        this.parent.viewType === 'ProjectView') || !this.templateData.hasChildRecords)) {
                        connectorLineRightNode = this.getRightPointNode();
                        /* eslint-disable-next-line */
                        (taskbarContainerNode[0] as any).appendChild([].slice.call(connectorLineRightNode)[0]);
                    }
                    else if (!this.parent.allowParentDependency) {
                        connectorLineRightNode = this.getRightPointNode();
                        /* eslint-disable-next-line */
                        (taskbarContainerNode[0] as any).appendChild([].slice.call(connectorLineRightNode)[0]);
                    }
                    // Rollup container is appended last inside the main taskbar container,
                    // after the connector points, per the rendering hierarchy
                    const rollupNode: NodeList = this.getRollupNode(tempTemplateData);
                    if (rollupNode && rollupNode.length > 0) {
                        append(rollupNode, taskbarContainerNode[0] as Element);
                    }
                }
            } else {
                this.appendChildTaskbars(tempTemplateData, i, taskbarContainerNode, connectorLineRightNode);
            }
            const rightLabelNode: NodeList = this.getRightLabelNode(i);
            if (this.parent.enableMultiTaskbar && this.templateData.hasChildRecords && !this.templateData.expanded) {
                const collapseParent: HTMLElement = createElement('div', {
                    className: 'e-collapse-parent'
                });
                parentTrNode[0].childNodes[0].childNodes[0].appendChild(collapseParent);
                for (let j: number = 0; j < taskbarContainerNode.length; j++) {
                    addClass([taskbarContainerNode[j as number] as HTMLElement], 'collpse-parent-border');
                    parentTrNode[0].childNodes[0].childNodes[0].childNodes[0].appendChild([].slice.call(taskbarContainerNode)[j as number]);
                }
                parentTrNode[0].childNodes[0].childNodes[0].appendChild([].slice.call(leftLabelNode)[0]);
                if (rightLabelNode && rightLabelNode.length > 0) {
                    parentTrNode[0].childNodes[0].childNodes[0].appendChild([].slice.call(rightLabelNode)[0]);
                }
                const ganttProp: ITaskData = this.templateData.ganttProperties;
                if (ganttProp.indicators && ganttProp.indicators.length > 0) {
                    this.appendIndicators(i, parentTrNode);
                }
            }
            else {
                parentTrNode[0].childNodes[0].childNodes[0].appendChild([].slice.call(leftLabelNode)[0]);
                parentTrNode[0].childNodes[0].childNodes[0].appendChild([].slice.call(taskbarContainerNode)[0]);
                if (this.templateData.ganttProperties.indicators && this.templateData.ganttProperties.indicators.length > 0) {
                    this.appendIndicators(i, parentTrNode);
                }
                if (rightLabelNode && rightLabelNode.length > 0) {
                    parentTrNode[0].childNodes[0].childNodes[0].appendChild([].slice.call(rightLabelNode)[0]);
                }
            }
            if (!isNullOrUndefined(this.taskBaselineTemplateNode) && this.taskBaselineTemplateNode.length > 0) {
                append(this.taskBaselineTemplateNode, parentTrNode[0].childNodes[0].childNodes[0] as Element);
            }
            this.taskBaselineTemplateNode = null;
        }
        const tRow: Node = parentTrNode[0].childNodes[0];
        if (tempTemplateData['isSummaryRow']) {
            (tRow.childNodes[0] as HTMLElement).classList.add('e-gantt-aggregate-row');
        }
        this.setAriaRowIndex(tempTemplateData, tRow);
        return tRow;
    }
}
