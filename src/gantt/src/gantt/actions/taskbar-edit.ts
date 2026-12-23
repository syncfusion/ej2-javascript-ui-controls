/**
 * Path preserved: this module has always exported `TaskbarEdit`, and still does.
 *
 * The implementation moved into ./taskbar-edit/ as a chain of base classes.
 * A NAMED re-export is deliberate - `export *` would publish the internal
 * layer classes as public API.
 */
export { TaskbarEdit } from './taskbar-edit/taskbar-edit';
