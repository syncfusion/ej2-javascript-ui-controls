/**
 * Version history storage that talks to a REST endpoint.
 *
 * Wire contract:
 *   - `GET    {base}/snapshots?documentId&limit&offset&labeledOnly&protectedOnly`  metadata page `{ items, total }`, no bodies
 *   - `GET    {base}/snapshots/{id}?documentId=`                                    full snapshot, 404 when missing
 *   - `PUT    {base}/snapshots/{id}?documentId=`                                    idempotent upsert; the response body wins
 *   - `DELETE {base}/snapshots/{id}?documentId=`                                    404 when missing
 * The server must accept the client-generated id, so a replayed save is safe.
 */
import { isHttpStatus, sendJson } from '../../../core/extensions/persistence';
import type { HttpOptions } from '../../../core/extensions/persistence';
import type { SnapshotQuery, VersionSnapshot, VersionSnapshotMetadata, VersionSnapshotPage } from '../models/types';
import type {
    VersionHistoryConnectContext, VersionHistoryOperationContext, VersionHistorySaveContext,
    VersionHistoryStorage, VersionHistoryWatchHandle
} from './version-history-storage';
import type { VersionHistoryChange } from '../events';

/**
 * Options for `RemoteVersionHistoryStorage`.
 *
 * @public
 */
export interface RemoteVersionHistoryStorageOptions {
    /** Base URL, for example `https://host/api/history`. No trailing slash. */
    readonly baseUrl: string;
    /**
     * Extra headers, such as an authorization header. A function is called for every request,
     * so a refreshed token is used without creating the storage again.
     */
    readonly headers?: Readonly<Record<string, string>> | (() => Readonly<Record<string, string>>);
    /**
     * Replaces `fetch`, for hosts that need their own transport.
     *
     * @hidden
     */
    readonly fetchImpl?: typeof fetch;
    /**
     * Server push of snapshot-list changes (SignalR, SSE, WebSocket). Returned as the
     * storage's `watch()`; the editor raises what it reports with origin `storage`.
     */
    readonly watch?: (
        listener: (changes: readonly VersionHistoryChange[], gap?: boolean) => void,
        context: VersionHistoryOperationContext
    ) => VersionHistoryWatchHandle;
}

/**
 * `VersionHistoryStorage` implementation for a REST backend.
 *
 * @public
 */
export class RemoteVersionHistoryStorage implements VersionHistoryStorage {
    /** Every collaborator reads the same server. */
    public readonly sharing: 'shared' | 'local' = 'shared';
    private readonly http: HttpOptions;
    private documentId: string = 'default';

    /**
     * Server push from `options.watch`, when given.
     */
    public readonly watch?: (
        listener: (changes: readonly VersionHistoryChange[], gap?: boolean) => void,
        context: VersionHistoryOperationContext
    ) => VersionHistoryWatchHandle;

    /**
     * @param {RemoteVersionHistoryStorageOptions} options - Base URL, headers, optional `fetch` and `watch`.
     *
     * @hidden
     */
    public constructor(options: RemoteVersionHistoryStorageOptions) {
        this.http = options;
        if (typeof options.watch === 'function') {
            const watch: NonNullable<RemoteVersionHistoryStorageOptions['watch']> = options.watch;
            this.watch = (
                listener: (changes: readonly VersionHistoryChange[], gap?: boolean) => void,
                context: VersionHistoryOperationContext
            ): VersionHistoryWatchHandle => watch(listener, { documentId: this.resolve(context) });
        }
    }

    /**
     * @param {VersionHistoryConnectContext} context - Document the storage serves.
     * @returns {Promise<void>} Resolves immediately; there is no connection to open.
     */
    public async connect(context: VersionHistoryConnectContext): Promise<void> {
        this.documentId = context.documentId;
    }

    /**
     * @param {SnapshotQuery} [query] - Page and filters.
     * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
     * @returns {Promise<VersionSnapshotPage<VersionSnapshotMetadata>>} Metadata page.
     */
    public async load(
        query?: SnapshotQuery,
        context?: VersionHistoryOperationContext
    ): Promise<VersionSnapshotPage<VersionSnapshotMetadata>> {
        const params: string[] = [`documentId=${encodeURIComponent(this.resolve(context))}`];
        if (query?.limit !== undefined) {
            params.push(`limit=${query.limit}`);
        }
        if (query?.offset !== undefined) {
            params.push(`offset=${query.offset}`);
        }
        if (query?.labeledOnly) {
            params.push('labeledOnly=true');
        }
        if (query?.protectedOnly) {
            params.push('protectedOnly=true');
        }
        const response: Response = await sendJson(this.http, 'Version history', 'GET', `/snapshots?${params.join('&')}`);
        return (await response.json()) as VersionSnapshotPage<VersionSnapshotMetadata>;
    }

    /**
     * @param {string} id - Snapshot id.
     * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
     * @returns {Promise<VersionSnapshot | null>} Snapshot, or `null` on 404.
     */
    public async loadById(id: string, context?: VersionHistoryOperationContext): Promise<VersionSnapshot | null> {
        try {
            const response: Response = await sendJson(this.http, 'Version history', 'GET', this.path(id, context));
            return (await response.json()) as VersionSnapshot;
        } catch (error: unknown) {
            if (isHttpStatus(error, 404)) {
                return null;
            }
            throw error;
        }
    }

    /**
     * @param {VersionSnapshot} snapshot - Snapshot to upsert.
     * @param {VersionHistorySaveContext} [context] - Document the call belongs to.
     * @returns {Promise<VersionSnapshot>} What the server stored, or the input when the body is empty.
     */
    public async save(snapshot: VersionSnapshot, context?: VersionHistorySaveContext): Promise<VersionSnapshot> {
        const response: Response = await sendJson(this.http, 'Version history', 'PUT', this.path(snapshot.id, context), snapshot);
        const text: string = await response.text();
        return text.length > 0 ? (JSON.parse(text) as VersionSnapshot) : snapshot;
    }

    /**
     * @param {string} id - Snapshot id.
     * @param {VersionHistoryOperationContext} [context] - Document the call belongs to.
     * @returns {Promise<void>} Resolves once deleted. Rejects with the HTTP error on 404.
     */
    public async delete(id: string, context?: VersionHistoryOperationContext): Promise<void> {
        await sendJson(this.http, 'Version history', 'DELETE', this.path(id, context));
    }

    private path(id: string, context?: VersionHistoryOperationContext): string {
        return `/snapshots/${encodeURIComponent(id)}?documentId=${encodeURIComponent(this.resolve(context))}`;
    }

    private resolve(context?: VersionHistoryOperationContext): string {
        return context && typeof context.documentId === 'string' ? context.documentId : this.documentId;
    }
}
