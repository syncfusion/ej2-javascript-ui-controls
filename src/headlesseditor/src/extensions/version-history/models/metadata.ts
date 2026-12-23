/**
 * Snapshot metadata helpers. No dependencies beyond types, so storages,
 * transports and collaboration can share them.
 */
import type { VersionSnapshotMetadata } from './types';
import type { VersionHistoryChange } from '../events';

/**
 * Copies the metadata fields of a snapshot and nothing else: never the document
 * body, never unknown fields. Used for list results and for every change delta.
 *
 * @param {VersionSnapshotMetadata} item - Source record, which may be a full snapshot.
 * @returns {VersionSnapshotMetadata} Metadata copy.
 * @hidden
 */
export function toMetadata(item: VersionSnapshotMetadata): VersionSnapshotMetadata {
    const meta: VersionSnapshotMetadata = {
        id: item.id,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        label: item.label,
        source: item.source,
        protected: item.protected,
        schemaVersion: item.schemaVersion
    };
    if (item.createdBy) {
        meta.createdBy = { id: item.createdBy.id, name: item.createdBy.name };
    }
    if (item.pending === true) {
        meta.pending = true;
    }
    return meta;
}

/**
 * @param {VersionHistoryChange} change - Change to copy.
 * @returns {VersionHistoryChange} Copy holding only the id, the type and the
 * snapshot metadata fields. A document body or any unknown field is dropped.
 * @hidden
 */
export function cloneChange(change: VersionHistoryChange): VersionHistoryChange {
    const copy: VersionHistoryChange = { type: change.type, id: change.id };
    if (change.snapshot) {
        copy.snapshot = toMetadata(change.snapshot);
    }
    return copy;
}

/**
 * @param {unknown} value - Candidate, for example from a storage `watch()`.
 * @returns {boolean} True for a well-formed change.
 * @hidden
 */
export function isChange(value: unknown): value is VersionHistoryChange {
    const change: VersionHistoryChange | null = value && typeof value === 'object' ? value as VersionHistoryChange : null;
    if (!change || typeof change.id !== 'string' || change.id.length === 0) {
        return false;
    }
    if (change.type === 'deleted') {
        return true;
    }
    return (change.type === 'created' || change.type === 'updated')
        && !!change.snapshot && typeof change.snapshot === 'object' && change.snapshot.id === change.id;
}
