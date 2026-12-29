/**
 * Track-changes types.
 *
 * Pending changes live in the document as marks and node attributes. The
 * storage only exposes a projection of them and the last resolution outcome.
 *
 * @hidden
 */

import { ChangeOperation } from '../diff-engine/models';

/**
 * How a caller resolved a tracked change.
 *
 * Public because it appears on `TrackingResolutionResult`, the payload of the
 * public `trackingChangeResolved` event.
 *
 * @public
 */
export type TrackingResolutionAction = 'accept' | 'reject';

/**
 * Outcome of accepting or rejecting a list of changes, or every change.
 *
 * Ids that were not pending when the command ran are ignored and do not appear
 * anywhere in the result.
 *
 * Public because it is the payload of the public `trackingChangeResolved` event.
 *
 * @public
 */
export interface TrackingResolutionResult {
    /** Whether the caller accepted or rejected the changes. */
    action: TrackingResolutionAction;
    /** True when every pending change that was requested got resolved. */
    applied: boolean;
    /** Ids that were resolved. */
    resolvedChangeIds: string[];
    /** Pending changes that could not be resolved. The document was not changed for these ids. */
    failures: { changeId: string; reason: string }[];
    /** Inner changes by other authors that were removed together with a rejected outer change. */
    droppedChangeIds: string[];
}

/**
 * Payload for `trackingChangeRecorded`.
 *
 * Public because the event itself is public. A host that listens must be able
 * to name this type.
 *
 * @public
 */
export interface TrackingChangeRecordedPayload {
    /** The changes that the edit created, projected from the document. */
    operations: ChangeOperation[];
    /** Author the changes were stamped with. */
    author?: string;
    /** Epoch milliseconds when the edit was captured. */
    capturedAt: number;
}

/**
 * Payload for `trackingUnsupported`.
 *
 * @public
 */
export interface TrackingUnsupportedPayload {
    /** The kind of edit that was applied untracked: `split`, `merge`, `move` or `structure`. */
    kind: string;
}

/**
 * Payload for `trackingConflict`.
 *
 * @public
 */
export interface TrackingConflictPayload {
    /** Id of the change whose resolution was refused. */
    changeId: string;
    /** Why it was refused. */
    reason: string;
}

/**
 * Per-editor tracking state read from `editor.storage.trackChanges`.
 *
 * Public because hosts read it. `pending` is derived from the document on every
 * read of a new document state; nothing is written to it by capture.
 *
 * @public
 */
export interface TrackChangesStorage {
    /** Pending changes found in the document, in document order. */
    readonly pending: ChangeOperation[];
    /** Author stamped onto new changes. */
    author?: string;
    /**
     * Whether user edits are recorded as pending changes. Seeded from the `enabled` option and
     * changed by the `enableTrackChanges` and `disableTrackChanges` commands.
     */
    enabled: boolean;
    /** Most recent accept or reject outcome, if any. */
    lastResult?: TrackingResolutionResult;
    /**
     * Returns all pending changes, in document order.
     *
     * @returns {ChangeOperation[]} Copies of the pending changes.
     */
    getTrackedChanges(): ChangeOperation[];
    /**
     * Returns one pending change.
     *
     * @param {string} id - Id of the change.
     * @returns {ChangeOperation | undefined} A copy of the change, or `undefined` when none has that id.
     */
    getTrackedChange(id: string): ChangeOperation | undefined;
    /**
     * Returns the pending changes of one author. The match is exact and case-sensitive.
     *
     * @param {string} author - Author id.
     * @returns {ChangeOperation[]} Copies of the matching changes.
     */
    getTrackedChangesByAuthor(author: string): ChangeOperation[];
    /**
     * Returns the pending changes of one operation type.
     *
     * @param {ChangeOperation['type']} type - Operation type.
     * @returns {ChangeOperation[]} Copies of the matching changes.
     * @throws {Error} When `type` is not a valid operation type.
     */
    getTrackedChangesByType(type: ChangeOperation['type']): ChangeOperation[];
}
