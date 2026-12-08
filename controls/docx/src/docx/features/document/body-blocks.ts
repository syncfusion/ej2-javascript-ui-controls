import { registerFeatureBlockHandler, resetFeatureBlockHandlers, tryParseFeatureBlock, serializeFeatureBlock, BodyBlockParseContext, FeatureBlockHandler } from '../../core/registry/block-handlers';
import {
    Paragraph,
    BlockContent,
    shouldEmitPageBreakAfterParagraph,
    createPageBreakAfterParagraphElement
} from './paragraph';
import { isWml } from './wml';
import { OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { tryParseBookmarkStart, tryParseBookmarkEnd, deferredBookmarkEnds, firstParagraphOfBlocks, lastParagraphOfTableLike, tableOfBlock, BookmarkStart, BookmarkEnd } from '../bookmarks/index';
export { BodyBlockParseContext, FeatureBlockHandler };
export { registerFeatureBlockHandler, resetFeatureBlockHandlers, tryParseFeatureBlock, serializeFeatureBlock };
/**
 * Parses body children and stabilizes body-level bookmarks exactly once, so the
 * returned blocks hold no bookmark wrappers.
 *
 * @param {ReadonlyArray<OpenXmlChild>} children - The body children.
 * @param {BodyBlockParseContext} ctx - The parse context.
 * @returns {BlockContent[]} The stabilized blocks.
 * @private
 */
export function parseBodyBlocks(children: ReadonlyArray<OpenXmlChild>, ctx: BodyBlockParseContext): BlockContent[] {
    const blocks: BlockContent[] = [];

    for (const child of children) {
        if (child.kind !== 'element') {
            continue;
        }
        if (isWml(child, 'p')) {
            const parsed: Paragraph = Paragraph.fromXml(child, ctx);
            blocks.push({ type: 'paragraph', paragraph: parsed });
            continue;
        }

        const bookmarkStart: BookmarkStart | undefined = tryParseBookmarkStart(child);
        if (bookmarkStart !== undefined) {
            blocks.push({ type: 'bookmark-start', bookmarkStart });
            continue;
        }

        const bookmarkEnd: BookmarkEnd | undefined = tryParseBookmarkEnd(child);
        if (bookmarkEnd !== undefined) {
            blocks.push({ type: 'bookmark-end', bookmarkEnd });
            continue;
        }

        const feature: BlockContent = tryParseFeatureBlock(child, ctx);
        if (feature !== undefined) {
            blocks.push(feature);
            continue;
        }
        blocks.push({ type: 'opaque', xml: child });
    }
    return stabilizeBodyLevelBookmarks(blocks);
}

function insertLeading(paragraph: Paragraph, markers: ReadonlyArray<BookmarkStart | BookmarkEnd>): void {
    let at: number = 0;
    for (const marker of markers) {
        paragraph.items.insertFromParse(at, marker);
        at += 1;
    }
}

/**
 * Moves body-level bookmark wrappers into paragraphs:
 * - starts (and ends with no preceding paragraph/table) become the first items of the next paragraph;
 * - an end after a paragraph is appended to it with `isAfterParagraphMark`;
 * - an end after a table goes to the table's last paragraph with `isAfterTableMark`;
 * - markers left at the end of the body go to the last paragraph, or a new minimal one.
 *
 * @param {BlockContent[]} blocks - The blocks to stabilize.
 * @returns {BlockContent[]} Blocks without bookmark wrappers.
 * @private
 */
export function stabilizeBodyLevelBookmarks(blocks: BlockContent[]): BlockContent[] {
    const result: BlockContent[] = [];
    const pending: Array<BookmarkStart | BookmarkEnd> = [];
    let previous: BlockContent | undefined;

    for (const block of blocks) {
        if (block.type === 'bookmark-start') {
            pending.push(block.bookmarkStart);
            continue;
        }
        if (block.type === 'bookmark-end') {
            const end: BookmarkEnd = block.bookmarkEnd;
            if (previous !== undefined && previous.type === 'paragraph') {
                end.isAfterParagraphMark = true;
                previous.paragraph.items.addFromParse(end);
                continue;
            }
            const table: ReturnType<typeof tableOfBlock> = previous === undefined ? undefined : tableOfBlock(previous);
            const last: Paragraph | undefined = table === undefined ? undefined : lastParagraphOfTableLike(table);
            if (last !== undefined) {
                end.isAfterTableMark = true;
                last.items.addFromParse(end);
                continue;
            }
            pending.push(end);
            continue;
        }
        if (pending.length > 0) {
            let target: Paragraph | undefined;
            if (block.type === 'paragraph') {
                target = block.paragraph;
            } else {
                const table: ReturnType<typeof tableOfBlock> = tableOfBlock(block);
                const rows: Array<{ listCells(): Array<{ listBlocks(): ReadonlyArray<BlockContent> }> }> =
                    table === undefined ? [] : table.listRows();
                const cells: Array<{ listBlocks(): ReadonlyArray<BlockContent> }> = rows.length === 0 ? [] : rows[0].listCells();
                target = cells.length === 0 ? undefined : firstParagraphOfBlocks(cells[0].listBlocks());
            }
            if (target !== undefined) {
                insertLeading(target, pending);
                pending.length = 0;
            }
        }
        result.push(block);
        previous = block.type === 'paragraph' || tableOfBlock(block) !== undefined ? block : undefined;
    }

    if (pending.length > 0) {
        let host: Paragraph | undefined;
        for (let i: number = result.length - 1; i >= 0; i -= 1) {
            // eslint-disable-next-line security/detect-object-injection -- loop counter
            const candidate: BlockContent = result[i];
            if (candidate.type === 'paragraph') {
                host = candidate.paragraph;
                break;
            }
        }
        if (host === undefined) {
            host = new Paragraph(undefined);
            result.push({ type: 'paragraph', paragraph: host });
        }
        for (const marker of pending) {
            host.items.addFromParse(marker);
        }
    }
    return result;
}

function bookmarkEndsAfter(paragraph: Paragraph, boundary: 'paragraph' | 'table'): OpenXmlElement[] {
    return deferredBookmarkEnds(paragraph, boundary).map((end: BookmarkEnd) => end.toOpenXml());
}

export function serializeBodyBlocks(blocks: ReadonlyArray<BlockContent>): OpenXmlElement[] {
    const out: OpenXmlElement[] = [];
    for (const block of blocks) {
        if (block.type === 'paragraph') {
            out.push(block.paragraph.toOpenXml());
            out.push(...bookmarkEndsAfter(block.paragraph, 'paragraph'));

            // Word pageBreakAfter: emit a separate page-break paragraph after
            // content — never invent w:pageBreakAfter on pPr, and never put the
            // break run inside the content paragraph.
            // Citation: ECMA-376-1 §17.3.3.1 w:br; the format specification
            if (shouldEmitPageBreakAfterParagraph(block.paragraph)) {
                out.push(createPageBreakAfterParagraphElement());
            }
            continue;
        }
        if (block.type === 'feature') {
            out.push(serializeFeatureBlock(block));
            const table: ReturnType<typeof tableOfBlock> = tableOfBlock(block);
            const last: Paragraph | undefined = table === undefined ? undefined : lastParagraphOfTableLike(table);
            if (last !== undefined) {
                out.push(...bookmarkEndsAfter(last, 'table'));
            }
            continue;
        }
        if (block.type === 'bookmark-start') {
            out.push(block.bookmarkStart.toOpenXml());
            continue;
        }
        if (block.type === 'bookmark-end') {
            out.push(block.bookmarkEnd.toOpenXml());
            continue;
        }
        out.push(block.xml);
    }
    return out;
}
