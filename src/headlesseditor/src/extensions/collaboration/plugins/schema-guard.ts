/**
 * schema-guard.ts — document schema compatibility for collaborative editing.
 *
 * Problem: y-prosemirror deletes shared content it cannot represent in the
 * local schema. A client without an extension (for example without the
 * Mention node) that binds to a document containing that node would remove
 * it for every peer. The same happens when a client has a node with the same
 * name but a different shape (for example another attribute set).
 *
 * Mechanism (generic, not Mention-specific):
 * - Every compatible client records, in a shared `Y.Map` (`SCHEMA_META_MAP`),
 *   a short signature of each node and mark type that reached the document,
 *   keyed `node:<name>` / `mark:<name>`. The signature covers only what decides
 *   whether y-prosemirror can read and write the type: inline/leaf/atom shape
 *   and the attribute names with their defaults (see {@link describeType}).
 *   Content expressions, groups, DOM specs and editor behavior are not part of
 *   it, so clients that differ only in those still collaborate.
 * - The first writer of a key wins; later clients compare, they never overwrite.
 * - Before binding, a client compares the map with its own schema. When a type
 *   is missing or its signature differs, the client does not bind (it can never
 *   write), the editor becomes read-only, and the application is told which
 *   types are affected.
 * - A Y.Map `observe` handler runs before the y-prosemirror deep observer for
 *   the same Yjs transaction, so a type that appears while connected unbinds
 *   the client before any unsupported content is processed.
 *
 * The map is a monotonic registry on purpose. It lists the types the shared
 * document has ever contained, not the types currently in it: deleted content
 * stays in the Yjs history, and a peer's undo or a version restore can bring it
 * back, so a client that cannot represent the type must still stay out. Entries
 * are therefore never removed. They are written only for content that was
 * actually accepted into the editor state (see {@link createSchemaGuardPlugin}).
 *
 * The guard plugin also keeps the Yjs undo manager's grouping in step with the
 * undo markers of `pm/adapters/undo-boundary.ts`.
 *
 * @private
 */
import { PMEditorState, PMMark, PMNode, PMPlugin, PMPluginKey, PMSchema, PMTransaction } from '../../../pm/pm-guard';
import { isQuietRemoval, isUndoBoundary, isUndoClose } from '../../../pm/adapters/undo-boundary';
import { getYUndoState } from '../y-prosemirror/yjs-guard';

/** Name of the shared Y.Map that lists the schema types a document uses. */
export const SCHEMA_META_MAP: string = 'sf-editor-schema';

/** Yjs transaction origin used when the guard records types. */
export const SCHEMA_GUARD_ORIGIN: string = 'sf-schema-guard';

/**
 * Types required by a shared document that the local schema cannot represent.
 *
 * @public
 */
export interface CollaborationSchemaMismatch {
    /** Node type names the document uses but this editor does not have. */
    missingNodes: string[];
    /** Mark type names the document uses but this editor does not have. */
    missingMarks: string[];
    /** Node types this editor has, but defined differently (shape or attributes) from the document's. */
    changedNodes: string[];
    /** Mark types this editor has, but defined differently (attributes) from the document's. */
    changedMarks: string[];
}

/** Structural view of the Y.Map used by the guard. */
export interface SchemaMetaMap {
    get(key: string): unknown;
    set(key: string, value: unknown): void;
    has(key: string): boolean;
    keys(): IterableIterator<string>;
    observe(handler: (event: { keysChanged: Set<string> }) => void): void;
    unobserve(handler: (event: { keysChanged: Set<string> }) => void): void;
    doc: { transact(fn: () => void, origin?: unknown): void } | null;
}

/** Plugin key of the guard plugin. */
export const schemaGuardPluginKey: PMPluginKey = new PMPluginKey('collaborationSchemaGuard');

/** The part of a ProseMirror node or mark type the signature reads. */
interface TypeLike {
    isInline?: boolean;
    isAtom?: boolean;
    isLeaf?: boolean;
    spec: { attrs?: Record<string, { default?: unknown }> };
}

/**
 * Builds the compatibility signature of a node or mark type.
 *
 * It covers what decides whether y-prosemirror can read and write the type:
 * the inline / leaf / atom shape (nodes only) and each attribute with its
 * default (an attribute without a default is required). Content expressions,
 * groups and DOM specs are deliberately left out.
 *
 * @param {TypeLike} type - Node or mark type.
 * @returns {string} Stable signature.
 * @hidden
 */
export function describeType(type: TypeLike): string {
    const attrs: Record<string, { default?: unknown }> = type.spec.attrs || {};
    const described: string[] = Object.keys(attrs).sort().map((name: string): string => {
        const spec: { default?: unknown } = attrs[name as string];
        return name + (Object.prototype.hasOwnProperty.call(spec, 'default') ? '=' + String(JSON.stringify(spec.default)) : '!');
    });
    const shape: string = typeof type.isInline === 'boolean'
        ? (type.isInline ? 'i' : 'b') + (type.isLeaf ? 'l' : '') + (type.isAtom ? 'a' : '')
        : 'm';
    return shape + '(' + described.join(',') + ')';
}

/**
 * Compares shared map entries with the local schema.
 *
 * @param {SchemaMetaMap} meta - Shared map.
 * @param {Iterable<string>} keys - Keys to check (`node:<name>` / `mark:<name>`).
 * @param {PMSchema} schema - Local schema.
 * @returns {CollaborationSchemaMismatch | null} The affected types, or null when compatible.
 * @hidden
 */
export function findSchemaMismatch(meta: Pick<SchemaMetaMap, 'get'>, keys: Iterable<string>, schema: PMSchema): CollaborationSchemaMismatch | null {
    const result: CollaborationSchemaMismatch = { missingNodes: [], missingMarks: [], changedNodes: [], changedMarks: [] };
    const iterator: Iterator<string> = keys[Symbol.iterator]();
    for (let step: IteratorResult<string> = iterator.next(); !step.done; step = iterator.next()) {
        const key: string = step.value;
        const isNode: boolean = key.indexOf('node:') === 0;
        if (!isNode && key.indexOf('mark:') !== 0) {
            continue;
        }
        const name: string = key.slice(5);
        const local: TypeLike | undefined = isNode ? schema.nodes[name as string] : schema.marks[name as string];
        const stored: unknown = meta.get(key);
        if (stored === undefined) {
            continue;
        }
        if (!local) {
            (isNode ? result.missingNodes : result.missingMarks).push(name);
        } else if (stored !== describeType(local)) {
            (isNode ? result.changedNodes : result.changedMarks).push(name);
        }
    }
    const any: boolean = result.missingNodes.length + result.missingMarks.length
        + result.changedNodes.length + result.changedMarks.length > 0;
    return any ? result : null;
}

/**
 * Collects the node and mark type keys of a document or a fragment.
 *
 * @param {PMNode} node - Node whose descendants are scanned (inclusive of marks on them).
 * @param {Set<string>} into - Collector of `node:` / `mark:` keys.
 * @returns {void}
 * @hidden
 */
export function collectTypes(node: { descendants: (f: (n: PMNode) => boolean | void) => void }, into: Set<string>): void {
    node.descendants((child: PMNode): boolean => {
        addTypeKeys(child, into);
        return true;
    });
}

/**
 * @param {PMNode} node - Node.
 * @param {Set<string>} into - Collector.
 * @returns {void}
 * @private
 */
function addTypeKeys(node: PMNode, into: Set<string>): void {
    into.add('node:' + node.type.name);
    node.marks.forEach((mark: PMMark): void => {
        into.add('mark:' + mark.type.name);
    });
}

/**
 * Collects the type keys of the content that differs between two documents.
 * Only the changed range is scanned, so the cost does not grow with the document.
 *
 * @param {PMNode} prev - Document before the change.
 * @param {PMNode} next - Document after the change.
 * @param {Set<string>} into - Collector.
 * @returns {void}
 * @hidden
 */
export function collectChangedTypes(prev: PMNode, next: PMNode, into: Set<string>): void {
    const start: number | null | undefined = prev.content.findDiffStart(next.content);
    if (start === null || start === undefined) {
        return;
    }
    const end: { a: number; b: number } | null | undefined = prev.content.findDiffEnd(next.content);
    // When the changed text overlaps identical content the end can precede the
    // start; that content already exists in the old document, so its types are known.
    const to: number = end ? Math.max(start, end.b) : next.content.size;
    next.nodesBetween(start, to, (child: PMNode): boolean => {
        addTypeKeys(child, into);
        return true;
    });
}

/**
 * Records types in the shared map, skipping those already present. The first
 * writer defines the signature; later writers never overwrite it.
 *
 * @param {SchemaMetaMap} meta - Shared map.
 * @param {Set<string>} types - Keys to record.
 * @param {PMSchema} schema - Local schema that describes them.
 * @returns {void}
 * @hidden
 */
export function recordTypes(meta: SchemaMetaMap, types: Set<string>, schema: PMSchema): void {
    const missing: Array<[string, string]> = [];
    types.forEach((key: string): void => {
        if (meta.get(key) !== undefined) {
            return;
        }
        const name: string = key.slice(5);
        const type: TypeLike | undefined = key.indexOf('node:') === 0 ? schema.nodes[name as string] : schema.marks[name as string];
        if (type) {
            missing.push([key, describeType(type)]);
        }
    });
    if (missing.length === 0) {
        return;
    }
    const write: () => void = (): void => {
        missing.forEach((entry: [string, string]): void => meta.set(entry[0], entry[1]));
    };
    if (meta.doc) {
        meta.doc.transact(write, SCHEMA_GUARD_ORIGIN);
    } else {
        write();
    }
}

/** The members of the Yjs undo manager the guard touches. */
interface UndoManagerLike {
    stopCapturing?: () => void;
    undoStack?: { deletions?: YDeleteSetLike }[];
    doc?: YDocLike;
}

/** A deleted range of Yjs structs. */
interface YDeleteRange {
    clock: number;
    len: number;
}

/** The part of a Yjs `DeleteSet` the guard reads and edits. */
interface YDeleteSetLike {
    clients: Map<number, YDeleteRange[]>;
}

/** The part of a Yjs transaction the guard reads. */
interface YTransactionLike {
    local: boolean;
    origin: unknown;
    deleteSet: YDeleteSetLike;
}

/** The part of a Yjs document the guard subscribes to. */
interface YDocLike {
    on(name: string, handler: (transaction: YTransactionLike) => void): void;
    off(name: string, handler: (transaction: YTransactionLike) => void): void;
}

/** Undo markers seen by the guard plugin; a new object means a new marker was applied. */
interface GuardState {
    boundary: object | null;
    close: object | null;
    quiet: object | null;
}

/**
 * Creates the guard plugin.
 *
 * Recording happens in the plugin view, which ProseMirror updates before the
 * y-prosemirror sync view (the guard is registered first). Only transactions
 * that passed every `filterTransaction` reach `state.apply`, so a rejected
 * transaction never leaves a type in the shared map, and a type is still
 * recorded before the content that uses it is written to the shared document.
 *
 * The same view keeps the Yjs undo manager in step with the markers of
 * `markUndoJoin` / `markUndoClose`: a joining change is merged into the
 * previous undo item, and the first change after a close starts a new one.
 *
 * @param {SchemaMetaMap} meta - Shared map, or null when the guard is disabled.
 * @returns {PMPlugin} The plugin.
 * @hidden
 */
export function createSchemaGuardPlugin(meta: SchemaMetaMap | null): PMPlugin {
    return new PMPlugin({
        key: schemaGuardPluginKey,
        state: {
            init(): GuardState {
                return { boundary: null, close: null, quiet: null };
            },
            apply(tr: PMTransaction, value: GuardState): GuardState {
                const boundary: boolean = isUndoBoundary(tr);
                const close: boolean = isUndoClose(tr);
                const quiet: boolean = isQuietRemoval(tr);
                return boundary || close || quiet
                    ? {
                        boundary: boundary ? {} : value.boundary,
                        close: close ? {} : value.close,
                        quiet: quiet ? {} : value.quiet
                    }
                    : value;
            }
        },
        view(): { update: (view: { state: PMEditorState }, prev: PMEditorState) => void } {
            let closePending: boolean = false;
            return {
                update(view: { state: PMEditorState }, prev: PMEditorState): void {
                    const docChanged: boolean = view.state.doc !== prev.doc;
                    const now: GuardState = schemaGuardPluginKey.getState(view.state) as GuardState;
                    const before: GuardState | undefined = schemaGuardPluginKey.getState(prev) as GuardState | undefined;
                    const undo: { undoManager?: UndoManagerLike } | undefined =
                        docChanged ? getYUndoState(view.state) as unknown as { undoManager?: UndoManagerLike } : undefined;
                    const manager: UndoManagerLike | undefined = undo && undo.undoManager;
                    const stop: () => void = (): void => {
                        if (manager && typeof manager.stopCapturing === 'function') {
                            manager.stopCapturing();
                        }
                    };
                    if (docChanged && closePending) {
                        closePending = false;
                        stop();
                    }
                    if (docChanged && meta) {
                        const types: Set<string> = new Set<string>();
                        collectChangedTypes(prev.doc, view.state.doc, types);
                        recordTypes(meta, types, view.state.schema);
                    }
                    if (docChanged && before && now.boundary !== before.boundary) {
                        stop();
                    }
                    if (docChanged && manager && before && now.quiet !== before.quiet) {
                        keepRemovalOutOfUndo(manager);
                    }
                    if (before && now.close !== before.close) {
                        closePending = true;
                    }
                }
            };
        }
    });
}

/**
 * Makes the content deleted by the next local Yjs transaction stay deleted when
 * the undo item holding that transaction is undone. The insertions of the same
 * item are still undone, so undo removes what was inserted and does not bring
 * back what was replaced.
 *
 * @param {UndoManagerLike} manager - The Yjs undo manager.
 * @returns {void}
 * @hidden
 */
function keepRemovalOutOfUndo(manager: UndoManagerLike): void {
    const doc: YDocLike | undefined = manager.doc;
    if (!doc || !manager.undoStack) {
        return;
    }
    const handler: (transaction: YTransactionLike) => void = (transaction: YTransactionLike): void => {
        // The editor's own writes only; the guard's metadata writes and remote updates are not ours.
        if (!transaction.local || transaction.origin === SCHEMA_GUARD_ORIGIN) {
            return;
        }
        doc.off('afterTransaction', handler);
        const top: { deletions?: YDeleteSetLike } | undefined = manager.undoStack && manager.undoStack[manager.undoStack.length - 1];
        if (top && top.deletions) {
            // A new stack item shares its delete set with the transaction, which is still
            // broadcast to peers: edit a copy, never the original.
            const kept: YDeleteSetLike = { clients: new Map<number, YDeleteRange[]>() };
            top.deletions.clients.forEach((ranges: YDeleteRange[], client: number): void => {
                kept.clients.set(client, ranges.map((range: YDeleteRange): YDeleteRange => ({ clock: range.clock, len: range.len })));
            });
            subtractDeleteSet(kept, transaction.deleteSet);
            top.deletions = kept;
        }
    };
    doc.on('afterTransaction', handler);
}

/**
 * Removes the ranges of `remove` from `target`, in place.
 *
 * @param {YDeleteSetLike} target - Delete set to shrink.
 * @param {YDeleteSetLike} remove - Ranges to take out.
 * @returns {void}
 * @hidden
 */
export function subtractDeleteSet(target: YDeleteSetLike, remove: YDeleteSetLike): void {
    remove.clients.forEach((ranges: YDeleteRange[], client: number): void => {
        const own: YDeleteRange[] | undefined = target.clients.get(client);
        if (!own) {
            return;
        }
        let kept: YDeleteRange[] = own;
        ranges.forEach((cut: YDeleteRange): void => {
            const next: YDeleteRange[] = [];
            kept.forEach((range: YDeleteRange): void => {
                const end: number = range.clock + range.len;
                const cutEnd: number = cut.clock + cut.len;
                if (cutEnd <= range.clock || cut.clock >= end) {
                    next.push(range);
                    return;
                }
                if (cut.clock > range.clock) {
                    next.push({ clock: range.clock, len: cut.clock - range.clock });
                }
                if (cutEnd < end) {
                    next.push({ clock: cutEnd, len: end - cutEnd });
                }
            });
            kept = next;
        });
        if (kept.length) {
            target.clients.set(client, kept);
        } else {
            target.clients.delete(client);
        }
    });
}
