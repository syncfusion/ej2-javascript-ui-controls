import { ChildProperty, Property } from '@syncfusion/ej2-base';import { ModalMode } from '../../common/enum';

/**
 * Interface for a class DialogSettings
 */
export interface DialogSettingsModel {

    /**
     * Dialog host and positioning boundary. Accepts a CSS selector, an `HTMLElement`,
     * or `null`.
     *
     * * `null` keeps the dialog mounted inside the editor container.
     * * `'body'` mounts the dialog on `document.body` and centers it within the viewport,
     *   which avoids clipping inside narrow or `overflow: hidden` editors.
     * * Selectors resolve against the editor's owner document. Unresolved selectors fall
     *   back to the editor container.
     *
     * `target` is configurable only when the dialog opens as modeless (`modalMode`
     * is `NonModal`, or `Auto` on a desktop device, so `isModal` resolves to
     * `false`); the dialog is then hosted exactly where specified. When the dialog
     * opens as modal (`modalMode` is `Modal`, or `Auto` on a mobile device), `target`
     * is ignored and the dialog is always mounted on `document.body`.
     *
     * @aspType string
     * @type {string | HTMLElement | null}
     * @default null
     */
    target?: string | HTMLElement | null;

    /**
     * Modal behavior of the dialog. Maps to the underlying `isModal` flag as follows:
     *
     * * `ModalMode.Auto` - Uses the component default (modal on mobile, non-modal on desktop).
     * * `ModalMode.Modal` - Forces `isModal = true`. The dialog is mounted on `document.body`
     *   and `target` is ignored.
     * * `ModalMode.NonModal` - Forces `isModal = false`. `target` is honored.
     *
     * Re-evaluated every time a dialog opens, so runtime changes take effect on the
     * next opening.
     *
     * @type {ModalMode}
     * @default 'Auto'
     */
    modalMode?: ModalMode;

    /**
     * Stacking order for the dialog. The modal overlay is one level below this value.
     *
     * @type {number}
     * @default 1005
     */
    zIndex?: number;

}