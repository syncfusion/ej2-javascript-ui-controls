/**
 * Code Block Extension
 *
 * Provides code block node for displaying code snippets.
 */

import { defineExtension } from '../../core/extensions/define-extension';
import { HeadlessEditor } from '../../headless-editor/index';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import type { Command } from '../../core/commands/types';
import {
    DOMOutputDescriptor,
    ExtensionDefinition,
    ExtensionDOMSpecs,
    ExtensionScope,
    InputRuleDefinition,
    NodeViewConstructor,
    NodeViewDescriptor
} from '../../core/extensions/types';
import { setCodeBlockCommand } from './commands/set-code-block';
import { toggleCodeBlockCommand } from './commands/toggle-code-block';
import { setCodeBlockLanguageCommand } from './commands/set-code-block-language';
import { indentCodeBlockCommand } from './commands/indent-code-block';
import { outdentCodeBlockCommand } from './commands/outdent-code-block';
import { clearCodeBlockCommand } from './commands/clear-code-block';
import { exitCodeCommand } from './commands/exit-code';
import { PMEditorState, PMResolvedPos, PMSelection } from '../../pm/pm-guard';
import { findCodeBlockDepth } from './helper';
import { createNodeRule } from '../inputrules/insert-input-rule';

/**
 * Configuration object for the code block extension.
 */
export interface CodeBlockOptions {
    /**
     * Prefix prepended to the language identifier when rendering the
     * `<code>` class attribute (e.g. `'language-'`).
     * Set to `null` to disable language class emission entirely.
     */
    languageClassPrefix?: string | null;

    /**
     * Default language applied when a code block has no language set.
     * Always defined; defaults to `'plaintext'`.
     */
    defaultLanguage?: string;

    /**
     * Whether Tab / Shift-Tab indent the current line. Default `false`.
     */
    enableTabIndentation?: boolean;

    /**
     * Number of spaces a single Tab keypress inserts / Shift-Tab removes.
     */
    tabSize?: number;

    /**
     * Whether triple-Enter exits the code block. Default `true`.
     */
    exitOnTripleEnter?: boolean;

    /**
     * Whether ArrowUp at the first line exits upward. Default `true`.
     */
    exitOnArrowUp?: boolean;

    /**
     * Whether ArrowDown at the last line exits downward. Default `true`.
     */
    exitOnArrowDown?: boolean;

    /**
     * HTML attributes merged onto the outer `<pre>` element.
     */
    htmlAttributes?: Readonly<Record<string, string>>;

    /**
     * Optional custom NodeView factory for rendering code block headers.
     * Receives PM attrs and returns a `Record<string, NodeViewConstructor>`
     * keyed by node type name (same signature as the `nodeViews` capability).
     */
    addNodeView?: () => Record<string, NodeViewConstructor>;
}

/**
 * Code block built-in extension.
 *
 * The `CodeBlockOptions` interface is fully exposed so consumers can
 * call `codeBlockExtension.configure({ ... })` with type safety.
 */
export const codeBlockExtension: ExtensionDefinition<CodeBlockOptions> = defineExtension({
    /**
     * Unique extension identifier.
     */
    name: 'codeBlock',

    /**
     * Returns the default options exposed by this extension. Every
     * option has a default; consumers only supply overrides.
     *
     * @returns {CodeBlockOptions} Default option values.
     */
    defineOptions(): CodeBlockOptions {
        return {
            languageClassPrefix: 'language-',
            defaultLanguage: 'plaintext',
            enableTabIndentation: false,
            tabSize: 4,
            exitOnTripleEnter: true,
            exitOnArrowUp: true,
            exitOnArrowDown: true,
            htmlAttributes: {}
        };
    },

    /**
     * Registers the `codeBlock` node type.
     *
     * The schema-level `defining: true` / `marks: ''` / `code: true`
     * flags are contributed by `src/pm/adapters/node-pm-metadata.ts`.
     *
     * @param {ExtensionScope<CodeBlockOptions>} this - Extension scope containing configuration options.
     * @returns {NodeDefinition[]} Array containing the codeBlock node definition.
     */
    nodes(this: ExtensionScope<CodeBlockOptions>): NodeDefinition[] {
        const options: CodeBlockOptions = this.options ?? {};
        const codeBlockNode: NodeDefinition = {
            name: 'codeBlock',
            group: 'block',
            content: NodeContent.text().zeroOrMore(),
            attrs: [
                {
                    name: 'language',
                    type: 'string',
                    default: options.defaultLanguage ?? 'plaintext'
                } as AttributeDefinition
            ]
        };
        return [codeBlockNode];
    },

    /**
     * Contributes the public commands for code block manipulation.
     *
     * @returns {Command[]} Array of code-block command descriptors.
     */
    commands(): Command[] {
        return [
            setCodeBlockCommand as unknown as Command,
            toggleCodeBlockCommand as unknown as Command,
            setCodeBlockLanguageCommand as unknown as Command,
            indentCodeBlockCommand as unknown as Command,
            outdentCodeBlockCommand as unknown as Command,
            clearCodeBlockCommand as unknown as Command,
            exitCodeCommand as unknown as Command
        ];
    },

    /**
     * Renders code blocks as `<pre><code>` and emits the language class
     * when a language is set and `languageClassPrefix` is non-null.
     *
     * Symmetry: this `toDOM` is also what PM's DOMParser uses as the
     * round-trip target. A pasted
     * `<pre><code class="language-js">…</code></pre>` resolves back to
     * a `codeBlock` node with `language="js"`.
     *
     * @param {ExtensionScope<CodeBlockOptions>} this Extension scope.
     * @returns {ExtensionDOMSpecs} DOM rendering specifications.
     */
    domSpecs(this: ExtensionScope<CodeBlockOptions>): ExtensionDOMSpecs {
        const options: CodeBlockOptions = this.options ?? {};
        const baseAttrs: Readonly<Record<string, string>> =
            options.htmlAttributes ?? {};
        const prefix: string | null =
            options.languageClassPrefix === undefined
                ? 'language-'
                : options.languageClassPrefix;
        const defaultLanguage: string = options.defaultLanguage ?? 'plaintext';

        return {
            nodes: {
                codeBlock: {
                    toDOM: (attrs: Record<string, unknown>): DOMOutputDescriptor => {
                        const rawLanguage: unknown = attrs['language'];
                        const language: string =
                            typeof rawLanguage === 'string' && rawLanguage.length > 0
                                ? rawLanguage
                                : defaultLanguage;
                        const codeAttrs: Record<string, string> = {};
                        if (prefix && language) {
                            codeAttrs['class'] = `${prefix}${language}`;
                        }
                        return ['pre', { ...baseAttrs }, ['code', codeAttrs, 0]];
                    },
                    parseDOM: [
                        {
                            tag: 'pre',
                            preserveWhitespace: 'full' as const,
                            getAttrs: (dom: HTMLElement): { language: string } => {
                                const codeEl: HTMLElement | null = dom.querySelector('code');
                                const className: string = codeEl ? codeEl.className : '';
                                const match: RegExpMatchArray | null = className.match(/(?:^|\s)language-([^\s]+)/);
                                return { language: match ? match[1] : '' };
                            }
                        }
                    ]
                }
            }
        };
    },

    /**
     * Contributes fenced-code input rules.
     *
     * Patterns capture the language identifier (group 1), which is
     * normalized to lowercase and forwarded to the new code block's
     * `language` attribute. The regex pattern matches
     * ` ```js `, ` ```c++ `, ` ```html+erb `, ` ```objective-c `, etc.
     *
     * @returns {Array} Array of fenced-code input rules.
     */
    inputRules(): readonly InputRuleDefinition[] {
        const languagePattern: RegExp = /^```([a-z0-9+\-#.]*)[\s\n]$/;
        const tildePattern: RegExp = /^~~~([a-z0-9+\-#.]*)[\s\n]$/;

        return [
            createNodeRule({
                id: 'codeblock:triple-backtick',
                pattern: languagePattern,
                target: 'codeBlock',
                attributeProvider: (match: RegExpMatchArray): Record<string, unknown> => {
                    const raw: string | undefined = match[1];
                    const normalized: string = (raw ?? '').toLowerCase();
                    return { language: normalized };
                }
            }),
            createNodeRule({
                id: 'codeblock:triple-tilde',
                pattern: tildePattern,
                target: 'codeBlock',
                attributeProvider: (match: RegExpMatchArray): Record<string, unknown> => {
                    const raw: string | undefined = match[1];
                    const normalized: string = (raw ?? '').toLowerCase();
                    return { language: normalized };
                }
            })
        ];
    },

    /**
     * Registers the code-block keyboard shortcuts.
     *
     * Behavior parity with `@tiptap/extension-code-block`:
     *   - `Mod-Alt-c`     → toggle
     *   - `Mod-a`         → context-aware select-all (see below)
     *   - `Tab`           → indent (gated by `enableTabIndentation`)
     *   - `Shift-Tab`     → outdent (gated by `enableTabIndentation`)
     *   - `Enter`         → exit on triple-enter (gated by `exitOnTripleEnter`)
     *   - `ArrowUp`       → exit at doc start (gated by `exitOnArrowUp`)
     *   - `ArrowDown`     → exit at last line / cursor to next node (gated by `exitOnArrowDown`)
     *   - `Backspace`     → clear/convert block when cursor is at start;
     *                       delete the sole remaining character via a transaction
     *   - `Delete`        → delete the sole remaining character via a transaction
     *
     * **Context-aware `Mod-a` (Ctrl/Cmd + A):**
     *   - Cursor inside a `codeBlock` → the FIRST press selects only the
     *     active code block's content (TextSelection over the block's inner
     *     range). Works for partial selections, empty and multi-line blocks.
     *   - Press again while the whole active code block is selected → the
     *     second press selects the entire editor content (`selectAll`).
     *   - Cursor outside a `codeBlock` → the handler returns `false` and the
     *     base keymap's existing editor-wide behavior is preserved unchanged.
     *
     * Mirrors `list-keymap.ts` exactly:
     *   - Arrow-function handlers dispatch through `this.editor.commands.*`.
     *   - The command's own `canExecute` gates the dispatch — no
     *     precheck via `editor.can()` (which adds routing indirection
     *     inside the keymap chain).
     *   - Each handler is a single command-method call (matching the
     *     `onTab` shape). All state checks (cursor position, content
     *     shape, sibling presence) live inside the command's own
     *     `canExecute`, so a handler reading like
     *     `() => this.editor.commands.<x>()` is the canonical form.
     *   - Returns `true` to consume the key, `false` to fall through
     *     to the base keymap (or the next extension in the chain).
     *
     * @param {ExtensionScope<CodeBlockOptions>} this Extension scope.
     * @returns {Object} Keyboard shortcut entries.
     */
    keyboardShortcuts(this: ExtensionScope<CodeBlockOptions>): Record<string, () => boolean> {
        const options: CodeBlockOptions = (this.options ?? {}) as CodeBlockOptions;
        const tabSize: number = options.tabSize ?? 4;
        const enableTabIndentation: boolean = options.enableTabIndentation ?? false;
        const exitOnTripleEnter: boolean = options.exitOnTripleEnter ?? true;
        const exitOnArrowUp: boolean = options.exitOnArrowUp ?? true;
        const exitOnArrowDown: boolean = options.exitOnArrowDown ?? true;

        const getCodeBlockPosition: () => PMResolvedPos | undefined = (): PMResolvedPos | undefined => {
            const editor: HeadlessEditor = this.editor;
            if (!editor) { return undefined; }
            const pmState: PMEditorState = editor.integration.getState();
            const $from: PMResolvedPos = pmState.selection.$from;
            return $from.parent.type.name === 'codeBlock' ? $from : undefined;
        };

        // ── Handlers ──────────────────────────────────────────────────────
        //
        // Each handler is a single command-method call. The command
        // does all the state checking in its `canExecute`, so the
        // handlers stay one-liners like `onTab` / `onShiftTab`.

        const onTab: () => boolean = (): boolean => {
            if (!enableTabIndentation) { return false; }
            return this.editor.commands.indentCodeBlock({ tabSize });
        };

        const onShiftTab: () => boolean = (): boolean => {
            if (!enableTabIndentation) { return false; }
            return this.editor.commands.outdentCodeBlock({ tabSize });
        };

        const onEnter: () => boolean = (): boolean => {
            if (!exitOnTripleEnter) { return false; }
            const $from: PMResolvedPos | undefined = getCodeBlockPosition();
            if (!$from || !$from.parent.textContent.endsWith('\n\n')) { return false; }
            return this.editor.commands.exitCode();
        };

        const onArrowUp: () => boolean = (): boolean => {
            if (!exitOnArrowUp) { return false; }
            const $from: PMResolvedPos | undefined = getCodeBlockPosition();
            if (!$from || $from.parentOffset !== 0 || $from.pos !== 1) { return false; }
            return this.editor.commands.exitCode();
        };

        const onArrowDown: () => boolean = (): boolean => {
            if (!exitOnArrowDown) { return false; }
            const $from: PMResolvedPos | undefined = getCodeBlockPosition();
            if (!$from || $from.parentOffset !== $from.parent.nodeSize - 2) { return false; }
            return this.editor.commands.exitCode();
        };

        // Deleting the only character of a code block must go through a PM
        // transaction. If it is left to the browser, Chrome empties the
        // contentEditable and prunes the now-empty <code> wrapper, mutating
        // DOM outside the NodeView's contentDOM. ProseMirror then marks the
        // whole NodeView NODE_DIRTY, skips NodeView.update() and rebuilds the
        // view (destroying the old one) even though the node is still in the doc.
        // ── Context-aware Mod-a (Ctrl/Cmd + A) ───────────────────────────
        //
        // First press with the cursor inside a code block selects only the
        // active code block's content. A second press (while the whole
        // block is already selected) selects the entire editor. Outside a
        // code block the handler returns `false` so the base keymap keeps
        // its existing editor-wide behavior.
        const onSelectAll: () => boolean = (): boolean => {
            const editor: HeadlessEditor = this.editor;
            if (!editor) { return false; }
            const pmState: PMEditorState = editor.integration.getState();
            const pmSelection: PMSelection = pmState.selection;

            const depth: number = findCodeBlockDepth(pmSelection.$from);
            if (depth === -1) { return false; }

            const $blockFrom: PMResolvedPos = pmSelection.$from;
            const blockFrom: number = $blockFrom.start(depth);
            const blockTo: number = $blockFrom.end(depth);

            // A collapsed cursor can only "cover" the block's content range
            // when the block is empty (degenerate [from, to] == [start, end]),
            // so `empty` selections never count as fully-selected. Inside an
            // empty code block both presses stay scoped to the block.
            const blockFullySelected: boolean = !pmSelection.empty &&
                pmSelection.from <= blockFrom && pmSelection.to >= blockTo;
            if (blockFullySelected) {
                return editor.commands.selectAll();
            }
            return editor.commands.setSelection({ from: blockFrom, to: blockTo });
        };

        const deleteOnlyCharacter: (backwards: boolean) => boolean = (backwards: boolean): boolean => {
            const $from: PMResolvedPos | undefined = getCodeBlockPosition();
            if (!$from || !this.editor.integration.getState().selection.empty) { return false; }
            const text: string = $from.parent.textContent;
            if (Array.from(text).length !== 1) { return false; }
            if ($from.parentOffset !== (backwards ? $from.parent.content.size : 0)) { return false; }
            return this.editor.commands.deleteRange({ from: $from.start(), to: $from.end() });
        };

        const onBackspace: () => boolean = (): boolean => {
            return this.editor.commands.clearCodeBlock() || deleteOnlyCharacter(true);
        };

        const onDelete: () => boolean = (): boolean => {
            return deleteOnlyCharacter(false);
        };

        return {
            'Mod-Alt-c': () => this.editor.commands.toggleCodeBlock(),
            'Mod-a': onSelectAll,
            'Tab': onTab,
            'Shift-Tab': onShiftTab,
            'Enter': onEnter,
            'ArrowUp': onArrowUp,
            'ArrowDown': onArrowDown,
            'Backspace': onBackspace,
            'Delete': onDelete
        };
    },

    /**
     * Optionally provides a custom NodeView for rendering code block headers.
     *
     * If `addNodeView` is configured, the extension calls it to obtain a
     * `Record<string, NodeViewConstructor>` (same shape as the `nodeViews`
     * capability contributor). The extension then wraps each consumer
     * NodeView with the standard `<pre><code>` structure so consumers can
     * focus on the header/template only.
     *
     * If `addNodeView` is not configured, this returns `{}` and the
     * extension's `domSpecs()` is used (basic `<pre><code>` rendering).
     *
     * @param {ExtensionScope<CodeBlockOptions>} this Extension scope.
     * @returns {Record<string, NodeViewConstructor>} Node-view constructors.
     */
    nodeViews(this: ExtensionScope<CodeBlockOptions>): Record<string, NodeViewConstructor> {
        const addNodeView: (() => Record<string, NodeViewConstructor>) | undefined = this.options?.addNodeView;

        // No custom rendering - fall back to domSpecs
        if (!addNodeView) {
            return {};
        }

        // ── Invoke addNodeView ONCE here (not inside the per-node constructor) ──
        // Calling it inside the NodeViewConstructor would re-run the consumer's
        // factory on every PM mount/remount, re-scheduling any deferred side-effects
        // (e.g. Syncfusion appendTo) and causing an infinite remount loop.
        const consumerConstructors: Record<string, NodeViewConstructor> =
            addNodeView.call(this as unknown as ExtensionScope<CodeBlockOptions>);
        const consumerCodeBlockCtor: NodeViewConstructor | undefined =
            consumerConstructors['codeBlock'];

        if (!consumerCodeBlockCtor) {
            return {};
        }

        const options: CodeBlockOptions = this.options ?? {};
        const prefix: string | null =
            options.languageClassPrefix === undefined
                ? 'language-'
                : options.languageClassPrefix;
        const defaultLanguage: string = options.defaultLanguage ?? 'plaintext';

        // Container constructor returned by addNodeView
        const nodeViewConstructor: NodeViewConstructor = (
            attrs: Record<string, unknown>,
            _view: unknown,
            _getPos: () => number | undefined
        ): NodeViewDescriptor => {
            // Extract language from attrs
            const rawLanguage: unknown = attrs['language'];
            const language: string =
                typeof rawLanguage === 'string' && rawLanguage.length > 0
                    ? rawLanguage
                    : defaultLanguage;

            // ── Outer wrapper (extension-owned) ──
            const outer: HTMLDivElement = document.createElement('div');
            outer.classList.add('e-code-block');

            // ── ContentDOM where PM will render code text (extension-owned) ──
            const code: HTMLElement = document.createElement('code');
            if (prefix && language) {
                code.setAttribute('class', `${prefix}${language}`);
            }
            const pre: HTMLElement = document.createElement('pre');
            pre.appendChild(code);

            // ── Get the user's header DOM via the cached per-node constructor ──
            const contribution: NodeViewDescriptor = consumerCodeBlockCtor(attrs, _view, _getPos);
            const wrapped: HTMLElement = contribution['dom'];

            // Header subtree is non-editable UI chrome — mark it so the consumer's
            // widgets (Syncfusion Button, DropDownList, etc.) can mutate freely
            // without ProseMirror interpreting mutations as content changes.
            wrapped.setAttribute('contenteditable', 'false');

            // Append user template first (header), then extension's <pre><code>
            outer.appendChild(wrapped);
            outer.appendChild(pre);

            // Keep command-based header actions scoped to this code block.
            // Header controls are outside the editable content, so focus the
            // block before a language control emits its change command.
            wrapped.addEventListener('mousedown', (): void => {
                const pos: number | undefined = _getPos();
                const editor: HeadlessEditor = this.editor;
                if (pos !== undefined && editor) {
                    editor.commands.setSelection({ from: pos + 1, to: pos + 1 });
                }
            });

            // ── ignoreMutation bridge ──
            // For any DOM mutation whose target lives inside the *header* subtree
            // (NOT inside the content hole), tell ProseMirror to skip it
            // completely. This is the proper way to host third-party widgets
            // (Syncfusion, Bootstrap, etc.) that wrap/replace DOM nodes on init:
            //   - Syncfusion `Button.appendTo(host)` swaps `host` for a wrapper.
            //   - Without `ignoreMutation`, PM sees the structural change and
            //     tries to remount the NodeView → re-runs the consumer factory →
            //     schedules another widget init → infinite loop.
            // Returning `true` here silences PM, the constructor runs once, and
            // the widget initialization completes cleanly.
            const ignoreMutation: (mutation: unknown) => boolean = (mutation: unknown): boolean => {
                const m: any = mutation;
                const target: Node | null = m && typeof m === 'object' && 'target' in m
                    ? (m as { target: Node }).target
                    : null;
                if (!target) {
                    return false;
                }
                // Mutations inside the header subtree are widget noise — ignore them.
                if (wrapped.contains(target)) {
                    return true;
                }
                // Mutations inside the content hole (`<code>`) are real content
                // changes — let PM process them normally.
                return false;
            };

            return {
                dom: outer,
                contentDOM: code,
                update: (newAttrs: Record<string, unknown>) => {
                    const newLanguage: string = typeof newAttrs['language'] === 'string'
                        ? newAttrs['language']
                        : defaultLanguage;
                    const newClass: string = prefix ? `${prefix}${newLanguage}` : '';
                    if (newClass) {
                        code.setAttribute('class', newClass);
                    } else {
                        code.removeAttribute('class');
                    }
                    return true;
                },
                ignoreMutation: ignoreMutation,
                destroy: (): void => {
                    if (contribution && contribution.destroy) {
                        contribution.destroy();
                    }
                }
            };
        };

        return {
            codeBlock: nodeViewConstructor
        };
    }

});

export default codeBlockExtension;
