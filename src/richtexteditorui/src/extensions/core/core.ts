/**
 * Always-on core extensions.
 *
 * These are not optional extensions. Every editor loads them, including an editor that
 * only requests `[boldExtension]`: paragraph, hard break, placeholder, the
 * document/text schema (added by headless), history, block containers (structural
 * wrappers such as `<div>` and `<section>` keep their level) and inline styles (styles
 * no node attribute represents, limited to `allowedCssProperties`).
 */

import {
    ExtensionDefinition, blockContainerExtension, hardBreakExtension, inlineStylesExtension, paragraphExtension,
    placeholderExtension
} from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { createUndoRedoExtension } from '../undo-redo/undo-redo';
import { resolveInlineStyleProperties } from '../../common/inline-style-properties';

/** The `allowedProperties` list given to each editor's inline styles extension. */
const INLINE_STYLE_ALLOWLISTS: WeakMap<RichTextEditorUI, string[]> = new WeakMap<RichTextEditorUI, string[]>();

/**
 * Reads `allowedCssProperties` of an editor.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @returns {string[]} Allowed inline style properties.
 */
function readInlineStyleProperties(editor: RichTextEditorUI): string[] {
    return resolveInlineStyleProperties(editor.allowedCssProperties);
}

/**
 * Returns the `inlineStylesExtension` configured from `allowedCssProperties`.
 * The extension reads its `allowedProperties` list on every parse, so the list is kept per
 * editor and updated in place by `updateInlineStyleProperties`.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the allowed CSS properties.
 * @returns {ExtensionDefinition<Object>} Configured extension.
 * @hidden
 */
export function createInlineStylesExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    const allowed: string[] = readInlineStyleProperties(editor);
    INLINE_STYLE_ALLOWLISTS.set(editor, allowed);
    return inlineStylesExtension.configure({ allowedProperties: allowed } as Object) as ExtensionDefinition<Object>;
}

/**
 * Applies a changed `allowedCssProperties` to the inline styles extension.
 * Content loaded or pasted afterwards keeps only the new list; existing content is unchanged.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @returns {void}
 * @hidden
 */
export function updateInlineStyleProperties(editor: RichTextEditorUI): void {
    const allowed: string[] | undefined = INLINE_STYLE_ALLOWLISTS.get(editor);
    if (!allowed) {
        return;
    }
    const next: string[] = readInlineStyleProperties(editor);
    allowed.length = 0;
    for (let i: number = 0; i < next.length; i++) {
        allowed.push(next[i as number]);
    }
}

/**
 * Returns the core extensions that every editor loads.
 *
 * @param {RichTextEditorUI} editor - Editor that owns placeholder text and undo settings.
 * @returns {ExtensionDefinition<Object>[]} Core extensions.
 * @hidden
 */
export function createCoreExtensions(editor: RichTextEditorUI): ExtensionDefinition<Object>[] {
    return [
        paragraphExtension,
        hardBreakExtension,
        createUndoRedoExtension(editor),
        blockContainerExtension,
        createInlineStylesExtension(editor),
        placeholderExtension.configure({
            placeholder: editor.placeholder,
            emptyNodeClass: 'e-placeholder-is-empty',
            emptyEditorClass: 'e-placeholder-is-editor-empty',
            dataAttribute: 'data-placeholder',
            showOnlyCurrent: false,
            showOnlyWhenEditable: false,
            showOnlyWhenEditorEmpty: true
        } as Object)
    ];
}
