/**
 * Comment event names.
 *
 * A host normally listens through the `onThreadsChanged`, `onSyncStateChanged`,
 * `onShortcutPressed` and `onBeforeThreadDelete` options of
 * `commentsExtension.configure()`. The constants stay available for
 * `editor.on(COMMENT_THREADS_CHANGED, ...)`.
 */

/**
 * Batched change event. Fires at most once per commit. The handler reads the
 * current threads from `editor.storage.comments` instead of trusting the payload
 * to be exhaustive.
 *
 * @public
 */
export const COMMENT_THREADS_CHANGED: string = 'commentThreadsChanged';

/**
 * Fired when a load or a provider call succeeds or fails.
 *
 * @public
 */
export const COMMENT_SYNC_STATE_CHANGED: string = 'commentSyncStateChanged';

/**
 * Fired when the configured comment shortcut is pressed, so the host can open its
 * own composer.
 *
 * @public
 */
export const COMMENT_SHORTCUT_PRESSED: string = 'commentShortcutPressed';

/**
 * Cancelable event fired before a thread is deleted. A host can set
 * `event.cancel = true` to stop the deletion, for example after a confirmation dialog.
 *
 * @public
 */
export const BEFORE_COMMENT_THREAD_DELETE: string = 'beforeCommentThreadDelete';
