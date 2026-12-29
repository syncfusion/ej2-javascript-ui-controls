/**
 * Inline command plugin shared by the inline extensions (bold, italic, font
 * color, and the others). Each extension passes only its own commands.
 */

import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';
import { CommandHandler, CommandPlugin } from '../../command-plugin';

export { CommandHandler as InlineCommandHandler } from '../../command-plugin';

/**
 * Handles inline commands on the inline execution channel and calls the
 * payload callback after a handled command.
 *
 * @hidden
 */
export class InlineCommandPlugin extends CommandPlugin {
    constructor(parent: IEditorCoreOptions, handlers: Record<string, CommandHandler>) {
        super(parent, events.inlineExecution, handlers, true);
    }
}
