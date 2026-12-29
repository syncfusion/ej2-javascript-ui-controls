import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { toggleListTypeCommand } from '../../list/commands/toggle-list-type';

/**
* toggle-task-list.ts — Public `toggleTaskList` command.
*
* Delegates to the internal `toggleListType` infrastructure command with
* `listType: 'task'`. Accepts an optional `checked` state applied to the
* task items created when toggling into a task list.
*/

export interface ToggleTaskListPayloadModel {
    /** When true, active marks are preserved on the new task item. */
    keepMarks?: boolean;
    /**
    * Checked state applied to the task items created when toggling into a
    * task list. When omitted, the existing default behavior (unchecked on
    * wrap, preserved on conversion) is unchanged.
    */
    checked?: boolean;
}

