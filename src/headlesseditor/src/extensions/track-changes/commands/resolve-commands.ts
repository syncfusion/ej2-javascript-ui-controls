/**
 * Accept and reject commands.
 *
 * A command writes resolution markers into the document. The tracking plugin
 * then derives the winner of every marker and removes content, in the same
 * editor update.
 *
 * `acceptTrackedChanges` and `rejectTrackedChanges` take a list of change ids.
 * Every listed id that is pending is resolved in one transaction, so one undo
 * step. Ids that are not pending are ignored: the list is never refused as a whole.
 *
 * @hidden
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMNode, PMTransaction } from '../../../pm/pm-guard';
import { runtimeFor, TrackRuntime } from '../runtime/runtime';
import { requestResolution, ResolutionOutcome } from '../resolution/resolution';
import { TRACKING_CHANGE_RESOLVED, TRACKING_CONFLICT } from '../runtime/events';
import { TrackingResolutionAction, TrackingResolutionResult } from '../types';
import { scanChanges, TrackedChange } from '../scan/scan';

/**
 * Identifies the pending changes to resolve.
 *
 * Public because it is the payload of the public accept and reject commands.
 *
 * @public
 */
export interface ResolveTrackedChangePayload {
    /** Change ids to resolve together. One change is a one-item list. */
    ids: string[];
}

function matches(change: TrackedChange, id: string): boolean {
    return change.id === id || change.changeIds.indexOf(id) !== -1 || change.groupId === id;
}

/**
 * Keeps the ids that name a pending change, one id per change, in the order given.
 * Ids that are not strings, unknown, already resolved or listed twice are dropped.
 *
 * @param {PMNode} doc - The current document.
 * @param {unknown[]} ids - The ids the caller passed.
 * @returns {string[]} The ids to resolve.
 */
function pendingIds(doc: PMNode, ids: unknown[]): string[] {
    const changes: TrackedChange[] = scanChanges(doc);
    const seen: string[] = [];
    const result: string[] = [];
    ids.forEach((id: unknown): void => {
        if (typeof id !== 'string' || id.length === 0) {
            return;
        }
        const found: TrackedChange | undefined = changes.filter((change: TrackedChange): boolean => matches(change, id))[0];
        if (!found || seen.indexOf(found.id) !== -1) {
            return;
        }
        seen.push(found.id);
        result.push(id);
    });
    return result;
}

function resolve(ctx: PMCommandContext, ids: string[] | 'all', action: TrackingResolutionAction): void {
    const runtime: TrackRuntime | undefined = runtimeFor(ctx.pmState.schema);
    if (!runtime) {
        return;
    }
    if (ids !== 'all' && ids.length === 0) {
        // None of the listed ids is pending: nothing to resolve, nothing to report.
        return;
    }
    const tr: PMTransaction = ctx.pmState.tr;
    const outcome: ResolutionOutcome = requestResolution(tr, ids, action, runtime);
    tr.setMeta('trackingResolution', { action, resolvedIds: outcome.resolved.slice() });
    const result: TrackingResolutionResult = {
        action,
        applied: outcome.conflicts.length === 0,
        resolvedChangeIds: outcome.resolved.slice(),
        failures: outcome.conflicts.slice(),
        droppedChangeIds: []
    };
    runtime.lastResult = result;
    outcome.conflicts.forEach((conflict: { changeId: string; reason: string }): void => {
        runtime.queue.push({ type: TRACKING_CONFLICT, payload: conflict });
    });
    runtime.queue.push({ type: TRACKING_CHANGE_RESOLVED, payload: result });
    if (tr.docChanged) {
        ctx.dispatch(wrapTransaction(tr));
        return;
    }
    runtime.flush();
}

function isIdList(payload: ResolveTrackedChangePayload): boolean {
    return !!payload && Array.isArray(payload.ids) && payload.ids.length > 0;
}

function listCommand(
    name: string, label: string, action: TrackingResolutionAction
): PMCommandInternal<ResolveTrackedChangePayload> {
    return {
        name,
        meta: { label, category: 'track-changes' },
        canExecute(ctx: PMCommandContext, payload: ResolveTrackedChangePayload): boolean {
            return !!runtimeFor(ctx.pmState.schema) && isIdList(payload);
        },
        execute(ctx: PMCommandContext, payload: ResolveTrackedChangePayload): void {
            if (!isIdList(payload)) {
                return;
            }
            resolve(ctx, pendingIds(ctx.pmState.doc, payload.ids), action);
        }
    };
}

function allCommand(name: string, label: string, action: TrackingResolutionAction): PMCommandInternal<void> {
    return {
        name,
        meta: { label, category: 'track-changes' },
        canExecute(ctx: PMCommandContext): boolean {
            return !!runtimeFor(ctx.pmState.schema);
        },
        execute(ctx: PMCommandContext): void {
            resolve(ctx, 'all', action);
        }
    };
}

/** Keeps the proposed content of the listed pending changes. */
export const acceptTrackedChangesCommand: PMCommandInternal<ResolveTrackedChangePayload> =
    listCommand('acceptTrackedChanges', 'Accept Tracked Changes', 'accept');
/** Restores the original content of the listed pending changes. */
export const rejectTrackedChangesCommand: PMCommandInternal<ResolveTrackedChangePayload> =
    listCommand('rejectTrackedChanges', 'Reject Tracked Changes', 'reject');
/** Accepts every pending change. */
export const acceptAllTrackedChangesCommand: PMCommandInternal<void> =
    allCommand('acceptAllTrackChanges', 'Accept All Tracked Changes', 'accept');
/** Rejects every pending change. */
export const rejectAllTrackedChangesCommand: PMCommandInternal<void> =
    allCommand('rejectAllTrackChanges', 'Reject All Tracked Changes', 'reject');

function stateCommand(name: string, label: string, enabled: boolean): PMCommandInternal<void> {
    return {
        name,
        meta: { label, category: 'track-changes', reportsExecuted: true },
        canExecute(ctx: PMCommandContext): boolean {
            return !!runtimeFor(ctx.pmState.schema);
        },
        execute(ctx: PMCommandContext): boolean {
            const runtime: TrackRuntime | undefined = runtimeFor(ctx.pmState.schema);
            if (!runtime) {
                return false;
            }
            if (enabled && !runtime.enabled) {
                runtime.enabledAt = Date.now();
            }
            runtime.enabled = enabled;
            return true;
        }
    };
}

/** Starts recording user edits as pending changes. */
export const enableTrackChangesCommand: PMCommandInternal<void> =
    stateCommand('enableTrackChanges', 'Enable Track Changes', true);
/** Stops recording user edits. Existing pending changes are kept. */
export const disableTrackChangesCommand: PMCommandInternal<void> =
    stateCommand('disableTrackChanges', 'Disable Track Changes', false);
