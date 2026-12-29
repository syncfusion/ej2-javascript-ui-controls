/**
 * Shared ambient augmentations for optional feature members on core types.
 *
 * Single source of truth for declaration merging onto the modules that
 * actually export the classes:
 * - `./index` (package barrel; the package entry point re-exports it as `@syncfusion/ej2-docx`)
 * - `./document`, `./paragraph`, `./section`
 *
 * Do not augment the package id `@syncfusion/ej2-docx` from this file.
 * `gulp ci-publish` / `es5-scripts` type-checks `src/**` as its own program.
 * TypeScript 3.3.1 resolves an external augmentation name before it will
 * merge it (`resolveExternalModule`). Inside that program the package name
 * has no resolvable module — `package.json` `main` points at a file that
 * does not exist yet — so `declare module '@syncfusion/ej2-docx'` is TS2664.
 * An ambient script stub is not part of the external-module resolution
 * path that this compile uses. Augmenting `./index` merges the same
 * interfaces onto the symbols consumers import from the package.
 *
 * Lives under the package sources with the document model. Package entry
 * points side-effect-import this module. Runtime prototype installs remain in
 * each feature module; importing this file has no runtime effect beyond
 * ensuring the ambient merges are in the program.
 *
 * Headers/footers continue to augment `PageSetup` from the
 * headers-footers feature (not WordDocument/Paragraph).
 *
 * @packageDocumentation
 * @private
 */
import { ContentControlType } from '../content-controls/index';
import { ComparisonOptions } from '../compare/comparison-options';
import { BuiltinDocumentProperties } from '../properties/index';
import { CustomDocumentProperties } from '../properties/index';
import { CommentCollection } from '../comments/index';
import { RevisionCollection } from '../revisions/collection';
import { BookmarkCollection } from '../bookmarks/index';
import { FontSubstitutionTable } from '../font-table/index';
import { MailMerge } from '../mail-merge/index';
import { Footnotes, Endnotes, FootnoteType, NoteMarkOptions, FootEndnoteNumberFormat, FootnoteRestartIndex, EndnoteRestartIndex, FootnotePosition, EndnotePosition } from '../notes/index';
import { StyleCollection } from '../styles/index';
import { TableStyle } from '../styles/index';
import { ListType } from '../numbering/list-style';
import { ListStyle } from '../numbering/list-style';
import { ThemePart } from '../styles/theme';
import { ViewSetup } from '../settings/document-settings-facades';
import { DocumentSettings } from '../settings/document-settings-facades';
import { AttachedTemplate } from '../settings/index';
import { BlockContentControl } from '../content-controls/index';
import { Table } from '../tables/index';
import { BookmarkStart } from '../bookmarks/index';
import { BookmarkEnd } from '../bookmarks/index';
import { Comment } from '../comments/index';
import { InlineContentControl } from '../content-controls/index';
import { AutoShapeType } from '../drawing/index';
import { Shape } from '../drawing/index';
import { TextBox } from '../drawing/index';
import { GroupOptions } from '../drawing/index';
import { GroupShape } from '../drawing/index';
import { EditableRangeEnd } from '../editable-ranges/index';
import { EditableRangeStart } from '../editable-ranges/index';
import { EditableRangeCollection } from '../editable-ranges/index';
import { ProtectionType } from '../settings/protection-type';
import { FieldType } from '../fields/index';
import { Field } from '../fields/index';
import { HyperlinkType } from '../fields/index';
import { Hyperlink } from '../fields/index';
import { Picture } from '../images/index';
import { ImageOptions } from '../images/index';
import { ChartType } from '@syncfusion/ej2-xlsx';
import { Chart } from '../charts/index';
import { Footnote } from '../notes/index';
import { Math } from '../math/math';
import { OleObject, OleObjectType, OleLinkType } from '../ole-object/index';
import { SectionBreakCode } from '../sections/index';
import { ColumnCollection } from '../sections/index';
import { Column } from '../sections/index';

export {};

declare module './index' {
    interface WordDocument {
        /**
         * Compares this document with a revised document and records the differences in this document as tracked
         * changes. The author is "Author" and the date is now.
         *
         * @param {WordDocument} document - The revised document.
         * @returns {void} Nothing is returned.
         * @public
         */
        compare(document: WordDocument): void;
        /**
         * Compares this document with a revised document and records the differences as tracked changes by the author.
         *
         * @param {WordDocument} document - The revised document.
         * @param {string} author - The author of the tracked changes.
         * @returns {void} Nothing is returned.
         * @public
         */
        compare(document: WordDocument, author: string): void;
        /**
         * Compares this document with a revised document and records the differences as tracked changes by the author
         * at the date and time.
         *
         * @param {WordDocument} document - The revised document.
         * @param {string} author - The author of the tracked changes.
         * @param {Date} dateTime - The date and time of the tracked changes.
         * @returns {void} Nothing is returned.
         * @public
         */
        compare(document: WordDocument, author: string, dateTime: Date): void;
        /**
         * Compares this document with a revised document using the comparison options.
         *
         * @param {WordDocument} document - The revised document.
         * @param {string} author - The author of the tracked changes.
         * @param {Date} dateTime - The date and time of the tracked changes.
         * @param {ComparisonOptions} comparisonOptions - The options of the comparison.
         * @returns {void} Nothing is returned.
         * @public
         */
        compare(document: WordDocument, author: string, dateTime: Date, comparisonOptions: ComparisonOptions): void;
        /** Built-in document properties (title, author, dates, statistics, ...). */
        readonly builtinDocumentProperties: BuiltinDocumentProperties;
        /** User defined (custom) document properties. */
        readonly customDocumentProperties: CustomDocumentProperties;
        /**
         * Gets the comments defined in this document.
         * The collection contains the comment bodies associated with document comment ranges.
         *
         * @private
         */
        readonly comments: CommentCollection;

        /**
         * Paired bookmarks in document order (`BookmarkCollection`).
         * Orphan markers remain in the DOM but are omitted from this collection.
         *
         * @private
         */
        readonly bookmarks: BookmarkCollection;

        /**
         * Primary → alternate font name dictionary (`w:font/@w:name` →
         * `w:altName/@w:val`, ECMA-376-1 §17.8.3.1).
         *
         * **Preferred public API** for font substitutions. Map-style
         * methods (`set` / `get` / `has` / `delete` / `clear`, iteration). Same
         * object identity on every access for this document. Mutations dirty the
         * font table part; save emits `word/fontTable.xml` when dirty.
         *
         * Requires the font-table feature (via `@syncfusion/ej2-docx/font-table`, styles, or
         * {@link registerFontTableFeature}). Does not require calling
         * {@link fontTableFor} — that helper remains for full `CT_Font` catalog
         * metadata only.
         *
         * @private
         */
        readonly fontSubstitutionTable: FontSubstitutionTable;

        /**
         * @private
         */
        readonly mailMerge: MailMerge;

        /**
         * The footnotes of the document: a stable, read-only collection of {@link Footnote} objects (type
         * {@link FootnoteType.Footnote}) in first-reference order, plus the separator stories as {@link Body}.
         * Accessing it does not create or change the footnotes part.
         *
         * @public
         */
        readonly footnotes: Footnotes;
        /**
         * The endnotes of the document: a stable, read-only collection of {@link Footnote} objects (type
         * {@link FootnoteType.Endnote}) in first-reference order, plus the separator stories as {@link Body}.
         * Accessing it does not create or change the endnotes part.
         *
         * @public
         */
        readonly endnotes: Endnotes;
        /**
         * Document-level number format of footnotes (`w:settings/w:footnotePr/w:numFmt`). Sections without an
         * own value use it. Defaults to `Arabic` when the settings have none.
         *
         * @public
         */
        footnoteNumberFormat: FootEndnoteNumberFormat;
        /**
         * Document-level number format of endnotes (`w:settings/w:endnotePr/w:numFmt`). Defaults to `Arabic`.
         *
         * @public
         */
        endnoteNumberFormat: FootEndnoteNumberFormat;
        /**
         * Document-level restart behavior of footnote numbering (`w:footnotePr/w:numRestart`). Defaults to
         * `DoNotRestart`.
         *
         * @public
         */
        footnoteRestartIndex: FootnoteRestartIndex;
        /**
         * Document-level restart behavior of endnote numbering (`w:endnotePr/w:numRestart`). Defaults to
         * `DoNotRestart`.
         *
         * @public
         */
        endnoteRestartIndex: EndnoteRestartIndex;
        /**
         * Document-level footnote position (`w:footnotePr/w:pos`). Defaults to `PrintAtBottomOfPage`.
         *
         * @public
         */
        footnotePosition: FootnotePosition;
        /**
         * Document-level endnote position (`w:endnotePr/w:pos`). Defaults to `DisplayEndOfDocument`.
         *
         * @public
         */
        endnotePosition: EndnotePosition;
        /**
         * Document-level first footnote number (`w:footnotePr/w:numStart`), one-based. Defaults to 1.
         *
         * @throws RangeError when the value is not an integer of at least 1.
         * @public
         */
        initialFootnoteNumber: number;
        /**
         * Document-level first endnote number (`w:endnotePr/w:numStart`), one-based. Defaults to 1.
         *
         * @throws RangeError when the value is not an integer of at least 1.
         * @public
         */
        initialEndnoteNumber: number;


        /**
         * Gets the collection of styles owned by the document.
         *
         * @public
         */
        readonly styles: StyleCollection;
        /**
         * Create a custom table style and add it to this document's styles collection.
         *
         * @param {string} name Display name used to derive a deterministic style id.
         * @returns {TableStyle} Live table style owned by this document.
         */
        addTableStyle(name: string): TableStyle;
        /**
         * Create a custom list (numbering) style and add it to this document.
         *
         * @param {ListType} listType Bulleted or numbered list category.
         * @param {string} styleName Display name; must be unique among document styles.
         * @returns {ListStyle} Live list style owned by this document.
         */
        addListStyle(
            listType: ListType,
            styleName: string,
        ): ListStyle;
        /**
         * The theme catalog for this document. Equivalent to `themeFor(document)`.
         * Plural name matches the product DOM surface (`document.themes`).
         *
         * @private
         */
        readonly themes: ThemePart;

        /**
         * View preferences for this document (`w:settings` view / zoom).
         * Same object identity on every access.
         *
         * @private
         */
        readonly viewSetup: ViewSetup;
        /**
         * Document settings facade (`compatibility`, protection-adjacent surface).
         * Same object identity on every access.
         *
         * @private
         */
        readonly settings: DocumentSettings;
        /**
         * Gets or sets a value indicating whether track changes is enabled in the document.
         *
         * ```typescript
         * let document = WordDocument.open(data);
         * document.trackChanges = true;
         * document.save('Output.docx');
         * ```
         *
         * ```typescript
         * let document = WordDocument.open(data);
         * document.trackChanges = true;
         * document.save('Output.docx');
         * ```
         */
        trackChanges: boolean;
        /**
         * Gets or sets the protection type applied to the document. Setting a type turns enforcement on, AllowOnlyRevisions also turns on trackChanges, and NoProtection removes the protection.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.open(data);
         * if (document.protectionType === ProtectionType.NoProtection) {
         *     document.protectionType = ProtectionType.AllowOnlyReading;
         * }
         * document.save('Output.docx');
         * ```
         *
         * @returns {ProtectionType} Returns the protection type of the document.
         */
        protectionType: ProtectionType;
        /**
         * Gets or sets whether formatting is restricted while the document is protected. The value is written together with a protection type.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.open(data);
         * document.protectionType = ProtectionType.AllowOnlyComments;
         * document.restrictFormatting = true;
         * document.save('Output.docx');
         * ```
         *
         * @returns {boolean} Returns true if formatting is restricted; otherwise, false.
         */
        restrictFormatting: boolean;
        /**
         * Protects the document from unintentional editing using the specified protection type and an optional password. When the document is already protected with a password, the same password must be supplied.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.open(data);
         * document.protect(ProtectionType.AllowOnlyComments, 'password');
         * document.save('Output.docx');
         * ```
         *
         * @param {ProtectionType} type - Specifies the protection type to apply.
         * @param {string} [password] - Specifies the password used to protect the document.
         * @returns {void}
         * @throws {InvalidPasswordError} Thrown when the document is protected and the password is wrong.
         */
        protect(type: ProtectionType, password?: string): void;
        /**
         * Gets the editable ranges of the document in document order.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.open(data);
         * let range: EditableRange | undefined = document.editableRanges.findById('0');
         * if (range) {
         *     range.singleUser = 'user1@contoso.com';
         * }
         * document.protect(ProtectionType.AllowOnlyReading);
         * document.save('Output.docx');
         * ```
         *
         * @returns {EditableRangeCollection} Returns the editable range collection.
         */
        readonly editableRanges: EditableRangeCollection;
        /**
         * Gets the tracked changes in this document, in document order.
         *
         * The collection is empty when the document has no revisions. Revisions cannot be
         * added or removed except by accepting or rejecting them.
         *
         * ```typescript
         * let document = WordDocument.open(data);
         * document.revisions.acceptAll();
         * document.save('Output.docx');
         * ```
         *
         * ```typescript
         * let document = WordDocument.open(data);
         * document.revisions.acceptAll();
         * document.save('Output.docx');
         * ```
         */
        readonly revisions: RevisionCollection;
        /**
         * Gets a value indicating whether the document contains tracked changes.
         *
         * `true` when one or more tracked changes exist; `false` otherwise, including
         * after every change has been accepted or rejected.
         *
         * ```typescript
         * let document = WordDocument.open(data);
         * if (document.hasChanges) {
         *     document.revisions.rejectAll();
         * }
         * document.save('Output.docx');
         * ```
         *
         * @public
         */
        readonly hasChanges: boolean;
        /**
         * Default tab stop in points (`w:defaultTabStop`).
         */
        defaultTabStop: number;
        /**
         * Attached template metadata from settings, when present.
         *
         * @private
         */
        readonly attachedTemplate: AttachedTemplate | undefined;

    }
}
declare module './body' {
    interface Body {
    /**
     * Appends a block-level content control (`w:sdt`) to this body.
     *
     * @param {ContentControlType} type - Authorable content-control kind.
     * @returns {BlockContentControl} The appended {@link BlockContentControl}.
     *
     * ```typescript
     * import { WordDocument, ContentControlType } from '@syncfusion/ej2-docx';
     * const doc = WordDocument.create();
     * const block = doc.body.addBlockContentControl(ContentControlType.Text);
     * block.tag = 'cust';
     * ```
     */
        addBlockContentControl(type: ContentControlType): BlockContentControl;

        /**
         * Appends a 1×1 table to the document body. Resize with {@link Table.resetCells}.
         *
         * Discover existing tables by walking {@link Body.items} with
         * {@link isTableBlock} (no document-order list accessor on the body).
         *
         * @returns {Table} The appended {@link Table}.
         */
        appendTable(): Table;
    }
}
declare module './paragraph' {
    interface Paragraph {
        /**
         * Append a bookmark start marker (`w:bookmarkStart`) at the end of this paragraph.
         *
         * @param {string} name - Bookmark name (`w:name`); must be non-empty / not whitespace-only.
         * @returns {BookmarkStart} The authored start marker (pending id until save).
         * @public
         */
        appendBookmarkStart(name: string): BookmarkStart;
        /**
         * Append a bookmark end marker (`w:bookmarkEnd`) that pairs with a prior start marker.
         *
         * @param {string} name - Bookmark name to close; must match a prior start marker.
         * @returns {BookmarkEnd} The authored end marker.
         * @public
         */
        appendBookmarkEnd(name: string): BookmarkEnd;

        /**
         * Appends a new comment to the end of the paragraph.
         *
         * Only the comment is created; range markers are created when
         * {@link Comment.addCommentedItem} is called. Set the author, initials and date
         * through `comment.format`.
         *
         * @param {string} text - The comment text.
         * @returns {Comment} The newly created comment.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.open(inputBytes);
         *
         * let paragraph: Paragraph = document.lastSection.paragraphs[0];
         * let textRange: ParagraphItem = paragraph.items[0];
         *
         * let comment: Comment = paragraph.appendComment('Review comment');
         *
         * comment.format.user = 'Peter';
         * comment.format.userInitials = 'ST';
         * comment.format.dateTime = new Date();
         *
         * comment.addCommentedItem(textRange);
         *
         * document.save('Result.docx');
         * ```
         *
         * @public
         */
        appendComment(text: string): Comment;

        /**
         * Appends a run-level content control (`w:sdt`) to this paragraph.
         *
         * @param {ContentControlType} type - Authorable content-control kind.
         * @returns {InlineContentControl} The appended {@link InlineContentControl}.
         *
         * @example
         * ```ts
         * import { WordDocument, ContentControlType } from '@syncfusion/ej2-docx';
         * const doc = WordDocument.create();
         * const p = doc.lastSection.body.appendParagraph();
         * const cc = p.appendInlineContentControl(ContentControlType.CheckBox);
         * cc.isChecked = true;
         * ```
         */
        appendInlineContentControl(type: ContentControlType): InlineContentControl;

        /**
         * Append a DrawingML preset shape as dual MC AlternateContent
         * (Choice `wps` + Fallback VML stub). Default placement is anchor.
         *
         * @param {AutoShapeType} autoShapeType - Specifies the preset geometry of the shape.
         * @param {number} width - Specifies the width of the shape, in points.
         * @param {number} height - Specifies the height of the shape, in points.
         * @returns {Shape} Returns the appended shape.
         */
        appendShape(autoShapeType: AutoShapeType, width: number, height: number): Shape;
        /**
         * Append an empty text box as dual MC AlternateContent (Choice `wps` + Fallback VML stub).
         * Default placement is anchor. Author the content through {@link TextBox.body}.
         *
         * @param {number} width - Specifies the width of the text box, in points.
         * @param {number} height - Specifies the height of the text box, in points.
         * @returns {TextBox} Returns the appended text box.
         */
        appendTextBox(width: number, height: number): TextBox;
        /**
         * Append an empty wordprocessing group as dual MC AlternateContent
         * (Choice `wpg` + Fallback VML stub). Nest children via
         * {@link GroupShape.appendShape} on the returned group.
         * Default placement is anchor.
         *
         * @private
         */
        appendGroup(options: GroupOptions): GroupShape;

        /**
         * Appends a new editable range start marker with a unique identifier.
         *
         * @returns The created start marker
         * @example
         * ```ts
         * let rangeStart = paragraph.appendEditableRangeStart();
         * ```
         * @private
         */
        appendEditableRangeStart(): EditableRangeStart;
        /**
         * Appends an editable range end marker paired with `editableRangeStart`, or with the
         * last editable range in the document when omitted.
         *
         * @param editableRangeStart - The start marker to close
         * @returns The created end marker
         * @example
         * ```ts
         * paragraph.appendEditableRangeEnd(rangeStart);
         * ```
         * @private
         */
        appendEditableRangeEnd(editableRangeStart?: EditableRangeStart): EditableRangeEnd;

        /**
         * Append a supported Word field. The instruction is built from the field keyword and the
         * shared parameter; assign `fieldCode` on the returned field to replace arguments and switches.
         *
         * @param fieldResult - Shared parameter (field name, bookmark, formula, picture switch, ...)
         * and the initial (cached) field result text; empty uses the type's default.
         * @param fieldType - Supported FieldType.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.create();
         * let section: Section = document.sections[0];
         * let paragraph: Paragraph = section.body.paragraphs[0];
         * paragraph = section.body.appendParagraph();
         * let ifField: Field = paragraph.appendField('If', FieldType.If);
         * ifField.fieldCode = 'IF "100" = "100" "correct" "not correct"';
         * document.save('IfField.docx');
         * ```
         */
        appendField(fieldResult: string, fieldType: FieldType): Field;

        /**
         * Appends a hyperlink with the specified display text to the paragraph.
         *
         * @param {string} target - Specifies the hyperlink target, such as a URL, a file path, or a bookmark name.
         * @param {string} textToDisplay - Specifies the text that is displayed for the hyperlink.
         * @param {HyperlinkType} type - Specifies the type of the hyperlink.
         * @returns {Hyperlink} Returns the appended hyperlink.
         */
        appendHyperlink(target: string, textToDisplay: string, type: HyperlinkType): Hyperlink;
        /**
         * Appends a hyperlink that displays the specified picture to the paragraph.
         *
         * @param {string} target - Specifies the hyperlink target, such as a URL, a file path, or a bookmark name.
         * @param {Picture} picture - Specifies the picture that is displayed for the hyperlink.
         * @param {HyperlinkType} type - Specifies the type of the hyperlink.
         * @returns {Hyperlink} Returns the appended hyperlink.
         */
        appendHyperlink(target: string, picture: Picture, type: HyperlinkType): Hyperlink;
        /**
         * Appends an image to the paragraph from the given image bytes.
         *
         * @param {Uint8Array} bytes - Specifies the binary content of the image.
         * @param {ImageOptions} options - Specifies the optional image options, such as size, name, and description.
         * @returns {Picture} Returns the appended picture.
         */
        appendImage(bytes: Uint8Array, options?: ImageOptions): Picture;
        /**
         * Appends an SVG image with its fallback raster image (DocIO `AppendPicture(svgData, imageBytes)`). Both the SVG and the
         * fallback image are stored in the package.
         *
         * @param {Uint8Array} svgData - Specifies the SVG document bytes.
         * @param {Uint8Array} fallbackImageBytes - Specifies the fallback raster image bytes (PNG, JPEG, GIF, BMP, TIFF, ICO, WMF or EMF).
         * @param {ImageOptions} options - Specifies the optional image options, such as size, name, and description.
         * @returns {Picture} Returns the appended picture.
         * @throws TypeError when `svgData` is not SVG data.
         */
        appendImage(svgData: Uint8Array, fallbackImageBytes: Uint8Array, options?: ImageOptions): Picture;

        // from src/features/charts/index.ts
        /**
         * Appends a new chart to the paragraph.
         *
         * @param chartType - The <see cref="ChartType">type</see> of the chart to create.
         * @param width - The width of the chart, in points.
         * @param height - The height of the chart, in points.
         * @returns The newly added <see cref="Chart">Chart</see>.
         * @public
         */
        appendChart(
            chartType: ChartType,
            width: number,
            height: number
        ): Chart;

        /**
         * Appends a footnote or an endnote reference at the end of this paragraph and creates the note.
         *
         * The note type picks the reference element, the notes part and the automatic body marker:
         * `Footnote` uses `w:footnoteReference`, footnotes.xml and `w:footnoteRef`; `Endnote` uses
         * `w:endnoteReference`, endnotes.xml and `w:endnoteRef`. The notes part is created when needed and a
         * positive id is allocated in it. The body starts with the marker, a separator space and the text.
         *
         * @param footnoteType - Whether to create a footnote or an endnote.
         * @param text - Optional text placed after the marker. Defaults to none.
         * @param options - Optional marker options: custom text (at most ten characters) or a symbol
         * (`symbolCode` with `symbolFontName`; the symbol wins) and the marker formatting. Defaults to an
         * automatically numbered marker.
         * @returns The new note. Footnotes and endnotes are both returned as {@link Footnote}.
         * @throws RangeError when `footnoteType` or the marker options are invalid; nothing is changed then.
         * @throws DocxError `feature/not-registered` when the notes feature is not registered.
         * @public
         */
        appendFootnote(footnoteType: FootnoteType, text?: string, options?: NoteMarkOptions): Footnote;
        /**
         * Removes a footnote or an endnote that is referenced from this paragraph: its reference (with any
         * custom marker) and, after the last reference, its body entry.
         *
         * @param footnote - The note to remove; its `footnoteType` selects the notes part.
         * @throws DocxError when the note belongs to another document or is not referenced here.
         * @throws DetachedObjectError when the note was already removed.
         * @public
         */
        removeFootnote(footnote: Footnote): void;

        /**
         * Assign a list by numbering instance id (escape hatch). Prefer {@link Paragraph.listFormat}.
         *
         * @deprecated Prefer `listFormat` for customer-facing list authoring.
         */
        numbering: {
            numId: number;
            level?: number;
        };
        // listFormat is declared directly on the Paragraph class getter
        // (see Paragraph.listFormat in the owning module); intentionally not
        // re-declared here to avoid TS2687/TS2717 conflicting-declaration
        // errors under TS 3.3.1.
        /**
         * Resolved list label for this paragraph (empty when not in a list).
         * Read-only; does not mutate numbering counters.
         */
        readonly listString: string;

        /**
         * Appends the OLE object to the paragraph with the specified bytes, picture and object type.
         *
         * ```typescript
         * let document: WordDocument = new WordDocument();
         * let paragraph: Paragraph = document.addSection().addParagraph();
         * let picture: Picture = new Picture(document);
         * picture.loadImage(imageBytes);
         * let ole: OleObject = paragraph.appendOleObject(workbookBytes, picture, OleObjectType.ExcelWorksheet);
         * ```
         *
         * @param {Uint8Array} bytes - The bytes of the OLE object.
         * @param {Picture} picture - The picture that represents the OLE object.
         * @param {OleObjectType} oleObjectType - The type of the OLE object.
         * @returns {OleObject} The appended OLE object.
         * @public
         */
        appendOleObject(bytes: Uint8Array, picture: Picture, oleObjectType: OleObjectType): OleObject;

        /**
         * Appends the OLE object to the paragraph with the specified file bytes, picture and file extension.
         *
         * ```typescript
         * let document: WordDocument = new WordDocument();
         * let paragraph: Paragraph = document.addSection().addParagraph();
         * let picture: Picture = new Picture(document);
         * picture.loadImage(imageBytes);
         * let ole: OleObject = paragraph.appendOleObject(fileBytes, picture, 'txt');
         * ```
         *
         * @param {Uint8Array} bytes - The bytes of the file.
         * @param {Picture} picture - The picture that represents the OLE object.
         * @param {string} extension - The file extension of the file.
         * @returns {OleObject} The appended OLE object.
         * @public
         */
        appendOleObject(bytes: Uint8Array, picture: Picture, extension: string): OleObject;

        /**
         * Appends the OLE object to the paragraph with the specified bytes, picture and file link type.
         *
         * ```typescript
         * let document: WordDocument = new WordDocument();
         * let paragraph: Paragraph = document.addSection().addParagraph();
         * let picture: Picture = new Picture(document);
         * picture.loadImage(imageBytes);
         * let ole: OleObject = paragraph.appendOleObject(fileBytes, picture, OleLinkType.Embed);
         * ```
         *
         * @param {Uint8Array} bytes - The bytes of the file.
         * @param {Picture} picture - The picture that represents the OLE object.
         * @param {OleLinkType} linkType - The link type of the OLE object.
         * @returns {OleObject} The appended OLE object.
         * @public
         */
        appendOleObject(bytes: Uint8Array, picture: Picture, linkType: OleLinkType): OleObject;

        /**
         * Gets or sets the name of the paragraph style applied to the paragraph.
         */
        style: string | undefined;
    }

    // always-on Section accessors.
    // pageSetup is typed on the core Section class as the core PageSetup interface
    // (always defined). Do not redeclare pageSetup here — TS 3.3.1 rejects
    // interface merges that change getter type or optionality.
}
declare module './section' {
    interface Section {
    /**
     * Section break kind written on this section's `w:sectPr` (`w:type`).
     * Prefer this over retired public `sectionStart` naming.
     *
     * @public
     */
        breakCode: SectionBreakCode;

        /**
         * Explicit text columns for this section (`w:cols` / `w:col`).
         * Same {@link ColumnCollection} identity
         * as {@link PageSetup.columns}.
         *
         * @public
         */
        readonly columns: ColumnCollection;

        /**
         * Appends one explicit text column (`w:col`) to {@link Section.columns}.
         *
         * @param {number} width - Column width in points.
         * @param {number} spacing - Spacing after the column in points (default from library).
         * @returns {Column} The appended {@link Column}.
         *
         * @public
         */
        addColumn(width: number, spacing?: number): Column;
    }
}

declare module './document' {
    interface WordDocument {
        /**
         * Compares this document with a revised document and records the differences in this document as tracked
         * changes. The author is "Author" and the date is now.
         *
         * @param {WordDocument} document - The revised document.
         * @returns {void} Nothing is returned.
         * @public
         */
        compare(document: WordDocument): void;
        /**
         * Compares this document with a revised document and records the differences as tracked changes by the author.
         *
         * @param {WordDocument} document - The revised document.
         * @param {string} author - The author of the tracked changes.
         * @returns {void} Nothing is returned.
         * @public
         */
        compare(document: WordDocument, author: string): void;
        /**
         * Compares this document with a revised document and records the differences as tracked changes by the author
         * at the date and time.
         *
         * @param {WordDocument} document - The revised document.
         * @param {string} author - The author of the tracked changes.
         * @param {Date} dateTime - The date and time of the tracked changes.
         * @returns {void} Nothing is returned.
         * @public
         */
        compare(document: WordDocument, author: string, dateTime: Date): void;
        /**
         * Compares this document with a revised document using the comparison options.
         *
         * @param {WordDocument} document - The revised document.
         * @param {string} author - The author of the tracked changes.
         * @param {Date} dateTime - The date and time of the tracked changes.
         * @param {ComparisonOptions} comparisonOptions - The options of the comparison.
         * @returns {void} Nothing is returned.
         * @public
         */
        compare(document: WordDocument, author: string, dateTime: Date, comparisonOptions: ComparisonOptions): void;
        /** Built-in document properties (title, author, dates, statistics, ...). */
        readonly builtinDocumentProperties: BuiltinDocumentProperties;
        /** User defined (custom) document properties. */
        readonly customDocumentProperties: CustomDocumentProperties;
        /**
         * Gets the comments defined in this document.
         * The collection contains the comment bodies associated with document comment ranges.
         *
         * @private
         */
        readonly comments: CommentCollection;

        /**
         * Paired bookmarks in document order (`BookmarkCollection`).
         * Orphan markers remain in the DOM but are omitted from this collection.
         *
         * @private
         */
        readonly bookmarks: BookmarkCollection;

        /**
         * Primary → alternate font name dictionary (`w:font/@w:name` →
         * `w:altName/@w:val`, ECMA-376-1 §17.8.3.1).
         *
         * **Preferred public API** for font substitutions. Map-style
         * methods (`set` / `get` / `has` / `delete` / `clear`, iteration). Same
         * object identity on every access for this document. Mutations dirty the
         * font table part; save emits `word/fontTable.xml` when dirty.
         *
         * Requires the font-table feature (via `@syncfusion/ej2-docx/font-table`, styles, or
         * {@link registerFontTableFeature}). Does not require calling
         * {@link fontTableFor} — that helper remains for full `CT_Font` catalog
         * metadata only.
         *
         * @private
         */
        readonly fontSubstitutionTable: FontSubstitutionTable;

        /**
         * @private
         */
        readonly mailMerge: MailMerge;

        /**
         * The footnotes of the document: a stable, read-only collection of {@link Footnote} objects (type
         * {@link FootnoteType.Footnote}) in first-reference order, plus the separator stories as {@link Body}.
         * Accessing it does not create or change the footnotes part.
         *
         * @public
         */
        readonly footnotes: Footnotes;
        /**
         * The endnotes of the document: a stable, read-only collection of {@link Footnote} objects (type
         * {@link FootnoteType.Endnote}) in first-reference order, plus the separator stories as {@link Body}.
         * Accessing it does not create or change the endnotes part.
         *
         * @public
         */
        readonly endnotes: Endnotes;
        /**
         * Document-level number format of footnotes (`w:settings/w:footnotePr/w:numFmt`). Sections without an
         * own value use it. Defaults to `Arabic` when the settings have none.
         *
         * @public
         */
        footnoteNumberFormat: FootEndnoteNumberFormat;
        /**
         * Document-level number format of endnotes (`w:settings/w:endnotePr/w:numFmt`). Defaults to `Arabic`.
         *
         * @public
         */
        endnoteNumberFormat: FootEndnoteNumberFormat;
        /**
         * Document-level restart behavior of footnote numbering (`w:footnotePr/w:numRestart`). Defaults to
         * `DoNotRestart`.
         *
         * @public
         */
        footnoteRestartIndex: FootnoteRestartIndex;
        /**
         * Document-level restart behavior of endnote numbering (`w:endnotePr/w:numRestart`). Defaults to
         * `DoNotRestart`.
         *
         * @public
         */
        endnoteRestartIndex: EndnoteRestartIndex;
        /**
         * Document-level footnote position (`w:footnotePr/w:pos`). Defaults to `PrintAtBottomOfPage`.
         *
         * @public
         */
        footnotePosition: FootnotePosition;
        /**
         * Document-level endnote position (`w:endnotePr/w:pos`). Defaults to `DisplayEndOfDocument`.
         *
         * @public
         */
        endnotePosition: EndnotePosition;
        /**
         * Document-level first footnote number (`w:footnotePr/w:numStart`), one-based. Defaults to 1.
         *
         * @throws RangeError when the value is not an integer of at least 1.
         * @public
         */
        initialFootnoteNumber: number;
        /**
         * Document-level first endnote number (`w:endnotePr/w:numStart`), one-based. Defaults to 1.
         *
         * @throws RangeError when the value is not an integer of at least 1.
         * @public
         */
        initialEndnoteNumber: number;


        /**
         * Gets the collection of styles owned by the document.
         *
         * @public
         */
        readonly styles: StyleCollection;
        /**
         * Create a custom table style and add it to this document's styles collection.
         *
         * @param {string} name Display name used to derive a deterministic style id.
         * @returns {TableStyle} Live table style owned by this document.
         */
        addTableStyle(name: string): TableStyle;
        /**
         * Create a custom list (numbering) style and add it to this document.
         *
         * @param {ListType} listType Bulleted or numbered list category.
         * @param {string} styleName Display name; must be unique among document styles.
         * @returns {ListStyle} Live list style owned by this document.
         */
        addListStyle(
            listType: ListType,
            styleName: string,
        ): ListStyle;
        /**
         * The theme catalog for this document. Equivalent to `themeFor(document)`.
         * Plural name matches the product DOM surface (`document.themes`).
         *
         * @private
         */
        readonly themes: ThemePart;

        /**
         * View preferences for this document (`w:settings` view / zoom).
         * Same object identity on every access.
         *
         * @private
         */
        readonly viewSetup: ViewSetup;
        /**
         * Document settings facade (`compatibility`, protection-adjacent surface).
         * Same object identity on every access.
         *
         * @private
         */
        readonly settings: DocumentSettings;
        /**
         * Gets or sets a value indicating whether track changes is enabled in the document.
         *
         * ```typescript
         * let document = WordDocument.open(data);
         * document.trackChanges = true;
         * document.save('Output.docx');
         * ```
         *
         * ```typescript
         * let document = WordDocument.open(data);
         * document.trackChanges = true;
         * document.save('Output.docx');
         * ```
         */
        trackChanges: boolean;
        /**
         * Gets or sets the protection type applied to the document. Setting a type turns enforcement on, AllowOnlyRevisions also turns on trackChanges, and NoProtection removes the protection.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.open(data);
         * if (document.protectionType === ProtectionType.NoProtection) {
         *     document.protectionType = ProtectionType.AllowOnlyReading;
         * }
         * document.save('Output.docx');
         * ```
         *
         * @returns {ProtectionType} Returns the protection type of the document.
         */
        protectionType: ProtectionType;
        /**
         * Gets or sets whether formatting is restricted while the document is protected. The value is written together with a protection type.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.open(data);
         * document.protectionType = ProtectionType.AllowOnlyComments;
         * document.restrictFormatting = true;
         * document.save('Output.docx');
         * ```
         *
         * @returns {boolean} Returns true if formatting is restricted; otherwise, false.
         */
        restrictFormatting: boolean;
        /**
         * Protects the document from unintentional editing using the specified protection type and an optional password. When the document is already protected with a password, the same password must be supplied.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.open(data);
         * document.protect(ProtectionType.AllowOnlyComments, 'password');
         * document.save('Output.docx');
         * ```
         *
         * @param {ProtectionType} type - Specifies the protection type to apply.
         * @param {string} [password] - Specifies the password used to protect the document.
         * @returns {void}
         * @throws {InvalidPasswordError} Thrown when the document is protected and the password is wrong.
         */
        protect(type: ProtectionType, password?: string): void;
        /**
         * Gets the editable ranges of the document in document order.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.open(data);
         * let range: EditableRange | undefined = document.editableRanges.findById('0');
         * if (range) {
         *     range.singleUser = 'user1@contoso.com';
         * }
         * document.protect(ProtectionType.AllowOnlyReading);
         * document.save('Output.docx');
         * ```
         *
         * @returns {EditableRangeCollection} Returns the editable range collection.
         */
        readonly editableRanges: EditableRangeCollection;
        /**
         * Gets the tracked changes in this document, in document order.
         *
         * The collection is empty when the document has no revisions. Revisions cannot be
         * added or removed except by accepting or rejecting them.
         *
         * ```typescript
         * let document = WordDocument.open(data);
         * document.revisions.acceptAll();
         * document.save('Output.docx');
         * ```
         *
         * ```typescript
         * let document = WordDocument.open(data);
         * document.revisions.acceptAll();
         * document.save('Output.docx');
         * ```
         */
        readonly revisions: RevisionCollection;
        /**
         * Gets a value indicating whether the document contains tracked changes.
         *
         * `true` when one or more tracked changes exist; `false` otherwise, including
         * after every change has been accepted or rejected.
         *
         * ```typescript
         * let document = WordDocument.open(data);
         * if (document.hasChanges) {
         *     document.revisions.rejectAll();
         * }
         * document.save('Output.docx');
         * ```
         *
         * @public
         */
        readonly hasChanges: boolean;
        /**
         * Default tab stop in points (`w:defaultTabStop`).
         */
        defaultTabStop: number;
        /**
         * Attached template metadata from settings, when present.
         *
         * @private
         */
        readonly attachedTemplate: AttachedTemplate | undefined;

    }
}
declare module './body' {
    interface Body {
    /**
     * Appends a block-level content control (`w:sdt`) to this body.
     *
     * @param {ContentControlType} type - Authorable content-control kind.
     * @returns {BlockContentControl} The appended {@link BlockContentControl}.
     */
        addBlockContentControl(type: ContentControlType): BlockContentControl;

        /**
         * Appends a 1×1 table to the first section body. Resize with {@link Table.resetCells}.
         *
         * Discover existing tables by walking {@link Body.items} with
         * {@link isTableBlock} (no document-order list accessor on the body).
         *
         * @returns {Table} The appended {@link Table}.
         */
        appendTable(): Table;
    }
}
declare module './paragraph' {
    interface Paragraph {
        /**
         * Native math items in this paragraph, in document order.
         *
         * @public
         */
        readonly mathEquations: ReadonlyArray<Math>;
        /**
         * Append a bookmark start marker (`w:bookmarkStart`) at the end of this paragraph.
         *
         * @param {string} name - Bookmark name (`w:name`); must be non-empty / not whitespace-only.
         * @returns {BookmarkStart} The authored start marker (pending id until save).
         * @public
         */
        appendBookmarkStart(name: string): BookmarkStart;
        /**
         * Append a bookmark end marker (`w:bookmarkEnd`) that pairs with a prior start marker.
         *
         * @param {string} name - Bookmark name to close; must match a prior start marker.
         * @returns {BookmarkEnd} The authored end marker.
         * @public
         */
        appendBookmarkEnd(name: string): BookmarkEnd;

        /**
         * Appends the comment to the paragraph.
         *
         * @param {string} text - The comment text.
         * @returns {Comment} The newly created comment.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.open(inputBytes);
         *
         * let paragraph: Paragraph = document.lastSection.paragraphs[0];
         * let textRange: ParagraphItem = paragraph.items[0];
         *
         * let comment: Comment = paragraph.appendComment('Review comment');
         *
         * comment.format.user = 'Peter';
         * comment.format.userInitials = 'ST';
         * comment.format.dateTime = new Date();
         *
         * comment.addCommentedItem(textRange);
         *
         * document.save('Result.docx');
         * ```
         *
         * @public
         */
        appendComment(text: string): Comment;

        /**
         * Appends a run-level content control (`w:sdt`) to this paragraph.
         *
         * @param {ContentControlType} type - Authorable content-control kind.
         * @returns {InlineContentControl} The appended {@link InlineContentControl}.
         */
        appendInlineContentControl(type: ContentControlType): InlineContentControl;

        /**
         * Append a DrawingML preset shape as dual MC AlternateContent
         * (Choice `wps` + Fallback VML stub). Default placement is anchor.
         *
         * @param {AutoShapeType} autoShapeType - Specifies the preset geometry of the shape.
         * @param {number} width - Specifies the width of the shape, in points.
         * @param {number} height - Specifies the height of the shape, in points.
         * @returns {Shape} Returns the appended shape.
         */
        appendShape(autoShapeType: AutoShapeType, width: number, height: number): Shape;
        /**
         * Append an empty text box as dual MC AlternateContent (Choice `wps` + Fallback VML stub).
         * Default placement is anchor. Author the content through {@link TextBox.body}.
         *
         * @param {number} width - Specifies the width of the text box, in points.
         * @param {number} height - Specifies the height of the text box, in points.
         * @returns {TextBox} Returns the appended text box.
         */
        appendTextBox(width: number, height: number): TextBox;
        /**
         * Append an empty wordprocessing group as dual MC AlternateContent
         * (Choice `wpg` + Fallback VML stub). Nest children via
         * {@link GroupShape.appendShape} on the returned group.
         * Default placement is anchor.
         *
         * @private
         */
        appendGroup(options: GroupOptions): GroupShape;

        /**
         * Appends a new editable range start marker with a unique identifier.
         *
         * @returns The created start marker
         * @example
         * ```ts
         * let rangeStart = paragraph.appendEditableRangeStart();
         * ```
         * @private
         */
        appendEditableRangeStart(): EditableRangeStart;
        /**
         * Appends an editable range end marker paired with `editableRangeStart`, or with the
         * last editable range in the document when omitted.
         *
         * @param editableRangeStart - The start marker to close
         * @returns The created end marker
         * @example
         * ```ts
         * paragraph.appendEditableRangeEnd(rangeStart);
         * ```
         * @private
         */
        appendEditableRangeEnd(editableRangeStart?: EditableRangeStart): EditableRangeEnd;

        /**
         * Append a supported Word field. The instruction is built from the field keyword and the
         * shared parameter; assign `fieldCode` on the returned field to replace arguments and switches.
         *
         * @param fieldResult - Shared parameter (field name, bookmark, formula, picture switch, ...)
         * and the initial (cached) field result text; empty uses the type's default.
         * @param fieldType - Supported FieldType.
         *
         * ```typescript
         * let document: WordDocument = WordDocument.create();
         * let section: Section = document.sections[0];
         * let paragraph: Paragraph = section.body.paragraphs[0];
         * paragraph = section.body.appendParagraph();
         * let ifField: Field = paragraph.appendField('If', FieldType.If);
         * ifField.fieldCode = 'IF "100" = "100" "correct" "not correct"';
         * document.save('IfField.docx');
         * ```
         */
        appendField(fieldResult: string, fieldType: FieldType): Field;

        /**
         * Appends a hyperlink with the specified display text to the paragraph.
         *
         * @param {string} target - Specifies the hyperlink target, such as a URL, a file path, or a bookmark name.
         * @param {string} textToDisplay - Specifies the text that is displayed for the hyperlink.
         * @param {HyperlinkType} type - Specifies the type of the hyperlink.
         * @returns {Hyperlink} Returns the appended hyperlink.
         */
        appendHyperlink(target: string, textToDisplay: string, type: HyperlinkType): Hyperlink;
        /**
         * Appends a hyperlink that displays the specified picture to the paragraph.
         *
         * @param {string} target - Specifies the hyperlink target, such as a URL, a file path, or a bookmark name.
         * @param {Picture} picture - Specifies the picture that is displayed for the hyperlink.
         * @param {HyperlinkType} type - Specifies the type of the hyperlink.
         * @returns {Hyperlink} Returns the appended hyperlink.
         */
        appendHyperlink(target: string, picture: Picture, type: HyperlinkType): Hyperlink;
        /**
         * Appends an image to the paragraph from the given image bytes.
         *
         * @param {Uint8Array} bytes - Specifies the binary content of the image.
         * @param {ImageOptions} options - Specifies the optional image options, such as size, name, and description.
         * @returns {Picture} Returns the appended picture.
         */
        appendImage(bytes: Uint8Array, options?: ImageOptions): Picture;
        /**
         * Appends an SVG image with its fallback raster image (DocIO `AppendPicture(svgData, imageBytes)`). Both the SVG and the
         * fallback image are stored in the package.
         *
         * @param {Uint8Array} svgData - Specifies the SVG document bytes.
         * @param {Uint8Array} fallbackImageBytes - Specifies the fallback raster image bytes (PNG, JPEG, GIF, BMP, TIFF, ICO, WMF or EMF).
         * @param {ImageOptions} options - Specifies the optional image options, such as size, name, and description.
         * @returns {Picture} Returns the appended picture.
         * @throws TypeError when `svgData` is not SVG data.
         */
        appendImage(svgData: Uint8Array, fallbackImageBytes: Uint8Array, options?: ImageOptions): Picture;

        // from src/features/charts/index.ts
        /**
         * Appends a new chart to the paragraph.
         *
         * @param chartType - The <see cref="ChartType">type</see> of the chart to create.
         * @param width - The width of the chart, in points.
         * @param height - The height of the chart, in points.
         * @returns The newly added <see cref="Chart">Chart</see>.
         * @public
         */
        appendChart(
            chartType: ChartType,
            width: number,
            height: number
        ): Chart;

        /**
         * Appends a footnote or an endnote reference at the end of this paragraph and creates the note.
         *
         * The note type picks the reference element, the notes part and the automatic body marker:
         * `Footnote` uses `w:footnoteReference`, footnotes.xml and `w:footnoteRef`; `Endnote` uses
         * `w:endnoteReference`, endnotes.xml and `w:endnoteRef`. The notes part is created when needed and a
         * positive id is allocated in it. The body starts with the marker, a separator space and the text.
         *
         * @param footnoteType - Whether to create a footnote or an endnote.
         * @param text - Optional text placed after the marker. Defaults to none.
         * @param options - Optional marker options: custom text (at most ten characters) or a symbol
         * (`symbolCode` with `symbolFontName`; the symbol wins) and the marker formatting. Defaults to an
         * automatically numbered marker.
         * @returns The new note. Footnotes and endnotes are both returned as {@link Footnote}.
         * @throws RangeError when `footnoteType` or the marker options are invalid; nothing is changed then.
         * @throws DocxError `feature/not-registered` when the notes feature is not registered.
         * @public
         */
        appendFootnote(footnoteType: FootnoteType, text?: string, options?: NoteMarkOptions): Footnote;
        /**
         * Removes a footnote or an endnote that is referenced from this paragraph: its reference (with any
         * custom marker) and, after the last reference, its body entry.
         *
         * @param footnote - The note to remove; its `footnoteType` selects the notes part.
         * @throws DocxError when the note belongs to another document or is not referenced here.
         * @throws DetachedObjectError when the note was already removed.
         * @public
         */
        removeFootnote(footnote: Footnote): void;

        /**
         * Assign a list by numbering instance id (escape hatch). Prefer {@link Paragraph.listFormat}.
         *
         * @deprecated Prefer `listFormat` for customer-facing list authoring.
         */
        numbering: {
            numId: number;
            level?: number;
        };
        // listFormat is declared directly on the Paragraph class getter
        // (see Paragraph.listFormat in the owning module); intentionally not
        // re-declared here to avoid TS2687/TS2717 conflicting-declaration
        // errors under TS 3.3.1.
        /**
         * Resolved list label for this paragraph (empty when not in a list).
         * Read-only; does not mutate numbering counters.
         */
        readonly listString: string;

        /**
         * Appends the OLE object to the paragraph with the specified bytes, picture and object type.
         *
         * ```typescript
         * let document: WordDocument = new WordDocument();
         * let paragraph: Paragraph = document.addSection().addParagraph();
         * let picture: Picture = new Picture(document);
         * picture.loadImage(imageBytes);
         * let ole: OleObject = paragraph.appendOleObject(workbookBytes, picture, OleObjectType.ExcelWorksheet);
         * ```
         *
         * @param {Uint8Array} bytes - The bytes of the OLE object.
         * @param {Picture} picture - The picture that represents the OLE object.
         * @param {OleObjectType} oleObjectType - The type of the OLE object.
         * @returns {OleObject} The appended OLE object.
         * @public
         */
        appendOleObject(bytes: Uint8Array, picture: Picture, oleObjectType: OleObjectType): OleObject;

        /**
         * Appends the OLE object to the paragraph with the specified file bytes, picture and file extension.
         *
         * ```typescript
         * let document: WordDocument = new WordDocument();
         * let paragraph: Paragraph = document.addSection().addParagraph();
         * let picture: Picture = new Picture(document);
         * picture.loadImage(imageBytes);
         * let ole: OleObject = paragraph.appendOleObject(fileBytes, picture, 'txt');
         * ```
         *
         * @param {Uint8Array} bytes - The bytes of the file.
         * @param {Picture} picture - The picture that represents the OLE object.
         * @param {string} extension - The file extension of the file.
         * @returns {OleObject} The appended OLE object.
         * @public
         */
        appendOleObject(bytes: Uint8Array, picture: Picture, extension: string): OleObject;

        /**
         * Appends the OLE object to the paragraph with the specified bytes, picture and file link type.
         *
         * ```typescript
         * let document: WordDocument = new WordDocument();
         * let paragraph: Paragraph = document.addSection().addParagraph();
         * let picture: Picture = new Picture(document);
         * picture.loadImage(imageBytes);
         * let ole: OleObject = paragraph.appendOleObject(fileBytes, picture, OleLinkType.Embed);
         * ```
         *
         * @param {Uint8Array} bytes - The bytes of the file.
         * @param {Picture} picture - The picture that represents the OLE object.
         * @param {OleLinkType} linkType - The link type of the OLE object.
         * @returns {OleObject} The appended OLE object.
         * @public
         */
        appendOleObject(bytes: Uint8Array, picture: Picture, linkType: OleLinkType): OleObject;

        /**
         * Gets or sets the name of the paragraph style applied to the paragraph.
         */
        style: string | undefined;
    }
}

declare module './section' {
    // pageSetup intentionally not retyped — TS 3.3.1 merge crash if PageSetup overrides model type.
    interface Section {
    /**
     * Section break kind (`w:type` on `w:sectPr`).
     *
     * @public
     */
        breakCode: SectionBreakCode;

        /**
         * Explicit text columns (`w:cols` / `w:col`).
         *
         * @public
         */
        readonly columns: ColumnCollection;

        /**
         * Appends one explicit text column to {@link Section.columns}.
         *
         * @param {number} width - Column width in points.
         * @param {number} spacing - Spacing after the column in points.
         * @returns {Column} The appended column.
         *
         * @public
         */
        addColumn(width: number, spacing?: number): Column;
    }
}
