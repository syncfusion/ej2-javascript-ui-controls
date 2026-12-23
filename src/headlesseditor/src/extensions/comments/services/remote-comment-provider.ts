/**
 * Persistent `CommentProvider` that talks to a REST endpoint.
 *
 * Lives in the comments persistence flow as a server-backed alternative to
 * the IndexedDB provider. Hosts that own a comments service register this
 * provider so threads survive across browsers and devices.
 *
 * The wire contract is four calls per thread:
 *   - `GET    {base}/threads?documentId=`        load
 *   - `PUT    {base}/threads/{id}`              create / update (idempotent by id)
 *   - `DELETE {base}/threads/{id}`              soft delete (sets `deletedAt`)
 *   - `DELETE {base}/threads/{id}?purge=true`   hard delete
 * The server is expected to be the source of truth: `baseVersion` lets the
 * offline queue detect a conflict on replay.
 */
import type { CommentThread } from '../models/thread';
import type { CommentProvider, ProviderCapabilities, ProviderChange } from './comment-provider';
import { sendJson } from '../../../core/extensions/persistence';

/**
 * Options for `RemoteCommentProvider`.
 *
 * @public
 */
export interface RemoteCommentProviderOptions {
    /** Base URL, for example `https://host/api/comments`. No trailing slash. */
    readonly baseUrl: string;
    /**
     * Extra headers, such as an authorization header. A function is called for every request,
     * so a refreshed token is used without creating the provider again.
     */
    readonly headers?: Readonly<Record<string, string>> | (() => Readonly<Record<string, string>>);
    /**
     * Replaces `fetch`, for hosts that need their own transport.
     *
     * @hidden
     */
    readonly fetchImpl?: typeof fetch;
}

/**
 * `CommentProvider` implementation that speaks to a REST endpoint.
 *
 * Why it exists: a single browser's IndexedDB does not satisfy multi-device
 * or multi-user scenarios. This provider forwards every thread operation to a
 * server so the comments are shared.
 *
 * How it is used: `OfflineQueueProvider` wraps it; `CommentSync` calls the
 * queue rather than this provider directly. Without the queue, `CommentSync`
 * can talk to this provider on its own.
 *
 * @public
 */
export class RemoteCommentProvider implements CommentProvider {
    /** Stable identifier used in diagnostics and in `subscribe` notifications. */
    public readonly id: string = 'remote';
    /** Server-backed storage: no realtime channel, no offline queue of its own. */
    public readonly capabilities: ProviderCapabilities = { realtime: false, offline: false };
    private readonly listeners: Set<(change?: ProviderChange) => void> = new Set<(change?: ProviderChange) => void>();
    /** Connection options: base URL, extra headers and an optional `fetch` replacement. */
    private readonly options: RemoteCommentProviderOptions;

    /**
     * @param {RemoteCommentProviderOptions} options The connection options (base URL, headers, optional `fetch`).
     *
     * @hidden
     */
    public constructor(options: RemoteCommentProviderOptions) {
        this.options = options;
    }

    /**
     * Loads every thread for one document.
     *
     * @param {string} documentId Identifier of the document whose threads are requested.
     * @returns {CommentThread[]} The threads the server holds for the document.
     */
    public async loadThreads(documentId: string): Promise<readonly CommentThread[]> {
        const response: Response = await this.send('GET', `/threads?documentId=${encodeURIComponent(documentId)}`);
        return (await response.json()) as CommentThread[];
    }

    /**
     * Creates a thread. The server must accept the client-supplied id so replays stay idempotent.
     *
     * @param {CommentThread} thread The thread to store on the server.
     * @returns {CommentThread} The thread as the server stored it.
     */
    public async createThread(thread: CommentThread): Promise<CommentThread> {
        return this.put(thread);
    }

    /**
     * Updates a thread. Same wire call as create: `PUT` is idempotent by id.
     *
     * @param {CommentThread} thread The thread state to write to the server.
     * @returns {CommentThread} The updated thread as returned by the server.
     */
    public async updateThread(thread: CommentThread): Promise<CommentThread> {
        return this.put(thread);
    }

    /**
     * Soft-deletes a thread (the server sets `deletedAt`).
     *
     * @param {string} threadId Identifier of the thread to soft delete.
     * @returns {Promise<void>} A promise that resolves once the server has answered.
     */
    public async deleteThread(threadId: string): Promise<void> {
        await this.send('DELETE', `/threads/${encodeURIComponent(threadId)}`);
        this.notify();
    }

    /**
     * Hard-deletes a thread.
     *
     * @param {string} threadId Identifier of the thread to remove from the server.
     * @returns {Promise<void>} A promise that resolves once the server has answered.
     */
    public async purgeThread(threadId: string): Promise<void> {
        await this.send('DELETE', `/threads/${encodeURIComponent(threadId)}?purge=true`);
        this.notify();
    }

    /**
     * Subscribes to write notifications. The current implementation does not
     * listen for server-side changes; the listener fires after every
     * successful local write.
     *
     * @param {Function} listener Callback invoked on every write notification.
     * @returns {Function} A function that removes the listener again.
     */
    public subscribe(listener: (change?: ProviderChange) => void): () => void {
        this.listeners.add(listener);
        return (): void => { this.listeners.delete(listener); };
    }

    /**
     * `PUT` is idempotent by thread id, so a replay after a lost response is safe.
     *
     * @param {CommentThread} thread The thread to send to the server.
     * @returns {CommentThread} The thread echoed by the server, or the input when the response body is empty.
     */
    private async put(thread: CommentThread): Promise<CommentThread> {
        const response: Response = await this.send('PUT', `/threads/${encodeURIComponent(thread.id)}`, thread);
        this.notify();
        const text: string = await response.text();
        return text.length > 0 ? (JSON.parse(text) as CommentThread) : thread;
    }

    /**
     * Sends one HTTP request. Throws a descriptive error when the server
     * answers with a non-2xx status, so `OfflineQueueProvider` can detect a
     * replay failure and keep the operation in the log.
     *
     * @param {string} method The HTTP verb to use.
     * @param {string} path The endpoint path appended to the configured base URL.
     * @param {object} body Optional request payload serialized as JSON.
     * @returns {Response} The successful response of the server.
     */
    private async send(method: string, path: string, body?: unknown): Promise<Response> {
        return sendJson(this.options, 'Comments', method, path, body);
    }

    /**
     * Fires every listener registered through `subscribe`.
     *
     * @returns {void} Does not return a value.
     */
    private notify(): void {
        this.listeners.forEach((listener: (change?: ProviderChange) => void): void => { listener(); });
    }
}
