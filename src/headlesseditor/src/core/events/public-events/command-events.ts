/**
 * Public event arguments for the command lifecycle and keyboard interception.
 *
 * These events describe *what the consumer asked for*, not what the editor
 * did internally. Document changes are reported separately through
 * `contentChanged` / `documentChanged`, which are sourced from the
 * transaction commit gate and never from command completion.
 */

/**
 * Arguments for `beforeCommandExecute`.
 *
 * Published before a registered command runs. Set `cancel` to `true` to stop
 * the command before it builds or dispatches a transaction. The document and
 * the selection stay unchanged, and `commandExecuted` is not published.
 *
 * @public
 */
export interface BeforeCommandExecuteEventArgs {
    /** The registered command name (for example, `'toggleBold'`). */
    name: string;
    /** The payload passed to the command, when one was supplied. */
    payload?: unknown;
    /** Set to `true` to stop the command before it changes the document. */
    cancel: boolean;
}

/**
 * Arguments for `commandExecuted`.
 *
 * Published after a command has run successfully. A command that was
 * cancelled by `beforeCommandExecute` never reaches this event. A command
 * that ran but changed nothing — a selection-only command, or a transaction
 * rejected by a plugin filter — is reported here as well, because the
 * command itself completed.
 *
 * @public
 */
export interface CommandExecutedEventArgs {
    /** The registered command name (for example, `'toggleBold'`). */
    name: string;
    /** The payload passed to the command, when one was supplied. */
    payload?: unknown;
}

/**
 * Keys covered by `beforeKeyAction`.
 *
 * @public
 */
export type ActionKey = 'Enter' | 'Backspace' | 'Delete';

/**
 * Arguments for `beforeKeyAction`.
 *
 * Published once per keydown, before any editor-owned handler runs for that
 * key. Cancelling stops every editor handler for the key and prevents the
 * browser default, so the key neither moves the cursor nor changes text.
 *
 * This event is not a command event. It does not open a command lifecycle.
 *
 * @public
 */
export interface BeforeKeyActionEventArgs {
    /** The covered key that was pressed. */
    key: ActionKey;
    /** The DOM keydown event. */
    event: KeyboardEvent;
    /** Set to `true` to stop every editor handler for this key. */
    cancel: boolean;
}
