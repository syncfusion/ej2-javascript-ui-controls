/**
 * Version history errors.
 */

/**
 * Thrown by `restoreSnapshot` when the document changed while the backup was being saved.
 *
 * The document is left untouched and the backup stays stored. Call `restoreSnapshot` again to retry.
 * A local comparison cannot see an update this client has not received yet.
 *
 * @public
 */
export class RestoreConflictError extends Error {
    public readonly name: string = 'RestoreConflictError';

    /**
     * @param {string} [message] - Error message.
     *
     * @hidden
     */
    public constructor(message?: string) {
        super(message || 'The document changed while the backup was being saved. The restore was not applied.');
        // Restore prototype chain (required when targeting ES5 with tsc)
        Object.setPrototypeOf(this, RestoreConflictError.prototype);
    }
}

/**
 * Why a listed version cannot be opened.
 *
 * - `pending` - the version is listed, but its body is not yet readable by every collaborator.
 * - `missing` - the version is listed, but the storage has no body for it.
 *
 * @public
 */
export type VersionUnavailableReason = 'pending' | 'missing';

/**
 * Thrown by `getSnapshot`, `restoreSnapshot` and `exportSnapshot` for a listed version whose
 * body cannot be read. Only raised when the history is shared through collaboration.
 *
 * @public
 */
export class VersionUnavailableError extends Error {
    public readonly name: string = 'VersionUnavailableError';
    /** Snapshot id. */
    public readonly id: string;
    /** Why the version cannot be opened. */
    public readonly reason: VersionUnavailableReason;

    /**
     * @param {string} id - Snapshot id.
     * @param {VersionUnavailableReason} reason - Why the version cannot be opened.
     *
     * @hidden
     */
    public constructor(id: string, reason: VersionUnavailableReason) {
        super(reason === 'pending'
            ? `Snapshot "${id}" is not available to collaborators yet.`
            : `Snapshot "${id}" is listed, but its content is missing from storage.`);
        this.id = id;
        this.reason = reason;
        Object.setPrototypeOf(this, VersionUnavailableError.prototype);
    }
}

/**
 * Rejected by `whenReady()` and every API call when version history cannot run with the given
 * configuration, for example a collaborative editor with a browser-local storage. It is not
 * retried; fix the configuration and create the editor again.
 *
 * @public
 */
export class VersionHistoryConfigurationError extends Error {
    public readonly name: string = 'VersionHistoryConfigurationError';

    /**
     * @param {string} message - What is wrong with the configuration.
     *
     * @hidden
     */
    public constructor(message: string) {
        super(message);
        Object.setPrototypeOf(this, VersionHistoryConfigurationError.prototype);
    }
}
