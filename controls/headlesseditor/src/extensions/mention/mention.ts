/**
 * Mention Extension
 *
 * Adds a typed inline atomic `mention` node `{ id, label, kind }` and the
 * `insertMention` command.
 *
 * Scope (Headless Editor owns):
 * - the document representation, schema validation and limits,
 * - the single-transaction insertion command with stale-range protection,
 * - cursor, selection and deletion semantics of an atomic inline node,
 * - HTML/JSON serialization, plain-text output and clipboard round-tripping,
 * - the paste policy (external mention spans paste as plain text by default).
 *
 * Out of scope by design: trigger detection, query extraction, the suggestion
 * popup, user lookup and authorization. Those belong to the UI layer (the Rich
 * Text Editor's Mention control) and to the application. This extension has no
 * dependency on any user directory, workspace model, backend API, collaboration
 * provider or Yjs Awareness.
 *
 * Canonical HTML: `<span data-mention-id="user-123">@Manikandan</span>`.
 * The stored `label` never contains the trigger character.
 *
 * A mention is a display claim, not authorization proof: HTML and JSON can be
 * modified. Applications must validate the ID, permissions and notification
 * eligibility on their backend.
 */
import { defineExtension } from '../../core/extensions/define-extension';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { Command } from '../../core/commands/types';
import type {
    DOMOutputDescriptor, ExtensionDefinition, ExtensionDOMSpecs, ExtensionScope, NodeViewConstructor, NodeViewDescriptor
} from '../../core/extensions/types';
import type { HeadlessEditor } from '../../headless-editor/headless-editor';
import { PMPlugin } from '../../pm/pm-guard';
import { insertMentionCommand } from './commands/insert-mention';
import { createMentionPlugin, createMentionUndoGroupPlugin, MentionPastePolicy } from './plugins/mention-plugin';
import {
    DEFAULT_MENTION_CHAR, DEFAULT_MENTION_KIND, DEFAULT_MENTION_MAX_LENGTH, MENTION_ID_ATTR, MENTION_NODE,
    MentionLimits, mentionDOMOutput, mentionText, readMentionElement
} from './mention-utils';

/**
 * MentionOptions — configuration for `mentionExtension.configure()`.
 */
export interface MentionOptions {
    /**
     * Character rendered before the label and used in plain-text output.
     * The stored label never contains it.
     *
     * @default '@'
     */
    char?: string;
    /**
     * Maximum length of the `id` attribute.
     *
     * @default 256
     */
    maxIdLength?: number;
    /**
     * Maximum length of the `label` attribute.
     *
     * @default 256
     */
    maxLabelLength?: number;
    /**
     * Optional application ID syntax policy (format/length only). Authorization
     * and directory existence are never checked here.
     */
    validateId?: (id: string) => boolean;
    /**
     * How mention spans in pasted HTML are treated.
     * `'text'` (default): external spans paste as plain text; copies from an
     * editor with the same schema keep their structure.
     * `'trusted'`: spans are kept only when the `isTrustedSource` callback approves the HTML.
     * The schema hash is a compatibility hint, not proof of origin.
     *
     * @default 'text'
     */
    pastePolicy?: MentionPastePolicy;
    /** Decides whether clipboard HTML comes from a trusted source. Used with `pastePolicy: 'trusted'`. */
    isTrustedSource?: (html: string) => boolean;
    /**
     * Mark names that may wrap a mention. Every other mark (bold, italic, link,
     * inline code, …) is removed from mention nodes.
     *
     * @default ['trackedInsertion', 'trackedDeletion', 'commentThread']
     */
    allowedMarks?: string[];
    /**
     * Accessible name of a rendered mention. Receives the label and returns the
     * text announced by screen readers. Localize it here.
     *
     * @default (label) => 'Mention: ' + label
     */
    ariaLabel?: (label: string, kind: string) => string;
}

/** Fully resolved options. */
interface ResolvedMentionOptions {
    char: string;
    limits: MentionLimits;
    pastePolicy: MentionPastePolicy;
    isTrustedSource?: (html: string) => boolean;
    allowedMarks: readonly string[];
    ariaLabel: (label: string, kind: string) => string;
}

/**
 * Resolves the extension options with their defaults.
 *
 * @param {MentionOptions} options - Configured options.
 * @returns {ResolvedMentionOptions} Resolved options.
 */
function resolveOptions(options: Readonly<MentionOptions> | undefined): ResolvedMentionOptions {
    const opts: Readonly<MentionOptions> = options || {};
    const char: string = typeof opts.char === 'string' ? opts.char : DEFAULT_MENTION_CHAR;
    return {
        char,
        limits: {
            char,
            maxIdLength: typeof opts.maxIdLength === 'number' && opts.maxIdLength > 0 ? opts.maxIdLength : DEFAULT_MENTION_MAX_LENGTH,
            maxLabelLength: typeof opts.maxLabelLength === 'number' && opts.maxLabelLength > 0
                ? opts.maxLabelLength : DEFAULT_MENTION_MAX_LENGTH,
            validateId: opts.validateId
        },
        pastePolicy: opts.pastePolicy === 'trusted' ? 'trusted' : 'text',
        isTrustedSource: opts.isTrustedSource,
        allowedMarks: Array.isArray(opts.allowedMarks) ? opts.allowedMarks.slice() : ['trackedInsertion', 'trackedDeletion', 'commentThread'],
        ariaLabel: typeof opts.ariaLabel === 'function'
            ? opts.ariaLabel
            : (label: string): string => 'Mention: ' + label
    };
}

/**
 * Mention extension definition.
 *
 * @example
 * ```typescript
 * const editor = HeadlessEditor.create({ extensions: [basicExtensions, mentionExtension] });
 * editor.commands.insertMention({ id: 'user-123', label: 'Manikandan', range: { from: 7, to: 12 }, expectedText: '@mani' });
 * ```
 */
export const mentionExtension: ExtensionDefinition<MentionOptions> = defineExtension<MentionOptions>({
    name: 'mention',

    defineOptions(): MentionOptions {
        return {
            char: DEFAULT_MENTION_CHAR,
            maxIdLength: DEFAULT_MENTION_MAX_LENGTH,
            maxLabelLength: DEFAULT_MENTION_MAX_LENGTH,
            pastePolicy: 'text',
            allowedMarks: ['trackedInsertion', 'trackedDeletion', 'commentThread']
        };
    },

    nodes(this: ExtensionScope<MentionOptions>): NodeDefinition[] {
        const char: string = resolveOptions(this.options).char;
        return [
            {
                name: MENTION_NODE,
                group: 'inline',
                // Inline with no content rule: a leaf. (`inline` and `leaf` are
                // mutually exclusive flags in NodeDefinition.)
                inline: true,
                atom: true,
                selectable: true,
                attrs: [
                    { name: 'id', type: 'string', required: true },
                    { name: 'label', type: 'string', required: true },
                    { name: 'kind', type: 'string', default: DEFAULT_MENTION_KIND, omitWhenDefault: true }
                ],
                leafText: (attrs: Record<string, unknown>): string => mentionText(attrs, char)
            }
        ];
    },

    commands(): Command[] {
        return [insertMentionCommand as unknown as Command];
    },

    domSpecs(this: ExtensionScope<MentionOptions>): ExtensionDOMSpecs {
        const resolved: ResolvedMentionOptions = resolveOptions(this.options);
        return {
            nodes: {
                mention: {
                    toDOM: (attrs: Record<string, unknown>): DOMOutputDescriptor => mentionDOMOutput(attrs, resolved.char),
                    parseDOM: [
                        {
                            tag: 'span[' + MENTION_ID_ATTR + ']',
                            // Above generic inline-style span rules, so a valid mention is a node.
                            priority: 60,
                            getAttrs: (dom: HTMLElement): Record<string, unknown> | false => {
                                const attrs: { id: string; label: string; kind?: string } | null = readMentionElement(dom, resolved.limits);
                                // Invalid spans fall through to the ordinary inline rules (plain text).
                                return attrs ? { id: attrs.id, label: attrs.label, kind: attrs.kind } : false;
                            }
                        }
                    ]
                }
            }
        };
    },

    nodeViews(this: ExtensionScope<MentionOptions>): Record<string, NodeViewConstructor> {
        const resolved: ResolvedMentionOptions = resolveOptions(this.options);
        const render: (dom: HTMLElement, attrs: Record<string, unknown>) => void =
        (dom: HTMLElement, attrs: Record<string, unknown>): void => {
            const label: string = typeof attrs.label === 'string' ? attrs.label : '';
            const kind: string = typeof attrs.kind === 'string' && attrs.kind ? attrs.kind : DEFAULT_MENTION_KIND;
            dom.setAttribute(MENTION_ID_ATTR, String(attrs.id));
            if (kind !== DEFAULT_MENTION_KIND) {
                dom.setAttribute('data-mention-kind', kind);
            } else {
                dom.removeAttribute('data-mention-kind');
            }
            // Visible text is hidden from assistive technology and replaced by
            // an announcement such as "Mention: Manikandan". The off-screen
            // span uses inline styles, so no stylesheet is required.
            dom.textContent = '';
            const visible: HTMLElement = document.createElement('span');
            visible.setAttribute('aria-hidden', 'true');
            visible.textContent = mentionText(attrs, resolved.char);
            const announced: HTMLElement = document.createElement('span');
            announced.className = 'e-mention-sr';
            announced.style.cssText = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;'
                + 'clip:rect(0,0,0,0);white-space:nowrap;border:0;';
            announced.textContent = resolved.ariaLabel(label, kind);
            dom.appendChild(visible);
            dom.appendChild(announced);
        };
        return {
            mention: (attrs: Record<string, unknown>): NodeViewDescriptor => {
                // Mounted-DOM only: the class and contenteditable are UI hooks (the class is
                // not `e-mention`, which the Syncfusion Mention control puts on its target),
                // not part of the persisted HTML contract (getHtml uses toDOM).
                const dom: HTMLElement = document.createElement('span');
                dom.className = 'e-mention-node';
                dom.setAttribute('contenteditable', 'false');
                render(dom, attrs);
                return {
                    dom,
                    update: (next: Record<string, unknown>): boolean => {
                        // ProseMirror may offer this view any node that replaces it in place.
                        if (typeof next.id !== 'string' || typeof next.label !== 'string') {
                            return false;
                        }
                        render(dom, next);
                        return true;
                    },
                    selectNode: (): void => {
                        dom.classList.add('e-mention-node-selected');
                    },
                    deselectNode: (): void => {
                        dom.classList.remove('e-mention-node-selected');
                    },
                    ignoreMutation: (): boolean => true
                };
            }
        };
    },

    plugins(this: ExtensionScope<MentionOptions>): readonly unknown[] {
        const resolved: ResolvedMentionOptions = resolveOptions(this.options);
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const scope: ExtensionScope<MentionOptions> = this;
        const plugin: PMPlugin = createMentionPlugin({
            limits: resolved.limits,
            pastePolicy: resolved.pastePolicy,
            isTrustedSource: resolved.isTrustedSource,
            allowedMarks: resolved.allowedMarks,
            schemaHash: (): string | null => {
                const editor: HeadlessEditor | undefined = scope.editor;
                return editor && typeof editor.getSchemaHash === 'function' ? editor.getSchemaHash() : null;
            }
        });
        return [plugin, createMentionUndoGroupPlugin()];
    },

    keyboardShortcuts(this: ExtensionScope<MentionOptions>): Record<string, () => boolean> {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const scope: ExtensionScope<MentionOptions> = this;
        // Backspace/Delete next to a mention remove the whole node in one step
        // through the public deleteRange command, so Track Changes (which
        // overrides deleteRange) records it as one atomic deletion.
        const removeAdjacent: (backward: boolean) => boolean = (backward: boolean): boolean => {
            const editor: HeadlessEditor | undefined = scope.editor;
            if (!editor) {
                return false;
            }
            const state: { selection: { empty: boolean; $from: { nodeBefore: { type: { name: string }; nodeSize: number } | null;
                nodeAfter: { type: { name: string }; nodeSize: number } | null }; from: number } } =
                editor.integration.getState() as unknown as { selection: { empty: boolean;
                    $from: { nodeBefore: { type: { name: string }; nodeSize: number } | null;
                        nodeAfter: { type: { name: string }; nodeSize: number } | null }; from: number } };
            const selection: typeof state.selection = state.selection;
            if (!selection.empty) {
                return false;
            }
            const node: { type: { name: string }; nodeSize: number } | null = backward ? selection.$from.nodeBefore :
                selection.$from.nodeAfter;
            if (!node || node.type.name !== MENTION_NODE) {
                return false;
            }
            const from: number = backward ? selection.from - node.nodeSize : selection.from;
            const to: number = backward ? selection.from : selection.from + node.nodeSize;
            return editor.execute('deleteRange', { from, to, caret: backward ? 'before' : 'after' });
        };
        return {
            Backspace: (): boolean => removeAdjacent(true),
            Delete: (): boolean => removeAdjacent(false)
        };
    }
});

export default mentionExtension;
