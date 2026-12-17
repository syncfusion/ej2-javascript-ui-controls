import { registerFeatureBlockHandler, resetFeatureBlockHandlers, tryParseFeatureBlock, serializeFeatureBlock, BodyBlockParseContext, FeatureBlockHandler } from '../../core/registry/block-handlers';
import {
    Paragraph,
    BlockContent,
    shouldEmitPageBreakAfterParagraph,
    createPageBreakAfterParagraphElement
} from './paragraph';
import { isWml } from './wml';
import { ParagraphItem } from './text-range';
import { OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { FeatureBlock } from './feature-block';
import { tryParseBookmarkStart, tryParseBookmarkEnd, deferredBoundaryEnds, isBoundaryStart, isBoundaryEnd, firstParagraphOfBlocks, lastParagraphOfTableLike, tableOfBlock, BookmarkStart, BookmarkEnd, BoundaryEnd, Boundary } from '../bookmarks/index';
export { BodyBlockParseContext, FeatureBlockHandler };
export { registerFeatureBlockHandler, resetFeatureBlockHandlers, tryParseFeatureBlock, serializeFeatureBlock };
const bodyLevelMarkerParsers: Map<string, (element: OpenXmlElement) => ParagraphItem | undefined> =
    new Map<string, (element: OpenXmlElement) => ParagraphItem | undefined>();
/**
 * Registers a parser for a body-level marker element (for example `w:commentRangeEnd`) that
 * is moved to the start of the next paragraph, as DocIO does with orphaned comment marks.
 *
 * @param {string} wmlLocalName - The WordprocessingML local name.
 * @param {Function} parse - Creates the paragraph item, or `undefined` when the element is malformed.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerBodyLevelMarkerParser(wmlLocalName: string, parse: (element: OpenXmlElement) => ParagraphItem | undefined): void {
    bodyLevelMarkerParsers.set(wmlLocalName, parse);
}
/**
 * Parses body children and stabilizes body-level bookmarks exactly once, so the
 * returned blocks hold no bookmark wrappers.
 *
 * @param {ReadonlyArray<OpenXmlChild>} children - The body children.
 * @param {BodyBlockParseContext} ctx - The parse context.
 * @param {boolean} isCellContent - Whether the children are the content of a table cell.
 * @returns {BlockContent[]} The stabilized blocks.
 * @private
 */
export function parseBodyBlocks(
    children: ReadonlyArray<OpenXmlChild>,
    ctx: BodyBlockParseContext,
    isCellContent: boolean = false
): BlockContent[] {
    const blocks: BlockContent[] = [];
    const pendingMarkers: Array<{ item: ParagraphItem; xml: OpenXmlElement }> = [];

    for (const child of children) {
        if (child.kind !== 'element') {
            continue;
        }
        if (isWml(child, 'p')) {
            const chunkElements: OpenXmlElement[] = child.children.filter((c: OpenXmlChild): c is OpenXmlElement =>
                c.kind === 'element' && isWml(c, 'altChunk'));
            const paragraphXml: OpenXmlElement = chunkElements.length === 0 ? child
                : {
                    ...child,
                    children: child.children.filter((c: OpenXmlChild): boolean => chunkElements.indexOf(c as OpenXmlElement) === -1)
                };
            const parsed: Paragraph = Paragraph.fromXml(paragraphXml, ctx);
            for (let i: number = 0; i < pendingMarkers.length; i += 1) {
                // eslint-disable-next-line security/detect-object-injection -- loop counter
                parsed.items.insertFromParse(i, pendingMarkers[i].item);
            }
            pendingMarkers.length = 0;
            blocks.push({ type: 'paragraph', paragraph: parsed });
            // An Alternate Chunk written inside a paragraph is kept as a body item right after it.
            for (const chunkElement of chunkElements) {
                const chunk: BlockContent | undefined = tryParseFeatureBlock(chunkElement, ctx);
                if (chunk !== undefined && chunk.type === 'feature') {
                    if (chunk.value.markAsParagraphItem !== undefined) {
                        chunk.value.markAsParagraphItem();
                    }
                    blocks.push(chunk);
                }
            }
            continue;
        }

        const markerParser: ((element: OpenXmlElement) => ParagraphItem | undefined) | undefined =
            bodyLevelMarkerParsers.get(child.localName);
        const marker: ParagraphItem | undefined =
            markerParser === undefined || !isWml(child, child.localName) ? undefined : markerParser(child);
        if (marker !== undefined) {
            pendingMarkers.push({ item: marker, xml: child });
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
    for (const orphan of pendingMarkers) {
        blocks.push({ type: 'opaque', xml: orphan.xml });
    }
    return stabilizeBodyLevelBookmarks(blocks, isCellContent);
}

function insertLeading(paragraph: Paragraph, markers: ReadonlyArray<ParagraphItem>): void {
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
 * Editable-range markers (`w:permStart` / `w:permEnd`) follow the same rules; a trailing end
 * after the last paragraph of a table cell is stored with `isAfterCellMark` instead.
 *
 * @param {BlockContent[]} blocks - The blocks to stabilize.
 * @param {boolean} isCellContent - Whether the blocks are the content of a table cell.
 * @returns {BlockContent[]} Blocks without bookmark wrappers.
 * @private
 */
export function stabilizeBodyLevelBookmarks(blocks: BlockContent[], isCellContent: boolean = false): BlockContent[] {
    const result: BlockContent[] = [];
    const pending: ParagraphItem[] = [];
    let previous: BlockContent | undefined;
    let previousHost: FeatureBlock | undefined;
    let lastContentIndex: number = -1;
    for (const [index, block] of blocks.entries()) {
        if (block.type !== 'bookmark-start' && block.type !== 'bookmark-end'
            && !(block.type === 'feature' && (isBoundaryStart(block.value) || isBoundaryEnd(block.value)))) {
            lastContentIndex = index;
        }
    }

    for (const [index, block] of blocks.entries()) {
        if (block.type === 'bookmark-start') {
            pending.push(block.bookmarkStart);
            continue;
        }
        if (block.type === 'feature' && isBoundaryStart(block.value)) {
            pending.push(block.value);
            continue;
        }
        const end: (ParagraphItem & BoundaryEnd) | undefined = block.type === 'bookmark-end' ? block.bookmarkEnd
            : (block.type === 'feature' && isBoundaryEnd(block.value) ? block.value : undefined);
        if (end !== undefined) {
            const endName: string | undefined = block.type === 'bookmark-end' ? block.bookmarkEnd.name : undefined;
            const hasPendingStart: boolean = endName !== undefined && pending.some((marker: ParagraphItem): boolean =>
                marker instanceof BookmarkStart && marker.name === endName);
            if (previousHost !== undefined && previousHost.adoptBookmarkMarker !== undefined && block.type === 'bookmark-end'
                && !hasPendingStart) {
                // A bookmark end right after an Alternate Chunk belongs to the chunk, unless its start also follows the chunk.
                end.isAfterParagraphMark = true;
                if (previousHost.adoptBookmarkMarker(end)) {
                    continue;
                }
            }
            if (previous !== undefined && previous.type === 'paragraph') {
                if (block.type === 'feature' && isCellContent && index > lastContentIndex) {
                    end.isAfterCellMark = true;
                } else {
                    end.isAfterParagraphMark = true;
                }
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
        if (pending.length > 0 && block.type === 'feature' && block.value.adoptBookmarkMarker !== undefined) {
            // Bookmark markers right before an Alternate Chunk belong to the chunk.
            const host: FeatureBlock = block.value;
            const remaining: ParagraphItem[] = pending.filter((marker: ParagraphItem): boolean => !host.adoptBookmarkMarker(marker));
            pending.length = 0;
            pending.push(...remaining);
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
        previousHost = block.type === 'feature' && block.value.adoptBookmarkMarker !== undefined ? block.value : undefined;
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

function bookmarkEndsAfter(paragraph: Paragraph, boundary: Boundary): OpenXmlElement[] {
    return deferredBoundaryEnds(paragraph, boundary).map((end: BoundaryEnd) => end.toOpenXml());
}

export function serializeBodyBlocks(blocks: ReadonlyArray<BlockContent>): OpenXmlElement[] {
    const out: OpenXmlElement[] = [];
    let lastParagraphIndex: number = -1;
    for (const block of blocks) {
        if (block.type === 'paragraph') {
            lastParagraphIndex = out.length;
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
            if (block.value.toOpenXmlElements !== undefined) {
                const elements: OpenXmlElement[] = block.value.toOpenXmlElements();
                const paragraphLevel: boolean = block.value.isParagraphLevel !== undefined && block.value.isParagraphLevel();
                if (paragraphLevel && lastParagraphIndex >= 0) {
                    // Written inside the paragraph it follows, as it was read.
                    const host: OpenXmlElement = out.splice(lastParagraphIndex, 1)[0];
                    out.splice(lastParagraphIndex, 0, { ...host, children: [...host.children, ...elements] });
                } else {
                    out.push(...elements);
                }
                continue;
            }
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
