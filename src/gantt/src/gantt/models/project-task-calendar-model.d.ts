import { Property, Collection, ChildProperty } from '@syncfusion/ej2-base';import { DayOfWeek } from '../base/enum';import { DayWorkingTimeModel } from './day-working-time-model';import { WeekWorkingTimeModel } from './week-working-time-model';import { HolidayModel } from './holiday-model';import { CalendarExceptionModel } from './calendar-exception-model';import { DayWorkingTime } from '../models/day-working-time';import { WeekWorkingTime } from '../models/week-working-time';import { Holiday } from '../models/holiday';import { CalendarException } from '../models/calendar-exception';

/**
 * Interface for a class ProjectCalendar
 */
export interface ProjectCalendarModel {

    /**
     * Defines the default working time range for each day.
     *
     * Used when no weekday-specific overrides are provided. Each entry specifies a time block (e.g., 8–12, 13–17).
     *
     * @default [{ from: 8, to: 12 }, { from: 13, to: 17 }]
     * @aspType List<GanttDayWorkingTime>
     */
    workingTime?: DayWorkingTimeModel[];

    /**
     * Defines a collection of holiday markers for the project calendar.
     *
     * Holidays are visually highlighted and treated as non-working days during scheduling.
     *
     * @default []
     */
    holidays?: HolidayModel[];

    /**
     * Defines a collection of calendar exceptions that override default working behavior.
     *
     * Exceptions can represent one-off changes such as extended work hours or ad-hoc non-working days.
     *
     * @default []
     */
    exceptions?: CalendarExceptionModel[];

}

/**
 * Interface for a class TaskCalendar
 */
export interface TaskCalendarModel {

    /**
     * Specifies the unique identifier for the task calendar.
     * This ID is used to associate the calendar with a task via taskFields.calendarId.
     * @default null
     */
    calendarId?: string;

    /**
     * Specifies the parent task calendar identifier to inherit availability rules from.
     *
     * References another TaskCalendar by its `calendarId`. An empty string is treated as no parent.
     * Inheritance flows parent to child only; the nearest applicable descendant definition
     * takes precedence for the date or weekday it defines.
     *
     * @default null
     */
    parentId?: string;

    /**
     * Defines the weekdays that are considered working days for this calendar.
     *
     * Accepts 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday' or 'Sunday'.
     * The nearest definition in the parent chain is used, else the project `workWeek`.
     *
     * @default null
     */
    workWeek?: DayOfWeek[];

    /**
     * Defines the default working time range for each day of this calendar.
     *
     * @default []
     * @aspType List<GanttDayWorkingTime>
     */
    workingTime?: DayWorkingTimeModel[];

    /**
     * Defines weekday-specific working time ranges for this calendar.
     *
     * Each entry overrides the complete inherited schedule for that weekday;
     * an omitted weekday inherits the nearest applicable parent definition.
     *
     * @default []
     */
    weekWorkingTime?: WeekWorkingTimeModel[];

    /**
     * Defines a collection of visual holiday markers.
     *
     * @default []
     */
    holidays?: HolidayModel[];

    /**
     * Defines a collection of calendar exceptions that override default behavior.
     *
     * @default []
     */
    exceptions?: CalendarExceptionModel[];

}