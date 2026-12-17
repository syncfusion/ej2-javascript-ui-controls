/**
 * Path preserved: this module has always exported `GanttChart` and still does.
 *
 * The implementation moved into ./gantt-chart/ as a chain of base classes. A NAMED
 * re-export is deliberate - `export *` would publish the internal layer classes
 * (GanttChartHelpers, GanttChartInteraction, GanttChartNavigation) as public API.
 */
export { GanttChart } from './gantt-chart/gantt-chart';
