/**
 * Formats extension (headings and paragraph).
 *
 * `formatsExtension` is the unbound headless heading definition used by apps and
 * `extend`. `createFormatsExtension` binds the RTE block plugin to one editor.
 */

import { ExtensionDefinition, headingExtension } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { BlockCommandPlugin } from './plugin/block-formats';

/**
 * Returns a handler that sets one heading level.
 *
 * @param {number} level - Heading level.
 * @returns {Function} Command handler.
 */
function heading(level: number): (core: IEditorCoreOptions) => void {
    return (core: IEditorCoreOptions): void => {
        core.editor.commands.setHeading({ level: level } as never);
    };
}

/**
 * Binds formats to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the plugin.
 * @returns {ExtensionDefinition<Object>} Bound formats extension.
 */
function createFormatsExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headingExtension, {}, (editor: RichTextEditorUI): void => {
        new BlockCommandPlugin(editor.baseEditorCore, {
            heading1: heading(1),
            heading2: heading(2),
            heading3: heading(3),
            heading4: heading(4),
            paragraph: (core: IEditorCoreOptions): void => {
                core.editor.commands.setParagraph();
            }
        });
    });
}

/**
 * Formats extension. Pass it in `extensions` to load headings.
 */
export const formatsExtension: EditorExtensionDefinition = defineExtensionExport(headingExtension, createFormatsExtension);
