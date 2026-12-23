import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { pmWrapInList, pmLift, pmLiftListItem, ResolvedPos } from '../../../pm/pm-guard';
import { DEFAULT_BULLET_LIST_STYLE, DEFAULT_ORDERED_LIST_STYLE, buildListAttributes } from './list-style-defaults';
import { PMNodeType, PMSchema, PMEditorState, PMTransaction, PMNode, PMFragment, PMMark, PMCommand, TextSelection, PMSelection } from '../../../pm/pm-guard';

/**
* toggle-list-type.ts — Internal infrastructure command.
*
* Wraps the selection in a list node when not in a list; lifts out when
* already inside a list of the same type.
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface ToggleListTypePayloadModel {
    /**
    * toggle-list-type.ts — Internal infrastructure command.
    *
    * Wraps the selection in a list node when not in a list; lifts out when
    * already inside a list of the same type.
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    listType: 'bullet' | 'ordered' | 'task';
    /** When true, active marks are preserved on the new list item after toggling. */
    keepMarks?: boolean;
    /**
    * CSS `list-style-type` value for the target list container. Applies to
    * `bullet` and `ordered` lists only. When omitted, the target type's
    * default style (`disc` / `decimal`) is used to build fresh list attrs;
    * when the selection already sits in a list of the same type and the
    * current style differs, the list is updated instead of lifted.
    */
    listStyleType?: string;
    /**
    * Checked state applied to task items when toggling into a task list.
    * When omitted, the existing default behavior (unchecked on wrap,
    * preserved on conversion) is unchanged. Task lists ignore
    * `listStyleType`.
    */
    checked?: boolean;
}

