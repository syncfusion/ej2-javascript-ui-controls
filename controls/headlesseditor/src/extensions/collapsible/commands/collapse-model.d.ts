import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNode } from '../../../pm/pm-guard';
import { findCollapsibleAncestorPos } from './collapsible-helpers';

/** Payload for collapse — `pos` bypasses selection-based lookup (used by NodeView). */

export interface CollapsePayloadModel {
    /** Absolute document position of the collapsible node. When provided, selection is ignored. */
    pos?: number;
}

