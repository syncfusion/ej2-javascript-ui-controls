import { PdfLayerRadioGroup, PdfLayerRadioGroupCollection } from './layers/layer-radio-group';
import { _PdfContentStream, _PdfStream } from './base-stream';
import { _PdfCrossReference } from './pdf-cross-reference';
import { _Linearization } from './pdf-parser';
import { _isWhiteSpace, FormatError, _decode, _getNewGuidString, _isNullOrUndefined, _updatePageSettings, _updatePageCount, _convertDateToString, _convertStringToDate, _getCjkEncoding, _getCjkDescendantFont, _resolveStandardFontFamily, _resolveCjkFontFamily, _bytesToHex, _bytesToString } from './utils';
import { _PdfCatalog } from './pdf-catalog';
import { _PdfDictionary, _PdfReference, _isName, _PdfName, _clearPrimitiveCaches } from './pdf-primitives';
import { PdfDestination, PdfPage } from './pdf-page';
import { Save, _TrueTypeReader } from '@syncfusion/ej2-file-utils';
import { DataFormat, PdfPermissionFlag, PdfTextAlignment, PdfRotationAngle, PdfTemplateHorizontalAlignment, PdfTemplateVerticalAlignment, PdfTemplateLayerMode, _PdfDocumentTemplateKey, _TemplateSide, _PdfAlignmentStyle, PdfEncryptionType, PdfEncryptionOptions } from './enumerator';
import { PdfForm } from './form/form';
import { PdfField } from './form/field';
import { _PdfTransformationMatrix, PdfBrush, PdfGraphics, PdfGraphicsState} from './graphics/pdf-graphics';
import { _FontData, _PdfCjkStandardFontMetricsFactory, _PdfFontPrimitive, _PdfStandardFontMetricsFactory, PdfCjkFontFamily, PdfCjkStandardFont, PdfFont, PdfFontFamily, PdfFontStyle, PdfStandardFont, PdfTrueTypeFont } from './fonts/pdf-standard-font';
import { PdfStringFormat, PdfVerticalAlignment } from './fonts/pdf-string-format';
import { _ExportHelper, _XfdfDocument } from './import-export/xfdf-document';
import { _JsonDocument } from './import-export/json-document';
import { _FdfDocument } from './import-export/fdf-document';
import { PdfBookmark, PdfNamedDestination, PdfBookmarkBase, _PdfNamedDestinationCollection } from './pdf-outline';
import { _XmlDocument } from './import-export/xml-document';
import { PdfFileStructure } from './pdf-file-structure';
import { _PdfMergeHelper } from './pdf-merge';
import { PdfPageImportOptions } from './pdf-page-import-options';
import { PdfLayerCollection } from './layers/layer-collection';
import { PdfSection } from './pdf-section';
import { PdfDocumentInformation, Rectangle, Size, PdfDocumentTemplate, PdfSecurityOptions, PdfAnnotationExportSettings, PdfFormFieldExportSettings, PdfPageSettings, PdfMargins, PdfDocumentSplitEventArgs } from './pdf-document-helper';
import { _PdfFontMetrics } from './fonts/pdf-font-metrics';
import { _UnicodeTrueTypeFont } from './fonts/unicode-true-type-font';
import { _MD5 } from './security/encryptors/messageDigest5';
import { PdfSignature } from './security/digital-signature/signature/pdf-signature';
import { PdfAttachmentCollection } from './attachments/pdf-attachment';
import { initializeTelemetry, initializeTelemetryFeature, licenseErrorMessage, validateLicense } from '@syncfusion/ej2-base';
import { PdfUriAnnotation } from './annotations/annotation';
import { PdfXmpMetadata } from './xmp/pdf-xmp-metadata';
import { _XmlReader } from './xmp/xml-reader';
import { _PdfLinearizer } from './pdf-linearizer';
import { _PdfFlateStream } from './flate-stream';
import { PdfCustomMetadata } from './xmp/pdf-custom-metadata';
import { PdfPageTemplateElement } from './graphics/pdf-page-template-element';
import { PdfLayer } from './layers/layer';
import { _PdfStreamWriter } from './graphics/pdf-stream-writer';
import { PdfTemplate } from './graphics/pdf-template';
import { _PdfDecryptStream } from './decrypt-stream';
import { _PdfEncryptor } from './security/encryptor';
import { PdfDocumentActions } from './actions/pdf-document-actions';
/**
 * Piece of the license message. An empty url denotes plain text.
 *
 * @private
 */
type _LicenseMessagePart = {
    text: string;
    url: string;
    x: number;
    width: number;
    line: number;
};
/**
 * Represents a PDF document and can be used to parse an existing PDF document.
 * ```typescript
 * // Load an existing PDF document
 * let document: PdfDocument = new PdfDocument(data);
 * // Access first page
 * let page: PdfPage = document.getPage(0);
 * // Flatten annotations and form fields
 * document.flatten = true;
 * // Save the document
 * document.save('output.pdf');
 * // Destroy the document
 * document.destroy();
 * ```
 */
export class PdfDocument {
    /**
     * Underlying input/output byte stream of the document.
     *
     * @private
     */
    _stream: _PdfStream;
    /**
     * Cross reference table handler for resolving, writing, and caching indirect objects.
     *
     * @private
     */
    _crossReference: _PdfCrossReference;
    /**
     * Catalog helper that exposes document level dictionaries like Pages, Outlines, etc.
     *
     * @private
     */
    _catalog: _PdfCatalog;
    /**
     * Internal structure options and cross reference writing settings.
     *
     * @private
     */
    _fileStructure: PdfFileStructure;
    private _headerSignature: Uint8Array = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
    private _startXrefSignature: Uint8Array = new Uint8Array([0x73, 0x74, 0x61, 0x72, 0x74, 0x78, 0x72, 0x65, 0x66]);
    private _endObjSignature: Uint8Array = new Uint8Array([0x65, 0x6e, 0x64, 0x6f, 0x62, 0x6a]);
    private _version: string = '';
    /**
     * Cache of instantiated `PdfPage` objects keyed by page index.
     *
     * @private
     */
    _pages: Map<number, PdfPage>;
    private _linear: _Linearization;
    /**
     * Cached document page count.
     *
     * @private
     */
    _pageCount: number;
    private _flatten: boolean;
    /**
     * Effective permission flags for the current document.
     *
     * @private
     */
    _permissions: PdfPermissionFlag = PdfPermissionFlag.default;
    /**
     * Form object wrapper for interacting with AcroForm fields.
     *
     * @private
     */
    _form: PdfForm;
    /**
     * Root bookmark outline of the document.
     *
     * @private
     */
    _bookmarkBase: PdfBookmarkBase;
    /**
     * Named destinations collection helper.
     *
     * @private
     */
    _namedDestinationCollection: _PdfNamedDestinationCollection;
    /**
     * @private
     */
    private _attachments: PdfAttachmentCollection;
    /**
     * Indicates whether the source document is encrypted.
     *
     * @private
     */
    _isEncrypted: boolean = false;
    /**
     * Indicates whether a user password was used to decrypt the document.
     *
     * @private
     */
    _isUserPassword: boolean = false;
    /**
     * Indicates whether only a user password is present for the document.
     *
     * @private
     */
    _hasUserPasswordOnly: boolean = false;
    /**
     * Indicates whether only attachments should be encrypted.
     *
     * @private
     */
    _encryptOnlyAttachment: boolean = false;
    /**
     * Indicates whether metadata needs to be encrypted.
     *
     * @private
     */
    _encryptMetaData: boolean = false;
    /**
     * Indicates whether the current operation is an export action (annotations/forms).
     *
     * @private
     */
    _isExport: boolean = false;
    private _allowCustomData: boolean = false;
    /**
     * Lookup table mapping pages to associated bookmark nodes for quick updates.
     *
     * @private
     */
    _bookmarkHashTable: Map<PdfPage, PdfBookmarkBase[]>;
    /**
     * Target insertion index used during import/merge operations.
     *
     * @private
     */
    _targetIndex: number;
    /**
     * Indicates that the current import operation is duplicating an existing page.
     *
     * @private
     */
    _isDuplicatePage: boolean = false;
    /**
     * Cache of merge helpers keyed by source document unique id.
     *
     * @private
     */
    _mergeHelperCache: Map<string, _PdfMergeHelper>;
    /**
     * Indicates that the current document is used during a split operation.
     *
     * @private
     */
    _uniqueID: string;
    /**
     * Indicates that the current document is used during a split operation.
     *
     * @private
     */
    _isSplitDocument: boolean = false;
    private _layers: PdfLayerCollection;
    _layerRadioGroupsInstance: PdfLayerRadioGroupCollection;
    /**
     * Optional content configuration dictionary references.
     *
     * @private
     */
    _optionalContentDictionaries: _PdfReference[] = [];
    /**
     * Optional content order array of OCG/OCMD references.
     *
     * @private
     */
    _order: (_PdfReference | _PdfReference[])[] = [];
    /**
     * Optional content groups to be set ON.
     *
     * @private
     */
    _on: _PdfReference[] = [];
    /**
     * Optional content groups to be set OFF.
     *
     * @private
     */
    _off: _PdfReference[] = [];
    /**
     * Optional content group/intent relationships.
     *
     * @private
     */
    _as: _PdfReference[] = [];
    /**
     * Optional content groups to be printed.
     *
     * @private
     */
    _printLayer: _PdfReference[] = [];
    /**
     * Indicates whether the document was loaded from an existing byte source.
     *
     * @private
     */
    _isLoaded: boolean = true;
    /**
     * Cache of created font primitives keyed by computed hash or descriptor.
     *
     * @private
     */
    _fontCollection: Map<string, _PdfFontPrimitive>;
    /**
     * Parsed positions of "startxref" markers encountered during reading.
     *
     * @private
     */
    _startXRefParsedCache: number[];
    private _revisions: number[];
    _isFormImport: boolean = false;
    private _xmpMetadata: PdfXmpMetadata;
    /**
     * Stores the template configuration for document or section-level headers and footers.
     *
     * @private
     */
    private _template: PdfDocumentTemplate;
    /**
     * Collection of sections within the document.
     *
     * @private
     */
    _sections: PdfSection[] = [];
    /**
     * Maintains background layer mappings for each page.
     *
     * @private
     */
    private _backgroundLayers: Map<PdfPage, PdfLayer> = new Map();
    /**
     * Indicates whether template rendering has started for the document.
     *
     * @private
     */
    _templateRenderingStarted: boolean = false;
    /**
     * Contains the original PDF document bytes.
     *
     * @private
     */
    _rawBytes: Uint8Array;
    /**
     * Indicates whether form fields should be parsed from page widget annotations
     * instead of relying solely on the AcroForm dictionary.
     *
     * @private
     */
    _allowDeepParsingFromPages: boolean = false;
    private _actions: PdfDocumentActions;
    /*
     * An event triggered during the splitting process, providing access to split PDF data and split index.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * document.splitEvent = documentSplitEvent;
     * // Split PDF document by fixed number of pages
     * document.splitByFixedNumber(1);
     * // Event to invoke while splitting PDF document data
     * function documentSplitEvent(sender: PdfDocument, args: PdfDocumentSplitEventArgs): void {
     *   Save.save('output_' + args.splitIndex + '.pdf', new Blob([args.pdfData], { type: 'application/pdf' }));
     * }
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns Nothing.
     */
    public splitEvent: Function;
    /**
     * Creates a new PDF document
     *
     * ```typescript
     * // Create a new PDF document
     * let document: PdfDocument = new PdfDocument();
     * // Add a new page
     * let page: PdfPage = document.addPage();
     * // Gets the graphics of the PDF page
     * let graphics: PdfGraphics = page.graphics;
     * // Create a new pen.
     * let pen: PdfPen = new PdfPen({r: 0, g: 0, b: 0}, 1);
     * // Draw line on the page graphics.
     * graphics.drawLine(pen, {x: 10, y: 10}, {x: 100, y: 100});
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    public constructor()
    /**
     * Initializes a new instance of the `PdfDocument` class.
     *
     * @param {string} data PDF data as Base64 string.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Access first page
     * let page: PdfPage = document.getPage(0);
     * // Flatten annotations and form fields
     * document.flatten = true;
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    public constructor(data: string)
    /**
     * Initializes a new instance of the `PdfDocument` class with password.
     *
     * @param {string} data PDF data as Base64 string.
     * @param {string} password Password to decrypt PDF.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access first page
     * let page: PdfPage = document.getPage(0);
     * // Flatten annotations and form fields
     * document.flatten = true;
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    public constructor(data: string, password: string)
    /**
     * Initializes a new instance of the `PdfDocument` class.
     *
     * @param {Uint8Array} data PDF data as byte array.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Access first page
     * let page: PdfPage = document.getPage(0);
     * // Flatten annotations and form fields
     * document.flatten = true;
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    public constructor(data: Uint8Array)
    /**
     * Initializes a new instance of the `PdfDocument` class with password.
     *
     * @param {Uint8Array} data PDF data as byte array.
     * @param {string} password Password to decrypt PDF.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access first page
     * let page: PdfPage = document.getPage(0);
     * // Flatten annotations and form fields
     * document.flatten = true;
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    public constructor(data: Uint8Array, password: string)
    public constructor(data?: string | Uint8Array, password?: string) {
        initializeTelemetry('PDFLibrary');
        this._fontCollection = new Map();
        if (data) {
            this._rawBytes = data instanceof Uint8Array ? data : _decode(data) as Uint8Array;
            this._stream = new _PdfStream(this._rawBytes);
            this._fileStructure = new PdfFileStructure();
            this._crossReference = new _PdfCrossReference(this, password);
            this._pages = new Map<number, PdfPage>();
            this._checkHeader();
            this._crossReference._setStartXRef(this._startXRef);
            try {
                this._parse(false);
            }
            catch (e) {
                if (e.name === 'XRefParseException') {
                    this._parse(true);
                } else {
                    throw e;
                }
            }
            this._crossReference._version = this._version;
            this._fileStructure._linearizationProbe = (): boolean => this._hasValidLinearization();
        } else {
            this._isLoaded = false;
            this._stream = new _PdfStream([]);
            this._version = '1.4';
            this._fileStructure = new PdfFileStructure();
            this._fileStructure.isIncrementalUpdate = false;
            this._crossReference = new _PdfCrossReference(this);
            this._crossReference._version = this._version;
            this._crossReference._nextReferenceNumber = 1;
            const catalogDictionary: _PdfDictionary = new _PdfDictionary(this._crossReference);
            catalogDictionary.update('Type', _PdfName.get('Catalog'));
            const catalogReference: _PdfReference = this._crossReference._getNextReference();
            catalogDictionary.objId = catalogReference.objectNumber + ' ' + catalogReference.generationNumber;
            this._crossReference._cacheMap.set(catalogReference, catalogDictionary);
            const trailerDictionary: _PdfDictionary = new _PdfDictionary();
            trailerDictionary.update('Root', catalogReference);
            this._crossReference._trailer = trailerDictionary;
            this._crossReference._root = catalogDictionary;
            const topPagesDictionary: _PdfDictionary = new _PdfDictionary(this._crossReference);
            topPagesDictionary.update('Type', _PdfName.get('Pages'));
            topPagesDictionary.update('Kids', []);
            topPagesDictionary.update('Count', 0);
            const topPagesReference: _PdfReference = this._crossReference._getNextReference();
            this._crossReference._cacheMap.set(topPagesReference, topPagesDictionary);
            catalogDictionary.update('Pages', topPagesReference);
            this._catalog = new _PdfCatalog(this._crossReference);
            this._pages = new Map<number, PdfPage>();
        }
    }
    /**
     * Gets whether custom data import is allowed.
     *
     * @private
     * @returns {boolean} `true` if importing custom data is allowed; otherwise, `false`.
     */
    get _allowImportCustomData(): boolean {
        return this._allowCustomData;
    }
    /**
     * Sets whether custom data import is allowed.
     *
     * @private
     * @param {boolean} value `true` to allow custom data import; otherwise, `false`.
     */
    set _allowImportCustomData(value: boolean) {
        this._allowCustomData = value;
    }
    /**
     * Gets the parsed linearization information if available.
     *
     * @private
     * @returns {_Linearization} The linearization helper if the document is linearized; otherwise, `undefined`.
     */
    get _linearization(): _Linearization {
        if (!this._linear) {
            let value: _Linearization;
            try {
                value = new _Linearization(this._stream);
            } catch (err) { } // eslint-disable-line
            this._linear = value;
        }
        return this._linear;
    }
    /**
     * Validates the linearization of a loaded document, The dictionary values must be
     * consistent with the file length, the hint stream, the first page, the page count and the xref sections.
     *
     * @private
     * @returns {boolean} `true` if the loaded file is strictly linearized; otherwise, `false`.
     */
    _hasValidLinearization(): boolean {
        try {
            const lin: _Linearization = this._linearization;
            const bytes: Uint8Array = this._rawBytes;
            if (!lin || !lin.isValid || !bytes || lin.length !== bytes.length) {
                return false;
            }
            const hintOffset: number = lin.hints[0];
            const hintLength: number = lin.hints[1];
            const text: string = String.fromCharCode.apply(null, Array.prototype.slice.call(bytes, hintOffset, hintOffset + 24));
            const startXRef: number = this._startXRef;
            if (hintOffset + hintLength > lin.length || !/^\d+\s+\d+\s+obj/.test(text) ||
                lin.endFirst >= lin.length || lin.endFirst <= hintOffset || lin.mainXRefEntriesOffset >= lin.length ||
                lin.mainXRefEntriesOffset <= lin.endFirst || startXRef <= 0 || startXRef >= lin.endFirst) {
                return false;
            }
            const first: { dictionary: _PdfDictionary, reference: _PdfReference } = this._getLinearizationPage(lin.pageFirst);
            return !!first && lin.pageCount === this._catalog.pageCount;
        } catch (e) {
            return false;
        }
    }
    /**
     * Locates and returns the byte offset of the startxref section.
     *
     * @private
     * @returns {number} The position of the last `startxref` marker; otherwise, 0 if not found.
     */
    get _startXRef(): number {
        const stream: _PdfStream = this._stream;
        let startXRef: number = 0;
        if (this._linearization && this._linearization.isValid) {
            stream.reset();
            if (this._find(stream, this._endObjSignature)) {
                startXRef = stream.position + 6 - stream.start;
            }
        } else {
            const step: number = 1024;
            const startXRefLength: number = this._startXrefSignature.length;
            let found: boolean = false;
            let position: number = stream.end;
            while (!found && position > 0) {
                position -= step - startXRefLength;
                if (position < 0) {
                    position = 0;
                }
                stream.position = position;
                found = this._find(stream, this._startXrefSignature, step, true);
            }
            if (found) {
                stream.skip(9);
                let ch: number;
                do {
                    ch = stream.getByte();
                } while (_isWhiteSpace(ch));
                let str: string = '';
                while (ch >= 0x20 && ch <= 0x39) {
                    str += String.fromCharCode(ch);
                    ch = stream.getByte();
                }
                startXRef = parseInt(str, 10);
                if (isNaN(startXRef)) {
                    startXRef = 0;
                }
            }
        }
        return startXRef;
    }
    /**
     * Gets a lazy-initialized attachment collection for this document.
     *
     * @private
     * @returns {PdfAttachmentCollection} The collection.
     */
    get _attachmentCollection(): PdfAttachmentCollection {
        if (!this._attachments) {
            this._attachments = new PdfAttachmentCollection(this._crossReference);
        }
        return this._attachments;
    }
    /**
     * Gets a value indicating whether the document is encrypted. (Read Only).
     *
     * @returns {boolean} A boolean value indicates whether the document is encrypted.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Gets a value indicating whether the document is encrypted.
     * let isEncrypted: boolean = document.isEncrypted;
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get isEncrypted(): boolean {
        return this._isEncrypted;
    }
    /**
     * Gets a value indicating whether the document is decrypted using the user password. (Read only).
     *
     * @returns {boolean} A boolean value indicates whether the document is decrypted using the user password.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Gets a value indicating whether the document is decrypted using the user password
     * let isUserPassword: boolean = document.isUserPassword;
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get isUserPassword(): boolean {
        return this._isUserPassword;
    }
    /**
     * Gets the page count (Read only).
     *
     * @returns {number} Number of pages
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Gets the page count
     * let count: number = document.pageCount;
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get pageCount(): number {
        if (typeof this._pageCount === 'undefined') {
            this._pageCount = 0;
            if (this._linearization && this._linearization.isValid) {
                this._pageCount = this._linearization.pageCount;
            } else {
                this._pageCount = this._catalog.pageCount;
            }
        }
        return this._pageCount;
    }
    /**
     * Gets the PDF form fields included in the document (Read only).
     *
     * @returns {PdfForm} Form object
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access loaded form
     * let form: PdfForm = document.form;
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get form(): PdfForm {
        if (typeof this._form === 'undefined') {
            this._form = new PdfForm(this._catalog.acroForm, this._crossReference);
        }
        return this._form;
    }
    /**
     * Gets the boolean flag to flatten the annotations and form fields.
     *
     * @returns {boolean} Flag to flatten
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Gets the flatten value applied
     * let flatten: boolean = document.flatten;
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get flatten(): boolean {
        return this._flatten;
    }
    /**
     * Sets the boolean flag to flatten the annotations and form fields.
     *
     * @param {boolean} value to flatten
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Flatten PDF annotations and form fields
     * document.flatten = true;
     * // Destroy the document
     * document.destroy();
     * ```
     */
    set flatten(value: boolean) {
        this._flatten = value;
    }
    /**
     * Gets the collection of attachments embedded in the PDF document.
     *
     * @returns {PdfAttachmentCollection} The attachment collection of the document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Get the attachments embedded in the document
     * let attachments: PdfAttachmentCollection = document.attachments;
     * // Get the attachment count
     * let count: number = attachments.count;
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get attachments(): PdfAttachmentCollection {
        return this._attachmentCollection;
    }
    /**
     * Decompresses PDF stream bytes if they are compressed with a filter.
     *
     * @private
     * @param {_PdfStream} stream The PDF stream to decompress.
     * @returns {Uint8Array} The decompressed bytes, or original bytes if not compressed.
     */
    _getDecompressedStreamBytes(stream: any): Uint8Array { // eslint-disable-line
        if (stream instanceof _PdfFlateStream || stream instanceof _PdfDecryptStream) {
            const len: number = (stream as any).bytes ? (stream as any).bytes.length : ((stream as any).bufferLength || 0); // eslint-disable-line
            return stream.getBytes(len);
        }
        return stream.bytes;
    }
    /**
     * Gets the XMP metadata of the PDF document.
     *
     * @private
     * @returns {PdfXmpMetadata} The XMP metadata object present.
     */
    _getMetadataValue(): PdfXmpMetadata {
        if (this._xmpMetadata) {
            return this._xmpMetadata;
        }
        if (this._catalog && this._catalog._catalogDictionary.has('Metadata')) {
            const metadataRef: any = this._catalog._catalogDictionary.getRaw('Metadata'); // eslint-disable-line
            let metadataStream: any; // eslint-disable-line
            if (metadataRef instanceof _PdfReference) {
                const obj: any = this._crossReference._fetch(metadataRef); // eslint-disable-line
                if (obj instanceof _PdfStream || obj instanceof _PdfFlateStream || obj instanceof _PdfDecryptStream) {
                    metadataStream = obj;
                }
            } else if (metadataRef instanceof _PdfStream ||
                metadataRef instanceof _PdfFlateStream ||
                metadataRef instanceof _PdfDecryptStream) {
                metadataStream = metadataRef;
            }
            if (metadataStream) {
                const reader: _XmlReader = new _XmlReader();
                reader._load(this._getDecompressedStreamBytes(metadataStream));
                this._xmpMetadata = reader._parseXmp();
                return this._xmpMetadata;
            }
        }
        this._xmpMetadata = new PdfXmpMetadata();
        return this._xmpMetadata;
    }
    /**
     * Gets the permission flag of the PDF document (Read only).
     *
     * @returns {PdfPermissionFlag} permission flag. Default value is PdfPermissionFlag.default.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Gets the permission flag
     * let permission: PdfPermissionFlag = document.permissions;
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get permissions(): PdfPermissionFlag {
        if (this._crossReference) {
            const flag: number = this._crossReference._permissionFlags;
            if (typeof flag !== 'undefined') {
                this._permissions = (flag & ~ -3904) as PdfPermissionFlag;
            }
        }
        return this._permissions;
    }
    /**
     * Gets the bookmarks (Read only).
     *
     * @returns {PdfBookmarkBase} Bookmarks.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Get bookmarks
     * let bookmarks: PdfBookmarkBase = document.bookmarks;
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get bookmarks(): PdfBookmarkBase {
        const catalog: _PdfCatalog = this._catalog;
        if (catalog) {
            if (catalog._catalogDictionary.has('Outlines')) {
                const reference: _PdfReference = catalog._catalogDictionary._get('Outlines');
                const outlines: _PdfDictionary = catalog._catalogDictionary.get('Outlines');
                if (outlines) {
                    this._bookmarkBase = new PdfBookmarkBase(outlines, this._crossReference);
                    this._bookmarkBase._reference = reference;
                    if (outlines.has('First')) {
                        this._bookmarkBase._reproduceTree();
                    }
                }
            } else {
                const outlines: _PdfDictionary = new _PdfDictionary(this._crossReference);
                const reference: _PdfReference = this._crossReference._getNextReference();
                this._crossReference._cacheMap.set(reference, outlines);
                catalog._catalogDictionary.update('Outlines', reference);
                this._crossReference._allowCatalog = true;
                this._bookmarkBase = new PdfBookmarkBase(outlines, this._crossReference);
                this._bookmarkBase._reference = reference;
            }
        }
        return this._bookmarkBase;
    }
    /**
     * Gets the internal structure of the PDF document.
     *
     * @returns {PdfFileStructure} The internal structure of the PDF document.
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access the internal file structure of the PDF document
     * let fileStructure: PdfFileStructure = document.fileStructure;
     * // Get the cross reference type
     * let type: PdfCrossReferenceType = fileStructure.crossReferenceType;
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get fileStructure(): PdfFileStructure {
        return this._fileStructure;
    }
    /**
     * Gets the collection of `PdfLayer` from the document.
     *
     * @returns {PdfLayerCollection} Layer collection.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Access the collection of layers in the document
     * let layers: PdfLayerCollection = document.layers;
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get layers(): PdfLayerCollection {
        if (!this._layers) {
            this._layers = new PdfLayerCollection(this);
        }
        return this._layers;
    }
    /**
     * Gets the collection of radio button layer groups (`/OCProperties/D/RBGroups`).
     *
     * @returns {PdfLayerRadioGroupCollection} The radio group collection.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Create a radio group from two layers
     * let radioGroup: PdfLayerRadioGroup = new PdfLayerRadioGroup();
     * radioGroup.add(document.layers.add('Layer1'));
     * radioGroup.add(document.layers.add('Layer2'));
     * // Register the radio group with the document
     * document.layerRadioGroups.add(radioGroup);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    get layerRadioGroups(): PdfLayerRadioGroupCollection {
        if (!this._layerRadioGroupsInstance) {
            this._layerRadioGroupsInstance = new PdfLayerRadioGroupCollection(this);
            this._loadRadioGroups();
        }
        return this._layerRadioGroupsInstance;
    }
    /**
     * Parses `/RBGroups` into radio group objects.
     *
     * @private
     * @returns {void} nothing.
     */
    _loadRadioGroups(): void {
        const defaultView: _PdfDictionary = this._getDefaultView();
        const collection: PdfLayerRadioGroupCollection = this._layerRadioGroupsInstance;
        if (!defaultView || !defaultView.has('RBGroups')) {
            return;
        }
        const rbGroups: any = defaultView.get('RBGroups'); // eslint-disable-line
        if (!Array.isArray(rbGroups)) {
            return;
        }
        const map: Map<_PdfReference, PdfLayer> = this.layers._layerDictionary;
        const claimed: PdfLayer[] = [];
        for (let i: number = 0; i < rbGroups.length; i++) {
            let inner: any = rbGroups[<number>i]; // eslint-disable-line
            if (inner instanceof _PdfReference) {
                inner = this._crossReference._fetch(inner);
            }
            if (!Array.isArray(inner)) {
                continue;
            }
            const group: PdfLayerRadioGroup = new PdfLayerRadioGroup();
            for (let j: number = 0; j < inner.length; j++) {
                const layer: PdfLayer = inner[<number>j] instanceof _PdfReference ? map.get(inner[<number>j]) : undefined;
                if (layer && group._layers.indexOf(layer) === -1 && claimed.indexOf(layer) === -1) {
                    group._layers.push(layer);
                    claimed.push(layer);
                    if (!layer._radioGroups) {
                        layer._radioGroups = [];
                    }
                    layer._radioGroups.push(group);
                }
            }
            if (group._layers.length > 0) {
                group._document = this;
                collection._groups.push(group);
            }
        }
    }
    /**
     * Gets the default optional content configuration dictionary.
     *
     * @private
     * @returns {_PdfDictionary} Default view or undefined.
     */
    _getDefaultView(): _PdfDictionary {
        const catalog: _PdfDictionary = this._catalog._catalogDictionary;
        if (catalog.has('OCProperties')) {
            const ocProperties: _PdfDictionary = catalog.get('OCProperties') as _PdfDictionary;
            if (ocProperties instanceof _PdfDictionary) {
                const defaultView: _PdfDictionary = ocProperties.get('D') as _PdfDictionary;
                if (defaultView instanceof _PdfDictionary) {
                    return defaultView;
                }
            }
        }
        return undefined;
    }
    /**
     * Writes the radio groups to `/D/RBGroups`.
     *
     * @private
     * @returns {void} nothing.
     */
    _syncRBGroupsDictionary(): void {
        const defaultView: _PdfDictionary = this._getDefaultView();
        if (!defaultView || !this._layerRadioGroupsInstance) {
            return;
        }
        const output: _PdfReference[][] = [];
        this._layerRadioGroupsInstance._groups.forEach((group: PdfLayerRadioGroup) => {
            const refs: _PdfReference[] = [];
            group._layers.forEach((layer: PdfLayer) => {
                if (layer._referenceHolder && refs.indexOf(layer._referenceHolder) === -1) {
                    refs.push(layer._referenceHolder);
                }
            });
            if (refs.length > 0) {
                output.push(refs);
            }
        });
        if (output.length > 0) {
            defaultView.update('RBGroups', output);
        } else if (defaultView.has('RBGroups')) {
            delete defaultView._map['RBGroups'];
        }
        defaultView._updated = true;
        this._catalog._catalogDictionary._updated = true;
        this._crossReference._allowCatalog = true;
    }
    /**
     * Gets the template configuration for document-level headers and footers.
     *
     * ```typescript
     * // Create new document
     * let document: PdfDocument = new PdfDocument();
     * // Initialize the standard font
     * const font: PdfStandardFont = new PdfStandardFont(PdfFontFamily.helvetica, 12);
     * / Initialize brush
     * const brush: PdfBrush = new PdfBrush({ r: 0, g: 0, b: 0 });
     * // Create header template
     * let headerTemplate: PdfPageTemplateElement = new PdfPageTemplateElement({width: 500, height: 50});
     * // Draw content on header
     * headerTemplate.graphics.drawString('Document Header', font, {x: 10, y: 10, width: 400, height: 30}, brush);
     * // Assign template to document
     * document.template.top = {template: headerTemplate };
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {PdfDocumentTemplate} The document template.
     */
    get template(): PdfDocumentTemplate {
        if (this._isLoaded) {
            return this._template;
        }
        if (!this._template) {
            this._template = {};
        }
        return this._template;
    }
    /**
     * Gets the actions associated with the document events.
     *
     * ```typescript
     * // Create a new PDF document
     * let document: PdfDocument = new PdfDocument();
     * document.addPage();
     * document.addPage();
     * // Get the document actions
     * let actions: PdfDocumentActions = document.actions;
     * // Create and assign an action to the document open event
     * let action: PdfNamedAction = new PdfNamedAction(PdfActionDestination.LastPage);
     * actions.afterOpen = action;
     * // Save and destroy the document
     * document.save('output.pdf');
     * document.destroy();
     * ```
     *
     * @returns {PdfDocumentActions} The actions associated with the document events.
     */
    public get actions(): PdfDocumentActions {
        if (!this._actions) {
            this._actions = new PdfDocumentActions(this._catalog);
        }
        return this._actions;
    }
    /**
     * Gets an array of revision numbers for the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Retrieve all revision indexes of the PDF document
     * let revisions: number[] = document.getRevisions();
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {number[]} - The list of revisions in the document.
     */
    public getRevisions(): number[] {
        if (!this._isLoaded) {
            return undefined;
        }
        if (this._revisions) {
            return this._revisions;
        }
        const startCrossReferences: number[] = this._startXRefParsedCache
            ? this._startXRefParsedCache.sort((a: number, b: number) => a - b)
            : [];
        if (startCrossReferences.length === 0) {
            return (this._revisions = []);
        }
        const eofSig: Uint8Array = new Uint8Array([0x25, 0x25, 0x45, 0x4F, 0x46]);
        const stream: _PdfStream = this._stream;
        const endOfFileSign: number[] = [];
        startCrossReferences.forEach((entry: number) => {
            stream.position = entry;
            const remaining: number = stream.end - stream.position;
            if (remaining < eofSig.length || !this._find(stream, eofSig, remaining, false)) {
                return;
            }
            let j: number = stream.position + eofSig.length;
            stream.position = j;
            if (stream.position < stream.end) {
                const nextCharacter: number = stream.getByte();
                if (nextCharacter === 0x0d) {
                    j++;
                    if (stream.position < stream.end && stream.getByte() === 0x0a) {
                        j++;
                    }
                } else if (nextCharacter === 0x0a) {
                    j++;
                }
            }
            endOfFileSign.push(j);
        });
        return (this._revisions = endOfFileSign);
    }
    /**
     * Embed a standard font into the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Embed a font into the PDF document.
     * const embedFont = document.embedFont(PdfFontFamily.helvetica, 12, PdfFontStyle.regular);
     * // Draw string using embed font.
     * page.graphics.drawString('value', embedFont, {x: 10, y: 10, width: 100, height: 100}, new PdfBrush({r: 255, g: 0, b: 0}));
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {PdfFontFamily} fontFamily The font family.
     * @param {number} size The font size.
     * @param {PdfFontStyle } style The font style.
     * @returns {PdfStandardFont} The embedded font object.
     */
    public embedFont(fontFamily: PdfFontFamily, size: number, style: PdfFontStyle): PdfStandardFont;
    /**
     * Embed a Cjk font into the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Embed a font into the PDF document with CJK embedding enabled.
     * const embedFont = document.embedFont(PdfCjkFontFamily.hanyangSystemsGothicMedium, 14, PdfFontStyle.bold, true);
     * // Draw string using embed font.
     * page.graphics.drawString('value', embedFont, {x: 10, y: 10, width: 100, height: 100});
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {PdfCjkFontFamily} fontFamily The Cjk font family.
     * @param {number} size The font size.
     * @param {PdfFontStyle} style The font style.
     * @param {boolean} isCjk Set to true by default to embed the font as a CJK font.
     * @returns {PdfCjkStandardFont} The embedded font object.
     */
    public embedFont(fontFamily: PdfCjkFontFamily, size: number, style: PdfFontStyle, isCjk: true): PdfCjkStandardFont;
    /**
     * Embed a true type font into the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Embed a font into the PDF document.
     * let embedFont = document.embedFont(fontData, 14, { shouldUnderline: true });
     * // Draw string using embed font.
     * page.graphics.drawString('value', embedFont, {x: 10, y: 10, width: 100, height: 100});
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {Uint8Array} fontData The font data as byte array.
     * @param {number} size The font size.
     * @param {object} options Optional object containing font style options.
     * @param {boolean} options.shouldUnderline Indicates whether the font should be rendered with an underline style.
     * @param {boolean} options.shouldStrikeout Indicates whether the font should be rendered with a strikeout style.
     * @return {PdfTrueTypeFont} The embedded font object.
     */
    public embedFont(fontData: Uint8Array, size: number, options?: {shouldUnderline?: boolean, shouldStrikeout?: boolean}): PdfTrueTypeFont;
    /**
     * Embed a true type font into the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Embed a font into the PDF document.
     * let embedFont = document.embedFont(fontData, 14, { shouldStrikeout: true });
     * // Draw string using embed font.
     * page.graphics.drawString('value', embedFont, {x: 10, y: 10, width: 100, height: 100});
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {string } fontData The font data as base64 string.
     * @param {number} size The font size.
     * @param {object} options Optional object containing font style options.
     * @param {boolean} options.shouldUnderline Indicates whether the font should be rendered with an underline style.
     * @param {boolean} options.shouldStrikeout Indicates whether the font should be rendered with a strikeout style.
     * @return {PdfTrueTypeFont} The embedded font object.
     */
    public embedFont(fontData: string, size: number, options?: {shouldUnderline?: boolean, shouldStrikeout?: boolean}): PdfTrueTypeFont;
    /**
     * Embed a true type font into the PDF document using a pre-parsed TrueType reader.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Create a TrueType reader from font bytes
     * const reader: _TrueTypeReader = new _TrueTypeReader(fontData);
     * // Embed a font into the PDF document using the reader.
     * let embedFont = document.embedFont(reader, 14, { shouldUnderline: true });
     * // Draw string using embed font.
     * page.graphics.drawString('value', embedFont, {x: 10, y: 10, width: 100, height: 100});
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @private
     * @param {_TrueTypeReader} reader The pre-parsed TrueType font reader.
     * @param {number} size The font size.
     * @param {object} options Optional object containing font style options.
     * @param {boolean} options.shouldUnderline Indicates whether the font should be rendered with an underline style.
     * @param {boolean} options.shouldStrikeout Indicates whether the font should be rendered with a strikeout style.
     * @return {PdfTrueTypeFont} The embedded font object.
     */
    embedFont(reader: _TrueTypeReader, size: number, options?: {shouldUnderline?: boolean, shouldStrikeout?: boolean}): PdfTrueTypeFont;
    public embedFont(arg1: PdfFontFamily | PdfCjkFontFamily | Uint8Array | string | _TrueTypeReader,
                     arg2: PdfFontStyle | number,
                     arg3: number | boolean | { shouldUnderline?: boolean; shouldStrikeout?: boolean },
                     arg4?: number | boolean): PdfFont {
        let key: string;
        let primitive: _PdfFontPrimitive;
        if (typeof arg1 === 'string' || arg1 instanceof Uint8Array || arg1 instanceof _TrueTypeReader) {
            const isReader: boolean = arg1 instanceof _TrueTypeReader;
            const fontData: Uint8Array = typeof arg1 === 'string'
                ? _decode(arg1) as Uint8Array
                : (isReader ? (arg1 as _TrueTypeReader)._fontData : arg1 as Uint8Array);
            const ttfSource: Uint8Array | _TrueTypeReader = isReader ? arg1 as _TrueTypeReader : fontData;
            key = this._computeFontHash(fontData);
            const size: number = arg2 as number;
            const options: { shouldUnderline?: boolean; shouldStrikeout?: boolean } = arg3 as { shouldUnderline?: boolean;
                shouldStrikeout?: boolean };
            primitive = this._getOrCreateFontPrimitive(key, { type: 'ttf', data: ttfSource });
            this._fontCollection.set(key, primitive);
            let style: PdfFontStyle = PdfFontStyle.regular;
            if (options && options.shouldUnderline) {
                style = PdfFontStyle.underline;
            }
            if (options && options.shouldStrikeout) {
                style = PdfFontStyle.strikeout;
            }
            const trueTypeFont: PdfTrueTypeFont = isReader
                ? new PdfTrueTypeFont(arg1 as _TrueTypeReader, size, style, primitive)
                : new PdfTrueTypeFont(fontData, size, style, primitive);
            trueTypeFont._document = this;
            return trueTypeFont;
        }
        const fontFamily: any = arg1; // eslint-disable-line
        const style: PdfFontStyle = arg3 as PdfFontStyle;
        const size: number = arg2 as number;
        let isCjk: boolean = false;
        if (typeof arg4 === 'boolean') {
            isCjk = arg4;
        }
        if (isCjk) {
            const cjkFamily: PdfCjkFontFamily = fontFamily as PdfCjkFontFamily;
            key = `cjk_${cjkFamily}_${style}`;
            primitive = this._getOrCreateFontPrimitive(key, { type: 'cjk', family: cjkFamily, style });
        } else {
            const standardFamily: PdfFontFamily = fontFamily as PdfFontFamily;
            key = `standard_${standardFamily}_${style}`;
            primitive = this._getOrCreateFontPrimitive(key, { type: 'standard', family: standardFamily, style });
        }
        return this._createFontFromPrimitive(primitive, size, style);
    }
    /**
     * Creates or retrieves a font primitive for the specified key and font data.
     *
     * @private
     * @param {string} key Unique key used to cache the font primitive.
     * @param {_FontData} fontData Font descriptor and/or data used to build a font primitive.
     * @returns {_PdfFontPrimitive} The created or cached font primitive.
     */
    _getOrCreateFontPrimitive(key: string, fontData: _FontData): _PdfFontPrimitive {
        if (typeof key === 'string' && this._fontCollection.has(key)) {
            return this._fontCollection.get(key);
        }
        let dictionary: _PdfDictionary = new _PdfDictionary();
        let primitive: _PdfFontPrimitive;
        switch (fontData.type) {
        case 'standard': {
            const metrics: _PdfFontMetrics = _PdfStandardFontMetricsFactory._getMetrics(fontData.family,
                                                                                        fontData.style);
            dictionary._updated = true;
            dictionary.set('Type', _PdfName.get('Font'));
            dictionary.set('Subtype', _PdfName.get('Type1'));
            dictionary.set('BaseFont', new _PdfName(metrics._postScriptName));
            if (fontData.family !== PdfFontFamily.symbol && fontData.family !== PdfFontFamily.zapfDingbats) {
                dictionary.set('Encoding', new _PdfName('WinAnsiEncoding'));
            }
            primitive = { dictionary, metrices: metrics };
            break;
        }
        case 'cjk': {
            const metrics: _PdfFontMetrics = _PdfCjkStandardFontMetricsFactory._getMetrics(fontData.family,
                                                                                           fontData.style);
            dictionary._updated = true;
            dictionary.set('Type', _PdfName.get('Font'));
            dictionary.set('Subtype', _PdfName.get('Type0'));
            dictionary.set('BaseFont', new _PdfName(metrics._postScriptName));
            dictionary.set('Encoding', _getCjkEncoding(fontData.family));
            dictionary.set('DescendantFonts', _getCjkDescendantFont(fontData.family, fontData.style, metrics));
            primitive = { dictionary, metrices: metrics };
            break;
        }
        case 'ttf': {
            const fontInternal: _UnicodeTrueTypeFont = new _UnicodeTrueTypeFont(fontData.data);
            fontInternal._createInternals();
            dictionary = fontInternal._getInternals();
            fontInternal._metrics._isUnicodeFont = true;
            primitive = {dictionary, metrices: fontInternal._metrics, fontInternal};
            break;
        }
        default:
            throw new Error('Unsupported font type.');
        }
        this._fontCollection.set(key, primitive);
        return primitive;
    }
    /**
     * Creates a concrete `PdfFont` from a font primitive and style/size.
     *
     * @private
     * @param {_PdfFontPrimitive} primitive The source font primitive.
     * @param {number} size The font size.
     * @param {PdfFontStyle} style The font style.
     * @returns {PdfFont} The created font wrapper object.
     */
    _createFontFromPrimitive(primitive: _PdfFontPrimitive, size: number, style: PdfFontStyle): PdfFont {
        const subtype: string = primitive.dictionary.get('Subtype').name;
        const baseFontName: string = primitive.dictionary.get('BaseFont').name;
        let font: PdfFont;
        switch (subtype) {
        case 'Type1':
            font = new PdfStandardFont(_resolveStandardFontFamily(baseFontName), size, style, primitive);
            break;
        case 'Type0':
            font = new PdfCjkStandardFont(_resolveCjkFontFamily(baseFontName), size, style, primitive);
            break;
        default:
            throw new Error(`Unsupported font subtype: ${subtype}`);
        }
        font.style = style;
        font._document = this;
        return font;
    }
    /**
     * Computes a stable hash for font data (MD5 hex).
     *
     * @private
     * @param {Uint8Array} fontData Raw font bytes.
     * @returns {string} Hex-encoded MD5 hash of the font bytes.
     */
    _computeFontHash(fontData: Uint8Array): string {
        const md5: _MD5 = new _MD5();
        const hashBytes: Uint8Array = md5.hash(fontData, 0, fontData.length);
        return _bytesToHex(hashBytes);
    }
    /**
     * Gets the `PdfPage` at the specified index.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access first page
     * let page: PdfPage = document.getPage(0);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {number} pageIndex Page index.
     * @returns {PdfPage} PDF page at the specified index.
     */
    public getPage(pageIndex: number): PdfPage {
        if (pageIndex < 0 || pageIndex >= this.pageCount) {
            throw new Error('Invalid page index');
        }
        const cachedPage: PdfPage = this._pages.get(pageIndex);
        if (cachedPage) {
            return cachedPage;
        }
        const { _catalog, _linearization } = this;
        let promise: {dictionary: _PdfDictionary, reference: _PdfReference};
        if (_linearization && _linearization.isValid && _linearization.pageFirst === pageIndex) {
            promise = this._getLinearizationPage(pageIndex);
        } else {
            promise = _catalog._getPageDictionary(pageIndex);
        }
        const page: PdfPage = new PdfPage(
            this._crossReference,
            pageIndex,
            promise.dictionary,
            promise.reference
        );
        this._pages.set(pageIndex, page);
        return page;
    }
    /**
     * Creates a new page with default page settings and adds it to the collection.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Add a new PDF page
     * let page: PdfPage = document.addPage();
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {PdfPage} PDF page at the specified index.
     */
    public addPage(): PdfPage
    /**
     * Creates a new page with default settings and inserts it into the collection at the specified page index.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Create and insert a new PDF page at 5th index
     * let page: PdfPage = document.addPage(5);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {number} index Page index.
     * @returns {PdfPage} PDF page at the specified index.
     */
    public addPage(index: number): PdfPage
    /**
     * Creates a new page with specified page settings and adds it to the collection.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Create a new PDF page settings instance
     * let pageSettings: PdfPageSettings = new PdfPageSettings();
     * // Sets the margins
     * pageSettings.margins = new PdfMargins(40);
     * // Sets the page size
     * pageSettings.size = {width: 595, height: 842};
     * // Sets the page orientation
     * pageSettings.orientation = PdfPageOrientation.landscape;
     * // Add a new PDF page with page settings
     * page = document.addPage(pageSettings);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {PdfPageSettings} pageSettings Page settings.
     * @returns {PdfPage} PDF page at the specified index.
     */
    public addPage(pageSettings: PdfPageSettings): PdfPage
    /**
     * Creates a new page with specified page settings and inserts it into the collection at the specified page index.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Create a new PDF page settings instance
     * let pageSettings: PdfPageSettings = new PdfPageSettings();
     * // Sets the margins
     * pageSettings.margins = new PdfMargins(40);
     * // Sets the page size
     * pageSettings.size = {width: 595, height: 842};
     * // Sets the page orientation
     * pageSettings.orientation = PdfPageOrientation.landscape;
     * // Create and insert a new PDF page at 5th index with specified page settings
     * page = document.addPage(5, pageSettings);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {number} index Page index.
     * @param {PdfPageSettings} pageSettings Page settings.
     * @returns {PdfPage} PDF page at the specified index.
     */
    public addPage(index: number, pageSettings: PdfPageSettings): PdfPage
    public addPage(arg1?: number | PdfPageSettings, arg2?: PdfPageSettings): PdfPage {
        let settings: PdfPageSettings;
        let pageIndex: number;
        if (typeof arg2 !== 'undefined') {
            settings = arg2;
            pageIndex = arg1 as number;
            this._checkPageNumber(pageIndex);
        } else if (typeof arg1 === 'undefined') {
            settings = new PdfPageSettings();
            pageIndex = this.pageCount;
        } else if (arg1 instanceof PdfPageSettings) {
            settings = arg1;
            pageIndex = this.pageCount;
        } else {
            settings = new PdfPageSettings();
            pageIndex = arg1;
            this._checkPageNumber(pageIndex);
        }
        const sectionDictionary: _PdfDictionary = new _PdfDictionary(this._crossReference);
        sectionDictionary.update('Type', _PdfName.get('Pages'));
        sectionDictionary.update('Count', 1);
        _updatePageSettings(sectionDictionary, settings);
        const sectionReference: _PdfReference = this._crossReference._getNextReference();
        this._crossReference._cacheMap.set(sectionReference, sectionDictionary);
        sectionDictionary.objId = sectionReference.toString();
        const pageDictionary: _PdfDictionary = new _PdfDictionary(this._crossReference);
        pageDictionary.update('Type', _PdfName.get('Page'));
        const pageReference: _PdfReference = this._crossReference._getNextReference();
        this._crossReference._cacheMap.set(pageReference, pageDictionary);
        pageDictionary.objId = pageReference.toString();
        pageDictionary.update('Parent', sectionReference);
        sectionDictionary.update('Kids', [pageReference]);
        if (this.pageCount === 0) {
            const parentReference: _PdfReference = this._catalog._catalogDictionary._get('Pages');
            if (parentReference && this._catalog._topPagesDictionary) {
                let isUpdated: boolean = false;
                if (this._catalog._topPagesDictionary.has('Kids')) {
                    const kids: _PdfReference[] = this._catalog._topPagesDictionary.get('Kids');
                    if (kids) {
                        kids.push(sectionReference);
                        this._catalog._topPagesDictionary.update('Kids', kids);
                        isUpdated = true;
                    }
                }
                if (!isUpdated) {
                    this._catalog._topPagesDictionary.update('Kids', [sectionReference]);
                }
                this._catalog._topPagesDictionary.update('Count', 1);
                sectionDictionary.update('Parent', parentReference);
            } else {
                this._catalog._catalogDictionary.update('Pages', sectionReference);
            }
            this._pages = new Map<number, PdfPage>();
            this._pageCount = 1;
        } else {
            const lastPage: PdfPage = this.getPage(pageIndex === this.pageCount ? (pageIndex - 1) : pageIndex);
            if (lastPage && lastPage._pageDictionary) {
                const parentReference: _PdfReference = lastPage._pageDictionary._get('Parent');
                const parentDictionary: _PdfDictionary = this._crossReference._fetch(parentReference);
                if (parentDictionary && parentDictionary.has('Kids')) {
                    let kids: _PdfReference[] = parentDictionary.get('Kids');
                    if (kids) {
                        if (pageIndex === this.pageCount) {
                            kids.push(sectionReference);
                        } else {
                            const newKids: _PdfReference[] = [];
                            kids.forEach((entry: _PdfReference) => {
                                if (entry === lastPage._ref) {
                                    newKids.push(sectionReference);
                                }
                                newKids.push(entry);
                            });
                            kids = newKids;
                            this._updatePageCache(pageIndex);
                        }
                        parentDictionary.update('Kids', kids);
                        sectionDictionary.update('Parent', parentReference);
                        _updatePageCount(parentDictionary, 1);
                        this._pageCount = this.pageCount + 1;
                    }
                }
            }
        }
        const result: PdfPage = new PdfPage(this._crossReference, pageIndex, pageDictionary, pageReference);
        result._pageSettings = settings;
        result._isNew = true;
        this._pages.set(pageIndex, result);
        return result;
    }
    /**
     * Creates a new section with default page settings.
     *
     * ```typescript
     * // Create a new PDF document
     * let document: PdfDocument = new PdfDocument();
     * // Add a new section to the document
     * let section: PdfSection = document.addSection();
     * // Add a new page to the section
     * let page: PdfPage = section.addPage();
     * // Gets the graphics of the PDF page
     * let graphics: PdfGraphics = page.graphics;
     * // Create a new pen.
     * let pen: PdfPen = new PdfPen({r: 0, g: 0, b: 0}, 1);
     * // Draw line on the page graphics.
     * graphics.drawLine(pen, {x: 10, y: 10}, {x: 100, y: 100});
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {PdfSection} section of document
     */
    public addSection(): PdfSection
    /**
     * Creates a new section with custom page settings.
     *
     * ```typescript
     * // Create an new PDF document
     * let document: PdfDocument = new PdfDocument();
     * // Create a new PDF page settings instance
     * let pageSettings: PdfPageSettings = new PdfPageSettings();
     * // Sets the margins
     * pageSettings.margins = new PdfMargins(40);
     * // Sets the page size
     * pageSettings.size = {width: 595, height: 842};
     * // Sets the page orientation
     * pageSettings.orientation = PdfPageOrientation.landscape;
     * // Add a new section to the document with page settings
     * let section: PdfSection = document.addSection(pageSettings);
     * // Add a new page to the section
     * let page: PdfPage = section.addPage();
     * // Gets the graphics of the PDF page
     * let graphics: PdfGraphics = page.graphics;
     * // Create a new pen.
     * let pen: PdfPen = new PdfPen({r: 0, g: 0, b: 0}, 1);
     * // Draw line on the page graphics.
     * graphics.drawLine(pen, {x: 10, y: 10}, {x: 100, y: 100});
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {PdfPageSettings} settings Settings of the section.
     * @returns {PdfSection} section of document
     */
    public addSection(settings: PdfPageSettings): PdfSection
    public addSection(settings ?: PdfPageSettings): PdfSection {
        let result: PdfSection;
        if (!this._isLoaded) {
            const pageSettings: PdfPageSettings = settings ? settings : new PdfPageSettings();
            result = new PdfSection(this, pageSettings);
            this._sections.push(result);
        }
        return result;
    }
    /**
     * Removes the specified page.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access the first page
     * let page: PdfPage = document.getPage(0);
     * // Removes the specified page
     * document.removePage(page);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {PdfPage} page The page to remove.
     */
    public removePage(page: PdfPage): void
    /**
     * Removes the page from the specified index.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Removes the first page
     * document.removePage(0);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {number} index The page index to remove.
     */
    public removePage(index: number): void
    public removePage(argument: PdfPage | number): void {
        const targetPage: PdfPage = (argument instanceof PdfPage) ? argument : this.getPage(argument);
        this._removePage(targetPage);
    }
    /**
     * Gets the document information of the PDF.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Gets the document information of the PDF
     * let documentProperties: PdfDocumentInformation = document.getDocumentInformation();
     * // Gets the title of the PDF document
     * let title = documentProperties.title;
     * // Gets the author of the PDF document
     * let author = documentProperties.author;
     * // Gets the subject of the PDF document
     * let subject = documentProperties.subject;
     * // Gets the keywords of the PDF document
     * let keywords = documentProperties.keywords;
     * // Gets the creator of the PDF document
     * let creator = documentProperties.creator;
     * // Gets the producer of the PDF document
     * let producer = documentProperties.producer;
     * // Gets the language of the PDF document
     * let language = documentProperties.language;
     * // Gets the creation date of the PDF document
     * let creationDate = documentProperties.creationDate;
     * // Gets the modification date of the PDF document
     * let modificationDate = documentProperties.modificationDate;
     * document.destroy();
     * ```
     *
     * @param {boolean} skipMetadata flag value to skip the metadata.
     * @returns {PdfDocumentInformation} Document information.
     */
    public getDocumentInformation(skipMetadata: boolean = true): PdfDocumentInformation {
        const infoDict: _PdfDictionary = this._getInfoDictionary(false);
        const catalogDictionary: _PdfDictionary = this._catalog._catalogDictionary;
        const result: PdfDocumentInformation = {};
        if (!infoDict) {
            if (!skipMetadata) {
                result.xmpMetadata = this._getMetadataValue();
            }
            result.customMetadata = new PdfCustomMetadata();
            return result;
        }
        result.title = this._readInfoString(infoDict, 'Title');
        result.author = this._readInfoString(infoDict, 'Author');
        result.subject = this._readInfoString(infoDict, 'Subject');
        result.keywords = this._readInfoString(infoDict, 'Keywords');
        result.creator = this._readInfoString(infoDict, 'Creator');
        result.producer = this._readInfoString(infoDict, 'Producer');
        result.language = this._readInfoString(catalogDictionary, 'Lang');
        const creation: string = this._readInfoString(infoDict, 'CreationDate');
        if (typeof creation === 'string') {
            result.creationDate = _convertStringToDate(creation);
        }
        const mod: string = this._readInfoString(infoDict, 'ModDate');
        if (typeof mod === 'string') {
            result.modificationDate = _convertStringToDate(mod);
        }
        if (!skipMetadata){
            result.xmpMetadata = this._getMetadataValue();
        }
        const standardKeys: Set<string> = new Set([
            'Title', 'Author', 'Subject', 'Keywords',
            'Creator', 'Producer', 'CreationDate', 'ModDate', 'Trapped'
        ]);
        const custom: PdfCustomMetadata = new PdfCustomMetadata();
        for (const key of Object.keys(infoDict._map)) {
            if (!standardKeys.has(key)) {
                const value: any = infoDict.get(key); // eslint-disable-line
                if (typeof value === 'string') {
                    custom.set(key, value);
                }
            }
        }
        result.customMetadata = custom;
        return result;
    }
    private _readInfoString(dict: _PdfDictionary, key: string): string | undefined {
        if (dict && !dict.has(key)) {
            return undefined;
        }
        const value: any = dict.get(key); // eslint-disable-line
        return typeof value === 'string' ? value : undefined;
    }
    /**
     * Sets the document information of the PDF.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Sets the document information of the PDF
     * document.setDocumentInformation({
     *   author: 'Syncfusion',
     *   modificationDate: Date.now(),
     *   creator: 'Essential PDF',
     *   keywords: 'PDF',
     *   subject: 'Document information DEMO',
     *   title: 'Essential PDF Sample',
     *   producer: 'Syncfusion PDF'
     * });
     * // Save the document
     * document.save('output.pdf);
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {PdfDocumentInformation} information Fields to set.
     * @returns {void} Returns nothing.
     */
    public setDocumentInformation(information: PdfDocumentInformation): void {
        const infoDict: _PdfDictionary = this._getInfoDictionary(true);
        const catalogDictionary: _PdfDictionary = this._catalog._catalogDictionary;
        this._writeInfoString(infoDict, 'Title', information.title);
        this._writeInfoString(infoDict, 'Author', information.author);
        this._writeInfoString(infoDict, 'Subject', information.subject);
        this._writeInfoString(infoDict, 'Keywords', information.keywords);
        this._writeInfoString(infoDict, 'Creator', information.creator);
        this._writeInfoString(infoDict, 'Producer', information.producer);
        this._writeInfoString(catalogDictionary, 'Lang', information.language);
        this._writeInfoDate(infoDict, 'CreationDate', information.creationDate);
        this._writeInfoDate(infoDict, 'ModDate', information.modificationDate);
        if (information.customMetadata) {
            const map: Map<string, string> = information.customMetadata._customData;
            let schemaMap: Map<string, string>;
            if (this._xmpMetadata) {
                schemaMap = this._xmpMetadata.customSchema.customData;
            }
            map.forEach((value: string, key: string) => {
                if (typeof key === 'string' && typeof value === 'string') {
                    this._writeInfoString(infoDict, key, value);
                }
                if (this._xmpMetadata) {
                    if (!schemaMap.has(key)) {
                        schemaMap.set(key, value);
                    }
                }
            });
            if (this._xmpMetadata) {
                this._xmpMetadata.customSchema.customData = schemaMap;
            }
        }
        infoDict._updated = true;
    }
    /**
     * Writes a string value into the document information dictionary.
     *
     * @private
     * @param {_PdfDictionary} dict Target dictionary.
     * @param {string} key Info key to update.
     * @param {string} [value] String value to write if defined.
     * @returns {void} nothing.
     */
    _writeInfoString(dict: _PdfDictionary, key: string, value?: string): void {
        if (value !== null && typeof value === 'string') {
            dict.update(key, value);
        }
    }
    /**
     * Writes a date value into the document information dictionary.
     *
     * @private
     * @param {_PdfDictionary} dict Target dictionary.
     * @param {string} key Info key to update.
     * @param {Date} [value] Date value to write if provided.
     * @returns {void} nothing.
     */
    _writeInfoDate(dict: _PdfDictionary, key: string, value?: Date): void {
        if (value && value instanceof Date) {
            dict.update(key, _convertDateToString(value));
        }
    }
    private _getInfoDictionary(createIfMissing: boolean): _PdfDictionary {
        let trailer: _PdfDictionary;
        if (this._crossReference && this._crossReference._trailer) {
            trailer = this._crossReference._trailer;
        }
        if (!trailer) {
            return undefined;
        }
        if (trailer.has('Info')) {
            const raw: any = trailer.get('Info'); // eslint-disable-line
            if (raw instanceof _PdfReference) {
                const dict: _PdfDictionary = this._crossReference._fetch(raw);
                return dict;
            } else if (raw instanceof _PdfDictionary) {
                return raw;
            }
        }
        if (!createIfMissing) {
            return undefined;
        }
        const info: _PdfDictionary = new _PdfDictionary(this._crossReference);
        const infoRef: _PdfReference = this._crossReference._getNextReference();
        this._crossReference._cacheMap.set(infoRef, info);
        info.objId = infoRef.toString();
        trailer.update('Info', infoRef);
        return info;
    }
    /**
     * Validates a page index against the current page count.
     *
     * @private
     * @param {number} index Zero-based page index to validate.
     * @returns {void} nothing.
     */
    _checkPageNumber(index: number): void {
        if (index < 0 || index > this.pageCount) {
            throw new Error('Index out of range');
        }
    }
    /**
     * Rebuilds the pages cache after insertion or removal and updates page indices.
     *
     * @private
     * @param {number} index The index at which pages were inserted or removed.
     * @param {boolean} [isIncrement=true] Set to `true` when inserting; set to `false` when removing.
     * @returns {void} nothing.
     */
    _updatePageCache(index: number, isIncrement: boolean = true): void {
        const updatedData: Map<number, PdfPage> = new Map<number, PdfPage>();
        for (let i: number = this.pageCount - 1; i >= 0; i--) {
            const page: PdfPage = this.getPage(i);
            if (isIncrement) {
                if (i >= index) {
                    updatedData.set(i + 1, page);
                    page._pageIndex = i + 1;
                } else {
                    updatedData.set(i, page);
                }
            } else {
                if (i > index) {
                    updatedData.set(i - 1, page);
                    page._pageIndex = i - 1;
                } else if (i !== index) {
                    updatedData.set(i, page);
                }
            }
        }
        this._pages = updatedData;
        if (!isIncrement) {
            this._pageCount = this._pages.size;
        }
    }
    /**
     * Removes the specified page and updates bookmarks, templates, form fields, and page tree.
     *
     * @private
     * @param {PdfPage} pageToRemove The page to remove from the document.
     * @returns {void} nothing.
     */
    _removePage(pageToRemove: PdfPage): void {
        const bookMarkMap: Map<PdfPage, PdfBookmarkBase[]> = this._parseBookmarkDestination();
        if (bookMarkMap && bookMarkMap.has(pageToRemove)) {
            const bookmarks: PdfBookmarkBase[] = bookMarkMap.get(pageToRemove);
            if (bookmarks) {
                bookmarks.forEach((bookmark: PdfBookmarkBase) => {
                    if (bookmark && bookmark._dictionary) {
                        if (bookmark._dictionary) {
                            if (bookmark._dictionary.has('A')) {
                                bookmark._dictionary.update('A', null);
                            }
                            bookmark._dictionary.update('Dest', null);
                        }
                    }
                });
            }
        }
        this._removePageTemplates(pageToRemove);
        for (let i: number = this.form.count - 1; i >= 0; --i) {
            const field: PdfField = this.form.fieldAt(i);
            if (field && field.page === pageToRemove) {
                this.form.removeFieldAt(i);
            }
        }
        this._updatePageCache(pageToRemove._pageIndex, false);
        this._removeParent(pageToRemove._ref, pageToRemove._pageDictionary);
        if (this._crossReference._cacheMap.has(pageToRemove._ref)) {
            pageToRemove._pageDictionary._updated = false;
        }
        if (this.pageCount === 0) {
            this._catalog._topPagesDictionary.update('Kids', []);
        }
    }
    /**
     * Removes a page reference from its parents Kids array and updates page counts accordingly.
     *
     * @private
     * @param {_PdfReference} referenceToRemove The page indirect reference to remove.
     * @param {_PdfDictionary} dictionary The page dictionary whose parent will be updated.
     * @returns {void} nothing.
     */
    _removeParent(referenceToRemove: _PdfReference, dictionary: _PdfDictionary): void {
        if (dictionary.has('Parent')) {
            const parentReference: _PdfReference = dictionary._get('Parent');
            const parentDictionary: _PdfDictionary = this._crossReference._fetch(parentReference);
            if (parentDictionary && parentDictionary.has('Kids')) {
                let kids: _PdfReference[] = parentDictionary.get('Kids');
                if (_isNullOrUndefined(kids) && kids.length === 1 && parentDictionary && parentDictionary.get('Type').name === 'Pages') {
                    this._removeParent(parentReference, parentDictionary);
                } else {
                    kids = kids.filter((item: _PdfReference) => item !== referenceToRemove);
                    parentDictionary.update('Kids', kids);
                    _updatePageCount(parentDictionary, -1);
                }
            }
        }
    }
    /**
     * Builds and returns a map of pages to the bookmarks that reference them.
     *
     * @private
     * @returns {Map<PdfPage, PdfBookmarkBase[]>} A map of pages to associated bookmark nodes.
     */
    _parseBookmarkDestination(): Map<PdfPage, PdfBookmarkBase[]> {
        let current: PdfBookmarkBase = this.bookmarks;
        if (typeof this._bookmarkHashTable === 'undefined' && current) {
            this._bookmarkHashTable = new Map<PdfPage, PdfBookmarkBase[]>();
            const stack: {index: number, kids: PdfBookmarkBase[]}[] = [];
            let nodeInformation: {index: number, kids: PdfBookmarkBase[]} = {index: 0, kids: current._bookMarkList};
            do {
                for (; nodeInformation.index < nodeInformation.kids.length; ) {
                    current = nodeInformation.kids[nodeInformation.index];
                    const namedDestination: PdfNamedDestination = (current as PdfBookmark).namedDestination;
                    if (namedDestination) {
                        if (namedDestination.destination) {
                            const page: PdfPage = namedDestination.destination.page;
                            let list: PdfBookmarkBase[] = this._bookmarkHashTable.get(page);
                            if (!list) {
                                list = [];
                            }
                            list.push(current);
                            this._bookmarkHashTable.set(page, list);
                        }
                    } else {
                        const destination: PdfDestination = (current as PdfBookmark).destination;
                        if (destination) {
                            const page: PdfPage = destination.page;
                            let list: PdfBookmarkBase[] = this._bookmarkHashTable.get(page);
                            if (!list) {
                                list = [];
                            }
                            list.push(current);
                            this._bookmarkHashTable.set(page, list);
                        }
                    }
                    nodeInformation.index += 1;
                    if (current.count > 0) {
                        stack.push(nodeInformation);
                        nodeInformation = {index: 0, kids: current._bookMarkList};
                        continue;
                    }
                }
                if (stack.length > 0) {
                    nodeInformation = stack.pop();
                    while (nodeInformation.index === nodeInformation.kids.length && stack.length > 0) {
                        nodeInformation = stack.pop();
                    }
                }
            } while (nodeInformation.index < nodeInformation.kids.length);
        }
        return this._bookmarkHashTable;
    }
    /**
     * Removes template/name entries associated with the specified page from the names dictionary.
     *
     * @private
     * @param {PdfPage} page The page whose template/name entries should be removed.
     * @returns {void} nothing.
     */
    _removePageTemplates(page: PdfPage): void {
        let dictionary: _PdfDictionary;
        if (this._catalog._catalogDictionary.has('Names')) {
            dictionary = this._catalog._catalogDictionary.get('Names');
            if (dictionary) {
                this._removeInternalTemplates(dictionary, 'Pages', page);
                this._removeInternalTemplates(dictionary, 'Templates', page);
            }
        }
    }
    /**
     * Removes entries from a particular names tree (by key) that reference the specified page.
     *
     * @private
     * @param {_PdfDictionary} dictionary The root names dictionary.
     * @param {string} key The names tree key to update (for example, 'Pages' or 'Templates').
     * @param {PdfPage} page The page used to filter out entries.
     * @returns {void} nothing.
     */
    _removeInternalTemplates(dictionary: _PdfDictionary, key: string, page: PdfPage): void {
        if (dictionary.has(key)) {
            const namedObject: _PdfDictionary = dictionary.get(key);
            if (namedObject && namedObject.has('Names')) {
                const nameCollection: _PdfDictionary[] = namedObject.getArray('Names');
                if (nameCollection && nameCollection.length > 0) {
                    const namedPageCollection: _PdfDictionary[] = this._getUpdatedPageTemplates(nameCollection, page);
                    const namedPageDictionary: _PdfDictionary = new _PdfDictionary(this._crossReference);
                    namedPageDictionary.update('Names', namedPageCollection);
                    const reference: _PdfReference = this._crossReference._getNextReference();
                    this._crossReference._cacheMap.set(reference, namedPageDictionary);
                    namedPageDictionary.objId = reference.toString();
                    dictionary.update(key, reference);
                }
            }
        }
    }
    /**
     * Returns a filtered Names array with entries for the specified page removed.
     *
     * @private
     * @param {_PdfDictionary[]} namedPages The original Names array entries.
     * @param {PdfPage} page The page whose entries should be removed.
     * @returns {_PdfDictionary[]} The updated Names array without the specified page entries.
     */
    _getUpdatedPageTemplates(namedPages: _PdfDictionary[], page: PdfPage): _PdfDictionary[] {
        if (namedPages.length > 0) {
            for (let i: number = 1; i <= namedPages.length; i = i + 2) {
                const pageDictionary: _PdfDictionary = namedPages[<number>i];
                if (pageDictionary && page._pageDictionary === pageDictionary) {
                    namedPages.pop();
                    namedPages.pop();
                    return namedPages;
                }
            }
        }
        return namedPages;
    }
    /**
     * Reorders the pages in the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Reorders the pages in the PDF document
     * document.reorderPages([3, 2, 1]);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {number[]} orderArray The page sequence to arrange the pages.
     * @returns {void} Nothing.
     */
    public reorderPages(orderArray: number[]): void {
        orderArray.forEach((pageNumber: number) => {
            this._checkPageNumber(pageNumber);
        });
        const sortedArray: number[] = this._sortedArray(orderArray);
        const ascendingOrder: number[] = orderArray.slice().sort((a: number, b: number) => a - b);
        const inputArray: number[] = Array.from({ length: this.pageCount }, (_: number, i: number) => i);
        const pagesToRemove: number[] = inputArray.filter((element: number) => sortedArray.indexOf(element) === -1);
        for (let i: number = pagesToRemove.length - 1; i >= 0; i--) {
            this.removePage(pagesToRemove[<number>i]);
        }
        const newkids: _PdfReference[] = [];
        const newPages: Map<number, PdfPage> = new Map<number, PdfPage>();
        const parentReference: _PdfReference = this._catalog._catalogDictionary._get('Pages');
        sortedArray.forEach((sortedItem: number, i: number) => {
            const indexPage: PdfPage = this.getPage(ascendingOrder.indexOf(sortedItem));
            indexPage._pageIndex = i;
            newPages.set(i, indexPage);
            const sectionDictionary: _PdfDictionary = new _PdfDictionary(this._crossReference);
            sectionDictionary.update('Type', _PdfName.get('Pages'));
            sectionDictionary.update('Count', 1);
            sectionDictionary.update('Parent', parentReference);
            const sectionReference: _PdfReference = this._crossReference._getNextReference();
            sectionDictionary.objId = sectionReference.toString();
            sectionDictionary.update('Kids', [indexPage._ref]);
            newkids.push(sectionReference);
            let parentDictionary: _PdfDictionary = indexPage._pageDictionary.get('Parent');
            while (parentDictionary && parentDictionary.get('Type').name === 'Pages') {
                parentDictionary.forEach((key: string, value: any) => { // eslint-disable-line
                    switch (key) {
                    case 'Parent':
                    case 'Kids':
                    case 'Type':
                    case 'Count':
                        break;
                    case 'Resources':
                        this._cloneResources(parentDictionary.get('Resources'), sectionDictionary);
                        break;
                    default:
                        if (!sectionDictionary.has(key)) {
                            sectionDictionary.update(key, value);
                        }
                        break;
                    }
                });
                if (parentDictionary.has('Parent')) {
                    parentDictionary = parentDictionary.get('Parent');
                } else {
                    break;
                }
            }
            this._crossReference._cacheMap.set(sectionReference, sectionDictionary);
            const pageSection: _PdfDictionary = this._crossReference._fetch(indexPage._ref);
            pageSection.update('Parent', sectionReference);
        });
        this._pages = newPages;
        if (this._catalog) {
            const parentDictionary: _PdfDictionary = this._catalog._topPagesDictionary;
            if (parentDictionary && parentDictionary.has('Kids')) {
                let kids: _PdfReference[] = parentDictionary.get('Kids');
                kids = newkids;
                parentDictionary.update('Kids', kids);
            }
        }
    }
    /**
     * Returns a distinct array preserving the first occurrence order.
     *
     * @private
     * @param {number[]} order Array of page indexes to deduplicate.
     * @returns {number[]} The deduplicated array in original order.
     */
    _sortedArray(order: number[]): number[] {
        const sortedArray: number[] = [];
        order.forEach((num: number) => {
            if (sortedArray.indexOf(num) === -1) {
                sortedArray.push(num);
            }
        });
        return sortedArray;
    }
    /**
     * Clones resource dictionaries from source to target, merging entries where appropriate.
     *
     * @private
     * @param {_PdfDictionary} source Source resource dictionary.
     * @param {_PdfDictionary} target Target page/section dictionary to receive merged resources.
     * @returns {void} nothing.
     */
    _cloneResources(source: _PdfDictionary, target: _PdfDictionary): void {
        if (!target.has('Resources')) {
            target.update('Resources', source);
        } else {
            const resourceDictionary: _PdfDictionary = target.get('Resources');
            source.forEach((key: string, value: any) => { // eslint-disable-line
                if (resourceDictionary.has(key)) {
                    this._cloneInnerResources(key, value, resourceDictionary);
                } else {
                    resourceDictionary.update(key, value);
                }
            });
        }
    }
    /**
     * Merges nested resource entries (dictionaries or arrays) into a target resource dictionary.
     *
     * @private
     * @param {string} key Resource key to merge.
     * @param {any} value Incoming resource value (dictionary or array).
     * @param {_PdfDictionary} resourceDictionary Target resource dictionary to update.
     * @returns {void} nothing.
     */
    _cloneInnerResources(key: string, value: any, resourceDictionary: _PdfDictionary): void { // eslint-disable-line
        if (value instanceof _PdfDictionary) {
            const oldObject: _PdfDictionary = resourceDictionary.get(key);
            if (oldObject) {
                let hasNew: boolean = false;
                oldObject.forEach((innerKey: string, innerValue: any) => { // eslint-disable-line
                    if (!oldObject.has(innerKey)) {
                        oldObject.update(innerKey, innerValue);
                        hasNew = true;
                    }
                });
                if (hasNew) {
                    resourceDictionary._updated = true;
                }
            } else {
                resourceDictionary.update(key, value);
            }
        } else if (Array.isArray(value)) {
            const oldArray: any[] = resourceDictionary.get(key); // eslint-disable-line
            if (oldArray) {
                let hasNew: boolean = false;
                value.forEach((entry: any) => { // eslint-disable-line
                    if (oldArray.indexOf(entry) === -1) {
                        oldArray.push(entry);
                        hasNew = true;
                    }
                });
                if (hasNew) {
                    resourceDictionary._updated = true;
                }
            } else {
                resourceDictionary.update(key, value);
            }
        }
    }
    /**
     * Saves the modified document synchronously.
     *
     * @remarks
     * This method does **not** support embedding a timestamped digital signature.
     * To embed a timestamp from a trusted timestamp authority (TSA), use the asynchronous saveAsync() method.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Save the document
     * let data: Uint8Array = document.save();
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {Uint8Array} Saved PDF data as byte array.
     */
    public save(): Uint8Array
    /**
     * Saves the modified document to the specified filename.
     *
     * @remarks
     * This method does **not** support embedding a timestamped digital signature.
     * To embed a timestamp from a trusted timestamp authority (TSA), use the asynchronous saveAsync(filename) method.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Save the document
     * document.save('Output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {string} filename Specifies the filename to save the output pdf document.
     * @returns {void}
     */
    public save(filename: string): void
    public save(filename?: string): Uint8Array | void {
        if (!this._isLoaded && this.pageCount === 0) {
            this.addSection().addPage();
        }
        this._doPostProcess(this._flatten);
        if (!validateLicense('pdf')) {
            this._addWatermarkText();
        }
        if (typeof filename === 'string') {
            Save.save(filename, new Blob([this._saveBytes()], { type: 'application/pdf' }));
        } else {
            return this._saveBytes();
        }
    }
    /**
     * Serializes the document, producing a linearized file when requested.
     *
     * @private
     * @returns {Uint8Array} Serialized bytes.
     */
    _saveBytes(): Uint8Array {
        const linearizer: _PdfLinearizer = new _PdfLinearizer();
        if (!this._fileStructure._linearizationAssigned || !this._fileStructure.linearization || linearizer._shouldBypass(this)) {
            return this._crossReference._save();
        }
        const incremental: boolean = this._fileStructure.isIncrementalUpdate;
        let standard: Uint8Array;
        try {
            this._fileStructure.isIncrementalUpdate = false;
            standard = this._crossReference._save();
        } finally {
            this._fileStructure.isIncrementalUpdate = incremental;
        }
        return linearizer._linearize(this, standard, (bytes: Uint8Array): PdfDocument => new PdfDocument(bytes));
    }
    /**
     * Asynchronously serializes the document, producing a linearized file when requested.
     *
     * @private
     * @returns {Promise<Uint8Array>} Serialized bytes.
     */
    async _saveBytesAsync(): Promise<Uint8Array> {
        const linearizer: _PdfLinearizer = new _PdfLinearizer();
        if (!this._fileStructure._linearizationAssigned || !this._fileStructure.linearization || linearizer._shouldBypass(this)) {
            return this._crossReference._saveAsync();
        }
        const incremental: boolean = this._fileStructure.isIncrementalUpdate;
        let standard: Uint8Array;
        try {
            this._fileStructure.isIncrementalUpdate = false;
            standard = await this._crossReference._saveAsync();
        } finally {
            this._fileStructure.isIncrementalUpdate = incremental;
        }
        return linearizer._linearize(this, standard, (bytes: Uint8Array): PdfDocument => new PdfDocument(bytes));
    }

    /**
     * Saves the PDF document asynchronously and returns the resulting bytes.
     *
     * @example
     * ```typescript
     * // Load the document
     * let document: PdfDocument = new PdfDocument(data);
     * // Gets the first page of the document
     * let page: PdfPage = document.getPage(0);
     * // Access the PDF form
     * let form: PdfForm = document.form;
     * // Create a new signature field
     * let field: PdfSignatureField = new PdfSignatureField(page, 'Signature', {x: 10, y: 10, width: 100, height: 50});
     * // Create a timestamp callback
     * async function timestampCallback(request: Uint8Array): Promise<{ response: Uint8Array }> {
     *     // Implement timestamp response logic here
     *     return new Uint8Array(); // Placeholder return
     * }
     * // Create a new signature using PFX data, private key and call back function for timestamp
     * const sign: PdfSignature = PdfSignature.create(certData, password, { cryptographicStandard: CryptographicStandard.cms, digestAlgorithm: DigestAlgorithm.sha256 }, timestampCallback);
     * // Sets the signature to the field
     * field.setSignature(sign);
     * // Add the field into PDF form
     * form.add(field);
     * // Save the document
     * const data = await document.saveAsync();
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {Promise<Uint8Array>} The saved PDF data as a byte array.
     */
    public async saveAsync(): Promise<Uint8Array>
    /**
     * Saves the PDF document asynchronously to the specified filename.
     *
     * @example
     * ```typescript
     * // Load the document
     * let document: PdfDocument = new PdfDocument(data);
     * // Gets the first page of the document
     * let page: PdfPage = document.getPage(0);
     * // Access the PDF form
     * let form: PdfForm = document.form;
     * // Create a new signature field
     * let field: PdfSignatureField = new PdfSignatureField(page, 'Signature', {x: 10, y: 10, width: 100, height: 50});
     * // Create a timestamp callback
     * async function timestampCallback(request: Uint8Array): Promise<{ response: Uint8Array }> {
     *     // Implement timestamp response logic here
     *     return new Uint8Array(); // Placeholder return
     * }
     * // Create a new signature using PFX data, private key and call back function for timestamp
     * const sign: PdfSignature = PdfSignature.create(certData, password, { cryptographicStandard: CryptographicStandard.cms, digestAlgorithm: DigestAlgorithm.sha256 }, timestampCallback);
     * // Sets the signature to the field
     * field.setSignature(sign);
     * // Add the field into PDF form
     * form.add(field);
     * // Save the document
     * await document.saveAsync('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {string} filename The target filename to write the output PDF.
     * @returns {Promise<void>} Resolves when the file has been saved.
     */
    public async saveAsync(filename: string): Promise<void>
    public async saveAsync(filename?: string): Promise<void | Uint8Array> {
        if (!this._isLoaded && this.pageCount === 0) {
            this.addSection().addPage();
        }
        await Promise.resolve(this._doPostProcess(this._flatten));
        if (typeof filename === 'string') {
            const pdfBytes: Uint8Array = await this._saveBytesAsync();
            await Promise.resolve(
                Save.save(filename, new Blob([pdfBytes], { type: 'application/pdf' }))
            );
        } else {
            return await this._saveBytesAsync();
        }
    }
    /**
     * Saves the document to the specified output stream and return the stream as Blob.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Save the document
     * let data: Promise<{ blobData: Blob }> = document.saveAsBlob();
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {Promise<{ blobData: Blob }>} Saved PDF data as `Blob`.
     */
    public saveAsBlob(): Promise<{ blobData: Blob }> {
        return new Promise((resolve: Function) => {
            const obj: {blobData: Blob} = {blobData: new Blob([this._saveBytes()], { type: 'application/pdf' })};
            resolve(obj);
        });
    }
    /**
     * Exports the annotations from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Exports the annotations from the PDF document.
     * let data: Uint8Array = document.exportAnnotations();
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {Uint8Array} Exported annotation data as byte array.
     */
    public exportAnnotations(): Uint8Array
    /**
     * Exports the annotations from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Sets export data format as JSON type to annotation export settings
     * let settings: PdfAnnotationExportSettings = new PdfAnnotationExportSettings();
     * settings.dataFormat = DataFormat.json;
     * // Export annotations to JSON format
     * let json: Uint8Array = document.exportAnnotations(settings);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {PdfAnnotationExportSettings} settings Annotation export settings.
     * @returns {Uint8Array} Exported annotation data as byte array.
     */
    public exportAnnotations(settings: PdfAnnotationExportSettings): Uint8Array
    /**
     * Exports the annotations from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Exports the annotations from the PDF document.
     * document.exportAnnotations('annotations.xfdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {string} filename Output file name.
     * @returns {void} Exports the annotations from the PDF document.
     */
    public exportAnnotations(filename: string): void
    /**
     * Exports the annotations from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Sets export data format as JSON type to annotation export settings
     * let settings: PdfAnnotationExportSettings = new PdfAnnotationExportSettings();
     * settings.dataFormat = DataFormat.json;
     * // Export annotations to JSON format
     * let json: Uint8Array = document.exportAnnotations('annotations.json', settings);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {string} filename Output file name.
     * @param {PdfAnnotationExportSettings} settings Annotation export settings.
     * @returns {void} Exports the annotations from the PDF document.
     */
    public exportAnnotations(filename: string, settings: PdfAnnotationExportSettings): void
    public exportAnnotations(arg1?: string | PdfAnnotationExportSettings, arg2?: PdfAnnotationExportSettings): Uint8Array | void {
        initializeTelemetryFeature('Annotation', 'PDFLibrary');
        this._isExport = true;
        this._doPostProcessOnAnnotations();
        let helper: _ExportHelper;
        let settings: PdfAnnotationExportSettings;
        if (arg1 && arg1 instanceof PdfAnnotationExportSettings) {
            settings = arg1;
        } else if (arg2 && arg2 instanceof PdfAnnotationExportSettings) {
            settings = arg2;
        }
        if (settings) {
            if (settings.dataFormat === DataFormat.xfdf) {
                helper = new _XfdfDocument();
            } else if (settings.dataFormat === DataFormat.json) {
                helper = new _JsonDocument();
            } else if (settings.dataFormat === DataFormat.fdf) {
                helper = new _FdfDocument();
            } else {
                return undefined;
            }
            helper.exportAppearance = settings.exportAppearance;
        } else {
            helper = new _XfdfDocument();
        }
        const result: Uint8Array = helper._exportAnnotations(this);
        if (arg1 && typeof arg1 === 'string') {
            Save.save(arg1, new Blob([result], { type: 'text/plain' }));
        } else {
            return result;
        }
    }
    /**
     * Exports the form data from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Exports the form data from the PDF document.
     * let data: Uint8Array = document.exportFormData();
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {Uint8Array} Exported form data as byte array.
     */
    public exportFormData(): Uint8Array
    /**
     * Exports the form data from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Sets the form field data export settings with output data format.
     * let settings: PdfFormFieldExportSettings = new PdfFormFieldExportSettings();
     * settings.dataFormat = DataFormat.json;
     * // Export form field to JSON format
     * let json: Uint8Array = document.exportFormData(settings);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {PdfFormFieldExportSettings} settings Form field export settings.
     * @returns {Uint8Array} Exported form data as byte array.
     */
    public exportFormData(settings: PdfFormFieldExportSettings): Uint8Array
    /**
     * Exports the form data from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Export form field to XFDF format
     * let xfdf: Uint8Array = document.exportFormData('formData.xfdf');
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {string} filename Output file name.
     * @returns {void} Exports the form data from the PDF document.
     */
    public exportFormData(filename: string): void
    /**
     * Exports the form data from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Sets the form field data export settings with output data format.
     * let settings: PdfFormFieldExportSettings = new PdfFormFieldExportSettings();
     * settings.dataFormat = DataFormat.json;
     * // Export form field to JSON format
     * let json: Uint8Array = document.exportFormData('formData.json', settings);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {string} filename Output file name.
     * @param {PdfFormFieldExportSettings} settings Form field export settings.
     * @returns {void} Exports the form data from the PDF document.
     */
    public exportFormData(filename: string, settings: PdfFormFieldExportSettings): void
    public exportFormData(arg1?: string | PdfFormFieldExportSettings, arg2?: PdfFormFieldExportSettings): Uint8Array | void {
        initializeTelemetryFeature('AcroForm', 'PDFLibrary');
        this._doPostProcessOnFormFields();
        let helper: _ExportHelper;
        let settings: PdfFormFieldExportSettings;
        if (arg1 && arg1 instanceof PdfFormFieldExportSettings) {
            settings = arg1;
        } else if (arg2 && arg2 instanceof PdfFormFieldExportSettings) {
            settings = arg2;
        }
        if (settings) {
            if (settings.dataFormat === DataFormat.xfdf) {
                helper = new _XfdfDocument(settings.exportName);
            } else if (settings.dataFormat === DataFormat.json) {
                helper = new _JsonDocument(settings.exportName);
            } else if (settings.dataFormat === DataFormat.fdf) {
                helper = new _FdfDocument(settings.exportName);
            } else if (settings.dataFormat === DataFormat.xml) {
                helper = new _XmlDocument(settings.exportName);
            } else {
                return undefined;
            }
            helper._asPerSpecification = settings.asPerSpecification;
        } else {
            helper = new _XfdfDocument();
            helper._asPerSpecification = false;
        }
        if (arg1 && typeof arg1 === 'string') {
            Save.save(arg1, new Blob([helper._exportFormFields(this)], { type: 'text/plain' }));
        } else {
            return helper._exportFormFields(this);
        }
    }
    /**
     * Imports the annotations from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Imports annotations from to the PDF document.
     * document.importAnnotations('annotations.json', DataFormat.json);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {string} data annotations data as base64 string.
     * @param {DataFormat} dataFormat Data format of the input data.
     * @returns {void} Imports the annotations to the PDF document.
     */
    public importAnnotations(data: string, dataFormat: DataFormat): void
    /**
     * Imports the annotations from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Imports annotations from to the PDF document.
     * document.importAnnotations(annotations, DataFormat.json);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {Uint8Array} data annotations data as byte array.
     * @param {DataFormat} dataFormat Data format of the input data.
     * @returns {void} Imports the annotations to the PDF document.
     */
    public importAnnotations(data: Uint8Array, dataFormat: DataFormat): void
    public importAnnotations(data: string | Uint8Array, dataFormat: DataFormat): void {
        initializeTelemetryFeature('Annotation', 'PDFLibrary');
        if (dataFormat === DataFormat.xfdf) {
            const xfdf: _XfdfDocument = new _XfdfDocument();
            xfdf._importAnnotations(this, (typeof data === 'string') ? _decode(data) as Uint8Array : data);
        } else if (dataFormat === DataFormat.json) {
            const json: _JsonDocument = new _JsonDocument();
            json._importAnnotations(this, (typeof data === 'string') ? _decode(data) as Uint8Array : data);
        } else if (dataFormat === DataFormat.fdf) {
            const fdf: _FdfDocument = new _FdfDocument();
            fdf._importAnnotations(this, (typeof data === 'string') ? _decode(data) as Uint8Array : data);
        }
    }
    /**
     * Imports the form data from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Imports form data from to the PDF document.
     * document.importFormData('formData.json', DataFormat.json);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {string} data Form data as base64 string.
     * @param {DataFormat} dataFormat Data format of the input data.
     * @returns {void} Imports the form data to the PDF document.
     */
    public importFormData(data: string, dataFormat: DataFormat): void
    /**
     * Imports the form data from the PDF document.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Imports form data from to the PDF document.
     * document.importFormData(data, DataFormat.json);
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {Uint8Array} data Form data as byte array.
     * @param {DataFormat} dataFormat Data format of the input data.
     * @returns {void} Imports the form data to the PDF document.
     */
    public importFormData(data: Uint8Array, dataFormat: DataFormat): void
    public importFormData(data: string | Uint8Array, dataFormat: DataFormat): void {
        initializeTelemetryFeature('AcroForm', 'PDFLibrary');
        if (this._form && this._form._requiresPostProcessing) {
            this._doPostProcessOnFormFields();
        }
        this._isFormImport = true;
        if (this.form.count > 0) {
            if (dataFormat === DataFormat.xfdf) {
                const xfdf: _XfdfDocument = new _XfdfDocument();
                xfdf._importFormData(this, (typeof data === 'string') ? _decode(data) as Uint8Array : data);
            } else if (dataFormat === DataFormat.json) {
                const json: _JsonDocument = new _JsonDocument();
                json._importFormData(this, (typeof data === 'string') ? _decode(data) as Uint8Array : data);
            } else if (dataFormat === DataFormat.fdf) {
                const fdf: _FdfDocument = new _FdfDocument();
                fdf._importFormData(this, (typeof data === 'string') ? _decode(data) as Uint8Array : data);
            } else if (dataFormat === DataFormat.xml) {
                const xml: _XmlDocument = new _XmlDocument();
                xml._importFormData(this, (typeof data === 'string') ? _decode(data) as Uint8Array : data);
            }
        }
    }
    /**
     * Sets security settings for the PDF document.
     *
     * @param {PdfSecurityOptions} options Security configuration options.
     * @returns {void} Nothing.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Apply encryption to the document
     * document.setSecurity({
     *     encryptionType: PdfEncryptionType.AES_256Bit_GCM,
     *     userPassword: 'user123',
     *     ownerPassword: 'owner456',
     *     permissions: PdfPermissionFlag.print | PdfPermissionFlag.copy
     * });
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    public setSecurity(options: PdfSecurityOptions): void {
        if (options === null || typeof options === 'undefined') {
            throw new Error('Options should not be null');
        }
        initializeTelemetryFeature('EncryptPDF', 'PDFLibrary');
        if (this._isLoaded && (this._crossReference._encrypt || this._crossReference._encryptionState)) {
            this._crossReference._updateEncryptionSettings(options);
        } else {
            if (typeof options.encryptionOptions === 'undefined') {
                options.encryptionOptions = PdfEncryptionOptions.EncryptAll;
            }
            this._crossReference._initializeEncryptionState(options);
        }
    }
    /**
     * Gets the current security settings of the PDF document.
     *
     * @returns {PdfSecurityOptions} Current security options if document is encrypted.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, 'password');
     * // Get security settings
     * let security: PdfSecurityOptions = document.getSecurity();
     * console.log('Encryption type:', security.encryptionType);
     * console.log('Permissions:', security.permissions);
     * // Destroy the document
     * document.destroy();
     * ```
     */
    public getSecurity(): PdfSecurityOptions {
        const encryptor: _PdfEncryptor = this._crossReference._encrypt || this._crossReference._newEncrypt;
        let options: PdfSecurityOptions;
        if (!encryptor) {
            options = { userPassword: '',
                ownerPassword: '',
                permissions: PdfPermissionFlag.default,
                encryptionType: PdfEncryptionType.rc4Bit40
            };
            return options;
        }
        if (this._crossReference._encryptionState) {
            return { ...this._crossReference._encryptionState };
        }
        const dict: _PdfDictionary = encryptor._dictionary;
        const version: number = dict.get('V');
        const revision: number = dict.get('R');
        let encryptionType: PdfEncryptionType;
        if (version === 1 && revision === 2) {
            encryptionType = PdfEncryptionType.rc4Bit40;
        } else if (version === 2 && revision === 3) {
            encryptionType = PdfEncryptionType.rc4Bit128;
        } else if (version === 4 && revision === 4) {
            encryptionType = PdfEncryptionType.aesBit128;
        } else if (version === 5 && revision === 5) {
            encryptionType = PdfEncryptionType.aesBit256Rev5;
        } else if (version === 5 && revision === 6) {
            encryptionType = PdfEncryptionType.aesBit256Rev6;
        } else {
            throw new FormatError('Unsupported encryption type');
        }
        const permissions: PdfPermissionFlag = dict.get('P');
        let userPassword: string = '';
        let ownerPassword: string = '';
        if (this._isUserPassword) {
            userPassword = this._crossReference._password;
        } else {
            ownerPassword = this._crossReference._password;
            if (!(encryptor._algorithm >= 5)) {
                const decoded: Uint8Array = this._extractRealPassword(this._crossReference._encrypt._decodePassword,
                                                                      this._crossReference._encrypt._defaultPasswordBytes);
                userPassword = _bytesToString(decoded);
            }
        }
        options = { encryptionType, encryptionOptions: encryptor._encryptionOptions, permissions, userPassword, ownerPassword };
        this._crossReference._encryptionState = options;
        return { ...options };
    }
    /**
     * Disposes the current instance of `PdfDocument` class.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {void} Nothing.
     */
    public destroy(): void {
        if (this._crossReference) {
            this._crossReference._destroy();
            this._crossReference = undefined;
        }
        if (this._xmpMetadata) {
            this._xmpMetadata._destroy();
        }
        if (this._catalog) {
            this._catalog._destroy();
            this._catalog = undefined;
        }
        this._endObjSignature = undefined;
        this._headerSignature = undefined;
        if (this._pages && this._pages.size > 0) {
            this._pages.forEach((value: PdfPage) => {
                value._destroy();
            });
        }
        if (this._pages) {
            this._pages.clear();
            this._pages = undefined;
        }
        this._startXrefSignature = undefined;
        this._stream = undefined;
        if (this._form) {
            this._form._fontCache = undefined;
            this._form = undefined;
        }
        this._fontCollection.clear();
        _clearPrimitiveCaches();
        if (this._mergeHelperCache) {
            if (this._mergeHelperCache.size > 0) {
                this._mergeHelperCache.forEach((value: _PdfMergeHelper) => {
                    if (value) {
                        value._objectDispose();
                    }
                });
            }
            this._mergeHelperCache.clear();
            this._mergeHelperCache = undefined;
        }
    }
    /**
     * Lazily retrieves the named destination collection from the document catalog.
     *
     * @private
     * @returns {_PdfNamedDestinationCollection} The named destination collection.
     */
    get _destinationCollection(): _PdfNamedDestinationCollection {
        if (this._namedDestinationCollection === null || typeof this._namedDestinationCollection === 'undefined') {
            if (this._catalog._catalogDictionary.has('Names')) {
                const names: _PdfDictionary = this._catalog._catalogDictionary.get('Names');
                this._namedDestinationCollection = new _PdfNamedDestinationCollection(names, this._crossReference);
            } else {
                this._namedDestinationCollection = new _PdfNamedDestinationCollection();
            }
        }
        return this._namedDestinationCollection;
    }
    /**
     * Extracts the actual password from a decoded byte array by removing the padding sequence.
     *
     * @private
     * @param {Uint8Array} decoded - The decoded byte array containing the padded password.
     * @param {Uint8Array} padding - The standard padding sequence used in PDF password processing.
     * @returns {Uint8Array} The extracted real password without padding.
     */
    _extractRealPassword(decoded: Uint8Array, padding: Uint8Array): Uint8Array {
        for (let i: number = 0; i < decoded.length; i++) {
            let match: boolean = true;
            for (let j: number = 0; j < padding.length && (i + j) < decoded.length; j++) {
                if (decoded[i + j] !== padding[<number>j]) {
                    match = false;
                    break;
                }
            }
            if (match) {
                return decoded.subarray(0, i);
            }
        }
        return decoded;
    }
    /**
     * Retrieves the linearization page dictionary and reference for the given page index.
     *
     * @private
     * @param {number} pageIndex - The zero-based index of the page to retrieve.
     * @returns {{dictionary: _PdfDictionary, reference: _PdfReference}} returns reference .
     */
    _getLinearizationPage(pageIndex: number): {dictionary: _PdfDictionary, reference: _PdfReference} {
        const { _catalog, _linearization, _crossReference } = this;
        const ref: _PdfReference = _PdfReference.get(_linearization.objectNumberFirst, 0);
        try {
            let obj: any = _crossReference._fetch(ref); // eslint-disable-line
            if (obj instanceof _PdfDictionary) {
                const type: _PdfName = obj.get('Type');
                if (_isName(type, 'Page') || (!obj.has('Type') && !obj.has('Kids'))) {
                    if (!_catalog.pageKidsCountCache.has(ref)) {
                        _catalog.pageKidsCountCache.put(ref, 1);
                    }
                    if (!_catalog.pageIndexCache.has(ref)) {
                        _catalog.pageIndexCache.put(ref, 0);
                    }
                    return {dictionary: obj, reference: ref};
                }
            }
            throw new FormatError('The Linearization dictionary does not point to a valid Page dictionary.');
        } catch (reason) {
            return _catalog._getPageDictionary(pageIndex);
        }
    }
    /**
     * Validates and reads the document header to determine the PDF version and update file structure.
     *
     * @private
     * @returns {void} nothing.
     */
    _checkHeader(): void {
        const stream: _PdfStream = this._stream;
        stream.reset();
        if (!this._find(stream, this._headerSignature)) {
            return;
        }
        stream.moveStart();
        let version: string = '';
        let ch: number = stream.getByte();
        while (ch > 0x20) {
            if (version.length >= 12) {
                break;
            }
            version += String.fromCharCode(ch);
            ch = stream.getByte();
        }
        if (!this._version) {
            this._version = version.substring(5);
            // if (this._version === '%PDF-1.3' || this._version === '%PDF-1.0' || this._version === '%PDF-1.1'
            //     || this._version === '%PDF-1.2') {
            //     this.fileStructure.isIncrementalUpdate = false;
            // }
        }
    }
    /**
     * Parses cross-reference sections and builds the catalog.
     *
     * @private
     * @param {boolean} recoveryMode Set `true` to enable fallback parsing strategies.
     * @returns {void} nothing.
     */
    _parse(recoveryMode: boolean): void {
        this._crossReference._parse(recoveryMode);
        this._catalog = new _PdfCatalog(this._crossReference);
        if (this._catalog.version) {
            this._version = this._catalog.version;
        }
    }
    /**
     * Searches the given stream for a signature within a byte limit.
     *
     * @private
     * @param {_PdfStream} stream The stream to scan.
     * @param {Uint8Array} signature The byte signature to locate.
     * @param {number} [limit=1024] Max number of bytes to scan.
     * @param {boolean} [backwards=false] If `true`, scans from the end backwards.
     * @returns {boolean} `true` if the signature is found; otherwise, `false`.
     */
    _find(stream: _PdfStream, signature: Uint8Array, limit: number = 1024, backwards: boolean = false): boolean {
        const signatureLength: number = signature.length;
        const scanBytes: Uint8Array = stream.peekBytes(limit);
        const scanLength: number = scanBytes.length - signatureLength;
        if (scanLength <= 0) {
            return false;
        }
        if (backwards) {
            const signatureEnd: number = signatureLength - 1;
            let position: number = scanBytes.length - 1;
            while (position >= signatureEnd) {
                let j: number = 0;
                while (j < signatureLength && scanBytes[position - j] === signature[signatureEnd - j]) {
                    j++;
                }
                if (j >= signatureLength) {
                    stream.position += position - signatureEnd;
                    return true;
                }
                position--;
            }
        } else {
            let position: number = 0;
            while (position <= scanLength) {
                let j: number = 0;
                while (j < signatureLength && scanBytes[position + j] === signature[j]) { // eslint-disable-line
                    j++;
                }
                if (j >= signatureLength) {
                    stream.position += position;
                    return true;
                }
                position++;
            }
        }
        return false;
    }
    /**
     * Performs post-processing for forms and annotations, optionally flattening them.
     *
     * @private
     * @param {boolean} [isFlatten=false] Set `true` to flatten annotations and form fields.
     * @returns {void} nothing.
     */
    _doPostProcess(isFlatten: boolean = false): void {
        this._renderDocumentTemplates(PdfTemplateLayerMode.background);
        this._renderDocumentTemplates(undefined);
        this._doPostProcessOnFormFields(isFlatten);
        this._doPostProcessOnAnnotations(isFlatten);
        if (isFlatten && this._catalog._catalogDictionary.has('OCProperties')) {
            this.layers._flattenAll();
        }
        this._addXmpMetadata();
        this._renderDocumentTemplates(PdfTemplateLayerMode.foreground);
        if (this._attachments) {
            this._attachments._serialize();
        }
    }
    /**
     * Adds XMP metadata stream to the PDF document catalog.
     *
     * @private
     * @returns {void} nothing.
     */
    _addXmpMetadata(): void {
        if (this._xmpMetadata && !this._xmpMetadata._isUpdated) {
            this._xmpMetadata._serializeToStream();
            const xmpStream: _PdfStream = this._xmpMetadata._xmpStream;
            if (xmpStream) {
                if (!xmpStream.dictionary) {
                    const dict: _PdfDictionary = new _PdfDictionary(this._crossReference);
                    dict._updated = true;
                    xmpStream.dictionary = dict;
                }
                xmpStream.dictionary.update('Type', _PdfName.get('Metadata'));
                xmpStream.dictionary.update('Subtype', _PdfName.get('XML'));
                xmpStream._isCompress = false;
                const reference: _PdfReference = this._crossReference._getNextReference();
                this._crossReference._cacheMap.set(reference, xmpStream);
                this._catalog._catalogDictionary.update('Metadata', reference);
                this._crossReference._allowCatalog = true;
                this._xmpMetadata._isUpdated = true;
            }
        }
    }
    /**
     * Renders document templates (headers/footers) onto all pages for the specified layer mode.
     *
     * @private
     * @param {PdfTemplateLayerMode} mode The template layer mode to render (background|foreground|undefined for default).
     * @returns {void} Nothing.
     */
    _renderDocumentTemplates(mode: PdfTemplateLayerMode): void {
        let hasTemplate: boolean = typeof this._template !== 'undefined' && this._template !== null;
        if (!hasTemplate && this._sections) {
            for (const section of this._sections) {
                if (section.template) {
                    hasTemplate = true;
                    break;
                }
            }
        }
        if (!hasTemplate) {
            return;
        }
        for (let i: number = 0; i < this.pageCount; i++) {
            const page: PdfPage = this.getPage(i);
            const pageNumber: number = i + 1;
            const isOddPage: boolean = pageNumber % 2 === 1;
            this._renderPageTemplates(page, isOddPage, mode);
        }
    }
    /**
     * Renders templates for a specific page based on odd/even precedence.
     *
     * @private
     * @param {PdfPage} page The page to render templates on.
     * @param {boolean} isOddPage Whether the page is odd-numbered.
     * @param {PdfTemplateLayerMode | undefined} mode The template layer mode to render (background|foreground|undefined for default).
     * @returns {void} Nothing.
     */
    _renderPageTemplates(page: PdfPage, isOddPage: boolean, mode: PdfTemplateLayerMode): void {
        this._templateRenderingStarted = true;
        const sectionIndex: number = page._getSectionIndex();
        const sides: _TemplateSide[] = [
            _TemplateSide.top,
            _TemplateSide.bottom,
            _TemplateSide.left,
            _TemplateSide.right
        ];
        let pageGraphics: PdfGraphics;
        for (const side of sides) {
            let templateInserted: boolean = false;
            const isLateGraphics: any = typeof page._g !== 'undefined' && page._g !== null && !page._needInitializeGraphics; // eslint-disable-line
            const sectionTemplateInfo: any = // eslint-disable-line
                (sectionIndex >= 0 && sectionIndex < this._sections.length)
                    ? this._getSectionTemplateForSide(this._sections[<number>sectionIndex], side, isOddPage)
                    : null;
            const documentTemplateInfo: any = this._getTemplateForSide(side, isOddPage); // eslint-disable-line
            const templatesToRender: any[] = []; // eslint-disable-line
            if (documentTemplateInfo && documentTemplateInfo.template) {
                templatesToRender.push(documentTemplateInfo);
            }
            if (sectionTemplateInfo && sectionTemplateInfo.template) {
                templatesToRender.push(sectionTemplateInfo);
            }
            for (const templateInfo of templatesToRender) {
                if (!templateInfo || !templateInfo.template) {
                    continue;
                }
                const templateMode: PdfTemplateLayerMode = templateInfo.templateLayerMode;
                const matchesMode: boolean =
                    (typeof templateMode !== 'undefined' && templateMode === mode) ||
                    (typeof templateMode === 'undefined' && mode === undefined);
                if (!matchesMode) {
                    continue;
                }
                const position: Rectangle = this._getTemplateAlignmentPosition(page, templateInfo.documentTemplate,
                                                                               templateInfo.alignment,
                                                                               side,
                                                                               isOddPage
                );
                let direction: string;
                if (typeof templateInfo.alignment === 'undefined') {
                    direction = this._templateSideToString(side);
                }
                const fixNeeded: boolean = isLateGraphics && page._accessedBeforeTemplate &&
                    !page._templatesRendered;
                if (templateMode === PdfTemplateLayerMode.background) {
                    let bgLayer: PdfLayer = this._backgroundLayers.get(page);
                    if (!bgLayer) {
                        bgLayer = this.layers.add('_background');
                        this.layers.move(0, bgLayer);
                        this._backgroundLayers.set(page, bgLayer);
                    }
                    const bgGraphics: PdfGraphics = bgLayer.createGraphics(page);
                    const state: PdfGraphicsState = bgGraphics.save();
                    bgGraphics.setTransparency(0.5);
                    templateInfo.template._draw(bgGraphics, position.x, position.y,
                                                position.width, position.height, direction);
                    bgGraphics.restore(state);
                } else if (templateMode === PdfTemplateLayerMode.foreground) {
                    if (!page._contents || page._contents.length === 0) {
                        page.graphics.save();
                        page.graphics.restore();
                    }
                    this._drawForegroundTemplate(page, templateInfo.template._template, position);
                } else {
                    if (fixNeeded && !templateInserted) {
                        page._templatesRendered = true;
                        templateInserted = true;
                        page._loadContents();
                        if (page._contents && page._contents.length > 0) {
                            const tempStream: _PdfContentStream = new _PdfContentStream([]);
                            const g: PdfGraphics = new PdfGraphics(page.size, tempStream, this._crossReference, page);
                            g._initializeCoordinates();
                            const margins: PdfMargins = page._pageSettings.margins;
                            const bounds: number[] = [margins.left, margins.top,
                                page.size.width - margins.left - margins.right,
                                page.size.height - margins.top - margins.bottom
                            ];
                            g._clipTranslateMargins(bounds);
                            g.translateTransform({ x: position.x, y: 0 });
                            templateInfo.template._draw(g, 0, 0, position.width, position.height, direction);
                            tempStream._bytes = [32, 113, 32, 10,
                                ...tempStream._bytes,
                                32, 81, 32, 10
                            ];
                            const ref: _PdfReference = this._crossReference._getNextReference();
                            this._crossReference._cacheMap.set(ref, tempStream);
                            const insertIndex: number = page._contents.length - 1;
                            page._contents.splice(insertIndex, 0, ref);
                            page._pageDictionary.set('Contents', page._contents);
                            page._pageDictionary._updated = true;
                        }
                    } else {
                        if (!pageGraphics) {
                            pageGraphics = page.graphics;
                        }
                        templateInfo.template._draw(pageGraphics, position.x, position.y,
                                                    position.width, position.height, direction);
                    }
                }
            }
        }
    }
    /**
     * Gets the index of the section that contains the specified page reference.
     *
     * @param {_PdfReference} parentRef - The reference of the page's parent section.
     * @returns {number} The zero-based index of the matching section, or -1 if not found.
     * @private
     */
    _getSectionIndexByPage(parentRef: _PdfReference): number {
        if (!this._sections || this._sections.length === 0) {
            return -1;
        }
        for (let i: number = 0; i < this._sections.length; i++) {
            const section: PdfSection = this._sections[<number>i];
            if (section && section._reference === parentRef) {
                return i;
            }
        }
        return -1;
    }
    /**
     * Renders a `PdfTemplate` into the page contents as a form XObject (foreground).
     * This method creates a content stream that places and scales the template
     * to the provided `bounds`, registers the template as an XObject resource,
     * and appends the resulting content stream to the page contents.
     *
     * @private
     * @param {PdfPage} page The target page to draw the template onto.
     * @param {PdfTemplate} template The template to render as an XObject.
     * @param {Rectangle} bounds The bounds on the page where the template should be drawn.
     * @returns {void} Nothing.
     */
    private _drawForegroundTemplate(page: PdfPage, template: PdfTemplate,
                                    bounds: Rectangle): void {
        const stream: _PdfContentStream = new _PdfContentStream([]);
        const sw: _PdfStreamWriter = new _PdfStreamWriter(stream);
        sw._write('q');
        const matrix: _PdfTransformationMatrix = new _PdfTransformationMatrix();
        matrix._translate(bounds.x, -(bounds.y + bounds.height));
        matrix._scale(
            bounds.width / template._size.width,
            bounds.height / template._size.height
        );
        sw._modifyCtm(matrix);
        let pageResources: _PdfDictionary = page._pageDictionary.get('Resources');
        if (!pageResources) {
            pageResources = new _PdfDictionary(this._crossReference);
            page._pageDictionary.set('Resources', pageResources);
        }
        stream.dictionary.update('Resources', pageResources);
        let xObject: _PdfDictionary = pageResources.get('XObject');
        if (!xObject) {
            xObject = new _PdfDictionary(this._crossReference);
            pageResources.set('XObject', xObject);
        }
        if (!template._key) {
            template._key = _getNewGuidString();
        }
        const key: _PdfName = _PdfName.get(template._key);
        const ref: _PdfReference = this._crossReference._getNextReference();
        this._crossReference._cacheMap.set(ref, template._content);
        xObject.set(key.name, ref);
        sw._executeObject(key);
        sw._write('Q');
        page._loadContents();
        const cref: _PdfReference = this._crossReference._getNextReference();
        this._crossReference._cacheMap.set(cref, stream);
        page._contents.push(cref);
    }
    /**
     * Gets the appropriate template and alignment for the specified side based on odd or even page.
     *
     * @private
     * @param {_TemplateSide} side The template side (top, bottom, left, or right).
     * @param {boolean} isOddPage Whether the current page is odd-numbered.
     * @param {number} sectionIndex The section index to resolve section-specific templates or -1 if not applicable.
     * @returns {Object} The resolved template information, template layer mode and alignment, or null if none is found.
     */
    private _getTemplateForSide(side: _TemplateSide, isOddPage: boolean, sectionIndex: number = -1
    ): { template: any, templateLayerMode: PdfTemplateLayerMode, alignment: PdfTemplateHorizontalAlignment | PdfTemplateVerticalAlignment, // eslint-disable-line
        documentTemplate: PdfDocumentTemplate} { // eslint-disable-line
        const templateKeyMap: Map<_TemplateSide, {
            odd: _PdfDocumentTemplateKey;
            even: _PdfDocumentTemplateKey;
            base: _PdfDocumentTemplateKey;
        }> = new Map([
            [_TemplateSide.top, {
                odd: _PdfDocumentTemplateKey.oddTop,
                even: _PdfDocumentTemplateKey.evenTop,
                base: _PdfDocumentTemplateKey.top
            }],
            [_TemplateSide.bottom, {
                odd: _PdfDocumentTemplateKey.oddBottom,
                even: _PdfDocumentTemplateKey.evenBottom,
                base: _PdfDocumentTemplateKey.bottom
            }],
            [_TemplateSide.left, {
                odd: _PdfDocumentTemplateKey.oddLeft,
                even: _PdfDocumentTemplateKey.evenLeft,
                base: _PdfDocumentTemplateKey.left
            }],
            [_TemplateSide.right, {
                odd: _PdfDocumentTemplateKey.oddRight,
                even: _PdfDocumentTemplateKey.evenRight,
                base: _PdfDocumentTemplateKey.right
            }]
        ]);
        const keys: any = templateKeyMap.get(side); // eslint-disable-line
        if (!keys) {
            return null;
        }
        if (sectionIndex >= 0 && sectionIndex < this._sections.length) {
            const section: PdfSection = this._sections[<number>sectionIndex];
            const sectionTemplateInfo: any = this._getSectionTemplateForSide(section, side, isOddPage); // eslint-disable-line
            if (sectionTemplateInfo) {
                return sectionTemplateInfo;
            }
        }
        const templateKeyToCheck: any = isOddPage ? keys.odd : keys.even; // eslint-disable-line
        const templateObj: any = this._getTemplateByKey(templateKeyToCheck); // eslint-disable-line
        if (templateObj && templateObj.template) {
            return {
                template: templateObj.template,
                templateLayerMode: templateObj.templateLayerMode,
                alignment: templateObj.alignment,
                documentTemplate: this._template
            };
        }
        const baseTemplateObj: any = this._getTemplateByKey(keys.base); // eslint-disable-line
        if (baseTemplateObj && baseTemplateObj.template) {
            return {
                template: baseTemplateObj.template,
                templateLayerMode: baseTemplateObj.templateLayerMode,
                alignment: baseTemplateObj.alignment,
                documentTemplate: this._template
            };
        }
        return null;
    }
    /**
     * Retrieves template object by template key.
     *
     * @private
     * @param {_PdfDocumentTemplateKey} key The template key.
     * @returns {any} The template object or undefined.
     */
    private _getTemplateByKey(key: _PdfDocumentTemplateKey): any { // eslint-disable-line
        if (!this._template) {
            return;
        }
        switch (key) {
        case _PdfDocumentTemplateKey.top:
            return this._template.top;
        case _PdfDocumentTemplateKey.bottom:
            return this._template.bottom;
        case _PdfDocumentTemplateKey.left:
            return this._template.left;
        case _PdfDocumentTemplateKey.right:
            return this._template.right;
        case _PdfDocumentTemplateKey.evenTop:
            return this._template.evenTop;
        case _PdfDocumentTemplateKey.evenBottom:
            return this._template.evenBottom;
        case _PdfDocumentTemplateKey.evenLeft:
            return this._template.evenLeft;
        case _PdfDocumentTemplateKey.evenRight:
            return this._template.evenRight;
        case _PdfDocumentTemplateKey.oddTop:
            return this._template.oddTop;
        case _PdfDocumentTemplateKey.oddBottom:
            return this._template.oddBottom;
        case _PdfDocumentTemplateKey.oddLeft:
            return this._template.oddLeft;
        case _PdfDocumentTemplateKey.oddRight:
            return this._template.oddRight;
        default:
            return undefined;
        }
    }
    /**
     * Gets the appropriate template and alignment for a section.
     *
     * @param {PdfSection} section The section to get the template from.
     * @param {_TemplateSide} side The template side.
     * @param {boolean} isOddPage Whether the page is odd-numbered.
     * @returns {Object} The resolved template info, or null if none is found.
     * @private
     */
    private _getSectionTemplateForSide(section: PdfSection, side: _TemplateSide, isOddPage: boolean): { template: any; alignment: any, // eslint-disable-line
        templateLayerMode?: PdfTemplateLayerMode, documentTemplate: PdfDocumentTemplate } {
        const sectionTemplate: any = section.template; // eslint-disable-line
        const templateKeyMap: Map<_TemplateSide, string> = new Map([
            [_TemplateSide.top, 'top'],
            [_TemplateSide.bottom, 'bottom'],
            [_TemplateSide.left, 'left'],
            [_TemplateSide.right, 'right']
        ]);
        const baseKey: string = templateKeyMap.get(side);
        if (!baseKey) {
            return null;
        }
        const cap: string = baseKey.charAt(0).toUpperCase() + baseKey.slice(1);
        const oddKey: string = 'odd' + cap;
        const evenKey: string = 'even' + cap;
        let templateInfo: any = undefined; // eslint-disable-line
        if (isOddPage && sectionTemplate[<string>oddKey]) {
            templateInfo = sectionTemplate[<string>oddKey];
        } else if (!isOddPage && sectionTemplate[<string>evenKey]) {
            templateInfo = sectionTemplate[<string>evenKey];
        }
        if (!templateInfo && sectionTemplate[<string>baseKey]) {
            templateInfo = sectionTemplate[<string>baseKey];
        }
        if (templateInfo && templateInfo.template) {
            return {template: templateInfo.template,
                alignment: templateInfo.alignment,
                templateLayerMode: templateInfo.templateLayerMode,
                documentTemplate: section.template
            };
        }
        return null;
    }
    /**
     * Gets the alignment position for a template on a page.
     *
     * @private
     * @param {PdfPage} page The target page on which the template will be positioned.
     * @param {PdfDocumentTemplate} documentTemplate The document template containing the template elements.
     * @param {PdfTemplateHorizontalAlignment | PdfTemplateVerticalAlignment | undefined} alignment Specifies the alignment
     * (horizontal or vertical) used to position the template within the page.
     * @param {_TemplateSide} side Specifies the side of the page (such as top, bottom, left, or right)
     * where the template should be placed.
     * @param {boolean} isOddPage Indicates whether the current page is an odd-numbered page,
     * which may affect template placement (e.g., for mirrored layouts).
     * @returns {{ x: number, y: number, width: number, height: number }} An object representing
     * the calculated position (x, y) and dimensions (width, height) of the template.
     */
    _getTemplateAlignmentPosition(page: PdfPage, documentTemplate: PdfDocumentTemplate,
                                  alignment: PdfTemplateHorizontalAlignment | PdfTemplateVerticalAlignment | undefined,
                                  side: _TemplateSide, isOddPage: boolean ): { x: number, y: number, width: number, height: number } {
        let result: Rectangle;
        const baseKey: string = this._templateSideToString(side);
        const cap: string = baseKey.charAt(0).toUpperCase() + baseKey.slice(1);
        const oddKey: keyof PdfDocumentTemplate  = ('odd' + cap) as keyof PdfDocumentTemplate;
        const evenKey: keyof PdfDocumentTemplate = ('even' + cap) as keyof PdfDocumentTemplate;
        const base: keyof PdfDocumentTemplate = baseKey as keyof PdfDocumentTemplate;
        let templateObj: any; // eslint-disable-line
        if (isOddPage && documentTemplate[<keyof PdfDocumentTemplate>oddKey]) {
            templateObj = documentTemplate[<keyof PdfDocumentTemplate>oddKey];
        } else if (!isOddPage && documentTemplate[<keyof PdfDocumentTemplate>evenKey]) {
            templateObj = documentTemplate[<keyof PdfDocumentTemplate>evenKey];
        } else {
            templateObj = documentTemplate[<keyof PdfDocumentTemplate>base];
        }
        if (!templateObj) {
            return { x: 0, y: 0, width: 0, height: 0 };
        }
        const template: PdfPageTemplateElement = templateObj.template;
        if (typeof alignment !== 'undefined' && alignment !== PdfTemplateVerticalAlignment.none &&
            alignment !== PdfTemplateHorizontalAlignment.none) {
            result = this._getAlignmentBounds(side, template, page, alignment);
        } else {
            const direction: string = this._templateSideToString(side);
            result = this._getTemplateDockBounds(page, template, direction);
        }
        return result;
    }
    /**
     * Gets alignment bounds for a template.
     *
     * @private
     * @param {_TemplateSide} side The template side.
     * @param {PdfPageTemplateElement} template The template element.
     * @param {PdfPage} page The page.
     * @param {PdfTemplateHorizontalAlignment | PdfTemplateVerticalAlignment | undefined} alignment The alignment.
     * @returns {Rectangle} The alignment bounds.
     */
    _getAlignmentBounds(side: _TemplateSide,
                        template: PdfPageTemplateElement, page: PdfPage,
                        alignment: PdfTemplateHorizontalAlignment | PdfTemplateVerticalAlignment | undefined): Rectangle {
        const alignStyle: _PdfAlignmentStyle = this._mapTemplateAlignmentStyle(side, alignment);
        return this._getTemplateAlignmentBounds(template,
                                                page, alignStyle, side
        );
    }
    /**
     * Converts template side enum to string for legacy compatibility.
     *
     * @private
     * @param {_TemplateSide} side The template side enum.
     * @returns {string} The side as string ('top', 'bottom', 'left', 'right').
     */
    private _templateSideToString(side: _TemplateSide): string {
        switch (side) {
        case _TemplateSide.top:
            return 'top';
        case _TemplateSide.bottom:
            return 'bottom';
        case _TemplateSide.left:
            return 'left';
        case _TemplateSide.right:
            return 'right';
        default:
            return 'top';
        }
    }
    /**
     * Normalizes a document template key or template side into its corresponding
     * base template side (Top, Bottom, Left, or Right).
     *
     * @private
     * @param {_PdfDocumentTemplateKey | _TemplateSide} key
     * The document template key or template side to normalize.
     * @returns {_TemplateSide} The normalized base template side.
     */
    private _normalizeTemplateSide( key: _PdfDocumentTemplateKey | _TemplateSide ): _TemplateSide {
        if (key === _TemplateSide.top ||
            key === _TemplateSide.bottom ||
            key === _TemplateSide.left ||
            key === _TemplateSide.right) {
            return key;
        }
        switch (key) {
        case _PdfDocumentTemplateKey.top:
        case _PdfDocumentTemplateKey.evenTop:
        case _PdfDocumentTemplateKey.oddTop:
            return _TemplateSide.top;
        case _PdfDocumentTemplateKey.bottom:
        case _PdfDocumentTemplateKey.evenBottom:
        case _PdfDocumentTemplateKey.oddBottom:
            return _TemplateSide.bottom;
        case _PdfDocumentTemplateKey.left:
        case _PdfDocumentTemplateKey.evenLeft:
        case _PdfDocumentTemplateKey.oddLeft:
            return _TemplateSide.left;
        case _PdfDocumentTemplateKey.right:
        case _PdfDocumentTemplateKey.evenRight:
        case _PdfDocumentTemplateKey.oddRight:
        default:
            return _TemplateSide.right;
        }
    }
    /**
     * Resolves the effective template alignment style based on the document template key
     * (including odd/even variants) and the specified horizontal or vertical alignment.
     *
     * @private
     * @param {_PdfDocumentTemplateKey | _TemplateSide} templateKey
     * The document template key or normalized template side used to determine alignment context.
     * @param {PdfTemplateHorizontalAlignment | PdfTemplateVerticalAlignment} alignment
     * The alignment value applied to the template.
     * @returns {_PdfAlignmentStyle} The resolved alignment style for positioning the template.
     */
    private _mapTemplateAlignmentStyle(
        templateKey: _PdfDocumentTemplateKey | _TemplateSide,
        alignment: PdfTemplateHorizontalAlignment | PdfTemplateVerticalAlignment): _PdfAlignmentStyle {
        const side: _TemplateSide = this._normalizeTemplateSide(templateKey);
        if (typeof alignment === 'undefined' ||
            alignment === PdfTemplateHorizontalAlignment.none ||
            alignment === PdfTemplateVerticalAlignment.none) {
            switch (side) {
            case _TemplateSide.top:
            case _TemplateSide.left:
                return _PdfAlignmentStyle.topLeft;
            case _TemplateSide.bottom:
                return _PdfAlignmentStyle.bottomLeft;
            case _TemplateSide.right:
                return _PdfAlignmentStyle.topRight;
            }
        }
        if (side === _TemplateSide.top || side === _TemplateSide.bottom) {
            const isTop: boolean = side === _TemplateSide.top;
            switch (alignment) {
            case PdfTemplateHorizontalAlignment.center:
                return isTop
                    ? _PdfAlignmentStyle.topCenter
                    : _PdfAlignmentStyle.bottomCenter;
            case PdfTemplateHorizontalAlignment.right:
                return isTop
                    ? _PdfAlignmentStyle.topRight
                    : _PdfAlignmentStyle.bottomRight;
            case PdfTemplateHorizontalAlignment.left:
            default:
                return isTop
                    ? _PdfAlignmentStyle.topLeft
                    : _PdfAlignmentStyle.bottomLeft;
            }
        }
        if (side === _TemplateSide.left || side === _TemplateSide.right) {
            const isLeft: boolean = side === _TemplateSide.left;
            switch (alignment) {
            case PdfTemplateVerticalAlignment.middle:
                return isLeft
                    ? _PdfAlignmentStyle.middleLeft
                    : _PdfAlignmentStyle.middleRight;
            case PdfTemplateVerticalAlignment.bottom:
                return isLeft
                    ? _PdfAlignmentStyle.bottomLeft
                    : _PdfAlignmentStyle.bottomRight;
            case PdfTemplateVerticalAlignment.top:
            default:
                return isLeft
                    ? _PdfAlignmentStyle.topLeft
                    : _PdfAlignmentStyle.topRight;
            }
        }
        return _PdfAlignmentStyle.topLeft;
    }
    /**
     * Gets the template alignment bounds based on alignment style.
     *
     * @private
     * @param {PdfPageTemplateElement} template The template element.
     * @param {PdfPage} page The page.
     * @param {_PdfAlignmentStyle} alignmentStyle The alignment style enum.
     * @param {_TemplateSide} [side] Optional template side for context-specific positioning.
     * @returns {Rectangle} The alignment bounds.
     */
    _getTemplateAlignmentBounds(template: PdfPageTemplateElement, page: PdfPage,
                                alignmentStyle: _PdfAlignmentStyle, side?: _TemplateSide): Rectangle {
        const result: Rectangle = template._bounds;
        let actualBounds: number[];
        if (page._isNew) {
            actualBounds = page._getActualTemplateBounds(page._pageSettings);
        }
        if (actualBounds && actualBounds.length > 0) {
            let x: number = template._bounds.x;
            let y: number = template._bounds.y;
            switch (alignmentStyle) {
            case _PdfAlignmentStyle.topLeft:
                x = -actualBounds[0];
                y = (side === _TemplateSide.top) ? -actualBounds[1] : 0;
                break;
            case _PdfAlignmentStyle.topCenter:
                x = (actualBounds[2] - template._bounds.width) / 2;
                y = -actualBounds[1];
                break;
            case _PdfAlignmentStyle.topRight:
                x = actualBounds[2] + this._getRightIndentWidth(page, false) - template._bounds.width;
                y = (side === _TemplateSide.top) ? -actualBounds[1] : 0;
                break;
            case _PdfAlignmentStyle.middleLeft:
                x = -actualBounds[0];
                y = (actualBounds[3] - template._bounds.height) / 2;
                break;
            case _PdfAlignmentStyle.middleCenter:
                x = (actualBounds[2] - template._bounds.width) / 2;
                y = (actualBounds[3] - template._bounds.height) / 2;
                break;
            case _PdfAlignmentStyle.middleRight:
                x = actualBounds[2] + this._getRightIndentWidth(page, false) - template._bounds.width;
                y = (actualBounds[3] - template._bounds.height) / 2;
                break;
            case _PdfAlignmentStyle.bottomLeft:
                x = -actualBounds[0];
                y = (side === _TemplateSide.bottom)
                    ? actualBounds[3] + this._getBottomIndentHeight(page, false) - template._bounds.height
                    : actualBounds[3] - template._bounds.height;
                break;
            case _PdfAlignmentStyle.bottomCenter:
                x = (actualBounds[2] - template._bounds.width) / 2;
                y = actualBounds[3] + this._getBottomIndentHeight(page, false) - template._bounds.height;
                break;
            case _PdfAlignmentStyle.bottomRight:
                x = actualBounds[2] + this._getRightIndentWidth(page, false) - template._bounds.width;
                y = (side === _TemplateSide.bottom)
                    ? actualBounds[3] + this._getBottomIndentHeight(page, false) - template._bounds.height
                    : actualBounds[3] - template._bounds.height;
                break;
            }
            result.x = x;
            result.y = y;
        }
        return result;
    }
    /**
     * Checks if a template should not reserve space (background or foreground templates).
     *
     * @param {PdfTemplateLayerMode} templateLayerMode Template layer mode.
     * @returns {boolean} True if the template should not reserve space.
     * @private
     */
    private _isNonReservingTemplate(templateLayerMode?: PdfTemplateLayerMode): boolean {
        if (typeof templateLayerMode === 'undefined') {
            return false;
        }
        return templateLayerMode === PdfTemplateLayerMode.background || templateLayerMode === PdfTemplateLayerMode.foreground;
    }
    /**
     * Calculates the left indent width reserved by page templates and optional page margins.
     *
     * @private
     * @param {PdfPage} page The page to compute the left indent for.
     * @param {boolean} includeMargins If true, include the page left margin in the returned width.
     * @returns {number} The total left indent width (in points).
     */
    _getLeftIndentWidth(page: PdfPage, includeMargins: boolean): number {
        let value: number = 0;
        if (includeMargins) {
            value += page._pageSettings.margins.left;
        }
        const templates: PdfDocumentTemplate = page._crossReference._document.template;
        if (templates) {
            const pageIndex: number = page._pageIndex ? page._pageIndex : 0;
            const isEven: boolean = ((pageIndex + 1) % 2) === 0;
            const widths: number[] = [];
            if (templates.left && !this._isNonReservingTemplate(templates.left.templateLayerMode)) {
                widths.push(templates.left.template._bounds.width);
            }
            if (isEven && templates.evenLeft && !this._isNonReservingTemplate(templates.evenLeft.templateLayerMode)) {
                widths.push(templates.evenLeft.template._bounds.width);
            }
            if (!isEven && templates.oddLeft && !this._isNonReservingTemplate(templates.oddLeft.templateLayerMode)) {
                widths.push(templates.oddLeft.template._bounds.width);
            }
            if (widths.length > 0) {
                value += Math.max(...widths);
            }
        }
        return value;
    }
    /**
     * Calculates the top indent height reserved by page templates and optional page margins.
     *
     * @private
     * @param {PdfPage} page The page to compute the top indent for.
     * @param {boolean} includeMargins If true, include the page top margin in the returned height.
     * @returns {number} The total top indent height (in points).
     */
    _getTopIndentHeight(page: PdfPage, includeMargins: boolean): number {
        let value: number = 0;
        if (includeMargins) {
            value += page._pageSettings.margins.top;
        }
        const templates: PdfDocumentTemplate = page._crossReference._document.template;
        if (templates) {
            const pageIndex: number = page._pageIndex ? page._pageIndex : 0;
            const isEven: boolean = ((pageIndex + 1) % 2) === 0;
            const heights: number[] = [];
            if (templates.top && !this._isNonReservingTemplate(templates.top.templateLayerMode)) {
                heights.push(templates.top.template._bounds.height);
            }
            if (isEven && templates.evenTop && !this._isNonReservingTemplate(templates.evenTop.templateLayerMode)) {
                heights.push(templates.evenTop.template._bounds.height);
            }
            if (!isEven && templates.oddTop && !this._isNonReservingTemplate(templates.oddTop.templateLayerMode)) {
                heights.push(templates.oddTop.template._bounds.height);
            }
            if (heights.length > 0) {
                value += Math.max(...heights);
            }
        }
        return value;
    }
    /**
     * Calculates the right indent width reserved by page templates and optional page margins.
     *
     * @private
     * @param {PdfPage} page The page to compute the right indent for.
     * @param {boolean} includeMargins If true, include the page right margin in the returned width.
     * @returns {number} The total right indent width (in points).
     */
    _getRightIndentWidth(page: PdfPage, includeMargins: boolean): number {
        let value: number = 0;
        if (includeMargins) {
            value += page._pageSettings.margins.right;
        }
        const templates: PdfDocumentTemplate = page._crossReference._document.template;
        if (templates) {
            const pageIndex: number = page._pageIndex ? page._pageIndex : 0;
            const isEven: boolean = ((pageIndex + 1) % 2) === 0;
            const widths: number[] = [];
            if (templates.right && !this._isNonReservingTemplate(templates.right.templateLayerMode)) {
                widths.push(templates.right.template._bounds.width);
            }
            if (isEven && templates.evenRight && !this._isNonReservingTemplate(templates.evenRight.templateLayerMode)) {
                widths.push(templates.evenRight.template._bounds.width);
            }
            if (!isEven && templates.oddRight && !this._isNonReservingTemplate(templates.oddRight.templateLayerMode)) {
                widths.push(templates.oddRight.template._bounds.width);
            }
            if (widths.length > 0) {
                value += Math.max(...widths);
            }
        }
        return value;
    }
    /**
     * Calculates the bottom indent height reserved by page templates and optional page margins.
     *
     * @private
     * @param {PdfPage} page The page to compute the bottom indent for.
     * @param {boolean} includeMargins If true, include the page bottom margin in the returned height.
     * @returns {number} The total bottom indent height (in points).
     */
    _getBottomIndentHeight(page: PdfPage, includeMargins: boolean): number {
        let value: number = 0;
        if (includeMargins) {
            value += page._pageSettings.margins.bottom;
        }
        const templates: PdfDocumentTemplate = page._crossReference._document.template;
        if (templates) {
            const pageIndex: number = page._pageIndex ? page._pageIndex : 0;
            const isEven: boolean = ((pageIndex + 1) % 2) === 0;
            const heights: number[] = [];
            if (templates.bottom && !this._isNonReservingTemplate(templates.bottom.templateLayerMode)) {
                heights.push(templates.bottom.template._bounds.height);
            }
            if (isEven && templates.evenBottom && !this._isNonReservingTemplate(templates.evenBottom.templateLayerMode)) {
                heights.push(templates.evenBottom.template._bounds.height);
            }
            if (!isEven && templates.oddBottom && !this._isNonReservingTemplate(templates.oddBottom.templateLayerMode)) {
                heights.push(templates.oddBottom.template._bounds.height);
            }
            if (heights.length > 0) {
                value += Math.max(...heights);
            }
        }
        return value;
    }
    /**
     * Calculates the docking bounds for a page template based on the specified dock position.
     *
     * @private
     * @param {PdfPage} page The page on which the template is being positioned.
     * @param {PdfPageTemplateElement} template The template element to dock.
     * @param {string} dock The dock position applied to the template ('left', 'top', 'right', or 'bottom').
     * @returns {Rectangle} The calculated bounds of the docked template.
     */
    _getTemplateDockBounds(page: PdfPage, template: PdfPageTemplateElement, dock: string): Rectangle {
        let result: Rectangle = template._bounds;
        let actualBounds: number[];
        let actualSize: number[];
        if (page._isNew) {
            actualBounds = page._getActualTemplateBounds(page._pageSettings);
            actualSize = page._pageSettings._getActualSize();
        }
        if (actualBounds && actualBounds.length > 0 && actualSize && actualSize.length > 0) {
            let x: number = template._bounds.x;
            let y: number = template._bounds.y;
            let width: number = template._bounds.width;
            let height: number = template._bounds.height;
            const topIndent: number = this._getTopIndentHeight(page, false);
            const bottomIndent: number = this._getBottomIndentHeight(page, false);
            switch (dock) {
            case 'left':
                x = -actualBounds[0];
                y = topIndent > 0 ? topIndent : 0;
                width = template._bounds.width;
                height = actualBounds[3] - topIndent - bottomIndent;
                break;
            case 'top':
                x = -actualBounds[0];
                y = -actualBounds[1];
                width = actualSize[0];
                height = template._bounds.height;
                if (actualBounds[3] < 0) {
                    y = -actualBounds[1] + actualSize[1];
                }
                break;
            case 'right':
                x = actualBounds[2] + this._getRightIndentWidth(page, false) - template._bounds.width;
                y = topIndent > 0 ? topIndent : 0;
                width = template._bounds.width;
                height = actualBounds[3] - topIndent - bottomIndent;
                break;
            case 'bottom':
                x = -actualBounds[0];
                y = actualBounds[3] + this._getBottomIndentHeight(page, false) - template._bounds.height;
                width = actualSize[0];
                height = template._bounds.height;
                if (actualBounds[3] < 0) {
                    y -= actualSize[1];
                }
                break;
            }
            result = { x, y, width, height };
        }
        return result;
    }
    /**
     * Finalizes form fields, optionally flattening and updating appearance flags.
     *
     * @private
     * @param {boolean} [isFlatten=false] Set `true` to flatten form fields.
     * @returns {void} nothing.
     */
    _doPostProcessOnFormFields(isFlatten: boolean = false) : void {
        if (this._catalog._catalogDictionary.has('AcroForm')) {
            this.form._doPostProcess(isFlatten);
            this.form._requiresPostProcessing = false;
            if (isFlatten) {
                const formObject: _PdfReference | _PdfDictionary = this._catalog._catalogDictionary.getRaw('AcroForm');
                const dictionary: _PdfDictionary = new _PdfDictionary(this._crossReference);
                dictionary._updated = true;
                if (formObject instanceof _PdfReference) {
                    this._crossReference._cacheMap.set(formObject, dictionary);
                } else {
                    this.form._dictionary = dictionary;
                    this._crossReference._allowCatalog = true;
                }
                this.form._clear();
            }
            if (this.form._isDefaultAppearance) {
                this.form._dictionary.update('NeedAppearances', this.form._isDefaultAppearance);
            } else if (!this.form._isDefaultAppearance && this.form._dictionary.has('NeedAppearances') && this.form._isNeedAppearances) {
                this.form._dictionary.update('NeedAppearances', false);
            } else if (!this.form._isDefaultAppearance && this.form._dictionary.has('NeedAppearances')) {
                this.form._dictionary.update('NeedAppearances', this.form.needAppearances);
            }
        }
    }
    /**
     * Finalizes annotations for all pages, optionally flattening them.
     *
     * @private
     * @param {boolean} [isFlatten=false] Set `true` to flatten annotations.
     * @returns {void} nothing.
     */
    _doPostProcessOnAnnotations(isFlatten: boolean = false): void {
        for (let i: number = 0; i < this.pageCount; i++) {
            const page: PdfPage = this.getPage(i);
            page.annotations._isExport = this._isExport;
            page.annotations._doPostProcess(isFlatten);
            if (isFlatten) {
                if (page._pageDictionary.has('Annots')) {
                    delete page._pageDictionary._map.Annots;
                    page._pageDictionary._updated = true;
                }
                page.annotations._clear();
            }
        }
    }
    /**
     * Adds the evaluation watermark text to all pages when license validation fails.
     *
     * @private
     * @returns {void} nothing.
     */
    _addWatermarkText(): void {
        for (let i: number = 0; i < this.pageCount; i++) {
            this._addLincenseWaterMark(this.getPage(i), i === 0, i === this.pageCount - 1);
        }
    }
    /**
     * Add license watermark on the page.
     *
     * @private
     * @param { PdfPage } page PDF-page.
     * @param { boolean } isFirstPage It denotes it is a first page or not.
     * @param { boolean } isLastPage It denotes it is a last page or not.
     * @returns { void } Returns void
     */
    private _addLincenseWaterMark(page: PdfPage, isFirstPage: boolean, isLastPage: boolean): void {
        const diagonalText: string = 'Created with a trial version of Syncfusion PDF library.';
        const formatCenter: PdfStringFormat = new PdfStringFormat(PdfTextAlignment.center, PdfVerticalAlignment.middle);
        let fontSize: number = 14;
        const graphics: PdfGraphics = page.graphics;
        const clientSize: Size = graphics.clientSize;
        if (page.size.width < 400) {
            fontSize = page.size.width * 0.035;
        }
        const font: PdfStandardFont = new PdfStandardFont(PdfFontFamily.helvetica, fontSize, PdfFontStyle.regular);
        if (isFirstPage) {
            this._drawWatermarkOnPage(page, font, graphics, false);
        } else if (isLastPage) {
            this._drawWatermarkOnPage(page, font, graphics, true);
        }
        const textSize: Size = font.measureString(diagonalText, clientSize.width);
        const centerX: number = clientSize.width / 2;
        const centerY: number = clientSize.height / 2;
        graphics.save();
        if (!page._isNew && (page.rotation === PdfRotationAngle.angle90)) {
            graphics.translateTransform({ x: centerY, y: centerX });
        } else {
            graphics.translateTransform({ x: centerX, y: centerY });
        }
        graphics.setTransparency(0.5);
        if (page._isNew) {
            switch (page.rotation) {
            case PdfRotationAngle.angle90:
                graphics.rotateTransform(-135);
                break;
            case PdfRotationAngle.angle180:
                graphics.rotateTransform(-225);
                break;
            case PdfRotationAngle.angle270:
                graphics.rotateTransform(-315);
                break;
            default:
                graphics.rotateTransform(-45);
                break;
            }
        } else {
            graphics.rotateTransform(-45);
        }
        const x: number = textSize.width / 2;
        const y: number = textSize.height / 2;
        const x1: number = centerX - x;
        graphics.drawString(
            diagonalText,
            font,
            { x: -x, y: -(y / 2), width: clientSize.width - (x1 + x1), height: textSize.height },
            new PdfBrush({ r: 255, g: 0, b: 0 }),
            formatCenter
        );
        graphics.restore();
        graphics.restore();
    }
    /**
     * Draw the license message in the header or footer of the page.
     *
     * @private
     * @param { PdfPage } page PDF-page.
     * @param { PdfStandardFont } font It denotes the font for the text added.
     * @param { PdfGraphics } graphics It denotes the graphis of the page.
     * @param { boolean } isLastPage It denotes it is a last page or not.
     * @returns {void} Returns void.
     */
    private _drawWatermarkOnPage(page: PdfPage, font: PdfStandardFont, graphics: PdfGraphics, isLastPage: boolean): void {
        const rotation: PdfRotationAngle = page.rotation;
        const isRotated: boolean = rotation !== PdfRotationAngle.angle0;
        const isSideways: boolean = rotation === PdfRotationAngle.angle90 || rotation === PdfRotationAngle.angle270;
        const pageSize: Size = !page._isNew && isRotated ? page.size : graphics.clientSize;
        // Size of the page as the reader sees it. The message is laid out in this space and then mapped to the page.
        const width: number = isSideways ? pageSize.height : pageSize.width;
        const height: number = isSideways ? pageSize.width : pageSize.height;
        const left: number = Math.min(40, width / 8);
        const top: number = Math.min(10, height / 8);
        const availableWidth: number = width - left * 1.75;
        const segments: _LicenseMessagePart[] = this._parseLicenseMessage(this._getLicenseMessage());
        let messageFont: PdfStandardFont = font;
        let runs: _LicenseMessagePart[] = this._layoutLicenseMessage(segments, messageFont, availableWidth);
        while (!this._isLicenseMessageFit(runs, messageFont, availableWidth, height - top * 2) && messageFont.size > 0.5) {
            messageFont = new PdfStandardFont(PdfFontFamily.helvetica, messageFont.size * 0.95, PdfFontStyle.regular);
            runs = this._layoutLicenseMessage(segments, messageFont, availableWidth);
        }
        const lineHeight: number = messageFont._getHeight();
        const lineCount: number = runs[runs.length - 1].line + 1;
        const startY: number = isLastPage ? height - top - lineCount * lineHeight : top;
        const redBrush: PdfBrush = new PdfBrush({ r: 255, g: 0, b: 0 });
        const blueBrush: PdfBrush = new PdfBrush({ r: 0, g: 0, b: 255 });
        const needsTransform: boolean = page._isNew && isRotated;
        if (needsTransform) {
            graphics.save();
            graphics.rotateTransform(-90 * rotation);
        }
        // A new page is rotated around its origin, so the drawing position moves back by the visible page size.
        const offsetX: number = needsTransform && rotation !== PdfRotationAngle.angle270 ? width : 0;
        const offsetY: number = needsTransform && rotation !== PdfRotationAngle.angle90 ? height : 0;
        runs.forEach((run: _LicenseMessagePart) => {
            const bounds: Rectangle = { x: left + run.x, y: startY + run.line * lineHeight, width: run.width, height: lineHeight };
            const format: PdfStringFormat = new PdfStringFormat();
            format.measureTrailingSpaces = true;
            graphics.drawString(
                run.text,
                messageFont,
                { x: bounds.x - offsetX, y: bounds.y - offsetY, width: bounds.width, height: bounds.height },
                run.url ? blueBrush : redBrush,
                format
            );
            if (run.url) {
                this._addLicenseLink(page, this._getUnrotatedBounds(bounds, rotation, width, height), run.url);
            }
        });
        if (needsTransform) {
            graphics.restore();
        } else {
            graphics.save();
        }
    }
    /**
     * Gets the license message to print. Messages outside the known license states use the invalid key message.
     *
     * @private
     * @returns {string} License message, which can contain HTML links.
     */
    private _getLicenseMessage(): string {
        const knownPhrases: string[] = [
            'No valid Syncfusion license key has been registered',
            'license key has expired',
            'is invalid for the currently installed version',
            'license key is not compatible with this platform',
            'The registered Syncfusion license key is invalid'
        ];
        if (knownPhrases.some((phrase: string) => licenseErrorMessage.indexOf(phrase) !== -1)) {
            return licenseErrorMessage;
        }
        return 'The registered Syncfusion license key is invalid. Please verify that you have entered the correct license key ' +
            'or claim a new license key, <a href="https://www.syncfusion.com/account/claim-license-key">click here</a>. Refer to the ' +
            '<a href="https://ej2.syncfusion.com/documentation/licensing/license-key-registration">help topic</a> for more information.';
    }
    /**
     * Splits the license message into plain text and link parts. HTML tags are removed and entities are decoded.
     *
     * @private
     * @param {string} message License message.
     * @returns {_LicenseMessagePart[]} Parts in reading order.
     */
    private _parseLicenseMessage(message: string): _LicenseMessagePart[] {
        const linkPattern: RegExp = /<a\s[^>]*?href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>(.*?)<\/a>/gi;
        const decode: (value: string) => string = (value: string): string => value.replace(/<\/?[a-z][^>]*>/gi, '')
            .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'')
            .replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&');
        const source: string = message.replace(/##AccountURL/g, 'https://www.syncfusion.com/account/claim-license-key')
            .replace(/[ \t\r\n]+/g, ' ');
        const parts: _LicenseMessagePart[] = [];
        let position: number = 0;
        let match: RegExpExecArray = linkPattern.exec(source);
        while (match !== null) {
            parts.push({ text: decode(source.substring(position, match.index)), url: '', x: 0, width: 0, line: 0 });
            parts.push({ text: decode(match[3]), url: decode(match[1] || match[2] || ''), x: 0, width: 0, line: 0 });
            position = linkPattern.lastIndex;
            match = linkPattern.exec(source);
        }
        parts.push({ text: decode(source.substring(position)), url: '', x: 0, width: 0, line: 0 });
        return parts;
    }
    /**
     * Arranges the message parts into lines. Each result is a piece of one color on one line.
     *
     * @private
     * @param {_LicenseMessagePart[]} segments Parsed message parts.
     * @param {PdfStandardFont} font Font of the message.
     * @param {number} availableWidth Width available for a line.
     * @returns {_LicenseMessagePart[]} Pieces to draw, with the position from the start of the message.
     */
    private _layoutLicenseMessage(segments: _LicenseMessagePart[], font: PdfStandardFont, availableWidth: number): _LicenseMessagePart[] {
        // Each unit holds the pieces that cannot be separated, such as a link and the period after it.
        const units: _LicenseMessagePart[][] = [[]];
        segments.forEach((segment: _LicenseMessagePart, index: number) => {
            const isWholeLink: boolean = segment.url !== '' && font.getLineWidth(segment.text, null) <= availableWidth;
            const words: string[] = isWholeLink ? [segment.text] : segment.text.split(' ');
            words.forEach((word: string, wordIndex: number) => {
                if (wordIndex > 0) {
                    units.push([]);
                }
                if (word !== '') {
                    // The line holds the segment index until the piece is placed.
                    units[units.length - 1].push({ text: word, url: segment.url, x: 0, width: font.getLineWidth(word, null), line: index });
                }
            });
        });
        const format: PdfStringFormat = new PdfStringFormat();
        format.measureTrailingSpaces = true;
        const spaceWidth: number = font.getLineWidth(' ', format);
        const runs: _LicenseMessagePart[] = [];
        let line: number = 0;
        let x: number = 0;
        let lastSegment: number = -1;
        units.filter((unit: _LicenseMessagePart[]) => unit.length > 0).forEach((unit: _LicenseMessagePart[]) => {
            const unitWidth: number = unit.reduce((total: number, piece: _LicenseMessagePart) => total + piece.width, 0);
            let separator: string = x > 0 ? ' ' : '';
            if (x > 0 && x + spaceWidth + unitWidth > availableWidth) {
                line++;
                x = 0;
                separator = '';
                lastSegment = -1;
            }
            unit.forEach((piece: _LicenseMessagePart) => {
                x += separator ? spaceWidth : 0;
                if (piece.line === lastSegment) {
                    const last: _LicenseMessagePart = runs[runs.length - 1];
                    last.text += separator + piece.text;
                    last.width = x + piece.width - last.x;
                } else {
                    runs.push({ text: piece.text, url: piece.url, x: x, width: piece.width, line: line });
                }
                x += piece.width;
                lastSegment = piece.line;
                separator = '';
            });
        });
        return runs;
    }
    /**
     * Checks whether the arranged license message fits in the available area.
     *
     * @private
     * @param {_LicenseMessagePart[]} runs Pieces to draw.
     * @param {PdfStandardFont} font Font of the message.
     * @param {number} width Available width.
     * @param {number} height Available height.
     * @returns {boolean} True if the message fits.
     */
    private _isLicenseMessageFit(runs: _LicenseMessagePart[], font: PdfStandardFont, width: number, height: number): boolean {
        return (runs[runs.length - 1].line + 1) * font._getHeight() <= height &&
            runs.every((run: _LicenseMessagePart) => run.x + run.width <= width);
    }
    /**
     * Converts bounds on the page as the reader sees it to bounds on the unrotated page.
     *
     * @private
     * @param {Rectangle} bounds Bounds on the visible page.
     * @param {PdfRotationAngle} rotation Page rotation.
     * @param {number} width Width of the visible page.
     * @param {number} height Height of the visible page.
     * @returns {Rectangle} Bounds on the unrotated page.
     */
    private _getUnrotatedBounds(bounds: Rectangle, rotation: PdfRotationAngle, width: number, height: number): Rectangle {
        const right: number = width - bounds.x - bounds.width;
        const bottom: number = height - bounds.y - bounds.height;
        switch (rotation) {
        case PdfRotationAngle.angle90:
            return { x: bounds.y, y: right, width: bounds.height, height: bounds.width };
        case PdfRotationAngle.angle180:
            return { x: right, y: bottom, width: bounds.width, height: bounds.height };
        case PdfRotationAngle.angle270:
            return { x: bottom, y: bounds.x, width: bounds.height, height: bounds.width };
        default:
            return bounds;
        }
    }
    /**
     * Adds a link without a visible border over a license message link.
     *
     * @private
     * @param {PdfPage} page Page that contains the message.
     * @param {Rectangle} bounds Bounds of the link.
     * @param {string} url Link target.
     * @returns {void} nothing.
     */
    private _addLicenseLink(page: PdfPage, bounds: Rectangle, url: string): void {
        const linkAnnotation: PdfUriAnnotation = new PdfUriAnnotation(bounds, url);
        linkAnnotation.border.width = 0;
        linkAnnotation.border.hRadius = 0;
        linkAnnotation.border.vRadius = 0;
        page.annotations.add(linkAnnotation);
        linkAnnotation._doPostProcess();
    }
    /**
     * Import the pages specified by the start and end index into the current document's pages collection.
     *
     * ```typescript
     * // Load an existing PDF document
     * let destination: PdfDocument = new PdfDocument(data1);
     * // Load another existing PDF document
     * let sourceDocument: PdfDocument = new PdfDocument(data2);
     * // Import 5 pages from page index 2 to 6 into the destination document.
     * destination.importPageRange(sourceDocument, 2, 6);
     * // Save the output PDF
     * destination.save('Output.pdf');
     * // Destroy the documents
     * destination.destroy();
     * sourceDocument.destroy();
     * ```
     *
     * @param {PdfDocument} sourceDocument PDF document to get pages to import.
     * @param {number} startIndex Start page index. The default value is 0.
     * @param {number} endIndex End page index. The default value is the index of the last page in the source document.
     * @remarks The source document must be disposed of after the destination document is saved during the import function.
     */
    public importPageRange(sourceDocument: PdfDocument, startIndex: number, endIndex: number): void
    /**
     * Import the pages specified by start and end index into the current document's pages collection.
     *
     * ```typescript
     * // Load an existing PDF document
     * let destination: PdfDocument = new PdfDocument(data1);
     * // Load another existing PDF document
     * let sourceDocument: PdfDocument = new PdfDocument(data2);
     * // Options to customize the support of import PDF pages.
     * let options: PdfPageImportOptions = new PdfPageImportOptions();
     * // Sets the target page index to import
     * options.targetIndex = 3;
     * // Import 5 pages from page index 2 to 6 into the destination document and insert them at index 3.
     * destination.importPageRange(sourceDocument, 2, 6, options);
     * // Save the output PDF
     * destination.save('Output.pdf');
     * // Destroy the documents
     * destination.destroy();
     * sourceDocument.destroy();
     * ```
     *
     * @param {PdfDocument} sourceDocument PDF document to get pages to import.
     * @param {number} startIndex Start page index. The default value is 0.
     * @param {number} endIndex End page index. The default value is the index of the last page in the source document.
     * @param {PdfPageImportOptions} options Options to customize the support of import PDF pages.
     * @remarks The source document must be disposed of after the destination document is saved during the import function.
     */
    public importPageRange(sourceDocument: PdfDocument, startIndex: number, endIndex: number, options?: PdfPageImportOptions): void
    public importPageRange(sourceDocument: PdfDocument, startIndex: number, endIndex: number, options?: PdfPageImportOptions): void {
        if (startIndex > endIndex || startIndex >= sourceDocument.pageCount) {
            throw new Error('The start index is greater then the end index, which might indicate the error in the program.');
        }
        this._importPages(sourceDocument, startIndex, endIndex, options);
    }
    /**
     * Imports pages from the specified source document into this document.
     *
     * @private
     * @param {PdfDocument} sourceDocument - The source PDF document to import pages from.
     * @param {number} startIndex - The starting page index in the source document.
     * @param {number} endIndex - The ending page index in the source document.
     * @param {PdfPageImportOptions} [options] - Optional settings that control import behavior.
     * @returns {void} nothing.
     */
    _importPages(sourceDocument: PdfDocument, startIndex: number, endIndex: number, options?: PdfPageImportOptions): void {
        initializeTelemetryFeature('MergePDF', 'PDFLibrary');
        let sourceOCProperties: _PdfDictionary;
        let correspondancePagecount: number = 0;
        let ocProperties : _PdfDictionary;
        if (typeof options !== 'undefined' && typeof options.targetIndex === 'number') {
            if (options.targetIndex > this.pageCount) {
                throw new Error('The target index is out of range.');
            }
            this._targetIndex = options.targetIndex;
        }
        const pageReference: Map<_PdfDictionary, PdfPage> = new Map<_PdfDictionary, PdfPage>();
        if (!this._isDuplicatePage) {
            const start: number = Math.max(0, startIndex);
            const end: number = Math.min(endIndex, sourceDocument.pageCount - 1);
            for (let index: number = start; index <= end; index++) {
                const srcPage: PdfPage = sourceDocument.getPage(index);
                pageReference.set(srcPage._pageDictionary, null);
            }
        }
        let helper: _PdfMergeHelper;
        if (!this._mergeHelperCache) {
            this._mergeHelperCache = new Map<string, _PdfMergeHelper>();
        }
        if (!sourceDocument._uniqueID) {
            sourceDocument._uniqueID = _getNewGuidString();
        }
        if (this._mergeHelperCache.has(sourceDocument._uniqueID)) {
            helper = this._mergeHelperCache.get(sourceDocument._uniqueID);
        } else {
            helper = new _PdfMergeHelper(this._crossReference, this, sourceDocument, pageReference, options);
            this._mergeHelperCache.set(sourceDocument._uniqueID, helper);
        }
        let isLayersPresent: boolean = false;
        const hasOCProps: boolean = sourceDocument._catalog._catalogDictionary.has('OCProperties');
        if (hasOCProps && (!this._isDuplicatePage || (options && !options.optimizeResources))) {
            isLayersPresent = true;
            sourceOCProperties = sourceDocument._catalog._catalogDictionary.get('OCProperties');
            ocProperties = new _PdfDictionary(this._crossReference);
            helper._writeObject(sourceDocument, ocProperties, sourceOCProperties, sourceOCProperties, 'OCProperties', null, null);
            ocProperties._updated = true;
        }
        const flattenSource: boolean = sourceDocument.flatten;
        const isSplitImport: boolean = sourceDocument._isSplitDocument;
        for (let i: number = startIndex; i <= endIndex; i++) {
            const page: PdfPage = sourceDocument.getPage(i);
            sourceDocument.form._doPostProcess(flattenSource, page);
            if (page.annotations.count > 0) {
                page.annotations._doPostProcess(flattenSource);
                if (flattenSource) {
                    if (page._pageDictionary.has('Annots')) {
                        delete page._pageDictionary._map.Annots;
                        page._pageDictionary._updated = true;
                    }
                    page.annotations._clear();
                }
            }
            if (isSplitImport) {
                helper._importPages(page, this._targetIndex, isLayersPresent, this._isDuplicatePage, options,
                                    isSplitImport);
            } else {
                helper._importPages(page, this._targetIndex, isLayersPresent, this._isDuplicatePage, options);
            }
            correspondancePagecount++;
            if (typeof this._targetIndex === 'number') {
                ++this._targetIndex;
            }
        }
        if (!this._isDuplicatePage) {
            helper._fixDestinations(sourceDocument);
        }
        helper._exportBookmarks(sourceDocument, correspondancePagecount);
        helper._mergeFormFieldsWithDocument();
        if (isLayersPresent && (!this._isDuplicatePage || (options && !options.optimizeResources))) {
            helper._importLayers(ocProperties, true);
        }
        helper._objectDispose();
        this._isDuplicatePage = false;
    }
    /**
     * Copy the specific page and insert it as the next page
     *
     * ```typescript
     * // Load an existing PDF document
     * let sourceDocument: PdfDocument = new PdfDocument(data1);
     * // Copy the second page and add it as third page
     * sourceDocument.importPage(1);
     * // Save the output PDF
     * sourceDocument.save('Output.pdf');
     * // Destroy the documents
     * sourceDocument.destroy();
     * ```
     *
     * @param {number} pageIndex Target page index to import.
     */
    public importPage(index: number): void
    /**
     * Copy the specific page and insert it at the specified target page index and page rotation.
     *
     * ```typescript
     * // Load an existing PDF document
     * let sourceDocument: PdfDocument = new PdfDocument(readFromResources('PDF_Succinctly.pdf'));
     * // Options to customize the support of import PDF pages.
     * let options: PdfPageImportOptions = new PdfPageImportOptions();
     * // Sets the target page index to import
     * options.targetIndex = 1;
     * // Sets the rotation angle of the page to import
     * options.rotation = PdfRotationAngle.angle180;
     * // Copy the first page and add it as second page with page rotation
     * sourceDocument.importPage(0, options);
     * // Save the output PDF
     * let output = sourceDocument.save();
     * write('863764-86.pdf', output);
     * // Destroy the documents
     * sourceDocument.destroy();
     * ```
     *
     * @param {number} pageIndex Target page index to import.
     * @param {PdfPageImportOptions} options Options to customize the support of import PDF pages.
     */
    public importPage(index: number, options: PdfPageImportOptions): void
    /**
     * Import the specified page into the current document pages collection as the last page
     *
     * ```typescript
     * // Load an existing PDF document
     * let destination: PdfDocument = new PdfDocument(data1);
     * // Load another existing PDF document
     * let sourceDocument: PdfDocument = new PdfDocument(data2);
     * // Access first page of the source document
     * let pageToImport: PdfPage = sourceDocument.getPage(0);
     * // Import the page into the destination document as the last page.
     * destination.importPage(pageToImport, sourceDocument);
     * // Save the output PDF
     * destination.save('Output.pdf');
     * // Destroy the documents
     * destination.destroy();
     * sourceDocument.destroy();
     * ```
     *
     * @param {PdfPage} page Page to import.
     * @param {PdfDocument} sourceDocument PDF document to get pages to import.
     * @remarks The source document must be disposed of after the destination document is saved during the import function.
     */
    public importPage(page: PdfPage, sourceDocument: PdfDocument): void
    /**
     * Create a new page with default settings and insert it into the collection at the specified page index.
     *
     * ```typescript
     * // Load an existing PDF document
     * let destination: PdfDocument = new PdfDocument(data1);
     * // Load another existing PDF document
     * let sourceDocument: PdfDocument = new PdfDocument(data2);
     * // Access first page of the source document
     * let pageToImport: PdfPage = sourceDocument.getPage(0);
     * // Options to customize the support of import PDF pages.
     * let options: PdfPageImportOptions = new PdfPageImportOptions();
     * // Sets the target page index to import
     * options.targetIndex = 5;
     * // Imports the page into destination document as 5th page
     * destination.importPage(pageToImport, sourceDocument, options);
     * // Save the output PDF
     * destination.save('Output.pdf');
     * // Destroy the documents
     * destination.destroy();
     * sourceDocument.destroy();
     * ```
     *
     * @param {PdfPage} page Page to import.
     * @param {PdfDocument} sourceDocument PDF document to get pages to import.
     * @remarks The source document must be disposed of after the destination document is saved during the import function.
     */
    public importPage(page: PdfPage, sourceDocument: PdfDocument, options?: PdfPageImportOptions): void
    public importPage(arg1?: PdfPage | number, arg2?: PdfDocument | PdfPageImportOptions, options?: PdfPageImportOptions): void {
        if (typeof arg1 === 'number') {
            this._isDuplicatePage = true;
            if (arg2 instanceof PdfPageImportOptions) {
                this._importPages(this, arg1, arg1, arg2);
            } else {
                this._importPages(this, arg1, arg1);
            }
        } else if (arg1 instanceof PdfPage && arg2 instanceof PdfDocument) {
            const index: number = arg1._pageIndex;
            this.importPageRange(arg2, index, index, options);
        }
    }
    /**
     * Splitting a PDF file into individual pages.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * document.splitEvent = documentSplitEvent;
     * // Split PDF document into individual pages
     * document.split();
     * // Event to invoke while splitting PDF document data
     * function documentSplitEvent(sender: PdfDocument, args: PdfDocumentSplitEventArgs): void {
     *   Save.save('output_' + args.splitIndex + '.pdf', new Blob([args.pdfData], { type: 'application/pdf' }));
     * }
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @returns {void} Nothing
     */
    public split(): void {
        this.splitByFixedNumber(1);
    }
    /**
     * Splits the PDF document into parts, each containing a maximum number of pages specified.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * document.splitEvent = documentSplitEvent;
     * // Split PDF document by fixed number of pages
     * document.splitByFixedNumber(1);
     * // Event to invoke while splitting PDF document data
     * function documentSplitEvent(sender: PdfDocument, args: PdfDocumentSplitEventArgs): void {
     *   Save.save('output_' + args.splitIndex + '.pdf', new Blob([args.pdfData], { type: 'application/pdf' }));
     * }
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {number} fixedNumber specifies the maximum number of pages in each split PDF. The default value is 1.
     * @returns {void} Nothing
     */
    public splitByFixedNumber(fixedNumber: number): void {
        const pageCount: number = this.pageCount;
        if (this.splitEvent && pageCount >= fixedNumber && fixedNumber > 0) {
            let splitIndex: number = 0;
            for (let tempValue: number = 0; tempValue < pageCount; tempValue += fixedNumber) {
                const endIndex: number = Math.min(tempValue + fixedNumber - 1, pageCount - 1);
                const pdfData: Uint8Array = this._importDocumentPages(tempValue, endIndex);
                this._invokeSplitEvent(splitIndex, pdfData);
                splitIndex++;
            }
        } else {
            throw new Error('Invalid split number. Split number should be greater than zero and less than or equal to page count.');
        }
    }
    /**
     * Splits the PDF document into multiple parts based on the specified page ranges.
     *
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data);
     * document.splitEvent = documentSplitEvent;
     * // Split PDF document by page ranges specified
     * document.splitByPageRanges([[0, 4], [5, 9]]);
     * // Event to invoke while splitting PDF document data
     * function documentSplitEvent(sender: PdfDocument, args: PdfDocumentSplitEventArgs): void {
     *   Save.save('output_' + args.splitIndex + '.pdf', new Blob([args.pdfData], { type: 'application/pdf' }));
     * }
     * // Destroy the document
     * document.destroy();
     * ```
     *
     * @param {Array<number[]>} ranges The two dimensional number array specified for start and end page indexes to split PDF documents.
     * @returns {void} Nothing
     */
    public splitByPageRanges(ranges: number[][]): void {
        const pageCount: number = this.pageCount;
        if (this.splitEvent) {
            let splitIndex: number = 0;
            ranges.forEach((range: number[]) => {
                if (Array.isArray(range) && range.length < 2) {
                    throw new Error('Invalid page range. Start and end page indexes should be specified.');
                }
                const start: number = range[0];
                const end: number = range[1];
                if (start < 0 || end < 0 || start >= pageCount || end >= pageCount || start > end) {
                    throw new Error(`Invalid page range: start (${start}) and end (${end}).`);
                }
                const pdfData: Uint8Array = this._importDocumentPages(start, end);
                this._invokeSplitEvent(splitIndex, pdfData);
                splitIndex++;
            });
        }
    }
    private _importDocumentPages(startIndex: number, endIndex: number): Uint8Array {
        this._isSplitDocument = true;
        const document: PdfDocument = new PdfDocument();
        for (let i: number = startIndex; i <= endIndex; i++) {
            const page: PdfPage = this.getPage(i);
            document.importPage(page, this);
        }
        const result: Uint8Array = document.save();
        document.destroy();
        return result;
    }
    private _invokeSplitEvent(splitIndex: number, pdfData: Uint8Array): void {
        initializeTelemetryFeature('SplitPDF', 'PDFLibrary');
        const args: PdfDocumentSplitEventArgs = new PdfDocumentSplitEventArgs(splitIndex, pdfData);
        this.splitEvent(this, args);
    }
    /**
     * Retrieves and initializes a PDF signature instance from the given dictionary and field.
     *
     * @private
     * @param {_PdfDictionary} dictionary - The signature dictionary from the PDF.
     * @param {any} field - The associated form field containing the signature.
     * @returns {PdfSignature} The initialized `PdfSignature` object.
     */
    _getSignature(dictionary: _PdfDictionary, field: any): PdfSignature { // eslint-disable-line
        const signature: PdfSignature = new PdfSignature();
        signature._initializeInternals(dictionary, field);
        return signature;
    }
    /**
     * Determines whether the document has any template content (headers/footers) defined.
     *
     * @private
     * @returns {boolean} `true` if the document has template content; otherwise, `false`.
     */
    _hasTemplateContent(): boolean {
        if (!this._template) {
            return false;
        }
        return (
            (this._template.oddTop !== null && typeof this._template.oddTop !== 'undefined') ||
            (this._template.evenTop !== null && typeof this._template.evenTop !== 'undefined') ||
            (this._template.oddBottom !== null && typeof this._template.oddBottom !== 'undefined') ||
            (this._template.evenBottom !== null && typeof this._template.evenBottom !== 'undefined') ||
            (this._template.left !== null  && typeof this._template.left !== 'undefined') ||
            (this._template.oddLeft !== null && typeof this._template.oddLeft !== 'undefined') ||
            (this._template.evenLeft !== null && typeof this._template.evenLeft !== 'undefined') ||
            (this._template.right !== null && typeof this._template.right !== 'undefined') ||
            (this._template.oddRight !== null && typeof this._template.oddRight !== 'undefined') ||
            (this._template.evenRight !== null && typeof this._template.evenRight !== 'undefined') ||
            (this._template.top !== null && typeof this._template.top !== 'undefined') ||
            (this._template.bottom !== null && typeof this._template.bottom !== 'undefined')
        );
    }
    /**
     * Gets a value indicating whether the document contains any header or footer templates.
     *
     * @private
     * @returns {boolean} `true` if at least one template is defined; otherwise, `false`.
     */
    get _hasTemplateContentValue(): boolean {
        return this._hasTemplateContent();
    }
    _copyInteractiveContent(sourcePage: PdfPage, destinationPage: PdfPage): void {
        if (!sourcePage || !destinationPage) {
            return;
        }
        const sourceDocument: PdfDocument = sourcePage._crossReference._document;
        if (!sourceDocument || sourceDocument === this) {
            return;
        }
        if (!sourceDocument._uniqueID) {
            sourceDocument._uniqueID = _getNewGuidString();
        }
        const importKey: string = sourceDocument._uniqueID + '_' + sourcePage._pageIndex.toString();
        if (destinationPage._importedInteractiveContent.has(importKey)) {
            return;
        }
        const pageReference: Map<_PdfDictionary, PdfPage> = new Map<_PdfDictionary, PdfPage>();
        pageReference.set(sourcePage._pageDictionary, destinationPage);
        const options: PdfPageImportOptions = new PdfPageImportOptions();
        const helper: _PdfMergeHelper = new _PdfMergeHelper(
            this._crossReference,
            this,
            sourceDocument,
            pageReference,
            options
        );
        helper._importInteractiveContent(sourcePage, destinationPage);
        helper._fixDestinations(sourceDocument);
        helper._objectDispose();
        destinationPage._importedInteractiveContent.add(importKey);
    }
}
