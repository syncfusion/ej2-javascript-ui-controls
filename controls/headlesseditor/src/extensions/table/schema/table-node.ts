/**
 * table-node.ts — NodeDefinition for the 'table' node type.
 *
 * The table node is a block-level container for tableRow nodes.
 * Structural dimensions are derived at runtime via TableMap. Style attributes
 * are stored canonically as strings (e.g. '100%', '8px', '#fff', 'solid') and
 * are emitted as inline `style` declarations plus, for `cellPadding` /
 * `cellSpacing`, as the legacy HTML `cellpadding` / `cellspacing` attributes
 * (deprecated in HTML5 but preserved for round-trip compatibility).
 */
import type { NodeDefinition } from '../../../core/schema/types/node-definition';
import type { AttributeDefinition } from '../../../core/schema/types/attribute-definition';
import { NodeContent } from '../../../core/schema/types/content-expression';

/**
 * NodeDefinition for the `table` node.
 *
 * Content: one or more `tableRow` nodes.
 *
 * Attributes:
 *   - `width`           {string} — canonical CSS width, e.g. '120px' | '50%' | 'auto' (default null)
 *   - `backgroundColor` {string} — CSS color (default null)
 *   - `cellPadding`     {string} — CSS padding shorthand for cells (default null)
 *   - `cellSpacing`     {string} — CSS border-spacing value (default null)
 *   - `borderColor`     {string} — CSS color (default null)
 *   - `borderWidth`     {string} — CSS border-width shorthand (default null)
 *   - `borderStyle`     {enum}   — 'none' | 'solid' | 'dashed' | 'dotted' | 'double' |
 *                                  'groove' | 'ridge' | 'inset' | 'outset' | 'hidden' (default null)
 *   - `headerColumns`   {number[]} — zero-based logical columns classified as Header Columns;
 *                                  `null` when there are none (default null). Independent of
 *                                  `tableRow.isHeader`; a cell is a `tableHeader` when any row or
 *                                  column it covers is classified as Header.
 *   - `freezeRowMode`   {enum}   — 'pushOff' | 'none' (default 'none'; see {@link createTableNodeDef})
 *   - `showRowNumbers`  {boolean} — (default false; see {@link createTableNodeDef})
 */
export const tableNodeDef: NodeDefinition = {
    name: 'table',
    group: 'block',
    content: NodeContent.node('tableRow').oneOrMore(),
    attrs: [
        { name: 'width',           type: 'string', default: null } as AttributeDefinition,
        { name: 'backgroundColor', type: 'string', default: null } as AttributeDefinition,
        { name: 'cellPadding',     type: 'string', default: null } as AttributeDefinition,
        { name: 'cellSpacing',     type: 'string', default: null } as AttributeDefinition,
        { name: 'borderColor',     type: 'string', default: null } as AttributeDefinition,
        { name: 'borderWidth',     type: 'string', default: null } as AttributeDefinition,
        {
            name: 'borderStyle',
            type: 'enum',
            default: null,
            values: ['none', 'solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'hidden']
        } as AttributeDefinition,
        { name: 'headerColumns',   type: 'number[]', default: null } as AttributeDefinition,
        { name: 'freezeRowMode',   type: 'enum', default: 'none', values: ['pushOff', 'none'] } as AttributeDefinition,
        { name: 'showRowNumbers',  type: 'boolean', default: false } as AttributeDefinition
    ]
};

/**
 * Table node definition whose `freezeRowMode` / `showRowNumbers` defaults are the Table extension's
 * configured options, so every newly created table (command, HTML, JSON, paste) starts with concrete values.
 *
 * @param {string} freezeRowMode - Configured `freezeRowMode` option; anything but `'pushOff'` means `'none'`.
 * @param {boolean} showRowNumbers - Configured `showRowNumbers` option.
 * @returns {NodeDefinition} The table node definition.
 * @hidden
 */
export function createTableNodeDef(freezeRowMode: unknown, showRowNumbers: unknown): NodeDefinition {
    const freeze: string = freezeRowMode === 'pushOff' ? 'pushOff' : 'none';
    const numbers: boolean = showRowNumbers === true;
    return {
        ...tableNodeDef,
        attrs: (tableNodeDef.attrs).map((attr: AttributeDefinition): AttributeDefinition => {
            if (attr.name === 'freezeRowMode') { return { ...attr, default: freeze } as AttributeDefinition; }
            if (attr.name === 'showRowNumbers') { return { ...attr, default: numbers } as AttributeDefinition; }
            return attr;
        })
    };
}
