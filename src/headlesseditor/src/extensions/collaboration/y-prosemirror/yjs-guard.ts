/**
 * yjs-guard.ts — Single gate to the collaboration (y-prosemirror) runtime.
 *
 * Headless never imports `yjs` or `y-prosemirror` at runtime. The y-prosemirror 1.3.7 binding is
 * transcribed under this folder and instantiated with the CONSUMER's own Yjs namespace. This guarantees:
 *  1. a single Yjs runtime (the consumer's `Y.Doc`, awareness and providers keep working), and
 *  2. consumer bundlers (including legacy Webpack 4) never have to parse the Yjs family sources.
 *
 * One binding is created per distinct Yjs namespace and shared by all editors that use it. The
 * Undo/redo resolve their state from the editor's own ProseMirror state through {@link getYUndoState}.
 *
 * @private
 */

import { createYCollab } from './create-y-collab';
import type { YCollabExports } from './create-y-collab';
import type { YjsNamespace } from '../models/collaboration';

/** Shape of the y-prosemirror undo plugin state. */
export interface UndoPluginState {
    undoManager: {
        undo(): unknown;
        redo(): unknown;
        canUndo(): boolean;
        canRedo(): boolean;
        stopCapturing(): void;
    };
    prevSel: unknown;
    hasUndoOps: boolean;
    hasRedoOps: boolean;
}

/** The collaboration bindings created for one Yjs namespace. */
export type YCollabBinding = YCollabExports;

/** Memoized per namespace. A WeakMap does not keep the namespace (or the binding that closes over it) alive. */
const bindings: WeakMap<object, YCollabBinding> = new WeakMap<object, YCollabBinding>();

/**
 * y-undo plugin instances created through {@link createYUndoPlugin}. Keyed by the plugin instance, so
 * an entry lives exactly as long as the editor that owns the plugin and nothing is retained globally.
 */
const undoPlugins: WeakMap<object, boolean> = new WeakMap<object, boolean>();

/**
 * Returns the (memoized) collaboration binding for a Yjs namespace.
 *
 * @param {YjsNamespace} yjs - The consumer's `import * as Y from 'yjs'` namespace
 * @returns {YCollabBinding} The binding bound to that namespace
 * @throws {Error} When `yjs` is not a Yjs namespace or lacks a required member
 */
export function getYCollab(yjs: YjsNamespace): YCollabBinding {
    const existing: YCollabBinding | undefined = yjs && typeof yjs === 'object' ? bindings.get(yjs) : undefined;
    if (existing) {
        return existing;
    }
    const binding: YCollabBinding = createYCollab(yjs);
    bindings.set(yjs, binding);
    return binding;
}

/**
 * Creates the y-undo plugin for an editor and tags it so {@link getYUndoState} can find it in that
 * editor's ProseMirror state, whichever Yjs namespace (binding) created it.
 *
 * @param {YCollabBinding} binding - Binding for the editor's Yjs namespace
 * @returns {any} The y-undo ProseMirror plugin
 */
export function createYUndoPlugin(binding: YCollabBinding): any {
    const plugin: any = binding.yUndoPlugin();
    undoPlugins.set(plugin, true);
    return plugin;
}

/**
 * Reads the y-undo plugin state from a ProseMirror state.
 *
 * The lookup is driven by the state's own plugin list, so it is per editor: there is no global
 * registry to grow or to scan, and an editor can never read another editor's undo history.
 *
 * @param {unknown} pmState - ProseMirror state
 * @returns {UndoPluginState | undefined} The state, or `undefined` when collaboration undo is not active
 */
export function getYUndoState(pmState: unknown): UndoPluginState | undefined {
    const plugins: any[] | undefined = pmState ? (pmState as { plugins?: any[] }).plugins : undefined;
    if (!plugins) {
        return undefined;
    }
    for (let i: number = 0; i < plugins.length; i++) {
        if (undoPlugins.has(plugins[i as number])) {
            const state: UndoPluginState | undefined = plugins[i as number].getState(pmState);
            if (state) {
                return state;
            }
        }
    }
    return undefined;
}
