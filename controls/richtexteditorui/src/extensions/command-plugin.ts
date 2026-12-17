/**
 * Command plugin shared by the built-in extensions.
 *
 * `EditorCore` notifies one observer channel per command family (inline, block,
 * and so on). Each extension creates its own plugin with only the commands it
 * owns, so a extension that is not loaded leaves no handler behind and its
 * command code is not pulled into the bundle. The command maps live in the
 * extension files.
 */

import { EditorCommandName } from '../controller/interface';
import { IEditorCoreOptions } from '../core/base/interface';
import * as events from '../core/constants';

/**
 * Payload sent on a command channel.
 */
export interface CommandExecutionPayload {
    command: EditorCommandName;
    args: Object;
    callBack: Function;
}

/**
 * Runs one command against the headless editor.
 */
export type CommandHandler = (core: IEditorCoreOptions, args: Object) => void;

/**
 * Listens on one observer channel and runs the commands it owns.
 *
 * @hidden
 */
export class CommandPlugin {
    public parent: IEditorCoreOptions;
    private channel: string;
    private handlers: Record<string, CommandHandler>;
    private notifyCallBack: boolean;
    /**
     * Per-instance handler. The observer ignores a handler function it already
     * holds, so each plugin on a shared channel needs its own function.
     */
    private readonly onExecute: (args: CommandExecutionPayload) => void;
    private readonly onDestroy: () => void;

    /**
     * @param {IEditorCoreOptions} parent - Editor core that owns the observer.
     * @param {string} channel - Observer channel, such as `inline-executeAction`.
     * @param {Record<string, CommandHandler>} handlers - Command name to handler.
     * @param {boolean} notifyCallBack - Whether to call the payload callback after a handled command.
     */
    constructor(parent: IEditorCoreOptions, channel: string, handlers: Record<string, CommandHandler>, notifyCallBack: boolean) {
        this.parent = parent;
        this.channel = channel;
        this.handlers = handlers || {};
        this.notifyCallBack = notifyCallBack;
        this.onExecute = this.execute.bind(this);
        this.onDestroy = this.destroy.bind(this);
        this.parent.observer.on(this.channel, this.onExecute, this);
        this.parent.observer.on(events.destroyCore, this.onDestroy, this);
    }

    private execute(args: CommandExecutionPayload): void {
        const name: string = args ? args.command as string : '';
        if (!name || !Object.prototype.hasOwnProperty.call(this.handlers, name)) {
            return;
        }
        // eslint-disable-next-line security/detect-object-injection
        this.handlers[name](this.parent, args.args);
        if (this.notifyCallBack && args.callBack) {
            args.callBack({
                commmand: args.command
            });
        }
    }

    /**
     * Removes the channel listeners.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        if (this.parent && this.parent.observer) {
            this.parent.observer.off(this.channel, this.onExecute);
            this.parent.observer.off(events.destroyCore, this.onDestroy);
        }
    }
}
