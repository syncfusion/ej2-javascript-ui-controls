/**
 * Collaboration Extension
 *
 * Enables real-time collaborative editing via Yjs and y-prosemirror.
 *
 * **Usage:**
 *
 *   ```typescript
 *   import { collaborationExtension } from '@syncfusion/ej2-headless-editor';
 *   import * as Y from 'yjs';
 *   import { Awareness } from 'y-protocols/awareness';
 *   import { WebsocketProvider } from 'y-websocket';
 *
 *   const ydoc = new Y.Doc();
 *   const fragment = ydoc.getXmlFragment('prosemirror');
 *   const awareness = new Awareness(ydoc);
 *   const provider = new WebsocketProvider('ws://localhost:1234', 'shared-room', ydoc);
 *
 *   const editor = HeadlessEditor.create({
 *     extensions: [
 *       collaborationExtension.configure({
 *         yjs: Y, // your own Yjs namespace: Headless never bundles Yjs
 *         fragment,
 *         awareness,
 *         cursor: {
 *           user: { name: 'Alice', color: '#ff0000' },
 *           render: (user) => createCursorElement(user)
 *         }
 *       })
 *     ]
 *   });
 *
 *   editor.mount(containerElement);
 *   ```
 *
 * **Document Initialization:**
 *
 * The Y.XmlFragment is treated as the source of truth for collaborative content.
 *
 * - If the fragment already contains content (e.g., loaded from a remote peer),
 *   that content becomes the editor's document.
 *
 * - If the fragment is empty (newly created), the editor starts with an empty document.
 *   To initialize a new collaborative document with content, populate the fragment
 *   before creating the editor, or add content to the editor after creation.
 *
 * **Important:** `config.document` is ignored when collaboration is active.
 * The fragment is the single source of truth.
 *
 * **Lifecycle:**
 *
 * - `onReady`: Checks that this editor's schema matches every node/mark type the shared
 *              document uses (see `plugins/schema-guard.ts`; an incompatible editor is never bound,
 *              never publishes its presence, and becomes read-only), sets the local user
 *              identity on the awareness instance (if provided), then binds the y-prosemirror plugins.
 * - `onDestroy`: Removes the schema-map observer. PM plugin lifecycle cleanup is handled by y-prosemirror itself
 *               via the PM plugin `view.destroy()` callback.
 *
 * **Undo/Redo:**
 *
 * When this extension is active, `editor.commands.undo()` and `editor.commands.redo()`
 * automatically delegate to Yjs UndoManager instead of prosemirror-history.
 * This ensures that undo/redo is collaborative — all peers see the same undo steps.
 *
 */

import { HeadlessEditor } from '../../headless-editor';
import { PMPlugin, PMSchema } from '../../pm/pm-guard';
import { defineExtension } from '../../core/extensions/define-extension';
import type { ExtensionDefinition, ReadyContext } from '../../core/extensions/types';
import type { CollaborationOptions, CollaborationUser } from './models/collaboration';
import { getYCollab, createYUndoPlugin } from './y-prosemirror/yjs-guard';
import type { YCollabBinding } from './y-prosemirror/yjs-guard';
import { registerCollaborationVersionHistory } from './version-history-provider';
import { registerCollaborationComments, unbindCollaborationComments } from './comments/register';
import { registerOriginClassifier } from '../../core/extensions/origin-classifier';
import type { OriginTransactionLike, TransactionOrigin } from '../../core/extensions/origin-classifier';
import {
    CollaborationSchemaMismatch, SCHEMA_META_MAP, SchemaMetaMap, collectTypes, createSchemaGuardPlugin, findSchemaMismatch, recordTypes
} from './plugins/schema-guard';

/**
 * collaborationExtension configuration.
 *
 * Registers the three y-prosemirror plugins and handles lifecycle.
 *
 * @public
 */
export const collaborationExtension: Partial<ExtensionDefinition<CollaborationOptions>> = {
    /**
     * Configure and create a collaborationExtension.
     *
     * @param {CollaborationOptions} options - Collaboration configuration (fragment, awareness, cursor rendering)
     * @returns {ExtensionDefinition<CollaborationOptions>} Extension definition ready to pass to HeadlessEditor.create()
     *
     * @example
     * collaborationExtension.configure({
     *   fragment: ydoc.getXmlFragment('prosemirror'),
     *   awareness,
     *   cursor: { user: { name: 'Bob', color: '#0000ff' } }
     * })
     */
    configure(
        options: CollaborationOptions
    ): ExtensionDefinition<CollaborationOptions> {
        const binding: YCollabBinding = resolveBinding(options);
        return defineExtension<CollaborationOptions>({
            name: 'collaboration',
            priority: 100, // Higher priority ensures plugins are correctly ordered

            /**
             * Provide the configuration options as a factory.
             *
             * @returns {CollaborationOptions} options that are configured
             */
            defineOptions(): CollaborationOptions {
                return options;
            },

            /**
             * Add necessary plugins to integration after PM state is populated.
             * Set local user identity on awareness for cursor tracking.
             *
             * Called after the PM view is mounted with content already in the document.
             * This deferred plugin addition ensures plugins initializes with populated state.
             *
             * @param {unknown} this - scope object
             * @param {ReadyContext} context - On Ready context
             * @returns {void}
             */
            onReady(this: unknown, context: ReadyContext): void {
                const editor: HeadlessEditor = context?.editor as HeadlessEditor;
                if (!editor) {
                    return;
                }
                const meta: SchemaMetaMap | null = options.schemaGuard === false ? null : resolveSchemaMeta(options);
                const schema: PMSchema = editor.integration.getState().schema as PMSchema;
                // Compatibility gate: never bind (and therefore never write) when
                // the shared document uses types this editor cannot represent.
                const mismatch: CollaborationSchemaMismatch | null = meta ? findSchemaMismatch(meta, meta.keys(), schema) : null;
                if (mismatch) {
                    enterIncompatibleMode(editor, options, mismatch);
                    return;
                }
                // Set local user on awareness for cursor tracking. Each client
                // publishes only its own identity; Awareness is presence, not
                // a member directory and not an authorization mechanism. An
                // incompatible client never joins the presence list.
                if (options.awareness && options.cursor?.user) {
                    options.awareness.setLocalStateField('user', options.cursor.user);
                }

                const plugins: PMPlugin[] = [
                    createSchemaGuardPlugin(meta),
                    binding.ySyncPlugin(options.fragment),
                    createYUndoPlugin(binding)
                ];

                // Add yCursorPlugin only if awareness is provided
                if (options.awareness) {
                    plugins.push(
                        binding.yCursorPlugin(
                            options.awareness as any, // y-prosemirror expects Awareness type
                            buildCursorPluginOptions(binding, options.cursor),
                            'cursor' // state field name in awareness
                        )
                    );
                }
                editor.integration.addPlugins(plugins);
                // Reports which transactions the binding applied from a peer or an undo,
                // so other extensions can skip them without importing Yjs.
                registerOriginClassifier(editor, {
                    classify: (transaction: OriginTransactionLike): TransactionOrigin => {
                        type SyncMeta = { isChangeOrigin?: boolean; isUndoRedoOperation?: boolean };
                        const syncMeta: SyncMeta | undefined = transaction.getMeta(binding.ySyncPluginKey) as SyncMeta | undefined;
                        if (!syncMeta) {
                            return undefined;
                        }
                        if (syncMeta.isUndoRedoOperation) {
                            return 'undo';
                        }
                        return syncMeta.isChangeOrigin ? 'remote' : undefined;
                    }
                });

                if (meta) {
                    // Register the types the (now bound) document already uses,
                    // so documents created before the guard are covered too.
                    const present: Set<string> = new Set<string>();
                    collectTypes(editor.integration.getState().doc, present);
                    recordTypes(meta, present, schema);
                    // A Y.Map observer runs before the y-prosemirror deep observer
                    // of the same Yjs transaction: unbind before unsupported
                    // content is processed (and possibly deleted).
                    const onMetaChange: (event: { keysChanged: Set<string> }) => void = (event: { keysChanged: Set<string> }): void => {
                        const late: CollaborationSchemaMismatch | null = findSchemaMismatch(meta, event.keysChanged, schema);
                        if (late) {
                            meta.unobserve(onMetaChange);
                            schemaObservers.delete(editor);
                            // Removing the plugins destroys the sync binding (no more writes to the
                            // shared document) and the cursor plugin, which clears the awareness cursor.
                            editor.integration.removePlugins(plugins);
                            // Presence is for editors that take part: withdraw the published identity.
                            if (options.awareness && options.cursor?.user) {
                                options.awareness.setLocalStateField('user', null);
                            }
                            // Comments cannot write to a document this editor is no longer bound to.
                            unbindCollaborationComments(editor);
                            enterIncompatibleMode(editor, options, late);
                        }
                    };
                    meta.observe(onMetaChange);
                    schemaObservers.set(editor, (): void => meta.unobserve(onMetaChange));
                }

                registerCollaborationVersionHistory(editor, options);
                registerCollaborationComments(editor, options, binding.ySyncPluginKey);
            },

            onDestroy(this: { editor?: HeadlessEditor }): void {
                const editor: HeadlessEditor | undefined = this && this.editor;
                const dispose: (() => void) | undefined = editor ? schemaObservers.get(editor) : undefined;
                if (dispose && editor) {
                    dispose();
                    schemaObservers.delete(editor);
                }
                if (editor) {
                    unbindCollaborationComments(editor);
                }
            }
        });
    }
};

/** Disposers for the schema map observers, per editor. */
const schemaObservers: WeakMap<object, () => void> = new WeakMap<object, () => void>();

/**
 * Returns the shared schema map of the fragment's Y.Doc.
 *
 * @param {CollaborationOptions} options - Collaboration options.
 * @returns {SchemaMetaMap | null} The map, or null when the fragment is not attached to a document.
 * @private
 */
function resolveSchemaMeta(options: CollaborationOptions): SchemaMetaMap | null {
    const doc: { getMap?: (name: string) => unknown } | null | undefined =
        (options.fragment as unknown as { doc?: { getMap?: (name: string) => unknown } }).doc;
    if (!doc || typeof doc.getMap !== 'function') {
        return null;
    }
    return doc.getMap(SCHEMA_META_MAP) as SchemaMetaMap;
}

/**
 * Puts the editor in the safe incompatible state: read-only, not bound to the
 * shared document, and the application is informed.
 *
 * @param {HeadlessEditor} editor - The editor.
 * @param {CollaborationOptions} options - Collaboration options.
 * @param {CollaborationSchemaMismatch} mismatch - Missing types.
 * @returns {void}
 * @private
 */
function enterIncompatibleMode(editor: HeadlessEditor, options: CollaborationOptions, mismatch: CollaborationSchemaMismatch): void {
    editor.setOptions({ readOnly: true });
    if (typeof options.onSchemaIncompatible === 'function') {
        options.onSchemaIncompatible(mismatch);
    } else if (typeof console !== 'undefined') {
        // eslint-disable-next-line no-console
        console.warn('[headless-editor] collaboration: this editor cannot represent node/mark types used by the shared '
            + 'document (' + mismatch.missingNodes.concat(mismatch.missingMarks).join(', ') + '). '
            + 'It was not bound to the document and is read-only.');
    }
}

export default collaborationExtension;

/**
 * Validates the options and returns the collaboration binding for the supplied Yjs namespace.
 *
 * @param {CollaborationOptions} options - Collaboration options
 * @returns {YCollabBinding} Binding bound to `options.yjs`
 * @private
 */
function resolveBinding(options: CollaborationOptions): YCollabBinding {
    const binding: YCollabBinding = getYCollab(options && options.yjs);
    if (!options.fragment || !(options.fragment instanceof options.yjs.XmlFragment)) {
        throw new Error(
            '[headless-editor] collaboration: "fragment" must be a Y.XmlFragment created from the same ' +
            '"yjs" instance passed as the "yjs" option. A different copy of yjs was probably loaded; ' +
            'make sure your app resolves a single "yjs" package.'
        );
    }
    return binding;
}

function buildCursorPluginOptions(
    binding: YCollabBinding,
    cursorOpts: CollaborationOptions['cursor'] | undefined
): Record<string, unknown> {
    if (!cursorOpts) {
        return {};
    }

    return {
        awarenessStateFilter: binding.defaultAwarenessStateFilter,
        cursorBuilder: binding.defaultCursorBuilder,
        selectionBuilder: binding.defaultSelectionBuilder
    };
}
