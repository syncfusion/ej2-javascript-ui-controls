/**
 * Version history extension options.
 */

import type { DocumentChangeAction } from '../../../core/events/public-events/document-events';
import type { VersionHistoryStorage } from '../storage/version-history-storage';
import type {
    VersionHistoryErrorPayload,
    VersionHistoryPrunedPayload,
    VersionSnapshotCreatedPayload,
    VersionSnapshotDeletedPayload,
    VersionSnapshotRestoredPayload,
    VersionSnapshotUpdatedPayload,
    VersionHistoryChangedPayload
} from '../events';
import type { VersionHistoryUser } from './types';

/**
 * Automatic snapshot timing and action filter.
 *
 * @public
 */
export interface AutoSnapshotOptions {
    /** When false, document changes do not schedule snapshots. Defaults to true. */
    enable?: boolean;
    /**
     * Which client writes automatic snapshots when several clients share one history.
     *
     * - `'auto'` (default): a standalone editor always writes. A collaborative editor elects
     *   one writer through its collaboration awareness. Without awareness, and without
     *   `isWriter`, automatic snapshots stay off.
     * - `'off'`: this editor never writes automatic snapshots or runs automatic pruning.
     *   Manual snapshots still work. It overrides `isWriter`.
     *
     * Election is best effort, not a lock. A network partition can briefly produce two writers.
     */
    writer?: 'auto' | 'off';
    /** Quiet period before an automatic snapshot, in milliseconds. Defaults to 3000. */
    debounceMs?: number;
    /**
     * Maximum delay before a dirty document is snapshotted, in milliseconds.
     * Defaults to 60000. `0` disables the safety timer.
     */
    maxIntervalMs?: number;
    /**
     * `documentChanged` actions that schedule a snapshot.
     * Defaults to every action, including `Formatting`.
     */
    actions?: readonly DocumentChangeAction[];
    /**
     * Decides whether this client writes automatic snapshots (and runs automatic
     * pruning). Replaces the collaboration election on this client. Not consulted
     * when collaboration `versionHistory.writer` is `'off'`.
     *
     * Without it, a standalone editor always writes, and a collaborative editor
     * lets the collaboration extension elect one writer.
     */
    isWriter?: () => boolean;
}

/**
 * Opt-in retention. `prune()` is available even when this is disabled.
 *
 * @public
 */
export interface RetentionOptions {
    /** When true, `prune()` may also run after a successful snapshot if `runAfterSnapshot` is set. */
    enable?: boolean;
    /** When true with `enabled`, prune after each successful save. Defaults to true. */
    runAfterSnapshot?: boolean;
    /** Drop unprotected snapshots older than this. Defaults to 30 days. */
    maxAgeMs?: number;
    /** After the time pass, keep at most this many unprotected snapshots. */
    maxCount?: number;
}

/**
 * Configuration for `versionHistoryExtension`.
 *
 * `storage` is required. Identity is optional and means "who initiated the
 * snapshot", not "who authored the changes inside it".
 *
 * @public
 */
export interface VersionHistoryOptions {
    /** Application persistence adapter. */
    storage: VersionHistoryStorage;
    /**
     * Identifies the document whose history this editor shows. Built-in storages
     * keep one history per id, so two documents never share snapshots.
     * Defaults to `'default'`.
     */
    documentId?: string;
    /**
     * Returns the user who is initiating a snapshot, or `undefined`.
     * Not read from collaboration awareness.
     */
    getCurrentUser?: () => VersionHistoryUser | undefined;
    /** Automatic snapshot settings. */
    autoSnapshot?: AutoSnapshotOptions;
    /** Retention settings. Automatic prune is off unless enabled here. */
    retention?: RetentionOptions;
    /** When true, restore writes a backup snapshot first. Defaults to true. */
    backupBeforeRestore?: boolean;
    /**
     * Called after a snapshot is saved.
     * Receives the same payload as `versionSnapshotCreated`.
     */
    onSnapshotCreated?: (payload: VersionSnapshotCreatedPayload) => void;
    /**
     * Called after a snapshot is applied.
     * Receives the same payload as `versionSnapshotRestored`.
     */
    onSnapshotRestored?: (payload: VersionSnapshotRestoredPayload) => void;
    /**
     * Called after a snapshot is deleted.
     * Receives the same payload as `versionSnapshotDeleted`.
     */
    onSnapshotDeleted?: (payload: VersionSnapshotDeletedPayload) => void;
    /**
     * Called after `renameSnapshot` or `setProtected` changes a snapshot.
     * Receives the same payload as `versionSnapshotUpdated`.
     */
    onSnapshotUpdated?: (payload: VersionSnapshotUpdatedPayload) => void;
    /**
     * Called when the snapshot list changed here, at a collaborator
     * or on the server. Receives the same payload as `versionHistoryChanged`.
     */
    onHistoryChanged?: (payload: VersionHistoryChangedPayload) => void;
    /**
     * Called after a prune pass finishes.
     * Receives the same payload as `versionHistoryPruned`.
     */
    onPruned?: (payload: VersionHistoryPrunedPayload) => void;
    /**
     * Called when initialization, an automatic snapshot or an automatic prune fails.
     * Receives the same payload as `versionHistoryError`.
     */
    onError?: (payload: VersionHistoryErrorPayload) => void;
}

/** Every document action, including formatting. */
export const DEFAULT_SNAPSHOT_ACTIONS: readonly DocumentChangeAction[] = [
    'Insertion',
    'Deletion',
    'Moved',
    'Replaced',
    'Update',
    'Formatting'
];

/** Default retention age: 30 days. */
export const DEFAULT_MAX_AGE_MS: number = 30 * 24 * 60 * 60 * 1000;

/**
 * Fills option defaults. `storage` must already be set.
 *
 * @param {Partial<VersionHistoryOptions>} options - Host options.
 * @returns {VersionHistoryOptions} Options with defaults applied.
 * @hidden
 */
export function resolveVersionHistoryOptions(options: Partial<VersionHistoryOptions> = {}): VersionHistoryOptions {
    return {
        storage: options.storage as VersionHistoryOptions['storage'],
        documentId: options.documentId ?? 'default',
        getCurrentUser: options.getCurrentUser,
        autoSnapshot: {
            enable: options.autoSnapshot?.enable ?? true,
            debounceMs: options.autoSnapshot?.debounceMs ?? 3000,
            maxIntervalMs: options.autoSnapshot?.maxIntervalMs ?? 60000,
            actions: options.autoSnapshot?.actions ?? DEFAULT_SNAPSHOT_ACTIONS,
            writer: options.autoSnapshot?.writer ?? 'auto',
            isWriter: options.autoSnapshot?.isWriter
        },
        retention: {
            enable: options.retention?.enable ?? false,
            runAfterSnapshot: options.retention?.runAfterSnapshot ?? true,
            maxAgeMs: options.retention?.maxAgeMs ?? DEFAULT_MAX_AGE_MS,
            maxCount: options.retention?.maxCount
        },
        backupBeforeRestore: options.backupBeforeRestore ?? true,
        onSnapshotCreated: options.onSnapshotCreated,
        onSnapshotRestored: options.onSnapshotRestored,
        onSnapshotDeleted: options.onSnapshotDeleted,
        onSnapshotUpdated: options.onSnapshotUpdated,
        onHistoryChanged: options.onHistoryChanged,
        onPruned: options.onPruned,
        onError: options.onError
    };
}
