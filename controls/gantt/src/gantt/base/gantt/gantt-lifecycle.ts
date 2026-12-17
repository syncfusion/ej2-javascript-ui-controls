import { Internationalization, Browser, isNullOrUndefined, L10n, extend, setValue, getValue, removeClass, ModuleDeclaration, initializeTelemetry, remove } from '@syncfusion/ej2-base';
import { createSpinner } from '@syncfusion/ej2-popups';
import { DataManager } from '@syncfusion/ej2-data';
import { getActualProperties, ColumnMenuItemModel } from '@syncfusion/ej2-grids';
import { FilterSettingsModel as TreeGridFilterSettingModel } from '@syncfusion/ej2-treegrid';
import { IGanttData, ZoomTimelineSettings } from '../interface';
import { ResourceFieldsModel, HolidayModel, SCurveSettingsModel, CalendarSettingsModel } from '../../models/models';
import { ColumnModel } from '../../models/column';
import { ColumnMenuItem } from '../enum';
import { TaskProcessor } from '../task-processor';
import { GanttChart } from '../gantt-chart';
import { Timeline } from '../../renderer/timeline';
import { SCurve } from '../../renderer/scurve';
import { ChartRows } from '../../renderer/chart-rows';
import { GanttTreeGrid } from '../tree-grid';
import { DateProcessor } from '../date-processor';
import { Dependency } from '../../task-dependency/dependency';
import { ConnectorLine } from '../../task-dependency/connector-line';
import { Splitter } from '../splitter';
import { Tooltip } from '../../renderer/tooltip';
import { DomVirtualization } from '../../actions/dom-virtualization';
import { FocusModule } from '../../actions/keyboard';
import { CalendarModule } from '../calendar-module';
import { CalendarContext } from '../calendar-context';
import { cyclicValidator } from '../../actions/validator';
import { CriticalPath } from '../../actions/critical-path';
import { isCountRequired } from '../utils';
import { GanttModel } from './gantt-model';
import * as cls from '../css-constants';
import { GanttViewRefresh } from './gantt-view-refresh';
import { Recurrence } from '../../base/recurrence';
// `Gantt` is referenced only in type position below (as a cast target for `this`), so this
// import is erased at emit time and introduces no runtime circularity with ./gantt.
import { Gantt } from './gantt';
/**
 * Internal control-flow signal for a rejected recurrence update: caught by the
 * calendar-settings commit transaction (which rolls back and already reported
 * through `actionFailure`); never surfaces to consumers.
 */
const RECURRENCE_REJECTION_NAME: string = 'RecurrenceRejection';
class RecurrenceRejection extends Error {
    constructor() {
        super('Invalid recurrence configuration rejected.');
        this.name = RECURRENCE_REJECTION_NAME;
    }
}
/**
 * Component lifecycle: initial property defaults, render/re-render orchestration,
 * `onPropertyChanged` dispatch, destroy, and the module-injection list.
 *
 * Depth 4 - calls down into `GanttViewRefresh`, `GanttColumns`, `GanttMaskRender` and
 * `GanttCore`.
 *
 * One layer of the `Gantt` class, not a collaborator. `Gantt` extends the top of this
 * chain, so every member below is part of `Gantt` at runtime. See ./gantt.ts for the full
 * chain.
 */
export abstract class GanttLifecycle extends GanttViewRefresh {
    /**
     * Snapshot of the last accepted `calendarSettings` graph, captured at
     * construction and at every accepted calendar commit; used to roll back a
     * rejected runtime calendar transaction.
     */
    protected acceptedCalendarSnapshot: Object = null;
    /**
     * Method to map resource fields.
     *
     * @returns {void} .
     */
    protected resourceFieldsMapping(): void {
        const resourceSettings: ResourceFieldsModel = this.resourceFields;
        resourceSettings.id = !isNullOrUndefined(resourceSettings.id) ? resourceSettings.id : this.resourceIDMapping;
        resourceSettings.name = !isNullOrUndefined(resourceSettings.name) ? resourceSettings.name : this.resourceNameMapping;
    }
    protected assignPropertiesToCalendar(): void {
        if (this.holidays.length > 0) {
            this.calendarModule.holidays = this.holidays;
        } else {
            this.calendarModule.holidays = this.calendarSettings.projectCalendar.holidays;
        }
        if (this.isCustomDayWorkingTime(this.dayWorkingTime)) {
            this.calendarModule.workingTime = this.dayWorkingTime;
        } else {
            this.calendarModule.workingTime = this.calendarSettings.projectCalendar.workingTime;
        }
    }
    /**
     * Method to get default localized text of the Gantt.
     *
     * @returns {void} .
     * @hidden
     */
    public getDefaultLocale(): Object {
        const ganttLocale: Object = {
            emptyRecord: 'No records to display',
            id: 'ID',
            name: 'Name',
            startDate: 'Start Date',
            endDate: 'End Date',
            constraintDate: 'Constraint Date',
            constraintType: 'Constraint Type',
            calendarId: 'Calendar',
            calendar: 'Calendar',
            calendarName: 'Calendar Name',
            parentCalendar: 'Parent Calendar',
            advancedTab: 'Advanced',
            duration: 'Duration',
            progress: 'Progress',
            sCurve: 'S-Curve',
            sCurveDate: 'Date',
            sCurveValue: 'Value',
            dependency: 'Dependency',
            notes: 'Notes',
            criticalPath: 'Critical Path',
            undo: 'Undo',
            redo: 'Redo',
            baselineStartDate: 'Baseline Start Date',
            baselineEndDate: 'Baseline End Date',
            baselineDuration: 'Baseline Duration',
            baselineStartDate1: 'Baseline Start Date 1',
            baselineEndDate1: 'Baseline End Date 1',
            baselineDuration1: 'Baseline Duration 1',
            baselineStartDate2: 'Baseline Start Date 2',
            baselineEndDate2: 'Baseline End Date 2',
            baselineDuration2: 'Baseline Duration 2',
            baselineStartDate3: 'Baseline Start Date 3',
            baselineEndDate3: 'Baseline End Date 3',
            baselineDuration3: 'Baseline Duration 3',
            baselineStartDate4: 'Baseline Start Date 4',
            baselineEndDate4: 'Baseline End Date 4',
            baselineDuration4: 'Baseline Duration 4',
            baselineStartDate5: 'Baseline Start Date 5',
            baselineEndDate5: 'Baseline End Date 5',
            baselineDuration5: 'Baseline Duration 5',
            taskMode: 'Task Mode',
            inactive: 'Inactive',
            changeScheduleMode: 'Change Schedule Mode',
            rollup: 'Rollup',
            subTasksStartDate: 'SubTasks Start Date',
            subTasksEndDate: 'SubTasks End Date',
            scheduleStartDate: 'Schedule Start Date',
            scheduleEndDate: 'Schedule End Date',
            auto: 'Auto',
            manual: 'Manual',
            type: 'Type',
            offset: 'Offset',
            resourceName: 'Resources',
            resourceID: 'Resource ID',
            day: 'day',
            hour: 'hour',
            minute: 'minute',
            days: 'days',
            hours: 'hours',
            minutes: 'minutes',
            generalTab: 'General',
            customTab: 'Custom Columns',
            writeNotes: 'Write Notes',
            addDialogTitle: 'New Task',
            editDialogTitle: 'Task Information',
            add: 'Add',
            edit: 'Edit',
            update: 'Update',
            delete: 'Delete',
            cancel: 'Cancel',
            search: 'Search',
            task: ' task',
            tasks: ' tasks',
            zoomIn: 'Zoom in',
            zoomOut: 'Zoom out',
            zoomToFit: 'Zoom to fit',
            excelExport: 'Excel export',
            csvExport: 'CSV export',
            pdfExport: 'PDF export',
            icsExport: 'ICS export',
            expandAll: 'Expand all',
            collapseAll: 'Collapse all',
            nextTimeSpan: 'Next timespan',
            prevTimeSpan: 'Previous timespan',
            saveButton: 'Save',
            cancelLink: 'Cancel, keep the existing link',
            removeLink: 'Remove the link and move "{0}" to start on "{1}".',
            removeConstraint: 'Remove  {0}  constraint of task "{1}"',
            preserveLink: 'Move the "{0}" to start on "{1}" and keep the link.',
            removeDependency: 'Remove dependency from "{0}" to "{1}"',
            cancelChange: 'Cancel the change and do nothing',
            validateEditing: 'Validate Editing',
            schedulingConflicts: 'Scheduling conflict',
            constraintTypeAsSoonAsPossible: 'As Soon As Possible',
            constraintTypeAsLateAsPossible: 'As Late As Possible',
            constraintTypeMustStartOn: 'Must Start On',
            constraintTypeMustFinishOn: 'Must Finish On',
            constraintTypeStartNoEarlierThan: 'Start No Earlier Than',
            constraintTypeStartNoLaterThan: 'Start No Later Than',
            constraintTypeFinishNoEarlierThan: 'Finish No Earlier Than',
            constraintTypeFinishNoLaterThan: 'Finish No Later Than',
            taskBeforePredecessorFS: 'You moved "{0}" to start before "{1}" finishes and the two tasks are linked.'
                + 'As the result, the links cannot be honored. Select one action below to perform',
            taskAfterPredecessorFS: 'You moved "{0}" away from "{1}" and the two tasks are linked.'
                + 'As the result, the links cannot be honored. Select one action below to perform',
            taskBeforePredecessorSS: 'You moved "{0}" to start before "{1}" starts and the two tasks are linked.'
                + 'As the result, the links cannot be honored. Select one action below to perform',
            taskAfterPredecessorSS: 'You moved "{0}" to start after "{1}" starts and the two tasks are linked.'
                + 'As the result, the links cannot be honored. Select one action below to perform',
            taskBeforePredecessorFF: 'You moved "{0}" to finish before "{1}" finishes and the two tasks are linked.'
                + 'As the result, the links cannot be honored. Select one action below to perform',
            taskAfterPredecessorFF: 'You moved "{0}" to finish after "{1}" finishes and the two tasks are linked.'
                + 'As the result, the links cannot be honored. Select one action below to perform',
            taskBeforePredecessorSF: 'You moved "{0}" away from "{1}" to starts and the two tasks are linked.'
                + 'As the result, the links cannot be honored. Select one action below to perform',
            taskAfterPredecessorSF: 'You moved "{0}" to finish after "{1}" starts and the two tasks are linked.'
                + 'As the result, the links cannot be honored. Select one action below to perform',
            okText: 'OK',
            confirmDelete: 'Are you sure you want to Delete Record?',
            from: 'From',
            to: 'To',
            taskLink: 'Task Link',
            lag: 'Lag',
            start: 'Start',
            finish: 'Finish',
            enterValue: 'Enter the value',
            taskInformation: 'Task Information',
            deleteTask: 'Delete Task',
            deleteDependency: 'Delete Dependency',
            convert: 'Convert',
            save: 'Save',
            above: 'Above',
            below: 'Below',
            child: 'Child',
            milestone: 'Milestone',
            toTask: 'To Task',
            toMilestone: 'To Milestone',
            eventMarkers: 'Event markers',
            leftTaskLabel: 'Left task label',
            rightTaskLabel: 'Right task label',
            timelineCell: 'Timeline cell',
            confirmPredecessorDelete: 'Are you sure you want to remove dependency link?',
            unit: 'Unit',
            work: 'Work',
            taskType: 'Task Type',
            unassignedTask: 'Unassigned Task',
            group: 'Group',
            indent: 'Indent',
            outdent: 'Outdent',
            segments: 'Segments',
            splitTask: 'Split Task',
            mergeTask: 'Merge Task',
            left: 'Left',
            right: 'Right',
            FF: 'FF',
            FS: 'FS',
            SF: 'SF',
            SS: 'SS',
            week: 'week',
            weeks: 'weeks',
            month: 'month',
            months: 'months',
            notesToolbar: 'Notes formatting',
            bold: 'Bold',
            italic: 'Italic',
            underline: 'Underline',
            orderedList: 'Numbered list',
            unorderedList: 'Bulleted list',
            createLink: 'Create link',
            fontName: 'Font Name',
            fontSize: 'Font Size',
            fontColor: 'Font Color',
            backgroundColor: 'Background Color',
            linkHeader: 'Insert Link',
            linkWebUrl: 'Web address',
            linkText: 'Display text',
            linkTitle: 'Title',
            linkOpenInNewWindow: 'Open in new window',
            linkAriaLabel: 'Opens in a new window',
            dialogInsert: 'Insert',
            dialogCancel: 'Cancel'
        };
        return ganttLocale;
    }
    /**
     * Getting the Zooming collections of the Gantt control
     *
     * @returns {ZoomTimelineSettings} .
     * @private
     */
    public getZoomingLevels(): ZoomTimelineSettings[] {
        const _WeekStartDay: number = this.timelineSettings.weekStartDay;
        const _WeekendBackground: string = this.timelineSettings.weekendBackground;
        const zoomingLevels: ZoomTimelineSettings[] = [
            {
                topTier: { unit: 'Year', format: 'yyyy', count: 50 },
                bottomTier: { unit: 'Year', format: 'yyyy', count: 10 }, timelineUnitSize: 99, level: 0,
                timelineViewMode: 'Year', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Year', format: 'yyyy', count: 20 },
                bottomTier: { unit: 'Year', format: 'yyyy', count: 5 }, timelineUnitSize: 99, level: 1,
                timelineViewMode: 'Year', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Year', format: 'yyyy', count: 5 },
                bottomTier: { unit: 'Year', format: 'yyyy', count: 1 }, timelineUnitSize: 99, level: 2,
                timelineViewMode: 'Year', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Year', format: 'MMM, yy', count: 1 },
                bottomTier: {
                    unit: 'Month', formatter: this.displayHalfValue, count: 6
                }, timelineUnitSize: 66, level: 3,
                timelineViewMode: 'Year', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Year', format: 'MMM, yy', count: 1 },
                bottomTier: {
                    unit: 'Month', formatter: this.displayHalfValue, count: 6
                }, timelineUnitSize: 99, level: 4,
                timelineViewMode: 'Year', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Year', format: 'MMM, yy', count: 1 },
                bottomTier: {
                    unit: 'Month', formatter: this.displayQuarterValue, count: 3
                }, timelineUnitSize: 66, level: 5,
                timelineViewMode: 'Year', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Year', format: 'yyyy', count: 1 },
                bottomTier: {
                    unit: 'Month', formatter: this.displayQuarterValue, count: 3
                }, timelineUnitSize: 99, level: 6,
                timelineViewMode: 'Year', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Year', format: 'yyyy', count: 1 },
                bottomTier: { unit: 'Month', format: 'MMM yyyy', count: 1 }, timelineUnitSize: 99, level: 7,
                timelineViewMode: 'Year', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Month', format: 'MMM, yy', count: 1 },
                bottomTier: { unit: 'Week', format: 'dd', count: 1 }, timelineUnitSize: 33, level: 8,
                timelineViewMode: 'Month', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Month', format: 'MMM, yyyy', count: 1 },
                bottomTier: { unit: 'Week', format: 'dd MMM', count: 1 }, timelineUnitSize: 66, level: 9,
                timelineViewMode: 'Month', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Month', format: 'MMM, yyyy', count: 1 },
                bottomTier: { unit: 'Week', format: 'dd MMM', count: 1 }, timelineUnitSize: 99, level: 10,
                timelineViewMode: 'Month', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Week', format: 'MMM dd, yyyy', count: 1 },
                bottomTier: { unit: 'Day', format: 'd', count: 1 }, timelineUnitSize: 33, level: 11,
                timelineViewMode: 'Week', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Week', format: 'MMM dd, yyyy', count: 1 },
                bottomTier: { unit: 'Day', format: 'd', count: 1 }, timelineUnitSize: 66, level: 12,
                timelineViewMode: 'Week', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Week', format: 'MMM dd, yyyy', count: 1 },
                bottomTier: { unit: 'Day', format: 'd', count: 1 }, timelineUnitSize: 99, level: 13,
                timelineViewMode: 'Week', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Day', format: 'E dd yyyy', count: 1 },
                bottomTier: { unit: 'Hour', format: 'hh a', count: 12 }, timelineUnitSize: 66, level: 14,
                timelineViewMode: 'Day', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Day', format: 'E dd yyyy', count: 1 },
                bottomTier: { unit: 'Hour', format: 'hh a', count: 12 }, timelineUnitSize: 99, level: 15,
                timelineViewMode: 'Day', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Day', format: 'E dd yyyy', count: 1 },
                bottomTier: { unit: 'Hour', format: 'hh a', count: 6 }, timelineUnitSize: 66, level: 16,
                timelineViewMode: 'Day', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Day', format: 'E dd yyyy', count: 1 },
                bottomTier: { unit: 'Hour', format: 'hh a', count: 6 }, timelineUnitSize: 99, level: 17,
                timelineViewMode: 'Day', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Day', format: 'E dd yyyy', count: 1 },
                bottomTier: { unit: 'Hour', format: 'hh a', count: 2 }, timelineUnitSize: 66, level: 18,
                timelineViewMode: 'Day', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Day', format: 'E dd yyyy', count: 1 },
                bottomTier: { unit: 'Hour', format: 'hh a', count: 2 }, timelineUnitSize: 99, level: 19,
                timelineViewMode: 'Day', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Day', format: 'E dd yyyy', count: 1 },
                bottomTier: { unit: 'Hour', format: 'hh a', count: 1 }, timelineUnitSize: 66, level: 20,
                timelineViewMode: 'Day', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Day', format: 'E dd yyyy', count: 1 },
                bottomTier: { unit: 'Hour', format: 'hh a', count: 1 }, timelineUnitSize: 99, level: 21,
                timelineViewMode: 'Day', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Hour', format: 'ddd MMM, h a', count: 1 },
                bottomTier: { unit: 'Minutes', format: 'mm', count: 30 }, timelineUnitSize: 66, level: 22,
                timelineViewMode: 'Hour', weekStartDay: 0, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Hour', format: 'ddd MMM, h a', count: 1 },
                bottomTier: { unit: 'Minutes', format: 'mm', count: 15 }, timelineUnitSize: 66, level: 23,
                timelineViewMode: 'Hour', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            },
            {
                topTier: { unit: 'Hour', format: 'ddd MMM, h a', count: 1 },
                bottomTier: { unit: 'Minutes', format: 'mm', count: 1 }, timelineUnitSize: 66, level: 24,
                timelineViewMode: 'Hour', weekStartDay: _WeekStartDay, updateTimescaleView: true, weekendBackground: _WeekendBackground, showTooltip: true
            }

        ];
        return zoomingLevels;
    }
    /**
     * For internal use only - Initialize the event handler
     *
     * @returns {void} .
     * @private
     */
    protected preRender(): void {
        this.initProperties();
    }
    /**
     * Reports every invalid recurrence definition in the supplied calendar
     * settings through the existing `actionFailure` contract. Initialization
     * continues: an invalid recurrence is ignored (its record behaves as a
     * one-time fixed rule), and a record with invalid source dates is skipped.
     * @param {CalendarSettingsModel} settings The calendar settings to validate.
     * @returns {void} .
     */
    protected reportCalendarRecurrenceErrors(settings: CalendarSettingsModel): void {
        const errors: string[] = this.recurrenceModule.collectCalendarRecurrenceErrors(settings);
        if (errors.length > 0) {
            const failureEventArgs: any = { error: {} };
            for (let i: number = 0; i < errors.length; i++) {
                failureEventArgs.error[i as number] = errors[i as number];
            }
            this.trigger('actionFailure', failureEventArgs);
        }
    }
    protected initProperties(): void {
        this.globalize = new Internationalization(this.locale);
        this.isAdaptive = Browser.isDevice;
        if (isNullOrUndefined(this.daysPerWeek) || this.daysPerWeek < 1 || this.daysPerWeek > 7) {
            const failureEventArgs: any = { error: {} };
            failureEventArgs.error[0] = 'Days values for daysPerWeek must be within the supported range of 1 to 7. Values outside this range, or invalid values such as null or undefined, are rejected and the default daysPerWeek value is retained.';
            this.trigger('actionFailure', failureEventArgs);
            this.daysPerWeek = 5;
        }
        if (isNullOrUndefined(this.daysPerMonth) || this.daysPerMonth < 1 || this.daysPerMonth > 31) {
            const failureEventArgs: any = { error: {} };
            failureEventArgs.error[0] = 'Days values for daysPerMonth must be within the supported range of 1 to 31. Values outside this range, or invalid values such as null or undefined, are rejected and the default daysPerMonth value is retained.';
            this.trigger('actionFailure', failureEventArgs);
            this.daysPerMonth = 20;
        }
        this.flatData = [];
        this.uniqueIDMap = new Map<string, IGanttData>();
        this.flatRecordMap = new Map<string, IGanttData>();
        this.currentViewData = [];
        this.updatedRecords = [];
        this.ids = [];
        this.ganttColumns = [];
        this.localeObj = new L10n(this.getModuleName(), this.getDefaultLocale(), this.locale);
        this.dataOperation = new TaskProcessor(this as unknown as Gantt);
        this.nonWorkingHours = [];
        this.mondayNonWorkingHours = [];
        this.tuesdayNonWorkingHours = [];
        this.wednesdayNonWorkingHours = [];
        this.thursdayNonWorkingHours = [];
        this.fridayNonWorkingHours = [];
        this.saturdayNonWorkingHours = [];
        this.sundayNonWorkingHours = [];
        this.nonWorkingTimeRanges = [];
        this.mondayNonWorkingTimeRanges = [];
        this.tuesdayNonWorkingTimeRanges = [];
        this.wednesdayNonWorkingTimeRanges = [];
        this.thursdayNonWorkingTimeRanges = [];
        this.fridayNonWorkingTimeRanges = [];
        this.saturdayNonWorkingTimeRanges = [];
        this.sundayNonWorkingTimeRanges = [];
        this.workingTimeRanges = [];
        this.mondayWorkingTimeRanges = [];
        this.tuesdayWorkingTimeRanges = [];
        this.wednesdayWorkingTimeRanges = [];
        this.thursdayWorkingTimeRanges = [];
        this.fridayWorkingTimeRanges = [];
        this.saturdayWorkingTimeRanges = [];
        this.sundayWorkingTimeRanges = [];
        this.defaultEndTime = null;
        this.defaultStartTime = null;
        this.mondayDefaultStartTime = null;
        this.mondayDefaultEndTime = null;
        this.tuesdayDefaultStartTime = null;
        this.tuesdayDefaultEndTime = null;
        this.wednesdayDefaultStartTime = null;
        this.wednesdayDefaultEndTime = null;
        this.thursdayDefaultStartTime = null;
        this.thursdayDefaultEndTime = null;
        this.fridayDefaultStartTime = null;
        this.fridayDefaultEndTime = null;
        this.saturdayDefaultStartTime = null;
        this.saturdayDefaultEndTime = null;
        this.sundayDefaultStartTime = null;
        this.sundayDefaultEndTime = null;
        this.durationUnitTexts = {
            days: 'days',
            hours: 'hours',
            minutes: 'minutes',
            weeks: 'weeks',
            months: 'months',
            day: 'day',
            hour: 'hour',
            minute: 'minute',
            week: 'week',
            month: 'month'
        };
        this.durationUnitEditText = {
            minute: ['m', 'min', 'minute', 'minutes'],
            hour: ['h', 'hr', 'hour', 'hours'],
            day: ['d', 'dy', 'day', 'days'],
            week: ['w', 'wk', 'week', 'weeks'],
            month: ['mo', 'mon', 'month', 'months']
        };
        this.perDayWidth = null;
        this.isMileStoneEdited = false;
        this.chartVerticalLineContainer = null;
        this.updatedConnectorLineCollection = [];
        this.connectorLineIds = [];
        this.predecessorsCollection = [];
        this.isInPredecessorValidation = this.enablePredecessorValidation;
        this.isValidationEnabled = true;
        this.isLoad = true;
        this.editedPredecessorRecords = [];
        this.validationDialogElement = null;
        this.currentEditedArgs = {};
        this.dialogValidateMode = {
            respectLink: false,
            removeLink: false,
            preserveLinkWithEditing: true
        };
        if (this.taskFields.constraintType && this.taskFields.constraintDate) {
            this.dialogValidateMode.respectMustStartOn = false;
            this.dialogValidateMode.respectMustFinishOn = false;
            this.dialogValidateMode.respectStartNoLaterThan = false;
            this.dialogValidateMode.respectFinishNoLaterThan = false;
        }
        this.recurrenceModule = new Recurrence();
        this.reportCalendarRecurrenceErrors(this.calendarSettings);
        this.calendarModule = new CalendarModule(this as unknown as Gantt);
        this.assignPropertiesToCalendar();
        this.secondsPerDay = this.dataOperation.getSecondsPerDay();
        this.nonWorkingDayIndex = [];
        this.dataOperation.getNonWorkingDayIndex();
        this.columnMapping = {};
        this.controlId = this.element.id;
        this.cloneProjectStartDate = this.enablePersistence && this.cloneProjectStartDate ?
            this.cloneProjectStartDate : null;
        this.cloneProjectEndDate = this.enablePersistence && this.cloneProjectEndDate ?
            this.cloneProjectEndDate : null;
        this.cloneTimelineStartDate = this.enablePersistence && this.cloneTimelineStartDate ?
            this.cloneTimelineStartDate : null;
        this.cloneTimelineEndDate = this.enablePersistence && this.cloneTimelineEndDate ?
            this.cloneTimelineEndDate : null;
        this.totalHolidayDates = this.dataOperation.getHolidayDates();
        this.ganttChartModule = new GanttChart(this as unknown as Gantt);
        this.timelineModule = new Timeline(this as unknown as Gantt);
        this.chartRowsModule = new ChartRows(this as unknown as Gantt);
        this.treeGridModule = new GanttTreeGrid(this as unknown as Gantt);
        this.dateValidationModule = new DateProcessor(this as unknown as Gantt);
        this.predecessorModule = new Dependency(this as unknown as Gantt);
        this.connectorLineModule = new ConnectorLine(this as unknown as Gantt);
        this.splitterModule = new Splitter(this as unknown as Gantt);
        this.tooltipModule = new Tooltip(this as unknown as Gantt);
        if (this.enableDomVirtualization) {
            if (this.enableVirtualization) {
                // eslint-disable-next-line no-console
                console.warn('[EJ2 Gantt] enableDomVirtualization and enableVirtualization cannot both be true. enableVirtualization is disabled.');
                this.enableVirtualization = false;
                if (this.virtualScrollModule) {
                    this.virtualScrollModule = null;
                }
            }
            this.domVirtualizationModule = new DomVirtualization(this as unknown as Gantt);
        }
        this.keyConfig = {
            home: 'home',
            end: 'end',
            downArrow: 'downarrow',
            upArrow: 'uparrow',
            collapseAll: 'ctrl+uparrow',
            expandAll: 'ctrl+downarrow',
            collapseRow: 'ctrl+shift+uparrow',
            expandRow: 'ctrl+shift+downarrow',
            saveRequest: '13', // enter
            escape: '27', //Esc
            addRow: 'insert', // insert key
            addRowDialog: 'ctrl+insert',
            editRowDialog: 'ctrl+f2',
            delete: 'delete',
            tab: 'tab',
            shiftTab: 'shift+tab',
            focusTask: 'shift+f5',
            indentLevel: 'shift+leftarrow',
            outdentLevel: 'shift+rightarrow',
            focusSearch: 'ctrl+shift+70', //F Key
            contextMenu: 'shift+F10', //F Key
            undo: 'ctrl+z', //F Key
            redo: 'ctrl+y', //F Key
            selectAll: 'ctrl+a',
            copyTask: 'ctrl+c',
            pasteTask: 'ctrl+v'
        };
        this.focusModule = new FocusModule(this as unknown as Gantt);
        if (this.zoomingLevels.length === 0) {
            this.setProperties({ zoomingLevels: this.getZoomingLevels() }, true);
        }
        this.resourceFieldsMapping();
        if (isNullOrUndefined(this.resourceFields.unit)) { //set resourceUnit as unit if not mapping
            this.setProperties({ resourceFields: { unit: 'unit' } }, true);
        }
        this.taskIds = [];
        this.defaultCalendarContext = new CalendarContext(this as unknown as Gantt, this.calendarSettings.projectCalendar);
        this.acceptedCalendarSnapshot = this.snapshotCalendarSettings(this.calendarSettings);
    }
    /**
     * @returns {void} .
     * @private
     */
    protected render(): void {
        initializeTelemetry('Gantt');
        if (this.isReact) {
            this.treeGrid.isReact = true;
            this.treeGrid.grid.isReact = true;
        }
        if (this.isVue) {
            this.treeGrid.isVue = true;
            this.treeGrid.grid.isVue = true;
            /* eslint-disable-next-line */
            (<{ vueInstance?: any }>this.treeGrid).vueInstance = (<{ vueInstance?: any }>this).vueInstance;
            /* eslint-disable-next-line */
            (<{ vueInstance?: any }>this.treeGrid.grid).vueInstance = (<{ vueInstance?: any }>this).vueInstance;
        }
        if (
            this.taskFields &&
            this.taskFields.constraintDate &&
            this.taskFields.constraintType &&
            !this.updateOffsetOnTaskbarEdit
        ) {
            this.updateOffsetOnTaskbarEdit = false;
        }
        this.element.setAttribute('role', 'application');
        createSpinner({ target: this.element }, this.createElement);
        this.trigger('load', {});
        this.element.classList.add(cls.root);
        if (this.isAdaptive) {
            this.element.classList.add(cls.adaptive);
        } else {
            this.element.classList.remove(cls.adaptive);
        }
        this.calculateDimensions();
        if (!isNullOrUndefined(this.toolbarModule)) {
            this.renderToolbar();
        }
        this.splitterModule.renderSplitter();
        this.notify('renderPanels', null);
        this.actionFailures();
        this.showLoadingIndicator();
        if (this.dataMap) {
            this.dataMap.clear();
        }
        if (isNullOrUndefined(this.initialHierarchyMode) && this.filterModule) {
            const mode: string = this.filterSettings.hierarchyMode;
            this.initialHierarchyMode = mode;
        }
        this.dataOperation.checkDataBinding();
    }
    /**
     * @param {boolean} isChange -Defines whether task data is changed.
     * @returns {void} .
     * @private
     */
    public renderGantt(isChange?: boolean): void {
        if (isChange) {
            this.isFromOnPropertyChange = isChange;
        }
        if (this.enableValidation) {
            this.dataOperation.calculateProjectDates();
            this.timelineModule.validateTimelineProp();
            // Project dates are known now: rebuild the default calendar context
            // so recurring-rule expansion covers the final scheduling window
            // (the initial context was built before task dates existed).
            this.refreshDefaultCalendarContext();
        }
        const flatDataCollection: Map<string, IGanttData> = new Map();
        this.cyclicValidator = new cyclicValidator(this as unknown as Gantt, flatDataCollection);
        if (this.allowParentDependency) {
            this.cyclicValidator.resolve();
            if (this.cyclicValidator['cycles'].length > 0) {
                const err: string = this.cyclicValidator['getCyclesWithDetails'](this.cyclicValidator['cycles']);
                this.trigger('actionFailure', { error: err });
            }
            this.predecessorModule.updateParentPredecessor(flatDataCollection);
        }
        if (this.predecessorModule && this.taskFields.dependency) {
            this.predecessorModule['parentIds'] = [];
            this.predecessorModule['parentRecord'] = [];
            this.predecessorModule.updatePredecessors(flatDataCollection);
            if (this.isInPredecessorValidation && this.enableValidation && this.autoCalculateDateScheduling &&
                !(this.isLoad && !this.treeGrid.loadChildOnDemand && this.taskFields.hasChildMapping)) {
                this.predecessorModule.updatedRecordsDateByPredecessor(flatDataCollection);
            }
        }
        if (this.enableValidation) {
            this.dataOperation.calculateProjectDates();
            this.timelineModule.validateTimelineProp();
            this.dataOperation.updateGanttData();
        }
        if (isChange) {
            if (this.dataSource instanceof Object && isCountRequired(this as unknown as Gantt)) {
                const count: number = getValue('count', this.dataSource);
                this.treeGrid.dataSource = {result: this.flatData, count: count};
            } else {
                this.treeGrid.setProperties({ dataSource: this.flatData }, false);
            }
            if (!isNullOrUndefined(this.selectionModule)) {
                this.treeGrid.setProperties({ selectedRowIndex: this.selectedRowIndex }, false);
            }
        } else {
            this.treeGridPane.classList.remove('e-temp-content');
            if (!isNullOrUndefined(this.treeGridPane.querySelector('.e-gantt-temp-header'))) {
                remove(this.treeGridPane.querySelector('.e-gantt-temp-header'));
            }
            this.notify('dataReady', {});
            if (this.enableContextMenu) {
                this.notify('initiate-contextMenu', {});
            }
            const height: number = (!isNullOrUndefined(document.body.className) && document.body.className.includes('e-bigger')) ? (this.rowHeight === 36) ? 46 : this.rowHeight : this.rowHeight;
            this.rowHeight = isNullOrUndefined(this.rowHeight) ? 36 : height;
            this.renderTreeGrid();
            this.wireEvents();
            this.notify('initPredessorDialog', {});
        }
        if (!this.isFromOnPropertyChange) {
            this.splitterModule.updateSplitterPosition();
        }
        if ((this.gridLines === 'Vertical' || this.gridLines === 'Both') && (!this.dayMarkersModule)) {
            this.renderChartVerticalLines();
        }
    }
    /**
     *
     * @param {object} args .
     * @returns {void} .
     * @private
     */
    public treeDataBound(args: object): void {
        if (this.isLoad && this.undoRedoModule) {
            if (this.sortSettings.columns.length > 0) {
                this.undoRedoModule['previousSortedColumns'] = this.sortSettings.columns;
            }
            else if (this.searchSettings.key !== '') {
                this.undoRedoModule['searchString'] = this.searchSettings.key;
            }
        }
        this.chartRowsModule['isGridRowRefreshed'] = false;
        this.element.getElementsByClassName('e-chart-root-container')[0]['style'].height = '100%';
        // let gridHeight: string = this.element.getElementsByClassName('e-gridcontent')[0]['style'].height;
        const gridContent: HTMLElement = this.element.getElementsByClassName('e-gridcontent')[0].childNodes[0] as HTMLElement;
        gridContent.setAttribute('tabindex', '0');
        gridContent.classList.add('e-yscroll');
        const treeGridrole: HTMLElement = this.element.getElementsByClassName('e-gridcontent')[0].childNodes[0].childNodes[0] as HTMLElement;
        treeGridrole.setAttribute('role', 'treegrid');
        this.timelineModule.syncTimelineHeaderHeight();
        const timelineContainer: number = this.element.getElementsByClassName('e-timeline-header-container')[0]['offsetHeight'];
        // gridHeight = 'calc(100% - ' + timelineContainer + 'px)';
        // this.element.getElementsByClassName('e-chart-scroll-container e-content')[0]['style'].height = 'calc(100% - ' + timelineContainer + 'px)';
        const scrollContainer: HTMLElement  = this.element.getElementsByClassName('e-chart-scroll-container e-content')[0] as HTMLElement;
        if (this.aggregateModule && !isNullOrUndefined(this.aggregates) && this.aggregates.length > 0) {
            scrollContainer['style'].height = 'calc(100% - ' + timelineContainer + 'px + -' + this.rowHeight + 'px)';
        }
        else {
            scrollContainer['style'].height = 'calc(100% - ' + timelineContainer +  'px)';
        }
        scrollContainer.setAttribute('tabindex', '0');
        if (this.filterSettings && this.filterSettings['properties'] && this.filterSettings['properties'].columns) {
            this.filterSettings['properties'].columns.forEach((column: any) => {  // Arrow function to preserve `this`
                const searchString: string = column.properties.field;
                const matchedObject: any = this.findColumnByField(this.treeGrid.columns as any[], searchString);
                if (matchedObject && column.properties.uid !== matchedObject['uid']) {
                    column.properties.uid = matchedObject['uid'];
                }
            });
        }
        if (this.regenerateCycles && this.viewType === 'ProjectView' && this.allowParentDependency) {
            this.validateCycles();
        }
        if (this.isLoad) {
            if (this.enablePersistence) {
                this.updateTreeColumns();
            }
            this.updateCurrentViewData();
            if (!this.enableVirtualization) {
                this.updateContentHeight();
            }
            else if (this.virtualScrollModule && this.enableVirtualization) {
                this.ganttChartModule.virtualRender.adjustTable();
                this.ganttChartModule.scrollObject.updateTopPosition();
            }
            if ((this as any).enableDomVirtualization && this.chartRowsModule) {
                this.chartRowsModule.clearDomVirtPool();
                this.chartRowsModule.refreshGanttRows();
                if (this.predecessorModule && this.taskFields.dependency) {
                    this.ganttChartModule.reRenderConnectorLines();
                }
            }
            if (!this.isTreeGridRendered) {
                this.isTreeGridRendered = true;
                // Initial header heights are applied; sync so Next/Prev timespan rebuilds do not re-apply them.
                this.timelineModule['previousIsSingleTier'] = this.timelineModule.isSingleTier;
                // let toolbarHeight: number = 0;
                // if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.toolbarModule.element)) {
                //     toolbarHeight = this.toolbarModule.element.offsetHeight;
                // }
                if (this.timelineModule.isSingleTier) {
                    this.element.classList.add(cls.ganttSingleTimeline);
                } else {
                    this.element.classList.remove(cls.ganttSingleTimeline);
                }
                const timelineContainer: number = this.element.getElementsByClassName('e-timeline-header-container')[0]['offsetHeight'];
                if (this.aggregateModule && !isNullOrUndefined(this.aggregates) && this.aggregates.length > 0) {
                    scrollContainer['style'].height = 'calc(100% - ' + timelineContainer + 'px + -' + this.rowHeight + 'px)';
                }
                else {
                    scrollContainer['style'].height = 'calc(100% - ' + timelineContainer +  'px)';
                }
                if ((this as any).enableDomVirtualization && this.ganttChartModule && this.ganttChartModule.scrollObject) {
                    let domVirtToolbarH: number = 0;
                    if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.toolbarModule.element)) {
                        domVirtToolbarH = this.toolbarModule.element.offsetHeight;
                    }
                    this.ganttChartModule.scrollObject.setHeight(this.ganttHeight - timelineContainer - domVirtToolbarH);
                }
                this.treeGrid.setProperties({ height: '100%' }, false);
                this.notify('tree-grid-created', {});
                this.createGanttPopUpElement();
                this.hideLoadingIndicator();
                setValue('isGanttCreated', true, args);
                this.renderComplete();
            }
        } else {
            this.getCurrentRecords(args);
        }
        if (this.loadChildOnDemand && this.taskFields.hasChildMapping) {
            this.updateContentHeight();
        }
        if (this.enableCriticalPath && this.criticalPathModule) {
            this.criticalPathModule.showCriticalPath(this.enableCriticalPath);
        }
        this.notify('recordsUpdated', {});
        for (let i: number = 0; i < document.getElementsByClassName('e-timeline-header-table-container').length; i++) {
            for (let j: number = 0; j < document.getElementsByClassName('e-timeline-header-table-container')[i as number].children[0].children[0].children.length; j++) {
                const childElement: HTMLElement = (<HTMLElement>document.getElementsByClassName('e-timeline-header-table-container')[i as number].children[0].children[0].children[j as number].children[0]);
                if (childElement) {
                    childElement.setAttribute('tabindex', '-1');
                }
            }
        }
        const criticalModule: CriticalPath = this.criticalPathModule;
        if (this.enableCriticalPath && criticalModule && criticalModule.criticalPathCollection) {
            this.criticalPathModule.criticalConnectorLine(criticalModule.criticalPathCollection,
                                                          criticalModule.detailPredecessorCollection,
                                                          true, criticalModule.predecessorCollectionTaskIds);
        }
        this.initialChartRowElements = this.ganttChartModule.getChartRows();
        this.isExpandPerformed = !this.enableVirtualization ? false : this.isExpandPerformed;
        if (!this.isExpandPerformed && !this.isVirtualScroll && this.undoRedoModule) {
            this.previousFlatData = extend([], this.flatData, [], true) as IGanttData[];
        }
        if (this.undoRedoModule && Object.keys(this.undoRedoModule['undoActionDetails']).length !== 0) {
            const actionDetail: object = this.undoRedoModule['undoActionDetails'];
            if (actionDetail['action'] === 'RowDragAndDrop' || actionDetail['action'] === 'TaskbarDragAndDrop') {
                this.undoRedoModule['isUndoRedoPerformed'] = true;
                actionDetail['beforeDrop'].forEach((data: Object) => {
                    this.updateRecordByID(data['data']);
                });
                if (actionDetail['afterDrop'].dropPosition === 'child') {
                    this.updateRecordByID(actionDetail['afterDrop'].dropRecord);
                }
            } else if (actionDetail['action'] === 'Outdent' || actionDetail['action'] === 'Indent') {
                this.updateRecordByID(actionDetail['droppedRecord']);
            }
            this.undoRedoModule['undoActionDetails'] = {};
        }
        if (this.undoRedoModule && this.undoRedoModule['isPreventRowDeselectOnUndoRedo']) {
            this.undoRedoModule['isPreventRowDeselectOnUndoRedo'] = false;
        }
        if (this.undoRedoModule && this.undoRedoModule['isUndoRedoPerformed']) {
            this.undoRedoModule['isUndoRedoPerformed'] = false;
        }
        if (this.sCurveModule) {
            this.sCurveModule.refreshSCurve();
        }
        this.trigger('dataBound', args);
    }
    /**
     * Called internally, if any of the property value changed.
     *
     * @param {GanttModel} newProp - Defines the New GanttModel.
     * @param {GanttModel} oldProp - Defines the old GanttModel.
     * @returns {void} .
     * @private
     */
    // eslint-disable-next-line
    public onPropertyChanged(newProp: GanttModel, oldProp: GanttModel): void {
        const refreshState: {
            isRefresh: boolean;
        } = { isRefresh: false };
        if (!this.enableDomVirtualization && (isNullOrUndefined(this.treeGrid) || isNullOrUndefined(this.treeGrid.grid) ||
            isNullOrUndefined(this.treeGrid.grid.contentModule))) {
            return;
        }
        // eslint-disable-next-line
        for (let prop of Object.keys(newProp)) {
            if (prop === 'calendarSettings' || prop === 'holidays') {
                this.commitCalendarSettingsTransaction((): void => {
                    this.applyCalendarPropertyChanged(prop, newProp, refreshState);
                });
                continue;
            }
            switch (prop) {
            case 'allowSelection':
            case 'allowRowDragAndDrop':
            case 'allowFiltering':
            case 'showColumnMenu':
            case 'allowResizing':
            case 'allowReordering':
            case 'allowSorting':
            case 'enableImmutableMode':
                this.treeGrid[prop as string] = this[prop as string];
                this.treeGrid.dataBind();
                break;
            case 'enableVirtualization':
                if (this.enableVirtualization) {
                    this.treeGrid.grid.enableSeamlessScrolling = false;
                }
                refreshState.isRefresh = true;
                break;
            case 'enableDomVirtualization':
                if (this.domVirtualizationModule) {
                    this.domVirtualizationModule.destroy();
                    this.domVirtualizationModule = null;
                }
                if (this.enableDomVirtualization) {
                    const injectedModules: any[] = this.getInjectedModules ? this.getInjectedModules() : [];
                    const DomVirtClass: any = injectedModules.find(
                        (m: any) => m.prototype && m.prototype.getModuleName &&
                        m.prototype.getModuleName() === 'domVirtualization');
                    if (DomVirtClass) {
                        this.domVirtualizationModule = new DomVirtClass(this);
                    }
                }
                if (this.ganttChartModule && this.ganttChartModule.scrollObject) {
                    this.ganttChartModule.scrollObject.destroy();
                    (this.ganttChartModule as any).scrollObject =
                        new ((this.ganttChartModule.scrollObject as any).constructor)(this);
                }
                if (this.chartRowsModule) {
                    this.chartRowsModule.clearDomVirtPool();
                    this.chartRowsModule.refreshGanttRows();
                }
                break;
            case 'domVirtualizationSettings':
                if (this.enableDomVirtualization && this.domVirtualizationModule) {
                    if (this.chartRowsModule) {
                        this.chartRowsModule.clearDomVirtPool();
                        this.chartRowsModule.refreshGanttRows();
                    }
                }
                break;
            case 'workWeek':
                this.dataOperation.getNonWorkingDayIndex();
                this.dataOperation.reUpdateGanttData();
                this.chartRowsModule.initiateTemplates();
                if (this.taskFields.dependency) {
                    this.predecessorModule.updatedRecordsDateByPredecessor();
                }
                if ((this as any).enableDomVirtualization && this.chartRowsModule) {
                    (this.chartRowsModule as any).clearDomVirtPool();
                }
                this.chartRowsModule.refreshGanttRows();
                this.treeGrid.refreshColumns();
                this.timelineModule.refreshTimeline();
                break;
            case 'toolbar':
                this.notify('ui-toolbarupdate', { module: 'toolbar', properties: newProp });
                break;
            case 'columnMenuItems':
                (this.treeGrid.grid.columnMenuItems as (ColumnMenuItemModel | ColumnMenuItem)[]) =
                getActualProperties(this.columnMenuItems);
                break;
            case 'eventMarkers':
            case 'highlightWeekends':
            case 'highlightProjectNonWorkingTime':
            case 'highlightTaskNonWorkingTime':
                this.notify('ui-update', { module: 'day-markers', properties: newProp });
                break;
            case 'progressLine':
                if (this.progressLineModule) {
                    this.notify('refreshProgressLine', {});
                } else if (this.progressLine && this.progressLine.statusDate) {
                    this.refresh();
                }
                break;
            case 'sCurveSettings':
                if (this.sCurveModule) {
                    this.sCurveModule.refreshSCurve();
                }
                break;
            case 'sortSettings':
                this.treeGrid.sortSettings = getActualProperties(this.sortSettings);
                this.treeGrid.dataBind();
                break;
            case 'timelineSettings':
                this.isTimelineRoundOff = this.timelineModule.isZoomToFit ? false : (this.timelineSettings.viewEndDate !== 'auto' ||
                    this.timelineSettings.viewStartDate !== 'auto'
                    || !isNullOrUndefined(this.projectStartDate)) ? false : true;
                this.timelineModule.refreshTimeline();
                if (this.enableTimelineVirtualization && (!this.undoRedoModule || (this.undoRedoModule &&
                    !this.undoRedoModule['isZoomingUndoRedoProgress']))) {
                    refreshState.isRefresh = true;
                }
                if (this.undoRedoModule && this.undoRedoModule['isZoomingUndoRedoProgress']) {
                    this.undoRedoModule['isZoomingUndoRedoProgress'] =  false;
                }
                break;
            case 'rowHeight':
            case 'taskbarHeight':
                this.treeGrid.rowHeight = this.rowHeight;
                this.treeGrid.dataBind();
                this.chartRowsModule.initiateTemplates();
                this.timelineModule.updateChartByNewTimeline();
                if (this.taskFields.dependency) {
                    this.ganttChartModule.reRenderConnectorLines();
                }
                if ((this as any).enableDomVirtualization && this.ganttChartModule &&
                        this.ganttChartModule.scrollObject) {
                    (this.ganttChartModule.scrollObject as any).updateVirtualScrollbarHeight();
                }
                break;
            case 'daysPerWeek':
                if (isNullOrUndefined(this.daysPerWeek) || this.daysPerWeek < 1 || this.daysPerWeek > 7) {
                    const failureEventArgs: any = { error: {} };
                    failureEventArgs.error[0] = 'Days values for daysPerWeek must be within the supported range of 1 to 7. Values outside this range, or invalid values such as null or undefined, are rejected and the previous daysPerWeek value is retained.';
                    this.trigger('actionFailure', failureEventArgs);
                } else {
                    this.isLoad = true;
                    this.dataOperation.checkDataBinding(true);
                }
                break;
            case 'daysPerMonth':
                if (isNullOrUndefined(this.daysPerMonth) || this.daysPerMonth < 1 || this.daysPerMonth > 31) {
                    const failureEventArgs: any = { error: {} };
                    failureEventArgs.error[0] = 'Days values for daysPerMonth must be within the supported range of 1 to 31. Values outside this range, or invalid values such as null or undefined, are rejected and the previous daysPerMonth value is retained.';
                    this.trigger('actionFailure', failureEventArgs);
                } else {
                    this.isLoad = true;
                    this.dataOperation.checkDataBinding(true);
                }
                break;
            case 'timezone':
            case 'durationUnit':
                this.isLoad = true;
                this.dataOperation.checkDataBinding(true);
                break;
            case 'enableCriticalPath':
                this.hideLoadingIndicator();
                if (this.enableCriticalPath && this.criticalPathModule) {
                    this.criticalPathModule.showCriticalPath(this.enableCriticalPath);
                    const criticalModule: CriticalPath = this.criticalPathModule;
                    if (criticalModule.criticalPathCollection) {
                        this.criticalPathModule.criticalConnectorLine(criticalModule.criticalPathCollection,
                                                                      criticalModule.detailPredecessorCollection,
                                                                      true, criticalModule.predecessorCollectionTaskIds);
                    }
                }
                else {
                    this.removeCriticalPathStyles();
                }
                break;
            case 'filterSettings':
                if (isNullOrUndefined(newProp.filterSettings)) {
                    this.filterSettings.columns = [];
                }
                this.treeGrid.filterSettings = getActualProperties(this.filterSettings) as TreeGridFilterSettingModel;
                this.treeGrid.dataBind();
                break;
            case 'dateFormat':
                for (const col of this.treeGrid.columns as ColumnModel[]){
                    if (col.type === 'date' || col.type === 'datetime') {
                        col.format = this.dateFormat;
                    }
                }
                this.treeGrid.refreshColumns();
                break;
            case 'gridLines':
                this.treeGrid.gridLines = this.gridLines;
                this.treeGrid.dataBind();
                this.renderChartGridLines();
                break;
            case 'tooltipSettings':
                if (this.tooltipModule.toolTipObj) {
                    this.tooltipModule.toolTipObj.destroy();
                }
                this.tooltipModule.createTooltip();
                break;
            case 'splitterSettings':
                if (newProp.splitterSettings.position) {
                    this.splitterUpdateType = 'position';
                }
                else if (newProp.splitterSettings.columnIndex)
                {
                    this.splitterUpdateType = 'columnIndex';
                }
                this.splitterModule.updateSplitterPosition();
                this.splitterUpdateType = null;
                break;
            case 'selectionSettings':
                this.treeGrid.selectionSettings = getActualProperties(this.selectionSettings);
                this.treeGrid.grid.selectionSettings.enableToggle = this.selectionSettings.enableToggle;
                this.treeGrid.dataBind();
                break;
            case 'searchSettings':
                if (newProp.searchSettings.key !== ('' || undefined)) {
                    this.treeGrid.grid.searchSettings = getActualProperties(this.searchSettings);
                    this.treeGrid.grid.dataBind();
                }
                this.treeGrid.searchSettings = getActualProperties(this.searchSettings);
                this.treeGrid.dataBind();
                if (this.toolbarModule) {
                    this.toolbarModule.updateSearchTextBox();
                }
                break;
            case 'labelSettings':
            case 'renderBaseline':
            case 'baselineColor':
            case 'showRollups':
                this.isFromRenderBaseline = true;
                this.chartRowsModule.initiateTemplates();
                if ((this as any).enableDomVirtualization && this.chartRowsModule) {
                    (this.chartRowsModule as any).clearDomVirtPool();
                }
                this.chartRowsModule.refreshGanttRows();
                this.isFromRenderBaseline = false;
                break;
            case 'resourceIDMapping':
            case 'resourceNameMapping':
            case 'resources':
                this.dataOperation.reUpdateResources();
                this.treeGrid.refreshColumns();
                this.chartRowsModule.initiateTemplates();
                if ((this as any).enableDomVirtualization && this.chartRowsModule) {
                    (this.chartRowsModule as any).clearDomVirtPool();
                }
                this.chartRowsModule.refreshGanttRows();
                break;
            case 'includeWeekend':
            case 'allowUnscheduledTasks':
            case 'holidays':
            case 'calendarSettings':
            case 'dayWorkingTime':
            case 'weekWorkingTime':
            case 'enableHover':
                this.skipOffsetUpdate = true;
                this.handleTaskSchedulingChanges(prop, newProp, refreshState);
                break;
            case 'hoursPerDay':
                this.handleHoursPerDayChange();
                break;
            case 'addDialogFields':
            case 'editDialogFields':
                if (this.editModule && this.editModule.dialogModule) {
                    this.editModule.dialogModule.processDialogFields();
                }
                break;
            case 'aggregates':
                if (this.aggregateModule && !isNullOrUndefined(this.aggregates) && this.aggregates.length > 0) {
                    this.treeGrid.aggregates = this.aggregates;
                    this.aggregateModule.refreshChartAggregateFooter();
                    refreshState.isRefresh = true;
                }
                break;
            case 'columns':
                if (this.isFrozenGrid()) {
                    refreshState.isRefresh = true;
                }
                else {
                    this.treeGridModule.treeGridColumns = [];
                    this.treeGridModule.validateGanttColumns();
                    if (this.editModule) {
                        this.editModule['updateDefaultColumnEditors']();
                    }
                    this.treeGrid.columns = this.treeGridModule.treeGridColumns;
                    this.treeGrid.refreshColumns();
                    this.chartRowsModule.initiateTemplates();
                    this.timelineModule.updateChartByNewTimeline();
                }
                break;
            case 'width':
            case 'height':
                this.reUpdateDimention(prop);
                break;
            case 'editSettings':
                this.treeGrid.editSettings.allowAdding = this.editSettings.allowAdding;
                this.treeGrid.editSettings.allowDeleting = this.editSettings.allowDeleting;
                this.treeGrid.editSettings.showDeleteConfirmDialog = this.editSettings.showDeleteConfirmDialog;
                this.treeGrid.editSettings.allowEditing = this.editSettings.allowEditing;
                this.treeGrid.editSettings.allowNextRowEdit = this.editSettings.allowNextRowEdit;
                if (!isNullOrUndefined(this.editModule)) {
                    this.editModule.reUpdateEditModules();
                }
                if (!isNullOrUndefined(this.toolbarModule)) {
                    this.toolbarModule.refreshToolbarItems();
                }
                break;
            case 'allowPdfExport':
            case 'allowExcelExport':
            case 'allowIcsExport':
                if (!isNullOrUndefined(this.toolbarModule)) {
                    this.toolbarModule.refreshToolbarItems();
                }
                break;
            case 'connectorLineBackground':
            case 'connectorLineWidth':
                if (this.taskFields.dependency) {
                    this.connectorLineModule.initPublicProp();
                    this.ganttChartModule.reRenderConnectorLines();
                }
                break;
            case 'treeColumnIndex':
                this.treeGrid.treeColumnIndex = this.treeColumnIndex;
                break;
            case 'projectStartDate':
            case 'projectEndDate':
                this.timelineModule.isZoomToFit = false;
                this.dataOperation.calculateProjectDates();
                this.isTimelineRoundOff = this.timelineModule.isZoomToFit ? false : (this.timelineSettings.viewEndDate !== 'auto' ||
                    this.timelineSettings.viewStartDate !== 'auto'
                    || !isNullOrUndefined(this.projectStartDate)) ? false : true;
                this.updateProjectDates(
                    this.cloneProjectStartDate, this.cloneProjectEndDate, this.isTimelineRoundOff);
                break;
            case 'selectedRowIndex':
                if (!isNullOrUndefined(this.selectionModule)) {
                    this.selectionModule.selectRowByIndex();
                }
                break;
            case 'dataSource':
                this.isLoad = true;
                if (this.isReact) {
                    this['clearTemplate'](['TaskbarTemplate', 'ParentTaskbarTemplate', 'MilestoneTemplate', 'BaselineTemplate', 'TaskLabelTemplate', 'RightLabelTemplate', 'LeftLabelTemplate']);
                }
                this.closeGanttActions();
                if (this.dataSource instanceof Object && isCountRequired(this as unknown as Gantt)) {
                    // In order to bind the observable data at load time, hasChildMapping is necessary to be mapped.
                    this.treeGrid.hasChildMapping = 'isParent';
                    const count: number = getValue('count', this.dataSource);
                    this.treeGrid.dataSource = {result: this.flatData, count: count};
                } else {
                    this.treeGrid.hasChildMapping = null;
                }
                this.isDynamicDataUpdate = true;
                this.dataOperation.checkDataBinding(true);
                break;
            case 'enableContextMenu':
            case 'contextMenuItems':
                if (this.enableContextMenu || prop === 'contextMenuItems') {
                    this.notify('reRender-contextMenu', { module: 'contextMenu', enable: true });
                } else {
                    this.treeGrid.contextMenuItems = [];
                }
                this.treeGrid.dataBind();
                break;
            case 'currencyCode':
            case 'locale':
            case 'enableRtl':
            case 'readOnly':
            case 'viewType':
            case 'taskFields':
            case 'allowTaskbarDragAndDrop':
            case 'allowTaskbarOverlap':
            case 'allowParentDependency':
            case 'enableMultiTaskbar':
            case 'autoUpdatePredecessorOffset':
            case 'enableSerialNumber':
                if (prop === 'locale') {
                    this.isLocaleChanged = true;
                }
                if (prop === 'taskFields') {
                    if (!isNullOrUndefined(newProp.taskFields.child)) {
                        return;
                    }
                }
                if (prop !== 'allowTaskbarDragAndDrop') {
                    refreshState.isRefresh = true;
                }
                break;
            case 'validateManualTasksOnLinking':
                this.validateManualTasksOnLinking = newProp.validateManualTasksOnLinking;
                break;
            case 'showOverAllocation':
                this.updateOverAllocationCotainer();
                break;
            case 'emptyRecordTemplate':
                this.treeGrid.emptyRecordTemplate = this.emptyRecordTemplate;
                break;
            case 'frozenColumns':
                this.treeGrid.frozenColumns = this.frozenColumns;
                refreshState.isRefresh = true;
                break;
            case 'allowedDependencyTypes': {
                // Refresh Gantt when the `` property type is updated dynamically
                // Sort arrays to normalize the order and prevent unnecessary refreshes, when the same dependency types are updated in a different order.
                const newTypes: string[] = [...(newProp.allowedDependencyTypes || [])].sort();
                const oldTypes: string[] = [...(oldProp.allowedDependencyTypes || [])].sort();
                const isSame: boolean = newTypes.length === oldTypes.length &&
                newTypes.every((type: string, index: number) => type === oldTypes[index as number]);
                refreshState.isRefresh = !isSame;
                break;
            }
            }
        }
        if (refreshState.isRefresh) {
            if (this.isLoad && this.contentMaskTable) {
                this.contentMaskTable = null;
            }
            this.refresh();
        }
    }
    /**
     * Applies one calendar property change inside the `onPropertyChanged`
     * dispatch. An invalid recurrence update is rejected through the existing
     * `actionFailure` contract: the pre-attempt accepted settings graph,
     * calendar contexts and schedules are retained (rollback) and no
     * error surfaces to the caller.
     * @param {string} prop - The property name that changed.
     * @param {GanttModel} newProp - The new property values.
     * @param {{ isRefresh: boolean }} refreshState - The refresh state object.
     * @returns {void}
     * @private
     */
    private applyCalendarPropertyChanged(prop: string, newProp: GanttModel, refreshState: { isRefresh: boolean }): void {
        const errors: string[] = this.recurrenceModule.collectCalendarRecurrenceErrors(this.calendarSettings);
        if (errors.length > 0) {
            const failureEventArgs: any = { error: {} };
            for (let i: number = 0; i < errors.length; i++) {
                failureEventArgs.error[i as number] = errors[i as number];
            }
            this.trigger('actionFailure', failureEventArgs);
            throw new RecurrenceRejection();
        }
        // Recurrence (or any calendar) edits rebuild the affected contexts
        // before the task re-update traversal and rescheduling.
        this.refreshDefaultCalendarContext();
        // The full task-data re-update must re-derive schedules from the tasks'
        // source start/end values, not from schedules computed under the
        // previous calendar settings (B13).
        this.resetTaskSchedulesFromSource();
        this.skipOffsetUpdate = true;
        this.handleTaskSchedulingChanges(prop, newProp, refreshState);
    }
    /**
     * Clears each task's derived schedule dates when the task data provides
     * the source date, so the task-data re-update traversal recomputes them
     * under the newly accepted calendar settings.
     * @returns {void} .
     */
    private resetTaskSchedulesFromSource(): void {
        const startField: string = this.taskFields.startDate;
        const endField: string = this.taskFields.endDate;
        for (let i: number = 0; i < this.flatData.length; i++) {
            const ganttProps: any = this.flatData[i as number].ganttProperties;
            const taskData: Object = this.flatData[i as number].taskData;
            if (!ganttProps || !taskData) {
                continue;
            }
            if (!isNullOrUndefined(taskData[startField as string])) {
                ganttProps.startDate = null;
            }
            if (!isNullOrUndefined(taskData[endField as string])) {
                ganttProps.endDate = null;
            }
        }
    }
    /**
     * Rebuilds the default (project) calendar context against the current
     * scheduling window, so recurring-rule expansion covers the dates every
     * scheduling, validation and rendering path evaluates.
     * @returns {void} .
     */
    protected refreshDefaultCalendarContext(): void {
        CalendarContext.invalidateSchedulingWindow(this as unknown as Gantt);
        this.defaultCalendarContext =
            new CalendarContext(this as unknown as Gantt, this.calendarSettings.projectCalendar);
        this.dataOperation.calendarContextCache.clear();
    }
    /**
     * Runs one calendar-settings commit as an atomic transaction (B12):
     * the complete staged settings are validated synchronously before any
     * derived state is rebuilt. An invalid recurrence update is reported
     * through `actionFailure` and rejected: the last accepted settings graph
     * (root object, nested model identities, values, collection membership
     * and order) is restored and no calendar context, schedule or task date
     * is recalculated.
     * @param {Function} commit - The commit function to run as a transaction.
     * @returns {void} .
     */
    private commitCalendarSettingsTransaction(commit: () => void): void {
        // The last-accepted snapshot is captured at commit-acceptance time:
        // ej2 setters apply nested values immediately, so a snapshot taken at
        // dispatch time would already include the rejected transaction's
        // staged values.
        const accepted: CalendarSettingsModel = this.calendarSettings;
        const snapshot: Object = this.acceptedCalendarSnapshot;
        try {
            commit();
        } catch (error) {
            this.restoreCalendarSettings(accepted, snapshot);
            if ((error as Error).name === RECURRENCE_REJECTION_NAME) {
                // Already reported through `actionFailure`; the rejected
                // transaction stays rolled back and nothing rethrows.
                return;
            }
            throw error;
        }
        this.acceptedCalendarSnapshot = this.snapshotCalendarSettings(accepted);
    }
    /**
     * Deep structural snapshot of the accepted settings graph: original array
     * references (so a rejected transaction restores the exact instances and
     * order) plus per-record value snapshots (so in-place mutations are undone).
     * @param {CalendarSettingsModel} settings - The calendar settings model to snapshot.
     * @returns {Object} The snapshot of the accepted settings graph.
     */
    private snapshotCalendarSettings(settings: CalendarSettingsModel): Object {
        const snapshotHoliday: Function = (record: any): Object => ({
            from: record && !isNullOrUndefined(record.from) ? new Date(record.from as any).getTime() : null,
            to: record && !isNullOrUndefined(record.to) ? new Date(record.to as any).getTime() : null,
            label: record ? record.label : null,
            cssClass: record ? record.cssClass : null,
            recurrence: record && record.recurrence
                ? extend({}, {}, record.recurrence as Object, true) : null
        });
        const snapshotException: Function = (record: any): Object => {
            const base: Object = snapshotHoliday(record);
            return extend(base, {}, {
                exceptionWorkingTime: record && record.exceptionWorkingTime
                    ? extend([], [], record.exceptionWorkingTime as Object[], true) : []
            }, true);
        };
        const snapshotCalendar: Function = (calendar: any): Object => ({
            workingTime: calendar ? calendar.workingTime : [],
            holidays: calendar ? calendar.holidays : [],
            holidaySnaps: calendar && calendar.holidays
                ? (calendar.holidays as any[]).map((record: any): Object => snapshotHoliday(record)) : [],
            exceptions: calendar ? calendar.exceptions : [],
            exceptionSnaps: calendar && calendar.exceptions
                ? (calendar.exceptions as any[]).map((record: any): Object => snapshotException(record)) : [],
            calendarId: calendar ? calendar.calendarId : null,
            parentId: calendar ? calendar.parentId : null,
            weekWorkingTime: calendar ? calendar.weekWorkingTime : []
        });
        return {
            projectCalendar: snapshotCalendar(settings && (settings as any).projectCalendar),
            taskCalendars: settings && (settings as any).taskCalendars
                ? ((settings as any).taskCalendars as any[]).map((calendar: any): Object => snapshotCalendar(calendar)) : [],
            taskCalendarsRef: settings ? (settings as any).taskCalendars : [],
            projectCalendarRef: settings ? (settings as any).projectCalendar : null
        };
    }
    /**
     * Restores the accepted settings graph from the snapshot: original arrays
     * are written directly into the model property stores (public setters would
     * re-instantiate child models and change their identity), and any in-place
     * value mutations on the original records are undone.
     * @param {CalendarSettingsModel} settings - The calendar settings model to restore.
     * @param {Object} snapshot - The snapshot to restore from.
     * @returns {void} .
     */
    private restoreCalendarSettings(settings: CalendarSettingsModel, snapshot: Object): void {
        const restoreHoliday: Function = (record: any, snap: any): void => {
            if (!record || !snap) {
                return;
            }
            record.properties.from =
                snap.from !== null ? new Date(snap.from) : null;
            record.properties.to =
                snap.to !== null ? new Date(snap.to) : null;
            record.properties.label = snap.label;
            record.properties.cssClass = snap.cssClass;
            record.properties.recurrence = snap.recurrence;
        };
        const restoreException: Function = (record: any, snap: any): void => {
            if (!record || !snap) {
                return;
            }
            restoreHoliday(record, snap);
            record.properties.exceptionWorkingTime = snap.exceptionWorkingTime;
        };
        const restoreCalendar: Function = (calendar: any, snap: any): void => {
            if (!calendar) {
                return;
            }
            // Restore collection membership and order by writing the original
            // arrays (with their original instances) directly into the
            // model's property store - going through the public setters would
            // re-instantiate child models and change their identity.
            calendar.properties.workingTime = snap.workingTime;
            calendar.properties.calendarId = snap.calendarId;
            calendar.properties.parentId = snap.parentId;
            calendar.properties.weekWorkingTime = snap.weekWorkingTime;
            calendar.properties.holidays = snap.holidays;
            calendar.properties.exceptions = snap.exceptions;
            const holidaySnaps: any[] = snap.holidaySnaps || [];
            for (let i: number = 0; i < holidaySnaps.length; i++) {
                restoreHoliday(snap.holidays[i as number], holidaySnaps[i as number]);
            }
            const exceptionSnaps: any[] = snap.exceptionSnaps || [];
            for (let i: number = 0; i < exceptionSnaps.length; i++) {
                restoreException(snap.exceptions[i as number], exceptionSnaps[i as number]);
            }
        };
        const properties: any = (settings as any).properties;
        if (properties) {
            // The CalendarSettings root itself may have been re-instantiated
            // by the rejected assignment: restore the original children.
            properties.projectCalendar = (snapshot as any).projectCalendarRef;
            properties.taskCalendars = (snapshot as any).taskCalendarsRef;
        }
        restoreCalendar((snapshot as any).projectCalendarRef, (snapshot as any).projectCalendar);
        const taskSnaps: any[] = (snapshot as any).taskCalendars || [];
        const taskRef: any[] = (snapshot as any).taskCalendarsRef || [];
        for (let i: number = 0; i < taskSnaps.length; i++) {
            restoreCalendar(taskRef[i as number], taskSnaps[i as number]);
        }
    }
    /**
     * @returns {void} .
     * @private
     */
    public destroy(): void {
        this.notify('destroy', {});
        this.unwireEvents();
        if (!isNullOrUndefined(this.validationDialogElement) && !this.validationDialogElement.isDestroyed) {
            this.validationDialogElement.destroy();
        }
        const modules: string[] = ['ganttChartModule', 'timelineModule', 'chartRowsModule',
            'treeGridModule', 'ganttDataUpdatesModule', 'dateValidationModule', 'tooltipModule'];
        for (let i: number = 0; i < modules.length; i++) {
            if (this[modules[i as number]]) {
                this[modules[i as number]] = null;
            }
        }
        if (this.predecessorModule) {
            // Clear allowedDependencyTypes cache
            if (this.predecessorModule['allowedDependencyTypesCache']) {
                this.predecessorModule['allowedDependencyTypesCache'].clear();
            }
        }
        if (this.keyboardModule) {
            this.keyboardModule.destroy();
        }
        if (this.editModule && this.editModule.dialogModule) {
            this.editModule.dialogModule.destroy();
        }
        if (this.splitterModule) {
            this.splitterModule['destroy']();
        }
        if (this.toolbarModule && this.toolbarModule.toolbar) {
            this.toolbarModule.toolbar.destroy();
        }
        if (!isNullOrUndefined(this.dayMarkersModule)) {
            if (!isNullOrUndefined(this.dayMarkersModule['eventMarkerRender']) && !isNullOrUndefined(this.dayMarkersModule['eventMarkerRender'].eventMarkersContainer)) {
                this.dayMarkersModule['eventMarkerRender'].eventMarkersContainer = null;
            }
            if (!isNullOrUndefined(this.dayMarkersModule.nonworkingDayRender)) {
                if (!isNullOrUndefined(this.dayMarkersModule.nonworkingDayRender.nonworkingContainer)) {
                    this.dayMarkersModule.nonworkingDayRender.nonworkingContainer = null;
                }
                if (!isNullOrUndefined(this.dayMarkersModule.nonworkingDayRender['weekendContainer'])) {
                    this.dayMarkersModule.nonworkingDayRender['weekendContainer'] = null;
                }
                if (!isNullOrUndefined(this.dayMarkersModule.nonworkingDayRender['holidayContainer'])) {
                    this.dayMarkersModule.nonworkingDayRender['holidayContainer'] = null;
                }
            }
        }
        if (this.connectorLineModule) {
            this.connectorLineModule.dependencyViewContainer = null;
            this.connectorLineModule.svgObject = null;
            this.connectorLineModule.renderer = null;
            this.connectorLineModule.tooltipTable = null;
        }
        this.treeGridPane = null;
        this.chartPane = null;
        this.initialChartRowElements = null;
        super.destroy();
        this.chartVerticalLineContainer = null;
        this.element.innerHTML = '';
        removeClass([this.element], cls.root);
        this.element.innerHTML = '';
        this.isTreeGridRendered = false;
        this.dataOperation['isHavingUnscheduledTaskOnLoad'] = false;
        this.resetTemplates();
        this.dataOperation['uid'] = null;
    }
    /**
     * To provide the array of modules needed for component rendering
     *
     * @returns {ModuleDeclaration[]} .
     * @hidden
     */
    public requiredModules(): ModuleDeclaration[] {
        const modules: ModuleDeclaration[] = [];
        const holidays: HolidayModel[] = this.calendarModule.holidays;
        if (this.isDestroyed) { return modules; }
        if (this.enableDomVirtualization) {
            modules.push({
                member: 'domVirtualization',
                args: [this]
            });
        }
        if (this.allowSorting) {
            modules.push({
                member: 'sort',
                args: [this]
            });
        }
        if (this.allowFiltering || (this.toolbar && this.toolbar.indexOf('Search') !== -1)) {
            modules.push({
                member: 'filter',
                args: [this]
            });
        }
        if (this.allowReordering) {
            modules.push({
                member: 'reorder',
                args: [this]
            });
        }
        if (this.allowExcelExport) {
            modules.push({
                member: 'excelExport',
                args: [this]
            });
        }
        if (this.allowIcsExport) {
            modules.push({
                member: 'icsExport',
                args: [this]
            });
        }
        if (this.allowRowDragAndDrop || this.allowTaskbarDragAndDrop) {
            modules.push({
                member: 'rowDragAndDrop',
                args: [this]
            });
        }
        if (this.enableCriticalPath) {
            modules.push({
                member: 'criticalPath',
                args: [this]
            });
        }
        if (this.enableUndoRedo) {
            modules.push({
                member: 'undoRedo',
                args: [this]
            });
        }
        if (this.allowResizing) {
            modules.push({
                member: 'resize',
                args: [this]
            });
        }
        if (this.toolbar && this.toolbar.length > 0) {
            modules.push({
                member: 'toolbar',
                args: [this]
            });
        }
        if (!isNullOrUndefined(this.taskFields.inactiveState)) {
            modules.push({
                member: 'inactiveTask',
                args: [this]
            });
        }
        if (this.editSettings.allowAdding || this.editSettings.allowEditing || this.editSettings.allowDeleting
            || this.editSettings.allowTaskbarEditing || this.allowRowDragAndDrop) {
            modules.push({
                member: 'edit',
                args: [this]
            });
        }
        if (this.allowSelection) {
            modules.push({
                member: 'selection',
                args: [this]
            });
        }
        if (this.tooltipSettings.showTooltip) {
            modules.push({
                member: 'tooltip',
                args: [this]
            });
        }
        if (((this.highlightProjectNonWorkingTime && this.highlightWeekends) ||
            (this.highlightProjectNonWorkingTime && holidays && holidays.length > 0) ||
            this.highlightTaskNonWorkingTime ||
            (this.eventMarkers && this.eventMarkers.length > 0))) {
            modules.push({
                member: 'dayMarkers',
                args: [this]
            });
        }
        if (this.progressLine && this.progressLine.statusDate) {
            modules.push({
                member: 'progressLine',
                args: [this]
            });
        }
        if (this.enableContextMenu) {
            modules.push({
                member: 'contextMenu',
                args: [this]
            });
        }
        if (this.showColumnMenu) {
            modules.push({
                member: 'columnMenu',
                args: [this]
            });
        }
        if (this.allowPdfExport) {
            modules.push({
                member: 'pdfExport',
                args: [this]
            });
        }
        if (this.enableVirtualization) {
            modules.push({
                member: 'virtualScroll',
                args: [this]
            });
        }
        if (!isNullOrUndefined(this.taskFields.notes)) {
            modules.push({
                member: 'notesEditor',
                args: [this]
            });
        }
        const hasFreezeProp: boolean = Array.isArray(this.columns) &&
        (this.columns as ColumnModel[]).some((col: ColumnModel) => !!col.freeze);
        if (this.frozenColumns || hasFreezeProp || this.getFrozenColumnsCount()) {
            modules.push({
                member: 'freeze',
                args: [this]
            });
        }
        const settings: SCurveSettingsModel = this.sCurveSettings;
        const sCurve: boolean = !!settings && settings.visible && !!settings.dataSet && settings.dataSet.length > 0;
        if (sCurve) {
            modules.push({
                member: 'sCurve',
                args: [this]
            });
        }
        if (!isNullOrUndefined(this.aggregates) && this.aggregates.length > 0) {
            modules.push({
                member: 'aggregate',
                args: [this]
            });
        }
        return modules;
    }
    /**
     * To render the react templates
     *
     * @returns {void} .
     *  @hidden
     */
    public renderTemplates(): void {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((this as any).isReact) {
            this.renderReactTemplates();
        }
    }
    /**
     * To reset the react templates
     *
     * @returns {void} .
     *  @hidden
     */
    public resetTemplates(): void {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((this as any).isReact) {
            this.clearTemplate(['TaskbarTemplate', 'ParentTaskbarTemplate', 'MilestoneTemplate', 'BaselineTemplate', 'TaskLabelTemplate', 'RightLabelTemplate', 'LeftLabelTemplate', 'TooltipTaskbarTemplate', 'TooltipBaselineTemplate', 'TooltipConnectorLineTemplate', 'TimelineTemplate']);
        }
    }
}
