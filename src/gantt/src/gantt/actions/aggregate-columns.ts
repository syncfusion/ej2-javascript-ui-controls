import { TreeGrid, Aggregate as TreeGridAggregate } from '@syncfusion/ej2-treegrid';
import { Gantt } from '../base/gantt';
import { isNullOrUndefined, formatUnit } from '@syncfusion/ej2-base';
import { isAggregateRow } from '../base/utils';
import * as cls from '../base/css-constants';
import { IGanttData } from '../base/interface';

/**
 * Aggregate Columns module
 */

export class Aggregate {
    public parent: Gantt;
    public chartAggregateContainer: HTMLElement;
    public chartAggregateHeight: number = 0;
    private isChartAggregateFooterRendered: boolean = false;

    constructor(gantt: Gantt) {
        this.parent = gantt;
        TreeGrid.Inject(TreeGridAggregate);
        this.initializeAggregateColumns();
    }

    /**
     * Initialize aggregate columns configuration
     *
     * @returns {void}
     * @private
     */
    private initializeAggregateColumns(): void {
        if (this.parent.aggregates && this.parent.aggregates.length > 0) {
            this.parent.treeGrid.aggregates = this.parent.aggregates;
        }
    }

    /**
     * Refresh the chart aggregate footer
     *
     * @returns {void}
     * @private
     */
    public refreshChartAggregateFooter(): void {
        const hasAggregates: boolean = !isNullOrUndefined(this.parent.aggregates) && this.parent.aggregates.length > 0;
        if (!hasAggregates || isNullOrUndefined(this.parent.treeGrid) || isNullOrUndefined(this.parent.treeGrid.element)) {
            if (this.isChartAggregateFooterRendered && this.chartAggregateContainer) {
                this.chartAggregateContainer.innerHTML = '';
                this.chartAggregateContainer.style.height = '0px';
                this.chartAggregateHeight = 0;
                this.isChartAggregateFooterRendered = false;
                this.updateChartScrollHeight();
            }
            return;
        }

        if (isNullOrUndefined(this.chartAggregateContainer)) {
            return;
        }

        // Grid summary/aggregate footer row(s) height.
        const footerRows: HTMLElement[] = Array.from(
            this.parent.treeGrid.element.querySelectorAll('tfoot tr.e-summaryrow, tfoot tr.e-aggregaterow')
        ) as HTMLElement[];
        if (footerRows.length === 0) {
            return;
        }

        const rowHeight: number = footerRows.reduce((sum: number, row: HTMLElement) => sum + (row.offsetHeight || 0), 0) ||
            this.parent.rowHeight;
        if (!rowHeight) {
            return;
        }

        // Reserve footer space from the scrollable chart area.
        this.updateChartAggregateHeight(rowHeight);
        if (this.chartAggregateContainer) {
            this.chartAggregateContainer.style.height = formatUnit(rowHeight);
        }

        const timelineWidth: number = this.parent.enableTimelineVirtualization ?
            this.parent.timelineModule.wholeTimelineWidth : this.parent.timelineModule.totalTimelineWidth;

        // Create or update the single empty footer row.
        let footerTable: HTMLTableElement = this.chartAggregateContainer.querySelector('table') as HTMLTableElement;
        if (isNullOrUndefined(footerTable)) {
            footerTable = this.parent.createElement('table', {
                className: cls.taskTable + ' ' + cls.zeroSpacing,
                styles: 'width: ' + timelineWidth + 'px;',
                attrs: { cellspacing: '0.25px' }
            }) as HTMLTableElement;

            const colgroup: Element = this.parent.createElement('colgroup');
            const column: Element = this.parent.createElement('col', { styles: 'width:' + timelineWidth + 'px;' });
            colgroup.appendChild(column);
            footerTable.appendChild(colgroup);

            const tbody: HTMLElement = this.parent.createElement('tbody');
            const trElement: HTMLElement = this.parent.createElement('tr', { className: 'e-gantt-aggregate-row e-chart-row' });
            trElement.setAttribute('data-aggregate-row', 'true');
            trElement.style.height = rowHeight + 'px';

            const tdElement: HTMLElement = this.parent.createElement('td', { className: cls.chartRowCell + ' e-chart-row-border' });
            tdElement.style.height = rowHeight + 'px';

            const chartContentDiv: HTMLElement = this.parent.createElement('div', { className: cls.taskBarMainContainer });
            chartContentDiv.style.height = rowHeight + 'px';
            chartContentDiv.style.minHeight = rowHeight + 'px';
            tdElement.appendChild(chartContentDiv);
            trElement.appendChild(tdElement);
            tbody.appendChild(trElement);
            footerTable.appendChild(tbody);

            this.chartAggregateContainer.appendChild(footerTable);
        } else {
            footerTable.style.width = timelineWidth + 'px';
            const col: HTMLTableColElement | null = footerTable.querySelector('col');
            if (col) {
                col.style.width = timelineWidth + 'px';
            }
            const tr: HTMLTableRowElement | null = footerTable.querySelector('tr');
            const td: HTMLTableCellElement | null = footerTable.querySelector('td');
            const contentDiv: HTMLElement | null = footerTable.querySelector('div.' + cls.taskBarMainContainer) as HTMLElement;
            if (tr) {
                tr.style.height = rowHeight + 'px';
            }
            if (td) {
                td.style.height = rowHeight + 'px';
            }
            if (!isNullOrUndefined(contentDiv) && contentDiv) {
                contentDiv.style.height = rowHeight + 'px';
                contentDiv.style.minHeight = rowHeight + 'px';
            }
        }

        this.isChartAggregateFooterRendered = true;
    }

    /**
     * Update chart aggregate height
     *
     * @param {number} aggregateHeight - The aggregate height
     * @returns {void}
     * @private
     */
    public updateChartAggregateHeight(aggregateHeight: number): void {
        this.chartAggregateHeight = aggregateHeight;
        this.updateChartScrollHeight();
    }

    /**
     * Update chart scroll height
     *
     * @returns {void}
     * @private
     */
    private updateChartScrollHeight(): void {
        if (!this.parent.ganttChartModule.scrollObject || isNullOrUndefined(this.parent.ganttChartModule.chartTimelineContainer)) {
            return;
        }
        const chartScrollHeight: number = this.parent.ganttChartModule.chartTimelineContainer.offsetHeight + this.chartAggregateHeight;
        this.parent.ganttChartModule.scrollObject.setHeight('calc(100% - ' + chartScrollHeight + 'px)');
    }

    /**
     * Get module name
     *
     * @returns {string} - The module name.
     * @private
     */
    private getModuleName(): string {
        return 'aggregate';
    }

    /**
     * To destroy aggregate columns module.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        // Destroy Method
        if (this.chartAggregateContainer) {
            this.chartAggregateContainer.innerHTML = '';
            this.chartAggregateContainer = null;
        }
        this.isChartAggregateFooterRendered = false;
        this.chartAggregateHeight = 0;
    }
}
