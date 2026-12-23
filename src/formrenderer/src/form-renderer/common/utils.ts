import { FormNode, ConditionRule } from '../form-renderer/types/form-schema';
import { Internationalization } from '@syncfusion/ej2-base';
import { DataManager, Query, UrlAdaptor, WebApiAdaptor, ODataV4Adaptor } from '@syncfusion/ej2-data';
import { ConditionalRuleEngine } from './conditional-rule-engine';
import { UI_TYPE_TO_SEMANTIC_TYPE } from './json-converter';
import { ExpressionEngine } from './expressions/expression-engine';

/**
 * @private
 */
export const VALIDATION_REGEX: { [key: string]: RegExp } = {
    EMAIL: /^(?!.*\.\.)[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/,
    // eslint-disable-next-line security/detect-unsafe-regex
    URL: /^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/[^\s]*)?$/,
    DATE_ISO: /^([0-9]{4})-(0[1-9]|1[0-2])-(0[1-9]|[1-2][0-9]|3[0-1])$/,
    DIGITS: /^[0-9]*$/,
    PHONE: /^[+]?[0-9]{9,13}$/,
    CREDIT_CARD: /^\d{13,16}$/
};

/**
 * Form field value type (aligned with FormValidator)
 *
 * @private
 */
export type FormValueType = string | number | boolean | Date | bigint | symbol | File
| FileList | string[] | number[] | any | null | undefined;

/**
 * @private
 */
export interface AvailableField {
    name: string;
    type: string;
    format?: string;
}

/**
 * Maps button style to Syncfusion CSS classes
 *
 * @param {string} [style] - Button style ('primary' | 'flat' | 'information' | 'error' | 'success' | 'warning')
 * @returns {string} Space-separated CSS class string
 * @private
 */
export const mapButtonStyleToClass: any = (style?: string): string => {
    const styleMap: Record<string, string> = {
        'primary': 'e-primary',
        'flat': 'e-flat',
        'information': 'e-info',
        'error': 'e-danger',
        'success': 'e-success',
        'warning': 'e-warning'
    };
    return styleMap[String(style || 'primary').toLowerCase()] || 'e-primary';
};

/**
 * Resolves button type to valid HTML button type
 *
 * @param {'submit' | 'reset' | 'button'} [type] - Button type
 * @returns {'submit' | 'reset' | 'button'} Resolved button type
 * @private
 */
export const resolveButtonType: any = (type?: 'submit' | 'reset' | 'button'): 'submit' | 'reset' | 'button' =>  {
    return (type === 'submit' || type === 'reset') ? type : 'button';
};

/**
 * Maps button position to CSS justifyContent value
 *
 * @param {string} [position] - Button position ('Left' | 'Right' | 'Center')
 * @returns {string} CSS justifyContent value
 * @private
 */
export const mapPositionToJustifyContent: any = (position?: string): string => {
    const positionMap: Record<string, string> = {
        'Left': 'flex-start',
        'Right': 'flex-end',
        'Center': 'center'
    };
    return positionMap[position || 'Left'] || 'flex-start';
};

/**
 * Splits widths into a 100% total, distributing unknown (null) values evenly.
 *
 * @param {Array<number | null>} input - Width values, where null indicates unknown
 * @returns {number[]} Array of widths summing to 100
 * @private
 */
export function splitWidths(input: Array<number | null>): number[] {
    const result: Array<number> = input.map((v: number | null) => (v === null ? NaN : Number(v)));
    const sumKnown: number = result.reduce((s: number, v: number) => s + (isNaN(v) ? 0 : v), 0);
    // If knowns already >= 100, unknowns become 0
    const remainingInt: number = Math.max(0, Math.round(100 - sumKnown));
    const unknownIndexes: number[] = result.map((v: number, i: number) => (isNaN(v) ? i : -1))
        .filter((i: number) => i >= 0);
    const k: number = unknownIndexes.length;
    if (k === 0) {
        // nothing to split; just clamp/round knowns so they sum to 100 if you prefer, but return as-is
        return result.map((v: number) => Math.round(v));
    }

    // Distribute integer percentage points to avoid fractional rounding problems
    const base: number = Math.floor(remainingInt / k);
    let remainder: number = remainingInt - base * k;

    // Fill unknowns with base + 1 for first `remainder` items
    unknownIndexes.forEach((idx: number) => {
        const add: number = remainder > 0 ? base + 1 : base;
        result[idx as number] = add;
        remainder = Math.max(0, remainder - 1);
    });

    // Convert any NaN (shouldn't remain) to 0 and round knowns
    return result.map((v: number) => (isNaN(v) ? 0 : Math.round(v)));
}

/**
 * Extracts all descendant IDs from a form node.
 *
 * @param {FormNode} component - The form node
 * @returns {string[]} Array of descendant IDs
 * @private
 */
export function extractAllDescendantIds(component: FormNode): string[] {
    const childIds: string[] = [];

    // eslint-disable-next-line jsdoc/require-jsdoc
    function traverse(comps: FormNode[]): void {
        for (const comp of comps) {
            childIds.push(comp.id);

            // Recursively traverse nested structures
            if (comp.children && Array.isArray(comp.children)) {
                traverse(comp.children);
            }

            // Handle table cells
            if (comp.tableCells && Array.isArray(comp.tableCells)) {
                comp.tableCells.forEach((row: FormNode[][]) => {
                    if (Array.isArray(row)) {
                        row.forEach((cell: FormNode[]) => {
                            if (Array.isArray(cell)) {
                                traverse(cell);
                            }
                        });
                    }
                });
            }

            // Handle tab items
            if (comp.tabItems && Array.isArray(comp.tabItems)) {
                comp.tabItems.forEach((tabItem: any) => {
                    if (tabItem.content && Array.isArray(tabItem.content)) {
                        traverse(tabItem.content);
                    }
                });
            }
        }
    }

    // Start with direct children
    if (component.children && Array.isArray(component.children)) {
        traverse(component.children);
    }

    // Handle table cells
    if (component.tableCells && Array.isArray(component.tableCells)) {
        component.tableCells.forEach((row: FormNode[][]) => {
            if (Array.isArray(row)) {
                row.forEach((cell: FormNode[]) => {
                    if (Array.isArray(cell)) {
                        traverse(cell);
                    }
                });
            }
        });
    }

    // Handle tab items
    if (component.tabItems && Array.isArray(component.tabItems)) {
        component.tabItems.forEach((tabItem: any) => {
            if (tabItem.content && Array.isArray(tabItem.content)) {
                traverse(tabItem.content);
            }
        });
    }

    return childIds;
}

/**
 * Formats date values for a form component based on its type.
 *
 * @param {FormNode} component - The form node
 * @param {any} value - The date value to format
 * @returns {any} Formatted date value
 * @private
 */
export function formatDateValues(component: FormNode, value: any): any {
    const intl: Internationalization = new Internationalization();
    // eslint-disable-next-line @typescript-eslint/tslint/config
    let dFormatter = intl.getDateFormat({
        format: 'MM/dd/yyyy',
        type: 'date'
    });
    if (component.type === 'date') {
        value = dFormatter(new Date(value));
    }
    if (component.type === 'time') {
        dFormatter = intl.getDateFormat({
            format: 'hh:mm a',
            type: 'time'
        });
        value = dFormatter(new Date(value));
    }
    if (component.type === 'dateTime') {
        dFormatter = intl.getDateFormat({
            format: 'MM/dd/yyyy hh:mm a',
            type: 'dateTime'
        });
        value = dFormatter(new Date(value));
    }
    if (component.type === 'dateRange' && Array.isArray(value)) {
        value = value.map((date: string | number | Date) =>
            date ? dFormatter(new Date(date)) : null
        );
    }
    return value;
}

/**
 * Finds a component in the form schema by ID or name.
 *
 * @param {string} [id] - The component ID or name to find
 * @param {any} [formSchema] - The form schema
 * @returns {any | null} The found component, or null
 * @private
 */
export const getComponentFromSchema: any = (id?: string, formSchema?: any): any | null => {
    if (!id || !formSchema) {
        return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const findInComponents: any = (components: FormNode[]): FormNode | null => {
        for (const comp of components) {
            if (comp.id === id || comp.name === id) {
                return comp;
            }

            if (comp.children) {
                const found: FormNode | null = findInComponents(comp.children);
                if (found) {
                    return found;
                }
            }

            if (comp.tableCells) {
                for (const row of comp.tableCells) {
                    for (const cell of row) {
                        const found: FormNode | null = findInComponents(cell);
                        if (found) {
                            return found;
                        }
                    }
                }
            }
            if (comp.tabItems) {
                for (const tab of comp.tabItems) {
                    if (tab.content) {
                        const found: FormNode | null = findInComponents(tab.content);
                        if (found) {
                            return found;
                        }
                    }
                }
            }
        }
        return null;
    };
    return findInComponents(formSchema.components || []);
};

/**
 * Helper function to get the appropriate adaptor instance
 *
 * @param {string} [adaptorType] - Type of adaptor ('WebApiAdaptor' | 'UrlAdaptor' | 'ODataV4Adaptor')
 * @returns {any} Adaptor instance
 * @private
 */
export const getAdaptorInstance: any = (adaptorType?: string): any => {
    switch (adaptorType) {
    case 'WebApiAdaptor':
        return new WebApiAdaptor();
    case 'ODataV4Adaptor':
        return new ODataV4Adaptor();
    case 'UrlAdaptor':
    default:
        return new UrlAdaptor();
    }
};

/**
 * Extracts data from a nested path using dot notation and array indices
 *
 * @param {any} data - The data object or array
 * @param {string} [path] - Path to the data (e.g., 'results.items', '[0].data', 'response[0].values')
 * @returns {any} Extracted data or empty array
 * @private
 */
export const extractDataFromPath: any = (data: any, path?: string): any => {
    if (!path || data === null || data === undefined) {
        return data;
    }

    // Split by dots but preserve array indices
    // eslint-disable-next-line no-useless-escape
    const parts: string[] = path.split(/\.(?![^\[]*\])/); // Split by dots not inside brackets
    let current: any = data;

    for (const part of parts) {
        if (current === null || current === undefined) {
            return null;
        }

        // Handle array index notation like [0] or results[0]
        const arrayMatch: RegExpMatchArray | null = part.match(/^(\w*)\[(\d+)\]$/);
        if (arrayMatch) {
            const propName: string = arrayMatch[1];
            const index: number = parseInt(arrayMatch[2], 10);

            // If propName is empty, current should be an array
            if (!propName) {
                current = current[index as number];
            } else {
                current = current[propName as string] && current[propName as string][index as number];
            }
        } else {
            // Regular property access
            current = current[part as string];
        }
    }

    return current;
};

/**
 * Build name-indexed context from ID-indexed formValues
 * Simple traversal to map field names to their values
 *
 * @param {Record<string, any>} formValues - Form values keyed by ID
 * @param {FormNode[]} components - The form components
 * @returns {Record<string, any>} Name-indexed context
 * @private
 */
const buildNameContext: any =
    (formValues: Record<string, any>, components: FormNode[]): Record<string, any> => {
        const context: Record<string, any> = {};
        const traverse: (comps: FormNode[]) => void = (comps: FormNode[]): void => {
            comps.forEach((comp: FormNode) => {
                // Map name -> value from formValues (keyed by ID)
                if (comp.name && comp.id in formValues) {
                    context[comp.name] = formValues[comp.id];
                }
                if (comp.children) {
                    traverse(comp.children);
                }
                if (comp.tabItems) {
                    comp.tabItems.forEach((t: any) => {
                        if (t.content) {
                            traverse(t.content);
                        }
                    });
                }
                if (comp.tableCells) {
                    comp.tableCells.forEach((row: FormNode[][]) => {
                        row.forEach((cell: FormNode[]) => {
                            traverse(cell);
                        });
                    });
                }
            });
        };
        traverse(components);
        return context;
    };

/**
 * @private
 */
const sharedFieldBindingEngine: ExpressionEngine = new ExpressionEngine();

/**
 * Resolves a value containing field binding references.
 *
 * @param {any} value - The value to resolve (may contain `{fieldName}` placeholders)
 * @param {Record<string, any>} formValues - Current form field values keyed by ID
 * @param {FormNode[]} [components] - Optional components for name-to-value mapping
 * @returns {any} The resolved value
 * @private
 */
export const resolveFieldBinding: any = (
    value: any,
    formValues: Record<string, any>,
    components?: FormNode[]
): any => {
    if (typeof value !== 'string' || !/{[^}]+}/.test(value)) {
        return value; // No field references
    }

    // Build context: map field names to values from ID-keyed formValues
    const context: Record<string, any> = components
        ? buildNameContext(formValues, components)
        : formValues;

    try {
        const result: any = sharedFieldBindingEngine.evaluate(value, context);
        return result !== null && result !== undefined ? String(result) : '';
    } catch (err) {
        return value; // Return original on error
    }
};

/**
 * Resolves options for select-type fields, handling lookup/url/raw/array forms.
 * (useFetchOptions is NOT located here — see ./option-fetcher.ts)
 * (useFetchLookupOptions is NOT located here — see ./option-fetcher.ts)
 *
 * @param {any} options - The options configuration
 * @param {string[]} fetchedOptions - Pre-fetched options (for url type)
 * @param {any[]} [fetchedLookupDataSource] - Pre-fetched lookup records
 * @returns {any[]} Resolved options array
 * @private
 */
export const resolveOptions: any =
    (options: any, fetchedOptions: string[], fetchedLookupDataSource?: any[]): any[] => {
    // If lookup type with fetched data, return fetched lookup records
        if (options && typeof options === 'object' && !Array.isArray(options) &&
            (options as any).type === 'lookup' && fetchedLookupDataSource) {
            return fetchedLookupDataSource && fetchedLookupDataSource.length > 0 ? fetchedLookupDataSource : [];
        }

        // If URL type with fetched data, return fetched options
        if (options && typeof options === 'object' && !Array.isArray(options) && (options as any).type === 'url') {
            return fetchedOptions.length > 0 ? fetchedOptions : [];
        }

        // If already an array, return as-is
        if (Array.isArray(options)) {
            return options;
        }

        // If it's raw data type
        if (options && typeof options === 'object' && !Array.isArray(options) && (options as any).type === 'raw') {
            return Array.isArray((options as any).data) ? (options as any).data : [];
        }

        return [];
    };

/**
 * Collects available field names from a list of form components.
 *
 * @param {FormNode[]} components - The form components
 * @returns {AvailableField[]} Array of available fields
 * @private
 */
export const collectAvailableFieldNames: any = (components: FormNode[]): AvailableField[] => {
    const fieldNames: AvailableField[] = [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traverse: any = (comps: FormNode[]): void => {
        comps.forEach((comp: FormNode) => {
            // Only add fields that have a name and aren't layout components
            if (comp.name && ['panel', 'table', 'tabs', 'card', 'page', 'message', 'button', 'splitButton', 'staticHtml']
                .indexOf(comp.type) === -1) {
                // Get semantic type mapping for this component
                const semanticType: { type: string; format?: string } | null | undefined = UI_TYPE_TO_SEMANTIC_TYPE[comp.type];
                if (semanticType) {
                    fieldNames.push({
                        name: comp.name,
                        type: semanticType.type,
                        ...(semanticType.format && { format: semanticType.format })
                    });
                }
            }

            // Traverse nested components
            if (comp.children) {
                traverse(comp.children);
            }
            if (comp.tabItems) {
                comp.tabItems.forEach((tab: { content?: FormNode[] }) => {
                    if (tab.content) {
                        traverse(tab.content);
                    }
                });
            }
            if (comp.tableCells) {
                comp.tableCells.forEach((row: FormNode[][]) => {
                    row.forEach((cell: FormNode[]) => {
                        traverse(cell);
                    });
                });
            }
        });
    };

    traverse(components);
    return fieldNames;
};

/**
 * Resolve conditional data for a DataGrid component
 * Evaluates all conditionalData rules and applies the first matching one
 * Returns both dataSource and custom columns if defined
 *
 * @param {ConditionRule | undefined} conditions - Component conditions including conditional data rules
 * @param {Record<string, any>} formValues - Current form field values
 * @returns {Object} Object with dataSource and columns, or undefined
 * @private
 */
export const resolveConditionalData: any = (
    conditions: ConditionRule | undefined,
    formValues: Record<string, any>
): { dataSource?: any[]; columns?: any[] } | undefined => {
    if (!conditions || !conditions.conditionalData || !Array.isArray(conditions.conditionalData)) {
        return undefined;
    }

    // Evaluate each conditional data rule in order
    for (const rule of conditions.conditionalData) {
        if (ConditionalRuleEngine.evaluateCondition(rule.condition, formValues)) {
            // Condition is met - resolve and return both data source and columns
            return {
                dataSource: rule.dataSource as any[],
                columns: (rule as any).columns && (rule as any).columns.length > 0 ? rule.columns : undefined
            };
        }
    }

    return undefined;
};

/**
 * Reads the current builder mode from the URL `mode` query parameter.
 *
 * @returns {'Simple' | 'Developer' | undefined} The current mode, or undefined if not present or invalid
 * @private
 */
export const getCurrentMode: any = (): 'Simple' | 'Developer' | undefined => {
    if (typeof window === 'undefined') {
        return undefined;
    }
    const urlMode: string | null = new URLSearchParams(window.location.search).get('mode');
    if (urlMode === 'developer') {
        return 'Developer';
    }
    if (urlMode === 'simple') {
        return 'Simple';
    }
    return undefined;
};

/**
 * Navigates to a URL while preserving the current `mode` query parameter.
 * - If `mode` is already in target, it is kept as-is.
 * - If `mode` is present in the current URL, it is appended to the target.
 *
 * @param {string} target - Target path (may include existing query params), e.g. '/?sample=builder&formId=123'
 * @returns {void}
 * @private
 */
export const navigateTo: (target: string) => void = (target: string): void => {
    if (typeof window === 'undefined') {
        return;
    }
    try {
        const url: URL = new URL('/demo' + target, window.location.origin);
        window.location.href = url.toString();
    } catch {
        window.location.href = '/demo' + target;
    }
};

/**
 * Sanitizes a raw ID, falling back to a generated value for invalid inputs.
 *
 * @param {unknown} rawId - The raw ID to sanitize
 * @param {string} [fallback] - Optional fallback string if rawId is invalid
 * @returns {string} A sanitized ID
 * @private
 */
export function sanitizeId(rawId: unknown, fallback?: string): string {
    const MAX_ID_LEN: number = 100;
    const safeFallback: string = typeof fallback === 'string' && fallback
        ? fallback
        : `field_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    if (rawId === null || rawId === undefined) {
        return safeFallback;
    }
    let id: string = String(rawId).trim();
    // Reject obvious prototype/constructor keys outright
    if (!id || id === '__proto__' || id === 'prototype' || id === 'constructor') {
        return safeFallback;
    }
    // Replace any character that is not alnum, dash, or underscore with underscore.
    id = id.replace(/[^A-Za-z0-9_-]/g, '_');
    // Ensure it starts with a letter or underscore (prepend if necessary).
    if (!/^[A-Za-z_]/.test(id)) {
        id = `f_${id}`;
    }
    // Truncate to a reasonable max length
    if (id.length > MAX_ID_LEN) {
        id = id.slice(0, MAX_ID_LEN);
    }
    // Final guard: avoid reserved names
    if (id === '__proto__' || id === 'prototype' || id === 'constructor') {
        return safeFallback;
    }
    return id;
}

// Exported EJ2 data symbols re-exported for downstream consumers (form-renderer option fetcher).
// `DataManager` / `Query` are used by OptionFetcher (see ./option-fetcher.ts).
export { DataManager, Query };
