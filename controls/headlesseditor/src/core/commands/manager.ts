/**
 * manager.ts — CommandManager
 *
 * Thin orchestrator. Looks up commands, builds the right executor, and
 * delegates to `CommandExecutor`. No event publishing, no batching, no PM lifecycle.
 *
 * Responsibilities:
 *  - `execute(name, payload?)` — registry lookup → ImmediateExecutor → CommandExecutor.run()
 *  - `canExecute(name, payload?)` — registry lookup → DryRunExecutor → CommandExecutor.run()
 */
import { CommandRegistration, CommandRegistry } from './registry';
import { CommandExecutor } from './executor';
import { ImmediateExecutor, DryRunExecutor } from './immediate-executor';
import { IntegrationManager } from '../../pm/integration/integration-manager';
import { EventBus } from '../events/event-bus';
import { EditorEvent } from '../events/editor-event';
import type { EditorRef } from './types';
import { BEFORE_COMMAND_EXECUTE, COMMAND_EXECUTED } from '../events/event-names';
import {
    BeforeCommandExecuteEventArgs,
    CommandExecutedEventArgs
} from '../events/public-events/command-events';

// ── CommandManager ────────────────────────────────────────────────────────────

export class CommandManager {
    private readonly registry: CommandRegistry;
    private readonly executor: CommandExecutor;
    private readonly integration: IntegrationManager;
    private readonly eventBus: EventBus | null;
    private editor: EditorRef | undefined;

    constructor(registry: CommandRegistry, integration: IntegrationManager, eventBus?: EventBus | null) {
        this.registry = registry;
        this.executor = new CommandExecutor();
        this.integration = integration;
        this.eventBus = eventBus ?? null;
    }

    /**
     * Binds the live editor instance after it has been constructed.
     *
     * Command contexts are created by this manager, but the manager itself is
     * required to build the editor. Binding in this second phase gives
     * extension commands access to the documented `ctx.editor` reference.
     *
     * @param {EditorRef} editor - Fully constructed editor instance.
     * @returns {void}
     * @hidden
     */
    public bindEditor(editor: EditorRef): void {
        this.editor = editor;
    }

    /**
     * Execute a command by name.
     *
     * Publishes `beforeCommandExecute` before the command runs. A subscriber
     * that sets `cancel` stops the command: the executor is never built, no
     * transaction is created, and `commandExecuted` is not published.
     *
     * @param {string} name - Registered command name.
     * @param {*} [payload] - Optional payload — typed by the command's TPayload at runtime.
     * @returns {boolean} `true` if the command dispatched a transaction; `false` otherwise.
     * @hidden
     */
    public execute(name: string, payload?: unknown): boolean {
        // Throws UnknownCommandError if not found
        const registration: CommandRegistration = this.registry.get(name);

        const beforeExecuteEvent: EditorEvent<BeforeCommandExecuteEventArgs> = {
            type: BEFORE_COMMAND_EXECUTE,
            payload: {
                name,
                payload,
                cancel: false
            }
        };
        this.eventBus.publish(beforeExecuteEvent);
        if (beforeExecuteEvent.payload.cancel) {
            return false;
        }

        const target: ImmediateExecutor = new ImmediateExecutor(this.integration, this.editor);
        const focusAfterDispatch: boolean = registration.command.meta?.focusAfterDispatch ?? false;
        try {
            // Run the command and record whether it dispatched a transaction.
            const dispatched: boolean = this.executor.run(registration.command, payload, target);
            if (dispatched && focusAfterDispatch) {
                // Restore DOM focus after commands that update or recreate their NodeView.
                this.integration.focusView(true);
            }
            const executedEvent: EditorEvent<CommandExecutedEventArgs> = {
                type: COMMAND_EXECUTED,
                payload: {
                    name,
                    payload
                }
            };
            this.eventBus.publish(executedEvent);
            // Tell the caller whether the command actually changed editor state.
            return dispatched;
        } finally {
            if (!focusAfterDispatch) {
                this.integration.focusView();
            }
        }
    }

    /**
     * Check whether a command would execute successfully in the current state.
     *
     * Uses a dry-run (no-dispatch) variant — never mutates state.
     * Returns `false` (not throw) for unknown command names.
     *
     * @param {string} name - Registered command name.
     * @param {*} [payload] - Optional payload.
     * @returns {boolean} `true` if the command would succeed; `false` otherwise.
     * @hidden
     */
    public canExecute(name: string, payload?: unknown): boolean {
        if (!this.registry.has(name)) {
            return false;
        }
        const registration: CommandRegistration = this.registry.get(name);
        const target: DryRunExecutor = new DryRunExecutor(this.integration, this.editor);
        return this.executor.run(registration.command, payload, target);
    }
}
