import { CommandContext, CommandMeta } from '../types';
import { PMEditorState } from '../../../pm/pm-guard';

/**
* PMCommandContext — extends the public CommandContext with a frozen PM state
* snapshot captured by the executor at the start of each command invocation.
*
* Builtins use ctx.pmState to:
*   - Read schema: ctx.pmState.schema
*   - Fork transactions: ctx.pmState.tr
*   - Read selection: ctx.pmState.selection
*   - Read document: ctx.pmState.doc
*
* This is a snapshot — not the live IntegrationManager state.
* For ChainExecutor it is the virtual state (reflecting all prior chain steps).
*/

export interface PMCommandContextModel {
    /**
    * Frozen PM state snapshot at the start of this command's execution.
    * Use this — do NOT reach for IntegrationManager.
    */
    pmState: PMEditorState;
    /** True for `editor.can()` checks: nothing may be published or persisted. */
    dryRun?: boolean;
}

/**
* PMCommandInternal<TPayload> — internal command interface for built-in commands.
*
* Built-in commands implement this instead of Command<TPayload>.
* canExecute and execute receive PMCommandContext directly — no cast required.
*
* PMCommandInternal<T> is structurally compatible with Command<T> because
* PMCommandContext extends CommandContext. Built-ins can be registered as
* Command<unknown> without any explicit cast.
*
* VISIBILITY RULE:
*   PMCommandInternal must never be imported by extension authors.
*   It is only for files inside src/commands/builtins/.
*/

export interface PMCommandInternalModel {
    /**
    * PMCommandInternal<TPayload> — internal command interface for built-in commands.
    *
    * Built-in commands implement this instead of Command<TPayload>.
    * canExecute and execute receive PMCommandContext directly — no cast required.
    *
    * PMCommandInternal<T> is structurally compatible with Command<T> because
    * PMCommandContext extends CommandContext. Built-ins can be registered as
    * Command<unknown> without any explicit cast.
    *
    * VISIBILITY RULE:
    *   PMCommandInternal must never be imported by extension authors.
    *   It is only for files inside src/commands/builtins/.
    */
    name: string;
    meta?: CommandMeta;
    execute(context: PMCommandContext, payload: TPayload): void;
}

