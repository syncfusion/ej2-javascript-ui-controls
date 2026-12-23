/**
 * A new, blank presentation (File → New): one slide with the Title layout, in the default 16:9 size with the Office theme.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 */

import { Presentation, SlideLayoutType } from '@syncfusion/ej2-pptx';

/**
 * File name a new presentation is given until the user exports it under another name.
 *
 * @private
 */
export const NEW_PRESENTATION_FILE_NAME: string = 'Presentation1.pptx';

/**
 * Creates the bytes of a new presentation with a single Title slide.
 *
 * @returns {Promise.<ArrayBuffer>} The PPTX package
 * @private
 */
export async function createBlankPresentation(): Promise<ArrayBuffer> {
    const presentation: Presentation = Presentation.create();
    presentation.slides.add({ layout: SlideLayoutType.Title });
    // The bytes are the editor's own working copy, opened right away: the library's save-time trial watermark belongs to deliverables
    // (Export and Download still use the plain save), so it is not stamped into the new document.
    const saved: Uint8Array = await presentation.save({ workingCopy: true });
    return saved.buffer.slice(saved.byteOffset, saved.byteOffset + saved.byteLength) as ArrayBuffer;
}
