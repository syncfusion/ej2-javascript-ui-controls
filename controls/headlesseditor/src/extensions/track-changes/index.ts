export { trackChangesExtension } from './track-changes';
export type { TrackChangesOptions } from './track-changes';
export {
    acceptAllTrackedChangesCommand,
    acceptTrackedChangesCommand,
    disableTrackChangesCommand,
    enableTrackChangesCommand,
    rejectAllTrackedChangesCommand,
    rejectTrackedChangesCommand
} from './commands/resolve-commands';
export type { ResolveTrackedChangePayload } from './commands/resolve-commands';
export {
    TRACKING_CHANGE_RECORDED, TRACKING_CHANGE_RESOLVED, TRACKING_CONFLICT, TRACKING_UNSUPPORTED
} from './runtime/events';
export type {
    TrackChangesStorage,
    TrackingChangeRecordedPayload,
    TrackingConflictPayload,
    TrackingResolutionAction,
    TrackingResolutionResult,
    TrackingUnsupportedPayload
} from './types';

// The operation model that appears in `TrackChangesStorage.pending` and the recorded payload.
export type {
    AttributeChange,
    AttributeOperation,
    ChangeOperation,
    ChangeRange,
    DeleteOperation,
    InsertOperation,
    MarkOperation,
    OperationFailure,
    OperationFailureCode,
    ReplaceOperation,
    SerializedSlice,
    StructureOperation
} from '../diff-engine/models';
