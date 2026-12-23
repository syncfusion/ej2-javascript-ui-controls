/**
 * "Save current revision", restore and delete confirmation dialogs.
 */
import { Browser, L10n, createElement } from '@syncfusion/ej2-base';
import { EditorDialog, EditorDialogModel, withEditorDialogEvents } from '../../../base/renderer/editor-dialog';
import { RichTextEditorUI } from '../../../richtexteditor-ui/richtexteditor-ui';
import * as cls from '../classes';

/**
 * A dialog that is open, with a way to close it.
 *
 * @hidden
 */
export interface OpenDialog {
    /** Closes the dialog. */
    close(): void;
}

/**
 * Returns the element dialogs are appended to.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @returns {HTMLElement} Target.
 */
function dialogTarget(editor: RichTextEditorUI): HTMLElement {
    return editor.getDialogOverlayOptions().isModal ? document.body : editor.getDialogTarget();
}

/**
 * Opens the "Save current revision" dialog. `onSave` receives the trimmed name.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @param {L10n} l10n - Localized strings.
 * @param {Function} onSave - Called with the name when the user saves.
 * @returns {OpenDialog} Handle.
 * @hidden
 */
export function openSaveVersionDialog(editor: RichTextEditorUI, l10n: L10n, onSave: (name: string) => void): OpenDialog {
    const body: HTMLElement = createElement('div', { className: 'e-vh-save-body' });
    const input: HTMLInputElement = createElement('input', {
        className: 'e-input e-vh-save-name',
        attrs: { type: 'text', 'aria-label': l10n.getConstant('versionNamePlaceholder'), placeholder: l10n.getConstant('versionNamePlaceholder') }
    }) as HTMLInputElement;
    body.appendChild(input);
    const close: () => void = (): void => {
        dialog.hide();
    };
    const save: () => void = (): void => {
        const name: string = input.value.trim();
        close();
        onSave(name);
    };
    input.addEventListener('keydown', (e: KeyboardEvent): void => {
        if (e.key === 'Enter') {
            e.preventDefault();
            save();
        }
    });
    const model: EditorDialogModel = {
        header: l10n.getConstant('versionSaveDialogTitle'),
        content: body,
        width: Browser.isDevice ? '320px' : '400px',
        cssClass: cls.CLS_VH_SAVE_DIALOG,
        source: 'VersionHistory',
        buttons: [
            { buttonModel: { content: l10n.getConstant('versionSave'), isPrimary: true, cssClass: 'e-vh-save-btn' }, click: save },
            { buttonModel: { content: l10n.getConstant('versionCancel'), cssClass: 'e-vh-cancel-btn' }, click: close }
        ],
        open: (): void => {
            input.focus();
        }
    };
    const dialog: EditorDialog = new EditorDialog(editor, editor.element.id + '_vhSaveDialog', dialogTarget(editor), withEditorDialogEvents(editor, model));
    dialog.show();
    return { close: close };
}

/** Content of a confirmation dialog. */
interface ConfirmOptions {
    /** Dialog id suffix. */
    id: string;
    /** Header text. */
    header: string;
    /** Body text. */
    message: string;
    /** Confirm button text. */
    confirm: string;
    /** Extra class of the confirm button. */
    confirmClass: string;
    /** Dialog class. */
    cssClass: string;
    /** Whether closing returns focus to the editor. `false` when the caller moves focus itself. */
    restoreSelection: boolean;
}

/**
 * Opens a confirmation dialog. Closing it any other way than the confirm button answers `false`.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @param {L10n} l10n - Localized strings.
 * @param {ConfirmOptions} options - Dialog content.
 * @returns {Promise<boolean>} `true` when the user confirmed.
 */
function confirmDialog(editor: RichTextEditorUI, l10n: L10n, options: ConfirmOptions): Promise<boolean> {
    return new Promise<boolean>((resolve: (value: boolean) => void): void => {
        let answered: boolean = false;
        const settle: (value: boolean) => void = (value: boolean): void => {
            if (!answered) {
                answered = true;
                resolve(value);
            }
        };
        const answer: (value: boolean) => void = (value: boolean): void => {
            settle(value);
            dialog.hide();
        };
        const body: HTMLElement = createElement('div', { className: 'e-vh-confirm-body' });
        body.textContent = options.message;
        const model: EditorDialogModel = {
            header: options.header,
            content: body,
            width: Browser.isDevice ? '320px' : '400px',
            cssClass: options.cssClass,
            source: 'VersionHistory',
            restoreSelection: options.restoreSelection,
            buttons: [
                { buttonModel: { content: options.confirm, isPrimary: true, cssClass: 'e-vh-confirm-btn' + options.confirmClass },
                    click: (): void => answer(true) },
                { buttonModel: { content: l10n.getConstant('versionCancel'), cssClass: 'e-vh-cancel-btn' }, click: (): void => answer(false) }
            ],
            beforeDialogClose: (): void => settle(false)
        };
        const dialog: EditorDialog = new EditorDialog(editor, editor.element.id + options.id, dialogTarget(editor),
                                                      withEditorDialogEvents(editor, model));
        dialog.show();
    });
}

/**
 * Asks before a restore that drops pending tracked changes.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @param {L10n} l10n - Localized strings.
 * @returns {Promise<boolean>} `true` when the user confirmed.
 * @hidden
 */
export function confirmRestore(editor: RichTextEditorUI, l10n: L10n): Promise<boolean> {
    return confirmDialog(editor, l10n, {
        id: '_vhConfirmDialog',
        header: l10n.getConstant('versionPendingChangesTitle'),
        message: l10n.getConstant('versionPendingChangesMessage'),
        confirm: l10n.getConstant('versionRestore'),
        confirmClass: '',
        cssClass: cls.CLS_VH_CONFIRM_DIALOG,
        restoreSelection: true
    });
}

/**
 * Asks before a version is deleted. The message names the version, or its time when it has no name.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @param {L10n} l10n - Localized strings.
 * @param {string} name - Version name, or an empty string.
 * @param {string} time - Formatted version time.
 * @returns {Promise<boolean>} `true` when the user confirmed.
 * @hidden
 */
export function confirmDelete(editor: RichTextEditorUI, l10n: L10n, name: string, time: string): Promise<boolean> {
    return confirmDialog(editor, l10n, {
        id: '_vhDeleteDialog',
        header: l10n.getConstant('versionDeleteTitle'),
        message: name ? l10n.getConstant('versionDeleteNamed').replace('{0}', name)
            : l10n.getConstant('versionDeleteUnnamed').replace('{0}', time),
        confirm: l10n.getConstant('versionDelete'),
        confirmClass: ' e-danger',
        cssClass: cls.CLS_VH_CONFIRM_DIALOG + ' ' + cls.CLS_VH_DELETE_DIALOG,
        // The History panel moves focus to the next entry after the delete.
        restoreSelection: false
    });
}
