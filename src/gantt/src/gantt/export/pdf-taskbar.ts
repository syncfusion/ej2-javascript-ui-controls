import {
    PointF, PdfColor, PdfStringLayouter, PdfStringLayoutResult, PdfPage, PdfSection, PdfGraphics, PdfPen, PdfBrush, PdfSolidBrush,
    RectangleF, SizeF, PdfFont, PdfStandardFont, PdfFontStyle, PdfFontFamily, PdfStringFormat, PdfVerticalAlignment,
    PdfTextAlignment, PdfWordWrapType, PdfDashStyle, PdfPath, PdfBitmap, PdfBrushes, PdfLinearGradientBrush
} from '@syncfusion/ej2-pdf-export';
import { TimelineDetails, TaskLabel, IIndicator, Image, ILabel, ITemplateDetails, ITaskData, IGanttStyle, ITaskSegmentStyles } from './../base/interface';
import { Gantt } from '../base/gantt';
import { pixelToPoint, pointToPixel, IBaselineDescriptor, getBaselineDescriptor, isBaselineVisible } from '../base/utils';
import { isNullOrUndefined } from '@syncfusion/ej2-base';

/**
 * @hidden
 */
export class PdfGanttTaskbarCollection {
    public endDate?: Date;
    /** Defines the duration of task. */
    public duration?: number;
    /** Defines the duration unit of task. */
    public durationUnit?: string;
    /** Defines the task is auto schedule-able or not. */
    public isAutoSchedule?: boolean;
    /** Defines the task is milestone or not. */
    public isMilestone?: boolean;
    /** Defines the row is an aggregate (summary) row whose chart cell stays empty. */
    public isAggregateRow?: boolean;
    /** Represents the primary baseline start date. */
    public baselineStartDate?: Date;
    /** Represents the primary baseline end date. */
    public baselineEndDate?: Date;
    /** Represents the primary baseline duration. */
    public baselineDuration?: number;
    /** Represents the primary baseline left position. */
    public baselineLeft?: number;
    /** Represents the primary baseline width. */
    public baselineWidth?: number;
    /** Represents the start date for baseline 1. */
    public baselineStartDate1?: Date;
    /** Represents the end date for baseline 1. */
    public baselineEndDate1?: Date;
    /** Represents the computed left position for baseline 1. */
    public baseline1Left?: number;
    /** Represents the computed width for baseline 1. */
    public baseline1Width?: number;
    /** Represents the duration for baseline 1. */
    public baselineDuration1?: number;
    /** Represents the start date for baseline 2. */
    public baselineStartDate2?: Date;
    /** Represents the end date for baseline 2. */
    public baselineEndDate2?: Date;
    /** Represents the computed left position for baseline 2. */
    public baseline2Left?: number;
    /** Represents the computed width for baseline 2. */
    public baseline2Width?: number;
    /** Represents the duration for baseline 2. */
    public baselineDuration2?: number;
    /** Represents the start date for baseline 3. */
    public baselineStartDate3?: Date;
    /** Represents the end date for baseline 3. */
    public baselineEndDate3?: Date;
    /** Represents the computed left position for baseline 3. */
    public baseline3Left?: number;
    /** Represents the computed width for baseline 3. */
    public baseline3Width?: number;
    /** Represents the duration for baseline 3. */
    public baselineDuration3?: number;
    /** Represents the start date for baseline 4. */
    public baselineStartDate4?: Date;
    /** Represents the end date for baseline 4. */
    public baselineEndDate4?: Date;
    /** Represents the computed left position for baseline 4. */
    public baseline4Left?: number;
    /** Represents the computed width for baseline 4. */
    public baseline4Width?: number;
    /** Represents the duration for baseline 4. */
    public baselineDuration4?: number;
    /** Represents the start date for baseline 5. */
    public baselineStartDate5?: Date;
    /** Represents the end date for baseline 5. */
    public baselineEndDate5?: Date;
    /** Represents the computed left position for baseline 5. */
    public baseline5Left?: number;
    /** Represents the computed width for baseline 5. */
    public baseline5Width?: number;
    /** Represents the duration for baseline 5. */
    public baselineDuration5?: number;
    /** Defines the task baselineHeight . */
    public baselineHeight: number = 8;
    /** Defines the left of task.
     *
     * @hidden
     */
    public left?: number;
    /** Defines the progress of task. */
    public progress?: number;
    /** Defines the progress width of task. */
    public progressWidth?: number;
    /** Defines the autostart date of task. */
    public autoStartDate?: Date;
    /** Defines the autoent date of task. */
    public autoEndDate?: Date;
    /** Defines the start date of task. */
    public startDate?: Date;
    /** Defines the id of task. */
    public taskId?: string;
    /** Defines the parent id of task. */
    public parentId?: string;
    /** Defines the name of task. */
    public taskName?: string;
    /** Defines the width of task. */
    public width?: number;
    /** Defines the unique id of task. */
    public uniqueID?: string;
    /** Defines the total progress of task. */
    public totalProgress?: number;
    /** Defines the total duration of task. */
    public totalDuration?: number;
    /**
     * @private
     */
    public unscheduledTaskBy?: string;
    /**
     * @private
     */
    public unscheduleStarteDate?: Date;
    /**
     * @private
     */
    public unscheduleEndDate?: Date;
    public isParentTask?: boolean;
    public isScheduledTask?: boolean;
    public rollupTaskbars?: PdfRollupTaskbarDescriptor[];
    public height: number;
    public fontFamily: PdfFontFamily;
    public gridLineColor: PdfColor;
    public progressFontColor: PdfColor;
    public taskColor: PdfColor;
    public baselineColor: PdfColor;
    public splitLineBackground: PdfColor;
    public unscheduledTaskBarColor: PdfColor;
    public manualParentBackground: PdfColor;
    public manualParentProgress: PdfColor;
    public manualChildBackground: PdfColor;
    public manualChildProgress: PdfColor;
    public manuallineColor: PdfColor;
    public manualParentBorder: PdfColor;
    public manualChildBorder: PdfColor
    public baselineBorderColor: PdfColor;
    public taskSegmentStyles : ITaskSegmentStyles[];
    public baselineTop: number;
    public labelColor: PdfColor;
    public taskBorderColor: PdfColor;
    public progressColor: PdfColor;
    public milestoneColor: PdfColor;
    public taskbar: PdfGanttTaskbarCollection[];
    public parent: Gantt;
    public segment: ITaskData[] = [];
    public isSpliterTask: boolean;
    public isInactive: boolean;
    public segmentCollection: ITaskData[] = [];
    public isCompleted: boolean;
    public isCompletedAutotask: boolean;
    public isCompletedBaseline: boolean;
    public isCompletedBaseline1: boolean;
    public isCompletedBaseline2: boolean;
    public isCompletedBaseline3: boolean;
    public isCompletedBaseline4: boolean;
    public isCompletedBaseline5: boolean;
    public autoWidth?: number;
    public autoLeft?: number;
    public indicators: IIndicator[];
    public labelSettings: ILabel;
    public taskbarTemplate: ITemplateDetails;
    public previousWidthofLeftValue: number;
    public previousWidthofLeftImage: number;
    public totalLeftWidth: number;
    public previousWidthofRightValue: number;
    public previousWidthofRightImage: number;
    public remainString: string;
    public stringLeft: number;
    /** Vertical stacking distance between consecutive baseline bars (multiple baseline feature). */
    public multipleBaselineSpacing: number = 2;
    /**
     * @private
     */
    public leftTaskLabel: TaskLabel = {};
    /**
     * @private
     */
    public rightTaskLabel: TaskLabel = {};
    public taskLabel: string;
    public startPage: number = -1;
    public endPage: number = -1;
    public isStartPoint: boolean;
    public taskStartPoint: PointF;
    private pageDetailedWidth: number = 0;
    private defaultFontSize: number = 9;
    private spaceBetweenImageAndValue: number = 8;
    public add(): PdfGanttTaskbarCollection {
        return new PdfGanttTaskbarCollection(this.parent);
    }
    constructor(parent?: Gantt) {
        this.parent = parent;
    }
    /**
     * @param {PdfPage} page .
     * @returns {PdfPage} .
     * Get the next PDF page
     */
    private GetNextPage(page: PdfPage): PdfPage {
        const section: PdfSection = page.section;
        const index: number = section.indexOf(page);
        let nextPage: PdfPage = null;
        if (index === section.count - 1) {
            nextPage = (section.add() as PdfPage);
        } else {
            nextPage = (section.getPages()[index + 1] as PdfPage);
        }
        return nextPage;
    }
    public isAutoFit(): boolean {
        return ((this.parent.pdfExportModule && this.parent.pdfExportModule.helper.exportProps &&
            this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings &&
            this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings.isFitToWidth) ||
            this.parent.timelineModule.isZoomedToFit) ? true : false;
    }
    private safeDrawString(
        taskbar: PdfGanttTaskbarCollection,
        taskGraphics: PdfGraphics,
        customizedFont: PdfFont,
        customizedFontColor: PdfPen,
        customizedFontBrush: PdfBrush,
        startPointX: number,
        startPointY: number,
        pixelToPointWidth: number,
        pixelToPointHeight: number,
        progressFormat: PdfStringFormat
    ): void {
        if (!isNullOrUndefined(taskbar.taskbarTemplate.value)) {
            taskGraphics.drawString(
                taskbar.taskbarTemplate.value,
                customizedFont,
                customizedFontColor,
                customizedFontBrush,
                startPointX,
                startPointY,
                pixelToPointWidth,
                pixelToPointHeight,
                progressFormat
            );
        }
    }
    private drawIndicators(
        page: PdfPage,
        taskGraphics: PdfGraphics,
        startPoint: PointF,
        detail: TimelineDetails,
        cumulativeWidth: number,
        rowHeight: number,
        adjustHeight: number,
        font: PdfFont,
        taskbar: PdfGanttTaskbarCollection
    ): void {
        if (!isNullOrUndefined(taskbar.indicators) && taskbar.indicators.length > 0) {
            taskbar.indicators.map((items: IIndicator, index: number) => {
                const currendate: Date = this.parent.dateValidationModule.getDateFromFormat(items.date, true);
                if (detail.startDate <= currendate && currendate <= detail.endDate) {
                    const leftValue: number = this.parent.chartRowsModule.getIndicatorleft(items.date);
                    if (!isNullOrUndefined(items.base64)) {
                        const image: PdfBitmap = new PdfBitmap(items.base64);
                        const imageSize: number = 10;
                        const indicatorFormat: PdfStringFormat = new PdfStringFormat();
                        indicatorFormat.wordWrap = PdfWordWrapType.None;
                        if (this.isAutoFit()) {
                            taskGraphics.drawImage(image, (startPoint.x + (leftValue - cumulativeWidth) + 0.5 + 10) -
                            this.parent.perDayWidth / 2, startPoint.y + adjustHeight, imageSize, imageSize);
                            const state: any = taskGraphics.save();
                            taskGraphics.setClip(new RectangleF(startPoint.x, startPoint.y, page['contentWidth'], rowHeight));
                            taskGraphics.drawString(items.name, font, null, PdfBrushes.Black,
                                                    (startPoint.x + (leftValue - cumulativeWidth) + 0.5 + 15 + imageSize) -
                                this.parent.perDayWidth / 2, startPoint.y + adjustHeight, indicatorFormat);
                            taskGraphics.restore(state);
                        }
                        else {
                            taskGraphics.drawImage(image, startPoint.x + pixelToPoint(leftValue - cumulativeWidth) + 0.5 + 10,
                                                   startPoint.y + adjustHeight, imageSize, imageSize);
                            const state: any = taskGraphics.save();
                            taskGraphics.setClip(new RectangleF(startPoint.x, startPoint.y, page['contentWidth'], rowHeight));
                            taskGraphics.drawString(items.name, font, null, PdfBrushes.Black, startPoint.x +
                            pixelToPoint(leftValue - cumulativeWidth) + 0.5 + 15 + imageSize, startPoint.y +
                            adjustHeight, indicatorFormat);
                            taskGraphics.restore(state);
                        }
                    }
                }
            });
        }
    }
    private isBaselineVisible(index: number): boolean {
        return isBaselineVisible(this.parent.baselineVisibility, index);
    }
    /**
     * Resolves the active baseline descriptors for a task in render order (primary, 1, 2, 3, 4, 5).
     * Uses the shared baseline field helper so UI and export stay aligned.
     *
     * @param {PdfGanttTaskbarCollection} taskbar .
     * @returns {IBaselineDescriptor[]} .
     * @private
     */
    private getBaselineDescriptors(taskbar: PdfGanttTaskbarCollection): IBaselineDescriptor[] {
        const descriptors: IBaselineDescriptor[] = [];
        for (let baselineIndex: number = 0; baselineIndex <= 5; baselineIndex++) {
            const descriptor: IBaselineDescriptor = getBaselineDescriptor(taskbar as unknown as ITaskData, baselineIndex);
            if (descriptor.startDate && descriptor.endDate &&
                this.isBaselineVisible(baselineIndex)) {
                descriptors.push(descriptor);
            }
        }
        return descriptors;
    }
    /**
     * Gets the offset (in points, from the taskbar top) at which baselines start.
     * A manual parent taskbar is drawn 10pt below its row top and is 12px high, so its baselines
     * must start below that bar instead of below `taskbar.height`.
     *
     * @param {PdfGanttTaskbarCollection} taskbar .
     * @returns {number} The baseline start offset in points.
     * @private
     */
    private getBaselineStartOffset(taskbar: PdfGanttTaskbarCollection): number {
        if (!taskbar.isAutoSchedule && taskbar.isParentTask) {
            return 10 + pixelToPoint(12 + 3);
        }
        return pixelToPoint(taskbar.height + 3);
    }
    /**
     * Computes the vertical layout for one baseline bar slot.
     *
     * @param {PdfGanttTaskbarCollection} taskbar .
     * @param {number} baselines .
     * @param {number} baselineSlot .
     * @param {number} adjustHeight .
     * @returns {Object} The y offset and height for the baseline slot.
     * @private
     */
    private getBaselineVerticalLayout(
        taskbar: PdfGanttTaskbarCollection, baselines: number, baselineSlot: number, adjustHeight: number
    ): { yOffset: number; height: number } {
        const baselineTop: number = pointToPixel(adjustHeight + this.getBaselineStartOffset(taskbar));
        const availableHeight: number = Math.max(1, this.parent.rowHeight - baselineTop);
        const baselineHeight: number = Math.min(this.baselineHeight / baselines, availableHeight / baselines);
        const spacing: number = baselines > 1 ?
            Math.min(this.multipleBaselineSpacing, Math.max(0, (availableHeight - (baselineHeight * baselines)) / (baselines - 1))) : 0;
        return {
            yOffset: pixelToPoint(baselineSlot * (baselineHeight + spacing)),
            height: pixelToPoint(baselineHeight)
        };
    }
    /**
     * Draws one baseline bar by reusing the existing single-baseline rendering path.
     * The descriptor supplies the baseline values; every branch mirrors the original
     * baseline code including multi-page continuation and completion state.
     *
     * @param {PdfGraphics} taskGraphics .
     * @param {PointF} startPoint .
     * @param {TimelineDetails} detail .
     * @param {number} cumulativeWidth .
     * @param {PdfGanttTaskbarCollection} taskbar .
     * @param {IBaselineDescriptor} descriptor .
     * @param {PdfPen} baselinePen .
     * @param {PdfBrush} baselineBrush .
     * @param {number} adjustHeight .
     * @param {number} pageIndex .
     * @param {number} baselines .
     * @param {number} baselineSlot .
     * @returns {void}
     * @private
     */
    private drawBaselineBar(
        taskGraphics: PdfGraphics, startPoint: PointF, detail: TimelineDetails, cumulativeWidth: number,
        taskbar: PdfGanttTaskbarCollection, descriptor: IBaselineDescriptor, baselinePen: PdfPen,
        baselineBrush: PdfBrush, adjustHeight: number, pageIndex: number, baselines: number, baselineSlot: number
    ): void {
        const baselineLayout: { yOffset: number; height: number } =
            this.getBaselineVerticalLayout(taskbar, baselines, baselineSlot, adjustHeight);
        const baselineTop: number = adjustHeight + this.getBaselineStartOffset(taskbar) + baselineLayout.yOffset;
        if (detail.startDate <= descriptor.startDate && descriptor.endDate <= detail.endDate) {
            if (descriptor.index === 0 && !this.isStartPoint) {
                this.taskStartPoint = Object.assign({}, startPoint);
                this.isStartPoint = true;
            }
            if (this.isAutoFit()) {
                taskGraphics.drawRectangle(
                    baselinePen, baselineBrush, startPoint.x + (descriptor.left - cumulativeWidth) + 0.5,
                    startPoint.y + baselineTop, (descriptor.width), baselineLayout.height);
            }
            else {
                taskGraphics.drawRectangle(
                    baselinePen, baselineBrush,
                    startPoint.x + pixelToPoint(descriptor.left - cumulativeWidth) + 0.5,
                    startPoint.y + baselineTop, pixelToPoint(descriptor.width), baselineLayout.height);
            }
            this.setBaselineCompletionState(descriptor, true);
            if (descriptor.index === 0) {
                this.startPage = pageIndex;
                this.endPage = pageIndex;
            }
        }
        else if (detail.startDate <= descriptor.startDate && detail.endDate >= descriptor.startDate &&
            (descriptor.endDate >= detail.endDate)) {
            if (descriptor.index === 0 && !this.isStartPoint) {
                this.taskStartPoint = Object.assign({}, startPoint);
                this.isStartPoint = true;
            }
            const width: number = descriptor.width;
            let renderWidth: number = 0;
            renderWidth = (detail.totalWidth - (descriptor.left - cumulativeWidth));
            if (width < renderWidth) {
                renderWidth = width;
            }
            if (this.isAutoFit()) {
                taskGraphics.drawRectangle(
                    baselinePen, baselineBrush,
                    startPoint.x + (descriptor.left - cumulativeWidth) + 0.5,
                    startPoint.y + baselineTop, (renderWidth), baselineLayout.height);
            }
            else {
                taskGraphics.drawRectangle(
                    baselinePen, baselineBrush,
                    startPoint.x + pixelToPoint(descriptor.left - cumulativeWidth) + 0.5,
                    startPoint.y + baselineTop, pixelToPoint(renderWidth), baselineLayout.height);
            }
            this.subtractBaselineWidth(descriptor, renderWidth);
            this.resetBaselineLeft(descriptor);
            this.setBaselineCompletionState(descriptor, false);
            if (descriptor.index === 0) {
                this.startPage = pageIndex;
            }
        }
        else if (descriptor.endDate <= detail.endDate && detail.startDate <= descriptor.endDate &&
            !this.getBaselineCompletionState(descriptor)) {
            if (this.isAutoFit()) {
                taskGraphics.drawRectangle(
                    baselinePen, baselineBrush,
                    startPoint.x + (descriptor.left + 0.5),
                    startPoint.y + baselineTop, (descriptor.width), baselineLayout.height);
            }
            else {
                taskGraphics.drawRectangle(
                    baselinePen, baselineBrush,
                    startPoint.x + pixelToPoint(descriptor.left + 0.5),
                    startPoint.y + baselineTop, pixelToPoint(descriptor.width), baselineLayout.height);
            }
            this.setBaselineCompletionState(descriptor, true);
            if (descriptor.index === 0) {
                this.endPage = pageIndex;
            }
        }
        else if (descriptor.startDate < detail.startDate && descriptor.endDate > detail.endDate) {
            if (this.isAutoFit()) {
                taskGraphics.drawRectangle(
                    baselinePen, baselineBrush,
                    startPoint.x + (descriptor.left) + 0.5, startPoint.y + baselineTop,
                    (detail.totalWidth), baselineLayout.height);
            }
            else {
                taskGraphics.drawRectangle(
                    baselinePen, baselineBrush, startPoint.x + pixelToPoint(descriptor.left) + 0.5,
                    startPoint.y + baselineTop, pixelToPoint(detail.totalWidth), baselineLayout.height);
            }
            this.setBaselineCompletionState(descriptor, false);
            this.subtractBaselineWidth(descriptor, detail.totalWidth);
        }
    }
    /**
     * Subtracts the rendered width from the persisted baseline width of the given descriptor.
     *
     * @param {IBaselineDescriptor} descriptor .
     * @param {number} renderWidth .
     * @returns {void}
     * @private
     */
    private subtractBaselineWidth(descriptor: IBaselineDescriptor, renderWidth: number): void {
        if (descriptor.index === 0) {
            this.baselineWidth -= renderWidth;
        } else if (descriptor.index === 1) {
            this.baseline1Width -= renderWidth;
        } else if (descriptor.index === 2) {
            this.baseline2Width -= renderWidth;
        } else if (descriptor.index === 3) {
            this.baseline3Width -= renderWidth;
        } else if (descriptor.index === 4) {
            this.baseline4Width -= renderWidth;
        } else {
            this.baseline5Width -= renderWidth;
        }
    }
    /**
     * Resets the persisted baseline left of the given descriptor to zero.
     *
     * @param {IBaselineDescriptor} descriptor .
     * @returns {void}
     * @private
     */
    private resetBaselineLeft(descriptor: IBaselineDescriptor): void {
        if (descriptor.index === 0) {
            this.baselineLeft = 0;
        } else if (descriptor.index === 1) {
            this.baseline1Left = 0;
        } else if (descriptor.index === 2) {
            this.baseline2Left = 0;
        } else if (descriptor.index === 3) {
            this.baseline3Left = 0;
        } else if (descriptor.index === 4) {
            this.baseline4Left = 0;
        } else {
            this.baseline5Left = 0;
        }
    }
    /**
     * Reads the persisted completion state of the given descriptor.
     *
     * @param {IBaselineDescriptor} descriptor .
     * @returns {boolean} .
     * @private
     */
    private getBaselineCompletionState(descriptor: IBaselineDescriptor): boolean {
        if (descriptor.index === 0) {
            return this.isCompletedBaseline;
        } else if (descriptor.index === 1) {
            return this.isCompletedBaseline1;
        } else if (descriptor.index === 2) {
            return this.isCompletedBaseline2;
        } else if (descriptor.index === 3) {
            return this.isCompletedBaseline3;
        } else if (descriptor.index === 4) {
            return this.isCompletedBaseline4;
        } else {
            return this.isCompletedBaseline5;
        }
    }
    /**
     * Writes the persisted completion state of the given descriptor.
     *
     * @param {IBaselineDescriptor} descriptor .
     * @param {boolean} value .
     * @returns {void}
     * @private
     */
    private setBaselineCompletionState(descriptor: IBaselineDescriptor, value: boolean): void {
        if (descriptor.index === 0) {
            this.isCompletedBaseline = value;
        } else if (descriptor.index === 1) {
            this.isCompletedBaseline1 = value;
        } else if (descriptor.index === 2) {
            this.isCompletedBaseline2 = value;
        } else if (descriptor.index === 3) {
            this.isCompletedBaseline3 = value;
        } else if (descriptor.index === 4) {
            this.isCompletedBaseline4 = value;
        } else {
            this.isCompletedBaseline5 = value;
        }
    }
    /**
     * Draw the taskbar, chart back ground
     *
     * @private
     */
    /* eslint-disable */
    public drawTaskbar(page: PdfPage, startPoint: PointF, detail: TimelineDetails, cumulativeWidth: number, rowHeight: number, taskbar: PdfGanttTaskbarCollection,lineWidth:number,currentPageIndex:number): boolean {
        // Guard: Skip rendering for aggregate row placeholders
        // Aggregate rows in the chart are empty (no taskbars) but reserve space for alignment
        if ((taskbar as any).isAggregateRow === true) {
            return false;
        }
        let taskGraphics: PdfGraphics = page.graphics;
        let isNextPage: boolean = false;
        const pageSize: SizeF = page.getClientSize();
        const yPoint: number = startPoint.y + rowHeight;
        let count: number = currentPageIndex;
        //code for while current pdf page is exceed
        if (yPoint > pageSize.height) {
            page = this.GetNextPage(page);
            page['contentWidth'] = (this.isAutoFit()) ? pointToPixel(detail.endPoint - detail.startPoint) : detail.endPoint - detail.startPoint;
            taskGraphics = page.graphics;
            startPoint.y = 0;
           this.parent.pdfExportModule.gantt.currentPage = this.parent.pdfExportModule.gantt.currentPage + 1;
           this.parent.pdfExportModule.gantt.eventMarker.renderHeight = this.parent.pdfExportModule.gantt.layouter.pageHeightCollection[this.parent.pdfExportModule.gantt.currentPage].totalHeight;
            if (this.parent.pdfExportModule.gantt.enableHeader) {
                this.parent.pdfExportModule.gantt.chartHeader.drawPageTimeline(page, startPoint, detail ,this.parent.pdfExportModule.gantt.currentPage);
                startPoint.y = this.parent.pdfExportModule.gantt.layouter.headerHeight;
            }
            isNextPage = true;
        }
        this.drawLeftLabel(page, startPoint, detail, cumulativeWidth ,taskbar);
        //Draw Taskbar
        let font: PdfFont = new PdfStandardFont(this.fontFamily, this.defaultFontSize, PdfFontStyle.Regular);
        let fontColor: PdfPen = null;
        const fontBrush: PdfBrush = new PdfSolidBrush(this.progressFontColor);
        let customizedFont : PdfFont;
        let customizedFontBrush : PdfBrush;
        let customizedFontColor : PdfPen;
        customizedFont = font;
        if (!isNullOrUndefined(taskbar.taskbarTemplate.value) && taskbar.taskbarTemplate.fontStyle && taskbar.taskbarTemplate.fontStyle.fontFamily && taskbar.taskbarTemplate.fontStyle.fontSize) {
            customizedFont = new PdfStandardFont(taskbar.taskbarTemplate.fontStyle.fontFamily, taskbar.taskbarTemplate.fontStyle.fontSize, taskbar.taskbarTemplate.fontStyle.fontStyle)
        }
        customizedFontBrush = !isNullOrUndefined(taskbar.taskbarTemplate.value) && taskbar.taskbarTemplate.fontStyle && taskbar.taskbarTemplate.fontStyle.fontColor
            ? new PdfSolidBrush(taskbar.taskbarTemplate.fontStyle.fontColor)
            : fontBrush;
        customizedFontColor = !isNullOrUndefined(taskbar.taskbarTemplate.value) && taskbar.taskbarTemplate.fontStyle && taskbar.taskbarTemplate.fontStyle.fontBrush
            ? new PdfPen(taskbar.taskbarTemplate.fontStyle.fontBrush)
            : fontColor;
        if (!isNullOrUndefined(this.parent.pdfExportModule['helper']['exportProps'].ganttStyle) &&
            this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font) {
            font = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font;
        }
        let taskLabelFont : PdfFont;
        let taskLabelFontBrush : PdfBrush;
        const ganttStyle: IGanttStyle = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle;
        const taskLabelSettings: ITemplateDetails = this.labelSettings.taskLabel;
        if (taskLabelSettings.fontStyle.fontSize || taskLabelSettings.fontStyle.fontFamily || taskLabelSettings.fontStyle.fontStyle) {
            const fontFamily: PdfFontFamily = (taskLabelSettings.fontStyle && taskLabelSettings.fontStyle.fontFamily) ?
            taskLabelSettings.fontStyle.fontFamily : (this.fontFamily || PdfFontFamily.Helvetica);
            const fontSize: number = (taskLabelSettings.fontStyle && taskLabelSettings.fontStyle.fontSize) ? taskLabelSettings.fontStyle.fontSize : this.defaultFontSize;
            const fontStyle: PdfFontStyle = (taskLabelSettings.fontStyle &&
                typeof taskLabelSettings.fontStyle.fontStyle === 'string')
                ? this.parent.pdfExportModule.helper['getFontStyle'](taskLabelSettings.fontStyle.fontStyle)
                : (taskLabelSettings.fontStyle && taskLabelSettings.fontStyle.fontStyle)
                    ? taskLabelSettings.fontStyle.fontStyle
                    : PdfFontStyle.Regular;
            const taskFont: PdfFont = new PdfStandardFont(fontFamily, fontSize, fontStyle);
            taskLabelFont = taskFont;
        }
        else if(ganttStyle && ganttStyle.label && ganttStyle.label.fontBrush) {
            taskLabelFontBrush =  new PdfSolidBrush(ganttStyle.label.fontBrush);
        }
        else{
            taskLabelFont = font;
        }
        taskLabelFontBrush = taskbar.labelSettings.taskLabel.fontStyle.fontColor
                            ? new PdfSolidBrush(taskbar.labelSettings.taskLabel.fontStyle.fontColor)
                            : (ganttStyle && ganttStyle.label && ganttStyle.label.fontColor
                                ? new PdfSolidBrush(ganttStyle.label.fontColor)
                                : fontBrush);
        if(!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) && (!isNullOrUndefined(ganttStyle.label.fontBrush))){
            fontColor = new PdfPen(ganttStyle.label.fontBrush);
        }
        if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) && (!isNullOrUndefined(ganttStyle.label.fontSize)
            || !isNullOrUndefined(ganttStyle.label.fontStyle) ||
            !isNullOrUndefined(ganttStyle.label.fontFamily))) {
            taskLabelFont = this.getPdfFont(ganttStyle);
        }
        let progressFormat: PdfStringFormat = new PdfStringFormat();
        progressFormat.lineAlignment = PdfVerticalAlignment.Middle;
        progressFormat.alignment = PdfTextAlignment.Right;
        let isLabelString: boolean = false;
        let updatedWidth: number;
        if (!isNullOrUndefined(this.taskLabel) && (/^[a-zA-Z0-9]/.test(this.taskLabel))){
            if (this.taskLabel === '0' || this.taskLabel === '0%') {
                updatedWidth = this.width;
                progressFormat.alignment = PdfTextAlignment.Left;
            }
        }
        if ((!isNullOrUndefined(this.taskLabel) && (/^[a-zA-Z]/.test(this.taskLabel))) || (!isNullOrUndefined(taskbar.taskbarTemplate.value)) ){
            isLabelString = true;
            progressFormat.alignment = PdfTextAlignment.Left;
        }
        if(!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label)&& !isNullOrUndefined(ganttStyle.label.format) ){
            progressFormat = ganttStyle.label.format;
        }
        let taskLabelPadding: { left: number; right: number; top: number; bottom: number } = { left: 0, right: 0, top: 0, bottom: 0 };
        if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) &&
            !isNullOrUndefined(ganttStyle.label.padding)) {
                taskLabelPadding = ganttStyle.label.padding;
        }
        let pageIndex: number = -1;
        const baselinePen: PdfPen = new PdfPen(taskbar.baselineBorderColor);
        const baselineBrush: PdfBrush = new PdfSolidBrush(taskbar.baselineColor);
        const template : ITemplateDetails = taskbar.taskbarTemplate;
        let renderedBaseline: boolean = false;
        if (!taskbar.isMilestone) {
            let taskbarPen: PdfPen = new PdfPen(taskbar.taskBorderColor);
            let taskBrush: PdfBrush = new PdfSolidBrush(taskbar.taskColor);
            if (this.isInactive) {
                const base: PdfColor = taskbar.taskColor;
                const light: PdfColor = new PdfColor(
                    Math.round((base['redColor'] + 255) / 2),
                    Math.round((base['greenColor'] + 255) / 2),
                    Math.round((base['blueColor'] + 255) / 2)
                );
                taskbarPen = new PdfPen(taskbar.taskBorderColor);
                taskBrush = new PdfSolidBrush(light);
            }
            const lighten: Function = (color: PdfColor): PdfColor => this.isInactive ? new PdfColor(
                Math.round((color['redColor'] + 255) / 2),
                Math.round((color['greenColor'] + 255) / 2),
                Math.round((color['blueColor'] + 255) / 2)) : color;
            const manualParentBorderPen = new PdfPen(lighten(taskbar.manualParentBorder));
            const manualChildBorderPen = new PdfPen(lighten(taskbar.manualChildBorder))
            const manualTaskbarPen: PdfPen = new PdfPen(taskbar.manuallineColor);
            const manualParentPen: PdfPen = new PdfPen(lighten(taskbar.manualParentProgress));
            const manualline:PdfPen =new PdfPen(taskbar.manuallineColor)
            const manuallineBrush : PdfBrush = new PdfSolidBrush(taskbar.manuallineColor);
            const splitline:PdfPen =new PdfPen(taskbar.splitLineBackground);
            const manualBrush: PdfBrush = new PdfSolidBrush(lighten(taskbar.manualParentBackground));
            const manualChildBrush: PdfBrush = new PdfSolidBrush(lighten(taskbar.manualChildBackground));
            const manualChildProgressBrush: PdfBrush = new PdfSolidBrush(lighten(taskbar.manualChildProgress));
            const manualProgressBrush: PdfBrush = new PdfSolidBrush(lighten(taskbar.manualParentProgress));
            let progressPen: PdfPen = new PdfPen(taskbar.progressColor);
            let progressBrush: PdfBrush = new PdfSolidBrush(taskbar.progressColor);
            if (this.isInactive) {
                const pBase: PdfColor = taskbar.progressColor;
                const pLight: PdfColor = new PdfColor(
                    Math.round((pBase['redColor'] + 255) / 2),
                    Math.round((pBase['greenColor'] + 255) / 2),
                    Math.round((pBase['blueColor'] + 255) / 2)
                );
                progressPen = new PdfPen(pLight);
                progressBrush = new PdfSolidBrush(pLight);
            }
            const adjustHeightforTaskbar: number = pixelToPoint((this.parent.rowHeight - this.height) / 2.0);
            const adjustHeightforBaseline: number = pixelToPoint((this.parent.rowHeight - this.height) / 4.5);
            const adjustHeight = this.parent.renderBaseline ? adjustHeightforBaseline : adjustHeightforTaskbar;
            pageIndex = page.section.indexOf(page);
            const startDate: Date = isNullOrUndefined(this.unscheduleStarteDate) ? this.startDate : this.unscheduleStarteDate;
            const endDate: Date = isNullOrUndefined(this.unscheduleEndDate) ? this.endDate : this.unscheduleEndDate;
            const imageSize = 10;
            //Task start and end date both are in the range of header split up start and end date
            if (detail.startDate <= startDate && endDate <= detail.endDate) {
                if (!this.isStartPoint) {
                    this.taskStartPoint = Object.assign({}, startPoint);
                    this.isStartPoint = true;
                }
                if (!this.isScheduledTask && this.unscheduledTaskBy === 'duration') {
                    let brush1: PdfLinearGradientBrush;
                    let brush2: PdfLinearGradientBrush;
                    if (this.isAutoFit()) {
                        brush1 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + (this.left - cumulativeWidth) + 0.5 + (taskbar.width) / 2, 0),
                            new PointF(startPoint.x + (this.left - cumulativeWidth), 0),
                            new PdfColor(taskbar.unscheduledTaskBarColor),
                            new PdfColor(255, 255, 255)
                        );
                        taskGraphics.drawRectangle(brush1, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (taskbar.width), pixelToPoint(taskbar.height));
                        brush2 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + (this.left - cumulativeWidth) + 0.5 + (taskbar.width), 0),
                            new PointF(startPoint.x + (this.left - cumulativeWidth) + (taskbar.width) / 2, 0),
                            new PdfColor(255, 255, 255),
                            new PdfColor(taskbar.unscheduledTaskBarColor)
                        );
                        //Draw rectangle to fill linear gradient color
                        taskGraphics.drawRectangle(brush2, startPoint.x + (this.left - cumulativeWidth) + 0.5 + (taskbar.width) / 2, startPoint.y + adjustHeight, (taskbar.width) / 2, pixelToPoint(taskbar.height));
                        if (template.image || template.value) {
                            let imageWidth: number;
                            if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                imageWidth = taskbar.taskbarTemplate.image[0].width;
                                const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                taskGraphics.drawImage(image, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height));
                            }
                            else {
                                imageWidth = 0;
                            }
                            this.safeDrawString(taskbar, taskGraphics, customizedFont, customizedFontColor, customizedFontBrush, (startPoint.x + (this.left - cumulativeWidth) + 0.5 + imageWidth), (startPoint.y + adjustHeight), pixelToPoint(taskbar.width), pixelToPoint(this.height), progressFormat);
                        }
                    }
                    else {
                        brush1 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + pixelToPoint(taskbar.width) / 2, 0),
                            new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth), 0),
                            new PdfColor(taskbar.unscheduledTaskBarColor),
                            new PdfColor(255, 255, 255)
                        );
                        taskGraphics.drawRectangle(brush1, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.width), pixelToPoint(taskbar.height));
                        brush2 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + pixelToPoint(taskbar.width), 0),
                            new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + pixelToPoint(taskbar.width) / 2, 0),
                            new PdfColor(255, 255, 255),
                            new PdfColor(taskbar.unscheduledTaskBarColor)
                        );
                        //Draw rectangle to fill linear gradient color
                        taskGraphics.drawRectangle(brush2, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + pixelToPoint(taskbar.width) / 2, startPoint.y + adjustHeight, pixelToPoint(taskbar.width) / 2, pixelToPoint(taskbar.height));
                        if (template.image || template.value) {
                            let imageWidth: number;
                            if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                imageWidth = taskbar.taskbarTemplate.image[0].width;
                                const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                taskGraphics.drawImage(image, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height));
                            }
                            else {
                                imageWidth = 0;
                            }
                            this.safeDrawString(
                                taskbar,
                                taskGraphics,
                                customizedFont,
                                customizedFontColor,
                                customizedFontBrush,
                                startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + imageWidth,
                                startPoint.y + adjustHeight,
                                pixelToPoint(taskbar.width),
                                pixelToPoint(this.height),
                                progressFormat
                            );
                        }
                    }
                }

                else if (!this.isScheduledTask && this.unscheduledTaskBy === "endDate"){
                    this.drawUnscheduledTask(taskGraphics, startPoint, cumulativeWidth, adjustHeight);
                }
                else  if (!this.isScheduledTask && this.unscheduledTaskBy !== 'duration') {
                    this.drawUnscheduledTask(taskGraphics, startPoint, cumulativeWidth, adjustHeight);
                } else {
                    if (taskbar.isSpliterTask) {
                        splitline.dashStyle = PdfDashStyle.Dot;
                        if(this.isAutoFit()) {
                            taskGraphics.drawLine(splitline, new PointF(startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + pixelToPoint(taskbar.height / 2)), new PointF((taskbar.width)+startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + pixelToPoint(taskbar.height / 2)))
                        }
                        else {
                            taskGraphics.drawLine(splitline, new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + pixelToPoint(taskbar.height / 2)), new PointF(pixelToPoint(taskbar.width)+startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + pixelToPoint(taskbar.height / 2)))
                        }
                        taskbar.segmentCollection.map((data: any,index: number) => {
                            const segmenttaskbarPen: PdfPen = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfPen(this.taskSegmentStyles[index].taskBorderColor) : taskbarPen;
                            const segmenttaskBrush: PdfBrush = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfSolidBrush(this.taskSegmentStyles[index].taskColor) : taskBrush;
                            if(this.isAutoFit()) {
                                taskGraphics.drawRectangle(segmenttaskbarPen, segmenttaskBrush, startPoint.x + (this.left + data.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (data.width), pixelToPoint(taskbar.height));
                                if (template.image || template.value) {
                                    let imageWidth: number;
                                    if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                        imageWidth = taskbar.taskbarTemplate.image[0].width;
                                        const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                        taskGraphics.drawImage(image, startPoint.x + (this.left + data.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height));
                                    }
                                    else {
                                        imageWidth = 0;
                                    }
                                    this.safeDrawString(
                                        taskbar,
                                        taskGraphics,
                                        customizedFont,
                                        customizedFontColor,
                                        customizedFontBrush,
                                        startPoint.x + (this.left + data.left - cumulativeWidth) + 0.5 + imageWidth,
                                        startPoint.y + adjustHeight,
                                        pixelToPoint(data.width),
                                        pixelToPoint(taskbar.height),
                                        progressFormat
                                    );
                                }
                            }
                            else {
                                taskGraphics.drawRectangle(segmenttaskbarPen, segmenttaskBrush, startPoint.x + pixelToPoint(this.left + data.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(data.width), pixelToPoint(taskbar.height));
                                if (template.image || template.value) {
                                    let imageWidth: number;
                                    if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                        imageWidth = taskbar.taskbarTemplate.image[0].width;
                                        const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                        taskGraphics.drawImage(image, startPoint.x + pixelToPoint(this.left + data.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height));
                                    }
                                    else {
                                        imageWidth = 0;
                                    }
                                    this.safeDrawString(
                                        taskbar,
                                        taskGraphics,
                                        customizedFont,
                                        customizedFontColor,
                                        customizedFontBrush,
                                        startPoint.x + pixelToPoint(this.left + data.left - cumulativeWidth) + 0.5 + imageWidth,
                                        startPoint.y + adjustHeight,
                                        pixelToPoint(data.width),
                                        pixelToPoint(taskbar.height),
                                        progressFormat
                                    );
                                }
                            }
                        })
                    }
                    else if(!taskbar.isAutoSchedule && taskbar.isParentTask){
                        taskGraphics.save();
                        let path: PdfPath = new PdfPath();
                        path.addEllipse(0, 0, 5, 5);
                        if(this.isAutoFit()) {
                            taskGraphics.translateTransform(startPoint.x + (this.left - cumulativeWidth) + 0.5,startPoint.y + adjustHeight -2);
                        }
                        else {
                            taskGraphics.translateTransform(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5,startPoint.y + adjustHeight -2);
                        }
                        taskGraphics.drawPath(manualTaskbarPen, manuallineBrush, path);
                        taskGraphics.restore();

                        let path1: PdfPath = new PdfPath();
                        path1.addEllipse(0, 0, 5, 5);
                        taskGraphics.save();
                        if(this.isAutoFit()) {
                            taskGraphics.translateTransform(startPoint.x + (this.left - cumulativeWidth) + 0.5 +(this.width) ,startPoint.y + adjustHeight -2);
                        }
                        else {
                            taskGraphics.translateTransform(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 +pixelToPoint(this.width) ,startPoint.y + adjustHeight -2);
                        }
                        taskGraphics.drawPath(manualTaskbarPen, manuallineBrush, path1);
                        taskGraphics.restore();
                         manualline.dashStyle = PdfDashStyle.Solid;
                         if(this.isAutoFit()) {
                            taskGraphics.drawLine(manualline, new PointF(startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight), new PointF((taskbar.width)+startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight))
                         }
                         else {
                            taskGraphics.drawLine(manualline, new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight), new PointF(pixelToPoint(taskbar.width)+startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight))
                         }
                    }
                    else if(!taskbar.isAutoSchedule && !taskbar.isParentTask){
                        taskGraphics.save();
                        taskGraphics.setTransparency(0.87);
                        if(this.isAutoFit()) {
                            taskGraphics.drawRectangle(manualChildBorderPen, manualChildBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (taskbar.width), pixelToPoint(taskbar.height));
                        }
                        else {
                            taskGraphics.drawRectangle(manualChildBorderPen, manualChildBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.width), pixelToPoint(taskbar.height));
                        }
                       taskGraphics.restore();
                       if(this.isAutoFit()) {
                        taskGraphics.drawRectangle(null,  manualChildProgressBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (taskbar.progressWidth), pixelToPoint(this.height));
                       }
                       else {
                        taskGraphics.drawRectangle(null,  manualChildProgressBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.progressWidth), pixelToPoint(this.height));
                       }
                    }
                    else {
                         if (this.isAutoFit()) {
                            if (isNullOrUndefined(template.value) && isNullOrUndefined(template.image)) {
                                taskGraphics.drawRectangle(taskbarPen, taskBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (taskbar.width), pixelToPoint(taskbar.height));
                            }
                            else{
                                taskGraphics.drawRectangle(taskbarPen, taskBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (taskbar.width), pixelToPoint(taskbar.height));
                                let imageWidth : number;
                                if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                    imageWidth = taskbar.taskbarTemplate.image[0].width / 2.0;
                                    const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                    taskGraphics.drawImage(image, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + (taskbar.height - taskbar.taskbarTemplate.image[0].height ) / 2.0, (taskbar.taskbarTemplate.image[0].width) / 2.0, (taskbar.taskbarTemplate.image[0].height) / 2.0);
                                }
                                else {
                                    imageWidth = 0;
                                }
                                if (taskbar.taskbarTemplate.value) {
                                    if (isLabelString) {
                                        updatedWidth = this.width;
                                    }
                                    taskGraphics.drawString(taskbar.taskbarTemplate.value, customizedFont, customizedFontColor, customizedFontBrush, startPoint.x + (this.left - cumulativeWidth) + imageWidth, startPoint.y + adjustHeight, (updatedWidth), pixelToPoint(this.height), progressFormat);
                                }
                            }
                        }
                        else {
                            if (isNullOrUndefined(template.value) && isNullOrUndefined(template.image)) {
                                taskGraphics.drawRectangle(taskbarPen, taskBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.width), pixelToPoint(taskbar.height));
                            }
                            else {
                                taskGraphics.drawRectangle(taskbarPen, taskBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.width), pixelToPoint(taskbar.height));
                                let imageWidth : number;
                                if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                    imageWidth = taskbar.taskbarTemplate.image[0].width;
                                    const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                    taskGraphics.drawImage(image, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 1, startPoint.y + adjustHeight + 1 + pixelToPoint((taskbar.height - taskbar.taskbarTemplate.image[0].height) / 2.0), pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height))
                                }
                                else {
                                    imageWidth = 0;
                                }
                                this.safeDrawString(
                                    taskbar,
                                    taskGraphics,
                                    customizedFont,
                                    customizedFontColor,
                                    customizedFontBrush,
                                    startPoint.x + pixelToPoint(this.left - cumulativeWidth) + imageWidth,
                                    startPoint.y + adjustHeight,
                                    pixelToPoint(updatedWidth),
                                    pixelToPoint(this.height),
                                    progressFormat
                                );
                            }
                        }
                    }
                    if (this.isScheduledTask  && !taskbar.isSpliterTask) {
                            if (isNullOrUndefined(template.image) && isNullOrUndefined(template.value)){
                                if (this.isAutoFit() && taskbar.isAutoSchedule) {
                                    taskGraphics.drawRectangle(progressPen, progressBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (taskbar.progressWidth), pixelToPoint(taskbar.height));
                                }
                                else if(taskbar.isAutoSchedule) {
                                    taskGraphics.drawRectangle(progressPen, progressBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.progressWidth), pixelToPoint(taskbar.height));
                                }
                                if (!isNullOrUndefined(this.parent.labelSettings.taskLabel) && !isNullOrUndefined(this.taskLabel)) {
                                    if (this.taskLabel !== '0' && this.taskLabel !== '0%') {
                                        updatedWidth = this.progressWidth;
                                    }
                                    if (isLabelString) {
                                        updatedWidth = this.width;
                                    }
                                    if (this.isAutoFit()) {
                                        taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + (this.left - cumulativeWidth)  - (taskLabelPadding.left + taskLabelPadding.right), startPoint.y + adjustHeight  - (taskLabelPadding.top + taskLabelPadding.bottom), (updatedWidth), pixelToPoint(this.height), progressFormat);
                                    }
                                    else {
                                        taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) - (taskLabelPadding.left + taskLabelPadding.right), startPoint.y + adjustHeight  - (taskLabelPadding.top + taskLabelPadding.bottom), pixelToPoint(updatedWidth), pixelToPoint(this.height), progressFormat);
                                    }
                                }
                            }
                        }
                    else if(taskbar.isSpliterTask){
                        taskbar.segment.map((data: any ,index: number) => {
                            const segmentprogressPen: PdfPen = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfPen(this.taskSegmentStyles[index].progressColor) : progressPen;
                            const segmentprogressBrush: PdfBrush = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfSolidBrush(this.taskSegmentStyles[index].progressColor) : progressBrush;
                            if(this.isAutoFit()) {
                                taskGraphics.drawRectangle(segmentprogressPen, segmentprogressBrush, startPoint.x + (this.left + data.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (data.progressWidth), pixelToPoint(taskbar.height));
                            }
                            else {
                                taskGraphics.drawRectangle(segmentprogressPen, segmentprogressBrush, startPoint.x + pixelToPoint(this.left + data.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(data.progressWidth), pixelToPoint(taskbar.height));
                            }
                        })

                    }
                }
                this.isCompleted = true;
                this.startPage = pageIndex;
                this.endPage = pageIndex;
            }
            //Task start date is in the range of header split up start and end date
            else if (detail.startDate <= startDate && detail.endDate >= startDate && (endDate >= detail.endDate)) {
                if (!this.isStartPoint) {
                    this.taskStartPoint = Object.assign({}, startPoint);
                    this.isStartPoint = true;
                }
                let width = this.width;
                let renderWidth: number = 0;
                let progressWidth: number = 0;
                this.width = this.width - (detail.totalWidth - (this.left - cumulativeWidth));
                renderWidth = (detail.totalWidth - (this.left - cumulativeWidth));
                progressWidth = (detail.totalWidth - (this.left - cumulativeWidth));
                if (width < renderWidth) {
                    renderWidth = width
                }
                if (!this.isScheduledTask && this.unscheduledTaskBy === 'duration') {
                    let brush1: PdfLinearGradientBrush;
                    let brush2: PdfLinearGradientBrush;
                    if (this.isAutoFit()) {
                        brush1 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + (this.left - cumulativeWidth) + 0.5 + (renderWidth) / 2, 0),
                            new PointF(startPoint.x + (this.left - cumulativeWidth), 0),
                            new PdfColor(taskbar.unscheduledTaskBarColor),
                            new PdfColor(255, 255, 255)
                        );
                        taskGraphics.drawRectangle(brush1, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (renderWidth), pixelToPoint(taskbar.height));
                        brush2 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + (this.left - cumulativeWidth) + 0.5 + (renderWidth), 0),
                            new PointF(startPoint.x + (this.left - cumulativeWidth) + (renderWidth) / 2, 0),
                            new PdfColor(255, 255, 255),
                            new PdfColor(taskbar.unscheduledTaskBarColor)
                        );
                        taskGraphics.drawRectangle(brush2, startPoint.x + (this.left - cumulativeWidth) + 0.5 + (renderWidth) / 2, startPoint.y + adjustHeight, (renderWidth) / 2, pixelToPoint(taskbar.height));
                        if (template.image || template.value) {
                            let imageWidth: number;
                            if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                imageWidth = taskbar.taskbarTemplate.image[0].width;
                                const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                taskGraphics.drawImage(image, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight,  pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height));
                            }
                            else {
                                imageWidth = 0;
                            }
                            this.safeDrawString(
                                taskbar,
                                taskGraphics,
                                customizedFont,
                                customizedFontColor,
                                customizedFontBrush,
                                startPoint.x + (this.left - cumulativeWidth) + 0.5 + imageWidth,
                                startPoint.y + adjustHeight,
                                pixelToPoint(taskbar.width),
                                pixelToPoint(this.height),
                                progressFormat
                            );
                        }
                    }
                    else {
                        brush1 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + pixelToPoint(renderWidth) / 2, 0),
                            new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth), 0),
                            new PdfColor(taskbar.unscheduledTaskBarColor),
                            new PdfColor(255, 255, 255)
                        );
                        taskGraphics.drawRectangle(brush1, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(renderWidth), pixelToPoint(taskbar.height));
                        brush2 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + pixelToPoint(renderWidth), 0),
                            new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + pixelToPoint(renderWidth) / 2, 0),
                            new PdfColor(255, 255, 255),
                            new PdfColor(taskbar.unscheduledTaskBarColor)
                        );
                        taskGraphics.drawRectangle(brush2, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + pixelToPoint(renderWidth) / 2, startPoint.y + adjustHeight, pixelToPoint(renderWidth) / 2, pixelToPoint(taskbar.height));
                        if (template.image || template.value) {
                            let imageWidth: number;
                            if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                imageWidth = taskbar.taskbarTemplate.image[0].width;
                                const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                taskGraphics.drawImage(image, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height));
                            }
                            else {
                                imageWidth = 0;
                            }
                            !isNullOrUndefined(taskbar.taskbarTemplate.value) ? taskGraphics.drawString(taskbar.taskbarTemplate.value, customizedFont, customizedFontColor, customizedFontBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + imageWidth, startPoint.y + adjustHeight, pixelToPoint(taskbar.width), pixelToPoint(this.height), progressFormat) : '';
                        }
                    }
                } else if (!this.isScheduledTask && this.unscheduledTaskBy !== 'duration') {
                    this.drawUnscheduledTask(taskGraphics, startPoint, cumulativeWidth, adjustHeight);
                }
                else if (!taskbar.isAutoSchedule && taskbar.isParentTask) {
                    taskGraphics.save();
                    let path: PdfPath = new PdfPath();
                    path.addEllipse(0, 0, 5, 5);
                    if (this.isAutoFit()) {
                        taskGraphics.translateTransform(startPoint.x + (this.left - cumulativeWidth) + 0.5,startPoint.y + adjustHeight -2);
                    }
                    else {
                        taskGraphics.translateTransform(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5,startPoint.y + adjustHeight -2);
                    }
                    taskGraphics.drawPath(manualTaskbarPen, manuallineBrush, path);
                    taskGraphics.restore();
                    manualline.dashStyle = PdfDashStyle.Solid;
                    if (this.isAutoFit()) {
                        taskGraphics.drawLine(manualline, new PointF(startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight), new PointF((renderWidth)+startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight))
                    }
                    else {
                        taskGraphics.drawLine(manualline, new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight), new PointF(pixelToPoint(renderWidth)+startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight))
                    }
               }
               else if (!taskbar.isAutoSchedule && !taskbar.isParentTask) {
                if (this.isAutoFit()) {
                    taskGraphics.drawRectangle(manualChildBorderPen, null, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (renderWidth), pixelToPoint(taskbar.height));
                }
                else {
                    taskGraphics.drawRectangle(manualChildBorderPen, null, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(renderWidth), pixelToPoint(taskbar.height));
                }
                taskGraphics.save();
                taskGraphics.setTransparency(0.87);
                if (this.isAutoFit()) {
                    taskGraphics.drawRectangle(null, manualChildBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (renderWidth), pixelToPoint(taskbar.height));
                }
                else {
                    taskGraphics.drawRectangle(null, manualChildBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(renderWidth), pixelToPoint(taskbar.height));
                }
                taskGraphics.restore();
                if (this.isAutoFit()) {
                    taskGraphics.drawRectangle(null,  manualChildProgressBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (progressWidth), pixelToPoint(taskbar.height));
                }
                else {
                    taskGraphics.drawRectangle(null,  manualChildProgressBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(progressWidth), pixelToPoint(taskbar.height));
                }
                taskbar.progressWidth = taskbar.progressWidth - progressWidth;
             }
               else if (!this.isScheduledTask && this.unscheduledTaskBy !== 'duration') {
                    this.drawUnscheduledTask(taskGraphics, startPoint, cumulativeWidth, adjustHeight);
                }
                else if (!this.isScheduledTask && this.unscheduledTaskBy === "endDate") {
                    this.drawUnscheduledTask(taskGraphics, startPoint, cumulativeWidth, adjustHeight);
                }
                 else {
                    if (taskbar.isSpliterTask) {
                        let pervwidth = 0;
                        splitline.dashStyle = PdfDashStyle.Dot;
                        if (this.isAutoFit()) {
                            taskGraphics.drawLine(splitline,new PointF(startPoint.x + (this.left - cumulativeWidth) + 0.5 , startPoint.y + adjustHeight + pixelToPoint(taskbar.height/2) ), new PointF((renderWidth)+ (this.left - cumulativeWidth) + startPoint.x,startPoint.y + adjustHeight + pixelToPoint(taskbar.height/2)))
                        }
                        else {
                            taskGraphics.drawLine(splitline,new PointF(startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 , startPoint.y + adjustHeight + pixelToPoint(taskbar.height/2) ), new PointF(pixelToPoint(renderWidth) + pixelToPoint(this.left - cumulativeWidth) + startPoint.x, startPoint.y + adjustHeight + pixelToPoint(taskbar.height/2)))
                        }
                        taskbar.segmentCollection.map((data: any, index: number) => {
                            if (data.startDate < detail.endDate && data.endDate > detail.startDate) {
                                const segmenttaskbarPen: PdfPen = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfPen(this.taskSegmentStyles[index].taskBorderColor) : taskbarPen;
                                const segmenttaskBrush: PdfBrush = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfSolidBrush(this.taskSegmentStyles[index].taskColor) : taskBrush;
                                const segmentprogressPen: PdfPen = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfPen(this.taskSegmentStyles[index].progressColor) : progressPen;
                                const segmentprogressBrush: PdfBrush = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfSolidBrush(this.taskSegmentStyles[index].progressColor) : progressBrush;
                                let currentRenderWidth: number = (renderWidth - data.left);
                                if (data.width < currentRenderWidth) {
                                    currentRenderWidth = data.width;
                                }
                                let currentWidthProgress: number = currentRenderWidth;
                                if (data.progressWidth < currentWidthProgress) {
                                    currentWidthProgress = data.progressWidth;
                                }
                                if (this.isAutoFit()) {
                                    taskGraphics.drawRectangle(segmenttaskbarPen, segmenttaskBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5 + (data.left), startPoint.y + adjustHeight, (data.width), pixelToPoint(taskbar.height));
                                    taskGraphics.drawRectangle(segmentprogressPen, segmentprogressBrush, startPoint.x + (this.left + data.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (data.progressWidth), pixelToPoint(taskbar.height));
                                    if (template.image || template.value) {
                                        let imageWidth: number;
                                        if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                            imageWidth = taskbar.taskbarTemplate.image[0].width;
                                            const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                            taskGraphics.drawImage(image, startPoint.x + (this.left - cumulativeWidth) + 0.5 + (data.left), startPoint.y + adjustHeight, (taskbar.taskbarTemplate.image[0].width), (taskbar.taskbarTemplate.image[0].height));
                                        }
                                        else {
                                            imageWidth = 0;
                                        }
                                        this.safeDrawString(
                                            taskbar,
                                            taskGraphics,
                                            customizedFont,
                                            customizedFontColor,
                                            customizedFontBrush,
                                            startPoint.x + (this.left - cumulativeWidth) + 0.5 + data.left + imageWidth,
                                            startPoint.y + adjustHeight,
                                            data.width,
                                            taskbar.height,
                                            progressFormat
                                        );
                                    }
                                }
                                else {
                                    taskGraphics.drawRectangle(segmenttaskbarPen, segmenttaskBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + pixelToPoint(data.left), startPoint.y + adjustHeight, pixelToPoint(currentRenderWidth), pixelToPoint(taskbar.height));
                                    taskGraphics.drawRectangle(segmentprogressPen, segmentprogressBrush, startPoint.x + pixelToPoint(this.left + data.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(currentWidthProgress), pixelToPoint(taskbar.height));
                                    if (template.image || template.value) {
                                        let imageWidth: number;
                                        if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                            imageWidth = taskbar.taskbarTemplate.image[0].width;
                                            const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                            taskGraphics.drawImage(image, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + pixelToPoint(data.left), startPoint.y + adjustHeight, pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height));
                                        }
                                        else {
                                            imageWidth = 0;
                                        }
                                        this.safeDrawString(
                                            taskbar,
                                            taskGraphics,
                                            customizedFont,
                                            customizedFontColor,
                                            customizedFontBrush,
                                            startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5 + pixelToPoint(data.left) + imageWidth,
                                            startPoint.y + adjustHeight,
                                            pixelToPoint(data.width),
                                            pixelToPoint(taskbar.height),
                                            progressFormat
                                        );
                                    }
                                }
                                if (this.segmentCollection[parseInt(index.toString(), 10)].width === 0) {
                                    this.segmentCollection[parseInt(index.toString(), 10)].progressWidth = 0
                                }
                                else {
                                    if (data.width - this.segmentCollection[parseInt(index.toString(), 10)].width < data.progressWidth && data.width !== this.segmentCollection[index].width) {
                                        this.segmentCollection[parseInt(index.toString(), 10)].progressWidth = data.progressWidth - (data.width - this.segmentCollection[index].width);
                                    }
                                }
                                pervwidth = data.left + data.width;
                                if (currentRenderWidth >= pervwidth) {
                                    this.segmentCollection[parseInt(index.toString(), 10)].width = 0;
                                    this.segmentCollection[parseInt(index.toString(), 10)].left = 0;
                                }
                                else {
                                    if (currentRenderWidth >= (pervwidth - data.width)) {
                                        this.segmentCollection[parseInt(index.toString(), 10)].left = 0;
                                        this.segmentCollection[parseInt(index.toString(), 10)].width = data.width - currentRenderWidth;
                                    }
                                    else {
                                        this.segmentCollection[parseInt(index.toString(), 10)].left = (data.left - detail.totalWidth);
                                    }
                                    if (renderWidth >= (pervwidth)) {
                                        this.segmentCollection[parseInt(index.toString(), 10)].width = 0;
                                    }
                                }
                            }
                        })
                        this.pageDetailedWidth += renderWidth;
                    }
                     else {
                        if (this.isAutoFit()) {
                            if (isNullOrUndefined(template.value) && isNullOrUndefined(template.image)){
                                taskGraphics.drawRectangle(taskbarPen, taskBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (renderWidth), pixelToPoint(taskbar.height));
                            }
                            else{
                                taskGraphics.drawRectangle(taskbarPen, taskBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (renderWidth), pixelToPoint(taskbar.height));
                                if(!isNullOrUndefined(taskbar.taskbarTemplate.image)){
                                    const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                    taskGraphics.drawImage(image, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight  + pixelToPoint((taskbar.height - taskbar.taskbarTemplate.image[0].height) / 0.5), (taskbar.taskbarTemplate.image[0].width/2.0), (taskbar.taskbarTemplate.image[0].height/2.0))
                                }
                                if(!isNullOrUndefined(taskbar.taskbarTemplate.value)){
                                    const imageWidth : number = !isNullOrUndefined(taskbar.taskbarTemplate.image)? taskbar.taskbarTemplate.image[0].width : 0;
                                    taskGraphics.drawString(taskbar.taskbarTemplate.value, customizedFont, customizedFontColor, customizedFontBrush, startPoint.x + (this.left - cumulativeWidth) + imageWidth, (startPoint.y + adjustHeight), pixelToPoint(updatedWidth), pixelToPoint(this.height), progressFormat);
                                }
                            }
                        }
                        else {
                            if (isNullOrUndefined(template.value) && isNullOrUndefined(template.image)){
                                taskGraphics.drawRectangle(taskbarPen, taskBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(renderWidth), pixelToPoint(taskbar.height));
                            }
                            else {
                                taskGraphics.drawRectangle(taskbarPen, taskBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(renderWidth), pixelToPoint(taskbar.height));
                                let imageWidth : number;
                                if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                    imageWidth = taskbar.taskbarTemplate.image[0].width;
                                    const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                    taskGraphics.drawImage(image, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 1, startPoint.y + adjustHeight + 1 + pixelToPoint((taskbar.height - taskbar.taskbarTemplate.image[0].height) / 2.0), pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height))
                                }
                                else {
                                    imageWidth = 0;
                                }
                                if (!isNullOrUndefined(taskbar.taskbarTemplate.value)) {
                                    this.stringLeft = pixelToPoint(this.left);
                                    const result: PdfStringLayoutResult = this.getWidth(taskbar.taskbarTemplate.value, detail.endPoint - this.stringLeft, 15);
                                    taskGraphics.drawString(result.lines[0].text, customizedFont, customizedFontColor, customizedFontBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + imageWidth, (startPoint.y + adjustHeight), pixelToPoint(updatedWidth), pixelToPoint(this.height), progressFormat);
                                    if (!isNullOrUndefined(result.remainder)) {
                                        this.remainString = result.remainder;
                                        this.stringLeft = detail.endPoint;
                                        // this.rightTaskLabel.isLeftCalculated = true;
                                    }
                                }
                            }
                        }
                        if (taskbar.isAutoSchedule && !taskbar.isSpliterTask) {
                            let progressBoundsWidth: number = 0;
                            if (this.progressWidth <= renderWidth) {
                                progressBoundsWidth = this.progressWidth;
                            } else {
                                progressBoundsWidth = renderWidth;
                            }
                            if (isNullOrUndefined(template.image) && isNullOrUndefined(template.value)) {
                                if (this.isAutoFit()) {
                                    taskGraphics.drawRectangle(progressPen, progressBrush, startPoint.x + (this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, (progressBoundsWidth), pixelToPoint(taskbar.height));
                                }
                                else {
                                    taskGraphics.drawRectangle(progressPen, progressBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth) + 0.5, startPoint.y + adjustHeight, pixelToPoint(progressBoundsWidth), pixelToPoint(taskbar.height));
                                }
                            }
                            this.progressWidth -= progressBoundsWidth;
                            if (this.parent.labelSettings.taskLabel && !isNullOrUndefined(this.taskLabel)) {
                                updatedWidth = progressBoundsWidth;
                                if (isLabelString) {
                                    updatedWidth = renderWidth;
                                }
                                this.stringLeft = this.left;
                                if(isNullOrUndefined(taskbar.taskbarTemplate.value)){
                                    const result: PdfStringLayoutResult = this.getWidth(this.taskLabel.toString(), detail.endPoint - this.stringLeft, 15);
                                    taskGraphics.drawString(result.lines[0].text, taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth), (startPoint.y + adjustHeight), pixelToPoint(updatedWidth), pixelToPoint(this.height), progressFormat);
                                    if (!isNullOrUndefined(result.remainder)) {
                                        this.remainString = result.remainder;
                                        this.stringLeft = detail.endPoint;
                                        // this.rightTaskLabel.isLeftCalculated = true;
                                    }
                                }
                                else{
                                    if (this.isAutoFit()) {
                                        taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + (this.left - cumulativeWidth)  - (taskLabelPadding.left + taskLabelPadding.right), (startPoint.y + adjustHeight) - (taskLabelPadding.top + taskLabelPadding.bottom) , (updatedWidth), pixelToPoint(this.height), progressFormat);
                                    }
                                    else {
                                        taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth)  - (taskLabelPadding.left + taskLabelPadding.right), (startPoint.y + adjustHeight)  - (taskLabelPadding.top + taskLabelPadding.bottom), pixelToPoint(updatedWidth), pixelToPoint(this.height), progressFormat);
                                    }
                                }
                            }
                        }
                    }
                }
                this.left = 0;
                this.isCompleted = false;
                this.startPage = pageIndex;
            }
            //Task end date is in the range of header split up start and end date
            else if (endDate <= detail.endDate && detail.startDate <= endDate && !this.isCompleted) {
                if (!this.isStartPoint) {
                    this.taskStartPoint = Object.assign({}, startPoint);
                    this.isStartPoint = true;
                }
                if (!this.isScheduledTask && this.unscheduledTaskBy === 'duration') {
                    let brush1: PdfLinearGradientBrush;
                    let brush2: PdfLinearGradientBrush;
                        brush1 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + pixelToPoint(taskbar.left + 0.5) + pixelToPoint(taskbar.width) / 2, 0),
                            new PointF(startPoint.x + pixelToPoint(taskbar.left + 0.5), 0),
                            new PdfColor(taskbar.unscheduledTaskBarColor),
                            new PdfColor(255, 255, 255)
                        );
                        taskGraphics.drawRectangle(brush1, startPoint.x + pixelToPoint(taskbar.left + 0.5), startPoint.y + adjustHeight, pixelToPoint(taskbar.width), pixelToPoint(taskbar.height));
                        brush2 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + pixelToPoint(taskbar.left + 0.5) + pixelToPoint(taskbar.width), 0),
                            new PointF(startPoint.x + pixelToPoint(taskbar.left + 0.5) + pixelToPoint(taskbar.width) / 2, 0),

                            new PdfColor(255, 255, 255),
                            new PdfColor(taskbar.unscheduledTaskBarColor)
                        );
                        taskGraphics.drawRectangle(brush2, startPoint.x + pixelToPoint(taskbar.left + 0.5) + pixelToPoint(taskbar.width) / 2, startPoint.y + adjustHeight, pixelToPoint(taskbar.width) / 2, pixelToPoint(taskbar.height));
                        if (template.image || template.value) {
                            let imageWidth: number;
                            if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                imageWidth = taskbar.taskbarTemplate.image[0].width;
                                const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                taskGraphics.drawImage(image, startPoint.x + pixelToPoint(taskbar.left + 0.5), startPoint.y + adjustHeight, pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height));
                            }
                            else {
                                imageWidth = 0;
                            }
                            this.safeDrawString(
                                taskbar,
                                taskGraphics,
                                customizedFont,
                                customizedFontColor,
                                customizedFontBrush,
                                startPoint.x + pixelToPoint(taskbar.left + 0.5) + imageWidth,
                                startPoint.y + adjustHeight,
                                pixelToPoint(taskbar.width),
                                pixelToPoint(this.height),
                                progressFormat
                            );
                        }
                }
                else if (!taskbar.isAutoSchedule && taskbar.isParentTask) {
                    let path1: PdfPath = new PdfPath();
                    path1.addEllipse(0, 0, 5, 5); // Circle with radius 5
                    taskGraphics.save();// Save the current graphics state
                    let lineStartX = startPoint.x + pixelToPoint(this.left + 0.5);// Calculate the endpoint of the line
                    let lineEndX = pixelToPoint(taskbar.width) + lineStartX - 5;
                    let lineY = startPoint.y + adjustHeight;
                    taskGraphics.drawLine(manualline, lineStartX, lineY, lineEndX, lineY);   // Draw the line first
                    taskGraphics.translateTransform(lineEndX, lineY - 2); // Now move the origin to the line's end point to draw the circle
                    taskGraphics.drawPath(manualTaskbarPen, manuallineBrush, path1); // Draw the circle at the end of the line
                    taskGraphics.restore(); // Restore the graphics state
                    manualline.dashStyle = PdfDashStyle.Solid;  // Ensure the line has a solid style
                }
                else if (!taskbar.isAutoSchedule && !taskbar.isParentTask) {
                    taskGraphics.drawRectangle(manualChildBorderPen, null, startPoint.x + pixelToPoint(this.left + 0.5), startPoint.y + adjustHeight, pixelToPoint(taskbar.width), pixelToPoint(taskbar.height));
                    taskGraphics.save();
                    taskGraphics.setTransparency(0.87);
                    taskGraphics.drawRectangle(null, manualChildBrush, startPoint.x + pixelToPoint(this.left + 0.5), startPoint.y + adjustHeight, pixelToPoint(taskbar.width), pixelToPoint(taskbar.height));
                    taskGraphics.restore();
                    taskGraphics.drawRectangle(null, manualChildProgressBrush, startPoint.x + pixelToPoint(this.left + 0.5), startPoint.y + adjustHeight, pixelToPoint(taskbar.progressWidth), pixelToPoint(taskbar.height));
                }
                else if (!this.isScheduledTask && this.unscheduledTaskBy === "endDate") {
                    this.drawUnscheduledTask(taskGraphics, startPoint, cumulativeWidth, adjustHeight);
                }
                else if (taskbar.isSpliterTask) {
                    splitline.dashStyle = PdfDashStyle.Dot;
                    taskGraphics.drawLine(splitline, new PointF(startPoint.x + pixelToPoint(this.left) + 0.5, startPoint.y + adjustHeight + pixelToPoint(taskbar.height / 2)), new PointF(pixelToPoint(taskbar.width) + startPoint.x + pixelToPoint(this.left), startPoint.y + adjustHeight + pixelToPoint(taskbar.height / 2)))
                    taskbar.segmentCollection.map((data: any,index: number) => {
                        const segmenttaskbarPen: PdfPen = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfPen(this.taskSegmentStyles[index].taskBorderColor) : taskbarPen;
                        const segmenttaskBrush: PdfBrush = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfSolidBrush(this.taskSegmentStyles[index].taskColor) : taskBrush;
                        if (data.width !== 0) {
                            if (data.startDate < detail.endDate && data.endDate > detail.startDate) {
                                // To handle same task render to next page itself cnd
                                if (this.segmentCollection[index].left !== 0) {
                                    this.segmentCollection[index].left = this.segmentCollection[index].left - this.pageDetailedWidth;
                                }
                                let taskRenderWidth: number = detail.totalWidth - data.left;
                                if (data.width < taskRenderWidth) {
                                    taskRenderWidth = data.width;
                                }
                                let currentWidthProgress: number = taskRenderWidth;
                                if (data.progressWidth < currentWidthProgress) {
                                    currentWidthProgress = data.progressWidth;
                                }
                                taskGraphics.drawRectangle(segmenttaskbarPen, segmenttaskBrush, startPoint.x + pixelToPoint(taskbar.left + 0.5 + data.left), startPoint.y + adjustHeight, pixelToPoint(taskRenderWidth), pixelToPoint(taskbar.height));
                                const segmentprogressPen: PdfPen = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfPen(this.taskSegmentStyles[index].progressColor) : progressPen;
                                const segmentprogressBrush: PdfBrush = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfSolidBrush(this.taskSegmentStyles[index].progressColor) : progressBrush;
                                taskGraphics.drawRectangle(segmentprogressPen, segmentprogressBrush, startPoint.x + pixelToPoint(taskbar.left + 0.5 + data.left), startPoint.y + adjustHeight, pixelToPoint(currentWidthProgress), pixelToPoint(taskbar.height));
                                if (template.image || template.value) {
                                    let imageWidth: number;
                                    if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                        imageWidth = taskbar.taskbarTemplate.image[0].width;
                                        const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                        taskGraphics.drawImage(image, startPoint.x + pixelToPoint(taskbar.left + 0.5 + data.left), startPoint.y + adjustHeight, pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height));
                                    }
                                    else {
                                        imageWidth = 0;
                                    }
                                    this.safeDrawString(
                                        taskbar,
                                        taskGraphics,
                                        customizedFont,
                                        customizedFontColor,
                                        customizedFontBrush,
                                        startPoint.x + pixelToPoint(taskbar.left + 0.5 + data.left) + imageWidth,
                                        startPoint.y + adjustHeight,
                                        pixelToPoint(data.width),
                                        pixelToPoint(taskbar.height),
                                        progressFormat
                                    );
                                }
                            }
                        }
                    })
                    this.pageDetailedWidth += detail.totalWidth;
                }
                else {
                    taskGraphics.drawRectangle(taskbarPen, taskBrush, startPoint.x + pixelToPoint(taskbar.left + 0.5), startPoint.y + adjustHeight, pixelToPoint(taskbar.width), pixelToPoint(taskbar.height));
                }
                if (this.isScheduledTask && !taskbar.isSpliterTask) {
                    if (isNullOrUndefined(template.image) && isNullOrUndefined(template.value) && taskbar.isAutoSchedule) {
                        taskGraphics.drawRectangle(progressPen, progressBrush, startPoint.x + pixelToPoint(taskbar.left + 0.5), startPoint.y + adjustHeight, pixelToPoint(taskbar.progressWidth), pixelToPoint(taskbar.height));
                    }
                    if (!isNullOrUndefined(this.taskLabel)) {
                        updatedWidth = this.progressWidth;
                        if (isLabelString) {
                            updatedWidth = this.width;
                        }
                        if (isLabelString && isNullOrUndefined(taskbar.taskbarTemplate.value)) {
                            if (!isNullOrUndefined(this.remainString)) {
                                const result: PdfStringLayoutResult = this.getWidth(this.remainString, detail.endPoint - this.stringLeft, 15);
                                taskGraphics.drawString(result.lines[0].text, taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + pixelToPoint(this.left)  - (taskLabelPadding.left + taskLabelPadding.right), (startPoint.y + adjustHeight)  - (taskLabelPadding.top + taskLabelPadding.bottom), pixelToPoint(updatedWidth), pixelToPoint(this.height), progressFormat);
                            }
                        }
                        else if (!isNullOrUndefined(this.taskLabel) && !isLabelString){
                            updatedWidth = this.progressWidth;
                            if (isLabelString) {
                                updatedWidth = this.width;
                            }
                            taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + pixelToPoint(this.left)  - (taskLabelPadding.left + taskLabelPadding.right), (startPoint.y + adjustHeight)  - (taskLabelPadding.top + taskLabelPadding.bottom), pixelToPoint(updatedWidth), pixelToPoint(this.height), progressFormat);
                        }
                    }
                }
                this.isCompleted = true;
                this.endPage = pageIndex;
            }
            //Header splitup start and end date with in the task start and end date.
            //So the task is takes entire width of page.
            else if (startDate < detail.startDate && endDate > detail.endDate) {
                if (!this.isStartPoint) {
                    this.taskStartPoint = Object.assign({}, startPoint);
                    this.isStartPoint = true;
                }
                if (!this.isScheduledTask && this.unscheduledTaskBy === 'duration') {
                    let brush1: PdfLinearGradientBrush;
                    let brush2: PdfLinearGradientBrush;
                        brush1 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + pixelToPoint(taskbar.left) + 0.5 + pixelToPoint(detail.totalWidth) / 2, 0),
                            new PointF(startPoint.x + pixelToPoint(taskbar.left), 0),
                            new PdfColor(taskbar.unscheduledTaskBarColor),
                            new PdfColor(255, 255, 255)
                        );
                        taskGraphics.drawRectangle(brush1, startPoint.x + pixelToPoint(taskbar.left) + 0.5, startPoint.y + adjustHeight, pixelToPoint(detail.totalWidth), pixelToPoint(taskbar.height));
                        brush2 = new PdfLinearGradientBrush(
                            new PointF(startPoint.x + pixelToPoint(taskbar.left) + 0.5 + pixelToPoint(detail.totalWidth), 0),
                            new PointF(startPoint.x + pixelToPoint(taskbar.left) + pixelToPoint(detail.totalWidth) / 2, 0),

                            new PdfColor(255, 255, 255),
                            new PdfColor(taskbar.unscheduledTaskBarColor)
                        );
                        taskGraphics.drawRectangle(brush2, startPoint.x + pixelToPoint(taskbar.left) + 0.5 + pixelToPoint(detail.totalWidth) / 2, startPoint.y + adjustHeight, pixelToPoint(detail.totalWidth) / 2, pixelToPoint(taskbar.height));
                        if (template.image || template.value) {
                            let imageWidth: number;
                            if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                                imageWidth = taskbar.taskbarTemplate.image[0].width;
                                const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                                taskGraphics.drawImage(image, startPoint.x + pixelToPoint(taskbar.left) + 0.5, startPoint.y + adjustHeight, pixelToPoint(taskbar.taskbarTemplate.image[0].width), pixelToPoint(taskbar.taskbarTemplate.image[0].height));
                            }
                            else {
                                imageWidth = 0;
                            }
                            !isNullOrUndefined(taskbar.taskbarTemplate.value) ? taskGraphics.drawString(taskbar.taskbarTemplate.value, customizedFont, customizedFontColor, customizedFontBrush,startPoint.x + pixelToPoint(taskbar.left + 0.5) + imageWidth, startPoint.y + adjustHeight, pixelToPoint(taskbar.width), pixelToPoint(this.height), progressFormat) : 0;
                        }
                }
                else if (!this.isScheduledTask && this.unscheduledTaskBy === "endDate") {
                    this.drawUnscheduledTask(taskGraphics, startPoint, cumulativeWidth, adjustHeight);
                } else if (!taskbar.isAutoSchedule && !taskbar.isParentTask) {
                    taskGraphics.drawRectangle(manualChildBorderPen, null, startPoint.x + pixelToPoint(taskbar.left) + 0.5, startPoint.y + adjustHeight, pixelToPoint(detail.totalWidth), pixelToPoint(taskbar.height));
                    taskGraphics.save();
                    taskGraphics.setTransparency(0.87);
                    taskGraphics.drawRectangle(null, manualChildBrush, startPoint.x + pixelToPoint(taskbar.left) + 0.5, startPoint.y + adjustHeight, pixelToPoint(detail.totalWidth), pixelToPoint(taskbar.height));
                    taskGraphics.restore();
                    let progressBoundsWidth: number = 0;
                    if (this.progressWidth <= detail.totalWidth) {
                        progressBoundsWidth = this.progressWidth;
                    } else {
                        progressBoundsWidth = detail.totalWidth;
                    }
                    if (isNullOrUndefined(template.image) && isNullOrUndefined(template.value)){
                        taskGraphics.drawRectangle(progressPen, progressBrush, startPoint.x + pixelToPoint(taskbar.left) + 0.5, startPoint.y + adjustHeight, pixelToPoint(progressBoundsWidth), pixelToPoint(taskbar.height));
                    }
                    this.progressWidth -= progressBoundsWidth;
                    taskGraphics.drawRectangle(null, manualChildProgressBrush, startPoint.x + pixelToPoint(taskbar.left) + 0.5, startPoint.y + adjustHeight, pixelToPoint(progressBoundsWidth), pixelToPoint(taskbar.height));
                }
                else if (!taskbar.isAutoSchedule && taskbar.isParentTask) {
                    manualline.dashStyle = PdfDashStyle.Solid;
                    taskGraphics.drawLine(manualline, startPoint.x + pixelToPoint(taskbar.left) + 0.5, startPoint.y + adjustHeight, pixelToPoint(detail.totalWidth), startPoint.y + adjustHeight);
                }
                else if (taskbar.isSpliterTask) {
                    splitline.dashStyle = PdfDashStyle.Dot;
                    if (this.isAutoFit()) {
                        taskGraphics.drawLine(splitline, new PointF( startPoint.x + (this.left) + 0.5 , startPoint.y + adjustHeight + pixelToPoint(taskbar.height / 2) ), new PointF((detail.totalWidth) + startPoint.x + (this.left), startPoint.y + adjustHeight + pixelToPoint(taskbar.height / 2)));
                    }
                    else {
                        taskGraphics.drawLine(splitline, new PointF(startPoint.x + pixelToPoint(this.left) + 0.5, startPoint.y + adjustHeight + pixelToPoint(taskbar.height / 2)), new PointF(pixelToPoint(detail.totalWidth) + startPoint.x + pixelToPoint(this.left), startPoint.y + adjustHeight + pixelToPoint(taskbar.height / 2)));
                    }
                    taskbar.segmentCollection.map((data: any,index: number) => {
                        const segmenttaskbarPen: PdfPen = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfPen(this.taskSegmentStyles[index].taskBorderColor) : taskbarPen;
                        const segmenttaskBrush: PdfBrush = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfSolidBrush(this.taskSegmentStyles[index].taskColor) : taskBrush;
                        if (data.width !== 0) {
                            if (data.startDate < detail.endDate && data.endDate > detail.startDate) {
                                // To handle same task render to next page itself cnd
                                if (this.segmentCollection[index].left !== 0) {
                                    this.segmentCollection[index].left = this.segmentCollection[index].left - this.pageDetailedWidth;
                                }
                                let taskRenderWidth: number = detail.totalWidth - data.left;
                                if (data.width < taskRenderWidth) {
                                    taskRenderWidth = data.width;
                                }
                                let currentWidthProgress: number = taskRenderWidth;
                                if (data.progressWidth < currentWidthProgress) {
                                    currentWidthProgress = data.progressWidth;
                                }
                                taskGraphics.drawRectangle(segmenttaskbarPen, segmenttaskBrush, startPoint.x + pixelToPoint(taskbar.left + 0.5 + data.left), startPoint.y + adjustHeight, pixelToPoint(taskRenderWidth), pixelToPoint(taskbar.height));
                                const segmentprogressPen: PdfPen = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfPen(this.taskSegmentStyles[index].progressColor) : progressPen;
                                const segmentprogressBrush: PdfBrush = !isNullOrUndefined(this.taskSegmentStyles) ? new PdfSolidBrush(this.taskSegmentStyles[index].progressColor) : progressBrush;
                                taskGraphics.drawRectangle(segmentprogressPen, segmentprogressBrush, startPoint.x + pixelToPoint(taskbar.left + 0.5 + data.left), startPoint.y + adjustHeight, pixelToPoint(currentWidthProgress), pixelToPoint(taskbar.height));
                                // Handled for segment task to render half in next page with remaining width
                                if (data.width > taskRenderWidth) {
                                    this.segmentCollection[parseInt(index.toString(), 10)].width = data.width - taskRenderWidth;
                                    this.segmentCollection[parseInt(index.toString(), 10)].left = 0;
                                }
                            }
                        }
                    })
                    this.pageDetailedWidth += detail.totalWidth;
                }
                else {
                    taskGraphics.drawRectangle(taskbarPen, taskBrush, startPoint.x + pixelToPoint(taskbar.left) + 0.5, startPoint.y + adjustHeight, pixelToPoint(detail.totalWidth), pixelToPoint(taskbar.height));
                    if (!isNullOrUndefined(taskbar.taskbarTemplate.value)) {
                        if (!isNullOrUndefined(this.remainString)) {
                            const result: PdfStringLayoutResult = this.getWidth(this.remainString, detail.endPoint - this.stringLeft, 15);
                            taskGraphics.drawString(result.lines[0].text, customizedFont, customizedFontColor, customizedFontBrush, startPoint.x + pixelToPoint(taskbar.left) + 0.5, (startPoint.y + adjustHeight), pixelToPoint(detail.totalWidth), pixelToPoint(this.height), progressFormat);
                        }
                    }
                    if (this.isScheduledTask && !taskbar.isParentTask) {
                        let progressBoundsWidth: number = 0;
                        if (this.progressWidth <= detail.totalWidth) {
                            progressBoundsWidth = this.progressWidth;
                        } else {
                            progressBoundsWidth = detail.totalWidth;
                        }
                        if (isNullOrUndefined(template.image) && isNullOrUndefined(template.value)){
                            taskGraphics.drawRectangle(progressPen, progressBrush, startPoint.x + pixelToPoint(taskbar.left) + 0.5, startPoint.y + adjustHeight, pixelToPoint(progressBoundsWidth), pixelToPoint(taskbar.height));
                        }
                        this.progressWidth -= progressBoundsWidth;
                        if (!isNullOrUndefined(this.taskLabel)) {
                            updatedWidth = progressBoundsWidth;
                            if (isLabelString) {
                                updatedWidth = this.width;
                            }
                            taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + pixelToPoint(this.left) - (taskLabelPadding.left + taskLabelPadding.right) , (startPoint.y + adjustHeight)  - (taskLabelPadding.top + taskLabelPadding.bottom), pixelToPoint(updatedWidth), pixelToPoint(this.height), progressFormat);
                        }
                    }
                }
                this.isCompleted = false;
                this.width -= detail.totalWidth;
            }
            if (this.parent.renderBaseline) {
                const baselineDescriptors: IBaselineDescriptor[] = this.getBaselineDescriptors(taskbar);
                for (let i: number = 0; i < baselineDescriptors.length; i++) {
                    const descriptor: IBaselineDescriptor = baselineDescriptors[i as number];
                    if (!isNullOrUndefined(descriptor.duration) && descriptor.duration === 0) {
                        this.drawMilestone(
                            page, startPoint, detail, cumulativeWidth, taskbar, true, rowHeight, font,
                            descriptor, baselineDescriptors.length, i, adjustHeight);
                    } else {
                        this.drawBaselineBar(
                            taskGraphics, startPoint, detail, cumulativeWidth, taskbar,
                            descriptor, baselinePen, baselineBrush, adjustHeight, pageIndex,
                            baselineDescriptors.length, i);
                    }
                }
            }
            if(!this.isAutoSchedule && taskbar.isParentTask){
                if (detail.startDate <= taskbar.autoStartDate && taskbar.autoEndDate<= detail.endDate) {
                    if (!this.isStartPoint) {
                        this.taskStartPoint = Object.assign({}, startPoint);
                        this.isStartPoint = true;
                    }
                    if (!taskbar.isAutoSchedule && taskbar.isParentTask) {
                        if (this.isAutoFit()) {
                            taskGraphics.drawRectangle(manualParentBorderPen, null, startPoint.x + (this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + 10, (this.autoWidth), pixelToPoint(12));
                        }
                        else {
                            taskGraphics.drawRectangle(manualParentBorderPen, null, startPoint.x + pixelToPoint(this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + 10, pixelToPoint(this.autoWidth), pixelToPoint(12));
                        }
                        taskGraphics.save();
                        taskGraphics.setTransparency(0.87);
                        if (this.isAutoFit()) {
                            taskGraphics.drawRectangle(null, manualBrush, startPoint.x + (this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + 10, (this.autoWidth), pixelToPoint(12));
                        }
                        else {
                            taskGraphics.drawRectangle(null, manualBrush, startPoint.x + pixelToPoint(this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + 10, pixelToPoint(this.autoWidth), pixelToPoint(12));
                        }
                        taskGraphics.restore();
                        if (this.isAutoFit()) {
                            taskGraphics.drawRectangle(null, manualProgressBrush, startPoint.x + (this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + 10, (taskbar.progressWidth), pixelToPoint(12));
                        }
                        else {
                            taskGraphics.drawRectangle(null, manualProgressBrush, startPoint.x + pixelToPoint(this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + 10, pixelToPoint(taskbar.progressWidth), pixelToPoint(12));
                        }
                    }
                    if(!isNullOrUndefined(this.taskLabel)){
                        if (this.isAutoFit()) {
                             taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + (this.autoLeft - cumulativeWidth) + 0.5  - (taskLabelPadding.left + taskLabelPadding.right), startPoint.y + adjustHeight + 8  - (taskLabelPadding.top + taskLabelPadding.bottom), (this.autoWidth), pixelToPoint(this.height), progressFormat);
                        }
                        else {
                             taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush,  startPoint.x + pixelToPoint(this.autoLeft - cumulativeWidth) + 0.5 - (taskLabelPadding.left + taskLabelPadding.right), startPoint.y + adjustHeight + 8 - (taskLabelPadding.top + taskLabelPadding.bottom), pixelToPoint(this.autoWidth), pixelToPoint(this.height), progressFormat);
                         }
                     }
                    this.isCompletedAutotask = true;
                    this.startPage = pageIndex;
                    this.endPage = pageIndex;
                }
                else if (detail.startDate <= taskbar.autoStartDate && detail.endDate >= taskbar.autoStartDate && (taskbar.autoEndDate >= detail.endDate)) {
                    if (!this.isStartPoint) {
                        this.taskStartPoint = Object.assign({}, startPoint);
                        this.isStartPoint = true;
                    }
                    let renderWidth: number = 0;
                    let progressWidth: number = 0;
                    renderWidth = (detail.totalWidth - (this.autoLeft - cumulativeWidth));
                    progressWidth = (detail.totalWidth - (this.autoLeft - cumulativeWidth))
                 if(!taskbar.isAutoSchedule && taskbar.isParentTask){
                    if (this.isAutoFit()) {
                        taskGraphics.drawRectangle(manualParentBorderPen, null, startPoint.x + (this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight +10, (renderWidth), pixelToPoint(12));
                    }
                    else {
                        taskGraphics.drawRectangle(manualParentBorderPen, null, startPoint.x + pixelToPoint(this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight +10, pixelToPoint(renderWidth), pixelToPoint(12));
                    }
                    taskGraphics.save();
                    taskGraphics.setTransparency(0.87);
                    if (this.isAutoFit()) {
                        taskGraphics.drawRectangle(null, manualBrush, startPoint.x + (this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight +10, (renderWidth), pixelToPoint(12));
                    }
                    else {
                        taskGraphics.drawRectangle(null, manualBrush, startPoint.x + pixelToPoint(this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight +10, pixelToPoint(renderWidth), pixelToPoint(12));
                    }
                    taskGraphics.restore();
                    if (this.isAutoFit()) {
                        taskGraphics.drawRectangle(null, manualProgressBrush, startPoint.x + (this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight +10, (taskbar.progressWidth), pixelToPoint(12));
                    }
                    else {
                        taskGraphics.drawRectangle(null, manualProgressBrush, startPoint.x + pixelToPoint(this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight +10, pixelToPoint(progressWidth), pixelToPoint(12));
                    }
                    taskbar.autoWidth = taskbar.autoWidth - renderWidth;
                    taskbar.progressWidth = taskbar.progressWidth - progressWidth;
                }
                if (this.parent.labelSettings.taskLabel && !isNullOrUndefined(this.taskLabel)) {
                    this.stringLeft = this.autoLeft;
                    if(isNullOrUndefined(taskbar.taskbarTemplate.value)){
                        const result: PdfStringLayoutResult = this.getWidth(this.taskLabel.toString(), detail.endPoint - this.stringLeft, 15);
                        taskGraphics.drawString(result.lines[0].text, taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + pixelToPoint(this.autoLeft - cumulativeWidth) + 0.5, (startPoint.y + adjustHeight +10), pixelToPoint(taskbar.progressWidth ), pixelToPoint(this.height), progressFormat);
                        if (!isNullOrUndefined(result.remainder)) {
                            this.remainString = result.remainder;
                            this.stringLeft = detail.endPoint;
                            // this.rightTaskLabel.isLeftCalculated = true;
                        }
                    }
                    else{
                        if (this.isAutoFit()) {
                            taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + (this.autoLeft - cumulativeWidth) + 0.5  - (taskLabelPadding.left + taskLabelPadding.right), (startPoint.y + adjustHeight +10) - (taskLabelPadding.top + taskLabelPadding.bottom) , (taskbar.progressWidth ), pixelToPoint(this.height), progressFormat);
                        }
                        else {
                            taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + pixelToPoint(this.autoLeft - cumulativeWidth) + 0.5  - (taskLabelPadding.left + taskLabelPadding.right), (startPoint.y + adjustHeight +10)  - (taskLabelPadding.top + taskLabelPadding.bottom), pixelToPoint(taskbar.progressWidth ), pixelToPoint(this.height), progressFormat);
                        }
                    }
                }
                    this.autoLeft = 0;
                    this.isCompletedAutotask = false;
                    this.startPage = pageIndex;
                }
                else if (taskbar.autoEndDate <= detail.endDate && detail.startDate <= taskbar.autoEndDate && !this.isCompletedAutotask) {
                    if (!this.isStartPoint) {
                        this.taskStartPoint = Object.assign({}, startPoint);
                        this.isStartPoint = true;
                    }
                    else if(!taskbar.isAutoSchedule && taskbar.isParentTask){
                        taskGraphics.drawRectangle(manualParentBorderPen, null, startPoint.x + pixelToPoint(this.autoLeft + 0.5), startPoint.y + adjustHeight+10, pixelToPoint(taskbar.autoWidth), pixelToPoint(12));
                        taskGraphics.save();
                        taskGraphics.setTransparency(0.87);
                        taskGraphics.drawRectangle(manualBrush, startPoint.x + pixelToPoint(this.autoLeft + 0.5), startPoint.y + adjustHeight+10, pixelToPoint(taskbar.autoWidth), pixelToPoint(12));
                        taskGraphics.restore();
                        taskGraphics.drawRectangle(null, manualProgressBrush, startPoint.x + pixelToPoint(this.autoLeft + 0.5), startPoint.y + adjustHeight+10, pixelToPoint(taskbar.progressWidth), pixelToPoint(12));
                    }
                    if (!isNullOrUndefined(this.taskLabel)) {

                        if (isLabelString && isNullOrUndefined(taskbar.taskbarTemplate.value)) {
                            if (!isNullOrUndefined(this.remainString)) {
                                const result: PdfStringLayoutResult = this.getWidth(this.remainString, detail.endPoint - this.stringLeft, 15);
                                taskGraphics.drawString(result.lines[0].text, taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + pixelToPoint(this.autoLeft + 0.5)  - (taskLabelPadding.left + taskLabelPadding.right), (startPoint.y +adjustHeight+10)  - (taskLabelPadding.top + taskLabelPadding.bottom), pixelToPoint(taskbar.progressWidth), pixelToPoint(this.height), progressFormat);
                            }
                        }
                        else if (!isNullOrUndefined(this.taskLabel) && !isLabelString){
                            taskGraphics.drawString(this.taskLabel.toString(), taskLabelFont, fontColor, taskLabelFontBrush, startPoint.x + pixelToPoint(this.autoLeft + 0.5)  - (taskLabelPadding.left + taskLabelPadding.right), (startPoint.y +adjustHeight+10)  - (taskLabelPadding.top + taskLabelPadding.bottom), pixelToPoint(taskbar.progressWidth), pixelToPoint(this.height), progressFormat);
                        }
                    }
                    this.isCompletedAutotask = true;
                    this.endPage = pageIndex;
                }
                else if (taskbar.autoStartDate < detail.startDate && taskbar.autoEndDate > detail.endDate) {
                    if (!this.isStartPoint) {
                        this.taskStartPoint = Object.assign({}, startPoint);
                        this.isStartPoint = true;
                    }
                    if (!taskbar.isAutoSchedule && taskbar.isParentTask) {
                        let progressBoundsWidth: number = 0;
                        if (this.progressWidth <= detail.totalWidth) {
                            progressBoundsWidth = this.progressWidth;
                        } else {
                            progressBoundsWidth = detail.totalWidth;
                        }
                        if (this.isAutoFit()) {
                            taskGraphics.drawRectangle(null, manualProgressBrush, startPoint.x + (this.autoLeft + 0.5), startPoint.y + adjustHeight + 10, (progressBoundsWidth), pixelToPoint(12));
                        }
                        else {
                            if (taskbar.progressWidth !== 0) {
                                taskGraphics.drawRectangle(null, manualProgressBrush, startPoint.x + pixelToPoint(this.autoLeft + 0.5), startPoint.y + adjustHeight + 10, pixelToPoint(progressBoundsWidth), pixelToPoint(12))
                            }
                        }
                        this.progressWidth -= progressBoundsWidth;
                        if (this.isAutoFit()) {
                            taskGraphics.drawRectangle(manualParentBorderPen, null, startPoint.x + (this.autoLeft) + 0.5, startPoint.y + adjustHeight + 10, (detail.totalWidth), pixelToPoint(12));
                        }
                        else {
                            taskGraphics.drawRectangle(manualParentBorderPen, null, startPoint.x + pixelToPoint(this.autoLeft) + 0.5, startPoint.y + adjustHeight + 10, pixelToPoint(detail.totalWidth), pixelToPoint(12));
                        }
                        taskGraphics.save();
                        taskGraphics.setTransparency(0.87);

                        if (this.isAutoFit()) {
                            taskGraphics.drawRectangle(null, manualBrush, startPoint.x + (this.autoLeft - cumulativeWidth) + 0.5, startPoint.y + adjustHeight + 10, (detail.totalWidth), pixelToPoint(12));
                        }
                        else {
                            taskGraphics.drawRectangle(null, manualBrush, startPoint.x + pixelToPoint(this.autoLeft) + 0.5, startPoint.y + adjustHeight + 10, pixelToPoint(detail.totalWidth), pixelToPoint(12));
                        }
                        taskGraphics.restore();


                    }
                    this.isCompletedAutotask = false;
                    this.autoWidth -= detail.totalWidth;
                }
            }
            this.drawIndicators(page, taskGraphics, startPoint, detail, cumulativeWidth, rowHeight, adjustHeight, font, taskbar);
            this.drawRollupTaskbars(
                taskGraphics,
                startPoint,
                detail,
                cumulativeWidth,
                taskbar,
                adjustHeight
            );
        } else {
            if (this.parent.renderBaseline) {
                const baselineDescriptors: IBaselineDescriptor[] = this.getBaselineDescriptors(taskbar);
                const taskbarHeight: number = this.parent.chartRowsModule.taskBarHeight;
                const adjustHeight: number = pixelToPoint((this.parent.rowHeight - taskbarHeight) / 4.5);
                for (let i: number = 0; i < baselineDescriptors.length; i++) {
                    const descriptor: IBaselineDescriptor = baselineDescriptors[i as number];
                    if (!isNullOrUndefined(descriptor.duration) && descriptor.duration == 0) {
                        this.drawMilestone(
                            page, startPoint, detail, cumulativeWidth, taskbar, true, rowHeight, font,
                            descriptor, baselineDescriptors.length, i, adjustHeight);
                    }
                    else {
                        const baselineLayout: { yOffset: number; height: number } =
                            this.getBaselineVerticalLayout(taskbar, baselineDescriptors.length, i, adjustHeight);
                        const baselineTop: number = adjustHeight + pixelToPoint(taskbarHeight + 3) + baselineLayout.yOffset;
                        if (this.isAutoFit()) {
                            taskGraphics.drawRectangle(
                                baselinePen, baselineBrush,startPoint.x + (descriptor.left - cumulativeWidth) + 0.5,
                                startPoint.y + baselineTop, (descriptor.width), baselineLayout.height);
                        }
                        else {
                            taskGraphics.drawRectangle(
                                baselinePen, baselineBrush, startPoint.x + pixelToPoint(descriptor.left - cumulativeWidth) + 0.5,
                                startPoint.y + baselineTop, pixelToPoint(descriptor.width), baselineLayout.height);
                        }
                    }
                }
            }
            this.drawMilestone(page, startPoint, detail, cumulativeWidth, taskbar, false, rowHeight, font);
        }
        this.drawRightLabel(page, startPoint, detail, cumulativeWidth);
        return isNextPage;
    }
    /* eslint-enable */
    /**
     * @param {IGanttStyle} ganttStyle .
     * @returns {PdfFont}
     * Customizes the font based on the Gantt style.
     */
    private getPdfFont(ganttStyle: IGanttStyle): PdfFont {
        let font: PdfFont;
        if (ganttStyle && ganttStyle.label && (ganttStyle.label.fontSize || ganttStyle.label.fontStyle ||
            ganttStyle.label.fontFamily)) {
            const fontSize: number = ganttStyle.label.fontSize ? ganttStyle.label.fontSize : this.defaultFontSize;
            const fontFamilyValue: any = ganttStyle.label.fontFamily;
            const fontFamily: PdfFontFamily = ganttStyle.label.fontFamily ?
                fontFamilyValue : this.fontFamily;
            const fontStyleValue: any = ganttStyle.label.fontStyle;
            const fontStyle: PdfFontStyle = ganttStyle.label.fontStyle ?
                this.parent.pdfExportModule.helper['getFontStyle'](fontStyleValue) : PdfFontStyle.Regular;
            font = new PdfStandardFont(fontFamily, fontSize, fontStyle);
        }
        return font;
    }

    /**
     * @param {PdfGraphics} taskGraphics .
     * @param {PointF} startPoint .
     * @param {TimelineDetails} detail .
     * @param {number} cumulativeWidth .
     * @param {PdfGanttTaskbarCollection} taskbar .
     * @param {number} adjustHeight .
     * @returns {void}
     * Draw the rollup taskbars for a parent task row below the parent taskbar.
     */
    private drawRollupTaskbars(
        taskGraphics: PdfGraphics, startPoint: PointF, detail: TimelineDetails, cumulativeWidth: number,
        taskbar: PdfGanttTaskbarCollection, adjustHeight: number
    ): void {
        const rollupTaskbars: PdfRollupTaskbarDescriptor[] = taskbar.rollupTaskbars;

        if (isNullOrUndefined(rollupTaskbars) || rollupTaskbars.length === 0) {
            return;
        }

        const isAutoFit: boolean = this.isAutoFit();
        let rollupY: number = startPoint.y + adjustHeight + pixelToPoint(taskbar.height + 2);
        const rollupHeight: number = pixelToPoint(2);

        if (!taskbar.isAutoSchedule && taskbar.isParentTask) {
            // Added rollup height and 2px padding for manual parent task to avoid overlapping with the manual taskbar
            rollupY = rollupY + rollupHeight + pixelToPoint(2);
        }

        rollupTaskbars.forEach((rollup: PdfRollupTaskbarDescriptor) => {

            const childTaskbar: PdfGanttTaskbarCollection = rollup.childTaskbar;

            if (rollup.isMilestone) {

                if (
                    isNullOrUndefined(rollup.startDate) ||
                    detail.startDate > rollup.startDate ||
                    detail.endDate < rollup.startDate
                ) {
                    return;
                }

                const milestoneSize: number = pixelToPoint(5);

                const milestonePen: PdfPen =
                    new PdfPen(childTaskbar.milestoneColor);

                const milestoneBrush: PdfBrush =
                    new PdfSolidBrush(childTaskbar.milestoneColor);

                const milestoneCenterX: number =
                    startPoint.x + (
                        isAutoFit
                            ? rollup.left - cumulativeWidth
                            : pixelToPoint(rollup.left - cumulativeWidth)
                    );

                const milestoneCenterY: number =
                    rollupY + pixelToPoint(1);

                taskGraphics.save();
                taskGraphics.translateTransform(
                    milestoneCenterX,
                    milestoneCenterY
                );

                taskGraphics.rotateTransform(45);

                taskGraphics.drawRectangle(
                    milestonePen,
                    milestoneBrush,
                    -milestoneSize / 2,
                    -milestoneSize / 2,
                    milestoneSize,
                    milestoneSize
                );

                taskGraphics.restore();
                return;
            }

            const rollupLeft: number =
                Math.max(rollup.left, cumulativeWidth);

            const rollupRight: number =
                Math.min(
                    rollup.left + rollup.width,
                    cumulativeWidth + detail.totalWidth
                );

            if (rollupRight <= rollupLeft) {
                return;
            }

            const x: number =
                startPoint.x + (
                    isAutoFit
                        ? rollupLeft - cumulativeWidth
                        : pixelToPoint(rollupLeft - cumulativeWidth)
                );

            const width: number =
                isAutoFit
                    ? rollupRight - rollupLeft
                    : pixelToPoint(rollupRight - rollupLeft);

            const rollupPen: PdfPen =
                new PdfPen(childTaskbar.taskBorderColor);

            const rollupBrush: PdfBrush =
                new PdfSolidBrush(childTaskbar.taskColor);

            taskGraphics.drawRectangle(
                rollupPen,
                rollupBrush,
                x,
                rollupY,
                width,
                rollupHeight
            );

            const progressRight: number = Math.min(
                rollupRight,
                rollup.left + rollup.progressWidth
            );

            if (progressRight > rollupLeft) {

                const progressPen: PdfPen =
                    new PdfPen(childTaskbar.progressColor);

                const progressBrush: PdfBrush =
                    new PdfSolidBrush(childTaskbar.progressColor);

                const progressX: number =
                    startPoint.x + (
                        isAutoFit
                            ? rollupLeft - cumulativeWidth
                            : pixelToPoint(rollupLeft - cumulativeWidth)
                    );

                const progressWidth: number =
                    isAutoFit
                        ? progressRight - rollupLeft
                        : pixelToPoint(progressRight - rollupLeft);

                taskGraphics.drawRectangle(
                    progressPen,
                    progressBrush,
                    progressX,
                    rollupY,
                    progressWidth,
                    rollupHeight
                );
            }
        });
    }

    /* eslint-enable */
    /**
     * @param {PdfPage} page .
     * @param {PointF} startPoint .
     * @param {TimelineDetails} detail .
     * @param {number} cumulativeWidth .
     * @returns {void}
     * Draw task right side label
     */
    private drawRightLabel(page: PdfPage, startPoint: PointF, detail: TimelineDetails, cumulativeWidth: number): void {
        let left: number;
        const graphics: PdfGraphics = page.graphics;
        if (!isNullOrUndefined(this.rightTaskLabel.value)) {
            if (this.rightTaskLabel.isLeftCalculated) {
                left = this.rightTaskLabel.left;
            } else {
                if (this.isAutoFit()) {
                    left = (this.rightTaskLabel.left);
                }
                else {
                    left = pixelToPoint(this.rightTaskLabel.left);
                }
            }
            let actualLeft: number;
            if (this.isAutoFit()) {
                actualLeft = left - (cumulativeWidth) + startPoint.x;
            }
            else {
                actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x;
            }
            const leftForLabel : number = this.isAutoFit() ? pixelToPoint(left) : left;
            if (detail.startPoint <= leftForLabel && leftForLabel < detail.endPoint &&
                !isNullOrUndefined(this.rightTaskLabel.value) && !this.rightTaskLabel.isCompleted) {
                const result: PdfStringLayoutResult = this.getWidth(this.rightTaskLabel.value, detail.endPoint - leftForLabel, 15);
                let font: PdfFont = new PdfStandardFont(this.fontFamily, this.defaultFontSize);
                let customizedFont : PdfFont;
                const ganttStyle : IGanttStyle = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle;
                if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) && (!isNullOrUndefined(ganttStyle.label.fontSize)
                    || !isNullOrUndefined(ganttStyle.label.fontStyle) ||
                    !isNullOrUndefined(ganttStyle.label.fontFamily))) {
                    customizedFont = this.getPdfFont(ganttStyle);
                }
                if (!isNullOrUndefined(customizedFont)) {
                    font = customizedFont;
                }
                let padding: any = { left: 0, right: 0, top: 0, bottom: 0 };
                if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) &&
                    !isNullOrUndefined(ganttStyle.label.padding)) {
                    padding = ganttStyle.label.padding;
                }
                if (!isNullOrUndefined(this.parent.pdfExportModule['helper']['exportProps'].ganttStyle) &&
                    this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font) {
                    font = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font;
                }
                const adjustHeight: number = (pixelToPoint(this.parent.rowHeight) - result.actualSize.height) / 2;
                const point: PointF = new PointF(actualLeft + padding.left, startPoint.y + adjustHeight + padding.top);
                const size: SizeF = new SizeF((page['contentWidth'] - actualLeft) - (padding.left + padding.right),
                                              result.actualSize.height - (padding.top + padding.bottom));
                const labelBounds: RectangleF = new RectangleF(point, size);
                const labelFormat: PdfStringFormat = new PdfStringFormat();
                labelFormat.alignment = PdfTextAlignment.Left;
                labelFormat.lineAlignment = PdfVerticalAlignment.Middle;
                if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) && !isNullOrUndefined(ganttStyle.label.format) &&
                                                                        !isNullOrUndefined(ganttStyle.label.format.alignment)) {
                    labelFormat.alignment = ganttStyle.label.format.alignment;
                }
                if (result.actualSize.width > 0) {
                    const fontColor: PdfPen = null;
                    const ganttStyle : IGanttStyle = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle;
                    let fontBrush: PdfBrush = new PdfSolidBrush((ganttStyle && ganttStyle.label && ganttStyle.label.fontBrush) ?
                        ganttStyle.label.fontBrush : this.labelColor);
                    if (this.isInactive) {
                        fontBrush = new PdfSolidBrush(new PdfColor(200, 200, 200));
                    }
                    /* eslint-disable-next-line */
                    let labelBrush :PdfBrush = null;
                    if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) &&
                                                                            !isNullOrUndefined(ganttStyle.label.backgroundColor)) {
                        labelBrush = new PdfSolidBrush(ganttStyle.label.backgroundColor);
                    }
                    let lablePen: PdfPen = null;
                    if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) &&
                                                                            !isNullOrUndefined(ganttStyle.label.borderColor)) {
                        lablePen = new PdfPen(ganttStyle.label.borderColor);
                    }
                    const strSize: SizeF = font.measureString(result.lines[0].text);
                    graphics.drawRectangle(lablePen, labelBrush, labelBounds.x - 3, labelBounds.y, strSize.width + 6, strSize.height);
                    graphics.drawString(result.lines[0].text, font, fontColor, fontBrush, labelBounds.x,
                                        labelBounds.y, size.width, size.height, labelFormat);
                    if (result.remainder !== null) {
                        this.rightTaskLabel.value = result.remainder;
                        this.rightTaskLabel.left = detail.endPoint;
                        this.rightTaskLabel.isLeftCalculated = true;
                    } else {
                        this.rightTaskLabel.isCompleted = true;
                    }
                } else {
                    this.rightTaskLabel.left = detail.endPoint;
                }
            }
        }
        else {
            if (!isNullOrUndefined(this.labelSettings.rightLabel.image)) {
                this.previousWidthofRightImage = 0;
                this.previousWidthofRightValue = 0;
                for (let i: number = 0; i < this.labelSettings.rightLabel.image.length; i++) {
                    this.drawRigthlabelImage(page, startPoint, detail, cumulativeWidth,
                                             this.labelSettings.rightLabel.image[i as number]);
                    if (this.labelSettings.rightLabel.value) {
                        const value: string[] = this.labelSettings.rightLabel.value.split(',');
                        if (value) {
                            this.rightTaskLabel.isCompleted = false;
                            this.drawRightLabelValue(page, startPoint, detail,
                                                     cumulativeWidth - this.spaceBetweenImageAndValue, value[i as number]);
                        }
                    }
                }
            }
            else if (this.labelSettings.rightLabel.value) {
                this.drawRightLabelValue(page, startPoint, detail, cumulativeWidth, this.labelSettings.rightLabel.value);
            }
        }
    }
    private drawRigthlabelImage(page: PdfPage, startPoint: PointF, detail: TimelineDetails,
                                cumulativeWidth: number, rightImage: Image): void {
        let left: number;
        const graphics: PdfGraphics = page.graphics;
        let labelBounds: RectangleF;
        if (!isNullOrUndefined(this.labelSettings.rightLabel) && !isNullOrUndefined(this.labelSettings.rightLabel.image)) {
            if (this.labelSettings.isLeftCalculated) {
                left = this.rightTaskLabel.left;
            } else {
                if (this.isAutoFit()) {
                    if (this.labelSettings.rightLabel.image.length > 1) {
                        left = this.rightTaskLabel.left + + this.previousWidthofRightValue;
                        this.previousWidthofRightImage = rightImage.width;
                    } else {
                        left = (this.rightTaskLabel.left);
                    }
                }
                else {
                    let value: string[];
                    if (!isNullOrUndefined(this.labelSettings.rightLabel.value)) {
                        value = this.labelSettings.rightLabel.value.split(',');
                    }
                    if (this.labelSettings.rightLabel.image.length > 1 && value.length > 1) {
                        left = pixelToPoint(this.rightTaskLabel.left) + this.previousWidthofRightValue;
                        this.previousWidthofRightImage = rightImage.width;
                    }
                    else if (this.labelSettings.rightLabel.image.length > 1) {
                        left = pixelToPoint(this.rightTaskLabel.left) + this.previousWidthofRightImage;
                        this.previousWidthofRightImage = rightImage.width;
                    }
                    else {
                        left = pixelToPoint(this.rightTaskLabel.left);
                    }
                }
            }
            let actualLeft: number;
            if (this.isAutoFit()) {
                actualLeft = left - (cumulativeWidth) + startPoint.x;
            }
            else {
                actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x;
            }
            const leftForLabel: number = this.isAutoFit() ? pixelToPoint(left) : left;
            if (detail.startPoint <= leftForLabel && leftForLabel < detail.endPoint &&
                !isNullOrUndefined(this.labelSettings.rightLabel) && !this.rightTaskLabel.isCompleted) {
                const result: SizeF = new SizeF(rightImage.width, rightImage.height);
                const adjustHeight: number = (pixelToPoint(this.parent.rowHeight) - result.height) / 2;
                const point: PointF = new PointF(actualLeft, startPoint.y + adjustHeight);
                const size: SizeF = new SizeF(result.width, result.height);
                labelBounds = new RectangleF(point, size);
                const image: PdfBitmap = new PdfBitmap(rightImage.base64);
                if (result.width > 0) {
                    graphics.drawImage(image, labelBounds.x, labelBounds.y, result.width, result.height);
                    if (this.labelSettings.rightLabel.value !== null) {
                        this.rightTaskLabel.isLeftCalculated = true;
                    } else {
                        if (isNullOrUndefined(this.labelSettings.rightLabel.value)) {
                            this.rightTaskLabel.isCompleted = true;
                        }

                    }
                } else {
                    this.rightTaskLabel.left = detail.endPoint;
                }
            }
        }
    }
    private drawRightLabelValue(page: PdfPage, startPoint: PointF, detail: TimelineDetails, cumulativeWidth: number,
                                rightString: string): void {
        let left: number;
        const graphics: PdfGraphics = page.graphics;
        if (!isNullOrUndefined(this.labelSettings.rightLabel.value)) {
            if (this.labelSettings.isLeftCalculated) {
                left = this.rightTaskLabel.left;
            } else {
                if (this.isAutoFit()) {
                    if (this.labelSettings.rightLabel.image) {
                        if (this.labelSettings.rightLabel.image.length > 1) {
                            left = this.rightTaskLabel.left + this.previousWidthofRightImage + this.previousWidthofRightValue;
                            if (!isNullOrUndefined(rightString)) {
                                const result: PdfStringLayoutResult = this.getWidthofrightLabel(rightString, detail.endPoint - left, 15);
                                this.previousWidthofRightValue += result.actualSize.width + this.previousWidthofRightImage;
                            }
                        }
                        else {
                            left = this.rightTaskLabel.left + this.labelSettings.rightLabel.image[0].width;
                        }
                    }
                    else {
                        left = (this.rightTaskLabel.left);
                    }

                }
                else {
                    if (this.labelSettings.rightLabel.image) {
                        if (this.labelSettings.rightLabel.image.length > 1) {
                            left = pixelToPoint(this.rightTaskLabel.left) + this.previousWidthofRightImage + this.previousWidthofRightValue;
                            if (!isNullOrUndefined(rightString)) {
                                const result: PdfStringLayoutResult = this.getWidthofrightLabel(rightString, detail.endPoint - left, 15);
                                this.previousWidthofRightValue += result.actualSize.width + this.previousWidthofRightImage;
                            }
                        }
                        else {
                            left = pixelToPoint(this.rightTaskLabel.left) + this.labelSettings.rightLabel.image[0].width;

                        }
                    }
                    else {
                        left = pixelToPoint(this.rightTaskLabel.left);
                    }
                }
            }
            let actualLeft: number;
            if (this.isAutoFit()) {
                actualLeft = left - (cumulativeWidth) + startPoint.x;
            }
            else {
                actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x;
            }
            const leftForLabel: number = this.isAutoFit() ? pixelToPoint(left) : left;
            if (detail.startPoint <= leftForLabel && leftForLabel < detail.endPoint &&
                !isNullOrUndefined(rightString) && !this.rightTaskLabel.isCompleted) {
                const result: PdfStringLayoutResult = this.getWidthofrightLabel(rightString, detail.endPoint - leftForLabel, 15);
                let font: PdfFont = new PdfStandardFont(this.fontFamily, this.defaultFontSize);
                if (!isNullOrUndefined(this.parent.pdfExportModule['helper']['exportProps'].ganttStyle) &&
                    this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font) {
                    font = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font;
                }
                const adjustHeight: number = (pixelToPoint(this.parent.rowHeight) - result.actualSize.height) / 2;
                const point: PointF = new PointF(actualLeft, startPoint.y + adjustHeight);
                const size: SizeF = new SizeF(result.actualSize.width, result.actualSize.height);
                const labelBound: RectangleF = new RectangleF(point, size);
                const labelFormat: PdfStringFormat = new PdfStringFormat();
                labelFormat.alignment = PdfTextAlignment.Right;
                labelFormat.lineAlignment = PdfVerticalAlignment.Middle;
                if (result.actualSize.width > 0) {
                    const fontColor: PdfPen = null;
                    const fontBrush: PdfBrush = new PdfSolidBrush(this.labelColor);
                    const rightLabelSettings: ITemplateDetails = this.labelSettings.rightLabel;
                    const fontFamily: PdfFontFamily = (rightLabelSettings.fontStyle && rightLabelSettings.fontStyle.fontFamily) ?
                        rightLabelSettings.fontStyle.fontFamily : (this.fontFamily || PdfFontFamily.Helvetica);
                    const fontSize: number = (rightLabelSettings.fontStyle && rightLabelSettings.fontStyle.fontSize) ?
                        rightLabelSettings.fontStyle.fontSize : (font['fontSize'] || this.defaultFontSize);
                    const fontStyle: PdfFontStyle = (rightLabelSettings.fontStyle &&
                            typeof rightLabelSettings.fontStyle.fontStyle === 'string')
                        ? this.parent.pdfExportModule.helper['getFontStyle'](rightLabelSettings.fontStyle.fontStyle)
                        : (rightLabelSettings.fontStyle && rightLabelSettings.fontStyle.fontStyle)
                            ? rightLabelSettings.fontStyle.fontStyle
                            : PdfFontStyle.Regular;
                    const newFont: PdfFont = new PdfStandardFont(fontFamily, fontSize, fontStyle);
                    const newFontBrush: PdfBrush = rightLabelSettings.fontStyle.fontColor ?  new PdfSolidBrush(
                        rightLabelSettings.fontStyle.fontColor) : fontBrush;
                    /* eslint-disable-next-line */
                    graphics.drawString(rightString, newFont, fontColor, newFontBrush, labelBound.x, labelBound.y, result.actualSize.width, result.actualSize.height, labelFormat);
                    if (!isNullOrUndefined(result.remainder) && result.remainder !== null) {
                        this.rightTaskLabel.value = result.remainder;
                        this.rightTaskLabel.left = detail.endPoint;
                        this.rightTaskLabel.isLeftCalculated = true;
                    } else {
                        if (isNullOrUndefined(rightLabelSettings.value)) {
                            this.rightTaskLabel.isCompleted = true;
                        }
                    }
                } else {
                    this.rightTaskLabel.left = detail.endPoint;
                }
            }
        }
    }
    /**
     * @param {PdfPage} page .
     * @param {PointF} startPoint .
     * @param {TimelineDetails} detail .
     * @param {number} cumulativeWidth .
     * @param {PdfGanttTaskbarCollection} taskbar .
     * @returns {void}
     * Draw task left task label
     */
    private drawLeftLabel(
        page: PdfPage,
        startPoint: PointF,
        detail: TimelineDetails,
        cumulativeWidth: number,
        taskbar: PdfGanttTaskbarCollection
    ): void {
        const graphics: PdfGraphics = page.graphics;
        let left: number;
        if (!isNullOrUndefined(this.leftTaskLabel.value)) {
            let labelLeft: number = 0;
            labelLeft = this.left;
            if (!this.leftTaskLabel.isLeftCalculated) {
                const result: PdfStringLayoutResult = this.getWidth(this.leftTaskLabel.value, Number.MAX_VALUE, 15);
                const reduceLeft: number = this.isMilestone ? Math.floor(this.parent.chartRowsModule.taskBarHeight / 2) + 33 : 33; // 33 indicates default timeline cell width
                if (this.isAutoFit()) {
                    left = (labelLeft - reduceLeft) - result.actualSize.width;
                }
                else {
                    left = pixelToPoint(labelLeft - reduceLeft) - result.actualSize.width;
                }
                this.leftTaskLabel.left = left;
                this.leftTaskLabel.isLeftCalculated = true;
            } else {
                left = this.leftTaskLabel.left;
            }
            let actualLeft: number;
            if (this.isAutoFit()) {
                actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x;
                if (!taskbar.isAutoSchedule && taskbar.isParentTask) {
                    const leftValue: number = taskbar.left - taskbar.autoLeft;
                    if (taskbar.left < taskbar.autoLeft) {
                        actualLeft = left - cumulativeWidth + startPoint.x;
                    }
                    else {
                        actualLeft = left - cumulativeWidth + startPoint.x - leftValue;
                    }
                }
            }
            else {
                actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x;
                if (!taskbar.isAutoSchedule && taskbar.isParentTask) {
                    const leftValue: number = pixelToPoint(taskbar.left) - pixelToPoint(taskbar.autoLeft);
                    if (taskbar.left < taskbar.autoLeft) {
                        actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x;
                    }
                    else {
                        actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x - leftValue;
                    }
                }
            }
            const leftForLabel: number = this.isAutoFit() ? pixelToPoint(left) : left;
            if (detail.startPoint <= leftForLabel && leftForLabel < detail.endPoint && !isNullOrUndefined(this.leftTaskLabel.value)
                && !this.leftTaskLabel.isCompleted) {
                const result: PdfStringLayoutResult = this.getWidth(this.leftTaskLabel.value, detail.endPoint - leftForLabel, 15);
                let font: PdfFont = new PdfStandardFont(this.fontFamily, this.defaultFontSize);
                let customizedFont : PdfFont;
                const ganttStyle : IGanttStyle = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle;
                if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) && (!isNullOrUndefined(ganttStyle.label.fontSize)
                    || !isNullOrUndefined(ganttStyle.label.fontStyle) ||
                    !isNullOrUndefined(ganttStyle.label.fontFamily))) {
                    customizedFont = this.getPdfFont(ganttStyle);
                }
                if (!isNullOrUndefined(customizedFont)) {
                    font = customizedFont;
                }
                if (!isNullOrUndefined(this.parent.pdfExportModule['helper']['exportProps'].ganttStyle) &&
                    this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font) {
                    font = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font;
                }
                let padding: any = { left: 0, right: 0, top: 0, bottom: 0 };
                if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) &&
                         !isNullOrUndefined(ganttStyle.label.padding)) {
                    padding = ganttStyle.label.padding;
                }
                const adjustHeight: number = (pixelToPoint(this.parent.rowHeight) - result.actualSize.height) / 2;
                const rightLabelpoint: PointF = new PointF(actualLeft + padding.left, startPoint.y + adjustHeight + padding.top);
                const rightLabelSize: SizeF = new SizeF(result.actualSize.width - (padding.left + padding.right),
                                                        result.actualSize.height - (padding.top + padding.bottom));
                const rightLabelBounds: RectangleF = new RectangleF(rightLabelpoint, rightLabelSize);
                const rightLabelFormat: PdfStringFormat = new PdfStringFormat();
                rightLabelFormat.alignment = PdfTextAlignment.Right;
                rightLabelFormat.lineAlignment = PdfVerticalAlignment.Middle;
                if (result.actualSize.width > 0) {
                    const fontColor: PdfPen = null;
                    /* eslint-disable-next-line */
                    let fontBrush: PdfBrush = new PdfSolidBrush((ganttStyle && ganttStyle.label && ganttStyle.label.fontBrush) ?
                        ganttStyle.label.fontBrush : this.labelColor);
                    /* eslint-disable-next-line */
                    let labelBrush :PdfBrush = null;
                    if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) &&
                                                                            !isNullOrUndefined(ganttStyle.label.backgroundColor)) {
                        labelBrush = new PdfSolidBrush(ganttStyle.label.backgroundColor);
                    }
                    let lablePen: PdfPen = null;
                    if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) &&
                                                                            !isNullOrUndefined(ganttStyle.label.borderColor)) {
                        lablePen = new PdfPen(ganttStyle.label.borderColor);
                    }
                    const strSize: SizeF = font.measureString(result.lines[0].text);
                    graphics.drawRectangle(lablePen, labelBrush, rightLabelBounds.x - 3,
                                           rightLabelBounds.y, strSize.width + 6, strSize.height);
                    graphics.drawString(result.lines[0].text, font, fontColor, fontBrush, rightLabelBounds.x,
                                        rightLabelBounds.y, result.actualSize.width, result.actualSize.height, rightLabelFormat);
                    if (result.remainder !== null) {
                        this.leftTaskLabel.value = result.remainder;
                        this.leftTaskLabel.left = detail.endPoint;
                    } else {
                        this.leftTaskLabel.isCompleted = true;
                    }
                } else {
                    this.leftTaskLabel.left = detail.endPoint;
                }
            }
        }
        else {
            if (!isNullOrUndefined(this.labelSettings.leftLabel) && !isNullOrUndefined(this.labelSettings.leftLabel.image)) {
                this.previousWidthofLeftImage = 0;
                this.previousWidthofLeftValue = 0;
                this.totalLeftWidth = 0;
                for (let i: number = 0; i < this.labelSettings.leftLabel.image.length; i++) {
                    let value: string[];
                    let result: PdfStringLayoutResult;
                    if (!isNullOrUndefined(this.labelSettings.leftLabel.value)) {
                        value = this.labelSettings.leftLabel.value.split(',');
                        result = this.getWidth(value[i as number], Number.MAX_VALUE, 15);
                    }
                    const totalstringWidth: number = !isNullOrUndefined(result) ? result.actualSize.width : 0;
                    this.totalLeftWidth += this.labelSettings.leftLabel.image[i as number].width + totalstringWidth;
                }
                for (let i: number = 0; i < this.labelSettings.leftLabel.image.length; i++) {
                    this.drawLeftLabelImage(page, startPoint, detail, cumulativeWidth, this.labelSettings.leftLabel.image[i as number]);
                    if (this.labelSettings.leftLabel.value) {
                        const value: string[] = this.labelSettings.leftLabel.value.split(',');
                        if (value) {
                            this.drawLeftLabelValue(page, startPoint, detail,
                                                    cumulativeWidth - this.spaceBetweenImageAndValue, value[i as number]);
                        }
                    }
                }

            }
            else if (!isNullOrUndefined(this.labelSettings.leftLabel) && !isNullOrUndefined(this.labelSettings.leftLabel.value)) {
                this.drawLeftLabelValue(page, startPoint, detail, cumulativeWidth, this.labelSettings.leftLabel.value);
            }
        }
    }
    private drawLeftLabelImage(page: PdfPage, startPoint: PointF, detail: TimelineDetails, cumulativeWidth: number,
                               leftLabelImage: Image): void {
        const graphics: PdfGraphics = page.graphics;
        let left: number;
        let labelLeft: number = 0;
        labelLeft = this.left;
        if (!isNullOrUndefined(this.labelSettings.leftLabel) && !isNullOrUndefined(this.labelSettings.leftLabel.image)) {
            if (!this.leftTaskLabel.isLeftCalculated) {
                const result: SizeF = new SizeF(leftLabelImage.width, leftLabelImage.height);
                const reduceLeft: number = this.isMilestone ? Math.floor(this.parent.chartRowsModule.taskBarHeight / 2) + 33 : 33; // 33 indicates default timeline cell width
                const value: string[] = this.labelSettings.leftLabel.value.split(',');
                if (this.isAutoFit()) {
                    if (this.labelSettings.leftLabel.image.length > 0 && value.length > 0) {
                        left = labelLeft - this.totalLeftWidth - result.width;
                        this.previousWidthofLeftImage += result.width;
                    } else {
                        left = (labelLeft - reduceLeft) - result.width;
                    }

                }
                else {
                    if (this.labelSettings.leftLabel.image.length > 0 && value.length > 0) {
                        left = pixelToPoint(labelLeft) - this.totalLeftWidth - result.width;
                        this.previousWidthofLeftImage += result.width;
                    }
                    else {
                        left = pixelToPoint(labelLeft - reduceLeft) - result.width;
                    }
                }
                this.leftTaskLabel.left = left;
                this.leftTaskLabel.isLeftCalculated = true;
            } else {
                if (this.labelSettings.leftLabel.image.length > 1) {
                    left = this.leftTaskLabel.left + this.previousWidthofLeftValue;
                }
                else {
                    left = this.leftTaskLabel.left;
                }

            }
            let actualLeft: number;
            if (this.isAutoFit()) {
                actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x;
            }
            else {
                actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x;
            }
            if (detail.startPoint <= left && left < detail.endPoint && !isNullOrUndefined(leftLabelImage)
                && !this.leftTaskLabel.isCompleted) {
                const result: SizeF = new SizeF(leftLabelImage.width, leftLabelImage.height);
                const adjustHeight: number = (pixelToPoint(this.parent.rowHeight) - result.height) / 2;
                const rightLabelpoint: PointF = new PointF(actualLeft, startPoint.y + adjustHeight);
                const rightLabelSize: SizeF = new SizeF(result.width, result.height);
                const rightLabelBounds: RectangleF = new RectangleF(rightLabelpoint, rightLabelSize);
                const image: PdfBitmap = new PdfBitmap(leftLabelImage.base64);
                if (result.width > 0) {
                    graphics.drawImage(image, rightLabelBounds.x, rightLabelBounds.y, result.width, result.height);
                    this.totalLeftWidth = this.totalLeftWidth - result.width;
                } else {
                    this.leftTaskLabel.left = detail.endPoint;
                }
            }
        }
    }
    private drawLeftLabelValue(page: PdfPage, startPoint: PointF, detail: TimelineDetails,
                               cumulativeWidth: number, leftLabelValue: string): void {
        const graphics: PdfGraphics = page.graphics;
        let left: number;
        if (!isNullOrUndefined(leftLabelValue)) {
            let labelLeft: number = 0;
            labelLeft = this.left;
            if (!this.leftTaskLabel.isLeftCalculated) {
                const result: PdfStringLayoutResult = this.getWidthofLeftLabel(leftLabelValue, Number.MAX_VALUE, 15);
                const reduceLeft: number = this.isMilestone ? Math.floor(this.parent.chartRowsModule.taskBarHeight / 2) + 33 : 33; // 33 indicates default timeline cell width
                const value: string[] = this.labelSettings.leftLabel.value.split(',');
                if (this.isAutoFit()) {
                    const isLeftImageExist: boolean = !isNullOrUndefined(this.labelSettings.leftLabel.image) ? true : false;
                    const imageLength: number = isLeftImageExist ? this.labelSettings.leftLabel.image.length : 0;
                    if (value.length === 1 && isLeftImageExist && imageLength === 1) {
                        left = this.leftTaskLabel.left + this.previousWidthofLeftImage;
                        this.labelSettings.left = left;
                        const result: PdfStringLayoutResult = this.getWidthofLeftLabel(leftLabelValue, Number.MAX_VALUE, 15);
                        this.previousWidthofLeftValue += this.previousWidthofLeftImage + result.actualSize.width;
                    }
                    else if (value.length > 1 && isLeftImageExist && imageLength > 1) {
                        const totalWidth: number = (this.previousWidthofLeftValue !== 0) ? this.previousWidthofLeftValue
                            + this.previousWidthofLeftImage : this.previousWidthofLeftImage;
                        left = this.leftTaskLabel.left + totalWidth;
                        this.labelSettings.left = left;
                        const result: PdfStringLayoutResult = this.getWidthofLeftLabel(leftLabelValue, Number.MAX_VALUE, 15);
                        this.previousWidthofLeftValue += this.previousWidthofLeftImage + result.actualSize.width;
                    }
                    else {
                        left = (labelLeft - reduceLeft) - result.actualSize.width;
                    }
                }
                else {
                    left = pixelToPoint(labelLeft - reduceLeft) - result.actualSize.width;
                }
                this.leftTaskLabel.left = left;
                this.leftTaskLabel.isLeftCalculated = true;
            } else {
                const value: string[] = this.labelSettings.leftLabel.value.split(',');
                if (value.length === 1) {
                    left = this.leftTaskLabel.left + (this.previousWidthofLeftImage ? this.previousWidthofLeftImage : 0);
                    this.labelSettings.left = left;
                    const result: PdfStringLayoutResult = this.getWidthofLeftLabel(leftLabelValue, Number.MAX_VALUE, 15);
                    this.previousWidthofLeftValue += this.previousWidthofLeftImage + result.actualSize.width;
                }
                else if (value.length > 1) {
                    const totalWidth: number = (this.previousWidthofLeftValue !== 0) ?
                        this.previousWidthofLeftValue + this.previousWidthofLeftImage
                        : this.previousWidthofLeftImage;
                    left = this.leftTaskLabel.left + totalWidth;
                    this.labelSettings.left = left;
                    const result: PdfStringLayoutResult = this.getWidthofLeftLabel(leftLabelValue, Number.MAX_VALUE, 15);
                    this.previousWidthofLeftValue += this.previousWidthofLeftImage + result.actualSize.width;
                }
                else {
                    left = this.leftTaskLabel.left;
                }
            }
            let actualLeft: number;
            if (this.isAutoFit()) {
                actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x;
            }
            else {
                actualLeft = left - pixelToPoint(cumulativeWidth) + startPoint.x;
            }
            const leftForLabel: number = this.isAutoFit() ? pixelToPoint(left) : left;
            if (detail.startPoint <= leftForLabel && leftForLabel < detail.endPoint && !isNullOrUndefined(leftLabelValue)
                && !this.leftTaskLabel.isCompleted) {
                const result: PdfStringLayoutResult = this.getWidthofLeftLabel(leftLabelValue, detail.endPoint - leftForLabel, 15);
                let font: PdfFont = new PdfStandardFont(this.fontFamily, this.defaultFontSize);
                if (!isNullOrUndefined(this.parent.pdfExportModule['helper']['exportProps'].ganttStyle) &&
                    this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font) {
                    font = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font;
                }
                const adjustHeight: number = (pixelToPoint(this.parent.rowHeight) - result.actualSize.height) / 2;
                const rightLabelpoint: PointF = new PointF(actualLeft, startPoint.y + adjustHeight);
                const rightLabelSize: SizeF = new SizeF(result.actualSize.width, result.actualSize.height);
                const rightLabelBounds: RectangleF = new RectangleF(rightLabelpoint, rightLabelSize);
                const rightLabelFormat: PdfStringFormat = new PdfStringFormat();
                rightLabelFormat.alignment = PdfTextAlignment.Right;
                rightLabelFormat.lineAlignment = PdfVerticalAlignment.Middle;
                if (result.actualSize.width > 0) {
                    const fontColor: PdfPen = null;
                    const fontBrush: PdfBrush = new PdfSolidBrush(this.labelColor);
                    const leftLabelSettings: ITemplateDetails = this.labelSettings.leftLabel;
                    const fontFamily: PdfFontFamily = (leftLabelSettings.fontStyle && leftLabelSettings.fontStyle.fontFamily) ?
                        leftLabelSettings.fontStyle.fontFamily : (this.fontFamily || PdfFontFamily.Helvetica);
                    const fontSize: number = (leftLabelSettings.fontStyle && leftLabelSettings.fontStyle.fontSize) ?
                        leftLabelSettings.fontStyle.fontSize : (font['fontSize'] || this.defaultFontSize);
                    const fontStyle: PdfFontStyle = (leftLabelSettings.fontStyle &&
                            typeof leftLabelSettings.fontStyle.fontStyle === 'string')
                        ? this.parent.pdfExportModule.helper['getFontStyle'](leftLabelSettings.fontStyle.fontStyle)
                        : (leftLabelSettings.fontStyle && leftLabelSettings.fontStyle.fontStyle)
                            ? leftLabelSettings.fontStyle.fontStyle
                            : PdfFontStyle.Regular;
                    const newFont: PdfFont = new PdfStandardFont(fontFamily, fontSize, fontStyle);
                    const newFontBrush : PdfBrush = leftLabelSettings.fontStyle.fontColor ?
                        new PdfSolidBrush(leftLabelSettings.fontStyle.fontColor) : fontBrush;
                    graphics.drawString(leftLabelValue, newFont, fontColor, newFontBrush, rightLabelBounds.x,
                                        rightLabelBounds.y, result.actualSize.width, result.actualSize.height, rightLabelFormat);
                    const value: string[] = leftLabelSettings.value.split(',');
                    if ((!isNullOrUndefined(result.remainder)) && result.remainder !== null) {
                        this.leftTaskLabel.value = result.remainder;
                        this.leftTaskLabel.left = detail.endPoint;
                    }
                    else if (!isNullOrUndefined(leftLabelSettings.image) &&
                        leftLabelSettings.image.length === 1 && value.length === 1) {
                        this.leftTaskLabel.isCompleted = true;
                    }
                } else {
                    this.leftTaskLabel.left = detail.endPoint;
                }
            }
        }
    }
    private getWidth(value: string, width: number, height: number): PdfStringLayoutResult {
        let font: PdfFont;
        font = new PdfStandardFont(this.fontFamily, this.defaultFontSize);
        const ganttStyle : IGanttStyle = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle;
        if (!isNullOrUndefined(ganttStyle) && !isNullOrUndefined(ganttStyle.label) && (!isNullOrUndefined(ganttStyle.label.fontSize)
            || !isNullOrUndefined(ganttStyle.label.fontStyle) ||
            !isNullOrUndefined(ganttStyle.label.fontFamily))) {
            font = this.getPdfFont(ganttStyle);
            height = font.height;
        }
        if (!isNullOrUndefined(ganttStyle) && ganttStyle.font) {
            font = ganttStyle.font;
            height = font.height;
        }
        const layouter: PdfStringLayouter = new PdfStringLayouter();
        const progressFormat: PdfStringFormat = new PdfStringFormat();
        progressFormat.alignment = PdfTextAlignment.Left;
        progressFormat.wordWrap = PdfWordWrapType.Character;
        progressFormat.lineAlignment = PdfVerticalAlignment.Middle;
        /* eslint-disable-next-line */
        const result: PdfStringLayoutResult = layouter.layout(value, font, progressFormat, new SizeF(width, height), false, new SizeF(width, height));
        return result;
    }
    private getWidthofLeftLabel(value: string, width: number, height: number): PdfStringLayoutResult {
        const leftLabelSettings: ITemplateDetails = this.labelSettings.leftLabel;
        let font: PdfFont;
        if (leftLabelSettings.fontStyle.fontSize || leftLabelSettings.fontStyle.fontFamily ||
            leftLabelSettings.fontStyle.fontStyle) {
            const fontFamily: PdfFontFamily = (leftLabelSettings.fontStyle && leftLabelSettings.fontStyle.fontFamily) ?
                leftLabelSettings.fontStyle.fontFamily : (this.fontFamily || PdfFontFamily.Helvetica);
            const fontSize: number = (leftLabelSettings.fontStyle && leftLabelSettings.fontStyle.fontSize) ?
                leftLabelSettings.fontStyle.fontSize : this.defaultFontSize;
            const fontStyle: PdfFontStyle = (leftLabelSettings.fontStyle &&
                    typeof leftLabelSettings.fontStyle.fontStyle === 'string')
                ? this.parent.pdfExportModule.helper['getFontStyle'](leftLabelSettings.fontStyle.fontStyle)
                : (leftLabelSettings.fontStyle && leftLabelSettings.fontStyle.fontStyle)
                    ? leftLabelSettings.fontStyle.fontStyle
                    : PdfFontStyle.Regular;
            font = new PdfStandardFont(fontFamily, fontSize, fontStyle);
        }
        else {
            font = new PdfStandardFont(this.fontFamily, this.defaultFontSize);
        }
        if (!isNullOrUndefined(this.parent.pdfExportModule['helper']['exportProps'].ganttStyle) &&
            this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font) {
            font = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font;
        }
        const layouter: PdfStringLayouter = new PdfStringLayouter();
        const progressFormat: PdfStringFormat = new PdfStringFormat();
        progressFormat.alignment = PdfTextAlignment.Left;
        progressFormat.wordWrap = PdfWordWrapType.Character;
        progressFormat.lineAlignment = PdfVerticalAlignment.Middle;
        /* eslint-disable-next-line */
        const result: PdfStringLayoutResult = layouter.layout(value, font, progressFormat, new SizeF(width, height), false, new SizeF(width, height));
        return result;
    }
    private getWidthofrightLabel(value: string, width: number, height: number): PdfStringLayoutResult {
        const rightLabelSettings: ITemplateDetails = this.labelSettings.rightLabel;
        let font: PdfFont;
        if (rightLabelSettings.fontStyle.fontSize || rightLabelSettings.fontStyle.fontFamily ||
            rightLabelSettings.fontStyle.fontStyle) {
            const fontFamily: PdfFontFamily = (rightLabelSettings.fontStyle && rightLabelSettings.fontStyle.fontFamily) ?
                rightLabelSettings.fontStyle.fontFamily : (this.fontFamily || PdfFontFamily.Helvetica);
            const fontSize: number = (rightLabelSettings.fontStyle && rightLabelSettings.fontStyle.fontSize) ?
                rightLabelSettings.fontStyle.fontSize : this.defaultFontSize;
            const fontStyle: PdfFontStyle = (rightLabelSettings.fontStyle &&
                    typeof rightLabelSettings.fontStyle.fontStyle === 'string')
                ? this.parent.pdfExportModule.helper['getFontStyle'](rightLabelSettings.fontStyle.fontStyle)
                : (rightLabelSettings.fontStyle && rightLabelSettings.fontStyle.fontStyle)
                    ? rightLabelSettings.fontStyle.fontStyle
                    : PdfFontStyle.Regular;
            font = new PdfStandardFont(fontFamily, fontSize, fontStyle);
        }
        else {
            font = new PdfStandardFont(this.fontFamily, this.defaultFontSize);
        }
        if (!isNullOrUndefined(this.parent.pdfExportModule['helper']['exportProps'].ganttStyle) &&
            this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font) {
            font = this.parent.pdfExportModule['helper']['exportProps'].ganttStyle.font;
        }
        const layouter: PdfStringLayouter = new PdfStringLayouter();
        const progressFormat: PdfStringFormat = new PdfStringFormat();
        progressFormat.alignment = PdfTextAlignment.Left;
        progressFormat.wordWrap = PdfWordWrapType.Character;
        progressFormat.lineAlignment = PdfVerticalAlignment.Middle;
        /* eslint-disable-next-line */
        const result: PdfStringLayoutResult = layouter.layout(value, font, progressFormat, new SizeF(width, height), false, new SizeF(width, height));
        return result;
    }
    /**
     * @param {PdfGraphics} taskGraphics .
     * @param {PointF} startPoint .
     * @param {number} cumulativeWidth .
     * @param {number} adjustHeight .
     * @returns {void}
     * Draw Unscheduled Task
     */
    private drawUnscheduledTask(taskGraphics: PdfGraphics, startPoint: PointF, cumulativeWidth: number, adjustHeight: number): void {
        const taskBrush: PdfBrush = new PdfSolidBrush(this.taskColor);
        if (this.isAutoFit()) {
            taskGraphics.drawRectangle(taskBrush, startPoint.x + (this.left - cumulativeWidth),
                                       startPoint.y + adjustHeight, pixelToPoint(3), pixelToPoint(this.height));
        }
        else {
            taskGraphics.drawRectangle(taskBrush, startPoint.x + pixelToPoint(this.left - cumulativeWidth),
                                       startPoint.y + adjustHeight, pixelToPoint(3), pixelToPoint(this.height));
        }
    }

    public getMilestoneCenterOffset(): number {
        const adjustHeight: number = this.parent.renderBaseline ?
            pixelToPoint((this.parent.rowHeight - this.height) / 3.0) :
            pixelToPoint((this.parent.rowHeight - this.height) / 2.0);
        const milestoneSize: number = pixelToPoint(Math.floor(this.parent.chartRowsModule.taskBarHeight * 0.8));
        return this.getMilestoneVerticalOffset(adjustHeight) + milestoneSize / Math.sqrt(2);
    }

    private getMilestoneVerticalOffset(adjustHeight: number): number {
        return adjustHeight - (this.parent.chartRowsModule.taskBarHeight * 0.7) / 2;
    }

    /**
     * Draws milestone taskbar elements, including baseline milestones when requested.
     *
     * @param {PdfPage} page .
     * @param {PointF} startPoint .
     * @param {TimelineDetails} detail .
     * @param {number} cumulativeWidth .
     * @param {PdfGanttTaskbarCollection} taskbar .
     * @param {boolean} isBaseline .
     * @param {number} rowHeight .
     * @param {PdfFont} font .
     * @param {IBaselineDescriptor} baselineDescriptor .
     * @param {number} baselines .
     * @param {number} baselineSlot .
     * @param {number} baselineAdjustHeight .
     * @returns {void}
    Draw milestone task
     */
    private drawMilestone(page: PdfPage, startPoint: PointF, detail: TimelineDetails,
                          cumulativeWidth: number, taskbar: PdfGanttTaskbarCollection, isBaseline: boolean,
                          rowHeight: number, font: PdfFont, baselineDescriptor?: IBaselineDescriptor, baselines?: number,
                          baselineSlot?: number, baselineAdjustHeight?: number): void {
        const milestoneDate: Date = isBaseline ?
            (!isNullOrUndefined(baselineDescriptor) ? baselineDescriptor.startDate : this.baselineStartDate) : this.startDate;
        if (!isNullOrUndefined(milestoneDate) && detail.startDate <= milestoneDate && milestoneDate <= detail.endDate) {
            const taskGraphics: PdfGraphics = page.graphics;
            const pageIndex: number = page.section.indexOf(page);
            this.taskStartPoint = Object.assign({}, startPoint);
            let milestonePen: PdfPen = new PdfPen(this.milestoneColor);
            let milestoneBrush: PdfBrush = new PdfSolidBrush(this.milestoneColor);
            if (this.isInactive) {
                const base: PdfColor = this.milestoneColor;
                const light: PdfColor = new PdfColor(
                    Math.round((base['redColor'] + 255) / 2),
                    Math.round((base['greenColor'] + 255) / 2),
                    Math.round((base['blueColor'] + 255) / 2)
                );
                milestonePen = new PdfPen(light);
                milestoneBrush = new PdfSolidBrush(light);
            }
            const adjustHeightforBaselineMilesone: number = pixelToPoint(((this.parent.rowHeight - this.height) / 3.0));
            const adjustHeightforMilesone: number = pixelToPoint(((this.parent.rowHeight - this.height) / 2.0));
            const adjustHeight: number = this.parent.renderBaseline ? adjustHeightforBaselineMilesone : adjustHeightforMilesone;
            const baselinePen: PdfPen = new PdfPen(this.baselineBorderColor);
            const baselineBrush: PdfBrush = new PdfSolidBrush(this.baselineColor);
            taskGraphics.save(); //saving graphics state
            const height: number = Math.floor(this.parent.chartRowsModule.taskBarHeight * 0.8);
            if (!isBaseline) {
                if (this.isAutoFit()) {
                    taskGraphics.translateTransform(startPoint.x + (this.left - cumulativeWidth),
                                                    startPoint.y + this.getMilestoneVerticalOffset(adjustHeight));
                }
                else {
                    taskGraphics.translateTransform(startPoint.x + pixelToPoint(this.left - cumulativeWidth),
                                                    startPoint.y + this.getMilestoneVerticalOffset(adjustHeight));
                }
            }
            if (isBaseline) {
                const baselineLeft: number = !isNullOrUndefined(baselineDescriptor) ?
                    baselineDescriptor.left : taskbar.baselineLeft;
                const slot: number = !isNullOrUndefined(baselineSlot) ?
                    baselineSlot : (!isNullOrUndefined(baselineDescriptor) ? baselineDescriptor.index : 0);
                const baselineLayout: { yOffset: number; height: number } =
                    this.getBaselineVerticalLayout(taskbar, baselines || 1, slot, adjustHeight);
                const baselineTop: number = adjustHeight + this.getBaselineStartOffset(taskbar) + baselineLayout.yOffset;
                if (this.isAutoFit()) {
                    taskGraphics.translateTransform(startPoint.x + (baselineLeft - cumulativeWidth),
                                                    startPoint.y + baselineTop + (baselineLayout.height / 2));
                }
                else {
                    taskGraphics.translateTransform(startPoint.x + pixelToPoint(baselineLeft - cumulativeWidth),
                                                    startPoint.y + baselineTop + (baselineLayout.height / 2));
                }
            }
            taskGraphics.rotateTransform(45); //apply rotation
            const hasBaselineDates: boolean = !isNullOrUndefined(baselineDescriptor) ?
                !isNullOrUndefined(baselineDescriptor.startDate) && !isNullOrUndefined(baselineDescriptor.endDate) :
                !isNullOrUndefined(this.baselineStartDate) && !isNullOrUndefined(this.baselineEndDate);
            if (this.parent.renderBaseline && hasBaselineDates && isBaseline) {
                const slot: number = !isNullOrUndefined(baselineSlot) ?
                    baselineSlot : (!isNullOrUndefined(baselineDescriptor) ? baselineDescriptor.index : 0);
                const baselineLayout: { yOffset: number; height: number } =
                    this.getBaselineVerticalLayout(taskbar, baselines || 1, slot, adjustHeight);
                taskGraphics.drawRectangle(
                    baselinePen, baselineBrush, -(baselineLayout.height / 2), -(baselineLayout.height / 2),
                    baselineLayout.height, baselineLayout.height);
            }
            if (!isBaseline) {
                taskGraphics.drawRectangle(milestonePen, milestoneBrush, 0, 0, pixelToPoint(height), pixelToPoint(height));
            }
            taskGraphics.restore(); //restoring graphics state
            if (this.isAutoFit()) {
                if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                    const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                    const x: number = startPoint.x + (this.left - cumulativeWidth) - (this.parent.chartRowsModule.taskBarHeight * 0.7) / 2 +
                    ((this.parent.chartRowsModule.taskBarHeight * 0.7) - taskbar.taskbarTemplate.image[0].height) / 1.0;
                    const width: number = taskbar.taskbarTemplate.image[0].width / 2.0;
                    const height: number = taskbar.taskbarTemplate.image[0].height / 2.0;
                    taskGraphics.drawImage(image, x, startPoint.y + adjustHeight - (this.parent.chartRowsModule.taskBarHeight * 0.7) / 2 +
                    (((this.parent.chartRowsModule.taskBarHeight * 0.7) - taskbar.taskbarTemplate.image[0].height) / 0.5), width , height);
                }
            }
            else{
                if (!isNullOrUndefined(taskbar.taskbarTemplate.image)) {
                    const image: PdfBitmap = new PdfBitmap(taskbar.taskbarTemplate.image[0].base64);
                    const x : number = startPoint.x + pixelToPoint(
                        this.left - cumulativeWidth) - (this.parent.chartRowsModule.taskBarHeight * 0.7) / 2 +
                    pixelToPoint((this.parent.chartRowsModule.taskBarHeight * 0.7) - taskbar.taskbarTemplate.image[0].height) / 1.0;
                    taskGraphics.drawImage(image, x , startPoint.y + adjustHeight - (this.parent.chartRowsModule.taskBarHeight * 0.7) / 2 +
                    pixelToPoint(((this.parent.chartRowsModule.taskBarHeight * 0.7) - taskbar.taskbarTemplate.image[0].height) / 0.5),
                                           pixelToPoint(taskbar.taskbarTemplate.image[0].width),
                                           pixelToPoint(taskbar.taskbarTemplate.image[0].height - 2));
                }
            }
            this.drawIndicators(page, taskGraphics, startPoint, detail, cumulativeWidth, rowHeight, adjustHeight, font, taskbar);
            this.endPage = this.startPage = pageIndex;
        }
    }
}
/**
 * @hidden
 */
export interface PdfRollupTaskbarDescriptor {
    /** Child PDF taskbar that supplies the rollup's style and timeline values. */
    childTaskbar: PdfGanttTaskbarCollection;

    /** Child taskbar position on the PDF timeline. */
    left: number;

    /** Child taskbar width on the PDF timeline. */
    width: number;

    /** Child progress width on the PDF timeline. */
    progressWidth: number;

    /** Whether the child is rendered as a milestone. */
    isMilestone: boolean;

    /** Child milestone date, used to select the PDF timeline segment. */
    startDate?: Date;
}
