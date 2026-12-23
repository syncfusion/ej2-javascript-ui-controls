/**
 * Import / Export UI extension.
 *
 * Import / Export is a UI-only feature: it adds toolbar items that post
 * files to a conversion service and download the converted blob. It has
 * no schema, commands or ProseMirror plugins, so it is never passed to
 * the headless editor. `create` builds the existing `ImportExportModule`
 * and assigns it to `importExportModule`.
 *
 * Settings (`editor.importExportSettings`) are read live; the module
 * itself short-circuits when `serviceUrl` is not configured.
 */

import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition } from '../define';
import { EditorUIExtensionInstance, editorDefineUIExtension } from '../ui-extension';
import { ImportExportModule } from './import-export-module';

/**
 * Binds the import-export module to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the import-export module.
 * @returns {EditorUIExtensionInstance} Disposable instance.
 */
function createImportExportExtension(editor: RichTextEditorUI): EditorUIExtensionInstance {
    const module: ImportExportModule = new ImportExportModule(editor, editor.localeObj);
    editor.importExportModule = module;
    return {
        destroy: (): void => {
            module.destroyModule();
            if (editor.importExportModule === module) {
                editor.importExportModule = null;
            }
        }
    };
}

/**
 * This extension enables users to import content from supported formats
 * and export editor content into supported output formats through the editor UI.
 */
export const importExportExtension: EditorExtensionDefinition = editorDefineUIExtension({
    name: 'importExport',
    create: (editor: RichTextEditorUI): EditorUIExtensionInstance => createImportExportExtension(editor)
});
