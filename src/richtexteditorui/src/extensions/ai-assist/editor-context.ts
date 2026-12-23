/**
 * Editor helpers of the AI Assist extension: reading the selection and the document that are
 * sent with a prompt, converting a Markdown response to HTML, and the transport wrapper that
 * adds the document to the request.
 */

import { RunRequest, Segment, Transport, renderAgentMarkdown } from '@syncfusion/ej2-interactive-chat';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';

/**
 * Selection of the editor when a prompt is sent.
 *
 * @hidden
 */
export interface EditorSelectionInfo {
    /** Selected text, or an empty string. */
    text: string;
    /** Start position of the selection. */
    from: number;
    /** End position of the selection. */
    to: number;
}

/** Headless editor members used by the extension. */
interface HeadlessLike {
    getSelectionText(): string;
    getSelection(): { from: number; to: number; empty: boolean };
    getMarkdown(): string;
    getText(): string;
    commands: {
        insertContentAt(payload: { at: number | { from: number; to: number }; content: string }): boolean;
        deleteRange(payload: { from: number; to: number }): boolean;
    };
    can(): { insertContentAt(payload: { at: number | { from: number; to: number }; content: string }): boolean };
    integration: { getState(): { doc: { resolve(pos: number): NestedPosLike } } };
}

/** Resolved document position members used to find the enclosing text block. */
interface NestedPosLike {
    depth: number;
    parent: { isTextblock: boolean; content: { size: number } };
    after(depth?: number): number;
    end(depth?: number): number;
}

/**
 * True for block-level markup, or several paragraphs, that cannot be merged into the current text block.
 *
 * @param {string} html - Response HTML.
 * @returns {boolean} True when the HTML holds block content.
 */
function isBlockContent(html: string): boolean {
    return /<(ul|ol|table|h[1-6]|pre|blockquote|hr|div)\b/i.test(html) || (html.match(/<p\b/gi) || []).length > 1;
}

/**
 * Returns the headless editor of an editor, or null before it is created.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @returns {Object} Headless editor or null.
 */
function headless(editor: RichTextEditorUI): HeadlessLike | null {
    return editor && editor.baseEditorCore && editor.baseEditorCore.editor ?
        editor.baseEditorCore.editor as unknown as HeadlessLike : null;
}

/**
 * Reads the selection of the editor. The headless editor keeps its selection when the focus moves
 * to the sidebar, so the selection the user made in the content is still reported.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @returns {EditorSelectionInfo} Selection, empty when the editor has none.
 * @hidden
 */
export function readSelection(editor: RichTextEditorUI): EditorSelectionInfo {
    const core: HeadlessLike | null = headless(editor);
    if (!core) {
        return { text: '', from: 0, to: 0 };
    }
    const range: { from: number; to: number; empty: boolean } = core.getSelection();
    return { text: range.empty ? '' : (core.getSelectionText() || ''), from: range.from, to: range.to };
}

/**
 * Reads the document: Markdown when the Markdown extension is loaded, otherwise plain text.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @returns {string} Document content.
 * @hidden
 */
export function readDocument(editor: RichTextEditorUI): string {
    const core: HeadlessLike | null = headless(editor);
    if (!core) {
        return '';
    }
    if (editor.getLoadedExtensionNames().indexOf('markdown') !== -1) {
        const markdown: string = core.getMarkdown();
        if (markdown) {
            return markdown;
        }
    }
    return core.getText();
}

/**
 * Inserts HTML at a position or over a range of the editor.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @param {string} html - HTML to insert.
 * @param {number | Object} at - Position, or `{ from, to }` to replace.
 * @returns {boolean} True when the content was inserted.
 * @hidden
 */
export function insertHtml(editor: RichTextEditorUI, html: string, at: number | { from: number; to: number }): boolean {
    const core: HeadlessLike | null = headless(editor);
    if (!core) {
        return false;
    }
    if (!isBlockContent(html)) {
        return core.commands.insertContentAt({ at: at, content: html });
    }
    const from: number = typeof at === 'number' ? at : at.from;
    const to: number = typeof at === 'number' ? at : at.to;
    const $from: NestedPosLike = core.integration.getState().doc.resolve(from);
    // Only a selection inside one text block nested in a list item, table cell or similar is handled here.
    if (!$from.parent.isTextblock || $from.depth < 2 || to > $from.end()) {
        return core.commands.insertContentAt({ at: at, content: html });
    }
    // The block cannot be placed inside the text block. Walk outward to the nearest ancestor whose
    // following position accepts the response (a list item rejects a list after its paragraph, so the
    // list that holds it is used). The command is dry-run, so nothing is changed when none accepts it.
    for (let depth: number = $from.depth; depth > 0; depth--) {
        const target: number = $from.after(depth);
        if (!core.can().insertContentAt({ at: target, content: html })) {
            continue;
        }
        // The deleted text is before the target, so the target moves back by its length.
        if (to > from && !core.commands.deleteRange({ from: from, to: to })) {
            return false;
        }
        return core.commands.insertContentAt({ at: target - (to - from), content: html });
    }
    return core.commands.insertContentAt({ at: at, content: html });
}

/**
 * Converts a Markdown response to HTML for the editor: the AI AssistView renderer without
 * citation chips, the wrapper element and the view classes.
 *
 * @param {string} markdown - Response text.
 * @returns {string} HTML.
 * @hidden
 */
export function markdownToHtml(markdown: string): string {
    const html: string = renderAgentMarkdown(markdown || '', { citations: false, t: (key: string): string => key });
    const holder: HTMLElement = document.createElement('div');
    holder.innerHTML = html;
    const root: Element = holder.firstElementChild;
    const styled: NodeListOf<Element> = root.querySelectorAll('[class]');
    for (let i: number = 0; i < styled.length; i++) {
        styled[i as number].removeAttribute('class');
    }
    return root.innerHTML.trim();
}

/**
 * Plain text of the prompt input segments; mentions are written as their label.
 *
 * @param {Segment[]} segments - Segments.
 * @returns {string} Text.
 * @hidden
 */
export function segmentsToText(segments: Segment[]): string {
    return (segments || []).map((s: Segment): string => s.type === 'text' ? (s.text || '') : '').join('').trim();
}

/**
 * Id of the skill mentioned in the prompt input segments, or an empty string.
 *
 * @param {Segment[]} segments - Segments.
 * @returns {string} Skill id.
 * @hidden
 */
export function skillOf(segments: Segment[]): string {
    const mention: Segment = (segments || []).filter((s: Segment): boolean => s.type === 'mention' && s.kind === 'skill')[0];
    return mention ? (mention.id || '') : '';
}

/**
 * Wraps a provider so that a request can carry the document. `take` returns the document to send
 * with the next request (and forgets it); the text is put before the last user turn of the history.
 * Every other member of the provider is forwarded unchanged.
 *
 * @param {Transport} inner - Provider.
 * @param {Function} take - Returns the document for the next request, or an empty string.
 * @returns {Transport} Wrapped provider.
 * @hidden
 */
export function wrapTransport(inner: Transport, take: () => string): Transport {
    const wrapper: { [key: string]: unknown } = {};
    const source: { [key: string]: unknown } = inner as unknown as { [key: string]: unknown };
    // eslint-disable-next-line guard-for-in
    for (const key in source) {
        const value: unknown = source[key as string];
        if (typeof value === 'function') {
            wrapper[key as string] = (value as Function).bind(inner);
        } else {
            Object.defineProperty(wrapper, key, { get: (): unknown => source[key as string], enumerable: true });
        }
    }
    wrapper.start = (request: RunRequest, handlers: Object): unknown => {
        const doc: string = take();
        const history: RunRequest['history'] = request.history;
        if (doc && history && history.length) {
            const copy: RunRequest['history'] = history.slice();
            for (let i: number = copy.length - 1; i >= 0; i--) {
                if (copy[i as number].role === 'user') {
                    copy[i as number] = Object.assign({}, copy[i as number], {
                        content: 'Document:\n"""\n' + doc + '\n"""\n\n' + copy[i as number].content
                    });
                    break;
                }
            }
            request = Object.assign({}, request, { history: copy });
        }
        return (inner.start as Function).call(inner, request, handlers);
    };
    return wrapper as unknown as Transport;
}
