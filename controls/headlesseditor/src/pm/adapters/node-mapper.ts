import { PMSchema, PMNode, PMMark } from '../pm-guard';
import { EditorNode, TextNode } from '../../core/model/editor-node';
import { Mark } from '../../core/model/mark';
import { PMMarkType, PMNodeType } from '../pm-guard';

/** The JSON-omission flags carried on a raw attribute spec. */
interface IOmitSpec {
    omitWhenNull?: boolean;
    omitWhenDefault?: boolean;
    default?: unknown;
}

/**
 * NodeMapper — converts individual EditorNode ↔ ProseMirror Node.
 *
 * Syncfusion nodes carry no persistent id; identity is the tree position.
 * Marks are mapped between Syncfusion and PM representations.
 */
export class NodeMapper {
    /**
     * Converts a Syncfusion EditorNode to a ProseMirror Node.
     *
     * @param {EditorNode} node - The Syncfusion editor node to convert.
     * @param {PMSchema} schema - The PM schema used to resolve node and mark types.
     * @returns {PMNode} The corresponding ProseMirror node.
     */
    public static toPMNode(node: EditorNode, schema: PMSchema): PMNode {
        const nodeType: PMNodeType = schema.nodes[node.type];
        if (!nodeType) {
            throw new Error(`NodeMapper: unknown node type "${node.type}" in schema.`);
        }

        const attrs: Record<string, unknown> = { ...node.attrs };

        // Text node — no recursive children, just content as text with marks
        if (node.type === 'text') {
            const textNode: TextNode = node as TextNode;
            const pmMarks: PMMark[] = (textNode.marks ?? []).map((m: Mark) => {
                const markType: PMMarkType = schema.marks[m.type];
                if (!markType) {
                    throw new Error(`NodeMapper: unknown mark type "${m.type}" in schema.`);
                }
                return markType.create((m.attrs ?? {}) as Parameters<PMMarkType['create']>[0]);
            });
            return schema.text(textNode.text, pmMarks);
        }

        const children: PMNode[] = (node.children ?? []).map(
            (child: EditorNode) => NodeMapper.toPMNode(child, schema)
        );

        return nodeType.create(attrs as Parameters<PMNodeType['create']>[0], children);
    }

    /**
     * Converts a ProseMirror Node to a Syncfusion EditorNode.
     *
     * @param {PMNode} pmNode - The ProseMirror node to convert.
     * @returns {EditorNode} The corresponding Syncfusion editor node.
     */
    public static fromPMNode(pmNode: PMNode): EditorNode {
        // Text node
        if (pmNode.isText) {
            const marks: Mark[] = (pmNode.marks ?? []).map((m: PMMark) => ({
                type: m.type.name,
                attrs: NodeMapper.copyAttrs(m.attrs, m.type.spec.attrs)
            }));
            const textNode: TextNode = {
                type: 'text',
                text: pmNode.text,
                attrs: {},
                children: [],
                marks
            };
            return textNode;
        }

        // Collect attrs
        const attrs: Record<string, unknown> = NodeMapper.copyAttrs(pmNode.attrs, pmNode.type.spec.attrs);

        // Recursively convert children
        const children: EditorNode[] = [];
        pmNode.forEach((child: PMNode) => {
            children.push(NodeMapper.fromPMNode(child));
        });

        return {
            type: pmNode.type.name,
            attrs,
            children,
            marks: []
        };
    }

    /**
     * Copies node or mark attributes for the document JSON, leaving out
     * attributes whose spec sets `omitWhenNull` while their value is `null`, and
     * attributes whose spec sets `omitWhenDefault` while their value equals the default.
     *
     * @param {Object} pmAttrs - The ProseMirror attributes.
     * @param {Object} attrSpecs - The raw attribute specs of the node or mark type.
     * @returns {Object} The attributes to expose.
     */
    private static copyAttrs(
        pmAttrs: Readonly<Record<string, unknown>> | null | undefined,
        attrSpecs: Readonly<Record<string, unknown>> | null | undefined
    ): Record<string, unknown> {
        const attrs: Record<string, unknown> = {};
        if (!pmAttrs) {
            return attrs;
        }
        for (const key of Object.keys(pmAttrs)) {
            const value: unknown = pmAttrs[key as string];
            const spec: IOmitSpec | undefined = attrSpecs
                ? attrSpecs[key as string] as IOmitSpec | undefined
                : undefined;
            if (value === null && spec && spec.omitWhenNull) {
                continue;
            }
            if (spec && spec.omitWhenDefault && value === spec.default) {
                continue;
            }
            attrs[key as string] = value;
        }
        return attrs;
    }
}
