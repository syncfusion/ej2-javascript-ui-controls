import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMNode, PMTransaction } from '../../../pm/pm-guard';

/** Payload for toggleTaskChecked — `pos` bypasses selection-based lookup. */

export interface ToggleTaskCheckedPayloadModel {
    /** Absolute document position of the taskItem node. When provided, selection is ignored. */
    pos?: number;
}

