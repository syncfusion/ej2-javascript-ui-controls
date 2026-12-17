/**
 * marks.ts — ProseMirror mark → Markdown serializer specs.
 *
 * Maps each Headless Editor mark to a `MarkdownSerializer` mark spec.
 * Mark names follow the Headless schema (`bold`, `italic`, `code`,
 * `strikethrough`, `link`) — this is the serialization-side counterpart
 * to `parser/tokens.ts`.
 */
import type { MarkdownSerializerState } from '../../../pm/markdown/to_markdown';
import { PMMark } from '../../../pm/pm-guard';

/**
 * The shape of a single mark serializer spec accepted by
 * `MarkdownSerializer`.
 *
 * @hidden
 */
export interface MarkSerializerSpec {
    readonly open: string | ((state: MarkdownSerializerState, mark: PMMark, parent: unknown, index: number) => string);
    readonly close: string | ((state: MarkdownSerializerState, mark: PMMark, parent: unknown, index: number) => string);
    readonly mixable?: boolean;
    readonly expelEnclosingWhitespace?: boolean;
    readonly escape?: boolean;
}

/**
 * Reads a string attribute from a PM mark safely.
 *
 * @param {PMMark} mark - The mark to read from.
 * @param {string} key - The attribute key.
 * @returns {string} The attribute value coerced to a string.
 */
function markAttrStr(mark: PMMark, key: string): string {
    // eslint-disable-next-line security/detect-object-injection
    const value: unknown = mark.attrs[key];
    return typeof value === 'string' ? value : '';
}

/**
 * The shape of the parent node inspected by the autolink detection
 * helper (`isPlainUrl`).
 */
interface AutolinkParent {
    readonly childCount: number;
    child(i: number): { isText?: boolean; text?: string; marks?: PMMark[] };
}

/**
 * Determines whether a link is a plain autolink (`<url>`) — mirrors the
 * helper used by the default `prosemirror-markdown` serializer.
 *
 * @param {PMMark} link - The link mark.
 * @param {AutolinkParent} parent - The parent node.
 * @param {number} index - The child index of the link.
 * @returns {boolean} `true` when the link should render as an autolink.
 */
function isPlainUrl(link: PMMark, parent: AutolinkParent, index: number): boolean {
    const title: unknown = markAttrStr(link, 'title');
    const href: string = markAttrStr(link, 'href');
    if (title || !/^\w+:/.test(href)) {
        return false;
    }
    const content: { isText?: boolean; text?: string; marks?: PMMark[] } = parent.child(index);
    if (!content.isText || content.text !== href) {
        return false;
    }
    const marks: PMMark[] = content.marks || [];
    if (marks[marks.length - 1] !== link) {
        return false;
    }
    return index === parent.childCount - 1 ||
        !markIsInSet(link, parent.child(index + 1).marks);
}

/**
 * Checks whether `mark` is present in `set`.
 *
 * @param {PMMark} mark - The mark to find.
 * @param {PMMark[] | undefined} set - The set to search.
 * @returns {boolean} `true` when `mark` is in `set`.
 */
function markIsInSet(mark: PMMark, set?: PMMark[] | null): boolean {
    if (!set) { return false; }
    for (let i: number = 0; i < set.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        if (set[i] === mark) { return true; }
    }
    return false;
}

/**
 * The mark serializer map for the Headless Editor `MarkdownSerializer`.
 * Keys are Headless schema mark names.
 *
 * @hidden
 */
export const markdownMarkSerializers: Record<string, MarkSerializerSpec> = {
    bold: { open: '**', close: '**', mixable: true, expelEnclosingWhitespace: true },
    italic: { open: '*', close: '*', mixable: true, expelEnclosingWhitespace: true },
    strikethrough: { open: '~~', close: '~~', mixable: true, expelEnclosingWhitespace: true },
    code: {
        open(_state: MarkdownSerializerState, _mark: PMMark, _parent: unknown, _index: number): string {
            return '`';
        },
        close(_state: MarkdownSerializerState, _mark: PMMark, _parent: unknown, _index: number): string {
            return '`';
        },
        escape: false
    },
    link: {
        open(state: MarkdownSerializerState, mark: PMMark, parent: unknown, index: number): string {
            const stateAny: unknown = state;
            const flag: boolean = isPlainUrl(mark, parent as never, index);
            (stateAny as { inAutolink?: boolean }).inAutolink = flag;
            return flag ? '<' : '[';
        },
        close(state: MarkdownSerializerState, mark: PMMark, _parent: unknown, _index: number): string {
            const stateAny: unknown = state;
            const inAutolink: boolean | undefined = (stateAny as { inAutolink?: boolean }).inAutolink;
            (stateAny as { inAutolink?: boolean }).inAutolink = undefined;
            const href: string = markAttrStr(mark, 'href');
            const title: string = markAttrStr(mark, 'title');
            return inAutolink ? '>' : '](' + href.replace(/[()"]/g, '\\$&') +
                (title ? ' "' + title.replace(/"/g, '\\"') + '"' : '') + ')';
        },
        mixable: true
    }
};
