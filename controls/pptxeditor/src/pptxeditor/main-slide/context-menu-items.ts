/**
 * Selection-aware item lists of the slide context menu.
 *
 * @module @syncfusion/ej2-pptxeditor/main-slide/context-menu-items
 */

import { MenuItemModel } from '@syncfusion/ej2-navigations';
import { localize } from '../localization/localization';
import { TableOp } from '../editing/commands/table-commands';

/**
 * What the selection is, for the context menu. `none` means no editing selection (read-only text selection keeps Copy Text).
 * @internal
 * @private
 */
export type ContextMenuKind = 'none' | 'text' | 'image' | 'table' | 'chart' | 'shape' | 'placeholder';

/**
 * Ids of the context menu commands.
 * @internal
 * @private
 */
export const CONTEXT_IDS: {
    readonly cut: string; readonly copy: string; readonly paste: string; readonly font: string; readonly paragraph: string;
    readonly insert: string; readonly delete: string; readonly deleteTable: string;
} = {
    cut: 'pptx-ctx-cut',
    copy: 'pptx-ctx-copy',
    paste: 'pptx-ctx-paste',
    font: 'pptx-ctx-font',
    paragraph: 'pptx-ctx-paragraph',
    insert: 'pptx-ctx-insert',
    delete: 'pptx-ctx-delete',
    deleteTable: 'pptx-ctx-delete-table'
};

const TABLE_ITEMS: Array<[string, TableOp, string, string]> = [
    ['pptx-ctx-insert-above', 'insertRowAbove', 'ContextInsertAbove', 'e-icons e-insert-above'],
    ['pptx-ctx-insert-below', 'insertRowBelow', 'ContextInsertBelow', 'e-icons e-insert-below'],
    ['pptx-ctx-insert-left', 'insertColumnLeft', 'ContextInsertLeft', 'e-icons e-insert-left'],
    ['pptx-ctx-insert-right', 'insertColumnRight', 'ContextInsertRight', 'e-icons e-insert-right'],
    ['pptx-ctx-delete-row', 'deleteRow', 'ContextDeleteRow', 'e-icons e-delete-row'],
    ['pptx-ctx-delete-column', 'deleteColumn', 'ContextDeleteColumn', 'e-icons e-delete-column']
];

/**
 * Maps a menu item id to its table operation.
 *
 * @param {string | undefined} id - Menu item id
 * @returns {TableOp | undefined} The operation, or undefined for other items
 * @internal
 * @private
 */
export function tableOperationOf(id: string | undefined): TableOp | undefined {
    const entry: [string, TableOp, string, string] | undefined =
        TABLE_ITEMS.filter((e: [string, TableOp, string, string]): boolean => e[0] === id)[0];
    return entry ? entry[1] : undefined;
}

/**
 * The menu items for a selection kind.
 *
 * @param {ContextMenuKind} kind - Selection kind
 * @param {string | undefined} locale - EJ2 locale
 * @returns {MenuItemModel[]} Items in menu order
 * @internal
 * @private
 */
export function contextMenuItems(kind: ContextMenuKind, locale: string | undefined): MenuItemModel[] {
    const text: (key: string) => string = (key: string): string => localize(locale, key);
    const item: (id: string, key: string, iconCss: string) => MenuItemModel =
        (id: string, key: string, iconCss: string): MenuItemModel => ({ id, text: text(key), iconCss });
    const clipboard: MenuItemModel[] = [
        item(CONTEXT_IDS.cut, 'Cut', 'e-icons e-cut'),
        item(CONTEXT_IDS.copy, 'Copy', 'e-icons e-copy'),
        item(CONTEXT_IDS.paste, 'Paste', 'e-icons e-paste')
    ];
    const font: MenuItemModel = item(CONTEXT_IDS.font, 'ContextFont', 'e-icons e-font-name');
    const paragraph: MenuItemModel = item(CONTEXT_IDS.paragraph, 'ContextParagraph', 'e-icons e-paragraph');
    const table: (from: number, to: number) => MenuItemModel[] = (from: number, to: number): MenuItemModel[] =>
        TABLE_ITEMS.slice(from, to).map((e: [string, TableOp, string, string]): MenuItemModel => item(e[0], e[2], e[3]));
    switch (kind) {
    case 'text':
        return clipboard.concat([font, paragraph]);
    case 'shape':
        return clipboard;
    case 'table':
        return clipboard.concat([
            font, paragraph,
            { id: CONTEXT_IDS.insert, text: text('ContextInsert'), iconCss: 'e-icons e-plus', items: table(0, 4) },
            {
                id: CONTEXT_IDS.delete, text: text('ContextDelete'), iconCss: 'e-icons e-trash',
                items: [item(CONTEXT_IDS.deleteTable, 'ContextDeleteTable', 'e-icons e-trash')].concat(table(4, 6))
            }
        ]);
    case 'image':
    case 'chart':
        return clipboard;
    case 'placeholder':
        return [];
    case 'none':
        return [item(CONTEXT_IDS.paste, 'Paste', 'e-icons e-paste')];
    }
}
