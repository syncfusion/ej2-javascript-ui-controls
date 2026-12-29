import {Attrs, DOMOutputSpec, Mark, MarkSpec, Node as ProseMirrorNode, Schema} from 'prosemirror-model';

/// Document schema for the data model used by CommonMark.
export const schema: Schema = new Schema({
    nodes: {
        doc: {
            content: 'block+'
        },

        paragraph: {
            content: 'inline*',
            group: 'block',
            parseDOM: [{tag: 'p'}],
            toDOM(): DOMOutputSpec { return ['p', 0]; }
        },

        blockquote: {
            content: 'block+',
            group: 'block',
            parseDOM: [{tag: 'blockquote'}],
            toDOM(): DOMOutputSpec { return ['blockquote', 0]; }
        },

        ['horizontal_rule']: {
            group: 'block',
            parseDOM: [{tag: 'hr'}],
            toDOM(): DOMOutputSpec { return ['div', ['hr']]; }
        },

        heading: {
            attrs: {level: {default: 1, validate: 'number'}},
            content: '(text | image)*',
            group: 'block',
            defining: true,
            parseDOM: [{tag: 'h1', attrs: {level: 1}},
                {tag: 'h2', attrs: {level: 2}},
                {tag: 'h3', attrs: {level: 3}},
                {tag: 'h4', attrs: {level: 4}},
                {tag: 'h5', attrs: {level: 5}},
                {tag: 'h6', attrs: {level: 6}}],
            toDOM(node: ProseMirrorNode): DOMOutputSpec { return ['h' + +node.attrs.level, 0]; }
        },

        ['code_block']: {
            content: 'text*',
            group: 'block',
            code: true,
            defining: true,
            marks: '',
            attrs: {params: {default: ''}},
            parseDOM: [{tag: 'pre', preserveWhitespace: 'full', getAttrs: (node: HTMLElement): Attrs => (
                {params: (node as HTMLElement).getAttribute('data-params') || ''}
            )}],
            toDOM(node: ProseMirrorNode): DOMOutputSpec { return ['pre', node.attrs.params ? {'data-params': node.attrs.params} : {}, ['code', 0]]; }
        },

        ['ordered_list']: {
            content: 'list_item+',
            group: 'block',
            attrs: {order: {default: 1}, tight: {default: false}},
            parseDOM: [{tag: 'ol', getAttrs(dom: HTMLElement): Attrs {
                const start: string | null = dom.getAttribute('start');
                return {order: start !== null ? +start : 1,
                    tight: (dom as HTMLElement).hasAttribute('data-tight')};
            }}],
            toDOM(node: ProseMirrorNode): DOMOutputSpec {
                return ['ol', {start: node.attrs.order === 1 ? null : node.attrs.order,
                    'data-tight': node.attrs.tight ? 'true' : null}, 0];
            }
        },

        ['bullet_list']: {
            content: 'list_item+',
            group: 'block',
            attrs: {tight: {default: false}},
            parseDOM: [{tag: 'ul', getAttrs: (dom: HTMLElement): Attrs => ({tight: (dom as HTMLElement).hasAttribute('data-tight')})}],
            toDOM(node: ProseMirrorNode): DOMOutputSpec { return ['ul', {'data-tight': node.attrs.tight ? 'true' : null}, 0]; }
        },

        ['list_item']: {
            content: 'block+',
            defining: true,
            parseDOM: [{tag: 'li'}],
            toDOM(): DOMOutputSpec { return ['li', 0]; }
        },

        text: {
            group: 'inline'
        },

        image: {
            inline: true,
            attrs: {
                src: {},
                alt: {default: null},
                title: {default: null}
            },
            group: 'inline',
            draggable: true,
            parseDOM: [{tag: 'img[src]', getAttrs(dom: HTMLElement): Attrs {
                return {
                    src: dom.getAttribute('src'),
                    title: dom.getAttribute('title'),
                    alt: dom.getAttribute('alt')
                };
            }}],
            toDOM(node: ProseMirrorNode): DOMOutputSpec { return ['img', node.attrs]; }
        },

        ['hard_break']: {
            inline: true,
            group: 'inline',
            selectable: false,
            parseDOM: [{tag: 'br'}],
            toDOM(): DOMOutputSpec { return ['br']; }
        }
    },

    marks: {
        em: {
            parseDOM: [
                {tag: 'i'}, {tag: 'em'},
                {style: 'font-style=italic'},
                {style: 'font-style=normal', clearMark: (mark: Mark): boolean => mark.type.name === 'em'}
            ],
            toDOM(): DOMOutputSpec { return ['em']; }
        },

        strong: {
            parseDOM: [
                {tag: 'strong'},
                {tag: 'b', getAttrs: (node: HTMLElement): Attrs | false | null => node.style.fontWeight !== 'normal' && null},
                {style: 'font-weight=400', clearMark: (mark: Mark): boolean => mark.type.name === 'strong'},
                {style: 'font-weight', getAttrs: (value: string): false | null => /^(bold(er)?|[5-9]\d{2,})$/.test(value) && null}
            ],
            toDOM(): DOMOutputSpec { return ['strong']; }
        } as MarkSpec,

        link: {
            attrs: {
                href: {},
                title: {default: null}
            },
            inclusive: false,
            parseDOM: [{tag: 'a[href]', getAttrs(dom: HTMLElement): Attrs {
                return {href: (dom as HTMLElement).getAttribute('href'), title: dom.getAttribute('title')};
            }}],
            toDOM(mark: Mark): DOMOutputSpec { return ['a', mark.attrs]; }
        },

        code: {
            code: true,
            parseDOM: [{tag: 'code'}],
            toDOM(): DOMOutputSpec { return ['code']; }
        }
    }
});
