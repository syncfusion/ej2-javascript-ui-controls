/**
 * Mention helpers shared by the schema, the commands and the paste policy.
 *
 * PM-free except for the parse/serialize helpers that receive DOM elements.
 * Every mention entry point (command payload, JSON, HTML) is validated by
 * the same {@link normalizeMentionAttrs} so the limits are enforced
 * consistently.
 */

/** Schema node type name of the mention node. */
export const MENTION_NODE: string = 'mention';

/** Attribute holding the stable, application-defined identity. */
export const MENTION_ID_ATTR: string = 'data-mention-id';

/** Attribute holding the mention kind when it is not the default `user`. */
export const MENTION_KIND_ATTR: string = 'data-mention-kind';

/** Default mention kind. */
export const DEFAULT_MENTION_KIND: string = 'user';

/** Default trigger/prefix character rendered before the label. */
export const DEFAULT_MENTION_CHAR: string = '@';

/** Default maximum length for `id` and `label`. */
export const DEFAULT_MENTION_MAX_LENGTH: number = 256;

/**
 * MentionAttributes — the structured data persisted for one mention.
 *
 * Only identity and a snapshot of the display label are stored. Profile data
 * (email, avatar, role, …) never belongs in the document.
 */
export interface MentionAttributes {
    /** Stable application-defined identity (e.g. a user ID). */
    id: string;
    /** Display label captured at insertion time, without the trigger character. */
    label: string;
    /** Mention category. Defaults to `'user'`. Reserved for future kinds. */
    kind?: string;
}

/**
 * Validation limits applied to mention attributes.
 *
 */
export interface MentionLimits {
    /** Maximum `id` length. */
    maxIdLength: number;
    /** Maximum `label` length. */
    maxLabelLength: number;
    /** Optional application ID syntax policy. Return `false` to reject. */
    validateId?: (id: string) => boolean;
    /** Trigger character stripped from a parsed label. */
    char: string;
}

/**
 * Limits registered per schema by the mention extension's plugin, so commands
 * and parse rules can read the configured options without an editor lookup.
 * A WeakMap keeps no schema alive.
 */
const limitsBySchema: WeakMap<object, MentionLimits> = new WeakMap<object, MentionLimits>();

/**
 * Registers the limits configured for a schema.
 *
 * @param {object} schema - The ProseMirror schema of the editor.
 * @param {MentionLimits} limits - Limits from the extension options.
 * @returns {void}
 * @hidden
 */
export function registerMentionLimits(schema: object, limits: MentionLimits): void {
    limitsBySchema.set(schema, limits);
}

/**
 * Returns the limits registered for a schema, or the defaults.
 *
 * @param {object} schema - The ProseMirror schema of the editor.
 * @returns {MentionLimits} Limits to enforce.
 * @hidden
 */
export function getMentionLimits(schema: object): MentionLimits {
    return (schema && limitsBySchema.get(schema)) || defaultMentionLimits();
}

/**
 * Returns the limits used when no extension options are available.
 *
 * @returns {MentionLimits} Default limits.
 * @hidden
 */
export function defaultMentionLimits(): MentionLimits {
    return {
        maxIdLength: DEFAULT_MENTION_MAX_LENGTH,
        maxLabelLength: DEFAULT_MENTION_MAX_LENGTH,
        char: DEFAULT_MENTION_CHAR
    };
}

/**
 * Collapses whitespace runs and trims a label so it is plain single-line text.
 *
 * @param {string} value - Raw label.
 * @returns {string} Normalized label.
 * @hidden
 */
export function normalizeLabel(value: string): string {
    return value.replace(/\s+/g, ' ').trim();
}

/**
 * Validates and normalizes mention attributes.
 *
 * Rules:
 * - `id`: string, non-empty after trimming, at most `maxIdLength` characters,
 *   accepted by `validateId` when configured.
 * - `label`: string, plain text, non-empty after whitespace normalization,
 *   at most `maxLabelLength` characters.
 * - `kind`: optional non-empty string; defaults to `user`.
 *
 * @param {unknown} input - Candidate attributes (payload, JSON attrs or parsed DOM data).
 * @param {MentionLimits} limits - Limits to enforce.
 * @returns {MentionAttributes | null} Normalized attributes, or `null` when invalid.
 * @hidden
 */
export function normalizeMentionAttrs(input: unknown, limits: MentionLimits): MentionAttributes | null {
    if (!input || typeof input !== 'object') {
        return null;
    }
    const raw: { id?: unknown; label?: unknown; kind?: unknown } = input as { id?: unknown; label?: unknown; kind?: unknown };
    if (typeof raw.id !== 'string' || typeof raw.label !== 'string') {
        return null;
    }
    const id: string = raw.id.trim();
    const label: string = normalizeLabel(raw.label);
    if (!id || id.length > limits.maxIdLength) {
        return null;
    }
    if (!label || label.length > limits.maxLabelLength) {
        return null;
    }
    if (limits.validateId && limits.validateId(id) !== true) {
        return null;
    }
    let kind: string = DEFAULT_MENTION_KIND;
    if (raw.kind !== undefined && raw.kind !== null) {
        if (typeof raw.kind !== 'string' || !raw.kind.trim()) {
            return null;
        }
        kind = raw.kind.trim();
    }
    return { id, label, kind };
}

/**
 * Builds the visible text of a mention: the trigger character plus the label.
 *
 * @param {Record<string, unknown>} attrs - Mention node attributes.
 * @param {string} char - Trigger character.
 * @returns {string} Visible text, e.g. `@Manikandan`.
 * @hidden
 */
export function mentionText(attrs: Record<string, unknown>, char: string): string {
    const label: string = typeof attrs.label === 'string' ? attrs.label : '';
    return char + label;
}

/**
 * Reads mention attributes from a `span[data-mention-id]` element.
 *
 * The span's text content is the visible text; one leading trigger character
 * is stripped so the stored label never contains the prefix.
 *
 * @param {HTMLElement} element - Candidate element.
 * @param {MentionLimits} limits - Limits to enforce.
 * @returns {MentionAttributes | null} Attributes, or `null` when the element is not a valid mention.
 * @hidden
 */
export function readMentionElement(element: HTMLElement, limits: MentionLimits): MentionAttributes | null {
    if (!element || typeof element.getAttribute !== 'function') {
        return null;
    }
    const id: string | null = element.getAttribute(MENTION_ID_ATTR);
    if (id === null) {
        return null;
    }
    let text: string = normalizeLabel(element.textContent || '');
    if (limits.char && text.indexOf(limits.char) === 0) {
        text = normalizeLabel(text.slice(limits.char.length));
    }
    const kindAttr: string | null = element.getAttribute(MENTION_KIND_ATTR);
    return normalizeMentionAttrs(
        { id, label: text, kind: kindAttr === null ? undefined : kindAttr },
        limits
    );
}

/**
 * Builds the canonical persisted DOM output for a mention.
 *
 * `<span data-mention-id="user-123">@Manikandan</span>`; `data-mention-kind`
 * is only written when the kind is not `user`. No classes and no
 * `contenteditable` are part of the content contract.
 *
 * @param {Record<string, unknown>} attrs - Mention node attributes.
 * @param {string} char - Trigger character.
 * @returns {Array} DOM output descriptor.
 * @hidden
 */
export function mentionDOMOutput(attrs: Record<string, unknown>, char: string): readonly unknown[] {
    const domAttrs: Record<string, string> = {};
    domAttrs[MENTION_ID_ATTR as string] = String(attrs.id);
    if (typeof attrs.kind === 'string' && attrs.kind && attrs.kind !== DEFAULT_MENTION_KIND) {
        domAttrs[MENTION_KIND_ATTR as string] = attrs.kind;
    }
    return ['span', domAttrs, mentionText(attrs, char)];
}

/**
 * Replaces every `span[data-mention-id]` in an HTML string with its visible
 * text, so the content pastes as plain text instead of a structured mention.
 *
 * Uses an inert `<template>`; nothing in the HTML loads or runs.
 *
 * @param {string} html - Clipboard HTML.
 * @returns {string} HTML without mention spans.
 * @hidden
 */
export function stripMentionSpans(html: string): string {
    if (typeof document === 'undefined' || html.indexOf(MENTION_ID_ATTR) === -1) {
        return html;
    }
    const template: HTMLTemplateElement = document.createElement('template');
    template.innerHTML = html;
    const spans: NodeListOf<HTMLElement> = template.content.querySelectorAll('[' + MENTION_ID_ATTR + ']');
    for (let i: number = 0; i < spans.length; i++) {
        const span: HTMLElement = spans[i as number];
        const text: Text = document.createTextNode(span.textContent || '');
        if (span.parentNode) {
            span.parentNode.replaceChild(text, span);
        }
    }
    return template.innerHTML;
}
