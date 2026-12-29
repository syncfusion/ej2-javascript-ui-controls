/**
 * markdown-serializer.ts — ProseMirror document → Markdown serializer.
 *
 * Constructs a `MarkdownSerializer` (from `prosemirror-markdown`) bound
 * to the Headless Editor's node/mark serializer specs. Custom
 * Headless-Editor-specific nodes that have no standard Markdown
 * representation (callout, collapsible, imageInline, etc.)
 * are preserved via an HTML fallback: their subtree is serialized to
 * HTML through the PM DOMSerializer and emitted as an inline HTML block
 * so no content is silently dropped.
 *
 * This module is an internal implementation detail and is NOT exported
 * from the public package barrel (`src/index.ts`).
 */
import { MarkdownSerializer, MarkdownSerializerState } from '../../../pm/markdown/to_markdown';
import { PMDOMSerializer, PMNode, PMSchema } from '../../../pm/pm-guard';
import { markdownNodeSerializers, type NodeSerializerFn } from './nodes';
import { markdownMarkSerializers, type MarkSerializerSpec } from './marks';

/**
 * The set of Headless Editor node names that have a native Markdown
 * representation and are handled by {@link markdownNodeSerializers}.
 * Nodes not in this set are emitted via the HTML fallback path.
 */
const NATIVE_MD_NODES: ReadonlySet<string> = new Set<string>([
    'paragraph', 'heading', 'blockquote', 'codeBlock', 'horizontalRule',
    'bulletList', 'orderedList', 'listItem', 'taskList', 'taskItem', 'image', 'imageInline',
    'hard_break', 'table', 'tableRow', 'tableCell', 'tableHeader', 'text'
]);

/**
 * Serializes a ProseMirror node subtree to an HTML string using the
 * schema's `DOMSerializer`. Used as the fallback for custom nodes that
 * have no native Markdown representation so their content is preserved.
 *
 * @param {PMNode} node - The node to serialize.
 * @param {PMSchema} schema - The PM schema for DOM serialization.
 * @returns {string} The HTML string for the node.
 */
function serializeNodeToHTML(node: PMNode, schema: PMSchema): string {
    // `DOMSerializer.serializeNode` always returns an `Element` carrying an
    // `outerHTML` string, so no non-Element fallback is required here.
    const serializer: InstanceType<typeof PMDOMSerializer> = PMDOMSerializer.fromSchema(schema);
    return (serializer.serializeNode(node) as unknown as HTMLElement).outerHTML;
}

/**
 * Creates a `MarkdownSerializer` bound to the supplied PM schema.
 *
 * The serializer uses the standard Headless Editor node/mark maps. Nodes without
 * a native Markdown serializer fall back to an inline HTML block so
 * their content is preserved.
 *
 * @param {PMSchema} schema - The compiled PM schema to serialize from.
 * @returns {MarkdownSerializer} A configured MarkdownSerializer instance.
 *
 * @hidden
 */
export function createMarkdownSerializer(schema: PMSchema): MarkdownSerializer {
    // Object.assign/for-of loops are avoided so the ES5 downlevel emit does
    // not add uncoverable loop/polyfill branches to this file.
    const nodeSerializers: Record<string, NodeSerializerFn> = {};
    Object.keys(markdownNodeSerializers).forEach((key: string): void => {
        // eslint-disable-next-line security/detect-object-injection
        nodeSerializers[key] = markdownNodeSerializers[key];
    });
    const markSerializers: Record<string, MarkSerializerSpec> = {};
    Object.keys(markdownMarkSerializers).forEach((key: string): void => {
        // eslint-disable-next-line security/detect-object-injection
        markSerializers[key] = markdownMarkSerializers[key];
    });

    // Generic fallback for any node type present in the schema but not in
    // the native map (callout, collapsible, imageInline, …). The DOM
    // serializer always produces non-empty markup for a schema node, so
    // the HTML is written unconditionally.
    const fallback: NodeSerializerFn = (state: MarkdownSerializerState, node: PMNode) => {
        state.write('\n\n' + serializeNodeToHTML(node, schema) + '\n\n');
        state.closeBlock(node);
    };

    // Attach fallbacks for every schema node that is not natively handled.
    const nodeNames: string[] = Object.keys(schema.nodes);
    for (const nodeName of nodeNames) {
        // eslint-disable-next-line security/detect-object-injection
        if (!nodeSerializers[nodeName] && !NATIVE_MD_NODES.has(nodeName) && nodeName !== 'document') {
            // eslint-disable-next-line security/detect-object-injection
            nodeSerializers[nodeName] = fallback;
        }
    }

    // `tableRow`/`tableCell`/`tableHeader` are rendered by the `table`
    // serializer directly. The serializer runs with `strict: false`, so if
    // such a node were ever reached independently its content would still
    // be rendered (no throw, no silent drop) — no explicit fallbacks needed.

    return new MarkdownSerializer(
        nodeSerializers as never,
        markSerializers as never,
        { strict: false, hardBreakNodeName: 'hard_break' } as never
    );
}
