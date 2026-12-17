/**
 * The ProseMirror plugin that keeps tracking data in the document.
 *
 * One `appendTransaction` hook does two jobs for every document change:
 * it applies resolutions whose markers are already in the document, and it
 * captures a local user edit as marks and attributes. Both land in the same
 * editor update as the edit that caused them.
 *
 * @hidden
 */

import { PMEditorState, PMPlugin, PMPluginKey, PMTransaction } from '../../../pm/pm-guard';
import { getOriginClassifier, OriginClassifier } from '../../../core/extensions/origin-classifier';
import { TrackRuntime } from '../runtime/runtime';
import { captureEdit, CaptureResult } from '../capture/capture';
import { applyResolutions, ResolutionOutcome } from '../resolution/resolution';
import { TRACKING_CHANGE_RECORDED, TRACKING_CHANGE_RESOLVED, TRACKING_UNSUPPORTED } from '../runtime/events';
import { TrackingChangeRecordedPayload, TrackingResolutionResult, TrackingUnsupportedPayload } from '../types';
import { scanChanges, toOperation, TrackedChange } from '../scan/scan';
import { changesOf } from '../runtime/runtime';
import { HeadlessEditor } from '../../../headless-editor/headless-editor';

const PLUGIN_KEY: PMPluginKey = new PMPluginKey('trackChanges');

const SETTLE_META: string = 'trackingSettle';

const SKIP_META: string[] = ['trackingResolution', 'trackingBypass', 'trackingApplied', 'history$'];

function skipCapture(transactions: readonly PMTransaction[], runtime: TrackRuntime): boolean {
    if (!runtime.enabled) {
        return true;
    }
    const classifier: OriginClassifier | undefined = runtime.editor ? getOriginClassifier(runtime.editor) : undefined;
    return transactions.some((tr: PMTransaction): boolean => {
        if (SKIP_META.some((key: string): boolean => !!tr.getMeta(key))) {
            return true;
        }
        return !!classifier && classifier.classify(tr) !== undefined;
    });
}

/**
 * Creates the plugin.
 *
 * @param {TrackRuntime} runtime - Tracking runtime of the editor.
 * @returns {PMPlugin} The plugin.
 * @hidden
 */
export function createTrackingPlugin(runtime: TrackRuntime): PMPlugin {
    return new PMPlugin({
        key: PLUGIN_KEY,
        appendTransaction(
            transactions: readonly PMTransaction[], oldState: PMEditorState, newState: PMEditorState
        ): PMTransaction | null {
            if (!transactions.some((tr: PMTransaction): boolean => tr.docChanged)
                || transactions.some((tr: PMTransaction): boolean => !!tr.getMeta('trackingApplied'))) {
                return null;
            }
            const classifier: OriginClassifier | undefined = runtime.editor ? getOriginClassifier(runtime.editor) : undefined;
            const settling: boolean = transactions.some((tr: PMTransaction): boolean => !!tr.getMeta(SETTLE_META));
            // With collaboration, a marker is applied only after a short settle delay. Applying it at once
            // lets two reviewers who decide differently each remove the half the other kept.
            if (classifier && !settling) {
                if (changesOf(runtime, newState.doc).some((change: TrackedChange): boolean => change.resolving)) {
                    scheduleSettle(runtime);
                }
                if (!skipCapture(transactions, runtime)) {
                    return captureOnly(transactions, oldState, newState, runtime);
                }
                return null;
            }
            const resolution: PMTransaction = newState.tr;
            const outcome: ResolutionOutcome = applyResolutions(resolution);
            if (resolution.docChanged) {
                resolution.setMeta('trackingApplied', true);
                resolution.setMeta('trackingResolution', { action: 'derived' });
                // A resolution command already published its own result; only a decision that arrived
                // from a peer is announced here.
                const fromCommand: boolean = transactions.some((tr: PMTransaction): boolean => !!tr.getMeta('trackingResolution'));
                if (fromCommand) {
                    reportDropped(runtime, outcome.dropped);
                } else if (outcome.resolved.length > 0 || outcome.dropped.length > 0) {
                    runtime.queue.push({ type: TRACKING_CHANGE_RESOLVED, payload: derivedResult(outcome) });
                }
                return resolution;
            }
            if (skipCapture(transactions, runtime)) {
                return null;
            }
            return captureOnly(transactions, oldState, newState, runtime);
        }
    });
}

function captureOnly(
    transactions: readonly PMTransaction[], oldState: PMEditorState, newState: PMEditorState, runtime: TrackRuntime
): PMTransaction | null {
    const result: CaptureResult = captureEdit(transactions, oldState, newState, runtime);
    result.unsupported.forEach((kind: string): void => {
        const payload: TrackingUnsupportedPayload = { kind };
        runtime.queue.push({ type: TRACKING_UNSUPPORTED, payload });
    });
    if (result.transaction && result.changeIds.length > 0) {
        const ids: string[] = result.changeIds;
        const operations: ReturnType<typeof toOperation>[] = scanChanges(result.transaction.doc)
            .filter((change: TrackedChange): boolean => change.changeIds.some((id: string): boolean => ids.indexOf(id) !== -1))
            .map(toOperation);
        const payload: TrackingChangeRecordedPayload = { operations, author: runtime.author, capturedAt: Date.now() };
        runtime.queue.push({ type: TRACKING_CHANGE_RECORDED, payload });
    }
    return result.transaction;
}

function derivedResult(outcome: ResolutionOutcome): TrackingResolutionResult {
    return {
        action: 'accept', applied: true, resolvedChangeIds: outcome.resolved, failures: [], droppedChangeIds: outcome.dropped
    };
}

/**
 * Adds the inner changes that a command's rejection removed to the result the
 * command queued, so the one `trackingChangeResolved` event lists them.
 *
 * @param {TrackRuntime} runtime - Tracking runtime of the editor.
 * @param {string[]} dropped - Ids removed together with a rejected outer change.
 * @returns {void}
 */
function reportDropped(runtime: TrackRuntime, dropped: string[]): void {
    if (dropped.length === 0) {
        return;
    }
    for (let i: number = runtime.queue.length - 1; i >= 0; i--) {
        const event: { type: string; payload: unknown } = runtime.queue[parseInt(i.toString(), 10)];
        if (event.type === TRACKING_CHANGE_RESOLVED) {
            const result: TrackingResolutionResult = event.payload as TrackingResolutionResult;
            dropped.forEach((id: string): void => {
                if (result.droppedChangeIds.indexOf(id) === -1) {
                    result.droppedChangeIds.push(id);
                }
            });
            return;
        }
    }
}

function scheduleSettle(runtime: TrackRuntime): void {
    if (runtime.settleTimer !== undefined) {
        clearTimeout(runtime.settleTimer);
    }
    runtime.settleTimer = setTimeout((): void => {
        runtime.settleTimer = undefined;
        const editor: HeadlessEditor | undefined = runtime.editor;
        if (!editor) {
            return;
        }
        const tr: PMTransaction = editor.integration.getState().tr;
        const outcome: ResolutionOutcome = applyResolutions(tr);
        if (!tr.docChanged) {
            return;
        }
        tr.setMeta('trackingApplied', true);
        tr.setMeta('trackingResolution', { action: 'derived' });
        runtime.queue.push({ type: TRACKING_CHANGE_RESOLVED, payload: derivedResult(outcome) });
        editor.integration.dispatch(tr);
    }, runtime.settleMs) as unknown as number;
}
