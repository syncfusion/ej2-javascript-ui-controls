/* eslint-disable @typescript-eslint/no-explicit-any */

import {
    splitSchema,
    mergeSchema,
    mergeWithIDRemapping,
    convertComponentsToDataSchema,
    UniversalJsonParser,
    UISchema, FormSchema, UIField,
    ParseResult,
    DataSchema,
    UnifiedSchema
} from '@syncfusion/ej2-form-renderer';

/** @private */
export interface ValidationResult {
    valid: boolean;
    errors?: string[];
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/**
 * @private
 */
export const validateSplitSchemas: any = (
    dataSchemaInput: string
): ValidationResult => {
    const errors: string[] = [];

    const trimmedDataInput: string = dataSchemaInput.trim();

    if (!trimmedDataInput) {
        return {
            valid: false,
            errors: ['Please provide a schema']
        };
    }

    try {
        const testParse: any = JSON.parse(trimmedDataInput);

        if (testParse === null || typeof testParse !== 'object') {
            errors.push('Invalid schema: expected a JSON object');
            return { valid: false, errors: errors };
        }

        // Check if it's unified schema (has properties and layout)
        const isUnifiedSchema: boolean =
            testParse.properties &&
            Array.isArray(testParse.layout);

        if (isUnifiedSchema) {
            // Validate unified schema structure
            if (typeof testParse.properties !== 'object') {
                errors.push('Invalid schema: "properties" must be an object');
                return { valid: false, errors: errors };
            }
            return { valid: true, errors: [] };
        }

        // Legacy format validation
        const parser: UniversalJsonParser = new UniversalJsonParser();
        const parseResult: any = parser.parse(trimmedDataInput);

        if (!parseResult.success) {
            errors.push(
                'Failed to parse schema: ' +
                parseResult.errors.join(', ')
            );
            return { valid: false, errors: errors };
        }

        return { valid: true, errors: [] };
    } catch (e) {
        const message: string = e && (e as Error).message ? (e as Error).message : String(e);
        errors.push('Invalid JSON: ' + message);
        return { valid: false, errors: errors };
    }
};

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/** @private */
export const importSplitSchemas: any = (
    dataSchemaInput: string,
    currentFormSchema: FormSchema,
    isJsonViewer: boolean = false
): FormSchema => {
    const trimmedDataInput: string = dataSchemaInput.trim();

    if (!trimmedDataInput) {
        throw new Error('Please provide a schema');
    }

    let mergedSchema: any;

    const testParse: any = JSON.parse(trimmedDataInput);

    const isUnifiedSchema: boolean =
        testParse.properties &&
        Array.isArray(testParse.layout);

    if (isUnifiedSchema) {
        // Unified schema path
        mergedSchema = mergeSchema(testParse);
    } else {
        // Legacy schema path
        const parser: UniversalJsonParser = new UniversalJsonParser();
        const parseResult: ParseResult = parser.parse(trimmedDataInput);

        if (!parseResult.success || !parseResult.schema) {
            throw new Error(
                'Failed to parse schema: ' +
                parseResult.errors.join(', ')
            );
        }

        if (isJsonViewer) {
            return parseResult.schema;
        }

        const dataSchema: DataSchema = convertComponentsToDataSchema(
            parseResult.schema.components
        );

        const currentUnified: UnifiedSchema = splitSchema(currentFormSchema as any);

        const currentUISchema: UISchema = {
            properties: currentUnified.properties as Record<string, UIField>,
            layout: currentUnified.layout
        };

        mergedSchema = mergeWithIDRemapping(
            dataSchema,
            currentUISchema
        );
    }

    return mergedSchema;
};
