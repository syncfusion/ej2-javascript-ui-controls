import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { toggleMarkCommand, ToggleMarkPayload } from '../../../core/commands/builtins/formatting/toggle-mark';

/**
 * Optional payload for the `toggleItalic` command.
 *
 * `removeWhenPresent` option:
 *   - `true`  (default): the mark is removed when ANY node in the
 *     selection already carries it.
 *   - `false`: the mark is only removed when EVERY node in the
 *     selection already carries it, so a mixed selection has the
 *     mark applied across the whole range instead of stripped.
 */
export interface ToggleItalicPayload {
    removeWhenPresent?: boolean;
}

function buildPayload(payload: ToggleItalicPayload | undefined): ToggleMarkPayload {
    return {
        markType: 'italic',
        removeWhenPresent: payload?.removeWhenPresent
    };
}

export const toggleItalicCommand: PMCommandInternal<ToggleItalicPayload> = {
    name: 'toggleItalic',
    meta: { label: 'Italic', category: 'formatting', shortcut: 'Mod-i' },

    canExecute(ctx: PMCommandContext, payload?: ToggleItalicPayload): boolean {
        return toggleMarkCommand.canExecute?.(ctx, buildPayload(payload)) ?? false;
    },

    execute(ctx: PMCommandContext, payload?: ToggleItalicPayload): void {
        toggleMarkCommand.execute(ctx, buildPayload(payload));
    }
};
