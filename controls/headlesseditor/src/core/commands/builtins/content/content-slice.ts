/**
 * content-slice.ts — Shared content → ProseMirror slice conversion for
 * `insertContent` and `insertContentAt`.
 *
 * Input interpretation (explicit, not heuristic beyond the leading `<`):
 * - string whose trimmed value starts with `<` → HTML. Sanitized with the
 *   clipboard sanitizer, then parsed with the schema DOMParser so open
 *   start/end are preserved (inline fragments stay inline).
 * - any other string → Markdown when it carries Markdown signals (parsed
 *   with the same parser as `setMarkdown`); otherwise plain text. Newlines
 *   become hard breaks when that node is in the schema; otherwise they
 *   become spaces. Never parsed as HTML.
 * - object / array → schema JSON (`EditorNode`, `EditorNode[]`, or a
 *   `DocumentRoot`). Mapped through NodeMapper. Unknown types throw.
 *
 * PM boundary: allowed inside src/commands/builtins/.
 */
import { EditorNode, DocumentRoot } from '../../../model/editor-node';
import { NodeMapper } from '../../../../pm/adapters/node-mapper';
import { sanitizeClipboardHTML } from '../../../../pm/adapters/clipboard/sanitizer';
import { normalizeBlockContainerDom } from '../../../../pm/adapters/clipboard/html-normalizer';
import { PMDOMParser, PMFragment, PMNode, PMNodeType, PMSchema, PMSlice } from '../../../../pm/pm-guard';
import { looksLikeMarkdown, markdownToSlice } from '../../../../extensions/markdown/paste/markdown-paste';

/**
 * A value accepted by `insertContent` / `insertContentAt`.
 *
 * Strings are either HTML (trimmed value starts with `<`) or plain text.
 * Objects are schema nodes; a `type: 'document'` node contributes its children.
 */
export type InsertableContent = string | EditorNode | DocumentRoot | readonly EditorNode[];

/**
 * True when a string must be parsed as HTML rather than inserted as text.
 *
 * The rule is deliberate and documented: only a trimmed leading `<` selects
 * the HTML pipeline. `a < b` and `1 < 2` stay plain text.
 *
 * @param {string} value - The raw string argument.
 * @returns {boolean} `true` when the HTML parser should be used.
 * @hidden
 */
export function isHtmlContentString(value: string): boolean {
    return value.trim().startsWith('<');
}

/**
 * Converts insertable content into a slice that can be placed with
 * `tr.replaceRange`.
 *
 * Throws when the content cannot be mapped or parsed. Callers treat that as
 * a rejection (no dispatch).
 *
 * @param {InsertableContent} content - HTML, plain text, or schema JSON.
 * @param {PMSchema} schema - The live editor schema.
 * @returns {PMSlice} A slice ready for `replaceRange`.
 * @hidden
 */
export function createContentSlice(content: InsertableContent, schema: PMSchema): PMSlice {
    if (typeof content === 'string') {
        if (isHtmlContentString(content)) {
            return parseHtmlSlice(content, schema);
        }
        const mdSlice: PMSlice | null = markdownSlice(content, schema);
        if (mdSlice) {
            return mdSlice;
        }
        return plainTextSlice(content, schema);
    }
    return jsonSlice(content, schema);
}

/**
 * Parses a non-HTML string as Markdown when it carries Markdown signals.
 *
 * Uses the same detection (`looksLikeMarkdown`) and parser (`markdownToSlice`)
 * as clipboard paste, so `insertContent`/`insertContentAt` accept the same
 * Markdown subset as `setMarkdown`. Returns `null` when the text is not
 * Markdown — the caller then falls back to plain text.
 *
 * @param {string} text - Non-HTML string content.
 * @param {PMSchema} schema - The live editor schema.
 * @returns {PMSlice | null} The parsed slice, or `null` when not Markdown.
 * @hidden
 */
function markdownSlice(text: string, schema: PMSchema): PMSlice | null {
    if (!looksLikeMarkdown(text)) {
        return null;
    }
    return markdownToSlice(text, schema);
}

/**
 * Parses sanitized HTML into a slice, preserving open inline edges.
 *
 * @param {string} html - Raw HTML (sanitized before parse).
 * @param {PMSchema} schema - The live editor schema.
 * @returns {PMSlice} The parsed slice.
 * @hidden
 */
function parseHtmlSlice(html: string, schema: PMSchema): PMSlice {
    const sanitized: string = sanitizeClipboardHTML(html);
    const body: HTMLElement = new window.DOMParser().parseFromString(sanitized, 'text/html').body;
    // Same structure normalization as setContent and paste (block containers).
    normalizeBlockContainerDom(body, schema);
    const parser: PMDOMParser = PMDOMParser.fromSchema(schema);
    const slice: PMSlice = parser.parseSlice(body);
    // parseSlice opens both edges so a fragment can join the surrounding
    // inline context. A body whose children are all elements is block markup
    // (`<p>Next</p>`), and those edges must stay closed or the block merges
    // into the current paragraph. Mixed or text-only bodies stay open so
    // `<strong>x</strong>` remains an inline fragment.
    if (isBlockMarkup(body)) {
        // parseSlice wraps a heading or list in an open paragraph. Close the
        // slice and keep only the block nodes, or the heading is inserted as
        // text inside the current paragraph.
        const blocks: PMNode[] = [];
        slice.content.forEach((node: PMNode): void => {
            if (!node.isText && !node.isInline) {
                blocks.push(node);
            }
        });
        if (blocks.length > 0) {
            return new PMSlice(PMFragment.fromArray(blocks), 0, 0);
        }
        return new PMSlice(slice.content, 0, 0);
    }
    return slice;
}

/**
 * Tags that are blocks in the editor schema. `getComputedStyle` is empty in a
 * document with no style sheet, so the tag name is the reliable signal.
 */
const BLOCK_TAGS: readonly string[] = [
    'P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
    'BLOCKQUOTE', 'PRE', 'UL', 'OL', 'LI', 'TABLE', 'HR', 'FIGURE'
];

/**
 * True when every element child of the parsed body is a block element.
 *
 * Text nodes are ignored. A body with no element children is not block markup,
 * so an inline fragment such as `<strong>x</strong>` stays open.
 *
 * @param {Element} body - The parsed HTML body.
 * @returns {boolean} `true` when the markup is a block fragment.
 * @hidden
 */
function isBlockMarkup(body: Element): boolean {
    const children: HTMLCollection = body.children;
    if (children.length === 0) {
        return false;
    }
    for (let i: number = 0; i < children.length; i++) {
        const child: Element = children.item(i) as Element;
        if (BLOCK_TAGS.indexOf(child.tagName) === -1) {
            return false;
        }
    }
    return true;
}

/**
 * Builds a closed text slice. Newlines become hard breaks when available.
 *
 * @param {string} text - Plain text. May be empty.
 * @param {PMSchema} schema - The live editor schema.
 * @returns {PMSlice} A slice of text and optional hard-break nodes.
 * @hidden
 */
function plainTextSlice(text: string, schema: PMSchema): PMSlice {
    if (text.length === 0 || text.trim().length === 0) {
        return PMSlice.empty;
    }
    // Extensions register `hard_break`; the command-fixture schema uses `hardBreak`.
    const hardBreak: PMNodeType = schema.nodes.hard_break || schema.nodes.hardBreak;
    const textType: PMNodeType = schema.nodes.text || schema.nodes.text_node;
    if (!textType) {
        throw new Error('insertContent: schema has no text node.');
    }
    // A trailing newline does not start another line. `a\nb\nc\n` is three
    // lines, not a hard break with nothing after it.
    const normalized: string = text.replace(/(?:\r\n|\r|\n)$/, '');
    const lines: string[] = normalized.split(/\r\n|\r|\n/);
    const nodes: PMNode[] = [];
    let index: number = 0;
    for (const line of lines) {
        if (index > 0) {
            if (hardBreak) {
                nodes.push(hardBreak.create());
            } else if (nodes.length > 0 && nodes[nodes.length - 1].isText) {
                const previous: PMNode = nodes.pop() as PMNode;
                nodes.push(textType.schema.text((previous.text as string) + ' ' + line));
                index += 1;
                continue;
            } else {
                nodes.push(textType.schema.text(' ' + line));
                index += 1;
                continue;
            }
        }
        if (line.length > 0) {
            nodes.push(textType.schema.text(line));
        }
        index += 1;
    }
    if (nodes.length === 0) {
        return PMSlice.empty;
    }
    return new PMSlice(PMFragment.fromArray(nodes), 0, 0);
}

/**
 * Maps schema JSON into a slice. A document root contributes its children so
 * callers can pass either a fragment or a full document root.
 *
 * @param {Object} content - An EditorNode, a document root, or an array of EditorNodes.
 * @param {PMSchema} schema - The live editor schema.
 * @returns {PMSlice} A closed slice of the mapped nodes.
 * @hidden
 */
function jsonSlice(content: EditorNode | DocumentRoot | readonly EditorNode[], schema: PMSchema): PMSlice {
    const nodes: EditorNode[] = normalizeJsonNodes(content);
    if (nodes.length === 0) {
        return PMSlice.empty;
    }
    const pmNodes: PMNode[] = nodes.map((node: EditorNode) => NodeMapper.toPMNode(node, schema));
    return new PMSlice(PMFragment.fromArray(pmNodes), 0, 0);
}

/**
 * Flattens a JSON argument into the nodes that should be inserted.
 *
 * @param {Object} content - An EditorNode, a document root, or an array of EditorNodes.
 * @returns {EditorNode[]} Nodes to map. Empty when there is nothing to insert.
 * @hidden
 */
function normalizeJsonNodes(content: EditorNode | DocumentRoot | readonly EditorNode[]): EditorNode[] {
    if (Array.isArray(content)) {
        return content as EditorNode[];
    }
    if (content && typeof content === 'object' && (content as EditorNode).type === 'document') {
        return ((content as DocumentRoot).children ?? []) as EditorNode[];
    }
    if (content && typeof content === 'object' && typeof (content as EditorNode).type === 'string') {
        return [content as EditorNode];
    }
    throw new Error('insertContent: content must be a string, an EditorNode, or an array of EditorNodes.');
}
