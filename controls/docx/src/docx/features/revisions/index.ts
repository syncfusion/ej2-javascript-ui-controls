import { DetachedObjectError } from '../../core/errors/docx-error';
import { InlineContentControl } from '../content-controls/index';
import { registerAlwaysOnBodyFeatureBootstrap } from '../document/body-always-on';
import { ParagraphElementType, registerParagraphElementClassifier } from '../document/element-type';
import { WordDocument } from '../document/document';
import { tryParseBookmarkEnd, tryParseBookmarkStart } from '../bookmarks/index';
import { FeatureBlock } from '../document/feature-block';
import { FeatureInline } from '../document/feature-inline';
import { parseInlineContainer } from '../document/inline-content';
import { ItemContentRevision } from '../document/paragraph-item';
import { Paragraph } from '../document/paragraph';
import {
    OpaqueParagraphItem,
    ParagraphItem,
    TextRange,
    parseTextRangeGroup,
    serializeTextRange
} from '../document/text-range';
import { elementChildren, isWml, wmlAttr, wmlElement } from '../document/wml';
import { featureId, registerFeature, registerFeatureBlockHandler, registerFeatureInlineHandler, visitBlocksInDocumentOrder, visitParagraphsInDocumentOrder } from '../../core/registry/index';
import { BodyBlockParseContext } from '../../core/registry/block-handlers';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { FeatureId } from '../../core/registry/feature-registry';
import { Body } from '../document/body';
import '../document/augmentations';
import './collection';
export { Revision, RevisionCollection, revisionCollectionFor } from './collection';

/**
 * Specifies the category of a revision.
 *
 * ```typescript
 * let document = WordDocument.open(data);
 * for (let revision of document.revisions) {
 *     if (revision.RevisionType === RevisionType.Insertions) {
 *         revision.accept();
 *     }
 * }
 * document.save('Output.docx');
 * ```
 *
 * @public
 */
export enum RevisionType {
    /** Represents content that was inserted while track changes was enabled. */
    Insertions = 'insertion',
    /** Represents content that was deleted while track changes was enabled. */
    Deletions = 'deletion',
    /** Represents a change to character or paragraph formatting that does not change the paragraph style. */
    Formatting = 'formatting',
    /** Represents a change to the style applied to a paragraph, or to a style definition used by the content. */
    StyleDefinitionChange = 'styleDefinitionChange',
    /** Represents the original location of content that was moved while track changes was enabled. */
    MoveFrom = 'moveFrom',
    /** Represents the new location of content that was moved while track changes was enabled. */
    MoveTo = 'moveTo'
}
const REVISIONS: FeatureId = featureId('revisions');
/** Track-change wrapper local names modeled by this module.
 *
 * @private
 */
export type TrackChangeKind = 'ins' | 'del' | 'moveFrom' | 'moveTo';
/**
 * Product-facing revision type for a modeled track-change wrapper.
 *
 * Maps the run/block track-change locals (`w:ins` / `w:del` / move wrappers).
 * Property-level format revisions (`w:rPrChange`, `w:pPrChange`) are reported through
 * {@link Revision} as {@link RevisionType.Formatting} or {@link RevisionType.StyleDefinitionChange}.
 *
 * @private
 */
export type LegacyRevisionKind = 'insertion' | 'deletion' | 'moveFrom' | 'moveTo';
// TS 3.3: plain string-array literals widen to string[] even with a ReadonlyArray annotation.
const TRACK_CHANGE_LOCAL_NAMES: ReadonlyArray<TrackChangeKind> = [
    'ins',
    'del',
    'moveFrom',
    'moveTo'
];
/** Move range marker kinds.
 *
 * @private
 */
export type MoveRangeKind = 'moveFrom' | 'moveTo';
type TrackChangeInlineItem = {
    readonly type: 'textRange';
    readonly run: TextRange;
} | {
    /**
     * A run holding more than text (a picture, field character, ...) or an inline element with content of its own (a
     * hyperlink, content control, ...): written back as parsed and kept whole when the change is accepted or rejected.
     */
    readonly type: 'wireRun';
    readonly xml: OpenXmlElement;
    readonly content: ParagraphItem[];
} | {
    readonly type: 'opaque';
    readonly xml: OpenXmlElement;
} | {
    /** A change inside a change (such as a `w:del` in a `w:ins`): its runs carry the outer and the nested change. */
    readonly type: 'nested';
    readonly change: RunTrackChange;
};
function wmlAttribute(el: OpenXmlElement, localName: string): string | undefined {
    let ts330: any;
    return ((ts330 = el.attributes.find((a: OpenXmlAttribute) => a.localName === localName && (a.namespaceUri === '' || a.prefix === 'w'))), ts330 == null ? undefined : ts330.value);
}
function parseDecimalId(raw: string | undefined): number | undefined {
    if (raw === undefined || !/^\d+$/.test(raw)) {
        return undefined;
    }
    return Number.parseInt(raw, 10);
}
class TrackChangeRunOwner {
    /** True when the source runs stored their text as `w:delText`, so it is written back that way. */
    usesDelText: boolean = false;
    /** True when the source runs stored field instructions as `w:delInstrText`. */
    usesDelInstrText: boolean = false;
    /** True for a change inside a `w:del` (a `w:ins` written within a deletion), whose text is deleted text. */
    inDeletion: boolean = false;
    private runs: TextRange[] = [];
    assertAttachedItem(target: ParagraphItem): void {
        if (!(target instanceof TextRange) || this.runs.indexOf(target) < 0) {
            throw new DetachedObjectError('This run is no longer in its track-change wrapper');
        }
    }
    appendRun(): TextRange {
        const run: TextRange = new TextRange(this);
        this.runs = [...this.runs, run];
        return run;
    }
    listRuns(): ReadonlyArray<TextRange> {
        return this.runs;
    }
    detachRuns(): void {
        for (const run of this.runs) {
            run.detach();
        }
        this.runs = [];
    }
    hydrateRuns(runs: TextRange[]): void {
        this.runs = runs;
        for (const run of runs) {
            run.attach(this);
        }
    }
}
function renameRunText(run: OpenXmlElement, from: string, to: string): OpenXmlElement {
    let changed: boolean = false;
    const children: OpenXmlChild[] = run.children.map((child: OpenXmlChild): OpenXmlChild => {
        if (child.kind === 'element' && child.localName === from && isWml(child, from)) {
            changed = true;
            return { ...child, localName: to };
        }
        return child;
    });
    return changed ? { ...run, children } : run;
}
/**
 * Deleted text and deleted field instructions become live text and instructions when the deletion is rejected.
 *
 * @param {OpenXmlElement} run - The run.
 * @returns {OpenXmlElement} The result.
 */
function renameDeletedContent(run: OpenXmlElement): OpenXmlElement {
    return renameRunText(renameRunText(run, 'delText', 't'), 'delInstrText', 'instrText');
}
/** Inline elements whose runs belong to the surrounding tracked change. */
const RUN_CONTAINER_NAMES: ReadonlyArray<string> = [
    'ins', 'del', 'moveFrom', 'moveTo', 'hyperlink', 'sdt', 'sdtContent', 'fldSimple', 'smartTag', 'customXml', 'bdo', 'dir'
];
/**
 * Applies a rename to a run, or to every run of an inline element at any depth. Text boxes and other content inside a run
 * have paragraphs of their own and are not touched.
 *
 * @param {OpenXmlElement} element - A run or an inline element.
 * @param {Function} rename - Renames the text elements of a run.
 * @returns {OpenXmlElement} The element, or the same object when nothing changed.
 */
function renameInRuns(element: OpenXmlElement, rename: (run: OpenXmlElement) => OpenXmlElement): OpenXmlElement {
    if (isWml(element, 'r')) {
        return rename(element);
    }
    if (!RUN_CONTAINER_NAMES.some((name: string) => isWml(element, name))) {
        return element;
    }
    let changed: boolean = false;
    const children: OpenXmlChild[] = element.children.map((child: OpenXmlChild): OpenXmlChild => {
        const next: OpenXmlChild = child.kind === 'element' ? renameInRuns(child, rename) : child;
        changed = changed || next !== child;
        return next;
    });
    return changed ? { ...element, children } : element;
}
function markDelText(run: OpenXmlElement, runOwner: TrackChangeRunOwner): OpenXmlElement {
    runOwner.usesDelText = true;
    return renameRunText(run, 'delText', 't');
}
function parseTrackChangeChildren(
    element: OpenXmlElement, runOwner: TrackChangeRunOwner, insideDeletion: boolean = false, block: boolean = false
): TrackChangeInlineItem[] {
    const items: TrackChangeInlineItem[] = [];
    const parsedRuns: TextRange[] = [];
    // A w:ins inside a w:del holds deleted text too.
    const deleted: boolean = isWml(element, 'del') || insideDeletion;
    runOwner.inDeletion = deleted;
    for (const child of elementChildren(element)) {
        if (isWml(child, 'r')) {
            if (deleted && renameRunText(child, 'delInstrText', 'instrText') !== child) {
                runOwner.usesDelInstrText = true;
            }
            const source: OpenXmlElement = deleted && renameRunText(child, 'delText', 't') !== child
                ? markDelText(child, runOwner)
                : child;
            const content: ParagraphItem[] = parseTextRangeGroup(deleted ? renameDeletedContent(source) : source, undefined);
            // A run with more than one part (a tab and text) keeps all of them; one TextRange would keep the first only.
            if (content.length > 1 || content.some((item: ParagraphItem) => !(item instanceof TextRange))) {
                items.push({ type: 'wireRun', xml: child, content });
                continue;
            }
            const run: TextRange = TextRange.fromXml(source, runOwner);
            parsedRuns.push(run);
            items.push({ type: 'textRange', run });
            continue;
        }
        const nestedKind: TrackChangeKind | undefined = TRACK_CHANGE_LOCAL_NAMES.filter((kind: TrackChangeKind) => isWml(child, kind))[0];
        const nested: RunTrackChange | undefined = nestedKind === undefined
            ? undefined
            : parseRunTrackChange(child, nestedKind, deleted, block);
        if (nested !== undefined) {
            items.push({ type: 'nested', change: nested });
            continue;
        }
        // A change around paragraphs keeps its children as they are: a content control there holds blocks, not runs.
        const content: ParagraphItem[] | undefined = block ? undefined : parseChangeContainer(child, runOwner, deleted);
        if (content !== undefined) {
            items.push({ type: 'wireRun', xml: child, content });
            continue;
        }
        items.push({ type: 'opaque', xml: child });
    }
    runOwner.hydrateRuns(parsedRuns);
    return items;
}
/**
 * Reads an inline element with content of its own inside a tracked change. Deleted text in it is read as text.
 *
 * @param {OpenXmlElement} element - The element.
 * @param {TrackChangeRunOwner} runOwner - Notes whether deleted text elements were used, so they are written again.
 * @param {boolean} deleted - Whether the content is deleted.
 * @returns {ParagraphItem[] | undefined} The items, or undefined when the element is not such an element.
 */
function parseChangeContainer(element: OpenXmlElement, runOwner: TrackChangeRunOwner, deleted: boolean): ParagraphItem[] | undefined {
    if (!deleted) {
        return parseInlineContainer(element);
    }
    const text: OpenXmlElement = renameInRuns(element, (run: OpenXmlElement) => renameRunText(run, 'delText', 't'));
    const source: OpenXmlElement = renameInRuns(text, (run: OpenXmlElement) => renameRunText(run, 'delInstrText', 'instrText'));
    const content: ParagraphItem[] | undefined = parseInlineContainer(source);
    if (content !== undefined) {
        runOwner.usesDelText = runOwner.usesDelText || text !== element;
        runOwner.usesDelInstrText = runOwner.usesDelInstrText || source !== text;
    }
    return content;
}
function holdsRun(node: OpenXmlElement): boolean {
    return elementChildren(node).some((child: OpenXmlElement): boolean => isWml(child, 'r') || holdsRun(child));
}

function trackChangeAttributes(changeId: number, author: string, date: string | undefined): OpenXmlAttribute[] {
    const attributes: OpenXmlAttribute[] = [
        wmlAttr('id', String(changeId)),
        wmlAttr('author', author)
    ];
    if (date !== undefined && date.length > 0) {
        attributes.push(wmlAttr('date', date));
    }
    return attributes;
}
/**
 * Run- or block-level track change wrapper (`w:ins`, `w:del`, `w:moveFrom`, `w:moveTo`).
 *
 * @private
 */
export class RunTrackChange extends ParagraphItem implements FeatureInline, FeatureBlock {
    readonly kind: TrackChangeKind;
    readonly changeId: number;
    readonly author: string;
    readonly date: string | undefined;
    private readonly runOwner: TrackChangeRunOwner;
    private readonly items: TrackChangeInlineItem[];
    private readonly preservedXml: OpenXmlElement | undefined;
    /** Element this change was parsed from; its attributes are written back when the change is expanded onto paragraph items. */
    private sourceXml: OpenXmlElement | undefined;
    private expanded: boolean = false;
    private memberItems: ParagraphItem[] = [];
    /** Source elements of the changes written inside this one; copies of a change share its source element. */
    private nestedSources: OpenXmlElement[] = [];
    private markerItems: ParagraphItem[] = [];
    private rangeStartMarker: MoveRangeStart | undefined;
    private rangeEndMarker: MoveRangeEnd | undefined;
    /**
     * @param {TrackChangeKind} kind - The kind.
     * @param {number} changeId - The change id.
     * @param {string} author - The author.
     * @param {string | undefined} date - The date.
     * @param {TrackChangeRunOwner} runOwner - The run owner.
     * @param {TrackChangeInlineItem[]} items - The items.
     * @param {OpenXmlElement | undefined} preservedXml - The preserved xml.
     * @param {OpenXmlElement | undefined} sourceXml - The element the change was parsed from.
     * @private
     */
    constructor(
        kind: TrackChangeKind,
        changeId: number,
        author: string,
        date: string | undefined,
        runOwner: TrackChangeRunOwner,
        items: TrackChangeInlineItem[],
        preservedXml: OpenXmlElement | undefined,
        sourceXml?: OpenXmlElement
    ) {
        super();
        this.kind = kind;
        this.changeId = changeId;
        this.author = author;
        this.date = date;
        this.runOwner = runOwner;
        this.items = items;
        this.preservedXml = preservedXml;
        this.sourceXml = sourceXml;
    }
    /** Nested runs inside the track-change wrapper. */
    get runs(): ReadonlyArray<TextRange> {
        if (this.expanded) {
            return this.memberItems.filter((item: ParagraphItem): item is TextRange => item instanceof TextRange);
        }
        const runs: TextRange[] = [];
        for (const item of this.items) {
            if (item.type === 'textRange') {
                runs.push(item.run);
            }
            else if (item.type === 'wireRun' && item.content.every((part: ParagraphItem) => part instanceof TextRange)) {
                runs.push(...item.content as TextRange[]);
            }
        }
        return runs;
    }
    /**
     * True once the change was spread over paragraph items (it is then stored on each item, not as a paragraph item).
     *
     * @private
     */
    get isExpanded(): boolean {
        return this.expanded;
    }
    /**
     * Items that carry this change, in document order.
     *
     * @returns {ReadonlyArray<ParagraphItem>} The items.
     * @private
     */
    members(): ReadonlyArray<ParagraphItem> {
        return this.memberItems;
    }
    /**
     * Keeps the move range markers that directly surround the wrapper in the change itself (they are written again
     * around the wrapper) instead of as paragraph items.
     *
     * @param {MoveRangeStart | undefined} start - The range start before the wrapper.
     * @param {MoveRangeEnd | undefined} end - The range end after the wrapper.
     * @returns {void} Nothing is returned.
     * @private
     */
    absorbMoveRange(start: MoveRangeStart | undefined, end: MoveRangeEnd | undefined): void {
        this.rangeStartMarker = start;
        this.rangeEndMarker = end;
    }
    /**
     * The id of the move range whose start was kept in this change.
     *
     * @returns {number | undefined} The range id.
     * @private
     */
    get moveRangeId(): number | undefined {
        return this.rangeStartMarker === undefined ? undefined : this.rangeStartMarker.markerId;
    }
    /**
     * The name of the move range whose start was kept in this change.
     *
     * @returns {string | undefined} The range name.
     * @private
     */
    get moveRangeName(): string | undefined {
        return this.rangeStartMarker === undefined ? undefined : this.rangeStartMarker.name;
    }
    /**
     * The move range markers written around the wrapper.
     *
     * @returns {Object} The elements before and after the wrapper.
     * @private
     */
    moveRangeElements(): { before: OpenXmlElement[]; after: OpenXmlElement[]; } {
        return {
            before: this.rangeStartMarker === undefined ? [] : [this.rangeStartMarker.toOpenXml()],
            after: this.rangeEndMarker === undefined ? [] : [this.rangeEndMarker.toOpenXml()]
        };
    }
    /**
     * Whether the item is a bookmark or other marker that outlives the content of the change.
     *
     * @param {ParagraphItem} item - The item.
     * @returns {boolean} True for markers.
     * @private
     */
    isMarker(item: ParagraphItem): boolean {
        return this.markerItems.indexOf(item) >= 0;
    }
    /**
     * Spreads the content of the wrapper over paragraph items. Every returned item holds this change in its
     * revision collection, so the wrapper itself never appears in the paragraph.
     *
     * @returns {ParagraphItem[]} The items, in document order.
     * @private
     */
    expandToItems(): ParagraphItem[] {
        this.runOwner.detachRuns();
        const out: ParagraphItem[] = [];
        for (const item of this.items) {
            if (item.type === 'textRange') {
                out.push(item.run);
            }
            else if (item.type === 'wireRun') {
                for (const part of item.content) {
                    out.push(part);
                }
            }
            else if (item.type === 'nested') {
                out.push(...item.change.expandToItems());
            }
            else {
                const marker: ParagraphItem = this.markerFor(item.xml);
                // Markup that holds runs (a change nested in this one, a smart tag) is content, not a marker.
                if (!holdsRun(item.xml)) {
                    this.markerItems.push(marker);
                }
                out.push(marker);
            }
        }
        this.expanded = true;
        this.memberItems = out;
        for (const item of out) {
            this.cover(item);
            // The public items give the picture or shape a run holds, not the run, so it carries the change too.
            const leaf: { addContentRevision?: (revision: RunTrackChange) => void } | undefined =
                (item as { value?: { addContentRevision?: (revision: RunTrackChange) => void } }).value;
            if (leaf !== undefined && typeof leaf.addContentRevision === 'function') {
                leaf.addContentRevision(this);
            }
        }
        return out;
    }
    /**
     * Puts this change on an item. The outer change comes first on an item, then the nested ones, as the elements are
     * nested in the file.
     *
     * @param {ParagraphItem} item - The item.
     * @returns {void} Nothing is returned.
     * @private
     */
    cover(item: ParagraphItem): void {
        const inner: ReadonlyArray<ItemContentRevision> = item.listRevisionsInternal();
        for (const revision of inner) {
            item.removeContentRevision(revision);
        }
        item.addContentRevision(this);
        for (const revision of inner) {
            item.addContentRevision(revision);
            if (revision instanceof RunTrackChange && revision.sourceXml !== undefined
                && this.nestedSources.indexOf(revision.sourceXml) < 0) {
                this.nestedSources.push(revision.sourceXml);
            }
        }
    }
    /**
     * @param {ItemContentRevision} inner - The other revision.
     * @returns {boolean} True when it is a change written inside this one.
     * @private
     */
    nests(inner: ItemContentRevision): boolean {
        return inner instanceof RunTrackChange && inner.sourceXml !== undefined && this.nestedSources.indexOf(inner.sourceXml) >= 0;
    }
    /**
     * @param {ParagraphItem} item - The item.
     * @returns {void} Nothing is returned.
     * @private
     */
    addMember(item: ParagraphItem): void {
        if (this.memberItems.indexOf(item) < 0) {
            this.memberItems.push(item);
        }
    }
    /**
     * Replaces a member item by the item that took its place (for example a live chart that
     * replaces the preserved drawing run).
     *
     * @param {ParagraphItem} previous - The replaced item.
     * @param {ParagraphItem} next - The replacement.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceMember(previous: ParagraphItem, next: ParagraphItem): void {
        const at: number = this.memberItems.indexOf(previous);
        if (at >= 0) {
            this.memberItems[at as number] = next;
        }
    }
    /**
     * Creates a tracked change that is carried by paragraph items (it never appears as a paragraph item itself).
     * Used by document comparison to mark inserted and deleted content.
     *
     * @param {'ins' | 'del'} kind - Insertion or deletion.
     * @param {number} changeId - The change id.
     * @param {string} author - The author.
     * @param {string | undefined} date - The date in ISO 8601 form.
     * @returns {RunTrackChange} The change, with no members yet.
     * @private
     */
    static createForItems(kind: 'ins' | 'del', changeId: number, author: string, date: string | undefined): RunTrackChange {
        const runOwner: TrackChangeRunOwner = new TrackChangeRunOwner();
        runOwner.usesDelText = kind === 'del';
        runOwner.usesDelInstrText = kind === 'del';
        const change: RunTrackChange = new RunTrackChange(kind, changeId, author, date, runOwner, [], undefined, undefined);
        change.expanded = true;
        return change;
    }
    /**
     * @returns {ItemContentRevision} A change with the same metadata and no members.
     * @private
     */
    cloneRevision(): ItemContentRevision {
        const copy: RunTrackChange = new RunTrackChange(
            this.kind, this.changeId, this.author, this.date, new TrackChangeRunOwner(), [], undefined, this.sourceXml
        );
        copy.runOwner.usesDelText = this.runOwner.usesDelText;
        copy.runOwner.usesDelInstrText = this.runOwner.usesDelInstrText;
        copy.runOwner.inDeletion = this.runOwner.inDeletion;
        copy.nestedSources = this.nestedSources.slice();
        copy.expanded = true;
        copy.rangeStartMarker = this.rangeStartMarker === undefined ? undefined : this.rangeStartMarker.clone();
        copy.rangeEndMarker = this.rangeEndMarker === undefined ? undefined : this.rangeEndMarker.clone();
        return copy;
    }
    /**
     * Wraps serialized runs in this change's element, keeping the source attributes (id, author, date, UTC date).
     *
     * @param {OpenXmlElement[]} children - The serialized children.
     * @returns {OpenXmlElement} The wrapper element.
     * @private
     */
    wrap(children: OpenXmlElement[]): OpenXmlElement {
        let mapped: OpenXmlElement[] = children;
        if (this.kind === 'del' || this.runOwner.inDeletion) {
            mapped = children.map((child: OpenXmlElement): OpenXmlElement => renameInRuns(child, (run: OpenXmlElement): OpenXmlElement => {
                const text: OpenXmlElement = this.runOwner.usesDelText ? renameRunText(run, 't', 'delText') : run;
                return this.runOwner.usesDelInstrText ? renameRunText(text, 'instrText', 'delInstrText') : text;
            }));
        }
        const attributes: OpenXmlAttribute[] = this.sourceXml !== undefined
            ? this.sourceXml.attributes.slice()
            : trackChangeAttributes(this.changeId, this.author, this.date);
        const element: OpenXmlElement = wmlElement(this.kind, { attributes, children: mapped });
        return this.sourceXml !== undefined ? { ...element, namespaceDeclarations: this.sourceXml.namespaceDeclarations } : element;
    }
    private markerFor(xml: OpenXmlElement): ParagraphItem {
        const bookmarkEnd: ParagraphItem | undefined = tryParseBookmarkEnd(xml);
        const bookmarkStart: ParagraphItem | undefined = bookmarkEnd === undefined ? tryParseBookmarkStart(xml) : undefined;
        const fallback: ParagraphItem = bookmarkStart !== undefined ? bookmarkStart : new OpaqueParagraphItem(xml);
        return bookmarkEnd !== undefined ? bookmarkEnd : fallback;
    }
    /**
     * Everything inside the wrapper in document order, as paragraph items: modeled runs plus the
     * content of runs that hold more than text (pictures and similar).
     *
     * @param {boolean} markersOnly - Only the markers between runs (bookmark ends and the like), which outlive the content.
     * @returns {ParagraphItem[]} The items.
     * @private
     */
    contentItems(markersOnly: boolean = false): ParagraphItem[] {
        const found: ParagraphItem[] = [];
        for (const item of this.items) {
            if (item.type === 'nested') {
                found.push(...item.change.contentItems(markersOnly));
                continue;
            }
            if (markersOnly && item.type !== 'opaque') {
                continue;
            }
            if (item.type === 'textRange') {
                found.push(item.run);
            }
            else if (item.type === 'wireRun') {
                for (const part of item.content) {
                    found.push(part);
                }
            }
            else {
                // Markers between runs (bookmark ends, range markers) stay in the paragraph.
                found.push(this.markerFor(item.xml));
            }
        }
        return found;
    }
    /**
     * Product revision type derived from {@link kind}
     * (`ins` → insertion, `del` → deletion, move kinds unchanged).
     */
    get type(): RevisionType {
        return revisionTypeForKind(this.kind);
    }
    /**
     * Concatenated text of nested modeled runs. Opaque children contribute nothing.
     */
    get text(): string {
        return revisionText(this);
    }
    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    releaseContent(): void {
        this.runOwner.detachRuns();
    }
    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    protected onDetached(): void {
        this.releaseContent();
    }
    /**
     * Creates a detached copy by re-parsing the serialized element.
     *
     * @returns {RunTrackChange} The copy.
     * @private
     */
    clone(): RunTrackChange {
        return parseRunTrackChange(this.toOpenXml(), this.kind);
    }
    toOpenXml(): OpenXmlElement {
        if (this.preservedXml !== undefined) {
            return this.preservedXml;
        }
        const children: OpenXmlElement[] = [];
        for (const item of this.items) {
            if (item.type === 'textRange') {
                const run: OpenXmlElement = serializeTextRange(item.run);
                children.push((this.kind === 'del' || this.runOwner.inDeletion) && this.runOwner.usesDelText ? renameRunText(run, 't', 'delText') : run);
            }
            else if (item.type === 'nested') {
                children.push(item.change.toOpenXml());
            }
            else {
                children.push(item.xml);
            }
        }
        return wmlElement(this.kind, {
            attributes: trackChangeAttributes(this.changeId, this.author, this.date),
            children
        });
    }
}
/**
 * Live view over a modeled {@link RunTrackChange} (inline or block).
 *
 * Exposes author/date/type/text and readonly nested runs without duplicating state.
 * Accept/reject is intentionally not part of this MVP.
 *
 * @private
 */
export class RevisionRange {
    private readonly change: RunTrackChange;
    /**
     * @param {RunTrackChange} change - The change.
     * @private
     */
    constructor(change: RunTrackChange) {
        this.change = change;
    }
    /** Underlying track-change model (same object as body/paragraph feature value). */
    get trackChange(): RunTrackChange {
        return this.change;
    }
    /** `@w:id` on the track-change wrapper. */
    get changeId(): number {
        return this.change.changeId;
    }
    /** `@w:author`. */
    get author(): string {
        return this.change.author;
    }
    /** Optional `@w:date`. */
    get date(): string | undefined {
        return this.change.date;
    }
    /** OOXML local kind (`ins` / `del` / `moveFrom` / `moveTo`). */
    get kind(): TrackChangeKind {
        return this.change.kind;
    }
    /** Product type mapped from {@link kind}. */
    get type(): RevisionType {
        return this.change.type;
    }
    /** Nested modeled runs (readonly). */
    get runs(): ReadonlyArray<TextRange> {
        return this.change.runs;
    }
    /** Concatenated nested run text; opaque children omitted. */
    get text(): string {
        return this.change.text;
    }
}
/**
 * Map track-change kind to product {@link RevisionType}.
 *
 * @param {TrackChangeKind} kind - The kind.
 * @returns {RevisionType} The result.
 * @private
 */
export function revisionTypeForKind(kind: TrackChangeKind): RevisionType {
    switch (kind) {
    case 'ins':
        return RevisionType.Insertions;
    case 'del':
        return RevisionType.Deletions;
    case 'moveFrom':
        return RevisionType.MoveFrom;
    case 'moveTo':
        return RevisionType.MoveTo;
    }
}

/**
 * Documents that have touched {@link revisionCollectionFor}. Used to locate a
 * track-change wrapper without iterating a WeakMap (ES5 lib has no WeakMap.forEach).
 *
 * @private
 */
const revisionHosts: WordDocument[] = [];

/**
 * @param {WordDocument} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function rememberRevisionHost(document: WordDocument): void {
    if (revisionHosts.indexOf(document) < 0) {
        revisionHosts.push(document);
    }
}

/**
 * @returns {ReadonlyArray<WordDocument>} Documents with a revision collection.
 * @private
 */
export function revisionHostDocuments(): ReadonlyArray<WordDocument> {
    return revisionHosts;
}
/**
 * Concatenated text of nested runs in a track-change wrapper.
 *
 * @param {RunTrackChange} change - The change.
 * @returns {string} The result.
 * @private
 */
export function revisionText(change: RunTrackChange): string {
    let out: string = '';
    for (const run of change.runs) {
        out += run.text;
    }
    return out;
}
/**
 * Thin {@link RevisionRange} over an existing track-change model.
 *
 * @param {RunTrackChange} change - The change.
 * @returns {RevisionRange} The result.
 * @private
 */
export function revisionRangeFor(change: RunTrackChange): RevisionRange {
    return new RevisionRange(change);
}
/**
 * Represents the start of a range of content that was moved while track changes was enabled.
 *
 * @public
 */
export class MoveRangeStart extends ParagraphItem implements FeatureInline {
    readonly moveKind: MoveRangeKind;
    readonly markerId: number;
    readonly name: string | undefined;
    readonly author: string | undefined;
    readonly date: string | undefined;
    /**
     * @param {MoveRangeKind} moveKind - The move kind.
     * @param {number} markerId - The marker id.
     * @param {string | undefined} name - The name; optional in the markup.
     * @param {string | undefined} author - The author; optional in the markup.
     * @param {string | undefined} date - The date.
     * @private
     */
    constructor(moveKind: MoveRangeKind, markerId: number, name: string | undefined, author: string | undefined, date: string | undefined) {
        super();
        this.moveKind = moveKind;
        this.markerId = markerId;
        this.name = name;
        this.author = author;
        this.date = date;
    }
    /**
     * Creates a detached copy of this marker.
     *
     * @returns {MoveRangeStart} The copy.
     * @private
     */
    clone(): MoveRangeStart {
        return new MoveRangeStart(this.moveKind, this.markerId, this.name, this.author, this.date);
    }
    toOpenXml(): OpenXmlElement {
        const localName: string = this.moveKind === 'moveFrom' ? 'moveFromRangeStart' : 'moveToRangeStart';
        const attributes: OpenXmlAttribute[] = [wmlAttr('id', String(this.markerId))];
        if (this.name !== undefined) {
            attributes.push(wmlAttr('name', this.name));
        }
        if (this.author !== undefined) {
            attributes.push(wmlAttr('author', this.author));
        }
        if (this.date !== undefined) {
            attributes.push(wmlAttr('date', this.date));
        }
        return wmlElement(localName, { attributes });
    }
}
/**
 * Move range end marker (`w:moveFromRangeEnd` or `w:moveToRangeEnd`).
 *
 * @private
 */
export class MoveRangeEnd extends ParagraphItem implements FeatureInline {
    readonly moveKind: MoveRangeKind;
    readonly markerId: number;
    /**
     * @param {MoveRangeKind} moveKind - The move kind.
     * @param {number} markerId - The marker id.
     * @private
     */
    constructor(moveKind: MoveRangeKind, markerId: number) {
        super();
        this.moveKind = moveKind;
        this.markerId = markerId;
    }
    /**
     * Creates a detached copy of this marker.
     *
     * @returns {MoveRangeEnd} The copy.
     * @private
     */
    clone(): MoveRangeEnd {
        return new MoveRangeEnd(this.moveKind, this.markerId);
    }
    toOpenXml(): OpenXmlElement {
        const localName: string = this.moveKind === 'moveFrom' ? 'moveFromRangeEnd' : 'moveToRangeEnd';
        return wmlElement(localName, { attributes: [wmlAttr('id', String(this.markerId))] });
    }
}
/**
 * @private
 */
export type MoveRangeMarker = MoveRangeStart | MoveRangeEnd;
function parseRunTrackChange(
    element: OpenXmlElement, kind: TrackChangeKind, insideDeletion: boolean = false, block: boolean = false
): RunTrackChange | undefined {
    const changeId: number = parseDecimalId(wmlAttribute(element, 'id'));
    const author: string = wmlAttribute(element, 'author');
    if (changeId === undefined || author === undefined || author.length === 0) {
        // Keep the original element for saving, but still model the runs so that
        // accepting or rejecting the change can keep or drop its content.
        const looseOwner: TrackChangeRunOwner = new TrackChangeRunOwner();
        const looseItems: TrackChangeInlineItem[] = parseTrackChangeChildren(element, looseOwner, insideDeletion, block);
        return new RunTrackChange(kind, changeId === undefined ? -1 : changeId, author === undefined ? '' : author, wmlAttribute(element, 'date'), looseOwner, looseItems, element, element);
    }
    const runOwner: TrackChangeRunOwner = new TrackChangeRunOwner();
    const items: TrackChangeInlineItem[] = parseTrackChangeChildren(element, runOwner, insideDeletion, block);
    return new RunTrackChange(kind, changeId, author, wmlAttribute(element, 'date'), runOwner, items, undefined, element);
}
function parseMoveRangeStart(element: OpenXmlElement, moveKind: MoveRangeKind): MoveRangeStart | undefined {
    const localName: string = moveKind === 'moveFrom' ? 'moveFromRangeStart' : 'moveToRangeStart';
    if (!isWml(element, localName)) {
        return undefined;
    }
    const markerId: number = parseDecimalId(wmlAttribute(element, 'id'));
    const name: string = wmlAttribute(element, 'name');
    const author: string = wmlAttribute(element, 'author');
    const date: string = wmlAttribute(element, 'date');
    if (markerId === undefined) {
        return undefined;
    }
    return new MoveRangeStart(moveKind, markerId, name, author, date);
}
function parseMoveRangeEnd(element: OpenXmlElement, moveKind: MoveRangeKind): MoveRangeEnd | undefined {
    const localName: string = moveKind === 'moveFrom' ? 'moveFromRangeEnd' : 'moveToRangeEnd';
    if (!isWml(element, localName)) {
        return undefined;
    }
    const markerId: number = parseDecimalId(wmlAttribute(element, 'id'));
    if (markerId === undefined) {
        return undefined;
    }
    return new MoveRangeEnd(moveKind, markerId);
}
function trackChangesInInlines(inlines: ReadonlyArray<ParagraphItem>): RunTrackChange[] {
    const found: RunTrackChange[] = [];
    for (const inline of inlines) {
        // Changes inside an inline content control belong to the paragraph too.
        if (inline instanceof InlineContentControl) {
            for (const change of trackChangesInInlines(inline.paragraphItems.snapshot())) {
                if (found.indexOf(change) < 0) {
                    found.push(change);
                }
            }
        }
        if (inline instanceof RunTrackChange) {
            found.push(inline);
        }
        for (const revision of inline.listRevisionsInternal()) {
            if (revision instanceof RunTrackChange && found.indexOf(revision) < 0) {
                found.push(revision);
            }
        }
    }
    return found;
}
function moveMarkersInInlines(inlines: ReadonlyArray<ParagraphItem>): MoveRangeMarker[] {
    const found: MoveRangeMarker[] = [];
    for (const inline of inlines) {
        if (inline instanceof MoveRangeStart || inline instanceof MoveRangeEnd) {
            found.push(inline);
        }
    }
    return found;
}
let registered: boolean = false;
/**
 * Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetRevisionsFeatureForTests(): void {
    registered = false;
}
function registerTrackChangeHandler(kind: TrackChangeKind): void {
    registerFeatureInlineHandler({
        featureId: REVISIONS,
        wmlLocalName: kind,
        tryParse(element: OpenXmlElement): RunTrackChange | undefined {
            if (!isWml(element, kind)) {
                return undefined;
            }
            return parseRunTrackChange(element, kind);
        }
    });
    registerFeatureBlockHandler({
        featureId: REVISIONS,
        wmlLocalName: kind,
        tryParse(element: OpenXmlElement, ctx: BodyBlockParseContext): RunTrackChange | undefined {
            void ctx;
            if (!isWml(element, kind)) {
                return undefined;
            }
            return parseRunTrackChange(element, kind, false, true);
        }
    });
}
/**
 * Register track-change and move-range handlers. Idempotent.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerRevisionsFeature(): void {
    if (registered) {
        return;
    }
    registered = true;
    registerFeature({ id: REVISIONS });
    registerParagraphElementClassifier((item: ParagraphItem): ParagraphElementType | undefined => (item instanceof RunTrackChange || item instanceof MoveRangeStart || item instanceof MoveRangeEnd ? 'revision' : undefined));
    for (const kind of TRACK_CHANGE_LOCAL_NAMES) {
        registerTrackChangeHandler(kind);
    }
    registerFeatureInlineHandler({
        featureId: REVISIONS,
        wmlLocalName: 'moveFromRangeStart',
        tryParse(element: OpenXmlElement): MoveRangeStart | undefined {
            return parseMoveRangeStart(element, 'moveFrom');
        }
    });
    registerFeatureInlineHandler({
        featureId: REVISIONS,
        wmlLocalName: 'moveFromRangeEnd',
        tryParse(element: OpenXmlElement): MoveRangeEnd | undefined {
            return parseMoveRangeEnd(element, 'moveFrom');
        }
    });
    registerFeatureInlineHandler({
        featureId: REVISIONS,
        wmlLocalName: 'moveToRangeStart',
        tryParse(element: OpenXmlElement): MoveRangeStart | undefined {
            return parseMoveRangeStart(element, 'moveTo');
        }
    });
    registerFeatureInlineHandler({
        featureId: REVISIONS,
        wmlLocalName: 'moveToRangeEnd',
        tryParse(element: OpenXmlElement): MoveRangeEnd | undefined {
            return parseMoveRangeEnd(element, 'moveTo');
        }
    });
}
/**
 * Track-change wrappers in a paragraph, in document order.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {ReadonlyArray<RunTrackChange>} The result.
 * @private
 */
export function runTrackChangesInParagraph(paragraph: Paragraph): ReadonlyArray<RunTrackChange> {
    return trackChangesInInlines(paragraph.items.snapshot());
}
/**
 * All modeled run/block track-change wrappers in the document body, in document order.
 *
 * Walks top-level body blocks so block-level `w:ins`/`w:del` between paragraphs are
 * included; also visits nested feature paragraphs registered with a block walker.
 * Move range markers are separate ({@link moveRangeMarkersInParagraph}) — pairing UX deferred.
 *
 * @param {WordDocument} document - The document.
 * @returns {ReadonlyArray<RunTrackChange>} The result.
 * @private
 */
export function runTrackChangesInDocument(document: WordDocument): ReadonlyArray<RunTrackChange> {
    const found: RunTrackChange[] = [];
    const seen: Set<RunTrackChange> = new Set<RunTrackChange>();
    const push: (change: RunTrackChange) => void = (change: RunTrackChange): void => {
        if (seen.has(change)) {
            return;
        }
        seen.add(change);
        found.push(change);
    };
    for (const block of document.listBlocks()) {
        if (block.type === 'paragraph') {
            for (const change of runTrackChangesInParagraph(block.paragraph)) {
                push(change);
            }
            continue;
        }
        if (block.type === 'feature' && block.value instanceof RunTrackChange) {
            push(block.value);
        }
    }
    // Nested paragraphs inside other feature blocks (tables, SDT, …) when walkers exist.
    visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => {
        for (const change of runTrackChangesInParagraph(paragraph)) {
            push(change);
        }
    });
    for (const body of headerFooterBodies(document)) {
        visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph) => {
            for (const change of runTrackChangesInParagraph(paragraph)) {
                push(change);
            }
        });
    }
    return found;
}
/**
 * Header and footer bodies that already hold content, for every section.
 *
 * @param {WordDocument} document - The document.
 * @returns {ReadonlyArray<Body>} The result.
 * @private
 */
export function headerFooterBodies(document: WordDocument): ReadonlyArray<Body> {
    const bodies: Body[] = [];
    for (const section of document.sections) {
        const slots: Body[] = [
            section.headersFooters.oddHeader,
            section.headersFooters.firstPageHeader,
            section.headersFooters.evenHeader,
            section.headersFooters.oddFooter,
            section.headersFooters.firstPageFooter,
            section.headersFooters.evenFooter
        ];
        for (const slot of slots) {
            if (slot.listBlocks().length > 0 && bodies.indexOf(slot) < 0) {
                bodies.push(slot);
            }
        }
    }
    return bodies;
}
/**
 * WordDocument-order {@link RevisionRange} views for every modeled track change.
 *
 * @param {WordDocument} document - The document.
 * @returns {ReadonlyArray<RevisionRange>} The result.
 * @private
 */
export function revisionsInDocument(document: WordDocument): ReadonlyArray<RevisionRange> {
    return runTrackChangesInDocument(document).map((change: RunTrackChange) => new RevisionRange(change));
}
/**
 * Move range markers in a paragraph, in document order.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {ReadonlyArray<MoveRangeMarker>} The result.
 * @private
 */
export function moveRangeMarkersInParagraph(paragraph: Paragraph): ReadonlyArray<MoveRangeMarker> {
    return moveMarkersInInlines(paragraph.items.snapshot());
}
/**
 * Whether inline content is a modeled run track change from this module.
 *
 * @param {ParagraphItem} inline - The inline.
 * @returns {Object} The result.
 * @private
 */
export function isRunTrackChangeInline(
    inline: ParagraphItem
): inline is RunTrackChange {
    return inline instanceof RunTrackChange;
}
/**
 * Whether inline content is a modeled move range marker from this module.
 *
 * @param {ParagraphItem} inline - The inline.
 * @returns {Object} The result.
 * @private
 */
export function isMoveRangeMarkerInline(
    inline: ParagraphItem
): inline is MoveRangeMarker {
    return inline instanceof MoveRangeStart || inline instanceof MoveRangeEnd;
}
// Always-on on the main `@syncfusion/ej2-docx` entry: track-change inline/block handlers and
// move-range markers re-arm after test handler resets via WordDocument.create /
// fromPackage.
registerAlwaysOnBodyFeatureBootstrap(() => {
    registerRevisionsFeature();
});
registerRevisionsFeature();
