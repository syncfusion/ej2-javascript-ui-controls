/**
 * OLE object multi-package-part catalog (embedded parts + external link relationships).
 *
 * The catalog is the package side of the OLE object DOM. {@link OleObject} owns its state (native data, link
 * path, type); the catalog only mirrors it into the package:
 *
 * - **Loaded parts** — embedded objects found at load (`word/embeddings/*`), linked targets (external
 *   relationships). The DOM reads them lazily through the relationship id of the parsed object.
 * - **Pending objects** — an authored, cloned or imported object has no relationship yet; save-time
 *   {@link OleObjectCatalog.materializePending} allocates the part name and relationship id from the object's state
 *   (`word/embeddings/oleObject{N}.bin`, or the native file name such as
 *   `Microsoft_Office_Excel_Worksheet{N}.xlsx` with the package relationship type, as DocIO writes).
 * - **No OLE byte dedupe** — two objects with identical bytes get two parts.
 * - **Removal** — {@link OleObjectCatalog.removeEntry} queues the part, its relationship and its content-type
 *   override for removal at the next save.
 * - **Linked objects** — external relationships only (`TargetMode="External"`); no part.
 *
 * The picture of an OLE object is an ordinary {@link Picture} and belongs to the images catalog.
 *
 * Security (`.agent/policies/security.md`): payload bytes are opaque data. This catalog stores, replaces and writes
 * them; it never parses, decompresses, inspects beyond length, activates or launches anything. Link targets are
 * strings only.
 *
 * @packageDocumentation
 */
import { WordDocument } from '../document/document';
import { FeatureMultiPackagePart } from '../document/feature-multi-package-part';
import { allocateRelationshipId, relationshipsWith, TargetMode, OpcRelationship, RelationshipId, Relationships } from '../../core/opc/relationships';
import { partByName, relationshipsForPart, withPartRelationships, OpcPackage, PackagePart } from '../../core/opc/package';
import { partName, partNameKey, PartName } from '../../core/opc/part-name';
import { replaceOrAddPackagePart } from '../../core/registry/multi-part-handlers';
import { usedMainDocumentRelationshipIds } from '../../core/registry/multi-part-handlers';
import { OLE_OBJECT_LINK_LONG_PATH_RELATIONSHIP_TYPE, OLE_OBJECT_RELATIONSHIP_TYPE } from './relationship';
import { PACKAGE_RELATIONSHIP_TYPE } from './ole-object-type';
import { ContentTypeRecord } from '../../core/opc/content-types';

/**
 * What the catalog needs from an OLE object to write its package data (keeps the catalog free of an import of the
 * object class; `OleObject` satisfies this structurally).
 *
 * @private
 */
export interface OleCatalogHost {
    /** Whether the object still awaits a relationship (no part or link written for it yet). */
    isPendingRelationship(): boolean;
    /** Binds the allocated relationship id. */
    resolveRelationshipId(relationshipId: string): void;
    /** The embedding to write for a pending embedded object, `undefined` for a linked one. */
    embeddingRequest(): OleEmbeddingRequest | undefined;
    /** The external target to write for a pending linked object, `undefined` for an embedded one. */
    linkTarget(): string | undefined;
}

/**
 * The part written for a pending embedded object.
 *
 * @private
 */
export interface OleEmbeddingRequest {
    readonly bytes: Uint8Array;
    readonly contentType: string;
    /** Relationship type of the part (`oleObject` or `package`). */
    readonly relationshipType: string;
    /** File name without the running number and the extension. */
    readonly baseName: string;
    /** Extension without the dot. */
    readonly extension: string;
}

/**
 * Default content type for embedded-object parts (unknown binary storage). ECMA-376-1 §15.2.10 permits any content
 * type; Word uses this token for OLE compound storages.
 *
 * @private
 */
export const OLE_OBJECT_DEFAULT_CONTENT_TYPE: string = 'application/vnd.openxmlformats-officedocument.oleObject';

/** Part-name prefix for embedding parts. */
const EMBEDDINGS_PART_PREFIX: string = '/word/embeddings/';

/**
 * One embedded-object part linked from the Main Document part.
 *
 * @private
 */
export interface OleObjectPartEntry {
    /** Full OPC part name, e.g. `/word/embeddings/oleObject1.bin`. */
    readonly partName: PartName;
    /** Main-document relationship id pointing at the part. */
    readonly relationshipId: string;
    /** Relationship type (`oleObject` or `package`). */
    readonly relationshipType: string;
    /** Content type of the part (Override). */
    readonly contentType: string;
    /** Opaque payload bytes. */
    data: Uint8Array;
    /** True when the bytes changed since load/last save. */
    dirty: boolean;
    /** Relationship queued for creation at the next save. */
    pendingRelationship: OpcRelationship | undefined;
}

/**
 * External (linked) OLE relationship entry — target string only, no part.
 *
 * @private
 */
interface OleObjectExternalEntry {
    readonly relationshipId: string;
    /** Stored target string (path/URI); never fetched. */
    readonly target: string;
    /** Relationship type as loaded. */
    readonly relationshipType: string;
    /** Relationship queued for creation at the next save (authored only). */
    pendingRelationship: OpcRelationship | undefined;
}

/**
 * Package catalog for embedded OLE object parts and linked external targets.
 *
 * @private
 */
export class OleObjectCatalog implements FeatureMultiPackagePart {
    private readonly entries: Map<PartName, OleObjectPartEntry>;
    private readonly byRelationshipId: Map<string, OleObjectPartEntry>;
    private readonly externalByRelationshipId: Map<string, OleObjectExternalEntry>;
    private readonly pendingRemovals: OleObjectPartEntry[];
    private readonly pendingExternalRemovals: string[];

    /**
     * @param {Map<PartName, OleObjectPartEntry>} entries - The entries.
     * @param {Map<string, OleObjectExternalEntry>} externalByRelationshipId - The external by relationship id.
     * @private
     */
    constructor(
        entries: Map<PartName, OleObjectPartEntry>,
        externalByRelationshipId: Map<string, OleObjectExternalEntry> = new Map()
    ) {
        this.entries = entries;
        this.byRelationshipId = new Map<string, OleObjectPartEntry>(
            [...entries.values()].map((entry: OleObjectPartEntry): [string, OleObjectPartEntry] => [entry.relationshipId, entry])
        );
        this.externalByRelationshipId = externalByRelationshipId;
        this.pendingRemovals = [];
        this.pendingExternalRemovals = [];
    }

    /**
     * Loaded + allocated embedded-object entries (linked objects have no part).
     *
     * @returns {ReadonlyArray<OleObjectPartEntry>} The result.
     * @private
     */
    objects(): ReadonlyArray<OleObjectPartEntry> {
        return [...this.entries.values()];
    }

    /**
     * Payload bytes for a main-document relationship id (embedded parts only).
     *
     * @param {string} relationshipId - The relationship id.
     * @returns {Uint8Array | undefined} The result.
     * @private
     */
    bytesForRelationship(relationshipId: string): Uint8Array | undefined {
        const entry: OleObjectPartEntry | undefined = this.byRelationshipId.get(relationshipId);
        return entry === undefined ? undefined : entry.data;
    }

    /**
     * Content type of the embedded part for a relationship id.
     *
     * @param {string} relationshipId - The relationship id.
     * @returns {string | undefined} The result.
     * @private
     */
    contentTypeForRelationship(relationshipId: string): string | undefined {
        const entry: OleObjectPartEntry | undefined = this.byRelationshipId.get(relationshipId);
        return entry === undefined ? undefined : entry.contentType;
    }

    /**
     * Part name of the embedded part for a relationship id.
     *
     * @param {string} relationshipId - The relationship id.
     * @returns {string | undefined} The result.
     * @private
     */
    partNameForRelationship(relationshipId: string): string | undefined {
        const entry: OleObjectPartEntry | undefined = this.byRelationshipId.get(relationshipId);
        return entry === undefined ? undefined : entry.partName;
    }

    /**
     * External target string for a main-document relationship id (linked objects only). The string is stored
     * verbatim and is never fetched, resolved, or opened.
     *
     * @param {string} relationshipId - The relationship id.
     * @returns {string | undefined} The result.
     * @private
     */
    targetForRelationship(relationshipId: string): string | undefined {
        const entry: OleObjectExternalEntry | undefined = this.externalByRelationshipId.get(relationshipId);
        return entry === undefined ? undefined : entry.target;
    }

    /**
     * Part names already owned by the catalog.
     *
     * @returns {ReadonlyArray<PartName>} The result.
     * @private
     */
    pendingPartNames(): ReadonlyArray<PartName> {
        return [...this.entries.keys()];
    }

    /**
     * Relationship ids already owned by the catalog (embed + link).
     *
     * @returns {ReadonlyArray<string>} The result.
     * @private
     */
    pendingRelationshipIds(): ReadonlyArray<string> {
        return [...this.byRelationshipId.keys(), ...this.externalByRelationshipId.keys()];
    }

    /**
     * Replace bytes on a loaded entry and mark it dirty (byte-replace only; the library never interprets OLE
     * storages).
     *
     * @param {string} relationshipId - The relationship id.
     * @param {Uint8Array} bytes - The bytes.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceBytes(relationshipId: string, bytes: Uint8Array): void {
        const entry: OleObjectPartEntry | undefined = this.byRelationshipId.get(relationshipId);
        if (entry === undefined) {
            throw new Error(`OLE object relationship ${relationshipId} is not loaded`);
        }
        entry.data = bytes;
        entry.dirty = true;
    }

    /**
     * Replace the target of a loaded or allocated external relationship.
     *
     * @param {string} relationshipId - The relationship id.
     * @param {string} target - The target string.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceTarget(relationshipId: string, target: string): void {
        const entry: OleObjectExternalEntry | undefined = this.externalByRelationshipId.get(relationshipId);
        if (entry === undefined) {
            return;
        }
        const pending: OpcRelationship = {
            id: relationshipId as RelationshipId,
            type: entry.relationshipType,
            target,
            targetMode: TargetMode.External,
            extraAttributes: [],
            children: []
        };
        this.externalByRelationshipId.set(relationshipId, {
            relationshipId, target, relationshipType: entry.relationshipType, pendingRelationship: pending
        });
    }

    /**
     * Queue removal of a part + relationship + content-type override. For external (link-only) relationships,
     * removes the relationship entry only — there is no part.
     *
     * @param {string} relationshipId - The relationship id.
     * @returns {void} Nothing is returned.
     * @private
     */
    removeEntry(relationshipId: string): void {
        const entry: OleObjectPartEntry | undefined = this.byRelationshipId.get(relationshipId);
        if (entry !== undefined) {
            this.entries.delete(entry.partName);
            this.byRelationshipId.delete(relationshipId);
            this.pendingRemovals.push(entry);
            return;
        }
        if (this.externalByRelationshipId.has(relationshipId)) {
            this.externalByRelationshipId.delete(relationshipId);
            this.pendingExternalRemovals.push(relationshipId);
        }
    }

    /**
     * @returns {boolean} The result.
     * @private
     */
    isDirty(): boolean {
        if (this.pendingRemovals.length > 0 || this.pendingExternalRemovals.length > 0) {
            return true;
        }
        for (const entry of this.entries.values()) {
            if (entry.dirty || entry.pendingRelationship !== undefined) {
                return true;
            }
        }
        for (const entry of this.externalByRelationshipId.values()) {
            if (entry.pendingRelationship !== undefined) {
                return true;
            }
        }
        return false;
    }

    private allocateRelationshipIdFor(usedRelIds: ReadonlySet<string>): RelationshipId {
        let relId: RelationshipId = allocateRelationshipId(usedRelIds);
        while (this.byRelationshipId.has(relId) || this.externalByRelationshipId.has(relId)) {
            relId = allocateRelationshipId(new Set([...usedRelIds, relId]));
        }
        return relId;
    }

    /**
     * Allocate a new embedding part + main-document relationship for one pending embed (no dedupe).
     *
     * @param {OleEmbeddingRequest} request - The part to write.
     * @param {ReadonlySet<string>} usedRelIds - The used rel ids.
     * @param {ReadonlySet<string>} usedPartNames - The used part names.
     * @returns {Object} The result.
     * @private
     */
    allocatePart(request: OleEmbeddingRequest, usedRelIds: ReadonlySet<string>, usedPartNames: ReadonlySet<string>): {
        entry: OleObjectPartEntry;
        relationshipId: string;
    } {
        const partNameValue: PartName = allocateEmbeddingPartName(usedPartNames, request.baseName, request.extension);
        const relId: RelationshipId = this.allocateRelationshipIdFor(usedRelIds);
        const entry: OleObjectPartEntry = {
            partName: partNameValue,
            relationshipId: relId,
            relationshipType: request.relationshipType,
            contentType: request.contentType,
            data: request.bytes,
            dirty: true,
            pendingRelationship: {
                id: relId as never,
                type: request.relationshipType,
                target: relativeTarget(partNameValue),
                extraAttributes: [],
                children: []
            }
        };
        this.entries.set(partNameValue, entry);
        this.byRelationshipId.set(relId, entry);
        return { entry, relationshipId: relId };
    }

    /**
     * Allocate an external oleObject relationship for one pending link. No part is created. Always emits the
     * transitional oleObject type — never the long-path accept-only variant.
     *
     * @param {string} target - The target.
     * @param {ReadonlySet<string>} usedRelIds - The used rel ids.
     * @returns {string} The result.
     * @private
     */
    allocateExternalTarget(target: string, usedRelIds: ReadonlySet<string>): string {
        const relId: RelationshipId = this.allocateRelationshipIdFor(usedRelIds);
        const pending: OpcRelationship = {
            id: relId,
            type: OLE_OBJECT_RELATIONSHIP_TYPE,
            target,
            targetMode: TargetMode.External,
            extraAttributes: [],
            children: []
        };
        this.externalByRelationshipId.set(relId, {
            relationshipId: relId,
            target,
            relationshipType: OLE_OBJECT_RELATIONSHIP_TYPE,
            pendingRelationship: pending
        });
        return relId;
    }

    /**
     * Allocate relationship ids and part names for the pending objects (save-time `materializePending`). The
     * caller supplies the OLE objects of the document in document order.
     *
     * @param {WordDocument} document - The document.
     * @param {ReadonlyArray<OleCatalogHost>} objects - The objects.
     * @returns {void} Nothing is returned.
     * @private
     */
    materializePending(document: WordDocument, objects: ReadonlyArray<OleCatalogHost>): void {
        if (!objects.some((object: OleCatalogHost): boolean => object.isPendingRelationship())) {
            return;
        }
        const usedRelIds: Set<string> = usedMainDocumentRelationshipIds(document);
        for (const id of this.pendingRelationshipIds()) {
            usedRelIds.add(id);
        }
        const usedPartNames: Set<string> = usedPartNameKeys(document, this);
        for (const object of objects) {
            if (!object.isPendingRelationship()) {
                continue;
            }
            const request: OleEmbeddingRequest | undefined = object.embeddingRequest();
            if (request !== undefined) {
                const allocated: { entry: OleObjectPartEntry; relationshipId: string; } =
                    this.allocatePart(request, usedRelIds, usedPartNames);
                usedRelIds.add(allocated.relationshipId);
                usedPartNames.add(partNameKey(allocated.entry.partName));
                object.resolveRelationshipId(allocated.relationshipId);
                continue;
            }
            const target: string | undefined = object.linkTarget();
            if (target !== undefined) {
                const relationshipId: string = this.allocateExternalTarget(target, usedRelIds);
                usedRelIds.add(relationshipId);
                object.resolveRelationshipId(relationshipId);
            }
        }
    }

    /**
     * @param {OpcPackage} pkg - The pkg.
     * @param {PartName} mainPartName - The main part name.
     * @returns {OpcPackage} The result.
     * @private
     */
    applyToPackage(pkg: OpcPackage, mainPartName: PartName): OpcPackage {
        let next: OpcPackage = pkg;
        for (const entry of this.entries.values()) {
            if (!entry.dirty && entry.pendingRelationship === undefined) {
                continue;
            }
            const rel: OpcRelationship =
                entry.pendingRelationship != null
                    ? entry.pendingRelationship
                    : relationshipsForPart(next, mainPartName).items.find((item: OpcRelationship) => item.id === entry.relationshipId);
            next = replaceOrAddPackagePart(next, mainPartName, entry.partName, entry.contentType, entry.data, rel);
            entry.dirty = false;
            entry.pendingRelationship = undefined;
        }
        // Merge pending external (link) relationships — no parts (hyperlinks pattern).
        const pendingExternalRels: OpcRelationship[] = [...this.externalByRelationshipId.values()]
            .map((entry: OleObjectExternalEntry) => entry.pendingRelationship)
            .filter((rel: OpcRelationship): rel is OpcRelationship => rel !== undefined);
        if (pendingExternalRels.length > 0) {
            const existing: Relationships = relationshipsForPart(next, mainPartName);
            const merged: Relationships = mergePendingRelationships(existing, pendingExternalRels);
            for (const entry of this.externalByRelationshipId.values()) {
                entry.pendingRelationship = undefined;
            }
            next = withPartRelationships(next, mainPartName, merged);
        }
        for (const entry of this.pendingRemovals) {
            next = removeOleObjectPartFromPackage(next, mainPartName, entry);
        }
        this.pendingRemovals.length = 0;
        for (const relationshipId of this.pendingExternalRemovals) {
            next = withFilteredPartRelationshipsLocal(next, mainPartName, (rel: OpcRelationship) => rel.id !== relationshipId);
        }
        this.pendingExternalRemovals.length = 0;
        return next;
    }
}

function mergePendingRelationships(
    existing: ReturnType<typeof relationshipsForPart>,
    add: ReadonlyArray<OpcRelationship>
): ReturnType<typeof relationshipsWith> {
    if (add.length === 0) {
        return existing;
    }
    const used: Set<RelationshipId> = new Set(existing.items.map((item: OpcRelationship) => item.id));
    const next: OpcRelationship[] = [...existing.items];
    for (const rel of add) {
        // A relationship that is already in the package (same id) is replaced, so a changed target is written.
        const at: number = next.findIndex((item: OpcRelationship): boolean => item.id === rel.id);
        if (at !== -1) {
            next[at as number] = rel;
            continue;
        }
        let id: RelationshipId = rel.id;
        while (used.has(id)) {
            id = allocateRelationshipId(used);
        }
        used.add(id);
        next.push({ ...rel, id });
    }
    return relationshipsWith(next, existing.opaque);
}

function relativeTarget(partNameValue: PartName): string {
    return partNameValue.slice('/word/'.length);
}

/**
 * First unused `{baseName}{N}.{extension}` part name under `/word/embeddings/` (deterministic, no dedupe).
 *
 * @param {ReadonlySet<string>} used - The used.
 * @param {string} baseName - The file name without number and extension.
 * @param {string} extension - The extension without the dot.
 * @returns {PartName} The result.
 */
function allocateEmbeddingPartName(used: ReadonlySet<string>, baseName: string, extension: string): PartName {
    let index: number = 1;
    while (used.has(partNameKey(`${EMBEDDINGS_PART_PREFIX}${baseName}${String(index)}.${extension}`))) {
        index += 1;
    }
    return partName(`${EMBEDDINGS_PART_PREFIX}${baseName}${String(index)}.${extension}`);
}

function usedPartNameKeys(document: WordDocument, catalog: OleObjectCatalog): Set<string> {
    const used: Set<string> = new Set<string>();
    for (const part of document.opcPackage().parts) {
        used.add(partNameKey(part.name));
    }
    for (const name of catalog.pendingPartNames()) {
        used.add(partNameKey(name));
    }
    return used;
}

function removeOleObjectPartFromPackage(pkg: OpcPackage, mainPartName: PartName, entry: OleObjectPartEntry): OpcPackage {
    let next: OpcPackage = withRemovedPartLocal(pkg, entry.partName);
    next = withRemovedContentTypeOverrideLocal(next, entry.partName);
    next = withFilteredPartRelationshipsLocal(next, mainPartName, (rel: OpcRelationship) => rel.id !== entry.relationshipId);
    return next;
}

function withRemovedPartLocal(pkg: OpcPackage, name: PartName): OpcPackage {
    const key: string = partNameKey(name);
    const parts: PackagePart[] = pkg.parts.filter((part: PackagePart) => partNameKey(part.name) !== key);
    if (parts.length === pkg.parts.length) {
        return pkg;
    }
    return { ...pkg, parts };
}

function withRemovedContentTypeOverrideLocal(pkg: OpcPackage, logicalPartName: PartName): OpcPackage {
    return {
        ...pkg,
        contentTypes: {
            records: pkg.contentTypes.records.filter((record: ContentTypeRecord) => !(record.kind === 'override' && record.partName === logicalPartName))
        }
    };
}

function withFilteredPartRelationshipsLocal(pkg: OpcPackage, source: PartName, keep: (rel: OpcRelationship) => boolean): OpcPackage {
    const existing: Relationships = relationshipsForPart(pkg, source);
    const kept: OpcRelationship[] = existing.items.filter(keep);
    if (kept.length === existing.items.length) {
        return pkg;
    }
    return withPartRelationships(pkg, source, relationshipsWith(kept, existing.opaque));
}

function isOleObjectRelationshipType(type: string): boolean {
    return (type === OLE_OBJECT_RELATIONSHIP_TYPE ||
        type === OLE_OBJECT_LINK_LONG_PATH_RELATIONSHIP_TYPE ||
        type === PACKAGE_RELATIONSHIP_TYPE);
}

/**
 * Load the OLE-object catalog from Main-WordDocument relationships of the `oleObject` type (and the long-path
 * link variant) and of the `package` type (native Office documents embedded as files).
 *
 * Internal targets load embedded parts; external targets load link target strings only (no part).
 *
 * @param {OpcPackage} pkg - The pkg.
 * @param {PartName} mainPartName - The main part name.
 * @returns {OleObjectCatalog} The result.
 * @private
 */
export function loadOleObjectCatalog(pkg: OpcPackage, mainPartName: PartName): OleObjectCatalog {
    const rels: Relationships = relationshipsForPart(pkg, mainPartName);
    const entries: Map<PartName, OleObjectPartEntry> = new Map<PartName, OleObjectPartEntry>();
    const externalByRelationshipId: Map<string, OleObjectExternalEntry> = new Map<string, OleObjectExternalEntry>();
    for (const rel of rels.items) {
        if (!isOleObjectRelationshipType(rel.type)) {
            continue;
        }
        // External targets are linked objects; store the target string only.
        if (rel.targetMode === TargetMode.External) {
            externalByRelationshipId.set(rel.id, {
                relationshipId: rel.id,
                target: rel.target,
                relationshipType: rel.type,
                pendingRelationship: undefined
            });
            continue;
        }
        // Long-path is a link-only product type; ignore internal targets for it.
        if (rel.type === OLE_OBJECT_LINK_LONG_PATH_RELATIONSHIP_TYPE) {
            continue;
        }
        const target: PartName = resolveInternalTargetLocal(rel.target, mainPartName);
        const part: PackagePart = partByName(pkg, target);
        if (part === undefined) {
            continue; // dangling relationship: body parse keeps the object; GC handles the rest
        }
        entries.set(part.name, {
            partName: part.name,
            relationshipId: rel.id,
            relationshipType: rel.type,
            contentType: part.contentType,
            data: part.data,
            dirty: false,
            pendingRelationship: undefined
        });
    }
    return new OleObjectCatalog(entries, externalByRelationshipId);
}

function resolveInternalTargetLocal(target: string, mainPartName: PartName): PartName {
    if (target.startsWith('/')) {
        return partName(target);
    }
    // Relative targets resolve against the source part directory (/word/…).
    const base: string = mainPartName.slice(0, mainPartName.lastIndexOf('/') + 1);
    return partName(`${base}${target}`);
}
