import { generateId, generateName, FormNode, FormSchema } from '@syncfusion/ej2-form-renderer';
import { FieldLocation } from './schema-mutations';

/* eslint-disable @typescript-eslint/no-explicit-any */

const GRID_UNITS: number = 12;
const RESIZE_TABLE_CLASS: string = 'e-form-builder-resize-table';

interface ResizeField {
    component: FormNode;
    units: number;
}

interface CollectionResult {
    components: FormNode[];
    table: FormNode | null;
    changed: boolean;
    location: FieldLocation | null;
    index: number;
    previousNodes: FormNode[];
    nextNodes: FormNode[];
}

interface ResizeLayout {
    prefix: FormNode[];
    table: FormNode;
    overflow: FormNode[];
}

/** @private */
export interface FieldResizeResult {
    schema: FormSchema;
    table: FormNode;
    location: FieldLocation;
    index: number;
    previousNodes: FormNode[];
    nextNodes: FormNode[];
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/** @private */
export function calculateResizeUnits(
    startClientX: number,
    endClientX: number,
    startWidth: number,
    containerWidth: number,
    enableRtl: boolean
): number | null {
    if (startWidth <= 0 || containerWidth <= 0) {
        return null;
    }
    const delta: number = enableRtl
        ? startClientX - endClientX
        : endClientX - startClientX;
    const startUnits: number = Math.round((startWidth / containerWidth) * GRID_UNITS);
    const calculatedUnits: number = Math.round(((startWidth + delta) / containerWidth) * GRID_UNITS);
    const units: number = Math.max(1, Math.min(GRID_UNITS, calculatedUnits));
    return units === startUnits ? null : units;
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/** @private */
export function resizeFieldInSchema(
    schema: FormSchema,
    fieldId: string,
    firstUnits: number
): FieldResizeResult | null {
    const components: FormNode[] = schema.components || [];
    const result: CollectionResult = replaceInCollection(components, fieldId, firstUnits, { kind: 'root' });
    if (result.changed && result.table && result.location) {
        return {
            schema: { ...schema, components: result.components },
            table: result.table,
            location: result.location,
            index: result.index,
            previousNodes: result.previousNodes,
            nextNodes: result.nextNodes
        };
    }
    return null;
}

// eslint-disable-next-line jsdoc/require-jsdoc
function replaceInCollection(
    components: FormNode[],
    fieldId: string,
    firstUnits: number,
    location: FieldLocation
): CollectionResult {
    const directIndex: number = components.findIndex((component: FormNode) => component.id === fieldId);
    if (directIndex >= 0) {
        const fields: ResizeField[] = [{ component: components[directIndex as number], units: firstUnits }];
        let endIndex: number = directIndex + 1;
        while (endIndex < components.length) {
            const component: FormNode = components[endIndex as number];
            if (isSubmitButton(component) || (component.type === 'table' && !isResizeTable(component))) {
                break;
            }
            if (isResizeTable(component)) {
                fields.push(...getResizeTableFields(component));
            } else {
                fields.push({ component: component, units: GRID_UNITS });
            }
            endIndex++;
        }
        const target: ResizeField = {
            component: fields[0].component,
            units: Math.max(1, Math.min(GRID_UNITS, firstUnits))
        };
        const table: FormNode = createResizeTable([target], GRID_UNITS - target.units);
        return {
            components: components.slice(0, directIndex)
                .concat([table], components.slice(directIndex + 1)),
            table: table,
            changed: true,
            location: location,
            index: directIndex,
            previousNodes: [components[directIndex as number]],
            nextNodes: [table]
        };
    }

    for (let index: number = 0; index < components.length; index++) {
        const component: FormNode = components[index as number];
        if (!isResizeTable(component)) {
            continue;
        }
        const fields: ResizeField[] = getResizeTableFields(component);
        const targetIndex: number = fields.findIndex((field: ResizeField) => field.component.id === fieldId);
        if (targetIndex >= 0) {
            const layout: ResizeLayout = createResizeLayout(fields, targetIndex, firstUnits);
            return {
                components: components.slice(0, index)
                    .concat(layout.prefix, [layout.table], layout.overflow, components.slice(index + 1)),
                table: layout.table,
                changed: true,
                location: location,
                index: index,
                previousNodes: [component],
                nextNodes: layout.prefix.concat([layout.table], layout.overflow)
            };
        }
    }

    for (let index: number = 0; index < components.length; index++) {
        const component: FormNode = components[index as number];
        if (component.type === 'table') {
            if (!isResizeTable(component) && component.tableCells) {
                const tableCells: FormNode[][][] = component.tableCells.map((row: FormNode[][]) => row.slice());
                for (let row: number = 0; row < component.tableCells.length; row++) {
                    for (let col: number = 0; col < component.tableCells[row as number].length; col++) {
                        const nested: CollectionResult = replaceInCollection(
                            component.tableCells[row as number][col as number],
                            fieldId,
                            firstUnits,
                            { kind: 'cell', parentId: component.id, row: row, col: col }
                        );
                        if (nested.changed) {
                            tableCells[row as number][col as number] = nested.components;
                            const updated: FormNode[] = components.slice();
                            updated[index as number] = { ...component, tableCells: tableCells };
                            return {
                                components: updated,
                                table: nested.table,
                                changed: true,
                                location: nested.location,
                                index: nested.index,
                                previousNodes: nested.previousNodes,
                                nextNodes: nested.nextNodes
                            };
                        }
                    }
                }
            }
            continue;
        }
        if (component.children) {
            const nested: CollectionResult = replaceInCollection(
                component.children,
                fieldId,
                firstUnits,
                { kind: 'children', parentId: component.id }
            );
            if (nested.changed) {
                const updated: FormNode[] = components.slice();
                updated[index as number] = { ...component, children: nested.components };
                return {
                    components: updated,
                    table: nested.table,
                    changed: true,
                    location: nested.location,
                    index: nested.index,
                    previousNodes: nested.previousNodes,
                    nextNodes: nested.nextNodes
                };
            }
        }
        if (component.tabItems) {
            for (let tabIndex: number = 0; tabIndex < component.tabItems.length; tabIndex++) {
                const tab: any = component.tabItems[tabIndex as number];
                const nested: CollectionResult = replaceInCollection(
                    (tab && tab.content) || [],
                    fieldId,
                    firstUnits,
                    { kind: 'tab', parentId: component.id, tabIndex: tabIndex }
                );
                if (nested.changed) {
                    const tabItems: any[] = component.tabItems.slice();
                    tabItems[tabIndex as number] = { ...tab, content: nested.components };
                    const updated: FormNode[] = components.slice();
                    updated[index as number] = { ...component, tabItems: tabItems };
                    return {
                        components: updated,
                        table: nested.table,
                        changed: true,
                        location: nested.location,
                        index: nested.index,
                        previousNodes: nested.previousNodes,
                        nextNodes: nested.nextNodes
                    };
                }
            }
        }
    }
    return {
        components: components,
        table: null,
        changed: false,
        location: null,
        index: -1,
        previousNodes: [],
        nextNodes: []
    };
}

// eslint-disable-next-line jsdoc/require-jsdoc
function createResizeLayout(fields: ResizeField[], targetIndex: number, targetUnits: number): ResizeLayout {
    let prefix: ResizeField[] = fields.slice(0, targetIndex);
    let prefixUnits: number = prefix.reduce(
        (total: number, field: ResizeField) => total + Math.max(1, Math.min(GRID_UNITS, field.units)),
        0
    );
    const target: ResizeField = {
        component: fields[targetIndex as number].component,
        units: Math.max(1, Math.min(GRID_UNITS, targetUnits))
    };
    const prefixOutside: FormNode[] = [];
    if (prefixUnits + target.units > GRID_UNITS) {
        prefix.forEach((field: ResizeField) => prefixOutside.push(field.component));
        prefix = [];
        prefixUnits = 0;
    }

    const row: ResizeField[] = prefix.map((field: ResizeField) => ({
        component: field.component,
        units: Math.max(1, Math.min(GRID_UNITS, field.units))
    }));
    row.push(target);
    const usedUnits: number = prefixUnits + target.units;
    const remainingFields: ResizeField[] = fields.slice(targetIndex + 1);
    const submitIndex: number = remainingFields.findIndex((field: ResizeField) => isSubmitButton(field.component));
    const rowCandidates: ResizeField[] = submitIndex >= 0
        ? remainingFields.slice(0, submitIndex)
        : remainingFields;
    const capacity: number = Math.floor(GRID_UNITS - usedUnits + 0.0001);
    const fitCount: number = Math.min(rowCandidates.length, capacity);
    let emptyUnits: number = 0;
    if (fitCount > 0) {
        const siblingUnits: number = (GRID_UNITS - usedUnits) / fitCount;
        for (let index: number = 0; index < fitCount; index++) {
            row.push({ component: rowCandidates[index as number].component, units: siblingUnits });
        }
    } else {
        emptyUnits = GRID_UNITS - usedUnits;
        if (emptyUnits <= 0) {
            emptyUnits = 0;
        } else if (rowCandidates.length > 0) {
            row[(row.length - 1) as number].units += emptyUnits;
            emptyUnits = 0;
        }
    }

    return {
        prefix: prefixOutside,
        table: createResizeTable(row, emptyUnits),
        overflow: remainingFields.slice(fitCount).map((field: ResizeField) => field.component)
    };
}

// eslint-disable-next-line jsdoc/require-jsdoc
function createResizeTable(fields: ResizeField[], emptyUnits: number): FormNode {
    const widths: number[] = fields.map((field: ResizeField) => (field.units / GRID_UNITS) * 100);
    const row: FormNode[][] = fields.map((field: ResizeField) => [field.component]);
    if (emptyUnits > 0) {
        widths.push((emptyUnits / GRID_UNITS) * 100);
        row.push([]);
    }
    const tableCells: FormNode[][][] = [row];
    return {
        id: generateId('table'),
        type: 'table',
        name: generateName('table'),
        label: 'Table',
        rows: 1,
        columns: row.length,
        hideBorders: true,
        cssClass: RESIZE_TABLE_CLASS,
        columnWidths: { widths: widths },
        tableCells: tableCells
    } as FormNode;
}

// eslint-disable-next-line jsdoc/require-jsdoc
function isSubmitButton(component: FormNode | undefined): boolean {
    return !!component && component.type === 'button' && component.buttonType === 'submit';
}

// eslint-disable-next-line jsdoc/require-jsdoc
function isResizeTable(component: FormNode): boolean {
    return component.type === 'table'
        && (component.cssClass || '').split(/\s+/).indexOf(RESIZE_TABLE_CLASS) >= 0;
}

// eslint-disable-next-line jsdoc/require-jsdoc
function getResizeTableFields(table: FormNode): ResizeField[] {
    const columnWidths: number[] = ((table as any).columnWidths && (table as any).columnWidths.widths) || [];
    const fields: ResizeField[] = [];
    (table.tableCells || []).forEach((row: FormNode[][]) => {
        row.forEach((cell: FormNode[], column: number) => {
            if (cell.length === 0) {
                return;
            }
            const width: number = typeof columnWidths[column as number] === 'number'
                ? (columnWidths[column as number] / 100) * GRID_UNITS
                : GRID_UNITS / Math.max(1, table.columns || row.length);
            const fieldUnits: number = width / cell.length;
            cell.forEach((component: FormNode) => fields.push({ component: component, units: fieldUnits }));
        });
    });
    return fields;
}
