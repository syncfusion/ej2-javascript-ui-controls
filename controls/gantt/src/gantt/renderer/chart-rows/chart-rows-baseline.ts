import { extend } from '@syncfusion/ej2-base';
import * as cls from '../../base/css-constants';
import { IGanttData, BaselineTemplateContext, ITaskData } from '../../base/interface';
import { IBaselineDescriptor, getBaselineDescriptor, isBaselineVisible } from '../../base/utils';
import { ChartRowsConnectorPoint } from './chart-rows-connector-point';

/**
 * Milestone diamond and baseline-bar node builders (task baseline and
 * milestone baseline), each falling back to a plain `<div>` template when no
 * custom template function is supplied. Depth 2.
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export abstract class ChartRowsBaseline extends ChartRowsConnectorPoint {
    /**
     * To get milestone node.
     *
     * @param {number} i .
     * @param {NodeList} rootElement .
     * @returns {NodeList} .
     * @private
     */
    protected getMilestoneNode(i: number, rootElement?: NodeList): NodeList {
        let milestoneNode: NodeList = null;
        const data: IGanttData = this.templateData;
        const rowHeight: number = this.parent.rowHeight;
        const leftValue: number = this.calculateLeftValue(rowHeight);
        if (this.milestoneTemplateFunction) {
            milestoneNode = this.milestoneTemplateFunction(
                extend({ index: i }, data), this.parent, 'MilestoneTemplate',
                this.getTemplateID('MilestoneTemplate'), false, undefined, rootElement[0], this.parent.treeGrid['root']);
        } else {
            const template: string = '<div class="' + cls.traceMilestone + ' ' +
                (this.parent.inactiveTaskModule && data.ganttProperties.isInactive ? cls.inactiveMilestone : '') + '" style="width:' +
                ((this.parent.renderBaseline ? this.taskBarHeight  : this.taskBarHeight - 6)) + 'px;height:' +
                ((this.parent.renderBaseline ? this.taskBarHeight  : this.taskBarHeight - 6)) + 'px;position:absolute;transform: rotate(45deg);left:' + leftValue + 'px;"> </div>';
            milestoneNode = this.createDivElement(template);
        }
        return milestoneNode;
    }

    /**
     * To get task baseline Node.
     *
     * @param {number} i .
     * @param {NodeList} rootElement .
     * @returns {NodeList} .
     * @private
     */
    protected getTaskBaselineNode(i?: number, rootElement?: NodeList): NodeList {
        let baselineNode: NodeList = null;
        let data: IGanttData | BaselineTemplateContext = this.templateData;
        // Check if custom template is provided
        if (this.baselineTemplateFunction) {
            data = {
                taskData: this.templateData,
                baselineColor: this.baselineColor,
                isMilestoneBaseline: false,
                left: this.templateData.ganttProperties.left,
                width: this.templateData.ganttProperties.width
            };
            baselineNode = this.baselineTemplateFunction(
                extend({ index: i }, data),
                this.parent,
                'BaselineTemplate',
                this.getTemplateID('BaselineTemplate'),
                false,
                undefined,
                null,
                this.parent.treeGrid['root']
            );
        } else {
            // Fallback to default baseline rendering
            const template: string = '<div class="' + cls.baselineBar + ' ' + '" role="term" style="margin-top:' +
                (this.baselineTop + this.getBaselineGapOffset(this.templateData)) +
                'px;' + (this.parent.enableRtl ? 'right:' :  'left:') + data.ganttProperties.baselineLeft + 'px;' +
                'width:' + data.ganttProperties.baselineWidth + 'px;height:' +
                this.baselineHeight + 'px;' + (this.baselineColor ? 'background-color: ' + this.baselineColor + ';' : '') + '"></div>';
            baselineNode = this.createDivElement(template);
        }
        return baselineNode;
    }

    /**
     * Split segments and manual parent bars have no -1px margin, so they end 1px lower than standard bars.
     * Applies only when multiple baselines are rendered; single-baseline rows keep their existing position.
     *
     * @param {IGanttData} data .
     * @returns {number} Extra top offset in px.
     * @private
     */
    protected getBaselineGapOffset(data: IGanttData): number {
        if (!this.parent.renderedMultiBaseline) {
            return 0;
        }
        const props: ITaskData = data.ganttProperties;
        const isSplit: boolean = !!props.segments && props.segments.length > 0;
        const isManualParent: boolean = data.hasChildRecords && !props.isAutoSchedule;
        return (isSplit || isManualParent) ? 1 : 0;
    }

    protected updateTaskBaselineNode(childData: IGanttData): NodeList {
        const template: string = '<div class="' + cls.baselineBar + ' ' + '" role="term" style="margin-top:' +
            (this.baselineTop + this.getBaselineGapOffset(childData)) +
            'px;' + (this.parent.enableRtl ? 'right:' : 'left:') + childData.ganttProperties.baselineLeft + 'px;' +
            'width:' + childData.ganttProperties.baselineWidth + 'px;height:' +
            this.baselineHeight + 'px;' + (this.baselineColor ? 'background-color: ' + this.baselineColor + ';' : '') + '"></div>';
        return this.createDivElement(template);
    }

    /**
     * To get milestone baseline node.
     *
     * @param {number} i .
     * @param {NodeList} rootElement .
     * @returns {NodeList} .
     * @private
     */
    protected getMilestoneBaselineNode(i?: number, rootElement?: NodeList): NodeList {
        let baselineNode: NodeList = null;
        let data: IGanttData | BaselineTemplateContext = this.templateData;
        // Check if custom template is provided
        if (this.baselineTemplateFunction) {
            data = {
                taskData: this.templateData,
                baselineColor: this.baselineColor,
                isMilestoneBaseline: true,
                left: this.templateData.ganttProperties.left,
                width: this.templateData.ganttProperties.width
            };
            baselineNode = this.baselineTemplateFunction(
                extend({ index: i }, data),
                this.parent,
                'BaselineTemplate',
                this.getTemplateID('BaselineTemplate'),
                false,
                undefined,
                null,
                this.parent.treeGrid['root']
            );
        } else {
            // Fallback to default milestone baseline rendering
            const baselineMilestoneHeight: number = this.parent.renderBaseline ? 5 : 2;
            const template: string = '<div class="' + cls.baselineMilestoneContainer + '" style="width:' + ((this.parent.renderBaseline ? this.taskBarHeight : this.taskBarHeight - 10)) + 'px;height:' +
                ((this.parent.renderBaseline ? this.taskBarHeight : this.taskBarHeight - 10)) + 'px;position:absolute;transform:rotate(45deg);' + (this.parent.enableRtl ? 'right:' : 'left:') + (this.parent.enableRtl ? (data.ganttProperties.left -
                    (this.milestoneHeight / 2) + 3) : (data.ganttProperties.baselineLeft  - (this.milestoneHeight / 2) + 1)) + 'px;' + (this.baselineColor ?
                'background-color: ' + this.baselineColor + ';' : '') + 'margin-top:' + ((-Math.floor(this.parent.rowHeight - this.milestoneMarginTop) + baselineMilestoneHeight) + 2) + 'px"> </div>';
            baselineNode = this.createDivElement(template);
        }
        return baselineNode;
    }

    /**
     * Checks the render visibility of a numbered baseline.
     * Defaults to visible when `showBaseline` was not called for it.
     *
     * @param {number} index - The baseline number (1-5).
     * @returns {boolean} - True when the baseline should render.
     */
    protected isBaselineVisible(index: number): boolean {
        return isBaselineVisible(this.parent.baselineVisibility, index);
    }

    /**
     * Get multiple baseline container.
     *
     * @returns {NodeList} .
     * @private
     */
    private getMultipleBaselineContainer(): NodeList {
        const data: ITaskData = this.templateData.ganttProperties;
        const baselines: Array<{ index: number; left: number; width: number, isMilestone: boolean }> = [];

        // Collect active baselines (those with valid start/end dates)
        for (let baselineIndex: number = 0; baselineIndex <= 5; baselineIndex++) {
            const descriptor: IBaselineDescriptor = getBaselineDescriptor(data as unknown as ITaskData, baselineIndex);
            if (descriptor.left !== undefined && descriptor.width !== undefined &&
                this.isBaselineVisible(baselineIndex) &&
                (descriptor.left > 0 || descriptor.width > 0)) {
                baselines.push({ index: descriptor.index, left: descriptor.left, width: descriptor.width,
                    isMilestone: descriptor.duration === 0
                });
            }
        }

        if (baselines.length === 0) {
            return this.createDivElement('<div></div>');
        }

        // Container height is the space below the taskbar minus the rollup space
        // (rollup renders between the parent taskbar and the baselines)
        const rollupOffset: number = this.parent.showRollups ? 4 : 0;
        const gapOffset: number = this.getBaselineGapOffset(this.templateData);
        const usedHeight: number = this.taskBarHeight + this.taskBarMarginTop + rollupOffset + gapOffset;
        const containerHeight: number = Math.max(1, this.parent.rowHeight - usedHeight);
        const gapSpacing: number = 2;
        const verticalPadding: number = 2;
        const availableHeight: number = Math.max(1, containerHeight - (verticalPadding * 2));
        const baselineHeight: number = Math.max(
            1,
            Math.floor((availableHeight - (gapSpacing * (baselines.length - 1))) / baselines.length)
        );
        const baselineStep: number = baselineHeight + gapSpacing;

        let containerHtml: string = '<div class="e-multiple-baseline-container" style="' +
            'position: absolute; margin-top: ' + ((this.taskBarHeight + this.taskBarMarginTop) - this.parent.rowHeight + 1 + rollupOffset + gapOffset) + 'px; ' +
            'width: 100%; height: ' + containerHeight + 'px;">';
        const milestoneSize: number = Math.max(1, Math.min(containerHeight, baselineHeight + 2));
        for (let idx: number = 0; idx < baselines.length; idx++) {
            const baseline: { index: number; left: number; width: number, isMilestone: boolean } = baselines[idx as number];
            const topOffset: number = verticalPadding + (idx * baselineStep);
            const direction: string = this.parent.enableRtl ? 'right:' : 'left:';
            const milestoneTopOffset: number = baselines.length > 1 ?
                topOffset - Math.floor((milestoneSize - baselineHeight) / 2) :
                -(milestoneSize / 2);
            if (baseline.isMilestone) {
                containerHtml += '<div class="' + cls.baselineMilestoneContainer + ' baseline-' + baseline.index + '" style="' +
                    'position:absolute;' + 'transform:rotate(45deg);' +
                    (this.parent.enableRtl ? 'right:' : 'left:') +
                    (baseline.left - (milestoneSize / 2)) +
                    'px;' + 'margin-top:' + milestoneTopOffset + 'px;' +
                    'width:' + milestoneSize + 'px;' +
                    'height:' + milestoneSize + 'px;' +
                    (this.baselineColor ?
                        'background-color:' + this.baselineColor + ';' :
                        '') +
                    '"></div>';

            } else {
                containerHtml += '<div class="e-baseline-bar e-baseline baseline-' + baseline.index + '" role="term" style="' +
                    'position: absolute; ' +
                    direction + baseline.left + 'px; ' +
                    'margin-top: ' + topOffset + 'px; ' +
                    'width: ' + baseline.width + 'px; ' +
                    'height: ' + baselineHeight + 'px; ' +
                    (this.baselineColor ? 'background-color: ' + this.baselineColor + '; ' : '') +
                    'box-sizing: border-box;"></div>';
            }
        }

        containerHtml += '</div>';
        return this.createDivElement(containerHtml);
    }
}
