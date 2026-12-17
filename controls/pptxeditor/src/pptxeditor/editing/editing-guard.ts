/**
 * Gate for programmatic editing methods (plan section 5f).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 */

/**
 * Result of an editing request.
 *
 * A blocked or failed request does nothing to the document and reports why.
 * @private
 */
export interface EditResult {
    /**
     * True when the edit was applied.
     */
    success: boolean;

    /**
     * Human-readable reason when `success` is false.
     */
    reason?: string;
}

/**
 * Builds the result for an editing method, blocking it when editing is off.
 *
 * When `enabled` is false the method must do nothing; this logs a warning and
 * returns a failure result.
 *
 * @param {boolean} enabled - Whether the editing module is injected and `enableEditor` is true
 * @param {string} operation - Name of the editing method, used in the warning
 * @returns {EditResult | undefined} A failure result when blocked, otherwise `undefined`
 * @private
 */
export function blockWhenEditingDisabled(enabled: boolean, operation: string): EditResult | undefined {
    if (enabled) {
        return undefined;
    }
    const reason: string = 'Editing is disabled: set enableEditor to true and inject the Editor module.';
    console.warn('PptxEditor.' + operation + ' ignored. ' + reason);
    return { success: false, reason: reason };
}
