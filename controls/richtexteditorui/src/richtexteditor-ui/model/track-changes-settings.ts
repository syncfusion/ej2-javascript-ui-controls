import { ChildProperty, Property, Event, EmitType } from '@syncfusion/ej2-base';
import { TrackChangeRecordedEventArgs, TrackChangeResolvedEventArgs, TrackChangeResolvingEventArgs } from '../../extensions/track-changes/interface';
import { TrackChangesResolveHandler, TrackChangesUser } from '../../extensions/track-changes/interface';

/**
 * Configures Track Changes. Used when `trackChangesExtension` is loaded.
 *
 * Use them to set who the changes are attributed to, choose which changes are tracked,
 * and decide whether a change can be accepted or discarded.
 */
export class TrackChangesSettings extends ChildProperty<TrackChangesSettings> {
    /**
     * Local user. `id` is stored as the author of every change.
     * When not set, `collaborationSettings.cursor.user` is used.
     *
     * @type {TrackChangesUser}
     * @default null
     */
    @Property(null)
    public user: TrackChangesUser;

    /**
     * Permission hook. Return `false` to refuse accepting or discarding a change.
     * A read-only or disabled editor does not resolve changes, and no resolve events are raised.
     * The hook can run many times for each change, so keep it fast.
     *
     * @type {TrackChangesResolveHandler}
     * @default null
     */
    @Property(null)
    public canResolve: TrackChangesResolveHandler;

    /**
     * Block types that can change type as one tracked change. The source and the target type must both be listed.
     *
     * @default ['paragraph', 'heading', 'blockquote', 'codeBlock']
     */
    @Property(['paragraph', 'heading', 'blockquote', 'codeBlock'])
    public nodeTypeChanges: string[];

    /**
     * Block attributes whose changes are tracked. `null` uses the Headless Editor default list.
     *
     * @default null
     */
    @Property(null)
    public trackedAttributes: string[];

    /**
     * Marks that are never tracked as format changes.
     *
     * @default ['commentThread']
     */
    @Property(['commentThread'])
    public ignoredMarks: string[];

    /**
     * Raised after an edit of the local user is recorded as pending changes.
     * Not raised for peer edits, loading, undo or redo.
     *
     * @event changeRecorded
     */
    @Event()
    public changeRecorded: EmitType<TrackChangeRecordedEventArgs>;

    /**
     * Raised before changes are accepted or discarded. Set `cancel` to stop the action.
     *
     * @event changeResolving
     */
    @Event()
    public changeResolving: EmitType<TrackChangeResolvingEventArgs>;

    /**
     * Raised after changes are accepted or discarded, including decisions received from peers.
     *
     * @event changeResolved
     */
    @Event()
    public changeResolved: EmitType<TrackChangeResolvedEventArgs>;
}
