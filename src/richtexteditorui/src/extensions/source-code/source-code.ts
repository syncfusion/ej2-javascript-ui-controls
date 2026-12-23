import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition } from '../define';
import { EditorUIExtensionInstance, editorDefineUIExtension } from '../ui-extension';
import { SourceCodeView } from './source-code-module';

/**
 * Source code extension. Pass it in `extensions` to enable the Source Code
 * toolbar item and source code view.
 *
 * @public
 */
export const sourceCodeExtension: EditorExtensionDefinition = editorDefineUIExtension({
    name: 'sourceCode',
    create: (editor: RichTextEditorUI): EditorUIExtensionInstance => {
        const module: SourceCodeView = new SourceCodeView(editor);
        editor.sourceCodeModule = module;
        return {
            destroy: (): void => {
                module.destroy();
                if (editor.sourceCodeModule === module) {
                    editor.sourceCodeModule = null;
                }
            }
        };
    }
});
