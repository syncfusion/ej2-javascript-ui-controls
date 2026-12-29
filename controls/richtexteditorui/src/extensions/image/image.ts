/**
 * Image extension.
 */

import { ExtensionDefinition, imageExtension as headlessImage } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { ImageModule } from './image-module';
import { ImageFormats } from './plugin/image-formats';
import { createUploadBadgeNodeView } from './upload/upload-badge';


/**
 * Converts an image dimension setting to pixels.
 *
 * @param {string | number | null | undefined} value - Dimension setting.
 * @returns {number | undefined} Pixel value, or undefined when the setting is not a length.
 */
function toPixelDimension(value: string | number | null | undefined): number | undefined {
    if (typeof value === 'number' && isFinite(value)) {
        return value;
    }
    if (typeof value === 'string' && value.trim() !== '' && !value.trim().endsWith('%') && value.trim() !== 'auto') {
        const parsed: number = Number(value.trim().replace(/px$/i, ''));
        return isFinite(parsed) ? parsed : undefined;
    }
    return undefined;
}

/**
 * Binds image to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the dialog and plugin.
 * @returns {ExtensionDefinition<Object>} Bound image extension.
 */
function createImageExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headlessImage, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'image')),
        // The headless image resize takes the minimum size only (maximum size is not supported).
        defineOptions(): { resize: false | { enabled: boolean; alwaysPreserveAspectRatio: boolean;
            minWidth: number | undefined; minHeight: number | undefined }; addNodeView: ReturnType<typeof createUploadBadgeNodeView> } {
            return {
                // Upload progress badge (UI chrome only, never serialized).
                addNodeView: createUploadBadgeNodeView(editor),
                resize: editor.imageSettings && editor.imageSettings.resize ? {
                    enabled: true,
                    alwaysPreserveAspectRatio: true,
                    minWidth: toPixelDimension(editor.imageSettings.dimension && editor.imageSettings.dimension.minWidth),
                    minHeight: toPixelDimension(editor.imageSettings.dimension && editor.imageSettings.dimension.minHeight)
                } : false
            };
        }
    }, (editor: RichTextEditorUI): void => {
        editor.imageModule = new ImageModule(editor, editor.localeObj);
        new ImageFormats(editor.baseEditorCore);
    });
}

/**
 * Image extension. Pass it in `extensions` to load images.
 */
export const imageExtension: EditorExtensionDefinition = defineExtensionExport(headlessImage, createImageExtension);
