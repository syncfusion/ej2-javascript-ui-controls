import { Gantt } from '../base/gantt';
import { Tooltip as TooltipComponent, TooltipEventArgs } from '@syncfusion/ej2-popups';
import { parentsUntil } from '../base/utils';
import * as cls from '../base/css-constants';
import { extend, isNullOrUndefined, getValue, EventHandler, closest, SanitizeHtmlHelper, initializeCSPTemplate, append } from '@syncfusion/ej2-base';
import { ITaskData, IGanttData, ITaskSegment, BeforeTooltipRenderEventArgs, PredecessorTooltip, IPredecessor } from '../base/interface';
import { EventMarkerModel, TaskFieldsModel } from '../models/models';
import { Deferred } from '@syncfusion/ej2-data';

/**
 * File for handling tooltip in Gantt.
 */
export class Tooltip {
    public parent: Gantt;
    public toolTipObj: TooltipComponent;
    private predecessorTooltipData: PredecessorTooltip;
    private currentTarget: HTMLElement;
    private tooltipMouseEvent: PointerEvent;
    constructor(gantt: Gantt) {
        this.parent = gantt;
        this.createTooltip();
        this.parent.on('destroy', this.destroy, this);
    }

    /**
     * To create tooltip.
     *
     * @returns {void} .
     * @private
     */
    public createTooltip(): void {
        this.toolTipObj = new TooltipComponent();
        this.toolTipObj.target = '.e-header-cell-label, .e-gantt-child-taskbar,' +
            '.e-gantt-parent-taskbar, .e-gantt-milestone, .e-gantt-unscheduled-taskbar' +
            '.e-event-markers, .e-baseline-bar, .e-event-markers,' +
            '.e-connector-line-container, .e-indicator-span, .e-notes-info, .e-gantt-manualparent-milestone,' +
            '.e-taskbar-left-resizer, .e-taskbar-right-resizer, .e-baseline-gantt-milestone-container, .e-gantt-manualparenttaskbar,' +
            '.e-gantt-split-gap, .e-gantt-child-rollup-wrap-taskbar-inner-div, .e-gantt-rollup-wrap-milestone, .e-gantt-scurve-svg-point';
        this.toolTipObj.position = 'BottomCenter';
        this.toolTipObj.openDelay = 700;
        this.toolTipObj.enableRtl = this.parent.enableRtl;
        this.toolTipObj.enableHtmlSanitizer = this.parent.enableHtmlSanitizer;
        this.toolTipObj.cssClass = cls.ganttTooltip;
        this.toolTipObj.animation = { open: { effect: 'None', delay: 0 }, close: { effect: 'None', delay: 0 } };
        this.toolTipObj.afterOpen = this.updateTooltipPosition.bind(this);
        this.toolTipObj.showTipPointer = false;
        this.toolTipObj.beforeRender = this.tooltipBeforeRender.bind(this);
        this.toolTipObj.afterClose = this.tooltipCloseHandler.bind(this);
        this.toolTipObj.isStringTemplate = true;
        this.toolTipObj.appendTo(this.parent.element);
    }

    /**
     * Collects the source child records of every rollup element that visually
     * intersects the hovered rollup, in currentViewData order.
     * Used to build the combined tooltip required when rollups overlap.
     *
     * @param {Element} target The hovered rollup element
     * @returns {IGanttData[]} The intersecting child records
     * @private
     */
    private getIntersectingRollupRecords(target: Element): IGanttData[] {
        const records: IGanttData[] = [];
        const container: Element = target.closest('.' + cls.rollupWrapContainer);
        if (isNullOrUndefined(container)) {
            return records;
        }
        const hovered: ClientRect = target.getBoundingClientRect();
        const rollupElements: Element[] = [].slice.call(
            container.querySelectorAll('[data-rollup-index]'));
        for (let i: number = 0; i < rollupElements.length; i++) {
            const rollupElement: Element = rollupElements[i as number];
            const bounds: ClientRect = rollupElement.getBoundingClientRect();
            const intersects: boolean = bounds.left <= hovered.right && bounds.right >= hovered.left;
            if (!intersects) {
                continue;
            }
            const record: IGanttData = this.parent.ganttChartModule.getRecordByTaskBar(rollupElement);
            if (!isNullOrUndefined(record) && records.indexOf(record) === -1) {
                records.push(record);
            }
        }
        return records;
    }

    private tooltipBeforeRender(args: TooltipEventArgs): void | Deferred {
        const parent: Gantt = this.parent;
        if (parent.isOnEdit) {
            args.cancel = true;
            return;
        } else {
            void args;
        }
        let element: Element;
        const row: Element = closest(args.target, 'div.' + cls.taskBarMainContainer);
        if (!isNullOrUndefined(row)) {
            element = args.target;
        } else {
            element = parentsUntil(args.target as Element, cls.chartRowCell);
            if (args.target.classList.contains(cls.baselineBar) || args.target.classList.contains(cls.baselineMilestoneContainer)) {
                element = element.querySelector('.e-taskbar-main-container');
            }
        }
        let data: IGanttData;
        const argsData: BeforeTooltipRenderEventArgs = {
            data: {},
            args: args,
            cancel: false,
            content: ''
        };

        if (args.target.classList.contains('e-header-cell-label')) {
            if (parent.timelineSettings.showTooltip) {
                const tierValue: string = args.target.getAttribute('data-tier');
                const title: string = args.target.title;
                const innerContent: string = !isNullOrUndefined(parent.timelineTemplate) ? args.target.getAttribute('value') :
                    args.target.textContent;
                const templateContext: Object = {
                    date: title,
                    value: innerContent,
                    tier: tierValue
                };
                const timelineTemplateNode: NodeList = parent.tooltipSettings.timeline ? parent.tooltipModule.templateCompiler(
                    parent.tooltipSettings.timeline, parent, extend({}, templateContext), 'TooltipTaskbarTemplate') : null;
                const tooltipTemplate: Element = document.createElement('div');
                if (timelineTemplateNode) {
                    append(timelineTemplateNode, tooltipTemplate);
                    argsData.content =  this.toolTipObj.content = tooltipTemplate as HTMLElement;
                } else {
                    argsData.content = this.toolTipObj.content = parent.tooltipModule.getTooltipContent('timeline', data, parent, args) as string | HTMLElement;
                }
            } else {
                args.cancel = true;
            }
        } else {
            if (parent.tooltipSettings.showTooltip) {
                if (element) {
                    argsData.data = parent.ganttChartModule.getRecordByTaskBar(element);
                    data = argsData.data;
                } else {
                    void element;
                }
                // Enrich argsData.data with the hovered segment for split-task taskbars
                if (parent.tooltipSettings.showSegmentTooltip && data && !isNullOrUndefined(data.ganttProperties.segments) &&
                    data.ganttProperties.segments.length > 0) {
                    const segmentEl: Element = args.target.hasAttribute('data-segment-index')
                        ? args.target : args.target.closest('[data-segment-index]');
                    if (!isNullOrUndefined(segmentEl)) {
                        const segIdx: number = parseInt(segmentEl.getAttribute('data-segment-index'), 10);
                        if (!isNaN(segIdx) && !isNullOrUndefined(data.ganttProperties.segments[segIdx as number])) {
                            argsData.segmentIndex = segIdx;
                        }
                    }
                }
                let isCombinedRollupTooltip: boolean = false;
                // Rollup elements: resolve the source child task(s). When two or more
                // rollups of the same parent intersect visually, the combined tooltip
                // surfaces every intersecting child, in currentViewData order.
                // The content is set here and the shared beforeTooltipRender flow
                // below still runs so cancel handling stays consistent.
                if (args.target.hasAttribute('data-rollup-index')) {
                    const rollupRecords: IGanttData[] = this.getIntersectingRollupRecords(args.target as Element);
                    if (rollupRecords.length > 1) {
                        isCombinedRollupTooltip = true;
                        argsData.data = rollupRecords[0];
                        const combinedContent: HTMLElement = document.createElement('div');
                        for (let r: number = 0; r < rollupRecords.length; r++) {
                            const rollupContent: string | HTMLElement | Function = parent.tooltipModule.getTooltipContent(
                                'taskbar', rollupRecords[r as number], parent, args) as string | HTMLElement | Function;
                            const block: HTMLElement = document.createElement('div');
                            if (typeof rollupContent === 'function') {
                                block.innerHTML = (rollupContent as Function)();
                            } else if (rollupContent instanceof HTMLElement) {
                                block.appendChild(rollupContent);
                            } else {
                                block.innerHTML = rollupContent as string;
                            }
                            combinedContent.appendChild(block);
                        }
                        argsData.content = this.toolTipObj.content = combinedContent;
                    }
                }
                if (!isCombinedRollupTooltip && (args.target.classList.contains('e-gantt-child-taskbar') ||
                    args.target.classList.contains('e-gantt-parent-taskbar') ||
                    args.target.classList.contains('e-gantt-milestone') ||
                    args.target.classList.contains('e-gantt-unscheduled-taskbar') ||
                    args.target.classList.contains('e-taskbar-left-resizer') ||
                    args.target.classList.contains('e-taskbar-right-resizer') ||
                    args.target.classList.contains('e-gantt-split-gap') ||
                    args.target.classList.contains('e-gantt-child-rollup-wrap-taskbar-inner-div') ||
                    args.target.classList.contains('e-gantt-rollup-wrap-milestone') ||
                    (args.target.classList.contains('e-gantt-manualparenttaskbar') && parent.tooltipSettings.taskbar))) {
                    let taskbarTemplateNode: NodeList;
                    if (parent.tooltipSettings.taskbar) {
                        taskbarTemplateNode = parent.tooltipModule.templateCompiler(
                            parent.tooltipSettings.taskbar, parent, argsData.data, 'TooltipTaskbarTemplate',
                            argsData.segmentIndex);
                    } else {
                        void parent.tooltipSettings.taskbar;
                    }
                    const tooltipTemplate: Element = document.createElement('div');
                    if (taskbarTemplateNode) {
                        append(taskbarTemplateNode, tooltipTemplate);
                    } else {
                        void taskbarTemplateNode;
                    }
                    argsData.content = this.toolTipObj.content = taskbarTemplateNode ? (tooltipTemplate as HTMLElement) : data ?
                        parent.tooltipModule.getTooltipContent(
                            (data.ganttProperties.isMilestone ? 'milestone' : 'taskbar'), data, parent, args) as string | HTMLElement : '';
                } else if (args.target.classList.contains('e-baseline-bar') ||
                           args.target.classList.contains('e-baseline-gantt-milestone-container')) {
                    let baseLineTemplateNode: NodeList;
                    if ((parent.tooltipSettings.baseline)) {
                        baseLineTemplateNode = parent.tooltipModule.templateCompiler(
                            parent.tooltipSettings.baseline, parent, data, 'TooltipBaselineTemplate');
                    } else {
                        void parent.tooltipSettings.baseline;
                    }
                    const baselineTemplate: Element = document.createElement('div');
                    if (baseLineTemplateNode) {
                        append(baseLineTemplateNode, baselineTemplate);
                    } else {
                        void baseLineTemplateNode;
                    }
                    argsData.content = this.toolTipObj.content = baseLineTemplateNode ? (baselineTemplate as HTMLElement) : data ?
                        parent.tooltipModule.getTooltipContent(
                            (args.target.classList.contains('e-baseline-gantt-milestone-container') ? 'milestone' : 'baseline'), data, parent, args) as string | HTMLElement : '';
                } else if (args.target.classList.contains(cls.scurvePoint)) {
                    if (parent.sCurveModule) {
                        const pointData: Object = parent.sCurveModule.getTooltipData(args.target);
                        argsData.data = pointData;
                        const pointTemplate: NodeList = parent.tooltipSettings.sCurve ? parent.tooltipModule.templateCompiler(
                            parent.tooltipSettings.sCurve, parent, extend({}, pointData), 'TooltipSCurveTemplate') : null;
                        const pointTooltip: Element = document.createElement('div');
                        if (pointTemplate) {
                            append(pointTemplate, pointTooltip);
                        }
                        argsData.content = this.toolTipObj.content = pointTemplate ? (pointTooltip as HTMLElement) :
                            parent.sCurveModule.getDefaultTooltipContent(args.target);
                    }
                } else if (args.target.classList.contains('e-event-markers')) {
                    argsData.content = this.toolTipObj.content = parent.tooltipModule.getTooltipContent('marker', data, parent, args) as string | HTMLElement;
                } else if (args.target.classList.contains('e-connector-line-container')) {
                    let dependencyLineTemplateNode: NodeList;
                    parent.tooltipModule.predecessorTooltipData = parent.tooltipModule.getPredecessorTooltipData(args);
                    argsData.data = this.predecessorTooltipData;
                    if ((parent.tooltipSettings.connectorLine)) {
                        dependencyLineTemplateNode = parent.tooltipModule.templateCompiler(
                            parent.tooltipSettings.connectorLine, parent, parent.tooltipModule.predecessorTooltipData,
                            'TooltipConnectorLineTemplate');
                    } else {
                        void parent.tooltipSettings.connectorLine;
                    }
                    argsData.content = this.toolTipObj.content = dependencyLineTemplateNode ?
                        (dependencyLineTemplateNode[0] as HTMLElement) :
                        parent.tooltipModule.getTooltipContent('connectorLine', data, parent, args) as string | HTMLElement;
                } else if (args.target.classList.contains('e-indicator-span')) {
                    argsData.content = this.toolTipObj.content =
                        parent.tooltipModule.getTooltipContent('indicator', data, parent, args) as string | HTMLElement;
                    if (isNullOrUndefined(argsData.content)) {
                        args.cancel = true;
                    } else {
                        void argsData.content;
                    }
                } else if (args.target.classList.contains('e-notes-info')) {
                    const ganttData: IGanttData = this.parent.ganttChartModule.getRecordByTarget(args.event as PointerEvent);
                    const notes: string = ganttData.ganttProperties.notes || '';
                    const parsedNotes: Document = new DOMParser().parseFromString(notes, 'text/html');
                    const text: string = (parsedNotes.body.textContent || '')
                        .replace(/\u00a0/g, ' ')
                        .trim();
                    argsData.content = this.toolTipObj.content = text;
                    if (!text) {
                        args.cancel = true;
                    } else {
                        void argsData.content;
                    }
                } else if (args.target.classList.contains('e-gantt-manualparenttaskbar')) {
                    argsData.content = this.toolTipObj.content = parent.tooltipModule.getTooltipContent(
                        'manualtaskbar', data, parent, args) as string | HTMLElement;
                    if (isNullOrUndefined(argsData.content)) {
                        args.cancel = true;
                    } else {
                        void argsData.content;
                    }
                } else if (args.target.classList.contains('e-gantt-manualparent-milestone')) {
                    let milestoneTemplate: NodeList;
                    if (parent.tooltipSettings.taskbar) {
                        milestoneTemplate = parent.tooltipModule.templateCompiler(
                            parent.tooltipSettings.taskbar, parent, data, 'TooltipTaskbarTemplate');
                    } else {
                        void parent.tooltipSettings.taskbar;
                    }
                    const tooltipTemplate: Element = document.createElement('div');
                    if (milestoneTemplate) {
                        append(milestoneTemplate, tooltipTemplate);
                    } else {
                        void milestoneTemplate;
                    }
                    argsData.content = this.toolTipObj.content = milestoneTemplate ? (tooltipTemplate as HTMLElement) : data ?
                        parent.tooltipModule.getTooltipContent(
                            'manualmilestone', data, parent, args) as string | HTMLElement : '';
                    if (isNullOrUndefined(argsData.content)) {
                        args.cancel = true;
                    } else {
                        void argsData.content;
                    }
                } else {
                    void args;
                }
            } else {
                args.cancel = true;
            }
        }
        if (args.cancel === false) {
            const callBackPromise: Deferred = new Deferred();
            parent.trigger('beforeTooltipRender', argsData, (argData: BeforeTooltipRenderEventArgs) => {
                callBackPromise.resolve(argData);
                if (argData.cancel) {
                    args.cancel = true;
                } else {
                    void argData;
                }
            });
            this.toolTipObj.content = argsData.content as string;
            if (!this.parent.isAdaptive && args.event.type === 'mouseover') {
                this.currentTarget = args.target;
                EventHandler.add(this.currentTarget, 'mousemove', this.mouseMoveHandler.bind(this));
            } else {
                void args.event;
            }
            this.parent.renderTemplates();
            return callBackPromise;
        } else {
            void args.cancel;
        }
    }

    // eslint-disable-next-line
    private tooltipCloseHandler(args: TooltipEventArgs): void {
        this.tooltipMouseEvent = null;
        if (!this.parent.isAdaptive && !isNullOrUndefined(this.currentTarget)) {
            EventHandler.remove(this.currentTarget, 'mousemove', this.mouseMoveHandler);
        }
        else {
            void this.currentTarget;
        }
        this.currentTarget = null;
    }

    private mouseMoveHandler(e: PointerEvent): void {
        this.tooltipMouseEvent = e;
    }
    /**
     * Method to update tooltip position
     *
     * @param {TooltipEventArgs} args .
     * @returns {void} .
     */
    private updateTooltipPosition(args: TooltipEventArgs): void {
        args.element.style.visibility = 'visible';
        const parentWithZoomStyle: HTMLElement = this.parent.element.closest('[style*="zoom"]') as HTMLElement;
        if (isNullOrUndefined(parentWithZoomStyle)) {
            if (isNullOrUndefined(this.tooltipMouseEvent) || args.target.classList.contains('e-notes-info')) {
                return;
            }
            else {
                void this.tooltipMouseEvent;
            }
            const postion: { x: number, y: number } = this.getPointorPosition(this.tooltipMouseEvent);
            const containerPosition: { top: number, left: number, width?: number, height?: number } =
                this.parent.getOffsetRect(this.parent.chartPane);
            const topEnd: number = containerPosition.top + this.parent.chartPane.offsetHeight;
            const leftEnd: number = containerPosition.left + this.parent.chartPane.offsetWidth;
            let tooltipPositionX: number = postion.x;
            let tooltipPositionY: number = postion.y;
            if (leftEnd < (tooltipPositionX + args.element.offsetWidth + 10)) {
                while (leftEnd < (tooltipPositionX + args.element.offsetWidth + 10)) {
                    tooltipPositionX = leftEnd - args.element.offsetWidth - 10;
                    args.element.style.left = tooltipPositionX + 'px';
                }
            } else {
                tooltipPositionX = tooltipPositionX + 10;
                args.element.style.left = tooltipPositionX + 'px';
            }
            if ((args.event as any).clientY > args.element.offsetHeight) {
                if (window.innerHeight < args.element.offsetHeight + tooltipPositionY) {
                    tooltipPositionY = tooltipPositionY - args.element.offsetHeight - 10;
                } else {
                    void tooltipPositionY;
                }
                if ((topEnd < (tooltipPositionY + args.element.offsetHeight + 20))) {
                    tooltipPositionY = tooltipPositionY - args.element.offsetHeight - 10;
                }
                else {
                    tooltipPositionY = tooltipPositionY + 10;
                }
            }
            else {
                tooltipPositionY = tooltipPositionY + 10;
            }
            args.element.style.top = tooltipPositionY + 'px';
        } else {
            void parentWithZoomStyle;
        }

    }
    /**
     * Method to get mouse pointor position
     *
     * @param {Event} e .
     * @returns {number} .
     */
    private getPointorPosition(e: Event): { x: number, y: number } {
        let posX: number;
        let posY: number;
        if (!isNullOrUndefined(getValue('pageX', e)) || !isNullOrUndefined(getValue('pageY', e))) {
            posX = getValue('pageX', e);
            posY = getValue('pageY', e);
        } else if (!isNullOrUndefined(getValue('clientX', e)) || !isNullOrUndefined(getValue('clientY', e))) {
            posX = getValue('clientX', e) + document.body.scrollLeft + document.documentElement.scrollLeft;
            posY = getValue('clientY', e) + document.body.scrollTop + document.documentElement.scrollTop;
        } else {
            void e;
        }
        return { x: posX, y: posY };
    }

    /**
     *  Getting tooltip content for different elements
     *
     * @param {string} elementType .
     * @param {IGanttData} ganttData .
     * @param {Gantt} parent .
     * @param {TooltipEventArgs} args .
     * @returns {string | Function} .
     */
    private getTooltipContent(elementType: string, ganttData: IGanttData, parent: Gantt, args: TooltipEventArgs): string | Function {
        let content: string | Function;
        let data: ITaskData;
        let taskName: string;
        if (ganttData) {
            data = ganttData.ganttProperties as ITaskData;
            let taskNameValue: string = data.taskName;
            if (this.parent.enableHtmlSanitizer && typeof (taskNameValue) === 'string') {
                taskNameValue = SanitizeHtmlHelper.sanitize(taskNameValue);
            } else {
                void taskNameValue;
            }
            taskName = !isNullOrUndefined(taskNameValue) ? '<tr class = "e-gantt-tooltip-rowcell"><td colspan="3">' +
            (this.parent.disableHtmlEncode ? taskNameValue.replace(/</g, '&lt;').replace(/>/g, '&gt;') : taskNameValue) + '</td></tr>' : '';

        } else {
            void ganttData;
        }
        switch (elementType) {
        case 'milestone':
        {
            let milestoneStartDate: Date;
            let milestoneBaselineIndex: string = '';
            if (this.parent.renderedMultiBaseline) {
                for (let slot: number = 1; slot <= 5; slot++) {
                    if (args.target.classList.contains('baseline-' + slot)) {
                        milestoneBaselineIndex = slot.toString();
                        break;
                    }
                }
            }
            if (args.target.className.includes('e-baseline-gantt-milestone-container') &&
                !isNullOrUndefined(data['baselineStartDate' + milestoneBaselineIndex])) {
                milestoneStartDate = data['baselineStartDate' + milestoneBaselineIndex] as Date;
            } else if (!isNullOrUndefined((data as ITaskData).startDate)) {
                milestoneStartDate = (data as ITaskData).startDate as Date;
            }
            let sDateValue: string = this.parent.getFormatedDate(milestoneStartDate, this.parent.getDateFormat());
            if (this.parent.enableHtmlSanitizer && typeof (sDateValue) === 'string') {
                sDateValue = SanitizeHtmlHelper.sanitize(sDateValue);
            } else {
                void sDateValue;
            }
            const sDate: string = !isNullOrUndefined(milestoneStartDate) ? '<tr><td class = "e-gantt-tooltip-label"> Date</td><td>:</td>' +
                '<td class = "e-gantt-tooltip-value">' +
                sDateValue + '</td></tr>' : '';
            const contentTemp: Function = function (): string {
                return '<table class = "e-gantt-tooltiptable"><tbody>' +
                        taskName + sDate + '</tbody></table>';
            };
            content = initializeCSPTemplate(contentTemp);
            break;
        }
        case 'taskbar':
        {
            const scheduledTask: boolean = !ganttData.hasChildRecords || data.isAutoSchedule ? true : false;
            // Detect the hovered segment (split tasks only)
            const segmentEl: Element = this.parent.tooltipSettings.showSegmentTooltip && args && args.target
                ? (args.target.hasAttribute('data-segment-index')
                    ? args.target : args.target.closest('[data-segment-index]'))
                : null;
            const segmentIdx: number = !isNullOrUndefined(segmentEl)
                ? parseInt(segmentEl.getAttribute('data-segment-index'), 10) : NaN;
            const hoveredSegment: ITaskSegment = !isNaN(segmentIdx) && !isNullOrUndefined(data.segments)
                && !isNullOrUndefined(data.segments[segmentIdx as number])
                ? data.segments[segmentIdx as number] : null;
            let startDateValue: string = this.parent.getFormatedDate(
                hoveredSegment ? hoveredSegment.startDate
                    : (scheduledTask ? data.startDate : data.autoStartDate), this.parent.getDateFormat());
            let endDateValue: string = this.parent.getFormatedDate(
                hoveredSegment ? hoveredSegment.endDate
                    : (scheduledTask ? data.endDate : data.autoEndDate), this.parent.getDateFormat());
            let durationValue: string = this.parent.getDurationString(
                hoveredSegment ? hoveredSegment.duration
                    : (scheduledTask ? data.duration : data.autoDuration), data.durationUnit);
            // Compute progress value to display in the tooltip:
            // - Hovering a segment: derive per-segment progress from progressWidth/width ratio.
            //   progressWidth === -1 means unstarted (0%). progressWidth >= width means 100%.
            // - Hovering the split-line gap or a non-split taskbar: use the overall task progress.
            let progressValue: number | string;
            if (!isNullOrUndefined(hoveredSegment)) {
                const pw: number = hoveredSegment.progressWidth;
                const sw: number = hoveredSegment.width;
                if (isNullOrUndefined(pw) || pw <= 0 || isNullOrUndefined(sw) || sw <= 0) {
                    progressValue = 0;
                } else if (pw >= sw) {
                    progressValue = 100;
                } else {
                    progressValue = Math.round((pw / sw) * 100);
                }
            } else {
                progressValue = data.progress;
            }
            if (this.parent.enableHtmlSanitizer) {
                startDateValue = typeof (startDateValue) === 'string' ? SanitizeHtmlHelper.sanitize(startDateValue) : startDateValue ;
                endDateValue = typeof (endDateValue) === 'string' ? SanitizeHtmlHelper.sanitize(endDateValue) : endDateValue;
                durationValue =  SanitizeHtmlHelper.sanitize(durationValue);
            } else {
                void startDateValue;
            }
            const effectiveStartDate: Date = hoveredSegment ? hoveredSegment.startDate
                : (scheduledTask ? data.startDate : data.autoStartDate);
            const effectiveEndDate: Date = hoveredSegment ? hoveredSegment.endDate
                : (scheduledTask ? data.endDate : data.autoEndDate);
            const startDate: string = effectiveStartDate ? '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant(scheduledTask ? 'startDate' : 'subTasksStartDate') +
                    '</td><td class=' + cls.templatePadding + '>:</td>' + '<td class = "e-gantt-tooltip-value"> ' + startDateValue + '</td></tr>' : '';
            const endDate: string = effectiveEndDate ? '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant(scheduledTask ? 'endDate' : 'subTasksEndDate') +
                    '</td><td class=' + cls.templatePadding + '>:</td>' + '<td class = "e-gantt-tooltip-value">' + endDateValue + '</td></tr>' : '';
            const duration: string = !isNullOrUndefined(hoveredSegment ? hoveredSegment.duration : data.duration)
                ? '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant('duration') + '</td><td class=' + cls.templatePadding + '>:</td>' +
                    '<td class = "e-gantt-tooltip-value"> ' + durationValue +
                    '</td></tr>' : '';
            const progress: string = '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant('progress') + '</td><td class=' + cls.templatePadding + '>:</td><td>' + progressValue +
                    '</td></tr>';
            const contentTemp: Function = function (): string {
                return '<table class = "e-gantt-tooltiptable"><tbody>' +
                    taskName + startDate + endDate + duration + progress + '</tbody></table>';
            };
            content = initializeCSPTemplate(contentTemp);
            break;
        }
        case 'baseline':
        {
            let baselineStartDateValue: string;
            let baselineEndDateValue: string;
            let durationValue: string;

            const tasks: TaskFieldsModel = this.parent.taskFields;
            const dateFormat: string = this.parent.getDateFormat();

            let baselineIndex: string = '';

            if (this.parent.renderedMultiBaseline) {
                baselineIndex =
                    args.target.classList.contains('baseline-1') ? '1' :
                        args.target.classList.contains('baseline-2') ? '2' :
                            args.target.classList.contains('baseline-3') ? '3' :
                                args.target.classList.contains('baseline-4') ? '4' :
                                    args.target.classList.contains('baseline-5') ? '5' : '';
            }

            const baselineStartDateProp: string = `baselineStartDate${baselineIndex}`;
            const baselineEndDateProp: string = `baselineEndDate${baselineIndex}`;
            const baselineDurationProp: string = `baselineDuration${baselineIndex}`;

            const baselineStartDateField: string = tasks[baselineStartDateProp as string];
            const baselineEndDateField: string = tasks[baselineEndDateProp as string];
            const baselineDurationField: string = tasks[baselineDurationProp as string];

            baselineStartDateValue = this.parent.getFormatedDate(
                data[baselineStartDateProp as string],
                dateFormat
            );

            baselineEndDateValue = this.parent.getFormatedDate(
                data[baselineEndDateProp as string],
                dateFormat
            );

            durationValue = this.parent.getDurationString(
                data[baselineDurationProp as string],
                data.durationUnit
            );

            if (this.parent.enableHtmlSanitizer) {
                baselineStartDateValue = SanitizeHtmlHelper.sanitize(baselineStartDateValue);
                baselineEndDateValue = SanitizeHtmlHelper.sanitize(baselineEndDateValue);
                durationValue = SanitizeHtmlHelper.sanitize(durationValue);
            }
            const contentTemp: Function = function (): string {
                const getRow: (field: string, value: string) => string =
                    (field: string, value: string): string =>
                        field
                            ? '<tr><td class = "e-gantt-tooltip-label">' +
                            this.parent.localeObj.getConstant(field) +
                            '</td><td class=' + cls.templatePadding +
                            '>:</td><td class = "e-gantt-tooltip-value"> ' +
                            value +
                            '</td></tr>'
                            : '';

                const baselineStartDates: string =
                    data[baselineStartDateProp as string] && !isNullOrUndefined(baselineStartDateField)
                        ? getRow.call(this, baselineStartDateProp, baselineStartDateValue)
                        : '';

                const baselineEndDates: string =
                    data[baselineEndDateProp as string] && !isNullOrUndefined(baselineEndDateField)
                        ? getRow.call(this, baselineEndDateProp, baselineEndDateValue)
                        : '';

                const duration: string =
                    !isNullOrUndefined(data[baselineDurationProp as string]) && !isNullOrUndefined(baselineDurationField)
                        ? getRow.call(this, baselineDurationProp, durationValue)
                        : '';

                return '<table class = "e-gantt-tooltiptable"><tbody>' +
                    taskName +
                    baselineStartDates +
                    baselineEndDates +
                    duration +
                    '</tbody></table>';
            };
            content = initializeCSPTemplate(contentTemp, this);
            break;
        }
        case 'marker':
        {
            const markerTooltipElement: EventMarkerModel = parent.tooltipModule.getMarkerTooltipData(args);
            let markerTooltipElementValue: string = this.parent.getFormatedDate(
                this.parent.dateValidationModule.getDateFromFormat(markerTooltipElement.day), this.parent.getDateFormat());
            let markerLabel: string = markerTooltipElement.label ? markerTooltipElement.label : '';
            if (this.parent.enableHtmlSanitizer) {
                markerLabel = SanitizeHtmlHelper.sanitize(markerLabel);
                markerTooltipElementValue = SanitizeHtmlHelper.sanitize(markerTooltipElementValue);
            } else {
                void markerLabel;
            }
            const contentTemp: Function = function (): string {
                return '<table class = "e-gantt-tooltiptable"><tbody><tr><td>' +
                markerTooltipElementValue + '</td></tr><tr><td>' + (this.parent.disableHtmlEncode ? markerLabel.replace(/</g, '&lt;').replace(/>/g, '&gt;') : markerLabel) + '</td></tr></tbody></table>';
            };
            content = initializeCSPTemplate(contentTemp, this);
            break;
        }
        case 'connectorLine':
        {
            let fromNameValue: string = parent.tooltipModule.predecessorTooltipData.fromName;
            let fromIdValue: string = parent.tooltipModule.predecessorTooltipData.fromId;
            let toNameValue: string = parent.tooltipModule.predecessorTooltipData.toName;
            let toIdValue: string = parent.tooltipModule.predecessorTooltipData.toId;
            let linkTextValue: string = parent.tooltipModule.predecessorTooltipData.linkText;
            let offsetStringValue: string = parent.tooltipModule.predecessorTooltipData.offsetString;
            if (this.parent.enableHtmlSanitizer) {
                fromNameValue = SanitizeHtmlHelper.sanitize(fromNameValue);
                fromIdValue = SanitizeHtmlHelper.sanitize(fromIdValue);
                toNameValue = SanitizeHtmlHelper.sanitize(toNameValue);
                toIdValue =  SanitizeHtmlHelper.sanitize(toIdValue);
                linkTextValue = SanitizeHtmlHelper.sanitize(linkTextValue);
                offsetStringValue = SanitizeHtmlHelper.sanitize(offsetStringValue);
            } else {
                void fromNameValue;
            }
            const contentTemp: Function = function (): string {
                return '<table class = "e-gantt-tooltiptable"><tbody><tr><td class = "e-gantt-tooltip-label">' +
                this.parent.localeObj.getConstant('from') + '</td><td>:</td>' +
                '<td class = "e-gantt-tooltip-value">' + (this.parent.disableHtmlEncode ?  fromNameValue.replace(/</g, '&lt;').replace(/>/g, '&gt;') : fromNameValue) + ' (' +
                (this.parent.disableHtmlEncode ?  (typeof (fromIdValue) === 'string' ? fromIdValue.replace(/</g, '&lt;').replace(/>/g, '&gt;') : fromIdValue) : fromIdValue) + ')' + '</td></tr><tr><td class = "e-gantt-tooltip-label">' +
                this.parent.localeObj.getConstant('to') + '</td><td>:</td>' + '<td class = "e-gantt-tooltip-value">' +
                (this.parent.disableHtmlEncode ?  toNameValue.replace(/</g, '&lt;').replace(/>/g, '&gt;') : toNameValue) + ' (' + toIdValue + ')' + '</td></tr><tr><td class = "e-gantt-tooltip-label">' + this.parent.localeObj.getConstant('taskLink') +
                '</td><td>:</td><td class = "e-gantt-tooltip-value"> ' + linkTextValue +
                '</td></tr><tr><td class = "e-gantt-tooltip-label">' + this.parent.localeObj.getConstant('lag') +
                '</td><td>:</td><td class = "e-gantt-tooltip-value">' +
                offsetStringValue + '</td></tr></tbody></table>';
            };
            content = initializeCSPTemplate(contentTemp, this);
            break;
        }
        case 'indicator':
            if (args.target.title.length) {
                let titleValue: string = args.target.title;
                if (this.parent.enableHtmlSanitizer && typeof (titleValue) === 'string') {
                    titleValue = SanitizeHtmlHelper.sanitize(titleValue);
                } else {
                    void titleValue;
                }
                const contentTemp: Function = function (): string {
                    return '<table class = "e-gantt-tooltiptable"><tbody><tr>' + titleValue + '</tr></tbody></table>';
                };
                content = initializeCSPTemplate(contentTemp);
            } else {
                void args.target;
            }
            break;
        case 'timeline':
        {
            let timlineTitleValue: string = args.target.title;
            if (this.parent.enableHtmlSanitizer && typeof (timlineTitleValue) === 'string') {
                timlineTitleValue = SanitizeHtmlHelper.sanitize(timlineTitleValue);
            } else {
                void timlineTitleValue;
            }
            const contentTemp: Function = function (): string {
                return '<table class = "e-gantt-tooltiptable"><tbody><tr>' + timlineTitleValue + '</tr></tbody></table>';
            };
            content = initializeCSPTemplate(contentTemp);
            break;
        }
        case 'manualtaskbar':
        {
            let autoStartDateValue: string = this.parent.getFormatedDate(data.autoStartDate, this.parent.getDateFormat());
            let autoEndDateValue: string = this.parent.getFormatedDate(data.autoEndDate, this.parent.getDateFormat());
            let durationUnitValue: string = this.parent.getDurationString(data.duration, data.durationUnit);
            let manualStartDateValue: string = this.parent.getFormatedDate(data.startDate, this.parent.getDateFormat());
            let manualEndDateValue: string = this.parent.getFormatedDate(data.endDate, this.parent.getDateFormat());
            if (this.parent.enableHtmlSanitizer) {
                autoStartDateValue = SanitizeHtmlHelper.sanitize(autoStartDateValue);
                autoEndDateValue =  SanitizeHtmlHelper.sanitize(autoEndDateValue);
                durationUnitValue =  SanitizeHtmlHelper.sanitize(durationUnitValue);
                manualStartDateValue =  SanitizeHtmlHelper.sanitize(manualStartDateValue);
                manualEndDateValue = SanitizeHtmlHelper.sanitize(manualEndDateValue);
            } else {
                void autoStartDateValue;
            }
            const autoStartDate: string = '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant('subTasksStartDate') + '</td><td>:</td>' + '<td class = "e-gantt-tooltip-value"> ' +
                    autoStartDateValue + '</td></tr>';
            const autoEndDate: string = '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant('subTasksEndDate') + '</td><td>:</td>' + '<td class = "e-gantt-tooltip-value">' +
                    autoEndDateValue + '</td></tr>';
            const durationValue: string = '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant('duration') + '</td><td>:</td>' +
                    '<td class = "e-gantt-tooltip-value"> ' + durationUnitValue +
                    '</td></tr>';
            const manualStartDate: string = '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant('startDate') + '</td><td>:</td>' + '<td class = "e-gantt-tooltip-value"> ' +
                    manualStartDateValue + '</td></tr>';
            const manualEndDate: string = '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant('endDate') + '</td><td>:</td>' + '<td class = "e-gantt-tooltip-value">' +
                    manualEndDateValue + '</td></tr>';
            const contentTemp: Function = function (): string {
                return '<table class = "e-gantt-tooltiptable"><tbody>' +
                taskName + manualStartDate + autoStartDate + manualEndDate + autoEndDate +  durationValue  + '</tbody></table>';
            };
            content = initializeCSPTemplate(contentTemp);
            break;
        }
        case 'manualmilestone':
        {
            let autoStartValue: string = this.parent.getFormatedDate(data.autoStartDate, this.parent.getDateFormat());
            let autoEndValue: string = this.parent.getFormatedDate(data.autoEndDate, this.parent.getDateFormat());
            let dateValue: string = this.parent.getFormatedDate(data.startDate, this.parent.getDateFormat());
            if (this.parent.enableHtmlSanitizer) {
                autoStartValue = SanitizeHtmlHelper.sanitize(autoStartValue);
                autoEndValue = SanitizeHtmlHelper.sanitize(autoEndValue);
                dateValue = SanitizeHtmlHelper.sanitize(dateValue);
            } else {
                void autoStartValue;
            }
            const autoStart: string = '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant('subTasksStartDate') + '</td><td>:</td>' + '<td class = "e-gantt-tooltip-value"> ' +
                    autoStartValue + '</td></tr>';
            const autoEnd: string = '<tr><td class = "e-gantt-tooltip-label">' +
                    this.parent.localeObj.getConstant('subTasksEndDate') + '</td><td>:</td>' + '<td class = "e-gantt-tooltip-value">' +
                    autoEndValue + '</td></tr>';
            const date: string = '<tr><td class = "e-gantt-tooltip-label"> Date</td><td>:</td>' +
                    '<td class = "e-gantt-tooltip-value">' +
                    dateValue + '</tr>';
            const contentTemp: Function = function (): string {
                return '<table class = "e-gantt-tooltiptable"><tbody>' +
                taskName + date + autoStart + autoEnd + '</tbody></table>';
            };
            content = initializeCSPTemplate(contentTemp);
            break;
        }
        }
        return content;
    }

    /**
     * To get the details of an event marker.
     *
     * @param {TooltipEventArgs} args .
     * @returns {EventMarkerModel} .
     * @private
     */
    public getMarkerTooltipData(args: TooltipEventArgs): EventMarkerModel {
        const markerTooltipId: string[] = (args.target.id).match(/\d+/g);
        const markerTooltipElement: EventMarkerModel = this.parent.eventMarkers[Number(markerTooltipId)];
        return markerTooltipElement;
    }

    /**
     * To get the details of a connector line.
     *
     * @param {TooltipEventArgs} args .
     * @returns {PredecessorTooltip} .
     * @private
     */
    public getPredecessorTooltipData(args: TooltipEventArgs): PredecessorTooltip {
        let predeceesorParent: string = args.target.id;
        if (this.parent.enableHtmlSanitizer && typeof (predeceesorParent) === 'string') {
            predeceesorParent = SanitizeHtmlHelper.sanitize(predeceesorParent);
        } else {
            void predeceesorParent;
        }
        const matchResult: RegExpMatchArray | null = predeceesorParent.match(/ConnectorLineparent(.*)child(.*)/);
        if (!matchResult) {
            return {};
        }
        const taskIds: string[] = matchResult;
        taskIds.shift();
        let fromTask: IGanttData;
        let toTask: IGanttData;
        if (this.parent.viewType === 'ResourceView') {
            fromTask = this.parent.flatData[this.parent.getTaskIds().indexOf('T' + taskIds[0])];
            toTask = this.parent.flatData[this.parent.getTaskIds().indexOf('T' + taskIds[1])];
        } else {
            fromTask = this.parent.flatData[this.parent.ids.indexOf(taskIds[0])];
            toTask = this.parent.flatData[this.parent.ids.indexOf(taskIds[1])];
        }
        if (!fromTask || !fromTask.ganttProperties || !toTask || !toTask.ganttProperties) {
            return {};
        }
        const predecessor: IPredecessor[] = !isNullOrUndefined(fromTask.ganttProperties.predecessor) ?
            (fromTask.ganttProperties.predecessor).filter(
                (pdc: IPredecessor) => { return pdc.to === taskIds[1]; }) : [];
        if (predecessor.length === 0) {
            return {};
        }
        const predecessorTooltipData: PredecessorTooltip = {
            fromId: this.parent.viewType === 'ResourceView' ? fromTask.ganttProperties.taskId : fromTask.ganttProperties.rowUniqueID,
            toId: this.parent.viewType === 'ResourceView' ? toTask.ganttProperties.taskId : toTask.ganttProperties.rowUniqueID,
            fromName: fromTask.ganttProperties.taskName,
            toName: toTask.ganttProperties.taskName,
            linkType: predecessor[0].type,
            linkText: this.parent.getPredecessorTextValue(predecessor[0].type),
            offset: predecessor[0].offset,
            offsetUnit: predecessor[0].offsetUnit,
            offsetString: this.parent.getDurationString(predecessor[0].offset, predecessor[0].offsetUnit)
        };
        return predecessorTooltipData;
    }

    /**
     * To compile template string.
     *
     * @param {string | Function} template .
     * @param {Gantt} parent .
     * @param {IGanttData|PredecessorTooltip} data .
     * @param {string} propName .
     * @param {number} segmentIndex .
     * @returns {NodeList} .
     * @private
     */
    public templateCompiler(template: string | Function, parent: Gantt, data: IGanttData | PredecessorTooltip
    | Object, propName: string, segmentIndex?: number): NodeList {
        const tooltipFunction: Function = parent.chartRowsModule.templateCompiler(template);
        const templateID: string = parent.chartRowsModule.getTemplateID(propName);
        const templateNode: NodeList = tooltipFunction(
            isNullOrUndefined(segmentIndex) ? extend({ index: 0 }, data)
                : extend({}, { data: data, segmentIndex: segmentIndex }), parent, propName, templateID, true);
        return templateNode;
    }
    private destroy(): void {
        this.toolTipObj.destroy();
    }
}
