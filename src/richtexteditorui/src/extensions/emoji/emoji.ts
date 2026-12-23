import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition } from '../define';
import { EditorUIExtensionInstance, editorDefineUIExtension } from '../ui-extension';
import { EmojiModule } from './emoji-module';

/**
 * Defines the emoji extension, enabling emoji selection and colon-triggered
 * emoji suggestions within the editor.
 *
 * @public
 */
export const emojiExtension: EditorExtensionDefinition = editorDefineUIExtension({
    name: 'emoji',
    create: (editor: RichTextEditorUI): EditorUIExtensionInstance => {
        const module: EmojiModule = new EmojiModule(editor);
        editor.emojiModule = module;
        return {
            destroy: (): void => {
                module.destroy();
            }
        };
    }
});
