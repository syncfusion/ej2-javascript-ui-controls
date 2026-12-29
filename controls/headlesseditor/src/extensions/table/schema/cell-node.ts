/**
 * cell-node.ts — NodeDefinition for the 'tableCell' node type.
 *
 * A tableCell is a container for block-level content (paragraphs, headings, etc.).
 * Supports colspan/rowspan and a fixed allowlist of style attributes consumed
 * by prosemirror-tables' `setCellAttr` command.
 *
 * Attribute values are stored as plain strings in the schema (canonical form),
 * except for the `align` and `verticalAlign` enums. The command helpers in
 * `src/pm/adapters/table/table-property-helper.ts` accept either:
 *   - a canonical string (e.g. `'75%'`, `'40px'`, `'auto'`, `'#fff'`)
 *   - an object form (e.g. `{ value: 75, unit: '%' }`) which is normalised
 *     to the canonical string before being written to the node.
 * The `colwidth` attribute is preserved unchanged — it belongs to
 * prosemirror-tables' column-resize contract and is NOT a general cell-width.
 */
import type { NodeDefinition } from '../../../core/schema/types/node-definition';
import { NodeContent } from '../../../core/schema/types/content-expression';
import { tableCellAttributes } from './cell-attributes';

/**
 * NodeDefinition for the `tableCell` node.
 *
 * Content: one or more block-level nodes.
 *
 * Attributes (the shared cell attribute set — this node and `tableHeader`
 * expose the same list, so `setCellAttributes` can target either type
 * uniformly; see `cell-attributes.ts`):
 *   - `colspan`         {number} — columns spanned (default 1)
 *   - `rowspan`         {number} — rows spanned (default 1)
 *   - `colwidth`        {number[]} — column widths in pixels, as expected by
 *                        prosemirror-tables' column-resize contract (default null)
 *   - `align`           {enum}   — 'left' | 'center' | 'right' | 'justify' (default null)
 *   - `verticalAlign`   {enum}   — 'top'  | 'middle' | 'bottom' (default null)
 *   - `backgroundColor` {string} — CSS color (default null)
 *   - `color`           {string} — CSS color (default null)
 *   - `borderColor`     {string} — CSS color (default null)
 *   - `width`           {string} — canonical CSS width, e.g. '120px' | '50%' | 'auto' (default null)
 *   - `height`          {string} — canonical CSS height (default null)
 *   - `padding`         {string} — CSS padding shorthand (default null)
 *   - `borderWidth`     {string} — CSS border-width shorthand (default null)
 *   - `borderStyle`     {enum}   — 'none' | 'solid' | 'dashed' | 'dotted' | 'double' |
 *                                  'groove' | 'ridge' | 'inset' | 'outset' | 'hidden' (default null)
 */
export const tableCellNodeDef: NodeDefinition = {
    name: 'tableCell',
    group: 'container',
    content: NodeContent.block().oneOrMore(),
    attrs: tableCellAttributes
};
