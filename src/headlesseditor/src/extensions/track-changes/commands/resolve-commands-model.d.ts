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

export interface ResolveTrackedChangePayloadModel {
    /** Change ids to resolve together. One change is a one-item list. */
    ids: string[];
}

