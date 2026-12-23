import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMMark, PMMarkType, PMSchema, PMTransaction, TextSelection } from '../../../pm/pm-guard';

/**
* setLink Command
*
* Applies a link mark to the current selection. Optionally replaces the
* selection with custom display text.
*
* Modes:
*  - Mark-only: no displayText → selection gets the link, text unchanged
*  - Mark + Text: displayText → selection replaced + wrapped in link
*
* URL is validated to block javascript:/data:/vbscript: XSS vectors.
*/

export interface SetLinkPayloadModel {
    /** Destination URL of the link. */
    href: string;
    /** Tooltip text shown on hover. */
    title?: string | null;
    /** Where to open the link (`_blank`, `_self`, etc.). */
    target?: string | null;
    /** Link relationship metadata (`noopener noreferrer`, etc.). */
    rel?: string | null;
    /**
    * Optional display text. When provided, the current selection is
    * replaced with this text in the same transaction so the link mark
    * wraps the new text. Falls back to current selection text, then href.
    * If omitted, the selection is left as-is (mark-only).
    */
    displayText?: string;
}

