/**
 * Public types of the Version History feature.
 */

/**
 * Action checked by `versionHistorySettings.canPerform`.
 */
export type VersionHistoryPermission = 'create' | 'rename' | 'protect' | 'delete' | 'restore' | 'import';

/**
 * How a version was created.
 *
 * - `manual` - saved by a user.
 * - `auto` - saved automatically after edits.
 * - `safety` - saved automatically by the safety timer.
 * - `backup` - saved before a restore.
 * - `import` - imported from an export.
 */
export type VersionSource = 'manual' | 'auto' | 'safety' | 'backup' | 'import';

/**
 * Where a history change came from.
 *
 * - `local` - this editor.
 * - `peer` - a collaborator, through the shared version list of the collaborative document.
 * - `storage` - the storage (server push), in an editor without collaboration.
 */
export type VersionChangeOrigin = 'local' | 'peer' | 'storage';

/**
 * The user stored as the creator of new versions.
 */
export interface VersionHistoryUser {
    /** Unique user id. */
    id: string;
    /** Display name. */
    name?: string;
}

/**
 * Display data of the user who saved a version.
 */
export interface VersionAuthor {
    /** User id. */
    id: string;
    /** Display name. Falls back to the id. */
    name: string;
    /** Avatar image URL, when known. */
    avatarUrl?: string;
    /** Colour used for the avatar. */
    color: string;
}

/**
 * One version as shown by the editor.
 */
export interface VersionView {
    /** Version id. */
    id: string;
    /** Version name. Empty when the version was not named. */
    name: string;
    /** Creation time in milliseconds since the Unix epoch. */
    createdAt: number;
    /** Last update time in milliseconds since the Unix epoch. */
    updatedAt: number;
    /** The user who saved the version, when known. */
    createdBy?: VersionAuthor;
    /** How the version was created. */
    source: VersionSource;
    /** Pinned versions are never deleted by retention. */
    pinned: boolean;
    /** Whether the local user can restore the version now. */
    canRestore: boolean;
    /** Whether the local user can rename the version now. */
    canRename: boolean;
    /**
     * `true` while collaborators see the version but cannot open it yet, because its
     * content has not reached the storage (for example it was saved offline). Absent otherwise.
     */
    pending?: boolean;
}

/**
 * Permission hook of `versionHistorySettings.canPerform`. Return `false` to refuse the action.
 */
export type VersionHistoryPermissionHandler = (action: VersionHistoryPermission, version?: VersionView) => boolean;

/**
 * Host override of the automatic-snapshot writer election.
 */
export type VersionHistoryWriterHandler = () => boolean;

/**
 * Filters for `getVersions`.
 */
export interface VersionQuery {
    /** Page size. Defaults to 50. */
    limit?: number;
    /** Number of versions to skip. Defaults to 0. */
    offset?: number;
    /** Only versions with a name. */
    namedOnly?: boolean;
}

/**
 * One page of versions, newest first.
 */
export interface VersionPage {
    /** Versions of the page. */
    items: VersionView[];
    /** Number of versions that match the query. */
    total: number;
}

/**
 * Why a restore did not apply.
 *
 * - `cancelled` - a `restoring` or `beforeCommandExecute` handler, or the user, cancelled it.
 * - `conflict` - the document changed while the backup was saved.
 * - `denied` - the editor is read-only or disabled, or `canPerform` refused it.
 * - `tracking` - Track Changes is recording.
 * - `stale` - the editor was destroyed or re-bound while the restore ran.
 * - `failed` - the storage or the restore failed.
 */
export type VersionRestoreReason = 'cancelled' | 'conflict' | 'denied' | 'tracking' | 'stale' | 'failed';

/**
 * Result of `restoreVersion`.
 */
export interface VersionRestoreResult {
    /** Whether the version replaced the document. */
    applied: boolean;
    /** Why the restore did not apply. */
    reason?: VersionRestoreReason;
    /** Id of the version saved before the restore, when one was saved. */
    backupId?: string;
}

/**
 * Arguments of the `created` event.
 */
export interface VersionCreatedEventArgs {
    /** The new version. */
    version: VersionView;
    /** Where the version came from. */
    origin: VersionChangeOrigin;
    /** `true` when the local user saved it from the UI. */
    isInteracted: boolean;
}

/**
 * Arguments of the `restoring` event. Set `cancel` to stop the restore.
 */
export interface VersionRestoringEventArgs {
    /** Id of the version to restore. */
    id: string;
    /** The version, when it is loaded in the history. */
    version: VersionView | null;
    /** `true` when the user started the restore. */
    isInteracted: boolean;
    /** Set to `true` to cancel. */
    cancel: boolean;
}

/**
 * Arguments of the `restored` event.
 */
export interface VersionRestoredEventArgs {
    /** The restored version. */
    version: VersionView;
    /** The version saved before the restore, when one was saved. */
    backup?: VersionView;
    /** `true` when the user started the restore. */
    isInteracted: boolean;
}

/**
 * What changed in an `updated` event.
 */
export type VersionUpdateKind = 'name' | 'pinned';

/**
 * Arguments of the `updated` event.
 */
export interface VersionUpdatedEventArgs {
    /** The version after the change. */
    version: VersionView;
    /** What changed. */
    changes: VersionUpdateKind[];
    /** Where the change came from. */
    origin: VersionChangeOrigin;
    /** `true` when the local user made the change from the UI. */
    isInteracted: boolean;
}

/**
 * Arguments of the `deleted` event.
 */
export interface VersionDeletedEventArgs {
    /** Ids of the deleted versions. */
    ids: string[];
    /** `user` for a delete, `retention` for a prune. */
    reason: 'user' | 'retention';
    /** Where the change came from. */
    origin: VersionChangeOrigin;
    /** `true` when the local user deleted them from the UI. */
    isInteracted: boolean;
}

/**
 * Operation reported by `operationFailed`.
 */
export type VersionOperation =
    'init' | 'load' | 'create' | 'rename' | 'protect' | 'delete' | 'prune' | 'restore' | 'import' | 'export' | 'view' | 'autoSnapshot';

/**
 * Arguments of the `operationFailed` event.
 */
export interface VersionOperationFailedEventArgs {
    /** The operation that failed. */
    operation: VersionOperation;
    /** The error. */
    error: { name: string; message: string };
    /** `true` when the editor retries on its own. */
    willRetry: boolean;
    /** The version involved, when there is one. */
    id?: string;
}
