/**
 * Adapter over the headless image-upload API.
 *
 * `uploadExistingImage` is a newer headless export (it associates an image that
 * is already in the document with the upload lifecycle). It is resolved at run
 * time so the Rich Text Editor still compiles and runs against headless builds
 * that do not provide it; callers must check it before use.
 */

import * as HeadlessEditorApi from '@syncfusion/ej2-headless-editor';
import { ImageUIContribution, ImageUploadState, getUploadIdAtPosition, imageUploadPluginKey } from '@syncfusion/ej2-headless-editor';


/**
 * Signature of the headless `uploadExistingImage` export.
 *
 * @hidden
 */
export type UploadExistingImageFn = (editor: HeadlessEditorApi.HeadlessEditor, src: string, file: File) => string | null;

/**
 * `uploadExistingImage` from the headless package, or `null` when the installed
 * headless version does not provide it.
 * @hidden
 */
export const uploadExistingImage: UploadExistingImageFn | null =
    typeof (HeadlessEditorApi as unknown as { uploadExistingImage?: unknown }).uploadExistingImage === 'function'
        ? (HeadlessEditorApi as unknown as { uploadExistingImage: UploadExistingImageFn }).uploadExistingImage
        : associateExistingImage;

/**
 * Starts an upload for an image that is already in the document and associates
 * it with the headless upload plugin, so progress, retry and completion update
 * that node. Used when the installed headless build has no `uploadExistingImage`.
 *
 * @param {HeadlessEditorApi.HeadlessEditor} editor - Headless editor.
 * @param {string} src - Current image source.
 * @param {File} file - File to upload.
 * @returns {string | null} Upload id, or `null` when the image is not in the document.
 * @hidden
 */
interface ImageIntegration {
    getState(): { doc: DocWithImages; tr: ImageTransaction };
    dispatch(tr: ImageTransaction): void;
}

function associateExistingImage(editor: HeadlessEditorApi.HeadlessEditor, src: string, file: File): string | null {
    const integration: ImageIntegration = (editor as unknown as { integration: ImageIntegration }).integration;
    if (!integration || !src) {
        return null;
    }
    const state: { doc: DocWithImages; tr: ImageTransaction } = integration.getState();
    let imagePos: number = -1;
    state.doc.descendants((node: ImageDocNode, pos: number): boolean => {
        if (node.type && node.type.name === 'image' && node.attrs && node.attrs.src === src) {
            imagePos = pos;
            return false;
        }
        return true;
    });
    if (imagePos < 0) {
        return null;
    }
    const uploadId: string = editor.getFileHandler().startUpload(file);
    const tr: ImageTransaction = state.tr;
    tr.setMeta(imageUploadPluginKey, { add: { uploadId: uploadId, nodePos: imagePos } });
    integration.dispatch(tr);
    return uploadId;
}

/** Document node shape used while locating a pasted image. */
interface ImageDocNode {
    type: { name: string };
    attrs: { src?: string };
}

/** Document that can walk image nodes. */
interface DocWithImages {
    descendants(visitor: (node: ImageDocNode, pos: number) => boolean): void;
}

/** Transaction that can carry the upload association. */
interface ImageTransaction {
    setMeta(key: typeof imageUploadPluginKey, value: { add: { uploadId: string; nodePos: number } }): ImageTransaction;
}

/**
 * Headless image types re-exported for the upload badge.
 * @hidden
 */
export type { ImageUIContribution, ImageUploadState };
/**
 * Headless helper that returns the upload id at a document position, re-exported for the upload badge.
 *
 * @hidden
 */
export { getUploadIdAtPosition };
