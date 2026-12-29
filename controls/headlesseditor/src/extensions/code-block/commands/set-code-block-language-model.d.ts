import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import {    PMEditorState,    PMNodeType,    PMResolvedPos,    PMTransaction} from '../../../pm/pm-guard';

/** Payload for `setCodeBlockLanguage`. Only the new language is required. */

export interface SetCodeBlockLanguagePayloadModel {
    /** Payload for `setCodeBlockLanguage`. Only the new language is required. */
    language: string;
}

