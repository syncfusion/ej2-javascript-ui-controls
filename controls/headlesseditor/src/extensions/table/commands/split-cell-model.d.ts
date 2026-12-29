import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { canSplitCell, splitCellPM } from '../adapters';
import { PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

/**
* Payload of `splitCell`. A merged cell needs no payload; a cell that is not
* merged needs a direction; a merged cell can take one to split in two.
*/

export interface SplitCellPayloadModel {
    /** `horizontal` splits into two side-by-side cells, `vertical` into two stacked cells. A merged cell splits in two along it; without a direction it splits into all its grid cells. A header cell can only be split along an axis it spans. */
    direction?: SplitDirection;
}

