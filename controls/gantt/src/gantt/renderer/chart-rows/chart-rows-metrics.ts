import { createElement, isNullOrUndefined, getValue } from '@syncfusion/ej2-base';
import * as cls from '../../base/css-constants';
import { IGanttData, ITaskData, ITaskSegment } from '../../base/interface';
import { isAggregateRow } from '../../base/utils';
import { ChartRowsDom } from './chart-rows-dom';

/**
 * Pure geometry/label calculations - task-left pixels, border radii, label
 * widths, aria-label text and the once-per-refresh row metrics (bar height,
 * margins, radii) every node builder above this reads. Depth 0-2.
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export abstract class ChartRowsMetrics extends ChartRowsDom {
    /**
     * To get gantt Indicator.
     *
     * @param {Date | string} date .
     * @returns {number} .
     * @private
     */
    public getIndicatorleft(date: Date | string): number {
        date = this.parent.dateValidationModule.getDateFromFormat(date);
        const left: number = this.parent.dataOperation.getTaskLeft(date, false, this.parent.defaultCalendarContext);
        return left;
    }

    protected calculateLeftValue(rowHeight: number): number {
        const taskbarHeightValue: number = this.parent.renderBaseline ? 0.45 : ((!isNullOrUndefined(document.body.className) && document.body.className.includes('e-bigger')) ? 0.7 : 0.62);
        const defaultTaskbarHeight: number = Math.floor(this.parent.rowHeight * taskbarHeightValue);
        if ((!isNullOrUndefined(this.parent.taskbarHeight) && this.parent.taskbarHeight <= defaultTaskbarHeight) ||
            (isNullOrUndefined(this.parent.taskbarHeight) && rowHeight <= 36)) {
            return 1;
        } else {
            if (rowHeight <= 36) {
                return 1;
            }
            return (-1 / 12) * (rowHeight - 36) + 1;
        }
    }

    protected getBorderRadius(data: IGanttData): number {
        data = this.templateData;
        const diff: number = data.ganttProperties.width - data.ganttProperties.progressWidth;
        if (diff <= 4) {
            return 4 - diff;
        } else {
            return 0;
        }
    }

    protected getSplitTaskBorderRadius(data: ITaskSegment): number {
        const diff: number = data.width - data.progressWidth;
        if (diff <= 4) {
            return 4 - diff;
        } else {
            return 0;
        }
    }

    protected taskNameWidth(ganttData: IGanttData): string {
        ganttData = this.templateData;
        const ganttProp: ITaskData = ganttData.ganttProperties;
        let width: number;
        if (ganttData.ganttProperties.isMilestone) {
            const reduceLeft: number = this.parent.renderBaseline ? this.taskBarHeight : this.taskBarHeight - 6;
            width = (ganttProp.left - (reduceLeft * Math.SQRT2 / 2));
        } else if (ganttData.hasChildRecords && !ganttProp.isAutoSchedule) {
            if (!this.parent.allowUnscheduledTasks) {
                width = (ganttProp.autoStartDate.getTime() < ganttProp.startDate.getTime()) ?
                    ganttProp.autoLeft : ganttProp.left;
            } else {
                width = ganttProp.left < ganttProp.autoLeft ? ganttProp.left : ganttProp.autoLeft;
            }
        } else {
            width = ganttData.ganttProperties.left;
        }
        if (width < 0) {
            width = 0;
        }
        return width + 'px';
    }

    protected getRightLabelLeft(ganttData: IGanttData): number {
        ganttData = this.templateData;
        const ganttProp: ITaskData = ganttData.ganttProperties;
        let left: number;
        let endLeft: number;
        let width: number;
        if (ganttData.ganttProperties.isMilestone) {
            const reduceLeft: number = this.parent.renderBaseline ? this.taskBarHeight : this.taskBarHeight - 6;
            width = (ganttProp.left + (reduceLeft * Math.SQRT2 / 2));
            return width;
        } else if (ganttData.hasChildRecords && !ganttProp.isAutoSchedule) {
            if (!this.parent.allowUnscheduledTasks) {
                left = ganttProp.autoStartDate.getTime() < ganttProp.startDate.getTime() ? ganttProp.autoLeft : ganttProp.left;
                endLeft = ganttProp.autoEndDate.getTime() < ganttProp.endDate.getTime() ?
                    this.parent.dataOperation.getTaskLeft(ganttProp.endDate, ganttProp.isMilestone, ganttProp.calendarContext) :
                    this.parent.dataOperation.getTaskLeft(ganttProp.autoEndDate, ganttProp.isMilestone, ganttProp.calendarContext);
                width = endLeft - left;
            } else {
                left = ganttProp.left < ganttProp.autoLeft ? ganttProp.autoLeft : ganttProp.left;
                width = ganttProp.autoWidth;
            }
            return left + width;
        } else {
            return ganttData.ganttProperties.left + ganttData.ganttProperties.width;
        }
    }

    protected getExpandClass(data: IGanttData): string {
        data = this.templateData;
        if (data.expanded) {
            return cls.rowExpand;
        } else if (!data.expanded && data.hasChildRecords) {
            return cls.rowCollapse;
        }
        return '';
    }

    private getFieldValue(field: string | number): string | number {
        return isNullOrUndefined(field) ? '' : field;
    }

    private getResourceName(ganttData: IGanttData): string {
        ganttData = this.templateData;
        let resource: string = null;
        if (!isNullOrUndefined(ganttData.ganttProperties.resourceInfo)) {
            const length: number = ganttData.ganttProperties.resourceInfo.length;
            if (length > 0) {
                for (let i: number = 0; i < length; i++) {
                    let resourceName: string = ganttData.ganttProperties.resourceInfo[i as number][this.parent.resourceFields.name];
                    const resourceUnit: number = ganttData.ganttProperties.resourceInfo[i as number][this.parent.resourceFields.unit];
                    if (resourceUnit !== 100) {
                        resourceName += '[' + resourceUnit + '%' + ']';
                    }
                    if (isNullOrUndefined(resource)) {
                        resource = resourceName;
                    } else {
                        resource += ' , ' + resourceName;
                    }
                }
                return resource;
            } else {
                return '';
            }
        }
        return '';
    }

    /**
     * To get task label.
     *
     * @param {string} field .
     * @returns {string} .
     * @private
     */
    protected getTaskLabel(field: string): string {
        const length: number = this.parent.ganttColumns.length;
        let resultString: string = null;
        if (!isNullOrUndefined(field) && field !== '') {
            if (field === this.parent.taskFields.resourceInfo) {
                resultString = this.getResourceName(this.templateData);
            } else {
                for (let i: number = 0; i < length; i++) {
                    if (field === this.parent.ganttColumns[i as number].field) {
                        resultString = this.getFieldValue(this.templateData[field as string]).toString();
                        break;
                    }
                }
                if (isNullOrUndefined(resultString)) {
                    return 'isCustomTemplate';
                }
            }
        } else {
            resultString = '';
        }
        return resultString;
    }

    protected generateAriaLabel(data: IGanttData): string {
        data = this.templateData;
        let defaultValue: string = '';
        const nameConstant: string = this.parent.localeObj.getConstant('name');
        const startDateConstant: string = this.parent.localeObj.getConstant('startDate');
        const endDateConstant: string = this.parent.localeObj.getConstant('endDate');
        const durationConstant: string = this.parent.localeObj.getConstant('duration');
        const taskNameVal: string = data.ganttProperties.taskName;
        const startDateVal: Date = data.ganttProperties.startDate;
        const endDateVal: Date = data.ganttProperties.endDate;
        const durationVal: number = data.ganttProperties.duration;

        if (data.ganttProperties.isMilestone) {
            defaultValue = nameConstant + ' ' + taskNameVal + ' ' + startDateConstant + ' '
                + this.parent.getFormatedDate(startDateVal);
        } else {
            if (taskNameVal) {
                defaultValue += nameConstant + ' ' + taskNameVal + ' ';
            }
            if (startDateVal) {
                defaultValue += startDateConstant + ' ' + this.parent.getFormatedDate(startDateVal) + ' ';
            }
            if (endDateVal) {
                defaultValue += endDateConstant + ' ' + this.parent.getFormatedDate(endDateVal) + ' ';
            }
            if (durationVal) {
                defaultValue += durationConstant + ' '
                    + this.parent.getDurationString(durationVal, data.ganttProperties.durationUnit);
            }
        }
        return defaultValue;
    }

    protected generateSpiltTaskAriaLabel(data: ITaskSegment, ganttProp: ITaskData): string {
        let defaultValue: string = '';
        const startDateConstant: string = this.parent.localeObj.getConstant('startDate');
        const endDateConstant: string = this.parent.localeObj.getConstant('endDate');
        const durationConstant: string = this.parent.localeObj.getConstant('duration');
        const startDateVal: Date = data.startDate;
        const endDateVal: Date = data.endDate;
        const durationVal: number = data.duration;
        if (startDateVal) {
            defaultValue += startDateConstant + ' ' + this.parent.getFormatedDate(startDateVal) + ' ';
        }
        if (endDateVal) {
            defaultValue += endDateConstant + ' ' + this.parent.getFormatedDate(endDateVal) + ' ';
        }
        if (durationVal) {
            defaultValue += durationConstant + ' '
                + this.parent.getDurationString(durationVal, ganttProp.durationUnit);
        }
        return defaultValue;
    }

    protected generateTaskLabelAriaLabel(type: string): string {
        let label: string = '';
        if (type === 'left' && this.parent.labelSettings.leftLabel && !this.leftTaskLabelTemplateFunction) {
            label += this.parent.localeObj.getConstant('leftTaskLabel') +
                ' ' + this.getTaskLabel(this.parent.labelSettings.leftLabel);
        } else if (type === 'right' && this.parent.labelSettings.rightLabel && !this.rightTaskLabelTemplateFunction) {
            label += this.parent.localeObj.getConstant('rightTaskLabel') +
                ' ' + this.getTaskLabel(this.parent.labelSettings.rightLabel);
        }
        return label;
    }

    /**
     * To initialize private variable help to render task bars.
     *
     * @returns {void}
     * @private
     */
    protected initChartHelperPrivateVariable(): void {
        const taskbarHeightValue: number = this.parent.renderBaseline ? 0.45 : ((!isNullOrUndefined( document.body.className) && document.body.className.includes('e-bigger')) ? 0.7 : 0.62);
        const taskBarMarginTopValue: number = this.parent.renderBaseline ? 4 : 2;
        const milestoneHeightValue: number = this.parent.renderBaseline ? 1.13 : 0.82;
        this.parent.rowHeight = isNullOrUndefined(this.parent.rowHeight) ? 36 : this.parent.rowHeight;
        this.baselineColor = !isNullOrUndefined(this.parent.baselineColor) &&
            this.parent.baselineColor !== '' ? this.parent.baselineColor : null;
        this.taskBarHeight = isNullOrUndefined(this.parent.taskbarHeight) || this.parent.taskbarHeight >= this.parent.rowHeight ?
            Math.floor(this.parent.rowHeight * taskbarHeightValue) : this.parent.taskbarHeight; // 0.62 -- Standard Ratio.
        if (this.parent.renderBaseline) {
            let height: number;
            if ((this.taskBarHeight + this.baselineHeight) <= this.parent.rowHeight) {
                height = this.taskBarHeight;
            } else {
                height = this.taskBarHeight - (this.baselineHeight + 1);
            }
            this.taskBarHeight = height;
        }
        this.milestoneHeight = Math.floor(this.taskBarHeight * milestoneHeightValue); // 0.82 -- Standard Ratio.
        this.taskBarMarginTop = Math.floor((this.parent.rowHeight - this.taskBarHeight) / taskBarMarginTopValue);
        this.milestoneMarginTop = Math.floor((this.parent.rowHeight - this.milestoneHeight) / 2);
        this.milesStoneRadius = Math.floor((this.milestoneHeight) / 2);
        // Adjust baselineTop to account for rollup elements (2px height +
        // 1px margin-top + 1px spacing = 4px total). baselineTop is negative
        // (below the row origin), so the rollup space is ADDED to push the
        // baseline further down, not subtracted.
        const rollupOffset: number = this.parent.showRollups ? 4 : 0;
        this.baselineTop = -(Math.floor((this.parent.rowHeight - (this.taskBarHeight + this.taskBarMarginTop))) - 4) + rollupOffset;
        this.connectorPointWidth = this.parent.isAdaptive ? Math.round(this.taskBarHeight / 2) : 9;
        this.connectorPointMargin = Math.floor((this.taskBarHeight / 2) - (this.connectorPointWidth / 1.5));
    }

    /**
     * To set data-rowindex for chart rows
     *
     * @param {IGanttData} tempTemplateData .
     * @param {Node} tRow .
     * @returns {void} .
     * @private
     */
    public setAriaRowIndex(tempTemplateData: IGanttData, tRow: Node): void {
        const dataSource: IGanttData[] = this.parent.treeGrid.getCurrentViewRecords() as IGanttData[];
        const visualData: IGanttData[] = this.parent.virtualScrollModule && this.parent.enableVirtualization ?
            getValue('virtualScrollModule.visualData', this.parent.treeGrid) : dataSource;
        let index: number;
        if (this.parent.loadChildOnDemand && this.parent.taskFields.hasChildMapping) {
            /* eslint-disable-next-line */
            const gridData: any = this.parent.treeGrid.grid.contentModule['rows'];
            /* eslint-disable-next-line */
            const data: object = gridData.filter((x: any) => {
                if (x['data'][this.parent.taskFields.id] === tempTemplateData.ganttProperties.taskId) {
                    return x;
                }
            })[0];
            (tRow as Element).setAttribute('data-rowindex', data['index'].toString());
            (tRow as Element).setAttribute('aria-rowindex', (data['index'] + 1).toString());
        } else {
            index = visualData.indexOf(tempTemplateData);
            // Aggregate rows may not be present in the task-based visual data;
            // never emit an invalid (0) aria-rowindex for them.
            if (index === -1 && isAggregateRow(tempTemplateData)) {
                index = this.parent.currentViewData.indexOf(tempTemplateData);
            }
            (tRow as Element).setAttribute('aria-rowindex', (index + 1).toString());
        }
    }

    protected getLableText(labelString: string, labelDiv: string): NodeList {
        const leftLabelHeight: number = this.parent.renderBaseline ?
            ((this.parent.rowHeight - this.taskBarHeight) / 2) : this.taskBarMarginTop;
        const templateString: HTMLElement = createElement('div', {
            className: labelDiv, styles: 'height:' + (this.taskBarHeight) + 'px;' +
                'margin-top:' + leftLabelHeight + 'px;'
        });
        const spanElem: HTMLElement = createElement('span', { className: cls.label });
        const property: string = this.parent.disableHtmlEncode ? 'textContent' : 'innerHTML';
        spanElem[property as string] = labelString;
        templateString.appendChild(spanElem);
        const div: HTMLElement = createElement('div');
        div.appendChild(templateString);
        return div.childNodes;
    }
}
