import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { CLS_RTE_FOOTER } from '../classes';

/**
 * Returns the footer row shared by the counter status and the resize handle,
 * creating it as the last child of the editor container when missing.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the footer.
 * @returns {HTMLElement} Footer element.
 * @hidden
 */
export function acquireFooter(editor: RichTextEditorUI): HTMLElement {
    let footer: HTMLElement = editor.rootElement.querySelector(':scope > .' + CLS_RTE_FOOTER) as HTMLElement;
    if (!footer) {
        footer = editor.createElement('div', { className: CLS_RTE_FOOTER });
        editor.rootElement.appendChild(footer);
    }
    return footer;
}

/**
 * Removes the footer row once nothing is rendered in it.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the footer.
 * @returns {void}
 * @hidden
 */
export function releaseFooter(editor: RichTextEditorUI): void {
    if (!editor.rootElement) {
        return;
    }
    const footer: HTMLElement = editor.rootElement.querySelector(':scope > .' + CLS_RTE_FOOTER) as HTMLElement;
    if (footer && !footer.firstElementChild && footer.parentNode) {
        footer.parentNode.removeChild(footer);
    }
}
