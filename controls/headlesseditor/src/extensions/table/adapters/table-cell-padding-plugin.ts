/**
 * table-cell-padding-plugin.ts — Keeps the table-level `cellPadding` applied
 * to the individual cells.
 *
 * Internal to the table extension; ProseMirror types remain behind pm-guard.
 */
import {
    PMPlugin,
    PMPluginKey,
    PMEditorState,
    PMTransaction,
    PMNode
} from '../../../pm/pm-guard';
import { materialiseCellPadding } from './table-property-helper';

/**
 * The plugin key of the table cell padding plugin.
 * @hidden
 */
export const TABLE_CELL_PADDING_PLUGIN_KEY: PMPluginKey = new PMPluginKey('tableCellPadding');

/**
 * Creates the plugin that applies the table-level `cellPadding` to the cells
 * that do not declare a padding of their own.
 *
 * The `setTableAttributes` command already materialises the padding in the
 * transaction that changes it. This plugin covers the cells that appear
 * afterwards — a row or a column inserted into a table that already has a
 * table-level padding. It appends a transaction, so the change is part of the
 * same undo step and no DOM write is involved.
 *
 * @returns {PMPlugin} The configured plugin.
 * @hidden
 */
export function createTableCellPaddingPlugin(): PMPlugin {
    return new PMPlugin({
        key: TABLE_CELL_PADDING_PLUGIN_KEY,
        appendTransaction(
            transactions: readonly PMTransaction[],
            _oldState: PMEditorState,
            newState: PMEditorState
        ): PMTransaction | null {
            if (!transactions.some((tr: PMTransaction): boolean => tr.docChanged)) {
                return null;
            }
            const tr: PMTransaction = newState.tr;
            let changed: boolean = false;
            newState.doc.descendants((node: PMNode, pos: number): boolean => {
                if (node.type.name !== 'table') { return true; }
                const tablePadding: unknown = node.attrs['cellPadding'];
                if (tablePadding === null || tablePadding === undefined || tablePadding === '') {
                    return true;
                }
                if (materialiseCellPadding(tr, node, pos, tablePadding, tablePadding)) {
                    changed = true;
                }
                // The table's own children are handled by the walk; do not
                // descend into them again.
                return false;
            });
            return changed ? tr : null;
        }
    });
}
