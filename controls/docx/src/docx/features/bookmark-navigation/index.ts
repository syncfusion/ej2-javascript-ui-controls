import { Picture } from '../images/index';
import { DocxError, InvalidArgumentError } from '../../core/errors/docx-error';
import { Bookmark, BookmarkEnd, BookmarkStart } from '../bookmarks/index';
import { WordDocument } from '../document/document';
import { Paragraph } from '../document/paragraph';
import { ParagraphItem } from '../document/paragraph-item';
import { TextBodyPart, WordDocumentPart, copyParagraphItems, partSourceOf, rememberPartSource, rememberSectionSource, sectionSourceOf, copyPartSection, withoutStyleImport } from './body-parts';
import { styleCollectionFor, Style, StyleCollection, parseDocxStyle, DocxStyle } from '../styles/index';
import { OpenXmlElement, serializeXml } from '../../core/xml/index';
import { BlockContent } from '../document/paragraph';
import { bodyItemToBlock } from '../document/body-item-adapters';
import { Body } from '../document/body';
import { BodyItem } from '../document/body-item';
import { Section } from '../document/section';
import { Table, TableCell, TableRow } from '../tables/index';
import { AutoShapeType } from '../drawing/shape-types';
import { HyperlinkType } from '../fields/index';
import { FieldType } from '../fields/paragraph-field';
import { ChartType } from '../charts/index';
import { ContentControlType } from '../content-controls/index';
import { BreakType, TextRange, WireRunGroup } from '../document/text-range';

/**
 * Kinds of inline item that {@link BookmarksNavigator.insertParagraphItem} can create.
 *
 * @private
 */
export enum ParagraphItemType {
    /** An inline drawing shape (rectangle, 100 x 100 points). */
    Shape = 'shape',
    /** An inline rich-text content control. */
    InlineContentControl = 'inlineContentControl',
    /** An empty equation. */
    Math = 'math',
    /** A clustered-column chart, 500 x 300 points. */
    Chart = 'chart',
    /** A page-number field. */
    Field = 'field',
    /** A web hyperlink with an empty target and display text. */
    Hyperlink = 'hyperlink',
    /** A picture with no image data, 100 x 100 points. Load data with {@link Picture.loadImage}. */
    Image = 'image',
    /** An empty text run. */
    TextRange = 'textRange',
    /** A page break. */
    Break = 'break',
    /** A Wingdings check-mark symbol (character code `F0FC`). */
    Symbol = 'symbol',
    /** A text form field with default text `''`. */
    TextFormField = 'textFormField',
    /** A drop-down form field with no items. */
    DropDownFormField = 'dropDownFormField',
    /** An unchecked check-box form field. */
    CheckBox = 'checkBox'
}

/**
 * Helps to navigate between bookmarks in the Word document and manipulate its contents.
 *
 * @example
 * ```ts
 * const navigator = new BookmarksNavigator(document);
 * navigator.moveToBookmark('Customer');
 * navigator.insertText('Contoso');
 * ```
 *
 * @public
 */
export class BookmarksNavigator {
    private readonly document: WordDocument;
    private selected: Bookmark | undefined;
    private isStart: boolean = false;
    private isAfter: boolean = false;

    /**
     * Initializes a new instance of the BookmarksNavigator class with the specified WordDocument.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * let bookmark: Bookmark = navigator.currentBookmark;
     * document.save('Result.docx');
     * ```
     *
     * @param {WordDocument} document - The document to navigate.
     * @throws DocxError `argument/invalid` when `document` is missing.
     * @public
     */
    constructor(document: WordDocument) {
        if (document === undefined || document === null) {
            throw new InvalidArgumentError('A WordDocument is required');
        }
        this.document = document;
    }

    /**
     * Moves to the start or end position of the specified bookmark.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * navigator.insertText('Contoso');
     * document.save('Result.docx');
     * ```
     *
     * @param {string} name - The bookmark name.
     * @param {boolean} [isStart] - True to move to the bookmark start; otherwise false to move to the bookmark end.
     * @param {boolean} [isAfter] - True to move after the bookmark position; otherwise false to move before it.
     * @returns {void} Nothing is returned.
     * @throws DocxError `argument/invalid` when `name` is not a string.
     * @throws DocxError `content/unknown-bookmark` when no complete bookmark has that name.
     * @public
     */
    moveToBookmark(name: string, isStart: boolean = false, isAfter: boolean = false): void {
        this.selected = undefined;
        if (typeof name !== 'string') {
            throw new InvalidArgumentError('The bookmark name must be a string');
        }
        const found: Bookmark | undefined = name === '' ? undefined : this.document.bookmarks.findByName(name);
        if (found === undefined || found.bookmarkEnd === undefined) {
            throw new DocxError('content/unknown-bookmark', 'No bookmark named "' + name + '"');
        }
        this.selected = found;
        this.isStart = isStart;
        this.isAfter = isAfter;
    }

    /**
     * Gets the current bookmark.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * let bookmark: Bookmark = navigator.currentBookmark;
     * let name: string = bookmark.name;
     * navigator.replaceBookmarkContent(name + ' content');
     * document.save('Result.docx');
     * ```
     *
     * @returns {Bookmark} The selected bookmark.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @public
     */
    get currentBookmark(): Bookmark {
        return this.requireSelected();
    }

    /**
     * Inserts the specified text into the current bookmark.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * let run: TextRange = navigator.insertText('Contoso', true);
     * run.characterFormat.bold = true;
     * document.save('Result.docx');
     * ```
     *
     * @param {string} text - The text to insert.
     * @param {boolean} [saveFormatting] - Indicates whether formatting should be preserved.
     * @returns {TextRange} The inserted run.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @public
     */
    insertText(text: string, saveFormatting: boolean = true): TextRange {
        return this.insertTextCore(text, saveFormatting, false);
    }

    /**
     * Inserts a paragraph item at the current bookmark position.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * let item: ParagraphItem = navigator.insertParagraphItem(ParagraphItemType.TextRange);
     * (item as TextRange).text = 'Inserted text';
     * document.save('Result.docx');
     * ```
     *
     * @param {ParagraphItemType} itemType - The paragraph item type to insert.
     * @returns {ParagraphItem} The inserted item.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @throws DocxError `argument/invalid` when `itemType` is not a {@link ParagraphItemType} member.
     * @public
     */
    insertParagraphItem(itemType: ParagraphItemType): ParagraphItem {
        const { paragraph, index }: Cursor = this.cursor();
        switch (itemType) {
        case ParagraphItemType.Image:
        {
            const picture: Picture = new Picture(this.document);
            paragraph.items.insert(index, picture);
            return picture;
        }
        case ParagraphItemType.Shape:
            return this.placeAt(paragraph, index, (): ParagraphItem => paragraph.appendShape(AutoShapeType.Rectangle, 100, 100));
        case ParagraphItemType.Chart:
            return this.placeAt(paragraph, index, (): ParagraphItem => paragraph.appendChart(ChartType.ColumnClustered, 500, 300));
        case ParagraphItemType.Field:
            return this.placeAt(paragraph, index, (): ParagraphItem => paragraph.appendField('', FieldType.Page));
        case ParagraphItemType.Hyperlink:
            return this.placeAt(paragraph, index, (): ParagraphItem => paragraph.appendHyperlink('', '', HyperlinkType.WebLink));
        case ParagraphItemType.InlineContentControl:
            return this.placeAt(
                paragraph,
                index,
                (): ParagraphItem => paragraph.appendInlineContentControl(ContentControlType.RichText)
            );
        case ParagraphItemType.Math:
            return this.placeAt(paragraph, index, (): ParagraphItem => paragraph.appendMath());
        case ParagraphItemType.TextRange:
        {
            const run: TextRange = new TextRange(undefined, new WireRunGroup());
            paragraph.items.insert(index, run);
            return run;
        }
        case ParagraphItemType.Break:
            return this.placeAt(paragraph, index, (): ParagraphItem => paragraph.appendBreak(BreakType.PageBreak));
        case ParagraphItemType.Symbol:
            return this.placeAt(paragraph, index, (): ParagraphItem => paragraph.appendSymbol('Wingdings', 'F0FC'));
        case ParagraphItemType.TextFormField:
            return this.placeAt(paragraph, index, (): ParagraphItem => paragraph.appendTextFormField('', ''));
        case ParagraphItemType.DropDownFormField:
            return this.placeAt(paragraph, index, (): ParagraphItem => paragraph.appendDropDownFormField());
        case ParagraphItemType.CheckBox:
            return this.placeAt(paragraph, index, (): ParagraphItem => paragraph.appendCheckBoxFormField());
        default:
            throw new InvalidArgumentError('itemType must be a ParagraphItemType member');
        }
    }

    /**
     * Inserts the specified paragraph at the current bookmark position.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * let inserted: Paragraph = new Paragraph(document);
     * inserted.appendText('Inserted paragraph');
     * navigator.insertParagraph(inserted);
     * document.save('Result.docx');
     * ```
     *
     * @param {Paragraph} paragraph - The paragraph to insert.
     * @returns {void} Nothing is returned.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @throws DocxError `argument/invalid` when `paragraph` is missing.
     * @public
     */
    insertParagraph(paragraph: Paragraph): void {
        if (paragraph === undefined || paragraph === null) {
            throw new InvalidArgumentError('paragraph is required');
        }
        const { paragraph: owner, index }: Cursor = this.cursor();
        const body: Body = this.bodyOf(owner);
        if (index === 0) {
            body.items.insert(body.items.indexOf(owner), paragraph);
            return;
        }
        if (index < owner.items.length) {
            this.splitAfter(owner, index, body);
        } else {
            const next: Paragraph = body.items.insert(body.items.indexOf(owner) + 1, new Paragraph(undefined));
            copyParagraphProps(owner, next);
            copyListProps(owner, next);
        }
        moveItems(paragraph, owner, owner.items.length);
        copyParagraphProps(paragraph, owner);
        copyListProps(paragraph, owner);
    }

    /**
     * Inserts the specified table at the current bookmark position.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * let table: Table = new Table(document);
     * table.resetCells(2, 2);
     * navigator.insertTable(table);
     * document.save('Result.docx');
     * ```
     *
     * @param {Table} table - The table to insert.
     * @returns {void} Nothing is returned.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @throws DocxError `argument/invalid` when `table` is missing.
     * @public
     */
    insertTable(table: Table): void {
        if (table === undefined || table === null) {
            throw new InvalidArgumentError('table is required');
        }
        const { paragraph: owner, index }: Cursor = this.cursor();
        const body: Body = this.bodyOf(owner);
        if (index === 0) {
            body.items.insert(body.items.indexOf(owner), table);
        } else if (index < owner.items.length) {
            this.splitAfter(owner, index, body);
            body.items.insert(body.items.indexOf(owner) + 1, table);
        } else {
            const at: number = body.items.indexOf(owner) + 1;
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            const next: BodyItem | undefined = at < body.items.length ? body.items[at] : undefined;
            body.items.insert(at, table);
            if (next instanceof Paragraph) {
                const filler: Paragraph = body.items.insert(at + 1, new Paragraph(undefined));
                copyParagraphProps(owner, filler);
                copyListProps(owner, filler);
            }
        }
    }

    private bodyOf(paragraph: Paragraph): Body {
        const body: Body | undefined = paragraph.ownerTextBody;
        if (body === undefined) {
            throw new DocxError('content/unknown-bookmark', 'The bookmark is no longer in the document');
        }
        return body;
    }

    // Moves the items of `owner` from `index` on into a new paragraph after it, with copied formatting.
    private splitAfter(owner: Paragraph, index: number, body: Body): Paragraph {
        const tail: ParagraphItem[] = owner.items.snapshot().slice(index);
        const next: Paragraph = body.items.insert(body.items.indexOf(owner) + 1, new Paragraph(undefined));
        copyParagraphProps(owner, next);
        copyListProps(owner, next);
        for (const item of tail) {
            owner.items.remove(item);
        }
        tail.forEach((item: ParagraphItem, i: number): void => next.items.insert(i, item));
        return next;
    }

    // Runs `create` (which appends at the end) and moves whatever it added to `index`.
    private placeAt<T>(paragraph: Paragraph, index: number, create: () => T): T {
        const before: number = paragraph.items.length;
        const created: T = create();
        if (index < before) {
            const added: ParagraphItem[] = paragraph.items.snapshot().slice(before);
            for (let i: number = added.length - 1; i >= 0; i--) {
                // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                paragraph.items.remove(added[i]);
            }
            added.forEach((item: ParagraphItem, i: number): void => paragraph.items.insert(index + i, item));
        }
        return created;
    }

    private insertTextCore(text: string, saveFormatting: boolean, replaceMode: boolean): TextRange {
        const { paragraph, index }: Cursor = this.cursor();
        const run: TextRange = new TextRange(undefined, new WireRunGroup());
        let at: number = index;
        if (saveFormatting) {
            const previous: ParagraphItem | undefined = index > 0 ? paragraph.items[index - 1] : undefined;
            if (previous instanceof TextRange) {
                const snapshot: ReturnType<TextRange['characterFormat']['snapshot']> = previous.characterFormat.snapshot();
                if (replaceMode) {
                    paragraph.items.remove(previous);
                    at--;
                }
                paragraph.items.insert(at, run);
                run.characterFormat.hydrate(snapshot);
            } else {
                const startParagraph: Paragraph | undefined = this.requireSelected().bookmarkStart.ownerParagraph;
                paragraph.items.insert(at, run);
                if (startParagraph !== undefined) {
                    run.characterFormat.hydrate(startParagraph.breakCharacterFormat.clone().snapshot());
                }
            }
        } else {
            paragraph.items.insert(at, run);
        }
        run.text = text;
        return run;
    }

    /**
     * Deletes the bookmark content and keeps the bookmark.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * navigator.deleteBookmarkContent(true);
     * document.save('Result.docx');
     * ```
     *
     * @param {boolean} [saveFormatting] - Indicates whether formatting should be preserved.
     * @returns {void} Nothing is returned.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @throws DocxError `content/unsupported` when the markers are in different paragraphs.
     * @public
     */
    deleteBookmarkContent(saveFormatting: boolean = false): void {
        this.deleteRange(saveFormatting, false);
    }

    /**
     * Replaces the bookmark content with the specified text or TextBodyPart.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * navigator.replaceBookmarkContent('Fabrikam', true);
     * document.save('Result.docx');
     * ```
     *
     * @param {string | TextBodyPart} content - The text or content part used to replace the bookmark content.
     * @param {boolean} [saveFormatting] - Indicates whether formatting should be preserved.
     * @returns {void} Nothing is returned.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @throws DocxError `argument/invalid` when `content` is neither text nor a part.
     * @throws DocxError `content/unsupported` for ranges the delete does not support yet.
     * @public
     */
    replaceBookmarkContent(content: string | TextBodyPart, saveFormatting: boolean = false): void {
        this.requireSelected();
        if (typeof content === 'string') {
            this.deleteRange(saveFormatting, true);
            this.insertTextCore(content, saveFormatting, true);
        } else if (content instanceof TextBodyPart) {
            this.deleteRange(true, true);
            this.insertTextBodyPart(content);
        } else {
            throw new InvalidArgumentError('content must be a string or a TextBodyPart');
        }
    }

    /**
     * Replaces the bookmark content with the specified WordDocumentPart.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * let part: WordDocumentPart = navigator.getContent();
     * navigator.moveToBookmark('Bookmark2');
     * navigator.replaceContent(part);
     * document.save('Result.docx');
     * ```
     *
     * @param {WordDocumentPart} documentPart - The document part used to replace the bookmark content.
     * @returns {void} Nothing is returned.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @public
     */
    replaceContent(documentPart: WordDocumentPart): void {
        this.requireSelected();
        if (documentPart === undefined || documentPart === null) {
            throw new InvalidArgumentError('documentPart is required');
        }
        const sections: Section[] = documentPart.sections;
        const parts: TextBodyPart[] = sections.map((section: Section): TextBodyPart => {
            const part: TextBodyPart = new TextBodyPart();
            for (const item of section.body.items.toArray()) {
                part.copy(item, true);
            }
            return part;
        });
        withoutStyleImport(this.document, (): void => {
            if (parts.length <= 1) {
                this.replaceBookmarkContent(parts.length === 1 ? parts[0] : new TextBodyPart());
                return;
            }
            this.deleteRange(true, true);
            parts.forEach((part: TextBodyPart, i: number): void => {
                this.insertTextBodyPart(part);
                if (i < parts.length - 1) {
                    this.startSectionAtBookmarkEnd(sections[i + 1]);
                }
            });
        });
        const source: WordDocument | undefined = sections.length > 0 ? sectionSourceOf(sections[0]) : undefined;
        if (source !== undefined) {
            parts.forEach((part: TextBodyPart): void => this.importStyles(source, part));
        }
    }

    // Ends the current section at the bookmark end and starts a new one, with the properties of `source`,
    // holding everything that follows.
    private startSectionAtBookmarkEnd(source: Section): void {
        const { paragraph, index }: Cursor = this.cursor();
        const body: Body = this.bodyOf(paragraph);
        const sections: Section[] = this.document.sections.asArray().slice();
        const owner: Section | undefined = sections.find((section: Section): boolean => section.body === body);
        if (owner === undefined) {
            throw new DocxError('content/unsupported', 'Replacing content with several sections is only supported in a section body');
        }
        const following: BodyItem[] = body.items.toArray().slice(body.items.indexOf(paragraph) + 1);
        const tail: Paragraph = body.items.insert(body.items.indexOf(paragraph) + 1, new Paragraph(undefined));
        copyParagraphProps(paragraph, tail);
        copyListProps(paragraph, tail);
        let at: number = 0;
        for (const item of paragraph.items.snapshot().slice(index)) {
            paragraph.items.remove(item);
            tail.items.insert(at++, item);
        }
        const blocks: BlockContent[] = [tail, ...following].map((item: BodyItem): BlockContent => {
            body.items.remove(item);
            return bodyItemToBlock(item);
        });
        const created: Section = this.document.sections.add(copyPartSection(source, blocks, this.document));
        sections.splice(sections.indexOf(owner) + 1, 0, created);
        this.document.sections.replaceAll(sections);
    }

    // The pasted content keeps the look it had in its own document: the source definition of every
    // paragraph style it uses replaces a different definition of the same style in this document.
    private importStyles(source: WordDocument, part: TextBodyPart): void {
        const from: StyleCollection = styleCollectionFor(source);
        const to: StyleCollection = styleCollectionFor(this.document);
        const ids: Set<string> = new Set<string>();
        for (const item of part.bodyItems.toArray()) {
            if (item instanceof Paragraph && item.styleId !== undefined) {
                ids.add(item.styleId);
            }
        }
        // Replacing a style clears the references other styles hold to it, so they are put back at the end.
        const refs: Map<string, Array<string | undefined>> = new Map<string, Array<string | undefined>>();
        const refsOf: (style: Style) => Array<string | undefined> = (style: Style): Array<string | undefined> =>
            [style.basedOnId, style.nextStyleId, style.linkStyleId];
        for (const existing of to.stylesInOrder()) {
            refs.set(existing.styleId, refsOf(existing));
        }
        const copy: (id: string | undefined) => void = (id: string | undefined): void => {
            const style: Style | undefined = id === undefined ? undefined : from.getStyle(id);
            if (style === undefined || id === undefined) {
                return;
            }
            const element: OpenXmlElement = style.toDocxStyle().serialize();
            const current: Style | undefined = to.getStyle(id);
            if (current !== undefined) {
                if (serializeXml(element) === serializeXml(current.toDocxStyle().serialize())) {
                    return;
                }
                to.remove(id);
            }
            const shell: DocxStyle | undefined = parseDocxStyle(element);
            if (shell !== undefined) {
                to.addStyle(shell);
                refs.set(id, refsOf(style));
            }
        };
        for (const id of ids) {
            const style: Style | undefined = from.getStyle(id);
            copy(id);
            if (style !== undefined) {
                copy(style.basedOnId);
                copy(style.linkStyleId);
            }
        }
        for (const style of to.stylesInOrder()) {
            const saved: Array<string | undefined> | undefined = refs.get(style.styleId);
            if (saved === undefined) {
                continue;
            }
            const base: string | undefined = saved[0];
            const next: string | undefined = saved[1];
            const link: string | undefined = saved[2];
            if (style.basedOnId === undefined && base !== undefined && to.getStyle(base) !== undefined) {
                style.applyBaseStyle(base);
            }
            if (style.nextStyleId === undefined && next !== undefined && to.getStyle(next) !== undefined) {
                style.nextStyleId = next;
            }
            if (style.linkStyleId === undefined && link !== undefined && to.getStyle(link) !== undefined) {
                style.linkStyleId = link;
            }
        }
    }

    /**
     * Inserts the specified text body part at the current bookmark position.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * let part: TextBodyPart = navigator.getBookmarkContent();
     * navigator.moveToBookmark('Bookmark2');
     * navigator.insertTextBodyPart(part);
     * document.save('Result.docx');
     * ```
     *
     * @param {TextBodyPart} bodyPart - The content to insert.
     * @returns {void} Nothing is returned.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @throws DocxError `argument/invalid` when `bodyPart` is missing.
     * @public
     */
    insertTextBodyPart(bodyPart: TextBodyPart): void {
        const bookmark: Bookmark = this.requireSelected();
        if (bodyPart === undefined || bodyPart === null) {
            throw new InvalidArgumentError('bodyPart is required');
        }
        const marker: BookmarkStart | BookmarkEnd = this.isStart ? bookmark.bookmarkStart : this.requireEnd(bookmark);
        let target: Paragraph | undefined = marker.ownerParagraph;
        if (target === undefined) {
            throw new DocxError('content/unknown-bookmark', 'The bookmark is no longer in the document');
        }
        let position: number = target.items.indexOf(marker);
        if (!this.isStart) {
            const before: ParagraphItem[] = target.items.snapshot().slice(0, position);
            const body: Body | undefined = target.ownerTextBody;
            if (bookmark.name !== '_GoBack' && before.every(isMarker) && bookmark.bookmarkStart.ownerParagraph !== target && body !== undefined) {
                const index: number = body.items.indexOf(target);
                const previous: BodyItem | undefined = index > 0 ? body.items[index - 1] : undefined;
                if (previous instanceof Paragraph) {
                    target = previous;
                    position = previous.items.length;
                }
            }
            while (position > 0) {
                const before1: ParagraphItem = target.items[position - 1];
                if (before1 instanceof BookmarkStart && before1.name !== bookmark.name) {
                    position--;
                } else {
                    break;
                }
            }
        }
        const source: BodyItem[] = bodyPart.bodyItems.toArray();
        if (source.length === 0) {
            return;
        }
        const first: BodyItem = source[0];
        const last: BodyItem = source[source.length - 1];
        const body: Body | undefined = target.ownerTextBody;
        if (body === undefined) {
            throw new DocxError('content/unknown-bookmark', 'The bookmark is no longer in the document');
        }
        const multi: boolean = source.length > 1 || !(first instanceof Paragraph);
        let lower: Paragraph | undefined;
        if (multi) {
            const tail: ParagraphItem[] = target.items.snapshot().slice(position);
            lower = body.items.insert(body.items.indexOf(target) + 1, new Paragraph(undefined));
            let at: number = 0;
            if (last instanceof Paragraph) {
                copyParagraphProps(last, lower);
                copyListProps(last, lower);
                for (const item of copyParagraphItems(last)) {
                    lower.items.insert(at++, item);
                }
            }
            if (tail.some((item: ParagraphItem): boolean => !isMarker(item))) {
                copyParagraphProps(target, lower);
                if (target.numId !== undefined) {
                    copyListProps(target, lower);
                }
            }
            for (const item of tail) {
                target.items.remove(item);
                lower.items.insert(at++, item);
            }
            if (first instanceof Paragraph) {
                copyParagraphProps(first, target);
            }
        }
        if (first instanceof Paragraph) {
            let at: number = position;
            for (const item of copyParagraphItems(first)) {
                target.items.insert(at++, item);
            }
        }
        const from: number = first instanceof Paragraph ? 1 : 0;
        const to: number = lower !== undefined && last instanceof Paragraph ? source.length - 1 : source.length;
        let insertAt: number = body.items.indexOf(target) + 1;
        for (let i: number = from; i < to; i++) {
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            body.items.insert(insertAt++, source[i].clone());
        }
        const origin: WordDocument | undefined = partSourceOf(bodyPart);
        if (origin !== undefined && origin !== this.document) {
            this.importStyles(origin, bodyPart);
        }
    }

    // Deletes the range between the markers when both are in one body (a section body or one table cell),
    // following the paragraph and clean-up rules of the specification.
    private deleteRange(saveFormatting: boolean, replaceMode: boolean): void {
        const bookmark: Bookmark = this.requireSelected();
        const name: string = bookmark.name;
        const start: BookmarkStart = bookmark.bookmarkStart;
        const end: BookmarkEnd = this.requireEnd(bookmark);
        const first: Paragraph | undefined = start.ownerParagraph;
        const last: Paragraph | undefined = end.ownerParagraph;
        if (first === undefined || last === undefined) {
            throw new DocxError('content/unknown-bookmark', 'The bookmark is no longer in the document');
        }
        const body: Body | undefined = first.ownerTextBody;
        if (body === undefined || last.ownerTextBody !== body) {
            throw new DocxError('content/unsupported', 'Deleting bookmark content across bodies (tables, sections) is not supported yet');
        }
        const markers: Array<BookmarkStart | BookmarkEnd> = this.document.bookmarks.orderedMarkers();
        const inRange: Array<BookmarkStart | BookmarkEnd> = markers.slice(markers.indexOf(start) + 1, markers.indexOf(end));
        const bookmarkOf: Map<BookmarkStart | BookmarkEnd, Bookmark> = new Map<BookmarkStart | BookmarkEnd, Bookmark>();
        for (const pair of this.document.bookmarks.pairs()) {
            bookmarkOf.set(pair.bookmarkStart, pair);
            if (pair.bookmarkEnd !== undefined) {
                bookmarkOf.set(pair.bookmarkEnd, pair);
            }
        }
        const doomed: Array<BookmarkStart | BookmarkEnd> = [];
        for (const marker of inRange) {
            const pair: Bookmark | undefined = bookmarkOf.get(marker);
            if (pair === undefined || pair.bookmarkEnd === undefined) {
                continue;
            }
            if (marker instanceof BookmarkStart && marker.name === '_GoBack') {
                doomed.push(marker);
            } else if (marker.name.charAt(0) !== '_' && inRange.indexOf(pair.bookmarkStart) >= 0 && inRange.indexOf(pair.bookmarkEnd) >= 0) {
                doomed.push(marker);
            }
        }
        const firstItems: ParagraphItem[] = first.items.snapshot();
        const startAt: number = firstItems.indexOf(start);
        if (first === last) {
            // FR-061: a bookmark sharing the start or end point and ending (starting) inside the range is nested.
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            for (let i: number = startAt - 1; i >= 0 && isMarker(firstItems[i]); i--) {
                // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                const marker: ParagraphItem = firstItems[i];
                const pair: Bookmark | undefined = marker instanceof BookmarkStart ? bookmarkOf.get(marker) : undefined;
                if (pair !== undefined && pair.bookmarkEnd !== undefined && marker instanceof BookmarkStart &&
                    marker.name.charAt(0) !== '_' && inRange.indexOf(pair.bookmarkEnd) >= 0) {
                    doomed.push(pair.bookmarkStart, pair.bookmarkEnd);
                }
            }
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            for (let i: number = firstItems.indexOf(end) + 1; i < firstItems.length && isMarker(firstItems[i]); i++) {
                // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                const marker: ParagraphItem = firstItems[i];
                const pair: Bookmark | undefined = marker instanceof BookmarkEnd ? bookmarkOf.get(marker) : undefined;
                if (pair !== undefined && marker instanceof BookmarkEnd && marker.name.charAt(0) !== '_' &&
                    inRange.indexOf(pair.bookmarkStart) >= 0) {
                    doomed.push(pair.bookmarkStart, marker);
                }
            }
        }
        const survivors: Array<BookmarkStart | BookmarkEnd> = inRange.filter(
            (m: BookmarkStart | BookmarkEnd): boolean => doomed.indexOf(m) < 0
        );
        const middleFrom: number = body.items.indexOf(first) + 1;
        const middleTo: number = body.items.indexOf(last);
        for (const marker of survivors) {
            const owner: Paragraph | undefined = marker.ownerParagraph;
            if (owner !== undefined && owner !== first && owner !== last && owner.ownerTextBody !== body) {
                throw new DocxError('content/unsupported', 'A bookmark marker inside a table in the range cannot be kept yet');
            }
        }
        const fieldProof: boolean = name.toLowerCase() === '_fieldbookmark';
        const toRemove: (paragraph: Paragraph, lo: number, hi: number) => ParagraphItem[] =
            (paragraph: Paragraph, lo: number, hi: number): ParagraphItem[] => {
                const items: ParagraphItem[] = paragraph.items.snapshot();
                const extents: number[][] = fieldExtents(items);
                const out: ParagraphItem[] = [];
                const add: (item: ParagraphItem) => void = (item: ParagraphItem): void => {
                    if (out.indexOf(item) < 0) {
                        out.push(item);
                    }
                };
                for (let i: number = lo; i <= hi && i < items.length; i++) {
                    // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                    const item: ParagraphItem = items[i];
                    if (isMarker(item)) {
                        if (doomed.indexOf(item as BookmarkStart) >= 0) {
                            add(item);
                        }
                        continue;
                    }
                    add(item);
                    if (!fieldProof && (isFieldPart(item))) {
                        let best: number[] | undefined;
                        for (const extent of extents) {
                            if (extent[0] <= i && i <= extent[1] && (best === undefined || extent[1] - extent[0] < best[1] - best[0])) {
                                best = extent;
                            }
                        }
                        if (best !== undefined) {
                            for (let k: number = best[0]; k <= best[1]; k++) {
                                // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                                if (!isMarker(items[k])) {
                                    // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                                    add(items[k]);
                                }
                            }
                        }
                    }
                }
                return out;
            };
        // Formatting source: first text run after the start marker (FR-052).
        let formatSource: ReturnType<TextRange['characterFormat']['snapshot']> | undefined;
        if (saveFormatting) {
            const limit: number = first === last ? firstItems.indexOf(end) : firstItems.length;
            for (let i: number = startAt + 1; i < limit; i++) {
                // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                const item: ParagraphItem = firstItems[i];
                if (item instanceof TextRange && !isFieldPart(item)) {
                    formatSource = item.characterFormat.snapshot();
                    break;
                }
            }
        }
        const removals: Array<{ paragraph: Paragraph; items: ParagraphItem[] }> = [];
        if (first === last) {
            removals.push({ paragraph: first, items: toRemove(first, startAt + 1, firstItems.indexOf(end) - 1) });
        } else {
            removals.push({ paragraph: first, items: toRemove(first, startAt + 1, firstItems.length - 1) });
            removals.push({ paragraph: last, items: toRemove(last, 0, last.items.indexOf(end) - 1) });
        }
        const middle: BodyItem[] = [];
        const kept: ParagraphItem[] = [];
        for (let i: number = middleFrom; i < middleTo; i++) {
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            const item: BodyItem = body.items[i];
            middle.push(item);
            if (item instanceof Paragraph) {
                for (const marker of item.items.snapshot()) {
                    if (isMarker(marker) && doomed.indexOf(marker as BookmarkStart) < 0) {
                        kept.push(marker);
                    }
                }
            }
        }
        for (const entry of removals) {
            for (const item of entry.items) {
                entry.paragraph.items.remove(item);
            }
        }
        for (let i: number = middle.length - 1; i >= 0; i--) {
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            if (middle[i] instanceof Paragraph) {
                for (const marker of kept) {
                    const owner: Paragraph | undefined = (marker as BookmarkStart).ownerParagraph;
                    // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                    if (owner === middle[i]) {
                        owner.items.remove(marker);
                    }
                }
            }
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            body.items.remove(middle[i]);
        }
        if (kept.length > 0) {
            const holder: Paragraph = body.items.insert(body.items.indexOf(first) + 1, new Paragraph(undefined));
            kept.forEach((marker: ParagraphItem, i: number): void => holder.items.insert(i, marker));
        }
        if (formatSource !== undefined) {
            const run: TextRange = new TextRange(undefined, new WireRunGroup());
            first.items.insert(first.items.indexOf(start) + 1, run);
            run.characterFormat.hydrate(formatSource);
        }
        if (first !== last) {
            this.mergeParagraphs(body, first, last, replaceMode);
        }
        const again: Bookmark | undefined = this.document.bookmarks.findByName(name);
        if (again !== undefined) {
            this.selected = again;
        }
        this.isStart = false;
        this.isAfter = false;
    }

    // Empty-paragraph clean-up after a several-paragraph delete (PROC-BN-09 D2.7).
    private mergeParagraphs(body: Body, first: Paragraph, last: Paragraph, replaceMode: boolean): void {
        const hasContent: (p: Paragraph) => boolean =
            (p: Paragraph): boolean => p.items.snapshot().some((item: ParagraphItem): boolean => !isMarker(item));
        const head: boolean = hasContent(first);
        const tail: boolean = hasContent(last);
        if (tail) {
            moveItems(first, last, 0);
            body.items.remove(first);
        } else if (head) {
            moveItems(last, first, first.items.length);
            body.items.remove(last);
        } else {
            const nextIndex: number = body.items.indexOf(last) + 1;
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            const next: BodyItem | undefined = nextIndex < body.items.length ? body.items[nextIndex] : undefined;
            if (!replaceMode && next instanceof Paragraph) {
                moveItems(last, next, 0);
                moveItems(first, next, 0);
                body.items.remove(last);
                body.items.remove(first);
            } else {
                moveItems(last, first, first.items.length);
                body.items.remove(last);
            }
        }
    }

    /**
     * Returns the bookmark content as a TextBodyPart.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * let part: TextBodyPart = navigator.getBookmarkContent();
     * navigator.moveToBookmark('Bookmark2');
     * navigator.insertTextBodyPart(part);
     * document.save('Result.docx');
     * ```
     *
     * @returns {TextBodyPart} The copied content.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @throws DocxError `content/unsupported` when the markers are in different bodies.
     * @public
     */
    getBookmarkContent(): TextBodyPart {
        const part: TextBodyPart = this.copyRange().part;
        rememberPartSource(part, this.document);
        return part;
    }

    /**
     * Returns the bookmark content as a WordDocumentPart.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let navigator: BookmarksNavigator = new BookmarksNavigator(document);
     * navigator.moveToBookmark('Bookmark1');
     * let part: WordDocumentPart = navigator.getContent();
     * navigator.moveToBookmark('Bookmark2');
     * navigator.replaceContent(part);
     * document.save('Result.docx');
     * ```
     *
     * @returns {WordDocumentPart} The copied content.
     * @throws DocxError `navigation/no-bookmark-selected` when no bookmark is selected.
     * @throws DocxError `content/unsupported` for ranges that are not inside section bodies.
     * @public
     */
    getContent(): WordDocumentPart {
        const bookmark: Bookmark = this.requireSelected();
        const first: Paragraph | undefined = bookmark.bookmarkStart.ownerParagraph;
        const last: Paragraph | undefined = this.requireEnd(bookmark).ownerParagraph;
        const firstBody: Body | undefined = first === undefined ? undefined : first.ownerTextBody;
        const lastBody: Body | undefined = last === undefined ? undefined : last.ownerTextBody;
        const sections: Section[] = this.document.sections.asArray().slice();
        const from: number = sections.findIndex((section: Section): boolean => section.body === firstBody);
        const to: number = sections.findIndex((section: Section): boolean => section.body === lastBody);
        const part: WordDocumentPart = new WordDocumentPart();
        if (first !== undefined && last !== undefined && firstBody !== undefined && from >= 0 && to > from) {
            for (let k: number = from; k <= to; k++) {
                // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                const owner: Section = sections[k];
                const items: TextBodyPart = this.copySectionRange(owner.body, k === from ? first : undefined, k === to ? last : undefined);
                part.sections.push(this.partSection(owner, items));
            }
            return part;
        }
        const range: RangeCopy = this.copyRange();
        const owner: Section | undefined = sections.find((section: Section): boolean => section.body === range.body);
        if (owner === undefined) {
            throw new DocxError('content/unsupported', 'Reading content outside a section body is not supported yet');
        }
        part.sections.push(this.partSection(owner, range.part));
        return part;
    }

    // Moves the copied items into a detached section that keeps the page setup of `owner`.
    private partSection(owner: Section, items: TextBodyPart): Section {
        const blocks: BlockContent[] = [];
        for (const item of items.bodyItems.toArray()) {
            items.bodyItems.remove(item);
            blocks.push(bodyItemToBlock(item));
        }
        const section: Section = owner.cloneWithBlocks(blocks);
        rememberSectionSource(section, this.document);
        return section;
    }

    // Copies the part of one section body that the bookmark covers: from the start paragraph (after the start
    // marker) when `first` is given, to the end paragraph (before the end marker) when `last` is given.
    private copySectionRange(body: Body, first: Paragraph | undefined, last: Paragraph | undefined): TextBodyPart {
        const bookmark: Bookmark = this.requireSelected();
        const from: number = first === undefined ? 0 : body.items.indexOf(first);
        const to: number = last === undefined ? body.items.length - 1 : body.items.indexOf(last);
        const part: TextBodyPart = new TextBodyPart();
        for (let i: number = from; i <= to; i++) {
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            const source: BodyItem = body.items[i];
            const copy: BodyItem = source.clone();
            part.bodyItems.add(copy);
            if (copy instanceof Paragraph && source instanceof Paragraph) {
                const trimStart: number = source === first ? source.items.indexOf(bookmark.bookmarkStart) + 1 : 0;
                const trimEnd: number = source === last ? source.items.indexOf(this.requireEnd(bookmark)) : source.items.length;
                for (let k: number = copy.items.length - 1; k >= 0; k--) {
                    if (k < trimStart || k >= trimEnd) {
                        copy.items.removeAt(k);
                    }
                }
            }
        }
        return part;
    }

    // Copies P..Q of one body, trimmed to the covered items (PROC-BN-02 step 2).
    private copyRange(): RangeCopy {
        const bookmark: Bookmark = this.requireSelected();
        const start: BookmarkStart = bookmark.bookmarkStart;
        const end: BookmarkEnd = this.requireEnd(bookmark);
        const first: Paragraph | undefined = start.ownerParagraph;
        const last: Paragraph | undefined = end.ownerParagraph;
        if (first === undefined || last === undefined) {
            throw new DocxError('content/unknown-bookmark', 'The bookmark is no longer in the document');
        }
        const body: Body | undefined = first.ownerTextBody;
        if (body !== undefined && last.ownerTextBody !== body) {
            const tableRange: RangeCopy | undefined = this.copyTableRange(bookmark, body, last.ownerTextBody);
            if (tableRange !== undefined) {
                return tableRange;
            }
        }
        if (body === undefined || last.ownerTextBody !== body) {
            throw new DocxError('content/unsupported', 'Reading content across bodies is not supported yet');
        }
        const part: TextBodyPart = this.copyItems(body, body.items.indexOf(first), body.items.indexOf(last), start, end);
        return { body, part };
    }

    // Clones body items `from..to`; the first and last paragraph are trimmed to the markers when given.
    private copyItems(body: Body, from: number, to: number, start: BookmarkStart | undefined, end: BookmarkEnd | undefined): TextBodyPart {
        const part: TextBodyPart = new TextBodyPart();
        for (let i: number = from; i <= to; i++) {
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            const original: BodyItem = body.items[i];
            const copy: BodyItem = original.clone();
            part.bodyItems.add(copy);
            if (copy instanceof Paragraph && original instanceof Paragraph) {
                const trimEnd: number = i === to && end !== undefined && end.ownerParagraph === original ?
                    original.items.indexOf(end) : copy.items.length;
                const trimStart: number = i === from && start !== undefined && start.ownerParagraph === original ?
                    original.items.indexOf(start) + 1 : 0;
                for (let k: number = copy.items.length - 1; k >= 0; k--) {
                    if (k < trimStart || k >= trimEnd) {
                        copy.items.removeAt(k);
                    }
                }
            }
        }
        return part;
    }

    // Copies a range whose markers sit in different sections, one part section per covered section.
    private copyAcrossSections(): WordDocumentPart | undefined {
        const bookmark: Bookmark = this.requireSelected();
        const start: BookmarkStart = bookmark.bookmarkStart;
        const end: BookmarkEnd = this.requireEnd(bookmark);
        const first: Paragraph | undefined = start.ownerParagraph;
        const last: Paragraph | undefined = end.ownerParagraph;
        if (first === undefined || last === undefined) {
            return undefined;
        }
        const sections: Section[] = [];
        for (let i: number = 0; i < this.document.sections.count; i++) {
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            sections.push(this.document.sections[i]);
        }
        const a: number = sections.findIndex((s: Section): boolean => s.body === first.ownerTextBody);
        const b: number = sections.findIndex((s: Section): boolean => s.body === last.ownerTextBody);
        if (a < 0 || b <= a) {
            return undefined;
        }
        const result: WordDocumentPart = new WordDocumentPart();
        for (let i: number = a; i <= b; i++) {
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            const owner: Section = sections[i];
            const body: Body = owner.body;
            const from: number = i === a ? body.items.indexOf(first) : 0;
            const to: number = i === b ? body.items.indexOf(last) : body.items.length - 1;
            const part: TextBodyPart = this.copyItems(body, from, to, i === a ? start : undefined, i === b ? end : undefined);
            const blocks: BlockContent[] = [];
            for (const item of part.bodyItems.toArray()) {
                part.bodyItems.remove(item);
                blocks.push(bodyItemToBlock(item));
            }
            const section: Section = owner.cloneWithBlocks(blocks);
            rememberSectionSource(section, this.document);
            result.sections.push(section);
        }
        return result;
    }

    // Copies the covered rectangle when both markers are in cells of one table (PROC-BN-02 step 4).
    // Returns `undefined` when the markers are not in cells of the same table.
    private copyTableRange(bookmark: Bookmark, startBody: Body, endBody: Body | undefined): RangeCopy | undefined {
        if (!(startBody instanceof TableCell) || !(endBody instanceof TableCell)) {
            return undefined;
        }
        const startRow: TableRow | undefined = startBody.ownerRowOrUndefined();
        const endRow: TableRow | undefined = endBody.ownerRowOrUndefined();
        const table: Table | undefined = startRow === undefined ? undefined : startRow.ownerTable;
        const owner: Body | undefined = table === undefined ? undefined : table.ownerTextBody;
        if (table === undefined || endRow === undefined || endRow.ownerTable !== table || owner === undefined) {
            return undefined;
        }
        const rows: TableRow[] = table.listRows();
        const r1: number = rows.indexOf(startRow);
        const r2: number = rows.indexOf(endRow);
        if (r1 < 0 || r2 < r1) {
            return undefined;
        }
        const endCells: number = endRow.listCells().length;
        const f: number = bookmark.firstColumn;
        const l: number = bookmark.lastColumn;
        const inside: (c: number) => boolean = (c: number): boolean => c >= 0 && c < endCells;
        let c1: number = 0;
        let c2: number = endCells - 1;
        if (inside(f) && f <= l) {
            c1 = f;
            c2 = inside(l) ? l : endCells - 1;
        }
        const part: TextBodyPart = new TextBodyPart();
        const isOwnMarker: (item: ParagraphItem) => boolean = (item: ParagraphItem): boolean =>
            (item instanceof BookmarkStart || item instanceof BookmarkEnd) && (item.name === bookmark.name || item.name === '_GoBack');
        const stripMarkers: (cell: TableCell) => void = (cell: TableCell): void => {
            for (const item of cell.items.toArray()) {
                if (item instanceof Paragraph) {
                    for (const marker of item.items.snapshot().filter(isOwnMarker)) {
                        item.items.remove(marker);
                    }
                }
            }
        };
        if (r1 === r2 && c1 === c2) {
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            const cell: TableCell = rows[r1].listCells()[c1];
            for (const item of cell.items.toArray()) {
                const copy: BodyItem = item.clone();
                part.bodyItems.add(copy);
                if (copy instanceof Paragraph) {
                    for (const marker of copy.items.snapshot().filter(isOwnMarker)) {
                        copy.items.remove(marker);
                    }
                }
            }
            return { body: owner, part };
        }
        const copy: Table = table.clone();
        const copyRows: TableRow[] = copy.listRows();
        for (let i: number = copyRows.length - 1; i > r2; i--) {
            copy.rows.removeAt(i);
        }
        for (let i: number = r1 - 1; i >= 0; i--) {
            copy.rows.removeAt(i);
        }
        let gridColumns: number = 0;
        for (const row of copy.listRows()) {
            const cells: TableCell[] = row.listCells();
            // Grid columns of the removed leading cells are absorbed by the first kept cell so the row still fills the grid.
            let leading: number = 0;
            let covered: number = 0;
            for (let i: number = 0; i < cells.length && i <= c2; i++) {
                // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                const span: number = cells[i].gridSpan || 1;
                covered += span;
                if (i < c1) {
                    leading += span;
                }
            }
            gridColumns = Math.max(gridColumns, covered);
            const count: number = cells.length;
            for (let i: number = count - 1; i >= 0; i--) {
                if ((i < c1 || i > c2) && row.listCells().length > 1) {
                    row.cells.removeAt(i);
                }
            }
            const kept: TableCell[] = row.listCells();
            if (leading > 0 && kept.length > 0) {
                const first: TableCell = kept[0];
                first.gridSpan = (first.gridSpan || 1) + leading;
            }
            for (const cell of kept) {
                stripMarkers(cell);
            }
        }
        copy.truncateGridColumns(gridColumns);
        part.bodyItems.add(copy);
        return { body: owner, part };
    }

    private requireSelected(): Bookmark {
        if (this.selected === undefined) {
            throw new DocxError('navigation/no-bookmark-selected', 'Move to a bookmark first');
        }
        return this.selected;
    }

    private requireEnd(bookmark: Bookmark): BookmarkEnd {
        const end: BookmarkEnd | undefined = bookmark.bookmarkEnd;
        if (end === undefined) {
            throw new DocxError('content/unknown-bookmark', 'The bookmark has no end marker');
        }
        return end;
    }

    // Cursor index, computed from the markers' current positions (SPEC-BN-030).
    private cursor(): Cursor {
        const bookmark: Bookmark = this.requireSelected();
        const anchor: BookmarkStart | BookmarkEnd = this.isStart ? bookmark.bookmarkStart : this.requireEnd(bookmark);
        const paragraph: Paragraph | undefined = anchor.ownerParagraph;
        if (paragraph === undefined) {
            throw new DocxError('content/unknown-bookmark', 'The bookmark is no longer in the document');
        }
        return { paragraph, index: paragraph.items.indexOf(anchor) + (this.isAfter ? 1 : 0) };
    }
}

interface RangeCopy {
    readonly body: Body;
    readonly part: TextBodyPart;
}

function isMarker(item: ParagraphItem): boolean {
    return item instanceof BookmarkStart || item instanceof BookmarkEnd;
}

function isFieldPart(item: ParagraphItem): boolean {
    return typeof item === 'object' && item !== null && ('fieldMarkType' in item || 'fieldType' in item);
}

// Index ranges `[begin, end]` of every field in `items`; an unterminated field runs to the last item.
function fieldExtents(items: ParagraphItem[]): number[][] {
    const extents: number[][] = [];
    const stack: number[] = [];
    items.forEach((item: ParagraphItem, i: number): void => {
        if (typeof item !== 'object' || item === null) {
            return;
        }
        if ('fieldMarkType' in item) {
            if ((item as { fieldMarkType: unknown }).fieldMarkType === 'end') {
                const begin: number | undefined = stack.pop();
                extents.push([begin === undefined ? 0 : begin, i]);
            }
        } else if ('fieldType' in item) {
            stack.push(i);
        }
    });
    for (const begin of stack) {
        extents.push([begin, items.length - 1]);
    }
    return extents;
}

function copyListProps(from: Paragraph, to: Paragraph): void {
    to.numId = from.numId;
    to.listLevel = from.listLevel;
}

function moveItems(from: Paragraph, to: Paragraph, at: number): void {
    let index: number = at;
    for (const item of from.items.snapshot()) {
        from.items.remove(item);
        to.items.insert(index++, item);
    }
}

function copyParagraphProps(from: Paragraph, to: Paragraph): void {
    to.styleId = from.styleId;
    to.paragraphFormat.hydrate(from.paragraphFormat.clone().snapshot());
    to.breakCharacterFormat.hydrate(from.breakCharacterFormat.clone().snapshot());
}

interface Cursor {
    readonly paragraph: Paragraph;
    readonly index: number;
}

export { TextBodyPart, WordDocumentPart } from './body-parts';
