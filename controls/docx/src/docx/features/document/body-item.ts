import { Body } from './body';
import { Entity } from './entity';
import { Paragraph } from './paragraph';
import { WordDocument } from './document';
import { Section } from './section';
import { ParagraphItem } from './paragraph-item';
import { DetachedObjectError } from '../../core/errors/docx-error';

const copyOnAddBodies: WeakSet<Body> = new WeakSet<Body>();

/**
 * @param {Body} body - The body to mark as a detached part's content store.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerCopyOnAddBody(body: Body): void {
    copyOnAddBodies.add(body);
}

/**
 * @param {Body | undefined} body - The body to test.
 * @returns {boolean} True when `body` is a detached part's content store.
 * @private
 */
export function isCopyOnAddBody(body: Body | undefined): boolean {
    return body !== undefined && copyOnAddBodies.has(body);
}

/**
 * Runtime base class for body-level items (paragraphs, tables, block content controls).
 *
 * Each body item has exactly one owning Body (the section body or a table cell that
 * extends Body). When owned by a table cell, ownerTextBody returns the TableCell
 * instance itself.
 *
 * @public
 */
export abstract class BodyItem extends Entity {
    private ownerTextBodyValue: Body | undefined;
    private cloneSourceDocument: WordDocument | undefined;

    /**
     * Remembers the document `source` belongs to, so that adding this clone to a collection of another
     * document can apply that document's import options. The clone itself stays a pure DOM copy.
     *
     * @param {BodyItem} source - The item this one was cloned from.
     * @returns {void}
     * @private
     */
    recordCloneSource(source: BodyItem): void {
        if (isCopyOnAddBody(source.ownerTextBody)) {
            // Detached parts are scratch stores: their content is never adapted.
            this.cloneSourceDocument = undefined;
            return;
        }
        try {
            this.cloneSourceDocument = source.owningDocument();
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
     * Gets a value indicating whether this item was inserted to the document, when "Track Changes" is or was set to "true".
     * Mirrors `TextBodyItem.IsInsertRevision`, which every body item (paragraph, block content control) inherits.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * if (paragraph.isInsertRevision) {
     *     document.revisions[0].accept();
     * }
     * document.save('Output.docx');
     * ```
     *
     * @public
     */
    get isInsertRevision(): boolean {
        return this.checkInsertRev();
    }

    /**
     * Gets a value indicating whether this item was deleted from the document, when "Track Changes" is or was set to "true".
     * Mirrors `TextBodyItem.IsDeleteRevision`, which every body item (paragraph, block content control) inherits.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * if (paragraph.isDeleteRevision) {
     *     document.revisions[0].reject();
     * }
     * document.save('Output.docx');
     * ```
     *
     * @public
     */
    get isDeleteRevision(): boolean {
        return this.checkDeleteRev();
    }

    /**
     * Gets a value indicating whether the character format of this item is a tracked change. Mirrors
     * `TextBodyItem.IsChangedCFormat`.
     *
     * @private
     */
    get isChangedCFormat(): boolean {
        return this.checkChangedCFormat();
    }

    /**
     * Gets a value indicating whether the paragraph/table format is a tracked change. Mirrors
     * `TextBodyItem.IsChangedPFormat`.
     *
     * @private
     */
    get isChangedPFormat(): boolean {
        return this.checkChangedPFormat();
    }

    /**
     * Determines whether the item was inserted with track changes. Mirrors `TextBodyItem.CheckInsertRev`.
     *
     * @returns {boolean} True when inserted.
     * @private
     */
    protected checkInsertRev(): boolean {
        return false;
    }

    /**
     * Determines whether the item was deleted with track changes. Mirrors `TextBodyItem.CheckDeleteRev`.
     *
     * @returns {boolean} True when deleted.
     * @private
     */
    protected checkDeleteRev(): boolean {
        return false;
    }

    /**
     * Determines whether the character format was changed with track changes. Mirrors
     * `TextBodyItem.CheckChangedCFormat`.
     *
     * @returns {boolean} True when changed.
     * @private
     */
    protected checkChangedCFormat(): boolean {
        return false;
    }

    /**
     * Determines whether the paragraph/table format was changed with track changes. Mirrors
     * `TextBodyItem.CheckChangedPFormat`.
     *
     * @returns {boolean} True when changed.
     * @private
     */
    protected checkChangedPFormat(): boolean {
        return false;
    }

    /**
     * Determines whether the item has tracked changes. Mirrors `TextBodyItem.HasTrackedChanges`.
     *
     * @returns {boolean} True when the item carries a tracked change.
     * @private
     */
    hasTrackedChanges(): boolean {
        return this.isInsertRevision || this.isDeleteRevision || this.isChangedCFormat || this.isChangedPFormat;
    }

    /**
     * Creates a detached deep copy of this item; the runtime class supplies the implementation.
     *
     * @returns {BodyItem} The cloned item.
     * @public
     */
    abstract clone(): BodyItem;

    /**
     * Gets the Body that directly contains this item.
     *
     * For content inside a table cell, the returned runtime object is the
     * TableCell because TableCell extends Body.
     *
     * Returns undefined when the item is detached.
     *
     * @public
     */
    public get ownerTextBody(): Body | undefined {
        return this.ownerTextBodyValue;
    }

    /**
     * Gets the body item that follows this item in its body; `undefined` for the last item or a detached item.
     *
     * ```typescript
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let next: BodyItem | undefined = paragraph.nextSibling;
     * ```
     *
     * @returns {BodyItem | undefined} The next item of the body.
     * @public
     */
    get nextSibling(): BodyItem | undefined {
        const body: Body | undefined = this.ownerTextBodyValue;
        if (body === undefined) {
            return undefined;
        }
        const at: number = body.items.indexOf(this);
        return at < 0 || at + 1 >= body.items.count ? undefined : body.items.toArray()[at + 1];
    }

    /**
     * Gets the section that holds this item, also when the item is inside a table, a block content control or a text box.
     *
     * @returns {Section | undefined} The owner section; `undefined` when the item is detached.
     * @private
     */
    getOwnerSection(): Section | undefined {
        return this.ownerTextBodyValue === undefined ? undefined : this.ownerTextBodyValue.resolveOwnerSection();
    }

    /**
     * Gets the nearest entity that owns the content this item is in: the text box or shape that hosts it, the table
     * cell that holds it, or the section that holds it.
     *
     * @returns {Body | ParagraphItem | Section | undefined} The owner entity; `undefined` when the item is detached.
     * @private
     */
    getOwnerEntity(): Body | ParagraphItem | Section | undefined {
        return this.ownerTextBodyValue === undefined ? undefined : this.ownerTextBodyValue.resolveOwnerEntity();
    }

    /**
     * Attaches this item to a Body.
     *
     * @param {Body} body - The body.
     * @returns {void}
     * @private
     */
    attachToBody(body: Body): void {
        if (this.ownerTextBodyValue !== undefined) {
            throw new DetachedObjectError(
                'This body item is already attached to a body'
            );
        }

        this.ownerTextBodyValue = body;
        this.onAttachedToBody();
    }

    /**
     * Detaches this item from its Body.
     *
     * @param {Body} body - The body.
     * @returns {void}
     * @private
     */
    detachFromBody(body: Body): void {
        if (this.ownerTextBodyValue !== body) {
            throw new DetachedObjectError(
                'This body item does not belong to the specified body'
            );
        }

        this.onDetachingFromBody();
        this.ownerTextBodyValue = undefined;
    }

    /**
     * Gets the document containing this body item.
     *
     * @returns {WordDocument} The result of the operation.
     * @protected
     */
    protected owningDocument(): WordDocument {
        const body: Body | undefined = this.ownerTextBodyValue;
        if (body === undefined) {
            throw new DetachedObjectError('This body item is detached');
        }

        return body.owningDocument();
    }

    /**
     * Verifies that this item is still present in its owning Body.
     *
     * @returns {void}
     * @protected
     */
    protected assertMutable(): void {
        const body: Body | undefined = this.ownerTextBodyValue;
        if (body === undefined) {
            throw new DetachedObjectError('This body item is detached');
        }

        body.items.assertAttached(this);
    }

    /**
     * Allows a derived body item to attach its child content.
     *
     * @returns {void}
     * @protected
     */
    protected onAttachedToBody(): void {
        // No default action.
    }

    /**
     * Allows a derived body item to detach its child content.
     *
     * @returns {void}
     * @protected
     */
    protected onDetachingFromBody(): void {
        // No default action.
    }
}



/**
 * True when `value` is a {@link BodyItem} instance (runtime base class).
 *
 * @param {unknown} value - The value.
 * @returns {*} The result.
 * @private
 */
export function isBodyItemInstance(value: unknown): value is BodyItem {
    return value instanceof BodyItem;
}

/**
 * True when `value` is a {@link Paragraph} instance.
 *
 * @param {unknown} value - The value.
 * @returns {*} The result.
 * @private
 */
export function isParagraphBodyItem(value: unknown): value is Paragraph {
    // Avoid circular import; defer to caller's instanceof check
    return value !== null && typeof value === 'object' && 'paragraphFormat' in value;
}
