/**
 * Persistence helpers shared by extension providers (comments, version history).
 *
 * @hidden
 */
export { request, openDatabase, transactionDone } from './idb';
export type { IdbStoreSpec } from './idb';
export { IndexedDbOperationLog, MemoryOperationLog } from './operation-log';
export type { OperationLog, QueuedRecord } from './operation-log';
export { sendJson, isHttpStatus, HttpError } from './http';
export type { HttpOptions } from './http';
