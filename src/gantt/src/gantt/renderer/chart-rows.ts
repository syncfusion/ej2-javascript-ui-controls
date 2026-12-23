/**
 * Path preserved: this module has always exported `ChartRows` and still does.
 *
 * The implementation moved into ./chart-rows/ as a chain of base classes. A NAMED
 * re-export is deliberate - `export *` would publish the internal layer classes
 * as public API.
 */
export { ChartRows } from './chart-rows/chart-rows';
