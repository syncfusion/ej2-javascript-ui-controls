/**
 * Block command plugin shared by the block extensions (heading, quote,
 * callout, horizontal rule, code block, collapsible). Each extension passes
 * only its own commands.
 */

import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';
import { CommandHandler, CommandPlugin } from '../../command-plugin';

/**
 * Handles block commands on the block execution channel.
 *
 * @hidden
 */
export class BlockCommandPlugin extends CommandPlugin {
    constructor(parent: IEditorCoreOptions, handlers: Record<string, CommandHandler>) {
        super(parent, events.blockExecution, handlers, false);
    }
}
