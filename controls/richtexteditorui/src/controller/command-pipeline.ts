import { RichTextEditorUI } from '../richtexteditor-ui/richtexteditor-ui';
import * as events from '../common/constant';
import { IEditorCoreOptions } from '../core/base/interface';
import { FormattingState } from '../common/services/formatting-state.service';
import {
    BeforeCommandExecuteEventArgs, CommandExecutedEventArgs, CommandName, CommandSource, CommandStatus, WorkflowCommandMap
} from '../common/command-catalog';
import { EditorCommandName } from './interface';
import { HeadlessEditor } from '@syncfusion/ej2-headless-editor';

/**
 * Describes one command run.
 *
 * @hidden
 */
export interface CommandRequest {
    /** The command to run. */
    command: CommandName;
    /** The command value. */
    value?: unknown;
    /** Where the command came from. */
    source: CommandSource;
    /** The DOM event that started the command. */
    originalEvent?: MouseEvent | KeyboardEvent;
    /** Extra read-only data passed to both events. */
    context?: Object;
    /** Where a table insert opens its popup from. */
    requestType?: string;
    /** Runs the command instead of the registered handler (workflow commands only). */
    handler?: WorkflowHandler;
}

/**
 * What a workflow handler reports back.
 *
 * @hidden
 */
export interface WorkflowResult {
    /** Defaults to `success`. */
    status?: CommandStatus;
    /** `true` when the handler changed the document. */
    documentChanged?: boolean;
    /** Failure or abort message. */
    reason?: string;
}

/**
 * A module handler for a workflow command.
 *
 * @hidden
 */
export interface WorkflowHandler {
    /** Returns `false` when the command cannot run. */
    canExecute?: (value: unknown) => boolean;
    /** Runs the command with the final value. */
    run: (value: unknown) => WorkflowResult | void | Promise<WorkflowResult | void>;
}

/** RTE command of the mark or node an input rule applies; anything else is reported as `autoFormat`. */
const inputRuleTargets: { [key: string]: { [key: string]: CommandName } } = {
    inputRuleMark: {
        bold: 'bold', italic: 'italic', underline: 'underline', strike: 'strikethrough', strikethrough: 'strikethrough',
        code: 'inlineCode', inlineCode: 'inlineCode'
    },
    inputRuleWrap: { blockquote: 'blockQuote', blockQuote: 'blockQuote', bulletList: 'bulletList', orderedList: 'numberedList' },
    inputRuleInsert: { horizontalRule: 'horizontalRule' }
};

const workflowCommands: string[] = ['print', 'importWord', 'importHtml', 'importMarkdown', 'exportWord', 'exportPdf', 'exportHtml',
    'exportMarkdown', 'showSourceCode', 'hideSourceCode', 'enterFullScreen', 'exitFullScreen', 'restoreVersion', 'insertAIContent'];

interface HeadlessBeforeArgs {
    name: string;
    payload?: unknown;
    cancel: boolean;
}

/** State of one Headless-backed run: the Headless events raise the Modern RTE events using this metadata. */
interface HeadlessRun {
    request: CommandRequest;
    commandId: string;
    value: unknown;
    depth: number;
    beforeRaised: boolean;
    cancelled: boolean;
    result: CommandExecutedEventArgs;
}

interface PendingRule {
    request: CommandRequest;
    commandId: string;
    headlessName: string;
    value: unknown;
}

/**
 * The single place that raises `beforeCommandExecute` and `commandExecuted`.
 *
 * @hidden
 */
export class CommandPipeline {
    private relayBefore: (payload: HeadlessBeforeArgs) => void = null;
    private relayExecuted: (payload: { name: string }) => void = null;
    private pendingRule: PendingRule = null;
    private current: HeadlessRun = null;
    private tickSource: CommandSource = null;
    private counter: number = 0;
    private handlers: { [key: string]: WorkflowHandler } = {};
    private activeCount: number = 0;
    private changeCounters: { [id: string]: boolean } = {};
    private readonly editorCore: IEditorCoreOptions;

    constructor(editorCore: IEditorCoreOptions) {
        this.editorCore = editorCore;
    }

    /**
     * Registers the handler of a workflow command.
     *
     * @param {string} command - The workflow command name.
     * @param {WorkflowHandler} handler - The handler.
     * @returns {void}
     * @hidden
     */
    public registerHandler(command: keyof WorkflowCommandMap, handler: WorkflowHandler): void {
        this.handlers[command as string] = handler;
    }

    /**
     * Reports `commands()` calls made in the current tick with the given source instead of `api`.
     * Used by UI that applies commands through the `commands()` builders, such as the slash menu.
     *
     * @param {CommandSource} source - The source to report.
     * @returns {void}
     * @hidden
     */
    public useSourceForTick(source: CommandSource): void {
        this.tickSource = source;
        window.setTimeout((): void => { this.tickSource = null; }, 0);
    }

    /**
     * Notes a Headless `documentChanged` for every command that is running.
     *
     * @returns {void}
     * @hidden
     */
    public noteDocumentChanged(): void {
        Object.keys(this.changeCounters).forEach((id: string): void => {
            this.changeCounters[id as string] = true;
        });
    }

    /**
     * Subscribes to the Headless command events while the application listens to the command events, and
     * unsubscribes otherwise. Input rules reach the application through this relay.
     *
     * @param {RichTextEditorUI} self - The editor.
     * @returns {void}
     * @hidden
     */
    public updateInputRuleRelay(self: RichTextEditorUI): void {
        const editor: HeadlessEditor = this.editorCore && (this.editorCore as unknown as { editor: HeadlessEditor }).editor;
        if (!editor || self.isDestroyed || (editor as unknown as { isDestroyed: boolean }).isDestroyed) {
            return;
        }
        if (!this.relayBefore) {
            this.relayBefore = (payload: HeadlessBeforeArgs): void => { this.onHeadlessBefore(self, payload); };
            this.relayExecuted = (payload: { name: string }): void => { this.onHeadlessExecuted(self, payload); };
            editor.on('beforeCommandExecute', this.relayBefore);
            editor.on('commandExecuted', this.relayExecuted);
        }
    }

    private onHeadlessBefore(self: RichTextEditorUI, payload: HeadlessBeforeArgs): void {
        const ctx: HeadlessRun = this.current;
        if (!ctx) {
            this.onRuleBefore(self, payload);
            return;
        }
        if (ctx.cancelled) {
            payload.cancel = true;
            return;
        }
        ctx.depth++;
        if (ctx.beforeRaised || self.isDestroyed) {
            return;
        }
        ctx.beforeRaised = true;
        const request: CommandRequest = ctx.request;
        const args: BeforeCommandExecuteEventArgs = {
            name: 'beforeCommandExecute',
            commandId: ctx.commandId,
            command: request.command,
            value: request.value,
            source: request.source,
            isInteracted: request.source !== 'api',
            originalEvent: request.originalEvent,
            context: request.context,
            cancel: false
        } as BeforeCommandExecuteEventArgs;
        self.trigger(events.beforeCommandExecute, args);
        ctx.value = args.value;
        if (args.cancel) {
            ctx.cancelled = true;
            payload.cancel = true;
            ctx.depth--;
        }
    }

    private onHeadlessExecuted(self: RichTextEditorUI, payload: { name: string }): void {
        const ctx: HeadlessRun = this.current;
        if (!ctx) {
            this.onRuleExecuted(self, payload);
            return;
        }
        ctx.depth = Math.max(0, ctx.depth - 1);
        if (ctx.depth > 0 || ctx.result || self.isDestroyed) {
            return;
        }
        const changed: boolean = this.changeCounters[ctx.commandId as string] === true;
        const status: CommandStatus = changed ? 'success' : 'noop';
        const args: CommandExecutedEventArgs = this.buildExecuted(ctx.request, ctx.commandId, ctx.value, status, changed);
        ctx.result = args;
        this.raiseExecuted(self, ctx.request, args);
    }

    private raiseExecuted(self: RichTextEditorUI, request: CommandRequest, args: CommandExecutedEventArgs): void {
        const ok: boolean = args.status === 'success' || args.status === 'noop';
        if (ok) {
            const state: FormattingState = self.formattingStateService.refreshFormattingState(this.editorCore as unknown as any);
            self.triggerUpdatedToolbarStatus(state);
        }
        self.trigger(events.commandExecuted, args);
        if (ok) {
            self.notify(events.insertCompleted, { args: args, value: request.command, event: request.originalEvent });
        }
    }

    /**
     * Unsubscribes from the Headless command events.
     *
     * @param {RichTextEditorUI} self - The editor.
     * @returns {void}
     * @hidden
     */
    public removeInputRuleRelay(self: RichTextEditorUI): void {
        const editor: HeadlessEditor = this.editorCore && (this.editorCore as unknown as { editor: HeadlessEditor }).editor;
        if (editor && !(editor as unknown as { isDestroyed: boolean }).isDestroyed) {
            editor.off('beforeCommandExecute', this.relayBefore);
            editor.off('commandExecuted', this.relayExecuted);
        }
        this.relayBefore = null;
        this.relayExecuted = null;
        this.pendingRule = null;
    }

    private resolveRule(payload: HeadlessBeforeArgs): { command: CommandName; value: unknown } | null {
        const name: string = payload.name;
        if (name.indexOf('inputRule') !== 0) {
            return null;
        }
        const data: { markType?: string; nodeType?: string; attrs?: { level?: number } } = (payload.payload || {}) as {
            markType?: string; nodeType?: string; attrs?: { level?: number };
        };
        const targets: { [key: string]: CommandName } = inputRuleTargets[name as string];
        const target: string = data.markType || data.nodeType;
        if (name === 'inputRuleTransform' && target === 'heading' && data.attrs && data.attrs.level >= 1 && data.attrs.level <= 4) {
            return { command: ('heading' + data.attrs.level) as CommandName, value: undefined };
        }
        if (targets && targets[target as string]) {
            return { command: targets[target as string], value: undefined };
        }
        return { command: 'autoFormat', value: { rule: name } };
    }

    private onRuleBefore(self: RichTextEditorUI, payload: HeadlessBeforeArgs): void {
        this.pendingRule = null;
        if (this.activeCount > 0 || self.isDestroyed) {
            return;
        }
        const rule: { command: CommandName; value: unknown } | null = this.resolveRule(payload);
        if (!rule) {
            return;
        }
        const request: CommandRequest = { command: rule.command, value: rule.value, source: 'inputRule' };
        const commandId: string = 'cmd-' + (++this.counter);
        const beforeArgs: BeforeCommandExecuteEventArgs = {
            name: 'beforeCommandExecute', commandId: commandId, command: rule.command, value: rule.value, source: 'inputRule',
            isInteracted: true, cancel: false
        } as BeforeCommandExecuteEventArgs;
        self.trigger(events.beforeCommandExecute, beforeArgs);
        if (beforeArgs.cancel) {
            payload.cancel = true;
            self.trigger(events.commandExecuted, this.buildExecuted(request, commandId, beforeArgs.value, 'cancelled', false));
            return;
        }
        this.pendingRule = { request: request, commandId: commandId, headlessName: payload.name, value: beforeArgs.value };
        this.changeCounters[commandId as string] = false;
    }

    private onRuleExecuted(self: RichTextEditorUI, payload: { name: string }): void {
        const pending: PendingRule = this.pendingRule;
        if (!pending || pending.headlessName !== payload.name || self.isDestroyed) {
            return;
        }
        this.pendingRule = null;
        const changed: boolean = this.changeCounters[pending.commandId as string] === true;
        delete this.changeCounters[pending.commandId as string];
        self.trigger(events.commandExecuted,
                     this.buildExecuted(pending.request, pending.commandId, pending.value, changed ? 'success' : 'noop', changed));
    }

    /**
     * Runs a Headless operation without raising any event.
     *
     * @param {EditorCommandName} command - The Headless-backed command.
     * @param {unknown} value - The command value.
     * @returns {void}
     * @hidden
     */
    public runInternal(command: EditorCommandName, value?: unknown): void {
        if (this.editorCore && this.editorCore.observer) {
            this.editorCore.observer.notify(events.executeCommand, { action: command, args: value, callBack: undefined });
        }
    }

    /**
     * Runs a command through the lifecycle.
     *
     * @param {RichTextEditorUI} self - The editor.
     * @param {CommandRequest} request - The request.
     * @returns {Promise<CommandExecutedEventArgs>} Resolves with the `commandExecuted` arguments; never rejects.
     * @hidden
     */
    public run(self: RichTextEditorUI, request: CommandRequest): Promise<CommandExecutedEventArgs> {
        if (this.tickSource && request.source === 'api') {
            request.source = this.tickSource;
        }
        const command: CommandName = request.command;
        const isWorkflow: boolean = workflowCommands.indexOf(command as string) !== -1;
        const handler: WorkflowHandler = isWorkflow ? (request.handler || this.handlers[command as string]) : undefined;
        const unavailable: boolean = !self || self.isDestroyed || typeof command !== 'string' || !command ||
            (isWorkflow && (!handler || (handler.canExecute && !handler.canExecute(request.value))));
        if (unavailable) {
            return Promise.resolve(this.buildExecuted(request, 'cmd-0', request.value, 'failed', false, 'unknown'));
        }
        if (!isWorkflow && (self.enabled === false || self.readOnly)) {
            return Promise.resolve(this.buildExecuted(request, 'cmd-0', request.value, 'failed', false, 'disabled'));
        }
        const commandId: string = 'cmd-' + (++this.counter);
        return new Promise<CommandExecutedEventArgs>((resolve: (args: CommandExecutedEventArgs) => void): void => {
            const beforeArgs: BeforeCommandExecuteEventArgs = {
                name: 'beforeCommandExecute',
                commandId: commandId,
                command: command,
                value: request.value,
                source: request.source,
                isInteracted: request.source !== 'api',
                originalEvent: request.originalEvent,
                context: request.context,
                cancel: false
            } as BeforeCommandExecuteEventArgs;
            let finished: boolean = false;
            // `silent` settles the promise without raising `commandExecuted` (a cancelled command or one already reported).
            const finish: (value: unknown, status: CommandStatus, changed: boolean, reason?: string, silent?: boolean) => void =
                (value: unknown, status: CommandStatus, changed: boolean, reason?: string, silent?: boolean): void => {
                    if (finished) {
                        return;
                    }
                    finished = true;
                    delete this.changeCounters[commandId as string];
                    this.activeCount = Math.max(0, this.activeCount - 1);
                    const args: CommandExecutedEventArgs = this.buildExecuted(request, commandId, value, status, changed, reason);
                    if (!self.isDestroyed && !silent && status !== 'cancelled') {
                        this.raiseExecuted(self, request, args);
                    } else if (!self.isDestroyed && silent && (status === 'success' || status === 'noop')) {
                        // The Headless event already raised `commandExecuted`; refresh again for what the plugin did afterwards.
                        self.triggerUpdatedToolbarStatus(
                            self.formattingStateService.refreshFormattingState(this.editorCore as unknown as any));
                    }
                    resolve(args);
                };
            this.activeCount++;
            this.changeCounters[commandId as string] = false;
            // `table` only opens the Insert Table dialog, so like the workflow commands it is an RTE-only action.
            if (!isWorkflow && command !== 'table') {
                this.runHeadless(self, request, commandId, finish);
                return;
            }
            const proceed: (args: BeforeCommandExecuteEventArgs) => void = (args: BeforeCommandExecuteEventArgs): void => {
                if (args.cancel) {
                    finish(args.value, 'cancelled', false);
                    return;
                }
                if (isWorkflow) {
                    this.runWorkflow(handler, commandId, args.value, finish);
                } else {
                    this.runTable(self, request, commandId, finish);
                }
            };
            this.raiseBefore(self, beforeArgs, proceed, (error: unknown): void => {
                finish(request.value, 'failed', false, error && (error as Error).message ? (error as Error).message : String(error));
            });
        });
    }

    /**
     * Raises `beforeCommandExecute` and waits for a promise returned by the handler. The component's own
     * `trigger` waits for promises only in Blazor mode, so the handler is called here.
     *
     * @param {RichTextEditorUI} self - The editor.
     * @param {BeforeCommandExecuteEventArgs} args - The event arguments.
     * @param {Function} proceed - Called when the handler finished.
     * @param {Function} fail - Called when the handler threw or rejected.
     * @returns {void}
     * @private
     */
    private raiseBefore(self: RichTextEditorUI, args: BeforeCommandExecuteEventArgs, proceed: (args: BeforeCommandExecuteEventArgs) => void,
                        fail: (error: unknown) => void): void {
        const blazor: string = 'Blazor';
        const handler: Function = (self as unknown as { [key: string]: Function }).beforeCommandExecute;
        if (typeof handler !== 'function' || (window as unknown as { [key: string]: Object })[blazor as string]) {
            try {
                self.trigger(events.beforeCommandExecute, args, proceed);
            } catch (error) {
                fail(error);
            }
            return;
        }
        try {
            const result: unknown = handler.call(self, args);
            if (result && typeof (result as Promise<void>).then === 'function') {
                (result as Promise<void>).then((): void => { proceed(args); }, fail);
            } else {
                proceed(args);
            }
        } catch (error) {
            fail(error);
        }
    }

    private runWorkflow(handler: WorkflowHandler, commandId: string, value: unknown,
                        finish: (value: unknown, status: CommandStatus, changed: boolean, reason?: string) => void): void {
        const done: (result: WorkflowResult | void) => void = (result: WorkflowResult | void): void => {
            const outcome: WorkflowResult = result || {};
            finish(value, outcome.status || 'success', !!outcome.documentChanged, outcome.reason);
        };
        const fail: (error: unknown) => void = (error: unknown): void => {
            finish(value, 'failed', false, error && (error as Error).message ? (error as Error).message : String(error));
        };
        try {
            const result: WorkflowResult | void | Promise<WorkflowResult | void> = handler.run(value);
            if (result && typeof (result as Promise<WorkflowResult | void>).then === 'function') {
                (result as Promise<WorkflowResult | void>).then(done, fail);
            } else {
                done(result as WorkflowResult | void);
            }
        } catch (error) {
            fail(error);
        }
    }

    private runTable(self: RichTextEditorUI, request: CommandRequest, commandId: string,
                     finish: (value: unknown, status: CommandStatus, changed: boolean, reason?: string, silent?: boolean) => void): void {
        try {
            self.notify(events.insertTable, {
                callBack: (): void => {
                    const changed: boolean = this.changeCounters[commandId as string] === true;
                    finish(request.value, changed ? 'success' : 'noop', changed);
                },
                source: request.requestType === 'Text' ? 'textQuickToolbar' : undefined
            });
        } catch (error) {
            finish(request.value, 'failed', false, (error as Error).message);
        }
    }

    /**
     * Runs a Headless-backed command. The Headless `beforeCommandExecute` / `commandExecuted` events raise the
     * Modern RTE events (see `onHeadlessBefore` / `onHeadlessExecuted`); this method only supplies the metadata.
     *
     * @param {RichTextEditorUI} self - The editor.
     * @param {CommandRequest} request - The request.
     * @param {string} commandId - The command id.
     * @param {Function} finish - Settles the run.
     * @returns {void}
     * @private
     */
    private runHeadless(self: RichTextEditorUI, request: CommandRequest, commandId: string,
                        finish: (value: unknown, status: CommandStatus, changed: boolean, reason?: string,
                            silent?: boolean) => void): void {
        const ctx: HeadlessRun = {
            request: request, commandId: commandId, value: request.value, depth: 0, beforeRaised: false, cancelled: false, result: null
        };
        const complete: () => void = (): void => {
            if (ctx.cancelled) {
                finish(ctx.value, 'cancelled', false);
            } else if (ctx.result) {
                finish(ctx.value, ctx.result.status, ctx.result.documentChanged, ctx.result.reason, true);
            } else {
                finish(ctx.value, 'noop', false, undefined, true);
            }
        };
        const previous: HeadlessRun = this.current;
        const command: string = request.command as string;
        this.current = ctx;
        try {
            this.editorCore.observer.notify(events.executeCommand, {
                action: command,
                args: request.value,
                callBack: complete
            });
            // Plugins run synchronously; one that never calls back is finished here, and a late callback is ignored.
            complete();
        } catch (error) {
            // Keep the pair: no `commandExecuted` when `beforeCommandExecute` was never raised or the command was already reported.
            finish(ctx.value, 'aborted', false, (error as Error).message, !ctx.beforeRaised || !!ctx.result);
        } finally {
            this.current = previous;
        }
    }

    private buildExecuted(request: CommandRequest, commandId: string, value: unknown, status: CommandStatus, changed: boolean,
                          reason?: string): CommandExecutedEventArgs {
        return {
            name: 'commandExecuted',
            commandId: commandId,
            command: request.command,
            value: value,
            source: request.source,
            isInteracted: request.source !== 'api',
            status: status,
            documentChanged: changed,
            reason: reason,
            context: request.context
        } as CommandExecutedEventArgs;
    }
}
