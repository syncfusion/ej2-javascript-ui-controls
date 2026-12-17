/**
 * Public Notes Pane types: the `notesPaneOpened` / `notesPaneClosed` event contract.
 *
 * @module @syncfusion/ej2-pptxeditor/notes
 */

/**
 * Notes Pane visibility state.
 */
export type NotesPaneState = 'hidden' | 'expanded' | 'collapsed';

/**
 * Arguments for `notesPaneOpened` / `notesPaneClosed`.
 */
export interface NotesPaneEventArgs {
    /** Component instance. */
    sender?: object;
    /** Event name. */
    name?: string;
    /** 0-based active slide index. */
    slideIndex: number;
    /** Pane state after the change. */
    state: NotesPaneState;
}
