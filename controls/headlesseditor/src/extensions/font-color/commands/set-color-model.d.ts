import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { setMarkCommand } from '../../../core/commands/builtins/formatting/set-mark';

/**
* Payload for the `setColor` command.
*
* Applies a color to the currently selected text or applies color to the editor's active text style mark.
*
* @example
* ```typescript
* // Apply red color to selection
* editor.commands.setColor({ color: '#FF0000' });
*
* // Apply named color
* editor.commands.setColor({ color: 'rgb(255, 0, 0)' });
* ```
*/

export interface SetColorPayloadModel {
    /** Hex, RGB, or named CSS color string. */
    color: string;
}

