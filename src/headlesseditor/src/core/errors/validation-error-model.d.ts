
/**
* ValidationError — single reason why a schema or document validation failed.
*
* Carries the dot-path of the offending value (e.g. `nodes.paragraph.attrs.align`)
* so consumers can produce meaningful error messages.
*/

export interface ValidationErrorModel {
    /** Dot-path to the failing field. Empty string for the whole document. */
    path: string;
    /** Short human-readable reason for the failure. */
    message: string;
}

/**
* ValidationResult — outcome of validating a schema definition or a document tree.
*
* `valid` is true iff `errors` is empty. `errors` is never `undefined` so callers
* do not need to null-check.
*/

export interface ValidationResultModel {
    /**
    * ValidationResult — outcome of validating a schema definition or a document tree.
    *
    * `valid` is true iff `errors` is empty. `errors` is never `undefined` so callers
    * do not need to null-check.
    */
    valid: boolean;
    errors: ValidationError[];
}

