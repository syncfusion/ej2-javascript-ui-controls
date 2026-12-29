/**
 * Capture and restore strategy.
 *
 * The version-history module ships the local provider. Collaboration may
 * replace it at runtime. This file does not import collaboration or Yjs.
 */

import type { DocumentRoot } from '../../../core/model/editor-node';
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import type { IDisposable } from '../../../core/events';
import type { VersionMetadataIndex } from './metadata-index';
import type { VersionHistoryUser } from '../models/types';

/**
 * Reads and replaces the editor document.
 *
 * @hidden
 */
export interface DocumentProvider {
    /**
     * Resolves when the editor document is safe to capture.
     *
     * For collaboration this is after the initial shared content is applied,
     * not merely after plugins are registered.
     *
     * @returns {Promise<void>}
     */
    whenDocumentReady(): Promise<void>;

    /**
     * Replaces the live document with `document`.
     *
     * @param {HeadlessEditor} editor - Live editor.
     * @param {DocumentRoot} document - Document to apply.
     * @returns {boolean} True when the replace was dispatched.
     */
    restore(editor: HeadlessEditor, document: DocumentRoot): boolean;

    /**
     * Automatic snapshot coordination between clients that share one history.
     * Absent for a standalone editor, which is always its own writer.
     */
    coordination?: AutoSnapshotCoordination;

    /**
     * Shared version list of a collaborative document. Owned by the provider: disposed
     * by its `dispose`. Absent for a standalone editor.
     */
    metadataIndex?: VersionMetadataIndex;

    /**
     * Releases listeners and eligibility. Called when the provider is replaced
     * and when the editor is destroyed.
     *
     * @returns {void}
     */
    dispose?(): void;
}

/**
 * Lets a provider decide which client writes automatic snapshots.
 *
 * Best effort: it reduces duplicate automatic snapshots, it is not a lock.
 *
 * @hidden
 */
export interface AutoSnapshotCoordination {
    /** Why no writer can be elected here, for example a missing Awareness. Reported once. */
    readonly unavailableReason?: string;

    /**
     * Publishes or withdraws this client's eligibility to be the writer.
     *
     * @param {boolean} eligible - True when this client can reach storage and is synced.
     * @returns {void}
     */
    setEligible(eligible: boolean): void;

    /**
     * @returns {boolean} True when this client is currently the elected writer.
     */
    isWriter(): boolean;

    /**
     * Subscribes to changes of the elected writer.
     *
     * @param {Function} listener - Called after the writer may have changed.
     * @returns {IDisposable} Removes the listener.
     */
    onWriterChange(listener: () => void): IDisposable;

    /**
     * Opaque key for the observed shared state, used as a storage idempotency key.
     * It identifies an observed update state. It is not a content hash.
     *
     * @returns {string | undefined} Key, or `undefined` when none is available.
     */
    getDedupeKey?(): string | undefined;

    /**
     * The user who made the latest change to the shared document, so an automatic snapshot
     * can be credited to them rather than to the writer that saved it.
     *
     * @returns {VersionHistoryUser | null | undefined} The collaborator; `null` when the latest
     * change was made here, so the local user is the creator; `undefined` when unknown.
     */
    lastEditor?(): VersionHistoryUser | null | undefined;
}

/**
 * Local restore through `editor.setDocument`.
 *
 * `setDocument` validates against the live schema, dispatches one transaction,
 * and keeps that transaction undoable.
 *
 * @hidden
 */
/** @hidden */
export class LocalDocumentProvider implements DocumentProvider {
    private ready: Promise<void> = Promise.resolve();

    /**
     * @param {Function} [isReady] - Optional gate. When omitted, ready immediately.
     */
    public constructor(isReady?: () => boolean) {
        if (isReady) {
            this.ready = waitUntil(isReady);
        }
    }

    /**
     * @returns {Promise<void>} Resolves when the document can be captured.
     */
    public whenDocumentReady(): Promise<void> {
        return this.ready;
    }

    /**
     * @param {HeadlessEditor} editor - Live editor.
     * @param {DocumentRoot} document - Document to apply.
     * @returns {boolean} True when `setDocument` dispatched.
     */
    public restore(editor: HeadlessEditor, document: DocumentRoot): boolean {
        return editor.setDocument(document);
    }
}

/**
 * Slot collaboration writes into. Version history reads it.
 *
 * @hidden
 */
export interface VersionHistoryProviderSlot {
    /**
     * Replaces the active document provider and resets readiness.
     *
     * @param {DocumentProvider} provider - Provider to use from now on.
     * @returns {void}
     */
    setDocumentProvider(provider: DocumentProvider): void;
}

/**
 * Polls until the document provider reports ready.
 *
 * @param {Function} isReady - Readiness predicate.
 * @returns {Promise<void>} Resolves on the first true check.
 * @private
 */
function waitUntil(isReady: () => boolean): Promise<void> {
    return new Promise<void>((resolve: () => void): void => {
        const tick: () => void = (): void => {
            if (isReady()) {
                resolve();
                return;
            }
            setTimeout(tick, 20);
        };
        tick();
    });
}
