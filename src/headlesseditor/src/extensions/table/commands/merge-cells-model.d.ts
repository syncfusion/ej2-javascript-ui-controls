import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { canMergeCells, mergeCellsPM } from '../adapters';
import { PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

/**
* Payload of `mergeCells`. Omit it to merge the current cell selection.
*/

export interface MergeCellsPayloadModel {
    /** Merge the current cell with its neighbours in this direction. Header and body cells can be merged together. */
    direction?: MergeDirection;
    /** Number of neighbouring cells to merge (default 1). Fewer are merged when fewer are eligible. */
    neighborCount?: number;
    /** Merge every eligible neighbouring cell in the direction. Takes precedence over `neighborCount`. */
    mergeAll?: boolean;
}

