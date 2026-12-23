import { ChildProperty, Complex, EmitType, Event, Property } from '@syncfusion/ej2-base';import { VersionHistoryStorage } from '@syncfusion/ej2-headless-editor';import { VersionCreatedEventArgs, VersionDeletedEventArgs, VersionHistoryPermissionHandler } from '../../extensions/version-history/interface';import { VersionHistoryUser, VersionHistoryWriterHandler, VersionOperationFailedEventArgs } from '../../extensions/version-history/interface';import { VersionUpdatedEventArgs, VersionRestoredEventArgs, VersionRestoringEventArgs } from '../../extensions/version-history/interface';

/**
 * Interface for a class VersionAutoSnapshotSettings
 */
export interface VersionAutoSnapshotSettingsModel {

    /**
     * Saves versions automatically after edits.
     *
     * @default true
     */
    enable?: boolean;

    /**
     * `'auto'` lets the editor decide whether it writes automatic versions (in collaboration, one
     * elected editor writes). `'off'` never writes automatic versions or automatic prunes.
     *
     * @default 'auto'
     */
    writer?: 'auto' | 'off';

    /**
     * Quiet time in milliseconds after the last edit before an automatic version is saved.
     *
     * @default 3000
     */
    debounceMs?: number;

    /**
     * Longest time in milliseconds between automatic versions while edits continue. `0` turns the safety timer off.
     *
     * @default 60000
     */
    maxIntervalMs?: number;

    /**
     * Host override of the automatic writer election. Return `true` when this editor writes automatic versions.
     *
     * @type {VersionHistoryWriterHandler}
     * @default null
     */
    isWriter?: VersionHistoryWriterHandler;

}

/**
 * Interface for a class VersionRetentionSettings
 */
export interface VersionRetentionSettingsModel {

    /**
     * Deletes old unpinned versions after automatic saves: all are kept for an hour, then one
     * per hour for a day, one per day for a week, and one per week up to `maxAgeMs`.
     *
     * @default false
     */
    enable?: boolean;

    /**
     * Oldest age in milliseconds of an unpinned version that retention keeps.
     *
     * @default 2592000000
     */
    maxAgeMs?: number;

    /**
     * Most unpinned versions kept. `null` keeps any number.
     *
     * @default null
     */
    maxCount?: number;

}

/**
 * Interface for a class VersionHistorySettings
 */
export interface VersionHistorySettingsModel {

    /**
     * Where versions are stored: `IndexedDbVersionHistoryStorage`, `RemoteVersionHistoryStorage`,
     * `OfflineQueueVersionHistoryStorage` or an application adapter. Required: without a storage the
     * History panel shows that version history is not configured and nothing is saved.
     *
     * @type {VersionHistoryStorage}
     * @default null
     */
    storage?: VersionHistoryStorage;

    /**
     * Identifies the document whose history the storage serves.
     *
     * @default 'default'
     */
    documentId?: string;

    /**
     * User stored as the creator of new versions. When not set, `collaborationSettings.cursor.user`
     * and then `commentSettings.user` are used.
     *
     * @type {VersionHistoryUser}
     * @default null
     */
    user?: VersionHistoryUser;

    /**
     * Automatic versions.
     *
     * @default { enable: true, writer: 'auto', debounceMs: 3000, maxIntervalMs: 60000, isWriter: null }
     */
    autoSnapshot?: VersionAutoSnapshotSettingsModel;

    /**
     * Retention of automatic versions.
     *
     * @default { enable: false, maxAgeMs: 2592000000, maxCount: null }
     */
    retention?: VersionRetentionSettingsModel;

    /**
     * Saves the current document as a version before a restore, so the restore can be undone from the history.
     *
     * @default true
     */
    backupBeforeRestore?: boolean;

    /**
     * Milliseconds between checks of the storage for versions saved elsewhere while the History panel is open
     * and the page is visible. The list is also checked when the panel opens and the window gets focus.
     * `0` turns the interval off. Applies only when the list comes from the storage: with collaboration and a
     * storage every collaborator can read, the editor reads the shared version list of the document, which
     * reports every change at once, so it neither polls nor checks on focus.
     *
     * @default 30000
     */
    refreshInterval?: number;

    /**
     * Permission hook. Return `false` to refuse an action. A read-only or disabled editor refuses
     * every change on its own; listing and viewing versions stay available.
     *
     * @type {VersionHistoryPermissionHandler}
     * @default null
     */
    canPerform?: VersionHistoryPermissionHandler;

    /**
     * Raised when a version appears in the history: saved here, or confirmed from another tab,
     * a collaborator or the server.
     *
     * @event created
     */
    created?: EmitType<VersionCreatedEventArgs>;

    /**
     * Raised before this editor restores a version. Set `cancel` to stop the restore.
     *
     * @event restoring
     */
    restoring?: EmitType<VersionRestoringEventArgs>;

    /**
     * Raised after this editor restored a version.
     *
     * @event restored
     */
    restored?: EmitType<VersionRestoredEventArgs>;

    /**
     * Raised after a version was renamed or pinned.
     *
     * @event updated
     */
    updated?: EmitType<VersionUpdatedEventArgs>;

    /**
     * Raised after versions were deleted, by a user or by retention.
     *
     * @event deleted
     */
    deleted?: EmitType<VersionDeletedEventArgs>;

    /**
     * Raised when a version history operation fails.
     *
     * @event operationFailed
     */
    operationFailed?: EmitType<VersionOperationFailedEventArgs>;

}