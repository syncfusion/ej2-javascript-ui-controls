/**
 * Structural changes of the deck (plan group 12 and New Slide, group 11): add, delete and move slides, and the data that undoes
 * and redoes them.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * A structural step cannot be undone by restoring the XML of the slides it touched: the slide list itself changed. It is undone
 * by a short list of operations instead. Deleting a slide keeps a full snapshot of it (XML, relationships, notes, media) so
 * undo puts the identical slide back; adding keeps the snapshot of the new slide for redo.
 */

import { Presentation, Slide } from '@syncfusion/ej2-pptx';

/**
 * Serialized state of one notes slide (the library keeps the type internal, so it is named from the method that returns it).
 *
 * @private
 */
export type NotesPartState = ReturnType<Presentation['snapshotNotesXml']>[number];

/**
 * Everything needed to put one slide back (XML, relationships, notes, media), named from the method that returns it.
 *
 * @private
 */
export type SlideState = ReturnType<Presentation['exportSlideSnapshot']>;

/**
 * One operation on the slide list.
 *
 * @private
 */
export type StructuralOp =
    | { readonly kind: 'remove'; readonly partName: string }
    | { readonly kind: 'insert'; readonly index: number; readonly snapshot: SlideState }
    | { readonly kind: 'move'; readonly partName: string; readonly to: number };

/**
 * What a structural command reports: how to undo it, how to redo it, and where the editor should look afterwards.
 *
 * @private
 */
export interface StructuralChange {
    /** Operations that undo the command, in the order to run them. */
    readonly undo: ReadonlyArray<StructuralOp>;
    /** Operations that redo it. */
    readonly redo: ReadonlyArray<StructuralOp>;
    /** Part name of the slide to show after the command, when there is one. */
    readonly focusPartName?: string;
}

/**
 * Index of the slide with a part name.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} partName - Slide part name
 * @returns {number} Zero-based index, or -1 when there is no such slide
 * @private
 */
export function slideIndexOf(presentation: Presentation, partName: string): number {
    for (let i: number = 0; i < presentation.slides.length; i++) {
        if (presentation.slides[i].partName === partName) {
            return i;
        }
    }
    return -1;
}

/**
 * Finds a slide by part name.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} partName - Slide part name
 * @returns {Slide} The slide
 * @private
 */
export function findSlideByPart(presentation: Presentation, partName: string): Slide {
    const index: number = slideIndexOf(presentation, partName);
    if (index < 0) {
        throw new Error('Slide ' + partName + ' was not found.');
    }
    return presentation.slides[index];
}

/**
 * Runs structural operations in order.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {ReadonlyArray<StructuralOp>} ops - Operations
 * @returns {void}
 * @private
 */
export function applyStructuralOps(presentation: Presentation, ops: ReadonlyArray<StructuralOp>): void {
    ops.forEach((op: StructuralOp): void => {
        if (op.kind === 'remove') {
            presentation.slides.remove(findSlideByPart(presentation, op.partName));
        } else if (op.kind === 'insert') {
            presentation.insertSlideSnapshot(op.snapshot, op.index);
        } else {
            presentation.slides.move(findSlideByPart(presentation, op.partName), op.to);
        }
    });
}

/**
 * Estimated retained size of operations (UTF-16 for XML, raw for media), for the history cap.
 *
 * @param {ReadonlyArray<StructuralOp>} ops - Operations
 * @returns {number} Byte estimate
 * @private
 */
export function structuralSize(ops: ReadonlyArray<StructuralOp>): number {
    let size: number = 0;
    ops.forEach((op: StructuralOp): void => {
        if (op.kind === 'insert') {
            size += op.snapshot.slideXml.length * 2;
            op.snapshot.parts.forEach((part: { readonly data: Uint8Array }): void => {
                size += part.data.byteLength;
            });
        }
    });
    return size;
}
