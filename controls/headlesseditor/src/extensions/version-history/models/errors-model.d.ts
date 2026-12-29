
/**
* Thrown by `restoreSnapshot` when the document changed while the backup was being saved.
*
* The document is left untouched and the backup stays stored. Call `restoreSnapshot` again to retry.
* A local comparison cannot see an update this client has not received yet.
*
* @public
*/

export interface RestoreConflictErrorModel {
    /**
    * Thrown by `restoreSnapshot` when the document changed while the backup was being saved.
    *
    * The document is left untouched and the backup stays stored. Call `restoreSnapshot` again to retry.
    * A local comparison cannot see an update this client has not received yet.
    *
    * @public
    */
    name: string = 'RestoreConflictError';
}

/**
* Thrown by `getSnapshot`, `restoreSnapshot` and `exportSnapshot` for a listed version whose
* body cannot be read. Only raised when the history is shared through collaboration.
*
* @public
*/

export interface VersionUnavailableErrorModel {
    /**
    * Thrown by `getSnapshot`, `restoreSnapshot` and `exportSnapshot` for a listed version whose
    * body cannot be read. Only raised when the history is shared through collaboration.
    *
    * @public
    */
    name: string = 'VersionUnavailableError';
    /** Snapshot id. */
    id: string;
    /** Why the version cannot be opened. */
    reason: VersionUnavailableReason;
}

/**
* Rejected by `whenReady()` and every API call when version history cannot run with the given
* configuration, for example a collaborative editor with a browser-local storage. It is not
* retried; fix the configuration and create the editor again.
*
* @public
*/

export interface VersionHistoryConfigurationErrorModel {
    /**
    * Rejected by `whenReady()` and every API call when version history cannot run with the given
    * configuration, for example a collaborative editor with a browser-local storage. It is not
    * retried; fix the configuration and create the editor again.
    *
    * @public
    */
    name: string = 'VersionHistoryConfigurationError';
}

