import { Revision } from '../revisions/collection';
import { EntityType } from './entity-type';
import { ItemContentRevision } from './paragraph-item';

/**
 * A revision kept by an entity: a public {@link Revision}, or the tracked-change wrapper of a paragraph item.
 *
 * @private
 */
export type OwnedRevision = Revision | ItemContentRevision;

/**
 * Milliseconds of the minimum date and time, returned where an entity carries no revision date.
 *
 * @private
 */
export const MIN_REVISION_DATE: number = -62135596800000;

/**
 * Root of the document object model. Port of the .NET `Entity` class (`Entities\Entity.cs`), which is the common base of
 * `WParagraph` (through `TextBodyItem`/`WidgetBase`), `BlockContentControl`, `WTable`, `ParagraphItem` and the other
 * document entities. In TypeScript the two roots are {@link BodyItem} (body-level blocks) and {@link ParagraphItem}
 * (inline content); both derive from this class so the revision bookkeeping that .NET keeps on `Entity` is owned in
 * exactly one place.
 *
 * The revision list is the single owner of every revision of the entity. For a paragraph item it holds the
 * tracked-change wrapper (insertion, deletion, move) that the item is written inside.
 *
 * @private
 */
export abstract class Entity {
    /**
     * Gets the drawing order of the item: the z-order of a shape, picture or similar floating item. An item with no
     * drawing order reports -1.
     *
     * @returns {number} The z-order, or -1.
     * @private
     */
    getZOrder(): number {
        return -1;
    }

    /**
     * Sets the drawing order of the item. An item with no drawing order ignores the call.
     *
     * @param {number} value - The new z-order.
     * @returns {void} Nothing is returned.
     * @private
     */
    setZOrder(value: number): void {
        return;
    }

    /**
     * Gets a value indicating whether the item is a floating (anchored) drawing that takes part in z-order sorting.
     *
     * @returns {boolean} True for an anchored shape or picture.
     * @private
     */
    isFloatingItem(): boolean {
        return false;
    }

    /**
     * Gets the entity type of the item. A derived class reports its own type; the base reports {@link EntityType.Undefined}.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.Undefined;
    }

    /**
     * Represents the revision collection. Mirrors `Entity.m_revisions`.
     *
     * @private
     */
    private contentRevisions: OwnedRevision[] = [];
    /**
     * Represents the revision collection when the item is cloned and not yet added to a document.
     * Mirrors `Entity.m_clonedRevisions`.
     *
     * @private
     */
    private clonedRevisionsInternal: Revision[] | undefined = undefined;

    /**
     * Gets or sets the revisions copied while the entity is cloned as part of a whole-document clone.
     * Mirrors `Entity.m_clonedRevisions`.
     *
     * @returns {Revision[] | undefined} The cloned revisions, or undefined when none are pending.
     * @private
     */
    get clonedRevisions(): Revision[] | undefined {
        return this.clonedRevisionsInternal;
    }
    set clonedRevisions(value: Revision[] | undefined) {
        this.clonedRevisionsInternal = value;
    }

    /**
     * Adds a revision that affects this entity (a row insertion, a cell deletion, a block content control range).
     * A revision is kept once.
     *
     * @param {Revision} revision - The revision.
     * @returns {void} Nothing is returned.
     * @private
     */
    addContentRevision(revision: OwnedRevision): void {
        if (this.contentRevisions.indexOf(revision) < 0) {
            this.contentRevisions.push(revision);
        }
    }

    /**
     * Removes a revision from this entity.
     *
     * @param {Revision} revision - The revision.
     * @returns {void} Nothing is returned.
     * @private
     */
    removeContentRevision(revision: OwnedRevision): void {
        const at: number = this.contentRevisions.indexOf(revision);
        if (at >= 0) {
            this.contentRevisions.splice(at, 1);
        }
    }

    /**
     * Gets the revisions that affect this entity.
     *
     * @returns {ReadonlyArray<Revision>} The revisions.
     * @private
     */
    getContentRevisions(): ReadonlyArray<OwnedRevision> {
        return this.contentRevisions;
    }

    /**
     * Gets the name of the author of the first tracked change that affects this entity.
     * Empty when the entity is not tracked.
     *
     * @returns {string} The author name, or an empty string.
     * @private
     */
    get authorName(): string {
        for (const revision of this.contentRevisions) {
            const author: string | undefined = revision.author;
            if (author !== undefined) {
                return author;
            }
        }
        return '';
    }

    /**
     * Gets the date and time of the first tracked change that affects this entity.
     * The minimum date when the entity is not tracked or the change has no date.
     *
     * @returns {Date} The revision date.
     * @private
     */
    get revDateTime(): Date {
        for (const revision of this.contentRevisions) {
            const raw: Date | string | undefined = revision.date;
            const date: Date = raw instanceof Date ? raw : new Date(raw === undefined ? NaN : raw);
            if (!isNaN(date.getTime())) {
                return date;
            }
        }
        return new Date(MIN_REVISION_DATE);
    }

    /**
     * Removes every revision of this entity.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    clearContentRevisions(): void {
        this.contentRevisions.length = 0;
    }

    /**
     * Remove and unlink the revisions from the entity while removing it. Mirrors `Entity.RemoveEntityRevision`.
     * A revision that exposes `removeEntity` is told to forget this entity first.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    removeEntityRevision(): void {
        const revisions: OwnedRevision[] = this.contentRevisions.slice();
        for (const revision of revisions) {
            const release: ((entity: Entity) => void) | undefined =
                (revision as unknown as { removeEntity?: (entity: Entity) => void }).removeEntity;
            if (typeof release === 'function') {
                release.call(revision, this);
            }
            const at: number = this.contentRevisions.indexOf(revision);
            if (at >= 0) {
                this.contentRevisions.splice(at, 1);
            }
        }
    }

    /**
     * Closes this instance. Mirrors `Entity.Close`, which clears the revision list.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    close(): void {
        this.contentRevisions = [];
        this.clonedRevisionsInternal = undefined;
    }
}
