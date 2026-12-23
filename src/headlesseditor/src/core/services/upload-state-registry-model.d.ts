
/**
* Generic runtime upload state for a single upload.
* Independent of any node type, extension, or document model.
*
* @public
*/

export interface UploadStateModel {
    /** Lifecycle status of the upload. */
    status: UploadStatus;
    /** Bytes transferred so far (when known). */
    loaded?: number;
    /** Total bytes (when known). */
    total?: number;
    /** Computed percentage 0–100 (when known). */
    percentage?: number;
    /** Error details (when failed). */
    error?: Error;
    /** Upload result with final URL (when completed). */
    result?: { url: string; width?: number; height?: number; [key: string]: unknown };
}

