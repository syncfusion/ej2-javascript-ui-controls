import { ParagraphElementType, registerParagraphElementClassifier } from '../document/element-type';
import { EntityType } from '../document/entity-type';
import { WordDocument, registerAfterLoadHandler } from '../document/document';
import { FeatureBlock } from '../document/feature-block';
import { Paragraph, BlockContent } from '../document/paragraph';
import { ParagraphItem } from '../document/text-range';
import { FeatureInline } from '../document/feature-inline';
import { isWml, wmlAttr, wmlElement } from '../document/wml';
import { enumValues } from '../../core/compat/object-compat';
import { DetachedObjectError, DocxError } from '../../core/errors/docx-error';
import { featureId, registerFeature, registerFeatureBlockHandler, registerFeatureInlineHandler, registerFeatureMaterializeHandler, visitParagraphsInDocumentOrder } from '../../core/registry/index';
import { registerBoundaryMarkers } from '../bookmarks/index';
import { OpenXmlAttribute, OpenXmlElement } from '../../core/xml/index';
import { FeatureId } from '../../core/registry/feature-registry';

const EDITABLE_RANGES: FeatureId = featureId('editable-ranges');
/** Internal marker for a detached marker whose id is generated on insertion; never serialized. */
const PENDING_RANGE_ID: number = -1;
/**
 * Editor group for an editable range (`ST_EdGrp`, ECMA-376-1 §17.18.21).
 *
 * `w:edGrp` on the start marker names the set of users who may edit the range.
 * ECMA note: `w:ed` (a single editor) takes precedence over the group when both
 * are present; the library stores both without resolving precedence.
 *
 * @private
 */
export enum EditorType {
    None = 'none',
    Everyone = 'everyone',
    Administrators = 'administrators',
    Contributors = 'contributors',
    Editors = 'editors',
    Owners = 'owners',
    Current = 'current'
}
const EDITOR_GROUPS: ReadonlyArray<string> = enumValues<EditorType>(EditorType);
/**
 * Physical displacement relative to a custom XML markup element
 * (`ST_DisplacedByCustomXml`, ECMA-376-1 §17.18.13).
 *
 * @private
 */
export type DisplacedByCustomXml = 'next' | 'prev';
const DISPLACED_VALUES: ReadonlyArray<DisplacedByCustomXml> = ['next', 'prev'];
/**
 * Attributes the editable-range model consumes; everything else is residual.
 *
 * @private
 */
const MODELED_ATTRIBUTE_LOCAL_NAMES: ReadonlyArray<string> = [
    'id',
    'edGrp',
    'ed',
    'colFirst',
    'colLast',
    'displacedByCustomXml'
];
function wmlAttribute(el: OpenXmlElement, localName: string): string | undefined {
    let ts330: any;
    return ((ts330 = el.attributes.find((a: OpenXmlAttribute) => a.localName === localName && (a.namespaceUri === '' || a.prefix === 'w'))), ts330 == null ? undefined : ts330.value);
}
function isWmlAttribute(a: OpenXmlAttribute): boolean {
    return a.prefix === 'w' || a.namespaceUri === '' || a.namespaceUri.indexOf('wordprocessingml') >= 0;
}
/**
 * Residual attributes for lossless serialize.
 *
 * Modeled local names are omitted only when their values were successfully
 * consumed. Invalid modeled values (unknown `edGrp`, non-decimal columns, bad
 * displacement) stay in the residual bag so they round-trip unchanged.
 *
 * @param {OpenXmlElement} el - The el.
 * @param {ReadonlySet<string>} consumedLocalNames - The consumed local names.
 * @returns {OpenXmlAttribute[]} The result.
 * @private
 */
function residualAttributesOf(el: OpenXmlElement, consumedLocalNames: ReadonlySet<string>): OpenXmlAttribute[] {
    return el.attributes.filter((a: OpenXmlAttribute) => {
        if (a.localName === 'space' && a.prefix === 'xml') {
            return false;
        }
        if (isWmlAttribute(a) && MODELED_ATTRIBUTE_LOCAL_NAMES.indexOf(a.localName) !== -1) {
            return !consumedLocalNames.has(a.localName);
        }
        return true;
    });
}
function parseDecimalId(raw: string | undefined): number | undefined {
    if (raw === undefined || !/^\d+$/.test(raw)) {
        return undefined;
    }
    return Number.parseInt(raw, 10);
}
function parseDisplaced(raw: string | undefined): DisplacedByCustomXml | undefined {
    if (raw === undefined) {
        return undefined;
    }
    return DISPLACED_VALUES.find((value: DisplacedByCustomXml) => value === raw);
}
function parseEditorGroup(raw: string | undefined): EditorType | undefined {
    if (raw === undefined) {
        return undefined;
    }
    return EDITOR_GROUPS.find((value: string) => value === raw) as EditorType | undefined;
}
function parseColumn(raw: string | undefined): number | undefined {
    return parseDecimalId(raw);
}
/**
 * Represents the start marker of an editable range, the region of a protected document that specific users or editor groups may edit.
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(data);
 * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
 * let start: EditableRangeStart = new EditableRangeStart(document);
 * start.editorGroup = EditorType.Everyone;
 * paragraph.items.add(start);
 * paragraph.appendText('Editable content');
 * paragraph.items.add(new EditableRangeEnd(document));
 * document.protect(ProtectionType.AllowOnlyReading);
 * document.save('Output.docx');
 * ```
 *
 * @public
 */
export class EditableRangeStart extends ParagraphItem implements FeatureInline, FeatureBlock {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.EditableRangeStart;
    }
    private rangeIdValue: number;
    private editorGroupValue: EditorType | undefined;
    private editorGroupMissing: boolean = false;
    private editorValue: string | undefined;
    private columnFirstValue: number | undefined;
    private columnLastValue: number | undefined;
    private displacedByCustomXmlValue: DisplacedByCustomXml | undefined;
    private readonly residual: OpenXmlAttribute[];
    /**
     * Initializes a detached start marker owned by the specified document. A unique identifier is assigned when the marker is inserted into a paragraph.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let start: EditableRangeStart = new EditableRangeStart(document);
     * start.singleUser = 'user1@contoso.com';
     * paragraph.items.add(start);
     * paragraph.appendText('Editable content');
     * paragraph.items.add(new EditableRangeEnd(document));
     * document.save('Output.docx');
     * ```
     *
     * @param {object} document - Specifies the document that owns the marker.
     */
    constructor(document: object);
    /**
     * @param {number} rangeId - The range id.
     * @param {Object} options - The options.
     * @private
     */
    constructor(rangeId: number, options?: {
        readonly editorGroup?: EditorType | undefined;
        readonly editor?: string | undefined;
        readonly columnFirst?: number | undefined;
        readonly columnLast?: number | undefined;
        readonly displacedByCustomXml?: DisplacedByCustomXml | undefined;
        readonly residualAttributes?: ReadonlyArray<OpenXmlAttribute> | undefined;
    });
    /**
     * @param {number | object} rangeIdOrDocument - The range id, or the owning document of a detached marker.
     * @param {Object} options - The options.
     * @private
     */
    constructor(rangeIdOrDocument: number | object, options?: {
        readonly editorGroup?: EditorType | undefined;
        readonly editor?: string | undefined;
        readonly columnFirst?: number | undefined;
        readonly columnLast?: number | undefined;
        readonly displacedByCustomXml?: DisplacedByCustomXml | undefined;
        readonly residualAttributes?: ReadonlyArray<OpenXmlAttribute> | undefined;
    }) {
        super();
        if (typeof rangeIdOrDocument === 'number') {
            this.rangeIdValue = rangeIdOrDocument;
        } else {
            this.rangeIdValue = PENDING_RANGE_ID;
            this.setDocumentContext(rangeIdOrDocument);
        }
        this.editorGroupValue = options == null ? (typeof rangeIdOrDocument === 'number' ? undefined : EditorType.None) : options.editorGroup;
        this.editorValue = options == null ? undefined : options.editor;
        this.columnFirstValue = options == null ? undefined : options.columnFirst;
        this.columnLastValue = options == null ? undefined : options.columnLast;
        this.displacedByCustomXmlValue = options == null ? undefined : options.displacedByCustomXml;
        this.residual = (options == null ? undefined : options.residualAttributes) !== undefined ? [...options.residualAttributes] : [];
    }
    /**
     * Gets the identifier shared by the paired start and end markers as a number.
     *
     * @returns {number} Returns the numeric range identifier.
     * @private
     */
    get rangeId(): number {
        return this.rangeIdValue;
    }
    /**
     * Gets or sets the identifier of the editable range as a string. Assigning a value pairs the marker with the end marker that has the same identifier.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * let start: EditableRangeStart = range.editableRangeStart;
     * console.log(start.id);
     * start.id = '5';
     * document.save('Output.docx');
     * ```
     *
     * @returns {string} Returns the editable range identifier.
     */
    get id(): string {
        return this.rangeId.toString();
    }
    set id(value: string) {
        const parsed: number | undefined = parseDecimalId(value);
        if (parsed === undefined) {
            throw new RangeError('Editable range id must be a non-negative decimal number');
        }
        this.rangeIdValue = parsed;
    }
    /**
     * @param {number} rangeId - The range id.
     * @returns {void} Nothing is returned.
     * @private
     */
    setRangeId(rangeId: number): void {
        this.rangeIdValue = rangeId;
    }
    /**
     * @returns {boolean} The result.
     * @private
     */
    isPendingRangeId(): boolean {
        return this.rangeIdValue < 0;
    }
    /**
     * Whether the loaded range names neither a group nor a user. Its `editorGroup` is then {@link EditorType.None}, the
     * same as for a written `w:edGrp="none"`, but a range without a group is not restricted to anyone.
     *
     * @returns {boolean} True until a group or a user is assigned.
     * @private
     */
    get isEditorGroupMissing(): boolean {
        return this.editorGroupMissing;
    }
    /**
     * Gives a loaded range without a group and a user the group {@link EditorType.None}.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    markEditorGroupMissing(): void {
        this.editorGroupValue = EditorType.None;
        this.editorGroupMissing = true;
    }
    /**
     * Gets or sets the editor group that is allowed to edit the editable range. Assigning a group clears the single user.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * range.editableRangeStart.editorGroup = EditorType.Everyone;
     * document.save('Output.docx');
     * ```
     *
     * @returns {EditorType | undefined} Returns the assigned editor group.
     */
    get editorGroup(): EditorType | undefined {
        return this.editorGroupValue;
    }
    set editorGroup(value: EditorType | undefined) {
        this.editorGroupValue = value;
        this.editorGroupMissing = false;
        // DocIO parity: assigning a group replaces a single editor (`EditorGroup` setter clears `SingleUser`).
        if (value !== undefined) {
            this.editorValue = undefined;
        }
    }
    /**
     * Gets or sets the user who is permitted to edit the editable range. Assigning a user clears the editor group.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * range.editableRangeStart.singleUser = 'user1@contoso.com';
     * document.save('Output.docx');
     * ```
     *
     * @returns {string | undefined} Returns the assigned user name.
     */
    get singleUser(): string | undefined {
        return this.editorValue;
    }
    set singleUser(value: string | undefined) {
        this.editorValue = value;
        this.editorGroupMissing = false;
        // DocIO parity: assigning a single editor replaces the group (`SingleUser` setter clears `EditorGroup`).
        if (value !== undefined) {
            this.editorGroupValue = undefined;
        }
    }
    /**
     * Gets or sets the zero-based index of the first table column covered by the editable range.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * range.editableRangeStart.firstColumn = 0;
     * range.editableRangeStart.lastColumn = 1;
     * document.save('Output.docx');
     * ```
     *
     * @returns {number | undefined} Returns the first column index.
     */
    get firstColumn(): number | undefined {
        return this.columnFirstValue;
    }
    set firstColumn(value: number | undefined) {
        this.columnFirstValue = value;
    }
    /**
     * Gets or sets the zero-based index of the last table column covered by the editable range.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * range.editableRangeStart.firstColumn = 0;
     * range.editableRangeStart.lastColumn = 1;
     * document.save('Output.docx');
     * ```
     *
     * @returns {number | undefined} Returns the last column index.
     */
    get lastColumn(): number | undefined {
        return this.columnLastValue;
    }
    set lastColumn(value: number | undefined) {
        this.columnLastValue = value;
    }
    /**
     * Gets or sets the displacement of the marker relative to a custom XML markup element.
     *
     * @returns {DisplacedByCustomXml | undefined} Returns the displacement value.
     * @private
     */
    get displacedByCustomXml(): DisplacedByCustomXml | undefined {
        return this.displacedByCustomXmlValue;
    }
    set displacedByCustomXml(value: DisplacedByCustomXml | undefined) {
        this.displacedByCustomXmlValue = value;
    }
    /**
     * Generates a unique range id when a detached marker is inserted into a paragraph.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    protected onAttachedToOwner(): void {
        if (this.rangeIdValue >= 0 || this.ownerParagraph === undefined) {
            return;
        }
        try {
            this.rangeIdValue = nextEditableRangeId(this.ownerParagraph.owningDocument());
        } catch (error) {
            if (!(error instanceof DetachedObjectError)) {
                throw error;
            }
        }
    }
    /**
     * Residual attributes preserved for lossless serialization.
     *
     * @returns {ReadonlyArray<OpenXmlAttribute>} The result.
     * @private
     */
    residualAttributes(): ReadonlyArray<OpenXmlAttribute> {
        return this.residual;
    }
    /**
     * Creates a duplicate copy of the entity.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * let copy: EditableRangeStart = range.editableRangeStart.clone();
     * copy.singleUser = 'user2@contoso.com';
     * document.save('Output.docx');
     * ```
     *
     * @returns {EditableRangeStart} Returns the copy of this marker.
     */
    clone(): EditableRangeStart {
        return cloneEditableRangeStart(this);
    }
    toOpenXml(): OpenXmlElement {
        const attributes: OpenXmlAttribute[] = [wmlAttr('id', String(this.rangeIdValue))];
        // A range loaded without a group is written without one, as in DocIO: `none` would restrict it.
        if (this.editorGroupValue !== undefined && !this.editorGroupMissing) {
            attributes.push(wmlAttr('edGrp', this.editorGroupValue));
        }
        if (this.editorValue !== undefined) {
            attributes.push(wmlAttr('ed', this.editorValue));
        }
        if (this.columnFirstValue !== undefined) {
            attributes.push(wmlAttr('colFirst', String(this.columnFirstValue)));
        }
        if (this.columnLastValue !== undefined) {
            attributes.push(wmlAttr('colLast', String(this.columnLastValue)));
        }
        if (this.displacedByCustomXmlValue !== undefined) {
            attributes.push(wmlAttr('displacedByCustomXml', this.displacedByCustomXmlValue));
        }
        attributes.push(...this.residual);
        return wmlElement('permStart', { attributes });
    }
}
/**
 * Represents the end marker of an editable range. It is paired with an EditableRangeStart that has the same identifier.
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(data);
 * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
 * let start: EditableRangeStart = new EditableRangeStart(document);
 * paragraph.items.add(start);
 * paragraph.appendText('Editable content');
 * let end: EditableRangeEnd = new EditableRangeEnd(document);
 * paragraph.items.add(end);
 * console.log(start.id === end.id);
 * document.save('Output.docx');
 * ```
 *
 * @public
 */
export class EditableRangeEnd extends ParagraphItem implements FeatureInline, FeatureBlock {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.EditableRangeEnd;
    }
    private rangeIdValue: number;
    private displacedByCustomXmlValue: DisplacedByCustomXml | undefined;
    private readonly residual: OpenXmlAttribute[];
    private isAfterParagraphMarkValue: boolean = false;
    private isAfterCellMarkValue: boolean = false;
    private isAfterRowMarkValue: boolean = false;
    private isAfterTableMarkValue: boolean = false;
    /**
     * Internal: the end was a direct child of `w:tbl` after a `w:tr`.
     *
     * @private
     */
    isRowSibling: boolean = false;
    /**
     * Initializes a detached end marker owned by the specified document. When inserted without an assigned identifier, it closes the last open editable range start in the document.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let start: EditableRangeStart = new EditableRangeStart(document);
     * paragraph.items.add(start);
     * paragraph.appendText('Editable content');
     * paragraph.items.add(new EditableRangeEnd(document));
     * document.save('Output.docx');
     * ```
     *
     * @param {object} document - Specifies the document that owns the marker.
     */
    constructor(document: object);
    /**
     * @param {number} rangeId - The range id.
     * @param {Object} options - The options.
     * @private
     */
    constructor(rangeId: number, options?: {
        readonly displacedByCustomXml?: DisplacedByCustomXml | undefined;
        readonly residualAttributes?: ReadonlyArray<OpenXmlAttribute> | undefined;
    });
    /**
     * @param {number | object} rangeIdOrDocument - The range id, or the owning document of a detached marker.
     * @param {Object} options - The options.
     * @private
     */
    constructor(rangeIdOrDocument: number | object, options?: {
        readonly displacedByCustomXml?: DisplacedByCustomXml | undefined;
        readonly residualAttributes?: ReadonlyArray<OpenXmlAttribute> | undefined;
    }) {
        super();
        if (typeof rangeIdOrDocument === 'number') {
            this.rangeIdValue = rangeIdOrDocument;
        } else {
            this.rangeIdValue = PENDING_RANGE_ID;
            this.setDocumentContext(rangeIdOrDocument);
        }
        this.displacedByCustomXmlValue = options == null ? undefined : options.displacedByCustomXml;
        this.residual = (options == null ? undefined : options.residualAttributes) !== undefined ? [...options.residualAttributes] : [];
    }
    /**
     * Gets the identifier shared by the paired start and end markers as a number.
     *
     * @returns {number} Returns the numeric range identifier.
     * @private
     */
    get rangeId(): number {
        return this.rangeIdValue;
    }
    /**
     * Gets or sets the identifier of the editable range as a string. Assigning a value pairs the marker with the start marker that has the same identifier.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * let end: EditableRangeEnd = range.editableRangeEnd;
     * console.log(end.id);
     * end.id = '5';
     * document.save('Output.docx');
     * ```
     *
     * @returns {string} Returns the editable range identifier.
     */
    get id(): string {
        return this.rangeId.toString();
    }
    set id(value: string) {
        const parsed: number | undefined = parseDecimalId(value);
        if (parsed === undefined) {
            throw new RangeError('Editable range id must be a non-negative decimal number');
        }
        this.rangeIdValue = parsed;
    }
    /**
     * @param {number} rangeId - The range id.
     * @returns {void} Nothing is returned.
     * @private
     */
    setRangeId(rangeId: number): void {
        this.rangeIdValue = rangeId;
    }
    /**
     * @returns {boolean} The result.
     * @private
     */
    isPendingRangeId(): boolean {
        return this.rangeIdValue < 0;
    }
    /**
     * Whether the end sits after the paragraph mark (same meaning as `BookmarkEnd.isAfterParagraphMark`).
     *
     * @private
     */
    get isAfterParagraphMark(): boolean {
        return this.isAfterParagraphMarkValue;
    }
    set isAfterParagraphMark(value: boolean) {
        this.isAfterParagraphMarkValue = value;
    }
    /**
     * Whether the end sits after a table cell mark (same meaning as `BookmarkEnd.isAfterCellMark`).
     *
     * @private
     */
    get isAfterCellMark(): boolean {
        return this.isAfterCellMarkValue;
    }
    set isAfterCellMark(value: boolean) {
        this.isAfterCellMarkValue = value;
    }
    /**
     * Whether the end sits after a table row mark (same meaning as `BookmarkEnd.isAfterRowMark`).
     *
     * @private
     */
    get isAfterRowMark(): boolean {
        return this.isAfterRowMarkValue;
    }
    set isAfterRowMark(value: boolean) {
        this.isAfterRowMarkValue = value;
    }
    /**
     * Whether the end sits after a table mark (same meaning as `BookmarkEnd.isAfterTableMark`).
     *
     * @private
     */
    get isAfterTableMark(): boolean {
        return this.isAfterTableMarkValue;
    }
    set isAfterTableMark(value: boolean) {
        this.isAfterTableMarkValue = value;
    }
    /**
     * Gets or sets the displacement of the marker relative to a custom XML markup element.
     *
     * @returns {DisplacedByCustomXml | undefined} Returns the displacement value.
     * @private
     */
    get displacedByCustomXml(): DisplacedByCustomXml | undefined {
        return this.displacedByCustomXmlValue;
    }
    set displacedByCustomXml(value: DisplacedByCustomXml | undefined) {
        this.displacedByCustomXmlValue = value;
    }
    /**
     * Pairs a detached end marker without an id with the last open start of the document, or
     * generates a unique id when there is none.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    protected onAttachedToOwner(): void {
        if (this.rangeIdValue >= 0 || this.ownerParagraph === undefined) {
            return;
        }
        try {
            const document: WordDocument = this.ownerParagraph.owningDocument();
            const markers: EditableRangeMarker[] = collectEditableRangeMarkersInDocumentOrder(document);
            const paired: Set<EditableRangeStart> = new Set<EditableRangeStart>();
            for (const range of pairEditableRanges(markers)) {
                paired.add(range.editableRangeStart);
            }
            let open: EditableRangeStart | undefined;
            for (const marker of markers) {
                if (marker instanceof EditableRangeStart && !paired.has(marker) && marker.rangeId >= 0) {
                    open = marker;
                }
            }
            this.rangeIdValue = open !== undefined ? open.rangeId : nextEditableRangeId(document);
        } catch (error) {
            if (!(error instanceof DetachedObjectError)) {
                throw error;
            }
        }
    }
    /**
     * Residual attributes preserved for lossless serialization.
     *
     * @returns {ReadonlyArray<OpenXmlAttribute>} The result.
     * @private
     */
    residualAttributes(): ReadonlyArray<OpenXmlAttribute> {
        return this.residual;
    }
    /**
     * Gets the start marker that this end marker closes: the start with the same identifier in the document.
     * It is `undefined` when the marker is not attached to a document or has no start.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * let start: EditableRangeStart | undefined = range.editableRangeEnd.editableRangeStart;
     * ```
     *
     * @returns {EditableRangeStart | undefined} The matching start marker.
     * @private
     */
    get editableRangeStart(): EditableRangeStart | undefined {
        if (this.ownerParagraph === undefined || this.rangeIdValue < 0) {
            return undefined;
        }
        try {
            const range: EditableRange | undefined = editableRangeById(this.ownerParagraph.owningDocument(), this.rangeIdValue);
            return range === undefined ? undefined : range.editableRangeStart;
        } catch (error) {
            if (error instanceof DetachedObjectError) {
                return undefined;
            }
            throw error;
        }
    }
    /**
     * Creates a duplicate copy of the entity.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * let copy: EditableRangeEnd = range.editableRangeEnd.clone();
     * document.save('Output.docx');
     * ```
     *
     * @returns {EditableRangeEnd} Returns the copy of this marker.
     */
    clone(): EditableRangeEnd {
        return cloneEditableRangeEnd(this);
    }
    toOpenXml(): OpenXmlElement {
        const attributes: OpenXmlAttribute[] = [wmlAttr('id', String(this.rangeIdValue))];
        if (this.displacedByCustomXmlValue !== undefined) {
            attributes.push(wmlAttr('displacedByCustomXml', this.displacedByCustomXmlValue));
        }
        attributes.push(...this.residual);
        return wmlElement('permEnd', { attributes });
    }
}
/**
 * Represents an editable range, which pairs a start marker with its end marker and exposes the users or editor groups allowed to edit the enclosed content.
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(data);
 * for (let range of document.editableRanges) {
 *     range.editorGroup = EditorType.Editors;
 * }
 * document.protect(ProtectionType.AllowOnlyReading);
 * document.save('Output.docx');
 * ```
 *
 * @public
 */
export class EditableRange {
    private readonly startMarkerValue: EditableRangeStart;
    private readonly endMarkerValue: EditableRangeEnd;
    /**
     * @param {EditableRangeStart} start - The start.
     * @param {EditableRangeEnd} end - The end.
     * @private
     */
    constructor(start: EditableRangeStart, end: EditableRangeEnd) {
        this.startMarkerValue = start;
        this.endMarkerValue = end;
    }
    /**
     * Gets the identifier shared by the paired start and end markers as a number.
     *
     * @returns {number} Returns the numeric range identifier.
     * @private
     */
    get rangeId(): number {
        return this.startMarkerValue.rangeId;
    }
    /**
     * Gets the identifier of the editable range as a string.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * console.log(range.id);
     * document.save('Output.docx');
     * ```
     *
     * @returns {string} Returns the editable range identifier.
     */
    get id(): string {
        return this.editableRangeStart.id;
    }
    /**
     * Gets the start marker of the editable range.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * let start: EditableRangeStart = range.editableRangeStart;
     * console.log(start.id);
     * document.save('Output.docx');
     * ```
     *
     * @returns {EditableRangeStart} Returns the start marker associated with this editable range.
     */
    get editableRangeStart(): EditableRangeStart {
        return this.startMarkerValue;
    }
    /**
     * Gets the end marker of the editable range.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * let end: EditableRangeEnd = range.editableRangeEnd;
     * console.log(end.id);
     * document.save('Output.docx');
     * ```
     *
     * @returns {EditableRangeEnd} Returns the end marker associated with this editable range.
     */
    get editableRangeEnd(): EditableRangeEnd {
        return this.endMarkerValue;
    }
    /**
     * Gets or sets the editor group that is allowed to edit the editable range. The value is stored on the start marker, and assigning a group clears the single user.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * range.editorGroup = EditorType.Editors;
     * document.save('Output.docx');
     * ```
     *
     * @returns {EditorType | undefined} Returns the editor group assigned to the editable range.
     */
    get editorGroup(): EditorType | undefined {
        return this.startMarkerValue.editorGroup;
    }
    set editorGroup(value: EditorType | undefined) {
        this.startMarkerValue.editorGroup = value;
    }
    /**
     * Gets or sets the user who is permitted to edit the editable range. Assigning a user clears the editor group.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * range.singleUser = 'user1@contoso.com';
     * document.save('Output.docx');
     * ```
     *
     * @returns {string | undefined} Returns the user name assigned to the editable range.
     */
    get singleUser(): string | undefined {
        return this.startMarkerValue.singleUser;
    }
    set singleUser(value: string | undefined) {
        this.startMarkerValue.singleUser = value;
    }
    /**
     * Gets or sets the zero-based index of the first table column covered by the editable range.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * range.firstColumn = 0;
     * range.lastColumn = 2;
     * document.save('Output.docx');
     * ```
     *
     * @returns {number | undefined} Returns the first column index.
     */
    get firstColumn(): number | undefined {
        return this.startMarkerValue.firstColumn;
    }
    set firstColumn(value: number | undefined) {
        this.startMarkerValue.firstColumn = value;
    }
    /**
     * Gets or sets the zero-based index of the last table column covered by the editable range.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange = document.editableRanges.findById('0');
     * range.firstColumn = 0;
     * range.lastColumn = 2;
     * document.save('Output.docx');
     * ```
     *
     * @returns {number | undefined} Returns the last column index.
     */
    get lastColumn(): number | undefined {
        return this.startMarkerValue.lastColumn;
    }
    set lastColumn(value: number | undefined) {
        this.startMarkerValue.lastColumn = value;
    }
    /**
     * Whether both markers are paragraph inlines of the same paragraph.
     *
     * Requires a document walk; pass the owning document via
     * {@link editableRangeMarkersShareParagraph}.
     *
     * @param {WordDocument} document - The document.
     * @returns {boolean} The result.
     * @deprecated Prefer {@link editableRangeMarkersShareParagraph}.
     * @private
     */
    markersShareParagraph(document: WordDocument): boolean {
        return editableRangeMarkersShareParagraph(document, this);
    }
}
/**
 * Host location of a modeled editable-range marker.
 *
 * @private
 */
type MarkerLocation = {
    readonly kind: 'inline';
    readonly paragraph: Paragraph;
    readonly index: number;
} | {
    readonly kind: 'block';
    readonly document: WordDocument;
    readonly index: number;
};
/**
 * Whether both markers of a paired range are inlines of the same paragraph.
 *
 * @param {WordDocument} document - The document.
 * @param {EditableRange} range - The range.
 * @returns {boolean} The result.
 * @private
 */
export function editableRangeMarkersShareParagraph(document: WordDocument, range: EditableRange): boolean {
    const startLoc: MarkerLocation = locateMarker(document, range.editableRangeStart);
    const endLoc: MarkerLocation = locateMarker(document, range.editableRangeEnd);
    // TS 3.3 does not narrow unions through `(x == null ? undefined : x.kind)`.
    return (startLoc !== undefined &&
        endLoc !== undefined &&
        startLoc.kind === 'inline' &&
        endLoc.kind === 'inline' &&
        startLoc.paragraph === endLoc.paragraph);
}
/**
 * Locate a marker among document body blocks and paragraph inlines.
 *
 * @param {WordDocument} document - The document.
 * @param {EditableRangeStart | EditableRangeEnd} marker - The marker.
 * @returns {MarkerLocation | undefined} The result.
 * @private
 */
function locateMarker(document: WordDocument, marker: EditableRangeStart | EditableRangeEnd): MarkerLocation | undefined {
    const blocks: ReadonlyArray<BlockContent> = document.listBlocks();
    for (const [i, content] of blocks.entries()) {
        if (content === undefined) {
            continue;
        }
        if (content.type === 'feature' && content.value === marker) {
            return { kind: 'block', document, index: i };
        }
    }
    let found: MarkerLocation | undefined;
    visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => {
        if (found !== undefined) {
            return;
        }
        const content: ParagraphItem[] = paragraph.items.toArray();
        for (const [i, item] of content.entries()) {
            // TS 3.3 does not narrow ParagraphItem through `(x == null ? undefined : x.type)`.
            if (item !== undefined && item === marker) {
                found = { kind: 'inline', paragraph, index: i };
                return;
            }
        }
    });
    return found;
}
function removeMarkerAt(location: MarkerLocation, marker: EditableRangeStart | EditableRangeEnd): void {
    if (location.kind === 'inline') {
        location.paragraph.removeFeatureInline(marker);
        return;
    }
    const block: BlockContent = location.document.listBlocks()[location.index];
    if (block === undefined || block.type !== 'feature' || block.value !== marker) {
        throw new DetachedObjectError('Editable-range marker is no longer in this document');
    }
    location.document.removeBlockAt(location.index);
}
/**
 * Deep-clone a start marker, optionally overriding `rangeId`.
 *
 * Residual attributes are copied. Used by paragraph/content clone helpers that
 * re-insert ranges without sharing live marker instances.
 *
 * @param {EditableRangeStart} source - The source.
 * @param {Object} options - The options.
 * @returns {EditableRangeStart} The result.
 * @private
 */
export function cloneEditableRangeStart(source: EditableRangeStart, options?: {
    readonly rangeId?: number;
}): EditableRangeStart {
    let ts331: any;
    const rangeId: number = ((ts331 = options == null ? undefined : options.rangeId), ts331 != null ? ts331 : source.rangeId);
    const copy: EditableRangeStart = new EditableRangeStart(rangeId, {
        editorGroup: source.editorGroup,
        editor: source.singleUser,
        columnFirst: source.firstColumn,
        columnLast: source.lastColumn,
        displacedByCustomXml: source.displacedByCustomXml,
        residualAttributes: source.residualAttributes()
    });
    if (source.isEditorGroupMissing) {
        copy.markEditorGroupMissing();
    }
    return copy;
}
/**
 * Deep-clone an end marker, optionally overriding `rangeId`.
 *
 * @param {EditableRangeEnd} source - The source.
 * @param {Object} options - The options.
 * @returns {EditableRangeEnd} The result.
 * @private
 */
export function cloneEditableRangeEnd(source: EditableRangeEnd, options?: {
    readonly rangeId?: number;
}): EditableRangeEnd {
    const rangeId: number = options !== undefined && options.rangeId !== undefined ? options.rangeId : source.rangeId;
    const copy: EditableRangeEnd = new EditableRangeEnd(rangeId, {
        displacedByCustomXml: source.displacedByCustomXml,
        residualAttributes: source.residualAttributes()
    });
    copy.isAfterParagraphMark = source.isAfterParagraphMark;
    copy.isAfterCellMark = source.isAfterCellMark;
    copy.isAfterRowMark = source.isAfterRowMark;
    copy.isAfterTableMark = source.isAfterTableMark;
    copy.isRowSibling = source.isRowSibling;
    return copy;
}
/**
 * Clone a paired range’s markers onto a target document with a fresh pending id.
 *
 * Returns detached start/end clones (not inserted). Callers insert them into
 * the desired hosts. Both clones share the same pending id so they pair after
 * insertion. Does not mutate the source markers.
 *
 * @param {WordDocument} document - The document.
 * @param {EditableRange} range - The range.
 * @returns {Object} The result.
 * @private
 */
export function cloneEditableRangeForInsert(document: WordDocument, range: EditableRange): {
    readonly start: EditableRangeStart;
    readonly end: EditableRangeEnd;
} {
    const pendingId: number = nextEditableRangeId(document);
    return {
        start: cloneEditableRangeStart(range.editableRangeStart, { rangeId: pendingId }),
        end: cloneEditableRangeEnd(range.editableRangeEnd, { rangeId: pendingId })
    };
}
/**
 * Remove both markers of a paired editable range; enclosed content is kept.
 *
 * Markers may be paragraph inlines and/or body-level feature blocks. After
 * removal the pair is gone from query APIs; orphan policy does not apply
 * because both ends are deleted together.
 *
 * @param {WordDocument} document - Owning document (used for body-level marker removal)
 * @param {EditableRange} range - Pair view from a query or authoring API
 * @returns {void} Nothing
 * @throws {DocxError} `content/unknown-editable-range` when either marker
 *   is not found in the document.
 * @example
 * ```ts
 * const [range] = editableRangesInDocument(doc);
 * if (range) removeEditableRange(doc, range);
 * ```
 * @private
 */
export function removeEditableRange(document: WordDocument, range: EditableRange): void {
    const startLoc: MarkerLocation = locateMarker(document, range.editableRangeStart);
    const endLoc: MarkerLocation = locateMarker(document, range.editableRangeEnd);
    if (startLoc === undefined || endLoc === undefined) {
        throw new DocxError('content/unknown-editable-range', 'Editable range markers are not in this document');
    }
    // Remove higher document-order index first so lower indices stay valid.
    const startOrder: number = markerDocumentOrderKey(startLoc);
    const endOrder: number = markerDocumentOrderKey(endLoc);
    if (startOrder > endOrder) {
        removeMarkerAt(startLoc, range.editableRangeStart);
        // Re-locate end after start removal if both were body blocks with shifting indices.
        const endReloc: MarkerLocation = locateMarker(document, range.editableRangeEnd);
        if (endReloc === undefined) {
            throw new DocxError('content/unknown-editable-range', 'Editable range end marker is not in this document');
        }
        removeMarkerAt(endReloc, range.editableRangeEnd);
    }
    else {
        removeMarkerAt(endLoc, range.editableRangeEnd);
        const startReloc: MarkerLocation = locateMarker(document, range.editableRangeStart);
        if (startReloc === undefined) {
            throw new DocxError('content/unknown-editable-range', 'Editable range start marker is not in this document');
        }
        removeMarkerAt(startReloc, range.editableRangeStart);
    }
    rangeByStart.delete(range.editableRangeStart);
}
function markerDocumentOrderKey(location: MarkerLocation): number {
    if (location.kind === 'block') {
        // Body blocks ordered by block index; scale so they interleave roughly with
        // paragraph walks (block index * large stride).
        return location.index * 1000000;
    }
    // Prefer end-before-start removal within the same paragraph via content index.
    const blocks: ReadonlyArray<BlockContent> = location.paragraph.owningDocument().listBlocks();
    let blockIndex: number = 0;
    for (const [i, content] of blocks.entries()) {
        // TS 3.3 does not narrow BodyItem through `(x == null ? undefined : x.type)`.
        if (content !== undefined && content.type === 'paragraph' && content.paragraph === location.paragraph) {
            blockIndex = i;
            break;
        }
    }
    return blockIndex * 1000000 + location.index;
}
/**
 * Move a single modeled marker from one paragraph content slot to another.
 *
 * Used for same-document reorder tests; does not change `rangeId`. When the
 * marker is a body-level feature block, it is removed from the body and
 * inserted as an inline in the target paragraph.
 *
 * @param {WordDocument} document - The document.
 * @param {EditableRangeStart | EditableRangeEnd} marker - The marker.
 * @param {Paragraph} targetParagraph - The target paragraph.
 * @param {number} inlineIndex - The inline index.
 * @returns {void} Nothing is returned.
 * @private
 */
export function moveEditableRangeMarkerToParagraph(
    document: WordDocument,
    marker: EditableRangeStart | EditableRangeEnd,
    targetParagraph: Paragraph,
    inlineIndex: number
): void {
    const location: MarkerLocation = locateMarker(document, marker);
    if (location === undefined) {
        throw new DocxError('content/unknown-editable-range', 'Editable-range marker is not in this document');
    }
    if (targetParagraph.owningDocument() !== document) {
        throw new DocxError('content/invalid-editable-range', 'Target paragraph is not in this document');
    }
    removeMarkerAt(location, marker);
    let insertAt: number = inlineIndex;
    if (location.kind === 'inline' && location.paragraph === targetParagraph) {
        // After removal, indices after the old slot shift left by one.
        if (inlineIndex > location.index) {
            insertAt = inlineIndex - 1;
        }
    }
    if (insertAt < 0 || insertAt > targetParagraph.items.length) {
        throw new RangeError(`Feature inline index ${String(insertAt)} is out of range`);
    }
    targetParagraph.insertFeatureInlineAt(insertAt, EDITABLE_RANGES, marker);
}
/**
 * Remap every editable-range marker in a paragraph to fresh pending ids, pairing
 * starts with ends that share the previous id within the paragraph only.
 *
 * Intended for “clone paragraph then insert” flows so positive ids are not
 * duplicated in the document. Cross-paragraph half-clones keep unpaired markers
 * with new pending ids (one id per marker).
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {void} Nothing is returned.
 * @private
 */
export function remapEditableRangeIdsInParagraphToPending(paragraph: Paragraph): void {
    const document: WordDocument = paragraph.owningDocument();
    const content: ParagraphItem[] = paragraph.items.toArray();
    const oldToPending: Map<number, number> = new Map<number, number>();
    let nextId: number = nextEditableRangeId(document);
    const allocPending: () => number = (): number => {
        const candidate: number = nextId;
        nextId += 1;
        return candidate;
    };
    for (const item of content) {
        if (item instanceof EditableRangeStart || item instanceof EditableRangeEnd) {
            const oldId: number = item.rangeId;
            if (!oldToPending.has(oldId)) {
                oldToPending.set(oldId, allocPending());
            }
        }
    }
    for (const inline of content) {
        if (inline instanceof EditableRangeStart || inline instanceof EditableRangeEnd) {
            const pending: number = oldToPending.get(inline.rangeId);
            if (pending !== undefined) {
                inline.setRangeId(pending);
            }
        }
    }
}
/**
 * Clone all editable-range markers found as paragraph inlines, preserving local
 * pairing by assigning one fresh pending id per former id shared by start/end
 * in this paragraph.
 *
 * Returns new marker instances (not inserted). Non-range inlines are ignored —
 * callers building a full paragraph clone still need core paragraph clone support.
 *
 * @param {WordDocument} document - The document.
 * @param {Paragraph} sourceParagraph - The source paragraph.
 * @returns {Object} The result.
 * @private
 */
export function cloneEditableRangeMarkersFromParagraph(document: WordDocument, sourceParagraph: Paragraph): {
    readonly markers: ReadonlyArray<{
        readonly index: number;
        readonly marker: EditableRangeStart | EditableRangeEnd;
    }>;
} {
    const oldToPending: Map<number, number> = new Map<number, number>();
    let nextId: number = nextEditableRangeId(document);
    const allocPending: () => number = (): number => {
        const candidate: number = nextId;
        nextId += 1;
        return candidate;
    };
    const content: ParagraphItem[] = sourceParagraph.items.toArray();
    for (const inline of content) {
        if (inline instanceof EditableRangeStart || inline instanceof EditableRangeEnd) {
            if (!oldToPending.has(inline.rangeId)) {
                oldToPending.set(inline.rangeId, allocPending());
            }
        }
    }
    const markers: {
        index: number;
        marker: EditableRangeStart | EditableRangeEnd;
    }[] = [];
    for (const [i, inline] of content.entries()) {
        // TS 3.3 does not narrow ParagraphItem through `(x == null ? undefined : x.type)`.
        if (inline === undefined) {
            continue;
        }
        const pending: number = oldToPending.get(inline instanceof EditableRangeStart || inline instanceof EditableRangeEnd
            ? inline.rangeId
            : Number.NaN);
        if (pending === undefined) {
            continue;
        }
        if (inline instanceof EditableRangeStart) {
            markers.push({
                index: i,
                marker: cloneEditableRangeStart(inline, { rangeId: pending })
            });
        }
        else if (inline instanceof EditableRangeEnd) {
            markers.push({
                index: i,
                marker: cloneEditableRangeEnd(inline, { rangeId: pending })
            });
        }
    }
    return { markers };
}
function parseEditableRangeStart(element: OpenXmlElement): EditableRangeStart | undefined {
    if (!isWml(element, 'permStart')) {
        return undefined;
    }
    const rangeId: number = parseDecimalId(wmlAttribute(element, 'id'));
    if (rangeId === undefined) {
        // Non-decimal or missing w:id — stay opaque so bytes are preserved verbatim.
        return undefined;
    }
    const consumed: Set<string> = new Set<string>(['id']);
    const editorGroupRaw: string = wmlAttribute(element, 'edGrp');
    const editorGroup: EditorType = parseEditorGroup(editorGroupRaw);
    if (editorGroupRaw !== undefined && editorGroup !== undefined) {
        consumed.add('edGrp');
    }
    const editor: string = wmlAttribute(element, 'ed');
    if (editor !== undefined) {
        consumed.add('ed');
    }
    const columnFirstRaw: string = wmlAttribute(element, 'colFirst');
    const columnFirst: number = parseColumn(columnFirstRaw);
    if (columnFirstRaw !== undefined && columnFirst !== undefined) {
        consumed.add('colFirst');
    }
    const columnLastRaw: string = wmlAttribute(element, 'colLast');
    const columnLast: number = parseColumn(columnLastRaw);
    if (columnLastRaw !== undefined && columnLast !== undefined) {
        consumed.add('colLast');
    }
    const displacedRaw: string = wmlAttribute(element, 'displacedByCustomXml');
    const displacedByCustomXml: DisplacedByCustomXml = parseDisplaced(displacedRaw);
    if (displacedRaw !== undefined && displacedByCustomXml !== undefined) {
        consumed.add('displacedByCustomXml');
    }
    return new EditableRangeStart(rangeId, {
        editorGroup,
        editor,
        columnFirst,
        columnLast,
        displacedByCustomXml,
        residualAttributes: residualAttributesOf(element, consumed)
    });
}
function parseEditableRangeEnd(element: OpenXmlElement): EditableRangeEnd | undefined {
    if (!isWml(element, 'permEnd')) {
        return undefined;
    }
    const rangeId: number = parseDecimalId(wmlAttribute(element, 'id'));
    if (rangeId === undefined) {
        return undefined;
    }
    const consumed: Set<string> = new Set<string>(['id']);
    const displacedRaw: string = wmlAttribute(element, 'displacedByCustomXml');
    const displacedByCustomXml: DisplacedByCustomXml = parseDisplaced(displacedRaw);
    if (displacedRaw !== undefined && displacedByCustomXml !== undefined) {
        consumed.add('displacedByCustomXml');
    }
    return new EditableRangeEnd(rangeId, {
        displacedByCustomXml,
        residualAttributes: residualAttributesOf(element, consumed)
    });
}
type EditableRangeMarker = EditableRangeStart | EditableRangeEnd;
/**
 * WordDocument-order walk of modeled editable-range markers.
 *
 * Visits:
 * - body-level feature blocks that are start/end markers
 * - inline markers inside every paragraph reachable via
 *   {@link visitParagraphsInDocumentOrder} (main body and nested feature
 *   paragraphs such as table cells)
 *
 * Body-level markers that sit between paragraphs are emitted when their
 * owning block is visited, before subsequent paragraphs. Nested table-cell
 * body-level markers that are not paragraph inlines are only visible when
 * hosted as paragraph inlines (common Word placement).
 *
 * @param {WordDocument} document - The document.
 * @returns {EditableRangeMarker[]} The result.
 * @private
 */
function collectEditableRangeMarkersInDocumentOrder(document: WordDocument): EditableRangeMarker[] {
    const markers: EditableRangeMarker[] = [];
    const seen: Set<EditableRangeStart | EditableRangeEnd> = new Set<EditableRangeMarker>();
    const push: (marker: EditableRangeStart | EditableRangeEnd) => void = (marker: EditableRangeMarker): void => {
        if (seen.has(marker)) {
            return;
        }
        seen.add(marker);
        markers.push(marker);
    };
    const visitParagraphInlines: (paragraph: Paragraph) => void = (paragraph: Paragraph): void => {
        for (const inline of paragraph.items) {
            if (inline instanceof EditableRangeStart || inline instanceof EditableRangeEnd) {
                push(inline);
            }
        }
    };
    // Interleave body-level markers with paragraphs in listBlocks order.
    // For nested feature paragraphs (tables), fall back to the registry walker
    // after finishing the top-level block stream so cell inlines are included
    // once, without double-counting top-level paragraphs already visited.
    const topLevelParagraphs: Set<Paragraph> = new Set<Paragraph>();
    for (const block of document.listBlocks()) {
        if (block.type === 'paragraph') {
            topLevelParagraphs.add(block.paragraph);
            visitParagraphInlines(block.paragraph);
            continue;
        }
        if (block.type === 'feature') {
            if (block.value instanceof EditableRangeStart || block.value instanceof EditableRangeEnd) {
                push(block.value);
            }
        }
    }
    visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => {
        if (topLevelParagraphs.has(paragraph)) {
            return;
        }
        visitParagraphInlines(paragraph);
    });
    return markers;
}
function forEachEditableRangeMarker(document: WordDocument, visit: (marker: EditableRangeMarker) => void): void {
    for (const marker of collectEditableRangeMarkersInDocumentOrder(document)) {
        visit(marker);
    }
}
function collectEditableRangeIds(document: WordDocument, visit: (rangeId: number) => void): void {
    forEachEditableRangeMarker(document, (marker: EditableRangeStart | EditableRangeEnd) => {
        visit(marker.rangeId);
    });
}
/**
 * Pair starts to ends in document order (ECMA one-start/one-end by id).
 *
 * For each start, the matching end is the first subsequent unpaired end with
 * the same id. Duplicate starts before an end: first start pairs; later starts
 * remain unpaired. Orphan ends remain unpaired. All markers stay in the DOM.
 *
 * @private
 */
/** Stable EditableRange identity for a start marker while its paired end is unchanged. */
const rangeByStart: WeakMap<EditableRangeStart, EditableRange> = new WeakMap<EditableRangeStart, EditableRange>();
function pairViewForMarkers(start: EditableRangeStart, end: EditableRangeEnd): EditableRange {
    let range: EditableRange = rangeByStart.get(start);
    if (range === undefined || range.editableRangeEnd !== end) {
        range = new EditableRange(start, end);
        rangeByStart.set(start, range);
    }
    return range;
}
function pairEditableRanges(markers: ReadonlyArray<EditableRangeMarker>): EditableRange[] {
    const pairedEnd: Set<EditableRangeEnd> = new Set<EditableRangeEnd>();
    const ranges: EditableRange[] = [];
    for (const [i, marker] of markers.entries()) {
        if (!(marker instanceof EditableRangeStart)) {
            continue;
        }
        const start: EditableRangeStart = marker;
        for (let j: number = i + 1; j < markers.length; j += 1) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
            const candidate: EditableRangeStart | EditableRangeEnd = markers[j];
            if (!(candidate instanceof EditableRangeEnd)) {
                continue;
            }
            if (candidate.rangeId !== start.rangeId) {
                continue;
            }
            if (pairedEnd.has(candidate)) {
                continue;
            }
            pairedEnd.add(candidate);
            let range: EditableRange = rangeByStart.get(start);
            if (range === undefined || range.editableRangeEnd !== candidate) {
                range = new EditableRange(start, candidate);
                rangeByStart.set(start, range);
            }
            ranges.push(range);
            break;
        }
    }
    return ranges;
}
/**
 * All paired editable ranges in document order of their start markers.
 *
 * Walks body-level markers and paragraph inlines (including nested feature
 * paragraphs such as table cells). Unpaired start/end markers are omitted from
 * the list but remain in the DOM and continue to serialize.
 *
 * @param {WordDocument} document - WordDocument whose body is walked
 * @returns {ReadonlyArray<EditableRange>} Stable pair views (same start marker → same `EditableRange` object)
 * @example
 * ```ts
 * for (const range of editableRangesInDocument(doc)) {
 *   console.log(range.rangeId, range.editorGroup);
 * }
 * ```
 * @private
 */
export function editableRangesInDocument(document: WordDocument): ReadonlyArray<EditableRange> {
    return pairEditableRanges(collectEditableRangeMarkersInDocumentOrder(document));
}
/**
 * Paired editable ranges whose start marker lies in this paragraph.
 *
 * The matching end may be in the same paragraph, a later paragraph, or a
 * body-level feature block. Unpaired starts in the paragraph are omitted.
 *
 * @param {Paragraph} paragraph - Paragraph that may host start markers
 * @returns {ReadonlyArray<EditableRange>} Subset of {@link editableRangesInDocument} for this paragraph
 * @example
 * ```ts
 * const starts = editableRangesStartingInParagraph(doc.body.paragraphs[0]!);
 * ```
 * @private
 */
export function editableRangesStartingInParagraph(paragraph: Paragraph): ReadonlyArray<EditableRange> {
    // Pair against the full document stream so cross-paragraph ends resolve.
    const owner: WordDocument = paragraph.owningDocument();
    const all: ReadonlyArray<EditableRange> = editableRangesInDocument(owner);
    return all.filter((range: EditableRange) => {
        for (const inline of paragraph.items) {
            if (inline === range.editableRangeStart) {
                return true;
            }
        }
        return false;
    });
}
/**
 * First paired editable range with this range identifier, if any.
 *
 * When duplicate starts share an id, the first start in document order that
 * successfully pairs wins (see pairing algorithm).
 *
 * @param {WordDocument} document - WordDocument to search
 * @param {number} rangeId - `w:id` value (`EditableRange.rangeId`)
 * @returns {EditableRange | undefined} First matching pair, or `undefined`
 * @example
 * ```ts
 * const range = editableRangeById(doc, 0);
 * ```
 * @private
 */
export function editableRangeById(document: WordDocument, rangeId: number): EditableRange | undefined {
    for (const range of editableRangesInDocument(document)) {
        if (range.rangeId === rangeId) {
            return range;
        }
    }
    return undefined;
}
/**
 * Modeled editable-range markers in document order (paired and unpaired).
 *
 * Useful for diagnostics and tests; public authoring stays on pair views.
 *
 * @param {WordDocument} document - WordDocument whose markers are listed
 * @returns {ReadonlyArray<EditableRangeMarker>} Start and end markers in document order
 * @private
 */
export function editableRangeMarkersInDocument(document: WordDocument): ReadonlyArray<EditableRangeMarker> {
    return collectEditableRangeMarkersInDocumentOrder(document);
}
/**
 * Removes a marker from wherever it sits (paragraph inline or body-level block).
 *
 * @param {WordDocument} document - The document.
 * @param {EditableRangeMarker} marker - The marker.
 * @returns {void} Nothing is returned.
 * @private
 */
function removeMarkerFromDocument(document: WordDocument, marker: EditableRangeMarker): void {
    if (marker.ownerParagraph !== undefined) {
        marker.ownerParagraph.items.remove(marker);
        return;
    }
    const location: MarkerLocation | undefined = locateMarker(document, marker);
    if (location !== undefined) {
        removeMarkerAt(location, marker);
    }
}

/**
 * Normalizes the editable ranges of a document the way Microsoft Word does on load.
 *
 * - A start without a matching end, and an end without a matching start, are removed.
 * - Of several starts that share an id before the matching end, the first one is kept.
 * - Valid ranges that reuse an id receive unique generated ids (start and end together).
 * - A start without an editor group or single editor gets the group `none`.
 *
 * After this pass the markers in the DOM form exactly the ranges of {@link EditableRangeCollection}.
 *
 * @param {WordDocument} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function normalizeEditableRanges(document: WordDocument): void {
    const markers: EditableRangeMarker[] = collectEditableRangeMarkersInDocumentOrder(document);
    if (markers.length === 0) {
        return;
    }
    const open: Map<number, EditableRangeStart> = new Map<number, EditableRangeStart>();
    const drop: EditableRangeMarker[] = [];
    const pairs: Array<{ start: EditableRangeStart; end: EditableRangeEnd }> = [];
    let nextId: number = 0;
    for (const marker of markers) {
        if (marker.rangeId >= nextId) {
            nextId = marker.rangeId + 1;
        }
        if (marker instanceof EditableRangeStart) {
            if (open.has(marker.rangeId)) {
                drop.push(marker);
            } else {
                open.set(marker.rangeId, marker);
            }
            continue;
        }
        const start: EditableRangeStart | undefined = open.get(marker.rangeId);
        if (start === undefined) {
            drop.push(marker);
            continue;
        }
        open.delete(marker.rangeId);
        pairs.push({ start, end: marker });
    }
    open.forEach((start: EditableRangeStart) => {
        drop.push(start);
    });
    for (const marker of drop) {
        removeMarkerFromDocument(document, marker);
    }
    pairs.sort((a: { start: EditableRangeStart }, b: { start: EditableRangeStart }) => markers.indexOf(a.start) - markers.indexOf(b.start));
    const used: Set<number> = new Set<number>();
    for (const pair of pairs) {
        if (used.has(pair.start.rangeId)) {
            pair.start.setRangeId(nextId);
            pair.end.setRangeId(nextId);
            nextId += 1;
        }
        used.add(pair.start.rangeId);
        if (pair.start.editorGroup === undefined && pair.start.singleUser === undefined &&
            !pair.start.residualAttributes().some((a: OpenXmlAttribute) => a.localName === 'edGrp')) {
            pair.start.markEditorGroupMissing();
        }
    }
}

registerAfterLoadHandler(normalizeEditableRanges);

function materializeEditableRangeIds(document: WordDocument): void {
    const remap: Map<number, number> = new Map<number, number>();
    let nextId: number = 0;
    collectEditableRangeIds(document, (rangeId: number) => {
        if (rangeId >= 0 && rangeId >= nextId) {
            nextId = rangeId + 1;
        }
    });
    forEachEditableRangeMarker(document, (marker: EditableRangeStart | EditableRangeEnd) => {
        if (!marker.isPendingRangeId()) {
            return;
        }
        const pendingId: number = marker.rangeId;
        let resolved: number = remap.get(pendingId);
        if (resolved === undefined) {
            resolved = nextId;
            nextId += 1;
            remap.set(pendingId, resolved);
        }
        marker.setRangeId(resolved);
    });
}
/**
 * Next free non-negative editable-range id for the document (max existing + 1).
 *
 * Does not allocate or mutate markers; save-time materialization still remaps
 * pending negative ids independently.
 *
 * @param {WordDocument} document - WordDocument to scan
 * @returns {number} Smallest non-negative id not used by any marker
 * @private
 */
export function nextEditableRangeId(document: WordDocument): number {
    let nextId: number = 0;
    collectEditableRangeIds(document, (rangeId: number) => {
        if (rangeId >= 0 && rangeId >= nextId) {
            nextId = rangeId + 1;
        }
    });
    return nextId;
}
/**
 * Represents the read-only collection of editable ranges in a document. It always reflects the current content of the document.
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(data);
 * let ranges: EditableRangeCollection = document.editableRanges;
 * for (let i: number = 0; i < ranges.count; i++) {
 *     ranges.item(i).singleUser = 'user1@contoso.com';
 * }
 * document.save('Output.docx');
 * ```
 *
 * @public
 */
export class EditableRangeCollection implements Iterable<EditableRange> {
    readonly [index: number]: EditableRange;
    private readonly document: WordDocument;
    private indexedLength: number = 0;
    /**
     * @param {WordDocument} document - Owning document.
     * @private
     */
    constructor(document: WordDocument) {
        this.document = document;
    }
    /**
     * Gets the number of editable ranges in the document.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let ranges: EditableRangeCollection = document.editableRanges;
     * console.log(ranges.count);
     * document.save('Output.docx');
     * ```
     *
     * @returns {number} Returns the number of editable ranges.
     */
    get count(): number {
        return editableRangesInDocument(this.document).length;
    }
    /**
     * Gets the editable range at the specified zero-based position in document order.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange | undefined = document.editableRanges.item(0);
     * if (range) {
     *     range.singleUser = 'user1@contoso.com';
     * }
     * document.save('Output.docx');
     * ```
     *
     * @param {number} index - Specifies the zero-based index.
     * @returns {EditableRange | undefined} Returns the editable range at the specified index; otherwise, undefined.
     */
    item(index: number): EditableRange | undefined {
        const all: ReadonlyArray<EditableRange> = editableRangesInDocument(this.document);
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
        return index >= 0 && index < all.length && index === Math.floor(index) ? all[index] : undefined;
    }
    /**
     * Finds an editable range by its identifier.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange | undefined = document.editableRanges.findById('0');
     * if (range) {
     *     range.editorGroup = EditorType.Everyone;
     * }
     * document.save('Output.docx');
     * ```
     *
     * @param {number | string} id - Specifies the editable range identifier.
     * @returns {EditableRange | undefined} Returns the matching editable range; otherwise, undefined.
     */
    findById(id: number | string): EditableRange | undefined {
        let numeric: number = NaN;
        if (typeof id === 'number') {
            numeric = id;
        } else if (typeof id === 'string' && /^\d+$/.test(id.trim())) {
            numeric = parseInt(id.trim(), 10);
        }
        return isFinite(numeric) ? editableRangeById(this.document, numeric) : undefined;
    }
    /**
     * Removes the specified editable range from the document. Both markers are removed and the enclosed content is kept.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let range: EditableRange | undefined = document.editableRanges.findById('0');
     * if (range) {
     *     document.editableRanges.remove(range);
     * }
     * document.save('Output.docx');
     * ```
     *
     * @param {EditableRange} editableRange - Specifies the editable range to remove.
     * @returns {void}
     * @throws {DocxError} Thrown when the editable range does not belong to this document.
     */
    remove(editableRange: EditableRange): void {
        removeEditableRange(this.document, editableRange);
        this.rebuildIndexProperties();
    }
    /**
     * Removes the editable range at the specified zero-based position.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * if (document.editableRanges.count > 0) {
     *     document.editableRanges.removeAt(0);
     * }
     * document.save('Output.docx');
     * ```
     *
     * @param {number} index - Specifies the zero-based index of the editable range to remove.
     * @returns {void}
     * @throws {RangeError} Thrown when the index is out of range.
     */
    removeAt(index: number): void {
        const range: EditableRange | undefined = this.item(index);
        if (range === undefined) {
            throw new RangeError('Editable range index ' + String(index) + ' is out of range');
        }
        this.remove(range);
    }
    /**
     * Refreshes the numeric index properties (`collection[0]`) from the document. Property
     * access cannot tell an index from an id (`collection['0']`), so numbers address by position;
     * use {@link EditableRangeCollection.findById} to look a range up by id.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    rebuildIndexProperties(): void {
        const items: ReadonlyArray<EditableRange> = editableRangesInDocument(this.document);
        const limit: number = Math.max(items.length, this.indexedLength);
        for (let i: number = 0; i < limit; i += 1) {
            if (i < items.length) {
                // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
                Object.defineProperty(this, String(i), { value: items[i], writable: false, enumerable: true, configurable: true });
            } else {
                delete (this as unknown as { [key: string]: unknown })[String(i)];
            }
        }
        this.indexedLength = items.length;
    }
    /**
     * @returns {Iterator<EditableRange>} Iterator over a snapshot of the ranges.
     */
    [Symbol.iterator](): Iterator<EditableRange> {
        const items: ReadonlyArray<EditableRange> = editableRangesInDocument(this.document);
        let i: number = 0;
        return {
            next(): IteratorResult<EditableRange> {
                if (i >= items.length) {
                    return { done: true, value: undefined as unknown as EditableRange };
                }
                return { done: false, value: items[i++] };
            }
        };
    }
}
const editableRangeCollections: WeakMap<WordDocument, EditableRangeCollection> = new WeakMap<WordDocument, EditableRangeCollection>();
Object.defineProperty(WordDocument.prototype, 'editableRanges', {
    configurable: true,
    enumerable: false,
    get(this: WordDocument): EditableRangeCollection {
        let collection: EditableRangeCollection = editableRangeCollections.get(this);
        if (collection === undefined) {
            collection = new EditableRangeCollection(this);
            editableRangeCollections.set(this, collection);
        }
        collection.rebuildIndexProperties();
        return collection;
    }
});
let registered: boolean = false;
/**
 * Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetEditableRangesFeatureForTests(): void {
    registered = false;
}
/**
 * Register the editable-ranges feature handlers. Idempotent.
 *
 * Registers inline handlers (`w:permStart` / `w:permEnd` inside paragraphs),
 * the matching body block handlers (run-level markers between paragraphs), and
 * the save-time materialization pass that remaps pending negative identifiers
 * to the next free non-negative `w:id`. When this module is not imported,
 * editable-range markup stays opaque and is preserved byte-for-byte.
 *
 * @returns {void} Nothing
 * @example
 * ```ts
 * import { registerEditableRangesFeature } from '@syncfusion/ej2-docx/editable-ranges';
 * registerEditableRangesFeature();
 * ```
 * @private
 */
export function registerEditableRangesFeature(): void {
    if (registered) {
        return;
    }
    registered = true;
    registerFeature({ id: EDITABLE_RANGES });
    registerParagraphElementClassifier((item: ParagraphItem): ParagraphElementType | undefined => (item instanceof EditableRangeStart || item instanceof EditableRangeEnd ? 'editableRange' : undefined));
    registerFeatureInlineHandler({
        featureId: EDITABLE_RANGES,
        wmlLocalName: 'permStart',
        tryParse(element: OpenXmlElement): EditableRangeStart | undefined {
            return parseEditableRangeStart(element);
        }
    });
    registerFeatureInlineHandler({
        featureId: EDITABLE_RANGES,
        wmlLocalName: 'permEnd',
        tryParse(element: OpenXmlElement): EditableRangeEnd | undefined {
            return parseEditableRangeEnd(element);
        }
    });
    registerFeatureBlockHandler({
        featureId: EDITABLE_RANGES,
        wmlLocalName: 'permStart',
        tryParse(element: OpenXmlElement): EditableRangeStart | undefined {
            return parseEditableRangeStart(element);
        }
    });
    registerFeatureBlockHandler({
        featureId: EDITABLE_RANGES,
        wmlLocalName: 'permEnd',
        tryParse(element: OpenXmlElement): EditableRangeEnd | undefined {
            return parseEditableRangeEnd(element);
        }
    });
    registerBoundaryMarkers({
        startClass: EditableRangeStart,
        endClass: EditableRangeEnd,
        parseStart: parseEditableRangeStart,
        parseEnd: parseEditableRangeEnd,
        isPair(start: ParagraphItem, end: ParagraphItem): boolean {
            return start instanceof EditableRangeStart && end instanceof EditableRangeEnd && start.rangeId === end.rangeId;
        }
    });
    registerFeatureMaterializeHandler({
        featureId: EDITABLE_RANGES,
        materialize(document: WordDocument): void {
            materializeEditableRangeIds(document);
        }
    });
}
/**
 * Whether paragraph inline content is a modeled editable-range start marker
 * (`w:permStart`) from this module.
 *
 * @param {ParagraphItem} inline - The inline.
 * @returns {Object} The result.
 * @private
 */
export function isEditableRangeStartInline(
    inline: ParagraphItem
): inline is EditableRangeStart {
    return inline instanceof EditableRangeStart;
}
/**
 * Whether paragraph inline content is a modeled editable-range end marker
 * (`w:permEnd`) from this module.
 *
 * @param {ParagraphItem} inline - The inline.
 * @returns {Object} The result.
 * @private
 */
export function isEditableRangeEndInline(
    inline: ParagraphItem
): inline is EditableRangeEnd {
    return inline instanceof EditableRangeEnd;
}
/**
 * Appends a new editable range start marker to this paragraph and allocates its identifier
 * (DocIO `IWParagraph.AppendEditableRangeStart`).
 *
 * @param {Paragraph} this - The paragraph receiving the marker.
 * @returns {EditableRangeStart} The created start marker.
 * @private
 */
Paragraph.prototype.appendEditableRangeStart = function (this: Paragraph): EditableRangeStart {
    const start: EditableRangeStart = new EditableRangeStart(this.owningDocument());
    this.appendFeatureInline(EDITABLE_RANGES, start);
    return start;
};
/**
 * Appends an end marker to this paragraph, paired with `editableRangeStart` or, when omitted,
 * with the last editable range start in the document (DocIO `IWParagraph.AppendEditableRangeEnd`).
 *
 * @param {Paragraph} this - The paragraph receiving the marker.
 * @param {EditableRangeStart} editableRangeStart - The start marker to close.
 * @returns {EditableRangeEnd} The created end marker.
 * @private
 */
Paragraph.prototype.appendEditableRangeEnd = function (this: Paragraph, editableRangeStart?: EditableRangeStart): EditableRangeEnd {
    let start: EditableRangeStart | undefined = editableRangeStart;
    if (start === undefined) {
        for (const marker of collectEditableRangeMarkersInDocumentOrder(this.owningDocument())) {
            if (marker instanceof EditableRangeStart) {
                start = marker;
            }
        }
    }
    if (start === undefined) {
        throw new DocxError('content/unknown-editable-range', 'There is no editable range start to close');
    }
    const end: EditableRangeEnd = new EditableRangeEnd(start.rangeId);
    this.appendFeatureInline(EDITABLE_RANGES, end);
    return end;
};
/**
 * Feature id string for editable-range markers (`editable-ranges`).
 *
 * @private
 */
export const EDITABLE_RANGES_FEATURE_ID: FeatureId = EDITABLE_RANGES;
registerEditableRangesFeature();
