import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { setMarkCommand } from '../../../core/commands/builtins/formatting/set-mark';

/**
* Payload for the `setFontFamily` command.
*
* Specifies the font family to apply to selected text. The family value is a CSS
* font-family property value (e.g., 'Arial', 'Georgia', 'monospace').
*
* @interface SetFontFamilyPayload
*
* @example
* ```typescript
* // Apply sans-serif font
* editor.commands.setFontFamily({ family: 'Arial' });
*
* // Apply serif font
* editor.commands.setFontFamily({ family: 'Georgia' });
*
* // Apply font stack with fallback
* editor.commands.setFontFamily({ family: '"Helvetica Neue", Arial, sans-serif' });
* ```
*/

export interface SetFontFamilyPayloadModel {
    /**
    * The CSS font-family value to apply to the selected text.
    *
    * Accepts a single font name, a comma-separated font stack with fallbacks,
    * or generic font family keywords (serif, sans-serif, monospace, etc.).
    *
    * @type {string}
    * @example 'Arial', 'Georgia', '"Courier New", monospace'
    */
    family: string;
}

