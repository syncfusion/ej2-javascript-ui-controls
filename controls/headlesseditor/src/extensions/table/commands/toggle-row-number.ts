/**
 * toogle-row-number.ts — Per-table `showRowNumbers` commands.
 *
 * A table attribute of `null` inherits the Table extension option; any other
 * value is an explicit override for that table only.
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { PMNode } from '../../../pm/pm-guard';
import { findTableContext } from '../adapters/table-property-helper';
import { setTableAttribute } from './set-freeze-row-mode';

let option: boolean;

/**
 * Reads the row-number flag of a table, falling back to the extension default.
 *
 * @param {PMNode} table - Table node.
 * @param {boolean} fallback - Extension-level default.
 * @returns {boolean} Effective flag.
 * @hidden
 */
export function effectiveShowRowNumbers(table: PMNode, fallback: boolean): boolean {
    const value: unknown = table.attrs['showRowNumbers'];
    return typeof value === 'boolean' ? value : fallback;
}

/**
 * Creates `toggleRowNumbers`, which flips the row numbers of the table holding the selection.
 *
 * @param {boolean} defaultShow - Extension-level default used when the table has no explicit value.
 * @returns {PMCommandInternal<void>} The command.
 * @hidden
 */
export function createToggleRowNumbersCommand(defaultShow: boolean): PMCommandInternal<void> {
    option = defaultShow;
    return {
        name: 'toggleRowNumbers',
        meta: { label: 'Toggle Row Numbers', category: 'table', focusAfterDispatch: true },

        canExecute(ctx: PMCommandContext): boolean {
            return findTableContext(ctx.pmState) !== null;
        },

        execute(ctx: PMCommandContext): void {
            const found: { table: PMNode; tablePos: number } | null = findTableContext(ctx.pmState);
            if (found) {
                setTableAttribute(ctx, 'showRowNumbers', !effectiveShowRowNumbers(found.table, defaultShow));
            }
        }
    };
}

/**
 * toggleRowNumbersCommand — {@link createToggleRowNumbersCommand} with the default row-number setting.
 */
export const toggleRowNumbersCommand: PMCommandInternal<void> = createToggleRowNumbersCommand(option);
