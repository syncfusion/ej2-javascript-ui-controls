/**
 * Link extension.
 *
 * `linkExtension` is the unbound headless definition used by apps and `extend`.
 * `createLinkExtension` binds the link shortcut, the link dialog module, and the
 * RTE link plugin to one editor. This file is the only importer of both.
 */

import { ExtensionDefinition, linkExtension as headlessLink } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { LinkModule } from './link-module';
import { Link } from './plugin/link';

/**
 * Binds link to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the shortcut, dialog, and plugin.
 * @returns {ExtensionDefinition<Object>} Bound link extension.
 */
function createLinkExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headlessLink, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'link')),
        defineOptions(): { openOnClick: boolean } {
            return {
                openOnClick: false
            };
        }
    }, (editor: RichTextEditorUI): void => {
        editor.linkModule = new LinkModule(editor, editor.serviceLocator);
        new Link(editor.baseEditorCore);
    });
}

/**
 * Link extension. Pass it in `extensions` to load links.
 */
export const linkExtension: EditorExtensionDefinition = defineExtensionExport(headlessLink, createLinkExtension);
