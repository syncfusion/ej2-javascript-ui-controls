/**
 * Path preserved: this module has always exported `Gantt` and still does.
 *
 * The implementation moved into ./gantt/ as a chain of base classes. A NAMED
 * re-export is deliberate - `export *` would publish the internal layer classes
 * as public API.
 */
export { Gantt } from './gantt/gantt';
