/**
 * Path preserved: this module has always exported `DateProcessor` and still does.
 *
 * The implementation moved into ./date-processor/ as a chain of base classes. A NAMED
 * re-export is deliberate - `export *` would publish the internal layer classes
 * (DateProcessorTimezone, DateProcessorCalendar, DateProcessorBaseline,
 * DateProcessorSchedule) as public API.
 */
export { DateProcessor } from './date-processor/date-processor';
