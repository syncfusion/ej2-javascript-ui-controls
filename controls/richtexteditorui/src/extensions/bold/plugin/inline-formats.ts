/**
 * Bold plugin. Handles the Bold action from the toolbar, quick toolbar, and
 * keyboard routing by calling the headless `toggleBold` command.
 */

import { IEditorCoreOptions } from '../../../core/base/interface';
import { InlineCommandPlugin } from '../../inline/plugin/inline-formats';

/**
 * Handles the Bold action.
 *
 * @hidden
 */
export class BoldPlugin extends InlineCommandPlugin {
    constructor(parent: IEditorCoreOptions) {
        super(parent, {
            bold: (core: IEditorCoreOptions): void => {
                core.editor.commands.toggleBold();
            }
        });
    }
}
