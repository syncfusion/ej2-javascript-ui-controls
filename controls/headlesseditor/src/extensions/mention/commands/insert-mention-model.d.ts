import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { markQuietRemoval, markUndoBoundary, markUndoJoin } from '../../../pm/adapters/undo-boundary';
import { PMEditorState, PMMark, PMNode, PMNodeType, PMResolvedPos, PMTransaction, TextSelection } from '../../../pm/pm-guard';
import { MENTION_NODE, MentionAttributes, getMentionLimits, normalizeMentionAttrs } from '../mention-utils';

/**
* InsertMentionPayload — data for `editor.commands.insertMention()`.
*/

export interface InsertMentionPayloadModel {
    /** Stable application-defined identity (e.g. user ID). Required. */
    id: string;
    /** Display label without the trigger character. Required. */
    label: string;
    /** Mention kind. Defaults to `'user'`. */
    kind?: string;
    /**
    * Range to replace, usually the typed `@query`. `from` inclusive, `to` exclusive.
    * When omitted, the current selection is replaced.
    */
    range?: { from: number; to: number };
    /**
    * Text the range must still contain (e.g. `'@mani'`). When provided and the
    * live text differs, the command does nothing: the range is stale because
    * the document or the selection changed after the query was captured.
    */
    expectedText?: string;
}

