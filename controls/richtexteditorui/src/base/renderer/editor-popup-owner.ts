import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';

interface PopupOwner {
    token: Object;
    close: () => void;
}

const owners: WeakMap<RichTextEditorUI, PopupOwner> = new WeakMap<RichTextEditorUI, PopupOwner>();

/**
 * Takes ownership only after validating the new anchor.
 *
 * @param {RichTextEditorUI} editor - Owning editor.
 * @param {Object} token - Identity of the popup.
 * @param {HTMLElement} anchor - Connected positioning anchor.
 * @param {Function} close - Closes the popup without focusing its host.
 * @returns {boolean} Whether ownership was acquired.
 * @hidden
 */
export function acquireEditorPopup(editor: RichTextEditorUI, token: Object, anchor: HTMLElement, close: () => void): boolean {
    if (!anchor || !anchor.isConnected) {
        return false;
    }
    const previous: PopupOwner = owners.get(editor);
    if (previous && previous.token !== token) {
        owners.delete(editor);
        previous.close();
    }
    if (!anchor.isConnected) {
        return false;
    }
    owners.set(editor, { token: token, close: close });
    return true;
}

/**
 * Releases only the caller's popup, never another Mention instance.
 *
 * @param {RichTextEditorUI} editor - Owning editor.
 * @param {Object} token - Identity of the popup.
 * @returns {void}
 * @hidden
 */
export function releaseEditorPopup(editor: RichTextEditorUI, token: Object): void {
    const current: PopupOwner = owners.get(editor);
    if (current && current.token === token) {
        owners.delete(editor);
    }
}
