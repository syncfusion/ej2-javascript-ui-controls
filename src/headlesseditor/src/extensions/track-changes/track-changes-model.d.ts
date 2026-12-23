import { defineExtension } from '../../core/extensions/define-extension';
import {    ExtensionDefinition, ExtensionScope, ExtensionDOMSpecs, GlobalAttributeDefinition} from '../../core/extensions/types';
import { Command } from '../../core/commands/types';
import { HeadlessEditor } from '../../headless-editor/headless-editor';
import { PMEditorState } from '../../pm/pm-guard';
import { MarkDefinition } from '../../core/schema/types/mark-definition';
import { IDisposable } from '../../core/events/types';
import { TRANSACTION_APPLIED } from '../../core/events/event-names';
import { ChangeOperation } from '../diff-engine/models';
import {    acceptAllTrackedChangesCommand, acceptTrackedChangesCommand, disableTrackChangesCommand, enableTrackChangesCommand,    rejectAllTrackedChangesCommand, rejectTrackedChangesCommand} from './commands/resolve-commands';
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

export interface TrackChangesOptionsModel {
    /**
    * Author id stamped onto new changes. Display names come from the host.
    *
    * @default 'unknown'
    */
    author?: string;
    /**
    * Whether user edits are recorded as pending changes from the start. Read once. Change it at
    * runtime with the `enableTrackChanges` and `disableTrackChanges` commands.
    *
    * @default false
    */
    enabled?: boolean;
    /**
    * Text block types that may change type as one pending change, for example
    * `['paragraph', 'heading']`. Both the source and the target type must be listed.
    * A change outside the list is not tracked as a type change.
    *
    * @default []
    */
    nodeTypeChanges?: readonly string[];
    /**
    * Node attributes whose changes are tracked. Extend the default list for custom nodes.
    *
    * @default ['align', 'indent', 'level', 'width', 'height', ...]
    */
    trackedAttributes?: readonly string[];
    /**
    * Mark types whose changes are never tracked as format changes.
    *
    * @default ['commentThread']
    */
    ignoredMarks?: readonly string[];
    /**
    * Milliseconds to wait before a resolution is applied while collaboration is active. During the
    * wait, concurrent decisions by other reviewers reach this client, so every client picks the same
    * winner. Ignored without collaboration, where a resolution applies at once.
    *
    * @default 100
    */
    resolutionSettleMs?: number;
    /**
    * Called when a user edit is recorded as pending changes.
    */
    onTrackingChangeRecorded?: (payload: TrackingChangeRecordedPayload) => void;
    /**
    * Called when an accept or a reject finishes, including a refused one.
    */
    onTrackingChangeResolved?: (payload: TrackingResolutionResult) => void;
}

