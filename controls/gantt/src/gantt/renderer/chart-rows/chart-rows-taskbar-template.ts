import { createElement, isNullOrUndefined, extend, append, SanitizeHtmlHelper } from '@syncfusion/ej2-base';
import * as cls from '../../base/css-constants';
import { IGanttData, ITaskData, ITaskSegment } from '../../base/interface';
import { TreeGrid } from '@syncfusion/ej2-treegrid';
import { ChartRowsBaseline } from './chart-rows-baseline';

/**
 * Child/parent/manual taskbar node construction, segmented (split) taskbar
 * markup, and the plain container `<div>`s (taskbar, left/right label) they
 * get appended into. Depth 3.
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export abstract class ChartRowsTaskbarTemplate extends ChartRowsBaseline {
    /**
     * To get child taskbar Node.
     *
     *  @param {number} i .
     * @param {NodeList} rootElement .
     * @returns {NodeList} .
     * @private
     */
    protected getChildTaskbarNode(i: number, rootElement?: NodeList): NodeList {
        let childTaskbarNode: NodeList = null;
        const data: IGanttData = this.templateData;
        let direction: string;
        if (this.parent.enableRtl) {
            direction = 'right:';
        }
        else {
            direction = 'left:';
        }
        if (this.childTaskbarTemplateFunction) {
            childTaskbarNode = this.childTaskbarTemplateFunction(
                extend({ index: i }, data), this.parent, 'TaskbarTemplate',
                this.getTemplateID('TaskbarTemplate'), false, undefined, rootElement[0], this.parent.treeGrid['root']);
        } else {
            let labelString: string = '';
            let taskLabel: string = '';
            let taskbarInnerDiv: NodeList;
            let progressDiv: NodeList;
            if (data.ganttProperties.startDate && data.ganttProperties.endDate
                && data.ganttProperties.duration) {
                taskbarInnerDiv = this.createDivElement('<div class="' + cls.childTaskBarInnerDiv + ' ' + cls.traceChildTaskBar +
                 ' ' + (data.ganttProperties.isAutoSchedule ? '' : cls.manualChildTaskBar) +
                 ' ' + (this.parent.inactiveTaskModule && data.ganttProperties.isInactive ? cls.inactiveTaskBar : '') + '"' +
                    'style="width:' + data.ganttProperties.width + 'px;height:' +
                    (this.taskBarHeight) + 'px; margin-top :-1px"></div>');
                progressDiv = this.createDivElement('<div class="' + cls.childProgressBarInnerDiv + ' ' +
                    cls.traceChildProgressBar + ' ' + (data.ganttProperties.isAutoSchedule ?
                    '' : cls.manualChildProgressBar) + ' ' + (this.parent.inactiveTaskModule && data.ganttProperties.isInactive ?
                    cls.inactiveTaskBar : '') + '"' + ' style="border-style:' + (data.ganttProperties.progressWidth ? 'solid;' : 'none;') +
                    'width:' + data.ganttProperties.progressWidth + 'px;height:100%;' +
                    'border-top-right-radius:' + this.getBorderRadius(data.ganttProperties) + 'px;' +
                    'border-bottom-right-radius:' + this.getBorderRadius(data.ganttProperties) + 'px;">' +
                    '</div>');

            }
            const tempDiv: Element = createElement('div');
            if (this.taskLabelTemplateFunction && !isNullOrUndefined(progressDiv) && progressDiv.length > 0) {
                const taskLabelTemplateNode: NodeList = this.taskLabelTemplateFunction(
                    extend({ index: i }, data), this.parent, 'TaskLabelTemplate',
                    this.getTemplateID('TaskLabelTemplate'), false, undefined, progressDiv[0]);
                if (taskLabelTemplateNode && taskLabelTemplateNode.length > 0) {
                    append(taskLabelTemplateNode, tempDiv);
                    labelString =  tempDiv.innerHTML;
                    labelString = this.getTaskLabel(this.parent.labelSettings.taskLabel);
                    labelString = labelString === 'isCustomTemplate' ? tempDiv.innerHTML : labelString;
                    if (this.parent.enableHtmlSanitizer && typeof (labelString) === 'string') {
                        labelString = SanitizeHtmlHelper.sanitize(labelString);
                    }
                }
            } else {
                const field: string = this.parent.labelSettings.taskLabel;
                labelString = this.getTaskLabel(field);
                labelString = labelString === 'isCustomTemplate' ? this.parent.labelSettings.taskLabel : labelString;
                if (this.parent.enableHtmlSanitizer && typeof (labelString) === 'string') {
                    labelString = SanitizeHtmlHelper.sanitize(labelString);
                }
            }
            if (labelString.indexOf('null') === -1) {
                if (this.getTaskLabel(this.parent.labelSettings.taskLabel) === 'isCustomTemplate' &&
                    !this.isTemplate(this.parent.labelSettings.taskLabel)) {
                    labelString = '';
                }
                if (isNaN(parseInt(labelString, 10))) {
                    taskLabel = '<span class="' + cls.taskLabel + '" style="line-height:' +
                        (this.taskBarHeight - 1) + 'px; text-align:' + (this.parent.enableRtl ? 'right;' : 'left;') +
                        'display:' + 'inline-block;' +
                        'width:' + (data.ganttProperties.width - 10) + 'px; height:' +
                        this.taskBarHeight + 'px;"></span>';
                } else {
                    taskLabel = '<span class="' + cls.taskLabel + '" style="line-height:' +
                        (this.taskBarHeight - 1) + 'px;' + (this.parent.viewType === 'ResourceView' ? ('text-align:' +
                        (this.parent.enableRtl ? 'right;' : 'left;')) : '') +
                        + (this.parent.viewType === 'ResourceView' ? 'display:inline-flex;' : '') +
                         + (this.parent.viewType === 'ResourceView' ? (data.ganttProperties.width - 10) : '') + 'px; height:' +
                         this.taskBarHeight + 'px;"></span>';
                }
            }
            let template: string = !isNullOrUndefined(data.ganttProperties.segments) && data.ganttProperties.segments.length > 0 ?
                this.splitTaskbar(data, labelString) : (data.ganttProperties.startDate && data.ganttProperties.endDate
                    && data.ganttProperties.duration) ? (taskLabel) :
                    (data.ganttProperties.startDate && !data.ganttProperties.endDate && !data.ganttProperties.duration) ? (
                        '<div class="' + cls.childProgressBarInnerDiv + ' ' + cls.traceChildTaskBar + ' ' +
                        cls.unscheduledTaskbarLeft + ' ' + (data.ganttProperties.isAutoSchedule ?
                            '' : cls.manualChildTaskBar) + '"' +
                        'style="' + direction + data.ganttProperties.left + 'px; height:' + this.taskBarHeight + 'px;"></div>') :
                        (data.ganttProperties.endDate && !data.ganttProperties.startDate && !data.ganttProperties.duration) ?
                            ('<div class="' + cls.childProgressBarInnerDiv + ' ' + cls.traceChildTaskBar + ' ' +
                                cls.unscheduledTaskbarRight + ' ' + (data.ganttProperties.isAutoSchedule ?
                                '' : cls.manualChildTaskBar) + '"' +
                                'style="' + direction + data.ganttProperties.left + 'px; height:' + this.taskBarHeight + 'px;"></div>') :
                            (data.ganttProperties.duration && !data.ganttProperties.startDate && !data.ganttProperties.endDate) ?
                                ('<div class="' + cls.childProgressBarInnerDiv + ' ' + cls.traceChildTaskBar + ' ' +
                                    cls.unscheduledTaskbar + ' ' + (data.ganttProperties.isAutoSchedule ?
                                    '' : cls.manualChildTaskBar) + '"' +
                                    'style="' + direction + data.ganttProperties.left + 'px; width:' + data.ganttProperties.width + 'px;' +
                                    ' height:' + this.taskBarHeight + 'px;"></div>') : '';
            if (data.ganttProperties.segments && data.ganttProperties.segments.length > 0) {
                const progress: string = this.getSplitProgressResizerNode();
                template = template + progress;
            }
            if (data.ganttProperties.startDate && data.ganttProperties.endDate && data.ganttProperties.duration &&
                (isNullOrUndefined(data.ganttProperties.segments) || (!isNullOrUndefined(data.ganttProperties.segments) &&
                 data.ganttProperties.segments.length === 0))) {
                if (template !== '' && !isNullOrUndefined(progressDiv) && progressDiv.length > 0) {
                    /* eslint-disable-next-line */
                    const templateElement: any = this.createDivElement(template)[0];
                    if (this.parent.disableHtmlEncode) {
                        templateElement.innerText = labelString;
                    }
                    else {
                        templateElement.innerHTML = labelString;
                    }
                    const childLabel: string = this.parent.labelSettings.taskLabel;
                    if (childLabel && childLabel['elementRef']) {
                        templateElement.appendChild(tempDiv);
                    }
                    progressDiv[0].appendChild(templateElement);
                    if ((progressDiv[0] as Element).querySelectorAll('.e-task-label')[0].textContent !== '' &&
                        !this.isTemplate(childLabel) &&
                        (progressDiv[0] as Element).querySelectorAll('.e-task-label')[0].children[0] && this.parent.disableHtmlEncode ) {
                        (progressDiv[0] as Element).querySelectorAll('.e-task-label')[0].children[0].remove();
                    }
                    if ((progressDiv[0] as Element).querySelectorAll('.e-task-label')[0].textContent === '' &&
                        childLabel && !childLabel['elementRef'] && tempDiv.innerHTML !== '') {
                        (progressDiv[0] as Element).querySelectorAll('.e-task-label')[0].textContent = childLabel;
                    }
                }
                if (!isNullOrUndefined(taskbarInnerDiv) && taskbarInnerDiv.length > 0) {
                    taskbarInnerDiv[0].appendChild([].slice.call(progressDiv)[0]);
                }
                childTaskbarNode = taskbarInnerDiv;
            } else {
                childTaskbarNode = this.createDivElement(template);
            }
        }
        if (this.parent.enableRtl && !isNullOrUndefined(childTaskbarNode) && childTaskbarNode[0] && (childTaskbarNode[0] as Element).querySelector('.e-task-label')) {
            ((childTaskbarNode[0] as Element).querySelector('.e-task-label') as HTMLElement).style.marginLeft = '15px';
            ((childTaskbarNode[0] as Element).querySelector('.e-task-label') as HTMLElement).style.marginRight = '8px';
            if ((childTaskbarNode[0] as Element).querySelector('.e-gantt-child-progressbar')) {
                ((childTaskbarNode[0] as Element).querySelector('.e-gantt-child-progressbar') as HTMLElement).style.textAlign = 'left';
            }
        }
        return childTaskbarNode;
    }

    private splitTaskbar(data: IGanttData, labelString: string): string {
        let splitTasks: string = '';
        for (let i: number = 0; i < data.ganttProperties.segments.length; i++) {
            const segment: ITaskSegment = data.ganttProperties.segments[i as number];
            let progressBarVisible: string;
            if (!segment.showProgress) {
                progressBarVisible = 'hidden';
            }
            else {
                progressBarVisible = 'initial';
            }
            const segmentPosition: string = (i === 0) ? 'e-segment-first' : (i === data.ganttProperties.segments.length - 1)
                ? 'e-segment-last' : 'e-segment-inprogress';
            splitTasks += (
                //split taskbar
                '<div class="' + cls.childTaskBarInnerDiv + ' ' + segmentPosition + ' ' + cls.traceChildTaskBar + ' ' +
                ' e-segmented-taskbar' + (this.parent.inactiveTaskModule && data.ganttProperties.isInactive ? ' ' + cls.inactiveTaskBar : '') +
                '"style="width:' + segment.width + 'px;position: absolute;' + (this.parent.enableRtl ? 'right:' : 'left:') + segment.left + 'px;height:' +
                (this.taskBarHeight) + 'px; overflow:' + progressBarVisible + ';" data-segment-index = "' + i + '" aria-label = "' +
                this.generateSpiltTaskAriaLabel(segment, data.ganttProperties) + '"> ' +
                this.getSplitTaskbarLeftResizerNode() +
                //split progress bar
                '<div class="' + cls.childProgressBarInnerDiv + ' ' + cls.traceChildProgressBar + ' ' +

                '" style="border-style:' + (segment.progressWidth ? 'solid;' : 'none;') +
                'display:' + (segment.progressWidth >= 0 ? 'block;' : 'none;') +
                'width:' + segment.progressWidth + 'px;height:100%;' + 'text-align:' + (this.parent.enableRtl ? 'left;' : 'right;') +
                'border-top-right-radius:' + this.getSplitTaskBorderRadius(segment) + 'px;' +
                'border-bottom-right-radius:' + this.getSplitTaskBorderRadius(segment) + 'px;">' +
                // progress label
                '<span class="' + cls.taskLabel + '" style="line-height:' +
                (this.taskBarHeight - 1) + 'px;display:' + (segment.showProgress ? 'inline;' : 'none;') +
                'height:' + this.taskBarHeight + 'px;">' + labelString + '</span>' +
                '</div>' +

                this.getSplitTaskbarRightResizerNode(segment) +
                '</div></div>');
            // Add an invisible hoverable gap div between consecutive segments so that
            // the tooltip can fire over the split-line area (e-gantt-split-container-line
            // has pointer-events:none and height:0 in CSS, so it cannot receive hover events).
            if (i < data.ganttProperties.segments.length - 1) {
                const nextSeg: ITaskSegment = data.ganttProperties.segments[i + 1 as number];
                const gapStart: number = segment.left + segment.width;
                const gapWidth: number = nextSeg.left - gapStart;
                if (gapWidth > 0) {
                    splitTasks += '<div class="e-gantt-split-gap" style="width:' + gapWidth +
                        'px;position:absolute;' + (this.parent.enableRtl ? 'right:' : 'left:') + gapStart +
                        'px;height:' + this.taskBarHeight + 'px;pointer-events:auto;z-index:0;"></div>';
                }
            }
        }
        return splitTasks;
    }

    protected getManualTaskbar(): NodeList {
        const data: IGanttData = this.templateData;
        const taskbarHeight: number = (this.taskBarHeight / 2 - 1);
        const innerDiv: string = (data.ganttProperties.startDate && data.ganttProperties.endDate &&
            (data.ganttProperties.duration || data.hasChildRecords)) ?
            ('<div class="' + cls.manualParentTaskBar + '" style="width:' + data.ganttProperties.width + 'px;' + 'height:' +
                taskbarHeight / 5 + 'px;border-left-width:' + taskbarHeight / 5 +
                'px; border-bottom:' + taskbarHeight / 5 + 'px solid transparent;"></div>') :
            (!data.ganttProperties.startDate && !data.ganttProperties.endDate && data.ganttProperties.duration) ?
                ('<div class="' + cls.manualParentTaskBar + ' ' + cls.traceManualUnscheduledTask +
                    '" style="width:' + data.ganttProperties.width + 'px;' + 'height:' +
                    (taskbarHeight / 5 + 1) + 'px;border-left-width:' + taskbarHeight / 5 +
                    'px; border-bottom:' + taskbarHeight / 5 + 'px solid transparent;"></div>') : ('<div class="' +
            cls.manualParentTaskBar + ' ' + (data.ganttProperties.startDate ? cls.unscheduledTaskbarLeft : cls.unscheduledTaskbarRight) +
                        '" style="width:' + data.ganttProperties.width + 'px;' + 'height:' +
                        taskbarHeight * 2 + 'px;border-left-width:' + taskbarHeight / 5 +
                        'px; border-bottom:' + taskbarHeight / 5 + 'px solid transparent;"></div>');
        const childEle: string = innerDiv + ((data.ganttProperties.startDate && data.ganttProperties.endDate &&
                            (data.ganttProperties.duration || data.hasChildRecords)) || data.ganttProperties.duration ? '<div class="e-gantt-manualparenttaskbar-left" style=' +
                            (this.parent.enableRtl ? 'margin-right:0px;' : '') + '"height:' + (taskbarHeight) + 'px;border-left-width:' + taskbarHeight / 5 +
                            'px; border-bottom:' + taskbarHeight / 5 + 'px solid transparent;"></div>' +
                            '<div class="e-gantt-manualparenttaskbar-right" style="' + (this.parent.enableRtl ? 'margin-right:-8px;' : '') +
                            (this.parent.enableRtl ? 'right:' : 'left:') + (data.ganttProperties.width - Math.floor(((taskbarHeight / 5) + 8) / 5)) + 'px;height:' +
                            (taskbarHeight) + 'px;border-right-width:' + taskbarHeight / 5 + 'px;border-bottom:' +
                            taskbarHeight / 5 + 'px solid transparent;">' + '</div></div>' : '');
        const template: string = '<div class="' + cls.manualParentMainContainer + ' ' +
                            (this.parent.inactiveTaskModule && data.ganttProperties.isInactive ? cls.inactiveTaskBar : '') + '"' +
                            'style=' + (this.parent.enableRtl ? 'right:' : 'left:') + (data.ganttProperties.left - data.ganttProperties.autoLeft) + 'px;' +
                            'width:' + data.ganttProperties.width + 'px;' +
                            'height:' + taskbarHeight + 'px;cursor:' + (this.parent.editSettings.allowTaskbarEditing ? 'move;' : 'default;') + '</div>';
        const milestoneTemplate: string = '<div class="' + cls.manualParentMilestone + '" style="width:' + ((this.parent.renderBaseline ? this.taskBarHeight - 3 : this.taskBarHeight - 7)) + 'px;height:' +
                        ((this.parent.renderBaseline ? this.taskBarHeight - 3 : this.taskBarHeight - 7)) +
                        'px;position:absolute;transform: rotate(45deg);top:' + (this.parent.rowHeight > 40 ? 0 : 2) + 'px;left:'
                        + (this.parent.renderBaseline ? 2 : 1) + 'px;"> </div>';
        return this.createDivElement((data.ganttProperties.duration === 0 && data.hasChildRecords &&
                            !data.ganttProperties.isAutoSchedule) ? milestoneTemplate + childEle  : template + childEle);
    }
    /**
     * To get parent taskbar node.
     *
     * @param {number} i .
     * @param {NodeList} rootElement .
     * @returns {NodeList} .
     * @private
     */
    protected getParentTaskbarNode(i: number, rootElement?: NodeList): NodeList {
        let parentTaskbarNode: NodeList = null;
        const data: IGanttData = this.templateData;
        if ((data.ganttProperties.autoDuration !== 0 && !data.ganttProperties.isMilestone) && this.parentTaskbarTemplateFunction) {
            parentTaskbarNode = this.parentTaskbarTemplateFunction(
                extend({ index: i }, data), this.parent, 'ParentTaskbarTemplate',
                this.getTemplateID('ParentTaskbarTemplate'), false, undefined, rootElement[0], this.parent.treeGrid['root']);
        } else {
            let labelString: string = ''; let labelDiv: string;
            const tHeight: number = this.taskBarHeight / 5;
            const template: NodeList = this.createDivElement('<div class="' + cls.parentTaskBarInnerDiv + ' ' +
                this.getExpandClass(data) + ' ' + cls.traceParentTaskBar +
                ' ' + (this.parent.inactiveTaskModule && data.ganttProperties.isInactive ? cls.inactiveParentTaskBar : '') + '"' +
                ' style="width:' + (data.ganttProperties.isAutoSchedule ? data.ganttProperties.width :
                data.ganttProperties.autoWidth) + 'px;height:' + (data.ganttProperties.isAutoSchedule ? this.taskBarHeight :
                (tHeight * 3)) + 'px;margin-top:' + (data.ganttProperties.isAutoSchedule ? -1 :
                (tHeight * 2)) + 'px; ">' +
                '</div>');
            const progressBarInnerDiv: NodeList = this.createDivElement('<div class="' + cls.parentProgressBarInnerDiv + ' ' +
             this.getExpandClass(data) + ' ' + cls.traceParentProgressBar + '"' +
                ' style="border-style:' + (data.ganttProperties.progressWidth ? 'solid;' : 'none;') +
                'width:' + data.ganttProperties.progressWidth + 'px;' +
                'border-top-right-radius:' + this.getBorderRadius(data) + 'px;' +
                'border-bottom-right-radius:' + this.getBorderRadius(data) + 'px;height:100%;"></div>');
            const div: Element = createElement('div');
            if (this.taskLabelTemplateFunction) {
                const parentTaskLabelNode: NodeList = this.taskLabelTemplateFunction(
                    extend({ index: i }, data), this.parent, 'TaskLabelTemplate',
                    this.getTemplateID('TaskLabelTemplate'), false, undefined, progressBarInnerDiv[0]);
                if (parentTaskLabelNode && parentTaskLabelNode.length > 0) {
                    append(parentTaskLabelNode, div);
                    labelString = div.innerHTML;
                    labelString = this.getTaskLabel(this.parent.labelSettings.taskLabel);
                    labelString = labelString === 'isCustomTemplate' ? div.innerHTML : labelString;
                    if (this.parent.enableHtmlSanitizer && typeof (labelString) === 'string') {
                        labelString = SanitizeHtmlHelper.sanitize(labelString);
                    }
                }
            } else {
                labelString = this.getTaskLabel(this.parent.labelSettings.taskLabel);
                labelString = labelString === 'isCustomTemplate' ? this.parent.labelSettings.taskLabel : labelString;
                if (this.parent.enableHtmlSanitizer && typeof (labelString) === 'string') {
                    labelString = SanitizeHtmlHelper.sanitize(labelString);
                }
            }
            if (labelString.indexOf('null') === -1) {
                if (this.getTaskLabel(this.parent.labelSettings.taskLabel) === 'isCustomTemplate' &&
                    !this.isTemplate(this.parent.labelSettings.taskLabel)) {
                    labelString = '';
                }
                if (isNaN(parseInt(labelString, 10))) {
                    labelDiv = '<span class="' + cls.taskLabel + '" style="line-height:' +
                        (data[this.parent.taskFields.manual] && data.hasChildRecords ? (Math.floor((60 / 100) * this.taskBarHeight)) :
                            (this.taskBarHeight - 1)) + 'px; text-align:' + (this.parent.enableRtl ? 'right;' : 'left;') +
                        'display:' + 'inline-block;' + 'width:' + (data.ganttProperties.width - 10) + 'px; height:' +
                        this.taskBarHeight + 'px;"></span>';
                } else {
                    labelDiv = '<span class="' +
                    cls.taskLabel + '" style="line-height:' +
                        (data[this.parent.taskFields.manual] && data.hasChildRecords ? (Math.floor((60 / 100) * this.taskBarHeight)) : (this.taskBarHeight - 1)) + 'px;' +
                        (this.parent.viewType === 'ResourceView' ? 'display:inline-flex;' : '') +
                        (this.parent.viewType === 'ResourceView' ? 'width:' + (data.ganttProperties.width - 10) : '') + 'px; height:' +
                        (this.taskBarHeight - 1) + 'px;' + (this.parent.viewType === 'ResourceView' ? 'display: inline-flex;' : '') +
                        (this.parent.viewType === 'ResourceView' ? 'width:' + (data.ganttProperties.width - 10) : '') + 'px; height:' +
                        this.taskBarHeight + 'px;"></span>';
                }
                const labelElement: HTMLElement | Element | Node = this.createDivElement(labelDiv)[0];
                if (this.parent.disableHtmlEncode) {
                    (labelElement as HTMLElement).innerText = labelString;
                }
                else {
                    (labelElement as HTMLElement).innerHTML = labelString;
                }
                const parentLabel: string = this.parent.labelSettings.taskLabel;
                if (parentLabel && parentLabel['elementRef']) {
                    labelElement.appendChild(div);
                }
                progressBarInnerDiv[0].appendChild(labelElement);
                if ((progressBarInnerDiv[0] as Element).querySelectorAll('.e-task-label')[0].textContent !== '' &&
                   !this.isTemplate(parentLabel) &&
                   (progressBarInnerDiv[0] as Element).querySelectorAll('.e-task-label')[0].children[0] && this.parent.disableHtmlEncode ) {
                    (progressBarInnerDiv[0] as Element).querySelectorAll('.e-task-label')[0].children[0].remove();
                }
                if ((progressBarInnerDiv[0] as Element).querySelectorAll('.e-task-label')[0].textContent === '' &&
                   parentLabel && !parentLabel['elementRef'] && div.innerHTML !== '') {
                    (progressBarInnerDiv[0] as Element).querySelectorAll('.e-task-label')[0].textContent = parentLabel;
                }
            }
            const milestoneTemplate: string = '<div class="' + cls.parentMilestone + ' ' +
                (this.parent.inactiveTaskModule && data.ganttProperties.isInactive ? cls.inactiveMilestone : '') + '" style="width:' + ((this.parent.renderBaseline ? this.taskBarHeight - 3 : this.taskBarHeight - 7)) + 'px;height:' +
            ((this.parent.renderBaseline ? this.taskBarHeight - 3 : this.taskBarHeight - 7)) + 'px;position:absolute;transform: rotate(45deg);top:' + (this.parent.rowHeight > 40 ? 0 : 2) + 'px;left:' + (this.parent.renderBaseline ? 2 : 1) + 'px;"> </div>';
            template[0].appendChild([].slice.call(progressBarInnerDiv)[0]);

            parentTaskbarNode = data.ganttProperties.isMilestone ?
                this.createDivElement(data.ganttProperties.isAutoSchedule ? milestoneTemplate : '') : template;
        }
        if (this.parent.enableRtl && !isNullOrUndefined(parentTaskbarNode) && parentTaskbarNode[0] && (parentTaskbarNode[0] as Element).querySelector('.e-task-label')) {
            ((parentTaskbarNode[0] as Element).querySelector('.e-task-label') as HTMLElement).style.marginLeft = '15px';
            ((parentTaskbarNode[0] as Element).querySelector('.e-task-label') as HTMLElement).style.marginRight = '8px';
            if ((parentTaskbarNode[0] as Element).querySelector('.e-gantt-parent-progressbar')) {
                ((parentTaskbarNode[0] as Element).querySelector('.e-gantt-parent-progressbar') as HTMLElement).style.textAlign = 'left';
            }

        }
        return parentTaskbarNode;
    }

    protected taskbarContainer(): NodeList {
        const data: IGanttData = this.templateData;
        const manualParent: boolean = this.parent.editModule && this.parent.editSettings.allowTaskbarEditing &&
            this.parent.editModule.taskbarEditModule.taskBarEditAction === 'ParentResizing' ?
            true : false;
        const template: string = '<div class="' + cls.taskBarMainContainer + ' ' +
            this.parent.getUnscheduledTaskClass(data.ganttProperties) + ' ' +
            ((data.ganttProperties.cssClass) ? data.ganttProperties.cssClass : '') +
            (this.parent.inactiveTaskModule && data.ganttProperties.isInactive ? ' ' + cls.inactiveTask : '') + '" ' +
            ' tabindex="-1" role="term"' + (this.parent.inactiveTaskModule && data.ganttProperties.isInactive ? ' aria-disabled="true"' : '') + ' style="' + ((data.ganttProperties.isMilestone && !manualParent &&
            !(data.hasChildRecords && !data.ganttProperties.isAutoSchedule)) ? ('width:' + this.milestoneHeight + 'px;height:' +
                    this.milestoneHeight + 'px;margin-top:' + this.milestoneMarginTop + 'px;' + (this.parent.enableRtl ? 'right:' : 'left:') + (data.ganttProperties.left -
                        (this.milestoneHeight / 2)) + 'px;cursor:' + (this.parent.editSettings.allowTaskbarEditing ? 'move;' : 'default;')) : ('width:' + data.ganttProperties.width +
                     'px;margin-top:' + this.taskBarMarginTop + 'px;' + (this.parent.enableRtl ? 'right:' : 'left:') + (!data.hasChildRecords || data.ganttProperties.isAutoSchedule ?
                data.ganttProperties.left : data.ganttProperties.autoLeft) + 'px;height:' +
                            this.taskBarHeight + 'px;cursor:' + (this.parent.editSettings.allowTaskbarEditing ? 'move;' : 'default;'))) + '"></div>';
        return this.createDivElement(template);
    }

    protected leftLabelContainer(): NodeList {
        const template: string = '<div class="' + ((this.leftTaskLabelTemplateFunction) ? cls.leftLabelTempContainer :
            cls.leftLabelContainer) + ' ' + '" tabindex="-1" role="term" style="height:' +
        (this.parent.rowHeight - 2) + 'px;width:' + this.taskNameWidth(this.templateData) + '"></div>';
        return this.createDivElement(template);
    }

    /**
     * Whether the given child record is eligible for rollup rendering.
     * Reads the mapped isRollup value through ganttProperties (populated by task-processor)
     * with a fallback to the raw task data, because unmapped/undefined means false.
     *
     * @param {IGanttData} childData Child task record
     * @returns {boolean} True when the child participates in rollup rendering
     * @private
     */
    private isRollupChild(childData: IGanttData): boolean {
        if (childData.ganttProperties && childData.ganttProperties.isRollup === true) {
            return true;
        }
        const rollupField: string = this.parent.taskFields.isRollup;
        return !isNullOrUndefined(rollupField) && childData.taskData ?
            childData.taskData[rollupField as string] === true : false;
    }

    /**
     * To get rollup container node with rollup taskbars/milestones for parent task.
     * Renders only when showRollups is enabled, the isRollup task field is mapped,
     * and the parent has at least one eligible child producing a visible bar or milestone.
     * Rollup elements reuse the existing child taskbar/milestone class names so the
     * theme styles apply; the rollup class only overrides the fixed 2px/5px sizes.
     *
     * @param {IGanttData} parentData Parent task data
     * @returns {NodeList} Rollup container element, or null when nothing is rendered
     * @private
     */
    protected getRollupNode(parentData: IGanttData): NodeList {
        // Spec: no rollup elements when showRollups is disabled or isRollup is not mapped
        if (!this.parent.showRollups || isNullOrUndefined(this.parent.taskFields.isRollup) ||
            !parentData || !parentData.childRecords || parentData.childRecords.length === 0 ||
            (parentData.ganttProperties && parentData.ganttProperties.isMilestone)) {
            return null;
        }
        // Spec: rollups are hidden when multi-taskbar collapsed rendering is active (Resource View)
        if (this.parent.enableMultiTaskbar && parentData.hasChildRecords && !parentData.expanded) {
            return null;
        }
        let rollupHTML: string = '';
        // The rollup container is positioned inside the parent taskbar container,
        // which itself starts at the parent's left position. Child left values are
        // absolute timeline positions, so they must be converted to parent-relative
        // positions before rendering inside the container.
        // Manual parents render their main container at autoLeft (see getTaskbarContainer), so use the same origin
        const parentProps: ITaskData = parentData.ganttProperties;
        const parentLeft: number = parentProps ? (!parentData.hasChildRecords || parentProps.isAutoSchedule ||
            isNullOrUndefined(parentProps.autoLeft) ? parentProps.left : parentProps.autoLeft) : 0;
        // Read the live tree grid state: Gantt.filterSettings, Gantt.searchSettings and
        // filterModule.filteredResult are synced only after the chart rows render, so they are
        // stale (previous action) while this runs.
        const treeGrid: TreeGrid = this.parent.treeGrid;
        const hasActiveFilter: boolean = !!treeGrid && !!treeGrid.grid && (
            (treeGrid.grid.filterSettings.columns && treeGrid.grid.filterSettings.columns.length > 0) ||
            (typeof treeGrid.grid.searchSettings.key === 'string' && treeGrid.grid.searchSettings.key.length > 0));
        const filteredRecords: Object[] = hasActiveFilter && treeGrid.filterModule ?
            treeGrid.filterModule.filteredResult : [];
        for (let i: number = 0; i < parentData.childRecords.length; i++) {
            const childData: IGanttData = parentData.childRecords[i as number];
            const childGanttProps: ITaskData = childData.ganttProperties;
            if ((hasActiveFilter && filteredRecords.indexOf(childData) === -1) || !this.isRollupChild(childData)) {
                continue;
            }
            // Spec: rollups are generated only for children producing a visible
            // taskbar or milestone representation
            if (childGanttProps.isMilestone || (!childGanttProps.startDate && !childGanttProps.endDate)) {
                if (childGanttProps.isMilestone) {
                    rollupHTML += this.getRollupMilestone(childData, parentLeft, i);
                }
                continue;
            }
            if (childGanttProps.startDate && (childGanttProps.endDate || childGanttProps.duration)) {
                rollupHTML += this.getRollupTaskbar(childData, parentLeft, i);
            }
        }
        // Spec: container is created only when at least one rollup is rendered
        if (rollupHTML === '') {
            return null;
        }
        // Spec: rollup taskbars render below the parent taskbar with fixed 2px margin-top
        // (baseline spacing is handled by the baseline positioning itself)
        const containerTemplate: string = '<div class="' + cls.rollupWrapContainer + '" ' +
            'style="position:relative;width:100%;height:2px;margin-top:2px;">' +
            rollupHTML +
            '</div>';
        const rollupNode: NodeList = this.createDivElement(containerTemplate);
        const rollupContainer: HTMLElement = rollupNode[0] as HTMLElement;
        const rollupElements: NodeListOf<Element> = rollupContainer.querySelectorAll('[data-rollup-index]');

        for (let i: number = 0; i < rollupElements.length; i++) {
            const rollupIndex: number = parseInt(
                rollupElements[i as number].getAttribute('data-rollup-index'),
                10
            );

            const childData: IGanttData = parentData.childRecords[rollupIndex as number];

            const taskName: Object = childData.taskData ?
                childData.taskData[this.parent.taskFields.name] as Object : '';

            rollupElements[i as number].setAttribute(
                'aria-label',
                isNullOrUndefined(taskName) ? '' : taskName.toString()
            );
        }

        return rollupNode;
    }

    /**
     * Generate HTML for a single rollup taskbar element.
     * Reuses the existing child taskbar class names so the shipped theme styles
     * apply; the rollup class is a size modifier only (fixed 2px height).
     * Labels, resizers, connector points and predecessor elements are excluded.
     *
     * @param {IGanttData} childData Child task data
     * @param {number} parentLeft Left position of the parent taskbar container
     * @param {number} index Child index
     * @returns {string} Rollup taskbar HTML
     * @private
     */
    private getRollupTaskbar(childData: IGanttData, parentLeft: number, index: number): string {
        const ganttProps: ITaskData = childData.ganttProperties;
        const direction: string = this.parent.enableRtl ? 'right:' : 'left:';
        // Spec (Split Task Rollups): one continuous bar from the first segment
        // start to the last segment end; internal gaps are not visualized.
        // ganttProperties.left is the absolute timeline position; segment.left
        // values are relative to the child task's own container, so the child's
        // absolute left must be added back before converting to parent-relative.
        let rollupLeft: number = ganttProps.left;
        let rollupWidth: number = ganttProps.width;
        if (!isNullOrUndefined(ganttProps.segments) && ganttProps.segments.length > 0) {
            const firstSegment: ITaskSegment = ganttProps.segments[0];
            const lastSegment: ITaskSegment = ganttProps.segments[ganttProps.segments.length - 1];
            rollupLeft = ganttProps.left + firstSegment.left;
            rollupWidth = (lastSegment.left + lastSegment.width) - firstSegment.left;
        }
        // Convert the absolute timeline position to a parent-relative position,
        // because the rollup renders inside the parent taskbar container
        rollupLeft = rollupLeft - parentLeft;
        // Spec (Critical Path): existing critical styling is reused - no
        // rollup-specific color logic
        const isCritical: boolean = ganttProps.isCritical === true;
        // A rollup child that is itself a parent reuses the parent taskbar classes so its color matches its own taskbar
        const isParentChild: boolean = childData.hasChildRecords === true;
        const taskbarClasses: string = (isParentChild ? cls.parentTaskBarInnerDiv + ' ' + cls.traceParentTaskBar :
            cls.childTaskBarInnerDiv + ' ' + cls.traceChildTaskBar +
            (isCritical ? ' ' + cls.criticalChildTaskBarInnerDiv : '')) + ' ' + cls.childTaskBarRollupWrap;
        const progressClasses: string = isParentChild ? cls.parentProgressBarInnerDiv + ' ' + cls.traceParentProgressBar :
            cls.childProgressBarInnerDiv + ' ' + cls.traceChildProgressBar +
            (isCritical ? ' ' + cls.criticalChildProgressBarInnerDiv : '');
        const taskbarHTML: string = '<div class="' + taskbarClasses + '" ' +
            'style="position:absolute;' + direction + rollupLeft + 'px;width:' + rollupWidth + 'px;height:2px;' +
            'overflow:hidden;cursor:default;" ' +
            'data-rollup-index="' + index + '" ' +
            'role="term">' +
            '<div class="' + progressClasses + '" ' +
            'style="border-style:' + (ganttProps.progressWidth ? 'solid;' : 'none;') +
            'width:' + ganttProps.progressWidth + 'px;height:100%;"></div>' +
            '</div>';
        return taskbarHTML;
    }

    /**
     * Generate HTML for a single rollup milestone element.
     * Reuses the existing milestone class name so the theme styles apply;
     * the rollup class is a size modifier only (fixed 5px x 5px).
     * margin-top:-1px centers the 5px diamond on the 2px rollup baseline.
     *
     * @param {IGanttData} childData Child task data
     * @param {number} parentLeft Left position of the parent taskbar container
     * @param {number} index Child index
     * @returns {string} Rollup milestone HTML
     * @private
     */
    private getRollupMilestone(childData: IGanttData, parentLeft: number, index: number): string {
        const ganttProps: ITaskData = childData.ganttProperties;
        const direction: string = this.parent.enableRtl ? 'right:' : 'left:';
        const milestoneSize: number = 5;
        // Position at the milestone date, converted to a parent-relative
        // position because the rollup renders inside the parent taskbar container
        const milestonePosition: number = ganttProps.left - (milestoneSize / 2) - parentLeft;
        const milestoneHTML: string = '<div class="' + cls.traceMilestone + ' ' + cls.rollupMilestoneWrap + '" ' +
            'style="position:absolute;' + direction + milestonePosition + 'px;width:' + milestoneSize + 'px;height:' + milestoneSize + 'px;' +
            'margin-top:-1px;transform:rotate(45deg);cursor:default;z-index:10;" ' +
            'data-rollup-index="' + index + '" ' +
            'role="term">' +
            '</div>';
        return milestoneHTML;
    }

    protected rightLabelContainer(): NodeList {
        const template: string = '<div class="' + ((this.rightTaskLabelTemplateFunction) ? cls.rightLabelTempContainer :
            cls.rightLabelContainer) + '" ' + ' tabindex="-1" role="term" style="' + (this.parent.enableRtl ? 'right:' : 'left:') + this.getRightLabelLeft(this.templateData) + 'px; height:'
            + (this.parent.rowHeight - 2) + 'px;"></div>';
        return this.createDivElement(template);
    }
}
