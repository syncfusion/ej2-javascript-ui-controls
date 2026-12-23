/**
 * Paste cleanup extension.
 *
 * A UI extension (no schema, no commands, no ProseMirror plugin). It contributes
 * the headless `EditorConfig.clipboard` hooks before the editor core is created
 * and creates the `PasteCleanupModule` controller afterwards; the hooks resolve
 * the controller lazily, so the hook identity stays stable for the editor's
 * lifetime and live `pasteCleanupSettings` changes need no re-registration.
 *
 * Included in `standardExtension`. Configure by passing
 * `editorDefineUIExtension({ name: 'pasteCleanup', defaultOptions: { debug: true, ... } })`
 * in the `extensions` list.
 */

import { ClipboardContent, ClipboardOptions } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition } from '../define';
import { EditorUIExtensionInstance, editorDefineUIExtension } from '../ui-extension';
import { PasteCleanupModule, PasteCleanupOptions } from './paste-cleanup-module';

/** Controller per editor (created in `clipboard`, attached in `create`). */
const controllers: WeakMap<RichTextEditorUI, PasteCleanupModule> = new WeakMap<RichTextEditorUI, PasteCleanupModule>();

/**
 * Paste cleanup extension. Pass it in `extensions` to load paste cleanup.
 *
 * @public
 */
export const pasteCleanupExtension: EditorExtensionDefinition = editorDefineUIExtension({
    name: 'pasteCleanup',
    defaultOptions: { debug: false },
    clipboard: (editor: RichTextEditorUI, options: PasteCleanupOptions): ClipboardOptions => {
        const previous: PasteCleanupModule | undefined = controllers.get(editor);
        if (previous) {
            previous.destroy();
        }
        const controller: PasteCleanupModule = new PasteCleanupModule(editor, options);
        controllers.set(editor, controller);
        return {
            transformHTML: (html: string): string => controller.transformHTML(html),
            transformContent: (content: ClipboardContent): ClipboardContent => controller.transformContent(content)
        };
    },
    create: (editor: RichTextEditorUI, _context: unknown, options: PasteCleanupOptions): EditorUIExtensionInstance => {
        let controller: PasteCleanupModule | undefined = controllers.get(editor);
        if (!controller) {
            // Created without the clipboard contribution (should not happen): still handle prompts/events.
            controller = new PasteCleanupModule(editor, options);
            controllers.set(editor, controller);
        }
        controller.attach();
        editor.pasteCleanupModule = controller;
        const attached: PasteCleanupModule = controller;
        return {
            destroy: (): void => {
                attached.destroy();
                if (controllers.get(editor) === attached) {
                    controllers.delete(editor);
                }
                if (editor.pasteCleanupModule === attached) {
                    editor.pasteCleanupModule = null;
                }
            }
        };
    }
});
