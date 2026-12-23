import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { toggleMarkCommand, ToggleMarkPayload } from '../../../core/commands/builtins/formatting/toggle-mark';

/**
 * Optional payload for the `toggleCodeMark` command.
 *
 * `removeWhenPresent` option:
 *   - `true`  (default): the mark is removed when ANY node in the
 *     selection already carries it.
 *   - `false`: the mark is only removed when EVERY node in the
 *     selection already carries it, so a mixed selection has the
 *     mark applied across the whole range instead of stripped.
 */
export interface ToggleCodeMarkPayload {
    removeWhenPresent?: boolean;
}

function buildPayload(payload: ToggleCodeMarkPayload | undefined): ToggleMarkPayload {
    return {
        markType: 'code',
        removeWhenPresent: payload?.removeWhenPresent
    };
}

export const toggleCodeMarkCommand: PMCommandInternal<ToggleCodeMarkPayload> = {
    name: 'toggleCodeMark',
    meta: { label: 'Inline Code', category: 'formatting', shortcut: 'Mod-`' },

    canExecute(ctx: PMCommandContext, payload?: ToggleCodeMarkPayload): boolean {
        return toggleMarkCommand.canExecute?.(ctx, buildPayload(payload)) ?? false;
    },

    execute(ctx: PMCommandContext, payload?: ToggleCodeMarkPayload): void {
        toggleMarkCommand.execute(ctx, buildPayload(payload));
    }
};
