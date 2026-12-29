import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMNode, PMResolvedPos, PMSlice, PMTransaction, PMEditorState, TextSelection } from '../../../../pm/pm-guard';
import { InsertableContent, createContentSlice } from './content-slice';

/**
* Optional controls shared by both insertion commands.
*
* `updateSelection` defaults to `true`: the cursor is placed at the end of
* the inserted content. Set it to `false` to leave the selection mapped
* through the replacement instead of moving it to the end.
*/

export interface InsertContentOptionsModel {
    /**
    * Optional controls shared by both insertion commands.
    *
    * `updateSelection` defaults to `true`: the cursor is placed at the end of
    * the inserted content. Set it to `false` to leave the selection mapped
    * through the replacement instead of moving it to the end.
    */
    updateSelection?: boolean;
}

/**
* Payload for `insertContent`.
*
* `content` is an HTML string (trimmed value starts with `<`), a plain-text
* string, an `EditorNode`, an array of nodes, or a `DocumentRoot`.
*/

export interface InsertContentPayloadModel {
    /**
    * Payload for `insertContent`.
    *
    * `content` is an HTML string (trimmed value starts with `<`), a plain-text
    * string, an `EditorNode`, an array of nodes, or a `DocumentRoot`.
    */
    content: InsertableContent;
    options?: InsertContentOptions;
}

/**
* Payload for `insertContentAt`. The position — not the current selection —
* decides where the content goes.
*/

export interface InsertContentAtPayloadModel {
    /**
    * Payload for `insertContentAt`. The position — not the current selection —
    * decides where the content goes.
    */
    at: InsertContentPosition;
}

