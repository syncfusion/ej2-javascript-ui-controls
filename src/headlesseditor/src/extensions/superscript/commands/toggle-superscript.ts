/**
 * toggle-superscript.ts — Public facade: toggle superscript mark on selection.
 * Delegates to internal `toggleMark` command.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { toggleMarkCommand, ToggleMarkPayload } from '../../../core/commands/builtins/formatting/toggle-mark';

/**
 * Optional payload for the `toggleSuperscript` command.
 *
 * `removeWhenPresent` option:
 *   - `true`  (default): the mark is removed when ANY node in the
 *     selection already carries it.
 *   - `false`: the mark is only removed when EVERY node in the
 *     selection already carries it, so a mixed selection has the
 *     mark applied across the whole range instead of stripped.
 */
export interface ToggleSuperscriptPayload {
    removeWhenPresent?: boolean;
}

function buildPayload(payload: ToggleSuperscriptPayload | undefined): ToggleMarkPayload {
    return {
        markType: 'superscript',
        removeWhenPresent: payload?.removeWhenPresent
    };
}

export const toggleSuperscriptCommand: PMCommandInternal<ToggleSuperscriptPayload> = {
    name: 'toggleSuperscript',
    meta: { label: 'Superscript', category: 'formatting', shortcut: 'Mod-Shift-.' },

    canExecute(ctx: PMCommandContext, payload?: ToggleSuperscriptPayload): boolean {
        return toggleMarkCommand.canExecute?.(ctx, buildPayload(payload)) ?? false;
    },

    execute(ctx: PMCommandContext, payload?: ToggleSuperscriptPayload): void {
        toggleMarkCommand.execute(ctx, buildPayload(payload));
    }
};
