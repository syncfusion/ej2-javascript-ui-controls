/**
 * Path preserved: this module has always exported `Edit`, and still does.
 *
 * The implementation moved into ./edit/ as a chain of base classes. A NAMED
 * re-export is deliberate - `export *` would publish the internal layer
 * classes as public API.
 */
export { Edit } from './edit/edit';
