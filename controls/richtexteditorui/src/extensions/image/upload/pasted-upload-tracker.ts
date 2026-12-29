/**
 * Tracks which files came from a clipboard paste and need a server upload.
 *
 * The headless upload plugin does not record where a file came from, so the paste
 * entry points mark the `File` before the upload starts. The upload indicator
 * only shows for marked files, which keeps toolbar, file-picker, drag-and-drop and
 * API uploads free of it. A `WeakSet` is used so nothing is retained after the file is released.
 */

const pastedUploadFiles: WeakSet<File> = new WeakSet<File>();

/**
 * Marks a file as a pasted image that is being uploaded to the server.
 *
 * @param {File} file - Pasted file.
 * @returns {void}
 * @hidden
 */
export function markPastedUpload(file: File): void {
    if (file) {
        pastedUploadFiles.add(file);
    }
}

/**
 * Returns whether the file was marked as a pasted upload.
 *
 * @param {File | undefined} file - File to check.
 * @returns {boolean} `true` for pasted uploads.
 * @hidden
 */
export function isPastedUpload(file: File | undefined): boolean {
    return !!file && pastedUploadFiles.has(file);
}
