import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { setMarkCommand } from '../../../core/commands/builtins/formatting/set-mark';

/**
* Payload for the `setHighlight` command.
*
* Specifies the background color (highlight) to apply to selected text.
* The color value is a CSS color that can be specified as hex, rgb, rgba, or named colors.
*
* @interface SetHighlightPayload
*
* @example
* ```typescript
* // Apply yellow highlight with hex color
* editor.commands.setHighlight({ color: '#ffff00' });
*
* // Apply highlight with RGB color
* editor.commands.setHighlight({ color: 'rgb(255, 255, 0)' });
*
* // Apply highlight with named color
* editor.commands.setHighlight({ color: 'yellow' });
* ```
*/

export interface SetHighlightPayloadModel {
    /**
    * The CSS color value for the background highlight.
    *
    * Accepts hex colors (#RRGGBB), RGB/RGBA values (rgb(r, g, b) or rgba(r, g, b, a)),
    * HSL/HSLA values, or named CSS colors (yellow, blue, etc.).
    *
    * @type {string}
    * @example '#ffff00', 'rgb(255, 255, 0)', 'yellow'
    */
    color: string;
}

