/**
 * Clear formatting extension.
 *
 * `clearFormatExtension` is the unbound headless definition used by apps and `extend`.
 * `createClearFormatExtension` binds the shortcut map and the RTE plugin to one editor.
 *
 * The editor's `clearFormatSettings` complex property is read every time the
 * command fires, so runtime changes (including `clearInlineFormat`, `clearBlockFormat`,
 * and `clearProtectedFormat`) take effect on the next invocation.
 */

import { ExtensionDefinition, clearFormattingExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';
import { ClearFormatSettings } from '../../richtexteditor-ui/model/clear-format-settings';

/**
 * Reads the active Clear Format settings from the editor. The
 * `clearFormatSettings` complex property is always a valid
 * `ClearFormatSettings` instance because the `@Complex` decorator
 * initializes it from the class defaults, so no fallback is needed.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the settings.
 * @returns {ClearFormatSettings} Effective settings.
 */
function resolveSettings(editor: RichTextEditorUI): ClearFormatSettings {
    return editor.clearFormatSettings as ClearFormatSettings;
}

/**
 * Binds Clear formatting to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut and plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createClearFormatExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headless, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'clear-format'))
    }, (bound: RichTextEditorUI): void => {
        new InlineCommandPlugin(bound.baseEditorCore, {
            clearFormat: (core: IEditorCoreOptions): void => {
                const settings: ClearFormatSettings = resolveSettings(bound);
                core.editor.commands.clearFormatting({
                    clearMarks: settings.clearInlineFormat !== false,
                    clearNodes: !!settings.clearBlockFormat,
                    ignoreClearable: !!settings.clearProtectedFormat
                });
            }
        });
    });
}

/**
 * Clear formatting extension. Pass it in `extensions` to load Clear formatting only.
 */
export const clearFormatExtension: EditorExtensionDefinition = defineExtensionExport(headless, createClearFormatExtension);
