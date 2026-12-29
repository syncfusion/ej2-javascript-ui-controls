/**
 * Version History extension.
 *
 * `versionHistoryExtension` is the handle apps pass in `extensions`. When an editor
 * loads it, `createVersionHistoryExtension` configures the Headless Version History
 * extension from `versionHistorySettings` and creates the `VersionHistoryModule`
 * once `EditorCore` exists.
 *
 * The Headless Editor owns capture, automatic versions, writer election, restore,
 * backups, retention, import, export, compare and the storage contract. The RTE maps
 * settings, routes actions and renders the UI.
 */
import {
    ExtensionDefinition, PruneResult, VersionHistoryApi, VersionHistoryChangedPayload, VersionHistoryErrorPayload,
    VersionHistoryOptions, VersionHistoryUser as HeadlessUser, versionHistoryExtension as headlessVersionHistory
} from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { VersionHistorySettingsModel } from '../../richtexteditor-ui/model/version-history-settings-model';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { VersionHistoryUser } from './interface';
import { VersionHistoryModule } from './version-history-module';

/** Holds the module of one binding. Callbacks of the binding reach only this module. */
interface ModuleHolder {
    module?: VersionHistoryModule;
}

/**
 * Returns the user stored as the creator of new versions: `versionHistorySettings.user`,
 * else `collaborationSettings.cursor.user`, else `commentSettings.user`.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @returns {HeadlessUser | undefined} User, or undefined.
 * @hidden
 */
export function resolveVersionUser(editor: RichTextEditorUI): HeadlessUser | undefined {
    const candidates: (VersionHistoryUser | null | undefined)[] = [
        editor.versionHistorySettings ? editor.versionHistorySettings.user : null,
        editor.collaborationSettings && editor.collaborationSettings.cursor ?
            (editor.collaborationSettings.cursor as { user?: VersionHistoryUser }).user : null,
        editor.commentSettings ? (editor.commentSettings.user as VersionHistoryUser) : null
    ];
    for (let i: number = 0; i < candidates.length; i++) {
        const user: VersionHistoryUser | null | undefined = candidates[i as number];
        if (user && user.id !== undefined && user.id !== null && String(user.id) !== '') {
            const result: HeadlessUser = { id: String(user.id) };
            if (user.name) {
                result.name = user.name;
            }
            return result;
        }
    }
    return undefined;
}

/**
 * Builds the Headless options from `versionHistorySettings`. The callbacks reach the
 * module of the same binding through `holder`, so a late callback of an old binding
 * never reaches a new module.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @param {ModuleHolder} holder - Module of this binding.
 * @returns {VersionHistoryOptions} Headless options.
 * @hidden
 */
export function versionHistoryOptions(editor: RichTextEditorUI, holder: ModuleHolder): VersionHistoryOptions {
    const settings: VersionHistorySettingsModel = editor.versionHistorySettings || {};
    const auto: VersionHistorySettingsModel['autoSnapshot'] = settings.autoSnapshot || {};
    const retention: VersionHistorySettingsModel['retention'] = settings.retention || {};
    const autoSnapshot: VersionHistoryOptions['autoSnapshot'] = {
        enable: auto.enable !== false,
        writer: auto.writer === 'off' ? 'off' : 'auto'
    };
    if (typeof auto.debounceMs === 'number') {
        autoSnapshot.debounceMs = auto.debounceMs;
    }
    if (typeof auto.maxIntervalMs === 'number') {
        autoSnapshot.maxIntervalMs = auto.maxIntervalMs;
    }
    if (typeof auto.isWriter === 'function') {
        autoSnapshot.isWriter = auto.isWriter;
    }
    const retentionOptions: VersionHistoryOptions['retention'] = { enable: retention.enable === true };
    if (typeof retention.maxAgeMs === 'number') {
        retentionOptions.maxAgeMs = retention.maxAgeMs;
    }
    if (typeof retention.maxCount === 'number') {
        retentionOptions.maxCount = retention.maxCount;
    }
    return {
        storage: settings.storage || undefined,
        documentId: settings.documentId || 'default',
        getCurrentUser: (): HeadlessUser | undefined => resolveVersionUser(editor),
        autoSnapshot: autoSnapshot,
        retention: retentionOptions,
        backupBeforeRestore: settings.backupBeforeRestore !== false,
        onHistoryChanged: (payload: VersionHistoryChangedPayload): void => {
            if (holder.module) {
                holder.module.onHistoryChanged(payload);
            }
        },
        onPruned: (result: PruneResult): void => {
            if (holder.module) {
                holder.module.onPruned(result);
            }
        },
        onError: (payload: VersionHistoryErrorPayload): void => {
            if (holder.module) {
                holder.module.onBackgroundError(payload);
            }
        }
    } as VersionHistoryOptions;
}

/**
 * Binds Version History to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the extension.
 * @returns {ExtensionDefinition<object>} Bound extension.
 */
function createVersionHistoryExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    const holder: ModuleHolder = {};
    const configured: ExtensionDefinition<Object> =
        headlessVersionHistory.configure(versionHistoryOptions(editor, holder)) as unknown as ExtensionDefinition<Object>;
    return bindExtension(editor, configured, {}, (ed: RichTextEditorUI): void => {
        const storage: { versionHistory?: VersionHistoryApi } = (ed.baseEditorCore.editor as unknown as {
            storage: { versionHistory?: VersionHistoryApi };
        }).storage;
        const configuredStorage: boolean = !!(ed.versionHistorySettings && ed.versionHistorySettings.storage);
        holder.module = new VersionHistoryModule(ed, configuredStorage && storage ? storage.versionHistory : null);
        ed.versionHistoryModule = holder.module;
    });
}

/**
 * Version History extension. Pass it in `extensions`, set `versionHistorySettings.storage`
 * and add the `VersionHistory` toolbar item.
 */
export const versionHistoryExtension: EditorExtensionDefinition = defineExtensionExport(
    headlessVersionHistory as unknown as ExtensionDefinition<Object>, createVersionHistoryExtension);
