import { DocxError } from '../../core/errors/docx-error';
import { EntityType } from '../document/entity-type';
import { registerAlwaysOnBodyFeatureBootstrap } from '../document/body-always-on';
import { ParagraphElementType, registerParagraphElementClassifier } from '../document/element-classifiers';
import { WordDocument } from '../document/document';
import { ParagraphItem } from '../document/paragraph-item';
import { BlockContent, Paragraph } from '../document/paragraph';
import { Body } from '../document/body';
import { BodyItem } from '../document/body-item';
import { Section } from '../document/section';
import {
    TextRange
} from '../document/text-range';
import { isWml, wmlAttr, wmlElement } from '../document/wml';
import {
    featureId,
    registerFeature,
    registerFeatureInlineHandler,
    registerFeatureMaterializeHandler
} from '../../core/registry/index';
import { OpenXmlAttribute, OpenXmlElement } from '../../core/xml/index';
import { FeatureId } from '../../core/registry/feature-registry';


const BOOKMARKS: FeatureId = featureId('bookmarks');

/**
 * Attributes the bookmark model consumes; everything else is residual.
 *
 * @private
 */
const MODELED_ATTRIBUTE_LOCAL_NAMES: ReadonlyArray<string> = [
    'id',
    'name',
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
 * consumed. Invalid modeled values stay residual so they round-trip.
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

function parseBookmarkId(raw: string | undefined): number | undefined {
    if (raw === undefined || !/^\d+$/.test(raw)) {
        return undefined;
    }
    return Number.parseInt(raw, 10);
}

function parseColumnIndex(raw: string | undefined): number | undefined {
    return parseBookmarkId(raw);
}

/**
 * Whether `name` is usable as `w:name` (non-empty after rejecting whitespace-only).
 *
 * @param {string} name - The name.
 * @returns {boolean} The result.
 * @private
 */
function isValidBookmarkName(name: string): boolean {
    if (name.length === 0) {
        return false;
    }
    // Reject whitespace-only names (Word authoring parity).
    for (let i: number = 0; i < name.length; i += 1) {
        const c: number = name.charCodeAt(i);
        if (c !== 0x20 && c !== 0x09 && c !== 0x0a && c !== 0x0d) {
            return true;
        }
    }
    return false;
}

function assertValidBookmarkName(name: string): void {
    if (!isValidBookmarkName(name)) {
        throw new DocxError('content/invalid-bookmark', 'Bookmark name must not be empty');
    }
}

/**
 * Normalize a bookmark name for case-insensitive comparison.
 * Converts to lowercase for matching purposes.
 *
 * @param {string} name - The name to normalize
 * @returns {string} Normalized name (lowercase)
 * @private
 */
function normalizeBookmarkName(name: string): string {
    return name.toLowerCase();
}

function assertNonNegativeInteger(value: number, label: string): void {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || Math.floor(value) !== value) {
        throw new DocxError('content/invalid-bookmark', label + ' must be a non-negative integer');
    }
}

/**
 * Represents the start of a bookmark in a document.
 *
 * A bookmark start must be paired with a corresponding {@link BookmarkEnd}. It can be inserted directly into {@link Paragraph.items}.
 *
 * @example
 * ```ts
 * const bookmark = new BookmarkStart('CustomerDetails');
 * paragraph.items.add(bookmark);
 * ```
 * @public
 */
export class BookmarkStart extends ParagraphItem {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.BookmarkStart;
    }
    private bookmarkIdValue: number;
    private readonly nameValue: string;
    private firstColumnValue: number;
    private lastColumnValue: number;
    private readonly residual: OpenXmlAttribute[];
    private displacedByCustomXmlValue: string | undefined;
    private registry: BookmarkCollection | undefined;

    /**
     * Discriminant for paragraph items collection type checking.
     *
     * @private
     */
    // eslint-disable-next-line @typescript-eslint/prefer-as-const -- `as const` needs TypeScript 3.4+, newer than this project's compiler
    readonly type: 'bookmarkStart' = 'bookmarkStart';

    /**
     * Create a bookmark start marker with a name.
     *
     * Public API: allocates pending negative ID that will be materialized at save time.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.create();
     * let paragraph: Paragraph = document.lastSection.body.appendParagraph();
     * paragraph.appendText('Customer: ');
     * paragraph.items.add(new BookmarkStart('Bookmark1'));
     * paragraph.appendText('Contoso');
     * paragraph.items.add(new BookmarkEnd('Bookmark1'));
     * document.save('Result.docx');
     * ```
     *
     * @param name - Bookmark name (`w:name`); must be non-empty, not whitespace-only
     * @throws {DocxError} with code `content/invalid-bookmark` if name is invalid
     * @public
     */
    constructor(name: string);
    /**
     * @private
     */
    constructor(
        /**
         * Gets or sets the name.
         */
        name: string,
        bookmarkId: number,
        /**
         * Gets or sets the first column.
         */
        firstColumn: number,
        /**
         * Gets or sets the last column.
         */
        lastColumn: number,
        residualAttributes: OpenXmlAttribute[]
    );
    /**
     * Initializes a new instance of the BookmarkStart class.
     *
     * @param {string} name - Specifies the name.
     * @param {number} bookmarkId - Specifies the bookmark id.
     * @param {number} firstColumn - Specifies the first column.
     * @param {number} lastColumn - Specifies the last column.
     * @param {OpenXmlAttribute[]} residualAttributes - Specifies the residual attributes.
     */
    constructor(
        /**
         * Gets or sets the name.
         */
        name: string,
        bookmarkId?: number,
        /**
         * Gets or sets the first column.
         */
        firstColumn?: number,
        /**
         * Gets or sets the last column.
         */
        lastColumn?: number,
        residualAttributes?: OpenXmlAttribute[]
    ) {
        super();
        assertValidBookmarkName(name);
        this.nameValue = name;
        this.bookmarkIdValue = bookmarkId !== undefined ? bookmarkId : -1;
        this.firstColumnValue = firstColumn !== undefined ? firstColumn : -1;
        this.lastColumnValue = lastColumn !== undefined ? lastColumn : -1;
        if (residualAttributes) {
            this.residual = residualAttributes.slice();
        } else {
            this.residual = [];
        }
    }

    /**
     * Create a bookmark start marker from parsed OOXML.
     *
     * @param {number} bookmarkId - Parsed w:id value (non-negative)
     * @param {string} name - Parsed w:name value
     * @param {Object} options - Optional parsed attributes
     * @returns {BookmarkStart} Parsed BookmarkStart
     * @private
     */
    static createFromOpenXml(
        bookmarkId: number,
        /**
         * Gets or sets the name.
         */
        name: string,
        options?: {
            readonly firstColumn?: number;
            readonly lastColumn?: number;
            readonly residualAttributes?: ReadonlyArray<OpenXmlAttribute>;
            readonly displacedByCustomXml?: string;
        }
    ): BookmarkStart {
        if (!isValidBookmarkName(name)) {
            throw new DocxError('content/invalid-bookmark', 'Invalid bookmark name from XML');
        }
        const created: BookmarkStart = new BookmarkStart(
            name,
            bookmarkId,
            options !== undefined && options.firstColumn !== undefined ? options.firstColumn : -1,
            options !== undefined && options.lastColumn !== undefined ? options.lastColumn : -1,
            options !== undefined && options.residualAttributes !== undefined ? Array.from(options.residualAttributes) : []
        );
        created.displacedByCustomXmlValue = options !== undefined ? options.displacedByCustomXml : undefined;
        return created;
    }

    /**
     * `w:displacedByCustomXml` (`next` | `prev`), or `undefined` when absent.
     *
     * @private
     */
    get displacedByCustomXml(): string | undefined {
        return this.displacedByCustomXmlValue;
    }
    set displacedByCustomXml(value: string | undefined) {
        this.displacedByCustomXmlValue = value;
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    protected onAttachedToOwner(): void {
        this.registry = registerMarkerWithDocument(this);
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    protected onDetached(): void {
        if (this.registry !== undefined) {
            this.registry.detachMarker(this);
            this.registry = undefined;
        }
    }

    /**
     * Bookmark identifier shared with the paired end marker (`w:id`).
     * Negative when pending materialization; non-negative after save.
     *
     * @private
     */
    get bookmarkId(): number {
        return this.bookmarkIdValue;
    }

    /**
     * Gets the bookmark name. Read-only; set at construction.
     *
     * ```typescript
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * let bookmarkStart = paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * let name: string = bookmarkStart.name;
     * document.save('Result.docx');
     * ```
     *
     * @returns {string} The bookmark name.
     */
    get name(): string {
        return this.nameValue;
    }

    /**
     * Gets or sets the zero-based first table column of the bookmark.
     *
     * `-1` means the attribute is absent. Assigning `-1` or `undefined` clears it.
     *
     * @private
     */
    get firstColumn(): number {
        return this.firstColumnValue;
    }
    set firstColumn(value: number | undefined) {
        this.mutate();
        if (value === undefined) {
            this.firstColumnValue = -1;
        } else {
            assertNonNegativeInteger(value, 'firstColumn');
            this.firstColumnValue = value;
        }
    }

    /**
     * Gets or sets the zero-based last table column of the bookmark.
     *
     * `-1` means the attribute is absent. Assigning `-1` or `undefined` clears it.
     *
     * @private
     */
    get lastColumn(): number {
        return this.lastColumnValue;
    }
    set lastColumn(value: number | undefined) {
        this.mutate();
        if (value === undefined) {
            this.lastColumnValue = -1;
        } else {
            assertNonNegativeInteger(value, 'lastColumn');
            this.lastColumnValue = value;
        }
    }

    /**
     * Assigns the package `w:id` used to pair start and end markers.
     *
     * @param {number} bookmarkId - The bookmark id.
     * @returns {void} Nothing is returned.
     * @private
     */
    setBookmarkId(bookmarkId: number): void {
        this.bookmarkIdValue = bookmarkId;
    }

    /**
     * Whether this marker still holds a temporary negative id before save materialization.
     *
     * @returns {boolean} The result.
     * @private
     */
    isPendingBookmarkId(): boolean {
        return this.bookmarkIdValue < 0;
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
     * Creates a detached copy of this marker with a pending id.
     *
     * ```typescript
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * let bookmarkStart = paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * // Clone the markers and add the copies to a second document
     * let target = WordDocument.create();
     * let copied = target.sections[0].body.appendParagraph();
     * copied.items.add(bookmarkStart.clone());
     * copied.appendText('Hello');
     * copied.items.add(bookmarkEnd.clone());
     * target.save('Result.docx');
     * ```
     *
     * @returns {BookmarkStart} The copy.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let start: BookmarkStart = paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Bookmarked text');
     * paragraph.appendBookmarkEnd('Bookmark1');
     * let clonedBookmarkStart: BookmarkStart = start.clone();
     * paragraph.items.add(clonedBookmarkStart);
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): BookmarkStart {
        return new BookmarkStart(this.nameValue, -1, this.firstColumnValue, this.lastColumnValue, this.residual.slice());
    }

    /**
     * Serializes this marker to `w:bookmarkStart`.
     *
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        const attributes: OpenXmlAttribute[] = [
            wmlAttr('id', String(this.bookmarkIdValue)),
            wmlAttr('name', this.nameValue)
        ];
        if (this.firstColumnValue >= 0) {
            attributes.push(wmlAttr('colFirst', String(this.firstColumnValue)));
        }
        if (this.lastColumnValue >= 0) {
            attributes.push(wmlAttr('colLast', String(this.lastColumnValue)));
        }
        if (this.displacedByCustomXmlValue !== undefined) {
            attributes.push(wmlAttr('displacedByCustomXml', this.displacedByCustomXmlValue));
        }
        attributes.push(...this.residual);
        return wmlElement('bookmarkStart', { attributes });
    }
}

/**
 * Represents the end of a bookmark in a document.
 *
 * A bookmark end closes the bookmark range opened by the corresponding {@link BookmarkStart}. It can be inserted directly into {@link Paragraph.items}.
 *
 * @example
 * ```ts
 * const bookmarkEnd = new BookmarkEnd('CustomerDetails');
 * paragraph.items.add(bookmarkEnd);
 * ```
 * @public
 */
export class BookmarkEnd extends ParagraphItem {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.BookmarkEnd;
    }
    private bookmarkIdValue: number;
    private readonly nameValue: string;
    private isAfterParagraphMarkValue: boolean = false;
    private isAfterTableMarkValue: boolean = false;
    private isAfterCellMarkValue: boolean = false;
    private isAfterRowMarkValue: boolean = false;
    private isToAddInNextParaValue: boolean = false;
    private displacedByCustomXmlValue: string | undefined;
    private residual: OpenXmlAttribute[] = [];
    private registry: BookmarkCollection | undefined;

    /**
     * Discriminant for paragraph items collection type checking.
     *
     * @private
     */
    // eslint-disable-next-line @typescript-eslint/prefer-as-const -- `as const` needs TypeScript 3.4+, newer than this project's compiler
    readonly type: 'bookmarkEnd' = 'bookmarkEnd';

    /**
     * Create a bookmark end marker with a name.
     *
     * Public API: allocates pending negative ID that will be materialized at save time.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.create();
     * let paragraph: Paragraph = document.lastSection.body.appendParagraph();
     * paragraph.appendText('Customer: ');
     * paragraph.items.add(new BookmarkStart('Bookmark1'));
     * paragraph.appendText('Contoso');
     * paragraph.items.add(new BookmarkEnd('Bookmark1'));
     * document.save('Result.docx');
     * ```
     *
     * @param name - Bookmark name; empty string is accepted, but non-empty values
     *               must be non-whitespace-only. Read-only; set at construction.
     * @throws {DocxError} with code `content/invalid-bookmark` if name is
     *         non-empty but invalid (whitespace-only)
     * @public
     */
    constructor(name: string);
    /**
     * @private
     */
    constructor(name: string, bookmarkId: number);
    /**
     * Initializes a new instance of the BookmarkEnd class.
     *
     * @param {string} name - Specifies the name.
     * @param {number} bookmarkId - Specifies the bookmark id.
     */
    constructor(name: string, bookmarkId?: number) {
        super();
        if (name.length > 0) {
            assertValidBookmarkName(name);
        }
        this.nameValue = name;
        this.bookmarkIdValue = bookmarkId !== undefined ? bookmarkId : -1;
    }

    /**
     * Create a bookmark end marker from parsed OOXML.
     *
     * Internal factory: used by the deserialization layer.
     *
     * @param {number} bookmarkId - Parsed w:id value (non-negative)
     * @param {string} name - Optional parsed name (empty string if omitted)
     * @param {object} options - Optional residual attributes and displacedByCustomXml value.
     * @returns {BookmarkEnd} Parsed BookmarkEnd
     * @private
     */
    static createFromOpenXml(
        bookmarkId: number,
        /**
         * Gets or sets the name.
         */
        name?: string,
        options?: {
            readonly displacedByCustomXml?: string;
            readonly residualAttributes?: ReadonlyArray<OpenXmlAttribute>;
        }
    ): BookmarkEnd {
        const created: BookmarkEnd = new BookmarkEnd(name !== undefined ? name : '', bookmarkId);
        if (options !== undefined) {
            created.displacedByCustomXmlValue = options.displacedByCustomXml;
            created.residual = options.residualAttributes !== undefined ? Array.from(options.residualAttributes) : [];
        }
        return created;
    }

    /**
     * `w:displacedByCustomXml` (`next` | `prev`), or `undefined` when absent.
     *
     * @private
     */
    get displacedByCustomXml(): string | undefined {
        return this.displacedByCustomXmlValue;
    }
    set displacedByCustomXml(value: string | undefined) {
        this.displacedByCustomXmlValue = value;
    }

    /**
     * Whether the end is emitted in the next paragraph (after its leading starts).
     *
     * @private
     */
    get isToAddInNextPara(): boolean {
        return this.isToAddInNextParaValue;
    }
    set isToAddInNextPara(value: boolean) {
        this.isToAddInNextParaValue = value;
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
     * Creates a detached copy of this marker with a pending id.
     *
     * ```typescript
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * let bookmarkStart = paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * // Clone the markers and add the copies to a second document
     * let target = WordDocument.create();
     * let copied = target.sections[0].body.appendParagraph();
     * copied.items.add(bookmarkStart.clone());
     * copied.appendText('Hello');
     * copied.items.add(bookmarkEnd.clone());
     * target.save('Result.docx');
     * ```
     *
     * @returns {BookmarkEnd} The copy.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Bookmarked text');
     * let end: BookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * let clonedBookmarkEnd: BookmarkEnd = end.clone();
     * paragraph.items.add(clonedBookmarkEnd);
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): BookmarkEnd {
        return new BookmarkEnd(this.nameValue);
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    protected onAttachedToOwner(): void {
        this.registry = registerMarkerWithDocument(this);
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    protected onDetached(): void {
        if (this.registry !== undefined) {
            this.registry.detachMarker(this);
            this.registry = undefined;
        }
    }

    /**
     * Bookmark identifier shared with the paired start marker (`w:id`).
     * Negative when pending materialization; non-negative after save.
     *
     * @private
     */
    get bookmarkId(): number {
        return this.bookmarkIdValue;
    }

    /**
     * Gets the bookmark name, read-only; set at construction.
     *
     * Empty string is allowed on the end marker (schema has no `w:name`
     * on `bookmarkEnd`). Pairing always uses internal id, never this name.
     *
     * ```typescript
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * let bookmarkStart = paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * let name: string = bookmarkEnd.name;
     * document.save('Result.docx');
     * ```
     *
     * @returns {string} The bookmark name (possibly empty).
     */
    get name(): string {
        return this.nameValue;
    }

    /**
     * Assigns the package `w:id` used to pair start and end markers.
     *
     * @param {number} bookmarkId - The bookmark id.
     * @returns {void} Nothing is returned.
     * @private
     */
    setBookmarkId(bookmarkId: number): void {
        this.bookmarkIdValue = bookmarkId;
    }

    /**
     * Whether this marker still holds a temporary negative id before save materialization.
     *
     * @returns {boolean} The result.
     * @private
     */
    isPendingBookmarkId(): boolean {
        return this.bookmarkIdValue < 0;
    }

    /**
     * Gets or sets a value indicating whether the bookmark end is positioned after
     * the paragraph mark.
     *
     * ```typescript
     * // Create a new Word document
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * // Read the position
     * let value: boolean = bookmarkEnd.isAfterParagraphMark;
     * // Change the position
     * bookmarkEnd.isAfterParagraphMark = true;
     * document.save('Result.docx');
     * ```
     *
     * @default false
     * @public
     */
    get isAfterParagraphMark(): boolean {
        return this.isAfterParagraphMarkValue;
    }

    /**
     * Sets whether the bookmark end is positioned after the paragraph mark.
     *
     * ```typescript
     * // Create a new Word document
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * // Read the position
     * let value: boolean = bookmarkEnd.isAfterParagraphMark;
     * // Change the position
     * bookmarkEnd.isAfterParagraphMark = true;
     * document.save('Result.docx');
     * ```
     *
     * @param {boolean} value - `true` when the bookmark end follows the paragraph mark.
     * @returns {void} Nothing is returned.
     * @public
     */
    set isAfterParagraphMark(value: boolean) {
        this.isAfterParagraphMarkValue = value;
    }

    /**
     * Gets or sets a value indicating whether the bookmark end is positioned after
     * the table mark.
     *
     * ```typescript
     * // Create a new Word document
     * let document = WordDocument.create();
     * let table = document.sections[0].body.appendTable();
     * table.resetCells(1, 1);
     * let paragraph = table.rows[0].cells[0].appendParagraph();
     * paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * // Read the position
     * let value: boolean = bookmarkEnd.isAfterTableMark;
     * // Change the position
     * bookmarkEnd.isAfterTableMark = true;
     * document.save('Result.docx');
     * ```
     *
     * @default false
     * @public
     */
    get isAfterTableMark(): boolean {
        return this.isAfterTableMarkValue;
    }

    /**
     * Sets whether the bookmark end is positioned after the table mark.
     *
     * ```typescript
     * // Create a new Word document
     * let document = WordDocument.create();
     * let table = document.sections[0].body.appendTable();
     * table.resetCells(1, 1);
     * let paragraph = table.rows[0].cells[0].appendParagraph();
     * paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * // Read the position
     * let value: boolean = bookmarkEnd.isAfterTableMark;
     * // Change the position
     * bookmarkEnd.isAfterTableMark = true;
     * document.save('Result.docx');
     * ```
     *
     * @param {boolean} value - `true` when the bookmark end follows the table mark.
     * @returns {void} Nothing is returned.
     * @public
     */
    set isAfterTableMark(value: boolean) {
        this.isAfterTableMarkValue = value;
    }

    /**
     * Gets or sets a value indicating whether the bookmark end is positioned after
     * the table cell mark.
     *
     * ```typescript
     * // Create a new Word document
     * let document = WordDocument.create();
     * let table = document.sections[0].body.appendTable();
     * table.resetCells(1, 1);
     * let paragraph = table.rows[0].cells[0].appendParagraph();
     * paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * // Read the position
     * let value: boolean = bookmarkEnd.isAfterCellMark;
     * // Change the position
     * bookmarkEnd.isAfterCellMark = true;
     * document.save('Result.docx');
     * ```
     *
     * @default false
     * @public
     */
    get isAfterCellMark(): boolean {
        return this.isAfterCellMarkValue;
    }

    /**
     * Sets whether the bookmark end is positioned after the table cell mark.
     *
     * ```typescript
     * // Create a new Word document
     * let document = WordDocument.create();
     * let table = document.sections[0].body.appendTable();
     * table.resetCells(1, 1);
     * let paragraph = table.rows[0].cells[0].appendParagraph();
     * paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * // Read the position
     * let value: boolean = bookmarkEnd.isAfterCellMark;
     * // Change the position
     * bookmarkEnd.isAfterCellMark = true;
     * document.save('Result.docx');
     * ```
     *
     * @param {boolean} value - `true` when the bookmark end follows the table cell mark.
     * @returns {void} Nothing is returned.
     * @public
     */
    set isAfterCellMark(value: boolean) {
        this.isAfterCellMarkValue = value;
    }

    /**
     * Gets or sets a value indicating whether the bookmark end is positioned after
     * the table row mark.
     *
     * ```typescript
     * // Create a new Word document
     * let document = WordDocument.create();
     * let table = document.sections[0].body.appendTable();
     * table.resetCells(1, 1);
     * let paragraph = table.rows[0].cells[0].appendParagraph();
     * paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * // Read the position
     * let value: boolean = bookmarkEnd.isAfterRowMark;
     * // Change the position
     * bookmarkEnd.isAfterRowMark = true;
     * document.save('Result.docx');
     * ```
     *
     * @default false
     * @public
     */
    get isAfterRowMark(): boolean {
        return this.isAfterRowMarkValue;
    }

    /**
     * Sets whether the bookmark end is positioned after the table row mark.
     *
     * ```typescript
     * // Create a new Word document
     * let document = WordDocument.create();
     * let table = document.sections[0].body.appendTable();
     * table.resetCells(1, 1);
     * let paragraph = table.rows[0].cells[0].appendParagraph();
     * paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * // Read the position
     * let value: boolean = bookmarkEnd.isAfterRowMark;
     * // Change the position
     * bookmarkEnd.isAfterRowMark = true;
     * document.save('Result.docx');
     * ```
     *
     * @param {boolean} value - `true` when the bookmark end follows the table row mark.
     * @returns {void} Nothing is returned.
     * @public
     */
    set isAfterRowMark(value: boolean) {
        this.isAfterRowMarkValue = value;
    }

    /**
     * Serializes this marker to `w:bookmarkEnd`.
     *
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        const attributes: OpenXmlAttribute[] = [wmlAttr('id', String(this.bookmarkIdValue))];
        if (this.displacedByCustomXmlValue !== undefined) {
            attributes.push(wmlAttr('displacedByCustomXml', this.displacedByCustomXmlValue));
        }
        attributes.push(...this.residual);
        return wmlElement('bookmarkEnd', { attributes });
    }
}

/**
 * Represents a bookmark in a document.
 *
 * A bookmark is defined by a {@link BookmarkStart} marker and, optionally,
 * a corresponding {@link BookmarkEnd} marker. This class provides a unified
 * view over the bookmark and exposes its properties without owning the
 * underlying bookmark markup.
 *
 * @public
 */
export class Bookmark {
    private readonly startMarkerValue: BookmarkStart;
    private readonly endMarkerValue: BookmarkEnd | undefined;
    /**
     * @param {BookmarkStart} start - The start marker.
     * @param {BookmarkEnd} end - The end marker, or undefined for start-only bookmarks.
     * @private
     */
    constructor(start: BookmarkStart, end?: BookmarkEnd) {
        this.startMarkerValue = start;
        this.endMarkerValue = end;
    }
    /**
     * Gets the bookmark name. Read-only on the pair view.
     *
     * ```typescript
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * let bookmarkStart = paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * let bookmark: Bookmark = document.bookmarks[0];
     * let name: string = bookmark.name;
     * document.save('Result.docx');
     * ```
     */
    get name(): string {
        return this.startMarkerValue.name;
    }
    /**
     * Gets the start marker for this bookmark.
     *
     * ```typescript
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * let bookmarkStart = paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * let bookmark: Bookmark = document.bookmarks[0];
     * let start: BookmarkStart = bookmark.bookmarkStart;
     * document.save('Result.docx');
     * ```
     */
    get bookmarkStart(): BookmarkStart {
        return this.startMarkerValue;
    }
    /**
     * Gets the end marker for this bookmark, or undefined for start-only bookmarks.
     *
     * ```typescript
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * let bookmarkStart = paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * let bookmark: Bookmark = document.bookmarks[0];
     * let end: BookmarkEnd | undefined = bookmark.bookmarkEnd;
     * document.save('Result.docx');
     * ```
     */
    get bookmarkEnd(): BookmarkEnd | undefined {
        return this.endMarkerValue;
    }
    /**
     * Gets or sets the zero-based first table column. Returns -1 when absent, not undefined.
     *
     * ```typescript
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * let bookmarkStart = paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * let bookmark: Bookmark = document.bookmarks[0];
     * let first: number = bookmark.firstColumn;
     * bookmark.firstColumn = 0;
     * document.save('Result.docx');
     * ```
     */
    get firstColumn(): number {
        return this.startMarkerValue.firstColumn;
    }
    set firstColumn(value: number | undefined) {
        this.startMarkerValue.firstColumn = value;
    }
    /**
     * Gets or sets the zero-based last table column. Returns -1 when absent, not undefined.
     *
     * ```typescript
     * let document = WordDocument.create();
     * let paragraph = document.sections[0].body.appendParagraph();
     * let bookmarkStart = paragraph.appendBookmarkStart('Bookmark1');
     * paragraph.appendText('Hello');
     * let bookmarkEnd = paragraph.appendBookmarkEnd('Bookmark1');
     * let bookmark: Bookmark = document.bookmarks[0];
     * let last: number = bookmark.lastColumn;
     * bookmark.lastColumn = 0;
     * document.save('Result.docx');
     * ```
     */
    get lastColumn(): number {
        return this.startMarkerValue.lastColumn;
    }
    set lastColumn(value: number | undefined) {
        this.startMarkerValue.lastColumn = value;
    }

    /**
     * Identifier shared by the start and end markers (`w:id`).
     *
     * @private
     */
    get bookmarkId(): number {
        return this.startMarkerValue.bookmarkId;
    }
    /**
     * Start marker (internal alias of {@link bookmarkStart}).
     *
     * @private
     */
    get startMarker(): BookmarkStart {
        return this.startMarkerValue;
    }
    /**
     * End marker (internal alias of {@link bookmarkEnd}).
     *
     * @private
     */
    get endMarker(): BookmarkEnd | undefined {
        return this.endMarkerValue;
    }
}

type BookmarkMarker = BookmarkStart | BookmarkEnd;

/**
 * Import lookup: source `w:id` -> parsed start name, so a parsed end (which has
 * no `w:name`) receives the name of its own start. Entries are removed when the
 * matching end is handled.
 *
 * @private
 */
const importedStartNames: Map<number, string> = new Map<number, string>();

/**
 * Clears the import lookup (called before each package load).
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetBookmarkImportLookup(): void {
    importedStartNames.clear();
}

function parseDisplaced(element: OpenXmlElement, consumed: Set<string>): string | undefined {
    const raw: string | undefined = wmlAttribute(element, 'displacedByCustomXml');
    if (raw === 'next' || raw === 'prev') {
        consumed.add('displacedByCustomXml');
        return raw;
    }
    return undefined;
}

function parseBookmarkStart(element: OpenXmlElement): BookmarkStart | undefined {
    if (!isWml(element, 'bookmarkStart')) {
        return undefined;
    }
    const bookmarkIdRaw: number | undefined = parseBookmarkId(wmlAttribute(element, 'id'));
    const name: string | undefined = wmlAttribute(element, 'name');
    if (bookmarkIdRaw === undefined || name === undefined || !isValidBookmarkName(name)) {
        return undefined;
    }
    const consumed: Set<string> = new Set<string>();
    consumed.add('id');
    consumed.add('name');
    const firstColumnRaw: string | undefined = wmlAttribute(element, 'colFirst');
    const firstColumn: number | undefined = parseColumnIndex(firstColumnRaw);
    if (firstColumnRaw !== undefined && firstColumn !== undefined) {
        consumed.add('colFirst');
    }
    const lastColumnRaw: string | undefined = wmlAttribute(element, 'colLast');
    const lastColumn: number | undefined = parseColumnIndex(lastColumnRaw);
    if (lastColumnRaw !== undefined && lastColumn !== undefined) {
        consumed.add('colLast');
    }
    const displaced: string | undefined = parseDisplaced(element, consumed);
    importedStartNames.set(bookmarkIdRaw, name);
    return BookmarkStart.createFromOpenXml(bookmarkIdRaw, name, {
        firstColumn: firstColumn,
        lastColumn: lastColumn,
        displacedByCustomXml: displaced,
        residualAttributes: residualAttributesOf(element, consumed)
    });
}

function parseBookmarkEnd(element: OpenXmlElement): BookmarkEnd | undefined {
    if (!isWml(element, 'bookmarkEnd')) {
        return undefined;
    }
    const bookmarkIdRaw: number | undefined = parseBookmarkId(wmlAttribute(element, 'id'));
    if (bookmarkIdRaw === undefined) {
        return undefined;
    }
    const consumed: Set<string> = new Set<string>();
    consumed.add('id');
    const displaced: string | undefined = parseDisplaced(element, consumed);
    const name: string | undefined = importedStartNames.get(bookmarkIdRaw);
    importedStartNames.delete(bookmarkIdRaw);
    return BookmarkEnd.createFromOpenXml(bookmarkIdRaw, name, {
        displacedByCustomXml: displaced,
        residualAttributes: residualAttributesOf(element, consumed)
    });
}

/**
 * Public API: Try to parse a bookmark start from an OpenXML element.
 * Used by paragraph parsing to create direct ParagraphItem instances.
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {BookmarkStart | undefined} The result.
 * @private
 */
export function tryParseBookmarkStart(element: OpenXmlElement): BookmarkStart | undefined {
    return parseBookmarkStart(element);
}

/**
 * Public API: Try to parse a bookmark end from an OpenXML element.
 * Used by paragraph parsing to create direct ParagraphItem instances.
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {BookmarkEnd | undefined} The result.
 * @private
 */
export function tryParseBookmarkEnd(element: OpenXmlElement): BookmarkEnd | undefined {
    return parseBookmarkEnd(element);
}

/** Stable Bookmark identity for a start marker while its paired end is unchanged. */
const bookmarkByStart: WeakMap<BookmarkStart, Bookmark> = new WeakMap<BookmarkStart, Bookmark>();

/**
 * Pair starts to ends in document order.
 *
 * - Both non-negative ids (imported/materialized): pair only when ids are equal.
 * - Both pending (negative, authored): pair by normalized name.
 * - Mixed imported/pending markers never pair.
 * - Orphans are omitted from the result and stay in the DOM.
 *
 * @param {ReadonlyArray<BookmarkMarker>} markers - Markers in document order.
 * @returns {Bookmark[]} The result.
 * @private
 */
function pairBookmarks(markers: ReadonlyArray<BookmarkMarker>): Bookmark[] {
    const pairedEnd: Set<BookmarkEnd> = new Set<BookmarkEnd>();
    const ranges: Bookmark[] = [];
    for (const [i, marker] of markers.entries()) {
        if (!(marker instanceof BookmarkStart)) {
            continue;
        }
        const start: BookmarkStart = marker;
        const startNormalized: string = normalizeBookmarkName(start.name);
        for (let j: number = i + 1; j < markers.length; j += 1) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
            const candidate: BookmarkMarker = markers[j];
            if (!(candidate instanceof BookmarkEnd) || pairedEnd.has(candidate)) {
                continue;
            }
            let pairs: boolean;
            if (start.bookmarkId >= 0 && candidate.bookmarkId >= 0) {
                pairs = start.bookmarkId === candidate.bookmarkId;
            } else if (start.bookmarkId < 0 && candidate.bookmarkId < 0) {
                pairs = normalizeBookmarkName(candidate.name) === startNormalized;
            } else {
                pairs = false;
            }
            if (!pairs) {
                continue;
            }
            pairedEnd.add(candidate);
            let bookmark: Bookmark = bookmarkByStart.get(start);
            if (bookmark === undefined || bookmark.bookmarkEnd !== candidate) {
                bookmark = new Bookmark(start, candidate);
                bookmarkByStart.set(start, bookmark);
            }
            ranges.push(bookmark);
            break;
        }
    }
    return ranges;
}

// ---------------------------------------------------------------------------
// Structural helpers (duck-typed so this module does not import the tables feature)
// ---------------------------------------------------------------------------

interface TableLike {
    listRows(): RowLike[];
}
interface RowLike {
    listCells(): CellLike[];
    getOwnerTableOrUndefined(): TableLike | undefined;
}
interface CellLike {
    listBlocks(): ReadonlyArray<BlockContent>;
    ownerRowOrUndefined(): RowLike | undefined;
}

function isTableLike(value: unknown): value is TableLike {
    return typeof value === 'object' && value !== null && typeof (value as TableLike).listRows === 'function';
}

function isCellLike(value: unknown): value is CellLike {
    return typeof value === 'object' && value !== null
        && (value as { bodyOwnerKind?: unknown }).bodyOwnerKind === 'tableCell'
        && typeof (value as CellLike).ownerRowOrUndefined === 'function';
}

/**
 * Table (tables feature block) carried by `block`, if any.
 *
 * @param {BlockContent} block - The block.
 * @returns {TableLike | undefined} The table.
 * @private
 */
export function tableOfBlock(block: BlockContent): TableLike | undefined {
    return block.type === 'feature' && isTableLike(block.value) ? block.value : undefined;
}

/**
 * Last paragraph of a block list (the paragraph a cell ends with).
 *
 * @param {ReadonlyArray<BlockContent>} blocks - The blocks.
 * @returns {Paragraph | undefined} The paragraph.
 * @private
 */
export function lastParagraphOfBlocks(blocks: ReadonlyArray<BlockContent>): Paragraph | undefined {
    for (let i: number = blocks.length - 1; i >= 0; i -= 1) {
        // eslint-disable-next-line security/detect-object-injection -- loop counter
        const block: BlockContent = blocks[i];
        if (block.type === 'paragraph') {
            return block.paragraph;
        }
    }
    return undefined;
}

/**
 * First paragraph of a block list.
 *
 * @param {ReadonlyArray<BlockContent>} blocks - The blocks.
 * @returns {Paragraph | undefined} The paragraph.
 * @private
 */
export function firstParagraphOfBlocks(blocks: ReadonlyArray<BlockContent>): Paragraph | undefined {
    for (const block of blocks) {
        if (block.type === 'paragraph') {
            return block.paragraph;
        }
    }
    return undefined;
}

/**
 * Last paragraph of the last cell of the last row of `table`.
 *
 * @param {TableLike} table - The table.
 * @returns {Paragraph | undefined} The paragraph.
 * @private
 */
export function lastParagraphOfTableLike(table: TableLike): Paragraph | undefined {
    const rows: RowLike[] = table.listRows();
    const row: RowLike = rows[rows.length - 1];
    const cells: CellLike[] = row === undefined ? [] : row.listCells();
    const cell: CellLike = cells[cells.length - 1];
    return cell === undefined ? undefined : lastParagraphOfBlocks(cell.listBlocks());
}

/**
 * Specifies where a bookmark that ends after a block boundary is closed.
 *
 * @private
 */
export type Boundary = 'nextPara' | 'table' | 'row' | 'cell' | 'paragraph';

/**
 * Structural shape of an end marker that can be deferred to a structural boundary
 * (`BookmarkEnd`, and `EditableRangeEnd` once registered).
 *
 * @private
 */
export interface BoundaryEnd {
    isAfterParagraphMark: boolean;
    isAfterCellMark: boolean;
    isAfterRowMark: boolean;
    isAfterTableMark: boolean;
    isToAddInNextPara?: boolean;
    /** Row-boundary end that was a direct child of `w:tbl` (after a `w:tr`) rather than of `w:tr`. */
    isRowSibling?: boolean;
    toOpenXml(): OpenXmlElement;
}

/**
 * Registration of a non-bookmark marker pair (editable ranges) that is moved into paragraphs
 * when it appears at paragraph, cell, row or table boundaries.
 *
 * @private
 */
export interface BoundaryMarkerDefinition {
    startClass: new (...args: never[]) => ParagraphItem;
    endClass: new (...args: never[]) => ParagraphItem;
    parseStart(element: OpenXmlElement): ParagraphItem | undefined;
    parseEnd(element: OpenXmlElement): (ParagraphItem & BoundaryEnd) | undefined;
    isPair(start: ParagraphItem, end: ParagraphItem): boolean;
}

let boundaryMarkers: BoundaryMarkerDefinition | undefined;

/**
 * Registers the extra boundary marker pair. Replaces any earlier registration.
 *
 * @param {BoundaryMarkerDefinition} definition - The marker classes and parsers.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerBoundaryMarkers(definition: BoundaryMarkerDefinition): void {
    boundaryMarkers = definition;
}

/**
 * Parses a registered boundary start marker (for example `w:permStart`).
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {ParagraphItem | undefined} The marker, when modeled.
 * @private
 */
export function tryParseBoundaryStart(element: OpenXmlElement): ParagraphItem | undefined {
    return boundaryMarkers === undefined ? undefined : boundaryMarkers.parseStart(element);
}

/**
 * Parses a registered boundary end marker (for example `w:permEnd`).
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {ParagraphItem | undefined} The marker, when modeled.
 * @private
 */
export function tryParseBoundaryEnd(element: OpenXmlElement): (ParagraphItem & BoundaryEnd) | undefined {
    return boundaryMarkers === undefined ? undefined : boundaryMarkers.parseEnd(element);
}

/**
 * Whether `end` closes one of the given markers: a bookmark start of the same name, or a
 * registered boundary start of the same pair.
 *
 * @param {ReadonlyArray<ParagraphItem>} markers - The markers.
 * @param {ParagraphItem} end - The bookmark or boundary end.
 * @returns {boolean} The result.
 * @private
 */
export function hasStartOf(markers: ReadonlyArray<ParagraphItem>, end: ParagraphItem): boolean {
    return markers.some((marker: ParagraphItem): boolean => end instanceof BookmarkEnd
        ? marker instanceof BookmarkStart && marker.name === end.name
        : boundaryMarkers !== undefined && boundaryMarkers.isPair(marker, end));
}

/**
 * Whether a value is a registered boundary start marker.
 *
 * @param {unknown} value - The value.
 * @returns {boolean} The result.
 * @private
 */
export function isBoundaryStart(value: unknown): value is ParagraphItem {
    return boundaryMarkers !== undefined && value instanceof boundaryMarkers.startClass;
}

/**
 * Whether a value is a registered boundary end marker.
 *
 * @param {unknown} value - The value.
 * @returns {boolean} The result.
 * @private
 */
export function isBoundaryEnd(value: unknown): value is ParagraphItem & BoundaryEnd {
    return boundaryMarkers !== undefined && value instanceof boundaryMarkers.endClass;
}

function isAnyBoundaryEnd(item: unknown): item is BoundaryEnd {
    return item instanceof BookmarkEnd || isBoundaryEnd(item);
}

function chosenBoundaryOf(end: BoundaryEnd): Boundary | undefined {
    if (end.isToAddInNextPara === true) {
        return 'nextPara';
    }
    if (end.isAfterTableMark) {
        return 'table';
    }
    if (end.isAfterRowMark) {
        return 'row';
    }
    if (end.isAfterCellMark) {
        return 'cell';
    }
    return end.isAfterParagraphMark ? 'paragraph' : undefined;
}

function trailingEnds(paragraph: Paragraph): BoundaryEnd[] {
    const items: ParagraphItem[] = paragraph.items.snapshot();
    const out: BoundaryEnd[] = [];
    for (let i: number = items.length - 1; i >= 0; i -= 1) {
        // eslint-disable-next-line security/detect-object-injection -- loop counter
        const item: ParagraphItem = items[i];
        if (!isAnyBoundaryEnd(item)) {
            break;
        }
        out.unshift(item);
    }
    return out;
}

function cellOfParagraph(paragraph: Paragraph): CellLike | undefined {
    const body: unknown = paragraph.ownerTextBody;
    return isCellLike(body) ? body : undefined;
}

function isLastCellParagraph(paragraph: Paragraph, cell: CellLike): boolean {
    return lastParagraphOfBlocks(cell.listBlocks()) === paragraph;
}

function nextRowFirstParagraph(row: RowLike): Paragraph | undefined {
    const table: TableLike = row.getOwnerTableOrUndefined();
    if (table === undefined) {
        return undefined;
    }
    const rows: RowLike[] = table.listRows();
    const next: RowLike = rows[rows.indexOf(row) + 1];
    const cells: CellLike[] = next === undefined ? [] : next.listCells();
    return cells.length === 0 ? undefined : firstParagraphOfBlocks(cells[0].listBlocks());
}

function isValidDeferred(paragraph: Paragraph, boundary: Boundary): boolean {
    if (boundary === 'paragraph') {
        return true;
    }
    const cell: CellLike = cellOfParagraph(paragraph);
    if (cell === undefined || !isLastCellParagraph(paragraph, cell)) {
        return false;
    }
    if (boundary === 'cell') {
        return true;
    }
    const row: RowLike = cell.ownerRowOrUndefined();
    if (row === undefined) {
        return false;
    }
    const cells: CellLike[] = row.listCells();
    if (cells[cells.length - 1] !== cell) {
        return false;
    }
    if (boundary === 'row') {
        return true;
    }
    if (boundary === 'nextPara') {
        return nextRowFirstParagraph(row) !== undefined;
    }
    const table: TableLike = row.getOwnerTableOrUndefined();
    if (table === undefined) {
        return false;
    }
    const rows: RowLike[] = table.listRows();
    return rows[rows.length - 1] === row;
}

/**
 * Trailing bookmark ends of `paragraph` that are validly deferred to `boundary`
 * (or to any boundary when omitted).
 *
 * @param {Paragraph} paragraph - The storage paragraph.
 * @param {Boundary} boundary - Boundary to match; any valid boundary when omitted.
 * @returns {BookmarkEnd[]} The ends, in paragraph order.
 * @private
 */
export function deferredBookmarkEnds(paragraph: Paragraph, boundary?: Boundary): BookmarkEnd[] {
    return deferredBoundaryEnds(paragraph, boundary).filter((end: BoundaryEnd): end is BookmarkEnd => end instanceof BookmarkEnd);
}

/**
 * Trailing end markers of every kind (bookmark and editable-range ends) of `paragraph` that are
 * validly deferred to `boundary` (or to any boundary when omitted).
 *
 * @param {Paragraph} paragraph - The storage paragraph.
 * @param {Boundary} boundary - Boundary to match; any valid boundary when omitted.
 * @returns {BoundaryEnd[]} The ends, in paragraph order.
 * @private
 */
export function deferredBoundaryEnds(paragraph: Paragraph, boundary?: Boundary): BoundaryEnd[] {
    const out: BoundaryEnd[] = [];
    for (const end of trailingEnds(paragraph)) {
        const chosen: Boundary | undefined = chosenBoundaryOf(end);
        if (chosen !== undefined && (boundary === undefined || chosen === boundary) && isValidDeferred(paragraph, chosen)) {
            out.push(end);
        }
    }
    return out;
}

/**
 * Ends stored in the previous row's last paragraph that must be emitted inside `paragraph`
 * (the first paragraph of the first cell of the next row).
 *
 * @param {Paragraph} paragraph - The paragraph being serialized.
 * @returns {BookmarkEnd[]} The ends.
 * @private
 */
export function pendingNextParagraphEnds(paragraph: Paragraph): BookmarkEnd[] {
    const cell: CellLike = cellOfParagraph(paragraph);
    if (cell === undefined || firstParagraphOfBlocks(cell.listBlocks()) !== paragraph) {
        return [];
    }
    const row: RowLike = cell.ownerRowOrUndefined();
    const table: TableLike = row === undefined ? undefined : row.getOwnerTableOrUndefined();
    if (table === undefined || row.listCells()[0] !== cell) {
        return [];
    }
    const rows: RowLike[] = table.listRows();
    const previous: RowLike = rows[rows.indexOf(row) - 1];
    if (previous === undefined) {
        return [];
    }
    const cells: CellLike[] = previous.listCells();
    const last: Paragraph = cells.length === 0 ? undefined : lastParagraphOfBlocks(cells[cells.length - 1].listBlocks());
    return last === undefined ? [] : deferredBookmarkEnds(last, 'nextPara');
}

// ---------------------------------------------------------------------------
// Document-owned registry
// ---------------------------------------------------------------------------

type BookmarkPath = number[];

function blockIndexOf(blocks: ReadonlyArray<BlockContent>, value: unknown): number {
    for (const [i, block] of blocks.entries()) {
        if ((block.type === 'paragraph' && block.paragraph === value)
            || (block.type === 'feature' && (block.value as unknown) === value)) {
            return i;
        }
    }
    return -1;
}

/**
 * Document-order key of a body: section index, or table/row/cell ancestry for cells.
 *
 * @param {WordDocument} document - Specifies the document.
 * @param {Body} body - Specifies the body.
 * @returns {BookmarkPath | undefined} The path, if resolvable.
 */
function bodyPath(document: WordDocument, body: Body): BookmarkPath | undefined {
    const hostItem: BodyItem | undefined = body.hostItem();
    if (hostItem !== undefined) {
        const outer: Body | undefined = hostItem.ownerTextBody;
        const outerPath: BookmarkPath | undefined = outer === undefined ? undefined : bodyPath(document, outer);
        return outerPath === undefined ? undefined : outerPath.concat([blockIndexOf(outer.listBlocks(), hostItem)]);
    }
    if (isCellLike(body)) {
        const row: RowLike = body.ownerRowOrUndefined();
        const table: TableLike = row === undefined ? undefined : row.getOwnerTableOrUndefined();
        const host: Body | undefined = table === undefined ? undefined : (table as unknown as { ownerTextBody?: Body }).ownerTextBody;
        const hostPath: BookmarkPath | undefined = host === undefined ? undefined : bodyPath(document, host);
        if (hostPath === undefined) {
            return undefined;
        }
        return hostPath.concat([
            blockIndexOf(host.listBlocks(), table),
            table.listRows().indexOf(row),
            row.listCells().indexOf(body)
        ]);
    }
    const anchored: { anchorParagraph?: () => Paragraph | undefined; anchorItemIndex?: () => number } =
        body as unknown as { anchorParagraph?: () => Paragraph | undefined; anchorItemIndex?: () => number };
    if (typeof anchored.anchorParagraph === 'function') {
        // Story hosted by an inline shape: ordered right after the shape's position in the anchoring paragraph.
        const anchor: Paragraph | undefined = anchored.anchorParagraph();
        const anchorBody: Body | undefined = anchor === undefined ? undefined : anchor.ownerTextBody;
        const anchorPrefix: BookmarkPath | undefined = anchorBody === undefined ? undefined : bodyPath(document, anchorBody);
        return anchorPrefix === undefined ? undefined
            : anchorPrefix.concat([blockIndexOf(anchorBody.listBlocks(), anchor), anchored.anchorItemIndex()]);
    }
    const relationshipId: unknown = (body as unknown as { relationshipId?: unknown }).relationshipId;
    if (typeof relationshipId === 'string' && relationshipId !== '') {
        // Header/footer stories follow the main story, ordered by relationship id number.
        const digits: string = relationshipId.replace(/\D/g, '');
        return [document.sections.count, digits === '' ? 0 : parseInt(digits, 10)];
    }
    const section: Section | undefined = body.owningSection();
    return section === undefined ? undefined : [document.sections.indexOf(section)];
}

/**
 * Document-order key of a marker.
 *
 * @param {WordDocument} document - Specifies the document.
 * @param {BookmarkMarker} marker - Specifies the marker.
 * @returns {BookmarkPath | undefined} The path, if resolvable.
 */
function markerPath(document: WordDocument, marker: BookmarkMarker): BookmarkPath | undefined {
    const paragraph: Paragraph = marker.ownerParagraph;
    const body: Body | undefined = paragraph.ownerTextBody;
    const prefix: BookmarkPath | undefined = body === undefined ? undefined : bodyPath(document, body);
    return prefix === undefined ? undefined
        : prefix.concat([blockIndexOf(body.listBlocks(), paragraph), paragraph.items.indexOfIdentity(marker)]);
}

function comparePaths(a: BookmarkPath, b: BookmarkPath): number {
    const n: number = Math.min(a.length, b.length);
    for (let i: number = 0; i < n; i += 1) {
        // eslint-disable-next-line security/detect-object-injection -- loop counter
        const d: number = a[i] - b[i];
        if (d !== 0) {
            return d;
        }
    }
    return a.length - b.length;
}

/**
 * Registers `marker` with the document that owns its paragraph, if any.
 *
 * @param {BookmarkMarker} marker - The marker.
 * @returns {BookmarkCollection | undefined} The registry, or undefined while the paragraph is detached.
 * @private
 */
function registerMarkerWithDocument(marker: BookmarkMarker): BookmarkCollection | undefined {
    const paragraph: Paragraph | undefined = marker.ownerParagraph;
    if (paragraph === undefined) {
        return undefined;
    }
    let document: WordDocument;
    try {
        document = paragraph.owningDocument();
    } catch (_e) {
        return undefined;
    }
    const collection: BookmarkCollection = collectionFor(document);
    collection.attachMarker(marker);
    return collection;
}

/**
 * Live collection of paired bookmarks on a {@link WordDocument}, and the
 * document-owned marker registry. Markers register on attach and unregister on
 * detach; queries never walk the document's paragraphs.
 *
 * @private
 */
export class BookmarkCollection implements Iterable<Bookmark> {
    readonly [index: number]: Bookmark;

    private readonly document: WordDocument;
    private cachedLength: number = 0;
    private readonly markers: Set<BookmarkMarker> = new Set<BookmarkMarker>();
    private pairsCache: Bookmark[] | undefined;
    private orderedCache: BookmarkMarker[] | undefined;
    private indexDirty: boolean = true;
    /**
     * @param {WordDocument} document - The document.
     * @private
     */
    constructor(document: WordDocument) {
        this.document = document;
    }

    /**
     * @param {BookmarkMarker} marker - The marker.
     * @returns {void} Nothing is returned.
     * @private
     */
    attachMarker(marker: BookmarkMarker): void {
        this.markers.add(marker);
        this.invalidate();
    }

    /**
     * @param {BookmarkMarker} marker - The marker.
     * @returns {void} Nothing is returned.
     * @private
     */
    detachMarker(marker: BookmarkMarker): void {
        this.markers.delete(marker);
        this.invalidate();
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    invalidate(): void {
        this.pairsCache = undefined;
        this.orderedCache = undefined;
        this.indexDirty = true;
    }

    /**
     * Registered markers in document order.
     *
     * @returns {BookmarkMarker[]} The markers.
     * @private
     */
    orderedMarkers(): BookmarkMarker[] {
        if (this.orderedCache === undefined) {
            const keyed: { marker: BookmarkMarker; path: BookmarkPath }[] = [];
            this.markers.forEach((marker: BookmarkMarker) => {
                const path: BookmarkPath | undefined = markerPath(this.document, marker);
                if (path !== undefined) {
                    keyed.push({ marker: marker, path: path });
                }
            });
            keyed.sort((x: { path: BookmarkPath }, y: { path: BookmarkPath }) => comparePaths(x.path, y.path));
            this.orderedCache = keyed.map((k: { marker: BookmarkMarker }) => k.marker);
        }
        return this.orderedCache;
    }

    /**
     * Paired bookmarks in document order.
     *
     * @returns {ReadonlyArray<Bookmark>} The pairs.
     * @private
     */
    pairs(): ReadonlyArray<Bookmark> {
        if (this.pairsCache === undefined) {
            this.pairsCache = pairBookmarks(this.orderedMarkers());
        }
        return this.pairsCache;
    }

    /**
     * Normalizes freshly imported markers the way Word does on open:
     * a repeated start/end with an id already handled and unmatched starts/ends are removed,
     * when several ranges share a name only the last is kept, and surviving ranges are
     * renumbered from 0 in document order. Enclosed content is never touched.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    sanitizeImported(): void {
        const open: Map<string, BookmarkStart> = new Map<string, BookmarkStart>();
        const drop: BookmarkMarker[] = [];
        // `w:id` is only meaningful inside its own part (main document, or one header/footer).
        const keyOf: (marker: BookmarkMarker) => string = (marker: BookmarkMarker): string => {
            const path: BookmarkPath | undefined = markerPath(this.document, marker);
            const story: string = path !== undefined && path[0] >= this.document.sections.count
                ? String(path[1]) : 'main';
            return story + ':' + String(marker.bookmarkId);
        };
        let ranges: Array<{ start: BookmarkStart; end: BookmarkEnd }> = [];
        for (const marker of this.orderedMarkers()) {
            if (marker instanceof BookmarkStart) {
                const key: string = keyOf(marker);
                if (open.has(key)) {
                    drop.push(marker);
                } else {
                    open.set(key, marker);
                }
                continue;
            }
            const endKey: string = keyOf(marker);
            const start: BookmarkStart | undefined = open.get(endKey);
            if (start === undefined) {
                drop.push(marker);
                continue;
            }
            open.delete(endKey);
            ranges.push({ start: start, end: marker });
        }
        open.forEach((start: BookmarkStart) => {
            drop.push(start);
        });
        const lastByName: Map<string, number> = new Map<string, number>();
        ranges.forEach((range: { start: BookmarkStart }, i: number) => {
            lastByName.set(normalizeBookmarkName(range.start.name), i);
        });
        const kept: Array<{ start: BookmarkStart; end: BookmarkEnd }> = [];
        ranges.forEach((range: { start: BookmarkStart; end: BookmarkEnd }, i: number) => {
            if (lastByName.get(normalizeBookmarkName(range.start.name)) === i) {
                kept.push(range);
            } else {
                drop.push(range.start, range.end);
            }
        });
        ranges = kept;
        for (const marker of drop) {
            const paragraph: Paragraph | undefined = marker.ownerParagraph;
            if (paragraph !== undefined) {
                paragraph.items.remove(marker);
            }
        }
        // Number by start position (nested ranges close in reverse order).
        const startOrder: BookmarkMarker[] = this.orderedMarkers();
        ranges.sort((a: { start: BookmarkStart }, b: { start: BookmarkStart }) =>
            startOrder.indexOf(a.start) - startOrder.indexOf(b.start));
        ranges.forEach((range: { start: BookmarkStart; end: BookmarkEnd }, i: number) => {
            range.start.setBookmarkId(i);
            range.end.setBookmarkId(i);
        });
        this.invalidate();
    }

    /**
     * Assigns package ids to pending markers: pairs share an id, orphans get unique ids.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    materializeIds(): void {
        let nextId: number = 0;
        this.markers.forEach((marker: BookmarkMarker) => {
            if (marker.bookmarkId >= nextId) {
                nextId = marker.bookmarkId + 1;
            }
        });
        const ordered: BookmarkMarker[] = this.orderedMarkers();
        for (const bookmark of this.pairs()) {
            if (bookmark.bookmarkStart.isPendingBookmarkId() && bookmark.bookmarkEnd !== undefined
                && bookmark.bookmarkEnd.isPendingBookmarkId()) {
                bookmark.bookmarkStart.setBookmarkId(nextId);
                bookmark.bookmarkEnd.setBookmarkId(nextId);
                nextId += 1;
            }
        }
        // Orphans and markers outside the main story each get a unique id.
        const rest: BookmarkMarker[] = ordered.slice();
        this.markers.forEach((marker: BookmarkMarker) => {
            if (rest.indexOf(marker) === -1) {
                rest.push(marker);
            }
        });
        for (const marker of rest) {
            if (marker.isPendingBookmarkId()) {
                marker.setBookmarkId(nextId);
                nextId += 1;
            }
        }
        this.invalidate();
    }

    /**
     * Number of paired bookmarks in document order.
     *
     * @public
     */
    get count(): number {
        this.rebuildIndexProperties();
        return this.cachedLength;
    }
    /**
     * Bookmark at zero-based `index`, or `undefined` when out of range.
     *
     * @param {number} index - Specifies the index.
     * @returns {Bookmark | undefined} Returns the result.
     * @public
     */
    itemAt(index: number): Bookmark | undefined {
        // eslint-disable-next-line security/detect-object-injection -- integer index
        return this.pairs()[index];
    }
    /**
     * Plain text between a bookmark's start and end markers (paragraphs joined by a line feed),
     * or `undefined` when no bookmark has that name. The walk is limited to the body that
     * holds the start marker.
     *
     * @param {string} name - The bookmark name (case-insensitive).
     * @returns {string | undefined} The text.
     * @private
     */
    getContent(name: string): string | undefined {
        const bookmark: Bookmark | undefined = this.findByName(name);
        if (bookmark === undefined) {
            return undefined;
        }
        const body: Body | undefined = bookmark.startMarker.ownerParagraph.ownerTextBody;
        if (body === undefined) {
            return '';
        }
        let inside: boolean = false;
        let done: boolean = false;
        let started: boolean = false;
        let text: string = '';
        for (const paragraph of body.listParagraphs()) {
            if (done) {
                break;
            }
            if (inside && started) {
                text += '\n';
            }
            for (const item of paragraph.items.toArray()) {
                if (item === bookmark.startMarker) {
                    inside = true;
                } else if (item === bookmark.endMarker) {
                    done = true;
                    break;
                } else if (inside && item instanceof TextRange) {
                    text += item.text;
                    started = true;
                }
            }
        }
        return text;
    }
    /**
     * First bookmark whose name matches case-insensitively, in document order.
     *
     * @param {string} name - Specifies the name.
     * @returns {Bookmark | undefined} Returns the result.
     * @public
     */
    findByName(name: string): Bookmark | undefined {
        const normalized: string = normalizeBookmarkName(name);
        for (const bookmark of this.pairs()) {
            if (normalizeBookmarkName(bookmark.name) === normalized) {
                return bookmark;
            }
        }
        return undefined;
    }
    /**
     * Remove markers for `bookmark`; content between markers is preserved.
     *
     * @param {Bookmark} bookmark - Specifies the bookmark.
     * @returns {void} Nothing.
     * @throws DocxError `content/unknown-bookmark` when markers are detached.
     * @public
     */
    remove(bookmark: Bookmark): void {
        removeBookmark(this.document, bookmark);
        this.rebuildIndexProperties();
    }
    /**
     * Remove the bookmark at zero-based `index`.
     *
     * @param {number} index - Specifies the index.
     * @returns {void} Nothing.
     * @throws RangeError when `index` is out of range.
     * @public
     */
    removeAt(index: number): void {
        const items: ReadonlyArray<Bookmark> = this.pairs();
        if (index < 0 || index >= items.length) {
            throw new RangeError('Bookmark index ' + String(index) + ' is out of range');
        }
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
        removeBookmark(this.document, items[index]!);
        this.rebuildIndexProperties();
    }
    /**
     * Remove every paired bookmark’s markers; content is preserved.
     *
     * @returns {void} Nothing.
     * @public
     */
    clear(): void {
        for (const bookmark of this.pairs().slice()) {
            removeBookmark(this.document, bookmark);
        }
        this.rebuildIndexProperties();
    }
    [Symbol.iterator](): Iterator<Bookmark> {
        const items: Bookmark[] = this.pairs().slice();
        let i: number = 0;
        return {
            next(): IteratorResult<Bookmark> {
                if (i >= items.length) {
                    return { done: true, value: undefined as unknown as Bookmark };
                }
                // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
                const value: Bookmark = items[i]!;
                i += 1;
                return { done: false, value: value };
            }
        };
    }
    /**
     * Refresh numeric index properties from the current pairing.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    rebuildIndexProperties(): void {
        if (!this.indexDirty) {
            return;
        }
        this.indexDirty = false;
        const items: ReadonlyArray<Bookmark> = this.pairs();
        const nextLen: number = items.length;
        const prevLen: number = this.cachedLength;
        const limit: number = prevLen > nextLen ? prevLen : nextLen;
        for (let i: number = 0; i < limit; i += 1) {
            const key: string = String(i);
            if (i < nextLen) {
                Object.defineProperty(this, key, {
                    // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
                    value: items[i],
                    writable: false,
                    enumerable: true,
                    configurable: true
                });
            }
            else {
                // eslint-disable-next-line security/detect-object-injection -- numeric index key produced by this collection
                delete (this as unknown as Record<string, unknown>)[key];
            }
        }
        this.cachedLength = nextLen;
    }
}
const bookmarkCollections: WeakMap<WordDocument, BookmarkCollection> = new WeakMap<WordDocument, BookmarkCollection>();

function collectionFor(document: WordDocument): BookmarkCollection {
    let collection: BookmarkCollection = bookmarkCollections.get(document);
    if (collection === undefined) {
        collection = new BookmarkCollection(document);
        bookmarkCollections.set(document, collection);
    }
    return collection;
}

/**
 * All paired bookmarks in document order of their start markers.
 *
 * @param {WordDocument} document - The document.
 * @returns {ReadonlyArray<Bookmark>} The result.
 * @private
 */
export function bookmarksInDocument(document: WordDocument): ReadonlyArray<Bookmark> {
    return collectionFor(document).pairs();
}

/**
 * Bookmarks whose start marker lives in `paragraph`, in document order.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {ReadonlyArray<Bookmark>} The result.
 * @private
 */
export function bookmarksInParagraph(paragraph: Paragraph): ReadonlyArray<Bookmark> {
    return bookmarksInDocument(paragraph.owningDocument()).filter(
        (bookmark: Bookmark) => bookmark.bookmarkStart.ownerParagraph === paragraph
    );
}

/**
 * First paired bookmark whose name matches case-insensitively, document order.
 *
 * @param {WordDocument} document - The document.
 * @param {string} name - The name (case-insensitive).
 * @returns {Bookmark | undefined} The result.
 * @private
 */
export function bookmarkByName(document: WordDocument, name: string): Bookmark | undefined {
    return collectionFor(document).findByName(name);
}

/**
 * Remove start and end markers of a bookmark; enclosed content is kept.
 *
 * Throws {@link DocxError} `content/unknown-bookmark` when a marker is not attached.
 *
 * @param {WordDocument} document - The document.
 * @param {Bookmark} bookmark - The bookmark.
 * @returns {void} Nothing is returned.
 * @private
 */
export function removeBookmark(document: WordDocument, bookmark: Bookmark): void {
    const markers: BookmarkMarker[] = [bookmark.bookmarkStart];
    if (bookmark.bookmarkEnd !== undefined) {
        markers.push(bookmark.bookmarkEnd);
    }
    for (const marker of markers) {
        if (marker.ownerParagraph === undefined) {
            throw new DocxError('content/unknown-bookmark', 'Bookmark markers are not in this document');
        }
    }
    for (const marker of markers) {
        marker.ownerParagraph.items.remove(marker);
    }
    bookmarkByStart.delete(bookmark.bookmarkStart);
    collectionFor(document).invalidate();
}

/**
 * Stable public {@link BookmarkCollection} for `document`.
 *
 * @param {WordDocument} document - The document.
 * @returns {BookmarkCollection} The result.
 * @private
 */
export function bookmarkCollectionFor(document: WordDocument): BookmarkCollection {
    registerBookmarksFeature();
    const collection: BookmarkCollection = collectionFor(document);
    collection.rebuildIndexProperties();
    return collection;
}

/**
 * Invalidate the cached bookmark collection of a document after a body mutation.
 *
 * @param {WordDocument} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function invalidateBookmarks(document: WordDocument): void {
    const existing: BookmarkCollection | undefined = bookmarkCollections.get(document);
    if (existing !== undefined) {
        existing.invalidate();
    }
}

let registered: boolean = false;

/**
 * Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetBookmarksFeatureForTests(): void {
    registered = false;
}

/**
 * Register bookmark inline handlers. Idempotent.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerBookmarksFeature(): void {
    if (registered) {
        return;
    }
    registered = true;
    registerFeature({ id: BOOKMARKS });
    registerParagraphElementClassifier((item: ParagraphItem): ParagraphElementType | undefined => (item instanceof BookmarkStart || item instanceof BookmarkEnd ? 'bookmark' : undefined));
    registerFeatureInlineHandler({
        featureId: BOOKMARKS,
        wmlLocalName: 'bookmarkStart',
        tryParse(element: OpenXmlElement): BookmarkStart | undefined {
            return parseBookmarkStart(element);
        }
    });
    registerFeatureInlineHandler({
        featureId: BOOKMARKS,
        wmlLocalName: 'bookmarkEnd',
        tryParse(element: OpenXmlElement): BookmarkEnd | undefined {
            return parseBookmarkEnd(element);
        }
    });
    registerFeatureMaterializeHandler({
        featureId: BOOKMARKS,
        materialize(document: WordDocument): void {
            collectionFor(document).materializeIds();
        }
    });
}

/**
 * Whether paragraph inline content is a modeled bookmark start from this module.
 *
 * @param {ParagraphItem} inline - The inline.
 * @returns {Object} The result.
 * @private
 */
export function isBookmarkStartInline(
    inline: ParagraphItem
): inline is BookmarkStart {
    return inline instanceof BookmarkStart;
}

/**
 * Whether paragraph inline content is a modeled bookmark end from this module.
 *
 * @param {ParagraphItem} inline - The inline.
 * @returns {Object} The result.
 * @private
 */
export function isBookmarkEndInline(
    inline: ParagraphItem
): inline is BookmarkEnd {
    return inline instanceof BookmarkEnd;
}

registerAlwaysOnBodyFeatureBootstrap(() => {
    registerBookmarksFeature();
});
registerBookmarksFeature();
