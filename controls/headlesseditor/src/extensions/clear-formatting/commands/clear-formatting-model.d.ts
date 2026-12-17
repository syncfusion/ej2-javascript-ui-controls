import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMMark, PMMarkType, PMTransaction, PMNode, PMNodeType, PMNodeRange, PMResolvedPos, liftTarget} from '../../../pm/pm-guard';

/** Optional payload accepted by the `clearFormatting` command. */

export interface ClearFormattingPayloadModel {
    /** Remove inline marks. Defaults to `true`. */
    clearMarks?: boolean;
    /** Normalize eligible block nodes. Defaults to `false`. */
    clearNodes?: boolean;
    /** Whether to remove links that are normally preserved by clear formatting. Defaults to false. */
    ignoreClearable?: boolean;
}

