import { WordDocument, registerAfterLoadHandler } from '../document/document';
import { Paragraph, BlockContent } from '../document/paragraph';
import {
    FeatureRunParagraphItem,
    OpaqueParagraphItem,
    OpaqueRunItem,
    ParagraphItem,
    TextRange
} from '../document/text-range';
import { isSameItems, mapHeldInlineItems } from '../document/inline-content';
import { DrawingShape } from '../drawing/drawing-shape';
import { BlockContentControl, InlineContentControl } from '../content-controls/index';
import { elementChildren, isWml, wmlElement, wValAttribute } from '../document/wml';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement, WML_TRANSITIONAL_NAMESPACE } from '../../core/xml/index';
import { CharacterFormat, CharacterFormatSnapshot, parseCharacterFormat } from '../document/character-format';
import { ParagraphFormat, parseParagraphFormat } from '../document/paragraph-format';
import { Body } from '../document/body';
import { Math as DocMath } from '../math/math';
import { Table, TableCell, TableRow } from '../tables/index';
import { DocxStyle } from '../styles/style';
import { Field, FieldMark } from '../fields/paragraph-field';
import { visitStyleDefinitions } from '../styles/index';
import { finalSection, paragraphSectionBreak, resolveSectionPropertiesChange } from '../sections/index';
import { PageSetup } from '../sections/page-setup';
import { DetachedObjectError } from '../../core/errors/docx-error';
import { collectItemBodies, itemBodiesOf, visitBlocksInDocumentOrder } from '../../core/registry/index';
import {
    MoveRangeEnd,
    MoveRangeStart,
    RevisionType,
    RunTrackChange,
    TrackChangeKind,
    revisionTypeForKind,
    runTrackChangesInDocument,
    runTrackChangesInParagraph,
    headerFooterBodies,
    rememberRevisionHost,
    revisionHostDocuments
} from './index';


/**
 * Represents a tracked change in a document, as reported by {@link RevisionCollection}.
 *
 * Instances are created by the document. Accepting keeps the change; rejecting
 * restores the state before the change. A resolved revision leaves the collection.
 *
 * ```typescript
 * let document = WordDocument.open(data);
 * let revision = document.revisions[0];
 * if (revision !== undefined && revision.RevisionType === RevisionType.Insertions) {
 *     revision.accept();
 * }
 * document.save('Output.docx');
 * ```
 *
 * @public
 */
export class Revision {
    private readonly source: RevisionSource;
    private resolved: boolean = false;
    private readonly childRevisionList: Revision[] = [];
    /**
     * @param {RevisionSource} source - The backing tracked change.
     * @private
     */
    constructor(source: RevisionSource) {
        this.source = source;
    }
    /**
     * Gets the name of the user who made the specified tracked change.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * let revision = document.revisions[0];
     * if (revision !== undefined) {
     *     let author = revision.author;
     * }
     * document.save('Output.docx');
     * ```
     *
     * @returns {string} The author name recorded on the tracked change.
     * @public
     */
    get author(): string {
        return this.source.author;
    }
    /**
     * Gets the date and time that the tracked change was made.
     *
     * The value is `undefined` when no date is recorded for the tracked change.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * let revision = document.revisions[0];
     * if (revision !== undefined) {
     *     let date = revision.date;
     * }
     * document.save('Output.docx');
     * ```
     *
     * @returns {Date | undefined} The date and time of the tracked change.
     * @public
     */
    get date(): Date | undefined {
        return parseRevisionDate(this.source.dateText);
    }
    /**
     * Gets the type of the tracked change.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * let revision = document.revisions[0];
     * if (revision !== undefined) {
     *     let revisionType = revision.RevisionType;
     * }
     * document.save('Output.docx');
     * ```
     *
     * @returns {RevisionType} The revision type, such as insertion, deletion, formatting or move.
     * @public
     */
    get RevisionType(): RevisionType {
        return this.source.type;
    }
    /**
     * Accepts the specified tracked change. The change is incorporated into the document.
     *
     * Accepting one side of a move that shares its move identifier with another
     * revision also accepts that revision.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * let revision = document.revisions[0];
     * if (revision !== undefined) {
     *     revision.accept();
     * }
     * document.save('Output.docx');
     * ```
     *
     * @returns {void} Nothing is returned.
     * @public
     */
    accept(): void {
        this.resolve(true);
    }
    /**
     * Rejects the specified tracked change. The content returns to its state before the change.
     *
     * Rejecting one side of a move that shares its move identifier with another
     * revision also rejects that revision.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * let revision = document.revisions[0];
     * if (revision !== undefined) {
     *     revision.reject();
     * }
     * document.save('Output.docx');
     * ```
     *
     * @returns {void} Nothing is returned.
     * @public
     */
    reject(): void {
        this.resolve(false);
    }
    /**
     * @returns {boolean} Whether this revision is still active.
     * @private
     */
    isActive(): boolean {
        return !this.resolved && this.source.isPresent();
    }
    /**
     * Gets the name of a move revision (the name of its move range). It is an empty string for every other revision type.
     *
     * @returns {string} The move range name, or an empty string.
     * @private
     */
    get name(): string {
        const identifier: string | undefined = this.source.moveIdentifier;
        return identifier === undefined ? '' : identifier;
    }
    /**
     * Gets the revisions that belong to this revision but are not listed separately in the document revisions: the changes
     * of other authors made inside a row, a field or a move that this revision covers.
     *
     * @returns {ReadonlyArray<Revision>} The child revisions; empty when there are none.
     * @private
     */
    get childRevisions(): ReadonlyArray<Revision> {
        return this.childRevisionList;
    }
    /**
     * Adds a child revision. A revision is added once and never to itself.
     *
     * @param {Revision} revision - The child revision.
     * @returns {void} Nothing is returned.
     * @private
     */
    addChildRevision(revision: Revision): void {
        if (revision !== this && this.childRevisionList.indexOf(revision) < 0) {
            this.childRevisionList.push(revision);
        }
    }
    /**
     * Removes a child revision.
     *
     * @param {Revision} revision - The child revision.
     * @returns {void} Nothing is returned.
     * @private
     */
    removeChildRevision(revision: Revision): void {
        const at: number = this.childRevisionList.indexOf(revision);
        if (at >= 0) {
            this.childRevisionList.splice(at, 1);
        }
    }
    /**
     * @returns {string | undefined} Move range name when this revision is a move side.
     * @private
     */
    moveIdentifier(): string | undefined {
        return this.source.moveIdentifier;
    }
    /**
     * @param {boolean} acceptChange - True to accept, false to reject.
     * @returns {void} Nothing is returned.
     * @private
     */
    private resolve(acceptChange: boolean): void {
        if (this.resolved || !this.source.isPresent()) {
            return;
        }
        const partner: Revision | undefined = pairedMoveRevision(this);
        this.resolved = true;
        this.source.apply(acceptChange);
        if (this.source.release !== undefined) {
            this.source.release(this);
        }
        if (partner !== undefined && partner.isActive()) {
            partner.resolved = true;
            partner.source.apply(acceptChange);
            if (partner.source.release !== undefined) {
                partner.source.release(partner);
            }
        }
    }
}

/**
 * Represents the collection of tracked changes in a document.
 *
 * The collection changes only when revisions are accepted or rejected.
 *
 * ```typescript
 * let document = WordDocument.open(data);
 * for (let revision of document.revisions) {
 *     let author = revision.author;
 * }
 * document.save('Output.docx');
 * ```
 *
 * @public
 */
export class RevisionCollection implements Iterable<Revision> {
    readonly [index: number]: Revision;
    private readonly document: WordDocument;
    private cachedLength: number = 0;
    /**
     * @param {WordDocument} document - The document.
     * @private
     */
    constructor(document: WordDocument) {
        this.document = document;
    }
    /**
     * Gets the number of revisions in the document.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * let count = document.revisions.count;
     * document.save('Output.docx');
     * ```
     *
     * @public
     */
    get count(): number {
        this.rebuildIndexProperties();
        return this.cachedLength;
    }
    /**
     * Gets the revision at the specified zero-based position.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * let revision = document.revisions[0];
     * if (revision !== undefined) {
     *     let author = revision.author;
     * }
     * document.save('Output.docx');
     * ```
     *
     * @param {number} index - The zero-based position of the revision.
     * @returns {Revision | undefined} The revision, or `undefined` when no revision exists at that position.
     * @public
     */
    itemAt(index: number): Revision | undefined {
        const items: ReadonlyArray<Revision> = activeRevisions(this.document);
        if (!Number.isInteger(index) || index < 0 || index >= items.length) {
            return undefined;
        }
        // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
        return items[index];
    }
    /**
     * Gets an iterator that visits every revision in the collection, in order.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * for (let revision of document.revisions) {
     *     let author = revision.author;
     * }
     * document.save('Output.docx');
     * ```
     *
     * @returns {Iterator<Revision>} An iterator over the revisions.
     * @public
     */
    [Symbol.iterator](): Iterator<Revision> {
        const items: Revision[] = activeRevisions(this.document).slice();
        let i: number = 0;
        return {
            next(): IteratorResult<Revision> {
                if (i >= items.length) {
                    return { done: true, value: undefined as unknown as Revision };
                }
                // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
                const value: Revision = items[i]!;
                i += 1;
                return { done: false, value };
            }
        };
    }
    /**
     * Accepts all the tracked changes in the document. The changes are incorporated into the
     * document and the collection is empty afterwards.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * document.revisions.acceptAll();
     * document.save('Output.docx');
     * ```
     *
     * @example
     * ```ts
     * let document = WordDocument.open(data);
     * document.revisions.acceptAll();
     * document.save('Output.docx');
     * ```
     *
     * @returns {void} Nothing is returned.
     * @public
     */
    acceptAll(): void {
        resolveAll(this.document, true);
    }
    /**
     * Rejects all the tracked changes in the document. The original content is restored
     * and the collection is empty afterwards.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * document.revisions.rejectAll();
     * document.save('Output.docx');
     * ```
     *
     * @example
     * ```ts
     * let document = WordDocument.open(data);
     * document.revisions.rejectAll();
     * document.save('Output.docx');
     * ```
     *
     * @returns {void} Nothing is returned.
     * @public
     */
    rejectAll(): void {
        resolveAll(this.document, false);
    }
    /**
     * Refresh numeric index properties from the current revision list.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    rebuildIndexProperties(): void {
        const items: ReadonlyArray<Revision> = activeRevisions(this.document);
        const nextLen: number = items.length;
        const prevLen: number = this.cachedLength;
        const limit: number = prevLen > nextLen ? prevLen : nextLen;
        for (let i: number = 0; i < limit; i += 1) {
            const key: string = String(i);
            if (i < nextLen) {
                Object.defineProperty(this, key, {
                    // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
                    value: items[i],
                    writable: false,
                    enumerable: true,
                    configurable: true
                });
            }
            else {
                // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
                delete (this as unknown as Record<string, unknown>)[key];
            }
        }
        this.cachedLength = nextLen;
    }
}

interface RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType;
    readonly moveIdentifier: string | undefined;
    isPresent(): boolean;
    apply(acceptChange: boolean): void;
    /** Stores the revision on the object that owns it (a format object or the table grid list). */
    bind?(revision: Revision): void;
    /** Removes the revision from the owner once it is resolved. */
    release?(revision: Revision): void;
}

function withRevision(list: Revision[], revision: Revision): Revision[] {
    return list.indexOf(revision) >= 0 ? list : list.concat([revision]);
}

function withoutRevision(list: Revision[], revision: Revision): Revision[] {
    return list.filter((member: Revision) => member !== revision);
}

function parseRevisionDate(raw: string | undefined): Date | undefined {
    if (raw === undefined || raw.length === 0) {
        return undefined;
    }
    const parsed: Date = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
        return undefined;
    }
    return parsed;
}

function childLocal(element: OpenXmlElement, localName: string): OpenXmlElement | undefined {
    for (const child of elementChildren(element)) {
        if (isWml(child, localName)) {
            return child;
        }
    }
    return undefined;
}

function changeAuthor(change: OpenXmlElement): string {
    const author: string | undefined = wAttr(change, 'author');
    return author === undefined ? '' : author;
}

function changeDate(change: OpenXmlElement): string | undefined {
    return wAttr(change, 'date');
}

function wAttr(element: OpenXmlElement, localName: string): string | undefined {
    for (const attribute of element.attributes) {
        if (attribute.localName === localName && (attribute.prefix === 'w' || attribute.namespaceUri === '' || attribute.prefix === '')) {
            return attribute.value;
        }
    }
    return undefined;
}

function hasParagraphStyle(properties: OpenXmlElement | undefined): boolean {
    if (properties === undefined) {
        return false;
    }
    return childLocal(properties, 'pStyle') !== undefined;
}

interface LocatedInline {
    readonly kind: 'inline';
    readonly paragraph: Paragraph;
    readonly index: number;
    /** Number of consecutive paragraph items the change covers (1 for a wrapper item). */
    readonly span?: number;
    /** Set when the paragraph is a top-level block of `body`, at `blockIndex`. */
    readonly body?: Body;
    readonly blockIndex?: number;
}

interface LocatedBlock {
    readonly kind: 'block';
    readonly body: Body;
    readonly index: number;
}

type LocatedTrackChange = LocatedInline | LocatedBlock;

class ContentRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType;
    readonly moveIdentifier: string | undefined;
    private readonly change: RunTrackChange;
    private readonly group: ReadonlyArray<RunTrackChange>;
    constructor(group: ReadonlyArray<RunTrackChange>, moveIdentifier: string | undefined) {
        const first: RunTrackChange = group[0]!;
        this.change = first;
        this.group = group;
        this.author = first.author;
        this.dateText = first.date;
        this.type = revisionTypeForKind(first.kind);
        this.moveIdentifier = moveIdentifier;
    }
    isPresent(): boolean {
        return this.group.some((member: RunTrackChange) => locateRunTrackChange(member) !== undefined);
    }
    bind(): void {
        for (const shape of this.shapes()) {
            for (const member of this.group) {
                shape.addContentRevision(member);
            }
        }
    }
    release(): void {
        for (const shape of this.shapes()) {
            for (const member of this.group) {
                shape.removeContentRevision(member);
            }
        }
    }
    // The typed elements (shape, group, chart, picture) of the runs the change wraps: the revision belongs to them.
    private shapes(): Array<DrawingShape | ParagraphItem> {
        const found: Array<DrawingShape | ParagraphItem> = [];
        for (const member of this.group) {
            for (const item of member.members()) {
                if (item instanceof FeatureRunParagraphItem
                    && (item.value instanceof DrawingShape || item.value instanceof ParagraphItem)) {
                    found.push(item.value);
                }
            }
        }
        return found;
    }
    apply(acceptChange: boolean): void {
        for (const member of this.group) {
            const located: LocatedTrackChange | undefined = locateRunTrackChange(member);
            if (located === undefined) {
                continue;
            }
            const keep: boolean = keepContent(member.kind, acceptChange);
            if (located.kind === 'inline') {
                const markerId: number | undefined = member.moveRangeId !== undefined
                    ? member.moveRangeId
                    : enclosingMoveStartId(located.paragraph, located.index, member.kind);
                applyInlineResolution(located.paragraph, located.index, member, keep);
                if (markerId !== undefined) {
                    removeMoveMarkers(located, member.kind, markerId, keep);
                }
                resolveParagraphMark(located.paragraph, acceptChange, located.body);
                continue;
            }
            applyBlockResolution(located.body, located.index, member, keep);
        }
    }
}

/**
 * Id of the move range that encloses the item at `index`, or undefined when none does.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @param {number} index - The index.
 * @param {TrackChangeKind} kind - The kind.
 * @returns {number | undefined} The result.
 */
function enclosingMoveStartId(paragraph: Paragraph, index: number, kind: TrackChangeKind): number | undefined {
    if (kind !== 'moveFrom' && kind !== 'moveTo') {
        return undefined;
    }
    const items: ParagraphItem[] = paragraph.items.snapshot();
    const closed: Set<number> = new Set<number>();
    for (let i: number = index - 1; i >= 0; i -= 1) {
        // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
        const item: ParagraphItem = items[i]!;
        const value: unknown = item;
        if (value instanceof MoveRangeEnd && value.moveKind === kind) {
            closed.add(value.markerId);
        }
        else if (value instanceof MoveRangeStart && value.moveKind === kind && !closed.has(value.markerId)) {
            return value.markerId;
        }
    }
    return undefined;
}

function isMoveMarkerBlock(block: BlockContent, kind: string, markerId: number): boolean {
    return block.type === 'opaque'
        && (isWml(block.xml, kind + 'RangeStart') || isWml(block.xml, kind + 'RangeEnd'))
        && wAttr(block.xml, 'id') === String(markerId);
}

/**
 * Removes every marker of one move range: inline markers in the body's paragraphs and
 * markers that sit between paragraphs. When the range end follows the resolved paragraph
 * and the paragraph lost its content, the paragraph mark belongs to the move and the
 * paragraph is removed as well.
 *
 * @param {LocatedInline} located - The located.
 * @param {TrackChangeKind} kind - The kind.
 * @param {number} markerId - The markerId.
 * @param {boolean} contentKept - The contentKept.
 * @returns {void} Nothing is returned.
 */
function removeMoveMarkers(located: LocatedInline, kind: TrackChangeKind, markerId: number, contentKept: boolean): void {
    if (kind !== 'moveFrom' && kind !== 'moveTo') {
        return;
    }
    const body: Body | undefined = located.body;
    const paragraphs: Paragraph[] = [located.paragraph];
    let endFollowsParagraph: boolean = false;
    if (body !== undefined && located.blockIndex !== undefined) {
        const blocks: ReadonlyArray<BlockContent> = body.listBlocks();
        const next: BlockContent | undefined = blocks[located.blockIndex + 1];
        endFollowsParagraph = next !== undefined && isMoveMarkerBlock(next, kind, markerId);
        for (let i: number = blocks.length - 1; i >= 0; i -= 1) {
            // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
            const block: BlockContent = blocks[i]!;
            if (isMoveMarkerBlock(block, kind, markerId)) {
                body.removeRawBlockAt(i);
            }
            else if (block.type === 'paragraph' && block.paragraph !== located.paragraph) {
                paragraphs.push(block.paragraph);
            }
        }
    }
    for (const paragraph of paragraphs) {
        const items: ParagraphItem[] = paragraph.items.snapshot();
        for (let i: number = items.length - 1; i >= 0; i -= 1) {
            // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
            const item: ParagraphItem = items[i]!;
            const value: unknown = item;
            if ((value instanceof MoveRangeStart || value instanceof MoveRangeEnd)
                && value.moveKind === kind
                && value.markerId === markerId) {
                paragraph.items.removeAt(i);
            }
        }
    }
    if (endFollowsParagraph && !contentKept && body !== undefined && located.blockIndex !== undefined
        && located.paragraph.items.snapshot().length === 0) {
        body.removeRawBlockAt(located.blockIndex);
    }
}

const PARAGRAPH_MARK_REVISIONS: ReadonlyArray<string> = ['ins', 'del', 'moveFrom', 'moveTo'];

function isParagraphMarkRevision(element: OpenXmlElement): boolean {
    return PARAGRAPH_MARK_REVISIONS.some((name: string) => isWml(element, name));
}

/**
 * Resolves the tracked paragraph mark (`w:ins`, `w:del`, `w:moveFrom`, `w:moveTo` inside the
 * paragraph-mark run properties). The record is always removed. When the mark itself goes away
 * (an inserted mark that is rejected, a deleted mark that is accepted), the paragraph content
 * continues in the following paragraph and this paragraph is removed. The paragraph is only
 * merged when `body` holds it directly and it contains plain runs; otherwise it is kept.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @param {boolean} acceptChange - The acceptChange.
 * @param {Body | undefined} body - The body.
 * @param {string} only - The only.
 * @returns {void} Nothing is returned.
 */
function resolveParagraphMark(paragraph: Paragraph, acceptChange: boolean, body: Body | undefined, only?: string): void {
    const format: CharacterFormat = paragraph.breakCharacterFormat;
    const snap: CharacterFormatSnapshot = format.snapshot();
    const selected: (element: OpenXmlElement) => boolean = (element: OpenXmlElement): boolean =>
        isParagraphMarkRevision(element) && (only === undefined || isWml(element, only));
    const marks: OpenXmlElement[] = snap.rPrExtra.filter(selected);
    if (marks.length === 0) {
        return;
    }
    snap.rPrExtra = snap.rPrExtra.filter((child: OpenXmlElement) => !selected(child));
    format.hydrate(snap);
    const markRemoved: boolean = marks.some((mark: OpenXmlElement) =>
        (isWml(mark, 'ins') || isWml(mark, 'moveTo')) ? !acceptChange : acceptChange);
    if (!markRemoved || body === undefined) {
        return;
    }
    const blocks: ReadonlyArray<BlockContent> = body.listBlocks();
    let at: number = -1;
    for (let i: number = 0; i < blocks.length; i += 1) {
        // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
        const block: BlockContent = blocks[i]!;
        if (block.type === 'paragraph' && block.paragraph === paragraph) {
            at = i;
            break;
        }
    }
    const next: BlockContent | undefined = at < 0 ? undefined : blocks[at + 1];
    if (next === undefined && at > 0 && paragraph.items.count === 0 && blocks[at - 1]!.type === 'paragraph') {
        // Nothing follows to join: a paragraph that lost its content and its mark at the end of a body goes, as in Word.
        body.items.remove(paragraph);
        return;
    }
    if (next === undefined || next.type !== 'paragraph') {
        return;
    }
    const items: ParagraphItem[] = paragraph.items.snapshot();
    // Text and field marks move to the following paragraph; a paragraph holding anything else stays.
    if (!items.every((item: ParagraphItem) => item instanceof TextRange || item instanceof FieldMark)) {
        return;
    }
    for (const item of items) {
        paragraph.items.removeAt(0);
        next.paragraph.items.insert(items.indexOf(item), item);
    }
    body.removeRawBlockAt(at);
}

/**
 * Resolves every tracked paragraph mark that is still left in the document.
 *
 * @param {WordDocument} document - The document.
 * @param {boolean} acceptChange - The acceptChange.
 * @returns {void} Nothing is returned.
 */
function resolveRemainingParagraphMarks(document: WordDocument, acceptChange: boolean): void {
    for (const body of bodiesInDocument(document)) {
        const blocks: ReadonlyArray<BlockContent> = body.listBlocks();
        for (let i: number = blocks.length - 1; i >= 0; i -= 1) {
            // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
            const block: BlockContent | undefined = body.listBlocks()[i];
            if (block !== undefined && block.type === 'paragraph') {
                resolveParagraphMark(block.paragraph, acceptChange, body);
            }
        }
        visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph) => {
            resolveParagraphMark(paragraph, acceptChange, undefined);
        }, false);
    }
}

function keepContent(kind: TrackChangeKind, acceptChange: boolean): boolean {
    if (kind === 'ins' || kind === 'moveTo') {
        return acceptChange;
    }
    return !acceptChange;
}

function locateRunTrackChange(change: RunTrackChange): LocatedTrackChange | undefined {
    const documents: ReadonlyArray<WordDocument> = revisionHostDocuments();
    for (const document of documents) {
        const located: LocatedTrackChange | undefined = locateInDocument(document, change);
        if (located !== undefined) {
            return located;
        }
    }
    return undefined;
}

function locateInDocument(document: WordDocument, change: RunTrackChange): LocatedTrackChange | undefined {
    for (const body of bodiesInDocument(document)) {
        const located: LocatedTrackChange | undefined = locateInBody(body, change);
        if (located !== undefined) {
            return located;
        }
    }
    return undefined;
}

/**
 * Every body of the document: the sections, the headers and footers, and the bodies their items own (text boxes, notes).
 *
 * @param {WordDocument} document - The document.
 * @returns {Body[]} The bodies.
 * @private
 */
export function bodiesInDocument(document: WordDocument): Body[] {
    const bodies: Body[] = [];
    for (const section of document.sections) {
        bodies.push(section.body);
    }
    for (const body of headerFooterBodies(document)) {
        bodies.push(body);
    }
    for (const owned of collectItemBodies(bodies)) {
        bodies.push(owned);
    }
    return bodies;
}

function findInParagraph(paragraph: Paragraph, change: RunTrackChange): LocatedInline | undefined {
    const items: ParagraphItem[] = paragraph.items.snapshot();
    let first: number = -1;
    let last: number = -1;
    for (let j: number = 0; j < items.length; j += 1) {
        // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
        const item: ParagraphItem = items[j]!;
        if (item === change) {
            return { kind: 'inline', paragraph, index: j };
        }
        if (item instanceof InlineContentControl &&
            inlineItemHolder(item.paragraphItems, (inner: ParagraphItem): boolean => holdsChange(inner, change)) !== undefined) {
            return { kind: 'inline', paragraph, index: j };
        }
        if (change.isExpanded && item.listRevisionsInternal().indexOf(change) >= 0) {
            first = first < 0 ? j : first;
            last = j;
        }
    }
    return first < 0 ? undefined : { kind: 'inline', paragraph, index: first, span: last - first + 1 };
}

function locateInBody(body: Body, change: RunTrackChange): LocatedTrackChange | undefined {
    const blocks: ReadonlyArray<BlockContent> = body.listBlocks();
    for (let i: number = 0; i < blocks.length; i += 1) {
        // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
        const block: BlockContent = blocks[i]!;
        if (block.type === 'feature' && block.value === change) {
            return { kind: 'block', body, index: i };
        }
        if (block.type === 'paragraph') {
            const found: LocatedInline | undefined = findInParagraph(block.paragraph, change);
            if (found !== undefined) {
                return { kind: 'inline', paragraph: found.paragraph, index: found.index, span: found.span, body, blockIndex: i };
            }
        }
    }
    // Paragraphs nested in tables and content controls.
    let nested: LocatedInline | undefined;
    visitBlocksInDocumentOrder(blocks, (paragraph: Paragraph) => {
        if (nested === undefined) {
            nested = findInParagraph(paragraph, change);
        }
    }, false);
    return nested;
}

/**
 * Whether an item is a track change or carries it.
 *
 * @param {ParagraphItem} item - The item.
 * @param {RunTrackChange} change - The change.
 * @returns {boolean} The result.
 * @private
 */
function holdsChange(item: ParagraphItem, change: RunTrackChange): boolean {
    return item === change || (change.isExpanded && item.listRevisionsInternal().indexOf(change) >= 0);
}

function applyInlineResolution(paragraph: Paragraph, index: number, change: RunTrackChange, keep: boolean): void {
    // The change may sit inside an inline content control of the paragraph.
    const holder: ReturnType<typeof inlineItemHolder> =
        inlineItemHolder(paragraph.items, (item: ParagraphItem): boolean => holdsChange(item, change));
    const collection: Paragraph['items'] = holder === undefined ? paragraph.items : holder.items as Paragraph['items'];
    const items: ParagraphItem[] = collection.snapshot();
    if (change.isExpanded) {
        // The change is stored on the items it covers: drop it from them, and drop the content when it goes away.
        for (const member of items) {
            if (member.listRevisionsInternal().indexOf(change) < 0) {
                continue;
            }
            member.removeContentRevision(change);
            // Removing an object takes its field parts with it, so a later member may already be gone.
            if (!keep && !change.isMarker(member) && collection.indexOf(member) >= 0) {
                collection.remove(member);
            }
        }
        return;
    }
    const position: number = collection === paragraph.items ? index : collection.indexOf(change);
    // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
    const stored: ParagraphItem | undefined = items[position];
    if (stored !== change) {
        return;
    }
    // Removing the wrapper detaches it and releases its runs, so read them first.
    const runs: ReadonlyArray<ParagraphItem> = change.contentItems(!keep);
    collection.removeAt(position);
    let at: number = position;
    for (const run of runs) {
        collection.insert(at, run);
        at += 1;
    }
}

function applyBlockResolution(body: Body, index: number, change: RunTrackChange, keep: boolean): void {
    const runs: ReadonlyArray<ParagraphItem> = change.contentItems();
    body.removeRawBlockAt(index);
    change.releaseContent();
    if (!keep) {
        return;
    }
    const paragraph: Paragraph = new Paragraph(undefined);
    let at: number = 0;
    for (const run of runs) {
        paragraph.items.insert(at, run);
        at += 1;
    }
    body.insertRawBlockAt(index, { type: 'paragraph', paragraph });
}

class FormattingRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType;
    readonly moveIdentifier: undefined = undefined;
    private readonly host: TextRange | Paragraph;
    private readonly changeLocal: 'rPrChange' | 'pPrChange';
    private readonly document: WordDocument | undefined;
    constructor(
        host: TextRange | Paragraph,
        change: OpenXmlElement,
        changeLocal: 'rPrChange' | 'pPrChange',
        type: RevisionType,
        document?: WordDocument
    ) {
        this.document = document;
        this.host = host;
        this.author = changeAuthor(change);
        this.dateText = changeDate(change);
        this.changeLocal = changeLocal;
        this.type = type;
    }
    isPresent(): boolean {
        return !isDetachedParagraph(this.host) && currentChange(this.host, this.changeLocal) !== undefined;
    }
    bind(revision: Revision): void {
        if (this.host instanceof Paragraph) {
            const format: ParagraphFormat = this.host.paragraphFormat;
            format.replaceRevisionsInternal(withRevision(format.listRevisionsInternal(), revision));
        }
        else if (!(this.host instanceof Field)) {
            const format: CharacterFormat = this.host.characterFormat;
            format.replaceRevisionsInternal(withRevision(format.listRevisionsInternal(), revision));
        }
    }
    release(revision: Revision): void {
        if (this.host instanceof Paragraph) {
            const format: ParagraphFormat = this.host.paragraphFormat;
            format.replaceRevisionsInternal(withoutRevision(format.listRevisionsInternal(), revision));
        }
        else if (!(this.host instanceof Field)) {
            const format: CharacterFormat = this.host.characterFormat;
            format.replaceRevisionsInternal(withoutRevision(format.listRevisionsInternal(), revision));
        }
    }
    apply(acceptChange: boolean): void {
        // A paragraph that an earlier resolution removed from the document has nothing left to resolve.
        if (isDetachedParagraph(this.host)) {
            return;
        }
        const change: OpenXmlElement | undefined = currentChange(this.host, this.changeLocal);
        if (change === undefined) {
            return;
        }
        // The style the paragraph uses before the change is resolved; its definition may carry
        // its own change records, which belong to the same style revision.
        const usedStyleId: string | undefined = this.host instanceof Paragraph && this.changeLocal === 'pPrChange'
            ? styleAssignmentChange(this.host, change)
            : undefined;
        if (!acceptChange) {
            restorePreviousFormatting(this.host, change, this.changeLocal);
        }
        clearPropertyChange(this.host, this.changeLocal);
        if (usedStyleId !== undefined && this.document !== undefined) {
            resolveStyleRecords(this.document, usedStyleId, acceptChange);
        }
    }
}

function isDetachedParagraph(host: TextRange | Paragraph): boolean {
    if (!(host instanceof Paragraph)) {
        return false;
    }
    try {
        host.assertMutable();
        return false;
    }
    catch (error) {
        if (error instanceof DetachedObjectError) {
            return true;
        }
        throw error;
    }
}

/** Tracked change of section properties (`w:sectPrChange` inside a `w:sectPr`). */
class SectionPropertiesRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType = RevisionType.Formatting;
    readonly moveIdentifier: undefined = undefined;
    private readonly setup: PageSetup;
    constructor(setup: PageSetup, change: OpenXmlElement) {
        this.setup = setup;
        this.author = changeAuthor(change);
        this.dateText = changeDate(change);
    }
    isPresent(): boolean {
        return this.setup.sectionPropertyChange() !== undefined;
    }
    apply(acceptChange: boolean): void {
        resolveSectionPropertiesChange(this.setup, acceptChange);
    }
}

function collectSectionRevisions(document: WordDocument, push: (source: RevisionSource) => void): void {
    const seen: Set<PageSetup> = new Set<PageSetup>();
    const add: (setup: PageSetup | undefined) => void = (setup: PageSetup | undefined): void => {
        if (setup === undefined || seen.has(setup)) {
            return;
        }
        seen.add(setup);
        const change: OpenXmlElement | undefined = setup.sectionPropertyChange();
        if (change !== undefined) {
            push(new SectionPropertiesRevisionSource(setup, change));
        }
    };
    for (const body of bodiesInDocument(document)) {
        visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph) => {
            if (paragraph.sectionBreakSectPr() !== undefined || paragraph.sectionBreakPropertiesModel() !== undefined) {
                add(paragraphSectionBreak(paragraph));
            }
        }, false);
    }
    add(finalSection(document));
}

/**
 * Id of the style the paragraph currently uses when this paragraph change replaced its style, otherwise undefined.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @param {OpenXmlElement} change - The change.
 * @returns {string | undefined} The result.
 */
function styleAssignmentChange(paragraph: Paragraph, change: OpenXmlElement): string | undefined {
    const current: string | undefined = paragraph.styleId;
    if (current === undefined || current.length === 0) {
        return undefined;
    }
    const previous: OpenXmlElement | undefined = childLocal(change, 'pPr');
    const previousStyle: OpenXmlElement | undefined = previous === undefined ? undefined : childLocal(previous, 'pStyle');
    const previousId: string | undefined = previousStyle === undefined ? undefined : wValAttribute(previousStyle);
    return previousId === current ? undefined : current;
}

function collectStyleRecords(root: OpenXmlElement, into: OpenXmlElement[]): void {
    for (const child of elementChildren(root)) {
        if (isWml(child, 'rPrChange') || isWml(child, 'pPrChange')) {
            into.push(child);
            continue;
        }
        collectStyleRecords(child, into);
    }
}

/**
 * Accepts or rejects every change record in the definition of one style; other styles are not touched.
 *
 * @param {WordDocument} document - The document.
 * @param {string} styleId - The styleId.
 * @param {boolean} acceptChange - The acceptChange.
 * @returns {void} Nothing is returned.
 */
function resolveStyleRecords(document: WordDocument, styleId: string, acceptChange: boolean): void {
    const found: Array<{ style: DocxStyle; change: OpenXmlElement }> = [];
    visitStyleDefinitions(document, (style: DocxStyle) => {
        if (style.styleId !== styleId) {
            return;
        }
        const records: OpenXmlElement[] = [];
        for (const root of style.listOpaqueChildren()) {
            if (isWml(root, 'rPrChange') || isWml(root, 'pPrChange')) {
                records.push(root);
            }
            else {
                collectStyleRecords(root, records);
            }
        }
        for (const change of records) {
            found.push({ style, change });
        }
    });
    for (const item of found) {
        new StyleDefinitionRevisionSource(document, item.style, item.change).apply(acceptChange);
    }
}

/** Character-formatting change recorded on a paragraph mark (`w:pPr/w:rPr/w:rPrChange`). */
class MarkFormattingRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType = RevisionType.Formatting;
    readonly moveIdentifier: undefined = undefined;
    private readonly paragraph: Paragraph;
    constructor(paragraph: Paragraph, change: OpenXmlElement) {
        this.paragraph = paragraph;
        this.author = changeAuthor(change);
        this.dateText = changeDate(change);
    }
    isPresent(): boolean {
        return !isDetachedParagraph(this.paragraph) && markPropertyChange(this.paragraph) !== undefined;
    }
    bind(revision: Revision): void {
        const format: CharacterFormat = this.paragraph.breakCharacterFormat;
        format.replaceRevisionsInternal(withRevision(format.listRevisionsInternal(), revision));
    }
    release(revision: Revision): void {
        const format: CharacterFormat = this.paragraph.breakCharacterFormat;
        format.replaceRevisionsInternal(withoutRevision(format.listRevisionsInternal(), revision));
    }
    apply(acceptChange: boolean): void {
        if (isDetachedParagraph(this.paragraph)) {
            return;
        }
        const change: OpenXmlElement | undefined = markPropertyChange(this.paragraph);
        if (change === undefined) {
            return;
        }
        const format: CharacterFormat = this.paragraph.breakCharacterFormat;
        const snap: CharacterFormatSnapshot = format.snapshot();
        if (acceptChange) {
            snap.rPrExtra = snap.rPrExtra.filter((child: OpenXmlElement) => !isWml(child, 'rPrChange'));
            format.hydrate(snap);
            return;
        }
        const previous: OpenXmlElement | undefined = childLocal(change, 'rPr');
        format.hydrate(parseCharacterFormat(previous === undefined ? emptyRunProperties() : previous));
    }
}

/**
 * Tracked paragraph mark (`w:pPr/w:rPr/w:ins`, `w:del`, `w:moveFrom`, `w:moveTo`). The revision is
 * stored on the paragraph's `breakCharacterFormat`.
 */
class ParagraphMarkRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType;
    readonly moveIdentifier: undefined = undefined;
    readonly key: OpenXmlElement;
    private readonly paragraph: Paragraph;
    private readonly document: WordDocument;
    private readonly kind: string;
    constructor(document: WordDocument, paragraph: Paragraph, mark: OpenXmlElement) {
        this.document = document;
        this.paragraph = paragraph;
        this.key = mark;
        this.kind = mark.localName;
        this.author = changeAuthor(mark);
        this.dateText = changeDate(mark);
        this.type = revisionTypeForKind(mark.localName as TrackChangeKind);
    }
    isPresent(): boolean {
        return !isDetachedParagraph(this.paragraph)
            && paragraphMarkRevisions(this.paragraph).indexOf(this.key) >= 0;
    }
    bind(revision: Revision): void {
        const format: CharacterFormat = this.paragraph.breakCharacterFormat;
        format.replaceRevisionsInternal(withRevision(format.listRevisionsInternal(), revision));
    }
    release(revision: Revision): void {
        const format: CharacterFormat = this.paragraph.breakCharacterFormat;
        format.replaceRevisionsInternal(withoutRevision(format.listRevisionsInternal(), revision));
    }
    apply(acceptChange: boolean): void {
        if (isDetachedParagraph(this.paragraph)) {
            return;
        }
        let owner: Body | undefined;
        for (const body of bodiesInDocument(this.document)) {
            if (body.listBlocks().some((block: BlockContent) => block.type === 'paragraph' && block.paragraph === this.paragraph)) {
                owner = body;
                break;
            }
        }
        resolveParagraphMark(this.paragraph, acceptChange, owner, this.kind);
    }
}

type ContentControlEndMarkOwner = BlockContentControl | InlineContentControl;

/**
 * Tracked end mark of a content control (`w:sdtEndPr/w:rPr/w:ins|w:del|w:moveFrom|w:moveTo`). The
 * revision is stored on the control's `breakCharacterFormat`.
 */
class ContentControlEndMarkRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType;
    readonly moveIdentifier: undefined = undefined;
    readonly key: OpenXmlElement;
    private readonly owner: ContentControlEndMarkOwner;
    constructor(owner: ContentControlEndMarkOwner, mark: OpenXmlElement) {
        this.owner = owner;
        this.key = mark;
        this.author = changeAuthor(mark);
        this.dateText = changeDate(mark);
        this.type = revisionTypeForKind(mark.localName as TrackChangeKind);
    }
    isPresent(): boolean {
        return endMarkRevisions(this.owner).indexOf(this.key) >= 0;
    }
    bind(revision: Revision): void {
        const format: CharacterFormat = this.owner.breakCharacterFormat;
        format.replaceRevisionsInternal(withRevision(format.listRevisionsInternal(), revision));
    }
    release(revision: Revision): void {
        const format: CharacterFormat = this.owner.breakCharacterFormat;
        format.replaceRevisionsInternal(withoutRevision(format.listRevisionsInternal(), revision));
    }
    apply(): void {
        const format: CharacterFormat = this.owner.breakCharacterFormat;
        const snap: CharacterFormatSnapshot = format.snapshot();
        snap.rPrExtra = snap.rPrExtra.filter((child: OpenXmlElement) => child !== this.key);
        format.hydrate(snap);
        this.owner.notifyCharacterFormatMutation();
    }
}

function endMarkRevisions(owner: ContentControlEndMarkOwner): OpenXmlElement[] {
    return owner.breakCharacterFormat.snapshot().rPrExtra.filter(isParagraphMarkRevision);
}

/** Where a custom XML range marker sits compared with the block content control it crosses. */
type RangeBoundary = 'BeforeContentControl' | 'InsideContentControl' | 'AfterContentControl';

/**
 * A `customXmlInsRange*`, `customXmlDelRange*` or `customXmlMove*Range*` start/end pair that crosses the boundary of a
 * block content control. The markers stay where they are in the body (they are written again from there); the
 * revision records the range for the control it affects.
 */
class CustomXmlRangeRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly dateUtcText: string | undefined;
    readonly type: RevisionType;
    readonly moveIdentifier: undefined = undefined;
    readonly rangeId: number;
    readonly startBoundary: RangeBoundary;
    readonly endBoundary: RangeBoundary;
    readonly key: OpenXmlElement;
    private readonly document: WordDocument;
    private readonly control: BlockContentControl;
    private readonly end: OpenXmlElement;
    constructor(
        document: WordDocument, control: BlockContentControl, start: OpenXmlElement, end: OpenXmlElement,
        startBoundary: RangeBoundary, endBoundary: RangeBoundary
    ) {
        this.document = document;
        this.control = control;
        this.key = start;
        this.end = end;
        this.startBoundary = startBoundary;
        this.endBoundary = endBoundary;
        this.rangeId = Number(wAttr(start, 'id'));
        this.author = changeAuthor(start);
        this.dateText = changeDate(start);
        const utc: OpenXmlAttribute | undefined = start.attributes.filter((a: OpenXmlAttribute) => a.localName === 'dateUtc')[0];
        this.dateUtcText = utc === undefined ? undefined : utc.value;
        const name: string = start.localName;
        this.type = name.indexOf('Ins') >= 0
            ? RevisionType.Insertions
            : name.indexOf('Del') >= 0 ? RevisionType.Deletions : name.indexOf('MoveFrom') >= 0 ? RevisionType.MoveFrom : RevisionType.MoveTo;
    }
    isPresent(): boolean {
        return customXmlMarkerContainer(this.document, this.key) !== undefined;
    }
    bind(revision: Revision): void {
        this.control.addContentRevision(revision);
    }
    release(revision: Revision): void {
        this.control.removeContentRevision(revision);
    }
    apply(acceptChange: boolean): void {
        // Content that was inserted (or moved here) goes away when rejected; content that was deleted (or moved
        // away) goes away when accepted. Otherwise only the range markers are resolved.
        const contentGoesAway: boolean = this.type === RevisionType.Insertions || this.type === RevisionType.MoveTo
            ? !acceptChange
            : acceptChange;
        for (const marker of [this.key, this.end]) {
            const located: { body: Body; index: number } | undefined = customXmlMarkerContainer(this.document, marker);
            if (located !== undefined) {
                located.body.removeRawBlockAt(located.index);
            }
        }
        if (!contentGoesAway) {
            return;
        }
        const control: { body: Body; index: number } | undefined = findBlockControl(this.document, this.control);
        if (control !== undefined) {
            // The range markers of the other ranges that surround the control go with it.
            const blocks: ReadonlyArray<BlockContent> = control.body.listBlocks();
            const after: number = control.index + 1;
            // eslint-disable-next-line security/detect-object-injection -- index bounded by the block list; not a user-controlled property name
            if (customXmlRangeMarker(blocks[after], 'End') !== undefined) {
                control.body.removeRawBlockAt(after);
            }
            control.body.removeRawBlockAt(control.index);
            if (customXmlRangeMarker(blocks[control.index - 1], 'Start') !== undefined) {
                control.body.removeRawBlockAt(control.index - 1);
            }
        }
    }
}

function inlineRangeMarker(item: ParagraphItem | undefined, side: 'Start' | 'End'): OpenXmlElement | undefined {
    return item instanceof OpaqueParagraphItem ? customXmlRangeMarker({ type: 'opaque', xml: item.xml } as BlockContent, side) : undefined;
}

// The collection of paragraph items (the paragraph's or an inline control's) that holds the item, with its index.
function inlineItemHolder(
    items: { snapshot(): ParagraphItem[]; remove(item: ParagraphItem): void }, match: (item: ParagraphItem) => boolean
): { items: { snapshot(): ParagraphItem[]; remove(item: ParagraphItem): void }; item: ParagraphItem } | undefined {
    for (const item of items.snapshot()) {
        if (match(item)) {
            return { items, item };
        }
        if (item instanceof InlineContentControl) {
            const inner: ReturnType<typeof inlineItemHolder> = inlineItemHolder(item.paragraphItems, match);
            if (inner !== undefined) {
                return inner;
            }
        }
    }
    return undefined;
}

/**
 * A `customXml*Range*` start/end pair that crosses the boundary of an inline content control. Like the block form the
 * markers stay where they are (as opaque paragraph items) and the revision is stored on the control.
 */
class InlineCustomXmlRangeRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly dateUtcText: string | undefined;
    readonly type: RevisionType;
    readonly moveIdentifier: undefined = undefined;
    readonly rangeId: number;
    readonly startBoundary: RangeBoundary;
    readonly endBoundary: RangeBoundary;
    readonly key: OpenXmlElement;
    private readonly document: WordDocument;
    private readonly control: InlineContentControl;
    private readonly end: OpenXmlElement;
    constructor(
        document: WordDocument, control: InlineContentControl, start: OpenXmlElement, end: OpenXmlElement,
        startBoundary: RangeBoundary, endBoundary: RangeBoundary
    ) {
        this.document = document;
        this.control = control;
        this.key = start;
        this.end = end;
        this.startBoundary = startBoundary;
        this.endBoundary = endBoundary;
        this.rangeId = Number(wAttr(start, 'id'));
        this.author = changeAuthor(start);
        this.dateText = changeDate(start);
        const utc: OpenXmlAttribute | undefined = start.attributes.filter((a: OpenXmlAttribute) => a.localName === 'dateUtc')[0];
        this.dateUtcText = utc === undefined ? undefined : utc.value;
        const name: string = start.localName;
        this.type = name.indexOf('Ins') >= 0
            ? RevisionType.Insertions
            : name.indexOf('Del') >= 0 ? RevisionType.Deletions : name.indexOf('MoveFrom') >= 0 ? RevisionType.MoveFrom : RevisionType.MoveTo;
    }
    isPresent(): boolean {
        return this.holder(this.key) !== undefined;
    }
    bind(revision: Revision): void {
        this.control.addContentRevision(revision);
    }
    release(revision: Revision): void {
        this.control.removeContentRevision(revision);
    }
    apply(acceptChange: boolean): void {
        const contentGoesAway: boolean = this.type === RevisionType.Insertions || this.type === RevisionType.MoveTo
            ? !acceptChange
            : acceptChange;
        for (const marker of [this.key, this.end]) {
            const found: ReturnType<typeof inlineItemHolder> = this.holder(marker);
            if (found !== undefined) {
                found.items.remove(found.item);
            }
        }
        if (contentGoesAway) {
            const found: ReturnType<typeof inlineItemHolder> = this.holderOf(this.control);
            if (found !== undefined) {
                found.items.remove(found.item);
            }
        }
    }
    private holder(marker: OpenXmlElement): ReturnType<typeof inlineItemHolder> {
        return this.holderOf(undefined, marker);
    }
    private holderOf(control?: InlineContentControl, marker?: OpenXmlElement): ReturnType<typeof inlineItemHolder> {
        let found: ReturnType<typeof inlineItemHolder>;
        for (const root of bodiesInDocument(this.document)) {
            visitBlocksInDocumentOrder(root.listBlocks(), (paragraph: Paragraph) => {
                if (found === undefined) {
                    found = inlineItemHolder(paragraph.items, (item: ParagraphItem): boolean =>
                        control !== undefined ? item === control : item instanceof OpaqueParagraphItem && item.xml === marker);
                }
            }, true);
        }
        return found;
    }
}

function collectInlineCustomXmlRangeRevisions(document: WordDocument, push: (source: RevisionSource) => void): void {
    const seen: Set<InlineContentControl> = new Set<InlineContentControl>();
    const scan: (items: ReadonlyArray<ParagraphItem>) => void = (items: ReadonlyArray<ParagraphItem>): void => {
        items.forEach((item: ParagraphItem, i: number) => {
            if (!(item instanceof InlineContentControl) || seen.has(item)) {
                return;
            }
            seen.add(item);
            const inside: ParagraphItem[] = item.paragraphItems.snapshot();
            const starts: Array<{ marker: OpenXmlElement; boundary: RangeBoundary; }> = [];
            const ends: Array<{ marker: OpenXmlElement; boundary: RangeBoundary; }> = [];
            const add: (list: typeof starts, marker: OpenXmlElement | undefined, boundary: RangeBoundary) => void =
                (list: typeof starts, marker: OpenXmlElement | undefined, boundary: RangeBoundary): void => {
                    if (marker !== undefined) {
                        list.push({ marker, boundary });
                    }
                };
            add(starts, inlineRangeMarker(items[i - 1], 'Start'), 'BeforeContentControl');
            add(starts, inlineRangeMarker(inside[inside.length - 1], 'Start'), 'InsideContentControl');
            add(ends, inlineRangeMarker(inside[0], 'End'), 'InsideContentControl');
            add(ends, inlineRangeMarker(items[i + 1], 'End'), 'AfterContentControl');
            for (const start of starts) {
                const id: string | undefined = wAttr(start.marker, 'id');
                const type: string = start.marker.localName.slice(0, -'Start'.length);
                const end: { marker: OpenXmlElement; boundary: RangeBoundary; } | undefined = ends.filter(
                    (e: { marker: OpenXmlElement; boundary: RangeBoundary; }) =>
                        wAttr(e.marker, 'id') === id && e.marker.localName === type + 'End')[0];
                if (end !== undefined) {
                    push(new InlineCustomXmlRangeRevisionSource(document, item, start.marker, end.marker, start.boundary, end.boundary));
                }
            }
            scan(inside);
        });
    };
    for (const root of bodiesInDocument(document)) {
        visitBlocksInDocumentOrder(root.listBlocks(), (paragraph: Paragraph) => {
            scan(paragraph.items.snapshot());
        }, true);
    }
}

function forEachBlockBody(body: Body, visit: (body: Body) => void): void {
    visit(body);
    for (const block of body.listBlocks().slice()) {
        if (block.type === 'feature' && block.value instanceof BlockContentControl) {
            forEachBlockBody(block.value.body, visit);
        }
        else if (block.type === 'feature' && block.value instanceof Table) {
            for (const row of block.value.listRows()) {
                for (const cell of row.listCells()) {
                    forEachBlockBody(cell, visit);
                }
            }
        }
    }
}

function customXmlMarkerContainer(document: WordDocument, marker: OpenXmlElement): { body: Body; index: number } | undefined {
    let found: { body: Body; index: number } | undefined;
    for (const root of bodiesInDocument(document)) {
        forEachBlockBody(root, (body: Body) => {
            const blocks: ReadonlyArray<BlockContent> = body.listBlocks();
            for (let i: number = 0; i < blocks.length && found === undefined; i += 1) {
                // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
                const block: BlockContent = blocks[i]!;
                if (block.type === 'opaque' && block.xml === marker) {
                    found = { body, index: i };
                }
            }
        });
    }
    return found;
}

function findBlockControl(document: WordDocument, control: BlockContentControl): { body: Body; index: number } | undefined {
    let found: { body: Body; index: number } | undefined;
    for (const root of bodiesInDocument(document)) {
        forEachBlockBody(root, (body: Body) => {
            const blocks: ReadonlyArray<BlockContent> = body.listBlocks();
            for (let i: number = 0; i < blocks.length && found === undefined; i += 1) {
                // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
                const block: BlockContent = blocks[i]!;
                if (block.type === 'feature' && block.value === control) {
                    found = { body, index: i };
                }
            }
        });
    }
    return found;
}

function customXmlRangeMarker(block: BlockContent | undefined, side: 'Start' | 'End'): OpenXmlElement | undefined {
    if (block === undefined || block.type !== 'opaque') {
        return undefined;
    }
    const name: string = block.xml.localName;
    return /^customXml(Ins|Del|MoveFrom|MoveTo)Range/.test(name) && name.slice(-side.length) === side ? block.xml : undefined;
}

function collectCustomXmlRangeRevisions(document: WordDocument, push: (source: RevisionSource) => void): void {
    for (const root of bodiesInDocument(document)) {
        forEachBlockBody(root, (body: Body) => {
            const blocks: ReadonlyArray<BlockContent> = body.listBlocks();
            for (let i: number = 0; i < blocks.length; i += 1) {
                // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
                const block: BlockContent = blocks[i]!;
                if (block.type !== 'feature' || !(block.value instanceof BlockContentControl)) {
                    continue;
                }
                const control: BlockContentControl = block.value;
                const inside: ReadonlyArray<BlockContent> = control.body.listBlocks();
                const starts: Array<{ marker: OpenXmlElement; boundary: RangeBoundary; }> = [];
                const ends: Array<{ marker: OpenXmlElement; boundary: RangeBoundary; }> = [];
                const add: (list: typeof starts, marker: OpenXmlElement | undefined, boundary: RangeBoundary) => void =
                    (list: typeof starts, marker: OpenXmlElement | undefined, boundary: RangeBoundary): void => {
                        if (marker !== undefined) {
                            list.push({ marker, boundary });
                        }
                    };
                add(starts, customXmlRangeMarker(blocks[i - 1], 'Start'), 'BeforeContentControl');
                add(starts, customXmlRangeMarker(inside[inside.length - 1], 'Start'), 'InsideContentControl');
                add(ends, customXmlRangeMarker(inside[0], 'End'), 'InsideContentControl');
                add(ends, customXmlRangeMarker(blocks[i + 1], 'End'), 'AfterContentControl');
                for (const start of starts) {
                    const id: string | undefined = wAttr(start.marker, 'id');
                    const type: string = start.marker.localName.slice(0, -'Start'.length);
                    const end: { marker: OpenXmlElement; boundary: RangeBoundary; } | undefined = ends.filter(
                        (e: { marker: OpenXmlElement; boundary: RangeBoundary; }) =>
                            wAttr(e.marker, 'id') === id && e.marker.localName === type + 'End')[0];
                    if (end !== undefined) {
                        push(new CustomXmlRangeRevisionSource(document, control, start.marker, end.marker, start.boundary, end.boundary));
                    }
                }
            }
        });
    }
}

function collectBlockContentControls(blocks: ReadonlyArray<BlockContent>, found: BlockContentControl[]): void {
    for (const block of blocks) {
        if (block.type === 'feature' && block.value instanceof BlockContentControl) {
            found.push(block.value);
            collectBlockContentControls(block.value.body.listBlocks(), found);
        }
    }
}

function collectContentControlEndMarks(document: WordDocument, push: (source: RevisionSource) => void): void {
    const owners: ContentControlEndMarkOwner[] = [];
    for (const body of bodiesInDocument(document)) {
        const blocks: BlockContentControl[] = [];
        collectBlockContentControls(body.listBlocks(), blocks);
        owners.push(...blocks);
        visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph) => {
            for (const item of paragraph.items.snapshot()) {
                if (item instanceof InlineContentControl && owners.indexOf(item) < 0) {
                    owners.push(item);
                }
            }
        }, true);
    }
    for (const owner of owners) {
        for (const mark of endMarkRevisions(owner)) {
            push(new ContentControlEndMarkRevisionSource(owner, mark));
        }
    }
}

function paragraphMarkRevisions(paragraph: Paragraph): OpenXmlElement[] {
    return paragraph.breakCharacterFormat.snapshot().rPrExtra.filter(isParagraphMarkRevision);
}

function markPropertyChange(paragraph: Paragraph): OpenXmlElement | undefined {
    for (const child of paragraph.breakCharacterFormat.snapshot().rPrExtra) {
        if (isWml(child, 'rPrChange')) {
            return child;
        }
    }
    return undefined;
}

function emptyRunProperties(): OpenXmlElement {
    return { kind: 'element', prefix: 'w', localName: 'rPr', namespaceUri: WML_TRANSITIONAL_NAMESPACE, attributes: [], namespaceDeclarations: [], children: [] };
}

function runPropertyChange(run: TextRange): OpenXmlElement | undefined {
    // A field is a TextRange whose character format belongs to its result run (and may not exist);
    // the result runs carry any formatting change themselves.
    if (run instanceof Field) {
        return undefined;
    }
    const extra: ReadonlyArray<OpenXmlElement> = run.characterFormat.snapshot().rPrExtra;
    for (const child of extra) {
        if (isWml(child, 'rPrChange')) {
            return child;
        }
    }
    return undefined;
}

function currentChange(host: TextRange | Paragraph, changeLocal: 'rPrChange' | 'pPrChange'): OpenXmlElement | undefined {
    if (host instanceof TextRange) {
        return runPropertyChange(host);
    }
    return host.paragraphPropertyChange;
}

function clearPropertyChange(host: TextRange | Paragraph, changeLocal: 'rPrChange' | 'pPrChange'): void {
    if (host instanceof TextRange) {
        const snap: CharacterFormatSnapshot = host.characterFormat.snapshot();
        const nextExtra: OpenXmlElement[] = [];
        for (const child of snap.rPrExtra) {
            if (!isWml(child, changeLocal)) {
                nextExtra.push(child);
            }
        }
        snap.rPrExtra = nextExtra;
        host.characterFormat.hydrate(snap);
        return;
    }
    host.paragraphPropertyChange = undefined;
    // The paragraph format parks the same element in its extra children; drop it there too
    // so it is not written back on save.
    const parked: OpenXmlElement[] = host.paragraphFormat.extraChildren();
    for (let i: number = parked.length - 1; i >= 0; i -= 1) {
        // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
        if (isWml(parked[i]!, changeLocal)) {
            parked.splice(i, 1);
        }
    }
}

function restorePreviousFormatting(
    host: TextRange | Paragraph,
    change: OpenXmlElement,
    changeLocal: 'rPrChange' | 'pPrChange'
): void {
    if (host instanceof TextRange && changeLocal === 'rPrChange') {
        const previous: OpenXmlElement | undefined = childLocal(change, 'rPr');
        // Restore the complete previous run properties, not only bold.
        const restored: CharacterFormatSnapshot = parseCharacterFormat(previous === undefined ? emptyRunProperties() : previous);
        host.characterFormat.hydrate(restored);
        return;
    }
    if (!(host instanceof Paragraph) || changeLocal !== 'pPrChange') {
        return;
    }
    const previous: OpenXmlElement | undefined = childLocal(change, 'pPr');
    const style: OpenXmlElement | undefined = previous === undefined ? undefined : childLocal(previous, 'pStyle');
    host.styleId = style === undefined ? undefined : wValAttribute(style);
    const previousNumPr: OpenXmlElement | undefined = previous === undefined ? undefined : childLocal(previous, 'numPr');
    const numId: OpenXmlElement | undefined = previousNumPr === undefined ? undefined : childLocal(previousNumPr, 'numId');
    const ilvl: OpenXmlElement | undefined = previousNumPr === undefined ? undefined : childLocal(previousNumPr, 'ilvl');
    const numIdVal: string | undefined = numId === undefined ? undefined : wValAttribute(numId);
    const ilvlVal: string | undefined = ilvl === undefined ? undefined : wValAttribute(ilvl);
    host.numId = numIdVal === undefined || !/^\d+$/.test(numIdVal) ? undefined : parseInt(numIdVal, 10);
    host.listLevel = ilvlVal === undefined || !/^\d+$/.test(ilvlVal) ? undefined : parseInt(ilvlVal, 10);
    // Tabs, indents, alignment and every other previous paragraph property.
    host.paragraphFormat.hydrate(parseParagraphFormat(previous === undefined ? wmlElement('pPr', {}) : previous));
}

/** `w:numPr/w:numberingChange` (previous numbering) or `w:numPr/w:ins` (numbering added) on a paragraph. */
class NumberingRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType = RevisionType.Formatting;
    readonly moveIdentifier: undefined = undefined;
    private readonly paragraph: Paragraph;
    constructor(paragraph: Paragraph, marker: OpenXmlElement) {
        this.paragraph = paragraph;
        this.author = changeAuthor(marker);
        this.dateText = changeDate(marker);
    }
    isPresent(): boolean {
        return !isDetachedParagraph(this.paragraph) && this.paragraph.numberingRevisionMarker() !== undefined;
    }
    apply(acceptChange: boolean): void {
        if (isDetachedParagraph(this.paragraph)) {
            return;
        }
        const marker: OpenXmlElement | undefined = this.paragraph.numberingRevisionMarker();
        if (marker === undefined) {
            return;
        }
        this.paragraph.removeNumberingRevisionMarker(marker);
        if (!acceptChange && marker.localName === 'ins') {
            // The numbering was added by the change; rejecting takes the paragraph out of the list.
            this.paragraph.numId = undefined;
            this.paragraph.listLevel = undefined;
        }
    }
}

interface StyleChangeTarget {
    readonly style: DocxStyle;
    readonly parent: OpenXmlElement;
    readonly change: OpenXmlElement;
    readonly commit: () => void;
}

function parentOfElement(root: OpenXmlElement, target: OpenXmlElement): OpenXmlElement | undefined {
    for (const child of elementChildren(root)) {
        if (child === target) {
            return root;
        }
        const found: OpenXmlElement | undefined = parentOfElement(child, target);
        if (found !== undefined) {
            return found;
        }
    }
    return undefined;
}

function sameChangeRecord(left: OpenXmlElement, right: OpenXmlElement): boolean {
    return left.localName === right.localName
        && wAttr(left, 'id') === wAttr(right, 'id')
        && wAttr(left, 'author') === wAttr(right, 'author')
        && wAttr(left, 'date') === wAttr(right, 'date');
}

function findChangeByRecord(root: OpenXmlElement, record: OpenXmlElement): { parent: OpenXmlElement; change: OpenXmlElement } | undefined {
    for (const child of elementChildren(root)) {
        if (isWml(child, 'rPrChange') || isWml(child, 'pPrChange')) {
            if (sameChangeRecord(child, record)) {
                return { parent: root, change: child };
            }
            continue;
        }
        const found: { parent: OpenXmlElement; change: OpenXmlElement } | undefined = findChangeByRecord(child, record);
        if (found !== undefined) {
            return found;
        }
    }
    return undefined;
}

/**
 * A change record inside a style definition. The definition that owns it can be replaced after
 * the revision was listed (the document hands its styles over to the live style collection the
 * first time they are used), so the owner is looked up again whenever the revision is resolved.
 */
class StyleDefinitionRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType = RevisionType.StyleDefinitionChange;
    readonly moveIdentifier: undefined = undefined;
    private readonly document: WordDocument;
    private readonly styleId: string;
    private readonly change: OpenXmlElement;
    constructor(document: WordDocument, style: DocxStyle, change: OpenXmlElement) {
        this.document = document;
        this.styleId = style.styleId;
        this.change = change;
        this.author = changeAuthor(change);
        this.dateText = changeDate(change);
    }
    isPresent(): boolean {
        return this.targets().length > 0;
    }
    apply(acceptChange: boolean): void {
        for (const target of this.targets()) {
            resolveStyleChange(target, acceptChange);
            target.commit();
        }
    }
    private targets(): StyleChangeTarget[] {
        const found: StyleChangeTarget[] = [];
        const byRecord: StyleChangeTarget[] = [];
        visitStyleDefinitions(this.document, (style: DocxStyle, commit: () => void) => {
            for (const root of style.listOpaqueChildren()) {
                const own: OpenXmlElement | undefined = root === this.change ? root : parentOfElement(root, this.change);
                if (own !== undefined) {
                    found.push({ style, parent: root === this.change ? root : own, change: this.change, commit });
                }
                else if (style.styleId === this.styleId) {
                    const match: { parent: OpenXmlElement; change: OpenXmlElement } | undefined = isWml(root, 'rPrChange') || isWml(root, 'pPrChange')
                        ? (sameChangeRecord(root, this.change) ? { parent: root, change: root } : undefined)
                        : findChangeByRecord(root, this.change);
                    if (match !== undefined) {
                        byRecord.push({ style, parent: match.parent, change: match.change, commit });
                    }
                }
            }
        });
        return found.length > 0 ? found : byRecord;
    }
}

function resolveStyleChange(target: StyleChangeTarget, acceptChange: boolean): void {
    const { style, parent, change } = target;
    if (!acceptChange) {
        const previousLocal: string = change.localName === 'rPrChange' ? 'rPr' : 'pPr';
        const previous: OpenXmlElement | undefined = childLocal(change, previousLocal);
        if (previous !== undefined) {
            style.replaceOpaqueChild(parent, cloneWithoutChange(parent, change, previous));
        }
        else {
            style.replaceOpaqueChild(change, undefined);
        }
        return;
    }
    if (parent === change) {
        style.replaceOpaqueChild(change, undefined);
        return;
    }
    style.replaceOpaqueChild(parent, cloneWithoutChange(parent, change, undefined));
}

type TableRevisionKind = 'tblPrChange' | 'tblGridChange' | 'trPrChange' | 'tcPrChange' | 'rowIns' | 'rowDel' | 'rowMoveFrom' | 'rowMoveTo'
| 'cellIns' | 'cellDel' | 'cellMerge';
// The tracked marker a row or cell revision is written as.
const TABLE_MARKERS: Map<string, string> = new Map<string, string>([
    ['rowIns', 'ins'], ['rowDel', 'del'], ['rowMoveFrom', 'moveFrom'], ['rowMoveTo', 'moveTo'],
    ['cellIns', 'cellIns'], ['cellDel', 'cellDel'], ['cellMerge', 'cellMerge']
]);
function tableMarker(kind: string): string {
    return TABLE_MARKERS.get(kind) as string;
}
const ROW_KINDS: string[] = ['rowIns', 'rowDel', 'rowMoveFrom', 'rowMoveTo'];
const CELL_KINDS: string[] = ['cellIns', 'cellDel', 'cellMerge'];

interface TableRevisionTarget {
    readonly kind: TableRevisionKind;
    readonly table: Table;
    readonly row?: TableRow;
    readonly cell?: TableCell;
}

function directChange(container: OpenXmlElement | undefined, local: string): OpenXmlElement | undefined {
    if (container === undefined) {
        return undefined;
    }
    for (const child of elementChildren(container)) {
        if (isWml(child, local)) {
            return child;
        }
    }
    return undefined;
}

/**
 * Calls the visitor for every table in the body, including tables nested in cells, in document order.
 *
 * @param {Body} body - The body.
 * @param {Function} visit - The visit.
 * @returns {void} Nothing is returned.
 */
function forEachTable(body: Body, visit: (table: Table) => void): void {
    for (const block of body.listBlocks().slice()) {
        if (block.type !== 'feature' || !(block.value instanceof Table)) {
            continue;
        }
        const table: Table = block.value;
        visit(table);
        for (const row of table.listRows()) {
            for (const cell of row.listCells()) {
                forEachTable(cell, visit);
            }
        }
    }
}

function findTable(document: WordDocument, table: Table): { body: Body; index: number } | undefined {
    let found: { body: Body; index: number } | undefined;
    const search: (body: Body) => void = (body: Body): void => {
        const blocks: ReadonlyArray<BlockContent> = body.listBlocks();
        for (let i: number = 0; i < blocks.length && found === undefined; i += 1) {
            // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
            const block: BlockContent = blocks[i]!;
            if (block.type !== 'feature' || !(block.value instanceof Table)) {
                continue;
            }
            if (block.value === table) {
                found = { body, index: i };
                return;
            }
            for (const row of block.value.listRows()) {
                for (const cell of row.listCells()) {
                    search(cell);
                }
            }
        }
    };
    for (const body of bodiesInDocument(document)) {
        search(body);
    }
    return found;
}

/**
 * Previous properties replace the current ones; tracked markers that are revisions of their own stay.
 *
 * @param {OpenXmlElement} container - The container.
 * @param {string} changeLocal - The changeLocal.
 * @param {string} previousLocal - The previousLocal.
 * @param {boolean} accept - The accept.
 * @param {string[]} keep - The keep.
 * @returns {OpenXmlElement} The result.
 */
function resolveTableContainer(
    container: OpenXmlElement,
    changeLocal: string,
    previousLocal: string,
    accept: boolean,
    keep: ReadonlyArray<string>
): OpenXmlElement {
    const change: OpenXmlElement | undefined = directChange(container, changeLocal);
    const children: OpenXmlChild[] = [];
    if (accept) {
        for (const child of container.children) {
            if (child !== change) {
                children.push(child);
            }
        }
        return { ...container, children };
    }
    const previous: OpenXmlElement | undefined = change === undefined ? undefined : childLocal(change, previousLocal);
    if (previous !== undefined) {
        for (const child of previous.children) {
            children.push(child);
        }
    }
    for (const child of container.children) {
        if (child.kind === 'element' && child !== change && keep.some((name: string) => isWml(child, name))) {
            children.push(child);
        }
    }
    return { ...container, children };
}

function hasProperties(container: OpenXmlElement): boolean {
    return elementChildren(container).length > 0;
}

/** One tracked change on a table, row, cell or the table grid. */
class TableRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType;
    readonly moveIdentifier: undefined = undefined;
    readonly key: object;
    private readonly document: WordDocument;
    private readonly target: TableRevisionTarget;
    constructor(document: WordDocument, target: TableRevisionTarget, change: OpenXmlElement) {
        this.document = document;
        this.target = target;
        this.key = change;
        this.author = changeAuthor(change);
        this.dateText = changeDate(change);
        const kind: TableRevisionKind = target.kind;
        this.type = kind === 'rowIns' || kind === 'cellIns'
            ? RevisionType.Insertions
            : kind === 'rowDel' || kind === 'cellDel'
                ? RevisionType.Deletions
                : kind === 'rowMoveFrom' ? RevisionType.MoveFrom : kind === 'rowMoveTo' ? RevisionType.MoveTo : RevisionType.Formatting;
    }
    isPresent(): boolean {
        const { table, row, cell } = this.target;
        if (findTable(this.document, table) === undefined) {
            return false;
        }
        if (row !== undefined && table.listRows().indexOf(row) < 0) {
            return false;
        }
        if (cell !== undefined && (row === undefined || row.listCells().indexOf(cell) < 0)) {
            return false;
        }
        return this.current() === this.key;
    }
    bind(revision: Revision): void {
        this.update(revision, true);
    }
    release(revision: Revision): void {
        this.update(revision, false);
    }
    private update(revision: Revision, add: boolean): void {
        const { kind, table, row, cell } = this.target;
        const change: (list: Revision[]) => Revision[] = (list: Revision[]): Revision[] =>
            add ? withRevision(list, revision) : withoutRevision(list, revision);
        if (kind === 'tblPrChange') {
            table.tableFormat.replaceRevisionsInternal(change(table.tableFormat.listRevisionsInternal()));
        }
        else if (kind === 'tblGridChange') {
            if (add) {
                table.addContentRevision(revision);
            }
            else {
                table.removeContentRevision(revision);
            }
        }
        else if (kind === 'trPrChange' && row !== undefined) {
            row.rowFormat.replaceRevisionsInternal(change(row.rowFormat.listRevisionsInternal()));
        }
        else if (ROW_KINDS.indexOf(kind) >= 0 && row !== undefined) {
            // The insertion, deletion or move of the row belongs to the row itself.
            if (add) {
                row.addContentRevision(revision);
            }
            else {
                row.removeContentRevision(revision);
            }
        }
        else if (CELL_KINDS.indexOf(kind) >= 0 && cell !== undefined) {
            if (add) {
                cell.addContentRevision(revision);
            }
            else {
                cell.removeContentRevision(revision);
            }
        }
        else if (kind === 'tcPrChange' && cell !== undefined) {
            cell.cellFormat.replaceRevisionsInternal(change(cell.cellFormat.listRevisionsInternal()));
        }
    }
    apply(acceptChange: boolean): void {
        const { kind, table, row, cell } = this.target;
        if (kind === 'tblPrChange') {
            table.writeTblPr(resolveTableContainer(table.readTblPr(), 'tblPrChange', 'tblPr', acceptChange, []));
        }
        else if (kind === 'tblGridChange') {
            table.writeTblGrid(resolveTableContainer(table.readTblGrid(), 'tblGridChange', 'tblGrid', acceptChange, []));
        }
        else if (kind === 'trPrChange' && row !== undefined) {
            const next: OpenXmlElement = resolveTableContainer(row.readTrPr()!, 'trPrChange', 'trPr', acceptChange, ['ins', 'del']);
            row.writeTrPr(hasProperties(next) ? next : undefined);
        }
        else if (kind === 'tcPrChange' && cell !== undefined) {
            const next: OpenXmlElement = resolveTableContainer(cell.readTcPr()!, 'tcPrChange', 'tcPr', acceptChange, ['cellIns', 'cellDel', 'cellMerge']);
            cell.writeTcPr(hasProperties(next) ? next : undefined);
        }
        else if (ROW_KINDS.indexOf(kind) >= 0 && row !== undefined) {
            this.resolveRow(row, kind === 'rowIns' || kind === 'rowMoveTo', acceptChange, tableMarker(kind));
        }
        else if (CELL_KINDS.indexOf(kind) >= 0 && row !== undefined && cell !== undefined) {
            this.resolveCell(row, cell, acceptChange);
        }
    }
    /**
     * An inserted cell is kept on accept and removed on reject, a deleted cell the other way round; a merge change
     * accepted keeps the merge, rejected restores the previous merge state.
     *
     * @param {TableRow} row - The row.
     * @param {TableCell} cell - The cell.
     * @param {boolean} acceptChange - The acceptChange.
     * @returns {void} Nothing is returned.
     */
    private resolveCell(row: TableRow, cell: TableCell, acceptChange: boolean): void {
        const kind: TableRevisionKind = this.target.kind;
        const tcPr: OpenXmlElement | undefined = cell.readTcPr();
        const marker: OpenXmlElement | undefined = directChange(tcPr, tableMarker(kind));
        if (kind !== 'cellMerge' && (kind === 'cellIns' ? !acceptChange : acceptChange)) {
            if (row.listCells().length > 1) {
                row.cells.remove(cell);
            }
            return;
        }
        if (tcPr === undefined || marker === undefined) {
            return;
        }
        const children: OpenXmlChild[] = [];
        for (const child of tcPr.children) {
            if (child === marker) {
                continue;
            }
            if (kind === 'cellMerge' && !acceptChange && child.kind === 'element' && (isWml(child, 'vMerge') || isWml(child, 'hMerge'))) {
                continue;
            }
            children.push(child);
        }
        if (kind === 'cellMerge' && !acceptChange) {
            const original: OpenXmlAttribute | undefined = marker.attributes.filter((a: OpenXmlAttribute) => a.localName === 'vMergeOrig')[0];
            if (original !== undefined && original.value !== '') {
                children.push({
                    kind: 'element', namespaceUri: marker.namespaceUri, prefix: marker.prefix, localName: 'vMerge',
                    attributes: original.value === 'rest' ? [{ ...original, localName: 'val', value: 'restart', prefix: marker.prefix }] : [],
                    namespaceDeclarations: [], children: []
                });
            }
        }
        const next: OpenXmlElement = { ...tcPr, children };
        cell.writeTcPr(hasProperties(next) ? next : undefined);
    }
    private current(): OpenXmlElement | undefined {
        const { kind, table, row, cell } = this.target;
        switch (kind) {
        case 'tblPrChange':
            return directChange(table.readTblPr(), 'tblPrChange');
        case 'tblGridChange':
            return directChange(table.readTblGrid(), 'tblGridChange');
        case 'trPrChange':
            return row === undefined ? undefined : directChange(row.readTrPr(), 'trPrChange');
        case 'tcPrChange':
            return cell === undefined ? undefined : directChange(cell.readTcPr(), 'tcPrChange');
        case 'rowIns':
        case 'rowDel':
        case 'rowMoveFrom':
        case 'rowMoveTo':
            return row === undefined ? undefined : directChange(row.readTrPr(), tableMarker(this.target.kind));
        default:
            return cell === undefined ? undefined : directChange(cell.readTcPr(), tableMarker(this.target.kind));
        }
    }
    /**
     * An inserted row is kept on accept and removed on reject; a deleted row is the other way round.
     *
     * @param {TableRow} row - The row.
     * @param {boolean} inserted - The inserted.
     * @param {boolean} acceptChange - The acceptChange.
     * @param {string} markerName - The tracked marker of the row (ins, del, moveFrom, moveTo).
     * @returns {void} Nothing is returned.
     */
    private resolveRow(row: TableRow, inserted: boolean, acceptChange: boolean, markerName: string): void {
        const rowGoesAway: boolean = inserted ? !acceptChange : acceptChange;
        if (rowGoesAway) {
            this.removeRow(row);
            return;
        }
        const trPr: OpenXmlElement | undefined = row.readTrPr();
        const marker: OpenXmlElement | undefined = directChange(trPr, markerName);
        if (trPr !== undefined && marker !== undefined) {
            const next: OpenXmlElement = { ...trPr, children: trPr.children.filter((child: OpenXmlChild) => child !== marker) };
            row.writeTrPr(hasProperties(next) ? next : undefined);
        }
        // Content and paragraph marks that belong to the row operation are resolved the same way.
        const kind: string = markerName;
        for (const cell of row.listCells()) {
            for (const block of cell.listBlocks().slice()) {
                if (block.type !== 'paragraph') {
                    continue;
                }
                for (const change of runTrackChangesInParagraph(block.paragraph)) {
                    if (change.kind === kind) {
                        new ContentRevisionSource([change], undefined).apply(acceptChange);
                    }
                }
                resolveParagraphMark(block.paragraph, acceptChange, undefined, kind);
            }
        }
    }
    private removeRow(row: TableRow): void {
        const table: Table = this.target.table;
        if (table.listRows().length > 1) {
            table.rows.remove(row);
            return;
        }
        const located: { body: Body; index: number } | undefined = findTable(this.document, table);
        if (located === undefined) {
            return;
        }
        located.body.removeRawBlockAt(located.index);
        if (located.body instanceof TableCell) {
            // A cell has to end with a paragraph.
            const blocks: ReadonlyArray<BlockContent> = located.body.listBlocks();
            const last: BlockContent | undefined = blocks[blocks.length - 1];
            if (last === undefined || last.type !== 'paragraph') {
                located.body.insertRawBlockAt(blocks.length, { type: 'paragraph', paragraph: new Paragraph(undefined) });
            }
        }
    }
}

class MathRevisionSource implements RevisionSource {
    readonly author: string;
    readonly dateText: string | undefined;
    readonly type: RevisionType;
    readonly moveIdentifier: string | undefined = undefined;
    private readonly math: DocMath;
    private readonly wrapper: OpenXmlElement;
    constructor(math: DocMath, wrapper: OpenXmlElement) {
        this.math = math;
        this.wrapper = wrapper;
        this.author = changeAuthor(wrapper);
        this.dateText = changeDate(wrapper);
        this.type = revisionTypeForKind(wrapper.localName as TrackChangeKind);
    }
    isPresent(): boolean {
        return this.math.trackedWrappers().indexOf(this.wrapper) >= 0;
    }
    bind(revision: Revision): void {
        this.math.addCollectionRevision(revision);
    }
    release(revision: Revision): void {
        this.math.removeCollectionRevision(revision);
    }
    apply(acceptChange: boolean): void {
        this.math.resolveTracked(this.wrapper, acceptChange);
    }
}

function collectMathRevisions(paragraph: Paragraph, push: (source: RevisionSource) => void): void {
    for (const item of paragraph.items.snapshot()) {
        if (item instanceof DocMath) {
            for (const wrapper of item.trackedWrappers()) {
                push(new MathRevisionSource(item, wrapper));
            }
            for (const run of item.mathRuns()) {
                const change: OpenXmlElement | undefined = runPropertyChange(run);
                if (change !== undefined) {
                    push(new FormattingRevisionSource(run, change, 'rPrChange', RevisionType.Formatting));
                }
            }
        }
    }
}

function collectTableRevisions(document: WordDocument, push: (source: RevisionSource) => void): void {
    const add: (target: TableRevisionTarget, change: OpenXmlElement | undefined) => void = (
        target: TableRevisionTarget,
        change: OpenXmlElement | undefined
    ): void => {
        if (change !== undefined) {
            push(new TableRevisionSource(document, target, change));
        }
    };
    for (const body of bodiesInDocument(document)) {
        forEachTable(body, (table: Table) => {
            add({ kind: 'tblPrChange', table }, directChange(table.readTblPr(), 'tblPrChange'));
            add({ kind: 'tblGridChange', table }, directChange(table.readTblGrid(), 'tblGridChange'));
            for (const row of table.listRows()) {
                const trPr: OpenXmlElement | undefined = row.readTrPr();
                add({ kind: 'rowIns', table, row }, directChange(trPr, 'ins'));
                add({ kind: 'rowDel', table, row }, directChange(trPr, 'del'));
                add({ kind: 'rowMoveFrom', table, row }, directChange(trPr, 'moveFrom'));
                add({ kind: 'rowMoveTo', table, row }, directChange(trPr, 'moveTo'));
                add({ kind: 'trPrChange', table, row }, directChange(trPr, 'trPrChange'));
                for (const cell of row.listCells()) {
                    const tcPr: OpenXmlElement | undefined = cell.readTcPr();
                    add({ kind: 'cellIns', table, row, cell }, directChange(tcPr, 'cellIns'));
                    add({ kind: 'cellDel', table, row, cell }, directChange(tcPr, 'cellDel'));
                    add({ kind: 'cellMerge', table, row, cell }, directChange(tcPr, 'cellMerge'));
                    add({ kind: 'tcPrChange', table, row, cell }, directChange(cell.readTcPr(), 'tcPrChange'));
                }
            }
        });
    }
}


function cloneWithoutChange(
    parent: OpenXmlElement,
    change: OpenXmlElement,
    replacement: OpenXmlElement | undefined
): OpenXmlElement {
    const children: OpenXmlChild[] = [];
    for (const child of parent.children) {
        if (child === change) {
            if (replacement !== undefined && parent.localName !== replacement.localName) {
                children.push(replacement);
            }
            continue;
        }
        children.push(child);
    }
    if (replacement !== undefined && parent.localName === replacement.localName) {
        return replacement;
    }
    return {
        kind: 'element',
        prefix: parent.prefix,
        localName: parent.localName,
        namespaceUri: parent.namespaceUri,
        attributes: parent.attributes,
        namespaceDeclarations: parent.namespaceDeclarations,
        children
    };
}

function collectRevisions(document: WordDocument): Revision[] {
    const ordered: Revision[] = [];
    const seen: Set<Revision> = new Set<Revision>();
    const push: (source: RevisionSource) => void = (source: RevisionSource): void => {
        const revision: Revision = internRevision(source);
        if (seen.has(revision) || !revision.isActive()) {
            return;
        }
        seen.add(revision);
        ordered.push(revision);
        if (source.bind !== undefined) {
            source.bind(revision);
        }
    };
    const moveNames: Map<RunTrackChange, string> = moveNamesForDocument(document);
    const content: ReadonlyArray<RunTrackChange> = runTrackChangesInDocument(document);
    const groups: RunTrackChange[][] = groupContentRevisions(content);
    for (const group of groups) {
        const first: RunTrackChange | undefined = group[0];
        if (first === undefined) {
            continue;
        }
        const named: string | undefined = moveNames.get(first);
        push(new ContentRevisionSource(group, named !== undefined ? named : first.moveRangeName));
    }
    const visitedParagraphs: Set<Paragraph> = new Set<Paragraph>();
    for (const body of bodiesInDocument(document)) {
        visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph) => {
            if (visitedParagraphs.has(paragraph)) {
                return;
            }
            visitedParagraphs.add(paragraph);
            collectParagraphFormatting(paragraph, push, document);
            collectMathRevisions(paragraph, push);
        }, false);
    }
    collectTableRevisions(document, push);
    collectContentControlEndMarks(document, push);
    collectCustomXmlRangeRevisions(document, push);
    collectInlineCustomXmlRangeRevisions(document, push);
    collectStyleDefinitionRevisions(document, push);
    collectSectionRevisions(document, push);
    return ordered;
}

function collectParagraphFormatting(paragraph: Paragraph, push: (source: RevisionSource) => void, document: WordDocument): void {
    const paragraphChange: OpenXmlElement | undefined = paragraph.paragraphPropertyChange;
    if (paragraphChange !== undefined) {
        const previous: OpenXmlElement | undefined = childLocal(paragraphChange, 'pPr');
        const type: RevisionType = paragraph.styleId !== undefined || hasParagraphStyle(previous)
            ? RevisionType.StyleDefinitionChange
            : RevisionType.Formatting;
        push(new FormattingRevisionSource(paragraph, paragraphChange, 'pPrChange', type, document));
    }
    const numberingMarker: OpenXmlElement | undefined = paragraph.numberingRevisionMarker();
    if (numberingMarker !== undefined) {
        push(new NumberingRevisionSource(paragraph, numberingMarker));
    }
    const markChange: OpenXmlElement | undefined = markPropertyChange(paragraph);
    if (markChange !== undefined) {
        push(new MarkFormattingRevisionSource(paragraph, markChange));
    }
    for (const mark of paragraphMarkRevisions(paragraph)) {
        push(new ParagraphMarkRevisionSource(document, paragraph, mark));
    }
    const runLists: ReadonlyArray<ParagraphItem>[] = [paragraph.items.snapshot()];
    for (const item of paragraph.items.snapshot()) {
        // Runs inside an insertion, deletion or move wrapper can carry their own formatting change.
        if (item instanceof RunTrackChange) {
            runLists.push(item.runs);
        }
    }
    for (const list of runLists) {
        for (const group of groupFormatRuns(list)) {
            const first: TextRange | undefined = group[0];
            if (first === undefined) {
                continue;
            }
            const change: OpenXmlElement | undefined = runPropertyChange(first);
            if (change === undefined) {
                continue;
            }
            push(new FormattingRevisionSource(first, change, 'rPrChange', RevisionType.Formatting));
        }
    }
}

function groupContentRevisions(changes: ReadonlyArray<RunTrackChange>): RunTrackChange[][] {
    const groups: RunTrackChange[][] = [];
    let current: RunTrackChange[] = [];
    for (const change of changes) {
        const previous: RunTrackChange | undefined = current[current.length - 1];
        if (previous !== undefined && canMergeContent(previous, change) && areAdjacent(previous, change)) {
            current.push(change);
            continue;
        }
        if (current.length > 0) {
            groups.push(current);
        }
        current = [change];
    }
    if (current.length > 0) {
        groups.push(current);
    }
    return groups;
}

function canMergeContent(left: RunTrackChange, right: RunTrackChange): boolean {
    return left.kind === right.kind
        && left.author === right.author
        && (left.kind === 'ins' || left.kind === 'del');
}

function areAdjacent(left: RunTrackChange, right: RunTrackChange): boolean {
    const leftLoc: LocatedTrackChange | undefined = locateRunTrackChange(left);
    const rightLoc: LocatedTrackChange | undefined = locateRunTrackChange(right);
    if (leftLoc === undefined || rightLoc === undefined || leftLoc.kind !== 'inline' || rightLoc.kind !== 'inline') {
        return false;
    }
    if (leftLoc.paragraph !== rightLoc.paragraph) {
        return false;
    }
    return rightLoc.index === leftLoc.index + (leftLoc.span === undefined ? 1 : leftLoc.span);
}

function groupFormatRuns(items: ReadonlyArray<ParagraphItem>): TextRange[][] {
    const groups: TextRange[][] = [];
    let current: TextRange[] = [];
    let currentAuthor: string | undefined;
    for (const item of items) {
        if (!(item instanceof TextRange)) {
            if (current.length > 0) {
                groups.push(current);
                current = [];
                currentAuthor = undefined;
            }
            continue;
        }
        const change: OpenXmlElement | undefined = runPropertyChange(item);
        if (change === undefined) {
            if (current.length > 0) {
                groups.push(current);
                current = [];
                currentAuthor = undefined;
            }
            continue;
        }
        const author: string = changeAuthor(change);
        if (currentAuthor !== undefined && currentAuthor !== author) {
            groups.push(current);
            current = [];
        }
        currentAuthor = author;
        current.push(item);
    }
    if (current.length > 0) {
        groups.push(current);
    }
    return groups;
}

function moveNamesForDocument(document: WordDocument): Map<RunTrackChange, string> {
    const names: Map<RunTrackChange, string> = new Map<RunTrackChange, string>();
    for (const body of bodiesInDocument(document)) {
        visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph) => {
            assignMoveNames(paragraph, names);
        }, false);
    }
    return names;
}

function assignMoveNames(paragraph: Paragraph, names: Map<RunTrackChange, string>): void {
    const items: ParagraphItem[] = paragraph.items.snapshot();
    let activeFrom: string | undefined;
    let activeTo: string | undefined;
    for (const item of items) {
        if (item instanceof MoveRangeStart) {
            if (item.moveKind === 'moveFrom') {
                activeFrom = item.name;
            }
            else {
                activeTo = item.name;
            }
            continue;
        }
        if (item instanceof MoveRangeEnd) {
            if (item.moveKind === 'moveFrom') {
                activeFrom = undefined;
            }
            else {
                activeTo = undefined;
            }
            continue;
        }
        if (item instanceof RunTrackChange) {
            const name: string | undefined = item.kind === 'moveFrom'
                ? activeFrom
                : item.kind === 'moveTo'
                    ? activeTo
                    : undefined;
            if (name !== undefined) {
                names.set(item, name);
            }
        }
    }
}

function collectStyleDefinitionRevisions(document: WordDocument, push: (source: RevisionSource) => void): void {
    const seen: Set<DocxStyle> = new Set<DocxStyle>();
    visitStyleDefinitions(document, (style: DocxStyle) => {
        if (seen.has(style)) {
            return;
        }
        seen.add(style);
        for (const child of style.listOpaqueChildren()) {
            collectStyleChange(document, style, child, child, push);
        }
    });
}

function collectStyleChange(
    document: WordDocument,
    style: DocxStyle,
    parent: OpenXmlElement,
    element: OpenXmlElement,
    push: (source: RevisionSource) => void
): void {
    if (isWml(element, 'rPrChange') || isWml(element, 'pPrChange')) {
        push(new StyleDefinitionRevisionSource(document, style, element));
        return;
    }
    for (const child of elementChildren(element)) {
        collectStyleChange(document, style, element, child, push);
    }
}

const revisionCollections: WeakMap<WordDocument, RevisionCollection> = new WeakMap<WordDocument, RevisionCollection>();
const revisionIdentity: WeakMap<object, Revision> = new WeakMap<object, Revision>();

function internRevision(source: RevisionSource): Revision {
    const key: object = sourceKey(source);
    const existing: Revision | undefined = revisionIdentity.get(key);
    if (existing !== undefined) {
        return existing;
    }
    const created: Revision = new Revision(source);
    revisionIdentity.set(key, created);
    return created;
}

function sourceKey(source: RevisionSource): object {
    if (source instanceof ContentRevisionSource) {
        return (source as unknown as { change: RunTrackChange }).change;
    }
    if (source instanceof FormattingRevisionSource) {
        return (source as unknown as { host: object }).host;
    }
    if (source instanceof StyleDefinitionRevisionSource) {
        return (source as unknown as { change: OpenXmlElement }).change;
    }
    if (source instanceof MathRevisionSource) {
        return (source as unknown as { wrapper: object }).wrapper;
    }
    if (source instanceof TableRevisionSource || source instanceof ParagraphMarkRevisionSource
        || source instanceof ContentControlEndMarkRevisionSource || source instanceof CustomXmlRangeRevisionSource
        || source instanceof InlineCustomXmlRangeRevisionSource) {
        return source.key;
    }
    if (source instanceof MarkFormattingRevisionSource) {
        return (source as unknown as { paragraph: Paragraph }).paragraph.breakCharacterFormat;
    }
    return source;
}

function activeRevisions(document: WordDocument): ReadonlyArray<Revision> {
    return collectRevisions(document);
}

// Bind tracked changes to their format objects as soon as a document loads, so the
// per-format revision lists are populated without first reading `document.revisions`.
registerAfterLoadHandler((document: WordDocument): void => {
    // The document must be a revision host first, otherwise content revisions cannot be located and stay unbound.
    rememberRevisionHost(document);
    void activeRevisions(document);
});

function pairedMoveRevision(revision: Revision): Revision | undefined {
    const identifier: string | undefined = revision.moveIdentifier();
    if (identifier === undefined) {
        return undefined;
    }
    const document: WordDocument | undefined = documentForRevision(revision);
    if (document === undefined) {
        return undefined;
    }
    for (const candidate of activeRevisions(document)) {
        if (candidate === revision) {
            continue;
        }
        if (candidate.moveIdentifier() === identifier && candidate.RevisionType !== revision.RevisionType) {
            return candidate;
        }
    }
    return undefined;
}

function documentForRevision(revision: Revision): WordDocument | undefined {
    const documents: ReadonlyArray<WordDocument> = revisionHostDocuments();
    for (const document of documents) {
        for (const candidate of activeRevisions(document)) {
            if (candidate === revision) {
                return document;
            }
        }
    }
    return undefined;
}

function resolveAll(document: WordDocument, acceptChange: boolean): void {
    resolveRevisionList(document, acceptChange);
    resolveRemainingParagraphMarks(document, acceptChange);
    resolveUnmodelledMarkup(document, acceptChange);
}

const INSERT_LIKE: ReadonlyArray<string> = ['ins', 'moveTo'];
const DELETE_LIKE: ReadonlyArray<string> = ['del', 'moveFrom'];

function renameDeletedText(node: OpenXmlChild): OpenXmlChild {
    if (node.kind !== 'element') {
        return node;
    }
    const localName: string = node.localName === 'delText' ? 't' : node.localName === 'delInstrText' ? 'instrText' : node.localName;
    return { ...node, localName, children: node.children.map(renameDeletedText) };
}

/**
 * Resolves tracked changes inside markup the document model keeps verbatim (for example content
 * wrapped in `w:smartTag`, or a deletion nested in an insertion).
 *
 * @param {OpenXmlChild} node - The node.
 * @param {boolean} acceptChange - Whether the changes are accepted.
 * @returns {OpenXmlChild[]} The nodes that replace the node.
 */
function resolveXmlNode(node: OpenXmlChild, acceptChange: boolean): OpenXmlChild[] {
    if (node.kind !== 'element') {
        return [node];
    }
    const inner: () => OpenXmlChild[] = (): OpenXmlChild[] => {
        const out: OpenXmlChild[] = [];
        for (const child of node.children) {
            for (const resolved of resolveXmlNode(child, acceptChange)) {
                out.push(resolved);
            }
        }
        return out;
    };
    if (node.namespaceUri === WML_TRANSITIONAL_NAMESPACE) {
        if (INSERT_LIKE.indexOf(node.localName) >= 0 && node.children.length > 0) {
            return acceptChange ? inner() : [];
        }
        if (DELETE_LIKE.indexOf(node.localName) >= 0 && node.children.length > 0) {
            return acceptChange ? [] : inner().map(renameDeletedText);
        }
    }
    return [{ ...node, children: inner() }];
}

function hasTrackedMarkup(node: OpenXmlChild): boolean {
    if (node.kind !== 'element') {
        return false;
    }
    if (node.namespaceUri === WML_TRANSITIONAL_NAMESPACE
        && (INSERT_LIKE.indexOf(node.localName) >= 0 || DELETE_LIKE.indexOf(node.localName) >= 0)
        && node.children.length > 0) {
        return true;
    }
    return node.children.some(hasTrackedMarkup);
}

function resolveRunPropertyChange(item: ParagraphItem, acceptChange: boolean): void {
    const host: { characterFormat?: CharacterFormat } = item as { characterFormat?: CharacterFormat };
    if (item instanceof TextRange || item instanceof Field || host.characterFormat === undefined) {
        return;
    }
    const format: CharacterFormat = host.characterFormat;
    const snap: CharacterFormatSnapshot = format.snapshot();
    const change: OpenXmlElement | undefined = snap.rPrExtra.find((child: OpenXmlElement) => isWml(child, 'rPrChange'));
    if (change === undefined) {
        return;
    }
    if (acceptChange) {
        snap.rPrExtra = snap.rPrExtra.filter((child: OpenXmlElement) => child !== change);
        format.hydrate(snap);
        return;
    }
    const previous: OpenXmlElement | undefined = childLocal(change, 'rPr');
    format.hydrate(parseCharacterFormat(previous === undefined ? emptyRunProperties() : previous));
}

/**
 * Resolves the tracked changes in the markup and in the content of one item that the revision list does not report.
 *
 * @param {ParagraphItem} item - The item.
 * @param {boolean} acceptChange - Whether the changes are accepted.
 * @param {boolean} held - Whether the item is inside another inline element.
 * @returns {ParagraphItem[]} The items that replace it; the item itself when it stays.
 */
function resolveItemMarkup(item: ParagraphItem, acceptChange: boolean, held: boolean): ParagraphItem[] {
    if (item instanceof OpaqueParagraphItem) {
        return !hasTrackedMarkup(item.xml) ? [item] : resolveXmlNode(item.xml, acceptChange)
            .filter((node: OpenXmlChild): node is OpenXmlElement => node.kind === 'element')
            .map((node: OpenXmlElement) => new OpaqueParagraphItem(node));
    }
    if (item instanceof DocMath) {
        const source: OpenXmlElement = item.toOpenXml();
        const math: DocMath | undefined = hasTrackedMarkup(source)
            ? DocMath.tryFromOpenXml(resolveXmlNode(source, acceptChange)[0] as OpenXmlElement)
            : undefined;
        return [math !== undefined ? math : item];
    }
    mapHeldInlineItems(item, (items: ReadonlyArray<ParagraphItem>) => resolveHeldItems(items, acceptChange));
    if (!held) {
        return [item];
    }
    if (item instanceof OpaqueRunItem && hasTrackedMarkup(item.xml)) {
        return [new OpaqueRunItem(resolveXmlNode(item.xml, acceptChange)[0] as OpenXmlElement, item.wireGroup)];
    }
    // The text boxes of an item in a paragraph are resolved with the other bodies of the document; these are not among them.
    for (const body of itemBodiesOf(item)) {
        visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph) => {
            const before: ParagraphItem[] = paragraph.items.snapshot();
            const after: ParagraphItem[] = resolveHeldItems(before, acceptChange);
            if (!isSameItems(before, after)) {
                paragraph.items.hydrate(after);
            }
        }, false);
    }
    return [item];
}

/**
 * Resolves the tracked changes on items inside another inline element (a content control, hyperlink, smart tag, custom
 * XML), at any depth. The revision list does not report them.
 *
 * @param {ReadonlyArray<ParagraphItem>} items - The items.
 * @param {boolean} acceptChange - Whether the changes are accepted.
 * @returns {ParagraphItem[]} The items that stay.
 */
function resolveHeldItems(items: ReadonlyArray<ParagraphItem>, acceptChange: boolean): ParagraphItem[] {
    const out: ParagraphItem[] = [];
    for (const item of items) {
        let goesAway: boolean = false;
        for (const change of item.listRevisionsInternal()) {
            item.removeContentRevision(change);
            const isMarker: boolean = change instanceof RunTrackChange && change.isMarker(item);
            goesAway = goesAway || (!isMarker && !keepContent(change.kind as TrackChangeKind, acceptChange));
        }
        if (!goesAway) {
            out.push(...resolveItemMarkup(item, acceptChange, true));
        }
    }
    return out;
}

function resolveUnmodelledMarkup(document: WordDocument, acceptChange: boolean): void {
    for (const body of bodiesInDocument(document)) {
        visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph) => {
            const items: ParagraphItem[] = paragraph.items.snapshot();
            for (let i: number = items.length - 1; i >= 0; i -= 1) {
                // eslint-disable-next-line security/detect-object-injection -- index bounded by the array length; not a user-controlled property name
                const item: ParagraphItem = items[i]!;
                const resolved: ParagraphItem[] = resolveItemMarkup(item, acceptChange, false);
                if (!isSameItems([item], resolved)) {
                    paragraph.items.removeAt(i);
                    resolved.forEach((next: ParagraphItem, offset: number) => paragraph.items.insert(i + offset, next));
                    continue;
                }
                resolveRunPropertyChange(item, acceptChange);
            }
        }, false);
    }
}

function resolveRevisionList(document: WordDocument, acceptChange: boolean): void {
    // Resolving can expose revisions that were not listed before (for example the
    // remaining members of a merged group), so repeat until a pass resolves nothing.
    let pending: Revision[] = activeRevisions(document).slice();
    while (pending.length > 0) {
        let resolvedCount: number = 0;
        for (const revision of pending) {
            if (!revision.isActive()) {
                continue;
            }
            if (acceptChange) {
                revision.accept();
            }
            else {
                revision.reject();
            }
            resolvedCount += 1;
        }
        if (resolvedCount === 0) {
            return;
        }
        pending = activeRevisions(document).slice();
    }
}

/**
 * Stable public {@link RevisionCollection} for `document`.
 *
 * @param {WordDocument} document - The document.
 * @returns {RevisionCollection} The result.
 * @private
 */
export function revisionCollectionFor(document: WordDocument): RevisionCollection {
    rememberRevisionHost(document);
    const cached: RevisionCollection | undefined = revisionCollections.get(document);
    if (cached !== undefined) {
        cached.rebuildIndexProperties();
        return cached;
    }
    const created: RevisionCollection = new RevisionCollection(document);
    created.rebuildIndexProperties();
    revisionCollections.set(document, created);
    return created;
}

Object.defineProperty(WordDocument.prototype, 'revisions', {
    configurable: true,
    enumerable: false,
    get(this: WordDocument): RevisionCollection {
        return revisionCollectionFor(this);
    }
});

Object.defineProperty(WordDocument.prototype, 'hasChanges', {
    configurable: true,
    enumerable: false,
    get(this: WordDocument): boolean {
        return revisionCollectionFor(this).count > 0;
    }
});

void CharacterFormat;
