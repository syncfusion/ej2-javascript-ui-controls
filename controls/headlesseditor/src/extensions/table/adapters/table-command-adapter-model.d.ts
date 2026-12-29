import { appendTrailingParagraphIfFinal } from '../../common/insert-trailing-paragraph';
import { TABLE_ACTIVE_CELL_META_KEY } from '../table-constants';
import type { MergeDirection } from '../commands/merge-cells';
import type { SplitDirection } from '../commands/split-cell';
import {    HeaderTarget,    toggleHeaderAxis,    updateHeaderColumns,    finalizeHeaders} from './table-header-helper';
import {    PMEditorState,    PMTransaction,    PMNode,    PMNodeType,    PMResolvedPos,    PMSchema,    PMTableMap,    PMTableRect,    pmAddRow,    pmAddColumn,    pmAddColumnBefore,    pmAddColumnAfter,    pmDeleteColumn,    pmAddRowBefore,    pmAddRowAfter,    pmDeleteRow,    pmDeleteTable,    pmSetCellAttr,    pmGoToNextCell,    pmMergeCells,    pmSplitCell,    pmAddColSpan,    pmTableNodeTypes,    PMSelection,    TextSelection,    AllSelection,    PMCellSelection} from '../../../pm/pm-guard';

/**
* Anchor for an index-based insertion.
*
* The `cellPath` identifies the anchor cell from the document root (same
* path format as `TableService.CellContext.cellPath`). When no anchor is
* supplied, the insertion is anchored to the cursor's cell.
*/

export interface InsertionAnchorModel {
    /** Path from the document root to the anchor cell. */
    cellPath: number[];
}

