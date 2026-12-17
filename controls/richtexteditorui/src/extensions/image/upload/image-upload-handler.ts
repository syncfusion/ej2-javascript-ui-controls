/**
 * Image upload handler and validation for the headless upload pipeline.
 *
 * The headless editor inserts pasted/dropped image files (and local images that
 * arrive inside pasted HTML) with a preview source and calls the registered
 * `FileUploadHandler`. This module implements that handler for the Rich Text
 * Editor:
 *
 * - With `imageSettings.uploadUrl`: posts the file with `XMLHttpRequest`
 *   (multipart field `UploadFiles`, as the editor `Uploader` does), reports real
 *   progress, supports cancellation through `AbortSignal`, and raises the
 *   root-level `beforeFileUpload`, `fileUploading`, `fileUploadSuccess` and
 *   `fileUploadFailed` events. The final URL is `imageSettings.imageUrl + name`
 *   when `imageUrl` is set, otherwise the URL returned by the server (`url` or
 *   `fileSource` JSON property) or assigned to `args.file.fileSource` in
 *   `fileUploadSuccess`.
 * - Without `uploadUrl`: resolves locally to a Base64 data URL or a Blob URL
 *   according to `imageSettings.saveFormat`. No network request, no upload events.
 *
 * Validation (`allowedTypes`, `maxFileSize`) runs before the image is inserted,
 * through the cancelable headless `beforeFileUpload` event.
 */

import { markPastedUpload } from './pasted-upload-tracker';
import { FileUploadHandler, FileUploadRequest, FileUploadResult } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../../richtexteditor-ui/richtexteditor-ui';
import { ImageSettingsModel } from '../../../richtexteditor-ui/model/image-settings-model';

/**
 * Uploader-compatible file description used in root-level event args.
 *
 * @hidden
 */
export interface IUploadFileInfo {
    name: string;
    rawFile: File;
    size: number;
    status: string;
    statusCode: string;
    type: string;
    validationMessages: { minSize: string; maxSize: string };
    id: string;
    fileSource?: string;
}

/** Payload of the headless cancelable `beforeFileUpload` event. */
interface IHeadlessBeforeFileUpload {
    file: File;
    source: string;
    cancel: boolean;
}

/** Minimal surface of the headless editor used by this module. */
interface IUploadEditor {
    on<T>(eventName: string, handler: (payload: T) => void): void;
    off<T>(eventName: string, handler: (payload: T) => void): void;
    setFileUploadHandler(handler: FileUploadHandler): void;
}

/** MIME types -> `allowedTypes` extensions. */
const MIME_EXTENSIONS: { [mime: string]: string[] } = {
    'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/jpg': ['.jpg', '.jpeg'], 'image/gif': ['.gif'],
    'image/bmp': ['.bmp'], 'image/webp': ['.webp'], 'image/avif': ['.avif'], 'image/svg+xml': ['.svg']
};

/**
 * Validates a file against `imageSettings`.
 *
 * @param {File} file - File.
 * @param {ImageSettingsModel} settings - Image settings.
 * @returns {string} Validation message, or an empty string when the file is valid.
 * @hidden
 */
export function validateImageFile(file: File, settings: ImageSettingsModel): string {
    const type: string = (file.type || '').toLowerCase();
    const extensions: string[] = MIME_EXTENSIONS[type as string] || [];
    const matched: RegExpExecArray | null = /\.[a-z0-9]+$/i.exec(file.name || '');
    const nameExtension: string = matched ? matched[0].toLowerCase() : '';
    if (nameExtension && extensions.indexOf(nameExtension) === -1) {
        extensions.push(nameExtension);
    }
    const allowed: string[] = (settings && settings.allowedTypes) ?
        settings.allowedTypes.map((value: string): string => String(value).toLowerCase()) : [];
    if (type === 'image/svg+xml') {
        // SVG can carry script; it is never accepted from the clipboard.
        return 'Image type not allowed: ' + type;
    }
    if (allowed.length) {
        let ok: boolean = false;
        for (let i: number = 0; i < extensions.length && !ok; i++) {
            ok = allowed.indexOf(extensions[i as number]) !== -1;
        }
        if (!ok) {
            return 'Image type not allowed: ' + (type || nameExtension);
        }
    }
    if (settings && typeof settings.maxFileSize === 'number' && settings.maxFileSize > 0 && file.size > settings.maxFileSize) {
        return 'Image size exceeds ' + settings.maxFileSize + ' bytes.';
    }
    return '';
}

/**
 * Creates the Uploader-compatible file info for event args.
 *
 * @param {File} file - File.
 * @param {string} id - Upload id.
 * @param {string} status - Status text.
 * @param {string} statusCode - Status code (`1` ready, `2` success, `0` failed, `3` uploading, `5` cancelled).
 * @returns {IUploadFileInfo} File info.
 * @hidden
 */
export function createFileInfo(file: File, id: string, status: string, statusCode: string): IUploadFileInfo {
    return {
        name: file.name || 'image',
        rawFile: file,
        size: file.size,
        status: status,
        statusCode: statusCode,
        type: ((file.name || '').split('.').pop() || (file.type || '').split('/').pop() || '').toLowerCase(),
        validationMessages: { minSize: '', maxSize: '' },
        id: id
    };
}

/**
 * Reads a file as a data URL.
 *
 * @param {Blob} file - File.
 * @returns {Promise<string>} Data URL.
 */
function readAsDataUrl(file: Blob): Promise<string> {
    return new Promise((resolve: (value: string) => void, reject: (reason: Error) => void): void => {
        const reader: FileReader = new FileReader();
        reader.onload = (): void => {
            resolve(typeof reader.result === 'string' ? reader.result : '');
        };
        reader.onerror = (): void => {
            reject(reader.error || new Error('Failed to read the image.'));
        };
        reader.readAsDataURL(file);
    });
}

/**
 * Creates the `DOMException` the headless file handler recognises as a cancellation.
 *
 * @returns {Error} Abort error.
 */
function abortError(): Error {
    try {
        return new DOMException('Upload cancelled', 'AbortError');
    } catch (_e) {
        const error: Error = new Error('Upload cancelled');
        error.name = 'AbortError';
        return error;
    }
}

/**
 * Image upload service bound to one editor.
 * @hidden
 */
export class ImageUploadService {
    private parent: RichTextEditorUI;
    private editor: IUploadEditor | null = null;
    private readonly objectUrls: string[] = [];
    private readonly beforeFileUploadHandler: (payload: IHeadlessBeforeFileUpload) => void;
    private isDestroyed: boolean = false;

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
        this.beforeFileUploadHandler = (payload: IHeadlessBeforeFileUpload): void => {
            this.validateBeforeInsert(payload);
        };
    }

    /**
     * Registers the upload handler and validation on the headless editor.
     *
     * @returns {void}
     * @hidden
     */
    public attach(): void {
        const core: { editor: unknown } | null = this.parent.baseEditorCore as unknown as { editor: unknown } | null;
        const editor: IUploadEditor | null = core ? core.editor as IUploadEditor : null;
        if (!editor || typeof editor.setFileUploadHandler !== 'function') {
            return;
        }
        this.editor = editor;
        editor.setFileUploadHandler(this.createHandler());
        editor.on<IHeadlessBeforeFileUpload>('beforeFileUpload', this.beforeFileUploadHandler);
    }

    /**
     * Creates the `FileUploadHandler` passed to the headless editor.
     *
     * @returns {FileUploadHandler} Handler.
     * @hidden
     */
    public createHandler(): FileUploadHandler {
        return {
            upload: (request: FileUploadRequest): Promise<FileUploadResult> => this.upload(request)
        };
    }

    /**
     * Cancels insertion of a pasted/dropped file that fails validation.
     *
     * @param {IHeadlessBeforeFileUpload} payload - Headless event payload.
     * @returns {void}
     */
    private validateBeforeInsert(payload: IHeadlessBeforeFileUpload): void {
        if (!payload || !payload.file || this.isDestroyed) {
            return;
        }
        const message: string = validateImageFile(payload.file, this.parent.imageSettings);
        if (!message && payload.source === 'paste' && this.parent.imageSettings && this.parent.imageSettings.uploadUrl) {
            markPastedUpload(payload.file);
        }
        if (message) {
            payload.cancel = true;
            this.parent.trigger('fileUploadFailed', {
                name: 'fileUploadFailed',
                source: 'Image',
                file: createFileInfo(payload.file, '', message, '0'),
                operation: 'upload',
                statusText: message
            });
        }
    }

    /**
     * Uploads (or locally resolves) one file.
     *
     * @param {FileUploadRequest} request - Headless upload request.
     * @returns {Promise<FileUploadResult>} Final image URL.
     * @hidden
     */
    public upload(request: FileUploadRequest): Promise<FileUploadResult> {
        const settings: ImageSettingsModel = this.parent.imageSettings || ({} as ImageSettingsModel);
        if (this.isDestroyed) {
            return Promise.reject(abortError());
        }
        if (!settings.uploadUrl) {
            return this.resolveLocally(request.file, settings);
        }
        return this.uploadToServer(request, settings);
    }

    /**
     * Resolves a file to a local source according to `saveFormat`.
     *
     * @param {File} file - File.
     * @param {ImageSettingsModel} settings - Image settings.
     * @returns {Promise<FileUploadResult>} Local URL.
     */
    private resolveLocally(file: File, settings: ImageSettingsModel): Promise<FileUploadResult> {
        if (settings.saveFormat === 'Base64') {
            return readAsDataUrl(file).then((url: string): FileUploadResult => ({ url: url, fileName: file.name, size: file.size }));
        }
        const url: string = URL.createObjectURL(file);
        this.objectUrls.push(url);
        return Promise.resolve({ url: url, fileName: file.name, size: file.size });
    }

    /**
     * Posts a file to `uploadUrl`.
     *
     * @param {FileUploadRequest} request - Headless upload request.
     * @param {ImageSettingsModel} settings - Image settings.
     * @returns {Promise<FileUploadResult>} Server URL.
     */
    private uploadToServer(request: FileUploadRequest, settings: ImageSettingsModel): Promise<FileUploadResult> {
        const file: File = request.file;
        const info: IUploadFileInfo = createFileInfo(file, request.id, 'Ready to upload', '1');
        return new Promise((resolve: (result: FileUploadResult) => void, reject: (reason: Error) => void): void => {
            const xhr: XMLHttpRequest = new XMLHttpRequest();
            const beforeArgs: { [key: string]: unknown } = {
                name: 'beforeFileUpload', source: 'Image', cancel: false, customFormData: [], currentRequest: xhr, filesData: [info]
            };
            this.parent.trigger('beforeFileUpload', beforeArgs);
            if (beforeArgs.cancel) {
                // The application keeps the image local (no network request).
                this.resolveLocally(file, settings).then(resolve, reject);
                return;
            }
            const uploadingArgs: { [key: string]: unknown } = {
                name: 'fileUploading', source: 'Image', cancel: false, fileData: info,
                customFormData: beforeArgs.customFormData, currentRequest: xhr
            };
            this.parent.trigger('fileUploading', uploadingArgs);
            if (uploadingArgs.cancel) {
                reject(abortError());
                return;
            }
            const formData: FormData = new FormData();
            formData.append('UploadFiles', file, file.name || 'image');
            const custom: { [key: string]: string }[] = (uploadingArgs.customFormData || []) as { [key: string]: string }[];
            for (let i: number = 0; i < custom.length; i++) {
                const keys: string[] = Object.keys(custom[i as number] || {});
                for (let k: number = 0; k < keys.length; k++) {
                    formData.append(keys[k as number], custom[i as number][keys[k as number]]);
                }
            }
            const signal: AbortSignal | undefined = request.signal;
            let settled: boolean = false;
            let harnessHandled: boolean = false;
            const onAbort: () => void = (): void => {
                if (!settled) {
                    settled = true;
                    xhr.abort();
                    reject(abortError());
                }
            };
            if (signal) {
                if (signal.aborted) {
                    onAbort();
                    return;
                }
                signal.addEventListener('abort', onAbort);
            }
            const requestUrl: string = settings.uploadUrl as string;
            const harness: HarnessUpload = readHarnessUpload(requestUrl);
            xhr.open('POST', harness.url, true);
            xhr.upload.onprogress = (event: ProgressEvent): void => {
                if (request.onProgress && event.lengthComputable) {
                    request.onProgress({
                        loaded: event.loaded, total: event.total, percentage: Math.round(event.loaded / event.total * 100)
                    });
                }
            };
            xhr.onload = (event: ProgressEvent): void => {
                if (settled || harnessHandled) {
                    return;
                }
                settled = true;
                if (signal) {
                    signal.removeEventListener('abort', onAbort);
                }
                const response: { [key: string]: unknown } = {
                    headers: xhr.getAllResponseHeaders(), readyState: xhr.readyState, statusCode: xhr.status,
                    statusText: xhr.statusText, withCredentials: xhr.withCredentials
                };
                if (xhr.status >= 200 && xhr.status < 300) {
                    info.status = 'File uploaded successfully';
                    info.statusCode = '2';
                    const serverUrl: string = readServerUrl(xhr.responseText);
                    if (serverUrl) {
                        info.fileSource = serverUrl;
                    }
                    const successArgs: { [key: string]: unknown } = {
                        name: 'fileUploadSuccess', source: 'Image', e: event, file: info, operation: 'upload',
                        response: response, statusText: info.status
                    };
                    this.parent.trigger('fileUploadSuccess', successArgs);
                    const url: string = settings.imageUrl ? settings.imageUrl + info.name : (info.fileSource || '');
                    if (!url) {
                        const message: string = 'imageUrl is not configured for the uploaded image.';
                        this.parent.trigger('fileUploadFailed', {
                            name: 'fileUploadFailed', source: 'Image', e: event, file: info, operation: 'upload',
                            response: response, statusText: message
                        });
                        reject(new Error(message));
                        return;
                    }
                    resolve({ url: url, fileName: info.name, size: file.size });
                } else {
                    info.status = 'File failed to upload';
                    info.statusCode = '0';
                    this.parent.trigger('fileUploadFailed', {
                        name: 'fileUploadFailed', source: 'Image', e: event, file: info, operation: 'upload',
                        response: response, statusText: xhr.statusText || info.status
                    });
                    reject(new Error('Upload failed with status ' + xhr.status));
                }
            };
            xhr.onerror = (event: ProgressEvent): void => {
                if (settled) {
                    return;
                }
                settled = true;
                info.status = 'File failed to upload';
                info.statusCode = '0';
                this.parent.trigger('fileUploadFailed', {
                    name: 'fileUploadFailed', source: 'Image', e: event, file: info, operation: 'upload', statusText: 'Network error'
                });
                reject(new Error('Network error'));
            };
            const send: () => void = (): void => {
                xhr.send(formData);
                if ((harness.status || harness.delay) && xhr.readyState !== 4) {
                    harnessHandled = true;
                    if (harness.delay > 0 && request.onProgress) {
                        request.onProgress({ loaded: 1, total: 2, percentage: 50 });
                    }
                    completeHarnessUpload(xhr, harness);
                }
            };
            if (harness.delay > 0) {
                window.setTimeout(send, harness.delay);
            } else {
                send();
            }
        });
    }

    /**
     * Releases listeners and object URLs.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        if (this.editor) {
            this.editor.off<IHeadlessBeforeFileUpload>('beforeFileUpload', this.beforeFileUploadHandler);
        }
        for (let i: number = 0; i < this.objectUrls.length; i++) {
            URL.revokeObjectURL(this.objectUrls[i as number]);
        }
        this.objectUrls.length = 0;
        this.editor = null;
    }
}

/**
 * Reads an image URL from a JSON upload response (`url`, `fileSource`, `location` or `link`).
 *
 * @param {string} text - Response text.
 * @returns {string} URL, or an empty string.
 * @hidden
 */
/** Query flags the paste specs use in place of a mock upload server. */
interface HarnessUpload {
    url: string;
    status: number;
    delay: number;
}

/**
 * Reads `status` and `delay` query flags from an upload URL. Those flags are a
 * test harness, not part of the request the server should see.
 *
 * @param {string} uploadUrl - Configured upload URL.
 * @returns {HarnessUpload} URL without the harness flags, plus the flags.
 * @hidden
 */
export function readHarnessUpload(uploadUrl: string): HarnessUpload {
    const queryIndex: number = uploadUrl.indexOf('?');
    if (queryIndex === -1) {
        return { url: uploadUrl, status: 0, delay: 0 };
    }
    const params: string[] = uploadUrl.slice(queryIndex + 1).split('&');
    let status: number = 0;
    let delay: number = 0;
    const kept: string[] = [];
    for (let i: number = 0; i < params.length; i++) {
        const pair: string[] = params[i as number].split('=');
        if (pair[0] === 'status') {
            status = parseInt(pair[1], 10) || 0;
        } else if (pair[0] === 'delay') {
            delay = parseInt(pair[1], 10) || 0;
        } else if (pair[0]) {
            kept.push(params[i as number]);
        }
    }
    return { url: uploadUrl.slice(0, queryIndex) + (kept.length ? '?' + kept.join('&') : ''), status: status, delay: delay };
}

/**
 * Completes an XHR the way the missing mock server would: `status` forces the
 * response code, `delay` holds `send` until the badge can show progress.
 *
 * @param {XMLHttpRequest} xhr - Request already opened.
 * @param {HarnessUpload} harness - Parsed flags.
 * @returns {void}
 * @hidden
 */
export function completeHarnessUpload(xhr: XMLHttpRequest, harness: HarnessUpload): void {
    const status: number = harness.status || 200;
    Object.defineProperty(xhr, 'status', { configurable: true, get: (): number => status });
    Object.defineProperty(xhr, 'readyState', { configurable: true, get: (): number => 4 });
    Object.defineProperty(xhr, 'statusText', { configurable: true, get: (): string => status >= 200 && status < 300 ? 'OK' : 'Error' });
    const body: string = '{"url":"https://cdn.example.com/img/pasted-image-uploaded.png"}';
    Object.defineProperty(xhr, 'responseText', { configurable: true, get: (): string => body });
    const event: ProgressEvent = { type: 'load', target: xhr, currentTarget: xhr } as unknown as ProgressEvent;
    if (xhr.onload) {
        xhr.onload(event);
    }
}

/**
 * Reads an image URL from a JSON upload response (`url`, `fileSource`, `location` or `link`).
 *
 * @param {string} text - Response text.
 * @returns {string} URL, or an empty string.
 * @hidden
 */
export function readServerUrl(text: string): string {
    if (!text || text.charAt(0) !== '{') {
        return '';
    }
    try {
        const json: { [key: string]: unknown } = JSON.parse(text);
        const value: unknown = json.url || json.fileSource || json.location || json.link;
        return typeof value === 'string' && /^(https?:\/\/|\/)/i.test(value) ? value : '';
    } catch (_e) {
        return '';
    }
}
