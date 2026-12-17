/**
 * Code block extension.
 *
 * `codeBlockExtension` is the unbound headless definition used by apps and `extend`.
 * `createCodeBlockExtension` binds the code block shortcut, the header module
 * (language picker and copy), and the RTE code block plugins to one editor.
 */

import { ExtensionDefinition, NodeViewConstructor, codeBlockExtension as headlessCodeBlock } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { BlockCommandPlugin } from '../formats/plugin/block-formats';
import { CodeBlockModule } from './code-block-module';
import { CodeBlockFormats } from './plugin/code-block';

/**
 * Binds code block to one editor.
 *
 * The header module is created here, before `EditorCore`, because headless
 * resolves `addNodeView` while it builds the editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut, header, and plugins.
 * @returns {ExtensionDefinition<Object>} Bound code block extension.
 */
function createCodeBlockExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    const module: CodeBlockModule = new CodeBlockModule(editor);
    const configured: ExtensionDefinition<Object> = headlessCodeBlock.configure({
        addNodeView(): Record<string, NodeViewConstructor> {
            return module.getNodeViewFactories();
        }
    } as Object);
    return bindExtension(editor, configured, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'code-block'))
    }, (editor: RichTextEditorUI): void => {
        editor.codeBlockModule = module;
        new CodeBlockFormats(editor.baseEditorCore);
        new BlockCommandPlugin(editor.baseEditorCore, {
            codeBlock: (core: IEditorCoreOptions): void => {
                core.editor.commands.toggleCodeBlock();
            }
        });
    });
}

/**
 * Code block extension. Pass it in `extensions` to load code blocks.
 */
export const codeBlockExtension: EditorExtensionDefinition = defineExtensionExport(headlessCodeBlock, createCodeBlockExtension);
