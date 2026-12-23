import { EventBus } from '../events/event-bus';
import {    FileUploadHandler,    FileUploadProgress,    FileUploadResult} from '../model/file-upload-handler';
import type {    BeforeFileUploadEventArgs,    FileReceivedEventArgs} from '../events/public-events/file-upload-events';
import type { UploadStateRegistry } from './upload-state-registry';
import { EditorEvent } from '../events';

/**
* Pending file upload tracking.
*/

export interface PendingFileUploadModel {
    /** Unique upload ID (UUID). */
    uploadId: string;
    /** The file object. */
    file: File;
    /** Current state: pending → uploading → (completed | failed | cancelled). */
    status: 'pending' | 'uploading' | 'completed' | 'failed' | 'cancelled';
    /** Latest progress (if available). */
    progress?: FileUploadProgress;
    /** Result (if completed). */
    result?: FileUploadResult;
    /** Error details (if failed). */
    error?: Error;
}

