/**
 * Standard preset.
 *
 * The basic preset plus subscript, superscript, font color, background color, alignment, image,
 * video, audio, table, clear format, lower case, upper case, font name, font size, line height,
 * code block, callout, checklist, collapsible, indent/outdent, markdown, slash command (a UI
 * extension), import/export (a UI extension), paste cleanup, counter, resize, source code, full
 * screen, find and replace, Format Painter and Mention.
 *
 * Comments, Track Changes, Version History and Collaboration are opt-in and are not loaded by this preset.
 *
 * `spec/extensions/extension-loader.spec.ts` fails if a built-in extension is missing.
 */

import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition, createExtensionHandle } from '../define';
import { ResolvedExtension } from '../ui-extension';
import { BASIC_EXTENSIONS, bindExtensions } from './basic';
import { emojiExtension } from '../emoji/emoji';
import { subscriptExtension } from '../subscript/subscript';
import { superscriptExtension } from '../superscript/superscript';
import { fontColorExtension } from '../font-color/font-color';
import { backgroundColorExtension } from '../background-color/background-color';
import { alignmentExtension } from '../alignment/alignment';
import { imageExtension } from '../image/image';
import { videoExtension } from '../video/video';
import { audioExtension } from '../audio/audio';
import { tableExtension } from '../table/table';
import { clearFormatExtension } from '../clear-format/clear-format';
import { toLowerCaseExtension } from '../lowercase/lowercase';
import { toUpperCaseExtension } from '../uppercase/uppercase';
import { fontFamilyExtension } from '../font-family/font-family';
import { fontSizeExtension } from '../font-size/font-size';
import { lineHeightExtension } from '../line-height/line-height';
import { codeBlockExtension } from '../code-block/code-block';
import { calloutExtension } from '../callout/callout';
import { checklistExtension } from '../checklist/checklist';
import { collapsibleExtension } from '../collapsible/collapsible';
import { indentOutdentExtension } from '../indent-outdent/indent-outdent';
import { markdownExtension } from '../markdown/markdown';
import { slashCommandExtension } from '../slash-command/slash-command';
import { importExportExtension } from '../import-export/import-export';
import { pasteCleanupExtension } from '../paste-cleanup/paste-cleanup';
import { counterExtension } from '../counter/counter';
import { resizeExtension } from '../resize/resize';
import { sourceCodeExtension } from '../source-code/source-code';
import { printExtension } from '../print/print';
import { fullScreenExtension } from '../full-screen/full-screen';
import { findReplaceExtension } from '../find-replace/find-replace';
import { aiAssistExtension } from '../ai-assist/ai-assist';
import { formatPainterExtension } from '../format-painter/format-painter';
import { mentionExtension } from '../mention/mention';
/**
 * Extensions in the standard preset that are not in the basic preset, in load order.
 *
 * @hidden
 */
export const STANDARD_ONLY_EXTENSIONS: EditorExtensionDefinition[] = [
    emojiExtension,
    aiAssistExtension,
    subscriptExtension,
    superscriptExtension,
    fontColorExtension,
    backgroundColorExtension,
    alignmentExtension,
    imageExtension,
    videoExtension,
    audioExtension,
    tableExtension,
    clearFormatExtension,
    toLowerCaseExtension,
    toUpperCaseExtension,
    fontFamilyExtension,
    fontSizeExtension,
    lineHeightExtension,
    codeBlockExtension,
    calloutExtension,
    checklistExtension,
    collapsibleExtension,
    indentOutdentExtension,
    markdownExtension,
    slashCommandExtension,
    importExportExtension,
    pasteCleanupExtension,
    counterExtension,
    resizeExtension,
    sourceCodeExtension,
    fullScreenExtension,
    printExtension,
    findReplaceExtension,
    formatPainterExtension,
    mentionExtension
];

/**
 * Loads the everyday feature set, so the default toolbar and slash-menu items are available.
 * It includes everything in `basicExtension` plus subscript, superscript, font color,
 * background color, alignment, image, video, audio, table, clear format, lower case, upper case,
 * font family, font size, line height, code block, callout, checklist, collapsible,
 * indent/outdent, markdown, slash command, import/export, paste cleanup, counter,
 * resize, source code, full screen, find and replace, Format Painter and Mention.
 *
 * Comments, Track Changes, Version History and Collaboration are opt-in: add them to `extensions` yourself.
 * To load a smaller set, pass the extensions you need instead, for example
 * `[basicExtension, tableExtension]`.
 *
 * @public
 */
export const standardExtension: EditorExtensionDefinition = createExtensionHandle('standard', (editor: RichTextEditorUI): ResolvedExtension[] => {
    return bindExtensions(editor, BASIC_EXTENSIONS.concat(STANDARD_ONLY_EXTENSIONS));
});
