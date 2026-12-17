import {
    PMSchema,
    PMNode,
    PMEditorState,
    PMEditorView,
    PMTransaction,
    PMPlugin,
    DirectEditorProps,
    AllSelection
} from '../pm-guard';
import { EditorLifecycleError } from '../../core/errors/editor-lifecycle-error';
import { PositionAdapter } from '../adapters/position-adapter';
import { EventBus } from '../../core/events/event-bus';
import { RENDERER_INITIALIZED, TRANSACTION_APPLIED } from '../../core/events/event-names';

export interface PMConfig {
    schema: PMSchema;
    doc: PMNode;
    plugins?: PMPlugin[];
}

/**
 * IntegrationManager — the single holder of PM state within `src/pm/`.
 *
 * Lifecycle:
 *   create()  → PMEditorState ready; NO DOM, NO view
 *   mount()   → PMEditorView created (DOM required)
 *   unmount() → view destroyed; state preserved
 *   destroy() → everything released; object unusable
 *
 */
export class IntegrationManager {
    private _pmState: PMEditorState | undefined = undefined;
    private _pmView: PMEditorView | undefined = undefined;
    private _destroyed: boolean = false;
    private _created: boolean = false;
    private _refreshAllSelectionOnFocus: boolean = false;

    /** Optional EventBus for emitting lifecycle events. Provided by Editor.create(). */
    private readonly eventBus?: EventBus;

    /** PM-agnostic position cache; invalidated after every dispatch. */
    positionAdapter: PositionAdapter = new PositionAdapter();

    /**
     * Optional post-dispatch hook. Editor.create() wires the SelectionManager
     * here so that snapshots referencing removed nodes are marked stale.
     * The hook must be a no-op-safe callback; not invoked when the editor
     * is destroyed.
     */
    postDispatchHook: (() => void) | undefined = undefined;

    /**
     * @param {EventBus} eventBus Optional EventBus. When provided, lifecycle events
     *   (`RENDERER_INITIALIZED`) are published on mount/unmount.
     */
    constructor(eventBus?: EventBus) {
        this.eventBus = eventBus;
    }

    // ── Lifecycle ────────────────────────────────────────────────────────────

    public create(config: PMConfig): void {
        this._assertNotDestroyed();
        this._pmState = PMEditorState.create({
            schema: config.schema,
            doc: config.doc,
            plugins: config.plugins ?? []
        });
        this._created = true;
    }

    /**
     * Adds additional plugins to the PM EditorState. Used to inject the
     * keymap plugin AFTER the Editor is fully constructed before the view is mounted.
     *
     * Uses PM's built-in `EditorState.reconfigure({ plugins })` so that
     * existing state fields are preserved and new plugins are appended.
     *
     * The view (if already mounted) is updated in place.
     *
     * @param {PMPlugin[]} additionalPlugins - Plugins to append to the existing list.
     * @returns {void}
     */
    public addPlugins(additionalPlugins: PMPlugin[]): void {
        this._assertNotDestroyed();
        if (!this._pmState) {
            throw new EditorLifecycleError('Cannot add plugins before initial create()');
        }
        const existingPlugins: readonly PMPlugin[] = this._pmState.plugins;
        this._pmState = this._pmState.reconfigure({
            plugins: [...existingPlugins, ...additionalPlugins]
        });
        if (this._pmView) {
            this._pmView.updateState(this._pmState);
        }
    }

    /**
     * Removes previously added plugins from the PM EditorState.
     *
     * Uses `EditorState.reconfigure({ plugins })`, so the remaining plugin
     * state is preserved. When the view is mounted, the removed plugins'
     * views are destroyed synchronously by `view.updateState()` (ProseMirror
     * recreates plugin views whenever the plugin list changes).
     *
     * @param {PMPlugin[]} pluginsToRemove - Plugin instances to remove. Unknown instances are ignored.
     * @returns {void}
     */
    public removePlugins(pluginsToRemove: PMPlugin[]): void {
        this._assertNotDestroyed();
        if (!this._pmState || !pluginsToRemove || pluginsToRemove.length === 0) {
            return;
        }
        const remaining: PMPlugin[] = this._pmState.plugins.filter(
            (plugin: PMPlugin): boolean => pluginsToRemove.indexOf(plugin) === -1
        );
        if (remaining.length === this._pmState.plugins.length) {
            return;
        }
        this._pmState = this._pmState.reconfigure({ plugins: remaining });
        if (this._pmView) {
            this._pmView.updateState(this._pmState);
        }
    }

    /**
     * Creates a PMEditorView and attaches it to `container`.
     *
     * @param {HTMLElement} container  The DOM element to mount into.
     * @param {Partial<DirectEditorProps>} viewProps  Optional additional `DirectEditorProps` spread after the
     *                   invariant props (`state`, `dispatchTransaction`). Caller-supplied
     *                   `state` or `dispatchTransaction` are ignored — invariant props win.
     * @returns {void}
     */
    public mount(container: HTMLElement, viewProps?: Partial<DirectEditorProps>): void {
        this._assertNotDestroyed();
        if (!this._created || !this._pmState) {
            throw new EditorLifecycleError('Editor not initialized');
        }
        if (this._pmView) {
            throw new EditorLifecycleError('Editor already mounted');
        }

        const props: DirectEditorProps = {
            // Formatting commands call scrollIntoView(), and the head of a select-all selection
            // is the end of the document, so the viewport would jump away from the user's position.
            handleScrollToSelection: (view: PMEditorView): boolean => view.state.selection instanceof AllSelection,
            // Spread caller props next so invariant props (state, dispatchTransaction) always win
            ...viewProps,
            state: this._pmState,
            dispatchTransaction: (tr: PMTransaction): void => {
                this.dispatch(tr);
            }
        };

        try {
            container.classList.add('e-headless-editor');
            this._pmView = new PMEditorView(container, props);
            // A plugin view can dispatch while the view is still being constructed (the
            // collaboration binding re-renders from Yjs). `_pmView` is not assigned yet,
            // so `dispatch` advanced `_pmState` without telling the view. Without this
            // sync, every later transaction is built from the view's older document and
            // the stale-transaction guard in `dispatch` drops it, including remote ones.
            if (this._pmView.state.doc !== this._pmState.doc) {
                this._pmView.updateState(this._pmState);
            }
        } catch (e) {
            // PM's EditorView constructor can throw if the container is invalid
            this._pmView = undefined;
            const msg: string = e instanceof Error ? e.message : String(e);
            throw new EditorLifecycleError(`Editor mount failed: ${msg}`);
        }

        (this.eventBus as EventBus).publish({ type: RENDERER_INITIALIZED, payload: { container } });
    }

    public unmount(): void {
        if (!this._pmView) { return; } // no-op
        this._pmView.destroy();
        this._pmView = undefined;
    }

    public destroy(): void {
        if (this._destroyed) { return; } // idempotent
        this.unmount();
        this._pmState = undefined;
        this._created = false;
        this._destroyed = true;
        this.postDispatchHook = undefined;
    }

    // ── Transaction dispatch ─────────────────────────────────────────────────

    /**
     * Applies a PM transaction.
     * - Throws `EditorLifecycleError` if destroyed.
     * - Silently discards stale transactions (tr.before !== currentState.doc).
     *
     * @param {PMTransaction} tr - The PM transaction to apply.
     * @returns {boolean} False when the transaction was discarded or filtered out.
     */
    public dispatch(tr: PMTransaction): boolean {
        this._assertNotDestroyed();
        if (!this._pmState) { return false; }

        // Stale transaction guard: discard if built from an outdated state
        if (tr.before !== this._pmState.doc) {
            return false; // silent no-op
        }

        // State update. applyTransaction runs plugin filterTransaction and
        // appendTransaction hooks, which state.apply skips. The headless path
        // has no view, so it must apply them itself to match mounted dispatch.
        const previousSelectionWasAll: boolean = this._pmState.selection instanceof AllSelection;
        const result: { state: PMEditorState; transactions: readonly PMTransaction[] } = this._pmState.applyTransaction(tr);
        this._pmState = result.state;
        // A plugin filterTransaction can drop the change. Callers that report
        // success from "a transaction was dispatched" need to know it was kept.
        const applied: boolean = !tr.docChanged || result.transactions.indexOf(tr) !== -1;
        this._refreshAllSelectionOnFocus = tr.docChanged &&
            previousSelectionWasAll &&
            this._pmState.selection instanceof AllSelection;

        // UI update
        if (this._pmView) {
            this._pmView.updateState(this._pmState);
        }

        // Notify the EventAggregator that a transaction was committed.
        if (this.eventBus) {
            this.eventBus.publish({
                type: TRANSACTION_APPLIED,
                payload: {
                    docChanged: tr.docChanged,
                    transaction: tr,
                    ...(tr.docChanged && {
                        beforeDoc: tr.before,
                        afterDoc: this._pmState.doc
                    })
                }
            });
        }

        // Allow the SelectionManager to mark its held snapshot stale if the
        // underlying PM state no longer satisfies the snapshot (e.g. a schema
        // version mismatch).
        if (this.postDispatchHook) {
            try {
                this.postDispatchHook();
            } catch {
                // intentional — selection bookkeeping must never break dispatch
            }
        }
        return applied;
    }

    // ── State access (internal) ──────────────────────────────────────────────

    /**
     * Returns the current PM editor state.
     *
     * NOT exported from src/index.ts.
     *
     * @returns {PMEditorState} The current PM editor state.
     * @hidden
     */
    public getState(): PMEditorState {
        this._assertNotDestroyed();
        if (!this._pmState) {
            throw new EditorLifecycleError('Editor not initialized');
        }
        return this._pmState;
    }

    /**
     * Returns the current PM editor view.
     *
     * NOT exported from src/index.ts.
     *
     * @returns {PMEditorView} The current PM editor view.
     * @hidden
     */
    public getView(): PMEditorView {
        this._assertNotDestroyed();
        if (!this._pmView) {
            throw new EditorLifecycleError('Editor not initialized');
        }
        return this._pmView;
    }

    /**
     * Redraws the mounted view without dispatching a transaction.
     *
     * The view computes its decorations while it updates, so a plugin whose
     * decorations depend on state captured AFTER the update — the track
     * changes highlight reads the pending list, which is filled in when the
     * transaction is announced — needs a second redraw to show them. Redrawing
     * the same state is cheap and touches no document content.
     *
     * @returns {void}
     * @hidden
     */
    public refreshView(): void {
        this._assertNotDestroyed();
        if (!this._pmView || !this._pmState) {
            return;
        }
        this._pmView.updateState(this._pmState);
    }

    public get isMounted(): boolean {
        return this._pmView !== undefined;
    }

    public get isDestroyed(): boolean {
        return this._destroyed;
    }

    /**
     * Refocuses the PM view and forces `selectionToDOM()` to run.
     *
     * This is needed after a selection-only restore transaction: because
     * ProseMirror's `updateStateInner` only calls `selectionToDOM` when
     * `state.selection.eq(prev.selection)` is false OR the document changed,
     * a no-op restore (PM state already holds the correct positions) never
     * re-renders the DOM selection that the browser cleared on blur.
     *
     * When a document change retains AllSelection, the browser's native range
     * is cleared before focusing so ProseMirror rebuilds it against the updated DOM.
     * Calling `view.focus()` then syncs the PM state selection back to the DOM.
     *
     * No-op when the view is not mounted.
     *
     * @param {boolean} afterUpdate Whether to wait for the updated caption to render before focusing.
     * @param {boolean} force When true, skip the widget-focus guard and steal focus back to the editor
     *   unconditionally. Used by code paths that intentionally move focus away from a widget
     *   (e.g. after a caption blur that needs to fall back to the editor surface).
     * @returns {void}
     * @hidden
     */
    public focusView(afterUpdate: boolean = false, force: boolean = false): void {
        if (!this._pmView) { return; }

        if (afterUpdate) {
            requestAnimationFrame((): void => {
                // Caption commands need focus after the image NodeView renders its updated figcaption.
                this.focusView(false, force);
            });
            return;
        }

        if (!force) {
            const active: Element | null = document.activeElement;
            if (active && active !== document.body && this._pmView.dom.contains(active)) {
                let node: Element | null = active;
                while (node && node !== this._pmView.dom) {
                    if ((node as HTMLElement).contentEditable === 'false') {
                        return; // Widget owns focus — do not redirect it
                    }
                    node = node.parentElement;
                }
            }
        }

        if (this._refreshAllSelectionOnFocus) {
            this._pmView.dom.ownerDocument.getSelection()?.removeAllRanges();
            this._refreshAllSelectionOnFocus = false;
        }
        this._pmView.focus();
    }

    // ── Guards ────────────────────────────────────────────────────────────────

    private _assertNotDestroyed(): void {
        if (this._destroyed) {
            throw new EditorLifecycleError('Editor has been destroyed');
        }
    }
}
