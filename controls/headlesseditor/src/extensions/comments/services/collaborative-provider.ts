/**
 * Internal types of the collaborative provider seam.
 *
 * The Collaboration extension creates a provider that keeps comment threads in the shared document
 * and installs it with `editor.storage.comments.setCollaborativeProvider`. Comments never imports
 * Collaboration or Yjs: it only knows this shape.
 *
 * @hidden
 */
import type { CommentProvider } from './comment-provider';

/**
 * A provider installed by the Collaboration extension.
 *
 * @hidden
 */
export interface RegisteredCommentsProvider extends CommentProvider {
    /** Marks the provider as collaborative. Comments changes a few rules while one is installed. */
    readonly mode: 'collaborative';
    /**
     * False while the provider cannot write: unbound, still syncing, incompatible or unusable.
     *
     * @returns {boolean} `true` when a write is allowed now.
     */
    canWrite(): boolean;
    /**
     * True only while a Version History restore runs, so the orphan policy must not act.
     *
     * @returns {boolean} `true` while the orphan policy must wait.
     */
    suspendsOrphanPolicy(): boolean;
}

/**
 * Tells whether a provider is a collaborative one.
 *
 * @param {CommentProvider} provider The provider to test, if any.
 * @returns {boolean} `true` when the provider declares `mode: 'collaborative'`.
 * @hidden
 */
export function isCollaborativeProvider(provider: CommentProvider | undefined): provider is RegisteredCommentsProvider {
    return !!provider && (provider as Partial<RegisteredCommentsProvider>).mode === 'collaborative';
}
