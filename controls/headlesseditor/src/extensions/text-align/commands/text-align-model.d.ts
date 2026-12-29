import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNode } from '../../../pm/pm-guard';

/**
* text-align.ts — Public facade: set text alignment on the selected block.
*
* Stores alignment as a node attribute (`align`) on block-level nodes via
* `tr.setNodeMarkup`. Iterates all selected block nodes.
*
* The set of block types that participate in alignment is supplied by the
* caller via the factory parameter. The default value for that list is
* owned by the `textAlignExtension` (`TextAlignOptions.types`), not by
* this module — the command has no opinion on which block types are
* alignable; it merely applies the supplied filter.
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface SetTextAlignPayloadModel {
    /**
    * text-align.ts — Public facade: set text alignment on the selected block.
    *
    * Stores alignment as a node attribute (`align`) on block-level nodes via
    * `tr.setNodeMarkup`. Iterates all selected block nodes.
    *
    * The set of block types that participate in alignment is supplied by the
    * caller via the factory parameter. The default value for that list is
    * owned by the `textAlignExtension` (`TextAlignOptions.types`), not by
    * this module — the command has no opinion on which block types are
    * alignable; it merely applies the supplied filter.
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    align: 'left' | 'center' | 'right' | 'justify';
}

