/**
 * Barrel for the persistent comment providers.
 *
 * Why this file exists: the public surface of the comments persistence
 * providers has not changed. Re-exports keep every existing import path
 * (the demo editor, the specs, and `services/index.ts`) working while the
 * implementation now lives in dedicated files, one class per file:
 *
 *   - {@link IndexedDbCommentProvider}      → `./indexeddb-comment-provider`
 *   - {@link RemoteCommentProvider}         → `./remote-comment-provider`
 *   - {@link OfflineQueueProvider}          → `./offline-queue-provider`
 *   - {@link IndexedDbOperationLog}        → `./operation-log`
 *   - {@link MemoryOperationLog}           → `./operation-log`
 *
 * The shared IndexedDB plumbing (`request`, `openDatabase`, the store
 * names) is private to this module and lives in `./idb-helpers`.
 *
 * Persistence flow at a glance:
 *   1. `CommentSync` calls a `CommentProvider` for every mutation.
 *   2. `IndexedDbCommentProvider` keeps threads in the browser, so a
 *      reload keeps them.
 *   3. `RemoteCommentProvider` talks to a REST endpoint.
 *   4. `OfflineQueueProvider` wraps a remote provider: every mutation is
 *      written to a persisted log first, then sent. A failed send keeps
 *      the log entry; a later replay sends it once, in order.
 */
export { IndexedDbCommentProvider } from './indexeddb-comment-provider';
export type { RemoteCommentProviderOptions } from './remote-comment-provider';
export { RemoteCommentProvider } from './remote-comment-provider';
export type { OfflineQueueOptions } from './offline-queue-provider';
export { OfflineQueueProvider } from './offline-queue-provider';
export type { QueuedOperation, OperationLog } from './operation-log';
export { IndexedDbOperationLog, MemoryOperationLog } from './operation-log';
