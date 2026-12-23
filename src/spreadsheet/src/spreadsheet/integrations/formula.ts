import { Spreadsheet, DialogBeforeOpenEventArgs } from '../index';
import { formulaOperation, keyUp, keyDown, click, refreshFormulaDatasource, formulaBarOperation, keyCodes, isNavigationKey, getLocalizedFormulaSyntax } from '../common/index';
import { editOperation, dialog, locale, focus } from '../common/index';
import { AutoComplete } from '@syncfusion/ej2-dropdowns';
import { BeforeOpenEventArgs, Popup } from '@syncfusion/ej2-popups';
import { PopupEventArgs, SelectEventArgs, AutoCompleteModel } from '@syncfusion/ej2-dropdowns';
import { KeyboardEventArgs, L10n, detach, isNullOrUndefined, select } from '@syncfusion/ej2-base';
import { checkIsFormula, getSheet, SheetModel, getSheetName, DefineNameModel, getCellIndexes, isCellReference, isChar } from '../../workbook/index';
import { workbookFormulaOperation, Workbook } from '../../workbook/index';
import { Dialog } from '../services/index';

/**
 * @hidden
 * The `Formula` module is used to handle the formulas and its functionalities in Spreadsheet.
 */
export class Formula {
    private parent: Spreadsheet;

    private isFormulaBar: boolean = false;
    private isFormula: boolean = false;
    private isPopupOpened: boolean = false;
    private isPreventClose: boolean = false;
    private isSubFormula: boolean = false;
    private isSyntaxPopupShown: boolean = false;
    private syntaxPopupInstance: Popup | null = null;
    private currentFormulaName: string = '';

    public autocompleteInstance: AutoComplete;
    private acInputElement: HTMLInputElement;

    /**
     * Constructor for formula module in Spreadsheet.
     *
     * @private
     * @param {Spreadsheet} parent - Constructor for formula module in Spreadsheet.
     */
    constructor(parent: Spreadsheet) {
        this.parent = parent;
        this.addEventListener();
        //Spreadsheet.Inject(WorkbookFormula);
    }

    /**
     * Get the module name.
     *
     * @returns {string} - Get the module name.
     * @private
     */
    public getModuleName(): string {
        return 'formula';
    }

    /**
     * To destroy the formula module.
     *
     * @returns {void} - To destroy the formula module.
     * @hidden
     */
    public destroy(): void {
        this.removeEventListener();
        if (this.autocompleteInstance) {
            this.autocompleteInstance.destroy();
            if (this.autocompleteInstance.element) {
                this.autocompleteInstance.element.remove();
                this.autocompleteInstance.element = null;
            }
        }
        if (this.syntaxPopupInstance) {
            this.syntaxPopupInstance.destroy();
            this.syntaxPopupInstance = null;
        }
        this.autocompleteInstance = null;
        if (this.acInputElement) { this.acInputElement.remove(); this.acInputElement = null; }
        this.isFormula = null; this.isFormulaBar = null;
        this.isPopupOpened = null; this.isPreventClose = null; this.isSubFormula = null;
        this.isSyntaxPopupShown = null; this.currentFormulaName = null;
        this.parent = null;
    }

    private addEventListener(): void {
        this.parent.on(formulaOperation, this.performFormulaOperation, this);
        this.parent.on(keyUp, this.keyUpHandler, this);
        this.parent.on(keyDown, this.keyDownHandler, this);
        this.parent.on(click, this.formulaClick, this);
        this.parent.on(refreshFormulaDatasource, this.refreshFormulaDatasource, this);
    }

    private removeEventListener(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(formulaOperation, this.performFormulaOperation);
            this.parent.off(keyUp, this.keyUpHandler);
            this.parent.off(keyDown, this.keyDownHandler);
            this.parent.off(click, this.formulaClick);
            this.parent.off(refreshFormulaDatasource, this.refreshFormulaDatasource);
        }
    }

    private performFormulaOperation(args: { [key: string]: Object }): void {
        const action: string = <string>args.action;
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        switch (action) {
        case 'renderAutoComplete':
            this.renderAutoComplete();
            break;
        case 'endEdit':
            this.endEdit();
            break;
        case 'addDefinedName':
            args.isAdded = this.addDefinedName(<DefineNameModel>args.definedName);
            break;
        case 'getNames':
            if (!args.sheetName) {
                args.sheetName = getSheetName(this.parent as Workbook);
            }
            args.names = this.getNames(<string>args.sheetName);
            break;
        case 'getNameFromRange':
            args.definedName = this.getNameFromRange(<string>args.range);
            break;
        case 'isFormulaEditing':
            args.isFormulaEdit = this.isFormula;
            break;
        case 'isCircularReference': {
            const dialogInst: Dialog = this.parent.serviceLocator.getService(dialog) as Dialog;
            const dialogContent: string = l10n.getConstant('CircularReference');
            const triggerEvent: (dlgArgs: DialogBeforeOpenEventArgs) => void = (dlgArgs: DialogBeforeOpenEventArgs): void => {
                this.parent.trigger('dialogBeforeOpen', dlgArgs);
                if (dlgArgs.content !== dialogContent) {
                    dialogInst.dialogInstance.content = dlgArgs.content;
                    dialogInst.dialogInstance.dataBind();
                }
            };
            const dlgInst: { visible: boolean, element: HTMLElement } = dialogInst.dialogInstance;
            if (dlgInst && dlgInst.visible && dlgInst.element.classList.contains('e-circularref-dlg')) {
                triggerEvent(
                    { dialogName: 'CircularReferenceDialog', element: dlgInst.element, target: this.parent.element, cancel: false,
                        cellAddress: <string>args.address, content: dialogContent });
            } else {
                const cellAddress: string = <string>args.address;
                dialogInst.show({
                    height: 180, width: 400, isModal: true, showCloseIcon: true, cssClass: 'e-circularref-dlg', content: dialogContent,
                    beforeOpen: (args: BeforeOpenEventArgs): void => {
                        const dlgArgs: DialogBeforeOpenEventArgs = { dialogName: 'CircularReferenceDialog', element: args.element,
                            target: args.target, cancel: args.cancel, cellAddress, content: dialogContent };
                        triggerEvent(dlgArgs);
                        args.cancel = dlgArgs.cancel;
                    }
                });
            }
            args.argValue = '0';
            break;
        }
        }
    }

    private renderAutoComplete(): void {
        if (!select('#' + this.parent.element.id + '_ac', this.parent.element)) {
            const acElem: HTMLInputElement = this.parent.createElement(
                'input', { id: this.parent.element.id + '_ac', className: 'e-ss-ac' }) as HTMLInputElement;
            this.parent.element.appendChild(acElem);

            const eventArgs: { action: string, formulaCollection: string[] } = {
                action: 'getLibraryFormulas',
                formulaCollection: []
            };
            this.parent.notify(workbookFormulaOperation, eventArgs);
            const autoCompleteOptions: AutoCompleteModel = {
                dataSource: eventArgs.formulaCollection,
                cssClass: 'e-ss-atc',
                popupWidth: '130px',
                allowFiltering: true,
                debounceDelay: 0,
                filterType: 'StartsWith',
                sortOrder: 'Ascending',
                open: this.onSuggestionOpen.bind(this),
                close: this.onSuggestionClose.bind(this),
                select: this.onSelect.bind(this),
                actionComplete: this.onSuggestionComplete.bind(this)
            };
            this.autocompleteInstance = new AutoComplete(autoCompleteOptions, acElem);
            this.autocompleteInstance.createElement = this.parent.createElement;
            this.acInputElement = acElem;
        }
    }

    private onSuggestionOpen(e: PopupEventArgs): void {
        this.isPopupOpened = true;
        e.popup.relateTo = this.getRelateToElem();
        (<HTMLElement>e.popup.element.firstChild).style.maxHeight = '180px';
        new Promise((resolve: Function) => {
            setTimeout(() => { resolve(); }, 100);
        }).then(() => {
            this.triggerKeyDownEvent(keyCodes.DOWN);
        });
    }

    private onSuggestionClose(e: PopupEventArgs): void {
        if (this.isPreventClose) {
            e.cancel = true;
        } else {
            this.isPopupOpened = false;
        }
    }

    private onSelect(e: SelectEventArgs): void {
        let updatedFormulaValue: string = '=' + (e.itemData as { value: string }).value + '(';
        if (this.isSubFormula) {
            const editValue: string = this.getEditingValue();
            let parseIndex: number = editValue.lastIndexOf(this.parent.listSeparator);
            if (parseIndex > -1) {
                updatedFormulaValue = editValue.slice(0, parseIndex + 1);
            } else {
                parseIndex = editValue.lastIndexOf('(');
                if (parseIndex > -1) {
                    updatedFormulaValue = editValue.slice(0, parseIndex + 1);
                }
            }
            updatedFormulaValue += (e.itemData as { value: string }).value + '(';
        }
        this.parent.notify(
            editOperation, {
                action: 'refreshEditor', value: updatedFormulaValue,
                refreshFormulaBar: true, refreshEditorElem: true, refreshCurPos: !this.isFormulaBar
            });
        if (this.isPopupOpened) {
            this.hidePopUp();
            const suggPopupElem: HTMLElement = select('#' + this.parent.element.id + '_ac_popup');
            if (suggPopupElem) {
                detach(suggPopupElem);
            }
            this.isPopupOpened = false;
        }
        this.currentFormulaName = (e.itemData as { value: string }).value;
        this.showSyntaxPopup();
    }

    private onSuggestionComplete(args: { result: string[], cancel: boolean }): void {
        this.isPreventClose = args.result.length > 0;
        if (!this.isPreventClose) {
            args.cancel = true;
            this.hidePopUp();
        }
    }
    private refreshFormulaDatasource(): void {
        const eventArgs: { action: string, formulaCollection: string[] } = {
            action: 'getLibraryFormulas',
            formulaCollection: []
        };
        this.parent.notify(workbookFormulaOperation, eventArgs);
        if (this.autocompleteInstance) {
            this.autocompleteInstance.dataSource = eventArgs.formulaCollection;
        }
    }

    private keyUpHandler(e: KeyboardEventArgs): void {
        if (this.parent.isEdit) {
            let editValue: string = this.getEditingValue();
            this.isFormula = checkIsFormula(editValue, true);
            if (this.isFormula || this.isPopupOpened) {
                if (e.keyCode !== keyCodes.TAB && this.isFormula) {
                    editValue = this.getSuggestionKeyFromFormula(editValue);
                }
                this.refreshFormulaSuggestion(e, editValue);
                this.checkAndShowSyntaxPopup();
            }
        } else if (this.isPopupOpened) {
            this.hidePopUp();
        }
        if (!this.parent.isEdit && this.isSyntaxPopupShown) {
            this.hideSyntaxPopup();
        }
    }

    private keyDownHandler(e: KeyboardEventArgs): void {
        const keyCode: number = e.keyCode;
        if (this.isFormula) {
            if (this.isPopupOpened) {
                switch (keyCode) {
                case keyCodes.UP:
                case keyCodes.DOWN:
                    e.preventDefault();
                    this.triggerKeyDownEvent(keyCode);
                    break;
                case keyCodes.TAB:
                    e.preventDefault();
                    this.triggerKeyDownEvent(keyCodes.ENTER);
                    break;
                }
            }
        } else {
            const trgtElem: HTMLInputElement = <HTMLInputElement>e.target;
            if (trgtElem.id === this.parent.element.id + '_name_box') {
                switch (keyCode) {
                case keyCodes.ENTER:
                    if (!document.querySelector('.e-name-box.e-popup-open')) {
                        this.addDefinedName({ name: trgtElem.value });
                        focus(this.parent.element);
                    }
                    break;
                case keyCodes.ESC:
                    focus(this.parent.element);
                    break;
                }
            }
        }
    }

    private formulaClick(e: MouseEvent & TouchEvent): void {
        if (this.parent.isEdit) {
            const trgtElem: HTMLElement = <HTMLElement>e.target;
            this.isFormulaBar = trgtElem.classList.contains('e-formula-bar');
        }
    }

    private refreshFormulaSuggestion(e: KeyboardEventArgs, formula: string): void {
        if (formula.length > 0) {
            const autoCompleteElem: HTMLInputElement = <HTMLInputElement>this.autocompleteInstance.element;
            const keyCode: number = e.keyCode;
            const isSuggestionAlreadyOpened: boolean = this.isPopupOpened;
            if (!isNavigationKey(keyCode)) {
                autoCompleteElem.value = formula;
                autoCompleteElem.dispatchEvent(new Event('input'));
                autoCompleteElem.dispatchEvent(new Event('keyup'));
                if (isSuggestionAlreadyOpened) {
                    this.triggerKeyDownEvent(keyCodes.DOWN);
                }
            }
        } else {
            if (this.isPopupOpened) {
                this.isPreventClose = false;
                this.hidePopUp();
            }
        }
    }

    private endEdit(): void {
        this.isSubFormula = false;
        this.isPreventClose = false;
        this.isFormula = false;
        this.isFormulaBar = false;
        if (this.isPopupOpened) {
            this.hidePopUp();
            const suggPopupElem: HTMLElement = select('#' + this.parent.element.id + '_ac_popup');
            if (suggPopupElem) {
                detach(suggPopupElem);
            }
            this.isPopupOpened = false;
        }
        if (this.syntaxPopupInstance) {
            this.hideSyntaxPopup();
            const syntaxPopupElem: HTMLElement = select('#' + this.parent.element.id + '_formula_syntax_popup');
            if (syntaxPopupElem) {
                detach(syntaxPopupElem);
            }
            this.syntaxPopupInstance.destroy();
            this.syntaxPopupInstance = null;
        }
    }

    private hidePopUp(): void {
        this.autocompleteInstance.hidePopup();
    }

    private getSuggestionKeyFromFormula(formula: string): string {
        let suggestValue: string = '';
        formula = formula.substr(1); //remove = char.
        if (formula) {
            const bracketIndex: number = formula.lastIndexOf('(');
            formula = formula.substr(bracketIndex + 1);
            const fSplit: string[] = formula.split(this.parent.listSeparator);
            if (fSplit.length === 1) {
                suggestValue = fSplit[0];
                this.isSubFormula = bracketIndex > -1;
            } else {
                suggestValue = fSplit[fSplit.length - 1];
                this.isSubFormula = true;
            }
            const isAlphaNumeric: RegExpMatchArray = suggestValue.match(/\w/);
            if (!isAlphaNumeric || (isAlphaNumeric && isAlphaNumeric.index !== 0)) {
                suggestValue = '';
            }
        }
        return suggestValue;
    }

    private getRelateToElem(): HTMLElement {
        const eventArgs: { action: string, element?: HTMLElement } = { action: 'getElement' };
        if (this.isFormulaBar) {
            this.parent.notify(formulaBarOperation, eventArgs);
        } else {
            this.parent.notify(editOperation, eventArgs);
        }
        return eventArgs.element;
    }

    private getEditingValue(): string {
        const eventArgs: { action: string, editedValue: string } = { action: 'getCurrentEditValue', editedValue: '' };
        this.parent.notify(editOperation, eventArgs);
        return eventArgs.editedValue;
    }

    private triggerKeyDownEvent(keyCode: number): void {
        const autoCompleteElem: HTMLInputElement = <HTMLInputElement>this.autocompleteInstance.element;
        autoCompleteElem.dispatchEvent(new Event('input'));
        const eventArg: Event = new Event('keydown');
        eventArg['keyCode'] = keyCode;
        eventArg['which'] = keyCode;
        eventArg['altKey'] = false;
        eventArg['shiftKey'] = false;
        eventArg['ctrlKey'] = false;
        /* eslint-enable @typescript-eslint/dot-notation */
        autoCompleteElem.dispatchEvent(eventArg);
    }

    private checkAndShowSyntaxPopup(): void {
        const editValue: string = this.getEditingValue();
        if (editValue && editValue.startsWith('=')) {
            const formulaWithoutEquals: string = editValue.substring(1);
            const stack: number[] = [];
            for (let i: number = 0; i < formulaWithoutEquals.length; i++) {
                const char: string = formulaWithoutEquals[i as number];
                if (char === '(') {
                    stack.push(i);
                } else if (char === ')' && stack.length > 0) {
                    stack.pop();
                }
            }
            const lastOpeningParenIndex: number = stack.length > 0 ? stack[stack.length - 1] : -1;
            if (lastOpeningParenIndex > -1) {
                const formulaBeforeParen: string = formulaWithoutEquals.substring(0, lastOpeningParenIndex);
                const separators: string[] = ['(', ')', this.parent.listSeparator];
                const parts: string[] = [''];
                for (let i: number = 0; i < formulaBeforeParen.length; i++) {
                    const char: string = formulaBeforeParen[i as number];
                    if (separators.indexOf(char) > -1) {
                        parts.push('');
                    } else {
                        parts[parts.length - 1] += char;
                    }
                }
                const lastPart: string = parts[parts.length - 1].trim();
                const operators: string[] = ['+', '-', '*', '/', '<', '>', '!', '='];
                let hasOperator: boolean = false;
                for (let i: number = 0; i < operators.length; i++) {
                    if (lastPart.indexOf(operators[i as number]) > -1) {
                        hasOperator = true;
                        break;
                    }
                }
                if (lastPart && !hasOperator && !isCellReference(lastPart.toUpperCase())) {
                    this.currentFormulaName = lastPart;
                    if (this.isPopupOpened) {
                        this.hideSyntaxPopup();
                    } else {
                        this.showSyntaxPopup();
                    }
                    return;
                }
            }
            if (this.isSyntaxPopupShown) {
                this.hideSyntaxPopup();
            }
        } else if (this.isSyntaxPopupShown) {
            this.hideSyntaxPopup();
        }
    }

    private showSyntaxPopup(): void {
        if (!this.currentFormulaName) {
            return;
        }
        const eventArgs: { action: string, selectedList: string, description?: string, syntax?: string } = {
            action: 'getFormulaDescription',
            selectedList: this.currentFormulaName.toUpperCase()
        };
        this.parent.notify(workbookFormulaOperation, eventArgs);
        if (eventArgs.description || eventArgs.syntax) {
            const syntax: string = eventArgs.syntax || this.currentFormulaName + '()';
            const syntaxArgs: { syntax: string; localizedSyntax?: string; } = { syntax: syntax };
            this.parent.notify(getLocalizedFormulaSyntax, syntaxArgs);
            const localizedSyntax: string = syntaxArgs.localizedSyntax || syntax;
            const l10n: L10n = this.parent.serviceLocator.getService(locale) as L10n;
            const formulaName: string = this.currentFormulaName.toUpperCase() === 'AND' ? 'CalculateAND' :
                this.currentFormulaName.toUpperCase() === 'OR' ? 'CalculateOR' : this.currentFormulaName.toUpperCase();
            const localizedDescription: string = l10n.getConstant(formulaName);
            const description: string = localizedDescription || eventArgs.description || '';
            const popupContent: HTMLElement = this.createSyntaxPopupContent(localizedSyntax, description, l10n);
            if (!this.syntaxPopupInstance) {
                this.createSyntaxPopup(popupContent);
            } else {
                this.updateSyntaxPopupContent(popupContent);
                this.syntaxPopupInstance.show();
            }
            this.positionSyntaxPopup();
            this.isSyntaxPopupShown = true;
        }
    }

    private splitArguments(argsString: string): string[] {
        const args: string[] = [];
        const listSeparator: string = this.parent.listSeparator || ',';
        let currentArg: string = '';
        let inQuotes: boolean = false;
        let quoteChar: string = '';
        for (let i: number = 0; i < argsString.length; i++) {
            const char: string = argsString[i as number];
            if (char === '"' || char === '\'') {
                if (!inQuotes) {
                    inQuotes = true;
                    quoteChar = char;
                } else if (char === quoteChar) {
                    inQuotes = false;
                }
                currentArg += char;
                continue;
            }
            if (char === listSeparator && !inQuotes) {
                args.push(currentArg.trim());
                currentArg = '';
                continue;
            }
            currentArg += char;
        }
        if (currentArg || argsString.endsWith(listSeparator)) {
            args.push(currentArg.trim());
        }
        return args;
    }

    private createSyntaxPopup(content: HTMLElement): void {
        const popupElement: HTMLElement = this.parent.createElement('div', {
            className: 'e-ddl e-popup e-formula-syntax-popup',
            id: this.parent.element.id + '_formula_syntax_popup'
        });
        popupElement.appendChild(content);
        this.parent.element.appendChild(popupElement);
        this.syntaxPopupInstance = new Popup(popupElement, {
            relateTo: this.getRelateToElem(),
            position: { X: 'left', Y: 'bottom' },
            collision: { X: 'fit', Y: 'flip' }
        });
    }
    private createSyntaxPopupContent(syntax: string, description: string, l10: L10n): HTMLElement {
        const editValue: string = this.getEditingValue();
        const currentArgIndex: number = this.getCurrentArgumentIndex(editValue);
        const content: HTMLElement = this.parent.createElement('div');
        const header: HTMLElement = this.parent.createElement('div', { className: 'e-formula-syntax-header' });
        this.highlightCurrentArgument(header, syntax, currentArgIndex);
        content.appendChild(header);
        if (description) {
            const titleElem: HTMLElement = this.parent.createElement('div', { className: 'e-formula-syntax-title' });
            titleElem.textContent = l10.getConstant('Description');
            const descriptionElem: HTMLElement = this.parent.createElement('div', { className: 'e-formula-syntax-description' });
            descriptionElem.textContent = description;
            content.appendChild(titleElem);
            content.appendChild(descriptionElem);
        }
        return content;
    }
    private highlightCurrentArgument(container: HTMLElement, syntax: string, currentArgIndex: number): void {
        const parenStart: number = syntax.indexOf('(');
        const parenEnd: number = syntax.lastIndexOf(')');
        if (parenStart === -1 || parenEnd === -1 || parenEnd <= parenStart) {
            container.textContent = syntax;
            return;
        }
        const functionName: string = syntax.substring(0, parenStart);
        const argsPart: string = syntax.substring(parenStart + 1, parenEnd);
        const args: string[] = this.splitArguments(argsPart);
        let highlightIndex: number = currentArgIndex;
        if (args.length > 1 && args[args.length - 1].trim() === '...') {
            const repeatStart: number = args.findIndex((arg: string) => arg.indexOf('[') > -1);
            if (repeatStart > -1 && currentArgIndex >= repeatStart) {
                for (let i: number = repeatStart - 1; i >= 0; i--) {
                    if (i < currentArgIndex) { args[i as number] = '...'; }
                }
                const repeatGroupSize: number = args.length - repeatStart - 1;
                const repeatCycle: number = Math.floor((currentArgIndex - repeatStart) / repeatGroupSize);
                const currentRepeatIndex: number = repeatCycle + 2;
                const nextRepeatIndex: number = currentRepeatIndex + 1;
                const repeatArgs: string[] = args.slice(repeatStart, args.length - 1);
                for (let i: number = 0; i < repeatArgs.length; i++) {
                    repeatArgs[i as number] = repeatArgs[i as number].replace(/\d+/g, currentRepeatIndex.toString());
                }
                const nextRepeatArgs: string[] = repeatArgs.map((arg: string) => arg.replace(/\d+/g, nextRepeatIndex.toString()));
                args.splice(repeatStart, args.length - repeatStart - 1, ...repeatArgs, ...nextRepeatArgs);
                highlightIndex = repeatStart + ((currentArgIndex - repeatStart) % repeatGroupSize);
            }
        }
        container.append(functionName + '(');
        for (let i: number = 0; i < args.length; i++) {
            if (i > 0) {
                container.append(this.parent.listSeparator + ' ');
            }
            if (i === highlightIndex) {
                const span: HTMLElement = this.parent.createElement('span', { className: 'e-formula-active-arg' });
                span.textContent = args[i as number].trim();
                container.appendChild(span);
            } else {
                container.append(args[i as number].trim());
            }
        }
        container.append(')');
    }

    private getCurrentArgumentIndex(formula: string): number {
        const stack: number[] = [];
        for (let i: number = 0; i < formula.length; i++) {
            const char: string = formula[i as number];
            if (char === '(') {
                stack.push(i);
            } else if (char === ')' && stack.length > 0) {
                stack.pop();
            }
        }
        const lastOpenParenIndex: number = stack.length > 0 ? stack[stack.length - 1] : -1;
        if (lastOpenParenIndex === -1) {
            return -1;
        }
        const argsText: string = formula.substring(lastOpenParenIndex + 1);
        let commaCount: number = 0;
        let inQuotes: boolean = false;
        let quoteChar: string = '';
        let nestedLevel: number = 0;
        for (let i: number = 0; i < argsText.length; i++) {
            const char: string = argsText[i as number];
            if (char === '"' || char === '\'') {
                if (!inQuotes) {
                    inQuotes = true;
                    quoteChar = char;
                } else if (char === quoteChar) {
                    inQuotes = false;
                }
                continue;
            }
            if (inQuotes) { continue; }
            if (char === '(') {
                nestedLevel++;
            } else if (char === ')') {
                nestedLevel--;
            } else if (char === this.parent.listSeparator && nestedLevel === 0) {
                commaCount++;
            }
        }
        return commaCount;
    }

    private updateSyntaxPopupContent(content: HTMLElement): void {
        if (this.syntaxPopupInstance && this.syntaxPopupInstance.element) {
            this.syntaxPopupInstance.element.innerHTML = '';
            this.syntaxPopupInstance.element.appendChild(content);
        }
    }

    private positionSyntaxPopup(): void {
        if (this.syntaxPopupInstance) {
            this.syntaxPopupInstance.relateTo = this.getRelateToElem();
            this.syntaxPopupInstance.refreshPosition();
        }
    }

    private hideSyntaxPopup(): void {
        if (this.syntaxPopupInstance) {
            this.syntaxPopupInstance.hide();
            this.isSyntaxPopupShown = false;
        }
    }

    private getNames(sheetName?: string): DefineNameModel[] {
        const names: DefineNameModel[] = this.parent.definedNames.filter(
            (name: DefineNameModel) => name.scope === 'Workbook' || name.scope === '' || name.scope === sheetName);
        return names;
    }

    private getNameFromRange(range: string): DefineNameModel {
        const singleRange: string = range.slice(0, range.indexOf(':'));
        const sRange: string[] = range.substring(range.lastIndexOf('!') + 1).split(':');
        const isSingleCell: boolean = sRange.length > 1 && sRange[0] === sRange[1];
        let sheetName: string; let referRange: string;
        const name: DefineNameModel[] = this.parent.definedNames.filter(
            (name: DefineNameModel) => {
                sheetName = name.refersTo.substring(0, name.refersTo.lastIndexOf('!'));
                referRange = name.refersTo.substring(name.refersTo.lastIndexOf('!') + 1);
                if (sheetName.includes('\'') && sheetName.match(/^='.*'$/)) {
                    sheetName = '=' + sheetName.slice(2, -1);
                }
                const referValue: string = sheetName + '!' + referRange.split('$').join('');
                if (isSingleCell && referValue === '=' + singleRange) {
                    return true;
                }
                return referValue === '=' + range;
            });
        return name && name[0];
    }

    private addDefinedName(definedName: DefineNameModel): boolean {
        const name: string = definedName.name;
        let isAdded: boolean = false;
        if (name && isCellReference(name.toUpperCase())) {
            this.parent.goTo(name);
            return isAdded;
        }
        if (!definedName.refersTo) {
            const sheet: SheetModel = getSheet(this.parent as Workbook, this.parent.activeSheetIndex);
            let sheetName: string = getSheetName(this.parent as Workbook);
            sheetName = sheetName.indexOf(' ') !== -1 ? '\'' + sheetName + '\'' : sheetName;
            let selectRange: string = sheet.selectedRange;
            if (!isNullOrUndefined(selectRange)) {
                const colIndex: number = selectRange.indexOf(':');
                let left: string = selectRange.substr(0, colIndex);
                let right: string = selectRange.substr(colIndex + 1, selectRange.length);
                if (parseInt(right.replace(/\D/g, ''), 10) === sheet.rowCount && parseInt(left.replace(/\D/g, ''), 10) === 1) {
                    right = right.replace(/[0-9]/g, '');
                    left = left.replace(/[0-9]/g, '');
                    selectRange = '$' + left + ':$' + right;
                } else if (getCellIndexes(right)[1] === sheet.colCount - 1 && getCellIndexes(left)[1] === 0) {
                    right = right.replace(/\D/g, '');
                    left = left.replace(/\D/g, '');
                    selectRange = '$' + left + ':$' + right;
                } else {
                    selectRange = left === right ? left : selectRange;
                }
            }
            definedName.refersTo = sheetName + '!' + selectRange;
            definedName.scope = 'Workbook';
        }
        const isValidDefinedName: Function = (name: string): boolean => {
            if (!name || name.length > 255) {
                return false;
            }
            const isBooleanName: string = name.toUpperCase();
            if (isBooleanName === 'TRUE' || isBooleanName === 'FALSE') {
                return false;
            }
            const firstChar: string = name[0];
            const isOtherLangChar: Function = () => {
                return (code >= 192 && code <= 214) || (code >= 216 && code <= 246) || (code >= 248 && code <= 255);
            };
            let code: number = firstChar.charCodeAt(0);
            if (!(firstChar === '_' || firstChar === '\\' || isChar(firstChar) || isOtherLangChar())) {
                return false;
            }
            let char: string;
            for (let i: number = 1; i < name.length; i++) {
                char = name[i as number]; code = char.charCodeAt(0);
                if (!(char === '_' || char === '\\' || char === '.' || char === '?' || (code >= 48 && code <= 57) || isChar(char) ||
                    isOtherLangChar())) {
                    return false;
                }
            }
            return true;
        };
        if (isValidDefinedName(name)) {
            const eventArgs: { [key: string]: Object } = {
                action: 'addDefinedName', definedName: definedName, isAdded: false
            };
            this.parent.notify(workbookFormulaOperation, eventArgs);
            isAdded = <boolean>eventArgs.isAdded;
            if (!eventArgs.isAdded) {
                (this.parent.serviceLocator.getService(dialog) as Dialog).show({
                    content: (this.parent.serviceLocator.getService(locale) as L10n).getConstant('DefineNameExists'),
                    width: '300',
                    beforeOpen: (args: BeforeOpenEventArgs): void => {
                        const dlgArgs: DialogBeforeOpenEventArgs = {
                            dialogName: 'DefineNameExistsDialog',
                            element: args.element, target: args.target, cancel: args.cancel
                        };
                        this.parent.trigger('dialogBeforeOpen', dlgArgs);
                        if (dlgArgs.cancel) {
                            args.cancel = true;
                        }
                    }
                });
            }
        } else {
            (this.parent.serviceLocator.getService(dialog) as Dialog).show({
                content: (this.parent.serviceLocator.getService(locale) as L10n).getConstant('DefineNameInValid'),
                width: '300',
                beforeOpen: (args: BeforeOpenEventArgs): void => {
                    const dlgArgs: DialogBeforeOpenEventArgs = {
                        dialogName: 'DefineNameInValidDialog',
                        element: args.element, target: args.target, cancel: args.cancel
                    };
                    this.parent.trigger('dialogBeforeOpen', dlgArgs);
                    if (dlgArgs.cancel) {
                        args.cancel = true;
                    }
                }
            });
        }
        return isAdded;
    }
}
