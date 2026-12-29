/**
 * header-cell-node.ts — NodeDefinition for the 'tableHeader' node type.
 *
 * A tableHeader is the semantic equivalent of a tableCell but rendered as
 * `<th>`. prosemirror-tables' toggleHeaderRow / toggleHeaderColumn commands
 * swap tableCell ↔ tableHeader by replacing the node type, so this node MUST
 * exist in the schema for those commands to work.
 *
 * Mirrors tableCell exactly in structure so the same attribute allowlist
 * applies regardless of whether a cell has been toggled to a header:
 *   - Same content model  (block+)
 *   - Same attributes     (colspan, rowspan, colwidth, align, verticalAlign,
 *                          backgroundColor, color, borderColor, width, height,
 *                          padding, borderWidth, borderStyle)
 *   - tableRole resolved to 'header_cell' via NODE_PM_METADATA
 *   - isolating: true     via NODE_PM_METADATA
 */
import type { NodeDefinition } from '../../../core/schema/types/node-definition';
import { NodeContent } from '../../../core/schema/types/content-expression';
import { tableCellAttributes } from './cell-attributes';

export const tableHeaderNodeDef: NodeDefinition = {
    name: 'tableHeader',
    group: 'container',
    content: NodeContent.block().oneOrMore(),
    attrs: tableCellAttributes
};
