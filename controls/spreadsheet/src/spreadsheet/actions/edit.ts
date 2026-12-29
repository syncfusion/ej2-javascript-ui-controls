import { Spreadsheet, DialogBeforeOpenEventArgs } from '../index';
import { EventHandler, KeyboardEventArgs, Browser, closest, isUndefined, isNullOrUndefined, select, detach, getComponent } from '@syncfusion/ej2-base';
import { getRangeIndexes, getRangeFromAddress, getIndexesFromAddress, getRangeAddress, isSingleCell, getCellAddress } from '../../workbook/common/address';
import { keyDown, editOperation, clearCopy, enableToolbarItems, completeAction, setUndoRedo, applyEditAction, collaborativeEditPresence, textOverflow, deleteShape, renderRichText } from '../common/index';
import { formulaBarOperation, formulaOperation, setActionData, keyUp, getCellPosition, deleteImage, focus, isLockedCells, isNavigationKey } from '../common/index';
import { workbookEditOperation, getFormattedBarText, getFormattedCellObject, wrapEvent, isValidation, activeCellMergedRange, activeCellChanged, getUniqueRange, getSortRange, removeUniquecol, removeSortcol, checkUniqueRange, checkSortRange, reApplyFormula, refreshChart, mergedRange } from '../../workbook/common/event';
import { CellModel, SheetModel, getSheetName, getSheetIndex, getCell, getColumn, ColumnModel, getRowsHeight, getColumnsWidth, Workbook, checkColumnValidation, setCell, Sheet } from '../../workbook/base/index';
import { getSheetNameFromAddress, getSheet, selectionComplete, isHiddenRow, isHiddenCol, applyCF, ApplyCFArgs, setVisibleMergeIndex, isReadOnlyCells, getTypeFromFormat } from '../../workbook/index';
import { beginAction, updateCell, CheckCellValidArgs, getAutoDetectFormatParser, NumberFormatArgs, isReadOnly, getViewportIndexes, getRow } from '../../workbook/index';
import { isRowSelected, isColumnSelected, isSheetReadOnly } from '../../workbook/index';
import { CellEditEventArgs, CellSaveEventArgs, ICellRenderer, hasTemplate, editAlert, FormulaBarEdit, getTextWidth, readonlyAlert, finiteAlert } from '../common/index';
import { getSwapRange, getCellIndexes, wrap as wrapText, checkIsFormula, isNumber, isLocked, MergeArgs, isCellReference, workbookFormulaOperation } from '../../workbook/index';
import { initiateFormulaReference, initiateCur, clearCellRef, addressHandle, clearRange, dialog, locale } from '../common/index';
import { editValue, initiateEdit, forRefSelRender, isFormulaBarEdit, deleteChart, activeSheetChanged, mouseDown } from '../common/index';
import { checkFormulaRef, getData, VisibleMergeIndexArgs, clearFormulaDependentCells, FontWeight, FontStyle } from '../../workbook/index';
import { CellStyleModel, VerticalAlign, refreshRibbonIcons, RichTextModel, TextDecoration, FontFamily, getColumnHeaderText } from '../../workbook/common/index';
import { L10n } from '@syncfusion/ej2-base';
import { Dialog } from '../services/dialog';
import { BeforeOpenEventArgs, Dialog as DialogComponent } from '@syncfusion/ej2-popups';

/**
 * The `Protect-Sheet` module is used to handle the Protecting functionalities in Spreadsheet.
 */
export class Edit {
    private parent: Spreadsheet;
    private pendingFormatted: { [key: string]: RichTextModel[] } = {};
    private editorElem: HTMLElement = null;
    private editCellData: IEditCellData = {};
    private isEdit: boolean = false;
    private isCellEdit: boolean = true;
    private isNewValueEdit: boolean = true;
    private isAltEnter: boolean = false;
    private curEndPos: number = null;
    private curStartPos: number = null;
    private endFormulaRef: boolean;
    private uniqueColl: string = '';
    private uniqueCell: boolean;
    private uniqueActCell: string = '';
    private sortColl: string = '';
    private sortCell: boolean;
    private sortActCell: string = '';
    private isSpill: boolean = false;
    private tapedTwice: boolean;
    private keyCodes: { [key: string]: number } = {
        BACKSPACE: 8,
        SPACE: 32,
        TAB: 9,
        DELETE: 46,
        ESC: 27,
        ENTER: 13,
        FIRSTALPHABET: 65,
        LASTALPHABET: 90,
        FIRSTNUMBER: 48,
        LASTNUMBER: 59,
        FIRSTNUMPAD: 96,
        LASTNUMPAD: 111,
        SYMBOLSETONESTART: 186,
        SYMBOLSETONEEND: 192,
        SYMBOLSETTWOSTART: 219,
        SYMBOLSETTWOEND: 222,
        FIREFOXEQUALPLUS: 61,
        FIREFOXMINUS: 173,
        F2: 113
    };
    private formulaErrorStrings: string[] = [
        'mismatched parentheses',
        'requires 3 arguments',
        'improper formula',
        'empty expression',
        'mismatched string quotes',
        'wrong number of arguments',
        'invalid arguments'
    ];

    /**
     * Constructor for edit module in Spreadsheet.
     *
     * @param {Spreadsheet} parent - Constructor for edit module in Spreadsheet.
     * @private
     */
    constructor(parent: Spreadsheet) {
        this.parent = parent;
        this.addEventListener();
        //Spreadsheet.Inject(WorkbookEdit);
    }

    /**
     * To destroy the edit module.
     *
     * @returns {void} - To destroy the edit module.
     * @hidden
     */
    public destroy(): void {
        if (this.isEdit) {
            this.cancelEdit(true, false);
        }
        this.removeEventListener();
        this.editorElem = null;
        if (this.formulaErrorStrings) { this.formulaErrorStrings = []; }
        if (this.editCellData) { this.editCellData = {}; }
        if (this.keyCodes) { this.keyCodes = {}; }
        this.isCellEdit = null;
        this.isAltEnter = null;
        this.isEdit = null;
        this.isNewValueEdit = null;
        this.isSpill = null;
        this.parent = null;
    }

    private addEventListener(): void {
        if (Browser.isDevice && Browser.info.name === 'safari' && (Browser.isIos || Browser.isIos7)) {
            EventHandler.add(this.parent.element, 'touchend', this.tapHandler, this);
        } else {
            EventHandler.add(this.parent.element, 'dblclick', this.dblClickHandler, this);
        }
        this.parent.on(mouseDown, this.mouseDownHandler, this);
        this.parent.on(keyUp, this.keyUpHandler, this);
        this.parent.on(keyDown, this.keyDownHandler, this);
        this.parent.on(editOperation, this.performEditOperation, this);
        this.parent.on(initiateCur, this.initiateCurPosition, this);
        this.parent.on(editValue, this.updateFormulaBarValue, this);
        this.parent.on(addressHandle, this.addressHandler, this);
        this.parent.on(initiateEdit, this.initiateRefSelection, this);
        this.parent.on(forRefSelRender, this.refSelectionRender, this);
        this.parent.on(checkUniqueRange, this.checkUniqueRange, this);
        this.parent.on(checkSortRange, this.checkSortRange, this);
        this.parent.on(reApplyFormula, this.reApplyFormula, this);
        this.parent.on(activeSheetChanged, this.sheetChangeHandler, this);
        this.parent.on(readonlyAlert, this.readOnlyAlertHandler, this);
        this.parent.on(finiteAlert, this.finiteAlertHandler, this);
        this.parent.on(applyEditAction, this.applyEditAction, this);
        this.parent.on(renderRichText, this.renderRichTextHandler, this);
        // IME candidate selection on mobile (e.g. on-screen keyboards)
        EventHandler.add(this.parent.element, 'compositionend', this.imeCompositionEndHandler, this);
    }

    private removeEventListener(): void {
        if (Browser.isDevice && Browser.info.name === 'safari' && (Browser.isIos || Browser.isIos7)) {
            EventHandler.remove(this.parent.element, 'touchend', this.tapHandler);
        } else {
            EventHandler.remove(this.parent.element, 'dblclick', this.dblClickHandler);
        }
        if (!this.parent.isDestroyed) {
            this.parent.off(mouseDown, this.mouseDownHandler);
            this.parent.off(keyUp, this.keyUpHandler);
            this.parent.off(keyDown, this.keyDownHandler);
            this.parent.off(editOperation, this.performEditOperation);
            this.parent.off(initiateCur, this.initiateCurPosition);
            this.parent.off(editValue, this.updateFormulaBarValue);
            this.parent.off(addressHandle, this.addressHandler);
            this.parent.off(initiateEdit, this.initiateRefSelection);
            this.parent.off(forRefSelRender, this.refSelectionRender);
            this.parent.off(checkUniqueRange, this.checkUniqueRange);
            this.parent.off(checkSortRange, this.checkSortRange);
            this.parent.off(reApplyFormula, this.reApplyFormula);
            this.parent.off(activeSheetChanged, this.sheetChangeHandler);
            this.parent.off(readonlyAlert, this.readOnlyAlertHandler);
            this.parent.off(finiteAlert, this.finiteAlertHandler);
            this.parent.off(applyEditAction, this.applyEditAction);
            this.parent.off(renderRichText, this.renderRichTextHandler);
        }
        EventHandler.remove(this.parent.element, 'compositionend', this.imeCompositionEndHandler);
    }

    private getImeEditorTarget(target: EventTarget): HTMLElement | HTMLTextAreaElement | null {
        const targetEle: Element = target as Element;
        if (!targetEle) { return null; }
        const formulaBar: HTMLTextAreaElement = this.parent.element.querySelector('.e-formula-bar') as HTMLTextAreaElement;
        if (formulaBar) {
            const clickedFormulaBar: HTMLTextAreaElement = closest(targetEle, '.e-formula-bar') as HTMLTextAreaElement;
            if (clickedFormulaBar && (formulaBar.contains(clickedFormulaBar) || formulaBar === clickedFormulaBar)) {
                return formulaBar;
            }
        }
        const editEle: HTMLElement = this.getEditElement(this.parent.getActiveSheet()) as HTMLElement;
        if (editEle) {
            const clickedEdit: HTMLElement = closest(targetEle, '.e-spreadsheet-edit') as HTMLElement;
            if (clickedEdit && (editEle.contains(clickedEdit) || editEle === clickedEdit)) {
                return editEle;
            }
        }
        return null;
    }

    private syncEditModelFromEditor(target: HTMLElement | HTMLTextAreaElement | null): void {
        if (!this.parent) {
            return;
        }
        const fromFormulaBar: boolean = !!(target && target.classList && target.classList.contains('e-formula-bar'));
        const newValue: string = fromFormulaBar ? (target as HTMLTextAreaElement).value
            : (target as HTMLElement).textContent;
        if (newValue !== this.editCellData.value) {
            this.refreshEditor(newValue, !fromFormulaBar, fromFormulaBar, false, false);
        }
    }

    private imeCompositionEndHandler(e: CompositionEvent): void {
        if (!this.isEdit) {
            return;
        }
        const target: HTMLElement = this.getImeEditorTarget(e.target);
        if (!target) {
            return;
        }
        this.syncEditModelFromEditor(target);
    }

    private selectionChangeHandler(): void {
        if (!this.isEdit) { return; }
        const editorElem: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
        if (!editorElem) { return; }
        const sel: Selection = document.getSelection();
        if (!sel || !sel.anchorNode) { return; }
        const anchorNode: Node = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentNode : sel.anchorNode;
        if (anchorNode && (editorElem === anchorNode || editorElem.contains(anchorNode))) {
            this.parent.notify(refreshRibbonIcons, null);
        }
    }

    /**
     * Get the module name.
     *
     * @returns {string} - Get the module name.
     * @private
     */
    public getModuleName(): string {
        return 'edit';
    }

    private performEditOperation(args: { [key: string]: Object }): void {
        const action: string = <string>args.action;
        switch (action) {
        case 'storeRichText': {
            const richText: RichTextModel[] = args.richText as RichTextModel[];
            if (args.address && richText && richText.length) {
                let address: string = <string>args.address;
                if (address.indexOf('!') === -1) {
                    const sheetName: string = getSheetName(this.parent, this.parent.activeSheetIndex);
                    address = sheetName + '!' + address;
                }
                this.pendingFormatted[address as string] = richText;
            }
            break;
        }
        case 'renderEditor':
            this.renderEditor();
            if (args.initLoad && Browser.isDevice && Browser.info.name === 'safari' && (Browser.isIos || Browser.isIos7)) {
                const focusEditEle: HTMLElement = this.parent.createElement(
                    'div', { className: 'e-ss-focus-edit', attrs: { 'contentEditable': 'true', 'inputmode': 'none', 'tabindex': '-1' } });
                const sheetPanel: HTMLElement = this.parent.element.querySelector('.e-sheet-panel');
                if (sheetPanel) {
                    sheetPanel.style.position = 'relative';
                    sheetPanel.appendChild(focusEditEle);
                }
                this.parent.element.onfocus = () => {
                    focus(focusEditEle);
                };
            }
            break;
        case 'refreshEditor':
            this.refreshEditor(
                <string>args.value, <boolean>args.refreshFormulaBar, <boolean>args.refreshEditorElem,
                <boolean>args.isAppend, <boolean>args.trigEvent);
            if (args.refreshCurPos) {
                this.setCursorPosition();
            }
            break;
        case 'startEdit':
            if (!this.isEdit) {
                this.isNewValueEdit = <boolean>args.isNewValueEdit;
                this.startEdit(<string>args.address, <string>args.value, <boolean>args.refreshCurPos);
            } else {
                const isEdit: boolean = false;
                const arg: FormulaBarEdit = { isEdit: isEdit };
                this.parent.notify(isFormulaBarEdit, arg);
                if (arg.isEdit) {
                    this.isNewValueEdit = <boolean>args.isNewValueEdit;
                    this.startEdit(<string>args.address, <string>args.value, <boolean>args.refreshCurPos);
                }
            }
            break;
        case 'endEdit':
            if (this.isEdit) {
                this.endEdit(<boolean>args.refreshFormulaBar, null, <boolean>args.isPublic);
            }
            break;
        case 'cancelEdit':
            if (this.isEdit) {
                this.cancelEdit(<boolean>args.refreshFormulaBar);
            }
            break;
        case 'getCurrentEditValue':
            args.editedValue = this.editCellData.value;
            args.editSheetIndex = this.editCellData.sheetIndex;
            if (args.endFormulaRef !== undefined) { args.endFormulaRef = this.endFormulaRef; }
            break;
        case 'refreshDependentCellValue':
            this.refreshDependentCellValue(<number>args.rowIdx, <number>args.colIdx, <boolean>args.modelUpdateOnly);
            break;
        case 'getElement':
            args.element = this.getEditElement(this.parent.getActiveSheet());
            break;
        case 'richTextFormat':
            this.richTextFormat(args);
            break;
        case 'focusEditorElem':
            this.editorElem.focus();
            break;
        case 'getCurrentEditSheetIdx':
            args.sheetIndex = this.editCellData.sheetIndex;
            break;
        }
    }

    private keyUpHandler(e: KeyboardEventArgs): void {
        if (this.isEdit) {
            const editElement: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
            if (e.altKey && e.keyCode === 13) {
                if ((e.target as HTMLElement).classList.contains('e-formula-bar')) {
                    this.positionEditor(true);
                } else {
                    editElement.focus();
                    this.altEnter();
                }
                this.isAltEnter = true;
            } else {
                const lastNode: Node = editElement.lastChild;
                if (lastNode && lastNode.nodeType === Node.TEXT_NODE) {
                    let value: string = lastNode.nodeValue || '';
                    if (value.indexOf('\u200B') !== -1) {
                        value = value.replace(/\u200B/g, '');
                        if (value.length === 0) {
                            editElement.removeChild(lastNode);
                        } else {
                            lastNode.nodeValue = value;
                            this.setCursorPosition();
                        }
                    }
                }
                if (this.isCellEdit && this.editCellData.value !== editElement.textContent && e.keyCode !== 16 && (!e.shiftKey ||
                    (e.shiftKey && !isNavigationKey(e.keyCode)))) {
                    this.refreshEditor(editElement.textContent, this.isCellEdit);
                }
            }
            const isFormulaEdit: boolean = checkIsFormula(this.editCellData.value, true);
            if (isFormulaEdit && (!e || (e.keyCode !== 16 && e.keyCode !== 17 && (!e.shiftKey || !isNavigationKey(e.keyCode))))) {
                this.updateFormulaReference(editElement);
                if (this.endFormulaRef) {
                    const curOffset: { start?: number, end?: number } = this.getCurPosition();
                    const validCharacters: string[] = ['+', '-', '*', '/', this.parent.listSeparator, '(', '=', '&', ':'];
                    if (curOffset.end && validCharacters.indexOf(this.editCellData.value[curOffset.end - 1]) > -1) {
                        this.endFormulaRef = false;
                    }
                }
            }
        }
    }

    private updateFormulaReference(editElement: HTMLElement): void {
        this.removeRefIndicator();
        if (this.editCellData.value !== editElement.textContent) { this.refreshEditor(editElement.textContent, true); }
        const sheetIdx: number = this.editCellData.sheetIndex;
        const editValue: string = this.editCellData.value;
        this.parent.notify(initiateFormulaReference, { range: editValue, formulaSheetIdx: sheetIdx });
    }

    private keyDownHandler(e: KeyboardEventArgs): void | boolean {
        const trgtElem: HTMLElement = <HTMLElement>e.target;
        if (this.parent.isShapeTextEdit) {
            const shapeEditor: HTMLElement = trgtElem;
            if (shapeEditor.classList.contains('e-ss-textbox-content')) {
                this.updateShapeRichText(shapeEditor);
            }
            return;
        }
        const keyCode: number = e.keyCode;
        const sheet: SheetModel = this.parent.getActiveSheet();
        const actCell: number[] = getCellIndexes(sheet.activeCell);
        const cell: CellModel = getCell(actCell[0], actCell[1], sheet, false, true);
        const isKeyboardShortcut: boolean = this.parent.enableKeyboardShortcut;
        if (!closest(trgtElem, '.e-spreadsheet .e-dialog')) {
            if (!sheet.isProtected || trgtElem.classList.contains('e-sheet-rename') || !isLocked(cell, getColumn(sheet, actCell[1])) || ((trgtElem.classList.contains('e-formula-bar') || trgtElem.classList.contains('e-combobox') || trgtElem.classList.contains('e-comment-input')) && !(trgtElem as HTMLTextAreaElement).disabled)) {
                if (this.isEdit) {
                    const editorElem: HTMLElement = this.getEditElement(sheet);
                    const isFormulaEdit: boolean = checkIsFormula(this.editCellData.value, true);
                    if (this.isCellEdit || (isFormulaEdit && this.editCellData.value !== editorElem.textContent && e.keyCode !== 16 &&
                        e.keyCode !== 17)) {
                        if (editorElem && editorElem.style.height !== 'auto') {
                            if (actCell[1] < this.parent.frozenColCount(sheet) && (!sheet.frozenRows || actCell[0] >=
                                this.parent.frozenRowCount(sheet))) {
                                if (getTextWidth(editorElem.textContent, cell.style, this.parent.cellStyle) > parseInt(
                                    editorElem.style.maxWidth, 10)) {
                                    editorElem.style.height = 'auto';
                                }
                            }
                            if (getTextWidth(editorElem.textContent, cell.style, this.parent.cellStyle) > parseInt(
                                editorElem.style.maxWidth, 10) - 5) { // 5 decreased for padding.
                                editorElem.style.height = 'auto';
                            }
                        }
                        if (actCell[0] < this.parent.frozenRowCount(sheet) && editorElem && !editorElem.style.overflow && getTextWidth(
                            editorElem.textContent, cell.style, this.parent.cellStyle) > parseInt(editorElem.style.maxWidth, 10)) {
                            editorElem.style.overflow = 'auto';
                        }
                        if (!e.shiftKey || (e.shiftKey && !isNavigationKey(e.keyCode))) {
                            this.refreshEditor(editorElem.textContent, this.isCellEdit, false, false, false);
                        }
                    }
                    if (!e.altKey) {
                        switch (keyCode) {
                        case this.keyCodes.ENTER:
                            if (Browser.isWindows) {
                                e.preventDefault();
                            }
                            if (!isFormulaEdit) {
                                this.endEdit(false, e);
                            } else {
                                this.removeRefIndicator();
                                if (getSheet(this.parent, this.editCellData.sheetIndex).id === sheet.id) {
                                    this.endEdit(false, e);
                                } else {
                                    this.parent.goTo(this.editCellData.fullAddr);
                                    if (this.isEdit) {
                                        this.endEdit(false, e);
                                    }
                                }
                            }
                            break;
                        case this.keyCodes.TAB:
                            if (!this.hasFormulaSuggSelected()) { this.endEdit(false, e); }
                            break;
                        case this.keyCodes.ESC:
                            this.cancelEdit(true, true, e);
                            this.removeRefIndicator();
                            break;
                        }
                    }
                } else if (trgtElem.classList.contains('e-spreadsheet') || (closest(trgtElem, '.e-sheet-panel') &&
                    (!trgtElem.classList.contains('e-comment-input') && !trgtElem.classList.contains('e-assist-textarea')))) {
                    if (keyCode === 13 && trgtElem.contentEditable === 'true') {
                        e.preventDefault();
                    }
                    const key: string = String.fromCharCode(keyCode);
                    const isAlphabet: boolean = (keyCode >= this.keyCodes.FIRSTALPHABET && keyCode <= this.keyCodes.LASTALPHABET) ||
                        (key.toLowerCase() !== key.toUpperCase() && !(keyCode >= 112 && keyCode <= 123));
                    const isNumeric: boolean = (keyCode >= this.keyCodes.FIRSTNUMBER && keyCode <= this.keyCodes.LASTNUMBER);
                    const isNumpadKeys: boolean = (keyCode >= this.keyCodes.FIRSTNUMPAD && keyCode <= this.keyCodes.LASTNUMPAD);
                    let isSymbolkeys: boolean = (keyCode >= this.keyCodes.SYMBOLSETONESTART &&
                        keyCode <= this.keyCodes.SYMBOLSETONEEND);
                    if (!isSymbolkeys) {
                        isSymbolkeys = (keyCode >= this.keyCodes.SYMBOLSETTWOSTART && keyCode <= this.keyCodes.SYMBOLSETTWOEND);
                    }
                    const isFirefoxExceptionkeys: boolean = (keyCode === this.keyCodes.FIREFOXEQUALPLUS) ||
                        (keyCode === this.keyCodes.FIREFOXMINUS);
                    const isF2Edit: boolean = (!e.shiftKey && !e.ctrlKey && !e.metaKey && keyCode === this.keyCodes.F2) &&
                        isKeyboardShortcut;
                    const isBackSpace: boolean = keyCode === this.keyCodes.BACKSPACE && isKeyboardShortcut;
                    const isMacDelete: boolean = /(Macintosh|MacIntel|MacPPC|Mac68K|Mac|Mac OS|iPod|iPad)/i.test(navigator.userAgent) && isBackSpace;
                    const readonlyDialog: Element = this.parent.element.querySelector('.e-readonly-alert-dlg');
                    const overlayElements: HTMLCollection = this.parent.element.getElementsByClassName('e-ss-overlay-active');
                    if ((!e.ctrlKey && !e.metaKey && !e.altKey && (
                        (!e.shiftKey && keyCode === this.keyCodes.SPACE) || isAlphabet || isNumeric ||
                        isNumpadKeys || isSymbolkeys || (Browser.info.name === 'mozilla' && isFirefoxExceptionkeys)
                    )) || isF2Edit || isBackSpace) {
                        if (isF2Edit) { this.isNewValueEdit = false; }
                        if (!readonlyDialog) {
                            if ((isSheetReadOnly(this.parent) || isReadOnlyCells(this.parent)) && overlayElements.length === 0) {
                                this.parent.notify(readonlyAlert, null);
                            } else if (overlayElements.length) {
                                if (isBackSpace && !isMacDelete) {
                                    this.editingHandler('delete');
                                }
                            } else {
                                this.startEdit(null, null, true, true);
                                focus(this.getEditElement(sheet));
                            }
                        }
                    }
                    if ((keyCode === this.keyCodes.DELETE || isMacDelete) && isKeyboardShortcut) {
                        const islockcell: boolean = sheet.isProtected && isLockedCells(this.parent);
                        if (!readonlyDialog) {
                            if (islockcell) {
                                this.parent.notify(editAlert, null);
                            } else if ((isSheetReadOnly(this.parent) || isReadOnlyCells(this.parent)) && overlayElements.length === 0) {
                                this.parent.notify(readonlyAlert, null);
                            } else {
                                this.editingHandler('delete');
                                this.parent.notify(activeCellChanged, null);
                            }
                        }
                    }
                }

            } else if (((keyCode >= this.keyCodes.FIRSTALPHABET && keyCode <= this.keyCodes.LASTALPHABET) ||
                (keyCode >= this.keyCodes.FIRSTNUMBER && keyCode <= this.keyCodes.LASTNUMBER)
                || (keyCode === this.keyCodes.DELETE) || (keyCode === this.keyCodes.BACKSPACE) || (keyCode === this.keyCodes.SPACE)
                || (keyCode >= this.keyCodes.FIRSTNUMPAD && keyCode <= this.keyCodes.LASTNUMPAD) ||
                (keyCode >= this.keyCodes.SYMBOLSETONESTART && keyCode <= this.keyCodes.SYMBOLSETONEEND)
                || (keyCode >= 219 && keyCode <= 222) || (!e.shiftKey && !e.ctrlKey && !e.metaKey && keyCode === this.keyCodes.F2))
                && (keyCode !== 67) && (keyCode !== 89) && (keyCode !== 90)) {
                if (sheet.protectSettings.insertLink && keyCode === 75) {
                    return;
                }
                if (e.altKey && (keyCode === 65 || keyCode === 70 || keyCode === 72 || keyCode === 77
                    || keyCode === 78 || keyCode === 87)) {
                    return;
                }
                if (!e.ctrlKey && e.keyCode !== 70 && !this.parent.element.querySelector('.e-editAlert-dlg') &&
                    !trgtElem.parentElement.classList.contains('e-unprotectpwd-content') &&
                    !trgtElem.parentElement.classList.contains('e-password-content') &&
                    !trgtElem.parentElement.classList.contains('e-sheet-password-content') &&
                    !trgtElem.parentElement.classList.contains('e-unprotectsheetpwd-content') &&
                    !trgtElem.parentElement.classList.contains('e-reenterpwd-content')) {
                    this.parent.notify(editAlert, null);
                }
            }
        }
    }

    private renderEditor(): void {
        if (!this.editorElem || !select('#' + this.parent.element.id + '_edit', this.parent.element)) {
            const editor: HTMLElement = this.parent.createElement(
                'div', { id: this.parent.element.id + '_edit', className: 'e-spreadsheet-edit', attrs: { 'contentEditable': 'true',
                    'role': 'textbox', 'spellcheck': 'false', 'aria-multiline': 'true' } });
            if (this.parent.element.getElementsByClassName('e-spreadsheet-edit')[0]) {
                this.parent.element.getElementsByClassName('e-spreadsheet-edit')[0].remove();
            }
            const sheetContentElem: Element = this.parent.element.querySelector('.e-sheet-content');
            if (!sheetContentElem) {
                return;
            }
            sheetContentElem.appendChild(editor);
            this.editorElem = editor;
        }
        this.parent.notify(formulaOperation, { action: 'renderAutoComplete' });
    }

    private refreshEditor(
        value: string, refreshFormulaBar?: boolean, refreshEditorElem?: boolean, isAppend?: boolean,
        trigEvent: boolean = true, prevCellValue?: string): void {
        if (isAppend) {
            value = this.editCellData.value = this.editCellData.value + value;
        } else {
            this.editCellData.value = prevCellValue ? prevCellValue : value;
        }
        const editorElem: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
        if (refreshEditorElem && editorElem) {
            if (editorElem.querySelector('span')) {
                let runs: RichTextModel[] = this.serializeFormattedText(editorElem);
                runs = this.updateRunsFromText(runs, value);
                this.renderRuns(editorElem, runs);
            } else {
                editorElem.textContent = value;
            }
        }
        if (editorElem) {
            this.updateRichText(editorElem);
        }
        if (refreshFormulaBar) {
            this.parent.notify(
                formulaBarOperation, { action: 'refreshFormulabar', value: value });
        }
        if (this.parent.isEdit && editorElem && trigEvent && this.editCellData.value === editorElem.textContent) {
            if (this.triggerEvent('cellEditing').cancel) {
                this.cancelEdit(false, false, null, true);
            }
        }
        // if (this.editorElem.scrollHeight + 2 <= this.editCellData.element.offsetHeight) {
        //     this.editorElem.style.height = (this.editCellData.element.offsetHeight + 1) + 'px';
        // } else {
        //     this.editorElem.style.removeProperty('height');
        // }
    }

    private updateRunsFromText(runs: RichTextModel[], newText: string): RichTextModel[] {
        const flatText: string = runs.map((r: RichTextModel) => r.text).join('');
        if (flatText === newText) {
            return runs.map((r: RichTextModel) => ({ text: r.text, style: r.style ? { ...(r.style as CellStyleModel) } : {} }));
        }
        const runLengths: number[] = runs.map((r: RichTextModel) => r.text ? r.text.length : 0);
        const cumLens: number[] = [];
        let acc: number = 0;
        for (let i: number = 0; i < runLengths.length; i++) { acc += runLengths[i as number]; cumLens.push(acc as number); }
        const origLen: number = flatText.length;
        const outputRuns: RichTextModel[] = runs.map((r: RichTextModel) => ({ text: '', style: r.style ? { ...(r.style as CellStyleModel) } : {} }));
        const getRunForCharIndex: (charIdx: number) => number = (charIdx: number): number => {
            for (let i: number = 0; i < cumLens.length; i++) {
                if (charIdx < cumLens[i as number]) { return i; }
            }
            return cumLens.length - 1;
        };
        let origPos: number = 0;
        for (let n: number = 0; n < newText.length; n++) {
            const chNew: string = newText[n as number] as string;
            const chOrig: string | null = origPos < origLen ? flatText[origPos as number] : null;
            if (chOrig !== null && chNew === chOrig) {
                const runIdx: number = getRunForCharIndex(origPos);
                outputRuns[runIdx as number].text += chNew as string;
                origPos++;
            } else {
                let runIdx: number;
                if (origPos === 0) {
                    runIdx = 0;
                } else {
                    runIdx = getRunForCharIndex(origPos - 1);
                }
                outputRuns[runIdx as number].text += chNew;
            }
        }
        return outputRuns.map((r: RichTextModel, idx: number) => ({
            text: r.text, style: runs[idx as number].style ? { ...(runs[idx as number].style as CellStyleModel) } : {}
        }));
    }

    private startEdit(address?: string, value?: string, refreshCurPos: boolean = true, preventFormulaReference?: boolean): void {
        if (this.parent.showSheetTabs) { this.parent.element.querySelector('.e-add-sheet-tab').setAttribute('disabled', 'true'); }
        const sheet: SheetModel = this.parent.getActiveSheet();
        const range: number[] = getCellIndexes(sheet.activeCell);
        const cell: CellModel = getCell(range[0], range[1], sheet, false, true);
        if (this.parent.calculationMode === 'Manual' && checkIsFormula(cell.formula)) {
            this.editCellData.prevFormulaValue = cell.value;
        }
        if (hasTemplate(this.parent as Workbook, range[0], range[1], this.parent.activeSheetIndex)) {
            const cellEle: HTMLTableCellElement = this.parent.getCell(range[0], range[1]) as HTMLTableCellElement;
            let isDelTemplate: boolean = false; const value: string = cellEle.innerHTML;
            if (cellEle) {
                if (value.indexOf('<') > -1 && value.indexOf('>') > -1 && value.indexOf('input') > -1) {
                    isDelTemplate = true;
                }
            }
            if (isDelTemplate) {
                return;
            }
        }
        const isMergedHiddenCell: boolean = this.updateEditCellDetail(address, value);
        this.initiateEditor(refreshCurPos, isMergedHiddenCell);
        this.positionEditor();
        this.parent.isEdit = this.isEdit = true;
        if (this.parent.enableCollaborativeEditing) {
            this.parent.notify(collaborativeEditPresence, { isEditing: true } );
        }
        this.parent.notify(clearCopy, null);
        this.parent.notify(enableToolbarItems, [{ enable: false }]);
        const editorElem: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
        if (Browser.isDevice && Browser.info.name === 'safari' && (Browser.isIos || Browser.isIos7)) {
            EventHandler.add(editorElem, 'paste', this.pasteHandler, this);
            const formulaBar: HTMLElement = this.parent.element.querySelector('.e-formula-bar');
            if (formulaBar) {
                EventHandler.add(formulaBar, 'paste', this.pasteHandler, this);
            }
        }
        EventHandler.add(document, 'selectionchange', this.selectionChangeHandler, this);
        EventHandler.add(editorElem, 'mouseup', this.selectionChangeHandler, this);
        if (cell.formula && !preventFormulaReference) {
            this.parent.notify(initiateFormulaReference, { range: cell.formula, formulaSheetIdx: this.editCellData.sheetIndex });
        }
    }

    private setCursorPosition(isStartEdit?: boolean): void {
        const elem: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
        if (elem.textContent.length) {
            const selection: Selection = document.getSelection();
            const range: Range = document.createRange();
            const lastNode: HTMLElement = elem.lastChild as HTMLElement;
            const isLastEle: boolean = lastNode && lastNode.nodeType === Node.ELEMENT_NODE;
            if (isStartEdit && isLastEle && (lastNode.classList.contains('e-vert-sub') || lastNode.classList.contains('e-vert-super'))) {
                const tn: Text = document.createTextNode('\u200B');
                elem.appendChild(tn);
                range.setStart(tn, 1);
                range.collapse(true);
            } else {
                const selectNode: Node = elem.lastChild;
                range.setStart(isLastEle ? selectNode.firstChild : selectNode, selectNode.textContent.length);
                range.collapse(true);
            }
            selection.removeAllRanges();
            selection.addRange(range);
        }
        elem.focus();
    }

    private hasFormulaSuggSelected(): boolean {
        const suggDdlElem: HTMLElement = document.getElementById(this.parent.element.id + '_ac_popup');
        return suggDdlElem && suggDdlElem.style.visibility === 'visible' &&
            suggDdlElem.querySelectorAll('.e-item-focus').length > 0;
    }

    private editingHandler(action: string): void {
        const pictureElements: HTMLCollection = document.getElementsByClassName('e-ss-overlay-active');
        const pictureLen: number = pictureElements.length; let isSpill: boolean;
        switch (action) {
        case 'delete':
            if (pictureLen > 0) {
                if (pictureElements[0].classList.contains('e-datavisualization-chart')) {
                    this.parent.notify(deleteChart, {
                        id: pictureElements[0].id, sheetIdx: this.parent.activeSheetIndex + 1
                    });
                } else if (pictureElements[0].classList.contains('e-ss-shape')) {
                    this.parent.notify(deleteShape, {
                        id: pictureElements[0].id,
                        sheetIdx: this.parent.activeSheetIndex + 1
                    });
                } else {
                    this.parent.notify(deleteImage, {
                        id: pictureElements[0].id, sheetIdx: this.parent.activeSheetIndex + 1
                    });
                }
            } else {
                const sheet: SheetModel = this.parent.getActiveSheet();
                const cellUpdateInfo: { hasUpdatedCell: boolean } = { hasUpdatedCell: false };
                let address: string = sheet.selectedRange;
                let range: number[] = getIndexesFromAddress(address);
                range = range[0] > range[2] || range[1] > range[3] ? getSwapRange(range) : range;
                address = getRangeAddress(range);
                const cellDeleteArgs: { address: string, cancel: boolean } = { address: sheet.name + '!' + address, cancel: false };
                const beginArgs: { action: string, eventArgs: { address: string, cancel: boolean }, skipReadOnly?: boolean } = {
                    action: 'cellDelete', eventArgs: cellDeleteArgs };
                this.parent.notify(beginAction, beginArgs);
                if (cellDeleteArgs.cancel) {
                    return;
                }
                if (!beginArgs.skipReadOnly && isReadOnlyCells(this.parent, range)) {
                    this.parent.notify(readonlyAlert, null);
                    return;
                }
                address = getRangeFromAddress(cellDeleteArgs.address); range = getRangeIndexes(address);
                clearRange(this.parent, range, this.parent.activeSheetIndex, cellUpdateInfo);
                this.parent.notify(selectionComplete, {});
                if (range[0] === 0 && range[1] === 0 && range[2] >= sheet.usedRange.rowIndex  && range[3] >= sheet.usedRange.colIndex) {
                    (this.parent as Workbook).setUsedRange(0, 0, sheet, false, true);
                }
                const uniqueArgs: { cellIdx: number[], isUnique: boolean } = { cellIdx: range, isUnique: false };
                const sortArgs: { cellIdx: number[], isSort: boolean } = { cellIdx: range, isSort: false };
                this.checkUniqueRange(uniqueArgs);
                this.checkSortRange(sortArgs);
                if (uniqueArgs.isUnique || sortArgs.isSort) {
                    const indexes: number[] = uniqueArgs.isUnique ? getRangeIndexes(this.uniqueColl) : getRangeIndexes(this.sortColl);
                    const cell: CellModel = getCell(indexes[0], indexes[1], this.parent.getActiveSheet());
                    if (cell && cell.value) {
                        isSpill = cell.value.toString().indexOf('#SPILL!') > - 1;
                    }
                }
                if ((uniqueArgs.isUnique && this.uniqueColl.split(':')[0] === address.split(':')[0]) ||
                    (sortArgs.isSort && this.sortColl.split(':')[0] === address.split(':')[0])) {
                    const index: number[] = getRangeIndexes(this.uniqueColl);
                    for (let i: number = index[0]; i <= index[2]; i++) {
                        for (let j: number = index[1]; j <= index[3]; j++) {
                            this.parent.updateCellInfo({ value: '', formula: '' }, getRangeAddress([i, j]), true);
                        }
                    }
                    if (uniqueArgs.isUnique) {
                        this.parent.notify(removeUniquecol, null);
                        this.uniqueColl = '';
                    }
                    if (sortArgs.isSort) {
                        this.parent.notify(removeSortcol, null);
                        this.sortColl = '';
                    }
                } else if (uniqueArgs.isUnique) {
                    const uniqueRange: number[] = getRangeIndexes(this.uniqueColl);
                    if (getCell(uniqueRange[0], uniqueRange[1], sheet).value === '#SPILL!') {
                        let skip: boolean = false;
                        for (let j: number = uniqueRange[0]; j <= uniqueRange[2]; j++) {
                            for (let k: number = uniqueRange[1]; k <= uniqueRange[3]; k++) {
                                const cell: CellModel = getCell(j, k, sheet);
                                if (j === uniqueRange[0] && k === uniqueRange[1]) {
                                    skip = false;
                                } else if (cell && !isNullOrUndefined(cell.value) && cell.value !== '') {
                                    skip = true;
                                }
                            }
                        }
                        if (!skip) { this.reApplyFormula({ isUnique: true }); }
                    }
                } else if (sortArgs.isSort) {
                    const sortRange: number[] = getRangeIndexes(this.sortColl);
                    if (getCell(sortRange[0], sortRange[1], sheet).value === '#SPILL!') {
                        let skip: boolean = false;
                        for (let j: number = sortRange[0]; j <= sortRange[2]; j++) {
                            for (let k: number = sortRange[1]; k <= sortRange[3]; k++) {
                                const cell: CellModel = getCell(j, k, sheet);
                                if (j === sortRange[0] && k === sortRange[1]) {
                                    skip = false;
                                } else if (cell && !isNullOrUndefined(cell.value) && cell.value !== '') {
                                    skip = true;
                                }
                            }
                        }
                        if (!skip) { this.reApplyFormula({ isSort: true }); }
                    }
                }
                if (uniqueArgs.isUnique || sortArgs.isSort) {
                    this.parent.notify(completeAction, { action: 'cellDelete',
                        eventArgs: { address: sheet.name + '!' + address, isSpill: isSpill }});
                } else if (cellUpdateInfo.hasUpdatedCell) {
                    this.parent.notify(completeAction, { action: 'cellDelete', eventArgs: { address: sheet.name + '!' + address }});
                }
            }
            break;
        }
    }
    private getCurPosition(): { start?: number, end?: number } {
        const cursorOffset: { start?: number, end?: number } = {};
        const selection: Selection = window.getSelection();
        const focusElem: Element = selection && (selection.focusNode as Element);
        if (focusElem && focusElem.classList && (
            focusElem.classList.contains('e-formula-bar-panel') || focusElem.classList.contains('e-formula-bar'))) {
            const formulaBar: HTMLTextAreaElement = focusElem.classList.contains('e-formula-bar')
                ? (focusElem as HTMLTextAreaElement)
                : (focusElem.getElementsByClassName('e-formula-bar e-css')[0] as HTMLTextAreaElement);
            if (formulaBar.value === this.editCellData.value) {
                cursorOffset.start = formulaBar.selectionStart;
                cursorOffset.end = formulaBar.selectionEnd;
            }
        } else if (this.getEditElement(this.parent.getActiveSheet()).textContent === this.editCellData.value) {
            cursorOffset.start = selection.anchorOffset;
            cursorOffset.end = selection.focusOffset;
            if (cursorOffset.start > cursorOffset.end) {
                const x: number = cursorOffset.start;
                cursorOffset.start = cursorOffset.end;
                cursorOffset.end = x;
            }
        }
        return cursorOffset;
    }
    private mouseDownHandler(e: MouseEvent & TouchEvent): void {
        if (!closest(e.target as Element, '.e-findtool-dlg') && !closest(e.target as Element, '.e-validation-error-dlg')) {
            if (this.isEdit) {
                const curOffset: { start?: number, end?: number } = this.getCurPosition();
                let selectionStart: number; let selectionEnd: number;
                if (curOffset.start) { this.curStartPos = selectionStart = curOffset.start; }
                if (curOffset.end) { this.curEndPos = selectionEnd = curOffset.end; }
                const trgtElem: HTMLElement = <HTMLElement>e.target;
                const sheet: SheetModel = this.parent.getActiveSheet();
                const formulaRefIndicator : HTMLElement = this.parent.element.querySelector('.e-formularef-indicator');
                this.isCellEdit = !!closest(trgtElem, '.e-spreadsheet-edit');
                let isFormula: boolean = checkIsFormula(this.editCellData.value, true);
                const editorElem: HTMLElement = this.getEditElement(sheet);
                if (editorElem) {
                    const lastNode: Node = editorElem.lastChild;
                    if (lastNode && lastNode.nodeType === Node.TEXT_NODE) {
                        let value: string = lastNode.nodeValue || '';
                        if (value.indexOf('\u200B') !== -1) {
                            value = value.replace(/\u200B/g, '');
                            if (value.length === 0) {
                                editorElem.removeChild(lastNode);
                            }
                        }
                    }
                }
                const validCharacters: string[] = ['+', '-', '*', '/', this.parent.listSeparator, '(', '=', '&', ':'];
                if (trgtElem.classList.contains('e-cell') || trgtElem.classList.contains('e-header-cell') ||
                    trgtElem.classList.contains('e-selectall') || closest(trgtElem, '.e-toolbar-item.e-active') || closest(trgtElem, '.e-table')) {
                    if (!isFormula || this.endFormulaRef) {
                        this.endFormulaRef = false;
                        this.endEdit(false, e);
                    } else {
                        const actCellIdx: number[] = getCellIndexes(sheet.activeCell);
                        const cell: CellModel = getCell(actCellIdx[0], actCellIdx[1], sheet);
                        const editorValue: string = document.activeElement.classList.contains('e-formula-bar') ?
                            (document.activeElement as HTMLTextAreaElement).value : editorElem.textContent;
                        if (this.editCellData.value === editorValue) {
                            if (selectionStart === selectionEnd) {
                                if (this.editCellData.sheetIndex !== getSheetIndex(this.parent, sheet.name)) {
                                    if (validCharacters.indexOf(editorValue.substring(selectionStart - 1, selectionStart)) === -1) {
                                        if (formulaRefIndicator) {
                                            formulaRefIndicator.parentElement.removeChild(formulaRefIndicator);
                                        }
                                        this.parent.goTo(this.editCellData.fullAddr);
                                        this.endEdit(false, e);
                                        return;
                                    }
                                } else if (validCharacters.indexOf(
                                    editorElem.textContent.substring(selectionStart - 1, selectionStart)) === -1) {
                                    if (formulaRefIndicator) {
                                        formulaRefIndicator.parentElement.removeChild(formulaRefIndicator);
                                    }
                                    this.endEdit(false, e);
                                    return;
                                }
                            } else if (validCharacters.indexOf(editorValue.substring(selectionStart - 1, selectionStart)) !== -1 &&
                                isCellReference(editorValue.substring(selectionStart, selectionEnd)) &&
                                editorValue.indexOf(':') !== selectionEnd) {
                                this.editCellData.value = editorValue.substring(0, selectionStart) +
                                    editorValue.substring(selectionEnd, editorValue.length);
                            }
                        }
                        if (!cell) {
                            return;
                        }
                        isFormula = cell.formula && (checkIsFormula(cell.formula) || (this.editCellData.value &&
                            this.editCellData.value.toString().indexOf('=') === 0));
                        if (isFormula && this.parent.isEdit) {
                            const curPos: number = selectionEnd;
                            if (this.editCellData.value.length === curPos) {
                                if (this.editCellData.value.substring(this.editCellData.value.length - 1) === ')' ||
                                    isNumber(this.editCellData.value.substring(this.editCellData.value.length - 1))) {
                                    if (formulaRefIndicator) {
                                        formulaRefIndicator.parentElement.removeChild(formulaRefIndicator);
                                    }
                                    this.endEdit(false, e);
                                }
                            } else if (this.editCellData.value === editorValue &&
                                validCharacters.indexOf(editorValue.substring(curPos - 1, curPos)) === -1) {
                                if (formulaRefIndicator) {
                                    formulaRefIndicator.parentElement.removeChild(formulaRefIndicator);
                                }
                                this.endEdit(false, e);
                            }
                        }
                    }
                } else {
                    if (isFormula && this.editCellData.value === editorElem.textContent && editorElem.textContent.indexOf('(') !==
                        editorElem.textContent.length - 1 && !this.isCellEdit && !trgtElem.classList.contains('e-formula-bar') &&
                        validCharacters.indexOf(this.editCellData.value.substring(selectionStart - 1, selectionStart)) === -1) {
                        if (getSheet(this.parent, this.editCellData.sheetIndex).id === sheet.id) {
                            const curPos: number = window.getSelection().focusOffset;
                            if (validCharacters.indexOf(editorElem.textContent.substring(curPos - 1, curPos)) === -1) {
                                if (formulaRefIndicator) {
                                    formulaRefIndicator.parentElement.removeChild(formulaRefIndicator);
                                }
                                this.parent.goTo(this.editCellData.fullAddr);
                                if (this.isEdit) {
                                    this.endEdit(false, e);
                                }
                                return;
                            }
                        }
                    }
                }
            }
        }
    }

    private pasteHandler(e: ClipboardEvent): void {
        setTimeout(() => {
            if (!this.isEdit) {
                return;
            }
            const pasteTarget: HTMLElement = this.getImeEditorTarget(e.target as HTMLElement);
            if (pasteTarget) {
                this.syncEditModelFromEditor(pasteTarget);
            }
        }, 0);
    }

    private tapHandler(e: TouchEvent): void {
        if (!this.tapedTwice) {
            this.tapedTwice = true;
            setTimeout((): void => {
                this.tapedTwice = false;
                if (!this.parent.isEdit && (e.target as Element).classList.contains('e-cell')) {
                    const focusEditEle: HTMLElement = this.parent.element.querySelector('.e-ss-focus-edit') as HTMLElement;
                    if (focusEditEle) {
                        focus(focusEditEle);
                    }
                }
            }, 300);
            return;
        }
        e.preventDefault();
        this.dblClickHandler(e);
    }

    private dblClickHandler(e: MouseEvent | TouchEvent): void {
        const trgt: HTMLElement = <HTMLElement>e.target;
        if (!closest(trgt, '.e-datavisualization-chart') && !trgt.classList.contains('e-ss-overlay') &&
            !trgt.classList.contains('e-autofill') &&
            (trgt.classList.contains('e-active-cell') || trgt.classList.contains('e-cell') || trgt.classList.contains('e-wrap-content') ||
            closest(trgt, '.e-sheet-content') || trgt.classList.contains('e-table'))) {
            const sheet: SheetModel = this.parent.getActiveSheet();
            const actCell: number[] = getCellIndexes(sheet.activeCell);
            const cell: CellModel = getCell(actCell[0], actCell[1], sheet, false, true);
            if (isSheetReadOnly(this.parent) || isReadOnly(cell, getColumn(sheet, actCell[1]), getRow(sheet, actCell[0]))) {
                this.parent.notify(readonlyAlert, null);
            } else if (!sheet.isProtected || !isLocked(cell, getColumn(sheet, actCell[1]))) {
                if (this.isEdit) {
                    if (!closest(trgt, '.e-spreadsheet-edit')) {
                        if (checkIsFormula(this.editCellData.value)) {
                            const sheetName: string = this.editCellData.fullAddr.substring(0, this.editCellData.fullAddr.lastIndexOf('!'));
                            if (this.parent.getActiveSheet().name === sheetName) {
                                this.endEdit();
                                this.removeRefIndicator();
                            }
                        } else {
                            this.endEdit();
                            this.removeRefIndicator();
                        }
                    }
                } else {
                    this.isNewValueEdit = false;
                    this.startEdit();
                    focus(this.getEditElement(sheet));
                }
            } else {
                this.parent.notify(editAlert, null);
            }
        }
    }

    private updateEditCellDetail(addr?: string, value?: string): boolean {
        let sheetIdx: number;
        let sheet: SheetModel; let isMergedHiddenCell: boolean;
        if (isNullOrUndefined(this.editCellData.sheetIndex)) {
            if (addr && addr.lastIndexOf('!') > -1) {
                sheetIdx = getSheetIndex(this.parent as Workbook, getSheetNameFromAddress(addr));
            } else {
                sheetIdx = this.parent.activeSheetIndex;
            }
        } else {
            sheetIdx = this.editCellData.sheetIndex;
        }
        if (!this.editCellData.addr) {
            sheet = getSheet(this.parent as Workbook, sheetIdx);
            if (addr) {
                addr = getRangeFromAddress(addr);
            } else {
                addr = sheet.activeCell;
            }
        } else if (checkIsFormula(this.editCellData.value, true)) {
            sheet = getSheet(this.parent as Workbook, sheetIdx);
            this.isNewValueEdit = false;
        }
        if (addr) {
            const range: number[] = getRangeIndexes(addr);
            let rowIdx: number = range[0];
            let colIdx: number = range[1];
            const model: CellModel = getCell(rowIdx, colIdx, sheet, false, true);
            if (model.colSpan > 1 || model.rowSpan > 1) {
                const mergeArgs: VisibleMergeIndexArgs = { sheet: sheet, cell: model, rowIdx: rowIdx, colIdx: colIdx };
                setVisibleMergeIndex(mergeArgs);
                rowIdx = mergeArgs.rowIdx; colIdx = mergeArgs.colIdx; isMergedHiddenCell = mergeArgs.isMergedHiddenCell;
            }
            const cellElem: HTMLElement = this.parent.getCell(rowIdx, colIdx);
            const cellPosition: { top: number, left: number } = getCellPosition(
                sheet, range, this.parent.frozenRowCount(sheet), this.parent.frozenColCount(sheet),
                this.parent.viewport.beforeFreezeHeight, this.parent.viewport.beforeFreezeWidth, this.parent.sheetModule.colGroupWidth);
            this.editCellData = {
                addr: addr,
                fullAddr: getSheetName(this.parent as Workbook, sheetIdx) + '!' + addr,
                rowIndex: rowIdx,
                colIndex: colIdx,
                sheetIndex: sheetIdx,
                element: cellElem,
                value: value || '',
                position: cellPosition,
                prevFormulaValue: this.editCellData.prevFormulaValue
            };
        }
        return isMergedHiddenCell;
    }

    private initiateEditor(refreshCurPos: boolean, isMergedHiddenCell: boolean): void {
        getData(this.parent, this.editCellData.fullAddr, false, isMergedHiddenCell).then((values: Map<string, CellModel>): void => {
            if (!this.parent) { return; }
            (values as Map<string, CellModel>).forEach((cell: CellModel): void => {
                let value: string;
                const updateEditValue: Function = (): void => {
                    const args: { [key: string]: CellModel | string | boolean } = { cell: cell, value: cell ? cell.value : '',
                        showFormattedText: this.editCellData.showFormattedText };
                    this.parent.notify(getFormattedBarText, args);
                    value = cell ? (cell.formula || <string>args.value) : '';
                    this.editCellData.oldValue = value;
                };
                updateEditValue();
                const evtArgs: CellEditEventArgs = this.triggerEvent('cellEdit', null, value);
                if (evtArgs.cancel) {
                    this.cancelEdit(true, false, null, true);
                    return;
                }
                if (evtArgs.showFormattedText) {
                    // For SF-354174 ticket we have provided 'dd/MM/yyyy' support and diplayed the formatted value in the editor which is
                    // not a default behavior. To handle this, we have added this property and it applies only for the 'dd/MM/yyyy' format.
                    this.editCellData.showFormattedText = true;
                    updateEditValue();
                }
                if (this.editCellData.value) {
                    value = this.editCellData.value;
                } else {
                    this.editCellData.value = value;
                }
                let prevCellValue: string;
                if (this.isNewValueEdit) {
                    prevCellValue = value;
                    value = '';
                } else {
                    this.isNewValueEdit = true;
                }
                if (isUndefined(value)) {  value = ''; }
                this.refreshEditor(value, false, true, false, false, prevCellValue);
                const editorElem: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
                if (editorElem && cell && (cell as CellModel).richText && (cell as CellModel).richText.length) {
                    while (editorElem.firstChild) { editorElem.removeChild(editorElem.firstChild); }
                    (cell as CellModel).richText.forEach((run: RichTextModel) => {
                        if (run.style) {
                            // Check if any font properties are applied
                            const hasFontProperties: boolean = !!(
                                run.style.fontWeight ||
                                run.style.fontStyle ||
                                run.style.textDecoration ||
                                run.style.color ||
                                run.style.fontFamily ||
                                run.style.fontSize ||
                                run.style.verticalAlign
                            );
                            if (hasFontProperties) {
                                const span: HTMLElement = this.parent.createElement('span') as HTMLElement;
                                span.appendChild(document.createTextNode(run.text));
                                if (run.style.verticalAlign) {
                                    const verticalAlign: string = run.style.verticalAlign.toLowerCase();
                                    if (verticalAlign === 'sub' || verticalAlign === 'super') {
                                        span.className = `e-vert-${verticalAlign}`;
                                        span.style.verticalAlign = verticalAlign;
                                        span.style.fontSize = '60%';
                                    }
                                }
                                if (run.style.fontWeight) {
                                    span.style.fontWeight = run.style.fontWeight;
                                }
                                if (run.style.fontStyle) {
                                    span.style.fontStyle = run.style.fontStyle;
                                }
                                if (run.style.textDecoration) {
                                    span.style.textDecoration = run.style.textDecoration;
                                }
                                if (run.style.color) {
                                    span.style.color = run.style.color;
                                }
                                if (run.style.fontFamily) {
                                    span.style.fontFamily = run.style.fontFamily;
                                }
                                if (run.style.fontSize) {
                                    span.style.fontSize = run.style.fontSize;
                                }
                                editorElem.appendChild(span);
                            } else {
                                editorElem.appendChild(document.createTextNode(run.text));
                            }
                        } else {
                            editorElem.appendChild(document.createTextNode(run.text));
                        }
                    });
                }
                if (refreshCurPos) { this.setCursorPosition(true); }
            });
        });
    }

    private positionEditor(isWrap?: boolean): void {
        let tdElem: HTMLElement = this.editCellData.element;
        const isEdit: boolean = false; let cellEle: HTMLTableCellElement;
        const arg: FormulaBarEdit = { isEdit: isEdit };
        this.parent.notify(isFormulaBarEdit, arg);
        if (arg.isEdit && isNullOrUndefined(tdElem)) {
            cellEle = this.parent.getCell(this.editCellData.rowIndex, this.editCellData.colIndex) as HTMLTableCellElement;
            tdElem = cellEle;
            this.editCellData.element = cellEle;
        }
        if (tdElem) {
            tdElem.classList.add('e-ss-edited');
            const sheet: SheetModel = this.parent.getActiveSheet();
            const zoomFactor: number = this.parent.viewport.zoomFactor;
            const cell: CellModel = getCell(this.editCellData.rowIndex, this.editCellData.colIndex, sheet, false, true);
            const frozenCol: number = this.parent.frozenColCount(sheet); let zIndex: string; let preventWrap: boolean;
            const frozenRow: number = this.parent.frozenRowCount(sheet); let addWrap: boolean;
            const isScaledContainer: boolean = this.editCellData.rowIndex < frozenRow && this.editCellData.colIndex < frozenCol;
            const applyZoom: number = isScaledContainer ? 1 : zoomFactor;
            const isZoomed: boolean = applyZoom !== 1;
            const border: number = isZoomed ? (2 * applyZoom) : 1;
            const left: number = (this.editCellData.position.left * applyZoom) + (isZoomed ? border : 1);
            const top: number = (this.editCellData.position.top * applyZoom) + (isZoomed ? border : 1);
            const args: MergeArgs = {
                range: [this.editCellData.rowIndex, this.editCellData.colIndex, this.editCellData.rowIndex,
                    this.editCellData.colIndex]
            };
            this.parent.notify(activeCellMergedRange, args);
            const minHeight: number = (getRowsHeight(sheet, <number>args.range[0],
                 <number>args.range[2]) * applyZoom) - (isZoomed ? (2 * border) : 3);
            const minWidth: number = (getColumnsWidth(sheet, <number>args.range[1],
                 <number>args.range[3]) * applyZoom) - (isZoomed ? (2 * border) : 3);
            const cont: Element = this.parent.getMainContent();
            const mainContElement: HTMLElement = <HTMLElement>cont.parentElement;
            let editWidth: number;
            if (this.editCellData.colIndex < frozenCol) {
                editWidth = Math.abs(this.parent.getRowHeaderContent().getBoundingClientRect()[this.parent.enableRtl ? 'left' : 'right'] -
                    tdElem.getBoundingClientRect()[this.parent.enableRtl ? 'right' : 'left']) - 1;
                if (this.editCellData.rowIndex < frozenRow) {
                    if (this.parent.getRowHeaderContent().style.zIndex === '2') { zIndex = '3'; }
                } else {
                    if ((getTextWidth(cell.value, cell.style, this.parent.cellStyle) * applyZoom) > editWidth) { addWrap = true; }
                }
            } else {
                editWidth = (mainContElement.offsetWidth - (left - cont.scrollLeft) - 28) -
                    this.parent.sheetModule.getRowHeaderWidth(sheet);
                const tdEleInf: ClientRect = tdElem.getBoundingClientRect();
                const mainContEleInf: ClientRect = mainContElement.getBoundingClientRect();
                const getCellRight: number = this.parent.enableRtl ? tdEleInf.left : tdEleInf.right;
                const getMainConEleRight: number = this.parent.enableRtl ? mainContEleInf.left : mainContEleInf.right;
                const horizontalScrollBar: Element = this.parent.getScrollElement();
                const verticalScrollBarWidth: number = this.parent.sheetModule.getScrollSize();
                if (horizontalScrollBar && tdEleInf.width < horizontalScrollBar.getBoundingClientRect().width - verticalScrollBarWidth) {
                    if (this.parent.enableRtl) {
                        if ((getMainConEleRight + verticalScrollBarWidth) > getCellRight) {
                            horizontalScrollBar.scrollLeft -= tdEleInf.width;
                        }
                    } else {
                        if ((getMainConEleRight - verticalScrollBarWidth) < getCellRight) {
                            horizontalScrollBar.scrollLeft += tdEleInf.width;
                        }
                    }
                }
            }
            if (this.editCellData.rowIndex < frozenRow) { preventWrap = true; }
            const height: string = !preventWrap && ((cell && cell.wrap) || (tdElem && isWrap) || addWrap) ? 'auto;' : minHeight + 'px;';
            const textWidth: number = cell && !cell.wrap && !isWrap ?
                Math.ceil(getTextWidth(cell.value, cell.style, this.parent.cellStyle)) + 5 : minWidth;
            const editorMinWidth: number = Math.max(minWidth, Math.min(textWidth, editWidth));
            // let editHeight: number = mainContElement.offsetHeight - top - 28;
            let inlineStyles: string = 'display:block;top:' + top + 'px;' + (this.parent.enableRtl ? 'right:' : 'left:') + left + 'px;' +
                'min-width:' + editorMinWidth + 'px;max-width:' + (cell && cell.wrap ? minWidth : editWidth) + 'px;' +
                'height:' + height + (cell && cell.wrap ? ('width:' + minWidth + 'px;') : '') + 'min-height:' + minHeight + 'px;' +
                (zIndex ? 'z-index: ' + zIndex + ';' : '') + (preventWrap && ((cell && !cell.wrap) || (tdElem && isWrap)) && (getTextWidth(
                cell.value, cell.style, this.parent.cellStyle) > editWidth || (tdElem && isWrap)) ? 'overflow: auto;' : '');
            const styles: string[] = tdElem.style.cssText.split(';');
            styles.forEach((style: string) => {
                if (!style.includes('border')) {
                    if (style.trim().startsWith('font-size:')) {
                        const fontSize: number = parseFloat(style.split(':')[1]);
                        if (!isNaN(fontSize)) {
                            inlineStyles += `font-size:${fontSize * applyZoom}pt;`;
                            return;
                        }
                    }
                    inlineStyles += style + ';';
                }
            });
            if (!tdElem.style.fontSize && applyZoom !== 1) {
                inlineStyles += `font-size:${11 * applyZoom}pt;`;
            }
            const editorElem: HTMLElement = this.getEditElement(sheet, true);
            editorElem.style.cssText = inlineStyles;
            if ((getTextWidth(editorElem.textContent, cell.style, this.parent.cellStyle) * applyZoom) > editWidth ||
                (cell.richText && cell.richText.length)) {
                editorElem.style.height = 'auto';
            }
            // we using edit div height as auto , while editing div enlarges and hide active cell bottom border for that
            // we increasing 1px height to active cell.
            const actCell: HTMLElement = (editorElem.parentElement || this.parent.element).querySelector('.e-active-cell') as HTMLElement;
            if (actCell) { actCell.style.height = (minHeight + (isZoomed ? (2 * border) + 1 : 4)) + 'px'; }
            if (tdElem.classList.contains('e-right-align')) {
                editorElem.classList.add('e-right-align');
            } else if (tdElem.classList.contains('e-center-align')) {
                editorElem.classList.add('e-center-align');
            }
        }
    }

    private updateEditedValue(tdRefresh: boolean, value: string, e: MouseEvent & TouchEvent | KeyboardEventArgs, isPublic: boolean): void {
        const oldCellValue: string = this.editCellData.oldValue;
        if (value) {
            this.editCellData.value = value;
        }
        if (this.parent.isEdit && this.editCellData.value && !isNumber(this.editCellData.value)) {
            const firstChar: string = this.editCellData.value[0];
            if (firstChar === '+' || firstChar === '-') {
                const valuePart: string = this.editCellData.value.substring(1).trim();
                if (valuePart) {
                    const parseCell: CellModel = { value: this.editCellData.value };
                    getAutoDetectFormatParser(this.parent)(parseCell);
                    if (!isNumber(parseCell.value)) {
                        this.editCellData.value = '=' + firstChar + valuePart;
                    }
                }
            }
        }
        const newVal: string = this.editCellData.value;
        /* To set the before cell details for undo redo. */
        this.parent.notify(setActionData, { args: { action: 'beforeCellSave', eventArgs: { address: this.editCellData.addr } } });
        let isValidCellValue: boolean = true;
        if (this.parent.allowDataValidation) {
            const sheet: SheetModel = this.parent.getActiveSheet();
            const cellIndex: number[] = getRangeIndexes(sheet.activeCell);
            const cell: CellModel = getCell(cellIndex[0], cellIndex[1], sheet, false, true);
            const column: ColumnModel = getColumn(sheet, cellIndex[1]);
            if (cell.validation || checkColumnValidation(column, cellIndex[0], cellIndex[1])) {
                const editedValue: string = this.editCellData.value || this.getEditElement(sheet).innerText;
                const sheetIdx: number = this.parent.activeSheetIndex;
                const range: number[] = typeof this.editCellData.addr === 'string' ? getRangeIndexes(this.editCellData.addr) :
                    this.editCellData.addr;
                const validEventArgs: CheckCellValidArgs = { value: editedValue, range, sheetIdx, isEdit: true, td: null, isValid: true };
                const currEditedCell: CellModel = Object.assign({}, cell, { value: editedValue }); // Update edited value for validation purpose.
                setCell(cellIndex[0], cellIndex[1], sheet, currEditedCell);
                this.parent.notify(isValidation, validEventArgs);
                setCell(cellIndex[0], cellIndex[1], sheet, cell);
                isValidCellValue = validEventArgs.isValid;
                if (isValidCellValue) {
                    if (checkIsFormula(editedValue) || !cell.format) {
                        if (!this.editCellData.value) {
                            this.editCellData.value = editedValue;
                        }
                    } else if (editedValue !== validEventArgs.value || (!this.editCellData.value && validEventArgs.value)) {
                        this.editCellData.value = validEventArgs.value;
                    }
                } else {
                    this.isCellEdit = true;
                }
            }
        }
        if (!isPublic && checkIsFormula(this.editCellData.value)) {
            const eventArgs: { formula: string, isInvalid?: boolean } = { formula: this.editCellData.value };
            this.parent.notify(checkFormulaRef, eventArgs);
            if (eventArgs.isInvalid) {
                let isYesBtnClick: boolean;
                this.isCellEdit = true;
                isValidCellValue = false;
                const l10n: L10n = this.parent.serviceLocator.getService(locale);
                const erroDialogInst: Dialog = this.parent.serviceLocator.getService(dialog) as Dialog;
                erroDialogInst.show({
                    width: 400, isModal: true, showCloseIcon: true, target: this.parent.element, cssClass: 'e-validation-error-dlg',
                    content: `${l10n.getConstant('CellReferenceTypoError')}<br>${eventArgs.formula}`,
                    beforeOpen: (): void => this.editCellData.element.focus(),
                    buttons: [{
                        buttonModel: { content: l10n.getConstant('Yes'), isPrimary: true },
                        click: (): void => {
                            isYesBtnClick = true;
                            erroDialogInst.hide();
                        }
                    },
                    {
                        buttonModel: { content: l10n.getConstant('No') },
                        click: (): void => erroDialogInst.hide()
                    }],
                    close: (): void => {
                        if (isYesBtnClick) {
                            value = this.editCellData.value = eventArgs.formula;
                            this.updateCell(oldCellValue, tdRefresh, value, newVal, e);
                            this.parent.notify(formulaBarOperation, { action: 'refreshFormulabar', value: eventArgs.formula });
                        } else {
                            const editorElem: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
                            if (editorElem.innerText) {
                                window.getSelection().selectAllChildren(editorElem);
                            }
                        }
                    }
                }, false);
            }
        }
        if (isValidCellValue) {
            this.updateCell(oldCellValue, tdRefresh, value, newVal, e);
        } else if (e) {
            e.preventDefault();
        }
    }

    private updateCell(
        oldCellValue: string, tdRefresh: boolean, value: string, newVal: string, e?: MouseEvent & TouchEvent | KeyboardEventArgs):
        void {
        const oldValue: string = oldCellValue ? oldCellValue.toString().toUpperCase() : '';
        const sheet: SheetModel = this.parent.getActiveSheet();
        if (oldCellValue || <unknown>oldCellValue === 0) {
            oldCellValue = oldCellValue.toString();
        }
        let curCellValue: string = this.editCellData.value;
        if (curCellValue) {
            curCellValue = curCellValue.toString();
        }
        let hasEditorFormattedRun: boolean = false;
        if (this.editCellData && this.editCellData.fullAddr && this.pendingFormatted &&
            this.pendingFormatted[this.editCellData.fullAddr]) {
            const runs: RichTextModel[] = this.pendingFormatted[this.editCellData.fullAddr];
            hasEditorFormattedRun = !!(runs && runs.length);
        } else if (this.editCellData && this.editCellData.element) {
            const editorEl: HTMLElement = this.editCellData.element;
            hasEditorFormattedRun = !!(editorEl.querySelector('span.e-vert-sub, span.e-vert-super') &&
                (isUndefined(this.pendingFormatted) && isUndefined(this.pendingFormatted[this.editCellData.fullAddr])));
        }
        const isCellValChanged: boolean = oldCellValue !== curCellValue || checkIsFormula(oldValue) || hasEditorFormattedRun;
        if (isCellValChanged) {
            if (this.isAltEnter && curCellValue && curCellValue.includes('\n')) {
                wrapText(sheet.activeCell, true, this.parent as Workbook, true);
                this.refreshEditor(curCellValue, this.isCellEdit, false, false, false);
            }
            const cellIndex: number[] = getRangeIndexes(sheet.activeCell);
            if (oldCellValue && this.editCellData.value === '') {
                if (oldCellValue.indexOf('=UNIQUE(') > -1) {
                    this.parent.notify(removeUniquecol, null);
                } else if (oldCellValue.indexOf('=SORT(') > -1) {
                    this.parent.notify(removeSortcol, null);
                }
            }
            const args: { cellIdx: number[], isUnique: boolean } = { cellIdx: cellIndex, isUnique: false };
            this.checkUniqueRange(args);
            const sortArgs: { cellIdx: number[], isSort: boolean } = { cellIdx: cellIndex, isSort: false };
            this.checkSortRange(sortArgs);
            const isUniqueRange: boolean = args.isUnique;
            const isSortRange: boolean = sortArgs.isSort;
            if ((isUniqueRange || isSortRange) && oldCellValue !== '' && this.editCellData.value === '') {
                const rangeIdx: number[] = getRangeIndexes(isUniqueRange ? this.uniqueColl : this.sortColl);
                const cellValue: string = getCell(rangeIdx[0], rangeIdx[1], sheet).value.toString();
                if (!cellValue.includes('#SPILL!')) {
                    return;
                }
            }
            if (isUniqueRange && oldCellValue && oldCellValue.toString().includes('UNIQUE') &&
                this.editCellData.value && this.editCellData.value.toString().includes('UNIQUE')) {
                this.updateUniqueRange('');
            }
            if (isSortRange && oldCellValue && oldCellValue.toString().includes('SORT') &&
                this.editCellData.value && this.editCellData.value.toString().includes('SORT')) {
                this.updateSortRange('');
            }
            const evtArgs: { [key: string]: string | boolean | number[] | number } = {
                action: 'updateCellValue',
                address: this.editCellData.addr, value: this.editCellData.value, skipCellFormat: this.editCellData.showFormattedText
            };
            this.parent.notify(workbookEditOperation, evtArgs);
            if (this.editCellData && this.editCellData.fullAddr && this.pendingFormatted) {
                const plainText: string = this.editCellData.value || '';
                const isFormulaValue: boolean = checkIsFormula(plainText);
                if (isFormulaValue) {
                    delete this.pendingFormatted[this.editCellData.fullAddr];
                }
                const richText: RichTextModel[] = this.pendingFormatted[this.editCellData.fullAddr];
                if (richText && richText.length) {
                    this.parent.updateCellInfo({ richText: richText, value: plainText }, sheet.activeCell, true);
                }
                else {
                    const cellModel: CellModel = getCell(this.editCellData.rowIndex, this.editCellData.colIndex, sheet, false, true);
                    const pendingRuns: RichTextModel[] =
                        this.pendingFormatted && this.pendingFormatted[this.editCellData.fullAddr];
                    const pendingEmpty: boolean = !(pendingRuns && pendingRuns.length);
                    if (cellModel && cellModel.richText && cellModel.richText.length && pendingEmpty) {
                        delete cellModel.richText;
                        this.parent.updateCellInfo(isFormulaValue ? { formula: plainText } : { value: plainText }, sheet.activeCell, true);
                    }
                }
            }
            const updatedCell: CellModel = getCell(cellIndex[0], cellIndex[1], sheet, true);
            let cellValue: string;
            if (!isNullOrUndefined(updatedCell) && !isNullOrUndefined(updatedCell.value)) {
                cellValue = updatedCell.value.toString();
            }
            const isCircularRefError: boolean = cellValue === '#CIRCULARREF!';
            const isInvalidFormula: boolean = this.formulaErrorStrings.indexOf(cellValue) > -1;
            if (isInvalidFormula || isCircularRefError) {
                let isDlgOpenCancel: boolean;
                if (e) {
                    const target: Element = e.target as Element;
                    const ribbonCls: string[] = ['e-toolbar-item', 'e-tab-wrap', 'e-text-wrap', 'e-tab-text', 'e-caret'];
                    const skipAlertCls: string[] = ['e-scroller', 'e-main-panel', 'e-autofill'];
                    if ((!ribbonCls.some((cls: string) => target.classList.contains(cls)) || !closest(target, '.e-ribbon')) &&
                        !skipAlertCls.some((cls: string) => target.classList.contains(cls))) {
                        isDlgOpenCancel = this.showFormulaAlertDlg(cellValue, isCircularRefError);
                    }
                    if (!isDlgOpenCancel) {
                        e.preventDefault();
                    }
                }
                if (!isDlgOpenCancel) {
                    delete updatedCell.value;
                    delete updatedCell.formula;
                    this.parent.notify(clearFormulaDependentCells, { cellRef: sheet.activeCell, clearFormulaInfo: true });
                    if (checkIsFormula(oldValue)) {
                        this.parent.updateCellInfo({ formula: oldValue }, sheet.activeCell);
                    } else if (oldCellValue) {
                        this.parent.updateCellInfo({ value: oldCellValue }, sheet.activeCell);
                    }
                    return;
                } else {
                    updatedCell.value = '0';
                }
            }
            let indexes: number[][];
            if (<boolean>evtArgs.isFormulaDependent) {
                indexes = getViewportIndexes(this.parent, this.parent.viewport);
            }
            const cell: CellModel = getCell(cellIndex[0], cellIndex[1], sheet, true);
            const eventArgs: NumberFormatArgs = this.getRefreshNodeArgs(
                cell, this.editCellData.element, this.editCellData.rowIndex, this.editCellData.colIndex);
            this.editCellData.value = <string>eventArgs.value;
            this.parent.notify(
                refreshChart, { cell: null, rIdx: this.editCellData.rowIndex, cIdx: this.editCellData.colIndex, viewportIndexes: indexes });
            if (cell && cell.formula) {
                this.editCellData.formula = cell.formula;
            }
            if (tdRefresh) {
                this.parent.refreshNode(this.editCellData.element, eventArgs);
                const overflowTd: HTMLTableCellElement = this.editCellData.element as HTMLTableCellElement;
                if (overflowTd && cell) {
                    this.parent.notify(textOverflow, {
                        cellArgs: { rowIdx: this.editCellData.rowIndex, colIdx: this.editCellData.colIndex, td: overflowTd, cell: cell },
                        sheet: sheet, isRefresh: true, oldValue: oldCellValue
                    });
                }
            }
            if (cell && cell.hyperlink) {
                this.parent.serviceLocator.getService<ICellRenderer>('cell').refreshRange(cellIndex);
            }
            if (sheet.conditionalFormats && sheet.conditionalFormats.length) {
                this.parent.notify(
                    applyCF, <ApplyCFArgs>{
                        indexes: [this.editCellData.rowIndex, this.editCellData.colIndex], isAction: true,
                        refreshAll: evtArgs.isFormulaDependent, isEdit: true
                    });
            }
            if (cell && cell.wrap) {
                this.parent.notify(wrapEvent, { range: cellIndex, wrap: true, sheet: sheet });
            }
            if (isUniqueRange || isSortRange) {
                let rangeIdx: number[] = [];
                if (isUniqueRange) {
                    rangeIdx = getRangeIndexes(this.uniqueColl);
                }
                if (isSortRange) {
                    rangeIdx = getRangeIndexes(this.sortColl);
                }
                if (getCell(rangeIdx[0], rangeIdx[1], sheet).value.toString().indexOf('#SPILL!') > - 1) { this.isSpill = true; }
                if ((oldCellValue !== '' && this.editCellData.value === '') ||
                    (this.editCellData.formula && this.editCellData.formula.length > 1 &&
                        oldCellValue !== this.editCellData.formula)) {
                    let skip: boolean = false;
                    for (let j: number = rangeIdx[0]; j <= rangeIdx[2]; j++) {
                        for (let k: number = rangeIdx[1]; k <= rangeIdx[3]; k++) {
                            const cell: CellModel = getCell(j, k, sheet);
                            if (j === rangeIdx[0] && k === rangeIdx[1]) {
                                skip = false;
                            } else if (cell && !isNullOrUndefined(cell.value) && cell.value !== '') {
                                skip = true;
                            }
                        }
                    }
                    if (!skip) {
                        if (isUniqueRange) {
                            this.reApplyFormula({ isUnique: true });
                        }
                        if (isSortRange) {
                            this.reApplyFormula({ isSort: true });
                        }
                    }
                } else {
                    if (isUniqueRange) {
                        this.updateUniqueRange(newVal);
                    }
                    if (isSortRange) {
                        this.updateSortRange(newVal);
                    }
                }
            }
        } else {
            if (this.editCellData.value && this.editCellData.value.toString().includes('\n')) {
                const cell: CellModel = getCell(this.editCellData.rowIndex, this.editCellData.colIndex, sheet, false, true);
                if (cell && !cell.wrap) {
                    wrapText(sheet.activeCell, true, this.parent as Workbook, true);
                }
            }
        }
        this.triggerEvent('cellSave', e, value);
        this.resetEditState();
        this.focusElement(e as KeyboardEventArgs);
    }

    private checkUniqueorSortRange(
        args: { cellIdx: number[], isUnique?: boolean, isSort?: boolean, uniqueRange?: string, sortRange?: string, sheetName?: string },
        eventKey: string): void {
        const rangeArgs: { range: string[] } = { range: [] };
        this.parent.notify(eventKey, rangeArgs);
        const collection: string[] = rangeArgs.range;
        const sheetName: string = args.sheetName || this.parent.getActiveSheet().name;
        const isUnique: boolean = args.isUnique !== undefined;
        for (let i: number = 0; i < collection.length; i++) {
            const address: string = collection[i as number];
            const colSheet: string = address.substring(0, address.lastIndexOf('!'));
            if (colSheet !== sheetName) { continue; }
            const rangeIdx: number[] = getRangeIndexes(address);
            for (let rowIdx: number = rangeIdx[0]; rowIdx <= rangeIdx[2]; rowIdx++) {
                for (let colIdx: number = rangeIdx[1]; colIdx <= rangeIdx[3]; colIdx++) {
                    if (args.cellIdx[0] === rowIdx && args.cellIdx[1] === colIdx) {
                        if (isUnique) {
                            args.isUnique = true;
                            this.uniqueCell = true;
                            const prevIndex: number[] = this.uniqueColl !== '' ? getRangeIndexes(this.uniqueColl) : [0, 0, 0, 0];
                            const collectionIndex: number[] = rangeIdx;
                            if (prevIndex[0] === collectionIndex[0] && prevIndex[1] === collectionIndex[1]) {
                                const merged: number[] = [prevIndex[0], collectionIndex[1],
                                    prevIndex[2] > collectionIndex[2] ? prevIndex[2] : collectionIndex[2],
                                    prevIndex[3] > collectionIndex[3] ? prevIndex[3] : collectionIndex[3]];
                                this.uniqueColl = getRangeAddress(merged);
                                args.uniqueRange = this.uniqueColl;
                            } else {
                                this.uniqueColl = address;
                                args.uniqueRange = address;
                            }
                        } else {
                            args.isSort = true;
                            this.sortCell = true;
                            const prevIndex: number[] = this.sortColl !== '' ? getRangeIndexes(this.sortColl) : [0, 0, 0, 0];
                            const collectionIndex: number[] = rangeIdx;
                            if (prevIndex[0] === collectionIndex[0] && prevIndex[1] === collectionIndex[1]) {
                                const merged: number[] = [
                                    prevIndex[0], collectionIndex[1],
                                    prevIndex[2] > collectionIndex[2] ? prevIndex[2] : collectionIndex[2],
                                    prevIndex[3] > collectionIndex[3] ? prevIndex[3] : collectionIndex[3]
                                ];
                                this.sortColl = getRangeAddress(merged);
                                args.sortRange = this.sortColl;
                            } else {
                                this.sortColl = address;
                                args.sortRange = address;
                            }
                        }
                    }
                }
            }
        }
    }

    private checkUniqueRange(uniquArgs: { cellIdx: number[], isUnique: boolean, uniqueRange?: string, sheetName?: string }): void {
        this.checkUniqueorSortRange(uniquArgs, getUniqueRange);
    }

    private checkSortRange(sortArgs: { cellIdx: number[], isSort: boolean, sortRange?: string, sheetName?: string }): void {
        this.checkUniqueorSortRange(sortArgs, getSortRange);
    }

    private updateUniqueRange(value: string): void {
        const rangeIdx: number[] = getRangeIndexes(this.uniqueColl); let skip: boolean = false;
        if (getCell(rangeIdx[0], rangeIdx[1], this.parent.getActiveSheet()).value !== '#SPILL!') {
            skip = true;
        }
        for (let j: number = rangeIdx[0]; j <= rangeIdx[2]; j++) {
            for (let k: number = rangeIdx[1]; k <= rangeIdx[3]; k++) {
                if (skip) {
                    if (j === rangeIdx[0] && k === rangeIdx[1]) {
                        this.parent.updateCellInfo({value: '#SPILL!'}, getRangeAddress([j, k]), true);
                    } else {
                        if (getRangeAddress([j, k]).split(':')[0] === this.editCellData.addr) {
                            this.parent.updateCellInfo({value: value}, getRangeAddress([j, k]), true);
                        } else {
                            this.parent.updateCellInfo({value: ''}, getRangeAddress([j, k]), true);
                        }
                    }
                }
            }
        }
    }

    private updateSortRange(value: string): void {
        const rangeIdx: number[] = getRangeIndexes(this.sortColl); let skip: boolean = false;
        if (getCell(rangeIdx[0], rangeIdx[1], this.parent.getActiveSheet()).value !== '#SPILL!') {
            skip = true;
        }
        for (let j: number = rangeIdx[0]; j <= rangeIdx[2]; j++) {
            for (let k: number = rangeIdx[1]; k <= rangeIdx[3]; k++) {
                if (skip) {
                    if (j === rangeIdx[0] && k === rangeIdx[1]) {
                        this.parent.updateCellInfo({ value: '#SPILL!' }, getRangeAddress([j, k]), true);
                    } else {
                        if (getRangeAddress([j, k]).split(':')[0] === this.editCellData.addr) {
                            this.parent.updateCellInfo({ value: value }, getRangeAddress([j, k]), true);
                        } else {
                            this.parent.updateCellInfo({ value: '' }, getRangeAddress([j, k]), true);
                        }
                    }
                }
            }
        }
    }

    private reApplyFormula(args: { isUnique?: boolean, isSort?: boolean }): void {
        const cellIdx: number[] = getRangeIndexes(args.isUnique ? this.uniqueColl : this.sortColl);
        const cell: CellModel = getCell(cellIdx[0], cellIdx[1], this.parent.getActiveSheet());
        this.parent.updateCellInfo({ value: '' }, getRangeAddress([cellIdx[0], cellIdx[1]]), true);
        const sheets: SheetModel[] = this.parent.sheets; let formula: string = cell.formula;
        for (let i: number = 0; i < sheets.length; i++) {
            if (formula.indexOf(sheets[i as number].name) > -1) {
                formula = formula.replace(sheets[i as number].name, '!' + i);
            }
        }
        if (args.isUnique) {
            this.parent.notify(workbookFormulaOperation, { action: 'computeExpression', formula: formula });
            this.uniqueCell = false;
            if (this.uniqueActCell !== '') {
                this.editCellData.value = this.uniqueActCell;
                this.uniqueActCell = '';
            }
        } else {
            this.parent.notify(workbookFormulaOperation, { action: 'nestedFormulaTrue', formula: formula });
            this.sortCell = false;
            if (this.sortActCell !== '') {
                this.editCellData.value = this.sortActCell;
                this.sortActCell = '';
            }
        }
    }
    private refreshDependentCellValue(rowIdx: number, colIdx: number, modelUpdateOnly?: boolean): void {
        if (rowIdx && colIdx) {
            rowIdx--; colIdx--;
            if (this.editCellData.rowIndex !== rowIdx || this.editCellData.colIndex !== colIdx || this.uniqueCell) {
                const sheet: SheetModel = this.parent.getActiveSheet();
                let td: HTMLElement;
                if (!isHiddenRow(sheet, rowIdx) && !isHiddenCol(sheet, colIdx)) {
                    td = this.parent.getCell(rowIdx, colIdx);
                }
                if (td) {
                    const row: HTMLElement = td.parentElement;
                    if (row) {
                        const curRowIdx: string = row.getAttribute('aria-rowindex');
                        if (curRowIdx && Number(curRowIdx) - 1 !== rowIdx) {
                            return;
                        }
                        const curColIdx: string = td.getAttribute('aria-colindex');
                        if (curColIdx && Number(curColIdx) - 1 !== colIdx) {
                            return;
                        }
                    }
                    const cell: CellModel = getCell(rowIdx, colIdx, sheet);
                    const actCell: number[] = getRangeIndexes(sheet.activeCell);
                    if (actCell[0] === rowIdx && actCell[1] === colIdx) {
                        this.uniqueActCell = cell.value;
                    }
                    const isSuspended: boolean = modelUpdateOnly || this.parent.paintSuspendCount > 0;
                    if (isSuspended) {
                        this.parent.pendingPaintRefresh = 'fullSheet';
                        const sIdx: number = this.parent.activeSheetIndex;
                        const rIdx: number = rowIdx;
                        const cIdx: number = colIdx;
                        this.parent.queuePaintAction(`refreshDependentCell_${sIdx}_${rIdx}_${cIdx}`, () => {
                            if (!this.parent || this.parent.isDestroyed) { return; }
                            const sheet: SheetModel = this.parent.getActiveSheet();
                            let tdReplay: HTMLElement;
                            if (!isHiddenRow(sheet, rIdx) && !isHiddenCol(sheet, cIdx)) {
                                tdReplay = this.parent.getCell(rIdx, cIdx);
                            }
                            if (tdReplay) {
                                const cellReplay: CellModel = getCell(rIdx, cIdx, sheet);
                                const replayArgs: NumberFormatArgs = this.getRefreshNodeArgs(cellReplay, tdReplay, rIdx, cIdx);
                                this.parent.refreshNode(tdReplay, replayArgs);
                            }
                        });
                    } else {
                        const eventArgs: NumberFormatArgs = this.getRefreshNodeArgs(cell, td, rowIdx, colIdx);
                        this.parent.refreshNode(td, eventArgs);
                    }
                }
            }
        }
    }

    private getRefreshNodeArgs(cell: CellModel, tdEle: HTMLElement, rowIdx: number, colIdx: number): NumberFormatArgs {
        cell = cell || {};
        const eventArgs: NumberFormatArgs = {
            value: cell.value, format: cell.format,
            formattedText: cell.formattedText && cell.formattedText !== '' ? cell.formattedText : cell.value, isRightAlign: false,
            type: 'General', cell: cell, rowIndex: rowIdx, td: tdEle, colIndex: colIdx, refresh: true, isEdit: true
        };
        this.parent.notify(getFormattedCellObject, eventArgs);
        return eventArgs;
    }

    public endEdit(refreshFormulaBar: boolean = false, event?: MouseEvent & TouchEvent | KeyboardEventArgs, isPublic?: boolean): void {
        if (refreshFormulaBar) { this.refreshEditor(this.editCellData.oldValue, false, true, false, false); }
        const triggerEventArgs: CellEditEventArgs = this.triggerEvent('beforeCellSave');
        if (triggerEventArgs.cancel) {
            if (this.parent.isEdit && event) {
                event.preventDefault();
            }
            return;
        }
        if (!this.isAltEnter && triggerEventArgs.value && triggerEventArgs.value.toString().indexOf('\n') > -1) {
            const cell: CellModel = getCell(this.editCellData.rowIndex, this.editCellData.colIndex, this.parent.getActiveSheet());
            wrapText(this.parent.getActiveSheet().activeCell, cell ? (cell.wrap === false ? false : true) :
                true, this.parent as Workbook);
            this.refreshEditor(triggerEventArgs.value, this.isCellEdit, false, false, false);
        }
        this.updateEditedValue(true, triggerEventArgs.value, event, isPublic);
    }

    public cancelEdit(
        refreshFormulaBar: boolean = true, trigEvent: boolean = true, event?: MouseEvent & TouchEvent | KeyboardEventArgs,
        isInternal?: boolean): void {
        this.refreshEditor(this.editCellData.oldValue, refreshFormulaBar, false, false, false);
        if (!isInternal) {
            if (trigEvent) {
                if (this.editCellData && this.editCellData.fullAddr) {
                    delete this.pendingFormatted[this.editCellData.fullAddr];
                }
                this.triggerEvent('cellSave', event, undefined, true);
            } else {
                this.triggerEvent('cellEdited');
            }
        }
        this.resetEditState();
        this.focusElement();
    }

    private focusElement(e?: KeyboardEventArgs): void {
        if (e && e.keyCode === 9 && document.activeElement.classList.contains('e-formula-bar')) {
            const focusEle: HTMLElement = this.parent.element.querySelector(
                `.e-formula-bar-panel ${e.shiftKey ? '.e-insert-function' : '.e-combobox'}`) as HTMLElement;
            if (focusEle) {
                focus(focusEle);
            }
        } else {
            focus(this.parent.element);
        }
        this.parent.notify(enableToolbarItems, [{ enable: true }]);
        this.parent.notify(setUndoRedo, null);
    }

    private triggerEvent(
        eventName: string, event?: MouseEvent & TouchEvent | KeyboardEventArgs, value?: string,
        pvtManualCalc?: boolean): CellEditEventArgs {
        const sheet: SheetModel = this.parent.getActiveSheet();
        let cell : CellModel = getCell(this.editCellData.rowIndex, this.editCellData.colIndex, sheet);
        const eventArgs: CellEditEventArgs | CellSaveEventArgs = {
            element: this.editCellData.element,
            value: value ? value : this.editCellData.value,
            oldValue: this.editCellData.oldValue,
            address: this.editCellData.fullAddr,
            displayText: this.parent.getDisplayText(cell),
            previousFormulaValue: this.editCellData.prevFormulaValue,
            richText: this.pendingFormatted[this.editCellData.fullAddr],
            sheetIndex: this.editCellData.sheetIndex
        };
        if (eventArgs.address) {
            const indexes: number[] = getRangeIndexes(eventArgs.address);
            const uniqueArgs: { cellIdx: number[], isUnique: boolean } = { cellIdx: indexes, isUnique: false };
            this.checkUniqueRange(uniqueArgs);
            if (uniqueArgs.isUnique) { eventArgs.isSpill = this.isSpill; }
            const sortArgs: { cellIdx: number[], isSort: boolean } = { cellIdx: indexes, isSort: false };
            this.checkSortRange(sortArgs);
            if (sortArgs.isSort) { eventArgs.isSpill = this.isSpill; }
        }
        const isValueChanged: boolean = (eventArgs.value || <unknown>eventArgs.value === 0 ? eventArgs.value.toString() : '') !==
            (eventArgs.oldValue || <unknown>eventArgs.oldValue === 0 ? eventArgs.oldValue.toString() : '');
        if (isValueChanged || (eventArgs.richText && eventArgs.richText.length) ||
            (!pvtManualCalc && checkIsFormula(eventArgs.value) && (!cell || !cell.format || getTypeFromFormat(cell.format) !== 'Text'))) {
            if (eventName !== 'cellSave') { (<CellEditEventArgs>eventArgs).cancel = false; }
            if (eventName === 'beforeCellSave') {
                this.parent.notify(beginAction, { eventArgs: eventArgs, action: 'cellSave', preventAction: true });
                cell = checkIsFormula(eventArgs.value) ? { formula: eventArgs.value } : { value: eventArgs.value };
                const cancel: boolean = updateCell(
                    this.parent, sheet, { cell: cell, rowIdx: this.editCellData.rowIndex, colIdx: this.editCellData.colIndex,
                        eventOnly: true });
                if (cancel) {
                    this.cancelEdit(false, false, null, true);
                    (<CellEditEventArgs>eventArgs).cancel = true;
                    return <CellEditEventArgs>eventArgs;
                }
            }
            this.parent.trigger(eventName, eventArgs);
            if (eventName === 'cellSave') {
                this.parent.trigger('cellEdited', eventArgs);
                if (this.editCellData.formula) {
                    eventArgs.formula = this.editCellData.formula;
                } else if (!isValueChanged) {
                    eventArgs.formula = eventArgs.value;
                }
                if (cell.format) {
                    eventArgs.format = cell.format;
                }
                eventArgs.originalEvent = event;
                this.parent.notify(completeAction, { eventArgs: eventArgs, action: 'cellSave' });
            }
        } else if (eventName !== 'beforeCellSave') {
            if (eventName === 'cellSave') {
                this.parent.trigger('cellEdited', eventArgs);
            } else {
                this.parent.trigger(eventName, eventArgs);
            }
        }
        return <CellEditEventArgs>eventArgs;
    }

    private applyEditAction(args: { address: string; value: string; cancel?: boolean }): void {
        const sheetName: string = args.address.includes('!') ? args.address.split('!')[0] : this.parent.getActiveSheet().name;
        const cellAddr: string = args.address.includes('!') ? args.address.split('!')[1] : args.address;
        const sheetIndex: number = getSheetIndex(this.parent as Workbook, sheetName);
        const sheet: SheetModel = this.parent.sheets[sheetIndex as number];
        const range: number[] = getRangeIndexes(cellAddr);
        const rowIdx: number = range[0];
        const colIdx: number = range[1];
        if (isReadOnlyCells(this.parent, [rowIdx, colIdx, rowIdx, colIdx])) {
            this.parent.notify(readonlyAlert, null);
            args.cancel = true;
            return;
        }
        const cell: CellModel = getCell(rowIdx, colIdx, sheet) || {};
        const oldValue: string = cell.formula || (cell.value !== undefined ? cell.value.toString() : '');
        const eventArgs: CellEditEventArgs = {
            element: null, value: args.value, oldValue: oldValue,
            address: args.address, displayText: '', cancel: false
        };
        this.parent.trigger('beforeCellSave', eventArgs);
        if (eventArgs.cancel) { args.cancel = true; return; }
        this.parent.notify(beginAction, { eventArgs, action: 'cellSave', preventAction: true });
        this.parent.notify(workbookEditOperation, {
            action: 'updateCellValue', address: cellAddr,
            value: eventArgs.value, sheetIndex: sheetIndex
        });
        const cellRenderer: ICellRenderer = this.parent.serviceLocator.getService<ICellRenderer>('cell');
        cellRenderer.refresh(rowIdx, colIdx, true, null, true);
        this.parent.trigger('cellSave', eventArgs);
        this.parent.trigger('cellEdited', eventArgs);
        this.parent.notify(completeAction, { eventArgs, action: 'cellSave' });
        this.refreshDependentCellValue(rowIdx, colIdx);
    }

    private altEnter(): void {
        this.positionEditor(true);
        const selection: Selection = window.getSelection(); const node: Node = selection.anchorNode;
        let offset: number; let range: Range = document.createRange();
        offset = (node.nodeType === 3) ? selection.anchorOffset : node.textContent.length;
        if (offset === 0 && node.textContent.length > 0) {
            offset = node.textContent.length;
        }
        const text: string = node.textContent;
        let textBefore: string = text.slice(0, offset);
        const hasZeroSpace: boolean = textBefore.indexOf('\u200B') !== -1;
        if (hasZeroSpace) {
            textBefore = textBefore.replace(/\u200B/g, '');
        }
        const textAfter: string = text.slice(offset) || ' ';
        node.textContent = textBefore + '\n' + textAfter;
        range = document.createRange();
        if (node.nodeType === 3) {
            const cursorPos: number = hasZeroSpace ? 1 : offset + 1;
            range.setStart(node, cursorPos);
            range.setEnd(node, cursorPos);
        } else if (node.nodeType === 1) {
            range.setStart(node.firstChild, offset + 1);
            range.setEnd(node.firstChild, offset + 1);
        }
        selection.removeAllRanges();
        selection.addRange(range);
    }

    private resetEditState(elemRefresh: boolean = true): void {
        if (elemRefresh) {
            const editorElem: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
            if (checkIsFormula(editorElem.textContent, this.isEdit) || editorElem.textContent === '') {
                this.parent.notify(clearCellRef, null);
            }
            if (this.editCellData.element) {
                this.editCellData.element.classList.remove('e-ss-edited');
                this.editorElem.textContent = '';
                if (editorElem === this.editorElem) {
                    this.editorElem.removeAttribute('style'); this.editorElem.classList.remove('e-right-align');
                } else {
                    detach(editorElem);
                }
            }
        }
        if (this.editCellData && this.editCellData.fullAddr) {
            delete this.pendingFormatted[this.editCellData.fullAddr];
        }
        this.editCellData = {};
        this.parent.isEdit = this.isEdit = false;
        if (this.parent.enableCollaborativeEditing) {
            this.parent.notify(collaborativeEditPresence, { isEditing: false });
        }
        EventHandler.remove(document, 'selectionchange', this.selectionChangeHandler);
        const editorElemRem: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
        EventHandler.remove(editorElemRem, 'mouseup', this.selectionChangeHandler);
        if (Browser.isDevice && Browser.info.name === 'safari' && (Browser.isIos || Browser.isIos7)) {
            EventHandler.remove(editorElemRem, 'paste', this.pasteHandler);
            const formulaBar: HTMLElement = this.parent.element.querySelector('.e-formula-bar');
            if (formulaBar) {
                EventHandler.remove(formulaBar, 'paste', this.pasteHandler);
            }
        }
        const subBtn: HTMLElement = this.parent.element.querySelector('#spreadsheet_sub') as HTMLElement;
        if (subBtn) { subBtn.classList.remove('e-active', 'e-selected'); }
        const superBtn: HTMLElement = this.parent.element.querySelector('#spreadsheet_super') as HTMLElement;
        if (superBtn) { superBtn.classList.remove('e-active', 'e-selected'); }
        this.isCellEdit = true;
        this.isAltEnter = false;
        this.parent.notify(formulaOperation, { action: 'endEdit' });
        if (this.parent.showSheetTabs && !this.parent.isProtected) {
            const addSheetBtn: Element = this.parent.element.querySelector('.e-add-sheet-tab');
            if (addSheetBtn) {
                addSheetBtn.removeAttribute('disabled');
            }
        }
    }

    private refSelectionRender(): void {
        let editorElem: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
        if (editorElem) {
            if (checkIsFormula(editorElem.textContent)) {
                this.parent.notify(initiateFormulaReference, {
                    range: editorElem.textContent, formulaSheetIdx: this.editCellData.sheetIndex
                });
            }
            editorElem = this.parent.getCell(this.editCellData.rowIndex, this.editCellData.colIndex) as HTMLTableCellElement;
            if (editorElem) { this.editCellData.element = editorElem; }
        }
    }

    // Start edit the formula cell and set cursor position
    private initiateRefSelection(): void {
        const sheetName: string = this.editCellData.fullAddr.substring(0, this.editCellData.fullAddr.lastIndexOf('!'));
        const value: string = this.editCellData.value;
        if (this.parent.getActiveSheet().name === sheetName && checkIsFormula(this.editCellData.value, true)) {
            this.startEdit(this.editCellData.addr, value, false);
            this.parent.notify(initiateFormulaReference, {
                range: this.editCellData.value, formulaSheetIdx: this.editCellData.sheetIndex
            });
            this.getEditElement(this.parent.getActiveSheet()).textContent = value;
            this.initiateCurPosition();
        } else {
            this.initiateCurPosition();
        }
    }

    private addressHandler(
        args: { range: string, isSelect: boolean, isMultiple: boolean, isAlertDlgOpen?: boolean, isMouseDown?: boolean,
            isNameBoxSelect?: boolean }): void {
        const dlgInst: { element: Element } = this.parent.serviceLocator.getService<Dialog>(dialog).dialogInstance;
        if (dlgInst && dlgInst.element && dlgInst.element.classList.contains('e-validation-error-dlg')) {
            args.isAlertDlgOpen = true;
            return;
        }
        if (!this.curStartPos) {
            const curOffset: { start?: number, end?: number } = this.getCurPosition();
            if (curOffset.start) { this.curStartPos = curOffset.start; }
            if (curOffset.end) { this.curEndPos = curOffset.end; }
        }
        let address: string = args.range;
        const rangeIndexes: number[] = getRangeIndexes(address);
        let sheetIdx: number = this.editCellData.sheetIndex;
        const editorEle: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
        if (isRowSelected(this.parent.getActiveSheet(), rangeIndexes)) {
            address = `${rangeIndexes[0] + 1}:${rangeIndexes[2] + 1}`;
        } else if (isColumnSelected(this.parent.getActiveSheet(), rangeIndexes)) {
            address = getColumnHeaderText(rangeIndexes[1] + 1) + ':' + getColumnHeaderText(rangeIndexes[3] + 1);
        } else {
            address = this.getMergedAddress(address);
        }
        if (this.parent.activeSheetIndex !== sheetIdx) {
            address = '\'' + this.parent.getActiveSheet().name + '\'' + '!' + address;
            if (args.isNameBoxSelect) {
                sheetIdx = this.parent.activeSheetIndex;
            }
        }
        const editedValue: string = this.editCellData.value;
        if (args.isSelect) {
            this.parent.notify(initiateFormulaReference, { range: editedValue + address, formulaSheetIdx: sheetIdx });
        } else if (this.parent.activeSheetIndex === sheetIdx) {
            const editorContent: string = document.activeElement.classList.contains('e-formula-bar') ?
                (document.activeElement as HTMLTextAreaElement).value : editorEle.textContent;
            if (args.isNameBoxSelect && this.parent.isEdit) {
                this.parent.notify(initiateFormulaReference, { range: editedValue + address, formulaSheetIdx: sheetIdx });
                this.curStartPos = editedValue.length;
            }
            let startVal: string; let endVal: string;
            if (args.isMouseDown && editorContent !== editedValue) {
                startVal = editorContent.substring(0, this.curEndPos) + this.parent.listSeparator;
                endVal = editorContent.substring(this.curEndPos);
                this.refreshEditor(startVal + endVal, false, true);
                this.parent.notify(initiateFormulaReference, { range: editorEle.textContent, formulaSheetIdx: sheetIdx });
                this.curEndPos += this.parent.listSeparator.length;
                this.curStartPos = this.curEndPos;
                startVal += address;
            } else {
                startVal = Browser.isDevice
                    ? this.editCellData && this.editCellData.addr && this.editCellData.addr !== address
                        ? editedValue.substring(0, this.curStartPos) + address
                        : editedValue.substring(0, this.curStartPos)
                    : editedValue.substring(0, this.curStartPos) + address;
                endVal = editedValue.substring(this.curStartPos);
                if (args.isNameBoxSelect) {
                    this.refreshEditor(startVal + endVal, true, true);
                }
            }
            editorEle.textContent = startVal + endVal;
            this.curEndPos = startVal.length;
        }
    }

    private updateFormulaBarValue(args: { isMouseDown?: boolean, formulaBarVal?: string }): void {
        const value: string = this.editCellData.value;
        const lastRange: string[] = this.parent.getActiveSheet().selectedRange.split(' ');
        let address: string = lastRange[lastRange.length - 1];
        address = isSingleCell(getIndexesFromAddress(address)) ? address.split(':')[0] :
            getRangeAddress(getSwapRange(getRangeIndexes(address)));
        address = this.getMergedAddress(address);
        const formulaBar: HTMLTextAreaElement = this.parent.element.querySelector('.e-formula-bar') as HTMLTextAreaElement;
        const rangeIndexes: number[] = getRangeIndexes(address);
        const sheet: SheetModel = this.parent.getActiveSheet();
        if (isRowSelected(sheet, rangeIndexes)) {
            address = `${rangeIndexes[0] + 1}:${rangeIndexes[2] + 1}`;
        } else if (isColumnSelected(sheet, rangeIndexes)) {
            address = getColumnHeaderText(rangeIndexes[1] + 1) + ':' + getColumnHeaderText(rangeIndexes[3] + 1);
        }
        if (value && checkIsFormula(value, true)) {
            const sheetName: string = this.editCellData.fullAddr.substring(0, this.editCellData.fullAddr.lastIndexOf('!'));
            const otherSheet: boolean = this.parent.getActiveSheet().name !== sheetName;
            if (otherSheet) {
                address = '\'' + this.parent.getActiveSheet().name + '\'' + '!' + address;
            }
            let startVal: string; let endVal: string;
            if (otherSheet && args.isMouseDown && lastRange.length > 1 && args.formulaBarVal && args.formulaBarVal !== value) {
                startVal = args.formulaBarVal.substring(0, this.curEndPos) + this.parent.listSeparator;
                endVal = args.formulaBarVal.substring(this.curEndPos);
                this.refreshEditor(startVal + endVal, true);
                this.curEndPos += this.parent.listSeparator.length;
                this.curStartPos = this.curEndPos;
                startVal += address;
            } else {
                startVal = Browser.isDevice
                    ? this.editCellData && this.editCellData.addr && this.editCellData.addr !== address
                        ? value.substring(0, this.curStartPos) + address
                        : value.substring(0, this.curStartPos)
                    : value.substring(0, this.curStartPos) + address;
                endVal = value.substring(this.curStartPos);
            }
            formulaBar.value = startVal + endVal;
            this.curEndPos = startVal.length;
        }
    }

    private getMergedAddress(address: string): string {
        const rangeIndex: number[] = getRangeIndexes(address);
        if (rangeIndex[0] !== rangeIndex[2] || rangeIndex[1] !== rangeIndex[3]) {
            const cellModel: CellModel = getCell(rangeIndex[0], rangeIndex[1], this.parent.getActiveSheet());
            if (cellModel && (cellModel.rowSpan || cellModel.colSpan)) {
                const mergeArgs: MergeArgs = { range: [rangeIndex[0], rangeIndex[1], rangeIndex[0], rangeIndex[1]] };
                this.parent.notify(mergedRange, mergeArgs);
                const mergedRanges: number[] = mergeArgs.range as number[];
                if (rangeIndex[0] === mergedRanges[0] && rangeIndex[1] === mergedRanges[1] &&
                    rangeIndex[2] === mergedRanges[2] && rangeIndex[3] === mergedRanges[3]) {
                    return getCellAddress(mergedRanges[0], mergedRanges[1]);
                }
            }
        }
        return address;
    }

    private setFormulaBarCurPosition(input: HTMLTextAreaElement, selectionStart: number, selectionEnd: number): void {
        if (input.setSelectionRange) {
            input.focus();
            input.selectionStart = selectionStart;
            input.selectionEnd = selectionStart;
            input.setSelectionRange(selectionStart, selectionEnd);
        }
    }

    private initiateCurPosition(args: { isCellEdit: boolean } = { isCellEdit: false }): void {
        const el: HTMLElement = this.getEditElement(this.parent.getActiveSheet(), true);
        if (args.isCellEdit) {
            const curOffset: { start?: number, end?: number } = this.getCurPosition();
            if (!this.endFormulaRef && curOffset.start === curOffset.end) {
                this.updateFormulaReference(el);
                const validCharacters: string[] = ['+', '-', '*', '/', this.parent.listSeparator, '(', '=', '&', ':'];
                if (curOffset.end && validCharacters.indexOf(this.editCellData.value[curOffset.end - 1]) === -1) {
                    this.endFormulaRef = true;
                }
            }
            return;
        }
        const value: string = el.innerText;
        const selection: Selection = window.getSelection();
        const focusElem: Element = selection && (selection.focusNode as Element);
        if (focusElem.classList && (focusElem.classList.contains('e-formula-bar-panel') ||
            focusElem.classList.contains('e-formula-bar'))) {
            const formulaBar: HTMLTextAreaElement =
                this.parent.element.querySelector('.e-formula-bar') as HTMLTextAreaElement;
            this.setFormulaBarCurPosition(formulaBar, this.curEndPos, this.curEndPos);
            return;
        }
        if (value) {
            const range: Range = document.createRange();
            if (el.childNodes[0] && el.childNodes[0].textContent && el.childNodes[0].textContent.length >= this.curEndPos) {
                if (value.indexOf(')') === value.length - 1) {
                    range.setStart(el.childNodes[0], this.curEndPos);
                    range.setEnd(el.childNodes[0], this.curEndPos);
                } else {
                    range.setStart(el.childNodes[0], this.curEndPos);
                    range.setEnd(el.childNodes[0], this.curEndPos);
                }
                selection.removeAllRanges();
                selection.addRange(range);
            }
        }
        const sheetIdx: number = this.editCellData.sheetIndex;
        if (sheetIdx !== this.parent.activeSheetIndex) {
            const elem: HTMLTextAreaElement = this.parent.element.querySelector('.e-formula-bar') as HTMLTextAreaElement;
            if (elem && elem.value) {
                if (elem.value.indexOf(')') === this.curEndPos - 1) {
                    this.setFormulaBarCurPosition(elem, this.curEndPos - 1, this.curEndPos - 1);
                } else {
                    this.setFormulaBarCurPosition(elem, this.curEndPos, this.curEndPos);
                }
            }
        }
    }

    private getEditElement(sheet: SheetModel, isEdit?: boolean): HTMLElement {
        if ((this.isEdit || isEdit) && (sheet.frozenRows || sheet.frozenColumns)) {
            const frozenRow: number = this.parent.frozenRowCount(sheet); const frozenCol: number = this.parent.frozenColCount(sheet);
            const range: number[] = getCellIndexes(sheet.activeCell); let content: Element;
            if (range[0] < frozenRow && range[1] < frozenCol) {
                content = this.parent.getSelectAllContent();
            } else if (range[0] < frozenRow) {
                content = this.parent.getColumnHeaderContent();
            } else if (range[1] < frozenCol) {
                content = this.parent.getRowHeaderContent();
            } else {
                return this.editorElem;
            }
            let editEle: HTMLElement = content.getElementsByClassName('e-spreadsheet-edit')[0] as HTMLElement;
            if (!editEle && isEdit) { editEle = content.appendChild(this.editorElem.cloneNode()) as HTMLElement; }
            return editEle;
        }
        return this.editorElem;
    }

    private sheetChangeHandler(): void {
        if (!this.isEdit) {
            this.editCellData.value = null;
        }
    }

    private showFormulaAlertDlg(errorString: string, triggerBeforeOpenEvt?: boolean): boolean {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const alertDialog: Dialog = this.parent.serviceLocator.getService('dialog') as Dialog;
        let cursorPosition: number;
        const errorKey: string = this.getFormulaErrorKey(errorString);
        let cancel: boolean;
        const content: string = l10n.getConstant(errorKey);
        const dlgInst: { visible: boolean, element: HTMLElement } = alertDialog.dialogInstance;
        if (dlgInst && dlgInst.visible && dlgInst.element.classList.contains('e-circularref-dlg')) {
            return cancel;
        }
        alertDialog.show({
            width: 400, isModal: true, showCloseIcon: true, target: this.parent.element, cssClass: 'e-validation-error-dlg e-circularref-dlg',
            content: content,
            beforeOpen: (args: BeforeOpenEventArgs): void => {
                if (triggerBeforeOpenEvt) {
                    const sheet: SheetModel = this.parent.getActiveSheet();
                    const dlgArgs: DialogBeforeOpenEventArgs = { dialogName: 'CircularReferenceDialog', element: args.element,
                        target: args.target, cancel: args.cancel, cellAddress: `${sheet.name}!${sheet.activeCell}`, content: content };
                    this.parent.trigger('dialogBeforeOpen', dlgArgs);
                    if (dlgArgs.cancel) {
                        args.cancel = cancel = true;
                        return;
                    } else if (dlgArgs.content !== content) {
                        alertDialog.dialogInstance.content = dlgArgs.content;
                        alertDialog.dialogInstance.dataBind();
                    }
                }
                if (window.getSelection().rangeCount > 0) {
                    const range: Range = window.getSelection().getRangeAt(0);
                    cursorPosition = range.endOffset;
                }
            },
            buttons: [{
                buttonModel: { content: l10n.getConstant('Ok'), isPrimary: true},
                click: (): void => alertDialog.hide()
            }],
            close: (): void => {
                if (!cancel) {
                    const elem: HTMLElement = this.getEditElement(this.parent.getActiveSheet());
                    if (elem.childElementCount) {
                        const textContent: string = elem.textContent;
                        cursorPosition = textContent.length;
                        elem.textContent = textContent;
                    }
                    const selection: Selection = document.getSelection();
                    const range: Range = document.createRange();
                    range.setStart(elem.firstChild, cursorPosition);
                    range.collapse(true);
                    selection.removeAllRanges();
                    selection.addRange(range);
                    elem.focus();
                }
            }
        }, false);
        return cancel;
    }

    private getFormulaErrorKey(errorString: string): string {
        let errorKey: string;
        switch (errorString) {
        case 'invalid arguments':
            errorKey = 'InvalidArguments';
            break;
        case 'improper formula':
            errorKey = 'ImproperFormula';
            break;
        case 'empty expression':
            errorKey = 'EmptyExpression';
            break;
        case 'mismatched parentheses':
            errorKey = 'MismatchedParenthesis';
            break;
        case 'mismatched string quotes':
            errorKey = 'MismatchedStringQuotes';
            break;
        case 'wrong number of arguments':
            errorKey = 'WrongNumberOfArguments';
            break;
        case 'requires 3 arguments':
            errorKey = 'Requires3Arguments';
            break;
        case '#CIRCULARREF!':
            errorKey = 'FormulaCircularRef';
            break;
        default:
            errorKey = 'InvalidFormulaError';
        }
        return errorKey;
    }

    private readOnlyAlertHandler(): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const dialog: Dialog = this.parent.serviceLocator.getService('dialog');
        const findDialog: HTMLElement = this.parent.element.querySelector('.e-find-dlg') as HTMLElement;
        let findDlgInst: DialogComponent;
        if (!isNullOrUndefined(findDialog)) {
            findDlgInst = getComponent(findDialog, 'dialog') as DialogComponent;
        }
        dialog.show({
            content: l10n.getConstant('ReadonlyAlert'),
            isModal: true,
            closeOnEscape: true,
            showCloseIcon: true,
            width: '400px',
            cssClass: 'e-readonly-alert-dlg',
            beforeOpen: (args: BeforeOpenEventArgs): void => {
                const dlgArgs: DialogBeforeOpenEventArgs = {
                    dialogName: 'ReadOnlyAlertDialog',
                    content: l10n.getConstant('ReadonlyAlert'),
                    element: args.element, target: args.target, cancel: args.cancel
                };
                this.parent.trigger('dialogBeforeOpen', dlgArgs);
                if (dlgArgs.cancel) {
                    args.cancel = true;
                } else {
                    dialog.dialogInstance.content = dlgArgs.content;
                    focus(this.parent.element);
                }
            },
            close: (): void => {
                if (!isNullOrUndefined(findDialog)) {
                    dialog.dialogInstance = findDlgInst;
                }
                focus(this.parent.element);
            }
        });
    }

    private removeRefIndicator(): void {
        const formulaRefIndicator: HTMLElement = this.parent.element.querySelector('.e-formularef-indicator');
        if (formulaRefIndicator) {
            formulaRefIndicator.parentElement.removeChild(formulaRefIndicator);
        }
    }

    private updateRichText(editorElem: HTMLElement): void {
        if (!editorElem || !this.editCellData || !this.editCellData.fullAddr) { return; }
        this.mergeAdjacentRichText(editorElem);
        const richText: RichTextModel[] = this.serializeFormattedText(editorElem);
        const hasRichTextStyle: boolean = richText && richText.some((r: RichTextModel) => !!r.style);
        if (hasRichTextStyle) {
            this.pendingFormatted[this.editCellData.fullAddr] = richText;
        } else if (this.pendingFormatted && this.pendingFormatted[this.editCellData.fullAddr]) {
            delete this.pendingFormatted[this.editCellData.fullAddr];
        }
    }

    private serializeFormattedText(el: Node): RichTextModel[] {
        const richText: RichTextModel[] = [];
        const pushText: (txt: string, style?: CellStyleModel) => void = (txt: string, style?: CellStyleModel): void => {
            if (txt === null || txt === undefined) { return; }
            if (txt.length === 0) { return; }
            richText.push(style ? { text: txt, style: style } : { text: txt });
        };
        const walker: (node: Node) => void = (node: Node): void => {
            if (!node) { return; }
            if (node.nodeType === 3) {
                const txtVal: string = (node as Text).nodeValue || '';
                const cleaned: string = txtVal.replace(/\u200B/g, '');
                if (cleaned.length) { pushText(cleaned); }
            } else if (node.nodeType === 1) {
                const elem: HTMLElement = node as HTMLElement;
                if (elem.tagName === 'BR') {
                    pushText('\n');
                } else if (elem.tagName === 'SPAN') {
                    const style: CellStyleModel = {};
                    if (elem.className && elem.className.indexOf('e-vert-') > -1) {
                        const vtype: VerticalAlign = elem.className.indexOf('e-vert-super') > -1 ? 'super' : 'sub';
                        style.verticalAlign = vtype;
                    }
                    const inlineStyle: CSSStyleDeclaration = elem.style;
                    if (inlineStyle.fontWeight && inlineStyle.fontWeight !== '400' && inlineStyle.fontWeight !== 'normal') {
                        style.fontWeight = inlineStyle.fontWeight as FontWeight;                    }
                    if (inlineStyle.fontStyle && inlineStyle.fontStyle !== 'normal') {
                        style.fontStyle = inlineStyle.fontStyle as FontStyle;                    }
                    if (inlineStyle.textDecoration && inlineStyle.textDecoration !== 'none') {
                        if (inlineStyle.textDecoration.includes('underline') && inlineStyle.textDecoration.includes('line-through')) {
                            style.textDecoration = 'underline line-through';
                        } else if (inlineStyle.textDecoration.includes('underline')) {
                            style.textDecoration = 'underline';
                        } else if (inlineStyle.textDecoration.includes('line-through')) {
                            style.textDecoration = 'line-through';
                        }
                    }
                    if (inlineStyle.color && inlineStyle.color !== 'rgb(0, 0, 0)' && inlineStyle.color !== '#000000') {
                        style.color = inlineStyle.color;
                    }
                    if (inlineStyle.fontFamily && inlineStyle.fontFamily !== 'Calibri') {
                        style.fontFamily = inlineStyle.fontFamily.split(',')[0].replace(/['"]/g, '') as FontFamily;
                    }
                    if (inlineStyle.fontSize && inlineStyle.fontSize !== '11pt') {
                        style.fontSize = inlineStyle.fontSize as string;
                    }
                    const hasStyle: boolean = !!(style.verticalAlign || style.fontWeight || style.fontStyle ||
                                                style.textDecoration || style.color || style.fontFamily || style.fontSize);
                    pushText(elem.textContent || '', hasStyle ? style : undefined);
                } else {
                    for (let i: number = 0; i < elem.childNodes.length; i++) {
                        const child: Node | null = elem.childNodes.item(i);
                        if (child) {
                            walker(child);
                        }
                    }
                }
            }
        };
        for (let i: number = 0; i < el.childNodes.length; i++) {
            const child: Node | null = el.childNodes.item(i);
            if (child) {
                walker(child);
            }
        }
        return richText;
    }

    private mergeAdjacentRichText(el: Node): void {
        if (!el || el.nodeType !== 1) { return; }
        const elem: HTMLElement = el as HTMLElement;
        for (let i: number = 0; i < elem.childNodes.length; i++) {
            const node: Node | null = elem.childNodes.item(i);
            if (!node) { continue; }
            if (node.nodeType === 3 && !(node as Text).nodeValue) {
                elem.removeChild(node);
                i--;
                continue;
            }
            if (node.nodeType === 3) {
                let next: Node | null = elem.childNodes.item(i + 1);
                while (next && next.nodeType === 3) {
                    const textNode: Text = node as Text;
                    const nextText: Text = next as Text;
                    textNode.nodeValue = (textNode.nodeValue || '') + (nextText.nodeValue || '');
                    elem.removeChild(next);
                    next = elem.childNodes.item(i + 1);
                }
            } else if (node.nodeType === 1) {
                const childEl: HTMLElement = node as HTMLElement;
                if (childEl.childNodes && childEl.childNodes.length) {
                    this.mergeAdjacentRichText(childEl);
                }
                if (childEl.tagName === 'SPAN' && childEl.className && childEl.className.indexOf('e-vert-') > -1) {
                    let nextSpan: Node | null = elem.childNodes.item(i + 1);
                    while (nextSpan && nextSpan.nodeType === 3 && !(nextSpan as Text).nodeValue) {
                        elem.removeChild(nextSpan);
                        nextSpan = elem.childNodes.item(i + 1);
                    }
                    while (nextSpan && nextSpan.nodeType === 1) {
                        const nextEl: HTMLElement = nextSpan as HTMLElement;
                        if (nextEl.tagName !== 'SPAN' || !nextEl.className || nextEl.className.indexOf('e-vert-') === -1) { break; }
                        if (nextEl.className === childEl.className &&
                            (nextEl.style.verticalAlign || '') === (childEl.style.verticalAlign || '') &&
                            (nextEl.style.fontSize || '') === (childEl.style.fontSize || '')) {
                            while (nextEl.firstChild) { childEl.appendChild(nextEl.firstChild); }
                            elem.removeChild(nextEl);
                            nextSpan = elem.childNodes.item(i + 1);
                        } else {
                            break;
                        }
                    }
                }
            }
        }
    }
    private updateShapeRichText(editorElem: HTMLElement): void {
        if (!editorElem) { return; }
        const activeShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape') as HTMLElement;
        if (!activeShape) {
            return;
        }
        const shapeId: string = activeShape.id;
        this.mergeAdjacentRichText(editorElem);
        const richText: RichTextModel[] = this.serializeFormattedText(editorElem);
        const hasRichTextStyle: boolean = richText && richText.some((r: RichTextModel) => !!r.style);
        this.parent.notify('storeShapeRichText', {
            shapeId: shapeId,
            richText: hasRichTextStyle ? richText : []
        });
    }
    private richTextFormat(args: CellStyleModel): void {
        const sel: Selection = document.getSelection();
        if (!sel || (sel.isCollapsed && (sel.anchorNode as Element).classList &&
            !(sel.anchorNode as Element).classList.contains('e-formula-bar-panel') &&
            !this.parent.isShapeTextEdit)) { return; }
        // Extract formatting properties from args (new direct properties approach only)
        const verticalAlign: VerticalAlign = args.verticalAlign;
        const fontWeight: FontWeight = args.fontWeight;
        const fontStyle: FontStyle = args.fontStyle;
        const textDecoration: TextDecoration = args.textDecoration;
        const color: string = args.color;
        const fontFamily: string = args.fontFamily;
        const fontSize: string = args.fontSize;
        // Check if at least one formatting property is provided
        if (!verticalAlign && !fontWeight && !fontStyle && !textDecoration && !color && !fontFamily && !fontSize) {
            return;
        }
        const shapeTextBox: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active .e-ss-textbox-content[contenteditable="true"]') as HTMLElement;
        const editorElem: HTMLElement = shapeTextBox || this.getEditElement(this.parent.getActiveSheet());
        if (editorElem && !this.parent.isShapeTextEdit) {
            const editorText: string = (editorElem.textContent || '').trim();
            if (checkIsFormula(editorText, this.isEdit)) { return; }
            const sheet: SheetModel = getSheet(this.parent as Workbook, this.editCellData.sheetIndex);
            const cell: CellModel = getCell(this.editCellData.rowIndex, this.editCellData.colIndex, sheet, false, true);
            const fmtType: string = getTypeFromFormat(cell.format ? cell.format : 'General', true);
            if (((fmtType !== 'General' || (cell.format && cell.format !== 'General')) && fmtType !== 'Text') ||
                (isNumber(editorText) && fmtType !== 'Text')) {
                return;
            }
        }
        let start: number = 0; let end: number = 0;
        const anchorNode: Node | null = sel && sel.anchorNode ? sel.anchorNode : null;
        const anchorElem: Element | null = anchorNode &&
            (anchorNode.nodeType === 1 ? anchorNode as Element : (anchorNode.parentElement as Element));
        const selAnchorIsFormulaPanel: boolean = !!(anchorElem && anchorElem.classList &&
            anchorElem.classList.contains('e-formula-bar-panel'));
        if (selAnchorIsFormulaPanel) {
            const formulaBar: HTMLTextAreaElement | null = document.querySelector<HTMLTextAreaElement>('.e-formula-bar');
            start = formulaBar ? (isNaN(formulaBar.selectionStart) ? 0 : formulaBar.selectionStart) : 0;
            end = formulaBar ? (isNaN(formulaBar.selectionEnd) ? 0 : formulaBar.selectionEnd) : 0;
        } else {
            const selRange: { start: number, end: number } = this.getSelectionIndexes(editorElem, sel);
            start = selRange.start; end = selRange.end;
        }
        if (start === end) { return; }
        let runs: RichTextModel[] = this.serializeFormattedText(editorElem);
        // Apply all provided formatting properties
        if (verticalAlign) {
            runs = this.applyVerticalAlignByIndex(runs, start, end, verticalAlign);
        }
        if (fontWeight || fontStyle || textDecoration || color || fontFamily || fontSize) {
            runs = this.applyFontPropertiesByIndex(runs, start, end, {
                fontWeight: fontWeight,
                fontStyle: fontStyle,
                textDecoration: textDecoration,
                color: color,
                fontFamily: fontFamily,
                fontSize: fontSize
            });
        }
        this.renderRuns(editorElem, runs);
        if (!shapeTextBox && editorElem.style.height !== 'auto') {
            editorElem.style.height = 'auto';
        }
        this.restoreSelection(editorElem, start, end);
        const selectedShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
        if (shapeTextBox && selectedShape) {
            this.parent.notify('storeShapeRichText', {
                shapeId: selectedShape.id,
                richText: runs
            });
        } else {
            const sheet: SheetModel = this.parent.getActiveSheet();
            const activeAddr: string = sheet.activeCell;
            this.parent.notify(editOperation, {
                action: 'storeRichText',
                address: activeAddr,
                richText: runs
            });
        }
        this.parent.notify(refreshRibbonIcons, null);
    }

    private getSelectionIndexes(root: HTMLElement, sel: Selection): { start: number, end: number } {
        const range: Range = sel.getRangeAt(0);
        let start: number = 0;
        let end: number = 0;
        let index: number = 0;
        const walker: TreeWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        let node: Node | null = walker.nextNode();
        while (node) {
            const len: number = node.nodeValue.length || 0;
            if (node === range.startContainer) {
                start = index + range.startOffset;
            }
            if (node === range.endContainer) {
                end = index + range.endOffset;
                break;
            }
            index += len;
            node = walker.nextNode();
        }
        return { start, end };
    }

    private applyVerticalAlignByIndex(
        runs: RichTextModel[],
        start: number,
        end: number,
        type: VerticalAlign
    ): RichTextModel[] {
        const result: RichTextModel[] = [];
        let pos: number = 0;
        let isUniform: boolean = true;
        let hasSelection: boolean = false;
        runs.forEach((run: RichTextModel) => {
            const len: number = run.text.length;
            const runStart: number = pos;
            const runEnd: number = pos + len;
            if (!(runEnd <= start || runStart >= end)) {
                hasSelection = true;
                const style: CellStyleModel = run.style || {} as CellStyleModel;
                if (style.verticalAlign !== type) {
                    isUniform = false;
                }
            }
            pos += len;
        });
        if (!hasSelection) {
            return runs;
        }
        pos = 0;
        runs.forEach((run: RichTextModel) => {
            const text: string = run.text;
            const len: number = text.length;
            const runStart: number = pos;
            const runEnd: number = pos + len;
            if (runEnd <= start || runStart >= end) {
                result.push(run);
            } else {
                const before: string = text.slice(0, Math.max(0, start - runStart));
                const middle: string = text.slice(
                    Math.max(0, start - runStart),
                    Math.min(len, end - runStart)
                );
                const after: string = text.slice(Math.min(len, end - runStart));
                if (before) {
                    result.push({ text: before, style: { ...(run.style as CellStyleModel) } });
                }
                if (middle) {
                    const newStyle: CellStyleModel = { ...((run.style as CellStyleModel) || {}) };
                    if (isUniform) {
                        delete newStyle.verticalAlign;
                    } else {
                        newStyle.verticalAlign = type;
                    }
                    result.push({ text: middle, style: newStyle });
                }
                if (after) {
                    result.push({ text: after, style: { ...(run.style as CellStyleModel) } });
                }
            }
            pos += len;
        });
        return this.mergeRuns(result);
    }

    private applyFontPropertiesByIndex(
        runs: RichTextModel[], start: number, end: number, fontProps: { fontWeight?: FontWeight, fontStyle?: FontStyle,
            textDecoration?: TextDecoration, color?: string, fontFamily?: string, fontSize?: string }): RichTextModel[] {
        const result: RichTextModel[] = [];
        let pos: number = 0;
        let hasSelection: boolean = false;
        // Check if any of the selected runs have different font properties than what we're applying
        runs.forEach((run: RichTextModel) => {
            const len: number = run.text.length;
            const runStart: number = pos;
            const runEnd: number = pos + len;
            if (!(runEnd <= start || runStart >= end)) {
                hasSelection = true;
            }
            pos += len;
        });
        if (!hasSelection) {
            return runs;
        }
        pos = 0;
        runs.forEach((run: RichTextModel) => {
            const text: string = <string>run.text;
            const len: number = text.length;
            const runStart: number = pos;
            const runEnd: number = pos + len;
            if (runEnd <= start || runStart >= end) {
                // Outside selection - keep as is
                result.push(run);
            } else {
                // Inside selection - apply font properties
                const before: string = text.slice(0, Math.max(0, start - runStart));
                const middle: string = text.slice(
                    Math.max(0, start - runStart),
                    Math.min(len, end - runStart)
                );
                const after: string = text.slice(Math.min(len, end - runStart));
                if (before) {
                    result.push({ text: before, style: { ...(run.style as CellStyleModel) } });
                }
                if (middle) {
                    const newStyle: CellStyleModel = { ...((run.style as CellStyleModel) || {}) };
                    // Apply each font property if provided
                    if (fontProps.fontWeight !== undefined) {
                        if (fontProps.fontWeight === 'normal') {
                            delete newStyle.fontWeight;
                        } else {
                            newStyle.fontWeight = fontProps.fontWeight;
                        }
                    }
                    if (fontProps.fontStyle !== undefined) {
                        if (fontProps.fontStyle === 'normal') {
                            delete newStyle.fontStyle;
                        } else {
                            newStyle.fontStyle = fontProps.fontStyle;
                        }
                    }
                    if (fontProps.textDecoration !== undefined) {
                        if (fontProps.textDecoration === 'none') {
                            delete newStyle.textDecoration;
                        } else {
                            newStyle.textDecoration = fontProps.textDecoration;
                        }
                    }
                    if (fontProps.color !== undefined) {
                        newStyle.color = fontProps.color;
                    }
                    if (fontProps.fontFamily !== undefined) {
                        if (fontProps.fontFamily === 'Calibri') {
                            delete newStyle.fontFamily;
                        } else {
                            newStyle.fontFamily = fontProps.fontFamily as FontFamily;
                        }
                    }
                    if (fontProps.fontSize !== undefined) {
                        if (fontProps.fontSize === '11pt') {
                            delete newStyle.fontSize;
                        } else {
                            newStyle.fontSize = fontProps.fontSize;
                        }
                    }
                    result.push({ text: middle, style: newStyle });
                }
                if (after) {
                    result.push({ text: after, style: { ...(run.style as CellStyleModel) } });
                }
            }
            pos += len;
        });
        return this.mergeRuns(result);
    }

    private mergeRuns(runs: RichTextModel[]): RichTextModel[] {
        const merged: RichTextModel[] = [];
        runs.forEach((run: RichTextModel) => {
            const prev: RichTextModel | undefined = merged[merged.length - 1];
            if (
                prev &&
                JSON.stringify(prev.style) === JSON.stringify(run.style)
            ) {
                prev.text += run.text;
            } else {
                merged.push({ ...run });
            }
        });
        return merged;
    }

    private renderRuns(container: HTMLElement, runs: RichTextModel[]): void {
        container.innerHTML = '';
        runs.forEach((run: RichTextModel) => {
            let node: HTMLElement | Text;
            const style: CellStyleModel = run.style || {};
            const verticalAlign: string | undefined = style.verticalAlign && style.verticalAlign.toLowerCase();
            const hasFontProperties: boolean = !!(
                style.fontWeight ||
                style.fontStyle ||
                style.textDecoration ||
                style.color ||
                style.fontFamily ||
                style.fontSize ||
                verticalAlign
            );
            if (hasFontProperties) {
                const span: HTMLSpanElement = document.createElement('span');
                span.textContent = run.text;
                if (verticalAlign === 'sub' || verticalAlign === 'super') {
                    span.className = `e-vert-${verticalAlign}`;
                    span.style.verticalAlign = verticalAlign;
                    span.style.fontSize = '60%';
                }
                if (style.fontWeight) {
                    span.style.fontWeight = style.fontWeight;
                }
                if (style.fontStyle) {
                    span.style.fontStyle = style.fontStyle;
                }
                if (style.textDecoration) {
                    span.style.textDecoration = style.textDecoration;
                }
                if (style.color) {
                    span.style.color = style.color;
                }
                if (style.fontFamily) {
                    span.style.fontFamily = style.fontFamily;
                }
                if (style.fontSize) {
                    span.style.fontSize = style.fontSize;
                }
                node = span;
            }
            else {
                node = document.createTextNode(run.text);
            }
            container.appendChild(node);
        });
    }

    private renderRichTextHandler(args: { container: HTMLElement, richText: RichTextModel[] }): void {
        this.renderRuns(args.container, args.richText);
    }

    private restoreSelection(root: HTMLElement, start: number, end: number): void {
        const range: Range = document.createRange();
        const sel: Selection = document.getSelection();
        let index: number = 0;
        const walker: TreeWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        let node: Node | null = walker.nextNode();
        while (node) {
            const len: number = node.nodeValue.length || 0;
            if (start >= index && start <= index + len) {
                range.setStart(node, start - index);
            }
            if (end >= index && end <= index + len) {
                range.setEnd(node, end - index);
                break;
            }
            index += len;
            node = walker.nextNode();
        }
        sel.removeAllRanges();
        sel.addRange(range);
    }

    private finiteAlertHandler(): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const dialog: Dialog = this.parent.serviceLocator.getService('dialog');
        dialog.show({
            header: l10n.getConstant('Alert'),
            content: l10n.getConstant('FiniteAlert'),
            isModal: true,
            closeOnEscape: true,
            showCloseIcon: true,
            width: '400px',
            cssClass: 'e-finite-alert-dlg'
        });
    }
}

interface IEditCellData {
    value?: string;
    oldValue?: string;
    element?: HTMLElement;
    rowIndex?: number;
    colIndex?: number;
    sheetIndex?: number;
    addr?: string;
    fullAddr?: string;
    position?: { top: number, left: number };
    formula?: string;
    showFormattedText?: boolean;
    prevFormulaValue?: string | number;
}
