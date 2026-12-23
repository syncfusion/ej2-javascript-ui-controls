import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition } from '../define';
import { EditorUIExtensionInstance, editorDefineUIExtension } from '../ui-extension';
import { ResizeModule } from './resize-module';

/**
 * Resize extension.
 *
 * Adds a handle to the editor container for interactive resizing. It is a
 * UI-only extension, so it is not part of `basicExtension`: pass it in `extensions`.
 *
 * @public
 */
export const resizeExtension: EditorExtensionDefinition = editorDefineUIExtension({
    name: 'resize',
    create: (editor: RichTextEditorUI): EditorUIExtensionInstance => {
        const module: ResizeModule = new ResizeModule(editor);
        editor.resizeModule = module;
        return {
            destroy: (): void => {
                module.destroy();
                if (editor.resizeModule === module) {
                    editor.resizeModule = null;
                }
            }
        };
    }
});
