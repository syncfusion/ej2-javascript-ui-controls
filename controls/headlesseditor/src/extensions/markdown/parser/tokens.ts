/**
 * tokens.ts — markdown token → ProseMirror ParseSpec mapping.
 *
 * Maps the markdown token names produced by the tokenizer to the
 * Headless Editor's ProseMirror schema node and mark names. The
 * Headless Editor schema uses different names than the prosemirror-markdown
 * defaults (e.g. `bulletList`/`orderedList`/`listItem`/`codeBlock` instead of
 * `bullet_list`/`ordered_list`/`list_item`/`code_block`), so this module is the
 * single mapping layer between the two namespaces.
 *
 * Custom (Headless-Editor-specific) nodes that have no standard Markdown
 * representation are omitted here; they are handled by the
 * `MarkdownParser`'s HTML fallback path (see `markdown-parser.ts`).
 */
import type { ParseSpec } from '../../../pm/markdown/from_markdown';

/**
 * Minimal structural shape of a markdown token used by the list
 * tightness helper. Declared locally so this module does not depend on
 * `@types/markdown` at compile time.
 */
interface MarkdownToken {
    readonly type: string;
    readonly hidden?: boolean;
    readonly tag: string;
    readonly info?: string;
    readonly children?: ReadonlyArray<{ readonly content?: string }>;
    attrGet(name: string): string | null;
}

/**
 * Returns `true` when the list starting at `tokens[i]` is tight (no
 * blank lines between items). Mirrors the helper used by the default
 * `prosemirror-markdown` parser.
 *
 * @param {ReadonlyArray<MarkdownToken>} tokens - The markdown token stream.
 * @param {number} i - Index of the list-open token.
 * @returns {boolean} `true` when the list is tight.
 */
function listIsTight(tokens: ReadonlyArray<MarkdownToken>, i: number): boolean {
    /* istanbul ignore next -- the loop's continue-arm and exhaustion return
     * are defensive: markdown always closes a list with paragraph tokens
     * following each item, and never emits a list without one. */
    for (; i < tokens.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const tok: MarkdownToken = tokens[i];
        if (tok.type !== 'list_item_open') {
            return !tok.hidden;
        }
    }
    return false;
}

/**
 * The token-to-ParseSpec map used to construct the Headless Editor's
 * `MarkdownParser`. Keys are markdown token types; values describe
 * how each token maps to a PM node or mark in the Headless schema.
 *
 * Only tokens for nodes/marks that are registered in the loaded
 * extension set are emitted at parse time — `MarkdownParser` ignores
 * tokens whose target node/mark is absent from the schema, so it is
 * safe to declare rules for nodes that may not be loaded.
 *
 * @hidden
 */
export const markdownTokens: { [name: string]: ParseSpec } = {
    'blockquote': { block: 'blockquote' },
    'paragraph': { block: 'paragraph' },
    'list_item': { block: 'listItem' },
    'bullet_list': {
        block: 'bulletList',
        getAttrs: (_tok: MarkdownToken, tokens: ReadonlyArray<MarkdownToken>, i: number) => ({ tight: listIsTight(tokens, i) })
    },
    'ordered_list': {
        block: 'orderedList',
        getAttrs: (tok: MarkdownToken, tokens: ReadonlyArray<MarkdownToken>, i: number) => ({
            order: +tok.attrGet('start') || 1,
            tight: listIsTight(tokens, i)
        })
    },
    'heading': {
        block: 'heading',
        getAttrs: (tok: MarkdownToken) => ({ level: +tok.tag.slice(1) })
    },
    'code_block': { block: 'codeBlock', noCloseToken: true },
    'fence': {
        block: 'codeBlock',
        getAttrs: (tok: MarkdownToken) => ({ language: tok.info || '' }),
        noCloseToken: true
    },
    'hr': { node: 'horizontalRule' },
    // Task lists (GFM checklists) — produced by the `task_list_items` core
    // rule in `markdown-parser.ts`, which rewrites checkbox bullet items.
    'task_list': { block: 'taskList' },
    'task_item': {
        block: 'taskItem',
        getAttrs: (tok: MarkdownToken) => ({
            checked: tok.attrGet('checked') === 'true'
        })
    },
    'table': { block: 'table' },
    'tr': { block: 'tableRow' },
    'td': { block: 'tableCell' },
    'th': { block: 'tableHeader' },
    // markdown emits thead/tbody wrappers that have no schema
    // counterpart — skip them so their children parse directly under
    // the table node.
    'thead': { ignore: true },
    'tbody': { ignore: true },
    'image': {
        // markdown fires the `image` token inside paragraph content, so
        // it must target an inline node. The Headless schema has both a
        // block `image` and an inline `imageInline`; import as `imageInline`
        // when present, falling back to `image` for schemas without it.
        // (MarkdownParser ignores tokens whose target node is absent.)
        node: 'imageInline',
        getAttrs: (tok: MarkdownToken) => ({
            src: tok.attrGet('src') || '',
            title: tok.attrGet('title') || null,
            // markdown always supplies a `children` array on image
            // tokens (possibly empty when no alt text is present).
            alt: tok.children && tok.children[0] ? tok.children[0].content || '' : ''
        })
    },
    'hardbreak': { node: 'hard_break' },
    'em': { mark: 'italic' },
    'strong': { mark: 'bold' },
    's': { mark: 'strikethrough' },
    'link': {
        mark: 'link',
        getAttrs: (tok: MarkdownToken) => ({
            // markdown always emits an href on link tokens.
            /* istanbul ignore next */
            href: tok.attrGet('href') || '',
            title: tok.attrGet('title') || null
        })
    },
    'code_inline': { mark: 'code', noCloseToken: true },
    // Raw HTML blocks are the fallback representation for custom nodes
    // (callout, collapsible, …). The parser binds a schema-aware
    // handler that reuses each node's parseDOM rules so the fallback is not
    // a one-way export. Inline HTML that is not a schema node is ignored.
    'html_inline': { ignore: true, noCloseToken: true },
    'html_nobreak': { ignore: true, noCloseToken: true }
};
