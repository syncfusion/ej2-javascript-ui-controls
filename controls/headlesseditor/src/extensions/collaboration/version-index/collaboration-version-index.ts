/**
 * `CollaborationVersionIndex`.
 *
 * The shared version list Collaboration gives Version History through
 * `DocumentProvider.metadataIndex`. Version History stays free of Yjs: it only knows the
 * structural `VersionMetadataIndex` interface.
 *
 * Every write runs in one transaction with an origin private to this instance, so a second
 * editor on the same document sees it as a change from elsewhere. The maps are never added
 * to the editor's undo manager, so undo never removes a version from the list.
 *
 * @hidden
 */
import type { IDisposable } from '../../../core/events';
import type { VersionHistoryChange } from '../../version-history/events';
import type { VersionSnapshotMetadata } from '../../version-history/models/types';
import type { MetadataIndexState, PublishResult, VersionMetadataIndex } from '../../version-history/providers/metadata-index';
import {
    CLAIM_KEY, getIndexMaps, HYDRATED_KEY, IndexDoc, IndexMapEvent, IndexMaps, IndexRecord, IndexTransaction, readRecord,
    readSchemaVersion, SCHEMA_KEY, STATE_KEYS, SUPPORTED_SCHEMA_VERSION, toRecord
} from './index-records';

/**
 * Inputs of the index.
 *
 * @hidden
 */
export interface CollaborationVersionIndexArgs {
    /** The `Y.Doc` that holds the fragment. */
    readonly doc: IndexDoc;
    /** Resolves when the application's provider has synced. Absent means already synced. */
    readonly synced?: Promise<void>;
    /** Reports a problem to the developer. Called once per problem. */
    readonly warn: (message: string) => void;
}

/** Kinds of change collected during one transaction, per version id. */
interface Collected {
    record: boolean;
    deleted: boolean;
    fields: boolean;
}

/**
 * Shared version list on top of the collaborative document.
 *
 * @hidden
 */
export class CollaborationVersionIndex implements VersionMetadataIndex {
    private state: MetadataIndexState = 'syncing';
    private failure: string = '';
    private maps: IndexMaps | undefined;
    private readonly args: CollaborationVersionIndexArgs;
    private readonly origin: object = { provider: 'sf-version-index' };
    private readonly listeners: Array<(changes: readonly VersionHistoryChange[]) => void> = [];
    private readonly ready: Promise<void>;
    private collected: Map<string, Collected> = new Map<string, Collected>();
    private readonly onRecords: (event: IndexMapEvent, transaction: IndexTransaction) => void;
    private readonly onState: (event: IndexMapEvent, transaction: IndexTransaction) => void;
    private readonly onAfterTransaction: (transaction: IndexTransaction) => void;

    /**
     * @param {CollaborationVersionIndexArgs} args - The document, the `synced` promise and the warning callback.
     */
    public constructor(args: CollaborationVersionIndexArgs) {
        this.args = args;
        this.onRecords = (event: IndexMapEvent, transaction: IndexTransaction): void => {
            if (event.keysChanged.has(SCHEMA_KEY)) {
                this.checkSchema();
            }
            if (transaction.origin === this.origin) {
                return;
            }
            event.keysChanged.forEach((key: string): void => {
                if (key.charAt(0) !== '$') {
                    this.collect(key).record = true;
                }
            });
        };
        this.onState = (event: IndexMapEvent, transaction: IndexTransaction): void => {
            if (transaction.origin === this.origin) {
                return;
            }
            event.keysChanged.forEach((key: string): void => {
                const split: number = key.indexOf(':');
                const prefix: string = key.slice(0, split + 1);
                const id: string = key.slice(split + 1);
                if (prefix === STATE_KEYS.deleted) {
                    this.collect(id).deleted = true;
                } else if (prefix !== STATE_KEYS.gone) {
                    this.collect(id).fields = true;
                }
            });
        };
        this.onAfterTransaction = (): void => this.flush();
        try {
            this.maps = getIndexMaps(args.doc);
            this.maps.records.observe(this.onRecords);
            this.maps.state.observe(this.onState);
            args.doc.on('afterTransaction', this.onAfterTransaction);
        } catch (error: unknown) {
            this.maps = undefined;
            this.fail('error', (error as Error).message);
        }
        const synced: Promise<void> = args.synced ? args.synced : Promise.resolve();
        this.ready = synced.then((): void => {
            if (this.state === 'syncing') {
                this.checkSchema();
                if (this.state === 'syncing') {
                    this.state = 'ready';
                }
            }
            if (this.state !== 'ready') {
                throw new Error(this.failure || 'The collaborative version history was released.');
            }
        }, (error: unknown): never => {
            this.fail('error', 'the "synced" promise rejected: ' + (error instanceof Error ? error.message : String(error)));
            throw new Error(this.failure);
        });
        this.ready.catch((): void => undefined);
    }

    /**
     * @returns {MetadataIndexState} Current state.
     */
    public getState(): MetadataIndexState {
        return this.state;
    }

    /**
     * @returns {Promise<void>} Resolves once synced with a supported layout; rejects otherwise.
     */
    public whenReady(): Promise<void> {
        return this.ready;
    }

    /**
     * @returns {boolean} True once the storage history was copied into the list.
     */
    public isHydrated(): boolean {
        return !!this.maps && this.maps.records.get(HYDRATED_KEY) !== undefined;
    }

    /**
     * @param {VersionSnapshotMetadata[]} items - Storage metadata to copy.
     * @returns {void}
     */
    public hydrate(items: readonly VersionSnapshotMetadata[]): void {
        const maps: IndexMaps = this.writable();
        this.transact((): void => {
            items.forEach((item: VersionSnapshotMetadata): void => {
                if (!maps.records.has(item.id) && !maps.state.has(STATE_KEYS.deleted + item.id)) {
                    this.write(maps, item);
                }
            });
            maps.records.set(HYDRATED_KEY, { at: Date.now() });
        });
    }

    /**
     * @returns {VersionSnapshotMetadata[]} Every listed entry.
     */
    public list(): VersionSnapshotMetadata[] {
        const maps: IndexMaps | undefined = this.maps;
        if (!maps) {
            return [];
        }
        const items: VersionSnapshotMetadata[] = [];
        Array.from(maps.records.keys()).forEach((key: string): void => {
            const entry: VersionSnapshotMetadata | null = key.charAt(0) === '$' ? null : this.entry(maps, key);
            if (entry) {
                items.push(entry);
            }
        });
        return items;
    }

    /**
     * @param {string} id - Snapshot id.
     * @returns {VersionSnapshotMetadata | null} Listed entry, or null.
     */
    public get(id: string): VersionSnapshotMetadata | null {
        return this.maps ? this.entry(this.maps, id) : null;
    }

    /**
     * @param {VersionSnapshotMetadata} entry - Metadata to list.
     * @returns {PublishResult} What happened.
     */
    public publish(entry: VersionSnapshotMetadata): PublishResult {
        const maps: IndexMaps = this.writable();
        if (maps.state.has(STATE_KEYS.deleted + entry.id)) {
            return 'deleted';
        }
        if (maps.records.has(entry.id)) {
            return 'exists';
        }
        this.transact((): void => this.write(maps, entry));
        return 'published';
    }

    /**
     * @param {string} id - Snapshot id.
     * @returns {void}
     */
    public markAvailable(id: string): void {
        const maps: IndexMaps | undefined = this.state === 'ready' ? this.maps : undefined;
        if (!maps || !this.entry(maps, id) || maps.state.get(STATE_KEYS.available + id) === true) {
            return;
        }
        this.transact((): void => {
            maps.state.set(STATE_KEYS.available + id, true);
        });
    }

    /**
     * @param {string} id - Snapshot id.
     * @param {object} fields - Label and protection to set.
     * @param {string} [fields.label] - New label.
     * @param {boolean} [fields.protected] - New protection flag.
     * @param {number} updatedAt - New `updatedAt`.
     * @returns {VersionSnapshotMetadata | null} Entry after the change, or null.
     */
    public update(id: string, fields: { label?: string; protected?: boolean }, updatedAt: number): VersionSnapshotMetadata | null {
        const maps: IndexMaps = this.writable();
        if (!this.entry(maps, id)) {
            return null;
        }
        this.transact((): void => {
            if (fields.label !== undefined) {
                maps.state.set(STATE_KEYS.label + id, fields.label);
            }
            if (fields.protected !== undefined) {
                maps.state.set(STATE_KEYS.pin + id, fields.protected);
            }
            maps.state.set(STATE_KEYS.updated + id, updatedAt);
        });
        return this.entry(maps, id);
    }

    /**
     * @param {string[]} ids - Snapshot ids.
     * @param {number} deletedAt - Time of the delete.
     * @returns {void}
     */
    public markDeleted(ids: readonly string[], deletedAt: number): void {
        const maps: IndexMaps = this.writable();
        const fresh: string[] = ids.filter((id: string): boolean => !maps.state.has(STATE_KEYS.deleted + id));
        if (fresh.length === 0) {
            return;
        }
        this.transact((): void => {
            fresh.forEach((id: string): void => {
                maps.state.set(STATE_KEYS.deleted + id, deletedAt);
            });
        });
    }

    /**
     * @param {string[]} ids - Snapshot ids whose bodies are gone.
     * @returns {void}
     */
    public markBodyGone(ids: readonly string[]): void {
        const maps: IndexMaps | undefined = this.state === 'ready' ? this.maps : undefined;
        const gone: string[] = maps
            ? ids.filter((id: string): boolean => maps.state.has(STATE_KEYS.deleted + id) && !maps.state.has(STATE_KEYS.gone + id))
            : [];
        if (gone.length === 0) {
            return;
        }
        this.transact((): void => {
            gone.forEach((id: string): void => {
                maps.state.set(STATE_KEYS.gone + id, true);
                // Keep `del:` so a late publish of this id writes nothing.
                maps.records.delete(id);
                maps.state.delete(STATE_KEYS.label + id);
                maps.state.delete(STATE_KEYS.pin + id);
                maps.state.delete(STATE_KEYS.updated + id);
                maps.state.delete(STATE_KEYS.available + id);
            });
        });
    }

    /**
     * @returns {string[]} Deleted ids whose body is not known to be gone.
     */
    public pendingBodyDeletes(): string[] {
        const maps: IndexMaps | undefined = this.maps;
        if (!maps) {
            return [];
        }
        return Array.from(maps.state.keys())
            .filter((key: string): boolean => key.indexOf(STATE_KEYS.deleted) === 0)
            .map((key: string): string => key.slice(STATE_KEYS.deleted.length))
            .filter((id: string): boolean => !maps.state.has(STATE_KEYS.gone + id));
    }

    /**
     * @param {string} key - Opaque key of the observed state.
     * @param {string} id - Id of the snapshot about to be saved.
     * @returns {string} Id that owns the key.
     */
    public claim(key: string, id: string): string {
        const maps: IndexMaps | undefined = this.state === 'ready' ? this.maps : undefined;
        if (!maps) {
            return id;
        }
        const current: { key?: unknown; id?: unknown } | undefined =
            maps.records.get(CLAIM_KEY) as { key?: unknown; id?: unknown } | undefined;
        if (current && current.key === key && typeof current.id === 'string') {
            return current.id;
        }
        this.transact((): void => {
            maps.records.set(CLAIM_KEY, { key: key, id: id });
        });
        return id;
    }

    /**
     * @param {Function} listener - Receives changes made elsewhere, once per transaction.
     * @returns {IDisposable} Removes the listener.
     */
    public subscribe(listener: (changes: readonly VersionHistoryChange[]) => void): IDisposable {
        this.listeners.push(listener);
        return {
            dispose: (): void => {
                const index: number = this.listeners.indexOf(listener);
                if (index >= 0) {
                    this.listeners.splice(index, 1);
                }
            }
        };
    }

    /**
     * Stops observing and refuses later writes. Safe to call twice.
     *
     * @returns {void}
     */
    public dispose(): void {
        if (this.state === 'unbound') {
            return;
        }
        this.state = 'unbound';
        this.listeners.length = 0;
        this.collected.clear();
        if (this.maps) {
            this.maps.records.unobserve(this.onRecords);
            this.maps.state.unobserve(this.onState);
            this.args.doc.off('afterTransaction', this.onAfterTransaction);
        }
    }

    /**
     * Builds the entry of one id from its record and fields.
     *
     * @param {IndexMaps} maps - The maps.
     * @param {string} id - Snapshot id.
     * @returns {VersionSnapshotMetadata | null} Entry, or null when not listed.
     */
    private entry(maps: IndexMaps, id: string): VersionSnapshotMetadata | null {
        const record: IndexRecord | null = readRecord(id, maps.records.get(id));
        if (!record || maps.state.has(STATE_KEYS.deleted + id)) {
            return null;
        }
        const label: unknown = maps.state.get(STATE_KEYS.label + id);
        const updatedAt: unknown = maps.state.get(STATE_KEYS.updated + id);
        const meta: VersionSnapshotMetadata = {
            id: record.id,
            createdAt: record.createdAt,
            updatedAt: typeof updatedAt === 'number' ? updatedAt : record.createdAt,
            label: typeof label === 'string' ? label : '',
            source: record.source,
            protected: maps.state.get(STATE_KEYS.pin + id) === true,
            schemaVersion: record.schemaVersion
        };
        if (record.createdBy) {
            meta.createdBy = record.createdBy.name !== undefined
                ? { id: record.createdBy.id, name: record.createdBy.name }
                : { id: record.createdBy.id };
        }
        if (maps.state.get(STATE_KEYS.available + id) !== true) {
            meta.pending = true;
        }
        return meta;
    }

    /**
     * Writes the record and the fields of a new entry. Runs inside a transaction.
     *
     * @param {IndexMaps} maps - The maps.
     * @param {VersionSnapshotMetadata} entry - Entry to write.
     * @returns {void}
     */
    private write(maps: IndexMaps, entry: VersionSnapshotMetadata): void {
        if (maps.records.get(SCHEMA_KEY) === undefined) {
            maps.records.set(SCHEMA_KEY, SUPPORTED_SCHEMA_VERSION);
        }
        maps.records.set(entry.id, toRecord(entry));
        maps.state.set(STATE_KEYS.label + entry.id, entry.label);
        maps.state.set(STATE_KEYS.pin + entry.id, entry.protected);
        maps.state.set(STATE_KEYS.updated + entry.id, entry.updatedAt);
        if (entry.pending !== true) {
            maps.state.set(STATE_KEYS.available + entry.id, true);
        }
    }

    /**
     * @returns {IndexMaps} The maps.
     * @throws {Error} When the index is not ready.
     */
    private writable(): IndexMaps {
        if (this.state !== 'ready') {
            throw new Error('[headless-editor] collaborative version history is not ready (' + this.state + ').');
        }
        return this.maps as IndexMaps;
    }

    private transact(run: () => void): void {
        this.args.doc.transact(run, this.origin);
    }

    private collect(id: string): Collected {
        let entry: Collected | undefined = this.collected.get(id);
        if (!entry) {
            entry = { record: false, deleted: false, fields: false };
            this.collected.set(id, entry);
        }
        return entry;
    }

    /**
     * Reports what one transaction changed: one change per id, after every observer ran.
     *
     * @returns {void}
     */
    private flush(): void {
        if (this.collected.size === 0) {
            return;
        }
        const collected: Map<string, Collected> = this.collected;
        this.collected = new Map<string, Collected>();
        if (this.state !== 'ready' || !this.maps) {
            return;
        }
        const maps: IndexMaps = this.maps;
        const changes: VersionHistoryChange[] = [];
        collected.forEach((kind: Collected, id: string): void => {
            const entry: VersionSnapshotMetadata | null = this.entry(maps, id);
            if (kind.deleted) {
                changes.push({ type: 'deleted', id });
            } else if (entry) {
                changes.push({ type: kind.record ? 'created' : 'updated', id, snapshot: entry });
            }
        });
        if (changes.length > 0) {
            this.listeners.slice().forEach((listener: (changes: readonly VersionHistoryChange[]) => void): void => {
                listener(changes);
            });
        }
    }

    /**
     * Checks the layout version, and moves to `incompatible` or `error` when it does not fit.
     *
     * @returns {void}
     */
    private checkSchema(): void {
        if (!this.maps || this.state === 'unbound') {
            return;
        }
        try {
            const version: number = readSchemaVersion(this.maps.records);
            if (version > SUPPORTED_SCHEMA_VERSION) {
                this.fail('incompatible', 'the shared version list uses layout version ' + version
                    + ', this build supports version ' + SUPPORTED_SCHEMA_VERSION + '. Version history is off for this editor.');
            }
        } catch (error: unknown) {
            this.fail('error', (error as Error).message);
        }
    }

    /**
     * Leaves the working states for `incompatible` or `error`, once, and reports the reason.
     *
     * @param {string} state - State to enter.
     * @param {string} message - Reason.
     * @returns {void}
     */
    private fail(state: 'incompatible' | 'error', message: string): void {
        if (this.state === 'incompatible' || this.state === 'error' || this.state === 'unbound') {
            return;
        }
        this.state = state;
        this.failure = message;
        this.args.warn(message);
    }
}
