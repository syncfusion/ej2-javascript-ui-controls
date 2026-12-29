/**
 * Audio extension.
 */

import { ExtensionDefinition, audioExtension as headlessAudio } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { AudioModule } from './audio-module';
import { createUploadBadgeNodeView } from '../image/upload/upload-badge';
import { AudioFormats } from './plugin/audio-formats';

/**
 * Binds audio to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the dialogs and plugin.
 * @returns {ExtensionDefinition<Object>} Bound audio extension.
 */
function createAudioExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headlessAudio, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'audio')),
        defineOptions(): { addNodeView: ReturnType<typeof createUploadBadgeNodeView> } {
            // Upload progress badge for pasted audio (UI chrome only, never serialized).
            return { addNodeView: createUploadBadgeNodeView(editor) };
        }
    }, (editor: RichTextEditorUI): void => {
        editor.audioModule = new AudioModule(editor, editor.localeObj);
        new AudioFormats(editor.baseEditorCore);
    });
}

/**
 * Audio extension. Pass it in `extensions` to load audio.
 *
 * @public
 */
export const audioExtension: EditorExtensionDefinition = defineExtensionExport(headlessAudio, createAudioExtension);
