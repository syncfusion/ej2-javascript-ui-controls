/**
 * undo.ts — Undo the last history step.
 *
 * **Delegation Pattern:**
 * This command delegates dispatch to ProseMirror's `undo()` function rather than
 * dispatching directly inside execute(). The ProseMirror undo function calls dispatch
 * internally after computing the undo transaction.
 *
 * This violates the typical "dispatch inside execute()" pattern but is necessary because:
 * 1. PM's `undo()` function must compute the undo transaction from the history state
 * 2. Only PM knows which transactions are part of the current undo step
 * 3. The history plugin must process undo transactions specially
 *
 * **Collaboration Behavior:**
 * When the collaborationExtension is active, this command self-detects the presence of
 * yUndoPlugin and delegates to Yjs UndoManager instead of prosemirror-history.
 * This ensures collaborative undo/redo is synchronized across all peers.
 *
 * **Key Points:**
 * - Undo cannot be chained (ChainBuilder rejects 'undo' at queue time)
 * - The CommandExecutor still detects dispatch via DispatchRecorder
 * - The invariant "exactly one dispatch per execute()" is preserved
 * - Remote transactions are excluded by IntegrationManager (marked with remote: true)
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal';
import { pmUndo, undoDepth, PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { getYUndoState, UndoPluginState } from '../../collaboration/y-prosemirror/yjs-guard';

export const undoCommand: PMCommandInternal<void> = {
    name: 'undo',
    meta: { label: 'Undo', category: 'history', externalDispatch: true },

    /**
     * Check if there are undoable steps in the history stack.
     *
     * Self-detects the undo source:
     *   - If yUndoPlugin is active: checks yUndoPlugin state
     *   - If prosemirror-history is active: checks history depth
     *
     * @param {PMCommandContext} ctx - The command context with PM state snapshot
     * @returns {boolean} `true` if undo is available; `false` otherwise
     */
    canExecute(ctx: PMCommandContext): boolean {
        // Check if collaboration/yUndo plugin is active
        const yUndoState: UndoPluginState = getYUndoState(ctx.pmState);
        if (yUndoState) {
            // yUndo is available if UndoManager has undo steps
            return yUndoState.undoManager?.canUndo() ?? false;
        }

        // Fall back to prosemirror-history
        return undoDepth(ctx.pmState) > 0;
    },

    /**
     * Execute undo by self-detecting the active undo backend.
     *
     * **Collaboration Mode (yUndo):**
     * Calls yUndo() which invokes UndoManager.undo(). This creates a Yjs transaction
     * that is observed by ySyncPlugin, which updates PM state. The PM dispatch is
     * handled by the binding internally.
     *
     * **Single-User Mode (pmUndo):**
     * Calls pmUndo() which computes and dispatches the undo transaction immediately.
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
            yUndoState.undoManager?.undo();
            return;
        }

        // Fall back to prosemirror-history
        pmUndo(pmState, (tr: PMTransaction): void => {
            ctx.dispatch(wrapTransaction(tr));
        });
    }
};
