import { DocumentRoot, EditorNode } from '@syncfusion/ej2-headless-editor';

/** Document offsets use UTF-16, matching headless selection offsets.
 *
 * @hidden
 */
export interface EmojiColonSession {
    id: number;
    from: number;
    to: number;
    text: string;
    query: string;
}

/**
 * Finds a colon query across adjacent marked text, never across a block or atom.
 *
 * @param {DocumentRoot} document - Headless document, not editable DOM text.
 * @param {number} caret - Collapsed caret offset.
 * @param {number} id - Revision assigned by the caller.
 * @returns {EmojiColonSession} Matching session or null.
 * @hidden
 */
export function findEmojiColonSession(document: DocumentRoot, caret: number, id: number): EmojiColonSession {
    let result: EmojiColonSession = null;
    let run: string = '';
    let runStart: number = 0;
    const visit: (node: EditorNode, position: number) => number = (node: EditorNode, position: number): number => {
        if ('text' in node && typeof node.text === 'string') {
            if (!run) {
                runStart = position;
            }
            if (caret >= position && caret <= position + node.text.length) {
                const before: string = run + node.text.slice(0, caret - position);
                const match: RegExpMatchArray = before.match(/(?:^|\s):([^\s:]*)$/);
                if (match) {
                    const from: number = runStart + before.lastIndexOf(':');
                    result = { id: id, from: from, to: caret, text: ':' + match[1], query: match[1] };
                }
            }
            run += node.text;
            return position + node.text.length;
        }
        run = '';
        if (!node.children || !node.children.length) {
            return position + 1;
        }
        let next: number = node.type === 'document' ? position : position + 1;
        for (const child of node.children) {
            next = visit(child, next);
        }
        run = '';
        return node.type === 'document' ? next : next + 1;
    };
    visit(document, 0);
    return result;
}
