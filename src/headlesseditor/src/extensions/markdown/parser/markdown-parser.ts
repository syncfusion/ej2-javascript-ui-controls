/**
 * markdown-parser.ts — Markdown → ProseMirror document parser.
 *
 * Constructs a `MarkdownParser` (from `prosemirror-markdown`) bound to the
 * Headless Editor's active PM schema and the token map in `tokens.ts`.
 *
 * The tokenizer uses markdown's `default` preset (CommonMark plus the
 * GFM-style extensions: tables, strikethrough). Token rules whose target
 * node/mark is not present in the loaded schema are skipped by
 * `MarkdownParser`, so the same token map works for every editor
 * configuration regardless of which extensions are registered.
 *
 * Because the Headless schema's table cells contain `block+` content while
 * markdown emits cell text as a bare `inline` token, a small core rule
 * wraps cell inline tokens in paragraph tokens so they parse into the
 * schema's `paragraph` node.
 *
 * This module is an internal implementation detail and is NOT exported
 * from the public package barrel (`src/index.ts`).
 */
// markdown ships CommonJS; with `esModuleInterop` the default import
// resolves to the constructor across every bundle target (the ESM emit
// keeps a real `import` statement, the AMD emit wraps via TS interop).
import { MarkdownItAdapter, FlatToken } from '@syncfusion/ej2-markdown-converter';
import { MarkdownParser, ParseSpec } from '../../../pm/markdown/from_markdown';
import { PMDOMParser, PMNode, PMSchema } from '../../../pm/pm-guard';
import { sanitizeClipboardHTML } from '../../../pm/adapters/clipboard/sanitizer';
import { normalizeBlockContainerDom } from '../../../pm/adapters/clipboard/html-normalizer';
import { markdownTokens } from './tokens';
import type { MarkdownExtensionOptions } from '../markdown-extension';

/**
 * Options accepted by {@link createMarkdownParser}.
 *
 * @hidden
 */
export interface MarkdownParserOptions extends Pick<MarkdownExtensionOptions, 'allowHtml'> {
    /**
     * Invoked when an HTML block (the export fallback for custom nodes)
     * matches no schema `parseDOM` rule and its content would otherwise
     * be dropped. Hosts with a diagnostics surface (e.g. `setMarkdown`)
     * use this to report the drop instead of failing silently.
     */
    readonly onHtmlFallbackDrop?: (html: string) => void;
}

/**
 * GFM checkbox prefix pattern (`- [x] item` / `- [ ] item`) matched
 * against the inline content of a list item paragraph.
 */
const CHECKBOX_PREFIX: RegExp = /^(\[x\]|\[ \])(\s|$)/;

/**
 * Rewrites GFM checkbox list items into `task_list`/`task_item` tokens so
 * they parse into the schema's `taskList`/`taskItem` nodes.
 *
 * markdown's default preset has no task-list support: `- [x] item` is
 * tokenized as a plain `bullet_list` whose item text starts with `[x] `.
 * A bullet list is converted only when **every** top-level item carries a
 * checkbox prefix, because the schema requires `taskList` children to be
 * `taskItem` nodes exclusively. The `[x]`/`[ ]` prefix is stripped from the
 * item text and carried as the `checked` attribute on the `task_item` token.
 *
 * @param {MarkdownIt} tokenizer - The tokenizer to extend with the rule.
 * @returns {void}
 */
function addTaskListRule(tokenizer: MarkdownItAdapter): void {
    tokenizer.core.ruler.push('task_list_items', (state: { tokens: FlatToken[] }): void => {
        const toks: FlatToken[] = state.tokens;
        for (let i: number = 0; i < toks.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const open: FlatToken = toks[i];
            if (open.type !== 'bullet_list_open') {
                continue;
            }
            // Collect the direct child items of this list.
            const items: number[] = [];
            let depth: number = 0;
            for (let j: number = i + 1; j < toks.length; j++) {
                // eslint-disable-next-line security/detect-object-injection
                const tok: FlatToken = toks[j];
                if (tok.type === 'bullet_list_open' || tok.type === 'ordered_list_open') {
                    depth++;
                } else if (tok.type === 'bullet_list_close' || tok.type === 'ordered_list_close') {
                    depth--;
                    if (depth < 0) {
                        break;
                    }
                } else if (tok.type === 'list_item_open' && depth === 0) {
                    items.push(j);
                }
            }
            // A list qualifies only when all of its items are checkbox items.
            const checkedFlags: boolean[] = [];
            let allCheckbox: boolean = items.length > 0;
            for (const idx of items) {
                // The item is followed by paragraph_open then the inline token.
                const inline: FlatToken | undefined = toks[idx + 2];
                const first: { readonly content?: string } | undefined =
                    inline && inline.type === 'inline' && inline.children ? inline.children[0] : undefined;
                const match: RegExpMatchArray | null = first && first.content ? first.content.match(CHECKBOX_PREFIX) : null;
                if (!match) {
                    allCheckbox = false;
                    break;
                }
                checkedFlags.push(match[1] === '[x]');
            }
            if (!allCheckbox) {
                continue;
            }
            // Convert the list and its items.
            open.type = 'task_list_open';
            for (let k: number = 0; k < items.length; k++) {
                /* eslint-disable security/detect-object-injection -- token
                 * stream indices are internal, not user-controlled keys. */
                const idx: number = items[k];
                // The item is followed by paragraph_open then the inline token.
                const inline: FlatToken | undefined = toks[idx + 2];
                const firstChild: FlatToken | undefined =
                    inline && inline.children ? inline.children[0] : undefined;
                if (firstChild && typeof firstChild.content === 'string') {
                    firstChild.content = firstChild.content.replace(CHECKBOX_PREFIX, '');
                }
                const item: FlatToken = toks[idx];
                const checked: boolean = checkedFlags[k] === true;
                item.type = 'task_item_open';
                if (checked) {
                    item.attrSet('checked', 'true');
                }
                // list_item_close follows the item's paragraph_close.
                const close: FlatToken | undefined = toks[idx + 4];
                if (close && close.type === 'list_item_close') {
                    close.type = 'task_item_close';
                }
                /* eslint-enable security/detect-object-injection */
            }
        }
    });
}

/**
 * Wraps the bare `inline` tokens emitted inside table cells into
 * `paragraph_open`/`inline`/`paragraph_close` triples so they parse into
 * the Headless schema's `paragraph` node (cells contain `block+` content).
 *
 * @param {MarkdownIt} tokenizer - The tokenizer to extend with the rule.
 * @returns {void}
 */
function addTableCellParagraphRule(tokenizer: MarkdownItAdapter): void {
    tokenizer.core.ruler.push('table_cell_paragraph', (state: { tokens: FlatToken[] }): void => {
        const toks: FlatToken[] = state.tokens;
        for (let i: number = 0; i < toks.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const t: FlatToken = toks[i];
            if (t.type !== 'td_open' && t.type !== 'th_open') {
                continue;
            }
            const inlineTok: FlatToken | undefined = toks[i + 1];
            if (!inlineTok || inlineTok.type !== 'inline') {
                continue;
            }
            // markdown 12 does not expose the Token constructor on the
            // default export; clone the shape from the adjacent inline token.
            const open: FlatToken = new FlatToken('paragraph_open', 1);
            const close: FlatToken = new FlatToken('paragraph_close', -1);
            open.tag = 'p';
            close.tag = 'p';
            open.level = inlineTok.level;
            close.level = inlineTok.level;
            toks.splice(i + 1, 1, open, inlineTok, close);
            i += 2;
        }
    });
}

/**
 * Creates a `MarkdownParser` bound to the supplied PM schema.
 *
 * The parser uses the standard Headless Editor token map
 * (`markdownTokens`) and applies any `extraTokens` overrides on top.
 * Tokens that target node/mark names absent from the schema are
 * ignored by the parser, so the map is safe for partial schemas.
 *
 * @param {PMSchema} schema - The compiled PM schema to parse into.
 * @param {MarkdownParserOptions} [options] - Optional token overrides.
 * @returns {MarkdownParser} A configured MarkdownParser instance.
 * @hidden
 */
export function createMarkdownParser(schema: PMSchema, options?: MarkdownParserOptions): MarkdownParser {
    // A plain mutable copy via forEach (not object spread) so the ES5
    // downlevel emit does not introduce an uncoverable `__assign` helper.
    const tokens: Record<string, ParseSpec> = {};
    Object.keys(markdownTokens).forEach((key: string): void => {
        // eslint-disable-next-line security/detect-object-injection
        tokens[key] = markdownTokens[key];
    });
    // `MarkdownParser` resolves `spec.block`/`spec.node`/`spec.mark` against
    // the schema eagerly and throws for unknown names — prune token rules
    // whose target node/mark is not registered in this editor configuration
    // so the same token map works for partial schemas.
    const filtered: Record<string, ParseSpec> = {};
    for (const key of Object.keys(tokens)) {
        // eslint-disable-next-line security/detect-object-injection
        const spec: ParseSpec = tokens[key];
        const specAny: { block?: string; node?: string; mark?: string } = spec as {
            block?: string; node?: string; mark?: string;
        };
        const target: string | undefined = specAny.block || specAny.node || specAny.mark;
        let hasNode: boolean = false;
        let hasMark: boolean = false;
        if (target) {
            // Token names and schema type names are internal maps, not user input.
            // eslint-disable-next-line security/detect-object-injection
            hasNode = Boolean(schema.nodes[target]);
            // eslint-disable-next-line security/detect-object-injection
            hasMark = Boolean(schema.marks[target]);
        }
        if (!target ||
            (specAny.block && hasNode) ||
            (specAny.node && hasNode) ||
            (specAny.mark && hasMark)) {
            // eslint-disable-next-line security/detect-object-injection
            filtered[key] = spec;
        }
    }
    // HTML blocks are the export fallback for custom nodes. A placeholder
    // rule keeps MarkdownParser from ignoring them; the real handler below
    // parses the raw HTML through the schema's parseDOM rules. The real
    // handler replaces this placeholder entirely, so no `getAttrs` is
    // needed here.
    //
    // When `allowHtml` is false the block must still have a handler: the
    // tokenizer emits an `html_block` token for every raw HTML block and
    // MarkdownParser throws when a token has no handler. The block is bound
    // to a no-op instead, so the HTML is skipped and only the standard
    // Markdown constructs are imported.
    //
    // A schema without a paragraph cannot host the fallback at all, so no
    // rule is registered — the tokenizer's HTML tokens are then unknown to
    // the parser, exactly as before.
    const allowHtml: boolean = options?.allowHtml !== false;
    const canHostHtml: boolean = Boolean(schema.nodes['paragraph']);
    if (canHostHtml) {
        filtered['html_block'] = allowHtml
            ? ({
                block: 'paragraph',
                noCloseToken: true
            } as ParseSpec)
            : ({
                ignore: true,
                noCloseToken: true
            } as ParseSpec);
    }

    // `default` preset = CommonMark + tables + strikethrough + etc.
    const tokenizer: MarkdownItAdapter = new MarkdownItAdapter();
    addTableCellParagraphRule(tokenizer);
    addTaskListRule(tokenizer);
    const parser: MarkdownParser = new MarkdownParser(schema, tokenizer as never, filtered);
    if (allowHtml && canHostHtml) {
        bindHtmlBlockHandler(parser, schema, options?.onHtmlFallbackDrop);
    }
    return parser;
}

/**
 * Minimal shape of the parser state used by the HTML-block handler.
 * `push` is the internal stack used by `MarkdownParseState.addNode`.
 */
interface HtmlParseState {
    push: (node: PMNode) => void;
}

/**
 * Replaces the placeholder `html_block` handler with one that parses the raw
 * HTML through the schema DOM parser. Custom nodes (callout, collapsible)
 * therefore round-trip through the same `parseDOM` rules used by `setContent`.
 * HTML that does not match a schema node is dropped rather than becoming an
 * empty paragraph; the `onHtmlFallbackDrop` callback (when supplied) reports
 * each drop so hosts can surface a diagnostic instead of failing silently.
 *
 * The raw HTML is passed through the editor's HTML sanitiser before it is
 * parsed, so a Markdown source cannot smuggle a script tag, an event
 * handler or a script-bearing URL into the document through this path.
 * Entities are preserved, so escaped text such as `&amp;lt;` is imported as
 * the literal text `&lt;` rather than being decoded into a `<`.
 *
 * @param {MarkdownParser} parser - The parser whose token handlers to patch.
 * @param {PMSchema} schema - The schema whose parseDOM rules parse the HTML.
 * @param {Function} onDrop - Optional callback invoked with the HTML of each
 *        block that matched no schema node.
 * @returns {void}
 */
function bindHtmlBlockHandler(parser: MarkdownParser, schema: PMSchema, onDrop?: (html: string) => void): void {
    const handlers: Map<string, (state: HtmlParseState, tok: FlatToken) => void> =
        parser.tokenHandlers as unknown as Map<string, (state: HtmlParseState, tok: FlatToken) => void>;
    if (!handlers.has('html_block')) {
        return;
    }
    const domParser: PMDOMParser = PMDOMParser.fromSchema(schema);
    handlers.set('html_block', (state: HtmlParseState, tok: FlatToken): void => {
        const html: string = tok.content || '';
        if (html.trim() === '') {
            return;
        }
        const sanitized: string = sanitizeClipboardHTML(html, true);
        if (sanitized.trim() === '') {
            // The sanitiser removed the whole block (for example a script
            // tag). Nothing safe is left to import.
            if (onDrop) {
                onDrop(html);
            }
            return;
        }
        const element: HTMLElement = document.createElement('div');
        element.innerHTML = sanitized;
        normalizeBlockContainerDom(element, schema);
        const parsed: PMNode = domParser.parse(element);
        if (parsed.childCount === 0 && sanitized.trim() !== '' && onDrop) {
            // The HTML matched no schema parseDOM rule — its content would
            // be silently lost. Report so the host can surface a warning.
            onDrop(sanitized);
        }
        parsed.forEach((child: PMNode): void => {
            state.push(child);
        });
    });
}
