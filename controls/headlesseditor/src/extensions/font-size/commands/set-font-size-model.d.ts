import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { setMarkCommand } from '../../../core/commands/builtins/formatting/set-mark';

/**
* Payload for the `setFontSize` command.
*
* Specifies the font size to apply to selected text. The size value is a CSS
* font-size property value (e.g., '14px', '1.5em', 'larger').
*
* @interface SetFontSizePayload
*
* @example
* ```typescript
* // Apply 16px font size
* editor.commands.setFontSize({ size: '16px' });
*
* // Apply relative font size
* editor.commands.setFontSize({ size: '1.2em' });
* ```
*/

export interface SetFontSizePayloadModel {
    /**
    * The CSS font-size value to apply to the selected text.
    *
    * Accepts any valid CSS font-size value including pixels (px), em units,
    * rem units, percentages, or keyword values (small, medium, large, etc.).
    *
    * @type {string}
    * @example '14px', '1.5em', 'larger'
    */
    size: string;
}

