/**
 * Clipboard payload of the editor (plan group 3): a small, versioned, JSON-only description of what was copied,
 * carried next to the plain-text and HTML flavours so a paste inside the editor keeps structure and a paste from
 * outside degrades to text.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * The payload travels in two places: a custom MIME type (synchronous clipboard events) and a `data-` attribute of the
 * HTML flavour (asynchronous clipboard API, and apps that drop custom types). Shape fragments are opaque library
 * values; the editor never looks inside them.
 */

/** Custom clipboard MIME type. @private */
export const CLIPBOARD_MIME: string = 'application/x-ej2-pptx-editor+json';

/** Version of the payload format; bump when the shape changes. @private */
export const CLIPBOARD_VERSION: number = 1;

/** Largest payload accepted on paste, in characters (protects phones from huge pastes). @private */
export const CLIPBOARD_MAX_CHARS: number = 24 * 1024 * 1024;

/**
 * What was copied.
 *
 * @private
 */
export interface ClipboardPayload {
    /** Format version. */
    readonly v: number;
    /** `text`: a range of text; `shapes`: one or more shape fragments. */
    readonly kind: 'text' | 'shapes';
    /** Plain text of the copy (always present, also for shapes: their text). */
    readonly text: string;
    /** Paragraph texts of a text copy. */
    readonly paragraphs?: ReadonlyArray<string>;
    /** Opaque library shape fragments of an object copy. */
    readonly fragments?: ReadonlyArray<string>;
    /** Id of the document the copy came from, so a paste can tell "same deck". */
    readonly source: string;
}

/**
 * Serializes a payload.
 *
 * @param {ClipboardPayload} payload - Payload
 * @returns {string} JSON text
 * @private
 */
export function encodePayload(payload: ClipboardPayload): string {
    return JSON.stringify(payload);
}

/**
 * Parses and validates a payload; anything that is not a version-1 payload of ours gives `undefined`.
 *
 * @param {string | undefined} raw - JSON text from the clipboard
 * @returns {ClipboardPayload | undefined} The payload
 * @private
 */
export function decodePayload(raw: string | undefined): ClipboardPayload | undefined {
    if (!raw || raw.length > CLIPBOARD_MAX_CHARS) {
        return undefined;
    }
    let value: { [key: string]: unknown };
    try {
        value = JSON.parse(raw) as { [key: string]: unknown };
    } catch (error) {
        return undefined;
    }
    if (!value || typeof value !== 'object' || value.v !== CLIPBOARD_VERSION || typeof value.text !== 'string' ||
        typeof value.source !== 'string' || (value.kind !== 'text' && value.kind !== 'shapes')) {
        return undefined;
    }
    const strings: (candidate: unknown) => string[] | undefined = (candidate: unknown): string[] | undefined => {
        if (!Array.isArray(candidate)) {
            return undefined;
        }
        const out: string[] = [];
        for (const item of candidate) {
            if (typeof item !== 'string') {
                return undefined;
            }
            out.push(item);
        }
        return out;
    };
    const paragraphs: string[] | undefined = strings(value.paragraphs);
    const fragments: string[] | undefined = strings(value.fragments);
    if (value.kind === 'shapes' && (!fragments || fragments.length === 0)) {
        return undefined;
    }
    return {
        v: CLIPBOARD_VERSION, kind: value.kind as 'text' | 'shapes', text: value.text, source: value.source,
        ...(paragraphs ? { paragraphs } : {}), ...(fragments ? { fragments } : {})
    };
}

/**
 * Escapes text for HTML.
 *
 * @param {string} text - Text
 * @returns {string} Escaped text
 * @private
 */
export function escapeHtml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Base64 of UTF-8 text (browser and jsdom safe).
 *
 * @param {string} text - Text
 * @returns {string} Base64
 */
function toBase64(text: string): string {
    const bytes: Uint8Array = new TextEncoder().encode(text);
    let binary: string = '';
    for (let i: number = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

/**
 * Text of base64 produced by {@link toBase64}.
 *
 * @param {string} encoded - Base64
 * @returns {string | undefined} Text, or undefined when it is not valid base64
 */
function fromBase64(encoded: string): string | undefined {
    try {
        const binary: string = atob(encoded);
        const bytes: Uint8Array = new Uint8Array(binary.length);
        for (let i: number = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return new TextDecoder().decode(bytes);
    } catch (error) {
        return undefined;
    }
}

/**
 * HTML flavour of a copy: the text as paragraphs, with the payload hidden in an attribute.
 *
 * @param {ClipboardPayload} payload - Payload
 * @returns {string} HTML fragment
 * @private
 */
export function payloadToHtml(payload: ClipboardPayload): string {
    const paragraphs: ReadonlyArray<string> = payload.paragraphs || payload.text.split(/\r\n|\r|\n/);
    const body: string = paragraphs.map((line: string): string => '<p>' + escapeHtml(line) + '</p>').join('');
    return '<div data-ej2-pptx-clip="' + toBase64(encodePayload(payload)) + '">' + body + '</div>';
}

/**
 * Finds a payload hidden in the HTML flavour of a clipboard.
 *
 * @param {string | undefined} html - HTML flavour
 * @returns {ClipboardPayload | undefined} The payload, when the HTML came from this editor
 * @private
 */
export function payloadFromHtml(html: string | undefined): ClipboardPayload | undefined {
    if (!html) {
        return undefined;
    }
    const match: RegExpExecArray | null = /data-ej2-pptx-clip="([A-Za-z0-9+/=]+)"/.exec(html);
    return match ? decodePayload(fromBase64(match[1])) : undefined;
}

/**
 * Plain text of an HTML fragment when no plain flavour exists.
 *
 * @param {string} html - HTML
 * @returns {string} Text with block ends as line breaks
 * @private
 */
export function htmlToPlainText(html: string): string {
    const cleaned: string = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n').replace(/<[^>]+>/g, '');
    return cleaned.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
        .replace(/\n+$/, '');
}

/**
 * What a paste carries, whichever flavours the clipboard had.
 *
 * @private
 */
export interface PastedContent {
    /** Our own payload, when the copy came from this editor. */
    readonly payload: ClipboardPayload | undefined;
    /** Plain text (from the plain flavour, or derived from HTML). */
    readonly text: string;
}

/**
 * Reads what a paste event or an asynchronous clipboard read delivered.
 *
 * @param {string | undefined} custom - Custom MIME flavour
 * @param {string | undefined} html - HTML flavour
 * @param {string | undefined} plain - Plain flavour
 * @returns {PastedContent} The content
 * @private
 */
export function readPasted(custom: string | undefined, html: string | undefined, plain: string | undefined): PastedContent {
    const payload: ClipboardPayload | undefined = decodePayload(custom) || payloadFromHtml(html);
    const text: string = plain !== undefined && plain.length > 0 ? plain : html ? htmlToPlainText(html) : '';
    return { payload, text: payload && text.length === 0 ? payload.text : text };
}

/**
 * Plain-text copy of a range given as per-paragraph slices.
 *
 * @param {ReadonlyArray<string>} paragraphs - Selected text of each paragraph, in order
 * @param {string} source - Id of the document the copy came from
 * @returns {ClipboardPayload} A text payload
 * @private
 */
export function textPayload(paragraphs: ReadonlyArray<string>, source: string): ClipboardPayload {
    return { v: CLIPBOARD_VERSION, kind: 'text', text: paragraphs.join('\n'), paragraphs, source };
}
