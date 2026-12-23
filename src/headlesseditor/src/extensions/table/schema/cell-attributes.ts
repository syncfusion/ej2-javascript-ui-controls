/**
 * cell-attributes.ts — The attribute set shared by `tableCell` and
 * `tableHeader`.
 *
 * A tableHeader is the semantic equivalent of a tableCell rendered as `<th>`;
 * prosemirror-tables' toggleHeaderRow / toggleHeaderColumn commands swap one
 * for the other. They therefore MUST expose the same attributes, otherwise a
 * cell that is toggled to a header would lose attributes it had while it was
 * a body cell.
 *
 * Keeping the list in one place guarantees that invariant.
 *
 * `colwidth` is `number[]` because that is prosemirror-tables' column-resize
 * contract: the resizer reads `colwidth[w]` as a pixel width and throws a
 * TypeError for any other shape.
 */
import type { AttributeDefinition } from '../../../core/schema/types/attribute-definition';

/**
 * The attributes every table cell and table header exposes.
 */
export const tableCellAttributes: AttributeDefinition[] = [
    { name: 'colspan',         type: 'number', default: 1 } as AttributeDefinition,
    { name: 'rowspan',         type: 'number', default: 1 } as AttributeDefinition,
    { name: 'colwidth',        type: 'number[]', default: null } as AttributeDefinition,
    {
        name: 'align',
        type: 'enum',
        default: null,
        values: ['left', 'center', 'right', 'justify']
    } as AttributeDefinition,
    {
        name: 'verticalAlign',
        type: 'enum',
        default: null,
        values: ['top', 'middle', 'bottom']
    } as AttributeDefinition,
    { name: 'backgroundColor', type: 'string', default: null } as AttributeDefinition,
    { name: 'color',           type: 'string', default: null } as AttributeDefinition,
    { name: 'borderColor',     type: 'string', default: null } as AttributeDefinition,
    { name: 'width',           type: 'string', default: null } as AttributeDefinition,
    { name: 'height',          type: 'string', default: null } as AttributeDefinition,
    { name: 'padding',         type: 'string', default: null } as AttributeDefinition,
    { name: 'borderWidth',     type: 'string', default: null } as AttributeDefinition,
    {
        name: 'borderStyle',
        type: 'enum',
        default: null,
        values: ['none', 'solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'hidden']
    } as AttributeDefinition
];
