/**
 * Enumerates the dialog types supported by the editor for inserting links, images, audio, video, and tables.
 */
export enum DialogType {
    /** Defines DialogType for inserting a link. */
    InsertLink = 'InsertLink',
    /** Defines DialogType for inserting an image. */
    InsertImage = 'InsertImage',
    /** Defines DialogType for inserting an audio. */
    InsertAudio = 'InsertAudio',
    /** Defines DialogType for inserting a video. */
    InsertVideo = 'InsertVideo',
    /** Defines DialogType for inserting a table. */
    InsertTable = 'InsertTable'
}

/**
 * Enumerates the modal behavior modes available for editor-owned dialogs
 * (link, image, table, etc.). Maps to the underlying `isModal` flag of the
 * ej2-popups `Dialog` component as follows:
 *
 * * `Auto`     -> `isModal` follows the component default (`Browser.isDevice`).
 * * `Modal`    -> `isModal` is forced to `true`.
 * * `NonModal` -> `isModal` is forced to `false`.
 *
 * Exposed as `editor.dialogSettings.modalMode`.
 */
export enum ModalMode {
    /** Use the component default modal behavior (modal on mobile, non-modal on desktop). */
    Auto = 'Auto',
    /** Force the dialog to render as a modal block. */
    Modal = 'Modal',
    /** Force the dialog to render as a modeless (non-modal) dialog. */
    NonModal = 'NonModal'
}
