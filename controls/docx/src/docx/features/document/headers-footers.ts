import { Body } from './body';
import { BlockContent, Paragraph } from './paragraph';
import { ParagraphItem, ParagraphItemOwner } from './paragraph-item';
import { DetachedObjectError } from '../../core/errors/docx-error';
import { Document, WordDocument } from './document';
import { Section } from './section';
import { Sections } from './sections';
import { Watermark } from '../watermark/model';


/**
 * OOXML header/footer reference slot (`default` | `first` | `even`).
 *
 * @private
 */
export type HeaderFooterSlotRef = 'default' | 'first' | 'even';

/**
 * Header vs footer story kind.
 *
 * @private
 */
export type HeaderFooterKind = 'header' | 'footer';

/**
 * The type of a header or footer, in .NET `HeaderFooterType` index order.
 *
 * @private
 */
export type HeaderFooterSlotType = 'evenHeader' | 'oddHeader' | 'evenFooter' | 'oddFooter' | 'firstPageHeader' | 'firstPageFooter';

const SLOT_TYPES: HeaderFooterSlotType[] = ['evenHeader', 'oddHeader', 'evenFooter', 'oddFooter', 'firstPageHeader', 'firstPageFooter'];

/**
 * Header or footer story body.
 *
 * Extends {@link Body} so section body and header/footer stories share one
 * collection architecture. Header/footer-specific state only: kind, slot,
 * relationship id, and lazy part materialization hooks (feature-bound).
 *
 * @public
 */
export class HeaderFooter extends Body implements ParagraphItemOwner {
    private readonly kindValue: HeaderFooterKind;
    private readonly refTypeValue: HeaderFooterSlotRef;
    private relationshipIdValue: string;
    private materializeHandler: (() => void) | undefined;
    private syncHandler: (() => void) | undefined;
    private suppressSync: boolean;
    private requireFeatureOnMutate: boolean;
    private watermarkValue: Watermark | undefined;

    /**
     * @param {Section | undefined} section - The section.
     * @param {HeaderFooterKind} kind - The kind.
     * @param {HeaderFooterSlotRef} refType - The ref type.
     * @param {ReadonlyArray<BlockContent>} items - The items.
     * @param {Document} document - The document.
     * @param {string} relationshipId - The relationship id.
     * @private
     */
    constructor(
        section: Section | undefined,
        /**
         * Gets or sets the kind.
         */
        kind: HeaderFooterKind,
        refType: HeaderFooterSlotRef,
        /**
         * Gets or sets the items.
         */
        items: ReadonlyArray<BlockContent> = [],
        document?: Document,
        relationshipId: string = ''
    ) {
        const ownerDocument: WordDocument =
            document !== undefined
                ? document
                : section !== undefined
                    ? (() => {
                        try {
                            return section.owningDocument();
                        } catch {
                            return undefined;
                        }
                    })()
                    : undefined;
        super(ownerDocument, items, section);
        this.kindValue = kind;
        this.refTypeValue = refType;
        this.relationshipIdValue = relationshipId;
        this.materializeHandler = undefined;
        this.syncHandler = undefined;
        this.suppressSync = false;
        this.requireFeatureOnMutate = false;
    }

    /**
     * Gets or sets the watermark associated with this header or footer.
     *
     * @public
     */
    get watermark(): Watermark | undefined {
        return this.watermarkValue;
    }

    set watermark(value: Watermark | undefined) {
        if (value === undefined && this.watermarkValue === undefined) {
            return;
        }
        this.ensureMaterializedForMutation();
        this.bindWatermark(value);
        this.runSync();
    }

    /**
     * Assigns the watermark without materializing the part or marking it changed (load / initial bind).
     *
     * @param {Watermark | undefined} value - The watermark.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindWatermark(value: Watermark | undefined): void {
        const previous: Watermark | undefined = this.watermarkValue;
        if (previous !== undefined && previous !== value && previous.owner === this) {
            previous.detach();
        }
        this.watermarkValue = value;
        if (value !== undefined) {
            // A watermark shared by several headers and footers is owned by the one it was assigned to last.
            value.attach(this);
        }
    }

    /**
     * Confirms that `target` is the watermark of this header or footer.
     *
     * @param {ParagraphItem} target - The watermark.
     * @returns {void} Nothing is returned.
     * @private
     */
    assertAttachedItem(target: ParagraphItem): void {
        if (target !== this.watermarkValue) {
            throw new DetachedObjectError('This watermark is no longer attached');
        }
    }

    /**
     * Creates a detached copy owned by `section`, including a clone of the watermark.
     *
     * @param {Section} section - The section that will own the copy.
     * @returns {HeaderFooter} The cloned header or footer.
     * @private
     */
    cloneForSection(section: Section): HeaderFooter {
        const body: Body = super.clone();
        const copy: HeaderFooter = new HeaderFooter(section, this.kindValue, this.refTypeValue, body.listBlocks());
        if (this.watermarkValue !== undefined) {
            copy.bindWatermark(this.watermarkValue.clone());
        }
        return copy;
    }

    /**
     * Gets the header or footer kind for this story.
     *
     * @public
     */
    get kind(): HeaderFooterKind {
        return this.kindValue;
    }

    /**
     * Gets or sets a value indicating whether this header or footer is linked to the header or footer of the previous section.
     * It is linked when the section is not the first one and this story has no content. Setting `true` clears the content;
     * setting `false` copies the content of the nearest previous section (or adds an empty paragraph).
     *
     * @returns {boolean} `true` if linked to the previous section; otherwise `false`.
     * @public
     */
    get linkToPrevious(): boolean {
        const section: Section | undefined = this.owningSection();
        if (section === undefined) {
            return false;
        }
        return section.owningDocument().sections.indexOf(section) > 0 && this.items.count === 0;
    }

    set linkToPrevious(value: boolean) {
        if (this.linkToPrevious === value) {
            return;
        }
        if (value) {
            this.items.clear();
            return;
        }
        const section: Section | undefined = this.owningSection();
        const sections: Sections = section.owningDocument().sections;
        for (let i: number = sections.indexOf(section) - 1; i >= 0; i--) {
            const source: HeaderFooter = this.slotOf(sections[i as number]);
            if (source.items.count > 0) {
                for (const item of source.items.toArray()) {
                    this.items.add(item.clone());
                }
                break;
            }
        }
        if (this.items.count === 0) {
            this.paragraphs.add(new Paragraph(undefined));
        }
    }

    private slotOf(section: Section): HeaderFooter {
        const slots: HeadersFooters = section.headersFooters;
        if (this.kindValue === 'header') {
            return this.refTypeValue === 'default' ? slots.oddHeader : this.refTypeValue === 'first' ? slots.firstPageHeader : slots.evenHeader;
        }
        return this.refTypeValue === 'default' ? slots.oddFooter : this.refTypeValue === 'first' ? slots.firstPageFooter : slots.evenFooter;
    }

    /**
     * OOXML reference slot (`default` | `first` | `even`).
     *
     * @private
     */
    get refType(): HeaderFooterSlotRef {
        return this.refTypeValue;
    }

    /**
     * Main Document relationship id for this part when materialized.
     *
     * @private
     */
    get relationshipId(): string {
        return this.relationshipIdValue;
    }

    /**
     * Bind or rebind the relationship id after lazy part creation.
     *
     * @param {string} relationshipId - The relationship id.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindRelationshipId(relationshipId: string): void {
        this.relationshipIdValue = relationshipId;
    }

    /**
     * Feature wires lazy part creation and catalog block sync.
     *
     * @param {Function} materialize - The materialize.
     * @param {Function} sync - The sync.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindLifecycleHandlers(materialize: () => void, sync: () => void): void {
        this.materializeHandler = materialize;
        this.syncHandler = sync;
        this.requireFeatureOnMutate = false;
    }

    /**
     * Unregistered placeholder: mutations throw feature-not-registered.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    markFeatureRequiredOnMutate(): void {
        this.requireFeatureOnMutate = true;
    }

    /**
     * Replace internal store without materializing or marking the part dirty
     * (catalog load / initial bind).
     *
     * @param {ReadonlyArray<BlockContent>} items - The items.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceItemsSilent(items: ReadonlyArray<BlockContent>): void {
        this.suppressSync = true;
        try {
            super.replaceItems(items);
        } finally {
            this.suppressSync = false;
        }
    }

    /**
     * @param {ReadonlyArray<BlockContent>} blocks - The blocks.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceRawBlocks(blocks: ReadonlyArray<BlockContent>): void {
        this.ensureMaterializedForMutation();
        super.replaceRawBlocks(blocks);
        this.runSync();
    }

    /**
     * @param {ReadonlyArray<BlockContent>} items - The items.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceItems(items: ReadonlyArray<BlockContent>): void {
        this.ensureMaterializedForMutation();
        super.replaceItems(items);
        this.runSync();
    }

    /**
     * Nested paragraph/item mutation path: materialize + catalog dirty.
     * Block-level replace already runs sync; in-place TextRange/format edits
     * only reach Body via assertAttachedParagraph and must dirty the part too.
     *
     * @param {Paragraph} target - The target.
     * @returns {void} Nothing is returned.
     * @private
     */
    assertAttachedParagraph(target: Paragraph): void {
        this.ensureMaterializedForMutation();
        super.assertAttachedParagraph(target);
        this.runSync();
    }

    private ensureMaterializedForMutation(): void {
        if (this.suppressSync) {
            return;
        }
        if (this.requireFeatureOnMutate) {
            throw new Error(
                'Headers/footers feature is not registered; call registerHeadersFootersFeature() before mutating header/footer content'
            );
        }
        if (this.materializeHandler !== undefined) {
            this.materializeHandler();
        }
    }

    private runSync(): void {
        if (this.suppressSync) {
            return;
        }
        if (this.syncHandler !== undefined) {
            this.syncHandler();
        }
    }
}

/**
 * Factory hooks so the headers-footers feature can bind live HeaderFooter
 * slot views without core importing the feature module.
 *
 * @private
 */
export type HeadersFootersSlotFactory = {
    createHeader(section: Section, refType: HeaderFooterSlotRef): HeaderFooter;
    createFooter(section: Section, refType: HeaderFooterSlotRef): HeaderFooter;
};

let slotFactory: HeadersFootersSlotFactory | undefined;

/**
 * @param {HeadersFootersSlotFactory} factory - The factory.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerHeadersFootersSlotFactory(factory: HeadersFootersSlotFactory): void {
    slotFactory = factory;
}

/**
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetHeadersFootersSlotFactoryForTests(): void {
    slotFactory = undefined;
}

/**
 * @returns {HeadersFootersSlotFactory | undefined} The result.
 * @private
 */
export function currentHeadersFootersSlotFactory(): HeadersFootersSlotFactory | undefined {
    return slotFactory;
}

/**
 * Header and footer slots for one section.
 *
 * Six getters always return {@link HeaderFooter} instances (never `undefined`).
 * Empty slots have no child items until content is written; package parts are
 * created lazily on first body mutation.
 *
 * @public
 */
export class HeadersFooters {
    private section: Section | undefined;
    private oddHeaderInstance: HeaderFooter | undefined;
    private firstPageHeaderInstance: HeaderFooter | undefined;
    private evenHeaderInstance: HeaderFooter | undefined;
    private oddFooterInstance: HeaderFooter | undefined;
    private firstPageFooterInstance: HeaderFooter | undefined;
    private evenFooterInstance: HeaderFooter | undefined;
    private linkToPreviousValue: boolean;

    /**
     * @param {Section} section - The section.
     * @private
     */
    constructor(section?: Section) {
        this.section = section;
        this.linkToPreviousValue = true;
    }

    /**
     * Bind the owning section (called from {@link Section} construction).
     *
     * @param {Section} section - The section.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindSection(section: Section): void {
        this.section = section;
    }

    /**
     * Gets the odd/default-page header.
     *
     * @public
     */
    get oddHeader(): HeaderFooter {
        return this.headerSlot('default');
    }

    /**
     * Gets the header used on the first page when different first page is enabled.
     *
     * @public
     */
    get firstPageHeader(): HeaderFooter {
        return this.headerSlot('first');
    }

    /**
     * Gets the header used on even pages when different odd and even is enabled.
     *
     * @public
     */
    get evenHeader(): HeaderFooter {
        return this.headerSlot('even');
    }

    /**
     * Gets the odd/default-page footer.
     *
     * @public
     */
    get oddFooter(): HeaderFooter {
        return this.footerSlot('default');
    }

    /**
     * Gets the footer used on the first page when different first page is enabled.
     *
     * @public
     */
    get firstPageFooter(): HeaderFooter {
        return this.footerSlot('first');
    }

    /**
     * Gets the footer used on even pages when different odd and even is enabled.
     *
     * @public
     */
    get evenFooter(): HeaderFooter {
        return this.footerSlot('even');
    }

    /**
     * Gets the header of the odd (default) pages. Same as {@link HeadersFooters.oddHeader}.
     *
     * @public
     */
    get header(): HeaderFooter {
        return this.oddHeader;
    }

    /**
     * Gets the footer of the odd (default) pages. Same as {@link HeadersFooters.oddFooter}.
     *
     * @public
     */
    get footer(): HeaderFooter {
        return this.oddFooter;
    }

    /**
     * Gets a value indicating whether all the headers and footers are empty.
     *
     * @returns {boolean} `true` if every header and footer has no content; otherwise `false`.
     * @public
     */
    get isEmpty(): boolean {
        return this.toArray().every((hf: HeaderFooter): boolean => hf.items.count === 0);
    }

    /**
     * Gets the header or footer by its zero-based index: 0 EvenHeader, 1 OddHeader, 2 EvenFooter, 3 OddFooter,
     * 4 FirstPageHeader, 5 FirstPageFooter.
     *
     * @param {number} index - The index, 0 to 5.
     * @returns {HeaderFooter} The header or footer.
     * @public
     */
    get(index: number): HeaderFooter {
        if (index < 0 || index > 5 || Math.floor(index) !== index) {
            throw new RangeError('index must be between 0 and 5');
        }
        return this.getByType(SLOT_TYPES[index as number]);
    }

    /**
     * Gets the header or footer by its type.
     *
     * @param {HeaderFooterSlotType} type - The header or footer type.
     * @returns {HeaderFooter} The header or footer.
     * @public
     */
    getByType(type: HeaderFooterSlotType): HeaderFooter {
        switch (type) {
        case 'evenHeader': return this.evenHeader;
        case 'oddHeader': return this.oddHeader;
        case 'evenFooter': return this.evenFooter;
        case 'oddFooter': return this.oddFooter;
        case 'firstPageHeader': return this.firstPageHeader;
        case 'firstPageFooter': return this.firstPageFooter;
        }
        throw new Error('Invalid header/footer type');
    }

    /**
     * Gets the six headers and footers in index order (see {@link HeadersFooters.get}).
     *
     * @returns {HeaderFooter[]} The headers and footers.
     * @private
     */
    toArray(): HeaderFooter[] {
        return SLOT_TYPES.map((type: HeaderFooterSlotType): HeaderFooter => this.getByType(type));
    }

    /**
     * Gets or sets a value indicating whether the link to previous option is enabled.
     *
     * @public
     */
    get linkToPrevious(): boolean {
        return this.computeLinkToPrevious();
    }

    set linkToPrevious(value: boolean) {
        this.linkToPreviousValue = value;
        const handler: LinkToPreviousHandler = linkToPreviousHandler;
        if (handler !== undefined && this.section !== undefined) {
            handler(this.section, value);
            return;
        }
        if (!value && this.section !== undefined) {
            // Feature not registered: force materialize attempt via empty mutate path is unavailable.
            // Leaving local flag only; feature handler applies package-side unlink when registered.
            return;
        }
    }

    /**
     * Clone every materialized header/footer slot of `source` into this instance.
     *
     * @param {HeadersFooters} source - Source slots.
     * @param {Section} section - Section that owns the cloned slots.
     * @returns {void} Nothing is returned.
     * @private
     */
    cloneFrom(source: HeadersFooters, section: Section): void {
        this.section = section;
        const refs: HeaderFooterSlotRef[] = ['default', 'first', 'even'];
        for (const ref of refs) {
            const header: HeaderFooter | undefined = source.cachedHeader(ref);
            if (header !== undefined) {
                this.cacheHeader(ref, header.cloneForSection(section));
            }
            const footer: HeaderFooter | undefined = source.cachedFooter(ref);
            if (footer !== undefined) {
                this.cacheFooter(ref, footer.cloneForSection(section));
            }
        }
    }

    private computeLinkToPrevious(): boolean {
        const handler: LinkToPreviousQuery = linkToPreviousQuery;
        if (handler !== undefined && this.section !== undefined) {
            return handler(this.section);
        }
        return this.linkToPreviousValue;
    }

    private headerSlot(refType: HeaderFooterSlotRef): HeaderFooter {
        const cached: HeaderFooter = this.cachedHeader(refType);
        if (cached !== undefined) {
            return cached;
        }
        const created: HeaderFooter = this.createHeader(refType);
        this.cacheHeader(refType, created);
        return created;
    }

    private footerSlot(refType: HeaderFooterSlotRef): HeaderFooter {
        const cached: HeaderFooter = this.cachedFooter(refType);
        if (cached !== undefined) {
            return cached;
        }
        const created: HeaderFooter = this.createFooter(refType);
        this.cacheFooter(refType, created);
        return created;
    }

    cachedHeader(refType: HeaderFooterSlotRef): HeaderFooter | undefined {
        switch (refType) {
        case 'default':
            return this.oddHeaderInstance;
        case 'first':
            return this.firstPageHeaderInstance;
        default:
            return this.evenHeaderInstance;
        }
    }

    private cacheHeader(refType: HeaderFooterSlotRef, header: HeaderFooter): void {
        switch (refType) {
        case 'default':
            this.oddHeaderInstance = header;
            break;
        case 'first':
            this.firstPageHeaderInstance = header;
            break;
        default:
            this.evenHeaderInstance = header;
            break;
        }
    }

    cachedFooter(refType: HeaderFooterSlotRef): HeaderFooter | undefined {
        switch (refType) {
        case 'default':
            return this.oddFooterInstance;
        case 'first':
            return this.firstPageFooterInstance;
        default:
            return this.evenFooterInstance;
        }
    }

    private cacheFooter(refType: HeaderFooterSlotRef, footer: HeaderFooter): void {
        switch (refType) {
        case 'default':
            this.oddFooterInstance = footer;
            break;
        case 'first':
            this.firstPageFooterInstance = footer;
            break;
        default:
            this.evenFooterInstance = footer;
            break;
        }
    }

    private createHeader(refType: HeaderFooterSlotRef): HeaderFooter {
        const section: Section = this.section;
        const factory: HeadersFootersSlotFactory = slotFactory;
        if (section !== undefined && factory !== undefined) {
            return factory.createHeader(section, refType);
        }
        return this.createUnregisteredPlaceholder('header', refType);
    }

    private createFooter(refType: HeaderFooterSlotRef): HeaderFooter {
        const section: Section = this.section;
        const factory: HeadersFootersSlotFactory = slotFactory;
        if (section !== undefined && factory !== undefined) {
            return factory.createFooter(section, refType);
        }
        return this.createUnregisteredPlaceholder('footer', refType);
    }

    private createUnregisteredPlaceholder(
        kind: HeaderFooterKind,
        refType: HeaderFooterSlotRef
    ): HeaderFooter {
        const placeholder: HeaderFooter = new HeaderFooter(this.section, kind, refType, []);
        placeholder.markFeatureRequiredOnMutate();
        return placeholder;
    }
}

type LinkToPreviousHandler = (section: Section, link: boolean) => void;
type LinkToPreviousQuery = (section: Section) => boolean;

let linkToPreviousHandler: LinkToPreviousHandler | undefined;
let linkToPreviousQuery: LinkToPreviousQuery | undefined;

/**
 * Feature registers package-side linkToPrevious apply/query.
 *
 * @param {LinkToPreviousHandler} apply - The apply.
 * @param {LinkToPreviousQuery} query - The query.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerHeadersFootersLinkToPreviousHandlers(
    apply: LinkToPreviousHandler,
    query: LinkToPreviousQuery
): void {
    linkToPreviousHandler = apply;
    linkToPreviousQuery = query;
}

/**
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetHeadersFootersLinkToPreviousHandlersForTests(): void {
    linkToPreviousHandler = undefined;
    linkToPreviousQuery = undefined;
}
