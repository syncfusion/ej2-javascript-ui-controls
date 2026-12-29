import { FeatureInlineContent, tryParseFeatureInline } from '../../core/registry/inline-handlers';
import { OpenXmlElement } from '../../core/xml/index';
import { Math as DocMath } from '../math/math';
import { BiDirectionalOverride } from './character-format';
import { EntityType } from './entity-type';
import { FeatureInline } from './feature-inline';
import { ItemContentRevision, ParagraphItem } from './paragraph-item';
import { isWireRunMember, OpaqueParagraphItem, parseTextRangeGroup, serializeParagraphItems, WireRunGroup } from './text-range';
import { elementChildren, isWml, wValAttribute } from './wml';

/** Inline elements that hold runs of their own and are read by a registered feature handler. */
const FEATURE_CONTAINER_NAMES: ReadonlyArray<string> = [
    'ins', 'del', 'moveFrom', 'moveTo', 'hyperlink', 'sdt', 'fldSimple', 'customXml'
];
/** Inline elements that hold runs of their own and have no meaning besides their markup. */
const MARKUP_CONTAINER_NAMES: ReadonlyArray<string> = ['smartTag', 'dir'];

/** An item that stands for several paragraph items (a tracked change, a simple field). */
interface ExpandableItem {
    expandToItems?(): ParagraphItem[];
}
/** An item that holds inline items of its own. */
interface InlineItemHolder {
    readonly paragraphItems?: { snapshot(): ParagraphItem[]; hydrate(items: ReadonlyArray<ParagraphItem>): void };
    readonly contentItems?: ReadonlyArray<ParagraphItem> | (() => ReadonlyArray<ParagraphItem>);
    mapContentItems?(map: (items: ReadonlyArray<ParagraphItem>) => ParagraphItem[]): void;
}

/**
 * Inline markup that has no effect on the text it surrounds (`w:smartTag`, and `w:dir` inside another inline element).
 * The element is written back with its attributes and properties; its content is available as paragraph items.
 *
 * @private
 */
export class InlineMarkup extends ParagraphItem implements FeatureInline {
    private readonly source: OpenXmlElement;
    private readonly items: ParagraphItem[];
    /**
     * @param {OpenXmlElement} source - The element the markup was read from.
     * @param {ParagraphItem[]} items - The content.
     * @private
     */
    constructor(source: OpenXmlElement, items: ParagraphItem[]) {
        super();
        this.source = source;
        this.items = items;
    }
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @private
     */
    get entityType(): EntityType {
        return EntityType.XmlParaItem;
    }
    /**
     * Gets the local name of the element, such as `smartTag`.
     *
     * @returns {string} The local name.
     * @private
     */
    get markupName(): string {
        return this.source.localName;
    }
    /**
     * Gets the items inside the markup, in document order. The returned array is a copy.
     *
     * @returns {ReadonlyArray<ParagraphItem>} The items.
     * @private
     */
    get contentItems(): ReadonlyArray<ParagraphItem> {
        return this.items.slice();
    }
    /**
     * Replaces the content by what the function returns for it.
     *
     * @param {Function} map - Gets the items and returns the ones to keep, in document order.
     * @returns {void} Nothing is returned.
     * @private
     */
    mapContentItems(map: (items: ReadonlyArray<ParagraphItem>) => ParagraphItem[]): void {
        this.items.splice(0, this.items.length, ...map(this.items.slice()));
    }
    /**
     * Reads a markup element.
     *
     * @param {OpenXmlElement} element - The element.
     * @returns {InlineMarkup | undefined} The item, or `undefined` for any other element.
     * @private
     */
    static tryFromOpenXml(element: OpenXmlElement): InlineMarkup | undefined {
        if (!MARKUP_CONTAINER_NAMES.some((name: string) => isWml(element, name))) {
            return undefined;
        }
        const content: OpenXmlElement[] = elementChildren(element).filter((child: OpenXmlElement) => !isMarkupProperties(child));
        return new InlineMarkup(element, parseInlineChildren(content));
    }
    /**
     * Creates a detached copy.
     *
     * @returns {InlineMarkup} The copy.
     * @private
     */
    clone(): InlineMarkup {
        return new InlineMarkup(this.source, cloneInlineItems(this.items));
    }
    /**
     * @returns {OpenXmlElement} The element with its current content.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        return {
            ...this.source,
            children: [...elementChildren(this.source).filter(isMarkupProperties), ...serializeParagraphItems(this.items)]
        };
    }
}

function isMarkupProperties(element: OpenXmlElement): boolean {
    return isWml(element, 'smartTagPr');
}

/**
 * Replaces an item that stands for several paragraph items by those items.
 *
 * @param {ParagraphItem} item - The item.
 * @returns {ParagraphItem[]} The items.
 */
function expandItem(item: ParagraphItem): ParagraphItem[] {
    const expandable: ExpandableItem = item as ExpandableItem;
    return typeof expandable.expandToItems === 'function' ? expandable.expandToItems() : [item];
}

/**
 * The inline items an item holds, or an empty list for an item without content of its own.
 *
 * @param {ParagraphItem} item - The item.
 * @returns {ReadonlyArray<ParagraphItem>} The items.
 * @private
 */
export function heldInlineItems(item: ParagraphItem): ReadonlyArray<ParagraphItem> {
    const holder: InlineItemHolder = item as InlineItemHolder;
    if (holder.paragraphItems !== undefined) {
        return holder.paragraphItems.snapshot();
    }
    if (holder.contentItems === undefined) {
        return [];
    }
    return typeof holder.contentItems === 'function' ? holder.contentItems() : holder.contentItems;
}

/**
 * Replaces the inline items an item holds (a content control, hyperlink, smart tag, custom XML). Does nothing for an item
 * without content of its own.
 *
 * @param {ParagraphItem} item - The item.
 * @param {Function} map - Gets the items and returns the ones to keep, in document order.
 * @returns {void} Nothing is returned.
 * @private
 */
export function mapHeldInlineItems(item: ParagraphItem, map: (items: ReadonlyArray<ParagraphItem>) => ParagraphItem[]): void {
    const holder: InlineItemHolder = item as InlineItemHolder;
    if (holder.paragraphItems !== undefined) {
        const before: ParagraphItem[] = holder.paragraphItems.snapshot();
        const after: ParagraphItem[] = map(before);
        if (!isSameItems(before, after)) {
            holder.paragraphItems.hydrate(after);
        }
    }
    else if (typeof holder.mapContentItems === 'function') {
        holder.mapContentItems(map);
    }
}

/**
 * Whether two lists hold the same items in the same order.
 *
 * @param {ReadonlyArray<ParagraphItem>} first - The first list.
 * @param {ReadonlyArray<ParagraphItem>} second - The second list.
 * @returns {boolean} True when nothing differs.
 * @private
 */
export function isSameItems(first: ReadonlyArray<ParagraphItem>, second: ReadonlyArray<ParagraphItem>): boolean {
    return first.length === second.length && first.every((item: ParagraphItem, index: number) => item === second[index as number]);
}

/**
 * Applies the direction of a `w:bdo` to every run inside it. A nested `w:bdo` keeps its own direction.
 *
 * @param {ReadonlyArray<ParagraphItem>} items - The items inside the `w:bdo`.
 * @param {BiDirectionalOverride} direction - The direction.
 * @returns {void} Nothing is returned.
 * @private
 */
export function applyDirectionalOverride(items: ReadonlyArray<ParagraphItem>, direction: BiDirectionalOverride): void {
    if (direction === BiDirectionalOverride.None) {
        return;
    }
    for (const item of items) {
        if (!isWireRunMember(item)) {
            applyDirectionalOverride(heldInlineItems(item), direction);
        }
        else if (item.wireGroup.characterFormat.biDirectionalOverride === BiDirectionalOverride.None) {
            item.wireGroup.characterFormat.biDirectionalOverride = direction;
        }
    }
}

/**
 * The direction of a `w:bdo` element.
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {BiDirectionalOverride} The direction; `None` when it has no valid value.
 */
function directionOf(element: OpenXmlElement): BiDirectionalOverride {
    const value: string | undefined = wValAttribute(element);
    if (value === 'rtl') {
        return BiDirectionalOverride.RTL;
    }
    return value === 'ltr' ? BiDirectionalOverride.LTR : BiDirectionalOverride.None;
}

/**
 * Reads an inline element that holds content of its own when it is nested in another inline element (a deletion in an
 * insertion, a hyperlink in a content control, a smart tag, ...). Like DocIO, which reads the content of every inline
 * element in place, no text is left behind in unread markup.
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {ParagraphItem[] | undefined} The items, or `undefined` when the element is not such an element.
 * @private
 */
export function parseInlineContainer(element: OpenXmlElement): ParagraphItem[] | undefined {
    if (isWml(element, 'bdo')) {
        const items: ParagraphItem[] = parseInlineChildren(elementChildren(element));
        applyDirectionalOverride(items, directionOf(element));
        return items;
    }
    const math: DocMath | undefined = DocMath.tryFromOpenXml(element);
    if (math !== undefined) {
        return [math];
    }
    const markup: InlineMarkup | undefined = InlineMarkup.tryFromOpenXml(element);
    if (markup !== undefined) {
        return [markup];
    }
    if (!FEATURE_CONTAINER_NAMES.some((name: string) => isWml(element, name))) {
        return undefined;
    }
    const feature: FeatureInlineContent | undefined = tryParseFeatureInline(element);
    if (feature === undefined) {
        return undefined;
    }
    const items: ParagraphItem[] = expandItem(feature.value);
    // An empty tracked change has no item to be stored on, so its element is kept.
    return items.length > 0 ? items : [new OpaqueParagraphItem(element)];
}

/**
 * Reads the children of an inline element that holds runs. Anything that is not modeled is kept as opaque items.
 *
 * @param {ReadonlyArray<OpenXmlElement>} children - The children.
 * @returns {ParagraphItem[]} The items, in document order.
 * @private
 */
export function parseInlineChildren(children: ReadonlyArray<OpenXmlElement>): ParagraphItem[] {
    const items: ParagraphItem[] = [];
    for (const child of children) {
        if (isWml(child, 'r')) {
            items.push(...parseTextRangeGroup(child, undefined));
            continue;
        }
        const nested: ParagraphItem[] | undefined = parseInlineContainer(child);
        if (nested !== undefined) {
            items.push(...nested);
            continue;
        }
        const feature: FeatureInlineContent | undefined = tryParseFeatureInline(child);
        items.push(feature === undefined ? new OpaqueParagraphItem(child) : feature.value);
    }
    return items;
}

interface WireGroupHolder {
    readonly wireGroup?: WireRunGroup;
    adoptWireGroup?(group: WireRunGroup): void;
}

/**
 * Creates detached copies of items. Items that shared a run, or a tracked change, share one copy of it.
 *
 * @param {ReadonlyArray<ParagraphItem>} items - The items.
 * @returns {ParagraphItem[]} The copies.
 * @private
 */
export function cloneInlineItems(items: ReadonlyArray<ParagraphItem>): ParagraphItem[] {
    const clonedRevisions: Map<ItemContentRevision, ItemContentRevision> = new Map<ItemContentRevision, ItemContentRevision>();
    const clonedGroups: Map<WireRunGroup, WireRunGroup> = new Map<WireRunGroup, WireRunGroup>();
    return items.map((item: ParagraphItem): ParagraphItem => {
        const copy: ParagraphItem = item.clone();
        if (copy === item) {
            return copy;
        }
        const target: WireGroupHolder = copy as WireGroupHolder;
        const sourceGroup: WireRunGroup | undefined = (item as WireGroupHolder).wireGroup;
        if (sourceGroup !== undefined && typeof target.adoptWireGroup === 'function') {
            const shared: WireRunGroup | undefined = clonedGroups.get(sourceGroup);
            if (shared !== undefined) {
                target.adoptWireGroup(shared);
            }
            else if (target.wireGroup !== undefined) {
                clonedGroups.set(sourceGroup, target.wireGroup);
            }
        }
        for (const revision of item.listRevisionsInternal()) {
            let mapped: ItemContentRevision | undefined = clonedRevisions.get(revision);
            if (mapped === undefined) {
                mapped = revision.cloneRevision();
                clonedRevisions.set(revision, mapped);
            }
            mapped.addMember(copy);
            copy.addContentRevision(mapped);
        }
        return copy;
    });
}
