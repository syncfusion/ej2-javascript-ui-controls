/**
 * Access to the shared comment maps.
 *
 * Collaborative comments keep their data in two root maps of the shared `Y.Doc`: `sf-comments` (thread
 * records) and `sf-comments-life` (lifecycle flags). This module reaches them through the consumer's Yjs
 * namespace, so the package never imports Yjs. It checks the members it needs and the schema version,
 * and reports problems with one named error.
 *
 * @hidden
 */
import type { YjsNamespace } from '../models/collaboration';

/** Name of the root map that holds the thread records. */
export const RECORDS_MAP_NAME: string = 'sf-comments';

/** Name of the root map that holds the lifecycle flags. */
export const LIFE_MAP_NAME: string = 'sf-comments-life';

/** Key of the schema version inside the records map. */
export const SCHEMA_KEY: string = '$schema';

/** The only layout version this build reads and writes. */
export const SUPPORTED_SCHEMA_VERSION: number = 1;

/**
 * The part of a `Y.Map` that collaborative comments use.
 *
 * @hidden
 */
export interface SharedMap {
    get(key: string): any;
    has(key: string): boolean;
    set(key: string, value: unknown): unknown;
    keys(): IterableIterator<string>;
    toJSON(): Record<string, unknown>;
    observe(handler: (event: { keysChanged: Set<string> }) => void): void;
    unobserve(handler: (event: { keysChanged: Set<string> }) => void): void;
    observeDeep(handler: (events: ReadonlyArray<DeepEvent>, transaction: YTransaction) => void): void;
    unobserveDeep(handler: (events: ReadonlyArray<DeepEvent>, transaction: YTransaction) => void): void;
}

/**
 * One event of a deep observer: the path from the observed map to the changed type.
 *
 * @hidden
 */
export interface DeepEvent {
    readonly path: ReadonlyArray<string | number>;
    readonly keysChanged?: Set<string>;
}

/**
 * The part of a Yjs transaction the provider reads.
 *
 * @hidden
 */
export interface YTransaction {
    readonly origin: unknown;
    readonly local: boolean;
}

/**
 * The two shared maps.
 *
 * @hidden
 */
export interface CommentMaps {
    /** Thread records and the schema marker. */
    readonly records: SharedMap;
    /** Lifecycle flags. */
    readonly life: SharedMap;
}

/** Name carried by every error this module raises. */
export const STRUCTURE_ERROR_NAME: string = 'CommentStructureError';

/**
 * Builds the error raised when the shared structure cannot be used: a missing Yjs member, a root of
 * another type, or a schema marker that is not a version number. It is a plain `Error` with a fixed
 * `name`, so no subclass helper is compiled into the package.
 *
 * @param {string} message What is wrong.
 * @returns {Error} The error to throw.
 * @hidden
 */
export function structureError(message: string): Error {
    const error: Error = new Error('[headless-editor] collaborative comments: ' + message);
    error.name = STRUCTURE_ERROR_NAME;
    return error;
}

/**
 * Tells whether a value is an error raised by this module.
 *
 * @param {unknown} error The value to test.
 * @returns {boolean} `true` for an error made by {@link structureError}.
 * @hidden
 */
export function isStructureError(error: unknown): boolean {
    return error instanceof Error && error.name === STRUCTURE_ERROR_NAME;
}

/**
 * Reads the two comment maps from the document.
 *
 * @param {YjsNamespace} yjs The consumer's Yjs namespace.
 * @param {object} doc The `Y.Doc` that holds the fragment.
 * @returns {CommentMaps} The records map and the lifecycle map.
 * @throws {Error} When `Map` or `Array` is missing from the namespace, or a root has another type.
 * @hidden
 */
export function getCommentMaps(yjs: YjsNamespace, doc: { getMap(name: string): unknown } | undefined): CommentMaps {
    const members: { Map?: unknown; Array?: unknown } = yjs as unknown as { Map?: unknown; Array?: unknown };
    if (typeof members.Map !== 'function' || typeof members.Array !== 'function') {
        throw structureError('the supplied "yjs" namespace has no "Map" or no "Array". Use a supported yjs version (>= 13.5.38).');
    }
    if (!doc) {
        throw structureError('the fragment does not belong to a Y.Doc.');
    }
    const read: (name: string) => SharedMap = (name: string): SharedMap => {
        let value: unknown;
        try {
            value = doc.getMap(name);
        } catch (error: unknown) {
            // Yjs refuses to read a root type that was defined with another constructor.
            throw structureError('"' + name + '" exists in the document with another type than Y.Map.');
        }
        return value as SharedMap;
    };
    return { records: read(RECORDS_MAP_NAME), life: read(LIFE_MAP_NAME) };
}

/**
 * Reads the layout version of the shared comment data. A map without a marker is an empty version 1.
 *
 * @param {SharedMap} records The records map.
 * @returns {number} The version number.
 * @throws {Error} When the marker is not a whole number of at least 1.
 * @hidden
 */
export function readSchemaVersion(records: SharedMap): number {
    const value: unknown = records.get(SCHEMA_KEY);
    if (value === undefined) {
        return SUPPORTED_SCHEMA_VERSION;
    }
    if (typeof value !== 'number' || !isFinite(value) || Math.floor(value) !== value || value < 1) {
        throw structureError('"' + SCHEMA_KEY + '" is not a version number.');
    }
    return value;
}
