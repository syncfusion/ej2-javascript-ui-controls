import { Spreadsheet } from '../base/index';
import { SheetModel, beginAction, getCellIndexes, getColumnsWidth, getRangeIndexes, getRowsHeight, getSwapRange, isNumber } from '../../workbook/index';
import { setZoom, completeAction, ZoomEventArgs, contentLoaded, sheetTabsCreated, locale, getUpdateUsingRaf, dialog, zoomDlg, DialogBeforeOpenEventArgs } from '../common/index';
import { destroyComponent, refreshSheetTabs, spreadsheetDestroyed, focus } from '../common/index';
import { Dialog } from '../services/dialog';
import { L10n, Browser, remove, getComponent } from '@syncfusion/ej2-base';
import { Slider, SliderChangeEventArgs, NumericTextBox } from '@syncfusion/ej2-inputs';
import { RadioButton, ChangeArgs as RadioChangeArgs } from '@syncfusion/ej2-buttons';
import { Scroll } from './scroll';


/**
 * The `Zoom` module is used to perform zoom-in and zoom-out actions in Spreadsheet.
 */
export class Zoom {
    private parent: Spreadsheet;
    /**
     * Constructor for the Spreadsheet Zoom module.
     *
     * @param {Spreadsheet} parent - Specifies the Spreadsheet instance.
     * @private
     */
    constructor(parent: Spreadsheet) {
        this.parent = parent;
        this.addEventListener();
    }

    private setZoomHandler(args: { zoomFactor: number, isAction?: boolean, fitToSelection?: boolean }): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const selectedRange: string = sheet.selectedRange;
        if (args.fitToSelection) {
            args.zoomFactor = this.calcFitToSelection() / 100;
        }
        if (sheet.zoomFactor === args.zoomFactor) {
            if (args.fitToSelection) {
                this.scrollToSelection(selectedRange);
            }
            return;
        }
        const eventArgs: ZoomEventArgs = { action: 'zoom', sheetId: sheet.id, oldValue: sheet.zoomFactor, newValue: args.zoomFactor };
        if (args.isAction) {
            const actionArgs: { action: string, eventArgs: ZoomEventArgs } = { action: 'zoom', eventArgs };
            this.parent.notify(beginAction, actionArgs);
            if (eventArgs.cancel) {
                return;
            }
        }
        this.updateZoomElements(Math.round(args.zoomFactor * 100));
        this.parent.setSheetPropertyOnMute(sheet, 'zoomFactor', eventArgs.newValue);
        this.parent.viewport.zoomFactor = eventArgs.newValue;
        const prevScrollTop: number = this.parent.scrollModule ? this.parent.scrollModule.prevScroll.scrollTop : 0;
        const prevScrollLeft: number = this.parent.scrollModule ? this.parent.scrollModule.prevScroll.scrollLeft : 0;
        const targetCell: string = sheet.paneTopLeftCell || sheet.topLeftCell;
        const goToAfterZoom: Function = (): void => {
            this.parent.off(contentLoaded, goToAfterZoom);
            if (args.fitToSelection) {
                this.scrollToSelection(selectedRange);
            } else {
                this.scrollToPosition(prevScrollTop, prevScrollLeft, targetCell);
            }
        };
        this.parent.on(contentLoaded, goToAfterZoom);
        this.parent.resize();
        if (args.isAction) {
            this.parent.notify(completeAction, { action: 'zoom', eventArgs });
        } else {
            this.sheetSwitchHandler();
        }
    }

    private createZoomElements(): void {
        if (this.parent.element.querySelector('.e-zoom-container')) { return; }
        const panel: HTMLElement = document.getElementById(this.parent.element.id + '_sheet_tab_panel');
        if (!panel) { return; }
        const l10n: L10n = this.parent.serviceLocator.getService<L10n>(locale);
        const sheet: SheetModel = this.parent.getActiveSheet();
        const zoomVal: number = (sheet.zoomFactor || 1) * 100;
        const zoomContainer: HTMLElement = this.parent.createElement('div', {
            className: 'e-zoom-container'
        }) as HTMLElement;
        const minusBtnEle: HTMLButtonElement = this.parent.createElement('button', {
            className: 'e-btn e-flat e-icon-btn e-css e-zoom-btn',
            attrs: { title: l10n.getConstant('ZoomOut'), type: 'button' }
        }) as HTMLButtonElement;
        minusBtnEle.appendChild(this.parent.createElement('span', { className: 'e-btn-icon e-icons e-minus-icon' }));
        minusBtnEle.addEventListener('click', () => {
            this.updateZoomFactor(this.roundZoomValue(<number>zoomSlider.value, false), zoomBtn);
        });
        const sliderEle: HTMLElement = this.parent.createElement('div', {
            className: 'e-ss-zoom-slider'
        }) as HTMLElement;
        const plusBtnEle: HTMLButtonElement = this.parent.createElement('button', {
            className: 'e-btn e-flat e-icon-btn e-css e-zoom-btn',
            attrs: { title: l10n.getConstant('ZoomIn'), type: 'button' }
        }) as HTMLButtonElement;
        plusBtnEle.appendChild(this.parent.createElement('span', { className: 'e-btn-icon e-icons e-plus-icon' }));
        plusBtnEle.addEventListener('click', () => {
            this.updateZoomFactor(this.roundZoomValue(<number>zoomSlider.value, true), zoomBtn);
        });
        const zoomBtn: HTMLButtonElement = this.parent.createElement('button', {
            className: 'e-btn e-flat e-ss-zoom-val',
            attrs: { type: 'button' }
        }) as HTMLButtonElement;
        zoomBtn.appendChild(this.parent.createElement('span', { className: 'e-ss-zoom-val-text', innerHTML: `${zoomVal}%` }));
        zoomBtn.addEventListener('click', () => this.showZoomDialog());
        zoomContainer.append(minusBtnEle, sliderEle, plusBtnEle, zoomBtn);
        const zoomSlider: Slider = new Slider({
            value: zoomVal,
            min: 25,
            max: 400,
            step: 1,
            type: 'MinRange',
            width: 100,
            change: (args: SliderChangeEventArgs): void => {
                this.updateZoomFactor(Array.isArray(args.value) ? args.value[0] : args.value, zoomBtn);
            }
        });
        zoomSlider.createElement = this.parent.createElement;
        zoomSlider.appendTo(sliderEle);
        getUpdateUsingRaf((): void => {
            if (zoomSlider && !zoomSlider.isDestroyed) { zoomSlider.refresh(); }
        }, this.parent);
        panel.appendChild(zoomContainer);
    }

    private validateZoomValue(inputValue: string): number {
        inputValue = (inputValue || '').replace('%', '').trim();
        if (isNumber(inputValue)) {
            const zoomFactor: number = Number(inputValue);
            const value: number = zoomFactor <= 4 ? zoomFactor * 100 : zoomFactor;
            if (value >= 25 && value <= 400) {
                return Math.round(value);
            }
        }
        return -1;
    }

    private roundZoomValue(currentValue: number, isPlus: boolean): number {
        if (isPlus) {
            const newVal: number = (Math.floor(currentValue / 10) * 10) + 10;
            return newVal > 400 ? 400 : newVal;
        } else {
            const newVal: number = (Math.ceil(currentValue / 10) * 10) - 10;
            return newVal < 25 ? 25 : newVal;
        }
    }

    private updateZoomElements(zoomFactor: number, zoomBtn?: HTMLButtonElement, zoomSlider?: Slider): void {
        zoomFactor = Math.round(zoomFactor);
        if (!zoomBtn && this.parent.element) {
            zoomBtn = this.parent.element.querySelector('.e-ss-zoom-val');
        }
        if (!zoomSlider && this.parent.element) {
            const sliderEle: HTMLElement = this.parent.element.querySelector('.e-ss-zoom-slider');
            if (sliderEle) {
                zoomSlider = getComponent(sliderEle, 'slider');
            }
        }
        if (zoomBtn) {
            let textSpan: HTMLElement = zoomBtn.querySelector('.e-ss-zoom-val-text') as HTMLElement;
            if (!textSpan) {
                textSpan = this.parent.createElement('span', { className: 'e-ss-zoom-val-text' });
                zoomBtn.insertBefore(textSpan, zoomBtn.firstChild);
            }
            if (textSpan.innerHTML !== `${zoomFactor}%`) {
                textSpan.innerHTML = `${zoomFactor}%`;
            }
        }
        if (zoomSlider && zoomSlider.value !== zoomFactor) {
            zoomSlider.value = zoomFactor;
        }
    }

    private updateZoomFactor(zoomFactor: number, zoomBtn?: HTMLButtonElement, zoomSlider?: Slider): void {
        zoomFactor = Math.round(zoomFactor);
        this.updateZoomElements(zoomFactor, zoomBtn, zoomSlider);
        this.setZoomHandler({ zoomFactor: zoomFactor / 100, isAction: true });
    }

    private sheetSwitchHandler(): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        this.parent.viewport.zoomFactor = sheet.zoomFactor || 1;
        let zoomSlider: Slider; let zoomBtn: HTMLButtonElement;
        const sliderEle: HTMLElement = this.parent.element.querySelector('.e-ss-zoom-slider');
        if (sliderEle) {
            zoomSlider = getComponent(sliderEle, 'slider');
        }
        const zoomEle: HTMLButtonElement = this.parent.element.querySelector('.e-ss-zoom-val');
        if (zoomEle) {
            zoomBtn = zoomEle;
        }
        this.updateZoomElements((sheet && sheet.zoomFactor ? sheet.zoomFactor : 1) * 100, zoomBtn, zoomSlider);
    }

    private showZoomDialog(): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const dialogInst: Dialog = this.parent.serviceLocator.getService(dialog) as Dialog;
        dialogInst.show({
            width: 300, showCloseIcon: true, isModal: true,
            cssClass: 'e-zoom-dlg', enableRtl: this.parent.enableRtl,
            header: l10n.getConstant('Zoom'),
            beforeOpen: (args: DialogBeforeOpenEventArgs): void => {
                const eventArgs: DialogBeforeOpenEventArgs = {
                    dialogName: 'ZoomDialog',
                    element: args.element, target: args.target, cancel: args.cancel
                };
                this.parent.trigger('dialogBeforeOpen', eventArgs);
                if (!eventArgs.cancel) {
                    dialogInst.dialogInstance.content = this.getZoomDialog(l10n);
                    dialogInst.dialogInstance.dataBind();
                    focus(this.parent.element);
                } else {
                    args.cancel = true;
                }
            },
            buttons: [{
                buttonModel: { content: l10n.getConstant('Ok'), isPrimary: true },
                click: (): void => {
                    const radios: HTMLInputElement[] = [].slice.call(dialogInst.dialogInstance.element.querySelectorAll('input[type="radio"]'));
                    const customRadio: HTMLInputElement = radios.find((r: HTMLInputElement) => r.value === 'Custom');
                    const fitRadio: HTMLInputElement = radios.find((r: HTMLInputElement) => r.value === 'Fit selection');
                    const customInput: HTMLInputElement = dialogInst.dialogInstance.element.querySelector('.e-zoom-custom-input') as HTMLInputElement;
                    if (customRadio && customRadio.checked && customInput) {
                        const numericTextBox: NumericTextBox = getComponent(customInput, 'numerictextbox') as NumericTextBox;
                        const customVal: string = numericTextBox ? (numericTextBox.value || '').toString() : customInput.value;
                        const zoomVal: number = this.validateZoomValue(customVal);
                        if (zoomVal < 0) {
                            dialogInst.hide();
                            return;
                        }
                        this.updateZoomFactor(zoomVal);
                    } else if (fitRadio && fitRadio.checked) {
                        this.parent.notify(setZoom, { fitToSelection: true, isAction: true });
                    } else {
                        const selectedRadio: HTMLInputElement = radios.find((r: HTMLInputElement) => r.checked);
                        if (selectedRadio && selectedRadio.value) {
                            const zoomVal: number = parseInt(selectedRadio.value.replace('%', ''), 10);
                            this.updateZoomFactor(zoomVal);
                        }
                    }
                    dialogInst.hide();
                }
            }]
        });
    }

    private scrollToSelection(address: string): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const selectedRanges: string[] = (address || sheet.selectedRange || 'A1').split(' ');
        let startRow: number = -1;
        let endRow: number = -1;
        let startCol: number = -1;
        let endCol: number = -1;
        for (let i: number = 0; i < selectedRanges.length; i++) {
            if (selectedRanges[i as number]) {
                const range: number[] = getSwapRange(getRangeIndexes(selectedRanges[i as number]));
                if (range && range.length >= 4) {
                    startRow = startRow === -1 ? range[0] : Math.min(startRow, range[0]);
                    startCol = startCol === -1 ? range[1] : Math.min(startCol, range[1]);
                    endRow = endRow === -1 ? range[2] : Math.max(endRow, range[2]);
                    endCol = endCol === -1 ? range[3] : Math.max(endCol, range[3]);
                }
            }
        }
        if (startRow === -1) { startRow = 0; endRow = 0; }
        if (startCol === -1) { startCol = 0; endCol = 0; }
        const frozenRow: number = this.parent.frozenRowCount(sheet);
        const frozenCol: number = this.parent.frozenColCount(sheet);
        const zoomFactor: number = this.parent.viewport.zoomFactor || 1;
        const selTop: number = startRow <= frozenRow ? 0 : Math.round(getRowsHeight(sheet, frozenRow, startRow - 1) * zoomFactor);
        const selBottom: number = endRow < frozenRow ? 0 : Math.round(getRowsHeight(sheet, frozenRow, endRow) * zoomFactor);
        const mainContent: HTMLElement = this.parent.getMainContent() ? this.parent.getMainContent().parentElement as HTMLElement : null;
        if (mainContent && (selTop < mainContent.scrollTop || selBottom > mainContent.scrollTop + mainContent.clientHeight)) {
            mainContent.scrollTop = selTop;
        }
        const selLeft: number = startCol <= frozenCol ? 0 : Math.round(getColumnsWidth(sheet, frozenCol, startCol - 1) * zoomFactor);
        const selRight: number = endCol < frozenCol ? 0 : Math.round(getColumnsWidth(sheet, frozenCol, endCol) * zoomFactor);
        const scroller: HTMLElement = this.parent.element.getElementsByClassName('e-scroller')[0] as HTMLElement;
        if (scroller) {
            if (this.parent.enableRtl && this.parent.scrollModule) {
                const currentLeft: number = this.parent.scrollModule.initScrollValue - scroller.scrollLeft;
                if (selLeft < currentLeft || selRight > currentLeft + scroller.clientWidth) {
                    scroller.scrollLeft = selLeft === 0 ? this.parent.scrollModule.initScrollValue :
                        this.parent.scrollModule.initScrollValue - selLeft;
                }
            } else if (selLeft < scroller.scrollLeft || selRight > scroller.scrollLeft + scroller.clientWidth) {
                scroller.scrollLeft = selLeft;
            }
        }
    }
    private scrollToPosition(prevScrollTop: number, prevScrollLeft: number, cellAddr?: string): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const zoomFactor: number = this.parent.viewport.zoomFactor || 1;
        let modelTop: number = prevScrollTop;
        let modelLeft: number = prevScrollLeft;
        if (!modelTop && !modelLeft && cellAddr && cellAddr !== 'A1') {
            const cellIdx: number[] = getCellIndexes(cellAddr);
            const frozenRow: number = this.parent.frozenRowCount(sheet);
            const frozenCol: number = this.parent.frozenColCount(sheet);
            modelTop = cellIdx[0] < frozenRow ? 0 : getRowsHeight(sheet, frozenRow, cellIdx[0] - 1);
            modelLeft = cellIdx[1] < frozenCol ? 0 : getColumnsWidth(sheet, frozenCol, cellIdx[1] - 1);
        }
        const mainContent: HTMLElement = this.parent.getMainContent() ? this.parent.getMainContent().parentElement as HTMLElement : null;
        if (mainContent && modelTop) {
            mainContent.scrollTop = Math.round(modelTop * zoomFactor);
        }
        const scroller: HTMLElement = this.parent.element.getElementsByClassName('e-scroller')[0] as HTMLElement;
        if (scroller && modelLeft) {
            const physicalLeft: number = this.parent.enableRtl && this.parent.scrollModule ?
                Math.round(this.parent.scrollModule.initScrollValue - (modelLeft * zoomFactor)) :
                Math.round(modelLeft * zoomFactor);
            scroller.scrollLeft = physicalLeft;
        }
    }

    private calcFitToSelection(): number {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const selectedRanges: string[] = (sheet.selectedRange || 'A1').split(' ');
        let minRow: number = -1;
        let maxRow: number = -1;
        let minCol: number = -1;
        let maxCol: number = -1;
        for (let i: number = 0; i < selectedRanges.length; i++) {
            const rangeStr: string = selectedRanges[i as number];
            if (rangeStr) {
                const range: number[] = getSwapRange(getRangeIndexes(rangeStr));
                if (range && range.length >= 4) {
                    minRow = minRow === -1 ? range[0] : Math.min(minRow, range[0]);
                    minCol = minCol === -1 ? range[1] : Math.min(minCol, range[1]);
                    maxRow = maxRow === -1 ? range[2] : Math.max(maxRow, range[2]);
                    maxCol = maxCol === -1 ? range[3] : Math.max(maxCol, range[3]);
                }
            }
        }
        if (minRow === -1 || minCol === -1) {
            return (sheet.zoomFactor || 1) * 100;
        }
        let totalWidth: number = getColumnsWidth(sheet, minCol, maxCol);
        let totalHeight: number = getRowsHeight(sheet, minRow, maxRow);
        const mainContent: HTMLElement = this.parent.getMainContent() ? this.parent.getMainContent().parentElement as HTMLElement : null;
        if (!mainContent || totalWidth <= 0 || totalHeight <= 0) {
            return 400;
        }
        let viewWidth: number = mainContent.clientWidth;
        let viewHeight: number = mainContent.clientHeight;
        const frozenRow: number = this.parent.frozenRowCount(sheet);
        const frozenCol: number = this.parent.frozenColCount(sheet);
        if (minCol >= frozenCol && frozenCol > 0) {
            totalWidth += getColumnsWidth(sheet, 0, frozenCol - 1);
        }
        if (sheet.showHeaders && this.parent.sheetModule) {
            totalWidth += this.parent.sheetModule.getRowHeaderWidth(sheet);
        }
        if (minRow >= frozenRow && frozenRow > 0) {
            totalHeight += getRowsHeight(sheet, 0, frozenRow - 1);
        }
        const scrollSize: number = this.parent.sheetModule ? this.parent.sheetModule.getScrollSize() : 0;
        if (scrollSize) {
            viewWidth -= scrollSize;
            if (this.parent.allowScrolling) {
                viewHeight -= scrollSize;
            }
        }
        const margin: number = 8;
        const availableWidth: number = Math.max(viewWidth - margin, 1);
        const availableHeight: number = Math.max(viewHeight - margin, 1);
        const zoomX: number = availableWidth / totalWidth;
        const zoomY: number = availableHeight / totalHeight;
        let zoomFactor: number = Math.floor(Math.min(zoomX, zoomY) * 100);
        if (zoomFactor < 25) { zoomFactor = 25; }
        if (zoomFactor > 400) { zoomFactor = 400; }
        return zoomFactor;
    }

    private getZoomDialog(l10n: L10n): HTMLElement {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const currentZoomVal: number = (sheet.zoomFactor || 1) * 100;
        const dlgContent: HTMLElement = this.parent.createElement('div', { className: 'e-zoom-dlg-content' });
        const magLabel: HTMLElement = this.parent.createElement('div', {
            className: 'e-zoom-mag-label',
            innerHTML: l10n.getConstant('Magnification')
        });
        dlgContent.appendChild(magLabel);
        const wrapDiv: HTMLElement = this.parent.createElement('div', { className: 'e-zoom-options' });
        const predefinedZooms: string[] = ['200%', '100%', '75%', '50%', '25%'];
        predefinedZooms.forEach((zoom: string) => {
            const radioWrap: HTMLElement = this.parent.createElement('div', { className: 'e-zoom-radio-wrap' });
            const radioEle: HTMLInputElement = this.parent.createElement('input', { attrs: { type: 'radio', name: 'zoomOptions', value: zoom } }) as HTMLInputElement;
            radioWrap.appendChild(radioEle);
            const radioBtn: RadioButton = new RadioButton({ label: zoom, value: zoom, checked: currentZoomVal + '%' === zoom });
            radioBtn.createElement = this.parent.createElement;
            radioBtn.appendTo(radioEle);
            wrapDiv.appendChild(radioWrap);
        });
        const fitRadioWrap: HTMLElement = this.parent.createElement('div', { className: 'e-zoom-radio-wrap' });
        const fitRadioEle: HTMLInputElement = this.parent.createElement('input', { attrs: { type: 'radio', name: 'zoomOptions', value: 'Fit selection' } }) as HTMLInputElement;
        fitRadioWrap.appendChild(fitRadioEle);
        const fitRadioBtn: RadioButton = new RadioButton({ label: l10n.getConstant('FitSelection'), value: 'Fit selection' });
        fitRadioBtn.createElement = this.parent.createElement;
        fitRadioBtn.appendTo(fitRadioEle);
        wrapDiv.appendChild(fitRadioWrap);
        const customWrap: HTMLElement = this.parent.createElement('div', { className: 'e-custom-zoom-wrap' });
        const customRadioEle: HTMLInputElement = this.parent.createElement('input', { attrs: { type: 'radio', name: 'zoomOptions', value: 'Custom' } }) as HTMLInputElement;
        customWrap.appendChild(customRadioEle);
        const inputWrap: HTMLElement = this.parent.createElement('div', { className: 'e-zoom-input-wrap' });
        const customInputEle: HTMLInputElement = this.parent.createElement('input', {
            className: 'e-zoom-custom-input',
            attrs: { type: 'text' }
        }) as HTMLInputElement;
        const numericTextBox: NumericTextBox = new NumericTextBox({
            value: currentZoomVal,
            format: '###',
            min: 25,
            max: 400,
            showSpinButton: false
        });
        const customRadioBtn: RadioButton = new RadioButton({
            label: l10n.getConstant('Custom') + ':', value: 'Custom', checked: predefinedZooms.indexOf(currentZoomVal + '%') === -1,
            change: (args: RadioChangeArgs) => {
                if (args.value === 'Custom' && numericTextBox.element) {
                    numericTextBox.element.focus();
                }
            }
        });
        customRadioBtn.createElement = this.parent.createElement;
        customRadioBtn.appendTo(customRadioEle);
        inputWrap.appendChild(customInputEle);
        numericTextBox.createElement = this.parent.createElement;
        numericTextBox.appendTo(customInputEle);
        numericTextBox.element.addEventListener('focus', () => {
            if (!customRadioBtn.checked) {
                customRadioBtn.checked = true;
            }
        });
        const percentLabel: HTMLElement = this.parent.createElement('span', { className: 'e-zoom-percent-label', innerHTML: '%' });
        inputWrap.appendChild(percentLabel);
        customWrap.appendChild(inputWrap);
        wrapDiv.appendChild(customWrap);
        dlgContent.appendChild(wrapDiv);
        return dlgContent;
    }

    private adjustZoomLayout(args?: { isResize: boolean }): void {
        if (args && args.isResize) {
            if (Browser.isDevice) {
                this.toggleSlider('none');
                return;
            }
            const panel: HTMLElement = document.getElementById(this.parent.element.id + '_sheet_tab_panel');
            if (!panel) { return; }
            if (panel && panel.offsetWidth < 600) {
                this.toggleSlider('none');
            } else {
                this.toggleSlider('');
            }
        }
    }

    private toggleSlider(display: string): void {
        const sliderEle: HTMLElement = this.parent.element.querySelector('.e-ss-zoom-slider') as HTMLElement;
        if (sliderEle) {
            sliderEle.parentElement.style.display = display;
        }
        const zoomBtns: HTMLElement[] = [].slice.call(this.parent.element.getElementsByClassName('e-zoom-btn'));
        zoomBtns.forEach((zoomBtn: HTMLElement) => {
            zoomBtn.style.display = display;
        });
    }

    private addEventListener(): void {
        this.parent.on(setZoom, this.setZoomHandler, this);
        this.parent.on(zoomDlg, this.showZoomDialog, this);
        this.parent.on(sheetTabsCreated, this.createZoomElements, this);
        this.parent.on(contentLoaded, this.sheetSwitchHandler, this);
        this.parent.on(refreshSheetTabs, this.adjustZoomLayout, this);
        this.parent.on(spreadsheetDestroyed, this.destroyZoomContainer, this);
    }

    private removeEventListener(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(setZoom, this.setZoomHandler);
            this.parent.off(zoomDlg, this.showZoomDialog);
            this.parent.off(sheetTabsCreated, this.createZoomElements);
            this.parent.off(contentLoaded, this.sheetSwitchHandler);
            this.parent.off(refreshSheetTabs, this.adjustZoomLayout);
            this.parent.off(spreadsheetDestroyed, this.destroyZoomContainer);
        }
    }
    /**
     * For internal use only - Get the module name.
     *
     * @returns {string} - Returns the module name.
     * @private
     */
    protected getModuleName(): string {
        return 'zoom';
    }
    private destroyZoomContainer(): void {
        destroyComponent(this.parent.element.querySelector('.e-ss-zoom-slider'), 'slider');
        const zoomBtns: HTMLElement[] = [].slice.call(this.parent.element.getElementsByClassName('e-zoom-btn'));
        while (zoomBtns.length) {
            remove(zoomBtns[0]);
            zoomBtns.shift();
        }
        const zoomContainer: HTMLElement = this.parent.element.querySelector('.e-zoom-container');
        if (zoomContainer) {
            remove(zoomContainer);
        }
    }
    /**
     * Removes the added event handlers and clears the internal properties of Zoom module.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.removeEventListener();
        this.destroyZoomContainer();
        this.parent = null;
    }
}
