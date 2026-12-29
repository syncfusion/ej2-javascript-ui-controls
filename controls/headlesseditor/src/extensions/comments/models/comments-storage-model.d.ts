import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import type { CommentsOptions, CommentUser } from './comments-options';
import { CommentStore, type StoredThread } from '../services/comment-store';
import { CommentSync } from '../services/comment-sync';
import { createIdGenerator } from '../services/id-generator';
import type { CommentProvider } from '../services/comment-provider';
import { isCollaborativeProvider } from '../services/collaborative-provider';
import type { RegisteredCommentsProvider } from '../services/collaborative-provider';
import { filterDocumentAnchors } from '../services/restore-filter';
import type { DocumentRoot } from '../../../core/model/editor-node';
import type { IDisposable } from '../../../core/events';

/**
* Public shape of `editor.storage.comments`.
*
* Only the query methods below are supported. The store, the synchronizer and
* the other implementation objects are not reachable from here.
*
* @public
*/

export interface CommentsStorageModel {
    /**
    * Returns every visible thread (resolved and open), newest first, with its
    * messages, status and anchor.
    *
    * @returns {readonly StoredThread[]} Visible threads ordered newest first.
    */
    getThreads(): readonly StoredThread[];
    /**
    * Returns the id of the selected thread, or `null` when no thread is selected.
    *
    * @returns {string | null} Id of the active thread, or `null` when no thread is active.
    */
    getActiveThreadId(): string | null;
    /**
    * Returns the user the extension was configured with, so a UI can tell
    * which messages belong to the current user.
    *
    * @returns {CommentUser | undefined} The configured user, or `undefined` when none was configured.
    */
    getCurrentUser(): CommentUser | undefined;
    /**
    * Installs the provider that the Collaboration extension keeps in the shared document. Works
    * before and after the extension is ready.
    *
    * @param {RegisteredCommentsProvider} provider The collaborative provider.
    * @returns {boolean} `false`, and nothing is installed, when `options.provider` is set or a provider is already installed.
    * @hidden
    */
    setCollaborativeProvider(provider: RegisteredCommentsProvider): boolean;
    /**
    * Returns a copy of a document without the comment anchors (marks and block attribute entries)
    * of threads outside `validThreadIds`. Pure: the input is never changed.
    *
    * @param {DocumentRoot} document The document to filter, for example a Version History snapshot.
    * @param {ReadonlySet<string>} validThreadIds Ids of the threads whose anchors stay.
    * @returns {DocumentRoot} The filtered document.
    * @hidden
    */
    filterDocumentAnchors(document: DocumentRoot, validThreadIds: ReadonlySet<string>): DocumentRoot;
}

