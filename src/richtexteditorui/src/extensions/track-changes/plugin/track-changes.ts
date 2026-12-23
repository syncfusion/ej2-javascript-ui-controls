/**
 * Track Changes command plugin.
 *
 * Routes the Track Changes commands sent by `EditorController.process` on the
 * `trackChanges-executeAction` channel to the headless commands, so every change
 * raises `beforeCommandExecute` and `commandExecuted`. The Track Changes module runs the
 * RTE checks (`canResolve`, `changeResolving`) before it sends a command.
 */

import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';
import { CommandHandler, CommandPlugin } from '../../command-plugin';
import { TrackedChangesCommand } from '../interface';

/** Headless Track Changes commands used by the plugin. */
interface TrackChangesCommandsLike {
    enableTrackChanges(): boolean;
    disableTrackChanges(): boolean;
    acceptTrackedChanges(payload: { ids: string[] }): boolean;
    rejectTrackedChanges(payload: { ids: string[] }): boolean;
    acceptAllTrackChanges(): boolean;
    rejectAllTrackChanges(): boolean;
}

/** Headless Track Changes storage members used by the plugin. */
interface TrackChangesStorageLike {
    enabled: boolean;
}

/**
 * Returns the headless Track Changes commands.
 *
 * @param {IEditorCoreOptions} core - Editor core.
 * @returns {TrackChangesCommandsLike} Commands.
 */
function commandsOf(core: IEditorCoreOptions): TrackChangesCommandsLike {
    return core.editor.commands as unknown as TrackChangesCommandsLike;
}

/**
 * Returns whether tracking is on.
 *
 * @param {IEditorCoreOptions} core - Editor core.
 * @returns {boolean} `true` when tracking is on.
 */
function isEnabled(core: IEditorCoreOptions): boolean {
    const storage: TrackChangesStorageLike =
        (core.editor as unknown as { storage: { trackChanges: TrackChangesStorageLike } }).storage.trackChanges;
    return storage.enabled;
}

/**
 * Returns the ids of a list command payload. A missing or empty list resolves nothing.
 *
 * @param {Object} args - Command payload.
 * @returns {string[]} Ids.
 */
function idsOf(args: Object): string[] {
    const ids: unknown = args ? (args as TrackedChangesCommand).ids : null;
    return Array.isArray(ids) ? (ids as unknown[]).filter((id: unknown): boolean => typeof id === 'string' && id.length > 0) as string[] : [];
}

/** Command name to headless call. */
const TRACK_CHANGES_HANDLERS: Record<string, CommandHandler> = {
    trackChanges: (core: IEditorCoreOptions): void => {
        if (isEnabled(core)) {
            commandsOf(core).disableTrackChanges();
        } else {
            commandsOf(core).enableTrackChanges();
        }
    },
    enableTrackChanges: (core: IEditorCoreOptions): void => {
        if (!isEnabled(core)) {
            commandsOf(core).enableTrackChanges();
        }
    },
    disableTrackChanges: (core: IEditorCoreOptions): void => {
        if (isEnabled(core)) {
            commandsOf(core).disableTrackChanges();
        }
    },
    acceptTrackedChanges: (core: IEditorCoreOptions, args: Object): void => {
        const ids: string[] = idsOf(args);
        if (ids.length) {
            commandsOf(core).acceptTrackedChanges({ ids: ids });
        }
    },
    rejectTrackedChanges: (core: IEditorCoreOptions, args: Object): void => {
        const ids: string[] = idsOf(args);
        if (ids.length) {
            commandsOf(core).rejectTrackedChanges({ ids: ids });
        }
    },
    acceptAllTrackedChanges: (core: IEditorCoreOptions): void => {
        commandsOf(core).acceptAllTrackChanges();
    },
    rejectAllTrackedChanges: (core: IEditorCoreOptions): void => {
        commandsOf(core).rejectAllTrackChanges();
    }
};

/**
 * Track Changes command plugin. Created by `trackChangesExtension` once `EditorCore` exists.
 *
 * @hidden
 */
export class TrackChangesCommandPlugin extends CommandPlugin {
    constructor(parent: IEditorCoreOptions) {
        super(parent, events.trackChangesExecution, TRACK_CHANGES_HANDLERS, true);
    }
}
