import { createElement, formatUnit } from '@syncfusion/ej2-base';
import * as cls from '../../base/css-constants';
import { ChartRowsLabel } from './chart-rows-label';

/**
 * Chart-table creation, module event wiring (`renderPanels`, `dataReady`,
 * `destroy`) and the touch listeners attached to every rendered row. Depth 5.
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export abstract class ChartRowsLifecycle extends ChartRowsLabel {
    /**
     * To initialize the public property.
     *
     * @returns {void}
     * @private
     */
    protected initPublicProp(): void {
        this.ganttChartTableBody = null;
    }

    protected addEventListener(): void {
        this.parent.on('renderPanels', this.createChartTable, this);
        this.parent.on('dataReady', this.initiateTemplates, this);
        this.parent.on('destroy', this.destroy, this);
    }

    /**
     * To render chart rows.
     *
     * @returns {void}
     * @private
     */
    private createChartTable(): void {
        this.taskTable = createElement('table', {
            className: cls.taskTable + ' ' + cls.zeroSpacing,
            id: 'GanttTaskTable' + this.parent.element.id, styles: 'position: absolute; width: ' +
            (this.parent.enableTimelineVirtualization
                ? this.parent.timelineModule.wholeTimelineWidth
                : this.parent.timelineModule.totalTimelineWidth) +
            'px;',
            attrs: { cellspacing: '0.25px' }
        });
        const colgroup: Element = createElement('colgroup');
        const column: Element = createElement('col', { styles: 'width:' + this.parent.timelineModule.totalTimelineWidth + 'px;' });
        colgroup.appendChild(column);
        this.taskTable.appendChild(colgroup);
        this.ganttChartTableBody = createElement('tbody', {
            id: this.parent.element.id + 'GanttTaskTableBody'
        });
        this.taskTable.appendChild(this.ganttChartTableBody);
        this.parent.ganttChartModule.chartBodyContent.appendChild(this.taskTable);
    }

    public initiateTemplates(): void {
        this.taskTable.style.width = formatUnit(this.parent.enableTimelineVirtualization ?
            this.parent.timelineModule.wholeTimelineWidth : this.parent.timelineModule.totalTimelineWidth);
        this.initChartHelperPrivateVariable();
        this.initializeChartTemplate();
    }

    /**
     * To trigger the touchmove.
     *
     * @param {TouchEvent} event .
     * @returns {void}
     * @private
     */
    protected handleTouchMove = (event: TouchEvent) => {
        this.parent.ganttChartModule['ganttChartMove'](event);
    };

    /**
     * To trigger the touchend.
     *
     * @param {TouchEvent} event .
     * @returns {void}
     * @private
     */
    protected handleTouchEnd = (event: TouchEvent) => {
        this.parent.ganttChartModule['documentMouseUp'](event);
    };

    private removeEventListener(): void {
        if (this.parent.isDestroyed) {
            return;
        }
        (this.ganttChartTableBody.childNodes).forEach((tr: Node) => {
            if (tr instanceof Element) {
                tr.removeEventListener('touchmove', this.handleTouchMove);
                tr.removeEventListener('touchend', this.handleTouchEnd);
            }
        });
        this.parent.off('renderPanels', this.createChartTable);
        this.parent.off('dataReady', this.initiateTemplates);
        this.parent.off('destroy', this.destroy);
    }

    private destroy(): void {
        this.removeEventListener();
    }
}
