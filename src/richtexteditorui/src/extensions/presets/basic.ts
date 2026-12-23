/**
 * Basic preset.
 *
 * The default editor: bold, italic, underline, strikethrough, formats, quote,
 * link, numbered and bulleted lists, inline code and horizontal rule.
 * Undo/redo is always on.
 */

import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import {
    EditorExtensionDefinition, ExtensionBinder, createExtensionHandle, getExtensionBinder, setDefaultExtensions
} from '../define';
import { ResolvedExtension } from '../ui-extension';
import { boldExtension } from '../bold/bold';
import { italicExtension } from '../italic/italic';
import { underlineExtension } from '../underline/underline';
import { strikeThroughExtension } from '../strike-through/strike-through';
import { formatsExtension } from '../formats/formats';
import { quoteExtension } from '../quote/quote';
import { linkExtension } from '../link/link';
import { listExtension } from '../list/list';
import { inlineCodeExtension } from '../inline-code/inline-code';
import { horizontalRuleExtension } from '../horizontal-rule/horizontal-rule';

/**
 * Extensions in the basic preset, in load order.
 *
 * @hidden
 */
export const BASIC_EXTENSIONS: EditorExtensionDefinition[] = [
    boldExtension,
    italicExtension,
    underlineExtension,
    strikeThroughExtension,
    formatsExtension,
    quoteExtension,
    linkExtension,
    listExtension,
    inlineCodeExtension,
    horizontalRuleExtension
];

/**
 * Binds every extension in a list to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the bound extensions.
 * @param {EditorExtensionDefinition[]} extensions - Extension handles.
 * @returns {ResolvedExtension[]} Bound extensions; a UI extension resolves to its record.
 * @hidden
 */
export function bindExtensions(editor: RichTextEditorUI, extensions: EditorExtensionDefinition[]): ResolvedExtension[] {
    let bound: ResolvedExtension[] = [];
    for (let i: number = 0; i < extensions.length; i++) {
        const item: EditorExtensionDefinition = extensions[parseInt(i.toString(), 10)];
        const binder: ExtensionBinder | null = getExtensionBinder(item);
        if (binder) {
            bound = bound.concat(binder(editor));
        }
    }
    return bound;
}

/**
 * Core editing features for a lightweight editor: text styles (bold, italic, underline,
 * strikethrough), headings and paragraph formats, quote, link, bulleted and numbered
 * lists, inline code and horizontal rule.
 *
 * An editor loads this preset when `extensions` is omitted or `[]`. To add features,
 * pass more extensions next to it, for example `[basicExtension, imageExtension]`.
 */
export const basicExtension: EditorExtensionDefinition = createExtensionHandle('basic', (editor: RichTextEditorUI): ResolvedExtension[] => {
    return bindExtensions(editor, BASIC_EXTENSIONS);
});

/**
 * `basicExtension` is what an editor loads when `extensions` is omitted or `[]`.
 */
setDefaultExtensions([basicExtension]);
