import { Dialog, BeforeOpenEventArgs, BeforeCloseEventArgs } from '@syncfusion/ej2-popups';
import { select, isNullOrUndefined as isNOU, createElement, EmitType } from '@syncfusion/ej2-base';
import { getValue, remove, selectAll } from '@syncfusion/ej2-base';
import { Ribbon } from '../base/ribbon';
import * as CLS from '../base/classes';
import { DIALOG_ID } from '../base/constant';
import { getLocaleText } from '../base/utils';

/**
 * Interface for dialog options.
 */
export interface DialogOptions {
    header: string;
    content: string | HTMLElement;
    buttons: object[];
    dialogName: string;
    open?: EmitType<Object>;
    close?: EmitType<Object>;
}

/**
 * Interface for dialog event arguments.
 */
export interface DialogEventArgs {
    message: string;
}

/**
 * Creates a dialog for the ribbon component.
 *
 * @param {Ribbon} parent - Specifies the parent ribbon element.
 * @param {string} text - Specifies the dialog type.
 * @param {DialogEventArgs} e - Specifies the dialog event arguments.
 * @returns {void}
 * @private
 */
export function createDialog(parent: Ribbon, text: string, e?: DialogEventArgs): void {
    const options: DialogOptions = getOptions(parent, text, e);
    const dialogId: string = parent.element.id + DIALOG_ID;
    let dialogElement: HTMLElement = parent.element.querySelector('#' + dialogId);
    if (!dialogElement) {
        dialogElement = createElement('div', { id: dialogId });
        parent.element.appendChild(dialogElement);
    }

    if (isNOU(parent.dialogObj)) {
        parent.dialogObj = new Dialog({
            beforeOpen: keydownAction.bind(this, parent, options.dialogName),
            beforeClose: (args: BeforeCloseEventArgs) => {
                triggerPopupBeforeClose(parent, parent.dialogObj, args, options.dialogName);
            },
            header: options.header,
            content: options.content,
            buttons: options.buttons,
            animationSettings: { effect: 'None' },
            showCloseIcon: true,
            closeOnEscape: true,
            visible: true,
            allowDragging: true,
            isModal: true,
            target: document.body,
            cssClass: getCssClass(parent, parent.isMobile ? CLS.MOB_POPUP : CLS.ROOT_POPUP),
            width: '350px',
            open: options.open,
            close: options.close,
            enableRtl: parent.enableRtl,
            enableHtmlSanitizer: parent.enableHtmlSanitizer,
            locale: parent.locale
        });
        parent.dialogObj.isStringTemplate = true;
        parent.dialogObj.appendTo(dialogElement);
    } else {
        changeOptions(parent, options);
    }
}

/**
 * Gets CSS class for the dialog.
 *
 * @param {Ribbon} parent - Specifies the parent ribbon element.
 * @param {string} defaultClass - Specifies the default CSS class.
 * @returns {string} - Returns the CSS class.
 * @private
 */
function getCssClass(parent: Ribbon, defaultClass: string): string {
    return parent.cssClass ? (defaultClass + ' ' + parent.cssClass) : defaultClass;
}

/**
 * Triggers popup before close event.
 *
 * @param {Ribbon} parent - Specifies the parent ribbon element.
 * @param {Dialog} dlgModule - Specifies the dialog module.
 * @param {BeforeCloseEventArgs} args - Specifies the before close event arguments.
 * @param {string} dialogName - Specifies the dialog name.
 * @returns {void}
 * @private
 */
function triggerPopupBeforeClose(parent: Ribbon, dlgModule: Dialog, args: BeforeCloseEventArgs, dialogName: string): void {
    // Implementation for triggering popup before close event
}

/**
 * Gets dialog options based on the dialog type.
 *
 * @param {Ribbon} parent - Specifies the parent ribbon element.
 * @param {string} text - Specifies the dialog type.
 * @param {DialogEventArgs} e - Specifies the dialog event arguments.
 * @returns {DialogOptions} - Returns the dialog options.
 * @private
 */
function getOptions(parent: Ribbon, text: string, e?: DialogEventArgs): DialogOptions {
    const options: DialogOptions = {
        header: '', content: '', buttons: [], dialogName: ''
    };
    options.open = () => { triggerPopupOpen(parent, parent.dialogObj, options.dialogName); };
    options.close = () => { triggerPopupClose(parent, parent.dialogObj, options.dialogName); };

    switch (text) {
    case 'WebMcpConfirm':
        options.dialogName = 'WebMcpConfirm';
        options.header = getLocaleText(parent, 'Header-WebMcp-Confirmation');
        options.content = '<div class="e-ribbon-webmcp-confirm-message">' +
            (<DialogEventArgs>e).message + '</div>';
        options.buttons = [
            {
                buttonModel: { isPrimary: true, content: getLocaleText(parent, 'Button-Yes') },
                click: () => {
                    if (typeof parent.webMcpConfirmSettle === 'function') {
                        parent.webMcpConfirmSettle(true);
                    }
                    parent.dialogObj.hide();
                }
            },
            {
                buttonModel: { content: getLocaleText(parent, 'Button-No') },
                click: () => {
                    // The `close` callback will run after `hide()` and
                    // settle(false) there. Don't settle here to avoid
                    // double-resolve.
                    parent.dialogObj.hide();
                }
            }
        ];
        // Replaces the default `options.close = ...` for this case only.
        options.close = () => {
            triggerPopupClose(parent, parent.dialogObj, options.dialogName);
            if (typeof parent.webMcpConfirmSettle === 'function') {
                parent.webMcpConfirmSettle(false);
            }
        };
        break;
    }
    return options;
}

/**
 * Triggers popup open event.
 *
 * @param {Ribbon} parent - Specifies the parent ribbon element.
 * @param {Dialog} dlgModule - Specifies the dialog module.
 * @param {string} dialogName - Specifies the dialog name.
 * @returns {void}
 * @private
 */
function triggerPopupOpen(parent: Ribbon, dlgModule: Dialog, dialogName: string): void {
    // Implementation for triggering popup open event
}

/**
 * Triggers popup close event.
 *
 * @param {Ribbon} parent - Specifies the parent ribbon element.
 * @param {Dialog} dlgModule - Specifies the dialog module.
 * @param {string} dialogName - Specifies the dialog name.
 * @returns {void}
 * @private
 */
function triggerPopupClose(parent: Ribbon, dlgModule: Dialog, dialogName: string): void {
    // Implementation for triggering popup close event
    if (dialogName !== 'WebMcpConfirm') {
        parent.restoreFocus();
    }
}

/**
 * Handles keydown action for the dialog.
 *
 * @param {Ribbon} parent - Specifies the parent ribbon element.
 * @param {string} dialogName - Specifies the dialog name.
 * @param {BeforeOpenEventArgs} args - Specifies the before open event arguments.
 * @returns {void}
 * @private
 */
function keydownAction(parent: Ribbon, dialogName: string, args: BeforeOpenEventArgs): void {
    if (dialogName === 'WebMcpConfirm') {
        args.maxHeight = (window.innerHeight - 20) + 'px';
    }
    const btnElement: HTMLInputElement[] = (selectAll('.e-btn', parent.dialogObj.element) as HTMLInputElement[]);
    preventKeydown(btnElement);
    triggerPopupBeforeOpen(parent, parent.dialogObj, args, dialogName);
}

/**
 * Prevents keydown action for the dialog buttons.
 *
 * @param {HTMLInputElement[]} btnElement - Specifies the button elements.
 * @returns {void}
 * @private
 */
function preventKeydown(btnElement: HTMLInputElement[]): void {
    for (let btnCount: number = 0; btnCount < btnElement.length; btnCount++) {
        btnElement[btnCount as number].onkeydown = (e: KeyboardEvent) => {
            if (e.keyCode === 13) {
                e.preventDefault();
            }
        };
        btnElement[btnCount as number].onkeyup = (e: KeyboardEvent) => {
            if (e.keyCode === 13) {
                btnElement[btnCount as number].click();
            }
        };
    }
}

/**
 * Triggers popup before open event.
 *
 * @param {Ribbon} parent - Specifies the parent ribbon element.
 * @param {Dialog} dlgModule - Specifies the dialog module.
 * @param {BeforeOpenEventArgs} args - Specifies the before open event arguments.
 * @param {string} dialogName - Specifies the dialog name.
 * @returns {void}
 * @private
 */
function triggerPopupBeforeOpen(parent: Ribbon, dlgModule: Dialog, args: BeforeOpenEventArgs, dialogName: string): void {
    // Implementation for triggering popup before open event
}

/**
 * Changes dialog options.
 *
 * @param {Ribbon} parent - Specifies the parent ribbon element.
 * @param {DialogOptions} options - Specifies the dialog options.
 * @returns {void}
 * @private
 */
function changeOptions(parent: Ribbon, options: DialogOptions): void {
    parent.dialogObj.header = options.header;
    parent.dialogObj.content = options.content;
    parent.dialogObj.buttons = options.buttons;
    parent.dialogObj.enableRtl = parent.enableRtl;
    parent.dialogObj.open = options.open;
    parent.dialogObj.close = options.close;
    parent.dialogObj.beforeOpen = keydownAction.bind(this, parent, options.dialogName);
    parent.dialogObj.beforeClose = (args: BeforeCloseEventArgs) => {
        triggerPopupBeforeClose(parent, parent.dialogObj, args, options.dialogName);
    };
    parent.dialogObj.dataBind();
    parent.dialogObj.show();
}
