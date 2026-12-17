/**
 * Find and Replace extension.
 *
 * Loads the Headless Editor `findReplaceExtension`, which does all searching,
 * highlighting, navigation and replacement, and queues the RTE module that
 * renders the Find and Replace dialog.
 */

import { ExtensionDefinition, findReplaceExtension as headlessFindReplace } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { FindReplaceModule } from './find-replace-module';

/**
 * Binds Find and Replace to one editor and queues its dialog module.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the dialog.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createFindReplaceExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    const headless: ExtensionDefinition<Object> = headlessFindReplace as unknown as ExtensionDefinition<Object>;
    return bindExtension(editor, headless, {}, (ed: RichTextEditorUI): void => {
        new FindReplaceModule(ed);
    });
}

/**
 * Find and Replace extension. Pass it in `extensions` to enable the
 * `FindReplace` toolbar item, the Find and Replace dialog and the
 * `Ctrl+F` / `Ctrl+H` shortcuts.
 *
 * @public
 */
export const findReplaceExtension: EditorExtensionDefinition = defineExtensionExport(
    headlessFindReplace as unknown as ExtensionDefinition<Object>,
    createFindReplaceExtension
);
