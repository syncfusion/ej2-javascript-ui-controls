import { WorkflowCustomFieldDefinitionModel, WorkflowCustomStepDefinitionModel } from '../models/workflow-custom-step-model';
import { CustomStepResolver } from '../rendering/custom-step-resolver';

/**
 * Describes one invalid custom field value.
 *
 * @private
 */
export interface WorkflowCustomFieldValidationIssue {
    code: string;
    message: string;
    propertyPath: string;
}

/**
 * Applies custom field rules consistently in the property panel and at execution time.
 *
 * @private
 */
export class WorkflowCustomFieldValidator {
    /**
     * Validates every declared field, using field defaults only when the step has no value.
     *
     * @param {WorkflowCustomStepDefinitionModel} definition The custom step definition.
     * @param {Record<string, unknown>} values The step's field values.
     * @returns {WorkflowCustomFieldValidationIssue[]} The validation issues.
     * @private
     */
    public static validateDefinition(
        definition: WorkflowCustomStepDefinitionModel,
        values?: Record<string, unknown>
    ): WorkflowCustomFieldValidationIssue[] {
        const resolved: Record<string, unknown> = CustomStepResolver.resolveValues(definition, values);
        const issues: WorkflowCustomFieldValidationIssue[] = [];
        CustomStepResolver.getFields(definition).forEach((field: WorkflowCustomFieldDefinitionModel): void => {
            const issue: { code: string; message: string } | null =
                WorkflowCustomFieldValidator.validateField(field, resolved[field.key]);
            if (issue) {
                issues.push({
                    code: issue.code,
                    message: issue.message,
                    propertyPath: 'props.' + field.key
                });
            }
        });
        return issues;
    }

    /**
     * Validates one field value against its declared rules.
     *
     * @param {WorkflowCustomFieldDefinitionModel} field The field.
     * @param {unknown} value The value.
     * @returns {Object|null} The issue with `code` and `message`, or null when valid.
     * @private
     */
    public static validateField(
        field: WorkflowCustomFieldDefinitionModel,
        value: unknown
    ): { code: string; message: string } | null {
        if (field.disabled) {
            return null;
        }
        if (typeof value === 'string' && (value.indexOf('{{') !== -1 || value.indexOf('$.') === 0)) {
            return null;
        }
        const empty: boolean = value === undefined || value === null || value === ''
            || (Array.isArray(value) && value.length === 0);
        if (empty) {
            return field.required
                ? { code: 'CUSTOM_FIELD_REQUIRED', message: (field.label || field.key) + ' is required.' }
                : null;
        }
        const rules: { minLength?: number; maxLength?: number; min?: number; max?: number; regex?: string } =
            field.validation || {};
        if (typeof value === 'string') {
            if (typeof rules.minLength === 'number' && value.length < rules.minLength) {
                return { code: 'CUSTOM_FIELD_MIN_LENGTH', message: 'Enter at least ' + rules.minLength + ' characters.' };
            }
            if (typeof rules.maxLength === 'number' && value.length > rules.maxLength) {
                return { code: 'CUSTOM_FIELD_MAX_LENGTH', message: 'Enter at most ' + rules.maxLength + ' characters.' };
            }
            if (rules.regex) {
                if (rules.regex.length > 200) {
                    return { code: 'CUSTOM_FIELD_PATTERN_INVALID', message: 'The validation regex must be 200 characters or fewer.' };
                }
                try {
                    // The regex is an application-authored setting; cap its length before compiling it.
                    // eslint-disable-next-line security/detect-non-literal-regexp
                    if (!new RegExp(rules.regex).test(value)) {
                        return { code: 'CUSTOM_FIELD_PATTERN', message: 'The value does not match the required format.' };
                    }
                } catch (e) {
                    return { code: 'CUSTOM_FIELD_PATTERN_INVALID', message: 'The validation regex is invalid.' };
                }
            }
        }
        if (typeof value === 'number') {
            if (typeof rules.min === 'number' && value < rules.min) {
                return { code: 'CUSTOM_FIELD_MIN', message: 'Enter a value of at least ' + rules.min + '.' };
            }
            if (typeof rules.max === 'number' && value > rules.max) {
                return { code: 'CUSTOM_FIELD_MAX', message: 'Enter a value of at most ' + rules.max + '.' };
            }
        }
        return null;
    }
}
