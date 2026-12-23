/**
 * toggle-subscript.ts — Public facade: toggle subscript mark on selection.
 * Delegates to internal `toggleMark` command.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { toggleMarkCommand, ToggleMarkPayload } from '../../../core/commands/builtins/formatting/toggle-mark';

/**
 * Optional payload for the `toggleSubscript` command.
 *
 * `removeWhenPresent` option:
 *   - `true`  (default): the mark is removed when ANY node in the
 *     selection already carries it.
 *   - `false`: the mark is only removed when EVERY node in the
 *     selection already carries it, so a mixed selection has the
 *     mark applied across the whole range instead of stripped.
 */
export interface ToggleSubscriptPayload {
    removeWhenPresent?: boolean;
}

function buildPayload(payload: ToggleSubscriptPayload | undefined): ToggleMarkPayload {
    return {
        markType: 'subscript',
        removeWhenPresent: payload?.removeWhenPresent
    };
}

export const toggleSubscriptCommand: PMCommandInternal<ToggleSubscriptPayload> = {
    name: 'toggleSubscript',
    meta: { label: 'Subscript', category: 'formatting', shortcut: 'Mod-Shift-,' },

    canExecute(ctx: PMCommandContext, payload?: ToggleSubscriptPayload): boolean {
        return toggleMarkCommand.canExecute?.(ctx, buildPayload(payload)) ?? false;
    },

    execute(ctx: PMCommandContext, payload?: ToggleSubscriptPayload): void {
        toggleMarkCommand.execute(ctx, buildPayload(payload));
    }
};
