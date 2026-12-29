/**
 * PM-free thread index.
 *
 * `canExecute` reads the thread index in plugin state, not the store
 *. The index holds only what `canExecute` needs so a chained
 * command (for example `setThread().createComment()`) sees the entries
 * created by the previous step inside the same chain.
 *
 * Content, authors and message bodies stay in the store. The index is a
 * lightweight summary.
 */

/**
 * Thread status from the perspective of commands. The richer `CommentThread`
 * shape carries the same literal.
 *
 * @internal
 */
export type ThreadStatus = 'open' | 'resolved';

/**
 * One row in the thread index.
 *
 * `messageIds` and `messageAuthorIds` exist so the `createComment` guard
 * can answer "does this thread have a root comment?" and "does this
 * author own it?" without touching the store.
 *
 * @hidden
 */
export interface ThreadIndexEntry {
    readonly id: string;
    readonly status: ThreadStatus;
    readonly createdById: string;
    readonly messageIds: readonly string[];
    readonly messageAuthorIds: Readonly<Record<string, string>>;
    readonly deleted: boolean;
}
