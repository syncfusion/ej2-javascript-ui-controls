/**
 * Path preserved: this module has always exported `Timeline` and still does.
 *
 * The implementation moved into ./timeline/ as a chain of base classes. A NAMED
 * re-export is deliberate - `export *` would publish the internal layer classes
 * as public API.
 */
export { Timeline } from './timeline/timeline';
