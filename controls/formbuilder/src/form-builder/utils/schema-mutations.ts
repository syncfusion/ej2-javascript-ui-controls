import { FormNode, FormSchema } from '@syncfusion/ej2-form-renderer';
import { defaultFormSchema, isDefaultFormSchema } from '../context/default-form-schema';

/* eslint-disable @typescript-eslint/no-explicit-any */

const RESIZE_TABLE_CLASS: string = 'e-form-builder-resize-table';

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
function clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value));
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
function insertWithDropPosition(
    list: FormNode[],
    component: FormNode,
    dropTargetIndex?: number | null,
    dropPosition?: 'before' | 'after' | null
): FormNode[] {
    if (list.length === 0) {
        return [component];
    }
    if (
        typeof dropTargetIndex !== 'number' ||
        dropTargetIndex === null ||
        dropTargetIndex < 0 ||
        dropTargetIndex >= list.length
    ) {
        // No valid position — append at the tail.
        const tail: FormNode[] = list.slice();
        tail.push(component);
        return tail;
    }
    const idx: number = (dropPosition === 'after')
        ? dropTargetIndex + 1
        : dropTargetIndex;
    const out: FormNode[] = list.slice();
    out.splice(idx, 0, component);
    return out;
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
function appendOrInsertBeforeSubmit(
    components: FormNode[],
    component: FormNode
): FormNode[] {
    const out: FormNode[] = components.slice();
    if (out.length === 0) {
        out.push(component);
        return out;
    }
    const last: FormNode = out[out.length - 1];
    const isLastSubmit: boolean = !!last
        && last.type === 'button'
        && last.buttonType === 'submit';
    if (isLastSubmit) {
        out.splice(out.length - 1, 0, component);
    } else {
        out.push(component);
    }
    return out;
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function insertAtRoot(
    schema: FormSchema,
    component: FormNode,
    dropTargetIndex?: number | null,
    dropPosition?: 'before' | 'after' | null
): FormSchema {
    const components: FormNode[] = (schema && schema.components)
        ? schema.components.slice()
        : [];
    if (
        typeof dropTargetIndex === 'number' &&
        dropTargetIndex >= 0 &&
        dropTargetIndex < components.length
    ) {
        const idx: number = (dropPosition === 'after')
            ? dropTargetIndex + 1
            : dropTargetIndex;
        const out: FormNode[] = components.slice();
        out.splice(idx, 0, component);
        return { ...schema, components: out };
    }
    return {
        ...schema,
        components: appendOrInsertBeforeSubmit(components, component)
    };
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function insertAtNested(
    schema: FormSchema,
    parentId: string,
    parentPath: string | undefined,
    cellInfo: { row: number; col: number; tabIndex?: number } | undefined,
    component: FormNode,
    dropTargetIndex?: number | null,
    dropPosition?: 'before' | 'after' | null
): FormSchema {
    if (!schema || !parentId) {
        return schema;
    }
    return {
        ...schema,
        components: schema.components.map((c: FormNode) =>
            recurseInsert(c, parentPath, parentId, cellInfo, component, dropTargetIndex, dropPosition)
        )
    };
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
function recurseInsert(
    node: FormNode,
    path: string | undefined,
    parentId: string,
    cellInfo: { row: number; col: number; tabIndex?: number } | undefined,
    component: FormNode,
    dropTargetIndex?: number | null,
    dropPosition?: 'before' | 'after' | null
): FormNode {
    // If node matches the path hint, attempt structural insertion first.
    if (path && node.id === path) {
        const inserted: FormNode = insertIntoNode(node, parentId, cellInfo, component, dropTargetIndex, dropPosition);
        if (inserted !== node) {
            return inserted;
        }
        // otherwise parentId is deeper; fall through and keep recursing into structures.
    }
    // Match by parentId directly anywhere in the tree.
    if (node.id === parentId) {
        return insertIntoNode(node, parentId, cellInfo, component, dropTargetIndex, dropPosition);
    }
    if (node.children && node.children.length) {
        let mutated: boolean = false;
        const newChildren: FormNode[] = node.children.map((c: any) => {
            const updated: FormNode = recurseInsert(
                c, path, parentId, cellInfo, component, dropTargetIndex, dropPosition
            );
            if (updated !== c) { mutated = true; }
            return updated;
        });
        if (mutated) {
            return { ...node, children: newChildren };
        }
    }
    if (node.tabItems && node.tabItems.length) {
        let mutated: boolean = false;
        const newTabItems: any[] = node.tabItems.map((t: any) => {
            if (!t.content) { return t; }
            let tabMutated: boolean = false;
            const newContent: FormNode[] = t.content.map((c: any) => {
                const updated: FormNode = recurseInsert(
                    c, path, parentId, cellInfo, component, dropTargetIndex, dropPosition
                );
                if (updated !== c) { tabMutated = true; }
                return updated;
            });
            if (tabMutated) { mutated = true; }
            return tabMutated ? { ...t, content: newContent } : t;
        });
        if (mutated) {
            return { ...node, tabItems: newTabItems };
        }
    }
    if (node.tableCells && node.tableCells.length) {
        let mutated: boolean = false;
        const newTableCells: any[][] = node.tableCells.map((row: any) =>
            row.map((cell: any) => {
                let cellMutated: boolean = false;
                const newCell: FormNode[] = cell.map((c: FormNode) => {
                    const updated: FormNode = recurseInsert(
                        c, path, parentId, cellInfo, component, dropTargetIndex, dropPosition
                    );
                    if (updated !== c) { cellMutated = true; }
                    return updated;
                });
                if (cellMutated) { mutated = true; }
                return cellMutated ? newCell : cell;
            })
        );
        if (mutated) {
            return { ...node, tableCells: newTableCells };
        }
    }
    return node;
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
function insertIntoNode(
    node: FormNode,
    parentId: string,
    cellInfo: { row: number; col: number; tabIndex?: number } | undefined,
    component: FormNode,
    dropTargetIndex?: number | null,
    dropPosition?: 'before' | 'after' | null
): FormNode {
    if (node.id !== parentId) {
        return node;
    }
    if (cellInfo && typeof cellInfo.tabIndex === 'number' && node.tabItems) {
        const items: any[] = node.tabItems.slice();
        const ti: number = cellInfo.tabIndex;
        const current: FormNode[] = (items[ti as number] && items[ti as number].content)
            ? items[ti as number].content.slice()
            : [];
        items[ti as number] = {
            ...items[ti as number],
            content: insertWithDropPosition(
                current,
                component,
                dropTargetIndex,
                dropPosition
            )
        };
        return { ...node, tabItems: items };
    }
    if (cellInfo && typeof cellInfo.row === 'number' && node.tableCells) {
        const cells: any[][] = node.tableCells.map((row: any) => row.slice());
        const row: FormNode[] = cells[cellInfo.row][cellInfo.col].slice();
        cells[cellInfo.row][cellInfo.col] = insertWithDropPosition(
            row,
            component,
            dropTargetIndex,
            dropPosition
        );
        return { ...node, tableCells: cells };
    }
    const children: FormNode[] = (node.children || []).slice();
    return {
        ...node,
        children: insertWithDropPosition(
            children,
            component,
            dropTargetIndex,
            dropPosition
        )
    };
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function removeById(schema: FormSchema, fieldId: string): FormSchema {
    if (!schema || !fieldId) {
        return schema;
    }
    const isSeed: boolean = isDefaultFormSchema(schema as any);
    const next: FormSchema = {
        ...schema,
        components: (schema.components || []).filter((c: FormNode) => {
            if (c.id === fieldId) {
                return false;
            }
            return true;
        }).map((c: FormNode) => removeFromNode(c, fieldId))
    };
    if (isSeed && next.components.length === 0) {
        return defaultFormSchemaForRemoval();
    }
    return next;
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/** @private */
export function removeEmptyResizeTables(schema: FormSchema): FormSchema {
    return removeEmptyResizeTablesWithCommands(schema).schema;
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/** @private */
export function removeEmptyResizeTablesWithCommands(
    schema: FormSchema
): { schema: FormSchema; commands: CollectionReplaceCommand[] } {
    const commands: CollectionReplaceCommand[] = [];
    const cleanComponents: (components: FormNode[], location: FieldLocation) => FormNode[] = (
        components: FormNode[],
        location: FieldLocation
    ): FormNode[] => {
        const cleaned: FormNode[] = components.slice();
        let changed: boolean = false;
        for (let index: number = components.length - 1; index >= 0; index--) {
            const component: FormNode = components[index as number];
            let updated: FormNode = component;
            if (component.children) {
                const children: FormNode[] = cleanComponents(component.children, {
                    kind: 'children',
                    parentId: component.id
                });
                if (children !== component.children) {
                    updated = { ...updated, children };
                }
            }
            if (component.tabItems) {
                const tabItems: any[] = component.tabItems.slice();
                let tabsChanged: boolean = false;
                for (let tabIndex: number = component.tabItems.length - 1; tabIndex >= 0; tabIndex--) {
                    const tab: any = component.tabItems[tabIndex as number];
                    if (tab.content) {
                        const content: FormNode[] = cleanComponents(tab.content, {
                            kind: 'tab',
                            parentId: component.id,
                            tabIndex: tabIndex
                        });
                        if (content !== tab.content) {
                            tabItems[tabIndex as number] = { ...tab, content: content };
                            tabsChanged = true;
                        }
                    }
                }
                if (tabsChanged) {
                    updated = { ...updated, tabItems };
                }
            }
            if (component.tableCells) {
                const tableCells: FormNode[][][] = component.tableCells.map((row: FormNode[][]) => row.slice());
                let cellsChanged: boolean = false;
                for (let row: number = component.tableCells.length - 1; row >= 0; row--) {
                    for (let col: number = component.tableCells[row as number].length - 1; col >= 0; col--) {
                        const cell: FormNode[] = component.tableCells[row as number][col as number];
                        const cleanedCell: FormNode[] = cleanComponents(cell, {
                            kind: 'cell',
                            parentId: component.id,
                            row: row,
                            col: col
                        });
                        if (cleanedCell !== cell) {
                            tableCells[row as number][col as number] = cleanedCell;
                            cellsChanged = true;
                        }
                    }
                }
                if (cellsChanged) {
                    updated = { ...updated, tableCells };
                }
            }
            if (updated !== component) {
                cleaned[index as number] = updated;
                changed = true;
            }
            const isResizeTable: boolean = updated.type === 'table'
                && (updated.cssClass || '').split(/\s+/).indexOf(RESIZE_TABLE_CLASS) >= 0;
            if (!isResizeTable) {
                continue;
            }
            const isEmpty: boolean = !updated.tableCells || updated.tableCells.every((row: FormNode[][]) =>
                row.every((cell: FormNode[]) => cell.length === 0)
            );
            const singleCell: FormNode[] | null = updated.tableCells
                && updated.tableCells.length === 1
                && updated.tableCells[0].length === 1
                ? updated.tableCells[0][0]
                : null;
            const widths: number[] = ((updated as any).columnWidths && (updated as any).columnWidths.widths) || [];
            const isFullWidth: boolean = widths.length === 0
                ? updated.columns === 1
                : typeof widths[0] === 'number' && Math.abs(widths[0] - 100) < 0.0001;
            const replacement: FormNode[] | null = isEmpty
                ? []
                : (singleCell && singleCell.length > 0 && isFullWidth ? singleCell : null);
            if (replacement) {
                commands.push(createCollectionReplaceCommand(location, index, [updated], replacement));
                cleaned.splice(index, 1, ...replacement);
                changed = true;
            }
        }
        return changed ? cleaned : components;
    };
    const components: FormNode[] = cleanComponents(schema.components || [], { kind: 'root' });
    return { schema: { ...schema, components: components }, commands: commands };
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
function removeFromNode(node: FormNode, fieldId: string): FormNode {
    if (node.children) {
        return {
            ...node,
            children: node.children
                .filter((c: FormNode) => c.id !== fieldId)
                .map((c: FormNode) => removeFromNode(c, fieldId))
        };
    }
    if (node.tabItems) {
        return {
            ...node,
            tabItems: node.tabItems.map((t: any) => ({
                ...t,
                content: t.content
                    ? t.content.filter((c: FormNode) => c.id !== fieldId).map((c: FormNode) => removeFromNode(c, fieldId))
                    : t.content
            }))
        };
    }
    if (node.tableCells) {
        return {
            ...node,
            tableCells: node.tableCells.map((row: any) =>
                row.map((cell: any) => cell.filter((c: any) => c.id !== fieldId).map((c: FormNode) => removeFromNode(c, fieldId)))
            )
        };
    }
    return node;
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
/** @private */
function defaultFormSchemaForRemoval(): any {
    return clone(defaultFormSchema());
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function reorderRoot(schema: FormSchema, newComponents: FormNode[]): FormSchema {
    return { ...schema, components: newComponents.slice() };
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function reorderNested(
    schema: FormSchema,
    parentId: string,
    newChildren: FormNode[],
    cellInfo?: { row?: number; col?: number; tabIndex?: number }
): FormSchema {
    if (!schema || !parentId) {
        return schema;
    }
    return {
        ...schema,
        components: (schema.components || []).map((component: FormNode) =>
            reorderNestedInNode(component, parentId, newChildren, cellInfo)
        )
    };
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
function reorderNestedInNode(
    node: FormNode,
    parentId: string,
    newChildren: FormNode[],
    cellInfo?: { row?: number; col?: number; tabIndex?: number }
): FormNode {
    if (node.id === parentId) {
        if (cellInfo && typeof cellInfo.tabIndex === 'number' && node.tabItems) {
            const items: any[] = node.tabItems.slice();
            const tabIndex: number = cellInfo.tabIndex;
            if (items[tabIndex as number]) {
                items[tabIndex as number] = { ...items[tabIndex as number], content: newChildren.slice() };
                return { ...node, tabItems: items };
            }
        }
        if (cellInfo && typeof cellInfo.row === 'number' &&
                typeof cellInfo.col === 'number' && node.tableCells) {
            const cells: any[][] = node.tableCells.map((row: any[]) => row.slice());
            if (cells[cellInfo.row] && cells[cellInfo.row][cellInfo.col]) {
                cells[cellInfo.row][cellInfo.col] = newChildren.slice();
                return { ...node, tableCells: cells };
            }
        }
        return { ...node, children: newChildren.slice() };
    }
    if (node.children) {
        const originalChildren: FormNode[] = node.children;
        const children: any = originalChildren.map((child: FormNode) =>
            reorderNestedInNode(child, parentId, newChildren, cellInfo)
        );
        if (children.some((child: FormNode, index: number) => child !== originalChildren[index as number])) {
            return { ...node, children: children };
        }
    }
    if (node.tabItems) {
        const originalTabItems: any[] = node.tabItems;
        const tabItems: any[] = originalTabItems.map((tab: any) => {
            if (!tab.content) {
                return tab;
            }
            const content: any = tab.content.map((child: FormNode) =>
                reorderNestedInNode(child, parentId, newChildren, cellInfo)
            );
            return content.some((child: FormNode, index: number) => child !== tab.content[index as number])
                ? { ...tab, content: content }
                : tab;
        });
        if (tabItems.some((tab: any, index: number) => tab !== originalTabItems[index as number])) {
            return { ...node, tabItems: tabItems };
        }
    }
    if (node.tableCells) {
        const originalTableCells: FormNode[][][] = node.tableCells;
        const tableCells: any[][] = originalTableCells.map((row: any[]) => row.map((cell: FormNode[]) => {
            const updatedCell: FormNode[] = cell.map((child: FormNode) =>
                reorderNestedInNode(child, parentId, newChildren, cellInfo)
            );
            return updatedCell.some((child: FormNode, index: number) => child !== cell[index as number])
                ? updatedCell
                : cell;
        }));
        if (tableCells.some((row: any[], rowIndex: number) =>
            row.some((cell: FormNode[], cellIndex: number) => cell !== originalTableCells[rowIndex as number][cellIndex as number]))) {
            return { ...node, tableCells: tableCells };
        }
    }
    return node;
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function moveById(schema: FormSchema, fieldId: string, delta: number): FormSchema {
    if (!schema || !schema.components) {
        return schema;
    }
    const idx: number = schema.components.findIndex((c: FormNode) => c.id === fieldId);
    if (idx < 0) {
        return schema;
    }
    const target: number = idx + delta;
    if (target < 0 || target >= schema.components.length) {
        return schema;
    }
    const components: FormNode[] = schema.components.slice();
    const [item] = components.splice(idx, 1);
    components.splice(target, 0, item);
    return { ...schema, components: components };
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function moveNestedById(
    schema: FormSchema,
    fieldId: string,
    delta: number,
    parentId: string,
    cellInfo: { row?: number; col?: number; tabIndex?: number } | undefined
): FormSchema {
    if (!schema || !parentId) {
        return schema;
    }
    return {
        ...schema,
        components: schema.components.map((c: FormNode) => {
            if (c.id !== parentId) {
                return c;
            }
            return moveInContainer(c, fieldId, delta, cellInfo);
        })
    };
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
function moveInContainer(
    node: FormNode,
    fieldId: string,
    delta: number,
    cellInfo: { row?: number; col?: number; tabIndex?: number } | undefined
): FormNode {
    if (cellInfo && typeof cellInfo.tabIndex === 'number' && node.tabItems) {
        const ti: number = cellInfo.tabIndex;
        const items: any[] = node.tabItems.slice();
        const current: FormNode[] = items[ti as number] && items[ti as number].content
            ? items[ti as number].content.slice()
            : [];
        const idx: number = current.findIndex((c: FormNode) => c.id === fieldId);
        if (idx < 0) {
            return node;
        }
        const target: number = idx + delta;
        if (target < 0 || target >= current.length) {
            return node;
        }
        const newChildren: FormNode[] = current.slice();
        const [item] = newChildren.splice(idx, 1);
        newChildren.splice(target, 0, item);
        items[ti as number] = { ...items[ti as number], content: newChildren };
        return Object.assign({}, node, { tabItems: items });
    }
    if (cellInfo && typeof cellInfo.row === 'number' &&
            typeof cellInfo.col === 'number' && node.tableCells) {
        const cells: any = node.tableCells.map((row: any) => row.slice());
        const current: FormNode[] = (cells[cellInfo.row] && cells[cellInfo.row][cellInfo.col])
            ? cells[cellInfo.row][cellInfo.col].slice()
            : [];
        const idx: number = current.findIndex((c: FormNode) => c.id === fieldId);
        if (idx < 0) {
            return node;
        }
        const target: number = idx + delta;
        if (target < 0 || target >= current.length) {
            return node;
        }
        const newChildren: FormNode[] = current.slice();
        const [item] = newChildren.splice(idx, 1);
        newChildren.splice(target, 0, item);
        cells[cellInfo.row][cellInfo.col] = newChildren;
        return Object.assign({}, node, { tableCells: cells });
    }
    const current: FormNode[] = (node.children || []).slice();
    const idx: number = current.findIndex((c: FormNode) => c.id === fieldId);
    if (idx < 0) {
        return node;
    }
    const target: number = idx + delta;
    if (target < 0 || target >= current.length) {
        return node;
    }
    const newChildren: FormNode[] = current.slice();
    const [item] = newChildren.splice(idx, 1);
    newChildren.splice(target, 0, item);
    return Object.assign({}, node, { children: newChildren });
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function switchWidgetType(
    schema: FormSchema,
    fieldId: string,
    newType: string
): FormSchema {
    if (!schema || !fieldId || !newType) {
        return schema;
    }
    return {
        ...schema,
        components: (schema.components || []).map((c: FormNode) => switchInNode(c, fieldId, newType))
    };
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
function switchInNode(node: FormNode, fieldId: string, newType: string): FormNode {
    if (node.id === fieldId) {
        return Object.assign({}, node, { type: newType as any });
    }
    if (node.children) {
        return Object.assign({}, node, {
            children: node.children.map((c: FormNode) => switchInNode(c, fieldId, newType))
        });
    }
    if (node.tabItems) {
        return Object.assign({}, node, {
            tabItems: node.tabItems.map((t: any) => Object.assign({}, t, {
                content: t.content ? t.content.map((c: FormNode) => switchInNode(c, fieldId, newType)) : t.content
            }))
        });
    }
    if (node.tableCells) {
        return Object.assign({}, node, {
            tableCells: node.tableCells.map((row: any) => row.map((cell: any) => {
                return cell.map((c: FormNode) => switchInNode(c, fieldId, newType));
            }))
        });
    }
    return node;
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function insertAfterById(
    components: FormNode[],
    targetId: string,
    newComp: FormNode
): { components: FormNode[]; inserted: boolean } {
    return insertRelativeToId(components, targetId, newComp, 'after');
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function insertBeforeById(
    components: FormNode[],
    targetId: string,
    newComp: FormNode
): { components: FormNode[]; inserted: boolean } {
    return insertRelativeToId(components, targetId, newComp, 'before');
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
function insertRelativeToId(
    components: FormNode[],
    targetId: string,
    newComp: FormNode,
    position: 'before' | 'after'
): { components: FormNode[]; inserted: boolean } {
    const out: FormNode[] = [];
    for (let i: number = 0; i < components.length; i++) {
        const comp: FormNode = components[i as number];

        if (comp.id === targetId) {
            if (position === 'before') {
                out.push(newComp);
                out.push(comp);
            } else {
                out.push(comp);
                out.push(newComp);
            }
            out.push(...components.slice(i + 1));
            return { components: out, inserted: true };
        }

        out.push(comp);
        if (comp.children) {
            const { components: updatedChildren, inserted } = insertRelativeToId(
                comp.children,
                targetId,
                newComp,
                position
            );
            if (inserted) {
                out[out.length - 1] = { ...comp, children: updatedChildren };
                out.push(...components.slice(i + 1));
                return { components: out, inserted: true };
            }
        }

        if (comp.tabItems) {
            let tabInserted: boolean = false;
            const newTabItems: any[] = comp.tabItems.map((t: any) => {
                if (!t.content) {
                    return t;
                }
                const { components: updatedContent, inserted } = insertRelativeToId(
                    t.content,
                    targetId,
                    newComp,
                    position
                );
                if (inserted) {
                    tabInserted = true;
                }
                return { ...t, content: updatedContent };
            });
            if (tabInserted) {
                out[out.length - 1] = { ...comp, tabItems: newTabItems };
                out.push(...components.slice(i + 1));
                return { components: out, inserted: true };
            }
        }

        if (comp.tableCells) {
            let tableInserted: boolean = false;
            const newTableCells: any[] = comp.tableCells.map((row: any) =>
                row.map((cell: any) => {
                    const { components: updatedCell, inserted } = insertRelativeToId(
                        cell,
                        targetId,
                        newComp,
                        position
                    );
                    if (inserted) {
                        tableInserted = true;
                    }
                    return updatedCell;
                })
            );
            if (tableInserted) {
                out[out.length - 1] = { ...comp, tableCells: newTableCells };
                out.push(...components.slice(i + 1));
                return { components: out, inserted: true };
            }
        }
    }
    return { components: out, inserted: false };
}

/**
 * @private
 */
export type FieldLocation =
    | { kind: 'root'; parentId?: string }
    | { kind: 'children'; parentId: string }
    | { kind: 'cell'; parentId: string; row: number; col: number }
    | { kind: 'tab'; parentId: string; tabIndex: number };

/**
 * @private
 */
export type UndoRedoCommand =
    | InsertCommand
    | RemoveCommand
    | UpdateCommand
    | MoveCommand
    | ReorderCommand
    | SwitchWidgetCommand
    | SettingsCommand
    | BulkFormSettingsCommand
    | BatchPropertyChangeCommand
    | CollectionReplaceCommand
    | BatchCommand
    | SchemaMetadataCommand
    | NoOpCommand;

/** @private */
export interface InsertCommand {
    type: 'insert';
    location: FieldLocation;
    index: number;
    node: FormNode;
    inverse: RemoveCommand;
}

/** @private */
export interface RemoveCommand {
    type: 'remove';
    location: FieldLocation;
    index: number;
    node: FormNode;
    inverse: InsertCommand;
}

/** @private */
export interface UpdateCommand {
    type: 'update';
    fieldId: string;
    location: FieldLocation;
    previousValues: Record<string, any>;
    nextValues: Record<string, any>;
    inverse: UpdateCommand;
}

/** @private */
export interface MoveCommand {
    type: 'move';
    fieldId: string;
    fromLocation: FieldLocation;
    toLocation: FieldLocation;
    fromIndex: number;
    toIndex: number;
    node: FormNode;
    inverse: MoveCommand;
}

/** @private */
export interface ReorderCommand {
    type: 'reorder';
    location: FieldLocation;
    previousOrder: string[];
    nextOrder: string[];
    inverse: ReorderCommand;
}

/** @private */
export interface SwitchWidgetCommand {
    type: 'switchWidget';
    fieldId: string;
    previousNode: FormNode;
    nextNode: FormNode;
    inverse: SwitchWidgetCommand;
}

/** @private */
export interface SettingsCommand {
    type: 'settings';
    previousSettings: Record<string, any> | undefined;
    nextSettings: Record<string, any> | undefined;
    inverse: SettingsCommand;
}

/**
 * @private
 */
export interface BulkFormSettingsCommand {
    type: 'bulkFormSettings';
    componentPairs: { fieldId: string; key: string; previousValue: any; nextValue: any }[];
    previousSettings?: Record<string, any>;
    nextSettings?: Record<string, any>;
    inverse: BulkFormSettingsCommand;
}

/**
 * @private
 */
export interface BatchPropertyChangeCommand {
    type: 'batchPropertyChange';
    fieldId: string;
    changes: { key: string; previousValue: any; nextValue: any }[];
    inverse: BatchPropertyChangeCommand;
}

/** @private */
export interface CollectionReplaceCommand {
    type: 'collectionReplace';
    location: FieldLocation;
    index: number;
    previousNodes: FormNode[];
    nextNodes: FormNode[];
    inverse: CollectionReplaceCommand;
}
export interface BatchCommand {
    type: 'batch';
    commands: UndoRedoCommand[];
    inverse: BatchCommand;
}

/** @private */
export interface SchemaMetadataCommand {
    type: 'schemaMetadata';
    previousSettings: Record<string, any> | undefined;
    nextSettings: Record<string, any> | undefined;
    inverse: SchemaMetadataCommand;
}

/** @private */
export interface NoOpCommand {
    type: 'noOp';
    inverse: NoOpCommand;
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/**
 * @private
 */
export function freezeCommand(cmd: UndoRedoCommand): UndoRedoCommand {
    const deepClone: any = <T>(value: T): T => value === undefined
        ? value
        : JSON.parse(JSON.stringify(value));
    return freezeCommandWithCache(cmd, [], deepClone);
}

// eslint-disable-next-line jsdoc/require-jsdoc
function freezeCommandWithCache(
    cmd: UndoRedoCommand,
    cache: { source: UndoRedoCommand; frozen: UndoRedoCommand }[],
    deepClone: <T>(value: T) => T
): UndoRedoCommand {
    for (const entry of cache) {
        if (entry.source === cmd) {
            return entry.frozen;
        }
    }
    const frozen: any = { ...cmd };
    cache.push({ source: cmd, frozen: frozen });
    switch (cmd.type) {
    case 'insert':
    case 'remove':
    case 'move':
        frozen.node = deepClone(cmd.node);
        break;
    case 'update':
        frozen.previousValues = deepClone(cmd.previousValues);
        frozen.nextValues = deepClone(cmd.nextValues);
        break;
    case 'reorder':
        frozen.previousOrder = cmd.previousOrder.slice();
        frozen.nextOrder = cmd.nextOrder.slice();
        break;
    case 'switchWidget':
        frozen.previousNode = deepClone(cmd.previousNode);
        frozen.nextNode = deepClone(cmd.nextNode);
        break;
    case 'settings':
        frozen.previousSettings = cmd.previousSettings
            ? deepClone(cmd.previousSettings)
            : cmd.previousSettings;
        frozen.nextSettings = cmd.nextSettings
            ? deepClone(cmd.nextSettings)
            : cmd.nextSettings;
        break;
    case 'bulkFormSettings':
        frozen.componentPairs = cmd.componentPairs.map((p: any) => ({
            fieldId: p.fieldId,
            key: p.key,
            previousValue: deepClone(p.previousValue),
            nextValue: deepClone(p.nextValue)
        }));
        if (Object.prototype.hasOwnProperty.call(cmd, 'previousSettings')) {
            frozen.previousSettings = cmd.previousSettings
                ? deepClone(cmd.previousSettings)
                : cmd.previousSettings;
        }
        if (Object.prototype.hasOwnProperty.call(cmd, 'nextSettings')) {
            frozen.nextSettings = cmd.nextSettings
                ? deepClone(cmd.nextSettings)
                : cmd.nextSettings;
        }
        break;
    case 'batchPropertyChange':
        frozen.changes = cmd.changes.map((c: any) => ({
            key: c.key,
            previousValue: deepClone(c.previousValue),
            nextValue: deepClone(c.nextValue)
        }));
        break;
    case 'collectionReplace':
        frozen.previousNodes = deepClone(cmd.previousNodes);
        frozen.nextNodes = deepClone(cmd.nextNodes);
        break;
    case 'batch':
        frozen.commands = cmd.commands.map((command: UndoRedoCommand) =>
            freezeCommandWithCache(command, cache, deepClone)
        );
        break;
    case 'schemaMetadata':
        frozen.previousSettings = cmd.previousSettings
            ? deepClone(cmd.previousSettings)
            : cmd.previousSettings;
        frozen.nextSettings = cmd.nextSettings
            ? deepClone(cmd.nextSettings)
            : cmd.nextSettings;
        break;
    case 'noOp':
        frozen.inverse = frozen;
        return frozen as UndoRedoCommand;
    default:
        return cmd;
    }
    frozen.inverse = freezeCommandWithCache(cmd.inverse, cache, deepClone);
    return frozen as UndoRedoCommand;
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/**
 * @private
 */
export function locateField(
    schema: FormSchema,
    location: FieldLocation
): { parentArray: FormNode[]; index: number; node: FormNode } | null {
    if (!schema) { return null; }
    if (location.kind === 'root') {
        return null; // root has no single parent array / index
    }
    const container: FormNode | null = findNodeById(schema.components || [], location.parentId);
    const collection: FormNode[] | null = getCollectionForContainer(container, location);
    if (!container || !collection) { return null; }
    return { parentArray: collection, index: -1, node: container };
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-param, jsdoc/require-returns
/** @private */
export function findFieldLocation(
    schema: FormSchema,
    fieldId: string
): { location: FieldLocation; index: number; node: FormNode } | null {
    const search: any = (
        fields: FormNode[],
        location: FieldLocation
    ): { location: FieldLocation; index: number; node: FormNode } | null => {
        for (let i: number = 0; i < fields.length; i++) {
            const field: FormNode = fields[i as number];
            if (field.id === fieldId) {
                return { location: location, index: i, node: field };
            }
            if (field.children) {
                const found: { location: FieldLocation; index: number; node: FormNode } | null =
                    search(field.children, { kind: 'children', parentId: field.id });
                if (found) { return found; }
            }
            if (field.tabItems) {
                for (let tabIndex: number = 0; tabIndex < field.tabItems.length; tabIndex++) {
                    const content: FormNode[] = field.tabItems[tabIndex as number].content || [];
                    const found: { location: FieldLocation; index: number; node: FormNode } | null =
                        search(content, { kind: 'tab', parentId: field.id, tabIndex: tabIndex });
                    if (found) { return found; }
                }
            }
            if (field.tableCells) {
                for (let row: number = 0; row < field.tableCells.length; row++) {
                    for (let col: number = 0; col < field.tableCells[row as number].length; col++) {
                        const found: { location: FieldLocation; index: number; node: FormNode } | null =
                            search(field.tableCells[row as number][col as number], {
                                kind: 'cell',
                                parentId: field.id,
                                row: row,
                                col: col
                            });
                        if (found) { return found; }
                    }
                }
            }
        }
        return null;
    };
    return search(schema.components || [], { kind: 'root' });
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/** @private */
export function getFieldIdsAtLocation(schema: FormSchema, location: FieldLocation): string[] {
    const collection: FormNode[] | null = getFieldNodesAtLocation(schema, location);
    return collection ? collection.map((field: FormNode) => field.id) : [];
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/** @private */
export function getFieldNodesAtLocation(schema: FormSchema, location: FieldLocation): FormNode[] | null {
    return location.kind === 'root'
        ? schema.components || []
        : getCollectionForContainer(findNodeById(schema.components || [], location.parentId), location);
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/** @private */
function findNodeById(fields: FormNode[], fieldId: string): FormNode | null {
    for (const field of fields) {
        if (field.id === fieldId) { return field; }
        const nested: FormNode[][] = [];
        if (field.children) { nested.push(field.children); }
        if (field.tabItems) {
            for (const tab of field.tabItems) {
                if (tab.content) { nested.push(tab.content); }
            }
        }
        if (field.tableCells) {
            for (const row of field.tableCells) {
                for (const cell of row) { nested.push(cell); }
            }
        }
        for (const items of nested) {
            const found: FormNode | null = findNodeById(items, fieldId);
            if (found) { return found; }
        }
    }
    return null;
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/** @private */
function getCollectionForContainer(
    container: FormNode | null,
    location: FieldLocation
): FormNode[] | null {
    if (!container) { return null; }
    if (location.kind === 'children') { return container.children || []; }
    if (location.kind === 'cell') {
        return container.tableCells
            && container.tableCells[location.row]
            && container.tableCells[location.row][location.col]
            ? container.tableCells[location.row][location.col]
            : null;
    }
    if (location.kind === 'tab') {
        return container.tabItems
            && container.tabItems[location.tabIndex]
            ? container.tabItems[location.tabIndex].content || []
            : null;
    }
    return null;
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-param, jsdoc/require-returns
/**
 * @private
 */
export function applyCommand(schema: FormSchema, cmd: UndoRedoCommand): FormSchema {
    switch (cmd.type) {
    case 'noOp':
        return schema;
    case 'insert': {
        if (cmd.location.kind === 'root') {
            const out: FormNode[] = (schema.components || []).slice();
            out.splice(cmd.index, 0, JSON.parse(JSON.stringify(cmd.node)));
            return { ...schema, components: out };
        }
        return insertIntoLocation(schema, cmd.location, cmd.index, cmd.node);
    }
    case 'remove': {
        return removeFromLocation(schema, cmd.location, cmd.index, cmd.node.id);
    }
    case 'collectionReplace': {
        let result: FormSchema = schema;
        for (let index: number = cmd.previousNodes.length - 1; index >= 0; index--) {
            const node: FormNode = cmd.previousNodes[index as number];
            result = removeFromLocation(result, cmd.location, cmd.index + index, node.id);
        }
        for (let index: number = 0; index < cmd.nextNodes.length; index++) {
            result = insertIntoLocation(result, cmd.location, cmd.index + index, cmd.nextNodes[index as number]);
        }
        return result;
    }
    case 'update': {
        return updateFieldById(schema, cmd.fieldId, (current: any) => ({
            ...current,
            ...cmd.nextValues
        }));
    }
    case 'move': {
        const schemaWithout: FormSchema = removeFromLocation(
            schema, cmd.fromLocation, cmd.fromIndex, cmd.fieldId
        );
        return insertIntoLocation(
            schemaWithout, cmd.toLocation, cmd.toIndex, cmd.node
        );
    }
    case 'reorder': {
        if (cmd.location.kind === 'root') {
            const current: FormNode[] = schema.components || [];
            const map: Record<string, FormNode> = {};
            for (const c of current) { map[c.id] = c; }
            const reordered: FormNode[] = cmd.nextOrder
                .map((id: string) => map[id as string])
                .filter((n: any) => !!n);
            return { ...schema, components: reordered };
        }
        return reorderLocation(schema, cmd.location, cmd.nextOrder);
    }
    case 'switchWidget': {
        return updateFieldById(schema, cmd.fieldId, () => JSON.parse(JSON.stringify(cmd.nextNode)));
    }
    case 'settings': {
        return {
            ...schema,
            settings: cmd.nextSettings
                ? JSON.parse(JSON.stringify(cmd.nextSettings))
                : schema.settings
        };
    }
    case 'bulkFormSettings': {
        let result: FormSchema = schema;
        for (const pair of cmd.componentPairs) {
            result = updateFieldById(result, pair.fieldId, (current: FormNode) => {
                const updated: FormNode = { ...current };
                if (pair.nextValue === undefined) {
                    delete (updated as any)[pair.key];
                } else {
                    (updated as any)[pair.key] = pair.nextValue;
                }
                return updated;
            });
        }
        if (Object.prototype.hasOwnProperty.call(cmd, 'nextSettings')) {
            result = {
                ...result,
                settings: cmd.nextSettings
                    ? JSON.parse(JSON.stringify(cmd.nextSettings))
                    : cmd.nextSettings
            };
        }
        return result;
    }
    case 'batchPropertyChange': {
        let result: FormSchema = schema;
        for (const change of cmd.changes) {
            result = updateFieldById(result, cmd.fieldId, (current: FormNode) => ({
                ...current,
                [change.key]: change.nextValue
            }));
        }
        return result;
    }
    case 'batch':
        return cmd.commands.reduce(
            (result: FormSchema, command: UndoRedoCommand) => applyCommand(result, command),
            schema
        );
    case 'schemaMetadata': {
        const result: FormSchema = { ...schema };
        if (cmd.nextSettings === undefined) {
            delete (result as any).settings;
        } else {
            result.settings = JSON.parse(JSON.stringify(cmd.nextSettings));
        }
        return result;
    }
    default:
        return schema;
    }
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-param, jsdoc/require-returns
/**
 * @private
 */
export function invertCommand(cmd: UndoRedoCommand): UndoRedoCommand {
    return cmd.inverse;
}

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/** @private */
export function createCollectionReplaceCommand(
    location: FieldLocation,
    index: number,
    previousNodes: FormNode[],
    nextNodes: FormNode[]
): CollectionReplaceCommand {
    const command: CollectionReplaceCommand = {
        type: 'collectionReplace',
        location: location,
        index: index,
        previousNodes: previousNodes,
        nextNodes: nextNodes,
        inverse: null as any
    };
    command.inverse = {
        type: 'collectionReplace',
        location: location,
        index: index,
        previousNodes: nextNodes,
        nextNodes: previousNodes,
        inverse: command
    };
    return command;
}

// eslint-disable-next-line jsdoc/require-jsdoc
function insertIntoLocation(
    schema: FormSchema,
    location: FieldLocation,
    index: number,
    node: FormNode
): FormSchema {
    const cloned: FormNode = JSON.parse(JSON.stringify(node));
    if (location.kind === 'root') {
        const components: FormNode[] = (schema.components || []).slice();
        const indexToInsert: number = index < 0 ? components.length : Math.min(index, components.length);
        components.splice(indexToInsert, 0, cloned);
        return { ...schema, components: components };
    }
    if (location.kind === 'children') {
        return updateFieldById(schema, location.parentId, (current: FormNode) => {
            const children: FormNode[] = (current.children || []).slice();
            const idx: number = index < 0 ? children.length : Math.min(index, children.length);
            children.splice(idx, 0, cloned);
            return { ...current, children };
        });
    }
    if (location.kind === 'cell') {
        return updateFieldById(schema, location.parentId, (current: FormNode) => {
            const tableCells: any[][] = (current.tableCells || []).map((r: any) => r.map((c: any) => c.slice()));
            if (!tableCells[location.row] || !tableCells[location.row][location.col]) {
                return current;
            }
            const cell: FormNode[] = tableCells[location.row][location.col];
            const idx: number = index < 0 ? cell.length : Math.min(index, cell.length);
            cell.splice(idx, 0, cloned);
            return { ...current, tableCells };
        });
    }
    if (location.kind === 'tab') {
        return updateFieldById(schema, location.parentId, (current: FormNode) => {
            const tabItems: any[] = (current.tabItems || []).slice();
            const tab: any = tabItems[location.tabIndex];
            if (!tab) { return current; }
            const content: FormNode[] = (tab.content || []).slice();
            const idx: number = index < 0 ? content.length : Math.min(index, content.length);
            content.splice(idx, 0, cloned);
            tabItems[location.tabIndex] = { ...tab, content };
            return { ...current, tabItems };
        });
    }
    return schema;
}

// eslint-disable-next-line jsdoc/require-jsdoc
function removeFromLocation(
    schema: FormSchema,
    location: FieldLocation,
    index: number,
    fieldId?: string
): FormSchema {
    if (location.kind === 'root') {
        const components: FormNode[] = (schema.components || []).slice();
        const targetIndex: number = fieldId
            ? components.findIndex((field: FormNode) => field.id === fieldId)
            : index;
        if (targetIndex < 0 || targetIndex >= components.length) { return schema; }
        components.splice(targetIndex, 1);
        return { ...schema, components: components };
    }
    if (location.kind === 'children') {
        return updateFieldById(schema, location.parentId, (current: FormNode) => {
            const children: FormNode[] = (current.children || []).slice();
            const targetIndex: number = fieldId
                ? children.findIndex((c: FormNode) => c.id === fieldId)
                : index;
            if (targetIndex >= 0 && targetIndex < children.length) {
                children.splice(targetIndex, 1);
                return { ...current, children };
            }
            return current;
        });
    }
    if (location.kind === 'cell') {
        return updateFieldById(schema, location.parentId, (current: FormNode) => {
            const tableCells: any[][] = (current.tableCells || []).map((r: any) => r.map((c: any) => c.slice()));
            const row: any[] = tableCells[location.row] || [];
            const cell: any[] = row[location.col] || [];
            const targetIndex: number = fieldId
                ? cell.findIndex((c: any) => c.id === fieldId)
                : index;
            if (targetIndex >= 0 && targetIndex < cell.length) {
                cell.splice(targetIndex, 1);
                tableCells[location.row][location.col] = cell;
                return { ...current, tableCells };
            }
            return current;
        });
    }
    if (location.kind === 'tab') {
        return updateFieldById(schema, location.parentId, (current: FormNode) => {
            const tabItems: any[] = (current.tabItems || []).slice();
            const tab: any = tabItems[location.tabIndex] || { content: [] };
            const content: FormNode[] = (tab.content || []).slice();
            const targetIndex: number = fieldId
                ? content.findIndex((c: FormNode) => c.id === fieldId)
                : index;
            if (targetIndex >= 0 && targetIndex < content.length) {
                content.splice(targetIndex, 1);
                tabItems[location.tabIndex] = { ...tab, content };
                return { ...current, tabItems };
            }
            return current;
        });
    }
    return schema;
}

// eslint-disable-next-line jsdoc/require-jsdoc
function reorderLocation(
    schema: FormSchema,
    location: FieldLocation,
    nextOrder: string[]
): FormSchema {
    if (location.kind === 'children') {
        return updateFieldById(schema, location.parentId, (current: FormNode) => {
            const children: FormNode[] = current.children || [];
            const map: Record<string, FormNode> = {};
            for (const c of children) { map[c.id] = c; }
            const reordered: FormNode[] = nextOrder
                .map((id: string) => map[id as string])
                .filter((n: FormNode) => !!n);
            return { ...current, children: reordered };
        });
    }
    if (location.kind === 'cell') {
        return updateFieldById(schema, location.parentId, (current: FormNode) => {
            const tableCells: any[][] = (current.tableCells || []).map((row: any) => row.map((cell: any) => cell.slice()));
            const row: any[] = tableCells[location.row] || [];
            const cell: any[] = row[location.col] || [];
            const map: Record<string, FormNode> = {};
            for (const c of cell) { map[c.id] = c; }
            const reordered: FormNode[] = nextOrder.map((id: string) => map[id as string]).filter((n: FormNode) => !!n);
            if (!tableCells[location.row] || !tableCells[location.row][location.col]) { return current; }
            tableCells[location.row][location.col] = reordered;
            return { ...current, tableCells };
        });
    }
    if (location.kind === 'tab') {
        return updateFieldById(schema, location.parentId, (current: FormNode) => {
            const tabItems: any[] = (current.tabItems || []).slice();
            const tab: any = tabItems[location.tabIndex];
            if (!tab) { return current; }
            const content: FormNode[] = tab.content || [];
            const map: Record<string, FormNode> = {};
            for (const c of content) { map[c.id] = c; }
            const reordered: FormNode[] = nextOrder.map((id: string) => map[id as string]).filter((n: FormNode) => !!n);
            tabItems[location.tabIndex] = { ...tab, content: reordered };
            return { ...current, tabItems };
        });
    }
    return schema;
}

// eslint-disable-next-line jsdoc/require-jsdoc
function updateFieldById(
    schema: FormSchema,
    fieldId: string,
    mapper: (current: FormNode) => FormNode
): FormSchema {
    const components: FormNode[] = (schema.components || []).slice();
    let mutated: boolean = false;
    const updated: FormNode[] = components.map((c: FormNode) => {
        if (c.id === fieldId) {
            mutated = true;
            return mapper(c);
        }
        const nested: FormNode | null = updateFieldInNode(c, fieldId, mapper);
        if (nested) {
            mutated = true;
            return nested;
        }
        return c;
    });
    return mutated ? { ...schema, components: updated } : schema;
}

// eslint-disable-next-line jsdoc/require-jsdoc
function updateFieldInNode(
    node: FormNode,
    fieldId: string,
    mapper: (current: FormNode) => FormNode
): FormNode | null {
    if (node.children && node.children.length) {
        let mutated: boolean = false;
        const newChildren: FormNode[] = node.children.map((c: FormNode) => {
            if (c.id === fieldId) {
                mutated = true;
                return mapper(c);
            }
            const inner: FormNode | null = updateFieldInNode(c, fieldId, mapper);
            if (inner) { mutated = true; return inner; }
            return c;
        });
        if (mutated) { return { ...node, children: newChildren }; }
    }
    if (node.tabItems && node.tabItems.length) {
        let mutated: boolean = false;
        const newTabItems: any[] = node.tabItems.map((t: any) => {
            if (!t.content) { return t; }
            let tabMutated: boolean = false;
            const newContent: FormNode[] = t.content.map((c: FormNode) => {
                if (c.id === fieldId) {
                    tabMutated = true;
                    return mapper(c);
                }
                const inner: FormNode | null = updateFieldInNode(c, fieldId, mapper);
                if (inner) { tabMutated = true; return inner; }
                return c;
            });
            if (tabMutated) { mutated = true; return { ...t, content: newContent }; }
            return t;
        });
        if (mutated) { return { ...node, tabItems: newTabItems }; }
    }
    if (node.tableCells && node.tableCells.length) {
        let mutated: boolean = false;
        const newTableCells: any[][] = node.tableCells.map((row: any[]) =>
            row.map((cell: any[]) => {
                let cellMutated: boolean = false;
                const newCell: FormNode[] = cell.map((c: any) => {
                    if (c.id === fieldId) {
                        cellMutated = true;
                        return mapper(c);
                    }
                    const inner: FormNode | null = updateFieldInNode(c, fieldId, mapper);
                    if (inner) { cellMutated = true; return inner; }
                    return c;
                });
                if (cellMutated) { mutated = true; return newCell; }
                return cell;
            })
        );
        if (mutated) { return { ...node, tableCells: newTableCells }; }
    }
    return null;
}
