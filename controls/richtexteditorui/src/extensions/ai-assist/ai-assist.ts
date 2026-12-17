/**
 * AI Assist extension.
 *
 * Adds the AI AssistView of `@syncfusion/ej2-interactive-chat` to the editor sidebar
 * (`AIAssist` toolbar item) and the AI quick actions dropdown (`AIQuickActions` toolbar item).
 * Configure it with `aiAssistSettings`.
 */

import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition } from '../define';
import { EditorUIExtensionInstance, editorDefineUIExtension } from '../ui-extension';
import { AIAssistModule } from './ai-assist-module';

/**
 * AI Assist extension. Pass it in `extensions` to show the AI Chat sidebar and the AI quick
 * actions, and set `aiAssistSettings.provider` to the AI provider.
 *
 * @public
 */
export const aiAssistExtension: EditorExtensionDefinition = editorDefineUIExtension({
    name: 'aiAssist',
    create: (editor: RichTextEditorUI): EditorUIExtensionInstance => {
        const module: AIAssistModule = new AIAssistModule(editor);
        editor.aiAssistModule = module;
        return {
            destroy: (): void => {
                module.destroy();
                if (editor.aiAssistModule === module) {
                    editor.aiAssistModule = null;
                }
            }
        };
    }
});
