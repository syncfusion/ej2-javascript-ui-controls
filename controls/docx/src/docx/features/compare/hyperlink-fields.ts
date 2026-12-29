import { BlockContentControl } from '../content-controls/index';
import { BodyItem } from '../document/body-item';
import { WordDocument } from '../document/document';
import { Paragraph } from '../document/paragraph';
import { ParagraphItem } from '../document/paragraph-item';
import { Hyperlink, hyperlinkTarget } from '../fields/index';
import { Field, FieldMark, FieldMarkType } from '../fields/paragraph-field';
import { HyperlinkType } from '../fields/index';
import { RevisionMarker } from './revision-marks';
import { Table, TableCell } from '../tables/index';

/**
 * @param {WordDocument} document - A document.
 * @returns {Paragraph[]} The paragraphs of its section bodies, in document order.
 * @private
 */
function bodyParagraphs(document: WordDocument): Paragraph[] {
    const found: Paragraph[] = [];
    const visit: (blocks: BodyItem[]) => void = (blocks: BodyItem[]): void => {
        for (const block of blocks) {
            if (block instanceof BlockContentControl) {
                visit(block.body.items.toArray());
            }
            else if (block instanceof Table) {
                for (const row of block.listRows()) {
                    row.listCells().forEach((cell: TableCell): void => visit(cell.items.toArray()));
                }
            }
            else if (block instanceof Paragraph) {
                found.push(block);
            }
        }
    };
    document.sections.asArray().forEach((section: { body: { items: { toArray(): BodyItem[] } } }): void =>
        visit(section.body.items.toArray()));
    return found;
}

/**
 * @param {WordDocument} document - Its document.
 * @param {Hyperlink} link - A `w:hyperlink`.
 * @returns {string | undefined} What it points to, when a field code could say the same.
 * @private
 */
function linkTarget(document: WordDocument, link: Hyperlink): string | undefined {
    if (link.tooltip !== undefined || link.tgtFrame !== undefined || link.docLocation !== undefined) {
        return undefined;
    }
    const address: string | undefined = hyperlinkTarget(document, link);
    if (link.anchor !== undefined) {
        return address ? undefined : '#' + link.anchor;
    }
    return address || undefined;
}

/**
 * @param {string} code - A field code.
 * @returns {string | undefined} The target of a `HYPERLINK` field with no other switch than `\l`; a bookmark starts
 * with `#`.
 * @private
 */
function codeTarget(code: string): string | undefined {
    const parts: string[] = code.trim().split('"');
    const command: string = (parts[0] as string).trim().toUpperCase().split(' ').filter((word: string): boolean => word !== '').join(' ');
    if (parts.length !== 3 || parts[2] !== '' || (command !== 'HYPERLINK' && command !== 'HYPERLINK \\L')) {
        return undefined;
    }
    return (command === 'HYPERLINK' ? '' : '#') + parts[1];
}

/**
 * The field marks and code of the `HYPERLINK` fields that open and close in one paragraph, by target and in order.
 *
 * @param {WordDocument} document - A document.
 * @returns {Object} For each target, the items of each field without its result.
 * @private
 */
function hyperlinkFields(document: WordDocument): Map<string, ParagraphItem[][]> {
    const fields: Map<string, ParagraphItem[][]> = new Map<string, ParagraphItem[][]>();
    for (const paragraph of bodyParagraphs(document)) {
        const items: ReadonlyArray<ParagraphItem> = paragraph.items.snapshot();
        items.forEach((item: ParagraphItem, start: number): void => {
            if (!(item instanceof Field) || item instanceof Hyperlink) {
                return;
            }
            const target: string | undefined = codeTarget(item.fieldCode);
            const end: number = target === undefined || item.fieldEnd === undefined ? -1 : items.indexOf(item.fieldEnd);
            const separator: number = items.slice(start, end + 1).map((part: ParagraphItem): boolean =>
                part instanceof FieldMark && part.fieldMarkType === FieldMarkType.Separator).indexOf(true);
            if (target === undefined || end < 0 || separator < 0) {
                return;
            }
            const known: ParagraphItem[][] = fields.get(target) || [];
            known.push(items.slice(start, start + separator + 1).concat([items[end as number] as ParagraphItem]));
            fields.set(target, known);
        });
    }
    return fields;
}

/**
 * DocIO reads a `w:hyperlink` as a `HYPERLINK` field, so it sees no change when the revised document states the link as
 * a field. Each such link of the original becomes the revised field around its own content.
 *
 * @param {WordDocument} original - The original document; its links are replaced.
 * @param {WordDocument} revised - The revised document; it is not changed.
 * @returns {void} Nothing is returned.
 * @private
 */
export function adoptHyperlinkFields(original: WordDocument, revised: WordDocument): void {
    const fields: Map<string, ParagraphItem[][]> = hyperlinkFields(revised);
    if (fields.size === 0) {
        return;
    }
    for (const paragraph of bodyParagraphs(original)) {
        for (const item of paragraph.items.snapshot()) {
            const target: string | undefined = item instanceof Hyperlink ? linkTarget(original, item) : undefined;
            const field: ParagraphItem[] | undefined = target === undefined ? undefined : (fields.get(target) || []).shift();
            if (field === undefined || !(item instanceof Hyperlink) || item.contentItems.length === 0) {
                continue;
            }
            const content: ParagraphItem[] = item.contentItems.map((part: ParagraphItem): ParagraphItem => part.clone());
            const marks: ParagraphItem[] = field.map((part: ParagraphItem): ParagraphItem => part.clone());
            const replacement: ParagraphItem[] = marks.slice(0, -1).concat(content, marks.slice(-1));
            let at: number = paragraph.items.indexOf(item);
            paragraph.items.remove(item);
            for (const part of replacement) {
                paragraph.items.insert(at, part);
                at += 1;
            }
        }
    }
}

/**
 * DocIO writes a `w:hyperlink` as a `HYPERLINK` field, so an inserted link stays one revision with the text around
 * it; Word splits a revision at the edges of a `w:hyperlink`. Each link whose whole content is inserted becomes such
 * a field. A deleted link stays a `w:hyperlink` that holds its deletion.
 *
 * @param {WordDocument} document - The compared document.
 * @param {RevisionMarker} marker - Records the changes.
 * @returns {void} Nothing is returned.
 * @private
 */
export function changedLinksAsFields(document: WordDocument, marker: RevisionMarker): void {
    for (const paragraph of bodyParagraphs(document)) {
        for (const item of paragraph.items.snapshot()) {
            if (!(item instanceof Hyperlink)) {
                continue;
            }
            // A copy lists its content even where the link itself no longer does.
            const content: ReadonlyArray<ParagraphItem> = item.clone().contentItems;
            // The change of a whole link is recorded on the link itself, or on everything it holds.
            const inserted: boolean = marker.hasMark(item, 'ins') ||
                content.every((part: ParagraphItem): boolean => marker.hasMark(part, 'ins'));
            const target: string | undefined = linkTarget(document, item);
            if (target === undefined || content.length === 0 || !inserted) {
                continue;
            }
            const scratch: Paragraph = new Paragraph(undefined);
            const body: Paragraph['owner'] = paragraph.owner;
            if (body === undefined) {
                continue;
            }
            body.items.add(scratch);
            const bookmark: boolean = target.charAt(0) === '#';
            scratch.appendHyperlink(bookmark ? target.slice(1) : target, ' ', bookmark ? HyperlinkType.Bookmark : HyperlinkType.WebLink);
            const marks: ParagraphItem[] = scratch.items.snapshot().slice();
            scratch.items.clear();
            body.items.remove(scratch);
            const content2: ParagraphItem[] = content.map((part: ParagraphItem): ParagraphItem => part.clone());
            // Start, code and separator, then the content of the link in place of the appended result, then the end.
            const replacement: ParagraphItem[] = marks.slice(0, 3).concat(content2, marks.slice(-1));
            let at: number = paragraph.items.indexOf(item);
            paragraph.items.remove(item);
            for (const part of replacement) {
                paragraph.items.insert(at, part);
                marker.markInserted(part, undefined);
                at += 1;
            }
        }
    }
}
