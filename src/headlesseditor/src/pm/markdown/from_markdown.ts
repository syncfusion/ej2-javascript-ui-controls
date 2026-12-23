// Type-only: this file describes the token shape. The editor constructs its
// tokenizer from `@syncfusion/ej2-markdown-converter`, so markdown is not
// loaded at runtime from here. `import type` is erased from the emit.
// Structural stand-in for the markdown tokenizer. The editor passes
// MarkdownItAdapter here. Keeping the type local avoids a runtime import of
// the markdown package from this vendored parser.
type Token = {
    type: string
    tag: string
    nesting: number
    content: string
    children: Token[] | null
    info: string
    level: number
    block: boolean
    markup: string
    hidden?: boolean
    attrGet(name: string): string | null
    attrSet?(name: string, value: string): void
}
type MarkdownIt = {
    parse(src: string, env?: object): Token[]
};
type TokenHandler = (state: MarkdownParseState, token: Token, tokens: Token[], index: number) => void;
type TokenHandlers = Map<string, TokenHandler>;
type StackEntry = {type: NodeType, attrs: Attrs | null, content: Node[], marks: readonly Mark[]};
import {schema} from './schema';
import {Mark, MarkType, Node, Attrs, Schema, NodeType} from 'prosemirror-model';

/**
 * @param {Node} a The first node to compare.
 * @param {Node} b The second node to compare.
 * @returns {Node | undefined} The merged node when both text nodes can be joined.
 */
function maybeMerge(a: Node, b: Node): Node | undefined {
    if (a.isText && b.isText && Mark.sameSet(a.marks, b.marks)) {
        return a.type.schema.text((a.text || '') + (b.text || ''), a.marks);
    }
}

// Object used to track the context of a running parse.
class MarkdownParseState {
    stack: StackEntry[];
    readonly schema: Schema;
    readonly tokenHandlers: TokenHandlers;

    constructor(
        schema: Schema,
        tokenHandlers: TokenHandlers
    ) {
        this.schema = schema;
        this.tokenHandlers = tokenHandlers;
        this.stack = [{type: schema.topNodeType, attrs: null, content: [], marks: Mark.none}];
    }

    top(): StackEntry {
        return this.stack.slice(-1)[0];
    }

    push(elt: Node): void {
        if (this.stack.length) {this.top().content.push(elt); }
    }

    // Adds the given text to the current position in the document,
    // using the current marks as styling.
    addText(text: string): void {
        if (!text) {return; }
        const top: StackEntry = this.top();
        const nodes: Node[] = top.content;
        const last: Node | undefined = nodes.slice(-1)[0];
        const node: Node = this.schema.text(text, top.marks);
        const merged: Node | undefined = last ? maybeMerge(last, node) : undefined;
        if (merged) {nodes[nodes.length - 1] = merged; }
        else {nodes.push(node); }
    }

    // Adds the given mark to the set of active marks.
    openMark(mark: Mark): void {
        const top: StackEntry = this.top();
        top.marks = mark.addToSet(top.marks);
    }

    // Removes the given mark from the set of active marks.
    closeMark(mark: MarkType): void {
        const top: StackEntry = this.top();
        top.marks = mark.removeFromSet(top.marks);
    }

    parseTokens(toks: Token[]): void {
        for (let i: number = 0; i < toks.length; i++) {
            const tok: Token | undefined = toks.slice(i, i + 1)[0];
            if (!tok) {continue; }
            const handler: TokenHandler | undefined = this.tokenHandlers.get(tok.type);
            if (!handler)
            {throw new Error('Token type `' + tok.type + '` not supported by Markdown parser'); }
            handler(this, tok, toks, i);
        }
    }

    // Add a node at the current position.
    addNode(type: NodeType, attrs: Attrs | null | undefined, content?: readonly Node[]): Node | null {
        const top: StackEntry = this.top();
        const node: Node | null = type.createAndFill(attrs, content, top ? top.marks : []);
        if (!node) {return null; }
        this.push(node);
        return node;
    }

    // Wrap subsequent content in a node of the given type.
    openNode(type: NodeType, attrs: Attrs | null | undefined): void {
        this.stack.push({type: type, attrs: attrs, content: [], marks: Mark.none});
    }

    // Close and return the node that is currently on top of the stack.
    closeNode(): Node | null {
        const info: StackEntry | undefined = this.stack.pop();
        if (!info) {return null; }
        return this.addNode(info.type, info.attrs, info.content);
    }
}

/**
 * @param {ParseSpec} spec The token configuration.
 * @param {Token} token The current markdown token.
 * @param {Array<Token>} tokens The complete token stream.
 * @param {number} i The current token index.
 * @returns {Attrs|null|undefined} The resolved token attributes.
 */
function attrs(spec: ParseSpec, token: Token, tokens: Token[], i: number): Attrs | null | undefined {
    if (spec.getAttrs) {return spec.getAttrs(token, tokens, i); }
    // For backwards compatibility when `attrs` is a Function
    else if (spec.attrs instanceof Function) {return spec.attrs(token); }
    else {return spec.attrs; }
}

// Code content is represented as a single token with a `content`
// property in markdown.
/**
 * @param {ParseSpec} spec The token parse specification.
 * @param {string} type The token type.
 * @returns {boolean} Whether this token is handled without open/close tokens.
 */
function noCloseToken(spec: ParseSpec, type: string): boolean {
    return spec.noCloseToken || type === 'code_inline' || type === 'code_block' || type === 'fence';
}

/**
 * @param {string} str The text to trim.
 * @returns {string} The string without a trailing newline.
 */
function withoutTrailingNewline(str: string): string {
    return str.charAt(str.length - 1) === '\n' ? str.slice(0, str.length - 1) : str;
}

/** @returns {void} Does not change parser state. */
function noOp(): void { return; }

/**
 * @param {Schema} schema The schema used to resolve document types.
 * @param {Object} tokens The parser's token configuration.
 * @returns {Map} Handlers indexed by token name.
 */
function tokenHandlers(schema: Schema, tokens: {[token: string]: ParseSpec}): TokenHandlers {
    const handlers: TokenHandlers = new Map<string, TokenHandler>();
    for (const type of Object.keys(tokens)) {
        const spec: ParseSpec | undefined = Object.getOwnPropertyDescriptor(tokens, type)?.value as ParseSpec | undefined;
        if (!spec) {continue; }
        if (spec.block) {
            const nodeType: NodeType | undefined = Object.getOwnPropertyDescriptor(schema.nodes, spec.block)?.value as NodeType | undefined;
            if (!nodeType) {throw new RangeError('Unknown block node type: ' + spec.block); }
            if (noCloseToken(spec, type)) {
                handlers.set(type, (state: MarkdownParseState, tok: Token, tokenStream: Token[], i: number): void => {
                    state.openNode(nodeType, attrs(spec, tok, tokenStream, i));
                    state.addText(withoutTrailingNewline(tok.content));
                    state.closeNode();
                });
            } else {
                handlers.set(type + '_open', (state: MarkdownParseState, tok: Token, tokenStream: Token[], i: number): void => state.openNode(nodeType, attrs(spec, tok, tokenStream, i)));
                handlers.set(type + '_close', (state: MarkdownParseState): void => { state.closeNode(); });
            }
        } else if (spec.node) {
            const nodeType: NodeType | undefined = Object.getOwnPropertyDescriptor(schema.nodes, spec.node)?.value as NodeType | undefined;
            if (!nodeType) {throw new RangeError('Unknown node type: ' + spec.node); }
            handlers.set(type, (state: MarkdownParseState, tok: Token, tokenStream: Token[], i: number): void => {
                state.addNode(nodeType, attrs(spec, tok, tokenStream, i));
            });
        } else if (spec.mark) {
            const markType: MarkType | undefined = Object.getOwnPropertyDescriptor(schema.marks, spec.mark)?.value as MarkType | undefined;
            if (!markType) {throw new RangeError('Unknown mark type: ' + spec.mark); }
            if (noCloseToken(spec, type)) {
                handlers.set(type, (state: MarkdownParseState, tok: Token, tokenStream: Token[], i: number): void => {
                    state.openMark(markType.create(attrs(spec, tok, tokenStream, i)));
                    state.addText(withoutTrailingNewline(tok.content));
                    state.closeMark(markType);
                });
            } else {
                handlers.set(type + '_open', (state: MarkdownParseState, tok: Token, tokenStream: Token[], i: number): void => {
                    state.openMark(markType.create(attrs(spec, tok, tokenStream, i)));
                });
                handlers.set(type + '_close', (state: MarkdownParseState): void => { state.closeMark(markType); });
            }
        } else if (spec.ignore) {
            if (noCloseToken(spec, type)) {
                handlers.set(type, noOp);
            } else {
                handlers.set(type + '_open', noOp);
                handlers.set(type + '_close', noOp);
            }
        } else {
            throw new RangeError('Unrecognized parsing spec ' + JSON.stringify(spec));
        }
    }

    handlers.set('text', (state: MarkdownParseState, tok: Token): void => state.addText(tok.content));
    handlers.set('inline', (state: MarkdownParseState, tok: Token): void => state.parseTokens(tok.children || []));
    if (!handlers.has('softbreak')) {
        handlers.set('softbreak', (state: MarkdownParseState): void => state.addText(' '));
    }

    return handlers;
}

/// Object type used to specify how Markdown tokens should be parsed.
export interface ParseSpec {
    /// This token maps to a single node, whose type can be looked up
    /// in the schema under the given name. Exactly one of `node`,
    /// `block`, or `mark` must be set.
    node?: string

    /// This token (unless `noCloseToken` is true) comes in `_open`
    /// and `_close` variants (which are appended to the base token
    /// name provides a the object property), and wraps a block of
    /// content. The block should be wrapped in a node of the type
    /// named to by the property's value. If the token does not have
    /// `_open` or `_close`, use the `noCloseToken` option.
    block?: string

    /// This token (again, unless `noCloseToken` is true) also comes
    /// in `_open` and `_close` variants, but should add a mark
    /// (named by the value) to its content, rather than wrapping it
    /// in a node.
    mark?: string

    /// Attributes for the node or mark. When `getAttrs` is provided,
    /// it takes precedence.
    attrs?: Attrs | null

    /// A function used to compute the attributes for the node or mark
    /// that takes a [markdown
    /// token](https://markdown.github.io/markdown/#Token) and
    /// returns an attribute object.
    getAttrs?: (token: Token, tokenStream: Token[], index: number) => Attrs | null

    /// Indicates that the [markdown
    /// token](https://markdown.github.io/markdown/#Token) has
    /// no `_open` or `_close` for the nodes. This defaults to `true`
    /// for `code_inline`, `code_block` and `fence`.
    noCloseToken?: boolean

    /// When true, ignore content for the matched token.
    ignore?: boolean
}

/// A configuration of a Markdown parser. Such a parser uses
/// [markdown](https://github.com/markdown/markdown) to
/// tokenize a file, and then runs the custom rules it is given over
/// the tokens to create a ProseMirror document tree.
export class MarkdownParser {
    /// @internal
    tokenHandlers: TokenHandlers;
    readonly schema: Schema;
    readonly tokenizer: MarkdownIt;
    readonly tokens: {[name: string]: ParseSpec};

    /// Create a parser with the given configuration. You can configure
    /// the markdown parser to parse the dialect you want, and provide
    /// a description of the ProseMirror entities those tokens map to in
    /// the `tokens` object, which maps token names to descriptions of
    /// what to do with them. Such a description is an object, and may
    /// have the following properties:
    constructor(
    /// The parser's document schema.
        schema: Schema,
        /// This parser's markdown tokenizer.
        tokenizer: MarkdownIt,
        /// The value of the `tokens` object used to construct this
        /// parser. Can be useful to copy and modify to base other parsers
        /// on.
        tokens: {[name: string]: ParseSpec}
    ) {
        this.schema = schema;
        this.tokenizer = tokenizer;
        this.tokens = tokens;
        this.tokenHandlers = tokenHandlers(schema, tokens);
    }

    /// Parse a string as [CommonMark](http://commonmark.org/) markup,
    /// and create a ProseMirror document as prescribed by this parser's
    /// rules.
    ///
    /// The second argument, when given, is passed through to the
    /// [Markdown
    /// parser](https://markdown.github.io/markdown/#MarkdownIt.parse).
    parse(text: string, markdownEnv: object = {}): Node {
        const state: MarkdownParseState = new MarkdownParseState(this.schema, this.tokenHandlers);
        let doc: Node | null = null;
        state.parseTokens(this.tokenizer.parse(text, markdownEnv));
        do { doc = state.closeNode(); } while (state.stack.length);
        const document: Node | null = doc || this.schema.topNodeType.createAndFill();
        if (!document) {throw new Error('Markdown parser could not create a document node'); }
        return document;
    }
}

/**
 * @param {Array<Token>} tokens The complete markdown token stream.
 * @param {number} i The list's token index.
 * @returns {boolean|undefined} Tight-list state, when specified.
 */
function listIsTight(tokens: readonly Token[], i: number): boolean | undefined {
    while (++i < tokens.length) {
        const token: Token | undefined = tokens.slice(i, i + 1)[0];
        if (token && token.type !== 'list_item_open') {return token.hidden; }
    }
    return false;
}

/// A parser parsing unextended [CommonMark](http://commonmark.org/),
/// without inline HTML, and producing a document in the basic schema.
export const defaultMarkdownParser: MarkdownParser = new MarkdownParser(schema, {parse: (): Token[] => []}, {
    blockquote: {block: 'blockquote'},
    paragraph: {block: 'paragraph'},
    ['list_item']: {block: 'list_item'},
    ['bullet_list']: {block: 'bullet_list', getAttrs: (_token: Token, tokens: Token[], i: number) => ({tight: listIsTight(tokens, i)})},
    ['ordered_list']: {block: 'ordered_list', getAttrs: (tok: Token, tokens: Token[], i: number) => ({
        order: +(tok.attrGet('start') || '') || 1,
        tight: listIsTight(tokens, i)
    })},
    heading: {block: 'heading', getAttrs: (tok: Token) => ({level: +tok.tag.slice(1)})},
    ['code_block']: {block: 'code_block', noCloseToken: true},
    fence: {block: 'code_block', getAttrs: (tok: Token) => ({params: tok.info || ''}), noCloseToken: true},
    hr: {node: 'horizontal_rule'},
    image: {node: 'image', getAttrs: (tok: Token) => ({
        src: tok.attrGet('src'),
        title: tok.attrGet('title') || null,
        alt: tok.children && tok.children.length ? tok.children[0].content || null : null
    })},
    hardbreak: {node: 'hard_break'},

    em: {mark: 'em'},
    strong: {mark: 'strong'},
    link: {mark: 'link', getAttrs: (tok: Token) => ({
        href: tok.attrGet('href'),
        title: tok.attrGet('title') || null
    })},
    ['code_inline']: {mark: 'code', noCloseToken: true}
});
