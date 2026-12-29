import { BodyItemCollection, BodyItemCollectionHost } from './body-item-collection';
import { EntityType } from './entity-type';
import { BodyItem, isBodyItemInstance } from './body-item';
import { Entity } from './entity';
import { bodyItemToBlock } from './body-item-adapters';
import { BlockContent, Paragraph } from './paragraph';
import { ParagraphCollection } from './typed-body-collections';
import { BodyBlockParseContext } from '../../core/registry/block-handlers';
import { DetachedObjectError } from '../../core/errors/docx-error';
import { WordDocument } from './document';
import { Section } from './section';
import { FormFieldsCollection } from '../fields/paragraph-field';
import { ParagraphItem } from './paragraph-item';

/**
 * Section body.
 *
 * Collection owner only: mutate through {@link Body.items}
 * ({@link BodyItemCollection}). The internal ordered store holds
 * {@link BlockContent} wrappers for parse/serialize; the public collection
 * projects {@link BodyItem} instances.
 *
 * Temporary bridges until the section model replaces it: {@link Body.paragraphs},
 * {@link Body.appendParagraph}. Prefer {@link Body.items} for insert/remove.
 *
 * @public
 */
let bodyMutationHook: ((document: WordDocument) => void) | undefined;

/**
 * Registers the callback run when a body's block list changes (bookmark order cache).
 *
 * @param {Function} hook - The hook.
 * @returns {void} Nothing is returned.
 * @private
 */
export function setBodyMutationHook(hook: (document: WordDocument) => void): void {
    bodyMutationHook = hook;
}

function notifyMutation(body: Body): void {
    if (bodyMutationHook !== undefined) {
        try {
            bodyMutationHook(body.owningDocument());
        } catch (_e) {
            // detached body: nothing registered
        }
    }
}

export class Body extends Entity implements BodyItemCollectionHost, BodyBlockParseContext {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.TextBody;
    }
    private itemList: BlockContent[];
    private readonly itemsInstance: BodyItemCollection;
    private readonly paragraphsInstance: ParagraphCollection;
    private section: Section | undefined;
    private document: WordDocument | undefined;
    private formFieldsInstance: FormFieldsCollection | undefined;
    private hostItemValue: BodyItem | undefined;
    private ownerItemValue: ParagraphItem | undefined;

    /**
     * @param {WordDocument | undefined} document - The document.
     * @param {ReadonlyArray<BlockContent>} items - The items.
     * @param {Section} section - The section.
     * @private
     */
    constructor(
        document: WordDocument | undefined,
        /**
         * Gets or sets the items.
         */
        items: ReadonlyArray<BlockContent> = [],
        section?: Section
    ) {
        super();
        this.document = document;
        this.section = section;
        this.itemList = items.slice();
        this.itemsInstance = new BodyItemCollection(this);
        this.paragraphsInstance = new ParagraphCollection(
            this.itemsInstance,
            () => new Paragraph(undefined)
        );
        // Constructor path bypasses BodyItemCollection.insert, so attach
        // items here (table cells, section load helpers, etc.).
        this.adoptBlocks(this.itemList);
    }

    /**
     * Attach every public item in `blocks` (paragraphs, tables, block content
     * controls) to this body, moving it from a previous body when needed.
     *
     * @param {ReadonlyArray<BlockContent>} blocks - The blocks now owned by this body.
     * @returns {void} Nothing is returned.
     * @private
     */
    private adoptBlocks(blocks: ReadonlyArray<BlockContent>): void {
        for (const block of blocks) {
            if (block.type === 'paragraph') {
                block.paragraph.attach(this);
            }
            const item: unknown = block.type === 'paragraph' ? block.paragraph : block.type === 'feature' ? block.value : undefined;
            if (isBodyItemInstance(item) && item.ownerTextBody !== this) {
                if (item.ownerTextBody !== undefined) {
                    item.detachFromBody(item.ownerTextBody);
                }
                item.attachToBody(this);
            }
        }
    }

    /**
     * Creates the duplicate copy of this body.
     *
     * @returns {Body} The cloned body.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let body: Body = document.sections[0].body;
     * let clonedBody: Body = body.clone();
     * let target: WordDocument = WordDocument.create();
     * target.sections[0].body.items.clear();
     * for (const item of clonedBody.items) {
     *     target.sections[0].body.items.add(item);
     * }
     * target.save('Cloned.docx');
     * ```
     * @public
     */
    clone(): Body {
        const blocks: BlockContent[] = [];
        for (const item of this.itemsInstance) {
            const clonedItem: BodyItem = item.clone();
            blocks.push(bodyItemToBlock(clonedItem));
        }
        return new Body(undefined, blocks);
    }

    /**
     * Gets the managed mutable collection of public body items (paragraphs, tables, block content controls). Same instance on every access.
     */
    get items(): BodyItemCollection {
        return this.itemsInstance;
    }

    /**
     * Gets the paragraphs.
     *
     * Temporary bridge until the section model replaces it — prefer {@link Section.paragraphs} when using the sections spine.
     */
    get paragraphs(): ParagraphCollection {
        return this.paragraphsInstance;
    }

    /**
     * Gets the form fields in this body.
     *
     * @public
     */
    get formFields(): FormFieldsCollection {
        if (this.formFieldsInstance === undefined) {
            this.formFieldsInstance = new FormFieldsCollection(this);
        }
        return this.formFieldsInstance;
    }

    /**
     * Owning section when this body is attached under a {@link Section}.
     *
     * @returns {Section | undefined} The result.
     * @private
     */
    owningSection(): Section | undefined {
        return this.section;
    }

    /**
     * Gets the body that holds the item this body belongs to: the body of a block content control, or the body that holds
     * the paragraph anchoring a text box. `undefined` for a section, header/footer or detached body.
     *
     * @returns {Body | undefined} The enclosing body.
     * @private
     */
    enclosingBody(): Body | undefined {
        if (this.hostItemValue !== undefined) {
            return this.hostItemValue.ownerTextBody;
        }
        if (this.ownerItemValue !== undefined) {
            const paragraph: Paragraph | undefined = this.ownerItemValue.ownerParagraph;
            return paragraph === undefined ? undefined : paragraph.ownerTextBody;
        }
        return undefined;
    }

    /**
     * Gets the section that holds this body, looking through block content controls, table cells and text boxes.
     *
     * @returns {Section | undefined} The owner section, or `undefined` when the body is detached.
     * @private
     */
    resolveOwnerSection(): Section | undefined {
        const section: Section | undefined = this.owningSection();
        if (section !== undefined) {
            return section;
        }
        const enclosing: Body | undefined = this.enclosingBody();
        return enclosing === undefined ? undefined : enclosing.resolveOwnerSection();
    }

    /**
     * Gets the nearest entity that owns the content of this body: the text box or shape that hosts it, the table cell it
     * is, or the section that holds it.
     *
     * @returns {Body | ParagraphItem | Section | undefined} The owner entity, or `undefined` when detached.
     * @private
     */
    resolveOwnerEntity(): Body | ParagraphItem | Section | undefined {
        if (this.ownerItemValue !== undefined) {
            return this.ownerItemValue;
        }
        if (this.hostItemValue !== undefined) {
            const enclosing: Body | undefined = this.hostItemValue.ownerTextBody;
            return enclosing === undefined ? undefined : enclosing.resolveOwnerEntity();
        }
        return this.section;
    }

    /**
     * @param {Section | undefined} section - The section.
     * @returns {void} Nothing is returned.
     * @private
     */
    setOwningSection(section: Section | undefined): void {
        this.section = section;
        this.reattachParagraphs();
    }

    /**
     * Body item (block content control) whose content this body is, if any.
     *
     * @returns {BodyItem | undefined} The host item.
     * @private
     */
    hostItem(): BodyItem | undefined {
        return this.hostItemValue;
    }

    /**
     * @param {BodyItem | undefined} item - The hosting item.
     * @returns {void} Nothing is returned.
     * @private
     */
    setHostItem(item: BodyItem | undefined): void {
        this.hostItemValue = item;
    }

    /**
     * Gets the paragraph item that hosts this body, for example the text box whose content this
     * body holds. Returns `undefined` for section, header/footer and table cell bodies.
     *
     * @returns {ParagraphItem | undefined} The hosting paragraph item.
     * @public
     */
    get owner(): ParagraphItem | undefined {
        return this.ownerItemValue;
    }

    /**
     * Gets the paragraph that contains the item hosting this body, for example the paragraph
     * that anchors a text box. Returns `undefined` when this body is not hosted by a paragraph item.
     *
     * @returns {Paragraph | undefined} The anchoring paragraph.
     * @public
     */
    get ownerParagraph(): Paragraph | undefined {
        return this.ownerItemValue === undefined ? undefined : this.ownerItemValue.ownerParagraph;
    }

    /**
     * @param {ParagraphItem | undefined} item - The hosting paragraph item.
     * @returns {void} Nothing is returned.
     * @private
     */
    setOwnerItem(item: ParagraphItem | undefined): void {
        this.ownerItemValue = item;
    }

    private reattachParagraphs(): void {
        for (const block of this.itemList) {
            if (block.type === 'paragraph') {
                block.paragraph.attach(this);
            }
        }
    }

    /**
     * @param {WordDocument | undefined} document - The document.
     * @returns {void} Nothing is returned.
     * @private
     */
    setOwningDocument(document: WordDocument | undefined): void {
        this.document = document;
        if (document !== undefined) {
            // Re-attach paragraphs so document-owned indexes (bookmarks) register their items.
            this.reattachParagraphs();
        }
    }

    /**
     * Document that owns this body (via section or direct bind during load).
     *
     * @returns {WordDocument} The result.
     * @private
     */
    owningDocument(): WordDocument {
        if (this.section !== undefined) {
            return this.section.owningDocument();
        }
        if (this.document !== undefined) {
            return this.document;
        }
        throw new DetachedObjectError('Body is not attached to a document');
    }

    /**
     * @returns {BlockContent[]} The result.
     * @private
     */
    rawBlocks(): BlockContent[] {
        return this.itemList;
    }

    /**
     * @param {ReadonlyArray<BlockContent>} blocks - The blocks.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceRawBlocks(blocks: ReadonlyArray<BlockContent>): void {
        this.itemList = blocks.slice();
    }

    /**
     * @param {Paragraph} target - The target.
     * @returns {void} Nothing is returned.
     * @private
     */
    assertAttachedParagraph(target: Paragraph): void {
        const found: boolean = this.itemList.some(
            (b: BlockContent) => b.type === 'paragraph' && b.paragraph === target
        );
        if (!found) {
            throw new DetachedObjectError('This paragraph is no longer in the document');
        }
    }

    /**
     * Full internal store (paragraphs, features, opaque) for serialize/load.
     *
     * @returns {ReadonlyArray<BlockContent>} The result.
     * @private
     */
    listBlocks(): ReadonlyArray<BlockContent> {
        return this.itemList;
    }

    /**
     * Replace the entire internal store (load / section partition helpers).
     *
     * @param {ReadonlyArray<BlockContent>} items - The items.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceItems(items: ReadonlyArray<BlockContent>): void {
        const previous: BlockContent[] = this.itemList;
        for (const block of previous) {
            if (block.type === 'paragraph') {
                // Only detach paragraphs that are leaving this body.
                let stillPresent: boolean = false;
                for (const next of items) {
                    if (next.type === 'paragraph' && next.paragraph === block.paragraph) {
                        stillPresent = true;
                        break;
                    }
                }
                if (!stillPresent) {
                    block.paragraph.detach();
                }
            }
            const leaving: unknown = block.type === 'paragraph' ? block.paragraph : block.type === 'feature' ? block.value : undefined;
            if (isBodyItemInstance(leaving) && leaving.ownerTextBody === this
                && !items.some((next: BlockContent) => next === block
                    || (next.type === 'paragraph' && next.paragraph === leaving)
                    || (next.type === 'feature' && (next.value as unknown) === leaving))) {
                leaving.detachFromBody(this);
            }
        }
        this.itemList = items.slice();
        this.adoptBlocks(this.itemList);
        this.itemsInstance.syncFromHost();
        this.syncTypedViews();
        notifyMutation(this);
    }

    /**
     * Append an internal block (feature/load bridge — not a public Body mutator).
     * Typed views refresh via {@link notifyBodyItemsChanged} from the item collection.
     *
     * @param {BlockContent} block - The block.
     * @returns {void} Nothing is returned.
     * @private
     */
    appendRawBlock(block: BlockContent): void {
        this.itemsInstance.appendRawBlock(block);
    }

    /**
     * @param {number} index - The index.
     * @param {BlockContent} block - The block.
     * @returns {void} Nothing is returned.
     * @private
     */
    insertRawBlockAt(index: number, block: BlockContent): void {
        this.itemsInstance.insertRawBlockAt(index, block);
    }

    /**
     * @param {number} index - The index.
     * @returns {void} Nothing is returned.
     * @private
     */
    removeRawBlockAt(index: number): void {
        this.itemsInstance.removeRawBlockAt(index);
    }

    /**
     * Paragraph instances in store order (internal bridge).
     *
     * @returns {ReadonlyArray<Paragraph>} The result.
     * @private
     */
    listParagraphs(): ReadonlyArray<Paragraph> {
        const out: Paragraph[] = [];
        for (const block of this.itemList) {
            if (block.type === 'paragraph') {
                out.push(block.paragraph);
            }
        }
        return out;
    }

    /**
     * Appends an empty paragraph to the end of the body.
     *
     * @returns {Paragraph} - Returns the appended {@link Paragraph}.
     * @param {Object} options - Specifies the options.
     */
    appendParagraph(options?: {
        readonly style?: string;
        readonly text?: string;
    }): Paragraph {
        const paragraph: Paragraph = this.paragraphsInstance.add();
        if ((options == null ? undefined : options.style) !== undefined) {
            // Route through the styles facade (`Paragraph.style`) so built-in
            // ids/display-names resolve eagerly; do not assign `styleId` raw.
            paragraph.applyStyle(options.style);
        }
        if ((options == null ? undefined : options.text) !== undefined) {
            paragraph.appendText(options.text);
        }
        return paragraph;
    }

    /**
     * Inserts an empty paragraph among existing paragraphs.
     * Not part of the customer Body surface (API-RULES). Prefer
     * {@link Body.items} or {@link Body.paragraphs} collection verbs.
     *
     * @param {number} index - Index in {@link Body.paragraphs}, `0…count` inclusive.
     * @returns {Paragraph} The result.
     *
     * @throws RangeError if `index` is out of range.
     * @private
     */
    insertParagraph(index: number): Paragraph {
        return this.paragraphsInstance.insert(index);
    }

    /**
     * Removes a paragraph. Further mutation of it throws {@link DetachedObjectError}.
     * Not part of the customer Body surface (API-RULES). Prefer
     * {@link Body.items} or {@link Body.paragraphs} collection verbs.
     *
     * @param {Paragraph} paragraph - The paragraph.
     * @returns {void} Nothing is returned.
     * @private
     */
    removeParagraph(paragraph: Paragraph): void {
        this.paragraphsInstance.remove(paragraph);
    }

    /**
     * Refresh typed views after raw mutations that bypass Body helpers.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    syncParagraphs(): void {
        this.syncTypedViews();
    }

    /**
     * Invoked by {@link BodyItemCollection} after public/raw item mutations so
     * body paragraphs and section typed views stay aligned with `items`.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    notifyBodyItemsChanged(): void {
        this.syncTypedViews();
        notifyMutation(this);
    }

    /**
     * Rebuild body paragraph indexes and, when this body is a section main
     * story, section typed views (`paragraphs` / `tables` / block CCs).
     * Cell bodies (`TableCell extends Body`) have no owning section — only
     * local paragraphs refresh.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private syncTypedViews(): void {
        this.paragraphsInstance.syncFromHost();
        const section: Section = this.owningSection();
        if (section !== undefined) {
            section.syncCollections();
        }
    }
}
