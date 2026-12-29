/**
 * Identity-only DOM output for the `commentThread` mark.
 *
 * The mark carries only its `data-comment-thread` attribute.
 * No `class`, no `style`, no ARIA attribute. All visual state comes from
 * decorations. `htmlAttributes` from the host options are
 * intentionally not applied — the mark is not styled itself, so a resolved
 * thread can be hidden by removing its decoration.
 */

import type { MarkDOMDescriptor, DOMOutputDescriptor } from '../../../core/extensions/types';

/**
 * Reads `data-comment-thread` from a parsed DOM element.
 *
 * Whitespace and missing values normalise to `''`. The default value in
 * `commentThreadIdAttribute` is also `''`, so a parsed element without the
 * attribute matches an empty thread id; commands refuse to create such a
 * mark in the first place, but the parser must never throw on it.
 *
 * @param {HTMLElement} element - The parsed DOM element.
 * @returns {string | undefined} The thread id, or `undefined` to use the default.
 * @hidden
 */
export function readCommentThreadId(element: HTMLElement): string | undefined {
    const raw: string | null = element.getAttribute('data-comment-thread');
    if (raw === null) {
        return undefined;
    }
    const trimmed: string = raw.trim();
    return trimmed.length === 0 ? undefined : trimmed;
}

/**
 * DOM spec for the `commentThread` mark.
 *
 * Render: `<span data-comment-thread="…">{content}</span>`.
 * Parse: any `<span data-comment-thread="…">` (and `<a>` for legacy markup).
 *
 * @hidden
 */
export const commentThreadMarkDOM: MarkDOMDescriptor = {
    toDOM: (attrs: Record<string, unknown>, _inline: boolean): DOMOutputDescriptor => {
        const threadId: string = typeof attrs['threadId'] === 'string' ? attrs['threadId'] : '';
        if (threadId.length === 0) {
            return ['span', 0];
        }
        return ['span', { 'data-comment-thread': threadId }, 0];
    },
    parseDOM: [
        { tag: 'span[data-comment-thread]', getAttrs: (el: HTMLElement): Record<string, unknown> | false => {
            const threadId: string | undefined = readCommentThreadId(el);
            return threadId === undefined ? false : { threadId };
        } },
        { tag: 'a[data-comment-thread]', getAttrs: (el: HTMLElement): Record<string, unknown> | false => {
            const threadId: string | undefined = readCommentThreadId(el);
            return threadId === undefined ? false : { threadId };
        } }
    ] as unknown as readonly unknown[]
};
