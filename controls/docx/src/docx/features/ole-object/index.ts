export * from './catalog';
export * from './relationship';
export * from './typed-dom';
export * from './ole-object-type';
import { WordDocument, FeaturePartState } from '../document/document';
import { FeatureRunLeaf } from '../document/feature-run-leaf';
import { Paragraph } from '../document/paragraph';
import { ParagraphItem } from '../document/paragraph-item';
import { OwnedItemsLeaf } from '../document/paragraph-item-collection';
import { EntityType } from '../document/entity-type';
import { FeatureRunParagraphItem, TextRange, WireRunGroup } from '../document/text-range';
import { isWml } from '../document/wml';
import { FieldMark, FieldMarkType, FieldType } from '../fields/paragraph-field';
import { DocxError } from '../../core/errors/index';
import { registerFeatureMaterializeHandler, registerFeatureMultiPartHandler, featureId, registerFeature, registerFeatureRunLeafHandler, visitParagraphsInDocumentOrder } from '../../core/registry/index';
import { OpcPackage } from '../../core/opc/package';
import { FeatureMultiPartLoadContext } from '../../core/registry/multi-part-handlers';
import { OpenXmlElement } from '../../core/xml/index';
import { Picture, imagesFor, picturesInParagraph } from '../images/index';
import { bindCaptionHostDocument } from '../images/caption-host';
import { OleObjectCatalog, OleCatalogHost, OleEmbeddingRequest, loadOleObjectCatalog, OLE_OBJECT_DEFAULT_CONTENT_TYPE } from './catalog';
import { OleLinkType, OleUpdateMode, OleObjectXmlData, OleObjectXmlSource, buildOleObjectXml, readOleObjectXml } from './typed-dom';
import { OleObjectType, OleTypeConvertor, PACKAGE_RELATIONSHIP_TYPE } from './ole-object-type';
import { readCompoundStream } from './compound-storage';
import { OLE_OBJECT_RELATIONSHIP_TYPE } from './relationship';
import { FeatureId } from '../../core/registry/feature-registry';

/**
 * Feature id for the optional OLE-object module.
 *
 * @private
 */
export const OLE_OBJECT: FeatureId = featureId('ole-object');

const IMAGES_FEATURE: FeatureId = featureId('images');

/** Shape id counter (module-local; Word uses `_x0000_i1026`-style tokens). */
let nextShapeIndex: number = 1026;
/** Anchor id counter (`w14:anchorId`, drawing-module precedent). */
let nextAnchorId: number = 0x5fe19563;
/** Storage-name counter ([MS-OI29500] §2.1.1834: `ObjectID` is `_<0..2147483647>`). */
let nextStorageId: number = 1850929220;

function allocateStorageName(): string {
    nextStorageId = (nextStorageId + 1) % 2147483647;
    return String(nextStorageId);
}

function allocateShapeId(): string {
    const id: string = `_x0000_i${String(nextShapeIndex)}`;
    nextShapeIndex += 1;
    return id;
}

function allocateAnchorId(): string {
    nextAnchorId = (nextAnchorId + 1) % 0xffffffff;
    const hex: string = nextAnchorId.toString(16).toUpperCase();
    return hex.length >= 8 ? hex : new Array(8 - hex.length + 1).join('0') + hex;
}

function embeddedPdfOrStorage(storage: Uint8Array): Uint8Array {
    const pdf: Uint8Array | undefined = readCompoundStream(storage, 'CONTENTS');
    return copyBytes(pdf !== undefined ? pdf : storage);
}

function copyBytes(bytes: Uint8Array): Uint8Array {
    const out: Uint8Array = new Uint8Array(bytes.byteLength);
    out.set(bytes);
    return out;
}

function unwrapLeaf(item: ParagraphItem): ParagraphItem {
    return item instanceof FeatureRunParagraphItem ? item.value as unknown as ParagraphItem : item;
}

/** Default size of the placeholder, in points (1 inch). */
const DEFAULT_SIZE_POINTS: number = 72;

/**
 * The field items an OLE object was cloned with, before the clone is linked to the items of its own paragraph.
 * Kept outside the object so that a finished clone holds no reference to its source.
 */
interface CloneOrigin {
    code: TextRange | undefined;
    separator: FieldMark | undefined;
    picture: Picture | undefined;
    end: FieldMark | undefined;
}
const cloneOrigins: WeakMap<OleObject, CloneOrigin> = new WeakMap();

/**
 * The description of the object that a container byte array was read from. {@link Paragraph.appendOleObject} reads it
 * when it is given such bytes with a link type only, so that the type (ProgID), the icon flag and the package file
 * name are not lost when an object is recreated from its container.
 */
interface ContainerOrigin {
    objectType: string;
    oleObjectType: OleObjectType;
    packageFileName: string;
    displayAsIcon: boolean;
}
const containerOrigins: WeakMap<Uint8Array, ContainerOrigin> = new WeakMap();

/**
 * Represents an embedded or linked OLE object in a paragraph. Matches DocIO `WOleObject`.
 *
 * The object owns its state: whether it is shown as an icon, its type ({@link OleObjectType} and the ProgID
 * string), the link type and path, the native data and the picture. The parser fills the state from `w:object`
 * and the serializer writes `w:object` from it.
 *
 * An OLE object is the first of five paragraph items, as in DocIO: the object itself, the field code
 * ({@link TextRange}), the field separator, the {@link olePicture} and the field end. The items after the object
 * belong to it: they are cloned, imported and removed with it and are not written on their own.
 *
 * **Security — never execute.** The library never activates, opens, automates or executes OLE, ActiveX, VBA,
 * scripts or external content. {@link nativeData} is opaque caller data and the {@link linkPath} is a stored string
 * that is never fetched or resolved.
 *
 * ```typescript
 * let document: WordDocument = new WordDocument();
 * let paragraph: Paragraph = document.addSection().addParagraph();
 * let picture: Picture = new Picture(document);
 * picture.loadImage(imageBytes);
 * let ole: OleObject = paragraph.appendOleObject(workbookBytes, picture, OleObjectType.ExcelWorksheet);
 * ole.displayAsIcon = true;
 * document.save('Result.docx');
 * ```
 *
 * @public
 */
export class OleObject extends ParagraphItem implements FeatureRunLeaf, OwnedItemsLeaf, OleCatalogHost {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.OleObject;
    }
    /**
     * Gets the entity type of the item. Always {@link EntityType.OleObject}.
     *
     * @public
     */
    readonly type: EntityType.OleObject = EntityType.OleObject;
    private displayAsIconValue: boolean = true;
    private linkTypeValue: OleLinkType = OleLinkType.Embed;
    private linkPathValue: string | undefined = '';
    private objectTypeValue: string = '';
    private oleObjectTypeValue: OleObjectType = OleObjectType.Undefined;
    private nativeDataValue: Uint8Array | undefined;
    private containerValue: Uint8Array | undefined;
    private packageFileNameValue: string = '';
    private oleStorageNameValue: string = allocateStorageName();
    private olePictureValue: Picture | undefined;
    private fieldCodeValue: TextRange | undefined;
    private fieldSeparatorValue: FieldMark | undefined;
    private fieldEndValue: FieldMark | undefined;
    private relationshipIdValue: string = '';
    private updateModeValue: OleUpdateMode = OleUpdateMode.Always;
    private lockedFieldValue: boolean | undefined;
    private linkTypeDescriptionValue: string | undefined;
    private fieldCodesValue: string | undefined;
    private anchoringParagraphValue: Paragraph | undefined;

    /**
     * Initializes a new instance of the OleObject class. Use {@link Paragraph.appendOleObject} to author one.
     *
     * @private
     */
    constructor() {
        super();
    }

    // ---------------------------------------------------------------------------------------------------------
    // Public DOM
    // ---------------------------------------------------------------------------------------------------------

    /**
     * Gets or sets a value indicating whether the OLE object is displayed as an icon.
     *
     * When true, the object is represented by its {@link olePicture}.
     *
     * When false, the content representation of the OLE object is displayed.
     *
     * @defaultValue `true`
     * @public
     */
    get displayAsIcon(): boolean {
        return this.displayAsIconValue;
    }
    set displayAsIcon(value: boolean) {
        this.displayAsIconValue = value;
    }

    /**
     * Gets the picture associated with this OLE object.
     *
     * The OLE object owns the picture and uses it as the visual representation of the embedded or linked object.
     *
     * @public
     */
    get olePicture(): Picture | undefined {
        this.bindPictureHost();
        return this.olePictureValue;
    }

    /**
     * Gets the OLE storage container of the object.
     *
     * @throws DocxError `content/invalid-ole-object` when the value is empty.
     * @public
     */
    get container(): Uint8Array | undefined {
        let bytes: Uint8Array | undefined = this.containerValue;
        if (bytes === undefined) {
            const catalog: OleObjectCatalog | undefined = this.catalog();
            if (catalog !== undefined && this.relationshipIdValue.length > 0 && this.linkTypeValue === OleLinkType.Embed) {
                bytes = catalog.bytesForRelationship(this.relationshipIdValue);
            }
        }
        if (bytes === undefined) {
            return undefined;
        }
        const copy: Uint8Array = copyBytes(bytes);
        containerOrigins.set(copy, {
            objectType: this.objectType,
            oleObjectType: this.oleObjectType,
            packageFileName: this.packageFileNameValue,
            displayAsIcon: this.displayAsIconValue
        });
        return copy;
    }
    set container(value: Uint8Array | undefined) {
        if (!(value instanceof Uint8Array) || value.byteLength === 0) {
            throw new DocxError('content/invalid-ole-object', 'OleObject container must be a non-empty byte array');
        }
        this.containerValue = copyBytes(value);
        const catalog: OleObjectCatalog | undefined = this.catalog();
        if (catalog !== undefined && this.relationshipIdValue.length > 0 && this.linkTypeValue === OleLinkType.Embed
            && catalog.bytesForRelationship(this.relationshipIdValue) !== undefined) {
            catalog.replaceBytes(this.relationshipIdValue, copyBytes(this.containerValue));
        }
    }

    /**
     * Gets or sets the storage name used by the OLE object.
     *
     * @public
     */
    get oleStorageName(): string {
        return this.oleStorageNameValue;
    }
    set oleStorageName(value: string) {
        this.oleStorageNameValue = value === undefined || value === null || value.length === 0 ? allocateStorageName() : value;
    }

    /**
     * Gets or sets the path of a linked OLE object.
     *
     * Applicable to linked objects ({@link OleLinkType.Link}) only. The path is a stored string and is never
     * fetched, resolved or opened.
     *
     * @defaultValue `''`
     * @public
     */
    get linkPath(): string {
        this.loadLinkPath();
        return this.linkPathValue === undefined ? '' : this.linkPathValue;
    }
    set linkPath(value: string) {
        const path: string = value === undefined || value === null ? '' : value;
        this.linkPathValue = path;
        const catalog: OleObjectCatalog | undefined = this.catalog();
        if (catalog !== undefined && this.relationshipIdValue.length > 0 && this.linkTypeValue === OleLinkType.Link) {
            catalog.replaceTarget(this.relationshipIdValue, toLinkTarget(path));
        }
        this.refreshFieldCodeText();
    }

    /**
     * Gets the link type of the OLE object (embedded or linked). Matches DocIO `WOleObject.LinkType`.
     *
     * @public
     */
    get linkType(): OleLinkType {
        return this.linkTypeValue;
    }

    /**
     * Gets or sets the object type of the OLE object.
     *
     * @public
     */
    get objectType(): string {
        return this.objectTypeValue.length > 0 ? this.objectTypeValue : OleTypeConvertor.toString(this.oleObjectTypeValue, false);
    }
    set objectType(value: string) {
        const text: string = value === undefined || value === null ? '' : value;
        const type: OleObjectType = OleTypeConvertor.toOleType(text);
        this.oleObjectTypeValue = type;
        this.objectTypeValue = type !== OleObjectType.Undefined ? OleTypeConvertor.toString(type, false) : text;
        this.refreshFieldCodeText();
    }

    /**
     * Gets or sets the {@link OleObjectType} value of the OLE object.
     *
     * @public
     */
    get oleObjectType(): OleObjectType {
        if (this.oleObjectTypeValue === OleObjectType.Undefined && this.objectTypeValue.length > 0) {
            return OleTypeConvertor.toOleType(this.objectTypeValue);
        }
        return this.oleObjectTypeValue;
    }
    set oleObjectType(value: OleObjectType) {
        this.oleObjectTypeValue = value;
        this.objectTypeValue = value !== OleObjectType.Undefined ? OleTypeConvertor.toString(value, false) : '';
        this.refreshFieldCodeText();
    }

    private isAcrobatObject(): boolean {
        return /^(Acrobat\.Document|AcroExch\.Document)/i.test(this.objectTypeValue);
    }

    /**
     * Gets or sets the binary data associated with the embedded OLE object. For an Acrobat object
     * (`Acrobat.Document*`, `AcroExch.Document*`) the getter returns the embedded PDF bytes extracted from the OLE
     * storage; {@link container} keeps the whole storage.
     *
     * @throws DocxError `content/invalid-ole-object` when the value is empty.
     * @public
     */
    get nativeData(): Uint8Array | undefined {
        if (this.nativeDataValue !== undefined) {
            return copyBytes(this.nativeDataValue);
        }
        const catalog: OleObjectCatalog | undefined = this.catalog();
        if (catalog !== undefined && this.relationshipIdValue.length > 0 && this.linkTypeValue === OleLinkType.Embed) {
            const bytes: Uint8Array | undefined = catalog.bytesForRelationship(this.relationshipIdValue);
            if (bytes !== undefined) {
                return this.isAcrobatObject() ? embeddedPdfOrStorage(bytes) : copyBytes(bytes);
            }
        }
        return undefined;
    }
    set nativeData(value: Uint8Array | undefined) {
        if (!(value instanceof Uint8Array) || value.byteLength === 0) {
            throw new DocxError('content/invalid-ole-object', 'OleObject nativeData must be a non-empty byte array');
        }
        this.nativeDataValue = copyBytes(value);
    }

    /**
     * Gets the file name associated with a packaged OLE object.
     *
     * @public
     */
    get packageFileName(): string {
        return this.packageFileNameValue;
    }

    // ---------------------------------------------------------------------------------------------------------
    // Internal state (DocIO internal members)
    // ---------------------------------------------------------------------------------------------------------

    /**
     * Link refresh mode of a linked object (DocIO `UpdateMode`, internal).
     *
     * @private
     */
    get updateMode(): OleUpdateMode {
        return this.updateModeValue;
    }
    set updateMode(value: OleUpdateMode) {
        this.updateModeValue = value;
    }

    /**
     * Whether the appearance of a linked object is locked (`o:LockedField`).
     *
     * @private
     */
    get lockedField(): boolean | undefined {
        return this.lockedFieldValue;
    }
    set lockedField(value: boolean | undefined) {
        this.lockedFieldValue = value;
    }

    /**
     * `o:LinkType` description of a linked object, such as `'EnhancedMetaFile'`.
     *
     * @private
     */
    get linkTypeDescription(): string | undefined {
        return this.linkTypeDescriptionValue;
    }
    set linkTypeDescription(value: string | undefined) {
        this.linkTypeDescriptionValue = value;
    }

    /**
     * LINK-field switches of a linked object (`o:FieldCodes`), stored verbatim.
     *
     * @private
     */
    get fieldCodes(): string | undefined {
        return this.fieldCodesValue;
    }
    set fieldCodes(value: string | undefined) {
        this.fieldCodesValue = value;
    }

    /**
     * The field code of the object: the text range after the object (DocIO `WOleObject.Field`).
     *
     * @private
     */
    get fieldCode(): TextRange | undefined {
        return this.fieldCodeValue;
    }

    /**
     * The field separator of the object.
     *
     * @private
     */
    get fieldSeparator(): FieldMark | undefined {
        return this.fieldSeparatorValue;
    }

    /**
     * The field end of the object.
     *
     * @private
     */
    get fieldEnd(): FieldMark | undefined {
        return this.fieldEndValue;
    }

    /**
     * The field type of the object: {@link FieldType.FieldEmbed} or {@link FieldType.FieldLink}.
     *
     * @private
     */
    get fieldType(): FieldType {
        return this.linkTypeValue === OleLinkType.Link ? FieldType.FieldLink : FieldType.FieldEmbed;
    }

    /**
     * Relationship id of the embedded part or external link (`o:OLEObject/@r:id`); empty until the object is
     * saved.
     *
     * @private
     */
    get relationshipId(): string {
        return this.relationshipIdValue;
    }

    /**
     * Sets the picture of the object (DocIO `SetOlePicture`).
     *
     * @param {Picture | undefined} picture - The picture.
     * @returns {void} Nothing is returned.
     * @private
     */
    setOlePicture(picture: Picture | undefined): void {
        this.olePictureValue = picture;
        if (picture !== undefined) {
            picture.skipDocxItem = true;
        }
    }

    /**
     * Sets the link type (DocIO `SetLinkType`).
     *
     * @param {OleLinkType} type - The link type.
     * @returns {void} Nothing is returned.
     * @private
     */
    setLinkType(type: OleLinkType): void {
        this.linkTypeValue = type;
    }

    /**
     * Creates the OLE container (DocIO `CreateOleObjContainer`): stores the native data and the package file
     * name and gives the object a new storage name.
     *
     * @param {Uint8Array} nativeData - The bytes of the embedded file.
     * @param {string | undefined} dataPath - The package file name.
     * @returns {void} Nothing is returned.
     * @private
     */
    createOleObjContainer(nativeData: Uint8Array, dataPath: string | undefined): void {
        this.oleStorageNameValue = allocateStorageName();
        this.packageFileNameValue = dataPath === undefined || dataPath === null ? '' : dataPath;
        this.nativeDataValue = copyBytes(nativeData);
        this.containerValue = copyBytes(nativeData);
        this.relationshipIdValue = '';
        if (this.objectTypeValue.length === 0) {
            this.objectTypeValue = OleTypeConvertor.toString(this.oleObjectTypeValue, false);
        }
    }

    /**
     * Creates the field code text range (DocIO `AddFieldCodeText`): `EMBED <type>` for an embedded object,
     * `LINK <type> "<path>"` for a linked one.
     *
     * @returns {TextRange} The text range; the caller adds it to the paragraph.
     * @private
     */
    addFieldCodeText(): TextRange {
        const range: TextRange = new TextRange();
        range.setTextFromParse(this.fieldCodeTextValue(), false);
        range.skipDocxItem = true;
        this.fieldCodeValue = range;
        return range;
    }

    /**
     * Creates the field separator (DocIO: a `WFieldMark` of type `FieldSeparator`).
     *
     * @returns {FieldMark} The mark; the caller adds it to the paragraph.
     * @private
     */
    createFieldSeparator(): FieldMark {
        const mark: FieldMark = new FieldMark(FieldMarkType.Separator, undefined, undefined, []);
        mark.skipDocxItem = true;
        this.fieldSeparatorValue = mark;
        return mark;
    }

    /**
     * Creates the field end (DocIO: a `WFieldMark` of type `FieldEnd`).
     *
     * @returns {FieldMark} The mark; the caller adds it to the paragraph.
     * @private
     */
    createFieldEnd(): FieldMark {
        const mark: FieldMark = new FieldMark(FieldMarkType.End, undefined, undefined, []);
        mark.skipDocxItem = true;
        this.fieldEndValue = mark;
        return mark;
    }

    private fieldCodeTextValue(): string {
        if (this.linkTypeValue === OleLinkType.Embed) {
            return `${FieldType.FieldEmbed} ${this.objectType}`;
        }
        return `${FieldType.FieldLink} ${this.objectType} "${this.linkPath.split('\\').join('\\\\')}"`;
    }

    private refreshFieldCodeText(): void {
        if (this.fieldCodeValue !== undefined) {
            this.fieldCodeValue.setTextFromParse(this.fieldCodeTextValue(), false);
        }
    }

    // ---------------------------------------------------------------------------------------------------------
    // Package side (catalog contract)
    // ---------------------------------------------------------------------------------------------------------

    /**
     * Whether the object still awaits a relationship: it has data (an embedding or a link path) but no part or
     * link in the package yet.
     *
     * @returns {boolean} The result.
     * @private
     */
    isPendingRelationship(): boolean {
        if (this.relationshipIdValue.length > 0) {
            return false;
        }
        if (this.linkTypeValue === OleLinkType.Link) {
            return this.linkPathValue !== undefined && this.linkPathValue.length > 0;
        }
        return this.containerValue !== undefined || this.nativeDataValue !== undefined;
    }

    /**
     * Binds the relationship id allocated at save.
     *
     * @param {string} relationshipId - The relationship id.
     * @returns {void} Nothing is returned.
     * @private
     */
    resolveRelationshipId(relationshipId: string): void {
        this.relationshipIdValue = relationshipId;
    }

    /**
     * The package part to write for an embedded object.
     *
     * @returns {OleEmbeddingRequest | undefined} The request, `undefined` for a linked object.
     * @private
     */
    embeddingRequest(): OleEmbeddingRequest | undefined {
        const stored: Uint8Array | undefined = this.containerValue !== undefined ? this.containerValue : this.nativeDataValue;
        if (this.linkTypeValue === OleLinkType.Link || stored === undefined) {
            return undefined;
        }
        const type: OleObjectType = this.oleObjectType;
        const objectType: string = this.objectType;
        const name: { baseName: string; extension: string; } = OleTypeConvertor.embeddingFileName(type, objectType);
        return {
            bytes: stored,
            contentType: OleTypeConvertor.contentType(objectType) || OLE_OBJECT_DEFAULT_CONTENT_TYPE,
            relationshipType: OleTypeConvertor.usesPackageRelationship(type, objectType)
                ? PACKAGE_RELATIONSHIP_TYPE : OLE_OBJECT_RELATIONSHIP_TYPE,
            baseName: name.baseName,
            extension: name.extension
        };
    }

    /**
     * The external target to write for a linked object.
     *
     * @returns {string | undefined} The target, `undefined` for an embedded object or an empty path.
     * @private
     */
    linkTarget(): string | undefined {
        if (this.linkTypeValue !== OleLinkType.Link || this.linkPathValue === undefined || this.linkPathValue.length === 0) {
            return undefined;
        }
        return toLinkTarget(this.linkPathValue);
    }

    private catalog(): OleObjectCatalog | undefined {
        const document: WordDocument | undefined = this.owningDocument();
        if (document === undefined) {
            return undefined;
        }
        const part: FeaturePartState = document.featurePart(OLE_OBJECT);
        return part instanceof OleObjectCatalog ? part : undefined;
    }

    /**
     * Document that holds the object, `undefined` while it is detached.
     *
     * @returns {WordDocument | undefined} The document.
     * @private
     */
    owningDocument(): WordDocument | undefined {
        const paragraph: Paragraph | undefined = this.anchoringParagraphValue;
        if (paragraph === undefined) {
            return undefined;
        }
        try {
            return paragraph.owningDocument();
        } catch (error) {
            return undefined;
        }
    }

    /**
     * Ties a loaded picture to the document of the object, so that a clone of it carries the image bytes.
     *
     * @returns {void} Nothing is returned.
     */
    private bindPictureHost(): void {
        const document: WordDocument | undefined = this.owningDocument();
        if (document !== undefined && this.olePictureValue !== undefined) {
            bindCaptionHostDocument(this.olePictureValue, document);
        }
    }

    private loadLinkPath(): void {
        if (this.linkPathValue !== undefined && this.linkPathValue.length > 0) {
            return;
        }
        const catalog: OleObjectCatalog | undefined = this.catalog();
        if (catalog !== undefined && this.relationshipIdValue.length > 0 && this.linkTypeValue === OleLinkType.Link) {
            const target: string | undefined = catalog.targetForRelationship(this.relationshipIdValue);
            if (target !== undefined) {
                this.linkPathValue = target.split('file:///').join('');
            }
        }
    }

    // ---------------------------------------------------------------------------------------------------------
    // ParagraphItem / FeatureRunLeaf
    // ---------------------------------------------------------------------------------------------------------

    /**
     * @returns {Paragraph | undefined} The paragraph that holds the object.
     * @private
     */
    protected fallbackOwnerParagraph(): Paragraph | undefined {
        return this.anchoringParagraphValue;
    }

    /**
     * Binds the paragraph that holds the object. The object is stored through a run wrapper, so this keeps
     * {@link OleObject.ownerParagraph} and the document of the object available.
     *
     * @param {Paragraph | undefined} paragraph - The paragraph.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindAnchoringParagraph(paragraph: Paragraph | undefined): void {
        this.anchoringParagraphValue = paragraph;
    }

    /**
     * Generates the `w:object` element from the state of the object.
     *
     * @returns {OpenXmlElement} The element.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        const picture: Picture | undefined = this.olePictureValue;
        const source: OleObjectXmlSource = {
            linkType: this.linkTypeValue,
            progId: this.objectType,
            oleStorageName: this.oleStorageNameValue,
            displayAsIcon: this.displayAsIconValue,
            updateMode: this.updateModeValue,
            lockedField: this.lockedFieldValue,
            linkTypeDescription: this.linkTypeDescriptionValue,
            fieldCodes: this.fieldCodesValue,
            relationshipId: this.relationshipIdValue,
            imageRelationshipId: picture === undefined ? '' : picture.relationshipId,
            width: picture === undefined ? DEFAULT_SIZE_POINTS : picture.width,
            height: picture === undefined ? DEFAULT_SIZE_POINTS : picture.height,
            alternativeText: picture === undefined ? undefined : picture.alternativeText,
            title: picture === undefined ? undefined : picture.title,
            shapeId: allocateShapeId(),
            anchorId: allocateAnchorId()
        };
        return buildOleObjectXml(source);
    }

    /**
     * Creates the companion items of a parsed object (the paragraph parser adds them after the object): field
     * code, separator, picture and field end, as DocIO `AddOleObject` does.
     *
     * @returns {ParagraphItem[]} The stored items.
     * @private
     */
    createCompanionItems(): ParagraphItem[] {
        const items: ParagraphItem[] = [this.addFieldCodeText(), this.createFieldSeparator()];
        if (this.olePictureValue !== undefined) {
            items.push(new FeatureRunParagraphItem(IMAGES_FEATURE, this.olePictureValue, new WireRunGroup()));
        }
        items.push(this.createFieldEnd());
        return items;
    }

    /**
     * The companion items of the object, in document order.
     *
     * @returns {ParagraphItem[]} The field code, separator, picture and field end that exist.
     * @private
     */
    ownedItems(): ParagraphItem[] {
        const items: ParagraphItem[] = [];
        for (const item of [this.fieldCodeValue, this.fieldSeparatorValue, this.olePictureValue, this.fieldEndValue]) {
            if (item !== undefined) {
                items.push(item);
            }
        }
        return items;
    }

    /**
     * Creates a detached copy of the object together with copies of its field code, separator, picture and field
     * end. The copy has no relationship: it writes its own embedding part (or link) when it is saved. When the
     * paragraph of the object is cloned, the copy is linked to the cloned items of that paragraph instead.
     *
     * @returns {OleObject} The copy.
     * @public
     */
    clone(): OleObject {
        const copy: OleObject = new OleObject();
        copy.displayAsIconValue = this.displayAsIconValue;
        copy.linkTypeValue = this.linkTypeValue;
        copy.linkPathValue = this.linkPath;
        copy.objectTypeValue = this.objectTypeValue;
        copy.oleObjectTypeValue = this.oleObjectTypeValue;
        copy.nativeDataValue = this.nativeData;
        copy.containerValue = this.container;
        copy.packageFileNameValue = this.packageFileNameValue;
        copy.oleStorageNameValue = this.oleStorageNameValue;
        copy.updateModeValue = this.updateModeValue;
        copy.lockedFieldValue = this.lockedFieldValue;
        copy.linkTypeDescriptionValue = this.linkTypeDescriptionValue;
        copy.fieldCodesValue = this.fieldCodesValue;
        copy.fieldCodeValue = this.fieldCodeValue === undefined ? undefined : this.fieldCodeValue.clone();
        copy.fieldSeparatorValue = this.fieldSeparatorValue === undefined ? undefined : this.fieldSeparatorValue.clone();
        this.bindPictureHost();
        copy.olePictureValue = this.olePictureValue === undefined ? undefined : this.olePictureValue.clone();
        copy.fieldEndValue = this.fieldEndValue === undefined ? undefined : this.fieldEndValue.clone();
        for (const item of copy.ownedItems()) {
            item.skipDocxItem = true;
        }
        cloneOrigins.set(copy, {
            code: this.fieldCodeValue, separator: this.fieldSeparatorValue, picture: this.olePictureValue, end: this.fieldEndValue
        });
        return copy;
    }

    /**
     * Links a clone to the cloned items of its paragraph (DocIO `CloneRelationsTo` / `UpdateOleItemReferences`):
     * the cloned field code, separator, picture and field end take the place of the copies made by
     * {@link OleObject.clone}, found by their index in the source paragraph.
     *
     * @param {ReadonlyArray<ParagraphItem>} source - The stored items of the source paragraph.
     * @param {ReadonlyArray<ParagraphItem>} clones - The stored items of the cloned paragraph, same order.
     * @returns {void} Nothing is returned.
     * @private
     */
    relinkClonedOwnedItems(source: ReadonlyArray<ParagraphItem>, clones: ReadonlyArray<ParagraphItem>): void {
        const origin: CloneOrigin | undefined = cloneOrigins.get(this);
        if (origin === undefined) {
            return;
        }
        cloneOrigins.delete(this);
        type Finder = (original: ParagraphItem | undefined) => ParagraphItem | undefined;
        const find: Finder = (original: ParagraphItem | undefined): ParagraphItem | undefined => {
            if (original === undefined) {
                return undefined;
            }
            for (let i: number = 0; i < source.length; i += 1) {
                if (unwrapLeaf(source[i as number]) === original) {
                    return unwrapLeaf(clones[i as number]);
                }
            }
            return undefined;
        };
        const code: ParagraphItem | undefined = find(origin.code);
        const separator: ParagraphItem | undefined = find(origin.separator);
        const picture: ParagraphItem | undefined = find(origin.picture);
        const end: ParagraphItem | undefined = find(origin.end);
        if (code instanceof TextRange) {
            this.fieldCodeValue = code;
        }
        if (separator instanceof FieldMark) {
            this.fieldSeparatorValue = separator;
        }
        if (picture instanceof Picture) {
            this.olePictureValue = picture;
        }
        if (end instanceof FieldMark) {
            this.fieldEndValue = end;
        }
        for (const item of this.ownedItems()) {
            item.skipDocxItem = true;
        }
    }

    /**
     * Drops the package data of the object and of its picture when the object leaves a paragraph (DocIO
     * `WOleObject.Detach`): the embedded part or external link, its relationship and content-type override, and
     * the media of the picture.
     *
     * @param {WordDocument | undefined} document - The document the object was removed from.
     * @returns {void} Nothing is returned.
     * @private
     */
    releaseOwnedItems(document: WordDocument | undefined): void {
        if (document === undefined) {
            return;
        }
        const part: FeaturePartState = document.featurePart(OLE_OBJECT);
        const catalog: OleObjectCatalog | undefined = part instanceof OleObjectCatalog ? part : undefined;
        if (this.relationshipIdValue.length > 0) {
            // Keep the data so that the object can be added again; it then writes a part of its own.
            this.nativeDataValue = this.nativeData;
            this.containerValue = this.container;
            this.linkPathValue = this.linkPath;
            if (catalog !== undefined) {
                catalog.removeEntry(this.relationshipIdValue);
            }
            this.relationshipIdValue = '';
        }
        const picture: Picture | undefined = this.olePictureValue;
        if (picture !== undefined) {
            const images: ReturnType<typeof imagesFor> = imagesFor(document);
            if (picture.isPendingRelationship()) {
                images.discardPendingImage(picture);
            } else {
                const relationshipId: string = picture.relationshipId;
                // The media part is shared by pictures with identical bytes: keep it while another picture uses it.
                let shared: boolean = false;
                visitParagraphsInDocumentOrder(document, (paragraph: Paragraph): void => {
                    for (const other of picturesInParagraph(paragraph)) {
                        if (other !== picture && other.relationshipId === relationshipId) {
                            shared = true;
                        }
                    }
                });
                if (!shared) {
                    images.removeEntry(relationshipId);
                }
            }
        }
        this.anchoringParagraphValue = undefined;
    }

    /**
     * Builds the object from the parsed `w:object` content.
     *
     * @param {OleObjectXmlData} data - The data.
     * @returns {OleObject} The object.
     * @private
     */
    static fromXmlData(data: OleObjectXmlData): OleObject {
        const object: OleObject = new OleObject();
        object.linkTypeValue = data.linkType;
        if (data.progId !== undefined && data.progId.length > 0) {
            object.objectType = data.progId;
        }
        if (data.oleStorageName !== undefined && data.oleStorageName.length > 0) {
            object.oleStorageNameValue = data.oleStorageName;
        }
        // DocIO: the icon is the default, `DrawAspect="Content"` clears it.
        object.displayAsIconValue = data.displayAsIcon === undefined ? true : data.displayAsIcon;
        if (data.updateMode !== undefined) {
            object.updateModeValue = data.updateMode;
        }
        object.lockedFieldValue = data.lockedField;
        object.linkTypeDescriptionValue = data.linkTypeDescription;
        object.fieldCodesValue = data.fieldCodes;
        object.relationshipIdValue = data.relationshipId === undefined ? '' : data.relationshipId;
        object.linkPathValue = undefined;
        const picture: Picture = new Picture({
            relationshipId: data.imageRelationshipId === undefined ? '' : data.imageRelationshipId,
            width: data.width === undefined ? DEFAULT_SIZE_POINTS : data.width,
            height: data.height === undefined ? DEFAULT_SIZE_POINTS : data.height,
            ...(data.alternativeText === undefined ? {} : { description: data.alternativeText }),
            ...(data.title === undefined ? {} : { title: data.title })
        });
        object.setOlePicture(picture);
        return object;
    }
}

/**
 * The relationship target of a link path (DocIO: spaces are escaped and a `file:///` scheme is added).
 *
 * @param {string} path - The link path.
 * @returns {string} The target.
 */
function toLinkTarget(path: string): string {
    const escaped: string = path.split(' ').join('%20');
    return escaped.length > 0 && escaped.indexOf('file:///') === -1 ? 'file:///' + escaped : escaped;
}

function parseOleObject(element: OpenXmlElement): OleObject | undefined {
    if (!isWml(element, 'object')) {
        return undefined;
    }
    const data: OleObjectXmlData | undefined = readOleObjectXml(element);
    return data === undefined ? undefined : OleObject.fromXmlData(data);
}

/**
 * Checks that every relationship id an OLE object writes (`o:OLEObject/@r:id`, `v:imagedata/@r:id`) resolves to a part
 * or an external link of the package, so that a dangling id never reaches the saved document.
 *
 * @param {WordDocument} document - The document.
 * @param {OleObjectCatalog} catalog - The OLE catalog.
 * @param {ReadonlyArray<OleObject>} objects - The objects of the document.
 * @returns {void} Nothing is returned.
 * @throws DocxError `content/invalid-ole-object` for an unresolved relationship.
 * @private
 */
export function validateOleRelationships(document: WordDocument, catalog: OleObjectCatalog, objects: ReadonlyArray<OleObject>): void {
    for (const object of objects) {
        const id: string = object.relationshipId;
        if (object.isPendingRelationship()) {
            throw new DocxError('content/invalid-ole-object', 'OLE object has data but no relationship was written for it');
        }
        if (id.length > 0 && catalog.bytesForRelationship(id) === undefined && catalog.targetForRelationship(id) === undefined) {
            throw new DocxError('content/invalid-ole-object', `OLE relationship ${id} does not resolve to a package part or link`);
        }
        const picture: Picture | undefined = object.olePicture;
        if (picture !== undefined && picture.relationshipId.length > 0
            && imagesFor(document).bytesForRelationship(picture.relationshipId) === undefined) {
            throw new DocxError('content/invalid-ole-object', `OLE picture relationship ${picture.relationshipId} does not resolve to an image part`);
        }
    }
}

let registered: boolean = false;

/**
 * Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetOleObjectFeatureForTests(): void {
    registered = false;
}

/**
 * Register the OLE-object run-leaf handler. Idempotent.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerOleObjectFeature(): void {
    if (registered) {
        return;
    }
    registered = true;
    registerFeature({ id: OLE_OBJECT });
    registerFeatureMultiPartHandler({
        featureId: OLE_OBJECT,
        relationshipTypes: [OLE_OBJECT_RELATIONSHIP_TYPE, PACKAGE_RELATIONSHIP_TYPE],
        loadParts(pkg: OpcPackage, ctx: FeatureMultiPartLoadContext): OleObjectCatalog {
            return loadOleObjectCatalog(pkg, ctx.mainPartName);
        }
    });
    registerFeatureMaterializeHandler({
        featureId: OLE_OBJECT,
        materialize(document: WordDocument): void {
            const part: FeaturePartState = document.featurePart(OLE_OBJECT);
            if (part instanceof OleObjectCatalog) {
                const objects: ReadonlyArray<OleObject> = oleObjectsInDocument(document);
                part.materializePending(document, objects);
                validateOleRelationships(document, part, objects);
            }
        }
    });
    registerFeatureRunLeafHandler({
        featureId: OLE_OBJECT,
        wmlLocalName: 'object',
        tryParse: parseOleObject
    });
}

/**
 * Whether a paragraph item is an OLE object.
 *
 * @param {ParagraphItem} item - The item.
 * @returns {boolean} The result.
 * @private
 */
export function isOleObjectLeaf(item: ParagraphItem): item is OleObject {
    return item instanceof OleObject;
}

/**
 * OLE objects in a paragraph, in document order.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {ReadonlyArray<OleObject>} The result.
 * @private
 */
export function oleObjectsInParagraph(paragraph: Paragraph): ReadonlyArray<OleObject> {
    const found: OleObject[] = [];
    for (const item of paragraph.items.toArray()) {
        if (item instanceof OleObject) {
            item.bindAnchoringParagraph(paragraph);
            found.push(item);
        }
    }
    return found;
}

/**
 * OLE objects of the Main Document body (tables included), in document order.
 *
 * @param {WordDocument} document - The document.
 * @returns {ReadonlyArray<OleObject>} The result.
 * @private
 */
export function oleObjectsInDocument(document: WordDocument): ReadonlyArray<OleObject> {
    const found: OleObject[] = [];
    visitParagraphsInDocumentOrder(document, (paragraph: Paragraph): void => {
        found.push(...oleObjectsInParagraph(paragraph));
    });
    return found;
}

/**
 * Author one OLE object and append it to the paragraph, following DocIO `WParagraph.AppendOleObject`: the object
 * is created and inserted, then gets its picture, link type, type, container and field structure (field code,
 * separator, picture, field end), all as items of the paragraph.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @param {Uint8Array} bytes - The bytes of the file.
 * @param {Picture} picture - The picture of the object; the object takes it over.
 * @param {OleObjectType | string | OleLinkType} typeExtensionOrLink - The object type, the file extension of a
 * package, or the link type.
 * @returns {OleObject} The new object.
 * @throws DocxError `content/invalid-ole-object` for empty bytes, a missing picture or the package type.
 * @throws DocxError `feature/not-registered` when the module was not registered before the document was loaded.
 * @private
 */
export function appendOleObjectToParagraph(
    paragraph: Paragraph,
    bytes: Uint8Array,
    picture: Picture,
    typeExtensionOrLink: OleObjectType | string | OleLinkType
): OleObject {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
        throw new DocxError('content/invalid-ole-object', 'appendOleObject requires non-empty bytes for the OLE object');
    }
    if (!(picture instanceof Picture)) {
        throw new DocxError('content/invalid-ole-object', 'appendOleObject requires a Picture for the OLE object');
    }
    const document: WordDocument = paragraph.owningDocument();
    const part: FeaturePartState = document.featurePart(OLE_OBJECT);
    if (!(part instanceof OleObjectCatalog)) {
        throw new DocxError('feature/not-registered', 'OLE object catalog was not loaded; call registerOleObjectFeature() before WordDocument.open');
    }
    let linkType: OleLinkType = OleLinkType.Embed;
    let type: OleObjectType | undefined;
    let dataPath: string | undefined;
    if (typeof typeExtensionOrLink === 'number') {
        if (typeExtensionOrLink === OleObjectType.Package) {
            throw new DocxError('content/invalid-ole-object', 'Use appendOleObject(bytes, picture, extension); the package type is invalid in this context');
        }
        type = typeExtensionOrLink;
    } else if (typeExtensionOrLink === OleLinkType.Embed || typeExtensionOrLink === OleLinkType.Link) {
        linkType = typeExtensionOrLink;
    } else {
        type = OleObjectType.Package;
        dataPath = 'Package.' + String(typeExtensionOrLink).split('.').join('');
    }

    const origin: ContainerOrigin | undefined = type === undefined ? containerOrigins.get(bytes) : undefined;
    // A picture cloned from another document carries its image bytes; they get a media part in this document.
    picture.adoptCloneBytes(document);
    if (!picture.isPendingRelationship() && imagesFor(document).bytesForRelationship(picture.relationshipId) === undefined) {
        throw new DocxError('content/invalid-ole-object', 'appendOleObject requires a picture whose image data belongs to this document or is cloned with it');
    }

    const ole: OleObject = new OleObject();
    paragraph.items.add(ole);
    ole.setOlePicture(picture);
    ole.setLinkType(linkType);
    if (type !== undefined) {
        ole.objectType = OleTypeConvertor.toString(type, false);
        ole.oleObjectType = type;
    } else if (origin !== undefined) {
        ole.oleObjectType = origin.oleObjectType;
        ole.objectType = origin.objectType;
        ole.displayAsIcon = origin.displayAsIcon;
        dataPath = origin.packageFileName.length > 0 ? origin.packageFileName : undefined;
    }
    ole.createOleObjContainer(bytes, dataPath);
    if (linkType === OleLinkType.Link) {
        // DocIO LinkOptions: the link field carries the stored switches.
        ole.linkTypeDescription = 'EnhancedMetaFile';
        ole.lockedField = false;
        ole.fieldCodes = '\\\\f 0';
    }
    paragraph.items.add(ole.addFieldCodeText());
    paragraph.items.add(ole.createFieldSeparator());
    paragraph.items.add(picture);
    paragraph.items.add(ole.createFieldEnd());
    return ole;
}

/**
 * Remove an OLE object from its paragraph together with its field code, separator, picture and field end, and drop
 * its embedding part or external link, the relationships and the picture media on the next save.
 *
 * @param {WordDocument} document - The document.
 * @param {Paragraph} paragraph - The paragraph.
 * @param {OleObject} object - The object.
 * @returns {void} Nothing is returned.
 * @throws DocxError `content/invalid-ole-object` when the object is not in the paragraph.
 * @private
 */
export function removeOleObject(document: WordDocument, paragraph: Paragraph, object: OleObject): void {
    if (paragraph.items.indexOf(object) === -1) {
        throw new DocxError('content/invalid-ole-object', 'OLE object is not in this paragraph');
    }
    paragraph.items.remove(object);
}

/**
 * Package catalog for a loaded document.
 *
 * @param {WordDocument} document - The document.
 * @returns {OleObjectCatalog} The result.
 * @throws DocxError `feature/not-registered` when the module was not registered before load.
 * @private
 */
export function oleObjectCatalog(document: WordDocument): OleObjectCatalog {
    const part: FeaturePartState = document.featurePart(OLE_OBJECT);
    if (!(part instanceof OleObjectCatalog)) {
        throw new DocxError('feature/not-registered', 'OLE object catalog was not loaded; call registerOleObjectFeature() before WordDocument.open');
    }
    return part;
}

Paragraph.prototype.appendOleObject = function (
    this: Paragraph,
    bytes: Uint8Array,
    picture: Picture,
    typeExtensionOrLink: OleObjectType | string | OleLinkType
): OleObject {
    return appendOleObjectToParagraph(this, bytes, picture, typeExtensionOrLink);
};
registerOleObjectFeature();
