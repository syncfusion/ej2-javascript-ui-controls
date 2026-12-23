import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { toggleMarkCommand, ToggleMarkPayload } from '../../../core/commands/builtins/formatting/toggle-mark';

/**
 * Optional payload for the `toggleUnderline` command.
 *
 * `removeWhenPresent` option:
 *   - `true`  (default): the mark is removed when ANY node in the
 *     selection already carries it.
 *   - `false`: the mark is only removed when EVERY node in the
 *     selection already carries it, so a mixed selection has the
 *     mark applied across the whole range instead of stripped.
 */
export interface ToggleUnderlinePayload {
    removeWhenPresent?: boolean;
}

function buildPayload(payload: ToggleUnderlinePayload | undefined): ToggleMarkPayload {
    return {
        markType: 'underline',
        removeWhenPresent: payload?.removeWhenPresent
    };
}

export const toggleUnderlineCommand: PMCommandInternal<ToggleUnderlinePayload> = {
    name: 'toggleUnderline',
    meta: { label: 'Underline', category: 'formatting', shortcut: 'Mod-u' },

    canExecute(ctx: PMCommandContext, payload?: ToggleUnderlinePayload): boolean {
        return toggleMarkCommand.canExecute?.(ctx, buildPayload(payload)) ?? false;
    },

    execute(ctx: PMCommandContext, payload?: ToggleUnderlinePayload): void {
        toggleMarkCommand.execute(ctx, buildPayload(payload));
    }
};
