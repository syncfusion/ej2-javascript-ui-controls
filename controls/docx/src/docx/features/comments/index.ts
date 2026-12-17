export * from './comment-extensions';
import { DetachedObjectError, DocxError } from '../../core/errors/docx-error';
import { registerAlwaysOnBodyFeatureBootstrap } from '../document/body-always-on';
import { parseBodyBlocks, serializeBodyBlocks, registerBodyLevelMarkerParser, BodyBlockParseContext } from '../document/body-blocks';
import { ParagraphElementType, registerParagraphElementClassifier } from '../document/element-type';
import { WordDocument, FeaturePartState } from '../document/document';
import { FeatureInline } from '../document/feature-inline';
import { FeatureMultiPackagePart } from '../document/feature-multi-package-part';
import { FeatureRunLeaf } from '../document/feature-run-leaf';
import { CharacterFormat, CharacterFormatSnapshot } from '../document/character-format';
import { TextBodyPart } from '../bookmark-navigation/body-parts';
import { BodyItem } from '../document/body-item';
import { BodyItemCollection } from '../document/body-item-collection';
import { Table } from '../tables/index';
import { EntityType } from '../document/entity-type';
import { BlockContent, Paragraph } from '../document/paragraph';
import { Body } from '../document/body';
import {
    FeatureRunParagraphItem,
    ParagraphItem,
    Owner,
    TextRange,
    WireRunGroup
} from '../document/text-range';
import { elementChildren, isWml, wmlAttr, wmlElement } from '../document/wml';
import { allocateRelationshipId, OpcRelationship, RelationshipId } from '../../core/opc/relationships';
import { partByName, relationshipsForPart, OpcPackage, PackagePart } from '../../core/opc/package';
import { partName, partNameKey, resolveInternalTarget, PartName } from '../../core/opc/part-name';
import { featureId, isFeatureRegistered, registerFeature, registerFeatureInlineHandler, registerFeatureMultiPartHandler, registerFeatureRunLeafHandler, usedMainDocumentRelationshipIds, visitBlocksInDocumentOrder } from '../../core/registry/index';
import { FeatureMultiPartLoadContext } from '../../core/registry/multi-part-handlers';
import { replaceOrAddPackagePart } from '../../core/registry/multi-part-handlers';
import { parseXml, serializeXml, closePartNamespaces, learnNamespaceDeclarations, WML_TRANSITIONAL_NAMESPACE, OpenXmlAttribute, OpenXmlElement } from '../../core/xml/index';
import { WORDML_2010_NAMESPACE } from '../content-controls/index';
import { CommentExtended, CommentExtensionParts, CommentsExCollection, loadCommentExtensionMetadata } from './comment-extensions';
import { FeatureId } from '../../core/registry/feature-registry';
const COMMENTS: FeatureId = featureId('comments');
const WML: string = WML_TRANSITIONAL_NAMESPACE;
const utf8Decoder: TextDecoder = new TextDecoder('utf-8');
const utf8: TextEncoder = new TextEncoder();
/**
 *  Transitional comments relationship (ECMA-376-4).
 *
 * @private
 */
export const COMMENTS_RELATIONSHIP_TYPE: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments';
/**
 *  Strict comments relationship.
 *
 * @private
 */
export const STRICT_COMMENTS_RELATIONSHIP_TYPE: string = 'http://purl.oclc.org/ooxml/officeDocument/relationships/comments';
/**
 * @private
 */
export const COMMENTS_CONTENT_TYPE: string = 'application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml';
const COMMENTS_RELATIONSHIP_TYPES: string[] = [
    COMMENTS_RELATIONSHIP_TYPE,
    STRICT_COMMENTS_RELATIONSHIP_TYPE
];
function wmlAttribute(el: OpenXmlElement, localName: string): string | undefined {
    let ts330: any;
    return ((ts330 = el.attributes.find((a: OpenXmlAttribute) => a.localName === localName && (a.namespaceUri === '' || a.prefix === 'w'))), ts330 == null ? undefined : ts330.value);
}
/**
 * Main-story paragraphs in document order, including table cells but excluding text-box
 * bodies, headers/footers, notes and comment bodies. Word (and .NET `ShouldSkipComment`) only
 * supports comments in this story.
 *
 * @param {WordDocument} WordDocument - The document.
 * @returns {Paragraph[]} The paragraphs.
 */
function mainStoryParagraphs(WordDocument: WordDocument): Paragraph[] {
    const found: Paragraph[] = [];
    visitBlocksInDocumentOrder(WordDocument.listBlocks(), (paragraph: Paragraph) => {
        found.push(paragraph);
    }, false);
    return found;
}
function parseCommentId(raw: string | undefined): number | undefined {
    if (raw === undefined || !/^\d+$/.test(raw)) {
        return undefined;
    }
    return Number.parseInt(raw, 10);
}
const detachedCommentParseContext: BodyBlockParseContext = {
    assertAttachedParagraph(): void {
        return;
    },
    owningDocument(): WordDocument {
        throw new DetachedObjectError('Comment content is not in a WordDocument');
    }
};
/** Ephemeral owner for building default elevated comment reference formatting. */
const detachedTextRangeOwner: Owner = {
    assertAttachedItem(): void {
        return;
    }
};
/** Word character style commonly applied to sole-purpose `w:commentReference` runs. */
const COMMENT_REFERENCE_STYLE_ID: string = 'CommentReference';
/**
 *  Snapshot of wire-run character format + attributes used when serializing
 * an elevated {@link Comment} as `w:r` + optional `w:rPr` + `w:commentReference`.
 *
 * @private
 */
interface CommentReferenceRunFormatting extends CharacterFormatSnapshot {
    readonly extraAttributes: ReadonlyArray<OpenXmlAttribute>;
}
function formattingFromWireGroup(group: WireRunGroup): CommentReferenceRunFormatting {
    const cf: CharacterFormatSnapshot = group.snapshotCharacterFormat();
    return {
        extraAttributes: group.extraAttributes,
        rPrExtra: cf.rPrExtra,
        styleIdValue: cf.styleIdValue,
        boldValue: cf.boldValue,
        italicValue: cf.italicValue,
        strikeValue: cf.strikeValue,
        doubleStrikeValue: cf.doubleStrikeValue,
        vanishValue: cf.vanishValue,
        legacyHiddenValue: cf.legacyHiddenValue,
        noProofValue: cf.noProofValue,
        fontSizeValue: cf.fontSizeValue,
        fontSizeBidiValue: cf.fontSizeBidiValue,
        textColorValue: cf.textColorValue,
        textColorTheme: cf.textColorTheme,
        textColorThemeTint: cf.textColorThemeTint,
        highlightValue: cf.highlightValue,
        shadingValue: cf.shadingValue,
        underlineStyleValue: cf.underlineStyleValue,
        underlineColorValue: cf.underlineColorValue,
        vertAlignValue: cf.vertAlignValue,
        smallCapsValue: cf.smallCapsValue,
        allCapsValue: cf.allCapsValue,
        fontsValue: cf.fontsValue,
        characterScaleValue: cf.characterScaleValue,
        kerningValue: cf.kerningValue,
        characterSpacingValue: cf.characterSpacingValue,
        positionValue: cf.positionValue,
        borderValue: cf.borderValue,
        languageValue: cf.languageValue,
        embossValue: cf.embossValue,
        imprintValue: cf.imprintValue,
        outlineValue: cf.outlineValue,
        shadowValue: cf.shadowValue,
        webHiddenValue: cf.webHiddenValue,
        bidiValue: cf.bidiValue,
        complexScriptValue: cf.complexScriptValue,
        boldBidiValue: cf.boldBidiValue,
        italicBidiValue: cf.italicBidiValue,
        emphasisValue: cf.emphasisValue,
        textEffectValue: cf.textEffectValue,
        specVanishValue: cf.specVanishValue,
        snapToGridValue: cf.snapToGridValue,

        ligaturesValue: cf.ligaturesValue,

        numberFormValue: cf.numberFormValue,

        numberSpacingValue: cf.numberSpacingValue,

        stylisticSetValue: cf.stylisticSetValue,

        contextualAlternatesValue: cf.contextualAlternatesValue
    };
}
function emptyReferenceRunFormatting(styleId?: string): CommentReferenceRunFormatting {
    const group: WireRunGroup = new WireRunGroup();
    // Attach a transient TextRange so CharacterFormat host paths stay consistent.
    void new TextRange(detachedTextRangeOwner, group);
    if (styleId !== undefined) {
        group.characterFormat.characterStyle = styleId;
    }
    return formattingFromWireGroup(group);
}
function serializeElevatedCommentReference(commentId: number, formatting: CommentReferenceRunFormatting): OpenXmlElement {
    const group: WireRunGroup = new WireRunGroup(formatting.extraAttributes);
    const {
        extraAttributes: _extraAttributes,
        ...characterFormatData
    } = formatting;
    void _extraAttributes;
    group.hydrateCharacterFormat(characterFormatData);
    const rPrChildren: OpenXmlElement[] = group.characterFormat.buildRPrChildren();
    const children: OpenXmlElement[] = [];
    if (rPrChildren.length > 0) {
        children.push(wmlElement('rPr', { children: rPrChildren }));
    }
    children.push(wmlElement('commentReference', { attributes: [wmlAttr('id', String(commentId))] }));
    return wmlElement('r', { attributes: group.extraAttributes, children });
}
function blocksWithSimpleText(text: string): BlockContent[] {
    const paragraph: OpenXmlElement = wmlElement('p', {
        children: [wmlElement('r', { children: [wmlElement('t', { children: [{ kind: 'text', value: text }] })] })]
    });
    return parseBodyBlocks([paragraph], detachedCommentParseContext);
}
function firstParagraphText(blocks: ReadonlyArray<BlockContent>): string | undefined {
    for (const content of blocks) {
        if (content.type !== 'paragraph') {
            continue;
        }
        for (const inline of content.paragraph.items) {
            if (inline instanceof TextRange) {
                const text: string = inline.text;
                if (text.length > 0) {
                    return text;
                }
            }
        }
    }
    return undefined;
}
/**
 * Parse a Comments-part `w:date` / ST_DateTime string into a `Date`.
 *
 * Returns `undefined` when the value is missing, empty, or not parseable.
 *
 * @param {string | undefined} value - The value.
 * @returns {Date | undefined} The result.
 */
function parseCommentDateTime(value: string | undefined): Date | undefined {
    if (value === undefined || value.length === 0) {
        return undefined;
    }
    const ms: number = Date.parse(value);
    if (Number.isNaN(ms)) {
        return undefined;
    }
    return new Date(ms);
}
function relativeTarget(partNameValue: PartName): string {
    return partNameValue.slice('/word/'.length);
}
function kindForRelationshipType(type: string): boolean {
    return COMMENTS_RELATIONSHIP_TYPES.indexOf(type as (typeof COMMENTS_RELATIONSHIP_TYPES)[number]) !== -1;
}
/**
 * Specifies the type of a comment mark.
 *
 * Ported from the .NET `CommentMarkType` enum.
 *
 * @public
 */
export enum CommentMarkType {
    /** Comment start mark type. */
    CommentStart = 0,
    /** Comment end mark type. */
    CommentEnd = 1
}
/**
 * Represents comment start marker
 *
 * @example
 * ```typescript
 * const comment: Comment = paragraph.appendComment('Please review');
 * const start: ParagraphItem = paragraph.items[0];
 * console.log(start instanceof CommentRangeStart); // true
 * ```
 *
 * @public
 */
export class CommentRangeStart extends ParagraphItem implements FeatureInline {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.CommentMark;
    }
    /**
     * Gets the entity type of the item. Always {@link EntityType.CommentMark}, as in .NET.
     *
     * @public
     */
    readonly type: EntityType.CommentMark = EntityType.CommentMark;
    /**
     * Gets the type of the comment mark. Always {@link CommentMarkType.CommentStart} for this marker.
     *
     * @public
     */
    readonly commentMarkType: CommentMarkType = CommentMarkType.CommentStart;
    private ownerCommentValue: Comment | undefined;
    private markFlags: number = 0;
    /**
     * Gets the comment linked to the comment mark.
     *
     * Internal setter in .NET (`WCommentMark.Comment`). When no comment was linked explicitly, the comment is
     * looked up in the document that owns the paragraph of the mark.
     *
     * @returns {Comment | undefined} The linked comment.
     * @public
     */
    get comment(): Comment | undefined {
        if (this.ownerCommentValue !== undefined) {
            return this.ownerCommentValue;
        }
        return commentOfMark(this);
    }
    set comment(value: Comment | undefined) {
        this.ownerCommentValue = value;
    }
    /**
     * Gets or sets a value indicating whether the comment range end is preserved after the table cell mark.
     * Internal in .NET (`WCommentMark.IsAfterCellMark`).
     *
     * @returns {boolean} True when the mark follows the cell mark.
     * @default false
     * @public
     */
    get isAfterCellMark(): boolean {
        return (this.markFlags & 0x1) !== 0;
    }
    set isAfterCellMark(value: boolean) {
        this.markFlags = (this.markFlags & 0xFE) | (value ? 1 : 0);
    }
    /**
     * Gets or sets a value indicating whether the comment mark is detached (cloned or removed) from the comments.
     * Internal in .NET (`WCommentMark.IsDetached`). A mark that is attached to a paragraph is never detached.
     *
     * @returns {boolean} True for a detached mark.
     * @default false
     * @public
     */
    get isDetached(): boolean {
        return ((this.markFlags & 0x8) >> 3) !== 0 && this.ownerParagraph === undefined;
    }
    set isDetached(value: boolean) {
        this.markFlags = (this.markFlags & 0xF7) | ((value ? 1 : 0) << 3);
    }
    /**
     * `w:commentRangeStart/@w:id` shared with the Comments part entry and end marker.
     *
     * @private
     */
    readonly commentId: number;
    /**
     *  @private
     *
     * @param {number} commentId - The comment id.
     */
    constructor(commentId: number) {
        super();
        this.commentId = commentId;
    }
    /**
     *  @private
     *
     * @returns {OpenXmlElement} The result.
     */
    toOpenXml(): OpenXmlElement {
        return wmlElement('commentRangeStart', { attributes: [wmlAttr('id', String(this.commentId))] });
    }
    /**
     * Creates a detached copy of this marker.
     *
     * @returns {CommentRangeStart} The copy.
     * @private
     */
    clone(): CommentRangeStart {
        const copy: CommentRangeStart = new CommentRangeStart(this.commentId);
        copy.isDetached = true;
        return copy;
    }
}
/**
 * Represents comment end marker
 *
 * @example
 * ```typescript
 * paragraph.appendComment('Please review');
 * const end: ParagraphItem = paragraph.items[paragraph.items.length - 2];
 * console.log(end instanceof CommentRangeEnd); // true
 * ```
 *
 * @public
 */
export class CommentRangeEnd extends ParagraphItem implements FeatureInline {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.CommentEnd;
    }
    /**
     * Gets the entity type of the item. Always {@link EntityType.CommentMark}, as in .NET.
     *
     * @public
     */
    readonly type: EntityType.CommentMark = EntityType.CommentMark;
    /**
     * Gets the type of the comment mark. Always {@link CommentMarkType.CommentEnd} for this marker.
     *
     * @public
     */
    readonly commentMarkType: CommentMarkType = CommentMarkType.CommentEnd;
    private ownerCommentValue: Comment | undefined;
    private markFlags: number = 0;
    /**
     * Gets the comment linked to the comment mark.
     *
     * Internal setter in .NET (`WCommentMark.Comment`). When no comment was linked explicitly, the comment is
     * looked up in the document that owns the paragraph of the mark.
     *
     * @returns {Comment | undefined} The linked comment.
     * @public
     */
    get comment(): Comment | undefined {
        if (this.ownerCommentValue !== undefined) {
            return this.ownerCommentValue;
        }
        return commentOfMark(this);
    }
    set comment(value: Comment | undefined) {
        this.ownerCommentValue = value;
    }
    /**
     * Gets or sets a value indicating whether the comment range end is preserved after the table cell mark.
     * Internal in .NET (`WCommentMark.IsAfterCellMark`).
     *
     * @returns {boolean} True when the mark follows the cell mark.
     * @default false
     * @public
     */
    get isAfterCellMark(): boolean {
        return (this.markFlags & 0x1) !== 0;
    }
    set isAfterCellMark(value: boolean) {
        this.markFlags = (this.markFlags & 0xFE) | (value ? 1 : 0);
    }
    /**
     * Gets or sets a value indicating whether the comment mark is detached (cloned or removed) from the comments.
     * Internal in .NET (`WCommentMark.IsDetached`). A mark that is attached to a paragraph is never detached.
     *
     * @returns {boolean} True for a detached mark.
     * @default false
     * @public
     */
    get isDetached(): boolean {
        return ((this.markFlags & 0x8) >> 3) !== 0 && this.ownerParagraph === undefined;
    }
    set isDetached(value: boolean) {
        this.markFlags = (this.markFlags & 0xF7) | ((value ? 1 : 0) << 3);
    }
    /**
     * `w:commentRangeEnd/@w:id` shared with the Comments part entry and start marker.
     *
     * @private
     */
    readonly commentId: number;
    /**
     *  @private
     *
     * @param {number} commentId - The comment id.
     */
    constructor(commentId: number) {
        super();
        this.commentId = commentId;
    }
    /**
     *  @private
     *
     * @returns {OpenXmlElement} The result.
     */
    toOpenXml(): OpenXmlElement {
        return wmlElement('commentRangeEnd', { attributes: [wmlAttr('id', String(this.commentId))] });
    }
    /**
     * Creates a detached copy of this marker.
     *
     * @returns {CommentRangeEnd} The copy.
     * @private
     */
    clone(): CommentRangeEnd {
        const copy: CommentRangeEnd = new CommentRangeEnd(this.commentId);
        copy.isDetached = true;
        return copy;
    }
}
/**
 * Comment reference run leaf (`w:commentReference`).
 *
 * @private
 */
export class CommentReference implements FeatureRunLeaf {
    /**
     * `w:commentReference/@w:id` shared with range markers and the Comments part entry.
     *
     * @private
     */
    readonly commentId: number;
    /**
     *  @private
     *
     * @param {number} commentId - The comment id.
     */
    constructor(commentId: number) {
        this.commentId = commentId;
    }
    /**
     *  @private
     *
     * @returns {OpenXmlElement} The result.
     */
    toOpenXml(): OpenXmlElement {
        return wmlElement('commentReference', { attributes: [wmlAttr('id', String(this.commentId))] });
    }
}
/**
 * A comment anchor in a paragraph linked to a Comments part entry.
 *
 * Range markers and the reference leaf share the same internal comment id with the
 * matching {@link Comment} body in the Comments part.
 *
 * @private
 */
export class CommentAnchor {
    /**
     * Comments part id shared with range markers and {@link CommentReference}.
     *
     * @private
     */
    readonly commentId: number;
    /**
     * Author from the linked Comments part entry (`w:comment/@w:author`), or the
     * authoring author when the entry is not yet joined.
     */
    readonly author: string;
    /**
     * Optional comment timestamp from `w:comment/@w:date` (ST_DateTime), parsed as
     * a `Date` when present and parseable.
     */
    readonly date: Date | undefined;
    /**
     * Text ranges between the matching range start and end markers for this anchor.
     *
     * @private
     */
    readonly anchorRuns: ReadonlyArray<TextRange>;
    /**
     * Synthetic or residual {@link CommentReference} paired with this anchor.
     *
     * @private
     */
    readonly reference: CommentReference;
    /**
     *  @private
     *
     * @param {number} commentId - The comment id.
     * @param {string} author - The author.
     * @param {string | Date | undefined} date - The date.
     * @param {ReadonlyArray<TextRange>} anchorRuns - The anchor runs.
     * @param {CommentReference} reference - The reference.
     */
    constructor(
        commentId: number,
        author: string,
        date: string | Date | undefined,
        anchorRuns: ReadonlyArray<TextRange>,
        reference: CommentReference
    ) {
        this.commentId = commentId;
        this.author = author;
        this.date = typeof date === 'string' ? parseCommentDateTime(date) : date;
        this.anchorRuns = anchorRuns;
        this.reference = reference;
    }
}
/**
 * Represent a comment properties.
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(inputBytes);
 *
 * let paragraph: Paragraph = document.lastSection.paragraphs[0];
 * let comment: Comment = paragraph.appendComment('Review comment');
 *
 * comment.format.user = 'Peter';
 * comment.format.userInitials = 'ST';
 * comment.format.dateTime = new Date();
 *
 * document.save('Result.docx');
 * ```
 *
 * @public
 */
export class CommentFormat {
    private userValue: string = '';
    private userInitialsValue: string = '';
    private dateTimeValue: Date | undefined;
    private rawDate: string | undefined;
    /**
     * Gets or sets the user.
     *
     * @public
     */
    get user(): string {
        return this.userValue;
    }
    set user(value: string) {
        this.userValue = value;
    }
    /**
     * Gets or sets the user initials.
     *
     * @throws {Error} When the value is longer than 9 characters.
     * @public
     */
    get userInitials(): string {
        return this.userInitialsValue;
    }
    set userInitials(value: string) {
        if (value.length > 9) {
            throw new Error('UserInitials length must be less than 10 characters.');
        }
        this.userInitialsValue = value;
    }
    /**
     * Gets or sets the date and time of the comment.
     *
     * @public
     */
    get dateTime(): Date | undefined {
        return this.dateTimeValue === undefined ? undefined : new Date(this.dateTimeValue.getTime());
    }
    set dateTime(value: Date | undefined) {
        this.dateTimeValue = value === undefined ? undefined : new Date(value.getTime());
        this.rawDate = undefined;
    }
    /**
     * Creates a copy of this format.
     *
     * @returns {CommentFormat} The copy.
     * @public
     */
    clone(): CommentFormat {
        const copy: CommentFormat = new CommentFormat();
        copy.userValue = this.userValue;
        copy.userInitialsValue = this.userInitialsValue;
        copy.dateTimeValue = this.dateTime;
        copy.rawDate = this.rawDate;
        return copy;
    }
    /**
     * Loads the raw `w:comment` attributes (keeps the original `w:date` text for round-trip).
     *
     * @param {string} author - The author.
     * @param {string | undefined} initials - The initials.
     * @param {string | undefined} date - The raw ST_DateTime text.
     * @returns {CommentFormat} This instance.
     * @private
     */
    load(author: string, initials: string | undefined, date: string | undefined): CommentFormat {
        this.userValue = author;
        this.userInitialsValue = initials !== undefined ? initials : '';
        this.rawDate = date;
        this.dateTimeValue = parseCommentDateTime(date);
        return this;
    }
    /**
     * The `w:date` attribute text to write, or `undefined` when there is no date.
     *
     * @returns {string | undefined} The attribute value.
     * @private
     */
    dateAttribute(): string | undefined {
        if (this.rawDate !== undefined) {
            return this.rawDate;
        }
        return this.dateTimeValue === undefined ? undefined : normalizeCommentDateAttribute(this.dateTimeValue, false);
    }
}
/**
 * Represents a comment in the Word document.
 *
 * @example
 * ```typescript
 * const comment: Comment = paragraph.appendComment('Check this caption');
 * comment.format.user = 'Reviewer';
 * console.log(comment.format.user); // Reviewer
 * console.log(document.comments.count); // 1
 * ```
 *
 * @public
 */
export class Comment extends ParagraphItem implements FeatureInline {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.Comment;
    }
    /**
     * Gets the entity type of the item. Always {@link EntityType.Comment}, as in .NET.
     *
     * @public
     */
    readonly type: EntityType.Comment = EntityType.Comment;
    private readonly WordDocument: WordDocument;
    private readonly id: number;
    private commentRangeStartValue: CommentRangeStart | undefined;
    private commentRangeEndValue: CommentRangeEnd | undefined;
    private appendItemsValue: boolean = false;
    private commentedBodyPartValue: TextBodyPart | undefined;
    private pendingCommentedItems: ParagraphItem[] = [];
    private detachedValue: boolean = false;
    private characterFormatValue: CharacterFormat | undefined;
    /**
     * Supported `w:rPr` from the elevated reference run (or authoring default).
     * Not a public wrapper — serialization metadata only (D5/D6).
     */
    private referenceRunFormatting: CommentReferenceRunFormatting | undefined;
    /**
     *  @private
     *
     * @param {WordDocument} WordDocument - The word document.
     * @param {number} commentId - The comment id.
     */
    constructor(WordDocument: WordDocument, commentId: number) {
        super();
        this.WordDocument = WordDocument;
        this.id = commentId;
    }
    /**
     * Comment id matching range markers and {@link CommentReference.commentId}.
     *
     * @private
     */
    get commentId(): number {
        return this.id;
    }
    /**
     * Gets the format options for the comment.
     *
     * @value The CommentFormat instance that represents format options of comment.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(inputBytes);
     *
     * let comment: Comment = document.comments[0];
     *
     * comment.format.user = 'Reviewer';
     * comment.format.userInitials = 'R';
     * comment.format.dateTime = new Date();
     *
     * document.save('Result.docx');
     * ```
     *
     * @public
     */
    get format(): CommentFormat {
        return commentsFor(this.WordDocument).formatFor(this.id);
    }
    /**
     * Gets the text body of the comment. Read-only.
     *
     * @value The Body instance that represents the text body.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(inputBytes);
     *
     * let comment: Comment = document.comments[0];
     * let body: Body = comment.textBody;
     *
     * body.paragraphs[0].text = 'Updated comment text';
     *
     * document.save('Result.docx');
     * ```
     *
     * @public
     */
    get textBody(): Body {
        return commentsFor(this.WordDocument).bodyFor(this.WordDocument, this.id);
    }
    /**
     * Returns the parent comment for the specific comment. Read-only
     *
     * @remarks Returns undefined for top-level comments.
     *
     * ```typescript
     * const comment: Comment = document.comments.itemAt(1)!;
     * if (comment.ancestor !== undefined) {
     *     console.log('Reply to a comment by ' + comment.ancestor.format.user);
     * }
     * ```
     *
     * @returns {Comment | undefined} The parent comment, or undefined for top-level comments.
     *
     * @public
     */
    get ancestor(): Comment | undefined {
        return this.getAncestorComment();
    }
    // Port of WComment.GetAncestorComment: the nearest earlier comment whose last paragraph id is this comment's ParentParaId.
    private getAncestorComment(): Comment | undefined {
        return commentsFor(this.WordDocument).ancestorFor(this.WordDocument, this.id);
    }
    /**
     * Gets the comment range start mark of the comment.
     *
     * The mark is found wherever it sits in the paragraph items, including content that came from `w:bdo`.
     * Internal setter in .NET (`WComment.CommentRangeStart`).
     *
     * @returns {CommentRangeStart | undefined} The range start mark, or undefined when there is none.
     * @public
     */
    get commentRangeStart(): CommentRangeStart | undefined {
        if (this.commentRangeStartValue !== undefined) {
            return this.commentRangeStartValue;
        }
        for (const paragraph of mainStoryParagraphs(this.WordDocument)) {
            for (const item of paragraph.items) {
                if (item instanceof CommentRangeStart && item.commentId === this.id) {
                    item.comment = this;
                    return item;
                }
            }
        }
        return undefined;
    }
    set commentRangeStart(value: CommentRangeStart | undefined) {
        this.commentRangeStartValue = value;
    }
    /**
     * Gets the comment range end mark of the comment.
     * Internal setter in .NET (`WComment.CommentRangeEnd`).
     *
     * @returns {CommentRangeEnd | undefined} The range end mark, or undefined when there is none.
     * @public
     */
    get commentRangeEnd(): CommentRangeEnd | undefined {
        if (this.commentRangeEndValue !== undefined) {
            return this.commentRangeEndValue;
        }
        for (const paragraph of mainStoryParagraphs(this.WordDocument)) {
            for (const item of paragraph.items) {
                if (item instanceof CommentRangeEnd && item.commentId === this.id) {
                    item.comment = this;
                    return item;
                }
            }
        }
        return undefined;
    }
    set commentRangeEnd(value: CommentRangeEnd | undefined) {
        this.commentRangeEndValue = value;
    }
    /**
     * Gets the child elements of the comment (the items of {@link Comment.textBody}). Read-only.
     *
     * @returns {BodyItemCollection} The collection of child elements.
     * @public
     */
    get childEntities(): BodyItemCollection {
        return this.textBody.items;
    }
    /**
     * Gets a value indicating whether to append commented items to the document.
     * Internal in .NET (`WComment.AppendItems`).
     *
     * @returns {boolean} True when the commented items are held by the comment until they are appended.
     * @default false
     * @public
     */
    get appendItems(): boolean {
        return this.appendItemsValue;
    }
    /**
     * Gets the text body part that was passed to {@link Comment.replaceCommentedItems}.
     * Internal in .NET (`WComment.CommentedBodyPart`).
     *
     * @returns {TextBodyPart | undefined} The body part, or undefined.
     * @public
     */
    get commentedBodyPart(): TextBodyPart | undefined {
        return this.commentedBodyPartValue;
    }
    /**
     * Gets or sets a value that specifies whether the comment is detached (cloned or removed) from the comments.
     * Internal in .NET (`WComment.IsDetached`). A comment that is attached to a paragraph is never detached.
     *
     * @returns {boolean} True for a detached comment.
     * @default false
     * @public
     */
    get isDetached(): boolean {
        return this.detachedValue && this.ownerParagraph === undefined;
    }
    set isDetached(value: boolean) {
        this.detachedValue = value;
    }
    /**
     * Gets or sets the character format of the comment reference run.
     * Internal in .NET (`WComment.CharacterFormat`).
     *
     * @returns {CharacterFormat} The character format.
     * @public
     */
    get characterFormat(): CharacterFormat {
        if (this.characterFormatValue === undefined) {
            this.characterFormatValue = this.newCharacterFormat(this.referenceRunFormatting);
        }
        return this.characterFormatValue;
    }
    set characterFormat(value: CharacterFormat) {
        this.characterFormatValue = value;
    }
    // Character format bound to this comment so that edits are noticed like edits of any other run-level item.
    private newCharacterFormat(snapshot: CharacterFormatSnapshot | undefined): CharacterFormat {
        const created: CharacterFormat = new CharacterFormat({
            notifyCharacterFormatMutation: (): void => {
                if (this.ownerParagraph !== undefined) {
                    this.mutate();
                }
            }
        });
        if (snapshot !== undefined) {
            created.hydrate(snapshot);
        }
        return created;
    }
    /**
     * Gets the `w14:paraId` of the parent comment from commentsExtended (`w15:commentEx/@w15:paraIdParent`),
     * or an empty string for a top-level comment. Internal in .NET (`ParentParaId`).
     *
     * @param {string} value - The parent paragraph id; an empty string clears it.
     * @returns {string} The parent paragraph id.
     * @public
     */
    get parentParaId(): string {
        const entry: CommentEntry | undefined = commentsFor(this.WordDocument).entryFor(this.id);
        const extended: CommentExtended | undefined = entry != null ? entry.extended : undefined;
        const value: string | undefined = extended != null ? extended.parentParaId : undefined;
        return value !== undefined ? value : '';
    }
    set parentParaId(value: string) {
        commentsFor(this.WordDocument).setParentParaId(this.id, value);
    }
    /**
     * Gets a value indicating whether the comment is resolved or not. The default value is false.
     * The setter is internal in .NET (`WComment.Done`).
     *
     * @param {boolean} value - True to resolve the comment.
     * @returns {boolean} True if the comment is resolved; otherwise, false.
     *
     * @remarks This property is only applicable for DOCX format documents.
     *
     * ```typescript
     * const comment: Comment = document.comments.itemAt(0)!;
     * console.log(comment.done); // false
     * ```
     *
     * @default false
     * @public
     */
    set done(value: boolean) {
        commentsFor(this.WordDocument).setDone(this.id, value);
    }
    get done(): boolean {
        let ts335: any; let ts336: any;
        return (
            (ts336 = ((ts335 = commentsFor(this.WordDocument).entryFor(this.id)),
            ts335 == null || ts335.extended == null ? undefined : ts335.extended.isResolved)),
            ts336 != null ? ts336 : false
        );
    }
    /**
     * Gets the collection of items in the paragraph of the comment.
     *
     * @value The paragraph items collection of the comment.
     *
     * @example
     * ```typescript
     * const comment: Comment = document.comments[0];
     * for (const item of comment.commentedItems) {
     *     console.log(item instanceof TextRange ? item.text : 'non-text item');
     * }
     * ```
     *
     * @returns {ReadonlyArray<ParagraphItem>} The items covered by the comment range.
     *
     * @public
     */
    get commentedItems(): ReadonlyArray<ParagraphItem> {
        const items: ParagraphItem[] = [];
        for (const segment of locateCommentRange(this.WordDocument, this.id)) {
            items.push(...commentedItemsOfSegment(segment));
        }
        return items.length === 0 && this.pendingCommentedItems.length > 0 ? this.pendingCommentedItems.slice() : items;
    }
    /**
     * Removes the items in the comment.
     *
     * @returns {void} Nothing is returned.
     *
     * @example
     * ```typescript
     * const comment: Comment = document.comments.itemAt(0)!;
     * comment.removeCommentedItems();
     * console.log(comment.commentedItems.length); // 0
     * ```
     *
     * @returns {void} Nothing is returned.
     *
     * @public
     */
    removeCommentedItems(): void {
        if (this.appendItemsValue) {
            this.pendingCommentedItems = [];
            this.commentedBodyPartValue = undefined;
            return;
        }
        for (const segment of locateCommentRange(this.WordDocument, this.id)) {
            for (const item of commentedItemsOfSegment(segment)) {
                segment.paragraph.items.remove(item);
            }
        }
    }
    /**
     * Adds the paragraph item to the commented items.
     *
     * @param {ParagraphItem} item - The paragraph item.
     * @returns {void} Nothing is returned.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(inputBytes);
     *
     * let paragraph: Paragraph = document.lastSection.paragraphs[0];
     * let textRange: ParagraphItem = paragraph.items[0];
     *
     * let comment: Comment = paragraph.appendComment('Review comment');
     * comment.format.user = 'Peter';
     * comment.addCommentedItem(textRange);
     *
     * document.save('Result.docx');
     * ```
     *
     * @public
     */
    addCommentedItem(item: ParagraphItem): void {
        if (item instanceof CommentRangeStart || item instanceof CommentRangeEnd || item instanceof Comment ||
            (item instanceof FeatureRunParagraphItem && item.value instanceof CommentReference)) {
            throw new DocxError('content/unsupported', 'Comment markers and references cannot be added as commented items');
        }
        const segments: CommentRangeSegment[] = locateCommentRange(this.WordDocument, this.id);
        if (segments.length > 0) {
            this.addToExistingRange(segments[segments.length - 1], item);
            return;
        }
        this.createRangeAround(item);
    }
    private addToExistingRange(last: CommentRangeSegment, item: ParagraphItem): void {
        const owner: Paragraph | undefined = item.ownerParagraph;
        if (owner === undefined && item.owner === undefined) {
            last.paragraph.items.insert(last.to, item);
            return;
        }
        if (owner !== last.paragraph) {
            // The item cannot be reused from another owner: insert a copy.
            last.paragraph.items.insert(last.to, item.clone());
            return;
        }
        const at: number = last.paragraph.items.indexOf(item);
        if (at >= last.from && at < last.to) {
            return;
        }
        // Reuse the item: move it to the end of the range.
        last.paragraph.items.insert(at < last.from ? last.to : last.to + 1, item);
    }
    private createRangeAround(item: ParagraphItem): void {
        let target: ParagraphItem = item;
        let host: Paragraph | undefined = item.ownerParagraph;
        if (host === undefined && item.owner !== undefined) {
            target = item.clone();
        }
        if (host !== undefined) {
            assertCommentStoryAllowed(host);
            const at: number = host.items.indexOf(target);
            host.items.insert(at + 1, new CommentRangeEnd(this.id));
            host.items.insert(at, new CommentRangeStart(this.id));
            return;
        }
        for (const paragraph of mainStoryParagraphs(this.WordDocument)) {
            const referenceAt: number = paragraph.items.indexOf(this);
            if (referenceAt === -1) {
                continue;
            }
            host = paragraph;
            paragraph.items.insert(referenceAt, new CommentRangeStart(this.id));
            paragraph.items.insert(referenceAt + 1, target);
            paragraph.items.insert(referenceAt + 2, new CommentRangeEnd(this.id));
            return;
        }
        throw new DocxError('content/unknown-comment', `Comment id ${String(this.id)} is not in the document`);
    }
    /**
     * Replace the contents of the comment with the specified text.
     *
     * When the comment has no range, the text is held by the comment (see {@link Comment.appendItems}) and a
     * text that contains a paragraph break gets a range around the comment, as in .NET.
     *
     * @param {string} text - The string that specifies the text to replace.
     * @returns {void} Nothing is returned.
     *
     * @example
     * ```typescript
     * const comment: Comment = document.comments.itemAt(0)!;
     * comment.replaceCommentedItems('New commented text');
     * ```
     *
     * @public
     */
    replaceCommentedItems(text: string): void;
    /**
     * Replaces the commented items with the specified text body part.
     *
     * @param {TextBodyPart} textBodyPart - The text body part.
     * @returns {void} Nothing is returned.
     * @public
     */
    replaceCommentedItems(textBodyPart: TextBodyPart): void;
    replaceCommentedItems(source: string | TextBodyPart): void {
        if (typeof source !== 'string') {
            this.removeCommentedItems();
            this.appendItemsValue = true;
            this.commentedBodyPartValue = source;
            this.fillCommItems();
            return;
        }
        const modified: string = this.modifyText(source);
        const range: TextRange = new TextRange(this.WordDocument);
        range.text = source;
        const hasRange: boolean = locateCommentRange(this.WordDocument, this.id).length > 0;
        if (modified.indexOf('\r') !== -1 && !hasRange) {
            this.removeCommentedItems();
            this.appendItemsValue = false;
            this.createRangeAround(range);
            return;
        }
        if (hasRange) {
            const first: CommentRangeSegment = locateCommentRange(this.WordDocument, this.id)[0];
            this.removeCommentedItems();
            this.appendItemsValue = false;
            first.paragraph.items.insert(first.from, range);
            return;
        }
        this.removeCommentedItems();
        this.appendItemsValue = true;
        this.pendingCommentedItems = [range];
    }
    // Port of WComment.ModifyText: CRLF -> CR, LF -> paragraph break character.
    private modifyText(text: string): string {
        return text.replace(/\r\n/g, '\r').replace(/\n/g, '\u0007');
    }
    // Port of WComment.FillCommItems(): the items of every paragraph of the text body part become the commented items.
    private fillCommItems(): void {
        this.pendingCommentedItems = [];
        for (const bodyItem of this.commentedBodyPartValue.bodyItems.toArray()) {
            this.fillCommItemsOf(bodyItem);
        }
    }
    // Port of WComment.FillCommItems(WParagraph) and FillCommItems(WTable).
    private fillCommItemsOf(bodyItem: BodyItem): void {
        if (bodyItem instanceof Paragraph) {
            this.pendingCommentedItems.push(...bodyItem.items.toArray());
            return;
        }
        const table: Table = bodyItem as Table;
        for (const row of table.rows.toArray()) {
            for (const cell of row.cells.toArray()) {
                for (const inner of cell.items.toArray()) {
                    this.fillCommItemsOf(inner);
                }
            }
        }
    }
    /**
     * Removes the items between the first and the last item, including the range marks next to them.
     * Internal in .NET (`WComment.RemoveItemsBetween`).
     *
     * @param {ParagraphItem} firstItem - The first item.
     * @param {ParagraphItem} lastItem - The last item.
     * @returns {void} Nothing is returned.
     * @public
     */
    removeItemsBetween(firstItem: ParagraphItem, lastItem: ParagraphItem): void {
        const firstParagraph: Paragraph | undefined = firstItem.ownerParagraph;
        const lastParagraph: Paragraph | undefined = lastItem.ownerParagraph;
        if (firstParagraph === undefined || lastParagraph === undefined) {
            return;
        }
        const isMark: (item: ParagraphItem | undefined) => boolean = (item: ParagraphItem | undefined): boolean =>
            item instanceof CommentRangeStart || item instanceof CommentRangeEnd;
        const before: ParagraphItem | undefined = firstParagraph.items.toArray()[firstParagraph.items.indexOf(firstItem) - 1];
        if (isMark(before)) {
            firstParagraph.items.remove(before);
        }
        const after: ParagraphItem | undefined = lastParagraph.items.toArray()[lastParagraph.items.indexOf(lastItem) + 1];
        if (isMark(after)) {
            lastParagraph.items.remove(after);
        }
        if (firstItem !== lastItem) {
            if (firstParagraph !== lastParagraph && firstParagraph.owner !== undefined) {
                const body: Body = firstParagraph.owner;
                let next: BodyItem | undefined = body.items.toArray()[body.items.indexOf(firstParagraph) + 1];
                while (next !== undefined && next !== lastParagraph && this.checkTextBody(next)) {
                    body.items.remove(next);
                    next = body.items.toArray()[body.items.indexOf(firstParagraph) + 1];
                }
            }
            let following: ParagraphItem | undefined = firstParagraph.items.toArray()[firstParagraph.items.indexOf(firstItem) + 1];
            while (following !== undefined && following !== lastItem && !(following instanceof Comment)) {
                firstParagraph.items.remove(following);
                following = firstParagraph.items.toArray()[firstParagraph.items.indexOf(firstItem) + 1];
            }
            let preceding: ParagraphItem | undefined = lastParagraph.items.toArray()[lastParagraph.items.indexOf(lastItem) - 1];
            while (preceding !== undefined && preceding !== firstItem && !(preceding instanceof Comment)) {
                lastParagraph.items.remove(preceding);
                preceding = lastParagraph.items.toArray()[lastParagraph.items.indexOf(lastItem) - 1];
            }
            this.removeFirstItem(firstItem, lastItem);
        }
        const owner: Paragraph | undefined = lastItem.ownerParagraph;
        if (owner !== undefined) {
            owner.items.remove(lastItem);
        }
    }
    // Port of WComment.CheckTextBody: false when the body item holds a comment.
    private checkTextBody(item: BodyItem): boolean {
        return item instanceof Paragraph ? this.checkPara(item) : this.checkTable(item as Table);
    }
    // Port of WComment.CheckPara.
    private checkPara(paragraph: Paragraph): boolean {
        return !paragraph.items.some((item: ParagraphItem) => item instanceof Comment);
    }
    // Port of WComment.CheckTable.
    private checkTable(table: Table): boolean {
        for (const row of table.rows.toArray()) {
            for (const cell of row.cells.toArray()) {
                for (const inner of cell.items.toArray()) {
                    if (!this.checkTextBody(inner)) {
                        return false;
                    }
                }
            }
        }
        return true;
    }
    // Port of WComment.RemoveFirstItem.
    private removeFirstItem(firstItem: ParagraphItem, lastItem: ParagraphItem): void {
        const ownerParagraph: Paragraph = firstItem.ownerParagraph;
        const ownerBody: Body | undefined = ownerParagraph.owner;
        const ownerIndex: number = ownerBody !== undefined ? ownerBody.items.indexOf(ownerParagraph) : 0;
        if (ownerIndex > 0) {
            ownerParagraph.items.remove(firstItem);
            return;
        }
        const tableOf: (paragraph: Paragraph) => Table | undefined = (paragraph: Paragraph): Table | undefined => {
            if (!paragraph.isInCell || paragraph.owner === undefined) {
                return undefined;
            }
            const cell: { ownerRowOrUndefined(): { ownerTable: Table } | undefined } =
                paragraph.owner as unknown as { ownerRowOrUndefined(): { ownerTable: Table } | undefined };
            const row: { ownerTable: Table } | undefined = cell.ownerRowOrUndefined();
            return row !== undefined ? row.ownerTable : undefined;
        };
        const ownerTable: Table | undefined = tableOf(ownerParagraph);
        if (ownerTable === undefined) {
            if (ownerParagraph.items.count > 1 || ownerBody === undefined) {
                ownerParagraph.items.remove(firstItem);
            }
            else {
                ownerBody.removeParagraph(ownerParagraph);
            }
            return;
        }
        const lastTable: Table | undefined = tableOf(lastItem.ownerParagraph);
        if (ownerTable !== lastTable && ownerParagraph.owner === ownerTable.rows.toArray()[0].cells.toArray()[0]) {
            const tableBody: Body | undefined = ownerTable.ownerTextBody;
            if (tableBody !== undefined) {
                tableBody.items.remove(ownerTable);
                return;
            }
        }
        ownerParagraph.items.remove(firstItem);
    }
    /**
     * Generates a new paragraph id for the last paragraph of the comment and returns it.
     * Internal in .NET (`WComment.SetNewParaID`).
     *
     * @param {WordDocument} doc - The destination document.
     * @param {Comment} comment - The comment.
     * @returns {string} The new paragraph id (eight hexadecimal digits).
     * @public
     */
    setNewParaID(doc: WordDocument, comment: Comment): string {
        const catalog: CommentsCollection = commentsFor(doc);
        const used: Set<string> = new Set<string>();
        for (const other of catalog.comments(doc)) {
            const otherEntry: CommentEntry | undefined = catalog.entryFor(other.commentId);
            if (otherEntry !== undefined && otherEntry.lastParaId !== undefined) {
                used.add(otherEntry.lastParaId);
            }
        }
        let newParaId: string;
        do {
            newParaId = Math.floor(Math.random() * 0x7FFFFFFF).toString(16).toUpperCase();
            while (newParaId.length < 8) {
                newParaId = '0' + newParaId;
            }
        } while (used.has(newParaId));
        catalog.assignParaId(comment.commentId, newParaId);
        return newParaId;
    }
    /**
     * Sets the parent paragraph id and the resolved state of the comment from the `commentsExtended` rows and
     * returns the paragraph id of the ancestor comment (an empty string when there is none).
     * Internal in .NET (`WComment.SetParentParaIdAndIsResolved`).
     *
     * @param {string[]} paraIdOfComments - The last paragraph ids of all comments.
     * @returns {string} The ancestor paragraph id, or an empty string.
     * @public
     */
    setParentParaIdAndIsResolved(paraIdOfComments: string[]): string {
        const catalog: CommentsCollection = commentsFor(this.WordDocument);
        const entry: CommentEntry | undefined = catalog.entryFor(this.id);
        if (entry !== undefined && entry.extended !== undefined && entry.lastParaId === entry.extended.paraId) {
            this.parentParaId = entry.extended.parentParaId === undefined ? '' : entry.extended.parentParaId;
            this.done = entry.extended.isResolved;
        }
        const parent: string = this.parentParaId;
        if (parent.length === 0 || paraIdOfComments.indexOf(parent) < 0) {
            return '';
        }
        const ancestor: Comment | undefined = this.getAncestorComment();
        if (ancestor === undefined) {
            return '';
        }
        const ancestorEntry: CommentEntry | undefined = catalog.entryFor(ancestor.commentId);
        return ancestorEntry !== undefined && ancestorEntry.lastParaId === parent ? parent : '';
    }
    /**
     * Capture `w:rPr` from the wire group of the featureRun being elevated.
     *
     * @param {WireRunGroup} group - The group.
     * @returns {void} Nothing is returned.
     * @private
     */
    captureReferenceRunFormatting(group: WireRunGroup): void {
        this.referenceRunFormatting = formattingFromWireGroup(group);
        this.characterFormatValue = undefined;
    }
    /**
     * Creates a detached copy bound to the same document and comment id.
     *
     * @returns {Comment} The copy.
     * @private
     */
    clone(): Comment {
        const copy: Comment = new Comment(this.WordDocument, this.id);
        copy.referenceRunFormatting = this.referenceRunFormatting;
        copy.characterFormatValue = this.characterFormatValue === undefined
            ? undefined
            : copy.newCharacterFormat(this.characterFormatValue.clone().snapshot());
        copy.detachedValue = true;
        return copy;
    }
    /**
     * Takes over the reference run formatting of a comment reference imported from another document.
     *
     * @param {Comment} from - The source comment.
     * @returns {void} Nothing is returned.
     * @private
     */
    adoptReferenceFormatting(from: Comment): void {
        this.referenceRunFormatting = from.referenceRunFormatting;
        this.characterFormatValue = from.characterFormatValue === undefined
            ? undefined
            : this.newCharacterFormat(from.characterFormatValue.clone().snapshot());
    }
    /**
     * Default character style for newly authored elevated references.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    applyDefaultReferenceRunStyle(): void {
        if (this.referenceRunFormatting === undefined) {
            this.referenceRunFormatting = emptyReferenceRunFormatting(COMMENT_REFERENCE_STYLE_ID);
        }
    }
    /**
     * Serialize as `w:r` + modeled `w:rPr` + `w:commentReference` (D6). Does not emit a
     * dual legacy leaf for the same elevated occurrence (D10).
     *
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        const base: CommentReferenceRunFormatting =
            this.referenceRunFormatting != null ? this.referenceRunFormatting : emptyReferenceRunFormatting();
        const formatting: CommentReferenceRunFormatting = this.characterFormatValue === undefined
            ? base
            : { ...base, ...this.characterFormatValue.snapshot() };
        return serializeElevatedCommentReference(this.id, formatting);
    }
}
/**
 * @private
 */
interface CommentEntry {
    readonly commentId: number;
    readonly format: CommentFormat;
    /** Single source of truth for the comment body (`w:comment` block children). */
    readonly body: Body;
    readonly preservedXml: OpenXmlElement | undefined;
    /**
     * Last body paragraph `w14:paraId` when known (from the Comments part body).
     * Used to join `commentsExtended` `commentEx/@paraId`.
     */
    lastParaId: string | undefined;
    /** Joined `commentsExtended` row, when present. */
    extended: CommentExtended | undefined;
}
/**
 * @private
 */
interface CommentsPartState {
    readonly partName: PartName;
    readonly relationshipId: RelationshipId;
    readonly relationshipType: string;
    readonly rootExtra: Pick<OpenXmlElement, 'attributes' | 'namespaceDeclarations'>;
    entries: CommentEntry[];
    dirty: boolean;
    pendingRelationship: OpcRelationship | undefined;
}
function optionalNonEmptyAttribute(value: string | undefined): string | undefined {
    return value !== undefined && value.length > 0 ? value : undefined;
}
function serializeCommentsPart(state: CommentsPartState): Uint8Array {
    const children: OpenXmlElement[] = [];
    for (const entry of state.entries) {
        if (entry.preservedXml !== undefined) {
            children.push(entry.preservedXml);
            continue;
        }
        const attributes: OpenXmlAttribute[] = [wmlAttr('id', String(entry.commentId)), wmlAttr('author', entry.format.user)];
        const initials: string = optionalNonEmptyAttribute(entry.format.userInitials);
        if (initials !== undefined) {
            attributes.push(wmlAttr('initials', initials));
        }
        const date: string = optionalNonEmptyAttribute(entry.format.dateAttribute());
        if (date !== undefined) {
            attributes.push(wmlAttr('date', date));
        }
        children.push(wmlElement('comment', {
            attributes,
            children: serializeBodyBlocks(entry.body.rawBlocks())
        }));
    }
    const root: OpenXmlElement = wmlElement('comments', {
        attributes: state.rootExtra.attributes,
        namespaceDeclarations: closePartNamespaces(state.rootExtra.namespaceDeclarations.length > 0
            ? state.rootExtra.namespaceDeclarations
            : [{ prefix: 'w', namespaceUri: WML }], children, state.rootExtra.attributes),
        children
    });
    return utf8.encode(serializeXml(root));
}
function parseCommentsPart(part: PackagePart, relationship: OpcRelationship): CommentsPartState | undefined {
    const root: OpenXmlElement = parseXml(utf8Decoder.decode(part.data));
    if (!isWml(root, 'comments')) {
        return undefined;
    }
    const entries: CommentEntry[] = [];
    for (const child of elementChildren(root)) {
        if (!isWml(child, 'comment')) {
            continue;
        }
        const commentId: number = parseCommentId(wmlAttribute(child, 'id'));
        const author: string = wmlAttribute(child, 'author');
        const initials: string = optionalNonEmptyAttribute(wmlAttribute(child, 'initials'));
        const date: string = optionalNonEmptyAttribute(wmlAttribute(child, 'date'));
        if (commentId === undefined || author === undefined || author.length === 0) {
            entries.push({
                commentId: commentId != null ? commentId : -1,
                format: new CommentFormat().load(author != null ? author : '', initials, date),
                body: new Body(undefined, []),
                preservedXml: child,
                lastParaId: undefined,
                extended: undefined
            });
            continue;
        }
        const blocks: BlockContent[] = parseBodyBlocks(child.children, detachedCommentParseContext);
        entries.push({
            commentId,
            format: new CommentFormat().load(author, initials, date),
            body: new Body(undefined, blocks),
            preservedXml: undefined,
            lastParaId: lastParagraphParaId(blocks),
            extended: undefined
        });
    }
    return {
        partName: part.name,
        relationshipId: relationship.id,
        relationshipType: relationship.type,
        rootExtra: {
            attributes: root.attributes,
            namespaceDeclarations: learnNamespaceDeclarations(root.namespaceDeclarations).length > 0
                ? root.namespaceDeclarations
                : [{ prefix: 'w', namespaceUri: WML }]
        },
        entries,
        dirty: false,
        pendingRelationship: undefined
    };
}
function allocatePartName(used: ReadonlySet<string>): PartName {
    const primary: PartName = partName('/word/comments.xml');
    if (!used.has(partNameKey(primary))) {
        return primary;
    }
    let index: number = 2;
    while (used.has(partNameKey(partName(`/word/comments${String(index)}.xml`)))) {
        index += 1;
    }
    return partName(`/word/comments${String(index)}.xml`);
}
function allocateCommentId(entries: ReadonlyArray<CommentEntry>, WordDocument: WordDocument): number {
    const used: Set<number> = new Set<number>();
    for (const entry of entries) {
        if (entry.commentId >= 0) {
            used.add(entry.commentId);
        }
    }
    for (const paragraph of mainStoryParagraphs(WordDocument)) {
        collectCommentIdsInParagraph(paragraph, used);
    }
    let candidate: number = 0;
    while (used.has(candidate)) {
        candidate += 1;
    }
    return candidate;
}
function collectCommentIdsInParagraph(paragraph: Paragraph, used: Set<number>): void {
    for (const inline of paragraph.items) {
        if (
            inline instanceof CommentRangeStart ||
            inline instanceof CommentRangeEnd ||
            inline instanceof Comment
        ) {
            used.add(inline.commentId);
            continue;
        }
        if (
            inline instanceof FeatureRunParagraphItem &&
            inline.value instanceof CommentReference
        ) {
            used.add(inline.value.commentId);
        }
    }
}
function isModeledElevatableComment(catalog: CommentsCollection, commentId: number): boolean {
    const entry: CommentEntry = catalog.entryFor(commentId);
    return entry !== undefined && entry.preservedXml === undefined;
}
function isElevatableCommentReferenceItem(
    item: ParagraphItem,
    catalog: CommentsCollection,
    elevatedIds: ReadonlySet<number>
): item is FeatureRunParagraphItem & { value: CommentReference } {
    return (
        item instanceof FeatureRunParagraphItem &&
        item.value instanceof CommentReference &&
        isModeledElevatableComment(catalog, item.value.commentId) &&
        !elevatedIds.has(item.value.commentId)
    );
}
/**
 * Elevate modeled main-story `w:commentReference` featureRun items to live
 * {@link Comment} featureInlines. Parse already flattens each `w:r` child into
 * sibling paragraph items sharing a {@link WireRunGroup}, so residual siblings
 * stay in place without cloning runs.
 *
 * @param {WordDocument} WordDocument - The word document.
 * @param {Paragraph} paragraph - The paragraph.
 * @param {CommentsCollection} catalog - The catalog.
 * @param {Set<number>} elevatedIds - The elevated ids.
 * @returns {boolean} The result.
 */
function elevateCommentReferencesInParagraph(
    WordDocument: WordDocument,
    paragraph: Paragraph,
    catalog: CommentsCollection,
    elevatedIds: Set<number>
): boolean {
    const nextItems: ParagraphItem[] = [];
    let changed: boolean = false;
    // Use storage wrappers (snapshot), not projected public leaves — projected
    // Picture/Shape values are not ParagraphItems and have no attach().
    const stored: ParagraphItem[] = paragraph.snapshot().items;
    for (const item of stored) {
        if (!isElevatableCommentReferenceItem(item, catalog, elevatedIds)) {
            nextItems.push(item);
            continue;
        }
        const commentId: number = item.value.commentId;
        const comment: Comment = catalog.commentInstanceFor(WordDocument, commentId);
        comment.captureReferenceRunFormatting(item.wireGroup);
        elevatedIds.add(commentId);
        changed = true;
        nextItems.push(comment);
    }
    if (!changed) {
        return false;
    }
    paragraph.hydrate({
        ...paragraph.snapshot(),
        items: nextItems
    });
    return true;
}
/**
 * Elevate modeled comment references across the main story.
 *
 * @param {WordDocument} WordDocument - The word document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function elevateCommentReferencesInDocument(WordDocument: WordDocument): void {
    const catalog: CommentsCollection = commentsFor(WordDocument);
    catalog.elevateMainStoryReferences(WordDocument);
}
/**
 * Type guard: paragraph feature-inline value is an elevated {@link Comment}.
 *
 * @param {ParagraphItem} inline - The inline.
 * @returns {Object} The result.
 * @private
 */
export function isCommentInline(
    inline: ParagraphItem
): inline is Comment {
    return inline instanceof Comment;
}
/**
 * Comments part linked from the Main WordDocument.
 *
 * @private
 */
export class CommentsCollection implements FeatureMultiPackagePart {
    private state: CommentsPartState | undefined;
    private readonly extensionParts: CommentExtensionParts;
    /** Interned live Comment views keyed by comment id (per collection / WordDocument). */
    private readonly commentViews: Map<number, Comment> = new Map<number, Comment>();
    /** Pending `commentEx/@done` writes keyed by last body paragraph paraId. */
    /**
     *  @private
     *
     * @param {CommentsPartState | undefined} state - The state.
     * @param {CommentExtensionParts} extensionParts - The extension parts.
     */
    constructor(state: CommentsPartState | undefined, extensionParts: CommentExtensionParts) {
        this.state = state;
        this.extensionParts = extensionParts;
    }
    /**
     * MS-DOCX comment extension metadata discovered from Main WordDocument relationships.
     *
     * @returns {CommentExtensionParts} The result.
     * @private
     */
    extensions(): CommentExtensionParts {
        return this.extensionParts;
    }
    /**
     * Main-story `commentReference` → elevated {@link Comment} (D14).
     *
     * Invoked from {@link WordDocument.fromPackage} via duck-typed `afterMainDocumentLoad`
     * so core/document does not value-import this module (avoids Paragraph TDZ cycles).
     *
     * @param {WordDocument} WordDocument - The word document.
     * @returns {void} Nothing is returned.
     * @private
     */
    elevateMainStoryReferences(WordDocument: WordDocument): void {
        const elevatedIds: Set<number> = new Set<number>();
        for (const paragraph of mainStoryParagraphs(WordDocument)) {
            elevateCommentReferencesInParagraph(WordDocument, paragraph, this, elevatedIds);
        }
    }
    /**
     * Post-load hook for {@link WordDocument.fromPackage} (duck-typed on feature parts).
     *
     * @param {WordDocument} WordDocument - The word document.
     * @returns {void} Nothing is returned.
     * @private
     */
    afterMainDocumentLoad(WordDocument: WordDocument): void {
        this.elevateMainStoryReferences(WordDocument);
    }
    /**
     * Interned live {@link Comment} for a modeled comment id.
     *
     * @param {WordDocument} WordDocument - The word document.
     * @param {number} commentId - The comment id.
     * @returns {Comment} The result.
     * @private
     */
    commentInstanceFor(WordDocument: WordDocument, commentId: number): Comment {
        const existing: Comment = this.commentViews.get(commentId);
        if (existing !== undefined) {
            return existing;
        }
        const created: Comment = new Comment(WordDocument, commentId);
        this.commentViews.set(commentId, created);
        return created;
    }
    /**
     * @returns {ReadonlyArray<string>} The relationship ids reserved by a not yet saved comments part.
     * @private
     */
    pendingRelationshipIds(): ReadonlyArray<string> {
        const pending: OpcRelationship | undefined = this.state == null ? undefined : this.state.pendingRelationship;
        return pending === undefined ? [] : [pending.id];
    }
    /**
     * @returns {boolean} The result.
     * @private
     */
    isDirty(): boolean {
        return (
            (this.state == null ? undefined : this.state.dirty) === true ||
            (this.state == null ? undefined : this.state.pendingRelationship) !== undefined ||
            this.extensionParts.commentsEx.isDirty()
        );
    }
    /**
     *  @private
     *
     * @param {OpcPackage} pkg - The pkg.
     * @param {PartName} mainPartName - The main part name.
     * @returns {OpcPackage} The result.
     */
    applyToPackage(pkg: OpcPackage, mainPartName: PartName): OpcPackage {
        const withDone: OpcPackage = this.extensionParts.commentsEx.applyToPackage(pkg, mainPartName);
        const part: CommentsPartState = this.state;
        if (part === undefined || (!part.dirty && part.pendingRelationship === undefined)) {
            return withDone;
        }
        pkg = withDone;
        const data: Uint8Array = serializeCommentsPart(part);
        const rel: OpcRelationship =
            part.pendingRelationship != null
                ? part.pendingRelationship
                : relationshipsForPart(pkg, mainPartName).items.find((item: OpcRelationship) => item.id === part.relationshipId);
        const next: OpcPackage = replaceOrAddPackagePart(pkg, mainPartName, part.partName, COMMENTS_CONTENT_TYPE, data, rel);
        part.dirty = false;
        part.pendingRelationship = undefined;
        return next;
    }
    /**
     *  @private
     *
     * @param {ReadonlySet<string>} usedRelIds - The used rel ids.
     * @param {ReadonlySet<string>} usedPartNames - The used part names.
     * @returns {CommentsPartState} The result.
     */
    ensurePart(usedRelIds: ReadonlySet<string>, usedPartNames: ReadonlySet<string>): CommentsPartState {
        if (this.state !== undefined) {
            return this.state;
        }
        const partNameValue: PartName = allocatePartName(usedPartNames);
        const relId: RelationshipId = allocateRelationshipId(usedRelIds);
        const created: CommentsPartState = {
            partName: partNameValue,
            relationshipId: relId,
            relationshipType: COMMENTS_RELATIONSHIP_TYPE,
            rootExtra: {
                attributes: [],
                namespaceDeclarations: [{ prefix: 'w', namespaceUri: WML }]
            },
            entries: [],
            dirty: true,
            pendingRelationship: {
                id: relId,
                type: COMMENTS_RELATIONSHIP_TYPE,
                target: relativeTarget(partNameValue),
                extraAttributes: [],
                children: []
            }
        };
        this.state = created;
        return created;
    }
    /**
     * Allocate a new modeled comment entry (unique id) and mark the part dirty.
     *
     * @param {WordDocument} WordDocument - Owning WordDocument (id allocation scans main-story markers).
     * @param {string} author - `w:author` (may be empty string).
     * @param {string} commentText - Initial body text (first paragraph / first run).
     * @param {string} date - Optional `w:date` (ST_DateTime string); empty/omitted → attribute absent.
     * @param {string} initials - Optional `w:initials`; empty/omitted → attribute absent.
     * @returns {number} The result.
     * @private
     */
    addEntry(WordDocument: WordDocument, author: string, commentText: string, date?: string, initials?: string): number {
        const part: CommentsPartState = this.state;
        if (part === undefined) {
            throw new DocxError('content/unknown-comment', 'Comments part is not loaded');
        }
        const commentId: number = allocateCommentId(part.entries, WordDocument);
        part.entries = [
            ...part.entries,
            {
                commentId,
                format: new CommentFormat().load(author, optionalNonEmptyAttribute(initials), optionalNonEmptyAttribute(date)),
                body: new Body(WordDocument, blocksWithSimpleText(commentText)),
                preservedXml: undefined,
                lastParaId: undefined,
                extended: undefined
            }
        ];
        part.dirty = true;
        return commentId;
    }
    /**
     * Copies comment entries of another document into this one under fresh comment ids.
     *
     * Copies the format, the body, the resolved flag and (when the source has a `commentsExtended`
     * row) the extended row with its parent link, as long as the parent is imported too.
     *
     * @param {WordDocument} WordDocument - The document that owns this collection.
     * @param {CommentsCollection} source - The collection of the document the comments came from.
     * @param {ReadonlyArray<number>} sourceIds - The source comment ids to copy.
     * @returns {Map<number, number>} Source comment id to new comment id.
     * @private
     */
    importEntries(WordDocument: WordDocument, source: CommentsCollection, sourceIds: ReadonlyArray<number>): Map<number, number> {
        const mapped: Map<number, number> = new Map<number, number>();
        const imported: Array<{ entry: CommentEntry; sourceEntry: CommentEntry }> = [];
        for (const sourceId of sourceIds) {
            const sourceEntry: CommentEntry = source.entryFor(sourceId);
            if (sourceEntry === undefined || sourceEntry.preservedXml !== undefined) {
                continue;
            }
            const part: CommentsPartState = this.ensurePart(usedRelationshipIds(WordDocument), usedPartNameKeys(WordDocument));
            const commentId: number = allocateCommentId(part.entries, WordDocument);
            const blocks: BlockContent[] = sourceEntry.body.clone().rawBlocks().slice();
            const entry: CommentEntry = {
                commentId,
                format: sourceEntry.format.clone(),
                body: new Body(WordDocument, blocks),
                preservedXml: undefined,
                lastParaId: lastParagraphParaId(blocks),
                extended: undefined
            };
            part.entries = [...part.entries, entry];
            part.dirty = true;
            mapped.set(sourceId, commentId);
            imported.push({ entry, sourceEntry });
        }
        const importedParaIds: Set<string> = new Set<string>();
        for (const item of imported) {
            if (item.sourceEntry.extended !== undefined && item.entry.lastParaId !== undefined) {
                importedParaIds.add(item.entry.lastParaId);
            }
        }
        const commentsEx: CommentsExCollection = this.extensionParts.commentsEx;
        for (const { entry, sourceEntry } of imported) {
            const sourceRow: CommentExtended = sourceEntry.extended;
            // A row with this paraId already in the destination would be ambiguous; leave it untouched.
            if (sourceRow === undefined || entry.lastParaId === undefined || commentsEx.findByParaId(entry.lastParaId) !== undefined) {
                continue;
            }
            const row: CommentExtended = commentsEx.add(entry.lastParaId);
            row.isResolved = sourceRow.isResolved;
            if (sourceRow.parentParaId !== undefined && importedParaIds.has(sourceRow.parentParaId)) {
                row.parentParaId = sourceRow.parentParaId;
            }
            entry.extended = row;
        }
        return mapped;
    }
    /**
     *  @private
     *
     * @param {number} commentId - The comment id.
     * @returns {CommentEntry | undefined} The result.
     */
    entryFor(commentId: number): CommentEntry | undefined {
        return (this.state == null ? undefined : this.state.entries).find((entry: CommentEntry) => entry.commentId === commentId);
    }
    /**
     * Resolve parent comment via reverse scan on prior Comments part entries.
     *
     * @param {WordDocument} WordDocument - The word document.
     * @param {number} commentId - The comment id.
     * @returns {Comment | undefined} The result.
     * @private
     */
    ancestorFor(WordDocument: WordDocument, commentId: number): Comment | undefined {
        const part: CommentsPartState = this.state;
        if (part === undefined) {
            return undefined;
        }
        const index: number = part.entries.findIndex((entry: CommentEntry) => entry.commentId === commentId);
        if (index < 0) {
            return undefined;
        }
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
        const extended: CommentExtended = part.entries[index] == null ? undefined : part.entries[index].extended;
        const parentParaId: string = extended == null ? undefined : extended.parentParaId;
        if (parentParaId === undefined || parentParaId.length === 0) {
            return undefined;
        }
        for (let prior: number = index - 1; prior >= 0; prior -= 1) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
            const candidate: CommentEntry = part.entries[prior];
            if (candidate === undefined || candidate.preservedXml !== undefined) {
                continue;
            }
            if (candidate.lastParaId === parentParaId) {
                return this.commentInstanceFor(WordDocument, candidate.commentId);
            }
        }
        return undefined;
    }
    /**
     * Modeled comment ids in Comments part order (opaque preserved entries omitted).
     *
     * @returns {ReadonlyArray<number>} The result.
     * @private
     */
    commentIds(): ReadonlyArray<number> {
        if (this.state === undefined) {
            return [];
        }
        const ids: number[] = [];
        for (const entry of this.state.entries) {
            if (entry.preservedXml !== undefined) {
                continue;
            }
            ids.push(entry.commentId);
        }
        return ids;
    }
    /**
     * Live {@link Comment} views for every modeled Comments part entry, in part order.
     *
     * Each id is interned: repeated collection / lookup APIs return the same instance.
     *
     * @param {WordDocument} WordDocument - The word document.
     * @returns {ReadonlyArray<Comment>} The result.
     * @private
     */
    comments(WordDocument: WordDocument): ReadonlyArray<Comment> {
        return this.commentIds().map((commentId: number) => this.commentInstanceFor(WordDocument, commentId));
    }
    /**
     * Body paragraphs of a modeled comment, when present.
     *
     * @param {number} commentId - The comment id.
     * @returns {ReadonlyArray<Paragraph>} The result.
     * @private
     */
    paragraphsFor(commentId: number): ReadonlyArray<Paragraph> {
        const entry: CommentEntry = this.entryFor(commentId);
        if (entry === undefined || entry.preservedXml !== undefined) {
            return [];
        }
        const paragraphs: Paragraph[] = [];
        for (const block of entry.body.rawBlocks()) {
            if (block.type === 'paragraph') {
                paragraphs.push(block.paragraph);
            }
        }
        return paragraphs;
    }
    /**
     * Bodies of the modeled comments, without marking the part as edited.
     *
     * @param {WordDocument} document - The owning document.
     * @returns {Body[]} The bodies.
     * @private
     */
    chunkBodies(document: WordDocument): Body[] {
        return this.state === undefined ? [] : this.state.entries
            .filter((entry: CommentEntry): boolean => entry.preservedXml === undefined)
            .map((entry: CommentEntry): Body => {
                entry.body.setOwningDocument(document);
                return entry.body;
            });
    }
    /**
     * Part that stores the given comment body.
     *
     * @param {Body} body - The comment body.
     * @returns {PartName | undefined} The part name, or `undefined` when the body is not a loaded comment body.
     * @private
     */
    partNameForBody(body: Body): PartName | undefined {
        if (this.state !== undefined && this.state.entries.some((entry: CommentEntry): boolean => entry.body === body)) {
            return this.state.partName;
        }
        return undefined;
    }
    /**
     * Marks the comments part as edited, so it is written back on save.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    markChanged(): void {
        if (this.state !== undefined) {
            this.state.dirty = true;
        }
    }
    /**
     * @param {WordDocument} document - The document.
     * @param {number} commentId - The comment id.
     * @returns {Body} The live comment body (empty detached body for opaque entries).
     * @private
     */
    bodyFor(document: WordDocument, commentId: number): Body {
        const entry: CommentEntry = this.entryFor(commentId);
        if (entry === undefined || entry.preservedXml !== undefined || this.state === undefined) {
            return new Body(document, []);
        }
        entry.body.setOwningDocument(document);
        this.state.dirty = true;
        return entry.body;
    }
    /**
     * @param {number} commentId - The comment id.
     * @returns {CommentFormat} The live format (a detached one for opaque entries).
     * @private
     */
    formatFor(commentId: number): CommentFormat {
        const entry: CommentEntry = this.entryFor(commentId);
        if (entry === undefined || entry.preservedXml !== undefined || this.state === undefined) {
            return new CommentFormat();
        }
        this.state.dirty = true;
        return entry.format;
    }
    /**
     *  @private
     *
     * @param {number} commentId - The comment id.
     * @returns {string | undefined} The result.
     */
    textFor(commentId: number): string | undefined {
        const entry: CommentEntry = this.entryFor(commentId);
        if (entry === undefined || entry.preservedXml !== undefined) {
            return undefined;
        }
        return firstParagraphText(entry.body.rawBlocks());
    }
    /**
     * Records a `done` change for a modeled comment; written to `commentsExtended` on save.
     *
     * @param {number} commentId - The comment id.
     * @param {boolean} value - The done flag.
     * @returns {void} Nothing is returned.
     * @private
     */
    setDone(commentId: number, value: boolean): void {
        const entry: CommentEntry = this.entryFor(commentId);
        if (entry === undefined || entry.preservedXml !== undefined) {
            throw new DocxError('content/unknown-comment', `Comment id ${String(commentId)} has no modeled entry`);
        }
        if (entry.lastParaId === undefined) {
            throw new DocxError('content/unsupported', 'Comment done state needs a w14:paraId on the last comment body paragraph');
        }
        if (entry.extended === undefined) {
            entry.extended = this.extensionParts.commentsEx.add(entry.lastParaId);
        }
        entry.extended.isResolved = value;
    }
    /**
     * Sets the parent paragraph id of a modeled comment; written to `commentsExtended` on save.
     *
     * @param {number} commentId - The comment id.
     * @param {string} value - The parent paragraph id; an empty string clears it.
     * @returns {void} Nothing is returned.
     * @private
     */
    setParentParaId(commentId: number, value: string): void {
        const entry: CommentEntry = this.entryFor(commentId);
        if (entry === undefined || entry.preservedXml !== undefined) {
            throw new DocxError('content/unknown-comment', `Comment id ${String(commentId)} has no modeled entry`);
        }
        if (entry.lastParaId === undefined) {
            throw new DocxError('content/unsupported', 'Comment parent needs a w14:paraId on the last comment body paragraph');
        }
        if (entry.extended === undefined) {
            entry.extended = this.extensionParts.commentsEx.add(entry.lastParaId);
        }
        entry.extended.parentParaId = value.length === 0 ? undefined : value;
        const resolved: boolean = entry.extended.isResolved;
        entry.extended.isResolved = resolved;
    }
    /**
     * Replaces the last body paragraph id of a modeled comment and the id of its `commentsExtended` row.
     *
     * @param {number} commentId - The comment id.
     * @param {string} paraId - The new paragraph id.
     * @returns {void} Nothing is returned.
     * @private
     */
    assignParaId(commentId: number, paraId: string): void {
        const entry: CommentEntry = this.entryFor(commentId);
        if (entry === undefined || entry.preservedXml !== undefined) {
            throw new DocxError('content/unknown-comment', `Comment id ${String(commentId)} has no modeled entry`);
        }
        const blocks: ReadonlyArray<BlockContent> = entry.body.rawBlocks();
        for (let index: number = blocks.length - 1; index >= 0; index -= 1) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter); not a user-controlled property name
            const block: BlockContent = blocks[index];
            if (block !== undefined && block.type === 'paragraph') {
                block.paragraph.paraId = paraId;
                break;
            }
        }
        entry.lastParaId = paraId;
        if (this.state !== undefined) {
            this.state.dirty = true;
        }
        if (entry.extended !== undefined) {
            this.extensionParts.commentsEx.updateParaId(entry.extended, paraId);
        }
    }
    /**
     * Ids of modeled replies (transitive) of a comment: entries whose `parentParaId`
     * equals the last body paragraph paraId of the comment (.NET `CommentsCollection.Remove`).
     *
     * @param {number} commentId - The comment id.
     * @returns {number[]} Reply ids in part order.
     * @private
     */
    replyIdsOf(commentId: number): number[] {
        const result: number[] = [];
        if (this.state === undefined) {
            return result;
        }
        const queue: CommentEntry[] = [];
        const root: CommentEntry = this.entryFor(commentId);
        if (root !== undefined) {
            queue.push(root);
        }
        while (queue.length > 0) {
            const current: CommentEntry = queue.shift();
            if (current.lastParaId === undefined) {
                continue;
            }
            for (const candidate of this.state.entries) {
                if (candidate.preservedXml === undefined && candidate.extended != null &&
                candidate.extended.parentParaId === current.lastParaId &&
                    candidate.commentId !== commentId && result.indexOf(candidate.commentId) < 0) {
                    result.push(candidate.commentId);
                    queue.push(candidate);
                }
            }
        }
        return result;
    }
    /**
     *  @private
     *
     * @param {number} commentId - The comment id.
     * @returns {void} Nothing is returned.
     */
    removeEntry(commentId: number): void {
        const part: CommentsPartState = this.state;
        if (part === undefined) {
            throw new DocxError('content/unknown-comment', 'Comments part is not loaded');
        }
        const next: CommentEntry[] = part.entries.filter((entry: CommentEntry) => entry.commentId !== commentId);
        if (next.length === part.entries.length) {
            throw new DocxError('content/unknown-comment', `Comment id ${String(commentId)} is not in this WordDocument`);
        }
        part.entries = next;
        this.commentViews.delete(commentId);
        part.dirty = true;
    }
}
/**
 * Read `w14:paraId` (Word 2010) from paragraph OpenXml attributes.
 * follows the standard behaviour.
 *
 * @param {ReadonlyArray<OpenXmlAttribute>} attributes - The attributes.
 * @returns {string | undefined} The result.
 */
function paragraphParaIdFromAttributes(attributes: ReadonlyArray<OpenXmlAttribute>): string | undefined {
    const found: OpenXmlAttribute = attributes.find((attribute: OpenXmlAttribute) => attribute.localName === 'paraId' &&
        (attribute.namespaceUri === WORDML_2010_NAMESPACE ||
            attribute.namespaceUri === '' ||
            attribute.prefix === 'w14'));
    const value: string = found == null ? undefined : found.value;
    return value !== undefined && value.length > 0 ? value : undefined;
}
function lastParagraphParaId(blocks: ReadonlyArray<BlockContent>): string | undefined {
    for (let index: number = blocks.length - 1; index >= 0; index -= 1) {
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
        const block: BlockContent = blocks[index];
        // TS 3.3 does not narrow through `(x == null ? undefined : x.type)`.
        if (block === undefined || block.type !== 'paragraph') {
            continue;
        }
        return paragraphParaIdFromAttributes(block.paragraph.toOpenXml().attributes);
    }
    return undefined;
}
/**
 * Join Comments part entries to `commentsExtended` rows by last body paragraph paraId
 *
 * Copies `paraIdParent` and `done` onto the same catalog entry used by interned
 * {@link Comment} views. Read default for absent `@done` after join is `false`
 * (`[MS-DOCX]` §2.5.3.1 default 0).
 *
 * @param {CommentEntry[]} entries - The entries.
 * @param {CommentsExCollection} commentsEx - The commentsExtended rows.
 * @returns {void} Nothing is returned.
 */
function applyCommentExRelationships(entries: CommentEntry[], commentsEx: CommentsExCollection): void {
    for (const entry of entries) {
        if (entry.preservedXml !== undefined || entry.lastParaId === undefined) {
            continue;
        }
        entry.extended = commentsEx.findByParaId(entry.lastParaId);
    }
}
function loadCatalog(pkg: OpcPackage, mainPartName: PartName): CommentsCollection {
    const extensionParts: CommentExtensionParts = new CommentExtensionParts(loadCommentExtensionMetadata(pkg, mainPartName));
    for (const rel of relationshipsForPart(pkg, mainPartName).items) {
        if (!kindForRelationshipType(rel.type)) {
            continue;
        }
        const target: PartName = resolveInternalTarget(rel.target, mainPartName);
        const part: PackagePart = partByName(pkg, target);
        if (part === undefined) {
            continue;
        }
        const parsed: CommentsPartState = parseCommentsPart(part, rel);
        if (parsed !== undefined) {
            applyCommentExRelationships(parsed.entries, extensionParts.commentsEx);
            return new CommentsCollection(parsed, extensionParts);
        }
    }
    return new CommentsCollection(undefined, extensionParts);
}
function usedRelationshipIds(WordDocument: WordDocument): Set<string> {
    return usedMainDocumentRelationshipIds(WordDocument);
}
function usedPartNameKeys(WordDocument: WordDocument): Set<string> {
    const used: Set<string> = new Set<string>();
    for (const part of WordDocument.opcPackage().parts) {
        used.add(partNameKey(part.name));
    }
    return used;
}
function anchorRunsForReference(
    content: ReadonlyArray<ParagraphItem>,
    referenceIndex: number,
    commentId: number
): ReadonlyArray<TextRange> {
    let startIndex: number = -1;
    for (let index: number = referenceIndex - 1; index >= 0; index -= 1) {
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
        const inline: ParagraphItem = content[index];
        // TS 3.3 does not narrow ParagraphItem through `(x == null ? undefined : x.type)`.
        if (
            inline === undefined ||
            !(inline instanceof CommentRangeEnd)
        ) {
            continue;
        }
        if (inline.commentId !== commentId) {
            break;
        }
        for (let scan: number = index - 1; scan >= 0; scan -= 1) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
            const candidate: ParagraphItem = content[scan];
            if (
                candidate === undefined ||
                !(candidate instanceof CommentRangeStart) ||
                candidate.commentId !== commentId
            ) {
                continue;
            }
            startIndex = scan;
            break;
        }
        break;
    }
    if (startIndex < 0) {
        return [];
    }
    const runs: TextRange[] = [];
    for (let index: number = startIndex + 1; index < referenceIndex; index += 1) {
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
        const inline: ParagraphItem = content[index];
        if (inline === undefined || !(inline instanceof TextRange)) {
            continue;
        }
        runs.push(inline);
    }
    return runs;
}
function findAnchorsInParagraph(paragraph: Paragraph, catalog: CommentsCollection): CommentAnchor[] {
    let ts337: any; let ts338: any;
    const found: CommentAnchor[] = [];
    const content: ParagraphItem[] = paragraph.items.toArray();
    for (const [index, item] of content.entries()) {
        // TS 3.3 does not narrow ParagraphItem through `(x == null ? undefined : x.type)`.
        if (item !== undefined &&
            item instanceof Comment) {
            const commentId: number = item.commentId;
            const entry: CommentEntry = catalog.entryFor(commentId);
            const reference: CommentReference = new CommentReference(commentId);
            found.push(
                new CommentAnchor(
                    commentId,
                    ((ts337 = entry == null ? undefined : entry.format.user), ts337 != null ? ts337 : ''),
                    entry == null ? undefined : entry.format.dateTime,
                    anchorRunsForReference(content, index, commentId),
                    reference
                )
            );
            continue;
        }
        if (
            item === undefined ||
            !(item instanceof FeatureRunParagraphItem) ||
            !(item.value instanceof CommentReference)
        ) {
            continue;
        }
        const reference: CommentReference = item.value;
        const entry: CommentEntry = catalog.entryFor(reference.commentId);
        found.push(
            new CommentAnchor(
                reference.commentId,
                ((ts338 = entry == null ? undefined : entry.format.user), ts338 != null ? ts338 : ''),
                entry == null ? undefined : entry.format.dateTime,
                anchorRunsForReference(content, index, reference.commentId),
                reference
            )
        );
    }
    return found;
}
function removeRangeMarkers(paragraph: Paragraph, commentId: number): void {
    const toRemove: Array<ParagraphItem & FeatureInline> = [];
    for (const inline of paragraph.items) {
        if (
            (inline instanceof CommentRangeStart || inline instanceof CommentRangeEnd) &&
            inline.commentId === commentId
        ) {
            toRemove.push(inline);
        }
    }
    for (const marker of toRemove) {
        paragraph.removeFeatureInline(marker);
    }
}
function removeReferenceRun(paragraph: Paragraph, reference: CommentReference): void {
    for (const inline of paragraph.items) {
        if (inline instanceof Comment) {
            if (inline.commentId === reference.commentId) {
                paragraph.removeFeatureInline(inline);
                return;
            }
            continue;
        }
        if (
            inline instanceof FeatureRunParagraphItem &&
            inline.featureId === COMMENTS &&
            inline.value instanceof CommentReference &&
            inline.value.commentId === reference.commentId
        ) {
            paragraph.removeFeatureRunItem(inline.value);
            return;
        }
    }
    throw new DocxError('content/unknown-comment', 'Comment reference is not in this paragraph');
}
/** Contiguous slice `[from, to)` of one paragraph's items lying inside a comment range. */
interface CommentRangeSegment {
    readonly paragraph: Paragraph;
    readonly from: number;
    readonly to: number;
}
// Looks up the comment of a mark through the document that owns the paragraph of the mark.
function commentOfMark(mark: CommentRangeStart | CommentRangeEnd): Comment | undefined {
    const paragraph: Paragraph | undefined = mark.ownerParagraph;
    if (paragraph === undefined || paragraph.owner === undefined) {
        return undefined;
    }
    try {
        return commentFor(paragraph.owner.owningDocument(), mark.commentId);
    }
    catch (error) {
        return undefined;
    }
}
function locateCommentRange(WordDocument: WordDocument, commentId: number): CommentRangeSegment[] {
    const segments: CommentRangeSegment[] = [];
    let open: boolean = false;
    for (const paragraph of mainStoryParagraphs(WordDocument)) {
        const items: ParagraphItem[] = paragraph.items.toArray();
        let from: number = open ? 0 : -1;
        for (let index: number = 0; index < items.length; index += 1) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter); not a user-controlled property name
            const item: ParagraphItem = items[index];
            if (!open && item instanceof CommentRangeStart && item.commentId === commentId) {
                open = true;
                from = index + 1;
            }
            else if (open && item instanceof CommentRangeEnd && item.commentId === commentId) {
                segments.push({ paragraph, from, to: index });
                return segments;
            }
        }
        if (open) {
            segments.push({ paragraph, from, to: items.length });
        }
    }
    // Start found but end missing: not a complete range.
    return [];
}
function commentedItemsOfSegment(segment: CommentRangeSegment): ParagraphItem[] {
    return segment.paragraph.items.toArray().slice(segment.from, segment.to).filter((item: ParagraphItem) =>
        !(item instanceof CommentRangeStart || item instanceof CommentRangeEnd || item instanceof Comment) &&
        !(item instanceof FeatureRunParagraphItem && item.value instanceof CommentReference));
}
function removeCommentItemsFromParagraph(paragraph: Paragraph, commentId: number): void {
    removeRangeMarkers(paragraph, commentId);
    const references: Array<Comment | FeatureRunParagraphItem> = [];
    for (const inline of paragraph.items) {
        if (inline instanceof Comment && inline.commentId === commentId) {
            references.push(inline);
        }
        else if (inline instanceof FeatureRunParagraphItem && inline.featureId === COMMENTS &&
            inline.value instanceof CommentReference && inline.value.commentId === commentId) {
            references.push(inline);
        }
    }
    for (const reference of references) {
        if (reference instanceof Comment) {
            paragraph.removeFeatureInline(reference);
        }
        else if (reference.value instanceof CommentReference) {
            paragraph.removeFeatureRunItem(reference.value);
        }
    }
}
let registered: boolean = false;
/**
 *   Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetCommentsFeatureForTests(): void {
    registered = false;
}
/**
 *   Register comment inline, run-leaf, and comments-part handlers. Idempotent.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerCommentsFeature(): void {
    if (registered) {
        return;
    }
    registered = true;
    registerFeature({ id: COMMENTS });
    registerParagraphElementClassifier((item: ParagraphItem): ParagraphElementType | undefined => (item instanceof Comment || item instanceof CommentRangeStart || item instanceof CommentRangeEnd ? 'comment' : undefined));
    registerFeatureMultiPartHandler({
        featureId: COMMENTS,
        relationshipTypes: COMMENTS_RELATIONSHIP_TYPES,
        loadParts(pkg: OpcPackage, ctx: FeatureMultiPartLoadContext): CommentsCollection {
            return loadCatalog(pkg, ctx.mainPartName);
        }
    });
    registerFeatureInlineHandler({
        featureId: COMMENTS,
        wmlLocalName: 'commentRangeStart',
        tryParse(element: OpenXmlElement): CommentRangeStart | undefined {
            if (!isWml(element, 'commentRangeStart')) {
                return undefined;
            }
            const commentId: number = parseCommentId(wmlAttribute(element, 'id'));
            if (commentId === undefined) {
                return undefined;
            }
            return new CommentRangeStart(commentId);
        }
    });
    registerFeatureInlineHandler({
        featureId: COMMENTS,
        wmlLocalName: 'commentRangeEnd',
        tryParse(element: OpenXmlElement): CommentRangeEnd | undefined {
            if (!isWml(element, 'commentRangeEnd')) {
                return undefined;
            }
            const commentId: number = parseCommentId(wmlAttribute(element, 'id'));
            if (commentId === undefined) {
                return undefined;
            }
            return new CommentRangeEnd(commentId);
        }
    });
    registerBodyLevelMarkerParser('commentRangeEnd', (element: OpenXmlElement): CommentRangeEnd | undefined => {
        const commentId: number = parseCommentId(wmlAttribute(element, 'id'));
        return commentId === undefined ? undefined : new CommentRangeEnd(commentId);
    });
    registerFeatureRunLeafHandler({
        featureId: COMMENTS,
        wmlLocalName: 'commentReference',
        tryParse(element: OpenXmlElement): CommentReference | undefined {
            if (!isWml(element, 'commentReference')) {
                return undefined;
            }
            const commentId: number = parseCommentId(wmlAttribute(element, 'id'));
            if (commentId === undefined) {
                return undefined;
            }
            return new CommentReference(commentId);
        }
    });
}
/**
 * Represents the collection of Comment in the Word document.
 *
 * @example
 * ```typescript
 * for (const comment of document.comments) {
 *     console.log(comment.format.user + ': ' + comment.done);
 * }
 * ```
 *
 * @public
 */
export class CommentCollection implements Iterable<Comment> {
    readonly [index: number]: Comment;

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
     * Returns the total number of comments in the document. Read-only.
     *
     * @returns {number} The integer that specifies the total number of Comment in this CommentCollection.
     *
     * @example
     * ```typescript
     * console.log(document.comments.count);
     * ```
     *
     * @public
     */
    get count(): number {
        this.rebuildIndexProperties();
        return this.cachedLength;
    }
    /**
     * Gets the comment at specified index. Read-only.
     *
     * @param {number} index - The zero-based index of the comment in the collection.
     * @returns {Comment | undefined} The Comment at the specified index, or undefined when out of range.
     *
     * @example
     * ```typescript
     * const first: Comment | undefined = document.comments.itemAt(0);
     * ```
     *
     * @public
     */
    itemAt(index: number): Comment | undefined {
        const comments: ReadonlyArray<Comment> = commentsFor(this.document).comments(this.document);
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
        return comments[index];
    }
    /**
     * Removes the specified Comment.
     *
     * @param {Comment} comment - The Comment to be removed.
     * @returns {void} Nothing is returned.
     * @throws DocxError `content/unknown-comment` when the comment is not in this document.
     *
     * @example
     * ```typescript
     * const comment: Comment = document.comments.itemAt(0)!;
     * document.comments.remove(comment);
     * ```
     *
     * @public
     */
    remove(comment: Comment): void {
        const catalog: CommentsCollection = commentsFor(this.document);
        const ids: number[] = [comment.commentId, ...catalog.replyIdsOf(comment.commentId)];
        if (catalog.entryFor(comment.commentId) === undefined) {
            throw new DocxError('content/unknown-comment', `Comment id ${String(comment.commentId)} is not in this WordDocument`);
        }
        for (const id of ids) {
            for (const paragraph of mainStoryParagraphs(this.document)) {
                removeCommentItemsFromParagraph(paragraph, id);
            }
            catalog.removeEntry(id);
        }
        this.rebuildIndexProperties();
    }
    /**
     * Removes the Comment at specified index.
     *
     * @param {number} index - The zero-based index of the comment to be removed.
     * @returns {void} Nothing is returned.
     * @throws RangeError when `index` is out of range.
     *
     * @example
     * ```typescript
     * document.comments.removeAt(0);
     * ```
     *
     * @public
     */
    removeAt(index: number): void {
        const target: Comment | undefined = this.itemAt(index);
        if (target === undefined) {
            throw new RangeError(`Comment index ${String(index)} is out of range`);
        }
        this.remove(target);
    }
    /**
     * Removes all the comments from the document.
     *
     * @returns {void} Nothing is returned.
     *
     * @example
     * ```typescript
     * document.comments.clear();
     * console.log(document.comments.count); // 0
     * ```
     *
     * @returns {void} Nothing is returned.
     *
     * @public
     */
    clear(): void {
        let remaining: Comment | undefined = this.itemAt(this.count - 1);
        while (remaining !== undefined) {
            this.remove(remaining);
            remaining = this.itemAt(this.count - 1);
        }
    }
    [Symbol.iterator](): Iterator<Comment> {
        const items: Comment[] = commentsFor(this.document).comments(this.document).slice();
        let i: number = 0;
        return {
            next(): IteratorResult<Comment> {
                if (i >= items.length) {
                    return { done: true, value: undefined as unknown as Comment };
                }
                // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
                const value: Comment = items[i]!;
                i += 1;
                return { done: false, value };
            }
        };
    }
    /**
     * Refresh numeric index properties from the catalog (part order).
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    rebuildIndexProperties(): void {
        const items: ReadonlyArray<Comment> = commentsFor(this.document).comments(this.document);
        const nextLen: number = items.length;
        const prevLen: number = this.cachedLength;
        const limit: number = prevLen > nextLen ? prevLen : nextLen;
        for (let i: number = 0; i < limit; i += 1) {
            const key: string = String(i);
            if (i < nextLen) {
                Object.defineProperty(this, key, {
                    // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
                    value: items[i],
                    writable: false,
                    enumerable: true,
                    configurable: true
                });
            }
            else {
                // eslint-disable-next-line security/detect-object-injection -- key is a numeric index string produced by this collection's own index mirroring, not user input
                delete (this as unknown as Record<string, unknown>)[key];
            }
        }
        this.cachedLength = nextLen;
    }
}
const commentCollections: WeakMap<WordDocument, CommentCollection> = new WeakMap<WordDocument, CommentCollection>();
/**
 * Stable public {@link CommentCollection} for `document`.
 *
 * @param {WordDocument} document - The document.
 * @returns {CommentCollection} The result.
 * @private
 */
export function commentCollectionFor(document: WordDocument): CommentCollection {
    registerCommentsFeature();
    const cached: CommentCollection = commentCollections.get(document);
    if (cached !== undefined) {
        cached.rebuildIndexProperties();
        return cached;
    }
    const created: CommentCollection = new CommentCollection(document);
    created.rebuildIndexProperties();
    commentCollections.set(document, created);
    return created;
}
Object.defineProperty(WordDocument.prototype, 'comments', {
    configurable: true,
    enumerable: false,
    get(this: WordDocument): CommentCollection {
        return commentCollectionFor(this);
    }
});
/**
 * Comments collection for a WordDocument.
 *
 * On a loaded package this is the collection built from the Main WordDocument comments
 * relationship when the feature was registered before load. On
 * {@link WordDocument.create} (or a package with no comments part) attaches an empty
 * collection on first use when the feature is registered.
 *
 * The returned {@link CommentsCollection} surface is internal; public callers use
 * {@link commentsInDocument}, {@link commentFor}, and related helpers.
 *
 * @param {WordDocument} WordDocument - The word document.
 * @returns {CommentsCollection} The result.
 * @throws DocxError `feature/not-registered` when the module was not registered
 *   or feature state was replaced with an unexpected part type.
 *
 * @private
 */
export function commentsFor(WordDocument: WordDocument): CommentsCollection {
    const part: FeaturePartState = WordDocument.featurePart(COMMENTS);
    if (part instanceof CommentsCollection) {
        return part;
    }
    if (part !== undefined) {
        throw new DocxError('feature/not-registered', 'Comments feature state was replaced with an unexpected part type');
    }
    if (!isFeatureRegistered(COMMENTS)) {
        throw new DocxError('feature/not-registered', 'Comments feature is not registered; call registerCommentsFeature() before use');
    }
    const created: CommentsCollection = new CommentsCollection(undefined, new CommentExtensionParts({
        extended: undefined,
        people: undefined,
        ids: undefined,
        extensible: undefined
    }));
    WordDocument.setFeaturePart(COMMENTS, created);
    return created;
}
/**
 * MS-DOCX comment extension metadata for a loaded WordDocument.
 *
 * @param {WordDocument} WordDocument - The word document.
 * @returns {CommentExtensionParts} The result.
 * @private
 */
export function commentExtensionsFor(WordDocument: WordDocument): CommentExtensionParts {
    return commentsFor(WordDocument).extensions();
}
/**
 * Live {@link Comment} body for a Comments part id.
 *
 * Returns the catalog-interned instance for `(WordDocument, commentId)` so repeated
 * lookups share object identity (`===`).
 *
 * @param {WordDocument} WordDocument - The word document.
 * @param {number} commentId - The comment id.
 * @returns {Comment} The result.
 * @private
 */
export function commentFor(WordDocument: WordDocument, commentId: number): Comment {
    return commentsFor(WordDocument).commentInstanceFor(WordDocument, commentId);
}
/**
 * Live {@link Comment} body linked from a paragraph anchor.
 *
 * Same interned instance as {@link commentFor} for `anchor.commentId`.
 *
 * @param {WordDocument} WordDocument - The word document.
 * @param {CommentAnchor} anchor - The anchor.
 * @returns {Comment} The result.
 * @private
 */
export function commentForAnchor(WordDocument: WordDocument, anchor: CommentAnchor): Comment {
    return commentsFor(WordDocument).commentInstanceFor(WordDocument, anchor.commentId);
}
/**
 * Modeled comment bodies in the Comments part, in part order.
 *
 * Opaque preserved entries are omitted. Prefer this for a full catalog list;
 * {@link commentsInParagraph} lists anchors in the main story.
 *
 * @param {WordDocument} WordDocument - The word document.
 * @returns {ReadonlyArray<Comment>} The result.
 * @private
 */
export function commentsInDocument(WordDocument: WordDocument): ReadonlyArray<Comment> {
    return commentsFor(WordDocument).comments(WordDocument);
}
/**
 * Comment anchors in a paragraph, in WordDocument order.
 *
 * @param {WordDocument} WordDocument - The word document.
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {ReadonlyArray<CommentAnchor>} The result.
 * @private
 */
export function commentsInParagraph(WordDocument: WordDocument, paragraph: Paragraph): ReadonlyArray<CommentAnchor> {
    return findAnchorsInParagraph(paragraph, commentsFor(WordDocument));
}
/**
 * Visible text of a comment body, when loaded (first non-empty run of the first paragraph).
 *
 * @param {WordDocument} WordDocument - The word document.
 * @param {CommentAnchor} anchor - The anchor.
 * @returns {string | undefined} The result.
 * @private
 */
export function commentBody(WordDocument: WordDocument, anchor: CommentAnchor): string | undefined {
    return commentsFor(WordDocument).textFor(anchor.commentId);
}
/**
 * Modeled body paragraphs of a comment linked from an anchor.
 *
 * @param {WordDocument} WordDocument - The word document.
 * @param {CommentAnchor} anchor - The anchor.
 * @returns {ReadonlyArray<Paragraph>} The result.
 * @private
 */
export function commentParagraphs(WordDocument: WordDocument, anchor: CommentAnchor): ReadonlyArray<Paragraph> {
    return commentsFor(WordDocument).paragraphsFor(anchor.commentId);
}
/**
 * Word does not support comments outside the main story (the .NET serializer skips them in
 * headers/footers, footnotes/endnotes and text boxes: `DocxSerializator.ShouldSkipComment`).
 * Authoring there is rejected up front instead of silently dropping the comment on save.
 *
 * @param {Paragraph} paragraph - The target paragraph.
 * @returns {void} Nothing is returned.
 * @throws DocxError `content/unsupported` when the paragraph is not in the main story.
 */
function assertCommentStoryAllowed(paragraph: Paragraph): void {
    if (mainStoryParagraphs(paragraph.owningDocument()).indexOf(paragraph) < 0) {
        throw new DocxError('content/unsupported', 'Comments are only supported in the main document story (not headers, footers, notes or text boxes)');
    }
}
function normalizeCommentDateAttribute(date: Date | string | undefined, defaultNow: boolean): string | undefined {
    if (date === undefined) {
        return defaultNow ? new Date().toISOString() : undefined;
    }
    if (typeof date === 'string') {
        return optionalNonEmptyAttribute(date);
    }
    return date.toISOString();
}
/**
 * Create a new comments-part entry, intern {@link Comment}, ensure part/rel.
 *
 * Always allocates a **new** unique id (never a second reference for an existing id).
 *
 * @param {WordDocument} WordDocument - The word document.
 * @param {string} author - The author.
 * @param {string} commentText - The comment text.
 * @param {Object} options - The options.
 * @returns {Comment} The result.
 */
function createNewCommentEntry(WordDocument: WordDocument, author: string, commentText: string, options: {
    readonly date?: Date | string;
    readonly initials?: string;
    readonly defaultDateNow: boolean;
}): Comment {
    const catalog: CommentsCollection = commentsFor(WordDocument);
    catalog.ensurePart(usedRelationshipIds(WordDocument), usedPartNameKeys(WordDocument));
    const date: string = normalizeCommentDateAttribute(options.date, options.defaultDateNow);
    const commentId: number = catalog.addEntry(WordDocument, author, commentText, date, options.initials);
    const comment: Comment = catalog.commentInstanceFor(WordDocument, commentId);
    comment.applyDefaultReferenceRunStyle();
    return comment;
}
/**
 * Appends a new comment to the end of a paragraph.
 *
 * Only the comment and its reference are created. Range markers are created later by
 * {@link Comment.addCommentedItem}.
 *
 * @param {Paragraph} paragraph - Host paragraph in the main story.
 * @param {string} text - The comment text.
 * @returns {Comment} The newly created comment.
 * @throws DocxError `content/unsupported` when the paragraph is not in the main story.
 * @throws DetachedObjectError when the paragraph is detached.
 * @private
 */
export function appendComment(paragraph: Paragraph, text: string): Comment {
    // Ownership check before any catalog mutation.
    assertCommentStoryAllowed(paragraph);
    const comment: Comment = createNewCommentEntry(paragraph.owningDocument(), '', text, { defaultDateNow: true });
    paragraph.insertFeatureInlineAt(paragraph.items.length, COMMENTS, comment);
    return comment;
}
/**
 * Insert a comment with optional anchor text at the end of a paragraph.
 *
 * Places an elevated {@link Comment} feature-inline (not a public empty
 * CommentReference Run). When `anchorText` is non-empty, range markers wrap the
 * new anchor run before the Comment. When empty, only the elevated Comment is
 * appended (legacy insert path; prefer {@link appendComment} for D15 markers).
 *
 * @param {WordDocument} WordDocument - The word document.
 * @param {Paragraph} paragraph - The paragraph.
 * @param {string} author - The author.
 * @param {string} commentText - The comment text.
 * @param {string} anchorText - The anchor text.
 * @returns {CommentAnchor} The result.
 * @private
 */
export function insertComment(WordDocument: WordDocument, paragraph: Paragraph, author: string, commentText: string, anchorText: string = ''): CommentAnchor {
    assertCommentStoryAllowed(paragraph);
    let ts339: any;
    const comment: Comment = createNewCommentEntry(WordDocument, author, commentText, {
        defaultDateNow: false
    });
    const commentId: number = comment.commentId;
    const reference: CommentReference = new CommentReference(commentId);
    const anchorRuns: TextRange[] = [];
    if (anchorText.length > 0) {
        paragraph.appendFeatureInline(COMMENTS, new CommentRangeStart(commentId));
        const anchorRun: TextRange = paragraph.appendText(anchorText);
        anchorRuns.push(anchorRun);
        paragraph.appendFeatureInline(COMMENTS, new CommentRangeEnd(commentId));
    }
    // Elevated Comment feature-inline at the former sole-purpose reference run (D1/D5).
    paragraph.appendFeatureInline(COMMENTS, comment);
    const entry: CommentEntry = commentsFor(WordDocument).entryFor(commentId);
    return new CommentAnchor(
        commentId,
        ((ts339 = entry == null ? undefined : entry.format.user), ts339 != null ? ts339 : author),
        entry == null ? undefined : entry.format.dateTime,
        anchorRuns,
        reference
    );
}
/**
 * Re-points the comment markers and references of paragraphs imported from `source` at copies of
 * their comments in `destination` (new ids, bodies, formats and extended data).
 *
 * @param {WordDocument} source - The document the paragraphs came from.
 * @param {WordDocument} destination - The document that now holds the paragraphs.
 * @param {ReadonlyArray<Paragraph>} paragraphs - The imported paragraphs.
 * @returns {void} Nothing is returned.
 * @private
 */
export function remapImportedComments(source: WordDocument, destination: WordDocument, paragraphs: ReadonlyArray<Paragraph>): void {
    if (!isFeatureRegistered(COMMENTS)) {
        return;
    }
    const sourceIds: number[] = [];
    for (const paragraph of paragraphs) {
        for (const item of paragraph.items.snapshot()) {
            if ((item instanceof Comment || item instanceof CommentRangeStart || item instanceof CommentRangeEnd) &&
                sourceIds.indexOf(item.commentId) === -1) {
                sourceIds.push(item.commentId);
            }
        }
    }
    if (sourceIds.length === 0) {
        return;
    }
    const mapped: Map<number, number> = commentsFor(destination).importEntries(destination, commentsFor(source), sourceIds);
    for (const paragraph of paragraphs) {
        for (const item of paragraph.items.snapshot()) {
            let replacement: ParagraphItem | undefined;
            if (item instanceof Comment || item instanceof CommentRangeStart || item instanceof CommentRangeEnd) {
                const newId: number | undefined = mapped.get(item.commentId);
                if (newId === undefined) {
                    // The comment has no modeled entry in the source: drop the dangling marker.
                    paragraph.items.remove(item);
                    continue;
                }
                if (item instanceof Comment) {
                    const copy: Comment = commentsFor(destination).commentInstanceFor(destination, newId);
                    copy.adoptReferenceFormatting(item);
                    replacement = copy;
                }
                else {
                    replacement = item instanceof CommentRangeStart ? new CommentRangeStart(newId) : new CommentRangeEnd(newId);
                }
            }
            if (replacement !== undefined) {
                paragraph.items.insert(paragraph.items.indexOfIdentity(item), replacement);
                paragraph.items.remove(item);
            }
        }
    }
}
// Safe once the owning module no longer value-imports this module.
Paragraph.prototype.appendComment = function (this: Paragraph, text: string): Comment {
    return appendComment(this, text);
};
/**
 * Remove a comment anchor, range markers, and comments part entry.
 *
 * @param {WordDocument} WordDocument - The word document.
 * @param {Paragraph} paragraph - The paragraph.
 * @param {CommentAnchor} anchor - The anchor.
 * @returns {void} Nothing is returned.
 * @private
 */
export function removeComment(WordDocument: WordDocument, paragraph: Paragraph, anchor: CommentAnchor): void {
    removeRangeMarkers(paragraph, anchor.commentId);
    removeReferenceRun(paragraph, anchor.reference);
    commentsFor(WordDocument).removeEntry(anchor.commentId);
}
/**
 * Whether paragraph inline content is a modeled comment range start from this module.
 *
 * @param {ParagraphItem} inline - The inline.
 * @returns {Object} The result.
 * @private
 */
export function isCommentRangeStartInline(
    inline: ParagraphItem
): inline is CommentRangeStart {
    return inline instanceof CommentRangeStart;
}
/**
 * Whether paragraph inline content is a modeled comment range end from this module.
 *
 * @param {ParagraphItem} inline - The inline.
 * @returns {Object} The result.
 * @private
 */
export function isCommentRangeEndInline(
    inline: ParagraphItem
): inline is CommentRangeEnd {
    return inline instanceof CommentRangeEnd;
}
/**
 * Whether a paragraph item is a residual modeled comment reference featureRun.
 *
 * @param {ParagraphItem} leaf - The leaf.
 * @returns {Object} The result.
 * @private
 */
export function isCommentReferenceLeaf(
    leaf: ParagraphItem
): leaf is FeatureRunParagraphItem & { value: CommentReference } {
    return (
        leaf instanceof FeatureRunParagraphItem &&
        leaf.featureId === COMMENTS &&
        leaf.value instanceof CommentReference
    );
}
// Always-on on the main `@syncfusion/ej2-docx` entry: comment range/reference handlers +
// comments multi-part catalog re-arm after test handler resets via
// WordDocument.create / fromPackage.
registerAlwaysOnBodyFeatureBootstrap(() => {
    registerCommentsFeature();
});
registerCommentsFeature();
