import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition } from '../define';
import { EditorUIExtensionInstance, editorDefineUIExtension } from '../ui-extension';
import { FullScreenModule } from './full-screen-module';

/**
 * Full Screen extension. Pass it in `extensions` to enable the Full Screen
 * toolbar item and full-screen layout support.
 *
 * @public
 */
export const fullScreenExtension: EditorExtensionDefinition = editorDefineUIExtension({
    name: 'fullScreen',
    create: (editor: RichTextEditorUI): EditorUIExtensionInstance => {
        const module: FullScreenModule = new FullScreenModule(editor);
        editor.fullScreenModule = module;
        return {
            destroy: (): void => {
                module.destroy();
                if (editor.fullScreenModule === module) {
                    editor.fullScreenModule = null;
                }
            }
        };
    }
});
