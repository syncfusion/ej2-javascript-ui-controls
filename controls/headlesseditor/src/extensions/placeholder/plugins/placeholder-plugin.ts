import { PMPlugin, PMPluginKey, PMEditorState, PMTransaction, PMNode, PMDecoration, PMDecorationSet, PMResolvedPos } from '../../../pm/pm-guard';
import { TABLE_ACTIVE_CELL_META_KEY } from '../../table/table-constants';

export interface PlaceholderContext {
    nodeType: string;
}

export interface PlaceholderPluginOptions {
    placeholder: string | ((context: PlaceholderContext) => string) | null;
    emptyNodeClass: string | ((context: PlaceholderContext) => string);
    emptyEditorClass: string;
    dataAttribute: string;
    showOnlyCurrent: boolean;
    showOnlyWhenEditable: boolean;
    includeChildren?: boolean;
    readOnly?: boolean;
    showOnlyWhenEditorEmpty?: boolean;
    /**
     * Runtime per-node-type placeholders set through the storage API. A string
     * replaces the global placeholder for that node type; `null` passed to the
     * storage API deletes the override and restores the global fallback.
     *
     * @hidden
     */
    nodeOverrides?: Record<string, string | null>;
}
const PLACEHOLDER_PLUGIN_KEY: PMPluginKey = new PMPluginKey('placeholder');

/**
 * Transaction meta key that forces the placeholder decorations to be rebuilt.
 *
 * Used by the runtime placeholder update API: the option values change
 * without any document mutation, so the plugin needs an explicit signal to
 * recompute its decoration set.
 * @hidden
 */
export const PLACEHOLDER_REFRESH_META: string = 'placeholderRefresh';

/**
 * Resolves the placeholder text for one resolved node type.
 *
 * Precedence: a node-specific override, then the global placeholder callback,
 * then the global placeholder string. A `null` global placeholder yields
 * no placeholder (empty string).
 *
 * @param {PlaceholderPluginOptions} options - Live plugin options.
 * @param {string} nodeType - Resolved node-type identifier.
 * @returns {string} Placeholder text, or an empty string when none applies.
 * @hidden
 */
export function resolvePlaceholderText(options: PlaceholderPluginOptions, nodeType: string): string {
    const overrides: Record<string, string | null> | undefined = options.nodeOverrides;
    if (overrides && Object.prototype.hasOwnProperty.call(overrides, nodeType)) {
        return overrides[`${nodeType}`] ?? '';
    }
    if (options.placeholder === null) {
        return '';
    }
    if (typeof options.placeholder === 'function') {
        return options.placeholder({ nodeType });
    }
    return options.placeholder;
}

function isEditorEmpty(state: PMEditorState): boolean {
    return (
        state.doc.childCount === 1 &&
        state.doc.firstChild?.type.name === 'paragraph' &&
        state.doc.firstChild.content.size === 0
    );
}
function isNestedNode(state: PMEditorState, pos: number): boolean {
    return state.doc.resolve(pos).depth > 1;
}
function buildDecorations(state: PMEditorState, tr: PMTransaction, options: PlaceholderPluginOptions): PMDecorationSet {
    if (options.showOnlyWhenEditable && options.readOnly) {
        return PMDecorationSet.create(state.doc, []);
    }
    const editorIsEmpty: boolean = isEditorEmpty(state);
    if (options.showOnlyWhenEditorEmpty && !editorIsEmpty) {
        return PMDecorationSet.create(state.doc, []);
    }
    const decorations: PMDecoration[] = [];
    // The "current node" anchor. Progressive Ctrl+A table selection stamps the
    // sequence's origin cell on the transaction via `table-active-cell` (its
    // row/table stage CellSelections anchor at range edges and cannot record
    // where the caret was), so prefer that meta; every other selection keeps
    // the original `selection.from` anchor.
    const activeCellMeta: unknown = tr.getMeta(TABLE_ACTIVE_CELL_META_KEY);
    const anchor: number = typeof activeCellMeta === 'number' && activeCellMeta >= 0
        ? (activeCellMeta as number) + 1
        : state.selection.from;
    state.doc.descendants(
        (node: PMNode, pos: number): void => {
            // Placeholder only applies to text blocks.
            if (!node.isTextblock) {
                return;
            }
            // Only first node gets placeholder
            if (options.showOnlyWhenEditorEmpty && pos !== 0) {
                return;
            }
            if (!options.includeChildren && isNestedNode(state, pos)) {
                return;
            }
            // Skip non-empty nodes.
            if (node.textContent.length > 0) {
                return;
            }

            // Indented blocks never show a placeholder. The placeholder is
            // rendered as a widget at the start of the block, so on an indented
            // empty block it sat at the left margin instead of the indented
            // caret position and overlapped the indent offset. Hiding it
            // keeps the caret and hint from visually disagreeing.
            const indent: unknown = node.attrs?.indent;

            if (typeof indent === 'number' && indent > 0) {
                return;
            }
            // Only show placeholder on the current node.
            if (options.showOnlyCurrent) {
                const nodeStart: number = pos;
                const nodeEnd: number = pos + node.nodeSize - 1;
                const isCurrentNode: boolean = anchor >= nodeStart && anchor <= nodeEnd;
                if (!isCurrentNode) {
                    return;
                }
            }
            // Resolve the actual node type from the current node and its ancestors.
            // Precedence: nearest supported container ancestor wins over the
            // current textblock type. For heading nodes outside a supported
            // container, expand `heading` to `heading1..heading6` based on the
            // level attribute.
            let resolvedNodeType: string = node.type.name;
            const $pos: PMResolvedPos = state.doc.resolve(pos);
            // Resolve the nearest relevant ancestor.
            for (let d: number = $pos.depth; d > 0; d--) {
                const ancestor: PMNode = $pos.node(d);
                const ancestorName: string = ancestor.type.name;
                const ancestorSpec: { enablePlaceholderContainer?: unknown } =
                    (ancestor.type.spec as { enablePlaceholderContainer?: unknown }) || {};
                // Special case: list items map to their parent's list type so
                // the consumer can distinguish bullet vs. ordered lists, and
                // task lists. This must run before the generic container
                // predicate because a list item is a block that would
                // otherwise match on its own.
                //
                // - `listItem`  → `bulletList` or `orderedList`
                // - `taskItem`  → `taskList`
                //
                // A task item is its own container for the purpose of the
                // generic predicate, so without this mapping the resolved
                // type would be `taskItem` instead of `taskList`.
                if (ancestorName === 'listItem' || ancestorName === 'taskItem') {
                    const parent: PMNode = d > 0 ? $pos.node(d - 1) : null;
                    const parentName: string | undefined = parent?.type.name;
                    if (
                        parentName === 'bulletList' ||
                        parentName === 'orderedList' ||
                        parentName === 'taskList'
                    ) {
                        resolvedNodeType = parentName;
                    } else {
                        resolvedNodeType = ancestorName;
                    }
                    break;
                }
                // Explicit opt-out: a node whose NodeSpec sets
                // `enablePlaceholderContainer: false` is never selected as a
                // placeholder container. Ancestor traversal continues past
                // it so the nearest eligible outer ancestor can still match.
                if (ancestorSpec.enablePlaceholderContainer === false) {
                    continue;
                }
                // Explicit opt-in: a node whose NodeSpec sets
                // `enablePlaceholderContainer: true` is selected regardless of
                // whether it would qualify under the generic predicate
                // below (e.g. a textblock that should still influence
                // child placeholder resolution).
                if (ancestorSpec.enablePlaceholderContainer === true) {
                    resolvedNodeType = ancestorName;
                    break;
                }
                // Default predicate: a block node that is not a textblock
                // and is not the document root is a placeholder container.
                // This covers all built-in containers (blockquote, callout,
                // collapsibleHeader, collapsibleBody, tableCell,
                // tableHeader, taskItem) as well as any custom extension
                // that follows the same pattern (block group, block+
                // content). Structural nodes such as `table` and
                // `tableRow` are never direct ancestors of textblocks in
                // the schema, so they are never reached by this walk. The
                // `document` root is excluded by name. Nodes that are
                // textblocks (paragraph, heading, codeBlock) are excluded
                // by the !isTextblock check.
                if (
                    ancestor.type.isBlock &&
                    !ancestor.isTextblock &&
                    ancestorName !== 'document'
                ) {
                    resolvedNodeType = ancestorName;
                    break;
                }
            }
            if (resolvedNodeType === 'heading') {
                const levelAttr: unknown = node.attrs['level'];
                const level: number = typeof levelAttr === 'number' ? levelAttr : parseInt(String(levelAttr), 10);
                if (Number.isInteger(level) && level >= 1 && level <= 6) {
                    resolvedNodeType = `heading${level}`;
                }
            }
            const placeholderText: string = resolvePlaceholderText(options, resolvedNodeType);
            if (!placeholderText) {
                return;
            }
            const emptyNodeClass: string =
                typeof options.emptyNodeClass === 'function'
                    ? options.emptyNodeClass({
                        nodeType: resolvedNodeType
                    })
                    : options.emptyNodeClass;
            const editorIsEmpty: boolean = isEditorEmpty(state);
            const classes: string[] = [emptyNodeClass];
            if (editorIsEmpty) {
                classes.push(options.emptyEditorClass);
            }
            // For codeBlock and image, the NodeView may contain non-editable
            // elements or place contentDOM inside the outer wrapper. A node-level
            // decoration would position the placeholder incorrectly. Use a widget
            // at pos + 1 to place it inside the editable content area.
            //
            // WidgetType.eq compares widgets using their keys. Include the
            // placeholder text and classes in the key so changes create a new
            // widget instead of reusing one with stale attributes.
            if (node.type.name === 'codeBlock' || node.type.name === 'image') {
                const widget: HTMLElement = document.createElement('span');
                widget.className = 'e-placeholder-widget ' + classes.join(' ');
                widget.setAttribute(options.dataAttribute, placeholderText);
                widget.setAttribute('contenteditable', 'false');
                decorations.push(
                    PMDecoration.widget(pos + 1, widget, {
                        side: -1,
                        key: `placeholder-${resolvedNodeType}-${pos}-${placeholderText}-${classes.join(' ')}`
                    })
                );
            } else {
                decorations.push(
                    PMDecoration.node(
                        pos,
                        pos + node.nodeSize,
                        {
                            class: classes.join(' '),
                            [options.dataAttribute]: placeholderText
                        }
                    )
                );
            }

        }
    );
    return PMDecorationSet.create(state.doc, decorations);
}
export function createPlaceholderPlugin(options: PlaceholderPluginOptions): PMPlugin {
    return new PMPlugin({
        key: PLACEHOLDER_PLUGIN_KEY,
        state: {
            init(
                _: unknown,
                state: PMEditorState
            ): PMDecorationSet {
                return buildDecorations(state, state.tr, options);
            },
            apply(
                tr: PMTransaction,
                current: PMDecorationSet,
                _oldState: PMEditorState,
                newState: PMEditorState
            ): PMDecorationSet {
                // MVP:
                // Only rebuild when document content changes, or when an external
                // caller explicitly requests a refresh (used by the runtime
                // placeholder update API).
                const refreshRequested: boolean = tr.getMeta(PLACEHOLDER_REFRESH_META) === true;
                const shouldRebuild: boolean = refreshRequested
                    || tr.docChanged
                    || (options.showOnlyCurrent && tr.selectionSet);
                if (!shouldRebuild) {
                    return current;
                }
                return buildDecorations(newState, tr, options);
            }
        },
        props: {
            decorations(state: PMEditorState): PMDecorationSet {
                return (PLACEHOLDER_PLUGIN_KEY.getState(state) as PMDecorationSet);
            }
        }
    });
}
