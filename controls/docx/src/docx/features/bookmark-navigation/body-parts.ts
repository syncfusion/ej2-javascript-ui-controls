import { DetachedObjectError, InvalidArgumentError } from '../../core/errors/docx-error';
import { Body } from '../document/body';
import { BodyItem } from '../document/body-item';
import { BodyItemCollection, markCopyOnAddBody } from '../document/body-item-collection';
import { Section } from '../document/section';
import { BlockContent, Paragraph } from '../document/paragraph';
import { ParagraphItem } from '../document/paragraph-item';
import { WordDocument } from '../document/document';
import { PageSetup } from '../sections/index';
import { copySectionHeaderFooterParts } from '../headers-footers/index';
import { stylesFor } from '../styles/index';

/** Source document of each part section, needed to copy its header and footer parts. */
const sectionSources: WeakMap<Section, WordDocument> = new WeakMap<Section, WordDocument>();

/**
 * Runs `action` with style import switched off on `document`, then restores the previous setting.
 *
 * @param {WordDocument} document - The destination document.
 * @param {Function} action - The work to run.
 * @returns {void} Nothing is returned.
 * @private
 */
export function withoutStyleImport(document: WordDocument, action: () => void): void {
    const saved: boolean = document.importStyles;
    document.importStyles = false;
    try {
        action();
    } finally {
        document.importStyles = saved;
    }
}

/**
 * Copies a part section around new body content and prepares it for adding to `destination`.
 *
 * @param {Section} section - The section of a {@link WordDocumentPart}.
 * @param {ReadonlyArray<BlockContent>} blocks - The body content of the copy.
 * @param {WordDocument} destination - The document the copy will be added to.
 * @returns {Section} The detached copy.
 * @private
 */
export function copyPartSection(section: Section, blocks: ReadonlyArray<BlockContent>, destination: WordDocument): Section {
    const copy: Section = section.cloneWithBlocks(blocks);
    const source: WordDocument | undefined = sectionSources.get(section);
    const setup: unknown = copy.pageSetup;
    if (source !== undefined && setup instanceof PageSetup && setup.headerFooterReferences.length > 0) {
        // The copy still names the source package's header and footer relationships.
        copySectionHeaderFooterParts(source, destination, setup, setup);
    }
    return copy;
}

const partSources: WeakMap<object, WordDocument> = new WeakMap<object, WordDocument>();

/**
 * Returns the document a text body part was read from, when known.
 *
 * @param {object} part - The text body part.
 * @returns {WordDocument | undefined} The source document.
 * @private
 */
export function partSourceOf(part: object): WordDocument | undefined {
    return partSources.get(part);
}

/**
 * Records the document a text body part was read from.
 *
 * @param {object} part - The text body part.
 * @param {WordDocument} source - The source document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function rememberPartSource(part: object, source: WordDocument): void {
    partSources.set(part, source);
}

/**
 * Records the document a part section was copied from.
 *
 * @param {Section} section - The detached section.
 * @param {WordDocument} source - The document it was copied from.
 * @returns {void} Nothing is returned.
 * @private
 */
export function sectionSourceOf(section: Section): WordDocument | undefined {
    return sectionSources.get(section);
}

/**
 * Records the document a part section was copied from.
 *
 * @param {Section} section - The detached section.
 * @param {WordDocument} source - The document the section was copied from.
 * @returns {void} Nothing is returned.
 * @private
 */
export function rememberSectionSource(section: Section, source: WordDocument): void {
    sectionSources.set(section, source);
}

/**
 * Represents the part of the text body items.
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(data);
 * let part: TextBodyPart = new TextBodyPart(document);
 * part.copy(document.sections[0].body.items[0], true);
 * part.pasteAtEnd(document.sections[0].body);
 * document.save('Result.docx');
 * ```
 *
 * @public
 */
export class TextBodyPart {
    private readonly body: Body;
    private readonly boundDocument: WordDocument | undefined;

    /**
     * Initializes a new instance of the TextBodyPart class, optionally bound to the specified WordDocument.
     *
     * @param {WordDocument} [document] - The WordDocument instance.
     * @throws DocxError `argument/invalid` when an argument is passed that is `null`.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: TextBodyPart = new TextBodyPart(document);
     * part.copy(document.sections[0].body.items[0], true);
     * part.pasteAtEnd(document.sections[0].body);
     * document.save('Result.docx');
     * ```
     * @public
     */
    constructor(document?: WordDocument) {
        if (document === null) {
            throw new InvalidArgumentError('document must not be null');
        }
        this.boundDocument = document;
        // A detached Body cannot accept items; a private scratch document supplies the owner.
        const scratch: WordDocument = WordDocument.create();
        this.body = scratch.sections[0].body;
        this.body.items.clear();
        markCopyOnAddBody(this.body);
    }

    /**
     * Gets the collection of text body items.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: TextBodyPart = new TextBodyPart(document);
     * part.copy(document.sections[0].body.items[0], true);
     * let count: number = part.bodyItems.count;
     * document.sections[0].body.appendParagraph().appendText('Copied items: ' + count);
     * document.save('Result.docx');
     * ```
     *
     * @public
     */
    get bodyItems(): BodyItemCollection {
        return this.body.items;
    }

    /**
     * Gets the document this part was bound to at construction, if any.
     *
     * @private
     */
    get document(): WordDocument | undefined {
        return this.boundDocument;
    }

    /**
     * Clears all text body items.
     *
     * @returns {void} Nothing is returned.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: TextBodyPart = new TextBodyPart(document);
     * part.copy(document.sections[0].body.items[0], true);
     * part.clear();
     * document.save('Result.docx');
     * ```
     * @public
     */
    clear(): void {
        this.body.items.clear();
    }

    /**
     * Releases all resources used by the text body part.
     *
     * @returns {void} Nothing is returned.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: TextBodyPart = new TextBodyPart(document);
     * part.copy(document.sections[0].body.items[0], true);
     * part.pasteAtEnd(document.sections[0].body);
     * part.close();
     * document.save('Result.docx');
     * ```
     * @public
     */
    close(): void {
        this.clear();
    }

    /**
     * Copies the specified text body item.
     *
     * @param {BodyItem} bodyItem - The text body item to copy.
     * @param {boolean} clone - True to add a copy of the item; otherwise false.
     * @returns {void} Nothing is returned.
     * @throws DocxError `argument/invalid` when `bodyItem` is missing.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: TextBodyPart = new TextBodyPart(document);
     * part.copy(document.sections[0].body.items[0], true);
     * part.pasteAtEnd(document.sections[0].body);
     * document.save('Result.docx');
     * ```
     * @public
     */
    copy(bodyItem: BodyItem, clone: boolean): void;
    /**
     * Copies the specified paragraph item.
     *
     * @param {ParagraphItem} paragraphItem - The paragraph item to copy.
     * @param {boolean} clone - True to add a copy of the item; otherwise false.
     * @returns {void} Nothing is returned.
     * @throws DocxError `argument/invalid` when the item is missing.
     * @throws DocxError `model/detached-object` when the item cannot be copied or added.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let part: TextBodyPart = new TextBodyPart(document);
     * part.copy(paragraph.items[0], true);
     * part.pasteAtEnd(document.sections[0].body);
     * document.save('Result.docx');
     * ```
     * @public
     */
    copy(paragraphItem: ParagraphItem, clone: boolean): void;
    copy(bodyItem: BodyItem | ParagraphItem, clone: boolean): void {
        if (bodyItem === undefined || bodyItem === null) {
            throw new InvalidArgumentError('bodyItem is required');
        }
        if (bodyItem instanceof ParagraphItem) {
            this.copyInline(bodyItem, clone);
            return;
        }
        this.body.items.add(clone ? bodyItem.clone() : bodyItem);
    }

    /**
     * Adds an inline item to the part inside a new paragraph: the item itself when `clone` is `false`
     * (it must be detached), or a copy when `clone` is `true` (the item must be in a paragraph).
     *
     * @param {ParagraphItem} paragraphItem - The inline item.
     * @param {boolean} clone - Whether to add a copy.
     * @returns {void} Nothing is returned.
     * @throws DocxError `argument/invalid` when `paragraphItem` is missing.
     * @throws DocxError `model/detached-object` when `clone` is `true` and the item is in no paragraph, or `clone` is `false` and the item is attached.
     * @private
     */
    private copyInline(paragraphItem: ParagraphItem, clone: boolean): void {
        if (paragraphItem === undefined || paragraphItem === null) {
            throw new InvalidArgumentError('paragraphItem is required');
        }
        let item: ParagraphItem = paragraphItem;
        if (clone) {
            const owner: Paragraph | undefined = paragraphItem.ownerParagraph;
            if (owner === undefined) {
                throw new DetachedObjectError('The item is not in a paragraph, so it cannot be copied');
            }
            item = copyParagraphItems(owner)[owner.items.indexOf(paragraphItem)];
        }
        this.body.appendParagraph().items.add(item);
    }

    /**
     * Pastes the text body part at the specified location.
     *
     * @param {Body} body - The target text body.
     * @param {number} itemIndex - The index of the text body item.
     * @param {number} [paragraphItemIndex] - The index of the paragraph item within the target paragraph.
     * @returns {void} Nothing is returned.
     * @throws RangeError when an index is outside its range.
     * @throws DocxError `argument/invalid` when `body` is missing, or `paragraphItemIndex` is given and the target is not a paragraph.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: TextBodyPart = new TextBodyPart(document);
     * part.copy(document.sections[0].body.items[0], true);
     * part.pasteAt(document.sections[0].body, 0);
     * document.save('Result.docx');
     * ```
     * @public
     */
    pasteAt(body: Body, itemIndex: number, paragraphItemIndex?: number): void {
        if (body === undefined || body === null) {
            throw new InvalidArgumentError('body is required');
        }
        withoutStyleImport(body.owningDocument(), (): void => this.pasteAtCore(body, itemIndex, paragraphItemIndex));
    }

    private pasteAtCore(body: Body, itemIndex: number, paragraphItemIndex?: number): void {
        if (itemIndex < 0 || itemIndex > body.items.length) {
            throw new RangeError(`Body item index ${String(itemIndex)} is out of range`);
        }
        if (paragraphItemIndex === undefined) {
            this.pasteItems(body, itemIndex, 0);
            return;
        }
        // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
        const target: BodyItem | undefined = body.items[itemIndex];
        if (!(target instanceof Paragraph)) {
            throw new InvalidArgumentError('paragraphItemIndex needs a paragraph at itemIndex');
        }
        if (paragraphItemIndex < 0 || paragraphItemIndex > target.items.length) {
            throw new RangeError(`Paragraph item index ${String(paragraphItemIndex)} is out of range`);
        }
        this.pasteInto(target, paragraphItemIndex);
    }

    /**
     * Pastes the text body part after the specified text body item or paragraph item.
     *
     * @param {BodyItem | ParagraphItem} item - The item to paste after.
     * @returns {void} Nothing is returned.
     * @throws DocxError `argument/invalid` when `item` is missing.
     * @throws DocxError `model/detached-object` when `item` is not in a body or paragraph.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: TextBodyPart = new TextBodyPart(document);
     * part.copy(document.sections[0].body.items[0], true);
     * part.pasteAfter(document.sections[0].body.items[0]);
     * document.save('Result.docx');
     * ```
     * @public
     */
    pasteAfter(item: BodyItem | ParagraphItem): void {
        if (item === undefined || item === null) {
            throw new InvalidArgumentError('item is required');
        }
        if (item instanceof ParagraphItem) {
            const owner: Paragraph | undefined = item.ownerParagraph;
            if (owner === undefined) {
                throw new DetachedObjectError('The item is not in a paragraph');
            }
            this.pasteInto(owner, owner.items.indexOf(item) + 1);
            return;
        }
        const body: Body | undefined = item.ownerTextBody;
        if (body === undefined) {
            throw new DetachedObjectError('The item is not in a body');
        }
        this.pasteItems(body, body.items.indexOf(item) + 1, 0);
    }

    /**
     * Pastes the text body part at the end of the specified text body.
     *
     * @param {Body} body - The target text body.
     * @returns {void} Nothing is returned.
     * @throws DocxError `argument/invalid` when `body` is missing.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: TextBodyPart = new TextBodyPart(document);
     * part.copy(document.sections[0].body.items[0], true);
     * part.pasteAtEnd(document.sections[0].body);
     * document.save('Result.docx');
     * ```
     * @public
     */
    pasteAtEnd(body: Body): void {
        if (body === undefined || body === null) {
            throw new InvalidArgumentError('body is required');
        }
        this.pasteItems(body, body.items.length, 0);
    }

    private pasteItems(body: Body, index: number, skip: number): void {
        const items: BodyItem[] = this.body.items.toArray();
        for (let k: number = skip; k < items.length; k++) {
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            body.items.insert(index + k - skip, items[k].clone());
        }
    }

    // First paragraph's items go into `target` at `at`; the remaining items follow `target`.
    private pasteInto(target: Paragraph, at: number): void {
        const items: BodyItem[] = this.body.items.toArray();
        if (items.length === 0) {
            return;
        }
        let skip: number = 0;
        const first: BodyItem = items[0];
        if (first instanceof Paragraph) {
            const moved: ParagraphItem[] = copyParagraphItems(first);
            for (let k: number = 0; k < moved.length; k++) {
                // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
                target.items.insert(at + k, moved[k]);
            }
            skip = 1;
        }
        const body: Body | undefined = target.ownerTextBody;
        if (body !== undefined) {
            this.pasteItems(body, body.items.indexOf(target) + 1, skip);
        }
    }

    /**
     * Returns the contents of the text body part as a new Word document.
     *
     * @returns {WordDocument} The new Word document.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: TextBodyPart = new TextBodyPart(document);
     * part.copy(document.sections[0].body.items[0], true);
     * let result: WordDocument = part.getAsWordDocument();
     * result.save('Result.docx');
     * ```
     * @public
     */
    getAsWordDocument(): WordDocument {
        const document: WordDocument = WordDocument.create();
        if (this.body.items.length > 0) {
            const target: Body = document.sections[0].body;
            target.items.clear();
            for (const item of this.body.items.toArray()) {
                target.items.add(item.clone());
            }
        }
        return document;
    }
}

/**
 * Represents a collection of document sections.
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(data);
 * let part: WordDocumentPart = new WordDocumentPart(document);
 * let result: WordDocument = part.getAsWordDocument();
 * result.save('Result.docx');
 * ```
 *
 * @public
 */
export class WordDocumentPart {
    private readonly list: Section[] = [];

    /**
     * Initializes a new instance of the WordDocumentPart class, optionally loaded from the specified WordDocument.
     *
     * @param {WordDocument} [document] - The WordDocument instance.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: WordDocumentPart = new WordDocumentPart(document);
     * let result: WordDocument = part.getAsWordDocument();
     * result.save('Result.docx');
     * ```
     * @public
     */
    constructor(document?: WordDocument) {
        if (document === null) {
            throw new InvalidArgumentError('document must not be null');
        }
        if (document !== undefined) {
            this.load(document);
        }
    }

    /**
     * Gets the sections in the document part.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: WordDocumentPart = new WordDocumentPart(document);
     * let count: number = part.sections.count;
     * document.sections[0].body.appendParagraph().appendText('Sections in part: ' + count);
     * document.save('Result.docx');
     * ```
     *
     * @public
     */
    get sections(): Section[] {
        return this.list;
    }

    /**
     * Loads the specified Word document into this document part.
     *
     * The part holds cloned copies of the sections, so modifying it does not affect the original document.
     *
     * @param {WordDocument} document - The source Word document.
     * @returns {void} Nothing is returned.
     * @throws DocxError `argument/invalid` when `document` is missing.
     *
     * ```typescript
     * let source: WordDocument = WordDocument.open(data);
     * let part: WordDocumentPart = new WordDocumentPart();
     * part.load(source);
     * let result: WordDocument = part.getAsWordDocument();
     * result.save('Result.docx');
     * ```
     * @public
     */
    load(document: WordDocument): void {
        if (document === undefined || document === null) {
            throw new InvalidArgumentError('document is required');
        }
        this.list.length = 0;
        for (let i: number = 0; i < document.sections.count; i++) {
            // eslint-disable-next-line security/detect-object-injection -- integer index into a local array, not a user-controlled property name
            const copy: Section = document.sections[i].clone();
            sectionSources.set(copy, document);
            this.list.push(copy);
        }
    }

    /**
     * Releases all resources used by this document part.
     *
     * @returns {void} Nothing is returned.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: WordDocumentPart = new WordDocumentPart(document);
     * let result: WordDocument = part.getAsWordDocument();
     * part.close();
     * result.save('Result.docx');
     * ```
     * @public
     */
    close(): void {
        this.list.length = 0;
    }

    /**
     * Returns the content of this document part as a new Word document.
     *
     * @returns {WordDocument} The new Word document.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let part: WordDocumentPart = new WordDocumentPart(document);
     * let result: WordDocument = part.getAsWordDocument();
     * result.save('Result.docx');
     * ```
     * @public
     */
    getAsWordDocument(): WordDocument {
        const document: WordDocument = WordDocument.create();
        if (this.list.length > 0) {
            let defaultsFrom: WordDocument | undefined;
            for (const section of this.list) {
                const copy: Section = section.clone();
                const source: WordDocument | undefined = sectionSources.get(section);
                if (source !== undefined) {
                    if (defaultsFrom === undefined) {
                        defaultsFrom = source;
                    }
                    // Adding the copy imports its styles, lists, pictures, hyperlinks, comments and header/footer parts.
                    copy.setCloneSource(source);
                }
                document.sections.add(copy);
            }
            if (defaultsFrom !== undefined) {
                stylesFor(document).replaceDocDefaults(stylesFor(defaultsFrom).docDefaults);
            }
            document.sections.removeAt(0);
        }
        return document;
    }
}

let scratchBodyValue: Body | undefined;

/**
 * Returns copies of a paragraph's inline items, detached so they can be added to another paragraph.
 *
 * Items can only be detached from an attached paragraph, so the copy is made in a private scratch body.
 *
 * @param {Paragraph} paragraph - The source paragraph.
 * @returns {ParagraphItem[]} Detached copies of the items, in order.
 * @private
 */
export function copyParagraphItems(paragraph: Paragraph): ParagraphItem[] {
    if (scratchBodyValue === undefined) {
        scratchBodyValue = WordDocument.create().sections[0].body;
        scratchBodyValue.items.clear();
        markCopyOnAddBody(scratchBodyValue);
    }
    const copy: Paragraph = scratchBodyValue.items.add(paragraph.clone());
    const items: ParagraphItem[] = copy.items.snapshot();
    for (const item of items) {
        copy.items.remove(item);
    }
    scratchBodyValue.items.clear();
    return items;
}
