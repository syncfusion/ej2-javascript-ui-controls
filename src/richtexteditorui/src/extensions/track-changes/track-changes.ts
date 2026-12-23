/**
 * Track Changes extension.
 *
 * `trackChangesExtension` is the unbound headless definition used by apps and `extend`.
 * `createTrackChangesExtension` configures the Headless Track Changes extension from
 * `trackChangesSettings`, binds the toggle shortcut, and creates the Track Changes
 * module and the command plugin once `EditorCore` exists.
 *
 * The Headless Editor owns tracking state, change ids, positions, accept/reject and
 * persistence: pending changes travel inside `getHtml()` and `getDocument()`.
 */

import {
    ExtensionDefinition, TrackingChangeRecordedPayload, TrackingResolutionResult,
    trackChangesExtension as headlessTrackChanges
} from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { TrackChangesSettingsModel } from '../../richtexteditor-ui/model/track-changes-settings-model';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { TrackChangesModule } from './track-changes-module';
import { TrackChangesCommandPlugin } from './plugin/track-changes';
import { resolveLocalUser } from './view-model/author-resolver';
import { TrackChangesUser } from './interface';

/**
 * Builds the Headless Track Changes options from `trackChangesSettings`. The
 * Headless callbacks go to `editor.trackChangesModule`, which exists once `EditorCore` is created.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the extension.
 * @returns {object} Headless Track Changes options.
 */
function trackChangesOptions(editor: RichTextEditorUI): Object {
    const settings: TrackChangesSettingsModel = editor.trackChangesSettings;
    const user: TrackChangesUser | null = resolveLocalUser(editor);
    const options: Record<string, unknown> = {
        onTrackingChangeRecorded: (payload: TrackingChangeRecordedPayload): void => {
            if (editor.trackChangesModule) {
                (editor.trackChangesModule as TrackChangesModule).onRecorded(payload);
            }
        },
        onTrackingChangeResolved: (payload: TrackingResolutionResult): void => {
            if (editor.trackChangesModule) {
                (editor.trackChangesModule as TrackChangesModule).onResolved(payload);
            }
        }
    };
    if (user) {
        options['author'] = user.id;
    }
    if (Array.isArray(settings.nodeTypeChanges)) {
        options['nodeTypeChanges'] = settings.nodeTypeChanges.slice();
    }
    if (Array.isArray(settings.trackedAttributes)) {
        options['trackedAttributes'] = settings.trackedAttributes.slice();
    }
    if (Array.isArray(settings.ignoredMarks)) {
        options['ignoredMarks'] = settings.ignoredMarks.slice();
    }
    return options;
}

/**
 * Binds Track Changes to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the extension.
 * @returns {ExtensionDefinition<Object>} Bound Track Changes extension.
 */
function createTrackChangesExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    const configured: ExtensionDefinition<Object> =
        headlessTrackChanges.configure(trackChangesOptions(editor)) as ExtensionDefinition<Object>;
    return bindExtension(editor, configured, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'track-changes'))
    }, (ed: RichTextEditorUI): void => {
        ed.trackChangesModule = new TrackChangesModule(ed);
        new TrackChangesCommandPlugin(ed.baseEditorCore);
    });
}

/**
 * Track Changes extension. Pass it in `extensions` to load Track Changes, set
 * `trackChangesSettings.user` to the local user, and add the `TrackChanges` toolbar item.
 */
export const trackChangesExtension: EditorExtensionDefinition = defineExtensionExport(
    headlessTrackChanges as unknown as ExtensionDefinition<Object>, createTrackChangesExtension);
