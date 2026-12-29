/**
 * Video extension.
 */

import { ExtensionDefinition, videoExtension as headlessVideo } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { VideoModule } from './video-module';
import { createUploadBadgeNodeView } from '../image/upload/upload-badge';
import { VideoFormats } from './plugin/video-formats';

/**
 * Converts a video dimension setting to pixels.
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
 * Binds video to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the dialogs and plugin.
 * @returns {ExtensionDefinition<Object>} Bound video extension.
 */
function createVideoExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headlessVideo, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'video')),
        defineOptions(): { resize: false | { enabled: boolean; alwaysPreserveAspectRatio: boolean;
            minWidth: number | undefined; minHeight: number | undefined }; addNodeView: ReturnType<typeof createUploadBadgeNodeView> } {
            return {
                // Upload progress badge for pasted video (UI chrome only, never serialized).
                addNodeView: createUploadBadgeNodeView(editor),
                resize: editor.videoSettings && editor.videoSettings.resize ? {
                    enabled: true,
                    alwaysPreserveAspectRatio: true,
                    minWidth: toPixelDimension(editor.videoSettings.dimension && editor.videoSettings.dimension.minWidth),
                    minHeight: toPixelDimension(editor.videoSettings.dimension && editor.videoSettings.dimension.minHeight)
                } : false
            };
        }
    }, (editor: RichTextEditorUI): void => {
        editor.videoModule = new VideoModule(editor, editor.localeObj);
        new VideoFormats(editor.baseEditorCore);
    });
}

/**
 * Video extension. Pass it in `extensions` to load videos.
 *
 * @public
 */
export const videoExtension: EditorExtensionDefinition = defineExtensionExport(headlessVideo, createVideoExtension);
