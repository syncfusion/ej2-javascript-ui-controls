/**
 * Public types of the Track Changes integration.
 */

import { ChangeOperation } from '@syncfusion/ej2-headless-editor';

/**
 * Kind of a pending change, as reported by the Headless Editor.
 *
 * - `insert` - Inserted text.
 * - `delete` - Deleted text.
 * - `replace` - Text typed or pasted over a selection.
 * - `mark` - Format added or removed.
 * - `attribute` - Block attribute or block type changed.
 * - `structure` - Block inserted, deleted, split or merged.
 */
export type TrackedChangeType = 'insert' | 'delete' | 'replace' | 'mark' | 'attribute' | 'structure';

/**
 * Accept or discard. The UI shows "Discard" for `reject`.
 */
export type TrackChangeAction = 'accept' | 'reject';

/**
 * Local user who records changes. `id` is stored as the change author.
 */
export interface TrackChangesUser {
    /** Stable user id. Stored in the document as the author of each change. */
    id: string;
    /** Display name. */
    name?: string;
    /** Avatar ring colour. */
    color?: string;
    /** Avatar image URL. */
    avatarUrl?: string;
}

/**
 * Author display data resolved for a change.
 */
export interface TrackedChangeAuthor {
    /** Author id stored in the document. */
    id: string;
    /** Display name; the id when no name is known. */
    name: string;
    /** Avatar ring colour. */
    color: string;
    /** Avatar image URL, if any. */
    avatarUrl?: string;
    /** Whether the id is listed in `mentionSettings.unavailableIds`. */
    unavailable?: boolean;
}

/**
 * Read-only snapshot of one pending change.
 */
export interface TrackedChangeView {
    /** Change id. */
    id: string;
    /** Change kind. */
    type: TrackedChangeType;
    /** Author display data. */
    author: TrackedChangeAuthor;
    /** Time the change was recorded, in epoch milliseconds. */
    capturedAt: number;
    /** Localized card label, such as `Insert: "very"`. */
    description: string;
    /** Text the author added, cut to 120 characters. */
    text?: string;
    /** Text the change removes (delete, replace), cut to 120 characters. */
    originalText?: string;
    /** Start position when the snapshot was taken. Do not cache. */
    from: number;
    /** End position when the snapshot was taken. Do not cache. */
    to: number;
    /** Whether the change can be accepted now. */
    canAccept: boolean;
    /** Whether the change can be discarded now. */
    canReject: boolean;
    /** Read-only copy of the Headless operation. */
    operation: ChangeOperation;
}

/**
 * Filter for `editor.ui.trackChanges.getTrackedChanges`.
 */
export interface TrackedChangesFilter {
    /** Keep changes by this author id. */
    author?: string;
    /** Keep changes of this kind. */
    type?: TrackedChangeType;
    /** Keep changes with these ids. */
    ids?: string[];
}

/**
 * Permission hook. Return `false` to refuse the action for that change.
 */
export type TrackChangesResolveHandler = (change: TrackedChangeView, action: TrackChangeAction) => boolean;

/**
 * Arguments of `trackChangesSettings.changeRecorded`.
 */
export interface TrackChangeRecordedEventArgs {
    /** Pending changes the local edit created or extended. */
    changes: TrackedChangeView[];
    /** Author id. */
    author: string;
}

/**
 * Arguments of `trackChangesSettings.changeResolving`.
 */
export interface TrackChangeResolvingEventArgs {
    /** Change ids that will be resolved. */
    ids: string[];
    /** Whether every pending change is resolved (Accept All / Discard All). */
    all: boolean;
    /** Accept or discard. */
    action: TrackChangeAction;
    /** Snapshots of the changes. */
    changes: TrackedChangeView[];
    /** `true` when the user started the action from the UI. */
    isInteracted: boolean;
    /** Set to `true` to stop the action. */
    cancel: boolean;
}

/**
 * Arguments of `trackChangesSettings.changeResolved`.
 */
export interface TrackChangeResolvedEventArgs {
    /** Accept or discard. */
    action: TrackChangeAction;
    /** Ids that were resolved. */
    resolvedIds: string[];
    /** Ids that could not be resolved, with the reason. */
    failures: { id: string; reason: string }[];
    /** Inner changes by other authors removed together with a discarded change. */
    droppedIds: string[];
    /** `true` for a decision made in this editor, `false` for a decision received from a peer. */
    isInteracted: boolean;
}

/**
 * Value payload of the `acceptTrackedChanges` and `rejectTrackedChanges` commands.
 */
export interface TrackedChangesCommand {
    /** Change ids to resolve together. */
    ids: string[];
}
