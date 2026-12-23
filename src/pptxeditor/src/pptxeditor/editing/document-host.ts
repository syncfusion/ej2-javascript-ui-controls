/**
 * Main-thread document host for editing (plan D5).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * The host owns the mutable library `Presentation`. Everything else in the
 * editor talks to it asynchronously: reads go through the render session (which
 * reads the live model on every request, so the viewer and thumbnails show the
 * edited document), writes go through {@link DocumentHost.mutate}, one at a time.
 * Phase 2 can move this behind a worker without changing callers.
 *
 * Commands, history and selection must not keep the `Presentation` or any
 * `Slide`/`Shape` handle given to a `mutate` recipe; they address things by id
 * (slide part name, shape id, paragraph index and offset).
 */

import { FormatType, Presentation } from '@syncfusion/ej2-pptx';
import { needsMediaPrune } from './commands/shape-commands';
import {
    createMainThreadSession,
    openMainThreadPresentation,
    OpenPresentationSessionOptions,
    PresentationSession
} from '../load/presentation-session';
import { DisposableStore, IDisposable } from './lifecycle/disposable-store';

/**
 * Describes a committed change to the document.
 *
 * @private
 */
export interface DocumentChange {
    /** Monotonic revision after the change. */
    readonly revision: number;
    /** Part names of the slides the change touched (the slide id is its part name). */
    readonly slideIds: ReadonlyArray<string>;
    /** True when the change touched a notes slide (the viewer then gets the notes part too). */
    readonly notes: boolean;
    /** True when the change added, removed or moved slides (the slide list, not only slide content, changed). */
    readonly structural: boolean;
}

/**
 * Listener for committed document changes.
 *
 * @private
 */
export type DocumentChangeListener = (change: DocumentChange) => void;

/**
 * Async access to the editable document.
 *
 * @private
 */
export interface DocumentHost extends IDisposable {
    /** Render session that reads the live, edited model. */
    readonly session: PresentationSession;
    /** Increases by one for every successful `mutate`. */
    readonly revision: number;
    /** True after `dispose()`. */
    readonly isDisposed: boolean;

    /**
     * Runs a recipe against the live presentation. Recipes run one at a time, in call order.
     * A recipe that throws leaves the revision unchanged and rejects the returned promise;
     * rolling back partial changes is the command runner's job (it snapshots parts first).
     *
     * @param {Function} recipe - Work to do on the presentation
     * @param {Array.<string>} slideIds - Slide ids (part names) the recipe touches
     * @param {boolean} structural - True when the recipe changes the slide list
     * @param {boolean} notes - True when the recipe changes notes
     * @returns {Promise} The recipe result
     */
    mutate<T>(
        recipe: (presentation: Presentation) => T | Promise<T>, slideIds?: ReadonlyArray<string>, structural?: boolean, notes?: boolean
    ): Promise<T>;

    /**
     * Runs a read-only recipe, queued behind pending mutations so it sees their effects.
     *
     * @param {Function} recipe - Work to do on the presentation; must not change it
     * @returns {Promise} The recipe result
     */
    query<T>(recipe: (presentation: Presentation) => T | Promise<T>): Promise<T>;

    /**
     * Serializes the current document through the library `save()`.
     *
     * @param {FormatType} format - Optional target package format; the loaded format is kept when omitted
     * @returns {Promise.<Uint8Array>} Package bytes
     */
    exportBytes(format?: FormatType): Promise<Uint8Array>;

    /**
     * Subscribes to committed changes.
     *
     * @param {DocumentChangeListener} listener - Called after each successful mutation
     * @returns {IDisposable} Handle that unsubscribes
     */
    onChange(listener: DocumentChangeListener): IDisposable;
}

/**
 * Opens a document for editing on the main thread.
 *
 * @param {ArrayBuffer} bytes - Package bytes
 * @param {OpenPresentationSessionOptions} options - Security limits
 * @returns {Promise.<DocumentHost>} The host
 * @private
 */
export async function openDocumentHost(
    bytes: ArrayBuffer,
    options: OpenPresentationSessionOptions = {}
): Promise<DocumentHost> {
    const presentation: Presentation = await openMainThreadPresentation(bytes, options);
    return new MainThreadDocumentHost(presentation);
}

/**
 * Creates a host around an already open presentation (tests, new documents).
 *
 * @param {Presentation} presentation - Open presentation
 * @returns {DocumentHost} The host
 * @private
 */
export function createDocumentHost(presentation: Presentation): DocumentHost {
    return new MainThreadDocumentHost(presentation);
}

class MainThreadDocumentHost implements DocumentHost {
    public readonly session: PresentationSession;
    private presentation: Presentation | undefined;
    private currentRevision: number = 0;
    private queue: Promise<unknown> = Promise.resolve();
    private readonly listeners: DocumentChangeListener[] = [];
    private readonly scope: DisposableStore = new DisposableStore('document');

    public constructor(presentation: Presentation) {
        Object.defineProperty(this, '__v_skip', { value: true });
        this.presentation = presentation;
        this.session = createMainThreadSession(presentation);
        this.scope.addCallback((): void => {
            this.session.close();
            this.listeners.length = 0;
            this.presentation = undefined;
        });
    }

    public get revision(): number {
        return this.currentRevision;
    }

    public get isDisposed(): boolean {
        return this.scope.isDisposed;
    }

    public mutate<T>(
        recipe: (presentation: Presentation) => T | Promise<T>,
        slideIds: ReadonlyArray<string> = [],
        structural: boolean = false,
        notes: boolean = false
    ): Promise<T> {
        return this.enqueue(async (presentation: Presentation): Promise<T> => {
            const result: T = await recipe(presentation);
            this.currentRevision += 1;
            const change: DocumentChange = { revision: this.currentRevision, slideIds: slideIds.slice(), structural, notes };
            this.listeners.slice().forEach((listener: DocumentChangeListener): void => listener(change));
            return result;
        });
    }

    public query<T>(recipe: (presentation: Presentation) => T | Promise<T>): Promise<T> {
        return this.enqueue(async (presentation: Presentation): Promise<T> => recipe(presentation));
    }

    public exportBytes(format?: FormatType): Promise<Uint8Array> {
        return this.enqueue(async (presentation: Presentation): Promise<Uint8Array> => {
            const bytes: Uint8Array | void = format === undefined ? await presentation.save() : await presentation.save(format);
            if (!bytes) {
                throw new Error('Presentation.save() returned no bytes.');
            }
            if (needsMediaPrune(presentation)) {
                // Deleted pictures kept their media for undo; clean a copy so the live document (and its history) is untouched.
                const copy: Presentation = await Presentation.open(bytes);
                if (copy.pruneUnusedMedia() > 0) {
                    const cleaned: Uint8Array | void = format === undefined ? await copy.save() : await copy.save(format);
                    if (cleaned) {
                        return cleaned;
                    }
                }
            }
            return bytes;
        });
    }

    public onChange(listener: DocumentChangeListener): IDisposable {
        this.listeners.push(listener);
        return {
            dispose: (): void => {
                const index: number = this.listeners.indexOf(listener);
                if (index >= 0) {
                    this.listeners.splice(index, 1);
                }
            }
        };
    }

    public dispose(): void {
        this.scope.dispose();
    }

    private enqueue<T>(work: (presentation: Presentation) => Promise<T>): Promise<T> {
        const run: Promise<T> = this.queue.then((): Promise<T> => {
            const presentation: Presentation | undefined = this.presentation;
            if (!presentation) {
                return Promise.reject(new Error('The document host is disposed.'));
            }
            return work(presentation);
        });
        // A failed job must not block later ones.
        this.queue = run.then((): void => undefined, (): void => undefined);
        return run;
    }
}
