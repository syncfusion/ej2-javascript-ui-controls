/**
 * Per-editor runtime of Track Changes: options, the bound editor and the
 * queue of events that wait for the editor state to be committed.
 *
 * @hidden
 */

import { PMNode, PMSchema } from '../../../pm/pm-guard';
import { HeadlessEditor } from '../../../headless-editor/headless-editor';
import { TrackChangesStorage } from '../types';
import { TrackedChange, scanChanges } from '../scan/scan';

/**
 * Storage plus the data the plugin and the commands need.
 *
 * @hidden
 */
export interface TrackRuntime extends TrackChangesStorage {
    editor?: HeadlessEditor;
    subscriptions?: { dispose(): void }[];
    author?: string;
    clientId: string;
    nodeTypeChanges: string[];
    trackedAttributes: string[];
    ignoredMarks: string[];
    counter: number;
    /** Time the tracking state was last turned on. An insertion captured earlier is not reused. */
    enabledAt: number;
    /** Delay before a resolution marker is applied when collaboration is active. */
    settleMs: number;
    settleTimer?: number;
    queue: { type: string; payload: unknown }[];
    cache?: { doc: PMNode; changes: TrackedChange[] };
    /** Publishes the queued events. Set when the editor is ready. */
    flush(): void;
}

const runtimes: WeakMap<PMSchema, TrackRuntime> = new WeakMap();

/**
 * Binds a runtime to the schema of its editor.
 *
 * @param {PMSchema} schema - The editor schema.
 * @param {TrackRuntime} runtime - The runtime.
 * @returns {void}
 * @hidden
 */
export function bindRuntime(schema: PMSchema, runtime: TrackRuntime): void {
    runtimes.set(schema, runtime);
}

/**
 * Removes the runtime bound to a schema.
 *
 * @param {PMSchema} schema - The editor schema.
 * @returns {void}
 * @hidden
 */
export function unbindRuntime(schema: PMSchema): void {
    runtimes.delete(schema);
}

/**
 * Returns the runtime bound to a schema.
 *
 * @param {PMSchema} schema - The editor schema.
 * @returns {TrackRuntime | undefined} The runtime, when Track Changes is active.
 * @hidden
 */
export function runtimeFor(schema: PMSchema): TrackRuntime | undefined {
    return runtimes.get(schema);
}

/**
 * Creates a change id that is unique across clients.
 *
 * @param {TrackRuntime} runtime - The runtime.
 * @returns {string} The id.
 * @hidden
 */
export function newChangeId(runtime: TrackRuntime): string {
    runtime.counter += 1;
    return 'tc-' + runtime.clientId + '-' + runtime.counter.toString(36) + '-' + Date.now().toString(36);
}

/**
 * Returns the pending changes of a document, scanning it once per document.
 *
 * @param {TrackRuntime} runtime - The runtime.
 * @param {PMNode} doc - The document.
 * @returns {TrackedChange[]} The changes.
 * @hidden
 */
export function changesOf(runtime: TrackRuntime, doc: PMNode): TrackedChange[] {
    if (!runtime.cache || runtime.cache.doc !== doc) {
        runtime.cache = { doc, changes: scanChanges(doc) };
    }
    return runtime.cache.changes;
}
