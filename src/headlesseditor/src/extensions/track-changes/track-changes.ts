/**
 * Track Changes extension.
 *
 * Pending changes are part of the document: text carries `trackedInsertion`,
 * `trackedDeletion` and `trackedFormat` marks, and nodes carry tracking
 * attributes. Collaboration therefore synchronizes them with the content, and
 * every collaborator derives the same pending list from the document.
 *
 * The extension is independent of Yjs. It asks the origin classifier whether a
 * transaction came from a peer or an undo, and skips those.
 */

import { defineExtension } from '../../core/extensions/define-extension';
import {
    ExtensionDefinition, ExtensionScope, ExtensionDOMSpecs, GlobalAttributeDefinition
} from '../../core/extensions/types';
import { Command } from '../../core/commands/types';
import { HeadlessEditor } from '../../headless-editor/headless-editor';
import { PMEditorState } from '../../pm/pm-guard';
import { MarkDefinition } from '../../core/schema/types/mark-definition';
import { IDisposable } from '../../core/events/types';
import { TRANSACTION_APPLIED } from '../../core/events/event-names';
import { ChangeOperation } from '../diff-engine/models';
import {
    acceptAllTrackedChangesCommand, acceptTrackedChangesCommand, disableTrackChangesCommand, enableTrackChangesCommand,
    rejectAllTrackedChangesCommand, rejectTrackedChangesCommand
} from './commands/resolve-commands';
import { TRACKING_CHANGE_RECORDED, TRACKING_CHANGE_RESOLVED } from './runtime/events';
import { TrackChangesStorage, TrackingChangeRecordedPayload, TrackingResolutionResult } from './types';
import { createTrackingPlugin } from './plugin/plugin';
import { trackingDomSpecs, trackingGlobalAttributes, trackingMarkDefinitions } from './marks/schema';
import { bindRuntime, changesOf, TrackRuntime, unbindRuntime } from './runtime/runtime';
import { toOperation, TrackedChange } from './scan/scan';
import { DEFAULT_TRACKED_ATTRIBUTES } from './marks/marks';

/**
 * Options for the track-changes extension. None are required.
 */
export interface TrackChangesOptions {
    /**
     * Author id stamped onto new changes. Display names come from the host.
     *
     * @default 'unknown'
     */
    readonly author?: string;
    /**
     * Whether user edits are recorded as pending changes from the start. Read once. Change it at
     * runtime with the `enableTrackChanges` and `disableTrackChanges` commands.
     *
     * @default false
     */
    readonly enabled?: boolean;
    /**
     * Text block types that may change type as one pending change, for example
     * `['paragraph', 'heading']`. Both the source and the target type must be listed.
     * A change outside the list is not tracked as a type change.
     *
     * @default []
     */
    readonly nodeTypeChanges?: readonly string[];
    /**
     * Node attributes whose changes are tracked. Extend the default list for custom nodes.
     *
     * @default ['align', 'indent', 'level', 'width', 'height', ...]
     */
    readonly trackedAttributes?: readonly string[];
    /**
     * Mark types whose changes are never tracked as format changes.
     *
     * @default ['commentThread']
     */
    readonly ignoredMarks?: readonly string[];
    /**
     * Milliseconds to wait before a resolution is applied while collaboration is active. During the
     * wait, concurrent decisions by other reviewers reach this client, so every client picks the same
     * winner. Ignored without collaboration, where a resolution applies at once.
     *
     * @default 100
     */
    readonly resolutionSettleMs?: number;
    /**
     * Called when a user edit is recorded as pending changes.
     */
    readonly onTrackingChangeRecorded?: (payload: TrackingChangeRecordedPayload) => void;
    /**
     * Called when an accept or a reject finishes, including a refused one.
     */
    readonly onTrackingChangeResolved?: (payload: TrackingResolutionResult) => void;
}

const CHANGE_TYPES: ChangeOperation['type'][] = ['insert', 'delete', 'replace', 'mark', 'attribute', 'structure'];

function copyOf(change: ChangeOperation): ChangeOperation {
    return JSON.parse(JSON.stringify(change)) as ChangeOperation;
}

function randomClientId(): string {
    return Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-3);
}

/**
 * Opt-in track changes. Add it beside the basic preset; it is not part of that preset.
 */
export const trackChangesExtension: ExtensionDefinition<TrackChangesOptions, TrackChangesStorage> = defineExtension({
    name: 'trackChanges',

    defineOptions(): TrackChangesOptions {
        return {};
    },

    addStorage(this: ExtensionScope<TrackChangesOptions, TrackChangesStorage>): TrackChangesStorage {
        const options: TrackChangesOptions = this.options || {};
        const runtime: TrackRuntime = {
            author: options.author,
            enabled: options.enabled === true,
            enabledAt: 0,
            clientId: randomClientId(),
            nodeTypeChanges: (options.nodeTypeChanges || []).slice(),
            trackedAttributes: (options.trackedAttributes || DEFAULT_TRACKED_ATTRIBUTES).slice(),
            ignoredMarks: (options.ignoredMarks || ['commentThread']).slice(),
            counter: 0,
            settleMs: options.resolutionSettleMs === undefined ? 100 : options.resolutionSettleMs,
            queue: [],
            flush: (): void => undefined
        } as unknown as TrackRuntime;
        Object.defineProperty(runtime, 'pending', {
            enumerable: true,
            get: (): ChangeOperation[] => {
                if (!runtime.editor) {
                    return [];
                }
                const state: PMEditorState = runtime.editor.integration.getState();
                return changesOf(runtime, state.doc).map((change: TrackedChange): ChangeOperation => toOperation(change));
            }
        });
        const all: () => ChangeOperation[] = (): ChangeOperation[] => runtime.pending.map(copyOf);
        runtime.getTrackedChanges = all;
        runtime.getTrackedChange = (id: string): ChangeOperation | undefined => {
            if (typeof id !== 'string') {
                return undefined;
            }
            return all().filter((change: ChangeOperation): boolean => change.id === id)[0];
        };
        runtime.getTrackedChangesByAuthor = (author: string): ChangeOperation[] => {
            if (typeof author !== 'string') {
                return [];
            }
            return all().filter((change: ChangeOperation): boolean => change.metadata?.author === author);
        };
        runtime.getTrackedChangesByType = (type: ChangeOperation['type']): ChangeOperation[] => {
            if (CHANGE_TYPES.indexOf(type) === -1) {
                throw new Error('Invalid tracked change type "' + String(type) + '". Valid types: ' + CHANGE_TYPES.join(', ') + '.');
            }
            return all().filter((change: ChangeOperation): boolean => change.type === type);
        };
        return runtime;
    },

    commands(): Command[] {
        return [
            acceptTrackedChangesCommand as unknown as Command,
            rejectTrackedChangesCommand as unknown as Command,
            acceptAllTrackedChangesCommand as unknown as Command,
            rejectAllTrackedChangesCommand as unknown as Command,
            enableTrackChangesCommand as unknown as Command,
            disableTrackChangesCommand as unknown as Command
        ];
    },

    marks(): MarkDefinition[] {
        return trackingMarkDefinitions();
    },

    globalAttributes(this: ExtensionScope<TrackChangesOptions, TrackChangesStorage>): readonly GlobalAttributeDefinition[] {
        const options: TrackChangesOptions = this.options || {};
        return trackingGlobalAttributes(options.trackedAttributes || DEFAULT_TRACKED_ATTRIBUTES);
    },

    domSpecs(): ExtensionDOMSpecs {
        return trackingDomSpecs();
    },

    plugins(this: ExtensionScope<TrackChangesOptions, TrackChangesStorage>): readonly unknown[] {
        return [createTrackingPlugin(this.storage as TrackRuntime)];
    },

    onReady(this: ExtensionScope<TrackChangesOptions, TrackChangesStorage>): void {
        const editor: HeadlessEditor | undefined = this.editor;
        const runtime: TrackRuntime = this.storage as TrackRuntime;
        if (!editor || runtime.editor) {
            return;
        }
        const options: TrackChangesOptions = this.options || {};
        runtime.editor = editor;
        const subscriptions: IDisposable[] = [];
        runtime.flush = (): void => {
            const queued: { type: string; payload: unknown }[] = runtime.queue.splice(0, runtime.queue.length);
            queued.forEach((event: { type: string; payload: unknown }): void => {
                editor.eventBus.publish({ type: event.type, payload: event.payload });
            });
        };
        subscriptions.push(editor.eventBus.subscribe(TRANSACTION_APPLIED, (): void => {
            runtime.flush();
        }));
        if (options.onTrackingChangeRecorded) {
            const callback: (payload: TrackingChangeRecordedPayload) => void = options.onTrackingChangeRecorded;
            subscriptions.push(editor.eventBus.subscribe<TrackingChangeRecordedPayload>(
                TRACKING_CHANGE_RECORDED, (event: { payload: TrackingChangeRecordedPayload }): void => {
                    callback(event.payload);
                }
            ));
        }
        if (options.onTrackingChangeResolved) {
            const callback: (payload: TrackingResolutionResult) => void = options.onTrackingChangeResolved;
            subscriptions.push(editor.eventBus.subscribe<TrackingResolutionResult>(
                TRACKING_CHANGE_RESOLVED, (event: { payload: TrackingResolutionResult }): void => {
                    callback(event.payload);
                }
            ));
        }
        runtime.subscriptions = subscriptions;
        bindRuntime(editor.integration.getState().schema, runtime);
    },

    onDestroy(this: ExtensionScope<TrackChangesOptions, TrackChangesStorage>): void {
        const runtime: TrackRuntime = this.storage as TrackRuntime;
        if (runtime.editor) {
            unbindRuntime(runtime.editor.integration.getState().schema);
        }
        (runtime.subscriptions || []).forEach((subscription: IDisposable): void => {
            subscription.dispose();
        });
        runtime.subscriptions = undefined;
        if (runtime.settleTimer !== undefined) {
            clearTimeout(runtime.settleTimer);
            runtime.settleTimer = undefined;
        }
        runtime.editor = undefined;
    }
});

export default trackChangesExtension;
