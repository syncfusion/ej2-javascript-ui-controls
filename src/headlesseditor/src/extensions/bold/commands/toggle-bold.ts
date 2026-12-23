/**
 * toggle-bold.ts — Public facade: toggle bold mark on selection.
 * Delegates to internal `toggleMark` command.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { toggleMarkCommand, ToggleMarkPayload } from '../../../core/commands/builtins/formatting/toggle-mark';

/**
 * Optional payload for the `toggleBold` command.
 *
 * `removeWhenPresent` option:
 *   - `true`  (default): the mark is removed when ANY node in the
 *     selection already carries it.
 *   - `false`: the mark is only removed when EVERY node in the
 *     selection already carries it, so a mixed selection has the
 *     mark applied across the whole range instead of stripped.
 */
export interface ToggleBoldPayload {
    removeWhenPresent?: boolean;
}

function buildPayload(payload: ToggleBoldPayload | undefined): ToggleMarkPayload {
    return {
        markType: 'bold',
        removeWhenPresent: payload?.removeWhenPresent
    };
}

export const toggleBoldCommand: PMCommandInternal<ToggleBoldPayload> = {
    name: 'toggleBold',
    meta: { label: 'Bold', category: 'formatting', shortcut: 'Mod-b' },

    canExecute(ctx: PMCommandContext, payload?: ToggleBoldPayload): boolean {
        return toggleMarkCommand.canExecute?.(ctx, buildPayload(payload)) ?? false;
    },

    execute(ctx: PMCommandContext, payload?: ToggleBoldPayload): void {
        toggleMarkCommand.execute(ctx, buildPayload(payload));
    }
};
