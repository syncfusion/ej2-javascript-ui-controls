/**
 * Path preserved: this module has always exported `Dependency` and still does.
 *
 * The implementation moved into ./dependency/ as a chain of base classes. A NAMED
 * re-export is deliberate - `export *` would publish the internal layer classes
 * (DependencyHelpers, DependencyCalculation, DependencyValidation) as public API.
 */
export { Dependency } from './dependency/dependency';
