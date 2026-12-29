import { Body } from '../document/body';
import { BodyItem } from '../document/body-item';
import { Paragraph } from '../document/paragraph';
import { ParagraphItem } from '../document/paragraph-item';
import { Section } from '../document/section';
import { Break, BreakType, AbsoluteTab, Symbol as SymbolItem, TextRange, FeatureRunParagraphItem } from '../document/text-range';
import { BookmarkEnd, BookmarkStart } from '../bookmarks/index';
import { Chart } from '../charts/index';
import { Comment, CommentRangeEnd, CommentRangeStart, CommentReference } from '../comments/index';
import { BlockContentControl, InlineContentControl } from '../content-controls/index';
import { GroupShape, Shape, TextBox } from '../drawing/index';
import { Field } from '../fields/paragraph-field';
import { FieldMark, FieldMarkType } from '../fields/paragraph-field';
import { Hyperlink } from '../fields/index';
import { Picture } from '../images/index';
import { EndnoteReference, Footnote, FootnoteReference } from '../notes/index';
import { OleObject } from '../ole-object/index';
import { Table } from '../tables/index';
import { FieldPart, StoryMap, StoryObject } from './story-map';

/**
 * Characters DocIO writes into the flattened text for objects that have no text of their own.
 *
 * @private
 */
export const PLACEHOLDER: {
    readonly field: string;
    readonly bookmarkStart: string;
    readonly bookmarkEnd: string;
    readonly footnote: string;
    readonly picture: string;
    readonly commentStart: string;
    readonly commentEnd: string;
    readonly comment: string;
    readonly shape: string;
    readonly textBox: string;
    readonly ole: string;
    readonly chart: string;
    readonly symbol: string;
    readonly absoluteTab: string;
    readonly lineBreak: string;
    readonly pageBreak: string;
    readonly columnBreak: string;
    readonly table: string;
    readonly paragraphMark: string;
    readonly sectionMark: string;
} = {
    field: '\u001A',
    bookmarkStart: '\u27E6',
    bookmarkEnd: '\u27E7',
    footnote: '\u2606',
    picture: '\uE000',
    commentStart: '\u2588',
    commentEnd: '\u2591',
    comment: '\u25C7',
    shape: '\u25A0',
    textBox: '\u25AD',
    ole: '\u25A1',
    chart: '\u25CB',
    symbol: '\u2605',
    absoluteTab: '\t',
    lineBreak: '\u001B',
    pageBreak: '\f',
    columnBreak: '\v',
    table: '\u25B2',
    paragraphMark: '\r\n',
    sectionMark: '\u001C'
};

/**
 * A flattened story: its text, the object at each position and the items of each field it contains.
 *
 * @private
 */
export interface FlatStory {
    text: string;
    map: StoryMap;
}

/**
 * Items that belong to the fields of a document, by field start (DocIO `Comparison.FieldRangeItems`).
 *
 * @private
 */
export type FieldPartsMap = Map<ParagraphItem, FieldPart[]>;

/**
 * @param {ParagraphItem} item - A stored paragraph item.
 * @returns {object} The drawing a wrapper item holds, or the item itself.
 * @private
 */
export function drawingOf(item: ParagraphItem): object {
    return item instanceof FeatureRunParagraphItem ? item.value as object : item;
}

/**
 * The paragraph whose mark is the section break of a section: the last paragraph of its body.
 *
 * @param {Body} body - The section body.
 * @returns {Paragraph | undefined} The paragraph, or `undefined` when the body does not end with one.
 * @private
 */
export function sectionBreakParagraph(body: Body): Paragraph | undefined {
    const blocks: BodyItem[] = body.items.toArray();
    const last: BodyItem | undefined = blocks[blocks.length - 1];
    if (last instanceof BlockContentControl) {
        return sectionBreakParagraph(last.body);
    }
    return last instanceof Paragraph ? last : undefined;
}

/**
 * The end of a field whose paragraphs are separated by tables, which `Field.fieldEnd` does not look beyond.
 *
 * @param {Field} field - The field start.
 * @returns {FieldMark | undefined} The end of the field, when a later paragraph of the same body holds it.
 * @private
 */
function endBeyondTables(field: Field): FieldMark | undefined {
    let block: BodyItem | undefined = field.ownerParagraph;
    let depth: number = 0;
    let seen: boolean = false;
    while (block !== undefined) {
        if (block instanceof Paragraph) {
            for (const item of block.items.snapshot()) {
                if (!seen) {
                    seen = item === field;
                }
                else if (item instanceof Field) {
                    depth += 1;
                }
                else if (item instanceof FieldMark && item.fieldMarkType === FieldMarkType.End) {
                    if (depth === 0) {
                        return item;
                    }
                    depth -= 1;
                }
            }
        }
        block = seen ? block.nextSibling as BodyItem | undefined : undefined;
    }
    return undefined;
}

/**
 * Flattens bodies into text and a position to object map (DocIO `ExtractTextAndRanges`, `ProcessTextBody`,
 * `ProcessParagraph`, `ProcessParagraphItem`).
 *
 * @private
 */
/**
 * @param {SymbolItem} symbol - A symbol of a paragraph.
 * @returns {boolean} True when it follows a note reference that says its mark follows.
 * @private
 */
function isCustomNoteMark(symbol: SymbolItem): boolean {
    const paragraph: Paragraph | undefined = symbol.ownerParagraph;
    if (paragraph === undefined) {
        return false;
    }
    const before: ParagraphItem | undefined = paragraph.items.snapshot()[paragraph.items.indexOf(symbol) - 1];
    const leaf: object | undefined = before === undefined ? undefined : drawingOf(before);
    return (leaf instanceof FootnoteReference || leaf instanceof EndnoteReference) && leaf.customMarkFollows === true;
}

export class StoryExtractor {
    private breakParagraph: Paragraph | undefined;
    private readonly fieldParts: FieldPartsMap;
    private text: string = '';
    private map: StoryMap = new StoryMap();
    private fieldEnd: ParagraphItem | undefined;
    private fieldStart: ParagraphItem | undefined;
    /** Field code, separator, picture and field end of the OLE objects seen: they are part of their object. */
    private readonly oleParts: Set<object> = new Set<object>();

    /**
     * @param {FieldPartsMap} fieldParts - Receives the items of every field found.
     * @private
     */
    constructor(fieldParts: FieldPartsMap) {
        this.fieldParts = fieldParts;
    }

    /**
     * Flattens the sections of a document: every section body followed by a section mark.
     *
     * @param {ReadonlyArray<Section>} sections - The sections.
     * @returns {FlatStory} The story.
     * @private
     */
    extractSections(sections: ReadonlyArray<Section>): FlatStory {
        this.reset();
        for (let index: number = 0; index < sections.length; index++) {
            const section: Section = sections[index as number] as Section;
            // DocIO gives the paragraph that holds a section break no paragraph mark of its own: the section mark is it.
            this.breakParagraph = index < sections.length - 1 ? sectionBreakParagraph(section.body) : undefined;
            this.processBody(section.body);
            this.breakParagraph = undefined;
            if (this.fieldEnd !== undefined) {
                this.recordPart({ kind: 'sect', node: section });
                continue;
            }
            this.append(this.map, { kind: 'sect', node: section }, PLACEHOLDER.sectionMark);
        }
        return this.finish();
    }

    /**
     * Flattens one body (a header, a footer, a text box, a cell).
     *
     * @param {Body} body - The body.
     * @returns {FlatStory} The story.
     * @private
     */
    extractBody(body: Body): FlatStory {
        this.reset();
        this.processBody(body);
        return this.finish();
    }

    private reset(): void {
        this.text = '';
        this.map = new StoryMap();
        this.fieldEnd = undefined;
        this.fieldStart = undefined;
    }

    private finish(): FlatStory {
        return { text: this.text, map: this.map };
    }

    private position(): number {
        return this.text.length;
    }

    private append(map: StoryMap, object: StoryObject, text: string): void {
        map.set(this.position(), object);
        this.text += text;
    }

    private recordPart(part: FieldPart): void {
        const parts: FieldPart[] | undefined = this.fieldStart === undefined ? undefined : this.fieldParts.get(this.fieldStart);
        if (parts !== undefined) {
            parts.push(part);
        }
    }

    /**
     * Flattens one paragraph, such as the content of a hyperlink.
     *
     * @param {Paragraph} paragraph - The paragraph.
     * @returns {FlatStory} The story.
     * @private
     */
    extractParagraph(paragraph: Paragraph): FlatStory {
        this.reset();
        this.processParagraph(paragraph);
        return this.finish();
    }

    /**
     * Flattens the result of a field: the items and paragraph marks between its separator and its end. The end is
     * appended as an object of its own with a word-breaking character, so that content added after the last result word
     * goes before it.
     *
     * @param {ReadonlyArray<FieldPart>} parts - The result parts.
     * @param {ParagraphItem} end - The field end.
     * @returns {FlatStory} The story.
     * @private
     */
    extractResult(parts: ReadonlyArray<FieldPart>, end: ParagraphItem): FlatStory {
        this.reset();
        for (const part of parts) {
            if (part.kind === 'item') {
                this.processItem(part.node as ParagraphItem);
            }
            else if (part.kind === 'para') {
                this.append(this.map, part, PLACEHOLDER.paragraphMark);
            }
            else if (part.kind === 'table') {
                this.append(this.map, part, PLACEHOLDER.table);
            }
        }
        this.append(this.map, { kind: 'item', node: end }, PLACEHOLDER.paragraphMark);
        return this.finish();
    }

    private processBody(body: Body): void {
        for (const item of body.items.toArray()) {
            this.processBodyItem(item);
        }
    }

    private processBodyItem(item: BodyItem): void {
        if (item instanceof Paragraph) {
            this.processParagraph(item);
        }
        else if (item instanceof Table) {
            this.processTable(item);
        }
        else if (item instanceof BlockContentControl) {
            this.processBody(item.body);
        }
    }

    private processParagraph(paragraph: Paragraph): void {
        for (const item of paragraph.items.snapshot()) {
            this.processItem(item);
        }
        if (this.fieldEnd !== undefined) {
            this.recordPart({ kind: 'para', node: paragraph });
            return;
        }
        if (paragraph !== this.breakParagraph) {
            this.append(this.map, { kind: 'para', node: paragraph }, PLACEHOLDER.paragraphMark);
        }
    }

    private processTable(table: Table): void {
        if (this.fieldEnd !== undefined) {
            this.recordPart({ kind: 'table', node: table });
            return;
        }
        this.append(this.map, { kind: 'table', node: table }, PLACEHOLDER.table);
    }

    /**
     * A drawing read from a file is held by a wrapper item; its placeholder is that of the drawing, and the wrapper is
     * the object that is compared, marked and cloned.
     *
     * @param {ParagraphItem} item - The stored item.
     * @returns {boolean} True when the item was a drawing and has been appended.
     * @private
     */
    private appendDrawing(item: ParagraphItem): boolean {
        const leaf: object = drawingOf(item);
        let placeholder: string;
        if (leaf instanceof OleObject) {
            for (const part of leaf.ownedItems()) {
                this.oleParts.add(part);
            }
            placeholder = PLACEHOLDER.ole;
        }
        else if (leaf instanceof FootnoteReference || leaf instanceof EndnoteReference) {
            placeholder = PLACEHOLDER.footnote;
        }
        else if (leaf instanceof CommentReference) {
            placeholder = PLACEHOLDER.comment;
        }
        else if (leaf instanceof Picture) {
            placeholder = PLACEHOLDER.picture;
        }
        else if (leaf instanceof TextBox) {
            placeholder = PLACEHOLDER.textBox;
        }
        else if (leaf instanceof Shape || leaf instanceof GroupShape) {
            placeholder = PLACEHOLDER.shape;
        }
        else if (leaf instanceof Chart) {
            placeholder = PLACEHOLDER.chart;
        }
        else {
            return false;
        }
        this.append(this.map, { kind: 'item', node: item }, placeholder);
        return true;
    }

    private processItem(item: ParagraphItem): void {
        if (this.oleParts.has(item) || this.oleParts.has(drawingOf(item))) {
            return;
        }
        if (this.fieldEnd !== undefined) {
            this.recordPart({ kind: 'item', node: item });
            if (!(item instanceof FieldMark && item.fieldMarkType === FieldMarkType.End)) {
                return;
            }
        }
        if (this.appendDrawing(item)) {
            return;
        }
        if (item instanceof Field && !(item instanceof Hyperlink)) {
            this.processFieldStart(item);
        }
        else if (item instanceof Hyperlink) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.field);
        }
        else if (item instanceof FieldMark) {
            if (item === this.fieldEnd) {
                this.fieldEnd = undefined;
                this.fieldStart = undefined;
            }
        }
        else if (item instanceof BookmarkStart) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.bookmarkStart);
        }
        else if (item instanceof BookmarkEnd) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.bookmarkEnd);
        }
        else if (item instanceof Footnote) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.footnote);
        }
        else if (item instanceof TextRange) {
            const text: string = item.text;
            if (text.length > 0) {
                this.append(this.map, { kind: 'run', node: item }, text);
            }
        }
        else if (item instanceof Break) {
            this.processBreak(item);
        }
        else if (item instanceof CommentRangeStart) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.commentStart);
        }
        else if (item instanceof CommentRangeEnd) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.commentEnd);
        }
        else if (item instanceof Comment) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.comment);
        }
        else if (item instanceof InlineContentControl) {
            for (const inner of item.paragraphItems.snapshot()) {
                this.processItem(inner);
            }
        }
        // The symbol after a note reference with a custom mark is that mark, which DocIO does not compare.
        else if (item instanceof SymbolItem && !isCustomNoteMark(item)) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.symbol);
        }
        else if (item instanceof AbsoluteTab) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.absoluteTab);
        }
    }

    private processFieldStart(field: Field): void {
        const end: ParagraphItem | undefined = field.fieldEnd || endBeyondTables(field);
        this.append(this.map, { kind: 'field', node: field }, PLACEHOLDER.field);
        if (end === undefined) {
            return;
        }
        this.fieldEnd = end;
        this.fieldStart = field;
        this.fieldParts.set(field, [{ kind: 'item', node: field }]);
    }

    private processBreak(item: Break): void {
        const type: BreakType = item.breakType;
        if (type === BreakType.LineBreak || type === BreakType.TextWrappingBreak) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.lineBreak);
        }
        else if (type === BreakType.PageBreak) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.pageBreak);
        }
        else if (type === BreakType.ColumnBreak) {
            this.append(this.map, { kind: 'item', node: item }, PLACEHOLDER.columnBreak);
        }
    }
}
