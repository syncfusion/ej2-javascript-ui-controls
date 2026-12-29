import { Body } from '../document/body';
import { BodyItem } from '../document/body-item';
import { Paragraph } from '../document/paragraph';
import { ParagraphItem } from '../document/paragraph-item';
import { ParagraphItemCollection } from '../document/paragraph-item-collection';
import { HeaderFooter } from '../document/headers-footers';
import { Section } from '../document/section';
import { TextRange, Symbol as SymbolItem } from '../document/text-range';
import { WordDocument } from '../document/document';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement, serializeXml } from '../../core/xml/index';
import { PageSetup } from '../sections/index';
import { GroupShape, Shape } from '../drawing/index';
import { isWml, wmlElement, wmlAttr } from '../document/wml';
import { OpaqueParagraphItem, parseTextRangeGroup, FeatureRunParagraphItem } from '../document/text-range';
import { BookmarkEnd, BookmarkStart } from '../bookmarks/index';
import { BlockContentControl, InlineContentControl, ContentControlType, ContentControlProperties } from '../content-controls/index';
import { Field, FieldMark, FieldMarkType } from '../fields/paragraph-field';
import { Picture } from '../images/index';
import { AbstractNumbering, numberingFor, NumberingPart } from '../numbering/index';
import { OleObject } from '../ole-object/index';
import { Comment, CommentRangeEnd, CommentRangeStart, CommentReference, commentFor } from '../comments/index';
import { EndnoteReference, Footnote, FootnoteReference, FootnoteType } from '../notes/index';
import { TextBox } from '../drawing/index';
import { Chart } from '../charts/index';
import { styleCollectionFor, stylesFor, StyleCollection, parseDocxStyle, DocxStyle } from '../styles/index';
import { CharacterFormat } from '../document/character-format';
import { ParagraphStyle, Style } from '../styles/style-base';
import { DocDefaults } from '../styles/doc-defaults';
import { reviseStyles } from './style-compare';
import { adoptHyperlinkFields, changedLinksAsFields } from './hyperlink-fields';
import { Hyperlink, FormField, CheckBoxFormField, DropDownFormField } from '../fields/index';
import { chartSignature, controlsOfSameKind, drawingSignature, plainTextOf } from './entity-compare';
import { adoptTableProperties, keepTableProperties } from './table-format-compare';
import { Table, TableCell, TableRow } from '../tables/index';
import { ComparisonOptions } from './comparison-options';
import {
    adoptCharacterFormat, paragraphFormatsEqual, paragraphFormattingChildren, characterFormatsEqual, previousOfFieldParagraph, styleKey,
    formattingChildren, previousOfFieldMark
} from './format-compare';
import { RevisionMarker, RevisionStamp } from './revision-marks';
import { FlatStory, FieldPartsMap, StoryExtractor, drawingOf, sectionBreakParagraph } from './story-extract';
import { StoryEntry, StoryMap, StoryObject, objectEnd, FieldPart } from './story-map';
import {
    TextDifference, calculateJunkMatchRatio, calculateMatchRatio, compareTextsUsingLcs
} from './text-diff';

/**
 * The paragraph items the content of a `w:smartTag` stands for, nested tags included.
 *
 * @param {OpenXmlElement} element - A child of a smart tag.
 * @returns {ParagraphItem[]} The items.
 * @private
 */
function smartTagItems(element: OpenXmlElement): ParagraphItem[] {
    if (isWml(element, 'r')) {
        return parseTextRangeGroup(element, undefined, false);
    }
    if (isWml(element, 'smartTagPr')) {
        return [];
    }
    if (!isWml(element, 'smartTag')) {
        return [new OpaqueParagraphItem(element)];
    }
    const items: ParagraphItem[] = [];
    for (const child of element.children) {
        if (child.kind === 'element') {
            items.push(...smartTagItems(child));
        }
    }
    return items;
}

/**
 * Takes the text out of smart tags, which are not modeled: left in place it would not be compared (DocIO reads the
 * content of a smart tag as ordinary paragraph content).
 *
 * @param {WordDocument} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
function unwrapSmartTags(document: WordDocument): void {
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
                for (const item of block.items.snapshot()) {
                    if (item instanceof OpaqueParagraphItem && isWml(item.xml, 'smartTag')) {
                        let at: number = block.items.indexOf(item);
                        block.items.remove(item);
                        for (const child of smartTagItems(item.xml)) {
                            block.items.insert(at, child);
                            at += 1;
                        }
                    }
                }
            }
        }
    };
    for (const section of document.sections.asArray()) {
        visit(section.body.items.toArray());
        section.headersFooters.toArray().forEach((story: HeaderFooter): void => visit(story.items.toArray()));
    }
}

function isVerticalAlignment(element: OpenXmlElement): boolean {
    return element.localName === 'vAlign';
}

/**
 * The picture an embedded object shows in the text.
 *
 * @param {OleObject} object - The object.
 * @returns {Uint8Array | undefined} The result.
 * @private
 */
function previewOf(object: OleObject): Uint8Array | undefined {
    return object.olePicture === undefined ? undefined : object.olePicture.imageBytes;
}

/**
 * The size of the picture an embedded object shows: DocIO takes an object shown in another size for another object.
 *
 * @param {OleObject} object - The object.
 * @returns {string} The result.
 * @private
 */
function previewSize(object: OleObject): string {
    const picture: Picture | undefined = object.olePicture;
    return picture === undefined ? '' : picture.width.toFixed(2) + 'x' + picture.height.toFixed(2);
}

/** A text run of a field and where its text starts in the text of the field. */
interface PlacedRun {
    node: TextRange;
    start: number;
}

/** A paragraph mark inside a field, the text position it follows and whether it lies in the field code. */
interface PlacedBreak {
    paragraph: Paragraph;
    at: number;
    inCode: boolean;
}

/**
 * @param {FieldPart[]} parts - The parts of a field.
 * @returns {boolean} True when a table lies between the start and the end of the field.
 * @private
 */
function holdsTable(parts: ReadonlyArray<FieldPart>): boolean {
    return parts.some((part: FieldPart): boolean => part.kind === 'table');
}

/**
 * @param {Table} table - A table.
 * @returns {string} The text and field codes of the runs of the table, cell by cell.
 * @private
 */
function tableText(table: Table): string {
    const blockText: (block: BodyItem) => string = (block: BodyItem): string => {
        if (block instanceof Table) {
            return tableText(block);
        }
        if (block instanceof BlockContentControl) {
            return block.body.items.toArray().map(blockText).join('');
        }
        return block instanceof Paragraph ?
            block.items.snapshot().map((item: ParagraphItem): string => item instanceof TextRange ? item.text : '').join('') : '';
    };
    let text: string = '';
    for (const row of table.listRows()) {
        for (const cell of row.listCells()) {
            text += '|' + cell.items.toArray().map(blockText).join('\r');
        }
    }
    return text;
}

/**
 * The content to insert for a whole field: its items, paragraph marks, tables and section marks, in order.
 *
 * @param {FieldPart[]} parts - The parts of a revised field.
 * @returns {Incoming[]} The content.
 * @private
 */
function fieldPartsIncoming(parts: ReadonlyArray<FieldPart>): Incoming[] {
    const incoming: Incoming[] = [];
    let nodes: ParagraphItem[] = [];
    const flush: () => void = (): void => {
        if (nodes.length > 0) {
            incoming.push({ kind: 'group', nodes });
            nodes = [];
        }
    };
    for (const part of parts) {
        if (part.kind === 'item') {
            nodes.push(part.node);
        }
        else {
            flush();
            incoming.push(part);
        }
    }
    flush();
    return incoming;
}

/**
 * The text runs among the parts of a field.
 *
 * @param {ReadonlyArray<object>} parts - The parts.
 * @returns {PlacedRun[]} The result.
 * @private
 */
function placedRuns(parts: ReadonlyArray<{ node: object }>): PlacedRun[] {
    const runs: PlacedRun[] = [];
    let start: number = 0;
    for (const part of parts) {
        if (part.node instanceof TextRange && !(part.node instanceof Field)) {
            runs.push({ node: part.node, start });
            start += part.node.text.length;
        }
    }
    return runs;
}

/**
 * The paragraph marks among the parts of a field.
 *
 * @param {ReadonlyArray<object>} parts - The parts.
 * @param {number} separator - Where the field code ends among the parts.
 * @returns {PlacedBreak[]} The result.
 * @private
 */
function placedBreaks(parts: ReadonlyArray<{ node: object }>, separator: number): PlacedBreak[] {
    const marks: PlacedBreak[] = [];
    let at: number = 0;
    for (let index: number = 0; index < parts.length; index++) {
        const part: { node: object } = parts[index as number] as { node: object };
        if (part.node instanceof Paragraph) {
            marks.push({ paragraph: part.node, at, inCode: index < separator });
        }
        else if (part.node instanceof TextRange && !(part.node instanceof Field)) {
            at += part.node.text.length;
        }
    }
    return marks;
}

/**
 * The settings of a form field (`w:ffData`), as text; empty for other fields.
 *
 * @param {ParagraphItem} field - The field.
 * @returns {string} The result.
 * @private
 */
function formSettings(field: ParagraphItem): string {
    return field instanceof FormField
        ? field.buildFFDataChildren().map((element: OpenXmlElement): string => serializeXml(element)).join('') : '';
}

function isColumns(element: OpenXmlElement): boolean {
    return element.localName === 'cols';
}


/**
 * @param {object} org - What an original item holds.
 * @param {object} rev - What the revised item holds.
 * @returns {boolean} True for two objects DocIO compares as a whole: pictures, shapes, text boxes, charts, OLE objects and
 * symbols.
 * @private
 */
function isObjectOfSameKind(org: object, rev: object): boolean {
    return org.constructor === rev.constructor && (org instanceof Picture || org instanceof Shape || org instanceof TextBox ||
        org instanceof Chart || org instanceof OleObject || org instanceof SymbolItem);
}

/**
 * Section properties DocIO does not compare (`LCSCompareSectionFormat`): a change of them alone records nothing.
 */
const uncomparedSectionProperties: string[] = ['footnoteColumns', 'titlePg', 'noEndnote', 'textDirection', 'rtlGutter'];

/**
 * @param {InlineContentControl} control - A content control.
 * @returns {ParagraphItem[]} The items it holds, those of the controls inside it included.
 * @private
 */
function leafItemsOf(control: InlineContentControl): ParagraphItem[] {
    const result: ParagraphItem[] = [];
    for (const item of control.paragraphItems.snapshot()) {
        if (item instanceof InlineContentControl) {
            result.push(...leafItemsOf(item));
        }
        else {
            result.push(item);
        }
    }
    return result;
}

/**
 * DocIO reads the second of two styles of one name as `name_0`, the third as `name_1`.
 *
 * @param {WordDocument} document - The document whose styles are renamed.
 * @returns {Style[]} The renamed styles.
 * @private
 */
function nameStylesApart(document: WordDocument): Style[] {
    const renamed: Style[] = [];
    // A built-in name is the same in any letter case.
    const seen: Map<string, { name: string; count: number }> = new Map<string, { name: string; count: number }>();
    for (const style of Array.from(styleCollectionFor(document))) {
        const name: string = style.name || '';
        const first: { name: string; count: number } | undefined = seen.get(style.type + ':' + styleKey(name));
        if (first === undefined) {
            seen.set(style.type + ':' + styleKey(name), { name, count: 0 });
        }
        else {
            style.name = first.name + '_' + first.count;
            first.count += 1;
            renamed.push(style);
        }
    }
    return renamed;
}

/**
 * @param {ContentControlType} type - The type of a content control.
 * @returns {boolean} True when the control may hold other content controls.
 * @private
 */
function canHoldControls(type: ContentControlType | undefined): boolean {
    return type === undefined || type === ContentControlType.RichText || type === ContentControlType.RepeatingSection;
}

/**
 * @returns {OpenXmlElement} Page borders that draw nothing, on all four sides.
 * @private
 */
function noPageBorders(): OpenXmlElement {
    return wmlElement('pgBorders', { children: ['top', 'left', 'bottom', 'right'].map((side: string): OpenXmlElement =>
        wmlElement(side, { attributes: [wmlAttr('val', 'none'), wmlAttr('color', 'auto'), wmlAttr('sz', '0'), wmlAttr('space', '0')] })) });
}

/**
 * @param {OpenXmlElement} element - A section property.
 * @returns {boolean} True for columns that say nothing: one column with the default spacing.
 * @private
 */
function isDefaultColumns(element: OpenXmlElement): boolean {
    return element.localName === 'cols' && element.children.length === 0 && element.attributes.every((attribute: OpenXmlAttribute): boolean =>
        (attribute.localName === 'num' && attribute.value === '1') || (attribute.localName === 'space' && attribute.value === '720') ||
        attribute.localName === 'equalWidth');
}

/**
 * @param {OpenXmlElement} element - A section property.
 * @returns {boolean} True for page numbers that say nothing: decimal numbers that carry on.
 * @private
 */
function isDefaultNumbering(element: OpenXmlElement): boolean {
    return element.localName === 'pgNumType' && element.attributes.every((attribute: OpenXmlAttribute): boolean =>
        attribute.localName === 'fmt' && attribute.value === 'decimal');
}

/**
 * The section properties with a column or vertical alignment element added in its schema position.
 *
 * @param {OpenXmlElement[]} properties - The properties.
 * @param {OpenXmlElement} value - The value.
 * @returns {OpenXmlElement[]} The result.
 * @private
 */
function withPreviousValue(properties: OpenXmlElement[], value: OpenXmlElement): OpenXmlElement[] {
    const order: string[] = ['pgBorders', 'lnNumType', 'pgNumType', 'cols', 'formProt', 'vAlign', 'noEndnote', 'titlePg', 'textDirection', 'bidi', 'rtlGutter',
        'docGrid', 'printerSettings'];
    const later: string[] = order.slice(order.indexOf(value.localName) + 1);
    const at: number = properties.map((element: OpenXmlElement): boolean => later.indexOf(element.localName) >= 0).indexOf(true);
    const result: OpenXmlElement[] = properties.slice();
    result.splice(at < 0 ? result.length : at, 0, value);
    return result;
}

/**
 * The identifier a list keeps in every document it is copied to (`w:nsid`).
 *
 * @param {AbstractNumbering} list - The list.
 * @returns {string} The result.
 * @private
 */
function listIdentity(list: AbstractNumbering): string {
    return list.toOpenXml().children
        .map((child: OpenXmlChild): string => child.kind === 'element' && child.localName === 'nsid' ? serializeXml(child) : '').join('');
}

/**
 * The levels of a list, without the identifiers that differ between two saves of the same list.
 *
 * @param {AbstractNumbering} list - The list.
 * @returns {string} The result.
 * @private
 */
function listLevels(list: AbstractNumbering): string {
    return list.toOpenXml().children
        .map((child: OpenXmlChild): string => child.kind === 'element' && child.localName === 'lvl' ? serializeXml(child) : '')
        .join('').replace(/\sw:(tplc|tentative)="[^"]*"/g, '');
}

/**
 * @param {ParagraphStyle} style - A style.
 * @param {string} name - `numId` or `ilvl`.
 * @returns {number | undefined} The value the style's own `w:numPr` states.
 * @private
 */
function ownListValue(style: ParagraphStyle, name: string): number | undefined {
    const numPr: OpenXmlElement | undefined = style.readStyleNumPr();
    for (const child of numPr === undefined ? [] : numPr.children) {
        if (child.kind === 'element' && child.localName === name) {
            const value: OpenXmlAttribute | undefined = child.attributes.filter((attribute: OpenXmlAttribute): boolean =>
                attribute.localName === 'val')[0];
            return value === undefined ? undefined : Number(value.value);
        }
    }
    return undefined;
}

/** The properties of a table before and after, and whether they differ. */
interface TablePair {
    original: OpenXmlElement | undefined;
    revised: OpenXmlElement | undefined;
    changed: boolean;
}

/** The text of the paragraphs a trial build adds at the start and the end of a document it saves. */
const TRIAL_BANNER: string = 'Created with a trial version of Syncfusion Word library';

/**
 * Removes the trial banner paragraphs from the start and end of a document (DocIO `RemoveTrailVersionWatermark`):
 * they are not content, and a trial build adds them again when it saves.
 *
 * @param {WordDocument} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
function removeTrialBanners(document: WordDocument): void {
    const sections: ReadonlyArray<Section> = document.sections.asArray();
    const remove: (section: Section | undefined, last: boolean) => void = (section: Section | undefined, last: boolean): void => {
        if (section === undefined) {
            return;
        }
        const blocks: BodyItem[] = section.body.items.toArray();
        const block: BodyItem | undefined = blocks[last ? blocks.length - 1 : 0];
        if (blocks.length > 1 && block instanceof Paragraph && block.text.indexOf(TRIAL_BANNER) >= 0 &&
            !block.items.snapshot().some((item: ParagraphItem): boolean => item instanceof BookmarkStart || item instanceof BookmarkEnd)) {
            section.body.items.remove(block);
        }
    };
    remove(sections[0], false);
    remove(sections[sections.length - 1], true);
}

/**
 * Spaces at the ends of a text that does not ask to keep them (`xml:space="preserve"`) are not part of the document:
 * Word and DocIO do not read them.
 *
 * @param {WordDocument} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
function dropUnpreservedSpaces(document: WordDocument): void {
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
                for (const item of block.items.snapshot()) {
                    if (item instanceof TextRange && !(item instanceof Field) && item.hasUnkeptSpaces === true) {
                        item.text = item.text.replace(/^ +| +$/g, '');
                    }
                }
            }
        }
    };
    for (const section of document.sections.asArray()) {
        visit(section.body.items.toArray());
        for (const story of section.headersFooters.toArray()) {
            if (!story.linkToPrevious) {
                visit(story.items.toArray());
            }
        }
    }
}

/** Text a paragraph mark and a section mark leave at the end of a flattened document. */
const TRAILING_MARKER: string = '\r\n\u001C';

/**
 * Something to insert from the revised document: a slice of a run, a paragraph mark, a table or any other item.
 *
 * @private
 */
type Incoming =
    | { readonly kind: 'run'; readonly node: TextRange; readonly text: string }
    | { readonly kind: 'para'; readonly node: Paragraph }
    | { readonly kind: 'table'; readonly node: Table }
    | { readonly kind: 'sect'; readonly node: Section }
    | { readonly kind: 'group'; readonly nodes: ReadonlyArray<ParagraphItem> }
    | { readonly kind: 'item'; readonly node: ParagraphItem };

/**
 * Where inserted content goes: inside a paragraph at an item index, or between the blocks of a body.
 *
 * @private
 */
interface Cursor {
    /** The paragraph that receives inline items, or `undefined` while between blocks. */
    paragraph: Paragraph | undefined;
    /** The item index inside the paragraph. */
    index: number;
    /** True when the paragraph was created by the comparison to hold inserted items. */
    temporary: boolean;
    /** The body that receives new blocks while between blocks. */
    body: Body | undefined;
    /** The block index inside the body. */
    blockIndex: number;
}

/**
 * The item collection of a paragraph or an inline content control.
 *
 * @param {object | undefined} owner - The owner of a paragraph item.
 * @returns {ParagraphItemCollection | undefined} The collection, or `undefined` for any other owner.
 * @private
 */
function collectionOf(owner: object | undefined): ParagraphItemCollection | undefined {
    if (owner instanceof Paragraph) {
        return owner.items;
    }
    if (owner instanceof InlineContentControl) {
        return owner.paragraphItems;
    }
    return undefined;
}

/**
 * Compares two documents the way DocIO does (`WordDocument.Compare` / `LCSComparison.LCSCompare`) and records the
 * differences in the original document as tracked changes.
 *
 * @private
 */
export class DocumentComparer {
    private readonly original: WordDocument;
    private readonly revised: WordDocument;
    private readonly options: ComparisonOptions;
    private readonly marker: RevisionMarker;
    private readonly author: string;
    private readonly orgFields: FieldPartsMap = new Map();
    private readonly revFields: FieldPartsMap = new Map();
    private readonly deletedTables: Set<Table> = new Set<Table>();
    private matchedCells: boolean = false;
    /** Comments copied from the revised document, whose ranges are set once every counterpart is known. */
    private readonly addedComments: Array<{ source: Comment; comment: Comment }> = [];
    /** Original content controls whose content the revised document holds outside a control. */
    private readonly droppedControls: Set<InlineContentControl> = new Set<InlineContentControl>();
    private readonly tableHeads: Paragraph[] = [];

    /** Fields kept as they are that start in a table cell and span paragraphs. */
    private readonly cellFields: { readonly head: Paragraph; readonly parts: ReadonlyArray<FieldPart> }[] = [];
    /** The original control each item was taken out of, when that control was not kept. */
    private readonly unwrappedFrom: Map<ParagraphItem, InlineContentControl> = new Map<ParagraphItem, InlineContentControl>();
    /** The original block control each block was taken out of. */
    private readonly unwrappedBlocks: Map<BodyItem, BlockContentControl> = new Map<BodyItem, BlockContentControl>();
    /**
     * Paragraphs in which a control of another kind replaced content. As in DocIO, every later revised control of
     * such a paragraph replaces its content too.
     */
    private readonly replacedIn: Set<Paragraph> = new Set<Paragraph>();
    private readonly wrappers: Set<BlockContentControl> = new Set<BlockContentControl>();
    private textChanged: boolean = false;
    /** Revised objects that replace deleted ones and wait for the place DocIO inserts them at. */
    private pendingObjects: Incoming[] = [];
    /** The object of the compared document that stands for each revised object (its first piece, for a split run). */
    private readonly counterparts: Map<object, object> = new Map<object, object>();
    /** Every object of the original that stands for a revised one: a revised run can cover several original runs. */
    private readonly allCounterparts: Map<object, object[]> = new Map<object, object[]>();

    /**
     * @param {WordDocument} original - The document that receives the tracked changes.
     * @param {WordDocument} revised - The document the original is compared with.
     * @param {string} author - The revision author.
     * @param {Date} dateTime - The revision date.
     * @param {ComparisonOptions} options - The comparison options.
     * @private
     */
    constructor(original: WordDocument, revised: WordDocument, author: string, dateTime: Date, options: ComparisonOptions) {
        this.original = original;
        this.revised = revised;
        this.options = options;
        this.author = author;
        this.marker = new RevisionMarker(new RevisionStamp(author, dateTime, 1));
    }

    /**
     * Runs the comparison (DocIO `LCSCompare`).
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    run(): void {
        this.original.revisions.acceptAll();
        this.revised.revisions.acceptAll();
        removeTrialBanners(this.original);
        removeTrialBanners(this.revised);
        unwrapSmartTags(this.original);
        unwrapSmartTags(this.revised);
        dropUnpreservedSpaces(this.original);
        dropUnpreservedSpaces(this.revised);
        adoptHyperlinkFields(this.original, this.revised);
        const keptStyles: boolean = this.original.keepsOwnStyles;
        // Each revised list is imported once, however many paragraphs use it.
        const keptListCache: boolean = this.original.maintainImportedListCacheValue;
        this.original.maintainImportedListCacheValue = true;
        this.original.keepsOwnStyles = true;
        this.compareStyles();
        const orgSections: ReadonlyArray<Section> = this.original.sections.asArray();
        const revSections: ReadonlyArray<Section> = this.revised.sections.asArray();
        const orgStory: FlatStory = new StoryExtractor(this.orgFields).extractSections(orgSections);
        const revStory: FlatStory = new StoryExtractor(this.revFields).extractSections(revSections);
        const last: Section = orgSections[orgSections.length - 1] as Section;
        this.compareStories(orgStory, revStory, last.body, false, true);
        this.placePendingObjects(this.cursorAt(undefined, last.body));
        const pairs: number = Math.min(orgSections.length, revSections.length);
        for (let index: number = 0; index < pairs; index++) {
            this.compareHeadersAndFooters(orgSections[index as number] as Section, revSections[index as number] as Section);
        }
        this.deleteMarksBeforeTables();
        this.insertMarksOfCellFields();
        this.removeDroppedControls();
        changedLinksAsFields(this.original, this.marker);
        for (const section of revSections) {
            this.restoreContentControls(section.body);
        }
        this.keepFieldEnds();
        this.original.sections.asArray().forEach((section: Section): void => this.unlockControls(section.body.items.toArray()));
        this.joinSplitParagraphs();
        this.unwrapRewrittenControls();
        // A wholly deleted paragraph before a new control loses its mark too (DocIO `MoveItemsInParagraph`).
        for (const section of this.original.sections.asArray()) {
            const blocks: BodyItem[] = section.body.items.toArray();
            blocks.forEach((block: BodyItem, index: number): void => {
                if (block instanceof BlockContentControl && this.wrappers.has(block)) {
                    this.markDeletedAlone(blocks[index - 1]);
                }
            });
        }
        this.setCommentRanges();
        this.relinkListLevels();
        this.original.keepsOwnStyles = keptStyles;
        this.original.maintainImportedListCacheValue = keptListCache;
    }

    /**
     * A list copied from the revised document names the revised styles by their identifiers. Its levels are linked to the
     * styles of the same name in the original, which can be identified differently.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private relinkListLevels(): void {
        const known: Set<string> = new Set<string>();
        const named: Map<string, string> = new Map<string, string>();
        for (const style of Array.from(styleCollectionFor(this.original))) {
            if (style.type === 'paragraph' && style.styleId !== undefined) {
                known.add(style.styleId);
                named.set(styleKey(style.name || ''), style.styleId);
            }
        }
        const renamed: Map<string, string> = new Map<string, string>();
        for (const style of Array.from(styleCollectionFor(this.revised))) {
            const own: string | undefined = named.get(styleKey(style.name || ''));
            if (style.type === 'paragraph' && style.styleId !== undefined && own !== undefined && !known.has(style.styleId)) {
                renamed.set(style.styleId, own);
            }
        }
        if (renamed.size === 0) {
            return;
        }
        for (const list of numberingFor(this.original).abstractNumberings.slice()) {
            for (const level of list.levels.slice()) {
                const linked: string | undefined = level.paragraphStyle === undefined ? undefined : renamed.get(level.paragraphStyle);
                if (linked !== undefined) {
                    level.paragraphStyle = linked;
                }
            }
        }
    }

    /**
     * A style that both documents define keeps its name and takes the revised character formatting, recorded on the style
     * (DocIO `CompareStylesBetweenDocuments`).
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private compareStyles(): void {
        // A built-in name is the same in any letter case, but a style spelled exactly the same is the closer match: a
        // document can hold both.
        const renamed: Style[] = nameStylesApart(this.original);
        nameStylesApart(this.revised);
        const retyped: boolean = this.replaceRetypedStyles();
        const exact: Map<string, Style> = new Map<string, Style>();
        const styles: Map<string, Style> = new Map<string, Style>();
        for (const style of Array.from(styleCollectionFor(this.original))) {
            exact.set(style.type + ':' + (style.name || ''), style);
            styles.set(style.type + ':' + styleKey(style.name || ''), style);
        }
        const revisedStyles: Style[] = Array.from(styleCollectionFor(this.revised));
        const spelled: Set<string> = new Set<string>(revisedStyles.map((style: Style): string => style.type + ':' + (style.name || '')));
        const pairs: Style[][] = [];
        for (const revised of revisedStyles) {
            let original: Style | undefined = exact.get(revised.type + ':' + (revised.name || ''));
            if (original === undefined) {
                const other: Style | undefined = styles.get(revised.type + ':' + styleKey(revised.name || ''));
                // A style that another revised style names exactly belongs to that one.
                original = other !== undefined && !spelled.has(other.type + ':' + (other.name || '')) ? other : undefined;
            }
            if (original !== undefined && (revised.type === 'paragraph' || revised.type === 'character')) {
                pairs.push([original, revised]);
            }
        }
        const defaults: DocDefaults | undefined = stylesFor(this.original).docDefaults;
        // DocIO records the revised document defaults on the Normal style when it replaces a paragraph style.
        const forced: Style[] = retyped ? pairs.map((pair: Style[]): Style => pair[0] as Style)
            .filter((style: Style): boolean => style.name === 'Normal') : [];
        // DocIO records a second style of one name as changed from the style of that name.
        const copies: Map<Style, Style> = new Map<Style, Style>();
        for (const style of renamed) {
            const first: Style | undefined = exact.get(style.type + ':' + (style.name || '').replace(/_\d+$/, ''));
            if (first === undefined || (style.type !== 'paragraph' && style.type !== 'character')) {
                continue;
            }
            if (pairs.some((pair: Style[]): boolean => pair[0] === style)) {
                copies.set(style, first);
                forced.push(style);
                continue;
            }
            // With no second style of that name in the revised document, DocIO gives it the formatting of the first.
            const counterpart: Style[] | undefined = pairs.filter((pair: Style[]): boolean => pair[0] === first)[0];
            if (counterpart !== undefined) {
                pairs.push([style, counterpart[1] as Style]);
                forced.push(style);
                copies.set(style, style);
            }
        }
        reviseStyles(pairs, defaults, this.formatStamp, {
            differs: (original: ParagraphStyle, revised: ParagraphStyle): boolean => this.styleListsDiffer(original, revised),
            adopt: (original: ParagraphStyle, revised: ParagraphStyle): void => this.adoptStyleList(original, revised)
        }, forced, stylesFor(this.revised).docDefaults, copies);
        this.addNewStyles(revisedStyles, styles);
        // The revised defaults take over; a changed style keeps the old ones in its change record.
        stylesFor(this.original).replaceDocDefaults(stylesFor(this.revised).docDefaults);
    }

    /**
     * DocIO `CompareStylesBetweenDocuments`: a style only the revised document has is added to the original.
     *
     * @param {Style[]} revisedStyles - The styles of the revised document.
     * @param {Map<string, Style>} originals - The original styles by type and name.
     * @returns {void} Nothing is returned.
     * @private
     */
    private addNewStyles(revisedStyles: Style[], originals: Map<string, Style>): void {
        const target: StyleCollection = styleCollectionFor(this.original);
        for (const revised of revisedStyles) {
            if (originals.has(revised.type + ':' + styleKey(revised.name || '')) || target.getStyle(revised.styleId) !== undefined) {
                continue;
            }
            const copy: DocxStyle | undefined = parseDocxStyle(revised.toDocxStyle().serialize());
            if (copy === undefined) {
                continue;
            }
            target.addStyle(copy);
            const added: Style | undefined = target.getStyle(revised.styleId);
            if (added !== undefined) {
                // DocIO writes the literal colour of a style it adds, not the theme colour it came from.
                const snapshot: ReturnType<CharacterFormat['snapshot']> = added.characterFormat.snapshot();
                if (snapshot.textColorValue !== undefined) {
                    snapshot.textColorTheme = undefined;
                    snapshot.textColorThemeTint = undefined;
                    added.characterFormat.hydrate(snapshot);
                }
            }
            if (added instanceof ParagraphStyle && revised instanceof ParagraphStyle && ownListValue(revised, 'numId')) {
                this.adoptStyleList(added, revised);
            }
        }
    }

    /**
     * DocIO `CompareStylesBetweenDocuments`: an original custom style of the same name as a revised style of another
     * type is removed, so the revised one can take its place. What used the old one falls back to the default style.
     *
     * @returns {boolean} True when a paragraph style was removed.
     * @private
     */
    private replaceRetypedStyles(): boolean {
        const target: StyleCollection = styleCollectionFor(this.original);
        let paragraphStyle: boolean = false;
        for (const revised of Array.from(styleCollectionFor(this.revised))) {
            const named: Style[] = Array.from(target).filter((style: Style): boolean => style.name === revised.name);
            const old: Style | undefined = named[0];
            if (old === undefined || !old.customStyle || named.some((style: Style): boolean => style.type === revised.type)) {
                continue;
            }
            const id: string = old.styleId;
            const wasParagraph: boolean = old.type === 'paragraph';
            paragraphStyle = paragraphStyle || wasParagraph;
            target.remove(id);
            this.dropStyleReferences(id, wasParagraph);
        }
        return paragraphStyle;
    }

    private dropStyleReferences(id: string, paragraphStyle: boolean): void {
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
                else if (block instanceof Paragraph && paragraphStyle && block.styleId === id) {
                    block.styleId = 'Normal';
                }
                else if (block instanceof Paragraph && !paragraphStyle) {
                    for (const item of block.items.snapshot()) {
                        if (item instanceof TextRange && item.characterFormat.characterStyle === id) {
                            item.characterFormat.characterStyle = 'DefaultParagraphFont';
                        }
                    }
                    if (block.breakCharacterFormat.characterStyle === id) {
                        block.breakCharacterFormat.characterStyle = 'DefaultParagraphFont';
                    }
                }
            }
        };
        this.original.sections.asArray().forEach((section: Section): void => visit(section.body.items.toArray()));
    }

    /**
     * Whether the list of a revised style is not one the original has (DocIO `WListFormat.Compare`).
     *
     * @param {ParagraphStyle} original - The original style.
     * @param {ParagraphStyle} revised - The revised style.
     * @returns {boolean} True when the styles are in lists that differ.
     * @private
     */
    private styleListsDiffer(original: ParagraphStyle, revised: ParagraphStyle): boolean {
        // Only the list a style names itself counts, not one it inherits.
        const own: number | undefined = ownListValue(original, 'numId');
        const wanted: number | undefined = ownListValue(revised, 'numId');
        if (!own || !wanted) {
            return !own !== !wanted;
        }
        if (ownListValue(original, 'ilvl') !== ownListValue(revised, 'ilvl')) {
            return true;
        }
        const levels: (document: WordDocument, numId: number) => string | undefined =
            (document: WordDocument, numId: number): string | undefined => {
                const part: NumberingPart = numberingFor(document);
                const instance: ReturnType<NumberingPart['getNumbering']> = part.getNumbering(numId);
                const list: AbstractNumbering | undefined = instance === undefined ? undefined
                    : part.getAbstractNumbering(instance.abstractNumId);
                // A list of another identity is another list, even with the same levels (DocIO `ListStyle.Compare`).
                return list === undefined ? undefined : listIdentity(list) + listLevels(list);
            };
        return levels(this.original, own) !== levels(this.revised, wanted);
    }

    /**
     * Puts an original style in the list of the revised style, bringing that list into the original.
     *
     * @param {ParagraphStyle} original - The original style.
     * @param {ParagraphStyle} revised - The revised style.
     * @returns {void} Nothing is returned.
     * @private
     */
    private adoptStyleList(original: ParagraphStyle, revised: ParagraphStyle): void {
        const numId: number | undefined = ownListValue(revised, 'numId') || undefined;
        const source: Paragraph | undefined = this.revised.sections.asArray()[0].body.items.toArray()
            .filter((block: object): boolean => block instanceof Paragraph)[0] as Paragraph | undefined;
        // A restyled style takes a copy of the revised list, even of one that reads the same (DocIO).
        if ((numId === undefined && !this.styleListsDiffer(original, revised)) || (numId !== undefined && source === undefined)) {
            return;
        }
        if (numId === undefined || source === undefined) {
            original.writeStyleNumPr(undefined);
            return;
        }
        // A paragraph that joins the original brings its list along. An empty paragraph of the revised document stands for
        // it: a copy of the revised paragraph itself would bring another copy of each comment it holds.
        const lender: Body = this.revised.sections.asArray()[0].body;
        const lent: Paragraph = new Paragraph(undefined);
        lender.items.add(lent);
        lent.numId = numId;
        const scratch: Paragraph = lent.clone();
        lender.items.remove(lent);
        const body: Body = this.original.sections.asArray()[0].body;
        body.items.add(scratch);
        body.items.remove(scratch);
        original._setListLink(scratch.numId as number, ownListValue(revised, 'ilvl') || 0);
    }

    /**
     * Compares the six headers and footers of two sections (DocIO `CompareHeaderAndFooter`).
     *
     * @param {Section} orgSection - The original section.
     * @param {Section} revSection - The revised section.
     * @returns {void} Nothing is returned.
     * @private
     */
    private compareHeadersAndFooters(orgSection: Section, revSection: Section): void {
        const orgSlots: HeaderFooter[] = orgSection.headersFooters.toArray();
        const revSlots: HeaderFooter[] = revSection.headersFooters.toArray();
        for (let index: number = 0; index < orgSlots.length; index++) {
            const orgStory: HeaderFooter = orgSlots[index as number] as HeaderFooter;
            const revStory: HeaderFooter = revSlots[index as number] as HeaderFooter;
            const orgLinked: boolean = orgStory.linkToPrevious;
            const revLinked: boolean = revStory.linkToPrevious;
            if (orgLinked && revLinked) {
                continue;
            }
            if (orgLinked) {
                // The original takes the content it inherits, as DocIO copies the previous header or footer.
                orgStory.linkToPrevious = false;
            }
            else if (revLinked) {
                revStory.linkToPrevious = false;
            }
            if (orgStory.items.count === 0 && revStory.items.count === 0) {
                continue;
            }
            const orgFlat: FlatStory = new StoryExtractor(this.orgFields).extractBody(orgStory);
            const revFlat: FlatStory = new StoryExtractor(this.revFields).extractBody(revStory);
            this.compareStories(orgFlat, revFlat, orgStory, true);
            this.placePendingObjects(this.cursorAt(undefined, orgStory));
        }
    }

    /**
     * Compares two flattened stories and applies the differences (DocIO `ApplyRevisions`).
     *
     * @param {FlatStory} orgStory - The original story.
     * @param {FlatStory} revStory - The revised story.
     * @param {Body} lastBody - The body that receives content added after the last original object.
     * @param {boolean} inCell - True while comparing the bodies of matched table cells.
     * @param {boolean} mainStory - True for the sections of the document; content added after its last section mark
     * belongs to new sections.
     * @returns {void} Nothing is returned.
     * @private
     */
    private compareStories(orgStory: FlatStory, revStory: FlatStory, lastBody: Body, inCell: boolean, mainStory: boolean = false): void {
        let differences: TextDifference[] = compareTextsUsingLcs(orgStory.text, revStory.text);
        if (!inCell && !this.matchedCells) {
            differences = this.applyFullReplacement(orgStory.text, revStory.text, differences);
        }
        this.textChanged = this.textChanged || differences.some((difference: TextDifference): boolean => difference.type !== 'match');
        differences = this.realignTables(differences, orgStory, revStory);
        this.splitOriginalRuns(orgStory.map, revStory.map, differences);
        for (const difference of differences) {
            if (difference.type === 'addition') {
                this.processAddition(difference, orgStory.map, revStory.map, lastBody, mainStory);
            }
            else if (difference.type === 'deletion') {
                this.processDeletion(difference, orgStory.map);
            }
            else {
                this.processMatch(difference, orgStory.map, revStory.map);
            }
        }
    }

    /**
     * DocIO treats two single paragraphs that share almost nothing as fully replaced.
     *
     * @param {string} orgText - The original text.
     * @param {string} revText - The revised text.
     * @param {TextDifference[]} differences - The word differences.
     * @returns {TextDifference[]} The differences to apply.
     * @private
     */
    private applyFullReplacement(orgText: string, revText: string, differences: TextDifference[]): TextDifference[] {
        const paragraphBreaks: (text: string) => number = (text: string): number => {
            const found: RegExpMatchArray | null = text.match(/(?:\r\n)+/g);
            return found === null ? 0 : found.length;
        };
        if (paragraphBreaks(orgText) !== 1 || paragraphBreaks(revText) !== 1 ||
            orgText.indexOf('\u25B2') >= 0 || revText.indexOf('\u25B2') >= 0) {
            return differences;
        }
        const maxLength: number = Math.max(orgText.length, revText.length);
        const isShort: boolean = maxLength < 80;
        const isMedium: boolean = maxLength >= 80 && maxLength <= 200;
        const isLong: boolean = maxLength > 200;
        const matchRatio: number = calculateMatchRatio(differences, orgText.length, revText.length);
        const junkRatio: number = calculateJunkMatchRatio(differences);
        const replace: boolean = !isShort && ((isLong && (matchRatio < 0.20 || (matchRatio < 0.30 && junkRatio > 0.60))) ||
            (isMedium && (matchRatio < 0.10 || (matchRatio < 0.20 && junkRatio > 0.60))));
        if (!replace) {
            return differences;
        }
        const strip: (text: string) => string = (text: string): string =>
            text.length >= TRAILING_MARKER.length && text.slice(text.length - TRAILING_MARKER.length) === TRAILING_MARKER
                ? text.slice(0, text.length - TRAILING_MARKER.length) : text;
        const cleanOrg: string = strip(orgText);
        const cleanRev: string = strip(revText);
        return [
            { type: 'deletion', text: cleanOrg, orgPosition: 0, revisedPosition: 0 },
            { type: 'addition', text: cleanRev, orgPosition: cleanOrg.length, revisedPosition: 0 },
            { type: 'match', text: TRAILING_MARKER, orgPosition: cleanOrg.length, revisedPosition: cleanRev.length }
        ];
    }

    /**
     * Where two matched tables share no rows and an addition or deletion right after them holds the table that does,
     * DocIO compares with that one instead, so the other table is added or deleted as a whole.
     *
     * @param {TextDifference[]} differences - The word differences.
     * @param {FlatStory} orgStory - The original story.
     * @param {FlatStory} revStory - The revised story.
     * @returns {TextDifference[]} The differences to apply.
     * @private
     */
    private realignTables(differences: TextDifference[], orgStory: FlatStory, revStory: FlatStory): TextDifference[] {
        type TableAt = (story: FlatStory, position: number) => Table | undefined;
        const tableAt: TableAt = (story: FlatStory, position: number): Table | undefined => {
            const entry: StoryEntry | undefined = story.map.entryAt(position);
            return entry !== undefined && entry.object.kind === 'table' ? entry.object.node : undefined;
        };
        const unit: string = '\u25B2\r\n';
        const result: TextDifference[] = differences.slice();
        for (let index: number = 0; index + 1 < result.length; index++) {
            const match: TextDifference = result[index as number] as TextDifference;
            const next: TextDifference = result[(index + 1) as number] as TextDifference;
            const at: number = match.text.length - unit.length;
            if (match.type !== 'match' || next.type === 'match' || at < 0 || match.text.slice(at) !== unit) {
                continue;
            }
            const orgTable: Table | undefined = tableAt(orgStory, match.orgPosition + at);
            const revTable: Table | undefined = tableAt(revStory, match.revisedPosition + at);
            const added: boolean = next.type === 'addition';
            if (orgTable === undefined || revTable === undefined || this.haveSameRows(orgTable, revTable)) {
                continue;
            }
            const start: number = added ? next.revisedPosition : next.orgPosition;
            let found: number = next.text.indexOf(unit);
            while (found >= 0) {
                const other: Table | undefined = tableAt(added ? revStory : orgStory, start + found);
                if (other !== undefined && this.haveSameRows(added ? orgTable : other, added ? other : revTable)) {
                    break;
                }
                found = next.text.indexOf(unit, found + 1);
            }
            if (found < 0) {
                continue;
            }
            const orgAt: number = match.orgPosition + at;
            const revAt: number = match.revisedPosition + at;
            const moved: string = unit + next.text.slice(0, found);
            const rest: string = next.text.slice(found + unit.length);
            const parts: TextDifference[] = [];
            if (at > 0) {
                parts.push({ type: 'match', text: match.text.slice(0, at), orgPosition: match.orgPosition,
                    revisedPosition: match.revisedPosition });
            }
            parts.push({ type: next.type, text: moved, orgPosition: orgAt, revisedPosition: revAt });
            const matchOrg: number = added ? orgAt : orgAt + moved.length;
            const matchRev: number = added ? revAt + moved.length : revAt;
            parts.push({ type: 'match', text: unit, orgPosition: matchOrg, revisedPosition: matchRev });
            if (rest.length > 0) {
                parts.push({ type: next.type, text: rest, orgPosition: matchOrg + unit.length, revisedPosition: matchRev + unit.length });
            }
            result.splice(index, 2, ...parts);
        }
        return result;
    }

    private haveSameRows(left: Table, right: Table): boolean {
        const text: (table: Table) => string = (table: Table): string =>
            table.listRows().map((row: TableRow): string => this.rowText(row)).join('\n');
        return left.listRows().length === right.listRows().length && text(left) === text(right);
    }

    // ---- run splitting -------------------------------------------------------------------------------------------

    /**
     * Splits original runs at every position where a difference starts or ends, and where the revised runs of a
     * matched text start or end, so that each difference covers whole original objects.
     *
     * @param {StoryMap} orgMap - The original map.
     * @param {StoryMap} revMap - The revised map.
     * @param {TextDifference[]} differences - The differences.
     * @returns {void} Nothing is returned.
     * @private
     */
    private splitOriginalRuns(orgMap: StoryMap, revMap: StoryMap, differences: TextDifference[]): void {
        const points: { [position: number]: boolean } = {};
        for (const difference of differences) {
            const length: number = difference.text.length;
            if (difference.type !== 'addition') {
                points[difference.orgPosition] = true;
                points[difference.orgPosition + length] = true;
            }
            else {
                points[difference.orgPosition] = true;
            }
            if (difference.type === 'match') {
                const revStart: number = difference.revisedPosition;
                for (const entry of revMap.overlapping(revStart, revStart + length)) {
                    const edges: number[] = [entry.position, objectEnd(entry.object, entry.position)];
                    for (const edge of edges) {
                        if (edge > revStart && edge < revStart + length) {
                            points[difference.orgPosition + (edge - revStart)] = true;
                        }
                    }
                }
            }
        }
        const positions: number[] = Object.keys(points).map((key: string): number => Number(key))
            .sort((a: number, b: number): number => a - b);
        for (const position of positions) {
            const entry: StoryEntry | undefined = orgMap.entryAt(position);
            if (entry !== undefined && entry.position < position && entry.object.kind === 'run') {
                this.splitRun(orgMap, entry, position);
            }
        }
    }

    private splitRun(map: StoryMap, entry: StoryEntry, position: number): void {
        const object: StoryObject = entry.object;
        if (object.kind !== 'run') {
            return;
        }
        const run: TextRange = object.node;
        const offset: number = position - entry.position;
        const text: string = run.text;
        const tail: TextRange = run.clone();
        const collection: ParagraphItemCollection | undefined = collectionOf(run.owner);
        if (collection === undefined) {
            return;
        }
        // The text of a detached item cannot change, so the copy joins the paragraph first.
        collection.insert(collection.indexOf(run) + 1, tail);
        tail.text = text.slice(offset);
        run.text = text.slice(0, offset);
        map.set(position, { kind: 'run', node: tail });
    }

    // ---- additions -----------------------------------------------------------------------------------------------

    private processAddition(difference: TextDifference, orgMap: StoryMap, revMap: StoryMap, lastBody: Body, mainStory: boolean): void {
        const start: number = difference.revisedPosition;
        const end: number = start + difference.text.length;
        const incoming: Incoming[] = this.collectIncoming(revMap, start, end);
        if (incoming.length === 0) {
            return;
        }
        const anchor: StoryEntry | undefined = orgMap.firstAtOrAfter(difference.orgPosition);
        if (anchor === undefined && mainStory) {
            this.appendSections(incoming);
            return;
        }
        this.insertIncoming(this.cursorAt(anchor, lastBody), incoming);
    }

    /**
     * Content added after the last section mark of the original belongs to new sections (DocIO
     * `AddItemsEndofOriginalDocument`): the original's last section gets an inserted empty paragraph to end it, each
     * revised section follows it, and the last one keeps the page setup and the last paragraph of the original, with the
     * changes from the revised ones recorded.
     *
     * @param {Incoming[]} incoming - The added content.
     * @returns {void} Nothing is returned.
     * @private
     */
    private appendSections(incoming: Incoming[]): void {
        const sections: ReadonlyArray<Section> = this.original.sections.asArray();
        const last: Section = sections[sections.length - 1] as Section;
        const marks: number[] = incoming.map((item: Incoming, at: number): number => item.kind === 'sect' ? at : -1)
            .filter((at: number): boolean => at >= 0);
        if (marks.length === 0) {
            this.insertIncoming({ paragraph: undefined, index: 0, temporary: false, body: last.body,
                blockIndex: last.body.items.count }, incoming);
            return;
        }
        const kept: Section = last.clone();
        kept.body.items.clear();
        const keptParagraph: Paragraph | undefined = sectionBreakParagraph(last.body);
        const first: Section = (incoming[marks[0] as number] as { node: Section }).node;
        const revSections: ReadonlyArray<Section> = this.revised.sections.asArray();
        const before: Section | undefined = revSections[revSections.indexOf(first) - 1];
        if (before !== undefined && before.body.items.count > 1 && keptParagraph !== undefined) {
            this.marker.turnParagraphMarkInserted(keptParagraph);
        }
        const empty: Paragraph = new Paragraph(undefined);
        last.body.items.add(empty);
        this.marker.turnParagraphMarkInserted(empty);
        // The original's last section ends where the revised one before the added sections ends, so it takes its setup.
        if (before !== undefined) {
            const setup: PageSetup = last.pageSetup as PageSetup;
            const revised: PageSetup = before.pageSetup as PageSetup;
            setup.restoreFrom(revised, this.sectionProperties(setup).concat(this.sectionProperties(revised))
                .map((element: OpenXmlElement): string => element.localName));
        }
        let start: number = 0;
        for (let index: number = 0; index < marks.length; index++) {
            const at: number = marks[index as number] as number;
            const revised: Section = (incoming[at as number] as { node: Section }).node;
            const final: boolean = index === marks.length - 1;
            const section: Section = final ? kept : revised.clone();
            if (!final) {
                section.body.items.clear();
            }
            this.original.sections.add(section);
            const cursor: Cursor = { paragraph: undefined, index: 0, temporary: false, body: section.body, blockIndex: 0 };
            let content: Incoming[] = incoming.slice(start, at);
            const revisedEnd: Paragraph | undefined = sectionBreakParagraph(revised.body);
            if (!final) {
                this.insertIncoming(cursor, content);
                if (revisedEnd !== undefined) {
                    this.insertParagraphMark(cursor, revisedEnd);
                }
            }
            else {
                // The last mark of the document stays the original's.
                if (content.length > 0 && (content[content.length - 1] as Incoming).kind === 'para') {
                    content = content.slice(0, content.length - 1);
                }
                const end: Paragraph = new Paragraph(undefined);
                section.body.items.add(end);
                if (keptParagraph !== undefined) {
                    end.styleId = keptParagraph.styleId;
                }
                this.insertIncoming({ paragraph: end, index: 0, temporary: false, body: undefined, blockIndex: 0 }, content);
                if (revisedEnd !== undefined) {
                    this.compareParagraphs(sectionBreakParagraph(section.body) as Paragraph, revisedEnd);
                }
                this.compareSections(section, revised);
                this.compareHeadersAndFooters(section, revised);
            }
            start = at + 1;
        }
    }

    /**
     * DocIO deletes the end of the document from one paragraph mark earlier: the marks that end the last section kept
     * are deleted, and the document's last mark stays.
     *
     * @param {number} start - Where the deletion starts in the original text.
     * @param {number} end - Where it ends.
     * @param {StoryMap} orgMap - The original map.
     * @returns {void} Nothing is returned.
     * @private
     */
    private moveDeletedEndMark(start: number, end: number, orgMap: StoryMap): void {
        const sections: ReadonlyArray<Section> = this.original.sections.asArray();
        const lastSection: Section = sections[sections.length - 1] as Section;
        const before: StoryEntry | undefined = orgMap.entryAt(start - 1);
        const final: StoryEntry | undefined = orgMap.entryAt(end - 1);
        if (before === undefined || before.object.kind !== 'sect' || final === undefined || final.object.kind !== 'sect' ||
            final.object.node !== lastSection) {
            return;
        }
        const last: Paragraph | undefined = sectionBreakParagraph(lastSection.body);
        if (last === undefined) {
            return;
        }
        this.marker.keepParagraphMark(last);
        for (const block of before.object.node.body.items.toArray().slice(-2)) {
            if (block instanceof Paragraph) {
                this.marker.markParagraphMarkDeleted(block);
            }
        }
    }

    private collectIncoming(revMap: StoryMap, start: number, end: number): Incoming[] {
        const result: Incoming[] = [];
        for (const entry of revMap.overlapping(start, end)) {
            const object: StoryObject = entry.object;
            if (object.kind === 'run') {
                const from: number = Math.max(start, entry.position) - entry.position;
                const to: number = Math.min(end, objectEnd(object, entry.position)) - entry.position;
                result.push({ kind: 'run', node: object.node, text: object.node.text.slice(from, to) });
            }
            else if (entry.position < start) {
                continue;
            }
            else if (object.kind === 'para') {
                result.push({ kind: 'para', node: object.node });
            }
            else if (object.kind === 'table') {
                result.push({ kind: 'table', node: object.node });
            }
            else if (object.kind === 'sect') {
                result.push({ kind: 'sect', node: object.node });
            }
            else if (object.kind === 'field') {
                result.push(this.fieldIncoming(object.node));
            }
            else if (object.kind === 'item') {
                result.push({ kind: 'item', node: object.node });
            }
        }
        return result;
    }

    /**
     * A field is inserted as a group: its items are cloned together and the clones are inserted last to first, because
     * the import of the field start reads the field result that follows it.
     *
     * @param {ParagraphItem} field - The field start of the revised document.
     * @returns {Incoming} The items of the field.
     * @private
     */
    private fieldIncoming(field: ParagraphItem): Incoming {
        const parts: ReadonlyArray<{ kind: string; node: object }> | undefined = this.revFields.get(field);
        if (parts === undefined) {
            return { kind: 'item', node: field };
        }
        const nodes: ParagraphItem[] = [];
        for (const part of parts) {
            if (part.node instanceof ParagraphItem) {
                nodes.push(part.node);
            }
        }
        return { kind: 'group', nodes };
    }

    private cursorAt(anchor: StoryEntry | undefined, lastBody: Body): Cursor {
        const gap: (body: Body, index: number) => Cursor = (body: Body, index: number): Cursor =>
            ({ paragraph: undefined, index: 0, temporary: false, body, blockIndex: index });
        if (anchor === undefined) {
            return gap(lastBody, lastBody.items.count);
        }
        const object: StoryObject = anchor.object;
        if (object.kind === 'para') {
            return { paragraph: object.node, index: object.node.items.count, temporary: false, body: undefined, blockIndex: 0 };
        }
        if (object.kind === 'table') {
            const body: Body | undefined = object.node.ownerTextBody;
            return body === undefined ? gap(lastBody, lastBody.items.count) : gap(body, body.items.indexOf(object.node));
        }
        if (object.kind === 'sect') {
            const paragraph: Paragraph | undefined = this.isInnerSection(this.original, object.node)
                ? sectionBreakParagraph(object.node.body) : undefined;
            return paragraph === undefined ? gap(object.node.body, object.node.body.items.count)
                : { paragraph, index: paragraph.items.count, temporary: false, body: undefined, blockIndex: 0 };
        }
        return this.cursorBefore(object.node);
    }

    /**
     * @param {ParagraphItem} item - An item of the original document.
     * @returns {Cursor} A cursor that inserts before the item, or before the content control that holds it.
     * @private
     */
    private cursorBefore(item: ParagraphItem): Cursor {
        let target: ParagraphItem = item;
        let owner: object | undefined = target.owner;
        while (owner !== undefined && !(owner instanceof Paragraph)) {
            if (!(owner instanceof InlineContentControl)) {
                break;
            }
            target = owner;
            owner = target.owner;
        }
        const paragraph: Paragraph | undefined = owner instanceof Paragraph ? owner : undefined;
        if (paragraph === undefined) {
            return { paragraph: undefined, index: 0, temporary: false, body: undefined, blockIndex: 0 };
        }
        return { paragraph, index: paragraph.items.indexOf(target), temporary: false, body: undefined, blockIndex: 0 };
    }

    private cursorAfter(item: ParagraphItem): Cursor {
        const cursor: Cursor = this.cursorBefore(item);
        cursor.index += 1;
        return cursor;
    }

    private placePendingObjects(cursor: Cursor): void {
        if (this.pendingObjects.length > 0) {
            this.insertIncoming(cursor, []);
        }
    }

    private insertIncoming(cursor: Cursor, incoming: Incoming[]): void {
        // Waiting objects go in front of whatever is inserted next.
        const waiting: Incoming[] = this.pendingObjects;
        this.pendingObjects = [];
        for (const item of waiting.concat(incoming)) {
            if (item.kind === 'item' && this.insertReferencedEntity(cursor, item.node)) {
                continue;
            }
            if (item.kind === 'run' || item.kind === 'item') {
                const copy: ParagraphItem = item.node.clone();
                this.insertItem(cursor, copy, item.kind === 'run' ? item.text : undefined);
                this.adoptPicture(item.node, copy);
                this.recordCounterpart(item.node, copy);
            }
            else if (item.kind === 'para') {
                this.insertParagraphMark(cursor, item.node);
            }
            else if (item.kind === 'sect') {
                this.insertSectionMark(cursor, item.node);
            }
            else if (item.kind === 'group') {
                this.insertGroup(cursor, item.nodes);
            }
            else {
                this.insertTable(cursor, item.node);
            }
        }
        if (cursor.temporary && cursor.paragraph !== undefined) {
            this.marker.markParagraphMarkInserted(cursor.paragraph);
        }
    }

    /**
     * Gives an inserted picture, or the picture of an inserted OLE object, its own image part in the original document.
     *
     * @param {ParagraphItem} source - The revised item.
     * @param {ParagraphItem} copy - The inserted copy.
     * @returns {void} Nothing is returned.
     * @private
     */
    private adoptPicture(source: ParagraphItem, copy: ParagraphItem): void {
        const from: object = drawingOf(source);
        const to: object = drawingOf(copy);
        // A clone of an item inside a content control does not always bring its image, and its relationship id means
        // something else, or nothing, in the original document. This does nothing for a picture that already has it.
        if (to instanceof Picture) {
            to.adoptCloneBytes(this.original);
            return;
        }
        if (!(from instanceof OleObject && to instanceof OleObject)) {
            return;
        }
        const bytes: Uint8Array | undefined = from.olePicture === undefined ? undefined : from.olePicture.imageBytes;
        if (bytes !== undefined && to.olePicture !== undefined) {
            to.olePicture.adoptBytes(this.original, bytes);
        }
    }

    /**
     * Footnotes, endnotes and comments live in parts of their own, so a copy of the reference is not enough: a new note
     * or comment is created in the original document and the revised content copied into it.
     *
     * @param {Cursor} cursor - The cursor.
     * @param {ParagraphItem} source - The revised item.
     * @returns {boolean} True when the item was one of these and has been handled.
     * @private
     */
    private insertReferencedEntity(cursor: Cursor, source: ParagraphItem): boolean {
        const leaf: object = drawingOf(source);
        // The range marks of a comment are set with the comment.
        if (leaf instanceof CommentRangeStart || leaf instanceof CommentRangeEnd) {
            return true;
        }
        const note: Body | undefined = this.noteBody(leaf);
        if (note !== undefined) {
            const endnote: boolean = leaf instanceof EndnoteReference ||
                (leaf instanceof Footnote && leaf.footnoteType === FootnoteType.Endnote);
            this.placeAppended(cursor, (paragraph: Paragraph): void => {
                const added: Footnote = paragraph.appendFootnote(endnote ? FootnoteType.Endnote : FootnoteType.Footnote);
                this.copyBlocks(note, added.body);
                this.markBodyContent(added.body, 'ins');
            }, true);
            return true;
        }
        const comment: Comment | undefined = this.commentOf(leaf, this.revised);
        if (comment !== undefined) {
            this.insertCommentCopy(cursor, comment);
            return true;
        }
        return false;
    }

    private insertCommentCopy(cursor: Cursor, source: Comment): void {
        // DocIO does not track comments: the revised comment is simply added.
        this.placeAppended(cursor, (paragraph: Paragraph): void => {
            const added: Comment = paragraph.appendComment('');
            this.copyBlocks(source.textBody, added.textBody);
            added.format.user = source.format.user === '' ? this.author : source.format.user;
            added.format.userInitials = source.format.userInitials;
            added.format.dateTime = source.format.dateTime;
            this.addedComments.push({ source, comment: added });
        }, false);
    }

    private placeAppended(cursor: Cursor, append: (paragraph: Paragraph) => void, tracked: boolean): void {
        const paragraph: Paragraph = this.ensureParagraph(cursor);
        const before: number = paragraph.items.count;
        append(paragraph);
        const added: number = paragraph.items.count - before;
        for (let index: number = 0; index < added; index++) {
            paragraph.items.moveItemInternal(before + index, cursor.index);
            const stored: ReadonlyArray<ParagraphItem> = paragraph.items.snapshot();
            if (tracked) {
                this.marker.markInserted(stored[cursor.index] as ParagraphItem, stored[cursor.index - 1]);
            }
            cursor.index += 1;
        }
    }

    private copyBlocks(source: Body, target: Body): void {
        target.items.clear();
        for (const block of source.items.toArray()) {
            if (block instanceof Paragraph || block instanceof Table) {
                target.items.add(block.clone());
            }
        }
    }

    private noteBody(leaf: object): Body | undefined {
        if (leaf instanceof FootnoteReference || leaf instanceof EndnoteReference) {
            return leaf.note.body;
        }
        return leaf instanceof Footnote ? leaf.body : undefined;
    }

    private commentOf(leaf: object, document: WordDocument): Comment | undefined {
        if (leaf instanceof CommentReference) {
            return commentFor(document, leaf.commentId);
        }
        return leaf instanceof Comment ? leaf : undefined;
    }

    private setCommentRanges(): void {
        for (const added of this.addedComments) {
            for (const item of added.source.commentedItems) {
                const node: ParagraphItem | undefined = this.counterparts.get(item) as ParagraphItem | undefined;
                if (node !== undefined) {
                    added.comment.addCommentedItem(node);
                }
            }
        }
    }

    private insertGroup(cursor: Cursor, nodes: ReadonlyArray<ParagraphItem>): void {
        const paragraph: Paragraph = this.ensureParagraph(cursor);
        const start: number = cursor.index;
        const copies: ParagraphItem[] = nodes.map((node: ParagraphItem): ParagraphItem => node.clone());
        for (let index: number = copies.length - 1; index >= 0; index--) {
            paragraph.items.insert(start, copies[index as number] as ParagraphItem);
        }
        cursor.index = start + copies.length;
        for (let index: number = 0; index < copies.length; index++) {
            const before: ParagraphItem | undefined = start > 0 ? paragraph.items[start - 1] : undefined;
            const previous: ParagraphItem | undefined = index > 0 ? copies[index - 1] : before;
            this.marker.markInserted(copies[index as number] as ParagraphItem, previous);
        }
    }

    private ensureParagraph(cursor: Cursor): Paragraph {
        if (cursor.paragraph !== undefined) {
            return cursor.paragraph;
        }
        const body: Body = cursor.body as Body;
        const paragraph: Paragraph = new Paragraph(undefined);
        body.items.insert(cursor.blockIndex, paragraph);
        cursor.paragraph = paragraph;
        cursor.index = 0;
        cursor.temporary = true;
        return paragraph;
    }

    private insertItem(cursor: Cursor, item: ParagraphItem, text?: string): void {
        const paragraph: Paragraph = this.ensureParagraph(cursor);
        const collection: ParagraphItemCollection = paragraph.items;
        collection.insert(cursor.index, item);
        if (text !== undefined && item instanceof TextRange && item.text !== text) {
            item.text = text;
        }
        const previous: ParagraphItem | undefined = cursor.index > 0 ? collection[cursor.index - 1] : undefined;
        const leaf: object = drawingOf(item);
        // An OLE object brings its field code, separator, picture and field end with it.
        cursor.index += leaf instanceof OleObject ? 1 + leaf.ownedItems().length : 1;
        // DocIO does not mark bookmarks as inserted.
        if (!(item instanceof BookmarkStart || item instanceof BookmarkEnd)) {
            this.marker.markInserted(item, previous);
        }
    }

    /**
     * Inserts an inserted paragraph mark: the items before the cursor move to a new paragraph that has the revised
     * paragraph's properties and the inserted mark, and the original paragraph keeps its mark (DocIO `SplitParagraph`).
     *
     * @param {Cursor} cursor - The cursor.
     * @param {Paragraph} template - The revised paragraph that holds the mark.
     * @param {boolean} tracked - False when the break is not recorded.
     * @returns {void} Nothing is returned.
     * @private
     */
    private insertParagraphMark(cursor: Cursor, template: Paragraph, tracked: boolean = true): Paragraph | undefined {
        const head: Paragraph = template.clone();
        this.recordCounterpart(template, head);
        if (cursor.paragraph === undefined) {
            (cursor.body as Body).items.insert(cursor.blockIndex, head);
            head.items.clear();
            cursor.blockIndex += 1;
            this.marker.markParagraphMarkInserted(head);
            return head;
        }
        const current: Paragraph = cursor.paragraph;
        const body: Body | undefined = current.owner;
        if (body === undefined) {
            return undefined;
        }
        const at: number = body.items.indexOf(current);
        body.items.insert(at, head);
        head.items.clear();
        current.items.moveLeadingTo(cursor.index, head.items);
        if (tracked) {
            this.marker.markParagraphMarkInserted(head);
        }
        if (cursor.temporary) {
            // The temporary paragraph held only inserted items: it has served as the head.
            body.items.remove(current);
            cursor.paragraph = undefined;
            cursor.temporary = false;
            cursor.body = body;
            cursor.blockIndex = body.items.indexOf(head) + 1;
            return head;
        }
        cursor.index = 0;
        return head;
    }

    /**
     * Inserts a section break: the blocks before the cursor move to a new section that has the page setup of the revised
     * section, and the original section keeps the rest (DocIO `SplitSection`).
     *
     * @param {Cursor} cursor - The cursor.
     * @param {Section} template - The revised section that ends at the break.
     * @returns {void} Nothing is returned.
     * @private
     */
    private insertSectionMark(cursor: Cursor, template: Section): void {
        const breakParagraph: Paragraph | undefined = sectionBreakParagraph(template.body);
        if (breakParagraph !== undefined) {
            this.insertParagraphMark(cursor, breakParagraph);
        }
        let body: Body | undefined;
        let blockIndex: number = 0;
        if (cursor.paragraph !== undefined) {
            body = cursor.paragraph.owner;
            blockIndex = body === undefined ? 0 : body.items.indexOf(cursor.paragraph);
        }
        else {
            body = cursor.body;
            blockIndex = cursor.blockIndex;
        }
        const sections: ReadonlyArray<Section> = this.original.sections.asArray();
        const current: Section | undefined = sections.filter((section: Section): boolean => section.body === body)[0];
        if (body === undefined || current === undefined) {
            return;
        }
        const head: Section = template.clone();
        head.body.items.clear();
        this.original.sections.insertExisting(sections.indexOf(current), head);
        const moving: BodyItem[] = body.items.toArray().slice(0, blockIndex);
        for (const block of moving) {
            body.items.remove(block);
        }
        for (const block of moving) {
            head.body.items.add(block);
        }
        if (cursor.paragraph === undefined) {
            cursor.blockIndex = 0;
        }
    }

    private insertTable(cursor: Cursor, template: Table): void {
        const current: Paragraph | undefined = cursor.paragraph;
        if (current !== undefined && (cursor.temporary || cursor.index > 0)) {
            const head: Paragraph | undefined = this.insertParagraphMark(cursor, current);
            if (head !== undefined) {
                this.tableHeads.push(head);
            }
        }
        // What follows the table in the revised document starts the paragraph the table is inserted before.
        const following: Paragraph | undefined = cursor.paragraph;
        if (following !== undefined) {
            const owner: Body | undefined = following.owner;
            if (owner === undefined) {
                return;
            }
            cursor.body = owner;
            cursor.blockIndex = owner.items.indexOf(following);
        }
        const copy: Table = template.clone();
        this.recordCounterpart(template, copy);
        const body: Body = cursor.body as Body;
        body.items.insert(cursor.blockIndex, copy);
        cursor.blockIndex += 1;
        this.markTableInserted(copy);
    }

    /**
     * DocIO records the mark of a paragraph whose whole text was deleted, and that an inserted table now follows, as
     * deleted rather than inserted. The text is only known to be deleted once everything is compared.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private deleteMarksBeforeTables(): void {
        for (const head of this.tableHeads) {
            const content: ParagraphItem[] = head.items.snapshot().filter((item: ParagraphItem): boolean =>
                !(item instanceof TextRange && item.text === ''));
            if (content.length > 0 && content.every((item: ParagraphItem): boolean => this.marker.hasMark(item, 'del'))) {
                this.marker.turnParagraphMarkDeleted(head);
            }
        }
    }

    /**
     * DocIO puts the compared result of a field in a table cell back by replacing it, which records the mark of the
     * paragraph the field starts in as inserted, when the field spans paragraphs and its formatting changed.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private insertMarksOfCellFields(): void {
        for (const field of this.cellFields) {
            const restyled: boolean = field.parts.some((part: FieldPart): boolean =>
                (part.kind === 'item' && ((part.node instanceof TextRange && !(part.node instanceof Field)) || part.node instanceof FieldMark) &&
                    part.node.characterFormat.snapshot().rPrExtra
                        .some((element: OpenXmlElement): boolean => isWml(element, 'rPrChange'))) ||
                (part.kind === 'para' && part.node !== field.head && part.node.paragraphFormat.snapshot().pPrExtra
                    .some((element: OpenXmlElement): boolean => isWml(element, 'pPrChange'))));
            if (restyled) {
                this.marker.turnParagraphMarkInserted(field.head);
            }
        }
    }

    private markTableInserted(table: Table): void {
        for (const row of table.listRows()) {
            this.markRowInserted(row);
        }
    }

    private markRowInserted(row: TableRow): void {
        this.marker.markRowInserted(row);
        for (const cell of row.listCells()) {
            this.markBodyContent(cell, 'ins');
        }
    }

    private markRowDeleted(row: TableRow): void {
        this.marker.markRowDeleted(row);
        for (const cell of row.listCells()) {
            this.markBodyContent(cell, 'del');
        }
    }

    private markBodyContent(body: Body, kind: 'ins' | 'del'): void {
        for (const item of body.items.toArray()) {
            this.markBlock(item, kind);
        }
    }

    private markBlock(block: BodyItem, kind: 'ins' | 'del'): void {
        if (block instanceof Paragraph) {
            const items: ParagraphItem[] = block.items.snapshot();
            for (let index: number = 0; index < items.length; index++) {
                const item: ParagraphItem = items[index as number] as ParagraphItem;
                const previous: ParagraphItem | undefined = index > 0 ? items[index - 1] : undefined;
                if (item instanceof BookmarkStart || item instanceof BookmarkEnd) {
                    continue;
                }
                if (kind === 'ins') {
                    this.marker.markInserted(item, previous);
                }
                else {
                    this.marker.markDeleted(item, previous);
                }
            }
            if (kind === 'ins') {
                this.marker.markParagraphMarkInserted(block);
            }
            else {
                this.marker.markParagraphMarkDeleted(block);
            }
        }
        else if (block instanceof Table) {
            for (const row of block.listRows()) {
                if (kind === 'ins') {
                    this.markRowInserted(row);
                }
                else {
                    this.markRowDeleted(row);
                }
            }
        }
        else if (block instanceof BlockContentControl) {
            this.markBodyContent(block.body, kind);
        }
    }

    // ---- deletions -----------------------------------------------------------------------------------------------

    private processDeletion(difference: TextDifference, orgMap: StoryMap): void {
        const start: number = difference.orgPosition;
        const end: number = start + difference.text.length;
        for (const entry of orgMap.overlapping(start, end)) {
            if (entry.position < start) {
                continue;
            }
            this.deleteObject(entry.object);
        }
        this.moveDeletedEndMark(start, end, orgMap);
    }

    private deleteObject(object: StoryObject): void {
        if (object.kind === 'run') {
            this.deleteItem(object.node);
        }
        else if (object.kind === 'para') {
            this.marker.markParagraphMarkDeleted(object.node);
        }
        else if (object.kind === 'table') {
            this.deletedTables.add(object.node);
            for (const row of object.node.listRows()) {
                this.markRowDeleted(row);
            }
        }
        else if (object.kind === 'field') {
            const parts: ReadonlyArray<{ kind: string; node: object }> | undefined = this.orgFields.get(object.node);
            if (parts === undefined) {
                this.deleteItem(object.node);
                return;
            }
            for (const part of parts) {
                if (part.node instanceof ParagraphItem) {
                    this.deleteItem(part.node);
                }
                else if (part.node instanceof Paragraph) {
                    this.marker.markParagraphMarkDeleted(part.node);
                }
                else if (part.node instanceof Table) {
                    for (const row of part.node.listRows()) {
                        this.markRowDeleted(row);
                    }
                }
            }
        }
        else if (object.kind === 'item') {
            this.deleteItem(object.node);
        }
        else if (object.kind === 'sect' && this.isInnerSection(this.original, object.node)) {
            const paragraph: Paragraph | undefined = sectionBreakParagraph(object.node.body);
            if (paragraph !== undefined) {
                this.marker.markParagraphMarkDeleted(paragraph);
            }
        }
    }

    private isInnerSection(document: WordDocument, section: Section): boolean {
        const sections: ReadonlyArray<Section> = document.sections.asArray();
        return sections.indexOf(section) < sections.length - 1;
    }

    private deleteItem(item: ParagraphItem): void {
        // DocIO does not mark bookmarks as deleted.
        if (item instanceof BookmarkStart || item instanceof BookmarkEnd) {
            return;
        }
        const leaf: object = drawingOf(item);
        // DocIO keeps the comments of the original document.
        if (leaf instanceof CommentReference || leaf instanceof Comment ||
            leaf instanceof CommentRangeStart || leaf instanceof CommentRangeEnd) {
            return;
        }
        const note: Body | undefined = this.noteBody(leaf);
        if (note !== undefined) {
            this.markBodyContent(note, 'del');
        }
        const collection: ParagraphItemCollection | undefined = collectionOf(item.owner);
        const at: number = collection === undefined ? -1 : collection.indexOf(item);
        const previous: ParagraphItem | undefined = collection !== undefined && at > 0 ? collection[at - 1] : undefined;
        this.marker.markDeleted(item, previous);
    }

    // ---- matches -------------------------------------------------------------------------------------------------

    private processMatch(difference: TextDifference, orgMap: StoryMap, revMap: StoryMap): void {
        const start: number = difference.orgPosition;
        const end: number = start + difference.text.length;
        for (const entry of orgMap.overlapping(start, end)) {
            if (entry.position < start) {
                continue;
            }
            const revEntry: StoryEntry | undefined = revMap.entryAt(difference.revisedPosition + (entry.position - start));
            if (revEntry === undefined) {
                continue;
            }
            this.matchObjects(entry.object, revEntry.object);
        }
    }

    private matchObjects(org: StoryObject, rev: StoryObject): void {
        this.recordCounterpart(rev.node, org.node);
        this.noteDroppedControl(org, rev);
        if (org.kind === 'run' && rev.kind === 'run') {
            this.compareRuns(org.node, rev.node);
        }
        else if (org.kind === 'para' && rev.kind === 'para') {
            const count: number = org.node.items.count;
            this.placePendingObjects({ paragraph: org.node, index: count, temporary: false, body: undefined, blockIndex: 0 });
            this.compareParagraphs(org.node, rev.node);
        }
        else if (org.kind === 'table' && rev.kind === 'table') {
            this.compareTables(org.node, rev.node);
        }
        else if (org.kind === 'field' && rev.kind === 'field') {
            this.compareFields(org.node, rev.node);
        }
        else if (org.kind === 'item' && rev.kind === 'item') {
            const waiting: number = this.pendingObjects.length;
            this.compareItems(org.node, rev.node);
            if (waiting > 0 && this.pendingObjects.length === waiting &&
                isObjectOfSameKind(drawingOf(org.node), drawingOf(rev.node))) {
                this.placePendingObjects(this.cursorBefore(org.node));
            }
        }
        else if (org.kind === 'sect' && rev.kind === 'sect') {
            const orgBreak: Paragraph | undefined = sectionBreakParagraph(org.node.body);
            const revBreak: Paragraph | undefined = sectionBreakParagraph(rev.node.body);
            const inner: boolean = this.isInnerSection(this.original, org.node) && this.isInnerSection(this.revised, rev.node);
            if (inner && orgBreak !== undefined && revBreak !== undefined) {
                // DocIO compares no formatting of a paragraph that ends an inner section: it only takes them as each
                // other's counterpart.
                this.recordCounterpart(revBreak, orgBreak);
            }
            this.compareSections(org.node, rev.node);
        }
        else if (org.kind === 'run' || org.kind === 'item' || org.kind === 'field') {
            // Different kinds of object share a placeholder: replace the original with the revised one.
            this.replaceItem(org, rev);
        }
    }

    private replaceItem(org: StoryObject, rev: StoryObject): void {
        if (!(org.node instanceof ParagraphItem)) {
            return;
        }
        const deleted: ParagraphItem = org.node;
        this.deleteObject(org);
        // DocIO deletes a changed object where it is and inserts the revised one at the next place it reaches.
        if (org.kind === 'item' && rev.kind === 'item' && isObjectOfSameKind(drawingOf(org.node), drawingOf(rev.node))) {
            this.pendingObjects.push({ kind: 'item', node: rev.node });
            return;
        }
        if (rev.kind === 'field') {
            this.insertIncoming(this.cursorAfter(this.lastItemOf(org)), [this.fieldIncoming(rev.node)]);
        }
        else if (rev.kind === 'run' || rev.kind === 'item') {
            // DocIO puts a note of the other type before the one it deletes.
            const cursor: Cursor = this.noteBody(drawingOf(rev.node as ParagraphItem)) === undefined
                ? this.cursorAfter(this.lastItemOf(org)) : this.cursorBefore(deleted);
            // A note or a comment is made anew: a copy of its reference alone would name one that does not exist.
            if (!this.insertReferencedEntity(cursor, rev.node as ParagraphItem)) {
                const copy: ParagraphItem = (rev.node as ParagraphItem).clone();
                this.insertItem(cursor, copy);
                this.adoptPicture(rev.node as ParagraphItem, copy);
            }
        }
    }

    private lastItemOf(object: StoryObject): ParagraphItem {
        const node: object = object.node;
        let last: ParagraphItem = node as ParagraphItem;
        const parts: ReadonlyArray<{ kind: string; node: object }> | undefined = object.kind === 'field' ? this.orgFields.get(object.node) : undefined;
        if (parts !== undefined) {
            for (const part of parts) {
                if (part.node instanceof ParagraphItem) {
                    last = part.node;
                }
            }
        }
        return last;
    }

    private compareRuns(org: TextRange, rev: TextRange): void {
        if (org.text.trim() !== '' && this.pendingObjects.length > 0) {
            this.placePendingObjects(this.cursorBefore(org));
        }
        const scratch: TextRange = this.importRun(org, rev);
        const previous: ReturnType<typeof adoptCharacterFormat> = adoptCharacterFormat(org.characterFormat, scratch.characterFormat);
        if (previous !== undefined && this.options.detectFormatChanges) {
            this.marker.markRunFormatChange(org, previous);
        }
    }

    /**
     * Whether the original has a list that looks like the list of a revised paragraph (DocIO `HasEquivalentStyle`). Both
     * documents can give different lists the same numbering id.
     *
     * @param {Paragraph} paragraph - The revised paragraph.
     * @returns {boolean} True when the paragraph has no list or the original has an equivalent one.
     * @private
     */
    private knowsList(paragraph: Paragraph): boolean {
        if (paragraph.numId === undefined || paragraph.numId < 1) {
            return true;
        }
        const source: NumberingPart = numberingFor(this.revised);
        const instance: ReturnType<NumberingPart['getNumbering']> = source.getNumbering(paragraph.numId);
        const list: AbstractNumbering | undefined = instance === undefined ? undefined
            : source.getAbstractNumbering(instance.abstractNumId);
        if (list === undefined) {
            return true;
        }
        // As for a style, a list of another identity is another list (DocIO `ListStyle.Compare`).
        const wanted: string = listIdentity(list) + listLevels(list);
        const target: NumberingPart = numberingFor(this.original);
        const own: ReturnType<NumberingPart['getNumbering']> = target.getNumbering(paragraph.numId);
        const current: AbstractNumbering | undefined = own === undefined ? undefined
            : target.getAbstractNumbering(own.abstractNumId);
        return current === undefined || listIdentity(current) + listLevels(current) === wanted;
    }

    /**
     * Copies the revised run into the original document so that its styles reach the original, and returns the copy.
     *
     * @param {TextRange} org - An original run.
     * @param {TextRange} rev - The revised run.
     * @returns {TextRange} The copy, which belongs to the original document.
     * @private
     */
    private importRun(org: TextRange, rev: TextRange): TextRange {
        const copy: TextRange = rev.clone();
        const collection: ParagraphItemCollection | undefined = collectionOf(org.owner);
        if (collection !== undefined) {
            // The copy joins the original paragraph so that the import hooks run; it is removed again.
            collection.add(copy);
            collection.remove(copy);
        }
        return copy;
    }

    private compareParagraphs(org: Paragraph, rev: Paragraph): void {
        if (this.marker.hasParagraphMarkChange(org, 'ins')) {
            return;
        }
        this.compareParagraphMarks(org, rev);
        const equal: boolean = paragraphFormatsEqual(org, rev, this.original, this.revised) && this.knowsList(rev);
        const restated: boolean = equal && this.options.detectFormatChanges && this.restatesCellStyle(org, rev);
        if (equal && !restated) {
            return;
        }
        const previous: ReturnType<typeof paragraphFormattingChildren> = paragraphFormattingChildren(org);
        const body: Body | undefined = org.owner;
        const scratch: Paragraph = rev.clone();
        if (body !== undefined) {
            // The copy joins the original body so that the import hooks bring in styles and lists; it is removed again.
            body.items.add(scratch);
            scratch.items.clear();
            body.items.remove(scratch);
        }
        org.paragraphFormat.hydrate(scratch.paragraphFormat.snapshot());
        org.styleId = restated || org.styleId === rev.styleId ? org.styleId : scratch.styleId;
        org.numId = scratch.numId;
        org.listLevel = scratch.listLevel;
        if (!this.options.detectFormatChanges) {
            return;
        }
        if (!this.holdsUnchangedField(org)) {
            // DocIO records the restated style of a cell paragraph without the style in the previous formatting.
            this.marker.markParagraphFormatChange(org, restated ? previous.filter((element: OpenXmlElement): boolean =>
                !isWml(element, 'pStyle')) : previous);
            return;
        }
        const recorded: OpenXmlElement[] | undefined =
            previousOfFieldParagraph(previous, paragraphFormattingChildren(org), stylesFor(this.original).docDefaults);
        if (recorded !== undefined) {
            this.marker.markParagraphFormatChange(org, recorded);
        }
    }

    /**
     * DocIO records a change of formatting, although nothing differs, for a paragraph in a table cell that follows
     * another one of the same style there when the two documents give that style different identifiers.
     *
     * @param {Paragraph} org - The original paragraph.
     * @param {Paragraph} rev - The revised paragraph, with the same formatting.
     * @returns {boolean} True when DocIO records such a change.
     * @private
     */
    private restatesCellStyle(org: Paragraph, rev: Paragraph): boolean {
        const body: Body | undefined = org.owner;
        if (org.styleId === undefined || org.styleId === rev.styleId || !(body instanceof TableCell)) {
            return false;
        }
        const blocks: ReadonlyArray<object> = body.items.toArray();
        return blocks.slice(0, blocks.indexOf(org)).some((block: object): boolean =>
            block instanceof Paragraph && block.styleId === org.styleId);
    }

    /**
     * @param {Paragraph} paragraph - A paragraph of the original.
     * @returns {boolean} True when the paragraph holds a field with a result that the comparison kept as it was.
     * @private
     */
    private holdsUnchangedField(paragraph: Paragraph): boolean {
        return paragraph.items.snapshot().some((item: ParagraphItem): boolean => {
            const separates: boolean = (item instanceof FieldMark && item.fieldMarkType === FieldMarkType.Separator) ||
                (item instanceof Field && item.isSimpleFieldSource);
            return separates && !this.marker.hasMark(item, 'ins') && !this.marker.hasMark(item, 'del');
        });
    }

    /**
     * Compares the character formatting of two paragraph marks (DocIO `BreakCharacterFormat`). As DocIO does, the mark of
     * a paragraph that starts a field and holds its separator takes the revised formatting without recording it.
     *
     * @param {Paragraph} org - The original paragraph.
     * @param {Paragraph} rev - The revised paragraph.
     * @returns {void} Nothing is returned.
     * @private
     */
    private compareParagraphMarks(org: Paragraph, rev: Paragraph): void {
        const previous: OpenXmlElement[] | undefined = adoptCharacterFormat(org.breakCharacterFormat, rev.breakCharacterFormat);
        if (previous !== undefined && this.options.detectFormatChanges && !this.startsField(org)) {
            this.marker.markFormatChange(org.breakCharacterFormat, this.isInsideField(org)
                ? previousOfFieldMark(previous, formattingChildren(org.breakCharacterFormat)) : previous);
        }
    }

    /**
     * @param {Paragraph} paragraph - A paragraph of the original.
     * @returns {boolean} True when the paragraph mark is part of a field.
     * @private
     */
    private isInsideField(paragraph: Paragraph): boolean {
        return Array.from(this.orgFields.values()).some((parts: FieldPart[]): boolean =>
            parts.some((part: FieldPart): boolean => part.node === paragraph));
    }

    /**
     * @param {Paragraph} paragraph - A paragraph of the original.
     * @returns {boolean} True when the paragraph starts a field outside any other field and holds where its result begins.
     * @private
     */
    private startsField(paragraph: Paragraph): boolean {
        const fields: [ParagraphItem, FieldPart[]][] = Array.from(this.orgFields.entries());
        const within: (node: object) => boolean = (node: object): boolean => fields.some((other: [ParagraphItem, FieldPart[]]): boolean =>
            other[0] !== node && other[0].ownerParagraph !== paragraph &&
            other[1].some((part: FieldPart): boolean => part.node === node));
        return !within(paragraph) && fields.some((field: [ParagraphItem, FieldPart[]]): boolean =>
            field[0].ownerParagraph === paragraph && !within(field[0]) &&
            ((field[0] instanceof Field && field[0].isSimpleFieldSource) || field[1].some((part: FieldPart, at: number): boolean =>
                at === this.separatorIndex(field[1]) && part.kind === 'item' && part.node.ownerParagraph === paragraph)));
    }

    private keepCellField(org: ParagraphItem, parts: ReadonlyArray<FieldPart>): void {
        const head: object | undefined = org.owner;
        if (head instanceof Paragraph && head.owner instanceof TableCell &&
            parts.some((part: FieldPart): boolean => part.kind === 'para' && part.node !== head)) {
            this.cellFields.push({ head: head, parts: parts });
        }
    }

    private compareFields(org: ParagraphItem, rev: ParagraphItem): void {
        const orgParts: ReadonlyArray<FieldPart> | undefined = this.orgFields.get(org);
        const revParts: ReadonlyArray<FieldPart> | undefined = this.revFields.get(rev);
        if (orgParts === undefined || revParts === undefined) {
            return;
        }
        // A field whose code holds tables cannot be compared piece by piece: another code makes it another field (DocIO).
        // So does a field that gains or loses its separator, whatever its code. Form check boxes and drop-downs do not (DocIO).
        const simple: boolean = [org, rev].some((item: ParagraphItem): boolean => item instanceof Field && item.isSimpleFieldSource);
        const separatorIgnored: boolean = simple || org instanceof CheckBoxFormField || org instanceof DropDownFormField;
        const rewritten: boolean = (!separatorIgnored && (this.separatorIndex(orgParts) < 0) !== (this.separatorIndex(revParts) < 0)) ||
            ((holdsTable(orgParts) || holdsTable(revParts)) && this.codeSignature(orgParts) !== this.codeSignature(revParts));
        if (!rewritten && formSettings(org) === formSettings(rev) && this.compareFieldLayout(org, orgParts, revParts)) {
            this.keepCellField(org, orgParts);
            return;
        }
        // A form field with other settings is another form field, whatever its result shows (DocIO).
        if (!rewritten && formSettings(org) === formSettings(rev) &&
            (this.compareFieldResults(org, orgParts, revParts) || this.fieldSignature(orgParts) === this.fieldSignature(revParts))) {
            this.keepCellField(org, orgParts);
            return;
        }
        // A changed field is deleted and the revised field inserted after it.
        this.deleteObject({ kind: 'field', node: org });
        let lastItem: ParagraphItem | undefined;
        for (const part of orgParts) {
            if (part.node instanceof ParagraphItem) {
                lastItem = part.node;
            }
        }
        if (lastItem === undefined) {
            return;
        }
        // A field that spans paragraphs or tables is inserted with them.
        const blocks: boolean = revParts.some((part: FieldPart): boolean => part.kind !== 'item');
        this.insertIncoming(this.cursorAfter(lastItem), blocks ? fieldPartsIncoming(revParts) : [this.fieldIncoming(rev)]);
    }

    /**
     * @param {FieldPart[]} parts - The parts of a field.
     * @returns {string} The field code, with the text of the tables it holds.
     * @private
     */
    private codeSignature(parts: ReadonlyArray<FieldPart>): string {
        const code: ReadonlyArray<FieldPart> = parts.slice(0, this.separatorIndex(parts) + 1);
        return code.map((part: FieldPart): string =>
            part.node instanceof Table ? '<table>' + tableText(part.node) : this.fieldSignature([part])).join('');
    }

    /**
     * Records what differs inside fields that hold the same text: the formatting of the field code, and where the
     * paragraphs break. The field itself stays.
     *
     * @param {ParagraphItem} org - The start of the original field.
     * @param {FieldPart[]} orgParts - The parts of the original field.
     * @param {FieldPart[]} revParts - The parts of the revised field.
     * @returns {boolean} True when the paragraph breaks differ, which leaves nothing else to compare.
     * @private
     */
    private compareFieldLayout(org: ParagraphItem, orgParts: ReadonlyArray<FieldPart>, revParts: ReadonlyArray<FieldPart>): boolean {
        const code: (parts: ReadonlyArray<FieldPart>) => ReadonlyArray<FieldPart> =
            (parts: ReadonlyArray<FieldPart>): ReadonlyArray<FieldPart> => parts.slice(0, this.separatorIndex(parts) + 1);
        const text: (parts: ReadonlyArray<FieldPart>) => string = (parts: ReadonlyArray<FieldPart>): string =>
            this.fieldSignature(parts).split('<para>').join('');
        const sameText: boolean = text(orgParts) === text(revParts);
        const breaks: boolean = sameText && this.fieldSignature(orgParts) !== this.fieldSignature(revParts);
        if (!breaks && (this.separatorIndex(orgParts) < 0 || text(code(orgParts)) !== text(code(revParts)))) {
            return false;
        }
        const compared: (parts: ReadonlyArray<FieldPart>) => ReadonlyArray<FieldPart> =
            breaks ? (parts: ReadonlyArray<FieldPart>): ReadonlyArray<FieldPart> => parts : code;
        const orgRuns: PlacedRun[] = placedRuns(compared(orgParts));
        const revRuns: PlacedRun[] = placedRuns(compared(revParts));
        const orgBreaks: PlacedBreak[] = placedBreaks(compared(orgParts), this.separatorIndex(orgParts));
        const revBreaks: PlacedBreak[] = placedBreaks(compared(revParts), this.separatorIndex(revParts));
        // The original runs are cut where the revised runs start and where a paragraph break is added.
        revRuns.map((run: PlacedRun): number => run.start).concat(revBreaks.map((mark: PlacedBreak): number => mark.at))
            .forEach((position: number): void => this.splitPlacedRun(orgRuns, position, this.orgFields.get(org)));
        if (this.options.detectFormatChanges) {
            for (const run of orgRuns) {
                const match: PlacedRun | undefined = revRuns.filter((other: PlacedRun): boolean =>
                    other.start <= run.start && other.start + other.node.text.length >= run.start + run.node.text.length)[0];
                if (match !== undefined && !characterFormatsEqual(run.node.characterFormat, match.node.characterFormat)) {
                    this.compareRuns(run.node, match.node);
                }
            }
        }
        if (!breaks) {
            return false;
        }
        // The field code is not shown, so its paragraphs follow the revised document without a record (DocIO).
        for (const mark of orgBreaks) {
            if (revBreaks.some((other: PlacedBreak): boolean => other.at === mark.at)) {
                continue;
            }
            if (mark.inCode) {
                this.joinWithNext(mark.paragraph);
            }
            else {
                this.marker.markParagraphMarkDeleted(mark.paragraph);
            }
        }
        for (const mark of revBreaks) {
            if (orgBreaks.some((other: PlacedBreak): boolean => other.at === mark.at)) {
                continue;
            }
            const next: PlacedRun | undefined = orgRuns.filter((run: PlacedRun): boolean => run.start === mark.at)[0];
            if (next !== undefined) {
                this.insertParagraphMark(this.cursorBefore(next.node), mark.paragraph, !mark.inCode);
            }
        }
        return true;
    }

    /**
     * Moves the content of a paragraph to the start of the following one and removes it, without a record.
     *
     * @param {Paragraph} paragraph - The paragraph.
     * @returns {void} Nothing is returned.
     * @private
     */
    private joinWithNext(paragraph: Paragraph): void {
        const body: Body | undefined = paragraph.owner;
        if (body === undefined) {
            return;
        }
        const next: BodyItem | undefined = body.items.toArray()[body.items.indexOf(paragraph) + 1];
        if (!(next instanceof Paragraph)) {
            return;
        }
        paragraph.items.snapshot().forEach((item: ParagraphItem, index: number): void => {
            paragraph.items.remove(item);
            next.items.insert(index, item);
        });
        body.items.remove(paragraph);
    }

    /**
     * @param {PlacedRun[]} runs - The runs of a field, which gain the new run.
     * @param {number} position - Where in the text of the field a run has to start.
     * @param {FieldPart[] | undefined} parts - The parts of the field, which gain the new run too.
     * @returns {void} Nothing is returned.
     * @private
     */
    private splitPlacedRun(runs: PlacedRun[], position: number, parts: FieldPart[] | undefined): void {
        for (let index: number = 0; index < runs.length; index++) {
            const run: PlacedRun = runs[index as number] as PlacedRun;
            const offset: number = position - run.start;
            const text: string = run.node.text;
            const collection: ParagraphItemCollection | undefined = collectionOf(run.node.owner);
            if (offset <= 0 || offset >= text.length || collection === undefined) {
                continue;
            }
            const tail: TextRange = run.node.clone();
            // The text of a detached item cannot change, so the copy joins the paragraph first.
            collection.insert(collection.indexOf(run.node) + 1, tail);
            tail.text = text.slice(offset);
            run.node.text = text.slice(0, offset);
            runs.splice(index + 1, 0, { node: tail, start: position });
            if (parts !== undefined) {
                const at: number = parts.map((part: FieldPart): object => part.node).indexOf(run.node);
                parts.splice(at + 1, 0, { kind: 'item', node: tail });
            }
            return;
        }
    }

    /**
     * DocIO `CompareFieldResult`: two fields with the same code keep the field and have their results compared word by
     * word. A table of contents whose entries changed is replaced as a whole.
     *
     * @param {ParagraphItem} org - The original field start.
     * @param {ReadonlyArray<FieldPart>} orgParts - The original field.
     * @param {ReadonlyArray<FieldPart>} revParts - The revised field.
     * @returns {boolean} True when the results have been compared.
     * @private
     */
    private compareFieldResults(org: ParagraphItem, orgParts: ReadonlyArray<FieldPart>, revParts: ReadonlyArray<FieldPart>): boolean {
        const orgAt: number = this.separatorIndex(orgParts);
        const revAt: number = this.separatorIndex(revParts);
        const paragraph: Paragraph | undefined = org.ownerParagraph;
        const body: Body | undefined = paragraph === undefined ? undefined : paragraph.ownerTextBody;
        if (orgAt < 0 || revAt < 0 || body === undefined) {
            return false;
        }
        const code: string = this.fieldSignature(orgParts.slice(0, orgAt));
        if (code !== this.fieldSignature(revParts.slice(0, revAt))) {
            return false;
        }
        const isContents: boolean = code.replace('<field>', '').trim().indexOf('TOC') === 0;
        if (isContents && this.fieldSignature(orgParts) !== this.fieldSignature(revParts)) {
            return false;
        }
        const result: (parts: ReadonlyArray<FieldPart>, at: number) => FieldPart[] =
            (parts: ReadonlyArray<FieldPart>, at: number): FieldPart[] => parts.slice(at + 1, parts.length - 1);
        const end: (parts: ReadonlyArray<FieldPart>) => ParagraphItem =
            (parts: ReadonlyArray<FieldPart>): ParagraphItem => (parts[parts.length - 1] as FieldPart).node as ParagraphItem;
        this.compareStories(new StoryExtractor(this.orgFields).extractResult(result(orgParts, orgAt), end(orgParts)),
                            new StoryExtractor(this.revFields).extractResult(result(revParts, revAt), end(revParts)), body, true);
        return true;
    }

    private separatorIndex(parts: ReadonlyArray<FieldPart>): number {
        let depth: number = 0;
        for (let index: number = 0; index < parts.length; index++) {
            const node: object = (parts[index as number] as FieldPart).node;
            if (node instanceof Field) {
                depth += 1;
            }
            else if (node instanceof FieldMark && node.fieldMarkType === FieldMarkType.End) {
                depth -= 1;
            }
            else if (node instanceof FieldMark && depth === 1) {
                return index;
            }
        }
        return -1;
    }

    private fieldSignature(parts: ReadonlyArray<{ kind: string; node: object }>): string {
        let signature: string = '';
        for (const part of parts) {
            // A missing separator of a field without a result is not a change.
            if (part.node instanceof FieldMark && part.node.fieldMarkType === FieldMarkType.Separator) {
                continue;
            }
            // A field start is a TextRange whose text is its result, which is compared through the result parts.
            if (part.node instanceof Field) {
                signature += '<field>';
            }
            else if (part.node instanceof TextRange) {
                signature += part.node.text;
            }
            // Another bookmark target makes another link: a table of contents holding it is another field (DocIO).
            else if (part.node instanceof Hyperlink) {
                signature += '<link ' + String(part.node.anchor) + ' ' + part.node.runs.map((run: TextRange): string => run.text).join('') + '>';
            }
            else {
                signature += '<' + part.kind + '>';
            }
        }
        return signature;
    }

    private compareItems(org: ParagraphItem, rev: ParagraphItem): void {
        const orgLeaf: object = drawingOf(org);
        const revLeaf: object = drawingOf(rev);
        const orgNote: Body | undefined = this.noteBody(orgLeaf);
        const revNote: Body | undefined = this.noteBody(revLeaf);
        const orgComment: Comment | undefined = this.commentOf(orgLeaf, this.original);
        const revComment: Comment | undefined = this.commentOf(revLeaf, this.revised);
        if (orgComment !== undefined && revComment !== undefined) {
            // DocIO keeps both comments when their text differs.
            if (plainTextOf(orgComment.textBody) !== plainTextOf(revComment.textBody)) {
                this.insertCommentCopy(this.cursorAfter(org), revComment);
            }
        }
        else if (orgLeaf.constructor !== revLeaf.constructor) {
            this.replaceItem({ kind: 'item', node: org }, { kind: 'item', node: rev });
        }
        // A picture, or the picture of an OLE object, in a run formatted otherwise is another picture (DocIO).
        else if ((orgLeaf instanceof Picture || orgLeaf instanceof OleObject) &&
            org instanceof FeatureRunParagraphItem && rev instanceof FeatureRunParagraphItem &&
            !characterFormatsEqual(org.characterFormat, rev.characterFormat)) {
            this.replaceItem({ kind: 'item', node: org }, { kind: 'item', node: rev });
        }
        else if (orgLeaf instanceof OleObject && revLeaf instanceof OleObject &&
            (!this.sameBytes(orgLeaf.nativeData, revLeaf.nativeData) ||
                !this.sameBytes(previewOf(orgLeaf), previewOf(revLeaf)) || previewSize(orgLeaf) !== previewSize(revLeaf))) {
            this.replaceItem({ kind: 'item', node: org }, { kind: 'item', node: rev });
        }
        else if (orgNote !== undefined && revNote !== undefined) {
            this.compareBodies(orgNote, revNote);
        }
        else if (orgLeaf instanceof SymbolItem && revLeaf instanceof SymbolItem) {
            if (orgLeaf.font !== revLeaf.font || orgLeaf.char !== revLeaf.char) {
                this.replaceItem({ kind: 'item', node: org }, { kind: 'item', node: rev });
            }
        }
        else if (orgLeaf instanceof Picture && revLeaf instanceof Picture) {
            if (!this.sameBytes(orgLeaf.imageBytes, revLeaf.imageBytes) || drawingSignature(org) !== drawingSignature(rev)) {
                this.replaceItem({ kind: 'item', node: org }, { kind: 'item', node: rev });
            }
        }
        else if (orgLeaf instanceof Chart && revLeaf instanceof Chart) {
            if (orgLeaf.chartType !== revLeaf.chartType || orgLeaf.chartTitle !== revLeaf.chartTitle ||
                orgLeaf.width !== revLeaf.width || orgLeaf.height !== revLeaf.height ||
                chartSignature(orgLeaf) !== chartSignature(revLeaf)) {
                this.replaceItem({ kind: 'item', node: org }, { kind: 'item', node: rev });
            }
        }
        else if (orgLeaf instanceof TextBox && revLeaf instanceof TextBox) {
            if (drawingSignature(org) !== drawingSignature(rev)) {
                this.replaceItem({ kind: 'item', node: org }, { kind: 'item', node: rev });
            }
            else {
                this.compareBodies(orgLeaf.textBody, revLeaf.textBody);
            }
        }
        else if (orgLeaf instanceof Hyperlink && revLeaf instanceof Hyperlink) {
            this.compareHyperlinks(orgLeaf, revLeaf);
        }
        else if (orgLeaf instanceof Shape && revLeaf instanceof Shape && !(orgLeaf instanceof GroupShape)) {
            // DocIO does not compare group shapes: the original group is kept.
            this.compareShapes(org, rev, orgLeaf, revLeaf);
        }
    }

    private compareBodies(org: Body, rev: Body): void {
        const orgStory: FlatStory = new StoryExtractor(this.orgFields).extractBody(org);
        const revStory: FlatStory = new StoryExtractor(this.revFields).extractBody(rev);
        this.compareNestedStories(orgStory, revStory, org, false);
    }

    /**
     * A text body inside an object is compared on its own: it does not take the objects waiting outside it.
     *
     * @param {FlatStory} orgStory - The text of the original body.
     * @param {FlatStory} revStory - The text of the revised body.
     * @param {Body} body - The original body.
     * @param {boolean} inCell - True for a table cell.
     * @returns {void} Nothing is returned.
     * @private
     */
    private compareNestedStories(orgStory: FlatStory, revStory: FlatStory, body: Body, inCell: boolean): void {
        const waiting: Incoming[] = this.pendingObjects;
        this.pendingObjects = [];
        this.compareStories(orgStory, revStory, body, inCell);
        this.placePendingObjects(this.cursorAt(undefined, body));
        this.pendingObjects = waiting;
    }

    /**
     * DocIO compares a hyperlink as the HYPERLINK field it stands for: another target replaces the link, other text is
     * compared word by word inside it.
     *
     * @param {Hyperlink} org - The original link.
     * @param {Hyperlink} rev - The revised link.
     * @returns {void} Nothing is returned.
     * @private
     */
    private compareHyperlinks(org: Hyperlink, rev: Hyperlink): void {
        const replace: () => void = (): void => this.replaceItem({ kind: 'item', node: org }, { kind: 'item', node: rev });
        if (org.anchor !== rev.anchor || org.uri !== rev.uri || org.docLocation !== rev.docLocation) {
            replace();
            return;
        }
        const paragraph: Paragraph | undefined = org.ownerParagraph;
        const body: Body | undefined = paragraph === undefined ? undefined : paragraph.ownerTextBody;
        if (body === undefined) {
            return;
        }
        const scratch: (link: Hyperlink) => Paragraph = (link: Hyperlink): Paragraph => {
            const copy: Paragraph = new Paragraph(undefined);
            body.items.add(copy);
            for (const item of link.contentItems) {
                copy.items.add(item.clone());
            }
            return copy;
        };
        const orgContent: Paragraph = scratch(org);
        const revContent: Paragraph = scratch(rev);
        this.compareStories(new StoryExtractor(this.orgFields).extractParagraph(orgContent),
                            new StoryExtractor(this.revFields).extractParagraph(revContent), body, false);
        const result: ReadonlyArray<ParagraphItem> = orgContent.items.snapshot().slice();
        orgContent.items.clear();
        body.items.remove(orgContent);
        body.items.remove(revContent);
        if (!org.replaceContentInternal(result)) {
            replace();
        }
    }

    /**
     * DocIO `CompareAndApplyRevisonsForShapes`: a shape whose geometry or formatting changed is deleted and the revised
     * one inserted; otherwise the text inside the two shapes is compared.
     *
     * @param {ParagraphItem} orgItem - The original item.
     * @param {ParagraphItem} revItem - The revised item.
     * @param {Shape} org - The original shape.
     * @param {Shape} rev - The revised shape.
     * @returns {void} Nothing is returned.
     * @private
     */
    private compareShapes(orgItem: ParagraphItem, revItem: ParagraphItem, org: Shape, rev: Shape): void {
        const orgXml: string = serializeXml(org.toOpenXml());
        const revXml: string = serializeXml(rev.toOpenXml());
        if (this.shapeSignature(orgXml) !== this.shapeSignature(revXml)) {
            this.replaceItem({ kind: 'item', node: orgItem }, { kind: 'item', node: revItem });
            return;
        }
        if (orgXml.indexOf('txbxContent') < 0 || revXml.indexOf('txbxContent') < 0) {
            return;
        }
        const orgStory: FlatStory = new StoryExtractor(this.orgFields).extractBody(org.textBody);
        const revStory: FlatStory = new StoryExtractor(this.revFields).extractBody(rev.textBody);
        this.compareNestedStories(orgStory, revStory, org.textBody, true);
    }

    /**
     * @param {string} xml - The serialized shape.
     * @returns {string} The shape without its text and without the identifiers that differ between saves.
     * @private
     */
    private shapeSignature(xml: string): string {
        return xml
            // A part saved with indentation holds the same shape.
            .replace(/>\s+</g, '><')
            // The fallback for older applications is not what is compared (DocIO reads the drawing).
            .replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '')
            .replace(/<[\w:]*txbxContent[\s>][\s\S]*<\/[\w:]*txbxContent>/g, '')
            .replace(/\s[\w:]*(anchorId|editId|spid|gfxdata)="[^"]*"/g, '')
            .replace(/(<[\w:]*docPr\b[^>]*?)\sid="[^"]*"/g, '$1')
            // Nor the name a shape was given: DocIO does not compare it.
            .replace(/(<[\w:]*docPr\b[^>]*?)\sname="[^"]*"/g, '$1');
    }

    /**
     * Compares the page setup of two matched sections (DocIO `CompareAndApplySectionFormatChanges`).
     *
     * @param {Section} org - The original section.
     * @param {Section} rev - The revised section.
     * @returns {void} Nothing is returned.
     * @private
     */
    private compareSections(org: Section, rev: Section): void {
        const orgSections: ReadonlyArray<Section> = this.original.sections.asArray();
        const revSections: ReadonlyArray<Section> = this.revised.sections.asArray();
        // DocIO does not compare the last section of one document with an inner section of the other.
        if ((orgSections.indexOf(org) === orgSections.length - 1) !== (revSections.indexOf(rev) === revSections.length - 1)) {
            return;
        }
        const orgSetup: PageSetup = org.pageSetup as PageSetup;
        const revSetup: PageSetup = rev.pageSetup as PageSetup;
        const previous: OpenXmlElement[] = this.sectionProperties(orgSetup);
        const next: OpenXmlElement[] = this.sectionProperties(revSetup);
        const text: (elements: OpenXmlElement[]) => string = (elements: OpenXmlElement[]): string =>
            serializeXml(wmlElement('sectPr', { children: elements.filter((element: OpenXmlElement): boolean =>
                uncomparedSectionProperties.indexOf(element.localName) < 0 && !isDefaultColumns(element) &&
                !isDefaultNumbering(element)) }));
        if (text(previous) === text(next)) {
            return;
        }
        orgSetup.restoreFrom(revSetup, previous.concat(next).map((element: OpenXmlElement): string => element.localName));
        const hasColumns: (elements: OpenXmlElement[]) => boolean = (elements: OpenXmlElement[]): boolean =>
            elements.some((element: OpenXmlElement): boolean => element.localName === 'cols');
        if (hasColumns(previous) && !hasColumns(this.sectionProperties(orgSetup))) {
            orgSetup.columns.writeWhenDefault();
        }
        if (this.options.detectFormatChanges) {
            const names: string[] = next.map((element: OpenXmlElement): string => element.localName);
            // DocIO always states the previous page borders, columns and vertical alignment, their defaults included: Word
            // lists a change of one of them only when what it replaces is stated.
            let stated: OpenXmlElement[] = previous;
            for (const fallback of [noPageBorders(),
                wmlElement('cols', { attributes: [wmlAttr('num', '1'), wmlAttr('space', '0')] }),
                wmlElement('vAlign', { attributes: [wmlAttr('val', 'top')] })]) {
                if (!stated.some((element: OpenXmlElement): boolean => element.localName === fallback.localName)) {
                    stated = withPreviousValue(stated, fallback);
                }
            }
            if (!previous.some(isColumns)) {
                orgSetup.columns.writeWhenDefault(true);
            }
            this.marker.markSectionFormatChange(orgSetup, stated);
        }
    }

    private sectionProperties(setup: PageSetup): OpenXmlElement[] {
        return (setup.toOpenXml().children as OpenXmlElement[]).filter((element: OpenXmlElement): boolean =>
            element.localName !== 'headerReference' && element.localName !== 'footerReference' &&
            element.localName !== 'sectPrChange');
    }

    // ---- content controls ----------------------------------------------------------------------------------------

    private recordCounterpart(revisedNode: object, node: object): void {
        const known: object[] = this.allCounterparts.get(revisedNode) || [];
        if (known.indexOf(node) < 0) {
            this.allCounterparts.set(revisedNode, known.concat([node]));
        }
        if (!this.counterparts.has(revisedNode)) {
            this.counterparts.set(revisedNode, node);
        }
    }

    /**
     * The flattened text has no trace of block content controls, so their content reaches the original document
     * without them. Puts the controls of the revised document back around that content (DocIO
     * `InsertRevisedBCCInOriginal`).
     *
     * @param {Body} revisedBody - A body of the revised document.
     * @returns {void} Nothing is returned.
     * @private
     */
    private restoreContentControls(revisedBody: Body): void {
        for (const block of revisedBody.items.toArray()) {
            if (block instanceof Paragraph) {
                for (const item of block.items.snapshot()) {
                    if (item instanceof InlineContentControl) {
                        this.wrapInInlineControl(item);
                    }
                }
            }
            else if (block instanceof BlockContentControl) {
                this.wrapInContentControl(block);
                this.restoreContentControls(block.body);
            }
            else if (block instanceof Table) {
                for (const row of block.listRows()) {
                    for (const cell of row.listCells()) {
                        this.restoreContentControls(cell);
                    }
                }
            }
        }
    }

    private wrapInContentControl(control: BlockContentControl): void {
        const blocks: BodyItem[] = control.body.items.toArray();
        const firstBlock: BodyItem | undefined = blocks[0];
        const lastBlock: BodyItem | undefined = blocks[blocks.length - 1];
        if (firstBlock === undefined || lastBlock === undefined) {
            return;
        }
        const end: BodyItem | undefined = this.counterparts.get(lastBlock) as BodyItem | undefined;
        let start: BodyItem | undefined = this.counterparts.get(firstBlock) as BodyItem | undefined;
        let startCursor: Cursor | undefined;
        if (firstBlock instanceof Paragraph) {
            for (const item of firstBlock.items.snapshot()) {
                const node: ParagraphItem | undefined = this.counterparts.get(item) as ParagraphItem | undefined;
                if (node !== undefined) {
                    startCursor = this.cursorBefore(node);
                    start = startCursor.paragraph;
                    break;
                }
            }
        }
        if (start === undefined || end === undefined) {
            return;
        }
        // The revised control replaces an original control around the same content (DocIO `RemoveOrgBCC`).
        let holder: BlockContentControl | undefined = this.blockControlOf(this.original, start.ownerTextBody);
        // A picture control that only adds a picture is not recreated around it (DocIO wraps matched content).
        if (control.contentControlProperties.type === ContentControlType.Picture &&
            (holder === undefined || this.wrappers.has(holder)) && this.isAllInserted(control)) {
            return;
        }
        const outer: BlockContentControl | undefined = holder !== undefined && !this.wrappers.has(holder) ? holder : undefined;
        while (holder !== undefined && !this.wrappers.has(holder)) {
            this.unwrapBlockControl(holder);
            holder = this.blockControlOf(this.original, start.ownerTextBody);
        }
        // An original control around only the end of the content goes too.
        let last: BlockContentControl | undefined = this.blockControlOf(this.original, end.ownerTextBody);
        while (last !== undefined && !this.wrappers.has(last) && start.ownerTextBody !== end.ownerTextBody) {
            this.unwrapBlockControl(last);
            last = this.blockControlOf(this.original, end.ownerTextBody);
        }
        const body: Body | undefined = start.ownerTextBody;
        if (body === undefined || end.ownerTextBody !== body) {
            return;
        }
        if (body.items.indexOf(end) < body.items.indexOf(start)) {
            return;
        }
        const former: BlockContentControl | undefined = outer !== undefined ? outer : this.unwrappedBlocks.get(start);
        const covered: BodyItem[] = body.items.toArray().slice(body.items.indexOf(start), body.items.indexOf(end) + 1);
        if (former !== undefined && covered.every((block: BodyItem): boolean => block instanceof Paragraph) &&
            // Content that is all new is inserted with its control; DocIO replaces only around content it matched.
            covered.some((block: BodyItem): boolean => (block as Paragraph).items.snapshot().some((item: ParagraphItem): boolean =>
                !this.marker.hasMark(item, 'ins') && !this.marker.hasMark(item, 'del'))) &&
            !controlsOfSameKind(former.contentControlProperties, control.contentControlProperties)) {
            this.replaceBlockControl(control, body, covered as Paragraph[], former);
            return;
        }
        if (startCursor !== undefined && start instanceof Paragraph && startCursor.index > 0) {
            this.splitBefore(body, start, startCursor.index);
        }
        if (lastBlock instanceof Paragraph && end instanceof Paragraph) {
            this.splitTrailing(body, end, lastBlock);
        }
        const moving: BodyItem[] = body.items.toArray().slice(body.items.indexOf(start), body.items.indexOf(end) + 1);
        const wrapper: BlockContentControl = control.clone();
        this.wrappers.add(wrapper);
        body.items.insert(body.items.indexOf(start), wrapper);
        wrapper.body.items.clear();
        for (const block of moving) {
            body.items.remove(block);
            wrapper.body.items.add(block);
        }
        // A deleted original control just before the revised one was replaced by it.
        let at: number = body.items.indexOf(wrapper) - 1;
        while (at >= 0) {
            const previous: BodyItem = body.items.toArray()[at as number] as BodyItem;
            if (!this.isDeletedBlock(previous)) {
                break;
            }
            if (previous instanceof BlockContentControl && !this.wrappers.has(previous)) {
                const count: number = previous.body.items.count;
                this.unwrapBlockControl(previous);
                at += count - 1;
            }
            else {
                at -= 1;
            }
        }
    }

    /**
     * A block control of another kind replaces the original one, as in DocIO (`ProcessUnmatchedBCC`): the original
     * content is deleted and the revised control follows it. As in DocIO, its content is not marked as inserted.
     *
     * @param {BlockContentControl} control - The revised control.
     * @param {Body} body - The body that holds the content.
     * @param {Paragraph[]} covered - The paragraphs that match the content of the revised control.
     * @param {BlockContentControl} former - The original control they were taken out of.
     * @returns {void} Nothing is returned.
     * @private
     */
    private replaceBlockControl(control: BlockContentControl, body: Body, covered: Paragraph[], former: BlockContentControl): void {
        for (const paragraph of covered) {
            for (const item of paragraph.items.snapshot()) {
                if (this.marker.hasMark(item, 'ins')) {
                    paragraph.items.remove(item);
                }
                else {
                    this.deleteItem(item);
                }
            }
            if (!this.marker.hasParagraphMarkChange(paragraph, 'del')) {
                this.marker.markParagraphMarkDeleted(paragraph);
            }
        }
        let at: number = 0;
        body.items.toArray().forEach((block: BodyItem, index: number): void => {
            if (this.unwrappedBlocks.get(block) === former) {
                at = index + 1;
            }
        });
        // Controls that already replaced this one stay in front.
        while (this.wrappers.has(body.items.toArray()[at as number] as BlockContentControl)) {
            at += 1;
        }
        const wrapper: BlockContentControl = control.clone();
        this.wrappers.add(wrapper);
        body.items.insert(at, wrapper);
    }

    /**
     * DocIO `InsertRevisedBCCInOriginal`: what follows the content of a control in its last paragraph gets a paragraph
     * of its own.
     *
     * @param {Body} body - The body that holds the content.
     * @param {Paragraph} end - The last paragraph of the content.
     * @param {Paragraph} lastBlock - The last paragraph of the revised control.
     * @returns {void} Nothing is returned.
     * @private
     */
    private splitTrailing(body: Body, end: Paragraph, lastBlock: Paragraph): void {
        const covered: ParagraphItem[] = [];
        for (const item of lastBlock.items.snapshot()) {
            covered.push(...((this.allCounterparts.get(item) || []) as ParagraphItem[]));
        }
        const after: number = Math.max(-1, ...covered.map((node: ParagraphItem): number => end.items.indexOf(node))) + 1;
        const trailing: ReadonlyArray<ParagraphItem> = end.items.snapshot().slice(after);
        // Only content that is gone follows: content the revised control holds is not cut off.
        if (after === 0 || trailing.length === 0 ||
            !trailing.every((item: ParagraphItem): boolean => this.marker.hasMark(item, 'del'))) {
            return;
        }
        const tail: Paragraph = end.clone();
        body.items.insert(body.items.indexOf(end) + 1, tail);
        tail.items.clear();
        for (const item of trailing) {
            end.items.remove(item);
            tail.items.add(item);
        }
        this.markDeletedAlone(tail);
    }

    /**
     * The end of a field that is kept is not deleted with the paragraph holding it: Word would drop what follows the
     * field's start on accept. And a field that goes on into inserted paragraphs ends after them, only once.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private keepFieldEnds(): void {
        const open: Field[] = [];
        let closing: { paragraph: Paragraph; end: FieldMark } | undefined;
        const mark: (paragraph: Paragraph, end: FieldMark) => void = (paragraph: Paragraph, end: FieldMark): void => {
            const field: Field | undefined = open.pop();
            if (field === undefined) {
                if (closing !== undefined && this.marker.hasMark(end, 'ins')) {
                    closing.paragraph.items.remove(closing.end);
                    this.marker.unmarkInserted(end);
                    closing = undefined;
                }
                return;
            }
            if (!this.marker.hasMark(field, 'del') && this.marker.hasMark(end, 'del')) {
                this.marker.unmarkDeleted(end);
            }
            // The fields of the inserted paragraphs that follow leave the kept field's end as the one to move.
            if (!this.marker.hasMark(end, 'ins')) {
                closing = open.length === 0 && !this.marker.hasMark(end, 'del') ? { paragraph, end } : undefined;
            }
        };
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
                    for (const item of block.items.snapshot()) {
                        if (item instanceof Field && !(item instanceof Hyperlink)) {
                            open.push(item);
                        }
                        else if (item instanceof FieldMark && item.fieldMarkType === FieldMarkType.End) {
                            mark(block, item);
                        }
                    }
                }
            }
        };
        this.original.sections.asArray().forEach((section: Section): void => visit(section.body.items.toArray()));
    }

    /**
     * As DocIO does, the compared document keeps no content control locks: Word neither accepts nor rejects a change
     * inside a locked control.
     *
     * @param {BodyItem[]} blocks - The blocks to unlock.
     * @returns {void} Nothing is returned.
     * @private
     */
    private unlockControls(blocks: BodyItem[]): void {
        const unlock: (control: BlockContentControl | InlineContentControl) => void =
            (control: BlockContentControl | InlineContentControl): void => {
                const properties: ContentControlProperties = control.contentControlProperties;
                if (properties.lockContents || properties.lockContentControl) {
                    properties.lockContents = false;
                    properties.lockContentControl = false;
                }
            };
        const visit: (items: ReadonlyArray<ParagraphItem>) => void = (items: ReadonlyArray<ParagraphItem>): void => {
            for (const item of items) {
                if (item instanceof InlineContentControl) {
                    unlock(item);
                    visit(item.paragraphItems.snapshot());
                }
            }
        };
        for (const block of blocks) {
            if (block instanceof BlockContentControl) {
                unlock(block);
                this.unlockControls(block.body.items.toArray());
            }
            else if (block instanceof Table) {
                for (const row of block.listRows()) {
                    row.listCells().forEach((cell: TableCell): void => this.unlockControls(cell.items.toArray()));
                }
            }
            else if (block instanceof Paragraph) {
                visit(block.items.snapshot());
            }
        }
    }

    private markDeletedAlone(block: BodyItem | undefined): void {
        if (!(block instanceof Paragraph)) {
            return;
        }
        // Spelling marks and the like are not content.
        const content: ParagraphItem[] = block.items.snapshot()
            .filter((item: ParagraphItem): boolean => !(item instanceof OpaqueParagraphItem));
        if (content.length === 0 || !content.every((item: ParagraphItem): boolean => this.marker.hasMark(item, 'del'))) {
            return;
        }
        if (this.marker.hasParagraphMarkChange(block, 'ins')) {
            this.marker.turnParagraphMarkDeleted(block);
        }
        else {
            this.marker.markParagraphMarkDeleted(block);
        }
    }

    /**
     * As DocIO does, a paragraph of an original block control that only the original has is not split: the inserted
     * break is not written and what follows it stays in the paragraph.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private joinSplitParagraphs(): void {
        for (const section of this.original.sections.asArray()) {
            for (const control of section.body.items.toArray()) {
                if (!(control instanceof BlockContentControl) || this.wrappers.has(control)) {
                    continue;
                }
                const blocks: BodyItem[] = control.body.items.toArray();
                for (let index: number = blocks.length - 2; index >= 0; index--) {
                    const head: BodyItem = blocks[index as number] as BodyItem;
                    const tail: BodyItem = blocks[index + 1] as BodyItem;
                    if (!(head instanceof Paragraph) || !(tail instanceof Paragraph) ||
                        !this.marker.hasParagraphMarkChange(head, 'ins') ||
                        head.items.snapshot().every((item: ParagraphItem): boolean => this.marker.hasMark(item, 'ins'))) {
                        continue;
                    }
                    for (const item of tail.items.snapshot()) {
                        tail.items.remove(item);
                        head.items.add(item);
                    }
                    // The mark of the paragraph that goes is the one that stays.
                    head.breakCharacterFormat.hydrate(tail.breakCharacterFormat.snapshot());
                    control.body.items.remove(tail);
                }
            }
        }
    }

    /**
     * An original block control whose whole text was rewritten, with none of it left unchanged, is not kept (DocIO).
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private unwrapRewrittenControls(): void {
        const contentOf: (block: BodyItem) => ParagraphItem[] = (block: BodyItem): ParagraphItem[] => block instanceof Paragraph
            ? block.items.snapshot().filter((item: ParagraphItem): boolean => !(item instanceof OpaqueParagraphItem)) : [];
        for (const section of this.original.sections.asArray()) {
            for (const control of section.body.items.toArray()) {
                if (!(control instanceof BlockContentControl) || this.wrappers.has(control) ||
                    !control.body.items.toArray().every((block: BodyItem): boolean => block instanceof Paragraph)) {
                    continue;
                }
                const content: ParagraphItem[] = ([] as ParagraphItem[]).concat(...control.body.items.toArray().map(contentOf));
                const marked: (kind: 'ins' | 'del') => boolean = (kind: 'ins' | 'del'): boolean =>
                    content.some((item: ParagraphItem): boolean => this.marker.hasMark(item, kind));
                if (marked('ins') && marked('del') && content.every((item: ParagraphItem): boolean =>
                    this.marker.hasMark(item, 'ins') || this.marker.hasMark(item, 'del'))) {
                    this.unwrapBlockControl(control);
                }
            }
        }
    }

    private noteDroppedControl(org: StoryObject, rev: StoryObject): void {
        if (org.node instanceof ParagraphItem && rev.node instanceof ParagraphItem) {
            if (org.node.owner instanceof InlineContentControl && !(rev.node.owner instanceof InlineContentControl)) {
                this.droppedControls.add(org.node.owner);
            }
        }
    }

    private blockControlOf(document: WordDocument, body: Body | undefined): BlockContentControl | undefined {
        let found: BlockContentControl | undefined;
        const search: (blocks: BodyItem[]) => void = (blocks: BodyItem[]): void => {
            for (const block of blocks) {
                if (block instanceof BlockContentControl) {
                    found = block.body === body ? block : found;
                    search(block.body.items.toArray());
                }
                else if (block instanceof Table) {
                    for (const row of block.listRows()) {
                        row.listCells().forEach((cell: TableCell): void => search(cell.items.toArray()));
                    }
                }
            }
        };
        document.sections.asArray().forEach((section: Section): void => search(section.body.items.toArray()));
        return found;
    }

    /**
     * @param {BlockContentControl} control - A revised content control.
     * @returns {boolean} True when all of its items arrived in the original document as insertions.
     * @private
     */
    private isAllInserted(control: BlockContentControl): boolean {
        return control.body.items.toArray().every((block: BodyItem): boolean => block instanceof Paragraph &&
            block.items.snapshot().every((item: ParagraphItem): boolean => {
                const node: ParagraphItem | undefined = this.counterparts.get(item) as ParagraphItem | undefined;
                return node !== undefined && this.marker.hasMark(node, 'ins');
            }));
    }

    /**
     * Takes the content out of the original inline controls that the revised document no longer has (DocIO `RemoveOrgICC`).
     * A block control stays, as DocIO keeps it.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private removeDroppedControls(): void {
        this.dropDeletedControls();
        this.droppedControls.forEach((control: InlineContentControl): void => {
            const paragraph: object | undefined = control.owner;
            if (!(paragraph instanceof Paragraph)) {
                return;
            }
            let at: number = paragraph.items.indexOf(control);
            const children: ReadonlyArray<ParagraphItem> = control.paragraphItems.snapshot().slice();
            control.paragraphItems.clear();
            paragraph.items.remove(control);
            for (const child of children) {
                this.unwrappedFrom.set(child, control);
                paragraph.items.insert(at, child);
                at += 1;
            }
        });
        this.splitPictureControls();
    }

    /**
     * As DocIO does, an inline control whose content is all deleted is not kept around it.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private dropDeletedControls(): void {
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
                    for (const item of block.items.snapshot()) {
                        if (item instanceof InlineContentControl && this.holdsOnly(item, 'del')) {
                            this.droppedControls.add(item);
                        }
                    }
                }
            }
        };
        this.original.sections.asArray().forEach((section: Section): void => visit(section.body.items.toArray()));
    }

    private holdsOnly(control: InlineContentControl, kind: 'ins' | 'del'): boolean {
        const items: ReadonlyArray<ParagraphItem> = control.paragraphItems.snapshot();
        return items.length > 0 && items.every((item: ParagraphItem): boolean => this.marker.hasMark(item, kind));
    }

    /**
     * A picture content control holds one picture: Word reports a document with more as corrupted. As DocIO does, the
     * picture inserted into such a control goes into a paragraph of its own after it.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private splitPictureControls(): void {
        for (const section of this.original.sections.asArray()) {
            const body: Body = section.body;
            for (const block of body.items.toArray()) {
                if (!(block instanceof BlockContentControl) ||
                    block.contentControlProperties.type !== ContentControlType.Picture) {
                    continue;
                }
                let at: number = body.items.indexOf(block) + 1;
                for (const child of block.body.items.toArray()) {
                    if (!(child instanceof Paragraph)) {
                        continue;
                    }
                    const items: ReadonlyArray<ParagraphItem> = child.items.snapshot();
                    const inserted: ParagraphItem[] = items.filter((item: ParagraphItem): boolean =>
                        this.marker.hasMark(item, 'ins'));
                    if (inserted.length === 0 || inserted.length === items.length) {
                        continue;
                    }
                    const next: Paragraph = child.clone();
                    body.items.insert(at, next);
                    at += 1;
                    next.items.clear();
                    for (const item of inserted) {
                        child.items.remove(item);
                        next.items.add(item);
                    }
                    this.marker.dropParagraphMarkFormatChange(next);
                    this.marker.markParagraphMarkInserted(next);
                }
            }
        }
    }

    private unwrapBlockControl(control: BlockContentControl): void {
        const body: Body | undefined = control.ownerTextBody;
        if (body === undefined) {
            return;
        }
        let at: number = body.items.indexOf(control);
        const blocks: BodyItem[] = control.body.items.toArray();
        for (const block of blocks) {
            control.body.items.remove(block);
        }
        body.items.remove(control);
        for (const block of blocks) {
            this.unwrappedBlocks.set(block, control);
            body.items.insert(at, block);
            at += 1;
        }
    }

    private isDeletedBlock(block: BodyItem): boolean {
        if (block instanceof BlockContentControl) {
            return block.body.items.toArray().every((child: BodyItem): boolean => this.isDeletedBlock(child));
        }
        return block instanceof Paragraph && this.marker.hasParagraphMarkChange(block, 'del') &&
            block.items.snapshot().every((item: ParagraphItem): boolean => this.marker.hasMark(item, 'del'));
    }

    /**
     * Wraps the output of a revised inline content control in a copy of that control (DocIO `HandleNewRevisedICC`).
     *
     * @param {InlineContentControl} control - The revised control.
     * @returns {void} Nothing is returned.
     * @private
     */
    private wrapInInlineControl(control: InlineContentControl): void {
        const covered: ParagraphItem[] = [];
        for (const item of leafItemsOf(control)) {
            covered.push(...((this.allCounterparts.get(item) || []) as ParagraphItem[]));
        }
        if (this.replaceInlineControl(control, covered)) {
            return;
        }
        const paragraph: object | undefined = covered.length === 0 ? undefined : (covered[0] as ParagraphItem).owner;
        // Content that another control holds is left where it is.
        if (!(paragraph instanceof Paragraph) || covered.some((node: ParagraphItem): boolean => !(node.owner instanceof Paragraph))) {
            return;
        }
        // As DocIO does, a control over several paragraphs goes around its content in the first of them.
        const inside: ParagraphItem[] = covered.filter((node: ParagraphItem): boolean => node.owner === paragraph);
        // Only a rich text control may hold another control: Word does not open the document otherwise.
        const holder: BlockContentControl | undefined = this.blockControlOf(this.original, paragraph.ownerTextBody);
        if (holder !== undefined && !canHoldControls(holder.contentControlProperties.type)) {
            return;
        }
        // Content of an original control that was not kept is replaced when the revised control is of another kind.
        const former: InlineContentControl | undefined = this.unwrappedFrom.get(covered[0] as ParagraphItem);
        if (this.options.detectFormatChanges && (this.replacedIn.has(paragraph) || former !== undefined &&
            !controlsOfSameKind(former.contentControlProperties, control.contentControlProperties))) {
            this.insertAfterDeleted(control, covered, paragraph);
            return;
        }
        const wrapper: InlineContentControl = this.encloseItems(control, paragraph.items, inside);
        this.wrapNestedControls(control, wrapper);
    }

    /**
     * Puts a copy of a revised control around the range of items that holds the matching content.
     *
     * @param {InlineContentControl} control - The revised control.
     * @param {ParagraphItemCollection} items - The collection that holds the content.
     * @param {ParagraphItem[]} covered - The items of the collection that match the content of the control.
     * @returns {InlineContentControl} The copy.
     * @private
     */
    private encloseItems(control: InlineContentControl, items: ParagraphItemCollection,
                         covered: ParagraphItem[]): InlineContentControl {
        const positions: number[] = covered.map((node: ParagraphItem): number => items.indexOf(node));
        const start: number = Math.min(...positions);
        const moving: ReadonlyArray<ParagraphItem> = items.snapshot().slice(start, Math.max(...positions) + 1);
        const wrapper: InlineContentControl = control.clone() as InlineContentControl;
        items.insert(start, wrapper);
        wrapper.paragraphItems.clear();
        for (const item of moving) {
            items.remove(item);
            wrapper.paragraphItems.add(item);
        }
        return wrapper;
    }

    /**
     * @param {InlineContentControl} control - A revised control.
     * @param {InlineContentControl} wrapper - Its copy around the matching content of the original.
     * @returns {void} Nothing is returned.
     * @private
     */
    private wrapNestedControls(control: InlineContentControl, wrapper: InlineContentControl): void {
        for (const item of control.paragraphItems.snapshot()) {
            if (!(item instanceof InlineContentControl)) {
                continue;
            }
            const covered: ParagraphItem[] = [];
            for (const leaf of leafItemsOf(item)) {
                covered.push(...((this.allCounterparts.get(leaf) || []) as ParagraphItem[])
                    .filter((node: ParagraphItem): boolean => node.owner === wrapper));
            }
            if (covered.length > 0) {
                this.wrapNestedControls(item, this.encloseItems(item, wrapper.paragraphItems, covered));
            }
        }
    }

    /**
     * Handles a revised control around content that an original control holds (DocIO `CheckICC`). Controls of the
     * same kind become one control with the revised properties. A control of another kind is inserted after the
     * deleted original content; as in DocIO, its content is not marked as inserted.
     *
     * @param {InlineContentControl} control - The revised control.
     * @param {ParagraphItem[]} nodes - The items of the original that match the content of the revised control.
     * @returns {boolean} True when the control replaced original ones.
     * @private
     */
    private replaceInlineControl(control: InlineContentControl, nodes: ParagraphItem[]): boolean {
        const holders: InlineContentControl[] = [];
        for (const node of nodes) {
            const owner: object | undefined = node.owner;
            if (owner instanceof InlineContentControl && holders.indexOf(owner) < 0) {
                holders.push(owner);
            }
        }
        const holder: InlineContentControl | undefined = holders[0];
        if (holder === undefined || !this.options.detectFormatChanges) {
            return false;
        }
        const items: ReadonlyArray<ParagraphItem> = control.paragraphItems.snapshot();
        const sameKind: boolean = holders.every((other: InlineContentControl): boolean =>
            controlsOfSameKind(other.contentControlProperties, control.contentControlProperties));
        const paragraph: object | undefined = holder.owner;
        if (!(paragraph instanceof Paragraph)) {
            return false;
        }
        if (holders.some((other: InlineContentControl): boolean => other.owner !== paragraph)) {
            // Original controls of several paragraphs that one revised control of the same kind covers all go.
            if (sameKind && holders.every((other: InlineContentControl): boolean => other.owner instanceof Paragraph)) {
                holders.forEach((other: InlineContentControl): void => this.unwrapInlineControl(other));
            }
            return false;
        }
        if (sameKind && holders.length === 1) {
            // Text added next to the start of the control's content belongs inside it.
            this.moveIntoControl(holder, nodes);
        }
        // The original controls go; their content stays in the paragraph, as deleted or unchanged text.
        holders.forEach((other: InlineContentControl): void => this.unwrapInlineControl(other));
        // The caller wraps the content, which is now in the paragraph, in a copy of the revised control.
        if (sameKind) {
            return false;
        }
        return this.insertAfterDeleted(control, nodes, paragraph);
    }

    /**
     * Deletes the original content and puts a copy of the revised control, with its own content, after it.
     *
     * @param {InlineContentControl} control - The revised control.
     * @param {ParagraphItem[]} nodes - The items of the original that match the content of the revised control.
     * @param {Paragraph} paragraph - The paragraph that holds them.
     * @returns {boolean} False when the paragraph holds none of them.
     * @private
     */
    private insertAfterDeleted(control: InlineContentControl, nodes: ParagraphItem[], paragraph: Paragraph): boolean {
        this.replacedIn.add(paragraph);
        const items: ReadonlyArray<ParagraphItem> = control.paragraphItems.snapshot();
        let after: number = -1;
        for (const node of nodes) {
            if (node.owner !== paragraph) {
                continue;
            }
            after = Math.max(after, paragraph.items.indexOf(node));
        }
        if (after < 0) {
            return false;
        }
        const wrapper: InlineContentControl = control.clone() as InlineContentControl;
        paragraph.items.insert(after + 1, wrapper);
        wrapper.paragraphItems.clear();
        for (const node of nodes) {
            if (node.owner !== paragraph) {
                continue;
            }
            if (this.marker.hasMark(node, 'ins')) {
                paragraph.items.remove(node);
            }
            else {
                this.deleteItem(node);
            }
        }
        for (const item of items) {
            wrapper.paragraphItems.add(item.clone());
        }
        return true;
    }

    /**
     * Moves the content of an inline control into the paragraph, in its place.
     *
     * @param {InlineContentControl} control - The original control.
     * @returns {void} Nothing is returned.
     * @private
     */
    private unwrapInlineControl(control: InlineContentControl): void {
        const paragraph: Paragraph = control.owner as Paragraph;
        let position: number = paragraph.items.indexOf(control);
        const children: ReadonlyArray<ParagraphItem> = control.paragraphItems.snapshot().slice();
        control.paragraphItems.clear();
        paragraph.items.remove(control);
        for (const child of children) {
            paragraph.items.insert(position, child);
            position += 1;
        }
    }

    private moveIntoControl(holder: InlineContentControl, nodes: ParagraphItem[]): void {
        for (let index: number = nodes.length - 1; index >= 0; index--) {
            const node: ParagraphItem = nodes[index as number] as ParagraphItem;
            const next: ParagraphItem | undefined = nodes[index + 1];
            const owner: object | undefined = node.owner;
            if (next === undefined || next.owner !== holder || !(owner instanceof Paragraph)) {
                continue;
            }
            owner.items.remove(node);
            holder.paragraphItems.insert(holder.paragraphItems.snapshot().indexOf(next), node);
        }
    }

    /**
     * Moves the items of a paragraph before `index` into a paragraph of their own.
     *
     * @param {Body} body - The body of the paragraph.
     * @param {Paragraph} paragraph - The paragraph.
     * @param {number} index - The first item that stays.
     * @returns {void} Nothing is returned.
     * @private
     */
    private splitBefore(body: Body, paragraph: Paragraph, index: number): void {
        const head: Paragraph = paragraph.clone();
        body.items.insert(body.items.indexOf(paragraph), head);
        head.items.clear();
        paragraph.items.moveLeadingTo(index, head.items);
        if (this.marker.hasParagraphMarkChange(head, 'ins') || this.marker.hasParagraphMarkChange(head, 'del')) {
            return;
        }
        const all: (kind: 'ins' | 'del') => boolean = (kind: 'ins' | 'del'): boolean =>
            head.items.snapshot().every((item: ParagraphItem): boolean => this.marker.hasMark(item, kind));
        if (all('del')) {
            this.marker.markParagraphMarkDeleted(head);
        }
        else if (all('ins')) {
            this.marker.markParagraphMarkInserted(head);
        }
    }

    private sameBytes(left: Uint8Array | undefined, right: Uint8Array | undefined): boolean {
        if (left === undefined || right === undefined) {
            return left === right;
        }
        if (left.length !== right.length) {
            return false;
        }
        for (let index: number = 0; index < left.length; index++) {
            if (left[index as number] !== right[index as number]) {
                return false;
            }
        }
        return true;
    }

    // ---- tables --------------------------------------------------------------------------------------------------

    private rowText(row: TableRow): string {
        const parts: string[] = [];
        for (const cell of row.listCells()) {
            parts.push(new StoryExtractor(new Map()).extractBody(cell).text);
        }
        return parts.join('\u0007');
    }

    /**
     * Compares the rows of two matched tables (DocIO `WTable.CompareTable` / `ApplyMatchedTableRevision`): rows with
     * the same text are matched, unmatched rows are compared cell by cell when they have the same cell count, and
     * the remaining rows are deleted or inserted.
     *
     * @param {Table} orgTable - The original table.
     * @param {Table} revTable - The revised table.
     * @returns {void} Nothing is returned.
     * @private
     */
    private compareTables(orgTable: Table, revTable: Table): void {
        const imported: Table = this.importTable(orgTable, revTable);
        if (orgTable.styleId === revTable.styleId) {
            // A style both documents name stays the original's, even where the import renamed the revised definition.
            imported.styleId = orgTable.styleId;
        }
        const originalTblPr: OpenXmlElement | undefined = orgTable.readTblPr();
        const tableChanged: boolean = this.compareTableFormat(orgTable, imported);
        const tables: TablePair = { original: originalTblPr, revised: imported.readTblPr(), changed: tableChanged };
        // The column widths go with the new table properties, as in DocIO, while the columns still correspond.
        if (tableChanged && orgTable.readTblGrid().children.length === imported.readTblGrid().children.length) {
            orgTable.writeTblGrid(imported.readTblGrid());
        }
        // Rows that are inserted come from the imported copy, which already has its styles, lists and images.
        const importedRows: TableRow[] = imported.listRows();
        const orgRows: TableRow[] = orgTable.listRows();
        const revRows: TableRow[] = revTable.listRows();
        const orgTexts: string[] = orgRows.map((row: TableRow): string => this.rowText(row));
        const revTexts: string[] = revRows.map((row: TableRow): string => this.rowText(row));
        const runs: number[][] = this.longestMatchedRuns(orgTexts, revTexts, orgRows, revRows);
        const finalRows: TableRow[] = [];
        let orgLast: number = -1;
        let revLast: number = -1;
        const compareCells: (orgRow: TableRow, revRow: TableRow) => void = (orgRow: TableRow, revRow: TableRow): void => {
            const orgCells: TableCell[] = orgRow.listCells();
            const revCells: TableCell[] = revRow.listCells();
            for (let index: number = 0; index < orgCells.length; index++) {
                const orgCell: TableCell = orgCells[index as number] as TableCell;
                const revCell: TableCell = revCells[index as number] as TableCell;
                this.compareCellBodies(orgCell, revCell);
                // Where the table's properties change, DocIO records a change on every matched cell and row, and Word
                // reports the table as formatted only then.
                this.compareCellFormat(orgCell, revCell, tableChanged);
            }
            this.compareRowFormat(orgRow, revRow, tables);
        };
        const pairUnmatched: (orgLimit: number, revLimit: number) => void = (orgLimit: number, revLimit: number): void => {
            while (orgLast + 1 < orgLimit && revLast + 1 < revLimit) {
                const orgRow: TableRow = orgRows[orgLast + 1] as TableRow;
                const revRow: TableRow = revRows[revLast + 1] as TableRow;
                if (orgRow.listCells().length !== revRow.listCells().length) {
                    break;
                }
                compareCells(orgRow, revRow);
                finalRows.push(orgRow);
                orgLast += 1;
                revLast += 1;
            }
        };
        const deleteUntil: (orgLimit: number) => void = (orgLimit: number): void => {
            while (orgLast + 1 < orgLimit) {
                const row: TableRow = orgRows[orgLast + 1] as TableRow;
                this.markRowDeleted(row);
                const exceptions: OpenXmlElement | undefined = row.readTblPrEx();
                if (tableChanged && exceptions !== undefined) {
                    row.writeTblPrEx(keepTableProperties(originalTblPr, exceptions));
                }
                finalRows.push(row);
                orgLast += 1;
            }
        };
        const insertUntil: (revLimit: number) => void = (revLimit: number): void => {
            while (revLast + 1 < revLimit) {
                // The row is moved, not cloned again: a clone of it would not have its images registered in this document.
                const copy: TableRow = importedRows[revLast + 1] as TableRow;
                this.markRowInserted(copy);
                finalRows.push(copy);
                revLast += 1;
            }
        };
        for (const run of runs) {
            const length: number = run[0] as number;
            const orgStart: number = run[1] as number;
            const revStart: number = run[2] as number;
            pairUnmatched(orgStart, revStart);
            deleteUntil(orgStart);
            insertUntil(revStart);
            for (let offset: number = 0; offset < length; offset++) {
                compareCells(orgRows[orgStart + offset] as TableRow, revRows[revStart + offset] as TableRow);
                finalRows.push(orgRows[orgStart + offset] as TableRow);
            }
            orgLast = orgStart + length - 1;
            revLast = revStart + length - 1;
        }
        pairUnmatched(orgRows.length, revRows.length);
        deleteUntil(orgRows.length);
        insertUntil(revRows.length);
        orgTable.replaceRows(finalRows);
    }

    /**
     * Finds the runs of equal rows, longest first, keeping them in order (DocIO `GetLongestMatchedIndexes`).
     *
     * @param {string[]} orgTexts - Original row texts.
     * @param {string[]} revTexts - Revised row texts.
     * @param {TableRow[]} orgRows - Original rows.
     * @param {TableRow[]} revRows - Revised rows.
     * @returns {Array<number[]>} Runs as `[length, orgStart, revStart]`, in table order.
     * @private
     */
    private longestMatchedRuns(orgTexts: string[], revTexts: string[], orgRows: TableRow[], revRows: TableRow[]): number[][] {
        const same: (o: number, r: number) => boolean = (o: number, r: number): boolean =>
            orgTexts[o as number] === revTexts[r as number] &&
            (orgRows[o as number] as TableRow).listCells().length === (revRows[r as number] as TableRow).listCells().length;
        const found: number[][] = [];
        const take: (orgFrom: number, orgTo: number, revFrom: number, revTo: number) => void =
            (orgFrom: number, orgTo: number, revFrom: number, revTo: number): void => {
                let best: number[] | undefined;
                for (let o: number = orgFrom; o < orgTo; o++) {
                    for (let r: number = revFrom; r < revTo; r++) {
                        let length: number = 0;
                        while (o + length < orgTo && r + length < revTo && same(o + length, r + length)) {
                            length += 1;
                        }
                        if (length > 0 && (best === undefined || length > (best[0] as number))) {
                            best = [length, o, r];
                        }
                    }
                }
                if (best === undefined) {
                    return;
                }
                take(orgFrom, best[1] as number, revFrom, best[2] as number);
                found.push(best);
                take((best[1] as number) + (best[0] as number), orgTo, (best[2] as number) + (best[0] as number), revTo);
            };
        take(0, orgTexts.length, 0, revTexts.length);
        return found;
    }

    private get formatStamp(): RevisionStamp | undefined {
        return this.options.detectFormatChanges ? this.marker.revisionStamp : undefined;
    }

    /**
     * Copies the revised table into the original document: the copy joins the original body so that the import hooks
     * run, and is removed again.
     *
     * @param {Table} orgTable - The original table.
     * @param {Table} revTable - The revised table.
     * @returns {Table} The copy, or the revised table when the original one is not in a body.
     * @private
     */
    private importTable(orgTable: Table, revTable: Table): Table {
        const body: Body | undefined = orgTable.ownerTextBody;
        if (body === undefined) {
            return revTable;
        }
        const copy: Table = revTable.clone();
        body.items.add(copy);
        body.items.remove(copy);
        return copy;
    }

    private compareTableFormat(orgTable: Table, imported: Table): boolean {
        const next: OpenXmlElement | undefined = adoptTableProperties(orgTable.readTblPr(), imported.readTblPr(), 'tblPr', this.formatStamp);
        if (next !== undefined) {
            orgTable.writeTblPr(next);
        }
        return next !== undefined;
    }

    private compareRowFormat(orgRow: TableRow, revRow: TableRow, tables: TablePair): void {
        const next: OpenXmlElement | undefined = adoptTableProperties(
            orgRow.readTrPr(), revRow.readTrPr(), 'trPr', this.formatStamp, tables.changed);
        if (next !== undefined) {
            orgRow.writeTrPr(next);
        }
        // Table properties the row overrides are part of its format (DocIO `CompareRowFormat`), so what counts is the
        // table's properties with the row's over them. Where the table's own properties change, a row that overrides
        // some looks different even if its overrides do not.
        let original: OpenXmlElement | undefined = orgRow.readTblPrEx();
        let revised: OpenXmlElement | undefined = revRow.readTblPrEx();
        if (original !== undefined && (tables.changed || revised !== undefined)) {
            const before: OpenXmlElement = keepTableProperties(tables.original, original);
            const after: OpenXmlElement = keepTableProperties(tables.revised, revised || wmlElement('tblPrEx'));
            if (tables.changed) {
                original = before;
                revised = after;
            } else if (adoptTableProperties(before, after, 'tblPrEx', undefined) === undefined) {
                return;
            }
        }
        if (revised === undefined) {
            return;
        }
        const exceptions: OpenXmlElement | undefined = adoptTableProperties(
            original, revised, 'tblPrEx', this.formatStamp, tables.changed && original !== undefined);
        if (exceptions !== undefined) {
            orgRow.writeTblPrEx(exceptions);
        }
    }

    private compareCellFormat(orgCell: TableCell, revCell: TableCell, tableChanged: boolean): void {
        const next: OpenXmlElement | undefined =
            adoptTableProperties(orgCell.readTcPr(), revCell.readTcPr(), 'tcPr', this.formatStamp, tableChanged);
        if (next !== undefined) {
            orgCell.writeTcPr(next);
        }
    }

    private compareCellBodies(orgCell: TableCell, revCell: TableCell): void {
        const saved: boolean = this.matchedCells;
        this.matchedCells = true;
        const orgStory: FlatStory = new StoryExtractor(this.orgFields).extractBody(orgCell);
        const revStory: FlatStory = new StoryExtractor(this.revFields).extractBody(revCell);
        this.compareStories(orgStory, revStory, orgCell, true);
        this.matchedCells = saved;
    }
}
