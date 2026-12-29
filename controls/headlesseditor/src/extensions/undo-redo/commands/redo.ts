/**
 * redo.ts — Redo the last undone history step.
 *
 * **Delegation Pattern:**
 * This command delegates dispatch to ProseMirror's `redo()` function rather than
 * dispatching directly inside execute(). The ProseMirror redo function calls dispatch
 * internally after computing the redo transaction.
 *
 * This violates the typical "dispatch inside execute()" pattern but is necessary because:
 * 1. PM's `redo()` function must compute the redo transaction from the history state
 * 2. Only PM knows which transactions are part of the current redo step
 * 3. The history plugin must process redo transactions specially
 *
 * **Collaboration Behavior:**
 * When the collaborationExtension is active, this command self-detects the presence of
 * yUndoPlugin and delegates to Yjs UndoManager instead of prosemirror-history.
 * This ensures collaborative undo/redo is synchronized across all peers.
 *
 * **Key Points:**
 * - Redo cannot be chained (ChainBuilder rejects 'redo' at queue time)
 * - The CommandExecutor still detects dispatch via DispatchRecorder
 * - The invariant "exactly one dispatch per execute()" is preserved
 * - Remote transactions are excluded by IntegrationManager (marked with remote: true)
 *
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal';
import { pmRedo, redoDepth, PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { getYUndoState, UndoPluginState } from '../../collaboration/y-prosemirror/yjs-guard';

export const redoCommand: PMCommandInternal<void> = {
    name: 'redo',
    meta: { label: 'Redo', category: 'history', externalDispatch: true },

    /**
     * Check if there are redoable steps in the history stack.
     *
     * Self-detects the undo source:
     *   - If yUndoPlugin is active: checks yUndoPlugin state
     *   - If prosemirror-history is active: checks history depth
     *
     * @param {PMCommandContext} ctx - The command context with PM state snapshot
     * @returns {boolean} `true` if redo is available; `false` otherwise
     */
    canExecute(ctx: PMCommandContext): boolean {
        // Check if collaboration/yUndo plugin is active
        const yUndoState: UndoPluginState = getYUndoState(ctx.pmState);
        if (yUndoState) {
            // yRedo is available if UndoManager has redo steps
            return yUndoState.undoManager?.canRedo() ?? false;
        }

        // Fall back to prosemirror-history
        return redoDepth(ctx.pmState) > 0;
    },

    /**
     * Execute redo by self-detecting the active undo backend.
     *
     * **Collaboration Mode (yRedo):**
     * Calls yRedo() which invokes UndoManager.redo(). This creates a Yjs transaction
     * that is observed by ySyncPlugin, which updates PM state. The PM dispatch is
     * handled by the binding internally.
     *
     * **Single-User Mode (pmRedo):**
     * Calls pmRedo() which computes and dispatches the redo transaction immediately.
     *
     * @param {PMCommandContext} ctx - The command context with PM state snapshot
     * @returns {void} Dispatch is handled by the selected backend
     */
    execute(ctx: PMCommandContext): void {
        const pmState: PMEditorState = ctx.pmState;

        // Check if collaboration/yUndo plugin is active
        const yUndoState: UndoPluginState = getYUndoState(pmState);
        if (yUndoState) {
            if (ctx.dryRun) {
                return; // never mutate the Y.Doc during editor.can()
            }
            // Delegate to Yjs UndoManager
            yUndoState.undoManager.redo();
            return;
        }

        // Fall back to prosemirror-history
        pmRedo(pmState, (tr: PMTransaction): void => {
            ctx.dispatch(wrapTransaction(tr));
        });
    }
};
