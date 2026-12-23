import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMNode, PMTransaction } from '../../../pm/pm-guard';
import { findTableContext } from '../adapters/table-property-helper';
import { TABLE_COMMAND_META_KEY } from '../table-constants';
import { TableOptions } from '../table';

/**
* Payload of `setFreezeRowMode`.
*
* @example
* ```typescript
* editor.commands.setFreezeRowMode({ freezeMode: 'pushOff' });
* ```
*/

export interface FreezeRowPayloadModel {
    /**
    * Payload of `setFreezeRowMode`.
    *
    * @example
    * ```typescript
    * editor.commands.setFreezeRowMode({ freezeMode: 'pushOff' });
    * ```
    */
    freezeMode: FreezeRowMode;
}

