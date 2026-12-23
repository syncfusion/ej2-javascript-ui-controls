import { EditorCommandMap } from '../controller/interface';

/**
 * Workflow commands that run in an RTE module handler instead of the Headless command manager.
 *
 * @hidden
 */
export interface WorkflowCommandMap {
    print: void;
    importWord: { file?: File };
    importHtml: { file?: File; html?: string };
    importMarkdown: { file?: File; markdown?: string };
    exportWord: { html: string; fileName: string };
    exportPdf: { html: string; fileName: string };
    exportHtml: { html: string; fileName: string };
    exportMarkdown: { markdown: string; fileName: string };
    showSourceCode: void;
    hideSourceCode: { source: string };
    enterFullScreen: void;
    exitFullScreen: void;
    restoreVersion: { versionId: string };
    insertAIContent: { content: string; mode: 'Insert' | 'Replace'; messageId: string };
    autoFormat: { rule: string };
}

/**
 * Maps every RTE command name to the type of its value.
 *
 * @hidden
 */
export type CommandValueMap = EditorCommandMap & WorkflowCommandMap;

/**
 * Every command name raised by `beforeCommandExecute` and `commandExecuted`.
 */
export type CommandName = Extract<keyof CommandValueMap, string>;

/**
 * Where a command was started from.
 */
export type CommandSource = 'toolbar' | 'quickToolbar' | 'keyboard' | 'slashCommand' | 'contextMenu' | 'sidebar' | 'dialog' | 'api' | 'inputRule';

/**
 * The outcome of a command.
 */
export type CommandStatus = 'success' | 'noop' | 'cancelled' | 'aborted' | 'failed';

/**
 * Event arguments of `beforeCommandExecute`, narrowed on `command`.
 */
export type BeforeCommandExecuteEventArgs = {
    [K in CommandName]: {
        /** Event name. */
        readonly name: 'beforeCommandExecute';
        /** Unique id (`cmd-<n>`) shared with the matching `commandExecuted`. */
        readonly commandId: string;
        /** The command that is about to run. */
        readonly command: K;
        /** The command value. A handler may change it. */
        value: CommandValueMap[K];
        /** Where the command came from. */
        readonly source: CommandSource;
        /** `false` when the command came from the `commands()` API. */
        readonly isInteracted: boolean;
        /** The DOM event that started the command, when there is one. */
        readonly originalEvent?: MouseEvent | KeyboardEvent;
        /** Extra read-only data, for example the comment delete reason. */
        readonly context?: Object;
        /** Set to `true` to stop the command. */
        cancel: boolean;
    }
}[CommandName];

/**
 * Event arguments of `commandExecuted`, narrowed on `command`.
 */
export type CommandExecutedEventArgs = {
    [K in CommandName]: {
        /** Event name. */
        readonly name: 'commandExecuted';
        /** Id shared with the matching `beforeCommandExecute`. */
        readonly commandId: string;
        /** The command that ran. */
        readonly command: K;
        /** The value the command actually used. */
        readonly value: CommandValueMap[K];
        /** Where the command came from. */
        readonly source: CommandSource;
        /** `false` when the command came from the `commands()` API. */
        readonly isInteracted: boolean;
        /** The outcome. */
        readonly status: CommandStatus;
        /** `true` when the document changed during the command. */
        readonly documentChanged: boolean;
        /** Abort or failure message; `'unknown'` for an unknown command. */
        readonly reason?: string;
        /** Extra read-only data, for example the comment delete reason. */
        readonly context?: Object;
    }
}[CommandName];

/**
 * Event arguments of `beforeKeyAction`.
 */
export interface BeforeKeyActionEventArgs {
    /** Event name. */
    readonly name: 'beforeKeyAction';
    /** The pressed key. */
    readonly key: 'Enter' | 'Backspace' | 'Delete';
    /** The DOM keyboard event. */
    readonly originalEvent: KeyboardEvent;
    /** Set to `true` to skip all editor handling of the key. */
    cancel: boolean;
}
