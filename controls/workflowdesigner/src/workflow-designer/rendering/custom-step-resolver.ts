import { WorkflowStepPaletteSettingsModel } from '../models/workflow-node-collection-settings-model';
import {
    WorkflowCustomStepDefinitionModel, WorkflowCustomFieldDefinitionModel,
    WorkflowCustomFieldOptionModel, WorkflowCustomFieldValidationModel
} from '../models/workflow-custom-step-model';
import { WorkflowCustomFieldType } from '../models/workflow-enums';
import { WorkflowStep } from '../models/workflow-step';
import { WorkflowNodeCatalog, WorkflowNodeCatalogEntry } from './node-catalog';

const CATEGORY_SETTING: { [category: string]: string } = {
    Triggers: 'triggerSteps',
    Actions: 'actionSteps',
    Flow: 'flowSteps',
    Human: 'humanSteps',
    AI: 'aiSteps',
    Output: 'outputSteps'
};

/** Step property names a custom field must not use. */
const RESERVED_KEYS: string[] = ['__proto__', 'constructor', 'prototype'];
const DEFINITION_SNAPSHOT_KEY: string = '__ej2WorkflowCustomStepDefinition';
const FIELD_TYPES: WorkflowCustomFieldType[] = [
    'TextBox', 'TextArea', 'DropDownList', 'NumericTextBox',
    'DatePicker', 'DateTimePicker', 'CheckBox', 'RadioButton'
];

/**
 * Resolves which palette entries `stepPaletteSettings` enables and the custom step definitions it supplies.
 *
 * @private
 */
export class CustomStepResolver {
    /**
     * Returns the built-in entries and the custom entries enabled by the settings, in palette order.
     *
     * @param {WorkflowStepPaletteSettingsModel} settings The step collection settings.
     * @returns {WorkflowNodeCatalogEntry[]} The enabled entries.
     */
    public static getEntries(settings?: WorkflowStepPaletteSettingsModel): WorkflowNodeCatalogEntry[] {
        const builtIn: WorkflowNodeCatalogEntry[] = WorkflowNodeCatalog.getEntries()
            .filter((entry: WorkflowNodeCatalogEntry): boolean => entry.category !== 'Custom');
        const result: WorkflowNodeCatalogEntry[] = [];
        Object.keys(CATEGORY_SETTING).forEach((category: string): void => {
            const inCategory: WorkflowNodeCatalogEntry[] = builtIn
                .filter((entry: WorkflowNodeCatalogEntry): boolean => entry.category === category);
            const configured: unknown = settings
                ? (settings as unknown as { [key: string]: unknown })[CATEGORY_SETTING[`${category}`]] : undefined;
            if (!Array.isArray(configured)) {
                result.push(...inCategory);
                return;
            }
            const seen: string[] = [];
            (configured as unknown[]).forEach((value: unknown): void => {
                const entry: WorkflowNodeCatalogEntry | undefined = inCategory
                    .filter((candidate: WorkflowNodeCatalogEntry): boolean => candidate.stepType === value)[0];
                if (entry && seen.indexOf(entry.stepType) === -1) {
                    seen.push(entry.stepType);
                    result.push(entry);
                }
            });
        });
        CustomStepResolver.getDefinitions(settings).forEach((definition: WorkflowCustomStepDefinitionModel): void => {
            result.push({
                stepType: 'Custom',
                label: definition.label || definition.id,
                category: 'Custom',
                icon: (definition.appearance && definition.appearance.iconCss) || 'e-border-custom',
                isTrigger: false,
                customStepId: definition.id,
                description: definition.description || undefined
            });
        });
        return result;
    }

    /**
     * Returns the usable custom definitions: those with an id and a label, with duplicate ids dropped
     * (the first wins).
     *
     * @param {WorkflowStepPaletteSettingsModel} settings The step collection settings.
     * @returns {WorkflowCustomStepDefinitionModel[]} The definitions.
     */
    public static getDefinitions(settings?: WorkflowStepPaletteSettingsModel): WorkflowCustomStepDefinitionModel[] {
        const list: WorkflowCustomStepDefinitionModel[] = settings && Array.isArray(settings.customSteps) ? settings.customSteps : [];
        const seen: string[] = [];
        return list.filter((definition: WorkflowCustomStepDefinitionModel): boolean => {
            if (!definition || typeof definition.id !== 'string' || !definition.id || seen.indexOf(definition.id) !== -1) {
                return false;
            }
            seen.push(definition.id);
            return true;
        });
    }

    /**
     * Finds a definition by id.
     *
     * @param {WorkflowStepPaletteSettingsModel} settings The step collection settings.
     * @param {string} id The custom step id.
     * @returns {WorkflowCustomStepDefinitionModel | undefined} The definition, if configured.
     */
    public static find(
        settings: WorkflowStepPaletteSettingsModel | undefined,
        id: string | undefined
    ): WorkflowCustomStepDefinitionModel | undefined {
        return id ? CustomStepResolver.getDefinitions(settings).filter(
            (definition: WorkflowCustomStepDefinitionModel): boolean => definition.id === id)[0] : undefined;
    }

    /**
     * Resolves the configured definition first, then the private schema snapshot saved with an exported step.
     *
     * @param {WorkflowStepPaletteSettingsModel} settings The step collection settings.
     * @param {WorkflowStep} step The custom step.
     * @returns {WorkflowCustomStepDefinitionModel | undefined} The definition, if available.
     */
    public static findForStep(
        settings: WorkflowStepPaletteSettingsModel | undefined,
        step: WorkflowStep
    ): WorkflowCustomStepDefinitionModel | undefined {
        return CustomStepResolver.find(settings, step.customStepId)
            || CustomStepResolver.findDefinitionSnapshot(step);
    }

    /**
     * Reads a private field-schema snapshot from a custom step's saved metadata.
     *
     * @param {WorkflowStep} step The custom step.
     * @returns {WorkflowCustomStepDefinitionModel | undefined} The snapshot, if valid.
     */
    public static findDefinitionSnapshot(step: WorkflowStep): WorkflowCustomStepDefinitionModel | undefined {
        if (!step.customStepId || !step.customProps) {
            return undefined;
        }
        const snapshot: unknown = step.customProps[`${DEFINITION_SNAPSHOT_KEY}`];
        if (!CustomStepResolver.isRecord(snapshot) || snapshot.id !== step.customStepId
            || !Array.isArray(snapshot.fields)) {
            return undefined;
        }
        const fields: WorkflowCustomFieldDefinitionModel[] = (snapshot.fields as unknown[]).map(
            (value: unknown): WorkflowCustomFieldDefinitionModel | null => {
                if (!CustomStepResolver.isRecord(value) || typeof value.key !== 'string' || !value.key) {
                    return null;
                }
                const field: WorkflowCustomFieldDefinitionModel = { key: value.key };
                if (typeof value.label === 'string') {
                    field.label = value.label;
                }
                if (typeof value.type === 'string' && FIELD_TYPES.indexOf(value.type as WorkflowCustomFieldType) !== -1) {
                    field.type = value.type as WorkflowCustomFieldType;
                }
                if (value.defaultValue !== undefined && value.defaultValue !== null
                    && (typeof value.defaultValue === 'object' || typeof value.defaultValue === 'string'
                        || typeof value.defaultValue === 'number' || typeof value.defaultValue === 'boolean')) {
                    field.defaultValue = value.defaultValue;
                }
                if (typeof value.required === 'boolean') {
                    field.required = value.required;
                }
                if (typeof value.disabled === 'boolean' || value.readOnly === true) {
                    field.disabled = value.disabled === true || value.readOnly === true;
                }
                if (typeof value.placeholder === 'string') {
                    field.placeholder = value.placeholder;
                }
                if (typeof value.description === 'string') {
                    field.description = value.description;
                }
                if (Array.isArray(value.options)) {
                    field.options = (value.options as unknown[]).filter(
                        (option: unknown): option is Record<string, unknown> => CustomStepResolver.isRecord(option)
                            && (typeof option.value === 'string' || typeof option.value === 'number'
                                || typeof option.value === 'boolean')
                    ).map((option: Record<string, unknown>): WorkflowCustomFieldOptionModel => ({
                        text: typeof option.text === 'string' ? option.text : '',
                        value: option.value as string | number | boolean
                    }));
                }
                const rawValidation: unknown = value.validation;
                if (CustomStepResolver.isRecord(rawValidation)) {
                    const validation: WorkflowCustomFieldValidationModel = {};
                    if (typeof rawValidation.minLength === 'number' && isFinite(rawValidation.minLength)) {
                        validation.minLength = rawValidation.minLength;
                    }
                    if (typeof rawValidation.maxLength === 'number' && isFinite(rawValidation.maxLength)) {
                        validation.maxLength = rawValidation.maxLength;
                    }
                    if (typeof rawValidation.min === 'number' && isFinite(rawValidation.min)) {
                        validation.min = rawValidation.min;
                    }
                    if (typeof rawValidation.max === 'number' && isFinite(rawValidation.max)) {
                        validation.max = rawValidation.max;
                    }
                    const regex: unknown = typeof rawValidation.regex === 'string'
                        ? rawValidation.regex : rawValidation.pattern;
                    if (typeof regex === 'string') {
                        validation.regex = regex;
                    }
                    field.validation = validation;
                }
                return field;
            }
        ).filter((field: WorkflowCustomFieldDefinitionModel | null): field is WorkflowCustomFieldDefinitionModel => field !== null);
        return {
            id: step.customStepId,
            label: typeof snapshot.label === 'string' ? snapshot.label
                : (typeof snapshot.name === 'string' ? snapshot.name : step.label),
            fields: fields
        };
    }

    /**
     * Returns custom metadata with a JSON-safe schema snapshot attached.
     *
     * @param {Record<string, unknown>} customProps The existing custom metadata.
     * @param {WorkflowCustomStepDefinitionModel} definition The current definition.
     * @returns {Record<string, unknown>} The metadata with the schema snapshot.
     */
    public static attachDefinitionSnapshot(
        customProps: Record<string, unknown>,
        definition: WorkflowCustomStepDefinitionModel
    ): Record<string, unknown> {
        const result: Record<string, unknown> = Object.assign({}, customProps);
        result[`${DEFINITION_SNAPSHOT_KEY}`] = {
            id: definition.id,
            label: definition.label,
            fields: CustomStepResolver.getFields(definition).map(
                (field: WorkflowCustomFieldDefinitionModel): Record<string, unknown> => ({
                    key: field.key,
                    label: field.label,
                    type: field.type,
                    defaultValue: CustomStepResolver.clone(field.defaultValue),
                    required: field.required,
                    disabled: field.disabled,
                    placeholder: field.placeholder,
                    description: field.description,
                    options: Array.isArray(field.options) ? field.options.map(
                        (option: WorkflowCustomFieldOptionModel): Record<string, unknown> => ({
                            text: option.text,
                            value: option.value
                        })
                    ) : [],
                    validation: field.validation ? {
                        minLength: field.validation.minLength,
                        maxLength: field.validation.maxLength,
                        min: field.validation.min,
                        max: field.validation.max,
                        regex: field.validation.regex
                    } : undefined
                })
            )
        };
        return result;
    }

    /**
     * Returns the fields of a definition with reserved and duplicate keys removed.
     *
     * @param {WorkflowCustomStepDefinitionModel} definition The definition.
     * @returns {WorkflowCustomFieldDefinitionModel[]} The usable fields.
     */
    public static getFields(definition: WorkflowCustomStepDefinitionModel): WorkflowCustomFieldDefinitionModel[] {
        const seen: string[] = [];
        return (Array.isArray(definition.fields) ? definition.fields : []).filter(
            (field: WorkflowCustomFieldDefinitionModel): boolean => {
                if (!field || !field.key || RESERVED_KEYS.indexOf(field.key) !== -1 || seen.indexOf(field.key) !== -1) {
                    return false;
                }
                seen.push(field.key);
                return true;
            });
    }

    /**
     * Resolves the field values of a step: values already on the step win, then the
     * field's `defaultValue`. Only `undefined` counts as missing, so `0`, `false`, `''` and `[]` are kept.
     * Defaults are deep-copied; keys not defined by any field are preserved.
     *
     * @param {WorkflowCustomStepDefinitionModel} definition The definition.
     * @param {Record<string, unknown>} existing The values already on the step.
     * @returns {Record<string, unknown>} The resolved values.
     */
    public static resolveValues(
        definition: WorkflowCustomStepDefinitionModel,
        existing?: Record<string, unknown>
    ): Record<string, unknown> {
        const result: Record<string, unknown> = {};
        const source: Record<string, unknown> = existing || {};
        Object.keys(source).forEach((key: string): void => {
            result[`${key}`] = CustomStepResolver.clone(source[`${key}`]);
        });
        CustomStepResolver.getFields(definition).forEach((field: WorkflowCustomFieldDefinitionModel): void => {
            if (result[field.key] === undefined && field.defaultValue !== undefined && field.defaultValue !== null) {
                result[field.key] = CustomStepResolver.clone(field.defaultValue);
            }
        });
        return result;
    }

    /**
     * Deep-copies a JSON-safe value.
     *
     * @param {unknown} value The value.
     * @returns {unknown} The copy.
     */
    public static clone(value: unknown): unknown {
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
            && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
    }
}
