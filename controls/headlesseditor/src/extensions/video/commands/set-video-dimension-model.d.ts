import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNode, NodeSelection } from '../../../pm/pm-guard';

/** @public */

export interface SetVideoDimensionPayloadModel {
    /** @public */
    width?: number | null;
    height?: number | null;
}

