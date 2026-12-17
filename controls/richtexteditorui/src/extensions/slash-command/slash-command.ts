/**
 * Slash command extension.
 *
 * Slash command is a UI extension: it has no schema, commands or ProseMirror
 * plugins, so it is never passed to the headless editor. `create` builds the
 * `SlashCommand` popup and assigns it to `slashCommandModule`.
 */

import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition } from '../define';
import { EditorUIExtensionInstance, editorDefineUIExtension } from '../ui-extension';
import { SlashCommand } from './slash-commands';

/**
 * Slash command extension. Included in `standardExtension`, not in `basicExtension`.
 * Its options come from the `slashCommandSettings` property.
 */
export const slashCommandExtension: EditorExtensionDefinition = editorDefineUIExtension({
    name: 'slashCommand',
    create: (editor: RichTextEditorUI): EditorUIExtensionInstance => {
        const module: SlashCommand = new SlashCommand(editor);
        editor.slashCommandModule = module;
        return {
            destroy: (): void => {
                module.destroy();
                if (editor.slashCommandModule === module) {
                    editor.slashCommandModule = null;
                }
            }
        };
    }
});
