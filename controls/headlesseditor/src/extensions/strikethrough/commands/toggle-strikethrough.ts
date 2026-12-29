import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { toggleMarkCommand, ToggleMarkPayload } from '../../../core/commands/builtins/formatting/toggle-mark';

/**
 * Optional payload for the `toggleStrikethrough` command.
 *
 * `removeWhenPresent` option:
 *   - `true`  (default): the mark is removed when ANY node in the
 *     selection already carries it.
 *   - `false`: the mark is only removed when EVERY node in the
 *     selection already carries it, so a mixed selection has the
 *     mark applied across the whole range instead of stripped.
 */
export interface ToggleStrikethroughPayload {
    removeWhenPresent?: boolean;
}

function buildPayload(payload: ToggleStrikethroughPayload | undefined): ToggleMarkPayload {
    return {
        markType: 'strikethrough',
        removeWhenPresent: payload?.removeWhenPresent
    };
}

export const toggleStrikethroughCommand: PMCommandInternal<ToggleStrikethroughPayload> = {
    name: 'toggleStrikethrough',
    meta: { label: 'Strikethrough', category: 'formatting', shortcut: 'Mod-Shift-x' },

    canExecute(ctx: PMCommandContext, payload?: ToggleStrikethroughPayload): boolean {
        return toggleMarkCommand.canExecute?.(ctx, buildPayload(payload)) ?? false;
    },

    execute(ctx: PMCommandContext, payload?: ToggleStrikethroughPayload): void {
        toggleMarkCommand.execute(ctx, buildPayload(payload));
    }
};
