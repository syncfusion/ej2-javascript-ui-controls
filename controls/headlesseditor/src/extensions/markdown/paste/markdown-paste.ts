/**
 * markdown-paste.ts — Markdown paste conversion for the Headless Editor.
 *
 * Detects Markdown in pasted clipboard content and converts it into a
 * ProseMirror slice before insertion, mirroring CKEditor's
 * "Paste from Markdown" feature:
 *
 * 1. Plain-text paste (source === 'text'): the text is tested against a
 *    Markdown heuristic; matching content is parsed with the same
 *    `MarkdownParser` used by `setMarkdown()` and returned as a slice.
 * 2. HTML paste (source === 'html'): clipboard HTML that actually wraps
 *    plain Markdown text (common with AI chat tools) is unwrapped and
 *    parsed as Markdown. Real HTML is left untouched.
 *
 * The feature is always on and does not modify the document model. It
 * reuses the Markdown import parser so the accepted Markdown feature set
 * (headings, emphasis, lists, task lists, tables, code blocks, links,
 * images, blockquotes, horizontal rules) is identical to `setMarkdown()`.
 *
 * This module is an internal implementation detail and is NOT exported
 * from the public package barrel (`src/index.ts`).
 */
import { PMNode, PMSchema, PMSlice, PMFragment } from '../../../pm/pm-guard';
import { createMarkdownParser } from '../parser/markdown-parser';
import type { MarkdownExtensionOptions } from '../markdown-extension';

/**
 * Strong Markdown signals that trigger conversion on plain-text paste.
 * Each pattern is checked against the pasted text (case-sensitive where
 * Markdown syntax requires it).
 *
 * Two signal strengths exist:
 * - Structural signals (headings, lists, fences, quotes, tables, rules)
 *   are unambiguous Markdown constructs: one is enough to convert.
 * - Inline signals (bold, italic) also occur in plain text (e.g. math),
 *   so they only count when combined with another signal.
 */
const STRUCTURAL_SIGNALS: RegExp[] = [
    /^#{1,6}\s+\S/m,                // ATX headings: "# Title"
    /^\s{0,3}([-*+])\s+\S/m,        // bullet lists: "- item"
    /^\s{0,3}\d+\.\s+\S/m,          // ordered lists: "1. item"
    /^\s{0,3}>\s+\S/m,              // blockquotes: "> quote"
    /^```/m,                        // fenced code blocks
    /^(-{3,}|\*{3,})\s*$/m,         // horizontal rules
    /^\s{0,3}\|.+\|\s*$/m,          // tables: "| a | b |"
    /^(\s{0,3}[-*+]\s+\[[ xX]\]\s+\S)/m // task lists: "- [x] item"
];

/**
 * Inline Markdown signals. Only meaningful in combination with a
 * structural signal or a second inline signal.
 */
const INLINE_SIGNALS: RegExp[] = [
    /\*\*[^*\n]+\*\*/,              // bold: **text**
    /(^|\s)__[^_\n]+__/,            // bold: __text__
    /(^|\s)\*[^*\n]+\*/,            // italic: *text*
    /(^|\s)`[^`\n]+`/               // inline code: `code`
];

/**
 * Tag used to test for "real" HTML after wrapper stripping. Any remaining
 * tag means the payload is genuine rich text and must NOT be treated as
 * Markdown.
 */
const REAL_HTML_TAG: RegExp = /<\/?[a-z][^>]*>/i;

/**
 * Tags that commonly wrap clipboard text without being part of the
 * content itself. The word boundary keeps `<br>`, `<img>`, `<blockquote>`
 * and `<iframe>` from matching the `b`, `i` and `p` names.
 */
const STRIP_TAGS: RegExp[] = [
    /<meta[^>]*>/gi,
    /<!--[\s\S]*?-->/g,
    /<\/?(html|head|body)[^>]*>/gi,
    /<\/?(span|pre|p|div|b|i)\b[^>]*>/gi
];

/**
 * Returns true when the supplied plain text looks like Markdown and
 * should be converted on paste.
 *
 * A single structural signal (heading, list, code fence, blockquote,
 * table, horizontal rule) is enough to convert. Inline-only signals
 * (bold/italic/inline code) need at least two occurrences, so ordinary
 * sentences containing one `**`-style fragment are left untouched.
 *
 * The minimum accepted length is 3 characters: fragments shorter than
 * that (e.g. a bare `# ` with no heading text) cannot carry a complete
 * Markdown construct, so they are never converted. Text of exactly 3+
 * characters matching a signal (e.g. `# A`) is converted.
 *
 * @param {string} text - Clipboard plain-text content.
 * @returns {boolean} True if the text matches enough Markdown signals.
 *
 * @hidden
 */
export function looksLikeMarkdown(text: string): boolean {
    if (!text || text.length < 3) {
        return false;
    }
    let inlineHits: number = 0;
    for (const structural of STRUCTURAL_SIGNALS) {
        if (structural.test(text)) {
            return true;
        }
    }
    for (const inline of INLINE_SIGNALS) {
        if (inline.test(text)) {
            inlineHits++;
            if (inlineHits >= 2) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Removes the clipboard skin (meta, comments, html/head/body and simple
 * wrapper tags) from a text/html payload.
 *
 * @param {string} html - Clipboard text/html content.
 * @returns {string} Remaining markup, trimmed.
 */
function stripClipboardSkin(html: string): string {
    let unwrapped: string = html;
    for (const pattern of STRIP_TAGS) {
        unwrapped = unwrapped.replace(pattern, '');
    }
    return unwrapped.trim();
}

/**
 * Tests whether a text/html payload carries real rich content (any element
 * left once the clipboard skin is removed).
 *
 * @param {string | null} html - Clipboard text/html content, if any.
 * @returns {boolean} True for rich HTML.
 *
 * @hidden
 */
export function carriesRichHtml(html: string | null): boolean {
    return !!html && REAL_HTML_TAG.test(stripClipboardSkin(html));
}

/**
 * Strips OS/Office clipboard skin from text/html payloads and returns the
 * underlying text when it is plain Markdown, or null when the payload is
 * real HTML content.
 *
 * @param {string} html - Clipboard text/html content (already sanitized).
 * @returns {string | null} Markdown text, or null when not markdown-wrapped.
 *
 * @hidden
 */
export function unwrapMarkdownHtml(html: string): string | null {
    if (!html) {
        return null;
    }
    const trimmed: string = stripClipboardSkin(html);
    if (!trimmed || REAL_HTML_TAG.test(trimmed)) {
        return null;
    }
    return looksLikeMarkdown(trimmed) ? trimmed : null;
}

/**
 * Options that control how pasted Markdown is converted. The same flags the
 * host sets on {@link MarkdownExtensionOptions}.
 *
 * @hidden
 */
export type MarkdownPasteOptions = Pick<MarkdownExtensionOptions, 'enablePasteConversion' | 'allowHtml'>;

/**
 * Converts a Markdown string into a ProseMirror slice using the same
 * parser as `setMarkdown()`. Returns null when parsing yields no content.
 *
 * @param {string} markdown - The Markdown source.
 * @param {PMSchema} schema - The editor's PM schema.
 * @param {MarkdownPasteOptions} [options] - Only `allowHtml` applies here.
 * @returns {PMSlice | null} The parsed slice, or null when empty/failed.
 *
 * @hidden
 */
export function markdownToSlice(markdown: string, schema: PMSchema, options?: MarkdownPasteOptions): PMSlice | null {
    if (!markdown) {
        return null;
    }
    try {
        const parser: ReturnType<typeof createMarkdownParser> = createMarkdownParser(schema, { allowHtml: options?.allowHtml });
        const doc: PMNode = parser.parse(markdown);
        if (!doc || doc.childCount === 0) {
            return null;
        }
        return new PMSlice(PMFragment.fromArray(doc.content.content), 0, 0);
    } catch {
        // Malformed input must never break the paste flow.
        return null;
    }
}

/**
 * Transforms a pasted slice: when the clipboard carried Markdown as plain
 * text (or Markdown wrapped in an HTML skin), the slice built by
 * ProseMirror's default parser is replaced with the Markdown-parsed one.
 * Called from the editor's `transformPasted`/`transformPastedHTML` hooks.
 *
 * @param {string | null} plainText - Clipboard plain text, if available.
 * @param {string | null} htmlContent - Clipboard HTML, if available.
 * @param {PMSchema} schema - The editor's PM schema.
 * @param {PMSlice} fallback - The slice PM produced from the default parse.
 * @param {MarkdownPasteOptions} [options] - `enablePasteConversion: false`
 *        returns the fallback slice unchanged; `allowHtml: false` skips raw
 *        HTML blocks inside the pasted Markdown.
 * @returns {PMSlice} The slice to insert (markdown-parsed or fallback).
 *
 * @hidden
 */
export function transformPastedMarkdown(
    plainText: string | null,
    htmlContent: string | null,
    schema: PMSchema,
    fallback: PMSlice,
    options?: MarkdownPasteOptions
): PMSlice {
    // The conversion is opt-out: when the host disabled it, the clipboard
    // content is inserted exactly as ProseMirror parsed it and the Markdown
    // markers stay literal text.
    if (options?.enablePasteConversion === false) {
        return fallback;
    }
    // Case 1: plain-text paste that looks like Markdown. Rich clipboard HTML always
    // wins: Word, Excel, Google Docs and web pages also put a text/plain flavour on
    // the clipboard (numbered lists become "1.\tItem", bullets "- Item"), and
    // converting that text would throw away the tables, formatting and images.
    if (plainText && !carriesRichHtml(htmlContent) && looksLikeMarkdown(plainText)) {
        const slice: PMSlice | null = markdownToSlice(plainText, schema, options);
        if (slice) {
            return slice;
        }
    }
    // Case 2: HTML payload that is actually plain Markdown in an HTML skin.
    if (htmlContent) {
        const md: string | null = unwrapMarkdownHtml(htmlContent);
        if (md) {
            const slice: PMSlice | null = markdownToSlice(md, schema, options);
            if (slice) {
                return slice;
            }
        }
    }
    return fallback;
}
