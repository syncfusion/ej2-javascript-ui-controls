import { OfficeMathRunElement, OfficeRun } from '@syncfusion/ej2-office-common';
import { EntityType } from './entity-type';
import { DetachedObjectError } from '../../core/errors/docx-error';
import { Paragraph } from './paragraph';
import { isCopyOnAddBody } from './body-item';
import { Entity, OwnedRevision } from './entity';
import { WordDocument } from './document';
import { OpenXmlElement } from '../../core/xml/index';

/**
 * Owner that validates {@link ParagraphItem} attachment for mutation.
 *
 * Implemented by {@link Paragraph} (and nested feature owners that host nested
 * text ranges). Collection mutations go through the paragraph collection; this
 * interface is the mutation gate for item property writes.
 *
 * @private
 */
export interface ParagraphItemOwner {
    /**
     * Assert that `target` is still attached to this owner and that the owner
     * itself is mutable. Throws {@link DetachedObjectError} otherwise.
     *
     * @param {ParagraphItem} target - Specifies the target.
     * @returns {void}
     */
    assertAttachedItem(target: ParagraphItem): void;
}

/**
 * Content revision (insertion or deletion) stored on a paragraph item.
 *
 * @private
 */
export interface ItemContentRevision {
    /** `ins` for an insertion, `del` for a deletion. */
    readonly kind: string;
    /** Name of the author who made the tracked change. */
    readonly author?: string;
    /** Date and time of the tracked change, in ISO 8601 form. */
    readonly date?: string;
    /**
     * Wraps the serialized runs of the items that carry this revision in the tracked-change element.
     *
     * @param {OpenXmlElement[]} children - The serialized children.
     * @returns {OpenXmlElement} The wrapper element.
     */
    wrap(children: OpenXmlElement[]): OpenXmlElement;
    /**
     * Creates a revision with the same metadata and no members, for a cloned paragraph.
     *
     * @returns {ItemContentRevision} The copy.
     */
    cloneRevision(): ItemContentRevision;
    /**
     * The move range markers (`w:moveFromRangeStart` / `w:moveFromRangeEnd` and the `moveTo` pair) that belong to this
     * revision, written before and after its wrapper. Only a move revision has them.
     *
     * @returns {Object} The elements before and after the wrapper.
     */
    moveRangeElements?(): { before: OpenXmlElement[]; after: OpenXmlElement[]; };
    /**
     * Whether the other revision is written inside this one (a `w:del` in a `w:ins` or the reverse).
     *
     * @param {ItemContentRevision} inner - The other revision.
     * @returns {boolean} True when it is nested in this revision.
     */
    nests?(inner: ItemContentRevision): boolean;
    /**
     * Puts this revision on an item, outside the revisions that the item already carries.
     *
     * @param {ParagraphItem} item - The item.
     * @returns {void}
     */
    cover?(item: ParagraphItem): void;
    /**
     * Registers an item that carries this revision.
     *
     * @param {ParagraphItem} item - The item.
     * @returns {void}
     */
    addMember(item: ParagraphItem): void;
    /**
     * Replaces a member by the item that took its place (a live chart replacing its preserved drawing run).
     *
     * @param {ParagraphItem} previous - The replaced item.
     * @param {ParagraphItem} next - The replacement.
     * @returns {void}
     */
    replaceMember?(previous: ParagraphItem, next: ParagraphItem): void;
}

/**
 * Narrows an item owner to a paragraph without a runtime dependency on `./paragraph`,
 * which would put this base class in an import cycle with its own subclasses.
 *
 * @param {ParagraphItemOwner | undefined} owner - The owner.
 * @returns {boolean} True when the owner is a paragraph.
 * @private
 */
function isParagraphOwner(owner: ParagraphItemOwner | undefined): owner is Paragraph {
    return owner instanceof Entity && owner.entityType === EntityType.Paragraph;
}

/**
 * Base class for every modeled child of {@link Paragraph.items}.
 *
 * Concrete subclasses include {@link TextRange}, breaks, symbols, tabs,
 * feature-owned items, and opaque round-trip holders. Ownership is exclusive:
 * an item is attached to at most one owner (normally a paragraph via its
 * {@link ParagraphItemCollection}).
 *
 * @public
 */
export abstract class ParagraphItem extends Entity implements OfficeRun {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @private
     */
    get entityType(): EntityType {
        return EntityType.Undefined;
    }
    /**
     * @private
     */
    private mathRunElementOwner: OfficeMathRunElement | undefined;
    protected ownerValue: ParagraphItemOwner | undefined;
    /**
     * Document context for never-attached authoring (`new TextRange(document)`).
     * Cleared only when the item is removed after having been attached.
     *
     * @private
     */
    private documentContextValue: unknown | undefined;
    /**
     * True once this item has been attached at least once and later detached.
     *
     * @private
     */
    private wasRemovedValue: boolean;
    private cloneSourceDocument: WordDocument | undefined;
    private skipDocxItemValue: boolean = false;

    /**
     * Gets or sets a value indicating whether the item is skipped when the paragraph is serialized (the item is
     * written by the item that owns it, such as the field structure of an OLE object). Matches .NET
     * `ParagraphItem.SkipDocxItem`.
     *
     * @private
     */
    get skipDocxItem(): boolean {
        return this.skipDocxItemValue;
    }
    set skipDocxItem(value: boolean) {
        this.skipDocxItemValue = value;
    }

    /**
     * Gets a value indicating whether this item is inserted content in a tracked change.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * let paragraph = document.sections[0].body.paragraphs[0];
     * let item = paragraph.items[0];
     * if (item.isInsertRevision) {
     *     // The item was inserted while track changes was on.
     *     document.revisions[0].accept();
     * }
     * document.save('Output.docx');
     * ```
     *
     * @public
     */
    get isInsertRevision(): boolean {
        return this.listRevisionsInternal().some((revision: ItemContentRevision) => revision.kind === 'ins');
    }

    /**
     * Gets a value indicating whether this item is deleted content in a tracked change.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * let paragraph = document.sections[0].body.paragraphs[0];
     * let item = paragraph.items[0];
     * if (item.isDeleteRevision) {
     *     // The item was deleted while track changes was on.
     *     document.revisions[0].reject();
     * }
     * document.save('Output.docx');
     * ```
     *
     * @public
     */
    get isDeleteRevision(): boolean {
        return this.listRevisionsInternal().some((revision: ItemContentRevision) => revision.kind === 'del');
    }

    /**
     * @returns {ReadonlyArray<ItemContentRevision>} The tracked-change wrappers in this item's `contentRevisions`, in document order.
     * @private
     */
    listRevisionsInternal(): ReadonlyArray<ItemContentRevision> {
        return this.getContentRevisions().filter(
            (revision: OwnedRevision): revision is ItemContentRevision => typeof (revision as ItemContentRevision).wrap === 'function'
        );
    }

    /**
     * @private
     */
    constructor() {
        super();
        this.ownerValue = undefined;
        this.documentContextValue = undefined;
        this.wasRemovedValue = false;
    }
    /**
     * Gets or sets the Math run element that owns this text range.
     *
     * @private
     */
    get ownerMathRunElement(): OfficeMathRunElement | undefined {
        return this.mathRunElementOwner;
    }

    set ownerMathRunElement(value: OfficeMathRunElement | undefined) {
        this.mathRunElementOwner = value;
    }
    /**
     * Owning paragraph/item host when attached; `undefined` when detached.
     *
     * @private
     */
    get owner(): ParagraphItemOwner | undefined {
        return this.ownerValue !== undefined ? this.ownerValue : this.fallbackOwnerParagraph();
    }
    /**
     * Paragraph that holds a leaf stored through a run wrapper, when this item itself was not attached by a collection.
     *
     * @returns {Paragraph | undefined} The paragraph, or `undefined`.
     * @private
     */
    protected fallbackOwnerParagraph(): Paragraph | undefined {
        return undefined;
    }

    /**
     * Owning paragraph when attached; `undefined` when detached.
     *
     * Most paragraph items are owned directly by a Paragraph. This property
     * provides convenient access to the containing paragraph for formatting and manipulation.
     *
     * @returns {Paragraph | undefined} The containing {@link Paragraph}, or undefined when detached.
     * @example
     * ```ts
     * // Access paragraph format from a bookmark marker
     * const start = bookmark.bookmarkStart;
     * start.ownerParagraph.paragraphFormat.backColor = Color.AliceBlue;
     * ```
     *
     * @public
     */
    get ownerParagraph(): Paragraph | undefined {
        return isParagraphOwner(this.ownerValue)
            ? this.ownerValue
            : this.fallbackOwnerParagraph();
    }

    /**
     *  Document context for unattached authoring.
     *
     * @private
     */
    get documentContext(): unknown | undefined {
        return this.documentContextValue;
    }

    /**
     * @param {unknown | undefined} document - The document.
     * @returns {void} Nothing is returned.
     *  Bind document context without attaching to a paragraph.
     *
     * @private
     */
    setDocumentContext(document: unknown | undefined): void {
        this.documentContextValue = document;
        this.wasRemovedValue = false;
    }

    /**
     * @param {ParagraphItemOwner} owner - The owner.
     * @returns {void} Nothing is returned.
     *  Attach to an owner (collection / nested host only).
     *
     * @private
     */
    attach(owner: ParagraphItemOwner): void {
        this.ownerValue = owner;
        this.wasRemovedValue = false;
        this.onAttachedToOwner();
    }

    /**
     * Hook for subclasses that register with a document-owned index when attached.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    protected onAttachedToOwner(): void {
        // default no-op
    }

    /**
     * @returns {void} Nothing is returned.
     *  Detach from the current owner. Further authoring mutates throw
     * unless the item was never attached and still has document context.
     *
     * @private
     */
    detach(): void {
        if (this.ownerValue !== undefined) {
            this.wasRemovedValue = true;
            this.documentContextValue = undefined;
        }
        this.ownerValue = undefined;
        this.onDetached();
    }

    /**
     * Hook for subclasses that hold nested content (feature inlines, …).
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    protected onDetached(): void {
        // default no-op
    }

    /**
     * Creates a detached deep copy of this item. The copy has no owner and shares
     * no mutable state with the source.
     *
     * @returns {ParagraphItem} The detached copy.
     * @public
     */
    abstract clone(): ParagraphItem;

    /**
     * Remembers the document `source` belongs to, so that adding this clone to a paragraph of another
     * document can apply that document's import options. The clone itself stays a pure DOM copy.
     *
     * @param {ParagraphItem} source - The item this one was cloned from.
     * @returns {void}
     * @private
     */
    recordCloneSource(source: ParagraphItem): void {
        this.cloneSourceDocument = undefined;
        const paragraph: Paragraph | undefined = source.ownerParagraph;
        if (paragraph === undefined || isCopyOnAddBody(paragraph.ownerTextBody)) {
            // Detached parts are scratch stores: their content is never adapted.
            return;
        }
        try {
            this.cloneSourceDocument = paragraph.owningDocument();
        } catch {
            this.cloneSourceDocument = undefined;
        }
    }

    /**
     * Returns and forgets the document this item was cloned from.
     *
     * @returns {WordDocument | undefined} The source document, when this item is a clone from an attached item.
     * @private
     */
    takeCloneSource(): WordDocument | undefined {
        const source: WordDocument | undefined = this.cloneSourceDocument;
        this.cloneSourceDocument = undefined;
        return source;
    }

    /**
     * Ensure this item is still attached and the owner accepts mutation.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    assertAttached(): void {
        if (this.ownerValue === undefined) {
            throw new DetachedObjectError('This paragraph item is no longer attached');
        }
        this.ownerValue.assertAttachedItem(this);
    }

    /**
     * @returns {void} Nothing is returned.
     *  Convenience for property setters.
     * Allows mutation when the item has document context and was never attached,
     * or is currently attached. Throws after removal from a parent.
     *
     * @private
     */
    protected mutate(): void {
        if (this.ownerValue !== undefined) {
            this.ownerValue.assertAttachedItem(this);
            return;
        }
        if (!this.wasRemovedValue && this.documentContextValue !== undefined) {
            return;
        }
        throw new DetachedObjectError('This paragraph item is no longer attached');
    }
}
