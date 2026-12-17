/**
 * Path preserved: this module has always exported `DialogEdit`, `Inputs` and
 * `IPreData`, and still does.
 *
 * The implementation moved into ./dialog-edit/ as a chain of base classes.
 * NAMED re-exports are deliberate - `export *` would publish the internal
 * layer classes as public API.
 */
export { DialogEdit } from './dialog-edit/dialog-edit';
export { Inputs, IPreData } from './dialog-edit/dialog-edit-interface';
