/**
 * Layout of the shared version list in the collaborative document.
 *
 * Two `Y.Map` roots hold plain values only, so no write can replace another client's
 * nested data:
 *
 * - `sf-version-index`: `$schema` (layout version), `$hydrated` (set once the storage
 *   history was copied in), `$claim` (latest automatic-capture claim) and one immutable
 *   record per version id.
 * - `sf-version-index-state`: one key per changeable field, `<field>:<id>`.
 *
 * This module never imports Yjs. It reads the maps through the members it needs.
 *
 * @hidden
 */
import type { VersionSnapshotMetadata, SnapshotSource } from '../../version-history/models/types';

/** Name of the map that holds the schema marker and the immutable records. */
export const RECORDS_MAP_NAME: string = 'sf-version-index';

/** Name of the map that holds the changeable fields and the lifecycle flags. */
export const STATE_MAP_NAME: string = 'sf-version-index-state';

/** Key of the layout version inside the records map. */
export const SCHEMA_KEY: string = '$schema';

/** Key of the latest automatic-capture claim, `{ key, id }`, inside the records map. */
export const CLAIM_KEY: string = '$claim';

/** Key set once a client copied the storage history into the list. */
export const HYDRATED_KEY: string = '$hydrated';

/** The only layout version this build reads and writes. */
export const SUPPORTED_SCHEMA_VERSION: number = 1;

/** Prefixes of the keys in the state map. */
export const STATE_KEYS: { label: string; pin: string; updated: string; available: string; deleted: string; gone: string } = {
    label: 'label:',
    pin: 'pin:',
    updated: 'upd:',
    available: 'ok:',
    deleted: 'del:',
    gone: 'gone:'
};

/** Name carried by every error this module raises. */
export const STRUCTURE_ERROR_NAME: string = 'VersionIndexStructureError';

/**
 * A map change event as the index reads it.
 *
 * @hidden
 */
export interface IndexMapEvent {
    readonly keysChanged: Set<string>;
}

/**
 * The part of a Yjs transaction the index reads.
 *
 * @hidden
 */
export interface IndexTransaction {
    readonly origin: unknown;
}

/**
 * The part of a `Y.Map` the index uses.
 *
 * @hidden
 */
export interface IndexMap {
    get(key: string): unknown;
    has(key: string): boolean;
    set(key: string, value: unknown): unknown;
    delete(key: string): void;
    keys(): IterableIterator<string>;
    observe(handler: (event: IndexMapEvent, transaction: IndexTransaction) => void): void;
    unobserve(handler: (event: IndexMapEvent, transaction: IndexTransaction) => void): void;
}

/**
 * The two maps of the shared list.
 *
 * @hidden
 */
export interface IndexMaps {
    /** Schema marker, hydration marker and immutable records. */
    readonly records: IndexMap;
    /** Changeable fields and lifecycle flags. */
    readonly state: IndexMap;
}

/**
 * The part of a `Y.Doc` the index uses.
 *
 * @hidden
 */
export interface IndexDoc {
    getMap(name: string): unknown;
    transact(run: () => void, origin?: unknown): void;
    on(event: 'afterTransaction', handler: (transaction: IndexTransaction) => void): void;
    off(event: 'afterTransaction', handler: (transaction: IndexTransaction) => void): void;
}

/**
 * Immutable part of a version.
 *
 * @hidden
 */
export interface IndexRecord {
    readonly id: string;
    readonly createdAt: number;
    readonly createdBy?: { id: string; name?: string };
    readonly source: SnapshotSource;
    readonly schemaVersion: number;
}

/**
 * Builds the error raised when the shared structure cannot be used. A plain `Error` with a
 * fixed `name`, so no subclass helper is compiled into the package.
 *
 * @param {string} message - What is wrong.
 * @returns {Error} The error to throw.
 * @hidden
 */
export function structureError(message: string): Error {
    const error: Error = new Error('[headless-editor] collaborative version history: ' + message);
    error.name = STRUCTURE_ERROR_NAME;
    return error;
}

/**
 * Tells whether a value can serve as the document of the shared list.
 *
 * @param {unknown} doc - Candidate, normally `fragment.doc`.
 * @returns {boolean} True when it has `getMap`, `transact`, `on` and `off`.
 * @hidden
 */
export function isIndexDoc(doc: unknown): doc is IndexDoc {
    const candidate: Partial<IndexDoc> | null = doc && typeof doc === 'object' ? doc as Partial<IndexDoc> : null;
    return !!candidate && typeof candidate.getMap === 'function' && typeof candidate.transact === 'function'
        && typeof candidate.on === 'function' && typeof candidate.off === 'function';
}

/**
 * Reads the two maps from the document.
 *
 * @param {IndexDoc} doc - The `Y.Doc`.
 * @returns {IndexMaps} The maps.
 * @throws {Error} When a root exists with another type than `Y.Map`.
 * @hidden
 */
export function getIndexMaps(doc: IndexDoc): IndexMaps {
    const read: (name: string) => IndexMap = (name: string): IndexMap => {
        try {
            return doc.getMap(name) as IndexMap;
        } catch {
            // Yjs refuses to read a root type that was defined with another constructor.
            throw structureError('"' + name + '" exists in the document with another type than Y.Map.');
        }
    };
    return { records: read(RECORDS_MAP_NAME), state: read(STATE_MAP_NAME) };
}

/**
 * Reads the layout version. A map without a marker is an empty version 1.
 *
 * @param {IndexMap} records - The records map.
 * @returns {number} The version number.
 * @throws {Error} When the marker is not a whole number of at least 1.
 * @hidden
 */
export function readSchemaVersion(records: IndexMap): number {
    const value: unknown = records.get(SCHEMA_KEY);
    if (value === undefined) {
        return SUPPORTED_SCHEMA_VERSION;
    }
    if (typeof value !== 'number' || !isFinite(value) || Math.floor(value) !== value || value < 1) {
        throw structureError('"' + SCHEMA_KEY + '" is not a version number.');
    }
    return value;
}

/**
 * @param {VersionSnapshotMetadata} meta - Metadata of a version.
 * @returns {IndexRecord} Its immutable part, as stored.
 * @hidden
 */
export function toRecord(meta: VersionSnapshotMetadata): IndexRecord {
    const record: { -readonly [K in keyof IndexRecord]: IndexRecord[K] } = {
        id: meta.id,
        createdAt: meta.createdAt,
        source: meta.source,
        schemaVersion: meta.schemaVersion
    };
    if (meta.createdBy) {
        record.createdBy = meta.createdBy.name !== undefined
            ? { id: meta.createdBy.id, name: meta.createdBy.name }
            : { id: meta.createdBy.id };
    }
    return record;
}

/**
 * Validates a stored record.
 *
 * @param {string} id - Key it is stored under.
 * @param {unknown} value - Stored value.
 * @returns {IndexRecord | null} The record, or null when it is not a well-formed record for `id`.
 * @hidden
 */
export function readRecord(id: string, value: unknown): IndexRecord | null {
    const record: IndexRecord | null = value && typeof value === 'object' ? value as IndexRecord : null;
    if (!record || record.id !== id || typeof record.createdAt !== 'number' || typeof record.source !== 'string'
        || typeof record.schemaVersion !== 'number') {
        return null;
    }
    return record;
}
