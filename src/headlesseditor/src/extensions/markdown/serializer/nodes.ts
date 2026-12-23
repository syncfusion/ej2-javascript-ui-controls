/**
 * nodes.ts — ProseMirror node → Markdown serializer specs.
 *
 * Maps each Headless Editor block node to a `MarkdownSerializer` node
 * function. Node names follow the Headless schema (`paragraph`,
 * `heading`, `bulletList`, etc.) — this is the serialization-side
 * counterpart to `parser/tokens.ts`.
 *
 * Custom Headless-Editor-specific nodes that have no standard Markdown
 * representation (callout, collapsible, imageInline) are
 * emitted via an HTML-fallback serializer (see `markdown-serializer.ts`)
 * so their content is preserved rather than silently dropped.
 */
import type { MarkdownSerializerState } from '../../../pm/markdown/to_markdown';
import { PMNode } from '../../../pm/pm-guard';

/**
 * The type of a node serializer function accepted by `MarkdownSerializer`.
 *
 * @hidden
 */
export type NodeSerializerFn = (
    state: MarkdownSerializerState,
    node: PMNode,
    parent: PMNode,
    index: number
) => void;

/**
 * Reads a string attribute from a PM node safely.
 *
 * @param {PMNode} node - The node to read from.
 * @param {string} key - The attribute key.
 * @returns {string} The attribute value coerced to a string.
 */
function attrStr(node: PMNode, key: string): string {
    // eslint-disable-next-line security/detect-object-injection
    const value: unknown = node.attrs[key];
    return typeof value === 'string' ? value : '';
}

/**
 * Reads a number attribute from a PM node safely.
 *
 * @param {PMNode} node - The node to read from.
 * @param {string} key - The attribute key.
 * @param {number} fallback - Fallback when the value is not a number.
 * @returns {number} The attribute value.
 */
function attrNum(node: PMNode, key: string, fallback: number): number {
    // eslint-disable-next-line security/detect-object-injection
    const value: unknown = node.attrs[key];
    return typeof value === 'number' ? value : fallback;
}

/**
 * Serializes a table cell into a single Markdown line.
 *
 * Markdown tables cannot contain block structure, so paragraph wrappers and
 * hard breaks are flattened. Marks (bold, italic, code, link) are rendered
 * through the serializer state so inline formatting survives export. Pipe
 * characters are escaped so they do not split the cell.
 *
 * @param {MarkdownSerializerState} state - The active serializer state.
 * @param {PMNode} node - The table cell node.
 * @returns {string} The flattened, pipe-escaped cell Markdown.
 */
function cellMarkdown(state: MarkdownSerializerState, node: PMNode): string {
    const inlineNodes: PMNode[] = [];
    node.descendants((child: PMNode): boolean => {
        if (child.isText) {
            inlineNodes.push(child);
            return false;
        }
        if (child.isInline && child.type.name !== 'hard_break') {
            inlineNodes.push(child);
            return false;
        }
        return true;
    });
    const paragraphType: { create: (attrs: null, content: PMNode[]) => PMNode } | undefined =
        node.type.schema.nodes['paragraph'] as { create: (attrs: null, content: PMNode[]) => PMNode } | undefined;
    if (!paragraphType || inlineNodes.length === 0) {
        return node.textContent.replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
    }
    // Flush any pending block separation (set by the previous node's
    // `closeBlock`) into the real output *before* capturing `out`.
    // Otherwise `renderInline` below consumes the pending `closed` state
    // and the captured segment is discarded, gluing the table to the
    // previous block (e.g. a code fence: "```| Header |").
    //
    // FRAGILITY: `stateOut.out` reaches into `MarkdownSerializerState`'s
    // private `out` buffer — it is not public API of `prosemirror-markdown`
    // and may move or be renamed in a future release of the package. The
    // dependency is pinned to 1.13.8 exactly so this access is verified at
    // install time; if the package is ever upgraded, re-verify this block
    // (and the table round-trip regression tests) first.
    state.write('');
    const stateOut: { out: string } = state as unknown as { out: string };
    const before: string = stateOut.out;
    state.renderInline(paragraphType.create(null, inlineNodes));
    const rendered: string = stateOut.out.slice(before.length);
    stateOut.out = before;
    return rendered.replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
}

/**
 * The node serializer map for the Headless Editor `MarkdownSerializer`.
 * Keys are Headless schema node names.
 *
 * @hidden
 */
export const markdownNodeSerializers: Record<string, NodeSerializerFn> = {
    paragraph(state: MarkdownSerializerState, node: PMNode): void {
        state.renderInline(node);
        state.closeBlock(node);
    },

    heading(state: MarkdownSerializerState, node: PMNode): void {
        const level: number = attrNum(node, 'level', 1);
        state.write(state.repeat('#', Math.max(1, Math.min(6, level))) + ' ');
        state.renderInline(node, false);
        state.closeBlock(node);
    },

    blockquote(state: MarkdownSerializerState, node: PMNode): void {
        state.wrapBlock('> ', null, node, () => state.renderContent(node));
    },

    codeBlock(state: MarkdownSerializerState, node: PMNode): void {
        const backticks: RegExpMatchArray | null = node.textContent.match(/`{3,}/gm);
        const fence: string = backticks ? backticks.sort().slice(-1)[0] + '`' : '```';
        // The Headless codeBlock defaults to `language: 'plaintext'`; that is
        // not a meaningful Markdown fence language, so omit it when unset.
        const lang: string = attrStr(node, 'language');
        state.write(fence + (lang && lang !== 'plaintext' ? lang : '') + '\n');
        state.text(node.textContent, false);
        state.write('\n');
        state.write(fence);
        state.closeBlock(node);
    },

    horizontalRule(state: MarkdownSerializerState, node: PMNode): void {
        state.write('---');
        state.closeBlock(node);
    },

    taskList(state: MarkdownSerializerState, node: PMNode): void {
        // The checkbox state lives on the `taskItem` (`checked` attribute), so
        // the marker is chosen per item: `[x] ` when checked, `[ ] ` otherwise.
        state.renderList(node, '  ', (i: number): string => {
            const item: PMNode = node.child(i);
            // GFM task-list syntax: a list marker plus the checkbox state,
            // e.g. `- [x] Done`. Without the `- ` prefix the item would
            // export as a bare paragraph and be lost on re-import.
            return (item.attrs['checked'] === true ? '- [x] ' : '- [ ] ');
        });
    },

    taskItem(state: MarkdownSerializerState, node: PMNode): void {
        state.renderContent(node);
    },

    bulletList(state: MarkdownSerializerState, node: PMNode): void {
        state.renderList(node, '  ', () => '- ');
    },

    orderedList(state: MarkdownSerializerState, node: PMNode): void {
        const start: number = attrNum(node, 'order', 1);
        const maxW: number = String(start + node.childCount - 1).length;
        const space: string = state.repeat(' ', maxW + 2);
        state.renderList(node, space, (i: number) => {
            const nStr: string = String(start + i);
            return state.repeat(' ', maxW - nStr.length) + nStr + '. ';
        });
    },

    listItem(state: MarkdownSerializerState, node: PMNode): void {
        state.renderContent(node);
    },

    image(state: MarkdownSerializerState, node: PMNode): void {
        const alt: string = attrStr(node, 'alt');
        const src: string = attrStr(node, 'src');
        const title: string = attrStr(node, 'title');
        state.write('![' + state.esc(alt) + '](' + src.replace(/[()]/g, '\\$&') +
            (title ? ' "' + title.replace(/"/g, '\\"') + '"' : '') + ')');
    },

    // The Headless schema has separate block (`image`) and inline
    // (`imageInline`) image nodes with identical attributes; both serialize
    // with the standard Markdown image syntax.
    imageInline(state: MarkdownSerializerState, node: PMNode, parent: PMNode, index: number): void {
        markdownNodeSerializers.image(state, node, parent, index);
    },

    // The schema node is named `hard_break` (Headless naming), not
    // `hardBreak`. Two trailing spaces + newline is the CommonMark form.
    'hard_break'(state: MarkdownSerializerState, node: PMNode, parent: PMNode, index: number): void {
        for (let i: number = index + 1; i < parent.childCount; i++) {
            if (parent.child(i).type !== node.type) {
                state.write('\\\n');
                return;
            }
        }
    },

    table(state: MarkdownSerializerState, node: PMNode): void {
        const rows: PMNode[] = [];
        node.forEach((row: PMNode) => rows.push(row));
        if (rows.length === 0) {
            return;
        }
        const headerRow: PMNode = rows[0];
        const colCount: number = headerRow.childCount;
        const cells: string[][] = [];
        for (const row of rows) {
            const rowCells: string[] = [];
            for (let c: number = 0; c < colCount; c++) {
                const cell: PMNode | undefined = row.child(c);
                rowCells.push(cell ? cellMarkdown(state, cell) : '');
            }
            cells.push(rowCells);
        }
        const widths: number[] = [];
        for (let c: number = 0; c < colCount; c++) {
            let w: number = 0;
            for (const row of cells) {
                // eslint-disable-next-line security/detect-object-injection
                const rowCell: string = row[c];
                if (rowCell.length > w) {
                    w = rowCell.length;
                }
            }
            widths.push(Math.max(3, w));
        }
        const renderRow: (row: string[], rowWidths: number[]) => string = (row: string[], rowWidths: number[]): string => {
            return '| ' + row.map((cell: string, i: number): string => {
                // eslint-disable-next-line security/detect-object-injection
                return cell + state.repeat(' ', rowWidths[i] - cell.length);
            }).join(' | ') + ' |';
        };
        state.write(renderRow(cells[0], widths));
        state.write('\n');
        state.write('| ' + widths.map((w: number) => state.repeat('-', w)).join(' | ') + ' |');
        state.write('\n');
        for (let r: number = 1; r < cells.length; r++) {
            // eslint-disable-next-line security/detect-object-injection
            state.write(renderRow(cells[r], widths));
            if (r < cells.length - 1) {
                state.write('\n');
            }
        }
        state.closeBlock(node);
    },

    // A mention serializes to its visible text (`@Manikandan`). Markdown has
    // no mention syntax, so the identity is not preserved; the node's own
    // `leafText` supplies the text so the configured trigger character is used.
    mention(state: MarkdownSerializerState, node: PMNode): void {
        const leafText: ((n: PMNode) => string) | undefined = (node.type.spec as { leafText?: (n: PMNode) => string }).leafText;
        const label: string = typeof node.attrs.label === 'string' ? node.attrs.label : '';
        state.text(leafText ? leafText(node) : '@' + label, true);
    },

    text(state: MarkdownSerializerState, node: PMNode): void {
        // `inAutolink` is an internal flag on the serializer state used by
        // the default link serializer; mirror the default text serializer.
        const stateAny: unknown = state;
        const inAutolink: boolean | undefined = (stateAny as { inAutolink?: boolean }).inAutolink;
        const nodeText: unknown = (node as unknown as { text?: string }).text;
        state.text(typeof nodeText === 'string' ? nodeText : '', !inAutolink);
    }
};
