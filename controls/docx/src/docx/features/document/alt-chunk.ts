import { BodyItem } from './body-item';
import { Body } from './body';
import { EntityType } from './entity-type';
import { FeatureBlock } from './feature-block';
import { WordDocument } from './document';
import { Section } from './section';
import { HeaderFooter } from './headers-footers';
import { Paragraph } from './paragraph';
import { ParagraphItem } from './paragraph-item';
import { ImportOptions } from './import-options';
import { parseOnOff } from './on-off';
import { elementChildren, isWml } from './wml';
import { serializeBodyBlocks } from './body-blocks';
import { collectItemBodies, visitBlocksInDocumentOrder } from '../../core/registry/index';
import { FeatureBodyBlock, registerBodyItemAdapter } from './body-item-adapters';
import {
    partByName, relationshipsForPart, officeDocumentPartName, withAddedPart, withContentTypeOverride, withPartRelationships,
    OpcPackage
} from '../../core/opc/index';
import { partName, partNameKey, resolveInternalTarget, PartName } from '../../core/opc/part-name';
import {
    allocateRelationshipId, relationshipsWith, TargetMode, OpcRelationship, RelationshipId, Relationships
} from '../../core/opc/relationships';
import { featureId, registerFeature, registerFeatureBlockHandler } from '../../core/registry/index';
import { FeatureId } from '../../core/registry/feature-registry';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { PackagePart, withRemovedPart } from '../../core/opc/package';
import { TextWatermark } from '../watermark/model';

const ALT_CHUNK: FeatureId = featureId('alt-chunk');

/**
 * Transitional aFChunk relationship (ECMA-376-4 §9.2.1).
 *
 * @public
 */
export const AFCHUNK_RELATIONSHIP_TYPE: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/aFChunk';
/**
 * Strict aFChunk relationship (ECMA-376-1 §11.3.1).
 *
 * @public
 */
export const STRICT_AFCHUNK_RELATIONSHIP_TYPE: string = 'http://purl.oclc.org/ooxml/officeDocument/relationships/aFChunk';
const AFCHUNK_RELATIONSHIP_TYPES: string[] = [
    AFCHUNK_RELATIONSHIP_TYPE,
    STRICT_AFCHUNK_RELATIONSHIP_TYPE
];

/** Office relationships namespaces carrying `r:id` (Transitional and Strict). */
const OFFICE_RELATIONSHIPS_NAMESPACES: string[] = [
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'http://purl.oclc.org/ooxml/officeDocument/relationships'
];

/** File extensions of the parts the current importers can open. */
const UPDATABLE_EXTENSIONS: string[] = ['docx', 'dotx', 'docm', 'dotm', 'html', 'htm'];
/** Content types of the parts the current importers can open. */
const UPDATABLE_CONTENT_TYPES: string[] = [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.template.main+xml',
    'application/vnd.ms-word.document.macroenabled.main+xml',
    'application/vnd.ms-word.template.macroenabledtemplate.main+xml',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.template',
    'application/vnd.ms-word.document.macroenabled.12',
    'application/vnd.ms-word.template.macroenabled.12',
    'text/html'
];

/** Deepest chain of nested Alternate Chunk parts that is followed, which stops self-referencing packages. */
const MAX_NESTING_DEPTH: number = 16;
let nestingDepth: number = 0;

/**
 * A story of a document that can hold Alternate Chunks besides the section bodies (headers and footers,
 * footnotes, endnotes, comments).
 *
 * @private
 */
export interface AlternateChunkSource {
    /** Bodies of the stories to scan. */
    bodies(document: WordDocument): ReadonlyArray<Body>;
    /** The part that stores `body`, or `undefined` when the body is not one of this source's stories. */
    ownerPart(body: Body, document: WordDocument): PartName | undefined;
    /** Called after a chunk of `body` was replaced, so the part is written back on save. */
    changed?(body: Body, document: WordDocument): void;
}

const sources: Map<string, AlternateChunkSource> = new Map<string, AlternateChunkSource>();
let pictureNormalizer: ((paragraph: Paragraph) => void) | undefined;

/**
 * Registers a story source.
 *
 * @param {string} id - Identifies the source; registering the same id again replaces it.
 * @param {AlternateChunkSource} source - The source.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerAlternateChunkSource(id: string, source: AlternateChunkSource): void {
    sources.set(id, source);
}

/**
 * Registers the callback that sets ordinary pictures of an imported paragraph to inline wrapping, used when the
 * content lands in a text box or shape.
 *
 * @param {Function} normalize - The callback.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerAlternateChunkPictureNormalizer(normalize: (paragraph: Paragraph) => void): void {
    pictureNormalizer = normalize;
}

let shapeAdopter: ((body: Body, map: (id: string) => string | undefined) => void) | undefined;

/**
 * Registers the callback that rewrites the relationship ids of the shapes in an imported body (pictures and links
 * that the shape keeps as preserved XML), given the function that maps an id of the chunk part to the owner part.
 *
 * @param {Function} adopt - The callback.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerAlternateChunkShapeAdopter(adopt: (body: Body, map: (id: string) => string | undefined) => void): void {
    shapeAdopter = adopt;
}

/**
 * The content of a chunk for a place that holds preserved XML (the text box of a VML shape): the XML of the chunk's
 * body items and the function that maps relationship ids of the chunk part to the owner part.
 *
 * @private
 */
export type TextBoxChunkContent = { elements: OpenXmlElement[]; map: (id: string) => string | undefined };
/** Gives the content of the chunk that a relationship id names, or `undefined` when the chunk is kept. @private */
export type TextBoxChunkExpander = (id: string) => TextBoxChunkContent | undefined;

let textBoxExpander: ((paragraph: Paragraph, expand: TextBoxChunkExpander) => void) | undefined;

/**
 * Registers the callback that replaces the chunks written in the text boxes that are preserved XML (VML shapes) of
 * a paragraph.
 *
 * @param {Function} expander - The callback.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerAlternateChunkTextBoxExpander(expander: (paragraph: Paragraph, expand: TextBoxChunkExpander) => void): void {
    textBoxExpander = expander;
}

/**
 * Name for a copy of a part that no part of `pkg` uses yet.
 *
 * @param {OpcPackage} pkg - The destination package.
 * @param {PartName} name - The name in the source package.
 * @returns {PartName} `name` itself, or `name` with a counter before the extension.
 * @private
 */
function uniquePartName(pkg: OpcPackage, name: PartName): PartName {
    const taken: Set<string> = new Set<string>(pkg.parts.map((part: PackagePart): string => partNameKey(part.name)));
    const dot: number = name.lastIndexOf('.');
    const stem: string = dot < 0 ? name : name.slice(0, dot);
    const extension: string = dot < 0 ? '' : name.slice(dot);
    let result: PartName = name;
    let counter: number = 0;
    while (taken.has(partNameKey(result))) {
        counter += 1;
        result = partName(`${stem}${String(counter)}${extension}`);
    }
    return result;
}

function relationshipIdAttribute(element: OpenXmlElement): OpenXmlAttribute | undefined {
    return element.attributes.find((attribute: OpenXmlAttribute) => attribute.localName === 'id' &&
        (OFFICE_RELATIONSHIPS_NAMESPACES.indexOf(attribute.namespaceUri) !== -1 ||
            attribute.prefix === 'r' ||
            attribute.namespaceUri === ''));
}

/**
 * Copies an image or external relationship of another package into the owner part of `context`, with a new id and,
 * for an image, a copy of the media part. Other relationship types are not copied.
 *
 * @param {OpcPackage} sourcePackage - The package that has the relationship.
 * @param {PartName} sourcePart - The part that owns the relationship.
 * @param {OpcRelationship} relationship - The relationship.
 * @param {ChunkContext} context - The document and owner part that receive it.
 * @returns {string | undefined} The new id, or `undefined` when the relationship is not copied.
 * @private
 */
function copyRelationship(
    sourcePackage: OpcPackage, sourcePart: PartName, relationship: OpcRelationship, context: ChunkContext
): string | undefined {
    const external: boolean = relationship.targetMode === TargetMode.External;
    const media: PackagePart | undefined = external || !/\/image$/.test(relationship.type) ? undefined
        : partByName(sourcePackage, resolveInternalTarget(relationship.target, sourcePart));
    if (!external && media === undefined) {
        return undefined;
    }
    let newId: RelationshipId | undefined;
    context.document.updateOpcPackage((pkg: OpcPackage): OpcPackage => {
        const rels: Relationships = relationshipsForPart(pkg, context.ownerPart);
        let next: OpcPackage = pkg;
        let target: string = relationship.target;
        if (media !== undefined) {
            const name: PartName = uniquePartName(pkg, media.name);
            next = withAddedPart(next, { name, contentType: media.contentType, data: media.data });
            next = withContentTypeOverride(next, name, media.contentType);
            target = relativeTarget(context.ownerPart, name);
        }
        newId = allocateRelationshipId(new Set<string>(rels.items.map((rel: OpcRelationship): string => rel.id)));
        const copy: OpcRelationship = { ...relationship, id: newId, target };
        return withPartRelationships(next, context.ownerPart, relationshipsWith([...rels.items, copy], rels.opaque));
    });
    return newId;
}

/**
 * Maps relationship ids of the main part of `imported` to relationships of the owner part of `context`, copying
 * each relationship once, on first use.
 *
 * @param {WordDocument} imported - The opened chunk document.
 * @param {ChunkContext} context - The document and owner part that receive the content.
 * @returns {Function} The mapping; it gives `undefined` for an id that is not copied.
 * @private
 */
function relationshipMapper(imported: WordDocument, context: ChunkContext): (id: string) => string | undefined {
    const sourcePackage: OpcPackage = imported.opcPackage();
    const sourcePart: PartName = officeDocumentPartName(sourcePackage);
    const sourceRelationships: Relationships = relationshipsForPart(sourcePackage, sourcePart);
    const mapped: Map<string, string | undefined> = new Map<string, string | undefined>();
    return (id: string): string | undefined => {
        if (!mapped.has(id)) {
            const relationship: OpcRelationship | undefined =
                sourceRelationships.items.find((rel: OpcRelationship): boolean => rel.id === id);
            mapped.set(id, relationship === undefined ? undefined
                : copyRelationship(sourcePackage, sourcePart, relationship, context));
        }
        return mapped.get(id);
    };
}

function extensionOf(path: string): string {
    const dot: number = path.lastIndexOf('.');
    return dot < 0 ? '' : path.slice(dot + 1).toLowerCase();
}

/**
 * Relationship target of `to` as written in the relationships of `from`.
 *
 * @param {PartName} from - The owner part.
 * @param {PartName} to - The target part.
 * @returns {string} The relative target.
 * @private
 */
function relativeTarget(from: PartName, to: PartName): string {
    const fromDirectories: string[] = from.split('/').slice(1, -1);
    const toSegments: string[] = to.split('/').slice(1);
    let common: number = 0;
    while (common < fromDirectories.length && common < toSegments.length - 1 &&
        fromDirectories[common as number] === toSegments[common as number]) {
        common += 1;
    }
    const up: string[] = fromDirectories.slice(common).map((): string => '..');
    return [...up, ...toSegments.slice(common)].join('/');
}

function outermostBody(body: Body): Body {
    let current: Body = body;
    for (; ;) {
        const enclosing: Body | undefined = current.enclosingBody();
        if (enclosing === undefined) {
            return current;
        }
        current = enclosing;
    }
}

/**
 * The part whose relationships hold the relationship ids of Alternate Chunks in `body`.
 *
 * @param {Body} body - The body that holds the chunk.
 * @param {WordDocument} document - The document.
 * @returns {PartName | undefined} The part name, or `undefined` for a body that is not stored in the package.
 * @private
 */
function ownerPartOf(body: Body, document: WordDocument): PartName | undefined {
    const outer: Body = outermostBody(body);
    for (const source of sources.values()) {
        const found: PartName | undefined = source.ownerPart(outer, document);
        if (found !== undefined) {
            return found;
        }
    }
    const section: Section | undefined = outer.owningSection();
    return section !== undefined && section.body === outer ? officeDocumentPartName(document.opcPackage()) : undefined;
}

/** The marker interfaces of bookmark items, read through `entityType` so that this module does not import the bookmarks feature. */
type BookmarkMarkerEnd = ParagraphItem & { isAfterParagraphMark: boolean; readonly name: string; clone(): ParagraphItem };
type BookmarkMarkerStart = ParagraphItem & { readonly name: string; clone(): ParagraphItem };

function isBookmarkStart(item: ParagraphItem): item is BookmarkMarkerStart {
    return item.entityType === EntityType.BookmarkStart;
}

function isBookmarkEnd(item: ParagraphItem): item is BookmarkMarkerEnd {
    return item.entityType === EntityType.BookmarkEnd;
}

type PartRelationshipsOf = { readonly source: PartName; readonly relationships: Relationships };
type ChunkContext = { readonly document: WordDocument; readonly ownerPart: PartName };

/**
 * Identifies the chunk part that an expanded chunk referenced, so the package can be cleaned afterwards.
 *
 * @private
 */
export type AlternateChunkRelease = { readonly ownerPart: PartName; readonly targetId: string };

type ImportedRange = { first: BodyItem | undefined; last: BodyItem | undefined; pendingTail?: Paragraph };

/**
 * Represents an Alternate Chunk in a Word document.
 *
 * @private
 */
export class AlternateChunk extends BodyItem implements FeatureBlock {
    private readonly template: OpenXmlElement;
    private readonly relationshipIdAttributeValue: OpenXmlAttribute | undefined;
    private targetIdValue: string | undefined;
    private contentPathValue: string | undefined;
    private contentTypeValue: string | undefined;
    private importOptionValue: ImportOptions = ImportOptions.UseDestinationStyles;
    private resolvedFor: ChunkContext | undefined;
    private cloneOrigin: ChunkContext | undefined;
    /** Bookmark markers written directly around the chunk. */
    private altChunkBookmarksValue: ParagraphItem[] = [];

    /** The chunk was written inside a paragraph; it merges into the paragraph that precedes it. @private */
    isParagraphItem: boolean = false;
    /** The chunk followed the section properties in the body. @private */
    isAltChunkAfterSectionProperties: boolean = false;
    /** The document had a single section when the update started. @private */
    isOwnerDocHavingOneSection: boolean = false;
    /** The chunk is the first one of a single-section document. @private */
    isFirstChunk: boolean = false;
    /** The chunk is the last one of a single-section document. @private */
    isLastChunk: boolean = false;
    /** Last section of the first chunk's content, handed to the last chunk. @private */
    firstChunkLastSection: Section | undefined;

    /**
     * @param {OpenXmlElement} template - The parsed `w:altChunk` element, used for namespace and `r:id` attribute shape.
     * @private
     */
    constructor(template: OpenXmlElement) {
        super();
        this.template = template;
        this.relationshipIdAttributeValue = relationshipIdAttribute(template);
        this.targetIdValue = this.relationshipIdAttributeValue === undefined ? undefined : this.relationshipIdAttributeValue.value;
        for (const properties of elementChildren(template)) {
            if (!isWml(properties, 'altChunkPr')) {
                continue;
            }
            for (const child of elementChildren(properties)) {
                if (isWml(child, 'matchSrc') && parseOnOff(child) === true) {
                    this.importOptionValue = ImportOptions.KeepSourceFormatting;
                }
            }
        }
    }

    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.AlternateChunk;
    }

    /**
     * The parsed element this chunk was read from.
     *
     * @returns {OpenXmlElement} The element.
     * @private
     */
    get sourceElement(): OpenXmlElement {
        return this.template;
    }

    /**
     * Relationship id (`r:id`) that references the chunk part.
     *
     * @returns {string | undefined} The id.
     * @private
     */
    get targetId(): string | undefined {
        this.ensureResolved();
        return this.targetIdValue;
    }

    /**
     * Package part name of the chunk content, resolved against the owning part.
     *
     * @returns {string | undefined} The part name.
     * @private
     */
    get contentPath(): string | undefined {
        this.ensureResolved();
        return this.contentPathValue;
    }

    /**
     * Content type of the chunk part as registered in `[Content_Types].xml`.
     *
     * @returns {string | undefined} The content type.
     * @private
     */
    get contentType(): string | undefined {
        this.ensureResolved();
        return this.contentTypeValue;
    }

    /**
     * How the imported content is formatted: source formatting for `matchSrc`, destination styles otherwise.
     *
     * @returns {ImportOptions} The import option.
     * @private
     */
    get importOption(): ImportOptions {
        return this.importOptionValue;
    }

    /**
     * Bookmark markers that sit directly around the chunk, in document order.
     *
     * @returns {ReadonlyArray<ParagraphItem>} The markers.
     * @private
     */
    get altChunkBookmarks(): ReadonlyArray<ParagraphItem> {
        return this.altChunkBookmarksValue;
    }

    /**
     * Records that the chunk was written inside a paragraph.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    markAsParagraphItem(): void {
        this.isParagraphItem = true;
    }

    /**
     * @returns {boolean} Whether the chunk is written inside the paragraph that precedes it.
     * @private
     */
    isParagraphLevel(): boolean {
        return this.isParagraphItem;
    }

    /**
     * Takes a bookmark marker that sits directly before or after the chunk.
     *
     * @param {ParagraphItem} marker - The marker.
     * @returns {boolean} True when the marker is a bookmark start or end and now belongs to the chunk.
     * @private
     */
    adoptBookmarkMarker(marker: ParagraphItem): boolean {
        if (!isBookmarkStart(marker) && !isBookmarkEnd(marker)) {
            return false;
        }
        this.altChunkBookmarksValue.push(marker);
        return true;
    }

    private context(): ChunkContext | undefined {
        const body: Body | undefined = this.ownerTextBody;
        if (body === undefined) {
            return undefined;
        }
        let document: WordDocument;
        try {
            document = this.owningDocument();
        } catch (_error) {
            // A body that is not (yet) part of a document has nothing to resolve against.
            return undefined;
        }
        const ownerPart: PartName | undefined = ownerPartOf(body, document);
        return ownerPart === undefined ? undefined : { document, ownerPart };
    }

    /**
     * Resolves the relationship target and content type against the part that owns the chunk, or, when the chunk
     * moved to another document or part, copies the chunk part and its relationship there. A missing relationship
     * or part leaves the metadata undefined; the element is still written back unchanged.
     *
     * @returns {ChunkContext | undefined} The document and owner part, or `undefined` when the chunk is detached.
     * @private
     */
    private ensureResolved(): ChunkContext | undefined {
        const context: ChunkContext | undefined = this.context();
        if (context === undefined) {
            return undefined;
        }
        const resolved: ChunkContext | undefined = this.resolvedFor;
        if (resolved !== undefined && resolved.document === context.document && resolved.ownerPart === context.ownerPart) {
            return context;
        }
        const origin: ChunkContext | undefined = this.cloneOrigin !== undefined ? this.cloneOrigin : resolved;
        this.cloneOrigin = undefined;
        if (origin !== undefined && this.contentPathValue !== undefined) {
            this.copyPart(origin, context);
        } else {
            this.resolveTarget(context);
        }
        this.resolvedFor = context;
        return context;
    }

    private resolveTarget(context: ChunkContext): void {
        const id: string | undefined = this.targetIdValue;
        if (id === undefined) {
            return;
        }
        const pkg: OpcPackage = context.document.opcPackage();
        for (const rel of relationshipsForPart(pkg, context.ownerPart).items) {
            if (rel.id !== id) {
                continue;
            }
            if (AFCHUNK_RELATIONSHIP_TYPES.indexOf(rel.type) === -1 || rel.targetMode === TargetMode.External) {
                return;
            }
            const part: PackagePart | undefined = partByName(pkg, resolveInternalTarget(rel.target, context.ownerPart));
            if (part !== undefined) {
                this.contentPathValue = part.name;
                this.contentTypeValue = part.contentType;
            }
            return;
        }
    }

    /**
     * Gives the chunk a relationship in the new owner part. The part is copied under a collision-free name when it
     * comes from another document; the relationship id is unique among the owner part's relationships.
     *
     * @param {ChunkContext} origin - Where the chunk was resolved before.
     * @param {ChunkContext} context - Where the chunk is now.
     * @returns {void} Nothing is returned.
     * @private
     */
    private copyPart(origin: ChunkContext, context: ChunkContext): void {
        const path: string = this.contentPathValue as string;
        const source: PackagePart | undefined = partByName(origin.document.opcPackage(), partName(path));
        if (source === undefined) {
            this.targetIdValue = undefined;
            this.contentPathValue = undefined;
            this.contentTypeValue = undefined;
            return;
        }
        let targetName: PartName = source.name;
        let newId: RelationshipId | undefined;
        context.document.updateOpcPackage((pkg: OpcPackage): OpcPackage => {
            const rels: Relationships = relationshipsForPart(pkg, context.ownerPart);
            const used: Set<string> = new Set<string>(rels.items.map((rel: OpcRelationship): string => rel.id));
            let next: OpcPackage = pkg;
            if (origin.document !== context.document) {
                targetName = uniquePartName(pkg, source.name);
                next = withAddedPart(next, { name: targetName, contentType: source.contentType, data: source.data });
                next = withContentTypeOverride(next, targetName, source.contentType);
            }
            newId = allocateRelationshipId(used);
            const relationship: OpcRelationship = {
                id: newId,
                type: AFCHUNK_RELATIONSHIP_TYPE,
                target: relativeTarget(context.ownerPart, targetName),
                extraAttributes: [],
                children: []
            };
            return withPartRelationships(next, context.ownerPart, relationshipsWith([...rels.items, relationship], rels.opaque));
        });
        this.targetIdValue = newId;
        this.contentPathValue = targetName;
        this.contentTypeValue = source.contentType;
    }

    /**
     * Whether the current importers can open the chunk part (docx, dotx, docm, dotm, html, htm).
     *
     * @returns {boolean} True when the chunk can be expanded.
     * @private
     */
    canBeUpdated(): boolean {
        this.ensureResolved();
        if (this.contentPathValue === undefined) {
            return false;
        }
        if (UPDATABLE_EXTENSIONS.indexOf(extensionOf(this.contentPathValue)) !== -1) {
            return true;
        }
        return this.contentTypeValue !== undefined && UPDATABLE_CONTENT_TYPES.indexOf(this.contentTypeValue.toLowerCase()) !== -1;
    }

    /**
     * Reads the chunk part bytes from the owner package without altering the part.
     *
     * @returns {Uint8Array | undefined} The bytes, or `undefined` when the part is missing.
     * @private
     */
    packageBytes(): Uint8Array | undefined {
        const context: ChunkContext | undefined = this.ensureResolved();
        if (context === undefined || this.contentPathValue === undefined) {
            return undefined;
        }
        const part: PackagePart | undefined = partByName(context.document.opcPackage(), partName(this.contentPathValue));
        return part === undefined ? undefined : part.data;
    }

    /**
     * Replaces this chunk by the content of its part.
     *
     * The chunk part is opened as a document (after its own nested chunks are updated), the chunk is removed from
     * its body and the content is cloned in at the chunk's position using the chunk's import option. A part that
     * is unsupported, missing or cannot be opened leaves the chunk in place.
     *
     * @returns {AlternateChunkRelease | undefined} The relationship to release, or `undefined` when the chunk was kept.
     * @private
     */
    update(): AlternateChunkRelease | undefined {
        const context: ChunkContext | undefined = this.ensureResolved();
        const owner: Body | undefined = this.ownerTextBody;
        const data: Uint8Array | undefined = this.canBeUpdated() ? this.packageBytes() : undefined;
        if (context === undefined || owner === undefined || data === undefined || this.targetIdValue === undefined ||
            nestingDepth >= MAX_NESTING_DEPTH) {
            return undefined;
        }
        const release: AlternateChunkRelease = { ownerPart: context.ownerPart, targetId: this.targetIdValue };
        let imported: WordDocument;
        nestingDepth += 1;
        try {
            imported = WordDocument.open(data);
            imported.updateAlternateChunks();
        } catch (_error) {
            // A part that cannot be opened is preserved as it is.
            return undefined;
        } finally {
            nestingDepth -= 1;
        }
        const document: WordDocument = context.document;
        this.adoptRelationships(imported, context);
        const savedOptions: ImportOptions = document.importOptions;
        const savedImportStyles: boolean = document.importStyles;
        document.importOptions = this.importOptionValue;
        if (this.importOptionValue !== ImportOptions.KeepSourceFormatting) {
            // Without `matchSrc` the destination styles are used, so conflicting styles are not imported.
            document.importStyles = false;
        }
        try {
            const index: number = owner.items.indexOf(this);
            owner.items.removeAt(index);
            const section: Section | undefined = owner.owningSection();
            const sectionBody: Section | undefined = section !== undefined && section.body === owner ? section : undefined;
            const importedSections: ReadonlyArray<Section> = imported.sections.asArray();
            if (this.isOwnerDocHavingOneSection && this.isFirstChunk && sectionBody !== undefined && index === 0) {
                // The first chunk keeps the final headers and footers of its content for the last chunk.
                this.firstChunkLastSection = importedSections[importedSections.length - 1].clone();
            }
            const range: ImportedRange = sectionBody !== undefined && importedSections.length > 1
                ? this.importMultipleSections(document, owner, sectionBody, index, importedSections)
                : this.importSingleSection(owner, sectionBody, index, importedSections);
            this.reinsertBookmarks(range);
            const outer: Body = outermostBody(owner);
            for (const source of sources.values()) {
                if (source.ownerPart(outer, document) !== undefined && source.changed !== undefined) {
                    source.changed(outer, document);
                }
            }
        } finally {
            document.importOptions = savedOptions;
            document.importStyles = savedImportStyles;
        }
        return release;
    }

    /**
     * Gives the shapes of the imported sections relationships in the owner part: the pictures and links that a
     * shape keeps as preserved XML name relationships of the chunk part, which the owner part does not have.
     *
     * @param {WordDocument} imported - The opened chunk document.
     * @param {ChunkContext} context - The document and owner part that receive the content.
     * @returns {void} Nothing is returned.
     * @private
     */
    private adoptRelationships(imported: WordDocument, context: ChunkContext): void {
        if (shapeAdopter === undefined) {
            return;
        }
        const map: (id: string) => string | undefined = relationshipMapper(imported, context);
        for (const section of imported.sections.asArray()) {
            shapeAdopter(section.body, map);
        }
    }

    private importSingleSection(
        owner: Body, sectionBody: Section | undefined, index: number, sections: ReadonlyArray<Section>
    ): ImportedRange {
        if (sectionBody !== undefined && index === 0 && sections.length > 0) {
            this.updateHeadersFooters(sections[0], sectionBody);
        }
        const items: BodyItem[] = [];
        for (const section of sections) {
            items.push(...section.body.items.toArray());
        }
        return this.insertItems(owner, index, items);
    }

    /**
     * Imports a multi-section document into a section body: the first imported section's content takes the chunk's
     * place, the other sections are inserted after the owner section, and the content that followed the chunk moves
     * to the last inserted section.
     *
     * @param {WordDocument} document - The destination document.
     * @param {Body} owner - The section body that held the chunk.
     * @param {Section} ownerSection - The section of `owner`.
     * @param {number} index - Where the chunk was.
     * @param {ReadonlyArray<Section>} sections - The imported sections.
     * @returns {ImportedRange} The first and last imported body items.
     * @private
     */
    private importMultipleSections(
        document: WordDocument, owner: Body, ownerSection: Section, index: number, sections: ReadonlyArray<Section>
    ): ImportedRange {
        const lastOriginal: Section = document.sections[document.sections.count - 1];
        // Headers and footers of the final section are restored after the update when the chunk followed its properties.
        const savedFinal: Section | undefined = this.isAltChunkAfterSectionProperties ? lastOriginal.clone() : undefined;
        // The content after the chunk is carried over as copies, then removed from the owner section.
        const trailing: BodyItem[] = owner.items.toArray().slice(index);
        const carried: BodyItem[] = trailing.map((item: BodyItem): BodyItem => item.clone());
        for (let i: number = trailing.length - 1; i >= 0; i--) {
            owner.items.remove(trailing[i as number]);
        }
        if (this.isOwnerDocHavingOneSection && !this.isFirstChunk) {
            clearHeadersFooters(ownerSection);
        }
        this.updateHeadersFooters(sections[0], ownerSection);
        const range: ImportedRange = this.insertItems(owner, index, sections[0].body.items.toArray());
        const ownerIndex: number = document.sections.indexOf(ownerSection);
        let last: Section = ownerSection;
        for (let i: number = 1; i < sections.length; i++) {
            last = document.sections.insertExisting(ownerIndex + i, sections[i as number].clone());
        }
        const lastItems: BodyItem[] = last.body.items.toArray();
        if (lastItems.length > 0) {
            range.last = lastItems[lastItems.length - 1];
        }
        if (this.isOwnerDocHavingOneSection && this.isLastChunk) {
            clearHeadersFooters(last);
        }
        if (this.firstChunkLastSection !== undefined) {
            this.updateHeadersFooters(this.firstChunkLastSection, last);
        } else {
            last.headersFooters.linkToPrevious = true;
        }
        for (const item of carried) {
            last.body.items.add(item);
        }
        if (savedFinal !== undefined) {
            this.updateHeadersFooters(savedFinal, document.sections[document.sections.count - 1]);
        }
        return range;
    }

    /**
     * Clones `items` into `owner` at `index`, merging the first item into the preceding paragraph when the chunk
     * was written inside a paragraph.
     *
     * @param {Body} owner - The body that receives the content.
     * @param {number} index - Where the content goes.
     * @param {ReadonlyArray<BodyItem>} items - The imported items.
     * @returns {ImportedRange} The first and last body items that hold imported content.
     * @private
     */
    private insertItems(owner: Body, index: number, items: ReadonlyArray<BodyItem>): ImportedRange {
        const range: ImportedRange = { first: undefined, last: undefined };
        const forShape: boolean = isShapeTextBody(owner);
        let at: number = index;
        let rest: ReadonlyArray<BodyItem> = items;
        const first: BodyItem | undefined = items[0];
        const before: BodyItem | undefined = index > 0 ? owner.items.toArray()[index - 1] : undefined;
        if (this.isParagraphItem && first instanceof Paragraph && before instanceof Paragraph) {
            at = this.mergeFirstParagraph(owner, index, before, first, range);
            rest = items.slice(1);
        } else if (this.isParagraphItem && first !== undefined && before instanceof Paragraph && firstTableParagraph(first) !== undefined) {
            at = this.mergeFirstTable(owner, index, before, first, range);
            rest = items.slice(1);
        }
        for (const item of rest) {
            const copy: BodyItem = item.clone();
            owner.items.insert(at, copy);
            at += 1;
            if (range.first === undefined) {
                range.first = copy;
            }
            range.last = copy;
            if (forShape) {
                normalizePictures(copy);
            }
        }
        if (range.pendingTail !== undefined) {
            // The paragraph that held the chunk keeps its formatting, empty, after the imported content.
            owner.items.insert(at, range.pendingTail);
            range.pendingTail.items.clear();
        }
        return range;
    }

    /**
     * Merges the first imported paragraph into the paragraph that precedes the chunk: the paragraph takes the
     * imported style and formatting and the imported inline content is appended to it. A copy of the original
     * paragraph, emptied, is kept after the imported content.
     *
     * @param {Body} owner - The body.
     * @param {number} index - The chunk position.
     * @param {Paragraph} target - The paragraph that precedes the chunk.
     * @param {Paragraph} imported - The first imported paragraph.
     * @param {ImportedRange} range - Receives the imported range.
     * @returns {number} The position of the next imported item.
     * @private
     */
    private mergeFirstParagraph(owner: Body, index: number, target: Paragraph, imported: Paragraph, range: ImportedRange): number {
        // The copy is placed in the body first, so that the import options adapt its styles, lists and pictures.
        const source: Paragraph = imported.clone();
        owner.items.insert(index, source);
        const tail: Paragraph = target.clone();
        target.styleId = source.styleId;
        target.paragraphFormat.hydrate(source.paragraphFormat.snapshot());
        target.breakCharacterFormat.hydrate(source.breakCharacterFormat.snapshot());
        for (const item of source.items.snapshot()) {
            source.items.remove(item);
            target.items.add(item);
        }
        owner.items.remove(source);
        range.first = target;
        range.last = target;
        range.pendingTail = tail;
        if (isShapeTextBody(owner)) {
            normalizePictures(target);
        }
        return index;
    }

    /**
     * Merges the content of the paragraph that precedes the chunk into the first paragraph of the first imported
     * table, and places the table before that paragraph. A table without a first paragraph is inserted normally.
     *
     * @param {Body} owner - The body.
     * @param {number} index - The chunk position.
     * @param {Paragraph} target - The paragraph that precedes the chunk.
     * @param {BodyItem} table - The first imported item, a table.
     * @param {ImportedRange} range - Receives the imported range.
     * @returns {number} The position of the next imported item.
     * @private
     */
    private mergeFirstTable(owner: Body, index: number, target: Paragraph, table: BodyItem, range: ImportedRange): number {
        const copy: BodyItem = table.clone();
        if (firstTableParagraph(copy) === undefined) {
            owner.items.insert(index, copy);
            range.first = copy;
            range.last = copy;
            return index + 1;
        }
        // The table goes before the paragraph; the paragraph keeps its place, emptied, after the table.
        owner.items.insert(index - 1, copy);
        const cellParagraph: Paragraph = firstTableParagraph(copy) as Paragraph;
        const items: ParagraphItem[] = target.items.snapshot();
        for (let i: number = 0; i < items.length; i++) {
            target.items.remove(items[i as number]);
            cellParagraph.items.insert(i, items[i as number]);
        }
        range.first = copy;
        range.last = copy;
        // The next imported item follows the table and the emptied paragraph.
        return index + 1;
    }

    /**
     * Reinserts the bookmark markers that surrounded the chunk around the imported content: starts at the first
     * paragraph, ends at the last paragraph. A start whose end already sits before the chunk is dropped.
     *
     * @param {ImportedRange} range - The imported range.
     * @returns {void} Nothing is returned.
     * @private
     */
    private reinsertBookmarks(range: ImportedRange): void {
        const markers: ReadonlyArray<ParagraphItem> = this.altChunkBookmarksValue;
        if (markers.length === 0 || range.first === undefined || range.last === undefined) {
            return;
        }
        const starts: BookmarkMarkerStart[] = [];
        const ends: BookmarkMarkerEnd[] = [];
        for (const marker of markers) {
            if (isBookmarkStart(marker)) {
                starts.push(marker);
            } else if (isBookmarkEnd(marker)) {
                if (marker.isAfterParagraphMark) {
                    ends.push(marker);
                    continue;
                }
                const matching: number = starts.findIndex((start: BookmarkMarkerStart): boolean => start.name === marker.name);
                if (matching >= 0) {
                    starts.splice(matching, 1);
                }
            }
        }
        const firstParagraph: Paragraph | undefined = edgeParagraph(range.first, true);
        const lastParagraph: Paragraph | undefined = edgeParagraph(range.last, false);
        if (firstParagraph !== undefined) {
            for (let i: number = 0; i < starts.length; i++) {
                firstParagraph.items.insert(i, starts[i as number]);
            }
        }
        if (lastParagraph !== undefined) {
            for (const end of ends) {
                end.isAfterParagraphMark = false;
                lastParagraph.items.add(end);
            }
        }
        this.altChunkBookmarksValue = [];
    }

    /**
     * Adds the header and footer content of `source` to `destination`, for the default, first-page and even-page
     * variants. When the chunk followed the section properties, the destination content is replaced; otherwise
     * existing content is kept and separated from the added content by an empty paragraph. A text watermark is
     * copied only when the destination has none.
     *
     * @param {Section} source - The imported section.
     * @param {Section} destination - The section that receives the content.
     * @returns {void} Nothing is returned.
     * @private
     */
    private updateHeadersFooters(source: Section, destination: Section): void {
        const from: HeaderFooter[] = source.headersFooters.toArray();
        const to: HeaderFooter[] = destination.headersFooters.toArray();
        for (let i: number = 0; i < from.length; i++) {
            const sourcePart: HeaderFooter = from[i as number];
            const destinationPart: HeaderFooter = to[i as number];
            if (sourcePart.items.count > 0) {
                if (this.isAltChunkAfterSectionProperties) {
                    destinationPart.items.clear();
                } else if (destinationPart.items.count > 0) {
                    destinationPart.items.add(new Paragraph(undefined));
                }
                for (const item of sourcePart.items.toArray()) {
                    destinationPart.items.add(item.clone());
                }
            }
            const watermark: unknown = sourcePart.watermark;
            if (watermark instanceof TextWatermark && destinationPart.watermark === undefined) {
                destinationPart.watermark = watermark.clone();
            }
        }
    }

    /**
     * Creates a detached copy that references the same chunk part. When the copy is added to another document or
     * part, the chunk part is copied there and the copy gets its own relationship.
     *
     * @returns {AlternateChunk} The copy.
     * @public
     */
    clone(): AlternateChunk {
        this.ensureResolved();
        const cloned: AlternateChunk = new AlternateChunk(this.template);
        cloned.targetIdValue = this.targetIdValue;
        cloned.contentPathValue = this.contentPathValue;
        cloned.contentTypeValue = this.contentTypeValue;
        cloned.importOptionValue = this.importOptionValue;
        cloned.isParagraphItem = this.isParagraphItem;
        cloned.isAltChunkAfterSectionProperties = this.isAltChunkAfterSectionProperties;
        cloned.altChunkBookmarksValue = this.altChunkBookmarksValue.map((marker: ParagraphItem): ParagraphItem =>
            (marker as BookmarkMarkerStart).clone());
        cloned.cloneOrigin = this.resolvedFor;
        cloned.recordCloneSource(this);
        return cloned;
    }

    /**
     * Writes `w:altChunk` with its relationship id and an always-explicit `w:altChunkPr/w:matchSrc`.
     *
     * @returns {OpenXmlElement} The element.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        this.ensureResolved();
        const matchSrc: OpenXmlElement = {
            ...this.template,
            localName: 'matchSrc',
            attributes: [{
                namespaceUri: this.template.namespaceUri,
                localName: 'val',
                prefix: this.template.prefix,
                value: this.importOptionValue === ImportOptions.KeepSourceFormatting ? 'true' : 'false'
            }],
            namespaceDeclarations: [],
            children: []
        };
        const properties: OpenXmlElement = {
            ...this.template,
            localName: 'altChunkPr',
            attributes: [],
            namespaceDeclarations: [],
            children: [matchSrc]
        };
        const idAttribute: OpenXmlAttribute | undefined = this.relationshipIdAttributeValue;
        const attributes: OpenXmlAttribute[] = [];
        if (idAttribute !== undefined && this.targetIdValue !== undefined) {
            attributes.push({ ...idAttribute, value: this.targetIdValue });
        }
        const children: OpenXmlChild[] = [properties];
        return { ...this.template, attributes, children };
    }

    /**
     * Writes the chunk with its bookmarks: starts and ends that precede the paragraph mark first, ends marked as
     * after the paragraph mark last.
     *
     * @returns {OpenXmlElement[]} The elements in document order.
     * @private
     */
    toOpenXmlElements(): OpenXmlElement[] {
        const before: OpenXmlElement[] = [];
        const after: OpenXmlElement[] = [];
        for (const marker of this.altChunkBookmarksValue) {
            const element: OpenXmlElement = (marker as unknown as { toOpenXml(): OpenXmlElement }).toOpenXml();
            if (isBookmarkEnd(marker) && marker.isAfterParagraphMark) {
                after.push(element);
            } else {
                before.push(element);
            }
        }
        return [...before, this.toOpenXml(), ...after];
    }
}

function parseAltChunk(element: OpenXmlElement): AlternateChunk | undefined {
    if (!isWml(element, 'altChunk')) {
        return undefined;
    }
    return new AlternateChunk(element);
}

type RowsOwner = { listRows(): ReadonlyArray<{ listCells(): ReadonlyArray<Body> }> };
type BodyOwner = { readonly body: Body };

function isRowsOwner(item: BodyItem): item is BodyItem & RowsOwner {
    return typeof (item as Partial<RowsOwner>).listRows === 'function';
}

function nestedBodies(item: BodyItem): Body[] {
    const bodies: Body[] = [];
    if (isRowsOwner(item)) {
        for (const row of item.listRows()) {
            for (const cell of row.listCells()) {
                bodies.push(cell);
            }
        }
    } else if ((item as Partial<BodyOwner>).body instanceof Body) {
        bodies.push((item as unknown as BodyOwner).body);
    }
    return bodies;
}

/**
 * First paragraph of the first cell of a table.
 *
 * @param {BodyItem} item - The item.
 * @returns {Paragraph | undefined} The paragraph, or `undefined` for a malformed or non-table item.
 * @private
 */
function firstTableParagraph(item: BodyItem): Paragraph | undefined {
    if (!isRowsOwner(item)) {
        return undefined;
    }
    const rows: ReadonlyArray<{ listCells(): ReadonlyArray<Body> }> = item.listRows();
    const cells: ReadonlyArray<Body> = rows.length === 0 ? [] : rows[0].listCells();
    const content: BodyItem | undefined = cells.length === 0 ? undefined : cells[0].items.toArray()[0];
    return content instanceof Paragraph ? content : undefined;
}

/**
 * The paragraph at the start (or end) of an item, looking into the first (or last) cell of a table.
 *
 * @param {BodyItem} item - The item.
 * @param {boolean} first - True for the start, false for the end.
 * @returns {Paragraph | undefined} The paragraph, if any.
 * @private
 */
function edgeParagraph(item: BodyItem, first: boolean): Paragraph | undefined {
    if (item instanceof Paragraph) {
        return item;
    }
    if (isRowsOwner(item)) {
        const rows: ReadonlyArray<{ listCells(): ReadonlyArray<Body> }> = item.listRows();
        if (rows.length === 0) {
            return undefined;
        }
        const cells: ReadonlyArray<Body> = rows[first ? 0 : rows.length - 1].listCells();
        if (cells.length === 0) {
            return undefined;
        }
        const content: BodyItem[] = cells[first ? 0 : cells.length - 1].items.toArray();
        return content.length === 0 ? undefined : edgeParagraph(content[first ? 0 : content.length - 1], first);
    }
    return undefined;
}

/**
 * Whether `body` is, or sits inside, the content of a text box or shape.
 *
 * @param {Body} body - The body.
 * @returns {boolean} True for text box or shape content.
 * @private
 */
function isShapeTextBody(body: Body): boolean {
    let current: Body | undefined = body;
    while (current !== undefined) {
        if (current.owner !== undefined) {
            return true;
        }
        current = current.enclosingBody();
    }
    return false;
}

function normalizePictures(item: BodyItem): void {
    if (pictureNormalizer === undefined) {
        return;
    }
    if (item instanceof Paragraph) {
        pictureNormalizer(item);
        return;
    }
    for (const nested of nestedBodies(item)) {
        for (const content of nested.items.toArray()) {
            normalizePictures(content);
        }
    }
}

/**
 * Empties the header and footer content of all six variants of a section.
 *
 * @param {Section} section - The section.
 * @returns {void} Nothing is returned.
 * @private
 */
function clearHeadersFooters(section: Section): void {
    for (const part of section.headersFooters.toArray()) {
        if (part.items.count > 0) {
            part.items.clear();
        }
    }
}

/**
 * Collects the Alternate Chunks of `body`, including those inside table cells and block content controls, in
 * document order.
 *
 * @param {Body} body - The body to search.
 * @param {AlternateChunk[]} result - Receives the chunks.
 * @returns {void} Nothing is returned.
 * @private
 */
export function collectAlternateChunks(body: Body, result: AlternateChunk[]): void {
    for (const item of body.items.toArray()) {
        if (item instanceof AlternateChunk) {
            result.push(item);
            continue;
        }
        for (const nested of nestedBodies(item)) {
            collectAlternateChunks(nested, result);
        }
    }
}

function collectOtherChunks(document: WordDocument): AlternateChunk[] {
    const result: AlternateChunk[] = [];
    const stories: Body[] = [];
    for (const source of sources.values()) {
        for (const body of source.bodies(document)) {
            collectAlternateChunks(body, result);
            stories.push(body);
        }
    }
    // The content of text boxes and shapes is a story of its own, reached from the paragraph that anchors the shape.
    for (const section of document.sections.asArray()) {
        stories.push(section.body);
    }
    for (const body of collectItemBodies(stories)) {
        collectAlternateChunks(body, result);
    }
    return result;
}

/**
 * Updates every Alternate Chunk of `document`: section bodies first, then headers and footers, notes and
 * comments, each chunk once, in document order. Chunks that cannot be expanded are kept.
 *
 * @param {WordDocument} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function updateAlternateChunksOf(document: WordDocument): void {
    // The work list is captured first, so inserting imported content cannot disturb the iteration.
    const main: AlternateChunk[] = [];
    for (const section of document.sections.asArray()) {
        collectAlternateChunks(section.body, main);
    }
    const work: AlternateChunk[] = [...main, ...collectOtherChunks(document)];
    const hasOneSection: boolean = document.sections.count === 1;
    const firstChunk: AlternateChunk | undefined = hasOneSection ? main[0] : undefined;
    const lastChunk: AlternateChunk | undefined = hasOneSection ? main[main.length - 1] : undefined;
    let firstChunkLastSection: Section | undefined;
    const released: AlternateChunkRelease[] = [];
    for (const chunk of work) {
        if (!chunk.canBeUpdated()) {
            continue;
        }
        if (hasOneSection) {
            chunk.isOwnerDocHavingOneSection = true;
            chunk.isFirstChunk = chunk === firstChunk;
            chunk.isLastChunk = chunk === lastChunk;
            if (chunk.isLastChunk && firstChunkLastSection !== undefined) {
                chunk.firstChunkLastSection = firstChunkLastSection;
            }
        }
        const release: AlternateChunkRelease | undefined = chunk.update();
        if (release !== undefined) {
            released.push(release);
        }
        if (chunk.firstChunkLastSection !== undefined) {
            firstChunkLastSection = chunk.firstChunkLastSection;
        }
    }
    expandTextBoxChunks(document, released);
    releaseAlternateChunkParts(document, released);
}

/**
 * Replaces the chunks written in the text boxes of VML shapes, whose content is preserved XML: the chunk part is
 * opened, its own chunks are updated, and its body content is written in place of the chunk.
 *
 * @param {WordDocument} document - The document.
 * @param {AlternateChunkRelease[]} released - Receives the relationships of the chunks that were replaced.
 * @returns {void} Nothing is returned.
 * @private
 */
function expandTextBoxChunks(document: WordDocument, released: AlternateChunkRelease[]): void {
    const expander: ((paragraph: Paragraph, expand: TextBoxChunkExpander) => void) | undefined = textBoxExpander;
    if (expander === undefined) {
        return;
    }
    const stories: Body[] = document.sections.asArray().map((section: Section): Body => section.body);
    for (const source of sources.values()) {
        stories.push(...source.bodies(document));
    }
    for (const story of stories) {
        const ownerPart: PartName | undefined = ownerPartOf(story, document);
        if (ownerPart === undefined) {
            continue;
        }
        const context: ChunkContext = { document, ownerPart };
        visitBlocksInDocumentOrder(story.listBlocks(), (paragraph: Paragraph): void => {
            expander(paragraph, (id: string): TextBoxChunkContent | undefined => {
                const content: TextBoxChunkContent | undefined = textBoxChunkContent(context, id);
                if (content !== undefined) {
                    released.push({ ownerPart, targetId: id });
                    for (const source of sources.values()) {
                        if (source.ownerPart(outermostBody(story), document) !== undefined && source.changed !== undefined) {
                            source.changed(outermostBody(story), document);
                        }
                    }
                }
                return content;
            });
        }, false);
    }
}

function textBoxChunkContent(context: ChunkContext, id: string): TextBoxChunkContent | undefined {
    const pkg: OpcPackage = context.document.opcPackage();
    const relationship: OpcRelationship | undefined = relationshipsForPart(pkg, context.ownerPart).items.find(
        (rel: OpcRelationship): boolean => rel.id === id);
    if (relationship === undefined || AFCHUNK_RELATIONSHIP_TYPES.indexOf(relationship.type) === -1 ||
        relationship.targetMode === TargetMode.External || nestingDepth >= MAX_NESTING_DEPTH) {
        return undefined;
    }
    const part: PackagePart | undefined = partByName(pkg, resolveInternalTarget(relationship.target, context.ownerPart));
    if (part === undefined || (UPDATABLE_EXTENSIONS.indexOf(extensionOf(part.name)) === -1 &&
        UPDATABLE_CONTENT_TYPES.indexOf(part.contentType.toLowerCase()) === -1)) {
        return undefined;
    }
    nestingDepth += 1;
    try {
        const imported: WordDocument = WordDocument.open(part.data);
        imported.updateAlternateChunks();
        const elements: OpenXmlElement[] = [];
        for (const section of imported.sections.asArray()) {
            elements.push(...serializeBodyBlocks(section.body.listBlocks()));
        }
        return { elements, map: relationshipMapper(imported, context) };
    } catch (_error) {
        // A part that cannot be opened is preserved as it is.
        return undefined;
    } finally {
        nestingDepth -= 1;
    }
}

/**
 * Removes the relationships and parts of chunks that were expanded, unless another remaining chunk or
 * relationship still uses the same part.
 *
 * @param {WordDocument} document - The document.
 * @param {ReadonlyArray<AlternateChunkRelease>} released - The relationships of the chunks that were replaced.
 * @returns {void} Nothing is returned.
 * @private
 */
function releaseAlternateChunkParts(document: WordDocument, released: ReadonlyArray<AlternateChunkRelease>): void {
    if (released.length === 0) {
        return;
    }
    const remaining: AlternateChunk[] = [];
    for (const section of document.sections.asArray()) {
        collectAlternateChunks(section.body, remaining);
    }
    remaining.push(...collectOtherChunks(document));
    const stillUsed: Set<string> = new Set<string>();
    for (const chunk of remaining) {
        const body: Body | undefined = chunk.ownerTextBody;
        const ownerPart: PartName | undefined = body === undefined ? undefined : ownerPartOf(body, document);
        if (ownerPart !== undefined && chunk.targetId !== undefined) {
            stillUsed.add(`${ownerPart}|${chunk.targetId}`);
        }
    }
    document.updateOpcPackage((pkg: OpcPackage): OpcPackage => {
        let next: OpcPackage = pkg;
        for (const release of released) {
            if (stillUsed.has(`${release.ownerPart}|${release.targetId}`)) {
                continue;
            }
            const rels: Relationships = relationshipsForPart(next, release.ownerPart);
            const dropped: OpcRelationship | undefined = rels.items.find((rel: OpcRelationship): boolean =>
                rel.id === release.targetId && AFCHUNK_RELATIONSHIP_TYPES.indexOf(rel.type) !== -1);
            if (dropped === undefined) {
                continue;
            }
            const target: PartName = resolveInternalTarget(dropped.target, release.ownerPart);
            const kept: OpcRelationship[] = rels.items.filter((rel: OpcRelationship): boolean => rel !== dropped);
            next = withPartRelationships(next, release.ownerPart, relationshipsWith(kept, rels.opaque));
            const targetKey: string = partNameKey(target);
            const stillReferenced: boolean = next.partRelationships.some((set: PartRelationshipsOf): boolean =>
                set.relationships.items.some((other: OpcRelationship): boolean =>
                    other.targetMode !== TargetMode.External &&
                    partNameKey(resolveInternalTarget(other.target, set.source)) === targetKey));
            if (!stillReferenced) {
                next = withRemovedPart(next, target);
            }
        }
        return next;
    });
}

let coreHandlersRegistered: boolean = false;
/**
 * Ensure core body block handlers are registered before parse.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function ensureCoreBlockHandlers(): void {
    if (coreHandlersRegistered) {
        return;
    }
    coreHandlersRegistered = true;
    registerFeature({ id: ALT_CHUNK });
    registerFeatureBlockHandler({
        featureId: ALT_CHUNK,
        wmlLocalName: 'altChunk',
        tryParse(element: OpenXmlElement): AlternateChunk | undefined {
            return parseAltChunk(element);
        }
    });
    registerBodyItemAdapter({
        project(block: FeatureBodyBlock): AlternateChunk | undefined {
            if (block.featureId === ALT_CHUNK && block.value instanceof AlternateChunk) {
                return block.value;
            }
            return undefined;
        },
        toBlock(item: BodyItem): { type: 'feature'; featureId: FeatureId; value: AlternateChunk } | undefined {
            if (item instanceof AlternateChunk) {
                return { type: 'feature', featureId: ALT_CHUNK, value: item };
            }
            return undefined;
        },
        isInstance(item: unknown): item is BodyItem {
            return item instanceof AlternateChunk;
        }
    });
}
/**
 * Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetCoreBlockHandlersForTests(): void {
    coreHandlersRegistered = false;
}
