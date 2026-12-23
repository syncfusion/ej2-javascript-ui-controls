/**
 * row-node.ts — NodeDefinition for the 'tableRow' node type.
 *
 * A tableRow holds tableCell or tableHeader nodes. A row may hold none: when
 * a merged cell spans down through a row, prosemirror-tables removes every
 * cell of that row (its own `(cell | header_cell)*` row content), and a
 * stricter rule would make ProseMirror refill the row with a stray cell.
 * Both types must be permitted so that toggleHeaderRow / toggleHeaderColumn
 * can swap cell types without violating the content constraint.
 */
import type { NodeDefinition } from '../../../core/schema/types/node-definition';
import type { AttributeDefinition } from '../../../core/schema/types/attribute-definition';
import { NodeContent } from '../../../core/schema/types/content-expression';

/**
 * NodeDefinition for the `tableRow` node.
 *
 * Content: zero or more `tableCell` or `tableHeader` nodes.
 * Attributes:
 *   - `isHeader` {boolean} — the row is classified as a Header Row (default false).
 *     Independent of `table.headerColumns`.
 */
export const tableRowNodeDef: NodeDefinition = {
    name: 'tableRow',
    group: 'container',
    attrs: [
        { name: 'isHeader', type: 'boolean', default: false } as AttributeDefinition
    ],
    content: NodeContent.choice(
        NodeContent.node('tableCell'),
        NodeContent.node('tableHeader')
    ).zeroOrMore()
};
