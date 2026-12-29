import { createElement, isNullOrUndefined, extend, append, SanitizeHtmlHelper } from '@syncfusion/ej2-base';
import * as cls from '../../base/css-constants';
import { IGanttData, IIndicator } from '../../base/interface';
import { isScheduledTask } from '../../base/utils';
import { ChartRowsTaskbarTemplate } from './chart-rows-taskbar-template';

/**
 * Indicator markers, left/right task label nodes, the append helpers that
 * splice indicators/child-taskbars into a row, and the one-time compilation of
 * every custom template function used while rendering rows. Depth 4.
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export abstract class ChartRowsLabel extends ChartRowsTaskbarTemplate {
    /**
     * To get gantt Indicator.
     *
     * @param {IIndicator} indicator .
     * @returns {NodeList} .
     * @private
     */
    private getIndicatorNode(indicator: IIndicator): NodeList {
        const templateString: string = '<label class="' + cls.label + ' ' + cls.taskIndicatorDiv + '" style="display: inline-flex; align-items: center; margin-top: 0; line-height:'
            + (this.parent.rowHeight) + 'px;' +
            (this.parent.enableRtl ? 'right:' : 'left:') + this.getIndicatorleft(indicator.date) + 'px;"><i class="' + indicator.iconClass + '" style="margin-right: 3px;"></i> </label>';
        return this.createDivElement(templateString);
    }

    /**
     * To get left label node.
     *
     * @param {number} i .
     * @returns {NodeList} .
     * @private
     */
    protected getLeftLabelNode(i: number): NodeList {
        const leftLabelNode: NodeList = this.leftLabelContainer();
        if (this.generateTaskLabelAriaLabel('left') !== '') {
            (<HTMLElement>leftLabelNode[0]).setAttribute('aria-label', this.generateTaskLabelAriaLabel('left'));
        }
        let leftLabelTemplateNode: NodeList = null;
        if (this.leftTaskLabelTemplateFunction) {
            leftLabelTemplateNode = this.leftTaskLabelTemplateFunction(
                extend({ index: i }, this.templateData), this.parent, 'LeftLabelTemplate',
                this.getTemplateID('LeftLabelTemplate'), false, undefined, leftLabelNode[0], this.parent.treeGrid['root']);
        } else {
            const field: string = this.parent.labelSettings.leftLabel;
            let labelString: string = this.getTaskLabel(field);
            if (labelString) {
                labelString = labelString === 'isCustomTemplate' ? field : labelString;
                leftLabelTemplateNode = this.getLableText(labelString, cls.leftLabelInnerDiv);
                if (this.parent.enableHtmlSanitizer && typeof (labelString) === 'string') {
                    labelString = SanitizeHtmlHelper.sanitize(labelString);
                    labelString = labelString === 'isCustomTemplate' ? field : labelString;
                    leftLabelTemplateNode = this.getLableText(labelString, cls.leftLabelInnerDiv);
                }
            }
        }
        if (leftLabelTemplateNode && leftLabelTemplateNode.length > 0) {
            if (leftLabelTemplateNode[0]['data'] === 'null') {
                leftLabelTemplateNode[0]['data'] = '';
            }
            append(leftLabelTemplateNode, leftLabelNode[0] as Element);
        }
        if (this.parent.enableRtl) {
            (leftLabelNode[0] as HTMLElement).style.paddingLeft = '25px';
            (leftLabelNode[0] as HTMLElement).style.paddingRight = '0px';
        }
        return leftLabelNode;
    }

    /**
     * To get right label node.
     *
     * @param {number} i .
     * @returns {NodeList} .
     * @private
     */
    protected getRightLabelNode(i: number): NodeList {
        const rightLabelNode: NodeList = this.rightLabelContainer();
        if (this.generateTaskLabelAriaLabel('right') !== '') {
            (<HTMLElement>rightLabelNode[0]).setAttribute('aria-label', this.generateTaskLabelAriaLabel('right'));
        }
        let rightLabelTemplateNode: NodeList = null;
        if (this.rightTaskLabelTemplateFunction) {
            rightLabelTemplateNode = this.rightTaskLabelTemplateFunction(
                extend({ index: i }, this.templateData), this.parent, 'RightLabelTemplate',
                this.getTemplateID('RightLabelTemplate'), false, undefined, rightLabelNode[0], this.parent.treeGrid['root']);
        } else {
            const field: string = this.parent.labelSettings.rightLabel;
            let labelString: string = this.getTaskLabel(field);
            if (labelString) {
                labelString = labelString === 'isCustomTemplate' ? field : labelString;
                rightLabelTemplateNode = this.getLableText(labelString, cls.rightLabelInnerDiv);
                if (this.parent.enableHtmlSanitizer && typeof (labelString) === 'string') {
                    labelString = SanitizeHtmlHelper.sanitize(labelString);
                    labelString = labelString === 'isCustomTemplate' ? field : labelString;
                    rightLabelTemplateNode = this.getLableText(labelString, cls.rightLabelInnerDiv);
                }
            }
        }
        if (rightLabelTemplateNode && rightLabelTemplateNode.length > 0) {
            if (rightLabelTemplateNode[0]['data'] === 'null') {
                rightLabelTemplateNode[0]['data'] = '';
            }
            append(rightLabelTemplateNode, rightLabelNode[0] as Element);
        }
        if (this.parent.enableRtl) {
            (rightLabelNode[0] as HTMLElement).style.marginLeft = '0px';
            (rightLabelNode[0] as HTMLElement).style.paddingRight = '25px';
        }
        return rightLabelNode;
    }

    /**
     * To initialize chart templates.
     *
     * @returns {void}
     * @private
     */
    protected initializeChartTemplate(): void {
        if (!isNullOrUndefined(this.parent.parentTaskbarTemplate)) {
            this.parentTaskbarTemplateFunction = this.templateCompiler(this.parent.parentTaskbarTemplate);
        }
        if (!isNullOrUndefined(this.parent.labelSettings.leftLabel) &&
            this.isTemplate(this.parent.labelSettings.leftLabel)) {
            this.leftTaskLabelTemplateFunction = this.templateCompiler(this.parent.labelSettings.leftLabel);
        }
        if (!isNullOrUndefined(this.parent.labelSettings.rightLabel) &&
            this.isTemplate(this.parent.labelSettings.rightLabel)) {
            this.rightTaskLabelTemplateFunction = this.templateCompiler(this.parent.labelSettings.rightLabel);
        }
        if (!isNullOrUndefined(this.parent.labelSettings.taskLabel) &&
            this.isTemplate(this.parent.labelSettings.taskLabel)) {
            this.taskLabelTemplateFunction = this.templateCompiler(this.parent.labelSettings.taskLabel);
        }
        if (!isNullOrUndefined(this.parent.taskbarTemplate)) {
            this.childTaskbarTemplateFunction = this.templateCompiler(this.parent.taskbarTemplate);
        }
        if (!isNullOrUndefined(this.parent.milestoneTemplate)) {
            this.milestoneTemplateFunction = this.templateCompiler(this.parent.milestoneTemplate);
        }
        if (!isNullOrUndefined(this.parent.baselineTemplate)) {
            this.baselineTemplateFunction = this.templateCompiler(this.parent.baselineTemplate);
        }
    }

    protected appendIndicators(i: number, parentTrNode: NodeList): void {
        let taskIndicatorNode: NodeList;
        let taskIndicatorTextFunction: Function;
        let taskIndicatorTextNode: NodeList;
        const indicators: IIndicator[] = this.templateData.ganttProperties.indicators;
        for (let indicatorIndex: number = 0; indicatorIndex < indicators.length; indicatorIndex++) {
            taskIndicatorNode = this.getIndicatorNode(indicators[indicatorIndex as number]);
            (<HTMLElement>taskIndicatorNode[0]).setAttribute('aria-label', indicators[indicatorIndex as number].name);
            if (indicators[indicatorIndex as number].name.indexOf('$') > -1 || indicators[indicatorIndex as number].name.indexOf('#') > -1) {
                taskIndicatorTextFunction = this.templateCompiler(indicators[indicatorIndex as number].name);
                taskIndicatorTextNode = taskIndicatorTextFunction(
                    extend({ index: i }, this.templateData), this.parent, 'indicatorLabelText');
            } else {
                const text: HTMLElement = createElement('Text');
                text.innerHTML = indicators[indicatorIndex as number].name;
                if (this.parent.enableHtmlSanitizer && typeof (indicators[indicatorIndex as number].name) === 'string') {
                    indicators[indicatorIndex as number].name = SanitizeHtmlHelper.sanitize(indicators[indicatorIndex as number].name);
                }
                taskIndicatorTextNode = text.childNodes;
            }
            taskIndicatorNode[0].appendChild([].slice.call(taskIndicatorTextNode)[0]);
            (taskIndicatorNode[0] as HTMLElement).title =
                !isNullOrUndefined(indicators[indicatorIndex as number].tooltip) ? indicators[indicatorIndex as number].tooltip : '';
            parentTrNode[0].childNodes[0].childNodes[0].appendChild([].slice.call(taskIndicatorNode)[0]);
        }
    }

    protected appendChildTaskbars(tempTemplateData: IGanttData, i: number, taskbarContainerNode: NodeList, connectorLineRightNode: NodeList,
                                  taskbarCollection ? : NodeList | NodeList[]): void {
        if (this.templateData.ganttProperties.isMilestone) {
            const milestoneTemplateNode: NodeList = this.getMilestoneNode(i, taskbarContainerNode);
            if (milestoneTemplateNode && milestoneTemplateNode.length > 0) {
                append(milestoneTemplateNode, taskbarContainerNode[0] as Element);
            }
            // Multiple baseline support for child tasks and milestones
            if (this.parent.renderedMultiBaseline) {
                this.taskBaselineTemplateNode = this['getMultipleBaselineContainer']();
            }
            else if (this.parent.renderBaseline && this.isBaselineVisible(0) &&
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
                    this.templateData.ganttProperties.endDate.getTime())) &&
                    this.templateData.ganttProperties.isMilestone))
                    ? this.getMilestoneBaselineNode(i, taskbarContainerNode) : this.getTaskBaselineNode(i, taskbarContainerNode);
            }
            if (taskbarCollection) {
                /* eslint-disable-next-line */
                (taskbarCollection as any).push(taskbarContainerNode[0]);
                this.templateData = tempTemplateData;
            }
        } else {
            const scheduledTask: Boolean = isScheduledTask(this.templateData.ganttProperties);// eslint-disable-line
            let childTaskbarProgressResizeNode: NodeList = null; let childTaskbarRightResizeNode: NodeList = null;
            let childTaskbarLeftResizeNode: NodeList = null;
            if (!isNullOrUndefined(scheduledTask)) {
                if (scheduledTask || this.templateData.ganttProperties.duration) {
                    if (scheduledTask && (isNullOrUndefined(this.templateData.ganttProperties.segments)
                        || this.templateData.ganttProperties.segments.length <= 0)) {
                        childTaskbarProgressResizeNode = this.childTaskbarProgressResizer();
                        childTaskbarLeftResizeNode = this.childTaskbarLeftResizer();
                        childTaskbarRightResizeNode = this.childTaskbarRightResizer();
                    }
                }
                const childTaskbarTemplateNode: NodeList = this.getChildTaskbarNode(i, taskbarContainerNode);
                if (childTaskbarLeftResizeNode) {
                    taskbarContainerNode[0].appendChild([].slice.call(childTaskbarLeftResizeNode)[0]);
                }
                if (childTaskbarTemplateNode && childTaskbarTemplateNode.length > 0) {
                    if (this.templateData.ganttProperties.segments && this.templateData.ganttProperties.segments.length > 0) {
                        const length: number = this.templateData.ganttProperties.segments.length;
                        const isInactiveSplit: boolean = !!this.parent.inactiveTaskModule &&
                            this.templateData.ganttProperties.isInactive === true;
                        const connector: string = isInactiveSplit ?
                            '<div class="e-gantt-split-container-line e-gantt-split-container-line-inactive" style="opacity:0.4;"></div>' :
                            '<div class="e-gantt-split-container-line"></div>';
                        let segmentConnector: NodeList = null;
                        segmentConnector = this.createDivElement(connector);
                        taskbarContainerNode[0].appendChild([].slice.call(segmentConnector)[0]);
                        for (let i: number = 0; i < length; i++) {
                            append(childTaskbarTemplateNode, taskbarContainerNode[0] as Element);
                        }
                    } else {
                        append(childTaskbarTemplateNode, taskbarContainerNode[0] as Element);
                    }
                }
                if (childTaskbarProgressResizeNode) {
                    taskbarContainerNode[0].appendChild([].slice.call(childTaskbarProgressResizeNode)[0]);
                }
                if (childTaskbarRightResizeNode) {
                    taskbarContainerNode[0].appendChild([].slice.call(childTaskbarRightResizeNode)[0]);
                }
            }
            if (this.parent.renderedMultiBaseline) {
                this.taskBaselineTemplateNode = this['getMultipleBaselineContainer']();
            }
            else if (this.parent.renderBaseline && this.isBaselineVisible(0) &&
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
                    this.templateData.ganttProperties.endDate.getTime())) &&
                    this.templateData.ganttProperties.isMilestone))
                    ? this.getMilestoneBaselineNode(i, taskbarContainerNode) : this.getTaskBaselineNode(i, taskbarContainerNode);
            }
        }
        if (this.parent.allowParentDependency && ((this.templateData.ganttProperties.isAutoSchedule && this.parent.viewType === 'ProjectView') || !this.templateData.hasChildRecords)) {
            connectorLineRightNode = this.getRightPointNode();
            /* eslint-disable-next-line */
            (taskbarContainerNode[0] as any).appendChild([].slice.call(connectorLineRightNode)[0]);
        }
        else if (!this.parent.allowParentDependency) {
            connectorLineRightNode = this.getRightPointNode();
            /* eslint-disable-next-line */
            (taskbarContainerNode[0] as any).appendChild([].slice.call(connectorLineRightNode)[0]);
        }
        if (taskbarCollection) {
            /* eslint-disable-next-line */
            (taskbarCollection as any).push(taskbarContainerNode[0]);
            this.templateData = tempTemplateData;
        }
    }
}
