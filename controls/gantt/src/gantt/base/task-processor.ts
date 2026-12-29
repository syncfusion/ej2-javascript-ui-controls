/**
 * Path preserved: this module has always exported `TaskProcessor`, and still does.
 *
 * The implementation moved into ./task-processor/ as a chain of base classes.
 * A NAMED re-export is deliberate - `export *` would publish the internal
 * layer classes as public API.
 */
export { TaskProcessor } from './task-processor/task-processor';
