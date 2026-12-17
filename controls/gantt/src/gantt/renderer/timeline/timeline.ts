import * as cls from '../../base/css-constants';
import { Gantt } from '../../base/gantt';
import { createElement } from '@syncfusion/ej2-base';
import { TimelineTemplate } from './timeline-template';

/**
 * Configures the `Timeline` of the gantt.
 *
 * This is one class split across ten files. The chain, bottom up, follows the
 * measured internal call graph so that every call points downward:
 *
 *   TimelineDateCalculation       state + date/DST arithmetic      (depth 0)
 *     TimelineCellWidth           pixel geometry of the timeline   (depth 0)
 *       TimelineTierFormat        tier formats and counts          (depth 0)
 *         TimelineVirtualScroll   virtual scroll, cell trimming    (depth 0)
 *           TimelineTimespan      timespan actions and events      (depth 0)
 *             TimelineIncrement   tier stepping                    (depth 1)
 *               TimelineZoom      zoom levels, cell counts         (depth 1)
 *                 TimelineHeader  header markup, edit updates      (depth 2)
 *                   TimelineTemplate  template construction        (depth 3)
 *                     Timeline        series entry points          (depth 4-5)
 *
 * Every method of every layer is inherited here, so all existing call sites,
 * `instanceof` checks and the published surface are unchanged.
 */
export class Timeline extends TimelineTemplate {
    constructor(ganttObj?: Gantt) {
        // TimelineMath declares no constructor of its own; this call is the
        // mechanical requirement of a derived class, not a behaviour change.
        super();
        this.parent = ganttObj;
        this.initProperties();
    }

    /**
     * To create timeline header template.
     *
     * @returns {void}
     * @private
     */
    public createTimelineSeries(): void {
        let tr: Element;
        let td: Element;
        let div: Element;
        let table: HTMLElement;
        let thead: Element;
        let virtualTableDiv: HTMLElement;
        let virtualTrackDiv: HTMLElement;
        const loopCount: number = this.isSingleTier ? 1 : 2;
        let tier: string = this.topTier === 'None' ? 'bottomTier' : 'topTier';
        this.topTierCollection = [];
        this.bottomTierCollection = [];
        const isFitToWidthExport: boolean = (
            !this.parent.pdfExportModule || (this.parent.pdfExportModule && !this.parent.pdfExportModule.isPdfExport) ||
            (this.parent.pdfExportModule && this.parent.pdfExportModule.isPdfExport &&
                this.parent.pdfExportModule.helper.exportProps &&
                this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings &&
                !this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings.isFitToWidth)
        );
        if (this.restrictRender === true) {
            this.wholeTimelineWidth = this.calculateWidthBetweenTwoDate(tier, this.parent.timelineModule.timelineStartDate,
                                                                        this.parent.timelineModule.timelineEndDate);
        }
        if (this.parent.enableTimelineVirtualization && (this.wholeTimelineWidth > this.parent.element.offsetWidth * 3)) {
            for (let count: number = 0; count < loopCount; count++) {
                table = createElement('table', { className: cls.timelineHeaderTableContainer, styles: 'display: block;' });
                table.setAttribute('role', 'none');
                thead = createElement('thead', { className: cls.timelineHeaderTableBody, styles: 'display:block; border-collapse:collapse' });
                const trTemplate: HTMLElement = this.createTimelineTemplate(tier);
                tr = createElement('tr');
                if (this.parent.enableHover) {
                    tr.classList.add('e-timeline-cell-hover');
                }
                Array.from(trTemplate.childNodes).forEach((child: HTMLElement) => {
                    tr.appendChild(child);
                });
                td = createElement('td');
                div = createElement('div', { styles: 'width: 20px' });
                virtualTableDiv = createElement('div', { className: cls.virtualTable });
                virtualTrackDiv = createElement('div', { className: cls.virtualTrack });
                td.appendChild(div);
                tr.appendChild(td);
                virtualTableDiv.appendChild(tr);
                thead.appendChild(virtualTableDiv);
                thead.appendChild(virtualTrackDiv);
                table.appendChild(thead);
                if (isFitToWidthExport) {
                    this.parent.ganttChartModule.chartTimelineContainer.appendChild(table);
                }
                tier = 'bottomTier';
                tr = null;
                this.restrictRender = false;
            }
            this.updateTimelineHeaderHeight();
            this.timelineVirtualizationStyles();
        }
        else {
            for (let count: number = 0; count < loopCount; count++) {
                table = createElement('table', { className: cls.timelineHeaderTableContainer, styles: 'display: block;' });
                table.setAttribute('role', 'none');
                thead = createElement('thead', { className: cls.timelineHeaderTableBody, styles: 'display:block; border-collapse:collapse' });
                const trTemplate: HTMLElement = this.createTimelineTemplate(tier);
                tr = createElement('tr');
                if (this.parent.enableHover) {
                    tr.classList.add('e-timeline-cell-hover');
                }
                Array.from(trTemplate.childNodes).forEach((child: HTMLElement) => {
                    tr.appendChild(child);
                });
                td = createElement('td');
                div = createElement('div', { styles: 'width: 20px' });
                td.appendChild(div);
                tr.appendChild(td);
                thead.appendChild(tr);
                table.appendChild(thead);
                if (isFitToWidthExport) {
                    this.parent.ganttChartModule.chartTimelineContainer.appendChild(table);
                }
                tier = 'bottomTier';
                tr = null;
            }
            this.updateTimelineHeaderHeight();
            this.wholeTimelineWidth = this.totalTimelineWidth;
        }
    }

    /**
     * To render timeline header series.
     *
     * @returns {void}
     * @private
     */
    public validateTimelineProp(): void {
        this.roundOffDays();
        this.processTimelineProperty();
        this.timelineWidthCalculation();
    }

    /**
     * Function used to refresh Gantt rows.
     *
     * @returns {void}
     * @private
     */
    public refreshTimelineByTimeSpan(): void {
        this.validateTimelineProp();
        if (!this.parent.pdfExportModule || (this.parent.pdfExportModule && !this.parent.pdfExportModule.isPdfExport) ||
            (this.parent.pdfExportModule && this.parent.pdfExportModule.isPdfExport &&
                this.parent.pdfExportModule.helper.exportProps &&
                !this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings.isFitToWidth)) {
            this.parent.ganttChartModule.chartTimelineContainer.innerHTML = '';
        }
        this.createTimelineSeries();
        this.syncTimelineHeaderHeight();
    }
}
