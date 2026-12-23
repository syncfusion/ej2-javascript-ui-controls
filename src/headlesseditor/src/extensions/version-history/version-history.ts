/**
 * Version history extension.
 *
 * Captures and restores the editor `DocumentRoot` through an application
 * storage adapter. Does not register commands. Does not import collaboration
 * or Yjs. Collaboration may replace the document provider after ready.
 */

import { defineExtension } from '../../core/extensions/define-extension';
import type { ExtensionDefinition, ExtensionScope } from '../../core/extensions/types';
import type { HeadlessEditor } from '../../headless-editor/headless-editor';

import {
    VERSION_HISTORY_ERROR,
    VERSION_HISTORY_PRUNED,
    VERSION_SNAPSHOT_CREATED,
    VERSION_SNAPSHOT_DELETED,
    VERSION_SNAPSHOT_RESTORED,
    VERSION_SNAPSHOT_UPDATED,
    VERSION_HISTORY_CHANGED
} from './events';
import type {
    VersionHistoryErrorPayload,
    VersionHistoryPrunedPayload,
    VersionSnapshotCreatedPayload,
    VersionSnapshotDeletedPayload,
    VersionSnapshotRestoredPayload,
    VersionSnapshotUpdatedPayload,
    VersionHistoryChangedPayload
} from './events';
import { VersionHistoryOptions, resolveVersionHistoryOptions } from './models/options';
import { VersionHistoryService } from './services/version-history-service';
import type { VersionHistoryApi, VersionListSource } from './services/version-history-service';
import type { DocumentProvider } from './providers/document-provider';

/**
 * Storage object plus the service the extension lifecycle owns.
 *
 * `service` is not part of the public API.
 *
 * @hidden
 */
export interface VersionHistoryStorageState extends VersionHistoryApi {
    service?: VersionHistoryService;
    pendingProvider?: DocumentProvider;
    setDocumentProvider(provider: DocumentProvider): void;
    /**
     * Where the version list comes from: `index` while it is shared through collaboration,
     * else `storage`. UIs use it to decide whether they must look for changes made elsewhere.
     *
     * @returns {VersionListSource} Source of the list.
     */
    listSource(): VersionListSource;
}



/**
 * Version history extension.
 *
 * Configure it with a `VersionHistoryStorage`. The async API is
 * `editor.storage.versionHistory`. Hosts listen through the `onSnapshotCreated`,
 * `onSnapshotRestored`, `onSnapshotDeleted`, `onSnapshotUpdated` and `onPruned` options.
 *
 * Snapshots contain the editor document only. Comments, awareness and other
 * extension stores are not included.
 *
 * In a collaborative editor that shares one store, enable automatic snapshots
 * on one writer. Other peers may still create, list and restore snapshots.
 *
 * @public
 */
export const versionHistoryExtension: ExtensionDefinition<VersionHistoryOptions, VersionHistoryStorageState> =
    defineExtension<VersionHistoryOptions, VersionHistoryStorageState>({
        name: 'versionHistory',

        defineOptions(): VersionHistoryOptions {
            return resolveVersionHistoryOptions({});
        },

        addStorage(this: ExtensionScope<VersionHistoryOptions, VersionHistoryStorageState>): VersionHistoryStorageState {
            const state: VersionHistoryStorageState = createPendingApi();
            return state;
        },

        onReady(this: ExtensionScope<VersionHistoryOptions, VersionHistoryStorageState>): void {
            const editor: HeadlessEditor = this.editor as HeadlessEditor;
            const options: VersionHistoryOptions = resolveVersionHistoryOptions(this.options);
            const service: VersionHistoryService = new VersionHistoryService(editor, options, editor.eventBus);
            bindApi(this.storage, service.getApi());
            this.storage.service = service;
            if (this.storage.pendingProvider) {
                service.setDocumentProvider(this.storage.pendingProvider);
            }
            const callbacks: ReadonlyArray<readonly [string, ((payload: never) => void) | undefined]> = [
                [VERSION_SNAPSHOT_CREATED, options.onSnapshotCreated as ((payload: VersionSnapshotCreatedPayload) => void) | undefined],
                [VERSION_SNAPSHOT_RESTORED, options.onSnapshotRestored as ((payload: VersionSnapshotRestoredPayload) => void) | undefined],
                [VERSION_SNAPSHOT_DELETED, options.onSnapshotDeleted as ((payload: VersionSnapshotDeletedPayload) => void) | undefined],
                [VERSION_SNAPSHOT_UPDATED, options.onSnapshotUpdated as ((payload: VersionSnapshotUpdatedPayload) => void) | undefined],
                [VERSION_HISTORY_CHANGED, options.onHistoryChanged as ((payload: VersionHistoryChangedPayload) => void) | undefined],
                [VERSION_HISTORY_PRUNED, options.onPruned as ((payload: VersionHistoryPrunedPayload) => void) | undefined],
                [VERSION_HISTORY_ERROR, options.onError as ((payload: VersionHistoryErrorPayload) => void) | undefined]
            ];
            callbacks.forEach(([type, callback]: readonly [string, ((payload: never) => void) | undefined]): void => {
                if (callback) {
                    editor.eventBus.subscribe(type, (event: { payload: never }): void => {
                        callback(event.payload);
                    });
                }
            });
            service.startScheduler();
        },

        onDestroy(this: ExtensionScope<VersionHistoryOptions, VersionHistoryStorageState>): void {
            const service: VersionHistoryService | undefined = this.storage.service;
            if (service) {
                service.destroy();
            }
        }
    });

/**
 * API returned before the editor exists. Methods reject until `onReady`.
 *
 * @returns {VersionHistoryStorageState} Pending storage object.
 * @private
 */
function createPendingApi(): VersionHistoryStorageState {
    const pending: () => Promise<never> = (): Promise<never> => Promise.reject(
        new Error('Version history is not ready.')
    );
    const state: VersionHistoryStorageState = {
        whenReady: pending,
        createSnapshot: pending,
        getSnapshots: pending,
        getSnapshot: pending,
        restoreSnapshot: pending,
        renameSnapshot: pending,
        setProtected: pending,
        deleteSnapshot: pending,
        deleteSnapshots: pending,
        prune: pending,
        exportSnapshot: pending,
        importSnapshot: pending,
        listSource(): VersionListSource {
            return state.service ? state.service.listSource() : 'storage';
        },
        setDocumentProvider(provider: DocumentProvider): void {
            const service: VersionHistoryService | undefined = state.service;
            if (service) {
                service.setDocumentProvider(provider);
                return;
            }
            state.pendingProvider = provider;
        }
    };
    return state;
}

/**
 * Copies the live service methods onto the storage object.
 *
 * @param {VersionHistoryStorageState} state - Storage object already handed to the editor.
 * @param {VersionHistoryApi} api - Service API.
 * @returns {void}
 * @private
 */
function bindApi(state: VersionHistoryStorageState, api: VersionHistoryApi): void {
    state.whenReady = api.whenReady.bind(api);
    state.createSnapshot = api.createSnapshot.bind(api);
    state.getSnapshots = api.getSnapshots.bind(api);
    state.getSnapshot = api.getSnapshot.bind(api);
    state.restoreSnapshot = api.restoreSnapshot.bind(api);
    state.renameSnapshot = api.renameSnapshot.bind(api);
    state.setProtected = api.setProtected.bind(api);
    state.deleteSnapshot = api.deleteSnapshot.bind(api);
    state.deleteSnapshots = api.deleteSnapshots.bind(api);
    state.prune = api.prune.bind(api);
    state.exportSnapshot = api.exportSnapshot.bind(api);
    state.importSnapshot = api.importSnapshot.bind(api);
}
