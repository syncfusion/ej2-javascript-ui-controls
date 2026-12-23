import { isNullOrUndefined } from '@syncfusion/ej2-base';
import * as cls from '../../base/css-constants';
import { IGanttData, IQueryTaskbarInfoEventArgs } from '../../base/interface';
import { ChartRowsLifecycle } from './chart-rows-lifecycle';
import { isAggregateRow } from '../../base/utils';

/**
 * The `queryTaskbarInfo` public event pipeline: reading current colors off a
 * rendered taskbar, letting consumers override them, then writing any changed
 * colors back onto the DOM. Depth 6.
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export abstract class ChartRowsEvents extends ChartRowsLifecycle {
    protected getClassName(args: IQueryTaskbarInfoEventArgs): string[] {
        const classCollection: string[] = [];
        classCollection.push('.' + (args.taskbarType === 'ParentTask' ?
            cls.traceParentTaskBar : args.taskbarType === 'ChildTask' ? cls.traceChildTaskBar : cls.traceMilestone));
        classCollection.push('.' + (args.taskbarType === 'ParentTask' ?
            cls.traceParentProgressBar : args.taskbarType === 'ChildTask' ? cls.traceChildProgressBar : cls.baselineMilestoneContainer));
        return classCollection;
    }

    /**
     * To update query taskbar info args.
     *
     * @param {IQueryTaskbarInfoEventArgs} args .
     * @param {Element} rowElement .
     * @param {Element} taskBarElement .
     * @returns {void}
     * @private
     */
    /* eslint-disable-next-line */
    protected updateQueryTaskbarInfoArgs(args: IQueryTaskbarInfoEventArgs, rowElement?: Element, taskBarElement?: Element): void {
        const trElement: Element = args.rowElement;
        const taskbarElement: Element = this.parent.enableVirtualization ? args.rowElement : args.taskbarElement;
        const classCollections: string[] = this.getClassName(args);
        let segmentRowElement: Element;
        if (args.data.ganttProperties.segments && args.data.ganttProperties.segments.length > 0) {
            segmentRowElement = trElement.parentElement.parentElement.parentElement;
        }
        if (args.taskbarType === 'Milestone') {
            if (taskbarElement.querySelector(classCollections[0]) &&
                getComputedStyle(taskbarElement.querySelector(classCollections[0])).backgroundColor !== args.milestoneColor) {
                (taskbarElement.querySelector(classCollections[0]) as HTMLElement).style.backgroundColor = args.milestoneColor;
            }
            if (trElement.querySelector(classCollections[1]) &&
                getComputedStyle(trElement.querySelector(classCollections[1])).backgroundColor !== args.baselineColor) {
                (trElement.querySelector(classCollections[1]) as HTMLElement).style.backgroundColor = args.baselineColor;
            }
            if (trElement.querySelector('.' + cls.baselineBar) &&
                getComputedStyle(trElement.querySelector('.' + cls.baselineBar)).borderTopColor !== args.baselineColor) {
                (trElement.querySelector('.' + cls.baselineBar) as HTMLElement).style.backgroundColor = args.baselineColor;
            }
        } else if (taskbarElement) {
            if (taskbarElement.querySelector(classCollections[0]) &&
                getComputedStyle(taskbarElement.querySelector(classCollections[0])).backgroundColor !== args.taskbarBgColor) {
                if (args.taskbarType === 'ChildTask') {
                    (taskbarElement.querySelector(classCollections[0]) as HTMLElement).style.background = args.taskbarBgColor;
                } else {
                    (taskbarElement.querySelector(classCollections[0]) as HTMLElement).style.backgroundColor = args.taskbarBgColor;
                }
            }
            if (taskbarElement.querySelector(classCollections[0]) &&
                getComputedStyle(taskbarElement.querySelector(classCollections[0])).outlineColor !== args.taskbarBorderColor) {
                (taskbarElement.querySelector(classCollections[0]) as HTMLElement).style.outlineColor = args.taskbarBorderColor;
            }
            if (taskbarElement.querySelector(classCollections[1]) &&
                getComputedStyle(taskbarElement.querySelector(classCollections[1])).backgroundColor !== args.progressBarBgColor) {
                (taskbarElement.querySelector(classCollections[1]) as HTMLElement).style.backgroundColor = args.progressBarBgColor;
            }
            if (taskbarElement.classList.contains(cls.traceChildTaskBar) &&
                getComputedStyle(taskbarElement).backgroundColor !== args.taskbarBgColor) {
                if (args.taskbarType === 'ChildTask') {
                    (taskbarElement as HTMLElement).style.background = args.taskbarBgColor;
                } else {
                    (taskbarElement as HTMLElement).style.backgroundColor = args.taskbarBgColor;
                }
            }
            if (taskbarElement.classList.contains(cls.traceChildTaskBar) &&
                getComputedStyle(taskbarElement).outlineColor !== args.taskbarBorderColor) {
                (taskbarElement as HTMLElement).style.outlineColor = args.taskbarBorderColor;
            }

            if (taskbarElement.classList.contains(cls.traceChildProgressBar) &&
                getComputedStyle(taskbarElement).backgroundColor !== args.progressBarBgColor) {
                (taskbarElement as HTMLElement).style.backgroundColor = args.progressBarBgColor;
            }
            if (taskbarElement.querySelector('.' + cls.taskLabel) &&
                getComputedStyle(taskbarElement.querySelector('.' + cls.taskLabel)).color !== args.taskLabelColor) {
                (taskbarElement.querySelector('.' + cls.taskLabel) as HTMLElement).style.color = args.taskLabelColor;
            }
            if (segmentRowElement) {
                if (segmentRowElement.querySelector('.' + cls.baselineBar) &&
                    getComputedStyle(segmentRowElement.querySelector('.' + cls.baselineBar)).backgroundColor !== args.baselineColor) {
                    (segmentRowElement.querySelector('.' + cls.baselineBar) as HTMLElement).style.backgroundColor = args.baselineColor;
                }
            }
            else {
                if (trElement.querySelector('.' + cls.baselineBar) &&
                    getComputedStyle(trElement.querySelector('.' + cls.baselineBar)).backgroundColor !== args.baselineColor) {
                    (trElement.querySelector('.' + cls.baselineBar) as HTMLElement).style.backgroundColor = args.baselineColor;
                }
            }
        }
        if (segmentRowElement) {
            if (segmentRowElement.querySelector('.' + cls.leftLabelContainer) &&
                (segmentRowElement.querySelector('.' + cls.leftLabelContainer)).querySelector('.' + cls.label) &&
                getComputedStyle(
                    (segmentRowElement.querySelector('.' + cls.leftLabelContainer)).querySelector('.' + cls.label)).color !== args.leftLabelColor) {
                ((segmentRowElement.querySelector(
                    '.' + cls.leftLabelContainer)).querySelector('.' + cls.label) as HTMLElement).style.color = args.leftLabelColor;
            }
            if (segmentRowElement.querySelector('.' + cls.rightLabelContainer) &&
                (segmentRowElement.querySelector('.' + cls.rightLabelContainer)).querySelector('.' + cls.label) &&
                getComputedStyle(
                    (segmentRowElement.querySelector('.' + cls.rightLabelContainer)).querySelector('.' + cls.label)).color !== args.rightLabelColor) {
                ((segmentRowElement.querySelector(
                    '.' + cls.rightLabelContainer)).querySelector('.' + cls.label) as HTMLElement).style.color = args.rightLabelColor;
            }
        }
        else {
            if (trElement.querySelector('.' + cls.leftLabelContainer) &&
                (trElement.querySelector('.' + cls.leftLabelContainer)).querySelector('.' + cls.label) &&
                getComputedStyle(
                    (trElement.querySelector('.' + cls.leftLabelContainer)).querySelector('.' + cls.label)).color !== args.leftLabelColor) {
                ((trElement.querySelector(
                    '.' + cls.leftLabelContainer)).querySelector('.' + cls.label) as HTMLElement).style.color = args.leftLabelColor;
            }
            if (trElement.querySelector('.' + cls.rightLabelContainer) &&
                (trElement.querySelector('.' + cls.rightLabelContainer)).querySelector('.' + cls.label) &&
                getComputedStyle(
                    (trElement.querySelector('.' + cls.rightLabelContainer)).querySelector('.' + cls.label)).color !== args.rightLabelColor) {
                ((trElement.querySelector(
                    '.' + cls.rightLabelContainer)).querySelector('.' + cls.label) as HTMLElement).style.color = args.rightLabelColor;
            }
        }
    }

    private customizeTaskbars(data: IGanttData, trElement: Element, taskbarElement: Element): void {
        let rowElement: Element;
        let segmentRowElement: Element;
        if (data.ganttProperties.segments && data.ganttProperties.segments.length > 0 && trElement && trElement.parentElement
            && trElement.parentElement.parentElement && trElement.parentElement.parentElement.parentElement) {
            segmentRowElement = trElement.parentElement.parentElement.parentElement;
        }
        let triggerTaskbarElement: Element;
        let taskbarType: string = data.hasChildRecords ? 'ParentTask' : data.ganttProperties.isMilestone ? 'Milestone' : 'ChildTask';
        if (!isNullOrUndefined(taskbarElement)) {
            if ((taskbarElement.classList && taskbarElement.classList.contains(cls.traceParentTaskBar)) ||
                taskbarElement.querySelector('.' + cls.traceParentTaskBar)) {
                taskbarType = 'ParentTask';
            }
            else if ((taskbarElement.classList && taskbarElement.classList.contains(cls.traceMilestone))
                || data.ganttProperties.isMilestone) {
                taskbarType = 'Milestone';
            }
            else {
                taskbarType = 'ChildTask';
            }
        }
        const args: IQueryTaskbarInfoEventArgs = {
            data: data,
            rowElement: trElement,
            taskbarElement: taskbarElement,
            taskbarType: taskbarType
        };
        const classCollections: string[] = this.getClassName(args);
        if (args.taskbarType === 'Milestone') {
            args.milestoneColor = taskbarElement.querySelector(classCollections[0]) ?
                getComputedStyle(taskbarElement.querySelector(classCollections[0])).backgroundColor : null;
            args.baselineColor = trElement.querySelector(classCollections[1]) ?
                getComputedStyle(trElement.querySelector(classCollections[1])).backgroundColor :
                (trElement.querySelector('.' + cls.baselineBar) ? getComputedStyle(trElement.querySelector('.' + cls.baselineBar)).backgroundColor : null);
        } else if (taskbarElement) {
            const childTask: HTMLElement = taskbarElement.querySelector(classCollections[0]);
            const progressTask: HTMLElement = taskbarElement.querySelector(classCollections[1]);
            args.taskbarBgColor = isNullOrUndefined(childTask) ? null : taskbarElement.classList.contains(cls.traceChildTaskBar) ?
                getComputedStyle(taskbarElement).backgroundColor :
                getComputedStyle(taskbarElement.querySelector(classCollections[0])).backgroundColor;
            args.taskbarBorderColor = isNullOrUndefined(childTask) ? null : taskbarElement.classList.contains(cls.traceChildTaskBar) ?
                getComputedStyle(taskbarElement).backgroundColor :
                getComputedStyle(taskbarElement.querySelector(classCollections[0])).outlineColor;
            args.progressBarBgColor = isNullOrUndefined(progressTask) ? null :
                taskbarElement.classList.contains(cls.traceChildProgressBar) ?
                    getComputedStyle(taskbarElement).backgroundColor :
                    getComputedStyle(taskbarElement.querySelector(classCollections[1])).backgroundColor;
            // args.progressBarBorderColor = taskbarElement.querySelector(progressBarClass) ?
            //     getComputedStyle(taskbarElement.querySelector(progressBarClass)).borderColor : null;
            if (segmentRowElement) {
                args.baselineColor = segmentRowElement.querySelector('.' + cls.baselineBar) ?
                    getComputedStyle(segmentRowElement.querySelector('.' + cls.baselineBar)).backgroundColor : null;
            }
            else {
                args.baselineColor = trElement.querySelector('.' + cls.baselineBar) ?
                    getComputedStyle(trElement.querySelector('.' + cls.baselineBar)).backgroundColor : null;
            }
            args.taskLabelColor = taskbarElement.querySelector('.' + cls.taskLabel) ?
                getComputedStyle(taskbarElement.querySelector('.' + cls.taskLabel)).color : null;
        }
        if (segmentRowElement) {
            args.rightLabelColor = segmentRowElement.querySelector('.' + cls.rightLabelContainer) &&
                (segmentRowElement.querySelector('.' + cls.rightLabelContainer)).querySelector('.' + cls.label) ?
                getComputedStyle((segmentRowElement.querySelector('.' + cls.rightLabelContainer)).querySelector('.' + cls.label)).color : null;
            args.leftLabelColor = segmentRowElement.querySelector('.' + cls.leftLabelContainer) &&
                (segmentRowElement.querySelector('.' + cls.leftLabelContainer)).querySelector('.' + cls.label) ?
                getComputedStyle((segmentRowElement.querySelector('.' + cls.leftLabelContainer)).querySelector('.' + cls.label)).color : null;
        }
        else {
            args.rightLabelColor = trElement.querySelector('.' + cls.rightLabelContainer) &&
                (trElement.querySelector('.' + cls.rightLabelContainer)).querySelector('.' + cls.label) ?
                getComputedStyle((trElement.querySelector('.' + cls.rightLabelContainer)).querySelector('.' + cls.label)).color : null;
            args.leftLabelColor = trElement.querySelector('.' + cls.leftLabelContainer) &&
                (trElement.querySelector('.' + cls.leftLabelContainer)).querySelector('.' + cls.label) ?
                getComputedStyle((trElement.querySelector('.' + cls.leftLabelContainer)).querySelector('.' + cls.label)).color : null;
        }
        this.parent.trigger('queryTaskbarInfo', args, (taskbarArgs: IQueryTaskbarInfoEventArgs) => {
            this.updateQueryTaskbarInfoArgs(taskbarArgs, rowElement, triggerTaskbarElement);
        });
    }

    /**
     *
     * @param {Element} trElement .
     * @param {IGanttData} data .
     * @returns {void} .
     * @private
     */
    public triggerQueryTaskbarInfoByIndex(trElement: Element, data: IGanttData): void {
        // eslint-disable-next-line
        if (isNullOrUndefined(trElement)) {
            return;
        }
        let taskbarElement: Element;
        let currentData: IGanttData = data;
        if (!(!isNullOrUndefined(data.ganttProperties.segments) && data.ganttProperties.segments.length > 0)) {
            if (this.parent.enableMultiTaskbar) {
                const taskbarElements: NodeListOf<Element> = trElement.querySelectorAll('.' + cls.taskBarMainContainer);
                for (let i: number = 0; i < taskbarElements.length; i++) {
                    taskbarElement = taskbarElements[i as number];
                    currentData = (!data.expanded && data.hasChildRecords) ? data.childRecords[i as number] : currentData;
                    if (isAggregateRow(currentData as IGanttData)) {
                        // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                        continue;
                    }
                    let id: any = this.parent.viewType === 'ResourceView' ?
                        taskbarElement.getAttribute('rowUniqueId') : currentData.ganttProperties.taskId.toString();
                    if (currentData.parentItem && !data.expanded &&
                        currentData.ganttProperties.segments && currentData.ganttProperties.segments.length > 0) {
                        id = this.parent.viewType === 'ResourceView' ?
                            data.ganttProperties.rowUniqueID : data.ganttProperties.taskId.toString();
                    }
                    trElement = this.parent.getRowByID(id);
                    trElement = trElement ? trElement : (taskbarElement.querySelector('.e-gantt-child-taskbar'));
                    if (isNullOrUndefined(trElement) && currentData.ganttProperties.isMilestone) {
                        trElement = taskbarElement;
                    }
                    if (trElement) {
                        const segmentElements: NodeListOf<Element> = trElement.querySelectorAll('.e-segmented-taskbar');
                        if (segmentElements && segmentElements.length > 0) {
                            /* eslint-disable-next-line */
                            let taskContainer: Element =
                                trElement.querySelector(`.e-taskbar-main-container[rowuniqueid="${currentData.ganttProperties.rowUniqueID}"]`) ||
                                trElement;
                            const segmentedTasks: NodeListOf<Element> = taskContainer.querySelectorAll('.e-segmented-taskbar');
                            for (let i: number = 0; i < segmentedTasks.length; i++) {
                                taskbarElement = segmentedTasks[i as number];
                                this.customizeTaskbars(currentData, segmentedTasks[i as number], taskbarElement);
                            }
                        } else {
                            this.customizeTaskbars(currentData, trElement, taskbarElement);
                        }
                    }
                }
            }
            else {
                const taskbarElement: Element = trElement.querySelector('.' + cls.taskBarMainContainer);
                if (trElement) {
                    this.customizeTaskbars(currentData, trElement, taskbarElement);
                }
            }
        }
        else {
            taskbarElement =  trElement;
            if (trElement) {
                this.customizeTaskbars(data, trElement, taskbarElement);
            }
        }
    }

    /**
     * To trigger query taskbar info event.
     *
     * @returns {void}
     * @private
     */
    public triggerQueryTaskbarInfo(): void {
        if (!this.parent.queryTaskbarInfo) {
            return;
        }
        const length: number = this.parent.enableImmutableMode ?
            this.refreshedTr.length : this.ganttChartTableBody.querySelectorAll('tr').length;
        let trElement: Element;
        let data: IGanttData;
        for (let index: number = 0; index < length; index++) {
            trElement = this.parent.enableImmutableMode ? this.refreshedTr[index as number] : this.ganttChartTableBody.querySelectorAll('tr')[index as number];
            data = this.refreshedData.length > 0 ? this.refreshedData[index as number] : this.parent.currentViewData[index as number];
            if (isAggregateRow(data as IGanttData)) {
                // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                continue;
            }
            const segmentLength: number = !isNullOrUndefined(data.ganttProperties.segments) && data.ganttProperties.segments.length;
            if (segmentLength > 0) {
                for (let i: number = 0; i < segmentLength; i++) {
                    const segmentedTasks: HTMLCollectionOf<HTMLElement> =
                        trElement.getElementsByClassName('e-segmented-taskbar') as HTMLCollectionOf<HTMLElement>;
                    const segmentElement: HTMLElement = segmentedTasks[i as number] as HTMLElement;
                    this.triggerQueryTaskbarInfoByIndex(segmentElement, data);
                }
            } else if (trElement) {
                this.triggerQueryTaskbarInfoByIndex(trElement, data);
            }
        }
    }

    public triggerQueryTaskbarInfoForWindow(startIndex: number): void {
        if (!this.parent.queryTaskbarInfo) { return; }
        const trs: NodeListOf<Element> = this.ganttChartTableBody.querySelectorAll('tr');
        for (let index: number = 0; index < trs.length; index++) {
            const absIndex: number = startIndex + index;
            const data: IGanttData = this.parent.currentViewData[absIndex as number];
            if (!data) { continue; }
            const trElement: Element = trs[index as number];
            if (this.parent.enableMultiTaskbar && data.hasChildRecords) {
                const segmentElements: NodeListOf<Element> = trElement.querySelectorAll('.e-gantt-child-taskbar');
                if (segmentElements.length > 0) {
                    for (let j: number = 0; j < segmentElements.length; j++) {
                        this.triggerQueryTaskbarInfoByIndex(segmentElements[j as number], data);
                    }
                } else {
                    this.triggerQueryTaskbarInfoByIndex(trElement, data);
                }
            } else {
                this.triggerQueryTaskbarInfoByIndex(trElement, data);
            }
        }
    }
}
