import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { toggleBlockStructureCommand } from '../../../core/commands/builtins/structure/toggle-block-structure';
import { CalloutExtensionOptions, resolveDefaultVariant } from '../callout';

/**
* Public facade: toggle callout block on selection.
* Delegates to toggleBlockStructure with blockType='callout'.
*/

export interface ToggleCalloutPayloadModel {
    /**
    * Public facade: toggle callout block on selection.
    * Delegates to toggleBlockStructure with blockType='callout'.
    */
    variant?: string;
}

