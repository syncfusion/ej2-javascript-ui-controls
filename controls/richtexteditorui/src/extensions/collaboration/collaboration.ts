/**
 * Collaboration extension.
 *
 * `collaborationExtension` is the handle apps pass in `extensions`.
 * `createCollaborationExtension` configures the headless collaboration extension
 * from `collaborationSettings`. The Yjs namespace comes from the app, so the
 * component never imports Yjs.
 */

import { ExtensionDefinition, collaborationExtension as headlessCollaboration, CollaborationOptions } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { CollaborationSettingsModel } from '../../richtexteditor-ui/model/collaboration-settings-model';
import { ResolvedExtension } from '../ui-extension';
import { EditorExtensionDefinition, createExtensionHandle, getExtensionBinder } from '../define';
import { editorDefineUIExtension } from '../ui-extension';
import { CollaborationUIModule } from './collaboration-ui-module';

/**
 * Builds the headless collaboration options from `collaborationSettings`.
 * Optional values that are not set are left out.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the settings.
 * @returns {CollaborationOptions} Headless collaboration options.
 */
function collaborationOptions(editor: RichTextEditorUI): CollaborationOptions {
    const settings: CollaborationSettingsModel = editor.collaborationSettings;
    const options: CollaborationOptions = {
        yjs: settings.yjs,
        fragment: settings.fragment
    };
    if (settings.awareness) {
        options.awareness = settings.awareness;
    }
    if (settings.cursor) {
        options.cursor = settings.cursor;
    }
    if (settings.synced) {
        options.synced = settings.synced;
    }
    if (settings.comments) {
        options.comments = true;
    }
    return options;
}

/**
 * Binds collaboration to one editor. The headless extension validates `yjs` and `fragment`
 * and throws a descriptive error when either is missing.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the settings.
 * @returns {ExtensionDefinition<Object>} Configured collaboration extension.
 */
function createCollaborationExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return headlessCollaboration.configure(collaborationOptions(editor)) as unknown as ExtensionDefinition<Object>;
}

/**
 * UI extension that shows the active collaborators above the toolbar. It does nothing
 * unless `collaborationSettings.awareness` is set.
 */
const collaboratorsUI: EditorExtensionDefinition = editorDefineUIExtension({
    name: 'collaborators',
    create: (editor: RichTextEditorUI): { destroy(): void } => {
        if (!editor.collaborationSettings || !editor.collaborationSettings.awareness) {
            return { destroy: (): void => { /* no awareness, no UI */ } };
        }
        const module: CollaborationUIModule = new CollaborationUIModule(editor);
        return { destroy: (): void => module.destroy() };
    }
});

/**
 * Collaboration extension. Pass it in `extensions` and set `collaborationSettings`
 * (`yjs` and `fragment` are required) to edit a shared document in real time. With
 * `awareness` set, the active collaborators are shown above the toolbar.
 */
export const collaborationExtension: EditorExtensionDefinition = createExtensionHandle(
    'collaboration', (editor: RichTextEditorUI): ResolvedExtension[] => {
        const extensions: ResolvedExtension[] = [createCollaborationExtension(editor)];
        return extensions.concat(getExtensionBinder(collaboratorsUI)(editor));
    }
);
